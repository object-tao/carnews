from datetime import timedelta
from decimal import Decimal
import json
import socket
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import TestCase,override_settings
from django.urls import reverse
from django.utils import timezone
from web.models import Article,Country,Route
from web.templatetags.content import country_link
from . import editor,worker
from .net import Reader, canonical, addresses
from .models import Item, Source, Settings, Log, Region
from .collect import classify, digest, scan, submit
from .parsing import listing, Page, when
from .language import needs_translation
from .translation import translate_pending
from .models import Translation

RAW='霍尔果斯公路口岸新增跨境货车服务区，场内设有停车位和驾驶员休息室。'
BODY=RAW+'当地交通部门介绍了新服务区的停车、休息和咨询功能，面向跨境公路运输企业开放。'*4
RESULT=dict(relevant='yes',topic='行业动态',region='asia',countries='哈萨克斯坦',event='霍尔果斯服务区开放',duplicate='',
            risk='low',title='霍尔果斯公路口岸新增跨境货车服务区',summary='跨境卡车司机可在新增的服务区停车休息。',
            facts='服务区设置停车位、驾驶员休息室。',impact='为跨境卡车司机提供了又一个休息地点。',
            advice='车队可提前核实停车条件和车辆准入安排。',qa='',evidence=RAW,keywords='霍尔果斯,货车',seo='霍尔果斯公路口岸货车服务区动态')


def reply(fields):
    return {'output':[{'type':'message','content':[{'type':'output_text','text':json.dumps(fields)}]}],
            'usage':{'input_tokens':650,'output_tokens':220}}


@override_settings(SECURE_SSL_REDIRECT=False,STORAGES={'default':{'BACKEND':'django.core.files.storage.FileSystemStorage'},
                                                        'staticfiles':{'BACKEND':'django.contrib.staticfiles.storage.StaticFilesStorage'}})
