import django.core.validators
import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('faq', '0002_initial_categories'),
        ('web', '0009_article_quote_date'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='Rules',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('origin', models.CharField(default='霍尔果斯', max_length=10, validators=[django.core.validators.RegexValidator('^[\\u4e00-\\u9fff]{2,10}$', '请填写中文城市或口岸名。')], verbose_name='起运城市或口岸')),
                ('country', models.CharField(default='中国', max_length=10, validators=[django.core.validators.RegexValidator('^[\\u4e00-\\u9fff]{2,10}$')], verbose_name='起运国家')),
                ('currency', models.CharField(choices=[('USD', '美元 USD'), ('CNY', '人民币 CNY'), ('EUR', '欧元 EUR')], default='USD', max_length=3, verbose_name='报价币种')),
                ('unit', models.CharField(choices=[('车', '每车'), ('票', '每票')], default='车', max_length=3, verbose_name='计价单位')),
                ('terms', models.CharField(choices=[('运费、境外转关费用', '运费及境外转关费用'), ('运费', '仅运费')], default='运费、境外转关费用', max_length=30, verbose_name='已含费用')),
                ('markup', models.DecimalField(decimal_places=2, default=5, max_digits=5, validators=[django.core.validators.MinValueValidator(0), django.core.validators.MaxValueValidator(100)], verbose_name='上浮比例 (%)')),
                ('threshold', models.DecimalField(decimal_places=2, default=30, max_digits=6, validators=[django.core.validators.MinValueValidator(0), django.core.validators.MaxValueValidator(1000)], verbose_name='涨跌审核阈值 (%)')),
                ('auto', models.BooleanField(default=True, verbose_name='校验通过自动发布')),
                ('ai', models.BooleanField(default=True, verbose_name='豆包辅助撰写')),
                ('faq', models.BooleanField(default=True, verbose_name='同步独立 FAQ')),
                ('posters', models.BooleanField(default=True, verbose_name='生成运价海报')),
                ('notify', models.BooleanField(default=True, verbose_name='飞书结果通知')),
            ],
            options={
                'verbose_name_plural': '发布规则',
            },
        ),
        migrations.CreateModel(
            name='Edition',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('day', models.DateField(db_index=True)),
                ('series', models.CharField(max_length=100)),
                ('fingerprint', models.CharField(max_length=64)),
                ('scope', models.JSONField(default=dict)),
                ('posters', models.BooleanField(default=True)),
                ('faq', models.BooleanField(default=True)),
                ('qa', models.JSONField(default=list)),
                ('body_hash', models.CharField(max_length=64)),
                ('revised', models.DateTimeField(auto_now=True)),
                ('article', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='rate_edition', to='web.article')),
            ],
        ),
        migrations.CreateModel(
            name='Batch',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('created', models.DateTimeField(default=django.utils.timezone.now)),
                ('updated', models.DateTimeField(auto_now=True)),
                ('status', models.CharField(choices=[('queued', '排队中'), ('running', '处理中'), ('review', '待审核'), ('ready', '待发布'), ('scheduled', '待定时发布'), ('published', '已发布'), ('duplicate', '相同报价已跳过'), ('failed', '需修正'), ('cancelled', '已取消')], db_index=True, default='queued', max_length=16)),
                ('name', models.CharField(max_length=220)),
                ('encrypted', models.BinaryField(blank=True)),
                ('options', models.JSONField()),
                ('day', models.DateField(null=True)),
                ('publish_day', models.DateField(null=True)),
                ('details', models.JSONField(default=dict)),
                ('message_id', models.CharField(max_length=200, null=True, unique=True)),
                ('file_key', models.CharField(blank=True, max_length=256)),
                ('chat_id', models.CharField(blank=True, max_length=200)),
                ('pending', models.BooleanField(default=False)),
                ('notice', models.CharField(blank=True, max_length=200)),
                ('error', models.CharField(blank=True, max_length=360)),
                ('ai_called', models.DateTimeField(null=True)),
                ('approved_by', models.ForeignKey(null=True, on_delete=django.db.models.deletion.PROTECT, related_name='+', to=settings.AUTH_USER_MODEL)),
                ('owner', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, to=settings.AUTH_USER_MODEL)),
                ('edition', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, to='market.edition')),
            ],
            options={
                'verbose_name_plural': '运价记录',
                'ordering': ['-pk'],
                'permissions': [('download_source', '下载解密后的原始报价'), ('publish_rates', '审核并发布运价及运价 FAQ')],
            },
        ),
        migrations.CreateModel(
            name='ManagedFAQ',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('updated', models.DateTimeField()),
                ('edition', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='market.edition')),
                ('question', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, to='faq.question')),
            ],
        ),
        migrations.CreateModel(
            name='Price',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('country', models.CharField(max_length=32)),
                ('city', models.CharField(db_index=True, max_length=32)),
                ('vehicle', models.CharField(max_length=32)),
                ('amount', models.DecimalField(decimal_places=2, max_digits=12)),
                ('edition', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='prices', to='market.edition')),
            ],
            options={
                'verbose_name_plural': '运价数据库',
            },
        ),
        migrations.AddConstraint(
            model_name='edition',
            constraint=models.UniqueConstraint(fields=('day', 'series'), name='rate_series_day'),
        ),
        migrations.AddConstraint(
            model_name='price',
            constraint=models.UniqueConstraint(fields=('edition', 'country', 'city', 'vehicle'), name='unique_rate_line'),
        ),
        migrations.AddConstraint(
            model_name='price',
            constraint=models.CheckConstraint(condition=models.Q(('amount__gt', 0)), name='positive_market_amount'),
        ),
    ]
