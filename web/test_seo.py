from datetime import timedelta
from io import StringIO
import json,re
from django.core.management import call_command
from django.test import TestCase,override_settings
from django.utils import timezone
from .models import Article,Route,ResourceType,Country
from .templatetags.content import country_link


@override_settings(SECURE_SSL_REDIRECT=False,STORAGES={'default':{'BACKEND':'django.core.files.storage.FileSystemStorage'},'staticfiles':{'BACKEND':'django.contrib.staticfiles.storage.StaticFilesStorage'}})
class PublicSEOTests(TestCase):
    def make_article(self,slug,**kwargs):
        return Article.objects.create(title='公开资料 '+slug,slug=slug,kind='resources',summary='运输资料的公开摘要',body='用于核对来源与适用条件的正文',published=True,published_at=timezone.now(),**kwargs)

    def test_news_hub_exposes_price_and_border_content_without_private_articles(self):
        report=self.make_article('quote');report.kind='news';report.category='参考运价';report.save()
        border=self.make_article('border');border.kind='news';border.category='口岸动态';border.save()
        hidden=self.make_article('draft');hidden.published=False;hidden.save()
        response=self.client.get('/news/')
        self.assertContains(response,report.get_absolute_url())
        self.assertContains(response,border.get_absolute_url())
        self.assertNotContains(response,hidden.get_absolute_url())

    def test_canonical_pagination_and_invalid_urls(self):
        for i in range(11): self.make_article('resource-'+str(i))
        response=self.client.get('/resources/?page=2&utm_source=test')
        self.assertEqual(response.context['canonical'],'https://truck.diwuzhou.cn/resources/?page=2')
        self.assertContains(response,'上一页')
        self.assertNotContains(response,'noindex')
        for path in ['/resources/?page=99999','/resources/?page=-1','/resources/?page=garbage','/resources/?country=invalid','/resources/?type=invalid','/routes/?region=invalid','/prices/?report_page=99999','/faq/?page=99999']:
            self.assertEqual(self.client.get(path).status_code,404,path)
        empty=self.client.get('/resources/?q=missing-content')
        self.assertContains(empty,'noindex,follow')
        self.assertEqual(empty.status_code,200)

    def test_price_report_pagination_keeps_its_own_canonical(self):
        for i in range(11):
            article=self.make_article('price-'+str(i));article.kind='news';article.category='参考运价';article.save()
        page=self.client.get('/prices/?report_page=2&utm_campaign=test')
        self.assertEqual(page.context['canonical'],'https://truck.diwuzhou.cn/prices/?report_page=2')
        self.assertEqual(len(page.context['report_page']),2)

    def test_country_links_for_reports_do_not_point_to_an_empty_resource_filter(self):
        country=Country.objects.create(name='里海方向',slug='cgr-xa')
        article=self.make_article('border');article.kind='news';article.category='口岸动态';article.save();article.countries.add(country)
        self.assertEqual(country_link(article,country),'/news/border-updates/?country=xa')
        self.assertContains(self.client.get('/'),'/news/border-updates/?country=xa')
        response=self.client.get('/resources/?country=cgr-xa')
        self.assertEqual(response.status_code,301)
        self.assertEqual(response['Location'],'/news/border-updates/?country=xa')

    def test_metadata_schema_is_public_consistent_and_safe(self):
        descriptions=[]
        for path in ['/','/about/','/contact/','/routes/','/resources/','/news/','/prices/']:
            response=self.client.get(path);text=response.content.decode()
            descriptions.append(re.search(r'<meta name="description" content="([^"]*)"',text)[1])
            self.assertEqual(text.count('property="og:url"'),1)
            self.assertContains(response,'property="og:image"')
        self.assertEqual(len(descriptions),len(set(descriptions)))
        home=self.client.get('/').content.decode()
        entity=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',home)[1])
        self.assertEqual(entity['@graph'][0]['legalName'],'深圳市昆腾电子商务有限公司')
        article=self.make_article('history',category='参考运价',quote_date=timezone.localdate()-timedelta(days=10))
        article.kind='news';article.save()
        response=self.client.get(article.get_absolute_url())
        self.assertContains(response,'历史报价参考')
        schemas=[json.loads(s) for s in re.findall(r'<script type="application/ld\+json">(.*?)</script>',response.content.decode())]
        self.assertEqual(schemas[0]['publisher']['@type'],'Organization')
        self.assertEqual(schemas[1]['@type'],'BreadcrumbList')

    def test_sitemap_excludes_empty_sections_private_content_and_passes_audit(self):
        self.assertNotContains(self.client.get('/sitemap.xml'),'https://truck.diwuzhou.cn/news/')
        self.make_article('public')
        hidden=self.make_article('hidden');hidden.published=False;hidden.save()
        output=StringIO();call_command('audit_public_seo',stdout=output)
        self.assertEqual(json.loads(output.getvalue())['issues'],[])
        self.assertNotContains(self.client.get('/sitemap.xml'),hidden.get_absolute_url())
        self.assertContains(self.client.get('/llms.txt'),'历史运价不代表当前正式报价')
        robots=self.client.get('/robots.txt')
        self.assertContains(robots,'Disallow: /integrations/')
