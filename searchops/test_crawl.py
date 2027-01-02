from contextlib import ExitStack, closing
import gzip
from ipaddress import ip_address, ip_network
from pathlib import Path
import sqlite3
import tempfile
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase, override_settings
from django.urls import reverse

from . import crawl_log as logs


def line(ua='GPTBot',path='/routes/',status=200,ref='-',ip='192.0.2.14',hour='23'):
    return (f'{ip} - - [02/Jan/2027:{hour}:01:40 +0800] "GET {path} HTTP/2.0" '
            f'{status} 25 "{ref}" "{ua}" 0.013\n').encode()


class ReaderTests(SimpleTestCase):
    def setUp(self):
        folder=tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder=Path(folder.name)
        self.active=self.folder/'truck.diwuzhou.cn.access.log'
        self.db=self.folder/'monitor.sqlite3'

    def load(self,network=False):
        with ExitStack() as stack:
            return logs.collect(logs.open_sources(stack,self.folder),self.db,network)

    def test_rotation_partial_and_duplicate_lines(self):
        (self.folder/'air.diwuzhou.cn.access.log').write_bytes(line('ClaudeBot'))
        (self.folder/(self.active.name+'.save')).write_bytes(line('ClaudeBot'))
        self.active.write_bytes(line()+line()+line()[:20])
        self.assertEqual(self.load(),2)
        with self.active.open('ab') as f:
            f.write(line()[20:])
        self.assertEqual(self.load(),1)
        self.assertEqual(self.load(),0)
        archive=self.active.rename(str(self.active)+'.1')
        self.active.write_bytes(line('Baiduspider'))
        self.assertEqual(self.load(),1)
        archive.rename(self.folder/'old')
        Path(str(self.active)+'.2.gz').write_bytes(gzip.compress((self.folder/'old').read_bytes()))
        self.assertEqual(self.load(),0)
        self.assertEqual(self.load(),0)

    def test_privacy_and_claims(self):
        self.active.write_bytes(line('Baiduspider/2.0 secret','/admin/customers/secret/?p=private')+
                                line('Browser','/faq/?a=secret',ref='https://chatgpt.com/secret?q=x')+
                                line('Mozilla','/routes/',ref='https://chatgpt.com.evil.test')+
                                line('ClaudeBot','/integrations/feishu/faq/',403,ip='2001:db8:1111:2222::1')+
                                line('Browser','/articles/route/?utm_source=perplexity.ai')+
                                line('ChatGPT-User','/faq/preview/123/')+
                                line('Browser','/static/tiles.png',ref='https://chatgpt.com'))
        self.assertEqual(self.load(),5)
        raw=self.db.read_bytes()
        for text in [b'secret',b'private',b'/admin/',b'192.0.2.14',b'2222::1',b'feishu',b'/preview/',b'utm_source']:
            self.assertNotIn(text,raw)
        self.assertIn(b'2001:db8:1111::/48',raw)
        self.assertIn(b'192.0.2.0/24',raw)
        self.assertIn(b'/[hidden]',raw)

    @patch('searchops.crawl_log.get_ranges',return_value=[ip_network('192.0.2.0/24')])
    def test_network_range_verified_mismatch_and_unavailable(self,get):
        self.active.write_bytes(line()+line(ip='198.51.100.1'))
        self.assertEqual(self.load(True),2)
        get.side_effect=OSError()
        with self.active.open('ab') as stream:
            stream.write(line('OAI-SearchBot'))
        self.assertEqual(self.load(True),1)
        with closing(sqlite3.connect(self.db)) as db:
            self.assertEqual([x[0] for x in db.execute('SELECT identity FROM event ORDER BY id')],
                             ['verified','mismatch','declared'])
        self.assertEqual(get.call_count,2)

    def test_dns_and_agent_boundaries(self):
        key=('Googlebot',ip_address('192.0.2.14'))
        with patch.object(logs.socket,'gethostbyaddr',return_value=('crawl.googlebot.com.',[],[])) as ptr, \
             patch.object(logs.socket,'getaddrinfo',return_value=[(0,0,0,'',('192.0.2.14',0))]) as fwd:
            self.assertEqual(logs.check_dns(key)[0],'verified')
            ptr.return_value=('crawl.googlebot.com.example.org',[],[])
            self.assertEqual(logs.check_dns(key)[0],'mismatch')
            fwd.assert_called_once()
            ptr.side_effect=OSError()
            self.assertEqual(logs.check_dns(key)[0],'declared')
        self.assertIsNone(logs.read_line(line('NotGPTBot'))[1])
        self.assertEqual(logs.location('/resources/3d/flat-17-6/')[1],'page')
        self.assertEqual(logs.location('/sitemap.xml')[1],'meta')


