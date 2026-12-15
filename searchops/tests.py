from datetime import timedelta
from io import StringIO
from ipaddress import ip_network
from types import SimpleNamespace
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings
from django.utils import timezone

from web.models import Article, ResourceType, Route
from .admin import SearchForm
from .management.commands.sync_search import reconcile, submit
from .models import Citation, Page, Receipt, Traffic
from .platforms import key
from .snapshot import snapshot, fingerprint, allowed
from .traffic import aggregate, replace, baidu_dns, ranges

STORAGE = {'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
           'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'}}


@override_settings(STORAGES=STORAGE, SECURE_SSL_REDIRECT=False)
class CatalogueTests(TestCase):
    def test_topics_are_live_only_and_preserve_old_page(self):
        url = '/resources/type/knowledge/'
        self.assertEqual(self.client.get(url).status_code, 404)
        for i in range(11):
            Article.objects.create(kind='resources', resource_type=ResourceType.objects.get(slug='knowledge'),
                                   slug=f'test-{i}', title=f'运输文章{i}', summary='摘要', body='正文',
                                   published=True, published_at=timezone.now())
        self.assertRedirects(self.client.get('/resources/?type=knowledge&page=2'), url+'?page=2', 301)
        self.assertContains(self.client.get(url+'?page=2'), 'https://truck.diwuzhou.cn'+url+'?page=2')
        self.assertContains(self.client.get(url+'?q=无结果'), 'noindex,follow')
        self.assertEqual(self.client.get(url+'?type=ports').status_code, 404)
        self.assertContains(self.client.get('/resources/'), url)
        self.assertIn(url, snapshot())
        Article.objects.filter(slug__startswith='test-').update(published=False)
        self.assertNotContains(self.client.get('/sitemap.xml'), url)
        self.assertEqual(self.client.get(url).status_code, 404)

    def test_inquiry_uses_published_route_and_clean_canonical(self):
        route = Route.objects.create(slug='central-asia', region='asia', title='中亚',
                                     summary='线路摘要', body='线路正文', countries='哈萨克斯坦', published=True)
        self.assertContains(self.client.get(route.get_absolute_url()), '霍尔果斯起运')
        page = self.client.get('/contact/?route=central-asia')
        self.assertContains(page, '<option selected>'+route.title)
        self.assertContains(page, 'noindex,follow')
        self.assertEqual(page.context['canonical'], 'https://truck.diwuzhou.cn/contact/')
        route.published = False
        route.save()
        self.assertEqual(self.client.get('/contact/?route=central-asia').status_code, 404)

    def test_public_proof_and_verification_tags(self):
        with override_settings(ALLOWED_HOSTS=['truck.diwuzhou.cn', 'testserver']):
            proof = '/' + key() + '.txt'
            self.assertEqual(self.client.get(proof, secure=True, HTTP_HOST='truck.diwuzhou.cn').content, key().encode())
            self.assertEqual(self.client.get(proof).status_code, 404)
            self.assertEqual(self.client.get('/'+'0'*64+'.txt', HTTP_HOST='truck.diwuzhou.cn').status_code, 404)
        form = SearchForm({'google': 'abc-123', 'token': 'notapassword', 'quota': 4, 'indexnow': True})
        self.assertTrue(form.is_valid(), form.errors)
        config = form.save()
        self.assertNotIn('notapassword', config.encrypted_token)
        self.assertContains(self.client.get('/'), 'name="google-site-verification" content="abc-123"')
        self.assertNotContains(self.client.get('/'), 'notapassword')
        self.assertNotContains(self.client.get('/news/'), 'google-site-verification')
        self.assertFalse(SearchForm({'baidu': '"><script>', 'quota': 0}).is_valid())
        admin = get_user_model().objects.create_superuser('editor', 'admin@example.org', 'test')
        self.client.force_login(admin)
        path = '/admin/searchops/searchconfig/1/change/'
        self.assertNotContains(self.client.get(path), 'notapassword')
        admin.is_superuser = False
        admin.save()
        self.assertEqual(self.client.get(path).status_code, 403)

    def test_fingerprint_excludes_confirmation_not_observation(self):
        head = SimpleNamespace(description=['摘要'])
        def value(time, count):
            return fingerprint(f'<main id="main">最近采集确认</dt><dd>2026-12-10 {time}（北京时间）{count}辆</main>', head)
        self.assertEqual(value('12:01', 2), value('12:57', 2))
        self.assertNotEqual(value('12:01', 2), value('12:01', 3))

    def test_only_canonical_paths(self):
        for path in ['/admin/', '/faq/preview/2/', '/robots.txt', '/resources/?q=hidden',
                     '//example.com/', '/integrations/foo/', '/media/a.jpg', '/download/foo/']:
            self.assertFalse(allowed(path))
        self.assertIn('url', self.citation_errors())

    def citation_errors(self):
        from django.core.exceptions import ValidationError
        with self.assertRaises(ValidationError) as exc:
            Citation(url='https://truck.diwuzhou.cn/admin/').clean()
        return exc.exception.message_dict


