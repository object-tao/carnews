import json
import time
from datetime import datetime, timedelta

from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from .models import ZoneReport, ZoneRun
from .relay import signature
from .zone_service import MINSK, PORTS, claim, config, finish, worker_key, validate


def sample():
    return [{'port':port, 'trucks':v} for port,v in zip(PORTS, (462,0,0,0,287,447,456))]


@override_settings(STORAGES={
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
}, SECURE_SSL_REDIRECT=False)
class ZoneTests(TestCase):
    def setUp(self):
        self.start = datetime(2026, 1, 2, 0, 5, tzinfo=MINSK)

    def push(self, route, payload, key=None):
        path = reverse('queue-'+route)
        stamp, body = str(int(time.time())), json.dumps(payload).encode()
        return self.client.post(path, body, content_type='application/json', headers={
            'X-Europe-Timestamp':stamp, 'X-Europe-Signature':signature(key or worker_key(),'POST',path,stamp,body)})

    def test_signed_requests_and_replay(self):
        self.assertEqual(self.push('start', {}, 'x'*64).status_code, 403)
        c = config()
        c.requested = True
        c.save()
        run = self.push('start', {}).json()
        self.assertEqual(run['ports'], list(PORTS))
        self.assertIsNone(self.push('start', {}).json()['id'])
        payload = {'id':run['id'], 'rows':sample(), 'read_at':timezone.now().isoformat()}
        for _ in range(2):
            self.assertEqual(self.push('finish',payload).json()['status'],'success')
        report = ZoneReport.objects.get()
        self.assertEqual(report.total,1652)
        self.assertEqual(report.article.countries.count(),4)
        page = self.client.get(report.article.get_absolute_url())
        self.assertContains(page,'queue-posters')
        self.assertContains(page,'FAQPage')
        self.assertContains(self.client.get(reverse('border-updates')+'?source=zone&country=lt'),report.article.title)
        queue = self.client.get(reverse('belarus-queue')+'?country=lt')
        self.assertEqual(queue.context['total'],909)
        self.assertEqual(len(queue.context['series']),30)
        self.assertEqual(queue.context['days'],1)
        self.assertContains(self.client.get('/sitemap.xml'),reverse('belarus-queue'))

    def test_schedule_and_backoff(self):
        start = self.start
        self.assertEqual(start.astimezone(timezone.get_default_timezone()).hour,5)
        self.assertIsNone(claim(start-timedelta(minutes=1)))
        for minute in [0,10,30]:
            now = start+timedelta(minutes=minute)
            current = claim(now)
            self.assertIsNotNone(current)
            self.assertIsNone(claim(now))
            self.assertEqual(finish(current.pk, {'error':'verification'}, now),'failed')
            self.assertIsNone(claim(now+timedelta(minutes=5)))
        self.assertIsNone(claim(start+timedelta(minutes=60)))
        self.assertFalse(ZoneReport.objects.exists())
        self.assertContains(self.client.get(reverse('belarus-queue')), '等待首份完整数据')

    def test_missing_and_bad_counts(self):
        for rows in [sample()[:-1],sample()[:-1]+sample()[:1], *[
            [dict(sample()[0], trucks=x)]+sample()[1:] for x in [-1,None,True,2.5,'0',100001]]]:
            with self.assertRaises(ValueError):
                validate(rows)
        run = claim(self.start)
        self.assertEqual(finish(run.pk,{'id':str(run.pk),'read_at':(self.start-timedelta(days=1)).isoformat(),
                                        'rows':sample()}, self.start),'failed')
        self.assertFalse(ZoneReport.objects.exists())

    def test_no_silent_republication_or_gap_filling(self):
        for day in [0,1,3]:
            now = self.start+timedelta(days=day)
            run = claim(now)
            rows = sample()
            rows[0]['trucks']+=day
            finish(run.pk,{'id':str(run.pk),'read_at':now.isoformat(),'rows':rows},now)
            self.assertEqual(ZoneReport.objects.get(run=run).rows[0]['delta'], '+1' if day==1 else '—')
            self.assertIsNone(claim(now+timedelta(minutes=30)))
        c = config()
        c.auto_publish = False
        c.save()
        now += timedelta(days=1)
        run = claim(now)
        finish(run.pk,{'id':str(run.pk),'read_at':now.isoformat(),'rows':sample()},now)
        self.assertEqual(ZoneReport.public().count(),3)
        self.assertEqual(ZoneRun.objects.filter(status='success').count(),4)
        c.enabled = False
        c.save()
        self.assertIsNone(claim(now+timedelta(days=1)))

    def archive(self, stamp, values, **extra):
        slot = stamp.replace(hour=stamp.hour//2*2, minute=0, second=0, microsecond=0)
        run = ZoneRun.objects.create(date=stamp.date(), started_at=stamp, trigger='requested')
        data = dict(id=str(run.pk), source='gpk', primary='network', revision='b'*40,
                    read_at=stamp.isoformat(), observed_at=slot.isoformat(),
                    rows=[{'port':port,'trucks':n} for port,n in zip(PORTS,values)])
        data.update(extra)
        return finish(run.pk, data, stamp)

    def test_archive_publishes_only_known_numbers_and_separates_clocks(self):
        stamp = timezone.now().astimezone(MINSK).replace(minute=15,second=0,microsecond=0)
        values = [460, None, 0, None, 285, 440, 390]
        self.assertEqual(self.archive(stamp,values),'success')
        report = ZoneReport.objects.get()
        self.assertEqual((report.total,report.coverage),(1575,4))
        self.assertTrue(report.gpk)
        self.assertIsNone(report.rows[2]['trucks'])
        self.assertIsNone(report.rows[2]['avg'])
        self.assertIn('公开转载', report.article.summary)
        self.assertIn('待核实', report.article.body)
        self.assertIn('统计时间',report.article.body)
        self.assertIn('采集时间',report.article.body)
        self.assertNotEqual(report.observed_at,report.run.fetched_at)
        self.assertIn('b'*40,report.article.source)
        # published_at may be ahead of the current minute in this fixture.
        report.article.published_at = timezone.now()
        report.article.save()
        page = self.client.get(report.article.get_absolute_url())
        self.assertContains(page,'gpk.gov.by')
        self.assertContains(page,'公开转载')
        self.assertNotContains(page,'mon.declarant.by')
        pl = self.client.get(reverse('belarus-queue')+'?country=pl')
        self.assertEqual((pl.context['coverage'],pl.context['total']),(1,390))
        self.assertContains(pl,'待核实')
        self.assertNotContains(pl,'None')

    def test_archive_rejects_old_data_bad_revision_and_all_missing(self):
        values = [460,0,None,0,285,440,390]
        for args in [dict(observed_at=(self.start-timedelta(minutes=125)).isoformat()),
                     dict(revision='../../bad'),dict(observed_at=self.start.isoformat())]:
            self.assertEqual(self.archive(self.start,values,**args),'failed')
        self.assertEqual(self.archive(self.start,[0]*7),'failed')
        self.assertFalse(ZoneReport.objects.exists())

    def test_no_mixing_queue_sources_in_statistics(self):
        run = claim(self.start)
        finish(run.pk,dict(id=str(run.pk), read_at=self.start.isoformat(),rows=sample()),self.start)
        self.archive(self.start+timedelta(days=1),[460,0,0,0,285,440,390])
        self.archive(self.start+timedelta(days=2),[450,0,0,0,290,450,420])
        first, second = ZoneReport.objects.filter(source_kind='gpk').order_by('date')
        self.assertEqual(first.rows[0]['delta'],'—')
        self.assertEqual(second.rows[0]['delta'],'-10')
        self.assertEqual(second.rows[0]['avg'],455)
        self.assertEqual(second.rows[1]['days'],0)