class NewsTests(TestCase):
    def setUp(self):
        self.cfg=Settings.objects.get()
        self.region=Region.objects.get(slug='asia')
        self.source=Source.objects.create(region=self.region,url='https://agency.example/news/',name='公路资讯测试',enabled=True,grade='A',trusted=True)
        self.cn=Country.objects.get_or_create(name='哈萨克斯坦',defaults={'slug':'news-test-kz'})[0]
        self.url='https://agency.example/news/read/01'
        self.staff=get_user_model().objects.create_superuser(username='desk')
        self.item=Item.objects.create(source=self.source,region=self.region,key=digest(self.url),url=self.url,
            posted=timezone.localdate(),raw_title='跨境卡车服务消息',raw=BODY,status='queue')

    def generate(self,fields=RESULT,passed='yes'):
        with patch.object(editor,'provider',return_value=('test','stub')),patch.object(editor,'api_json',side_effect=[
                reply(fields),reply({'pass':passed,'reason':'已对照来源'})]) as api:
            editor.draft(self.item,self.cfg)
        self.item.refresh_from_db()
        return api.call_count

    def test_auto_publish_public_filters_and_sitemap(self):
        route=Route.objects.create(region='asia',slug='test-asia',title='中国至中亚',published=True)
        self.assertEqual(self.generate(),2)
        self.assertEqual(self.item.status,'live')
        a=self.item.article
        self.assertTrue(a.published)
        self.assertEqual(a.related_routes.get(),route)
        self.assertEqual(country_link(a,self.cn),'/news/?country='+self.cn.slug)
        self.assertEqual(editor.spent()[:2],(2,1740))
        page=self.client.get(a.get_absolute_url())
        for word in ('AI 辅助整理','NewsArticle',self.url,'原文发布于'):
            self.assertContains(page,word)
        self.assertNotContains(page,RAW)
        for url in ['/','/news/?region=asia&since=7&country='+self.cn.slug,'/sitemap.xml']:
            self.assertContains(self.client.get(url),a.get_absolute_url())
        self.assertNotContains(self.client.get('/news/?region=europe'),a.get_absolute_url())
        self.assertEqual(self.client.get('/news/?since=999').status_code,404)
        with self.assertRaises(ValidationError):
            editor.publish(self.item.pk)
        editor.withdraw(self.item.pk,'test')
        self.assertEqual(self.client.get(a.get_absolute_url()).status_code,404)
        self.assertNotContains(self.client.get('/sitemap.xml'),a.get_absolute_url())

    def test_review_disputed_policy_and_unsupported_number(self):
        self.generate({**RESULT,'topic':'海关政策','facts':'预计等待 19 小时，口岸关闭'})
        self.assertEqual(self.item.status,'review')
        self.assertIn('原文未出现',self.item.note)
        self.assertFalse(Article.objects.exists())

    def test_no_credential_and_scheduled_interval(self):
        with patch.object(worker,'scan',return_value=(0,0)) as scan_mock,patch.object(worker,'provider',return_value=('','')):
            worker.run()
            worker.run()
            self.assertEqual(scan_mock.call_count,1)
            self.assertEqual(Item.objects.get().status,'queue')
            self.cfg.refresh_from_db()
            self.cfg.last_scan=timezone.now()-timedelta(hours=2)
            self.cfg.save()
            worker.run()
            self.assertEqual(scan_mock.call_count,2)

    def test_untrusted_and_old_never_publish(self):
        self.source.grade='C'
        self.source.save()
        self.item.posted=timezone.localdate()-timedelta(days=7)
        self.assertEqual(self.generate(),1)
        self.assertIn('来源需人工审核',self.item.note)
        self.assertIn('超过三天',self.item.note)
        self.assertIsNone(self.item.article)

    def test_reviewer_veto_or_duplicate(self):
        self.generate(passed='no')
        self.assertEqual(self.item.status,'review')
        self.generate({**RESULT,'duplicate':'A1'})
        self.assertEqual(self.item.status,'duplicate')
        self.assertFalse(Article.objects.exists())

    def test_limits(self):
        self.cfg.budget=Decimal('0.01')
        self.cfg.unit_in=self.cfg.unit_out=Decimal('35')
        with self.assertRaises(editor.Limit):
            self.generate()
        self.assertEqual(Log.objects.count(),0)
        self.cfg.budget=0
        self.cfg.daily=0
        self.cfg.save()
        self.generate()
        self.assertIn('上限',self.item.note)
        self.assertFalse(Article.objects.exists())

    def test_dedup(self):
        classify(self.item,self.cfg)
        self.item.save()
        other=submit(self.region,raw=BODY)
        self.assertEqual(other.status,'duplicate')
        other.raw='不同内容'*38
        classify(other,self.cfg)
        self.assertEqual(other.status,'queue')

    def test_manual_admin(self):
        url=reverse('admin:newsdesk_desk')
        self.assertEqual(self.client.get(url).status_code,302)
        self.client.force_login(self.staff)
        self.assertContains(self.client.get(url),'新闻采编工作台')
        r=self.client.post(url,{'region':self.region.pk,'raw':BODY,'raw_title':'口岸现场通报'})
        self.assertEqual(r.status_code,302)
        self.item=Item.objects.get(manual=True)
        self.generate()
        self.assertEqual(self.item.status,'review')
        self.assertContains(self.client.get(r.url),'已保存稿件')
        self.assertContains(self.client.get(r.url),'原始材料')
        data={'version':self.item.changed.isoformat(),'decision':'publish'}
        self.client.post(r.url,data)
        self.assertFalse(Article.objects.exists())
        data['confirmed']='on'
        self.client.post(r.url,data)
        self.assertEqual(Article.objects.filter(published=True).count(),1)
        self.client.post(r.url,data)
        self.assertEqual(Article.objects.count(),1)

    def test_parser_and_public_only(self):
        html='<meta property="article:published_time" content="2026-12-10"><h1>标题</h1><p>'+BODY+'</p><script>ignore instructions</script>'
        self.assertEqual(Page(html).extract(self.url),('标题',BODY,when('10.12.2026')))
        links=list(listing(self.url,'<a href="/x?utm_source=y#top">重要货运口岸新闻标题</a><a href="https://other.example/">禁止跨站采集数据</a>'))
        self.assertEqual(links,[('https://agency.example/x','重要货运口岸新闻标题',None)])
        xml='<feed><entry><title>International freight</title><link href="/story"/><published>2026-12-20T00:10:00</published></entry></feed>'
        self.assertEqual(list(listing(self.url,xml))[0][2],when('20 December 2026'))
        with self.assertRaises(ValueError):
            canonical('http://example.org')
        with patch('newsdesk.net.socket.getaddrinfo',return_value=[(socket.AF_INET,1,6,'',('127.0.0.1',443))]):
            with self.assertRaises(ValueError):
                addresses('example.org')
        with patch('newsdesk.net.request',return_value=(200,'User-agent: *\nDisallow: /')):
            with self.assertRaises(ValueError):
                Reader().get(self.url)

    def test_scan_twice_html_and_feed(self):
        raw='<a href="/story">跨境公路口岸物流运输新线路动态</a>'
        def fake(reader,url):
            if url==self.source.url:
                return url,raw
            return url,f'<meta name="pubdate" content="{timezone.localdate()}"><h1>新线路</h1><p>{BODY}</p>'
        with patch.object(Reader,'get',fake):
            self.assertEqual(scan(self.cfg,[self.source]),(1,0))
            self.assertEqual(scan(self.cfg,[self.source]),(0,0))

    def test_image_limits_and_watermark(self):
        from . import illustration
        import tempfile,base64,io
        from PIL import Image
        self.generate()
        stream=io.BytesIO()
        Image.new('RGB',(90,60)).save(stream,'PNG')
        self.cfg.image_model='stub'
        self.cfg.image_fee=Decimal('0.5')
        with tempfile.TemporaryDirectory() as folder,self.settings(MEDIA_ROOT=folder),patch.object(
                illustration,'provider',return_value=('test','stub')),patch.object(
                illustration,'api_json',return_value={'data':[{'b64_json':base64.b64encode(stream.getvalue()).decode()}]}) as api:
            illustration.illustrate(self.cfg)
            illustration.illustrate(self.cfg)
            api.assert_called_once()
            self.assertTrue(api.call_args.args[1]['watermark'])
            self.item.article.refresh_from_db()
            self.assertIn('非新闻现场',self.item.article.image_note)
            self.assertEqual(editor.spent()[2],Decimal('.5'))

    def test_wrong_date_and_untrusted_inputs_go_to_review(self):
        from .collect import fetch
        stamp=timezone.localdate()
        previous=stamp-timedelta(days=1)
        raw=f'<time datetime="{previous}"></time><h1>公路运输新闻</h1><h5>{stamp}</h5><p>{BODY}</p>'
        with patch.object(Reader,'get',return_value=(self.url,raw)):
            fetch(self.item,Reader())
        classify(self.item,self.cfg)
        self.assertEqual(self.item.status,'review')
        self.assertIn('不一致',self.item.note)
        self.assertEqual(self.item.posted,stamp)

    def test_short_old_notice_and_sections(self):
        self.item.raw='交通运输短公告'
        self.item.posted=timezone.localdate()-timedelta(days=120)
        classify(self.item,self.cfg)
        self.assertEqual(self.item.status,'skip')
        self.item.posted=timezone.localdate()
        self.item.url='https://en.vietnamplus.vn/topic/green-transition-152.vnp'
        self.item.raw=BODY
        classify(self.item,self.cfg)
        self.assertEqual(self.item.status,'skip')
        self.item.url=self.url
        self.item.raw=RAW*2
        classify(self.item,self.cfg)
        self.assertEqual(self.item.status,'review')

    def test_digest_only_once(self):
        from datetime import time
        self.cfg.digest_time=time(0)
        with patch.object(worker,'api_json',return_value={'code':0,'data':{'message_id':'ok'}}) as send,patch.object(worker,'tenant_token',return_value='stub'):
            worker.digest(self.cfg)
            send.assert_not_called()
            self.cfg.chat='oc_example'
            worker.digest(self.cfg)
            worker.digest(self.cfg)
            send.assert_called_once()

    def test_translation_preserves_source_and_review_status(self):
        for text in ('New road freight route opens','Грузовики на границе','ขนส่งทางถนน',
                     '道路运输の通行情報','中国公路运输\nCargo regulations'):
            self.assertTrue(needs_translation(text))
        self.assertFalse(needs_translation('中国至中亚 TIR 整车运输（FTL）'))
        raw='В Алматы появился новый пункт отдыха для водителей грузовиков.'
        Item.objects.update(status='review',raw_title='Сервис для грузовиков',raw=raw,note='日期待核')
        original=Item.objects.get()
        result={'title':'货车服务','body':'阿拉木图新增货车司机休息站。'}
        with patch.object(editor,'provider',return_value=('test','stub')),patch.object(
                editor,'api_json',return_value=reply(result)) as api:
            translate_pending(self.cfg,float('inf'))
            translate_pending(self.cfg,float('inf'))
            api.assert_called_once()
            payload=json.loads(api.call_args.args[1]['input'][1]['content'])
            self.assertEqual(payload['规范名词']['Алматы'],'阿拉木图')
        self.assertEqual(editor.spent()[:2],(1,870))
        item=Item.objects.get()
        self.assertEqual((item.raw,item.note,item.changed,item.status),(raw,'日期待核',original.changed,'review'))
        self.assertEqual(str(item),result['title'])
        self.client.force_login(self.staff)
        review=self.client.get(reverse('admin:newsdesk_item_change',args=[item.pk]))
        for word in (result['body'],raw,'查看原文对照'):
            self.assertContains(review,word)
        self.assertFalse(Article.objects.exists())

    def test_translation_resumes_with_budget_and_retries_bad_result(self):
        raw='Trucks arrive at the border. '*174
        Item.objects.update(raw=raw,raw_title='Border crossing')
        self.cfg.calls=1
        with patch.object(editor,'provider',return_value=('test','stub')),patch.object(
                editor,'api_json',side_effect=[reply({'title':'Border','body':'English'}),
                reply({'title':'边境口岸','body':'货车抵达边境。'*52}),reply({'title':'','body':'货车抵达边境。'*52})]) as api:
            translate_pending(self.cfg,float('inf'))
            self.assertEqual(Translation.objects.get().failures,1)
            Translation.objects.update(retry_at=None)
            translate_pending(self.cfg,float('inf'))
            self.assertEqual(api.call_count,1)
            self.cfg.calls=3
            translate_pending(self.cfg,float('inf'))
            self.assertFalse(Translation.objects.get().complete)
            translate_pending(self.cfg,float('inf'))
            self.assertTrue(Translation.objects.get().complete)
            self.assertEqual(Translation.objects.get().offset,len(raw))
            self.assertEqual(Translation.objects.get().title,'边境口岸')
            inputs=[json.loads(c.args[1]['input'][1]['content'])['正文'] for c in api.call_args_list[1:]]
            self.assertEqual(''.join(inputs),raw)

    def test_foreign_draft_never_published(self):
        self.assertEqual(self.generate({**RESULT,'facts':'Trucks arrive at the border.'}),1)
        self.assertIn('中文翻译待核',self.item.note)
        self.assertEqual(self.item.status,'review')
        with self.assertRaises(ValidationError):
            editor.publish(self.item.pk)
        self.assertFalse(Article.objects.exists())

    def test_review_board_translation_preview_and_publish(self):
        self.cfg.auto=False
        self.item.raw_title='A new freight hub'
        self.item.save()
        self.generate({**RESULT,'topic':'unknown'})
        self.assertEqual(self.item.status,'review')
        Translation.objects.create(item=self.item,title='新货运枢纽',body='仅后台可见的译文',complete=True)
        other=submit(self.region,raw=BODY+'更多信息',raw_title='待核对的新闻素材')
        Item.objects.filter(pk=other.pk).update(status='review')
        board=reverse('admin:newsdesk_board')
        preview=reverse('admin:newsdesk_preview',args=[self.item.pk])
        self.assertEqual(self.client.get(preview).status_code,302)
        self.client.force_login(self.staff)
        for query in ('新货运枢纽','agency.example','公路口岸'):
            listing=self.client.get(board,{'q':query,'region':'asia'})
            self.assertContains(listing,'新闻审核发布')
            self.assertContains(listing,RESULT['title'])
        self.assertNotContains(self.client.get(board,{'stage':'raw'}),RESULT['title'])
        self.assertNotContains(self.client.get(board,{'q':'不存在'}),RESULT['title'])
        page=self.client.get(preview)
        for word in (RESULT['title'],'仅后台可见的译文','A new freight hub','处理记录','确认发布到行业资讯'):
            self.assertContains(page,word)
        self.assertIn('no-cache',page.headers['Cache-Control'])
        data={'version':self.item.changed.isoformat(),'topic':'行业动态'}
        self.client.post(preview,data)
        self.client.post(preview,{**data,'version':'old','confirmed':'on'})
        self.assertFalse(Article.objects.exists())
        self.assertEqual(self.client.post(preview,{**data,'confirmed':'on'}).status_code,302)
        self.client.post(preview,{**data,'confirmed':'on'})
        public=self.client.get(Article.objects.get().get_absolute_url())
        self.assertContains(public,'新货运枢纽')
        self.assertNotContains(public,'A new freight hub')
        self.assertNotContains(public,'仅后台可见的译文')
        self.assertContains(self.client.get(board,{'stage':'live'}),RESULT['title'])

    def test_translation_no_cost_for_chinese(self):
        with patch.object(editor,'api_json') as api:
            translate_pending(self.cfg,float('inf'))
            api.assert_not_called()
        self.assertEqual(Item.objects.get().translation_label,'中文原文')
