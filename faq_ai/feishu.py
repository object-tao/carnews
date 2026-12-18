import base64
import hashlib
import hmac
import json
import time
from cryptography.hazmat.primitives import padding
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import PermissionDenied, ValidationError
from django.db import transaction
from django.http import JsonResponse
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from .models import FeishuMember, Generation, ReceivedMessage
from .service import IntegrationError, access, api_json, save_faq, submit
from .credentials import credentials


BASE = 'https://open.feishu.cn/open-apis/'


def authenticated_payload(request):
    config = credentials()
    if not config['FEISHU_VERIFICATION_TOKEN'] or not config['FEISHU_ENCRYPT_KEY'] or not config['FEISHU_APP_ID']:
        raise PermissionDenied
    if len(request.body) > 64000: raise PermissionDenied
    outer = json.loads(request.body)
    if not isinstance(outer, dict): raise PermissionDenied
    encrypted = outer.get('encrypt')
    if encrypted:
        data = base64.b64decode(encrypted, validate=True)
        if len(data) < 32: raise PermissionDenied
        key = hashlib.sha256(config['FEISHU_ENCRYPT_KEY'].encode()).digest()
        decryptor = Cipher(algorithms.AES(key), modes.CBC(data[:16])).decryptor()
        plaintext = decryptor.update(data[16:]) + decryptor.finalize()
        unpadder = padding.PKCS7(128).unpadder()
        payload = json.loads(unpadder.update(plaintext) + unpadder.finalize())
    else:
        payload = outer
    if not isinstance(payload, dict): raise PermissionDenied
    header = payload.get('header', {})
    token = header.get('token', payload.get('token', ''))
    if not isinstance(token, str) or not hmac.compare_digest(token, config['FEISHU_VERIFICATION_TOKEN']): raise PermissionDenied
    # URL verification is a distinct, token-authenticated handshake, never a business action.
    if payload.get('type') == 'url_verification': return payload
    timestamp = request.headers.get('X-Lark-Request-Timestamp', '')
    nonce = request.headers.get('X-Lark-Request-Nonce', '')
    signature = request.headers.get('X-Lark-Signature', '')
    if not timestamp.isdigit() or abs(time.time() - int(timestamp)) > 300 or not nonce or len(nonce) > 200: raise PermissionDenied
    expected = hashlib.sha256((timestamp + nonce + config['FEISHU_ENCRYPT_KEY']).encode() + request.body).hexdigest()
    if not hmac.compare_digest(signature, expected): raise PermissionDenied
    if header.get('app_id') != config['FEISHU_APP_ID']: raise PermissionDenied
    return payload


def member(open_id):
    mapping = FeishuMember.objects.select_related('user').filter(open_id=open_id, enabled=True).first()
    if not mapping or not access(mapping.user): raise PermissionDenied
    return mapping.user


def button(text, action, job):
    return {'tag': 'button', 'text': {'tag': 'plain_text', 'content': text}, 'type': 'primary' if action == 'publish' else 'default', 'value': {'action': action, 'job': job.pk}, **({'confirm': {'title': {'tag': 'plain_text', 'content': '确认公开发布'}, 'text': {'tag': 'plain_text', 'content': '发布后将在网站与站点地图中公开。'}}} if action == 'publish' else {})}


def card(job):
    result = job.result
    title = 'FAQ生成 · ' + job.get_status_display()
    content = result.get('question', '') + '\n\n' + result.get('short_answer', '') if result else (job.error or '正在处理本次报价。')
    content += f'\n\n报价日期：{job.quote_date} · 单位：USD/车'
    if job.issues: content += '\n\n待核对：\n' + '\n'.join('• ' + item for item in job.issues)
    if job.duplicate_ids: content += '\n\n发现相似FAQ，请保存草稿后在后台核对。'
    elements = [{'tag': 'div', 'text': {'tag': 'plain_text', 'content': content[:5000]}}]
    actions = []
    if job.status in ['ready', 'review']:
        actions.append(button('保存草稿', 'draft', job))
        if not job.issues and not job.duplicate_ids: actions.append(button('发布FAQ', 'publish', job))
    edit = reverse('admin:faq_question_change', args=[job.question_id]) if job.question_id else reverse('admin:faq_ai_generation_change', args=[job.pk])
    actions.append({'tag': 'button', 'text': {'tag': 'plain_text', 'content': '打开后台编辑'}, 'url': settings.SITE_URL + edit})
    if job.question_id and job.question.published:
        actions.append({'tag': 'button', 'text': {'tag': 'plain_text', 'content': '查看已发布FAQ'}, 'url': settings.SITE_URL + job.question.get_absolute_url()})
    elements.append({'tag': 'action', 'actions': actions})
    return {'config': {'wide_screen_mode': True}, 'header': {'title': {'tag': 'plain_text', 'content': title}, 'template': 'blue'}, 'elements': elements}


