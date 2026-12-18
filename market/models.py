from django.conf import settings
from django.core.validators import MinValueValidator, MaxValueValidator, RegexValidator
from django.db import models
from django.utils import timezone


class Rules(models.Model):
    origin = models.CharField('起运城市或口岸', max_length=10, default='霍尔果斯',
        validators=[RegexValidator(r'^[\u4e00-\u9fff]{2,10}$', '请填写中文城市或口岸名。')])
    country = models.CharField('起运国家', max_length=10, default='中国',
        validators=[RegexValidator(r'^[\u4e00-\u9fff]{2,10}$')])
    currency = models.CharField('报价币种', max_length=3, default='USD',
        choices=[('USD','美元 USD'),('CNY','人民币 CNY'),('EUR','欧元 EUR')])
    unit = models.CharField('计价单位', default='车', max_length=3, choices=[('车','每车'),('票','每票')])
    terms = models.CharField('已含费用', max_length=30, default='运费、境外转关费用',
        choices=[('运费、境外转关费用','运费及境外转关费用'),('运费','仅运费')])
    markup = models.DecimalField('上浮比例 (%)', max_digits=5, decimal_places=2, default=5,
        validators=[MinValueValidator(0), MaxValueValidator(100)])
    threshold = models.DecimalField('涨跌审核阈值 (%)', max_digits=6, decimal_places=2, default=30,
        validators=[MinValueValidator(0), MaxValueValidator(1000)])
    auto = models.BooleanField('校验通过自动发布', default=True)
    ai = models.BooleanField('豆包辅助撰写', default=True)
    faq = models.BooleanField('同步独立 FAQ', default=True)
    posters = models.BooleanField('生成运价海报', default=True)
    notify = models.BooleanField('飞书结果通知', default=True)

    class Meta:
        verbose_name_plural = '发布规则'


class Edition(models.Model):
    article = models.OneToOneField('web.Article', on_delete=models.CASCADE, related_name='rate_edition')
    day = models.DateField(db_index=True)
    series = models.CharField(max_length=100)
    fingerprint = models.CharField(max_length=64)
    scope = models.JSONField(default=dict)
    posters = models.BooleanField(default=True)
    faq = models.BooleanField(default=True)
    qa = models.JSONField(default=list)
    body_hash = models.CharField(max_length=64)
    revised = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['day','series'], name='rate_series_day')]


class Price(models.Model):
    edition = models.ForeignKey(Edition, on_delete=models.CASCADE, related_name='prices')
    country = models.CharField(max_length=32)
    city = models.CharField(max_length=32, db_index=True)
    vehicle = models.CharField(max_length=32)
    amount = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['edition','country','city','vehicle'],name='unique_rate_line'),
            models.CheckConstraint(condition=models.Q(amount__gt=0), name='positive_market_amount'),
        ]
        verbose_name_plural = '运价数据库'


class Batch(models.Model):
    STATES = [('queued','排队中'),('running','处理中'),('review','待审核'),('ready','待发布'),
              ('scheduled','待定时发布'),('published','已发布'),('duplicate','相同报价已跳过'),('failed','需修正'),('cancelled','已取消')]
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
        null=True, related_name='+')
    created = models.DateTimeField(default=timezone.now)
    updated = models.DateTimeField(auto_now=True)
    status = models.CharField(max_length=16, choices=STATES, default='queued', db_index=True)
    name = models.CharField(max_length=220)
    encrypted = models.BinaryField(blank=True)
    options = models.JSONField()
    day = models.DateField(null=True)
    publish_day = models.DateField(null=True)
    details = models.JSONField(default=dict)
    edition = models.ForeignKey(Edition, on_delete=models.SET_NULL, null=True)
    message_id = models.CharField(max_length=200, null=True, unique=True)
    file_key = models.CharField(max_length=256, blank=True)
    chat_id = models.CharField(max_length=200, blank=True)
    pending = models.BooleanField(default=False)
    notice = models.CharField(max_length=200, blank=True)
    error = models.CharField(max_length=360, blank=True)
    ai_called = models.DateTimeField(null=True)

    class Meta:
        ordering = ['-pk']
        verbose_name_plural = '运价记录'
        permissions = [('download_source','下载解密后的原始报价'), ('publish_rates','审核并发布运价及运价 FAQ')]


class ManagedFAQ(models.Model):
    question = models.OneToOneField('faq.Question', on_delete=models.CASCADE)
    edition = models.ForeignKey(Edition, on_delete=models.CASCADE)
    updated = models.DateTimeField()
