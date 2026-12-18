from datetime import date, timedelta
from decimal import Decimal
from io import BytesIO
import json
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.exceptions import PermissionDenied
from django.test import TestCase, override_settings
from django.utils import timezone
from openpyxl import Workbook

from faq.models import Question
from faq_ai.models import FeishuMember, Configuration
from web.models import Article, Country, Route
from web.rate_posters import VEHICLES
from . import feishu, pipeline, sheets
from .history import backfill
from .models import Batch, Rules, Price, Edition

DAY = date(2026,1,2)


def fixture(cost='4,368',city='阿拉木图',country='哈萨克斯坦', russian=False):
    rows = [['序号','目的地/车型','国家'],['','',''],['1',city,country]]
    for i, vehicle in enumerate(VEHICLES):
        rows[0].extend([vehicle+'（载重说明）','','',''])
        rows[1].extend(['司机','转关','税点','总计'])
        rows[2].extend(['3900','300','0.04',cost if i==0 else '5000'])
    if russian:
        for name,total in [('莫斯科','10920'),('明斯克',''),('圣彼得堡','11960'),('叶卡捷琳堡','')]:
            row = ['2',name,'俄罗斯','10000' if total else '','500','0.04',total]
            for i in range(9):
                row.extend(['','500','0.04','9000' if i==6 else '520'])
            rows.append(row)
    return rows


def text(**kwargs):
    return '\n'.join('\t'.join(line) for line in fixture(**kwargs)).encode()


def excel(formula=False):
    book=Workbook()
    ws=book.active
    ws.append(['报价日期',DAY])
    for line in fixture():
        ws.append(line)
    ws.merge_cells('D2:G2')
    if formula:
        ws['G4']='=D4+E4'
    f=BytesIO()
    book.save(f)
    return f.getvalue()


@override_settings(SECURE_SSL_REDIRECT=False, STORAGES={'default':{'BACKEND':'django.core.files.storage.FileSystemStorage'},
                   'staticfiles':{'BACKEND':'django.contrib.staticfiles.storage.StaticFilesStorage'}})