def tenant_token():
    try: config = credentials()
    except ValueError as exc: raise IntegrationError(str(exc)) from None
    app_id, secret = config['FEISHU_APP_ID'], config['FEISHU_APP_SECRET']
    if not app_id or not secret: raise IntegrationError('飞书 App ID / App Secret 尚未配置。')
    cache_key = 'faq-ai-feishu-token-' + hashlib.sha256((app_id + secret).encode()).hexdigest()
    token = cache.get(cache_key)
    if token: return token
    data = api_json(BASE + 'auth/v3/tenant_access_token/internal', {'app_id': app_id, 'app_secret': secret}, timeout=15)
    if data.get('code') != 0 or not data.get('tenant_access_token'): raise IntegrationError('飞书授权失败，请核对应用凭证。')
    token = data['tenant_access_token']
    cache.set(cache_key, token, max(1, min(int(data.get('expire', 300)), 7200) - 60))
    return token


def notify_one():
    job = Generation.objects.filter(notify_pending=True).select_related('question').order_by('updated_at').first()
    if not job: return False
    version = job.updated_at
    try:
        token = tenant_token()
        content = json.dumps(card(job), ensure_ascii=False)
        if job.card_message_id:
            response = api_json(BASE + f'im/v1/messages/{job.card_message_id}', {'content': content}, bearer=token, method='PATCH', timeout=15)
        else:
            response = api_json(BASE + 'im/v1/messages?receive_id_type=chat_id', {'receive_id': job.chat_id, 'msg_type': 'interactive', 'content': content, 'uuid': f'faq-ai-{job.pk}'}, bearer=token, timeout=15)
        if response.get('code') != 0: raise IntegrationError('飞书卡片发送失败，请核对发消息权限和机器人可用范围。')
        message_id = job.card_message_id or response.get('data', {}).get('message_id', '')
        if not message_id: raise IntegrationError('飞书未返回消息ID，请核对卡片发送结果。')
        Generation.objects.filter(pk=job.pk).update(card_message_id=message_id)
        Generation.objects.filter(pk=job.pk, updated_at=version).update(notify_pending=False, notification_error='')
    except IntegrationError as exc:
        # Keep the result available in admin. Manual resend prevents an unbounded API retry loop.
        Generation.objects.filter(pk=job.pk, updated_at=version).update(notify_pending=False, notification_error=str(exc))
    return True


@csrf_exempt
@require_POST
def webhook(request):
    try:
        payload = authenticated_payload(request)
        if payload.get('type') == 'url_verification': return JsonResponse({'challenge': str(payload.get('challenge', ''))[:1000]})
        header, event = payload.get('header', {}), payload.get('event', {})
        if header.get('event_type') == 'im.message.receive_v1':
            sender = event.get('sender', {})
            if sender.get('sender_type') != 'user': return JsonResponse({'code': 0})
            message = event.get('message', {})
            if message.get('message_type') == 'file':
                from market.feishu import receive
                receive(sender.get('sender_id', {}).get('open_id',''),message)
                return JsonResponse({'code':0})
            user = member(sender.get('sender_id', {}).get('open_id', ''))
            if message.get('message_type') != 'text': return JsonResponse({'code': 0})
            if not message.get('message_id') or not message.get('chat_id'): raise ValueError()
            if message.get('chat_type') == 'group' and not message.get('mentions'): return JsonResponse({'code': 0})
            text = json.loads(message.get('content', '{}')).get('text', '')
            for mention in message.get('mentions', []): text = text.replace(mention.get('key', '\x00'), '')
            with transaction.atomic():
                receipt = ReceivedMessage.objects.filter(message_id=message['message_id']).first()
                if receipt:
                    return JsonResponse({'code': 0})
                job, created = submit(user, text, channel='feishu', message_id=message['message_id'], chat_id=message['chat_id'])
                ReceivedMessage.objects.create(message_id=message['message_id'], generation=job)
                if not job.chat_id:
                    job.chat_id = message['chat_id']
                    job.save(update_fields=['chat_id', 'updated_at'])
            if not created and job.status not in ['queued', 'processing']:
                Generation.objects.filter(pk=job.pk).update(notify_pending=True, updated_at=timezone.now())
            return JsonResponse({'code': 0})
        if header.get('event_type') == 'card.action.trigger':
            user = member(event.get('operator', {}).get('open_id', ''))
            values = event.get('action', {}).get('value', {})
            action = values.get('action')
            if action not in ['draft', 'publish']: raise ValueError()
            save_faq(int(values['job']), user, publish=action == 'publish')
            return JsonResponse({'toast': {'type': 'success', 'content': 'FAQ已发布。' if action == 'publish' else '已保存草稿，可打开后台编辑。'}})
        return JsonResponse({'code': 0})
    except PermissionDenied:
        return JsonResponse({'error': '无权操作或签名校验失败'}, status=403)
    except ValidationError as exc:
        return JsonResponse({'toast': {'type': 'error', 'content': '；'.join(exc.messages)[:250]}})
    except (ValueError, KeyError, TypeError, Generation.DoesNotExist):
        return JsonResponse({'error': '请求内容无效'}, status=400)
