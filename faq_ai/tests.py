import base64
from datetime import timedelta
import hashlib
import json
import os
import time
from unittest.mock import patch
from cryptography.hazmat.primitives import padding
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.exceptions import PermissionDenied, ValidationError
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from faq.models import Category, Question
from web.models import Country
from .feishu import card, notify_one
from .models import Configuration, FeishuMember, Generation, ReceivedMessage
from .service import IntegrationError, call_model, checked_result, process_one, save_faq, submit


RAW = '果斯-海拉吨,13m5轴超高3m，9100kg，价格：15000USD'
FACTS = {'origin': '霍尔果斯', 'destination': '海拉顿', 'country': '阿富汗', 'vehicle': '13米5轴车', 'length_m': '13', 'axles': '5', 'weight_kg': '9100', 'height_m': '3', 'price_usd': '15000', 'question': '霍尔果斯到海拉顿，13米5轴车运输多少钱？', 'alternative_questions': '霍尔果斯到海拉顿卡车什么价格？'}


@override_settings(SECURE_SSL_REDIRECT=False, ARK_API_KEY='test-key', ARK_MODEL='test-model', FEISHU_APP_ID='test-app', FEISHU_APP_SECRET='test-secret', FEISHU_VERIFICATION_TOKEN='test-token', FEISHU_ENCRYPT_KEY='test-encrypt-key', STORAGES={'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'}, 'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'}})
class GenerationTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_superuser('faq-ai-admin', password='test-only')
        self.other = get_user_model().objects.create_superuser('other-admin', password='test-only')
        self.category = Category.objects.get(slug='pricing-and-fees')
        self.country = Country.objects.create(name='阿富汗', slug='afghanistan-test')
        self.config, _ = Configuration.objects.update_or_create(pk=1, defaults={'enabled': True, 'model': 'test-model'})

    def job(self, **kwargs): return submit(self.user, kwargs.pop('raw_text', RAW), **kwargs)[0]

    def generate(self, job=None):
        job = job or self.job()
        with patch('faq_ai.service.call_model', return_value=(FACTS.copy(), {'input_tokens': 100, 'output_tokens': 120}, 'test-model')):
            self.assertTrue(process_one())
        job.refresh_from_db()
        return job

    def test_quote_generation_draft_edit_publish_schema_and_sitemap(self):
        job = self.generate(self.job(source_url='https://example.com/quote'))
        self.assertEqual(job.status, 'ready')
        self.assertEqual(job.result['facts']['height_m'], '3')
        self.assertEqual(job.result['facts']['weight_kg'], '9100')
        self.assertIn('15,000美元/车', job.result['short_answer'])
        self.assertNotIn('15,750', job.result['short_answer'])
        item = save_faq(job.pk, self.user)
        self.assertFalse(item.published)
        self.assertEqual(self.client.get(item.get_absolute_url()).status_code, 404)
        item.question = '霍尔果斯至海拉顿运输价格是多少？'
        item.published = True
        item.save()
        response = self.client.get(item.get_absolute_url())
        self.assertContains(response, '15,000美元/车')
        self.assertContains(response, '货物高度3米')
        self.assertContains(response, 'https://example.com/quote')
        self.assertContains(response, 'FAQPage')
        self.assertNotContains(response, RAW)
        self.assertContains(self.client.get('/sitemap.xml'), item.get_absolute_url())
        self.assertEqual(list(item.countries.values_list('pk', flat=True)), [self.country.pk])

    def test_direct_publish_and_idempotent_repeated_action(self):
        job = self.generate(self.job(auto_publish=True))
        self.assertEqual(job.status, 'done')
        self.assertTrue(job.question.published)
        first = save_faq(job.pk, self.user, publish=True)
        self.assertEqual(save_faq(job.pk, self.user, publish=True).pk, first.pk)
        self.assertEqual(Question.objects.count(), 1)
        same, created = submit(self.user, RAW, auto_publish=False)
        self.assertFalse(created)
        self.assertEqual(same.pk, job.pk)

    def test_bad_amount_missing_weight_unknown_country_never_auto_publish(self):
        for field, value in [('price_usd', '15750'), ('weight_kg', ''), ('country', '模型猜测国家')]:
            with self.subTest(field=field):
                facts = {**FACTS, field: value}
                job = self.job(raw_text=RAW + '\n' + field, auto_publish=True)
                with patch('faq_ai.service.call_model', return_value=(facts, {}, 'test-model')): process_one()
                job.refresh_from_db()
                self.assertEqual(job.status, 'review')
                self.assertTrue(job.issues)
                self.assertIsNone(job.question_id)
                with self.assertRaises(ValidationError): save_faq(job.pk, self.user, publish=True)
        self.assertEqual(Question.objects.count(), 0)

    def test_multiple_prices_need_review_and_tons_convert(self):
        job = self.job(raw_text=RAW + ' 另一个价格：16000USD')
        result, issues = checked_result(job, FACTS)
        self.assertTrue(issues)
        self.assertEqual(result['facts']['price_usd'], '')
        job.raw_text = RAW.replace('9100kg', '9.1吨')
        result, issues = checked_result(job, FACTS)
        self.assertFalse(issues)
        for field, value in [('weight_kg', '13'), ('height_m', '13'), ('axles', '3')]:
            with self.subTest(field=field):
                result, issues = checked_result(job, {**FACTS, field: value})
                self.assertTrue(issues)
                self.assertEqual(result['facts'][field], '')

    def test_similar_question_stops_auto_publication(self):
        Question.objects.create(category=self.category, question=FACTS['question'], short_answer='历史报价', published=True)
        job = self.generate(self.job(auto_publish=True))
        self.assertEqual(job.status, 'ready')
        self.assertTrue(job.duplicate_ids)
        self.assertIsNone(job.question_id)
        self.assertFalse(save_faq(job.pk, self.user).published)

    def test_failures_leave_no_question_and_daily_limit_counts_retry_calls(self):
        job = self.job()
        self.config.daily_limit = 1
        self.config.save()
        with patch('faq_ai.service.call_model', side_effect=IntegrationError('API额度不足')):
            process_one()
        job.refresh_from_db()
        self.assertEqual(job.status, 'failed')
        Generation.objects.filter(pk=job.pk).update(status='queued')
        with patch('faq_ai.service.call_model') as model:
            process_one()
            model.assert_not_called()
        job.refresh_from_db()
        self.assertIn('上限', job.error)
        self.assertFalse(Question.objects.exists())

    def test_disabled_service_and_revoked_permission(self):
        job = self.job()
        self.config.enabled = False
        self.config.save()
        with patch('faq_ai.service.call_model') as model:
            process_one()
            model.assert_not_called()
        job.refresh_from_db()
        self.assertIn('尚未启用', job.error)
        with self.assertRaises(PermissionDenied): submit(get_user_model().objects.create_user('plain'), RAW)
        with self.assertRaises(PermissionDenied): submit(get_user_model().objects.create_user('staff-no-perms', is_staff=True), RAW)

    def test_admin_form_checkbox_csrf_record_preview_and_edit_action(self):
        self.client.force_login(self.user)
        url = reverse('admin:faq_ai_generation_add')
        response = self.client.get(url)
        self.assertContains(response, 'AI生成FAQ')
        self.assertNotContains(response, 'name="auto_publish" checked')
        response = self.client.post(url, {'raw_text': RAW, 'category': self.category.pk, 'quote_date': '2026-12-06', 'fees': '运费及境外转关费'})
        self.assertEqual(response.status_code, 302)
        job = self.generate(Generation.objects.get())
        response = self.client.get(reverse('admin:faq_ai_generation_change', args=[job.pk]))
        self.assertContains(response, '保存草稿并编辑')
        self.assertContains(response, '15,000美元/车')
        response = self.client.post(reverse('admin:faq_ai_generation_operate', args=[job.pk]), {'action': 'draft'})
        self.assertEqual(response.status_code, 302)
        self.assertEqual(Question.objects.count(), 1)
        # Editing the saved draft is authoritative; a stale card cannot publish it.
        with self.assertRaises(ValidationError): save_faq(job.pk, self.user, publish=True)

    def test_staff_cannot_select_publish_without_change_permission_or_view_other_job(self):
        user = get_user_model().objects.create_user('editor', is_staff=True)
        user.user_permissions.add(Permission.objects.get(content_type__app_label='faq', codename='add_question'))
        with self.assertRaises(PermissionDenied): submit(user, RAW, auto_publish=True)
        job = self.generate()
        self.client.force_login(user)
        self.assertEqual(self.client.get(reverse('admin:faq_ai_generation_change', args=[job.pk])).status_code, 302)
        self.assertFalse(Generation.objects.filter(submitted_by=user).exists())

    def event(self, event_type='im.message.receive_v1', **kwargs):
        event = {'sender': {'sender_type': 'user', 'sender_id': {'open_id': 'ou-editor'}}, 'message': {'message_id': kwargs.get('message_id', 'om-original'), 'chat_id': 'oc-chat', 'chat_type': 'p2p', 'message_type': 'text', 'content': json.dumps({'text': kwargs.get('text', RAW)})}}
        if event_type == 'card.action.trigger': event = {'operator': {'open_id': 'ou-editor'}, 'action': {'value': {'action': kwargs.get('action', 'draft'), 'job': kwargs['job']}}}
        return {'header': {'event_type': event_type, 'app_id': 'test-app', 'token': 'test-token'}, 'event': event}

    def post_event(self, data, *, encrypted=False, stale=False, bad_signature=False):
        body = json.dumps(data).encode()
        if encrypted:
            iv = os.urandom(16)
            padder = padding.PKCS7(128).padder()
            plaintext = padder.update(body) + padder.finalize()
            encryptor = Cipher(algorithms.AES(hashlib.sha256(b'test-encrypt-key').digest()), modes.CBC(iv)).encryptor()
            body = json.dumps({'encrypt': base64.b64encode(iv + encryptor.update(plaintext) + encryptor.finalize()).decode()}).encode()
        stamp, nonce = str(int(time.time()) - (600 if stale else 0)), 'test-nonce'
        signature = hashlib.sha256((stamp + nonce + 'test-encrypt-key').encode() + body).hexdigest()
        return self.client.post(reverse('faq-feishu-webhook'), body, content_type='application/json', HTTP_X_LARK_REQUEST_TIMESTAMP=stamp, HTTP_X_LARK_REQUEST_NONCE=nonce, HTTP_X_LARK_SIGNATURE='invalid' if bad_signature else signature)

    def authorize_feishu(self): FeishuMember.objects.create(open_id='ou-editor', user=self.user)

    def test_encrypted_callback_receipts_dedup_and_card_publish_flow(self):
        self.authorize_feishu()
        self.assertEqual(self.post_event(self.event(), encrypted=True).status_code, 200)
        self.assertEqual(self.post_event(self.event(), encrypted=True).status_code, 200)
        self.assertEqual(Generation.objects.count(), 1)
        self.assertEqual(ReceivedMessage.objects.count(), 1)
        job = self.generate(Generation.objects.get())
        self.assertIn('发布FAQ', json.dumps(card(job), ensure_ascii=False))
        with patch('faq_ai.feishu.tenant_token', return_value='private-token'), patch('faq_ai.feishu.api_json', return_value={'code': 0, 'data': {'message_id': 'om-card'}}) as api:
            notify_one()
            self.assertEqual(api.call_args.args[1]['uuid'], f'faq-ai-{job.pk}')
        self.assertEqual(self.post_event(self.event('card.action.trigger', job=job.pk, action='publish')).status_code, 200)
        self.assertEqual(self.post_event(self.event('card.action.trigger', job=job.pk, action='publish')).status_code, 200)
        self.assertEqual(Question.objects.filter(published=True).count(), 1)
        job.refresh_from_db()
        self.assertTrue(job.notify_pending)
        self.assertIn('查看已发布FAQ', json.dumps(card(job), ensure_ascii=False))

    def test_invalid_signature_stale_request_unknown_member_and_app_rejected(self):
        self.authorize_feishu()
        self.assertEqual(self.post_event(self.event(), bad_signature=True).status_code, 403)
        self.assertEqual(self.post_event(self.event(), stale=True).status_code, 403)
        payload = self.event()
        payload['header']['app_id'] = 'wrong-app'
        self.assertEqual(self.post_event(payload).status_code, 403)
        FeishuMember.objects.all().delete()
        self.assertEqual(self.post_event(self.event()).status_code, 403)
        self.assertFalse(Generation.objects.exists())

    def test_receipt_survives_midnight_and_explicit_quote_date_is_used(self):
        self.authorize_feishu()
        text = RAW + ' 报价日期：2026-11-25'
        self.post_event(self.event(text=text))
        job = Generation.objects.get()
        self.assertEqual(str(job.quote_date), '2026-11-25')
        with patch('faq_ai.service.timezone.localdate', return_value=timezone.localdate()+timedelta(days=1)):
            self.post_event(self.event(text=text))
        self.assertEqual(Generation.objects.count(), 1)
        self.post_event(self.event(text=text, message_id='om-duplicate-text'))
        self.assertEqual(ReceivedMessage.objects.count(), 2)
        self.assertEqual(Generation.objects.count(), 1)

    def test_source_and_raw_text_rendered_safely_and_failed_notification_visible(self):
        job = self.generate(self.job(raw_text=RAW + '<script>alert(1)</script>', chat_id='oc-chat'))
        with patch('faq_ai.feishu.tenant_token', side_effect=IntegrationError('飞书凭证未配置')):
            notify_one()
        job.refresh_from_db()
        self.assertIn('未配置', job.notification_error)
        self.assertFalse(job.notify_pending)
        self.client.force_login(self.user)
        response = self.client.get(reverse('admin:faq_ai_generation_change', args=[job.pk]))
        self.assertNotContains(response, '<script>alert(1)</script>')

    def test_responses_api_schema_and_invalid_output(self):
        data = {'output': [{'type': 'message', 'content': [{'type': 'output_text', 'text': json.dumps(FACTS)}]}], 'usage': {'input_tokens': 10}}
        with patch('faq_ai.service.api_json', return_value=data) as api:
            result, usage, model = call_model(self.job(), self.config)
            self.assertEqual(result['price_usd'], '15000')
            self.assertEqual(api.call_args.args[1]['text']['format']['type'], 'json_schema')
        with patch('faq_ai.service.api_json', return_value={'output': []}):
            with self.assertRaises(IntegrationError): call_model(self.job(), self.config)

    @override_settings(ARK_API_KEY='')
    def test_admin_credentials_encrypted_write_only_preserved_and_cleared(self):
        from .credentials import credentials
        self.client.force_login(self.user)
        url = reverse('admin:faq_ai_configuration_change', args=[1])
        data = {'enabled': 'on', 'model': 'test-model', 'daily_limit': 50, 'ark_api_key': 'private-ark-credential', '_save': '保存'}
        self.assertEqual(self.client.post(url, data).status_code, 302)
        self.config.refresh_from_db()
        self.assertNotIn('private-ark-credential', json.dumps(self.config.credentials))
        self.assertEqual(credentials()['ARK_API_KEY'], 'private-ark-credential')
        self.assertNotContains(self.client.get(url), 'private-ark-credential')
        data['ark_api_key'] = ''
        self.client.post(url, data)
        self.assertEqual(credentials()['ARK_API_KEY'], 'private-ark-credential')
        data['clear_credentials'] = ['ARK_API_KEY']
        self.client.post(url, data)
        self.assertEqual(credentials()['ARK_API_KEY'], '')

    def test_handshake_and_ordinary_staff_cannot_manage_credentials(self):
        response = self.post_event({'type': 'url_verification', 'token': 'test-token', 'challenge': 'verify-me'}, encrypted=True)
        self.assertEqual(response.json(), {'challenge': 'verify-me'})
        staff = get_user_model().objects.create_user('staff-credentials', is_staff=True)
        self.client.force_login(staff)
        self.assertEqual(self.client.get(reverse('admin:faq_ai_configuration_change', args=[1])).status_code, 403)
