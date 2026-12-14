import base64
from datetime import datetime,timedelta,timezone as dt_timezone
import gzip
import hashlib
import json
from tempfile import TemporaryDirectory
import time
from uuid import uuid4
from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.test import TestCase,override_settings
from django.urls import reverse
from django.utils import timezone
from web.models import Article
from .models import Checkpoint,CollectionRun,CollectorSettings,DailyReport,Observation
from .parser import parse_bulletins,SourceError
from .relay import signature
from .service import ingest,publish_daily

STAMP=datetime(2026,12,11,8,15,tzinfo=dt_timezone.utc)


def page(text=None,stamp=STAMP,post=12345):
    text=text or '🚛 Перед польским переходом Кукурыки (Козловичи) фиксируется 2 580 грузовиков. За сутки пропустили 47% фур.<br>Перед Патерниеки (Григоровщина) фиксируется 378 грузовиков. За 24 часа пропустили 46 грузовиков.'
    return f'<html><div class="tgme_widget_message" data-post="gpkgovby/{post}"><div class="tgme_widget_message_text js-message_text">{text}</div><a><time datetime="{stamp.isoformat()}">10:15</time></a></div></html>'


@override_settings(SECURE_SSL_REDIRECT=False,EUROPE_RELAY_TOKEN='test-relay-token-which-is-at-least-32-bytes',STORAGES={'default':{'BACKEND':'django.core.files.storage.FileSystemStorage'},'staticfiles':{'BACKEND':'django.contrib.staticfiles.storage.StaticFilesStorage'}})
class EuropeTests(TestCase):
    def setUp(self):
        self.temp=TemporaryDirectory()
        self.data=override_settings(DATA_DIR=__import__('pathlib').Path(self.temp.name));self.data.enable()
        self.addCleanup(self.temp.cleanup);self.addCleanup(self.data.disable)
        self.config=CollectorSettings.objects.get(pk=1)
        self.now=STAMP+timedelta(hours=3)

    def payload(self,html=None,now=None,delivery=None):
        now=now or self.now
        return {'version':1,'delivery_id':str(delivery or uuid4()),'fetched_at':now.isoformat(),'source_url':'https://t.me/s/gpkgovby','html_gzip_base64':base64.b64encode(gzip.compress((html or page()).encode())).decode()}

    def collect(self,html=None,now=None):
        data=self.payload(html,now)
        return ingest(data,body_hash=hashlib.sha256(json.dumps(data).encode()).hexdigest(),now=now or self.now)[0]

    def test_parser_separates_queue_percentages_and_actual_throughput(self):
        rows={row['port']:row for row in parse_bulletins(page(),now=self.now)}
        self.assertEqual(rows['kozlovichi']['queue_count'],2580)
        self.assertIsNone(rows['kozlovichi']['throughput_24h'])
        self.assertEqual(rows['grigorovshchina']['queue_count'],378)
        self.assertEqual(rows['grigorovshchina']['throughput_24h'],46)
        self.assertIn('未给出精确起止',rows['grigorovshchina']['throughput_window'])

    def test_parser_preserves_estimates_and_ignores_passenger_cars(self):
        text='🚛 Перед Кукурыки (Козловичи) фиксируется более 2 580 грузовиков.<br>Перед Патерниеки (Григоровщина) фиксируется около 378 грузовиков.<br>🚗 Перед Кукурыки (Козловичи) фиксируется 10 авто.'
        rows={r['port']:r for r in parse_bulletins(page(text),now=self.now)}
        self.assertEqual(rows['kozlovichi']['queue_count'],2580)
        self.assertEqual(rows['kozlovichi']['queue_qualifier'],'more_than')
        self.assertEqual(rows['grigorovshchina']['queue_qualifier'],'about')

    def test_combined_crossings_reverse_direction_and_bad_html_rejected(self):
        for text in ['🚛 Перед Кукурыки и Бобровники фиксируется 2 580 грузовиков.','🚛 Из Польши перед Кукурыки фиксируется 2580 грузовиков.','🚗 Перед Кукурыки фиксируется 12 авто.']:
            with self.subTest(text=text):
                with self.assertRaises(SourceError): parse_bulletins(page(text),now=self.now)
        with self.assertRaises(SourceError): parse_bulletins('<html>challenge</html>',now=self.now)

    def test_dedup_repeated_delivery_and_content_keeps_observation_versions(self):
        data=self.payload();digest=hashlib.sha256(json.dumps(data).encode()).hexdigest()
        first,created=ingest(data,body_hash=digest,now=self.now)
        same,created=ingest(data,body_hash=digest,now=self.now)
        self.assertFalse(created);self.assertEqual(first.pk,same.pk)
        self.collect(now=self.now+timedelta(hours=1))
        self.assertEqual(Observation.objects.count(),2)

        self.assertEqual(CollectionRun.objects.count(),2)
        self.assertEqual(first.observations.count(),2)
        changed=page('🚛 Перед Кукурыки (Козловичи) фиксируется 2700 грузовиков.<br>Перед Патерниеки (Григоровщина) фиксируется 400 грузовиков.',post=12346)
        self.collect(changed)
        self.assertEqual(Observation.objects.count(),4)
        self.assertEqual(set(first.observations.values_list('queue_count',flat=True)),{2580,378})
        with self.assertRaises(SourceError): ingest(data,body_hash='changed',now=self.now)

    def test_failures_and_stale_sources_keep_previous_valid_data_without_filling_zero(self):
        self.collect()
        failed=self.collect('<html>upstream unavailable</html>')
        self.assertEqual(failed.status,'failed')
        self.assertEqual(Observation.objects.count(),2)
        failed=self.collect(page(stamp=STAMP-timedelta(days=3)))
        self.assertEqual(failed.status,'stale')
        self.assertEqual(Observation.objects.count(),4)
        self.assertIsNone(publish_daily(now=self.now,force=True))

    def test_old_bulletin_is_a_successful_check_without_a_fresh_report(self):
        self.collect()
        later=self.now+timedelta(days=3)
        stale=self.collect(now=later)
        self.assertEqual(stale.status,'stale')
        self.assertEqual(Observation.objects.count(),2)
        self.assertEqual(stale.observations.count(),2)
        self.assertEqual(Observation.objects.first().last_seen,later)
        self.assertIsNone(publish_daily(now=later,force=True))
        self.assertEqual(Article.objects.count(),0)
        self.assertContains(self.client.get(reverse('europe-border-updates')),'最近执行检查')

    @patch('europe_borders.dispatch.build_opener')
    def test_server_dispatch_throttle_and_repository_bound_request(self,opener):
        from .dispatch import dispatch_collection,API
        from .credentials import encrypt
        self.config.encrypted_dispatch_token=encrypt('github_pat_test-only')
        self.config.save()
        opener.return_value.open.return_value.__enter__.return_value.status=204
        self.assertEqual(dispatch_collection(now=self.now),'dispatched')
        request=opener.return_value.open.call_args.args[0]
        self.assertEqual(request.full_url,API)
        self.assertEqual(json.loads(request.data),{'ref':'main'})
        self.assertEqual(dispatch_collection(now=self.now+timedelta(minutes=10)),'pending')
        self.assertEqual(opener.return_value.open.call_count,1)
        self.assertEqual(dispatch_collection(now=self.now+timedelta(hours=1)),'dispatched')
        self.collect(now=self.now+timedelta(hours=1))
        self.assertEqual(dispatch_collection(now=self.now+timedelta(hours=1,minutes=20)),'recent')

    @patch('europe_borders.dispatch.build_opener')
    def test_dispatch_accepts_current_github_run_acknowledgement(self,opener):
        from .dispatch import dispatch_collection
        response=opener.return_value.open.return_value.__enter__.return_value
        response.status=200
        response.read.return_value=b'{"workflow_run_id":123456}'
        with override_settings(EUROPE_DISPATCH_TOKEN='test-only'):
            self.assertEqual(dispatch_collection(now=self.now,force=True),'dispatched')
            response.read.return_value=b'{"message":"invalid acknowledgement"}'
            self.assertEqual(dispatch_collection(now=self.now+timedelta(hours=1),force=True),'unconfigured')

    @patch('europe_borders.dispatch.build_opener')
    def test_dispatch_errors_are_redacted_and_old_data_preserved(self,opener):
        from urllib.error import HTTPError
        from .dispatch import dispatch_collection,API
        self.collect()
        with override_settings(EUROPE_DISPATCH_TOKEN='test-secret-must-not-appear'):
            opener.return_value.open.side_effect=HTTPError(API,403,'test-secret-must-not-appear',{},None)
            self.assertEqual(dispatch_collection(now=self.now,force=True),'failed')
        self.config.refresh_from_db()
        self.assertIn('403',self.config.dispatch_message)
        self.assertNotIn('test-secret',self.config.dispatch_message)
        self.assertEqual(Observation.objects.count(),2)

        with override_settings(EUROPE_DISPATCH_TOKEN='invalid-secret-header'):
            opener.return_value.open.side_effect=ValueError('Invalid header value: invalid-secret-header')
            self.assertEqual(dispatch_collection(now=self.now,force=True),'unconfigured')
        self.config.refresh_from_db()
        self.assertNotIn('invalid-secret-header',self.config.dispatch_message)

    def test_dispatch_admin_credential_is_encrypted_write_only(self):
        from .admin import SettingsForm
        from .credentials import dispatch_token
        token='github_pat_test_dedicated_token'
        form=SettingsForm({'enabled':'on','auto_publish':'on','daily_time':'18:00','max_source_age_hours':36,'dispatch_token':token},instance=self.config)
        self.assertTrue(form.is_valid(),form.errors)
        obj=form.save()
        self.assertNotIn(token,obj.encrypted_dispatch_token)
        self.assertEqual(dispatch_token(obj),token)
        self.client.force_login(get_user_model().objects.create_superuser('dispatch-admin',password='test-only'))
        response=self.client.get('/admin/europe_borders/collectorsettings/1/change/')
        self.assertContains(response,'保存并立即启动采集')
        self.assertNotContains(response,token)
        bad=SettingsForm({'enabled':'on','daily_time':'18:00','max_source_age_hours':36,'dispatch_token':'gho_broad_account_credential'},instance=obj)
        self.assertFalse(bad.is_valid())

    def test_daily_schedule_idempotence_metadata_and_article_country_tags(self):
        self.collect()
        self.assertIsNone(publish_daily(now=STAMP+timedelta(minutes=10))) # 16:25 Beijing
        report=publish_daily(now=self.now) # 19:15 Beijing
        self.assertTrue(report.article.published)
        self.assertEqual(report.observations.count(),2)
        initial=report.article.published_at
        again=publish_daily(now=self.now+timedelta(minutes=1))
        self.assertEqual(report.pk,again.pk)
        self.assertEqual(Article.objects.count(),1)
        self.assertEqual(initial,again.article.published_at)
        self.assertIn('暂无数据',report.article.body)
        self.assertIn('2580',report.article.body)
        self.assertNotIn('47%',report.article.body)
        self.assertEqual(set(report.article.countries.values_list('name',flat=True)),{'波兰','拉脱维亚','白俄罗斯'})
        self.assertIn('官方通报发布时间',report.article.body)

    def test_draft_can_later_publish_without_content_change_and_manual_hold_respected(self):
        self.collect()
        self.config.auto_publish=False;self.config.save()
        report=publish_daily(now=self.now)
        self.assertFalse(report.article.published)
        self.config.auto_publish=True;self.config.save()
        report=publish_daily(now=self.now)
        self.assertTrue(report.article.published)
        report.publication_hold=True;report.save()
        report.article.published=False;report.article.save()
        self.assertFalse(publish_daily(now=self.now).article.published)

    def test_partial_collection_shows_available_port_but_does_not_publish_report(self):
        self.collect()
        partial=self.collect(page('🚛 Перед Кукурыки (Козловичи) фиксируется 2600 грузовиков.'))
        self.assertEqual(partial.status,'partial')
        self.assertIsNone(publish_daily(now=self.now,force=True))
        self.assertEqual(Observation.objects.count(),3)

    def test_disabled_monitoring_and_data_size_validation(self):
        self.config.enabled=False;self.config.save()
        run,created=ingest(self.payload(),body_hash='unused',now=self.now)
        self.assertIsNone(run);self.assertFalse(created)
        self.config.enabled=True;self.config.save()
        payload=self.payload();payload['html_gzip_base64']='invalid'
        run,_=ingest(payload,body_hash='invalid',now=self.now)
        self.assertEqual(run.status,'failed')
        self.assertEqual(Observation.objects.count(),0)

    def request(self,payload=None,*,bad=False,old=False,path=None):
        path=path or reverse('europe-relay-ingest')
        body=json.dumps(payload).encode() if payload is not None else b''
        method='POST' if payload is not None else 'GET'
        stamp=str(int(time.time())-(600 if old else 0))
        sig=signature('test-relay-token-which-is-at-least-32-bytes',method,path,stamp,body)
        return self.client.generic(method,path,body,content_type='application/json',HTTP_X_EUROPE_TIMESTAMP=stamp,HTTP_X_EUROPE_SIGNATURE='bad' if bad else sig)

    def test_signed_callbacks_reject_forgery_replay_time_and_cross_path(self):
        payload=self.payload(now=timezone.now())
        self.assertEqual(self.request(payload,bad=True).status_code,403)
        self.assertEqual(self.request(payload,old=True).status_code,403)
        self.assertEqual(CollectionRun.objects.count(),0)
        response=self.request(None,path=reverse('europe-relay-config'))
        self.assertTrue(response.json()['enabled'])

    def test_signed_live_payload_is_idempotent(self):
        now=timezone.now()
        payload=self.payload(page(stamp=now),now=now)
        response=self.request(payload)
        self.assertEqual(response.status_code,200)
        self.assertEqual(response.json()['status'],'success')
        response=self.request(payload)
        self.assertFalse(response.json()['created'])
        self.assertEqual(Observation.objects.count(),2)

    def test_dashboard_history_country_and_date_filters_and_no_raw_content(self):
        self.collect()
        response=self.client.get(reverse('europe-border-updates'))
        self.assertContains(response,'2580')
        self.assertContains(response,'暂无数据')
        self.assertNotContains(response,'Перед')
        self.assertNotContains(response,'html_gzip')
        response=self.client.get(reverse('europe-border-updates')+'?country=poland')
        self.assertContains(response,'卡兹洛维奇')
        self.assertNotContains(response,'格里戈洛夫希奇纳')
        self.assertContains(response,'noindex,follow')
        self.assertEqual(self.client.get(reverse('europe-border-updates')+'?country=invalid').status_code,400)
        self.assertEqual(self.client.get(reverse('europe-border-updates')+'?date=bad').status_code,400)

    def test_public_article_seo_sitemap_border_list_and_private_preview(self):
        now=timezone.now()
        self.collect(page(stamp=now),now=now)
        report=publish_daily(now=now,force=True)
        response=self.client.get(report.article.get_absolute_url())
        self.assertContains(response,'Article')
        self.assertContains(response,'t.me/gpkgovby/12345')
        self.assertNotContains(response,'Перед')
        self.assertContains(self.client.get('/sitemap.xml'),report.article.get_absolute_url())
        self.assertContains(self.client.get('/news/border-updates/?source=europe'),report.article.title)
        self.assertContains(self.client.get('/news/border-updates/?country=pl'),report.article.title)
        self.assertEqual(self.client.get(reverse('europe-border-preview',args=[report.pk])).status_code,404)
        admin=get_user_model().objects.create_superuser('europe-test',password='test-only')
        self.client.force_login(admin)
        preview=self.client.get(reverse('europe-border-preview',args=[report.pk]))
        self.assertEqual(preview['X-Robots-Tag'],'noindex, nofollow')
        self.assertIn('no-store',preview['Cache-Control'])
        self.assertNotContains(preview,'hm.baidu.com/hm.js')
