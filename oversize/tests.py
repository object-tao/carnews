import json
import re

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import TestCase, override_settings
from django.urls import reverse

from searchops.snapshot import allowed
from web.seo import absolute
from .models import Guide, Rule, Source


@override_settings(SECURE_SSL_REDIRECT=False, STORAGES={
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
})
class CountryGuides(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.editor = get_user_model().objects.create_superuser('rule-editor')
        cls.cn = Guide.objects.get(slug='china')
        cls.kz = Guide.objects.get(slug='kazakhstan')

    def test_public_catalogue(self):
        nav = self.client.get('/routes/')
        self.assertContains(nav, '超限规则')
        url = reverse('oversize-index')
        index = self.client.get(url)
        self.assertContains(index, '国家索引')
        sitemap = self.client.get('/sitemap.xml')
        llms = self.client.get('/llms.txt')
        expected = {'china','kazakhstan','uzbekistan','kyrgyzstan','turkmenistan','tajikistan',
                    'russia','belarus','armenia','georgia','azerbaijan'}
        self.assertEqual(set(Guide.public().values_list('slug', flat=True)), expected)
        for path in [url] + [g.get_absolute_url() for g in Guide.public()]:
            self.assertTrue(allowed(path))
            self.assertContains(index, f'href="{path}"')
            self.assertContains(sitemap, '<loc>https://testserver' + path + '</loc>', count=1)
            self.assertContains(llms, absolute(path) + ')')
        self.assertEqual(self.client.get(url + 'missing/').status_code, 404)

    def test_country_html_and_sources(self):
        for guide in Guide.public():
            with self.subTest(guide=guide.slug):
                url = guide.get_absolute_url()
                response = self.client.get(url)
                self.assertContains(response, f'<h1>{guide.name}公路运输超限规则</h1>', count=1)
                self.assertContains(response, 'rel="canonical" href="' + absolute(url) + '"')
                self.assertContains(response, 'name="keywords"')
                self.assertNotContains(response, 'noindex')
                for anchor in ['height', 'width', 'length', 'weight', 'axle', 'permit', 'faq', 'sources']:
                    self.assertContains(response, f'id="{anchor}"', count=1)
                html = response.content.decode()
                for ref in re.findall(r'href="#([\w-]+)"', html):
                    self.assertIn(f'id="{ref}"', html)
                schemas = [json.loads(block) for block in re.findall(
                    r'<script type="application/ld\+json">(.*?)</script>', html, re.S)]
                self.assertEqual({s['@type'] for s in schemas}, {'WebPage','FAQPage','BreadcrumbList'})
                self.assertFalse(guide.publish(self.editor))

    def test_caveats(self):
        self.assertContains(self.client.get(self.kz.get_absolute_url()), '23.5 吨/组')
        self.assertContains(self.client.get('/routes/oversize-rules/armenia/'), '历史版本')
        self.assertContains(self.client.get('/routes/oversize-rules/turkmenistan/'), '部分限值待核实')
        self.assertContains(self.client.get('/routes/oversize-rules/azerbaijan/'), '低交通流量时段')

    def test_draft_and_release(self):
        original = self.cn.live_id
        self.cn.summary = '工作稿只在预览显示'
        self.cn.save()
        rule = self.cn.rules.get(chapter='faq')
        rule.enabled = False
        rule.save()
        url = self.cn.get_absolute_url()
        preview = reverse('oversize-preview', args=[self.cn.pk])
        self.assertFalse(allowed(preview))
        self.assertEqual(self.client.get(preview).status_code, 302)
        staff = get_user_model().objects.create_user('no-access', is_staff=True)
        self.client.force_login(staff)
        self.assertEqual(self.client.get(preview).status_code, 403)
        self.client.force_login(self.editor)
        response = self.client.get(preview)
        self.assertContains(response, 'noindex,nofollow')
        self.assertContains(response, self.cn.summary)
        self.assertNotContains(response, rule.heading)
        self.assertIn('no-store', response['Cache-Control'])
        self.assertNotContains(self.client.get(url), self.cn.summary)
        self.assertNotContains(self.client.get(reverse('oversize-index')), self.cn.summary)
        self.assertContains(self.client.get(url), rule.heading)
        self.assertTrue(self.cn.publish(self.editor))
        self.assertNotEqual(original, self.cn.live_id)
        self.assertContains(self.client.get(url), self.cn.summary)
        self.assertNotContains(self.client.get(url), rule.heading)
        self.assertNotIn(self.cn.summary, str(self.cn.revisions.get(pk=original).data))
        self.assertFalse(self.cn.publish(self.editor))

    def test_admin_and_withdrawal(self):
        self.client.force_login(self.editor)
        for model in ['guide','rule','source','revision']:
            self.assertEqual(self.client.get(reverse('admin:oversize_' + model + '_changelist')).status_code, 200)
        for obj in [self.cn, self.kz.rules.first(), self.kz.sources.first(), self.cn.live]:
            self.assertEqual(self.client.get(reverse('admin:oversize_' + obj._meta.model_name + '_change',
                                                     args=[obj.pk])).status_code, 200)
        self.client.post(reverse('admin:oversize_guide_changelist'),
                         {'action':'withdraw','_selected_action':self.cn.pk, 'index':0})
        url = self.cn.get_absolute_url()
        self.assertEqual(self.client.get(url).status_code, 404)
        for page in [reverse('oversize-index'), '/sitemap.xml', '/llms.txt', self.kz.get_absolute_url()]:
            self.assertNotContains(self.client.get(page), url)
        self.assertTrue(self.cn.revisions.exists())

    def test_validation(self):
        rule = self.cn.rules.get(chapter='height')
        rule.source = self.kz.sources.first()
        with self.assertRaises(ValidationError):
            rule.full_clean()
        rule.source = None
        with self.assertRaises(ValidationError):
            rule.full_clean()
        rule.basis = 'pending'
        with self.assertRaises(ValidationError):
            rule.full_clean()
        self.cn.slug = 'other'
        with self.assertRaises(ValidationError):
            self.cn.full_clean()
        Rule.objects.filter(guide=self.kz).update(enabled=False)
        with self.assertRaises(ValidationError):
            self.kz.publish(self.editor)
        self.assertTrue(Guide.public().filter(pk=self.kz.pk).exists())

    def test_new_country_has_no_draft_leaks(self):
        guide = Guide.objects.create(slug='example', name='示例国', english='Example', code='XX',
                                     summary='仅测试', note='初版')
        self.assertEqual(self.client.get(guide.get_absolute_url()).status_code, 404)
        self.assertNotContains(self.client.get(reverse('oversize-index')), guide.name)
        Source.objects.create(name='测试来源', url='https://example.org/', edition='数据未发布', guide=guide)
        guide.rules.create(chapter='height', heading='车型', detail='请核实', basis='pending')
        guide.publish(self.editor)
        self.assertContains(self.client.get(guide.get_absolute_url()), guide.name)
        self.assertNotContains(self.client.get(guide.get_absolute_url()), '数据未发布')