class MarketTests(TestCase):
    def setUp(self):
        self.user=get_user_model().objects.create_superuser('rate-test')
        for i,k in enumerate(sheets.CITIES):
            Country.objects.get_or_create(name=k,defaults={'slug':str(i)})
        Route.objects.update_or_create(slug='central-asia',defaults={'published':True})
        Route.objects.update_or_create(slug='russia-belarus',defaults={'published':True})

    def import_data(self,day=DAY,rule=None,**kwargs):
        batch=pipeline.enqueue(self.user,'报价.txt',text(**kwargs),rule,day)
        self.assertTrue(pipeline.process_one())
        return Batch.objects.get(pk=batch.pk)

    def approve(self,b):
        return pipeline.publish(b.pk,self.user,b.details['version'])

    def test_xlsx_csv_and_dates(self):
        d,g,*_=sheets.parse('a.xlsx',excel(),5)
        self.assertEqual(d,DAY)
        self.assertEqual(g['哈萨克斯坦']['阿拉木图']['大通道5轴'],'4586.40')
        with self.assertRaisesMessage(sheets.SheetError,'公式'):
            sheets.parse('a.xlsx',excel(True),5)
        with self.assertRaisesMessage(sheets.SheetError,'未识别到日期'):
            sheets.parse('报价.txt',text(),5)
        with self.assertRaises(sheets.SheetError):
            sheets.parse('20260102.txt',text().replace('大通道5轴'.encode(),b'???'),5)
        raw=text(cost='4000.10').replace(b'\t',b',')
        d,g,*_=sheets.parse('报价-2026-01-02.csv',raw,5)
        self.assertEqual(d,DAY)
        self.assertEqual(g['哈萨克斯坦']['阿拉木图']['大通道5轴'],'4200.11')

    def test_encryption_totals_and_russian_residuals(self):
        batch=self.import_data(russian=True)
        self.assertEqual(batch.status,'review',batch.error)
        self.assertNotIn(b'3900',bytes(batch.encrypted))
        self.assertEqual(pipeline.decrypt(batch),text(russian=True))
        self.assertEqual(len(batch.details['excluded']),38)
        article=self.approve(batch)
        self.assertEqual(Price.objects.count(),12)
        self.assertEqual(Price.objects.get(city='莫斯科').amount,Decimal('11466.00'))
        r=self.client.get(article.get_absolute_url())
        self.assertContains(r,'4,586.40')
        self.assertContains(r,'12,558.00')
        self.assertContains(r,'FAQPage')
        self.assertEqual(len(r.context['rate_cards']),11)
        for field in ('3,900','4,368','明斯克','叶卡捷琳堡','税点','司机','上浮'):
            self.assertNotContains(r,field)
        self.assertEqual(Question.objects.count(),7)
        self.assertEqual(self.import_data(russian=True).status,'duplicate')
        self.assertEqual(Edition.objects.count(),1)
        article.rate_edition.delete()
        backfill(article)
        self.assertEqual(Price.objects.get(city='圣彼得堡').amount,Decimal('12558.00'))

    def test_auto_compare_stable_faq_duplicate_and_review_conflicts(self):
        self.approve(self.import_data())
        q=Question.objects.get(slug='khorgos-to-almaty-truck-freight-cost')
        b=self.import_data(DAY+timedelta(days=1),cost='4500')
        self.assertEqual(b.status,'published',b.error)
        q.refresh_from_db()
        self.assertIn('4,725.00',q.short_answer)
        self.assertEqual(q.references.count(),2)
        self.assertEqual(Question.objects.count(),5)
        correction=self.import_data(b.day,cost='4600')
        stale=self.import_data(b.day,cost='4700')
        self.assertTrue(correction.details['replace'])
        self.assertEqual(self.approve(correction).pk,b.edition.article_id)
        with self.assertRaises(sheets.SheetError):
            self.approve(stale)
        jump=self.import_data(DAY+timedelta(days=2),cost='9000')
        self.assertEqual(jump.status,'review')
        self.assertTrue(jump.details['rows'][0]['flag'])
        self.approve(self.import_data(DAY-timedelta(days=1),cost='4200'))
        q.refresh_from_db()
        self.assertIn('4,830.00',q.short_answer)
        self.assertEqual(Article.objects.count(),3)

    def test_invalid_and_rollback(self):
        self.assertEqual(self.import_data(day=None).status,'failed')
        self.assertEqual(self.import_data(country='俄罗斯').status,'failed')
        b=self.import_data(city='新城市')
        Route.objects.all().delete()
        with self.assertRaises(sheets.SheetError):
            self.approve(b)
        self.assertFalse(Article.objects.exists())
        self.assertFalse(Price.objects.exists())

    def test_permissions_private_file_and_filters(self):
        self.client.force_login(self.user)
        self.assertEqual(self.client.get('/admin/market/sample/').status_code,200)
        batch=self.import_data()
        self.approve(batch)
        url='/admin/market/records/%s/source/'%batch.pk
        self.assertEqual(b''.join(self.client.get(url).streaming_content),text())
        for path in ['','records/','records/1/','settings/','trend/','prices/?city=阿拉木图']:
            if '1/' in path: path=f'records/{batch.pk}/'
            self.assertEqual(self.client.get('/admin/market/'+path).status_code,200)
        limited=get_user_model().objects.create_user('limited',is_staff=True)
        self.client.force_login(limited)
        self.assertEqual(self.client.get(url).status_code,403)
        self.assertEqual(self.client.get('/admin/market/').status_code,403)
        limited.user_permissions.add(Permission.objects.get(codename='add_batch'))
        limited.refresh_from_db()
        with self.assertRaises(PermissionDenied):
            pipeline.publish(batch.pk,limited,'')
        self.assertEqual(self.client.get(url).status_code,403)

    @override_settings(ARK_API_KEY='testing-only')
    @patch('market.editor.api_json')
    def test_model_limited_to_public_facts(self,api):
        Configuration.objects.update_or_create(pk=1,defaults={'enabled':True,'model':'test'})
        api.return_value={'output':[{'type':'message','content':[{'type':'output_text','text':'{"focus":[0],"questions":[1]}'}]}]}
        batch=self.import_data()
        self.assertIn('豆包编排',batch.details['editor'])
        payload=json.dumps(api.call_args.args[1],ensure_ascii=False)
        for thing in ('4,368','司机','上浮','税点'):
            self.assertNotIn(thing,payload)
        api.return_value={'output':[]}
        self.assertEqual(self.import_data().status,'review')

    @patch('market.feishu.download')
    def test_feishu_queue(self,download):
        FeishuMember.objects.create(user=self.user,open_id='ou_test')
        msg=dict(chat_type='p2p',chat_id='oc_test',message_id='om_test',
                 content=json.dumps(dict(file_key='file_test',file_name='20260102.xlsx')))
        with self.assertRaises(PermissionDenied):
            feishu.receive('ou_other',msg)
        feishu.receive('ou_test',msg)
        feishu.receive('ou_test',msg)
        self.assertEqual(Batch.objects.count(),1)
        download.return_value=excel()
        pipeline.process_one()
        self.assertEqual(Batch.objects.get().status,'review')
        with patch('market.feishu.tenant_token',return_value='test'),patch('market.feishu.api_json',return_value={'code':0}):
            self.assertTrue(feishu.notify_one())
            self.assertEqual(Batch.objects.get().notice,'已发送')

    def test_alternate_scope_and_controls(self):
        rule=Rules(origin='阿拉山口',currency='CNY',unit='票',terms='运费',faq=False)
        b=self.import_data(rule=rule)
        report=self.approve(b)
        self.assertEqual(Question.objects.count(),0)
        response=self.client.get(report.get_absolute_url())
        self.assertContains(response,'人民币/票')
        self.assertEqual(len(response.context['rate_cards']),10)
        self.assertNotContains(response,'含境外转关费用')

    def test_scheduled_release_rechecks_on_due_date(self):
        self.approve(self.import_data())
        future=timezone.localdate()+timedelta(days=1)
        b=self.import_data(day=future)
        self.assertEqual(b.status,'scheduled')
        self.assertEqual(Article.objects.count(),1)
        with patch('market.pipeline.timezone.localdate',return_value=future):
            self.assertTrue(pipeline.process_one())
            self.assertFalse(pipeline.process_one())
        b.refresh_from_db()
        self.assertEqual(b.status,'published',b.error)
        self.assertEqual(Article.objects.count(),2)

    def test_date_retry_and_review_through_admin(self):
        self.client.force_login(self.user)
        b=self.import_data(day=None)
        response=self.client.post(f'/admin/market/records/{b.pk}/',
                                  dict(day=str(DAY),action='retry'))
        self.assertEqual(response.status_code,302)
        pipeline.process_one()
        new=Batch.objects.latest('pk')
        self.assertEqual(new.status,'review')
        response=self.client.post(response.url,dict(action='publish',confirm='on',version=new.details['version']))
        self.assertEqual(response.status_code,302)
        self.assertEqual(Edition.objects.count(),1)
        self.assertEqual(self.client.get('/prices/').status_code,200)
        self.assertContains(self.client.get('/sitemap.xml'),Edition.objects.get().article.get_absolute_url())
