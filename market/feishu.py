"""File intake runs after the existing signature, freshness and app checks."""
import json
import re
from pathlib import Path
from urllib.request import build_opener, Request
from django.conf import settings
from django.core.exceptions import PermissionDenied
from django.urls import reverse
from faq_ai.feishu import BASE, tenant_token
from faq_ai.models import FeishuMember
from faq_ai.service import api_json, IntegrationError, NoRedirect
from .models import Batch
from .pipeline import enqueue, can_submit
from .sheets import LIMIT, EXTENSIONS, SheetError


def receive(open_id, message):
    # Files are accepted in a direct conversation only. Never forward costs to a group.
    if message.get('chat_type') != 'p2p':
        return
    member = FeishuMember.objects.select_related('user').filter(open_id=open_id,enabled=True).first()
    if not member or not can_submit(member.user):
        raise PermissionDenied
    data = json.loads(message.get('content','{}'))
    name = data.get('file_name','')
    if Path(name).suffix.lower() not in EXTENSIONS:
        return
    key, msg, chat = data.get('file_key',''), message.get('message_id',''), message.get('chat_id','')
    if not all(re.fullmatch(r'[a-zA-Z0-9_-]{1,200}',v) for v in (key,msg,chat)):
        raise ValueError()
    enqueue(member.user,name,message_id=msg,file_key=key,chat_id=chat)


def download(batch):
    if not FeishuMember.objects.filter(user=batch.owner,enabled=True).exists():
        raise SheetError('飞书用户绑定已停用。')
    req = Request(BASE+f'im/v1/messages/{batch.message_id}/resources/{batch.file_key}?type=file',
                  headers={'Authorization':'Bearer '+tenant_token()})
    try:
        with build_opener(NoRedirect()).open(req,timeout=25) as response:
            if 'json' in response.headers.get('Content-Type',''):
                raise IntegrationError('下载失败，请核对飞书消息资源权限。')
            data = response.read(LIMIT+1)
    except OSError:
        raise IntegrationError('未能下载飞书文件，请检查消息资源权限并重试。') from None
    if not data or len(data)>LIMIT:
        raise SheetError('飞书文件为空或超过 5 MB。')
    return data


def card(batch):
    details = batch.details
    title = '运价 · '+batch.get_status_display()
    stats = details.get('stats')
    content = [f'报价日期  {batch.day or "请补充"}']
    if stats:
        content.extend([f'{len(details["groups"])} 国 · {details["cities"]} 城 · {len(details["rows"])} 项',
                        f'下调 {stats["down"]} · 持平 {stats["flat"]} · 上调 {stats["up"]}'])
    if batch.error:
        content.append(batch.error)
    if details.get('warnings'):
        content.append(f'请在后台核对 {len(details["warnings"])} 项提示。')
    if batch.status=='published':
        content.append(f'海报 {details["posters"]} 张 · FAQ 同步 {details["faq_count"]} 条 · SEO 字段已校验')
    def link(text, path):
        return {'tag':'button','text':{'tag':'plain_text','content':text}, 'url':settings.SITE_URL+path}
    links = [link('查看后台',reverse('market-detail',args=[batch.pk]))]
    if batch.edition_id:
        url = batch.edition.article.get_absolute_url()
        links.insert(0,link('查看文章',url))
        if batch.edition.posters:
            links.insert(1,link('下载海报',url+'#rate-posters'))
    return {'header':{'title':{'tag':'plain_text','content':title},
                      'template':'green' if batch.status=='published' else 'orange'},
            'elements':[{'tag':'div','text':{'tag':'plain_text','content':'\n'.join(content)}},
                        {'tag':'action','actions':links}]}


def notify_one():
    batch = Batch.objects.filter(pending=True).select_related('owner','edition__article').order_by('updated').first()
    if not batch:
        return False
    member = FeishuMember.objects.filter(user=batch.owner,enabled=True).first()
    error = ''
    try:
        if not batch.options['notify']:
            return True
        if not member or not can_submit(batch.owner):
            raise IntegrationError('请绑定提交人的飞书用户后重发。')
        kind = 'chat_id' if batch.chat_id else 'open_id'
        resp = api_json(BASE+'im/v1/messages?receive_id_type='+kind,
            {'receive_id':batch.chat_id or member.open_id,'msg_type':'interactive',
             'uuid':f'rates-{batch.pk}-{batch.status}-{int(batch.updated.timestamp())}',
             'content':json.dumps(card(batch),ensure_ascii=False)},bearer=tenant_token(),timeout=15)
        if resp.get('code')!=0:
            raise IntegrationError('发送失败，请检查机器人权限。')
    except (IntegrationError, ValueError) as exc:
        error = str(exc)[:180] if isinstance(exc,IntegrationError) else '检查飞书接入设置。'
    finally:
        Batch.objects.filter(pk=batch.pk,updated=batch.updated).update(pending=False,notice=error or '已发送')
    return True