@override_settings(SECURE_SSL_REDIRECT=False,STORAGES={
    'default':{'BACKEND':'django.core.files.storage.FileSystemStorage'},
    'staticfiles':{'BACKEND':'django.contrib.staticfiles.storage.StaticFilesStorage'}})
class MonitorTests(TestCase):
    def setUp(self):
        folder=tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.db=Path(folder.name)/'data.sqlite3'
        self.enterContext(override_settings(CRAWL_DB=self.db))
        self.url=reverse('admin:searchops_monitor')
        self.user=get_user_model().objects.create_superuser(username='monitor')
        self.client.force_login(self.user)
        self.filters={'start':'2027-01-02','end':'2027-01-02'}
        file=Path(folder.name)/'truck.diwuzhou.cn.access.log'
        file.write_bytes(line()*23+line(path='/faq/?token=secret',status=404)+
                         line(path='/routes/',status=503)+line('Googlebot','/sitemap.xml',hour='00')+
                         line('Browser','/news/',ref='https://chatgpt.com/c/private')+
                         line('Claude-User','/static/main.css')+
                         line('GPTBot','/other/secret/')+
                         line().replace(b'02/Jan',b'03/Jan'))
        with ExitStack() as stack:
            logs.collect(logs.open_sources(stack,file.parent),self.db,False)

    def test_totals_filter_and_pages(self):
        page=self.client.get(self.url,self.filters)
        for text in ['搜索与 AI 抓取监测','平台分布','访问趋势','访问明细','查看证据','下一页','已接入']:
            self.assertContains(page,text)
        self.assertNotContains(page,'secret')
        self.assertIn('no-cache',page.headers['Cache-Control'])
        c=page.context['counts']
        self.assertEqual((c['hits'],c['pages'],c['success'],c['paths'],c['referrals']),(29,25,1,2,1))
        self.assertEqual(page.context['errors'][0]['status'],503)
        self.assertEqual(len(page.context['events']),20)
        second=self.client.get(self.url,{**self.filters,'page':'2'})
        self.assertEqual(len(second.context['events']),9)
        search=self.client.get(self.url,{**self.filters,'platform':'OpenAI / ChatGPT','resource':'page',
            'purpose':'training','identity':'declared','q':'/FAQ/','status':'4xx'})
        self.assertEqual(search.context['counts']['hits'],1)
        self.assertEqual(search.context['events'][0]['path'],'/faq/')
        self.assertEqual(self.client.get(self.url,{**self.filters,'q':'%'}).context['counts']['hits'],0)
        self.assertEqual(self.client.get(self.url,{**self.filters,'q':"' OR 1=1 --"}).context['counts']['hits'],0)
        self.assertEqual(self.client.get(self.url,{**self.filters,'q':'/news/'}).context['counts']['pages'],0)

    def test_permissions_dates_and_offline(self):
        self.client.logout()
        self.assertEqual(self.client.get(self.url).status_code,302)
        staff=get_user_model().objects.create_user(username='staff',is_staff=True)
        self.client.force_login(staff)
        self.assertEqual(self.client.get(self.url).status_code,403)
        self.client.force_login(self.user)
        invalid=self.client.get(self.url,{'start':'2027-01-02','end':'2026-01-02'})
        self.assertContains(invalid,'开始日期应早于')
        self.assertNotContains(invalid,'查看证据')
        with closing(sqlite3.connect(self.db)) as db, db:
            db.execute('UPDATE sync SET refreshed=1000')
        self.assertContains(self.client.get(self.url,{'range':'7'}),'同步需检查')
        self.db.unlink()
        self.assertContains(self.client.get(self.url),'待接入')
        self.assertFalse(self.db.exists())
