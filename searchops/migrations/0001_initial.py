import django.core.validators
import django.utils.timezone
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
    ]

    operations = [
        migrations.CreateModel(
            name='Citation',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('day', models.DateField(default=django.utils.timezone.localdate, verbose_name='测试日期')),
                ('platform', models.CharField(max_length=50, verbose_name='AI 平台')),
                ('question', models.CharField(max_length=300, verbose_name='测试问题')),
                ('summary', models.TextField(verbose_name='实际回答摘要')),
                ('url', models.URLField(blank=True, help_text='未引用时留空。请勿填写对话分享链接。', max_length=500, verbose_name='实际引用的本站网址')),
                ('stale', models.BooleanField(blank=True, null=True, verbose_name='数据已过期')),
            ],
            options={
                'verbose_name': 'AI 答复引用样本',
                'verbose_name_plural': 'AI 答复引用样本',
                'ordering': ['-day', '-pk'],
            },
        ),
        migrations.CreateModel(
            name='Page',
            fields=[
                ('path', models.CharField(max_length=400, primary_key=True, serialize=False)),
                ('digest', models.CharField(max_length=64)),
                ('indexnow', models.CharField(max_length=64)),
                ('baidu', models.CharField(max_length=64)),
                ('changed', models.DateTimeField(default=django.utils.timezone.now)),
            ],
        ),
        migrations.CreateModel(
            name='Receipt',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('at', models.DateTimeField(default=django.utils.timezone.now, verbose_name='通知时间')),
                ('engine', models.CharField(max_length=24, verbose_name='渠道')),
                ('accepted', models.BooleanField(verbose_name='收到回执')),
                ('result', models.CharField(max_length=160, verbose_name='提交结果')),
                ('paths', models.JSONField(verbose_name='本次公开路径')),
                ('retry_at', models.DateTimeField(null=True, verbose_name='最早重试时间')),
                ('failures', models.PositiveSmallIntegerField(default=0)),
            ],
            options={
                'verbose_name': '网址推送回执',
                'verbose_name_plural': '网址推送回执',
                'ordering': ['-at', '-pk'],
            },
        ),
        migrations.CreateModel(
            name='SearchConfig',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('google', models.CharField(blank=True, max_length=200, validators=[django.core.validators.RegexValidator('\\A[a-zA-Z0-9_.=-]+\\Z', '仅填写验证标签的 content 值。')], verbose_name='Google Search Console')),
                ('bing', models.CharField(blank=True, max_length=200, validators=[django.core.validators.RegexValidator('\\A[a-zA-Z0-9_.=-]+\\Z', '仅填写验证标签的 content 值。')], verbose_name='Bing 网站管理员')),
                ('baidu', models.CharField(blank=True, max_length=200, validators=[django.core.validators.RegexValidator('\\A[a-zA-Z0-9_.=-]+\\Z', '仅填写验证标签的 content 值。')], verbose_name='百度搜索资源平台')),
                ('indexnow', models.BooleanField(default=True, verbose_name='启用 IndexNow 增量通知')),
                ('encrypted_token', models.TextField(blank=True, editable=False)),
                ('quota', models.PositiveIntegerField(default=0, help_text='按本站实际额度填写，0 为暂停。只推送启用后新增或确有变化的页面。', validators=[django.core.validators.MaxValueValidator(1000)], verbose_name='百度每日推送上限')),
                ('checked', models.DateTimeField(editable=False, null=True, verbose_name='最近完成站点地图核验')),
                ('size', models.PositiveIntegerField(default=0, editable=False, verbose_name='规范网址数')),
            ],
            options={
                'verbose_name': '站点验证与推送设置',
                'verbose_name_plural': '站点验证与推送设置',
            },
        ),
        migrations.CreateModel(
            name='Review',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('week', models.DateField(verbose_name='周一日期')),
                ('group', models.CharField(help_text='如线路、口岸、运价、资源、FAQ、全站。', max_length=40, verbose_name='页面组')),
                ('platform', models.CharField(max_length=60, verbose_name='平台 / 数据来源')),
                ('indexed', models.PositiveIntegerField(blank=True, null=True, verbose_name='已核验收录数')),
                ('impressions', models.PositiveIntegerField(blank=True, null=True, verbose_name='非品牌曝光')),
                ('clicks', models.PositiveIntegerField(blank=True, null=True, verbose_name='非品牌点击')),
                ('leads', models.PositiveIntegerField(blank=True, null=True, verbose_name='有效询盘')),
                ('quotes', models.PositiveIntegerField(blank=True, null=True, verbose_name='已报价询盘')),
                ('note', models.TextField(blank=True, verbose_name='核验说明与跟进')),
            ],
            options={
                'verbose_name': '搜索与询盘周报',
                'verbose_name_plural': '搜索与询盘周报',
                'ordering': ['-week', 'group'],
                'unique_together': {('week', 'group', 'platform')},
            },
        ),
        migrations.CreateModel(
            name='Traffic',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('day', models.DateField(verbose_name='日期（北京时间）')),
                ('source', models.CharField(max_length=45, verbose_name='平台 / 爬虫')),
                ('purpose', models.CharField(max_length=24, verbose_name='用途')),
                ('identity', models.CharField(max_length=24, verbose_name='核验依据')),
                ('group', models.CharField(max_length=20, verbose_name='页面组')),
                ('method', models.CharField(max_length=8, verbose_name='方法')),
                ('hits', models.PositiveIntegerField(verbose_name='请求数')),
                ('pages', models.PositiveIntegerField(verbose_name='成功路径数')),
                ('client_errors', models.PositiveIntegerField(verbose_name='4xx')),
                ('server_errors', models.PositiveIntegerField(verbose_name='5xx')),
                ('timed', models.PositiveIntegerField(verbose_name='有耗时记录')),
                ('slow', models.PositiveIntegerField(verbose_name='≥ 2 秒')),
                ('slow_paths', models.JSONField(default=dict, verbose_name='较慢的公开页面（秒）')),
            ],
            options={
                'verbose_name': '搜索抓取与 AI 来访',
                'verbose_name_plural': '搜索抓取与 AI 来访',
                'ordering': ['-day', '-hits'],
                'unique_together': {('day', 'source', 'purpose', 'identity', 'group', 'method')},
            },
        ),
    ]
