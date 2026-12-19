from django.test import TestCase, override_settings
from django.utils import timezone

from faq.models import Category, Question
from .models import Article, ResourceType, Route


@override_settings(STORAGES={
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
})
class PublicNavigationTests(TestCase):
    def nav(self, url):
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        return response.content.decode().split('<nav id="nav"', 1)[1].split('</nav>', 1)[0]

    def test_resource_urls_follow_public_topics_and_backend_order(self):
        ports = ResourceType.objects.get(slug='ports')
        custom = ResourceType.objects.create(name='补充资料', slug='supplement', order=800)
        article = Article.objects.create(
            slug='port-visit', kind='resources', resource_type=ports, title='口岸走访',
            summary='摘要', body='正文', published=False, published_at=timezone.now(),
        )
        nav = self.nav('/')
        self.assertIn('href="/resources/?type=ports"', nav)
        self.assertNotIn('/resources/type/ports/', nav)
        self.assertIn('href="/resources/?type=supplement"', nav)
        self.assertLess(nav.index(ports.name), nav.index(custom.name))
        article.published = True
        article.save()
        for url in ('/resources/type/ports/', article.get_absolute_url()):
            nav = self.nav(url)
            self.assertIn('href="/resources/type/ports/" aria-current="location"', nav)
            self.assertIn('nav-resources is-current', nav)
        nav = self.nav('/resources/?type=routes')
        self.assertIn('href="/resources/?type=routes" aria-current="location"', nav)
        self.assertEqual(nav.count('aria-expanded="false"'), 4)

    def test_faq_menu_shows_only_enabled_categories(self):
        cat = Category.objects.create(name='口岸现场问答', slug='at-border')
        question = Question.objects.create(category=cat, question='如何办理？', short_answer='示例', published=True)
        for url in [cat.get_absolute_url(), question.get_absolute_url()]:
            nav = self.nav(url)
            self.assertIn('nav-faq is-current', nav)
            self.assertIn(f'href="{cat.get_absolute_url()}" aria-current="location"', nav)
        cat.enabled = False
        cat.save()
        self.assertNotIn(cat.get_absolute_url(), self.nav('/faq/'))

    def test_news_and_region_shortcuts_are_selected_on_detail_pages(self):
        route = Route.objects.create(title='欧洲线路', slug='nav-europe', published=True, region='europe')
        quote = Article.objects.create(
            slug='week-rates', kind='news', title='运价', category='参考运价',
            summary='摘要', body='正文', published=True, published_at=timezone.now(),
        )
        for url, target in [
            (route.get_absolute_url(), '/routes/?region=europe'),
            ('/routes/?region=asia', '/routes/?region=asia'),
            (quote.get_absolute_url(), '/prices/'),
            ('/news/border-updates/?source=cgr', '/news/border-updates/?source=cgr#history'),
            ('/news/border-updates/europe/', '/news/border-updates/europe/'),
        ]:
            with self.subTest(url=url):
                self.assertIn(f'href="{target}" aria-current="location"', self.nav(url))

    def test_resource_filter_is_in_search_and_does_not_leak_into_site_links(self):
        response = self.client.get('/resources/?q=货物&type=vehicles')
        self.assertContains(response, 'action="/resources/"')
        self.assertContains(response, '<option value="vehicles" selected>')
        self.assertNotContains(response, 'class="filters resource-types"')
        self.assertNotIn('q=', self.nav('/resources/?q=货物&type=vehicles'))
