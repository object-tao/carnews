from django.core.exceptions import ValidationError
from django.core.validators import RegexValidator, MaxValueValidator
from django.db import models
from django.utils import timezone


def verification(name):
    return models.CharField(name, max_length=200, blank=True,
                            validators=[RegexValidator(r'\A[a-zA-Z0-9_.=-]+\Z', '仅填写验证标签的 content 值。')])


class SearchConfig(models.Model):
    google = verification('Google Search Console')
    bing = verification('Bing 网站管理员')
    baidu = verification('百度搜索资源平台')
    indexnow = models.BooleanField('启用 IndexNow 增量通知', default=True)
    encrypted_token = models.TextField(editable=False, blank=True)
    quota = models.PositiveIntegerField('百度每日推送上限', default=0, validators=[MaxValueValidator(1000)],
                                        help_text='按本站实际额度填写，0 为暂停。只推送启用后新增或确有变化的页面。')
    checked = models.DateTimeField('最近完成站点地图核验', null=True, editable=False)
    size = models.PositiveIntegerField('规范网址数', default=0, editable=False)

    class Meta:
        verbose_name = verbose_name_plural = '站点验证与推送设置'

    def __str__(self):
        return 'truck.diwuzhou.cn'


class Page(models.Model):
    """Outbox keyed by the canonical public path. Empty digest denotes withdrawal."""
    path = models.CharField(max_length=400, primary_key=True)
    digest = models.CharField(max_length=64)
    indexnow = models.CharField(max_length=64)
    baidu = models.CharField(max_length=64)
    changed = models.DateTimeField(default=timezone.now)


class Receipt(models.Model):
    at = models.DateTimeField('通知时间', default=timezone.now)
    engine = models.CharField('渠道', max_length=24)
    accepted = models.BooleanField('收到回执')
    result = models.CharField('提交结果', max_length=160)
    paths = models.JSONField('本次公开路径')
    retry_at = models.DateTimeField('最早重试时间', null=True)
    failures = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ['-at', '-pk']
        verbose_name = verbose_name_plural = '网址推送回执'

    def __str__(self):
        return f'{self.engine} · {self.result}'


class Traffic(models.Model):
    day = models.DateField('日期（北京时间）')
    source = models.CharField('平台 / 爬虫', max_length=45)
    purpose = models.CharField('用途', max_length=24)
    identity = models.CharField('核验依据', max_length=24)
    group = models.CharField('页面组', max_length=20)
    method = models.CharField('方法', max_length=8)
    hits = models.PositiveIntegerField('请求数')
    pages = models.PositiveIntegerField('成功路径数')
    client_errors = models.PositiveIntegerField('4xx')
    server_errors = models.PositiveIntegerField('5xx')
    timed = models.PositiveIntegerField('有耗时记录')
    slow = models.PositiveIntegerField('≥ 2 秒')
    slow_paths = models.JSONField('较慢的公开页面（秒）', default=dict)

    class Meta:
        unique_together = ('day', 'source', 'purpose', 'identity', 'group', 'method')
        ordering = ['-day', '-hits']
        verbose_name = verbose_name_plural = '搜索抓取与 AI 来访'

    def __str__(self):
        return f'{self.day} · {self.source} · {self.group}'


class Review(models.Model):
    week = models.DateField('周一日期')
    group = models.CharField('页面组', max_length=40, help_text='如线路、口岸、运价、资源、FAQ、全站。')
    platform = models.CharField('平台 / 数据来源', max_length=60)
    indexed = models.PositiveIntegerField('已核验收录数', null=True, blank=True)
    impressions = models.PositiveIntegerField('非品牌曝光', null=True, blank=True)
    clicks = models.PositiveIntegerField('非品牌点击', null=True, blank=True)
    leads = models.PositiveIntegerField('有效询盘', null=True, blank=True)
    quotes = models.PositiveIntegerField('已报价询盘', null=True, blank=True)
    note = models.TextField('核验说明与跟进', blank=True)

    class Meta:
        unique_together = ('week', 'group', 'platform')
        ordering = ['-week', 'group']
        verbose_name = verbose_name_plural = '搜索与询盘周报'

    def clean(self):
        if self.week and self.week.weekday():
            raise ValidationError({'week': '请选择该周周一，北京时间周一至周日为一个统计周期。'})
        if self.quotes is not None and (self.leads is None or self.quotes > self.leads):
            raise ValidationError({'quotes': '请同时填写有效询盘数，已报价数不能超过有效询盘数。'})

    def __str__(self):
        return f'{self.week} · {self.platform} · {self.group}'


class Citation(models.Model):
    day = models.DateField('测试日期', default=timezone.localdate)
    platform = models.CharField('AI 平台', max_length=50)
    question = models.CharField('测试问题', max_length=300)
    summary = models.TextField('实际回答摘要')
    url = models.URLField('实际引用的本站网址', max_length=500, blank=True, help_text='未引用时留空。请勿填写对话分享链接。')
    stale = models.BooleanField('数据已过期', null=True, blank=True)

    class Meta:
        ordering = ['-day', '-pk']
        verbose_name = verbose_name_plural = 'AI 答复引用样本'

    def clean(self):
        from urllib.parse import urlsplit
        from django.conf import settings
        from .snapshot import allowed
        if self.url:
            path = urlsplit(self.url).path
            if not allowed(path) or self.url != settings.SITE_URL + path:
                raise ValidationError({'url': '请填写本站公开页面规范网址，移除跟踪参数。'})

    def __str__(self):
        return self.question
