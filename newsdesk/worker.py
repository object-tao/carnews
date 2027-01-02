import json
import time
from datetime import timedelta
from django.conf import settings
from django.core.exceptions import ValidationError
from django.db.models import Q
from django.utils import timezone
from faq_ai.feishu import BASE, tenant_token
from faq_ai.service import api_json, IntegrationError
from .collect import classify, fetch, reason, scan
from .editor import draft, Limit, provider
from .models import Settings, Log, Item, Source
from .net import Reader
from .translation import translate_pending


def summary():
    day=timezone.localdate()
    current=Item.objects.filter(created__date=day)
    return {'今日入库':current.count(), '已过滤':current.filter(status='skip').count(),
            '相似事件':current.filter(status='duplicate').count(),
            '今日 AI 撰稿':Log.objects.filter(created__date=day,action='AI 撰稿').count(),
            '待审核':Item.objects.filter(status='review').count(),
            '今日发布':Item.objects.filter(article__published=True,article__published_at__date=day).count()}


def digest(cfg):
    now=timezone.localtime()
    if not cfg.chat or now.time()<cfg.digest_time:
        return
    previous=Log.objects.filter(action__in=['日报已发送','日报发送失败'],created__date=now.date())
    if previous.filter(action='日报已发送').exists() or previous.count()>=3:
        return
    lines=[f'深圳昆腾 · 国际公路运输新闻 {now.date()}']
    lines.extend(f'{k} {v}' for k,v in summary().items())
    lines.append('来源异常 '+str(Source.objects.filter(enabled=True,failures__gt=0).count()))
    for item in Item.objects.filter(article__published=True,article__published_at__date=now.date()).select_related('article')[:8]:
        lines.extend([item.headline,settings.SITE_URL+item.article.get_absolute_url()])
    lines.append(settings.SITE_URL+'/admin/newsdesk/item/desk/')
    try:
        res=api_json(BASE+'im/v1/messages?receive_id_type=chat_id',{
            'receive_id':cfg.chat,'msg_type':'text','content':json.dumps({'text':'\n'.join(lines)},ensure_ascii=False),
            'uuid':'truck-news-'+now.date().isoformat()},bearer=tenant_token(),timeout=18)
        if res.get('code')!=0 or not res.get('data',{}).get('message_id'):
            raise IntegrationError('请检查应用权限及群配置')
        Log.objects.create(action='日报已发送')
    except (IntegrationError,ValueError) as exc:
        Log.objects.create(action='日报发送失败',detail=str(exc)[:220])


def process(cfg):
    start=time.monotonic()
    now=timezone.now()
    Item.objects.filter(status='processing',changed__lt=now-timedelta(minutes=25)).update(
        status='review',note='上次执行中断，请核对后重新生成')
    for item in Item.objects.filter(status='fetch')[:6]:
        try:
            fetch(item,Reader())
            classify(item,cfg)
        except Exception as exc:
            item.status='failed'
            item.note=reason(exc)
        item.save()
        Log.objects.create(action='读取网址',item=item,detail=item.note or '已读取')
    try:
        if not all(provider(cfg)):
            return '等待豆包密钥和模型，候选稿已保留'
    except ValueError:
        return '请检查接口凭证'
    pending=Item.objects.filter(status='queue').filter(Q(retry_at__isnull=True)|Q(retry_at__lte=now)).order_by('-manual','-posted','created')
    for item in pending[:6]:
        if time.monotonic()-start>210:
            break
        if not item.manual and (not item.source.enabled or
                (item.posted and item.posted<timezone.localdate()-timedelta(days=cfg.lookback-1))):
            item.status,item.note='skip','来源已停用或超出采集窗口'
            item.save()
            continue
        if not Item.objects.filter(pk=item.pk,status='queue').update(status='processing',changed=timezone.now()):
            continue
        try:
            draft(item,cfg)
        except Limit as exc:
            item.refresh_from_db()
            if item.status=='processing':
                item.status='queue'
            item.note=str(exc)
            item.save()
            return str(exc)
        except Exception as exc:
            item.refresh_from_db()
            item.attempts+=1
            retry=item.status=='processing' and isinstance(exc,IntegrationError) and item.attempts<3
            item.status='review' if item.headline else ('queue' if retry else 'failed')
            item.retry_at=timezone.now()+timedelta(minutes=20) if retry else None
            item.note=str(exc)[:250] if isinstance(exc,(ValidationError,IntegrationError)) else reason(exc)
            item.save()
            Log.objects.create(action='加工异常',item=item,detail=item.note)
        else:
            item.refresh_from_db()
            Log.objects.create(action='加工完成',item=item,detail=item.note[:440])
    translate_pending(cfg,start+300)
    return '处理完成'


def run(force=False,collect_only=False):
    cfg=Settings.objects.get(pk=1)
    now=timezone.now()
    Settings.objects.update(heartbeat=now)
    if not cfg.enabled and not force:
        return '已暂停'
    due=force or cfg.requested or not cfg.last_scan or now-cfg.last_scan>=timedelta(hours=cfg.interval,seconds=-30)
    sources=Source.objects.filter(enabled=True)
    if due:
        Settings.objects.update(last_scan=now,requested=False)
    else:
        sources=sources.filter(retry_at__lte=now)
    result=''
    if sources.exists():
        added,failed=scan(cfg,list(sources))
        result=f'新增 {added}，异常来源 {failed}。'
    if not collect_only:
        cfg.refresh_from_db()
        if cfg.enabled:
            result+=process(cfg)
            digest(cfg)
            if cfg.image_model:
                from .illustration import illustrate
                illustrate(cfg)
    return result