class OutboxTests(TestCase):
    @patch('searchops.management.commands.sync_search.send', return_value=(True, 'HTTP 202'))
    def test_dedupe_changes_and_withdrawals(self, send):
        current = {'/': '1', '/about/': '2'}
        config = reconcile(current)
        self.assertIsNone(submit(config, 'indexnow'))
        updated = {'/': '3', '/resources/': '4'}
        config = reconcile(updated)
        self.assertEqual(submit(config, 'indexnow')[2], 3)
        self.assertCountEqual(Receipt.objects.get().paths, ['/', '/about/', '/resources/'])
        reconcile(updated)
        self.assertIsNone(submit(config, 'indexnow'))
        self.assertEqual(send.call_count, 1)
        self.assertIsNone(submit(config, 'baidu'))

    @patch('searchops.management.commands.sync_search.send', return_value=(False, 'HTTP 429'))
    def test_retry_guard(self, send):
        config = reconcile({'/': '2'}, {'/': '1'})
        submit(config, 'indexnow')
        submit(config, 'indexnow')
        self.assertEqual(send.call_count, 1)
        self.assertGreater(Receipt.objects.get().retry_at, timezone.now())
        self.assertEqual(Page.objects.get().indexnow, '1')

    @patch('searchops.management.commands.sync_search.send', return_value=(True, 'received'))
    def test_quota_and_withdrawal(self, send):
        config = reconcile({'/': '1', '/about/': '2'})
        config.encrypted_token, config.quota = 'placeholder', 1
        config.save()
        config = reconcile({'/': '2', '/contact/': '3'})
        submit(config, 'baidu')
        submit(config, 'baidu')
        self.assertEqual(send.call_count, 1)
        self.assertEqual(Receipt.objects.get().paths, ['/'])

    def test_mass_removal_is_blocked(self):
        reconcile({'/': '1', **{f'/articles/a{i}/': '2' for i in range(20)}})
        with self.assertRaises(CommandError):
            reconcile({'/': '1'})
        self.assertEqual(Page.objects.count(), 21)


class LogTests(TestCase):
    @patch('searchops.traffic.socket.getaddrinfo')
    @patch('searchops.traffic.socket.gethostbyaddr')
    def test_baidu_checks_reverse_boundary_and_forward_ip(self, reverse, forward):
        self.assertFalse(baidu_dns('127.0.0.1'))
        reverse.assert_not_called()
        reverse.return_value = ('x.baidu.com.example.org', [], [])
        self.assertFalse(baidu_dns('123.125.66.120'))
        forward.assert_not_called()
        reverse.return_value = ('crawler.baidu.com.', [], [])
        forward.return_value = [(None, None, None, None, ('123.125.66.121', 0))]
        self.assertFalse(baidu_dns('123.125.66.120'))
        forward.return_value = [(None, None, None, None, ('123.125.66.120', 0))]
        self.assertTrue(baidu_dns('123.125.66.120'))

    @patch('searchops.traffic.FEEDS', {'Googlebot': ('first', 'second')})
    @patch('searchops.traffic.build_opener')
    def test_google_falls_back_and_shares_common_networks(self, build):
        build.return_value.open.side_effect = [TimeoutError(), StringIO('{"prefixes":[{"ipv4Prefix":"192.0.2.0/24"}]}')]
        feeds = ranges()
        self.assertEqual(feeds['GoogleOther'], [ip_network('192.0.2.0/24')])
        self.assertEqual(feeds['Googlebot'], feeds['GoogleOther'])


    def test_log_window_identity_privacy_and_idempotence(self):
        Page.objects.create(path='/routes/asia/', digest='1')
        yesterday = timezone.localdate() - timedelta(days=1)
        stamp = yesterday.strftime('%d/%b/%Y:17:00:00 +0000')
        def line(ua, path, ip='192.0.2.1', code=200, ref='-', tail=''):
            return f'{ip} - - [{stamp}] "GET {path} HTTP/1.1" {code} 12 "{ref}" "{ua}"{tail}\n'
        bot = line('GPTBot', '/routes/asia/?private=abc', tail=' 2.300')
        lines = [bot, bot, line('GPTBot', '/routes/asia/', '198.51.100.1', 404),
                 line('GPTBot', '/admin/'), line('Googlebot', '/faq/preview/1/'),
                 line('Mozilla', '/?utm_source=chatgpt.com'), line('Mozilla', '/about/', ref='https://claude.ai/c/abc'),
                 line('Mozilla', '/about/', ref='https://claude.ai.evil.org/')]
        start, _, rows = aggregate(lines, {'GPTBot': [ip_network('192.0.2.0/24')]})
        replace(start, rows)
        replace(start, rows)
        self.assertEqual(Traffic.objects.count(), 4)
        verified = Traffic.objects.get(identity='匹配平台 IP 段')
        self.assertEqual(verified.day, timezone.localdate())
        self.assertEqual((verified.hits, verified.pages, verified.slow), (2, 1, 2))
        self.assertEqual(verified.slow_paths, {'/routes/asia/': 2.3})
        self.assertEqual(Traffic.objects.get(identity='身份未核验').client_errors, 1)
        self.assertNotIn('abc', str(list(Traffic.objects.values())))
        self.assertNotIn('192.0.2', str(list(Traffic.objects.values())))

    @patch('searchops.management.commands.analyse_search.ranges', return_value={})
    def test_invalid_stream_preserves_history(self, feeds):
        with patch('sys.stdin', StringIO('incomplete\n')), self.assertRaises(CommandError):
            call_command('analyse_search')
