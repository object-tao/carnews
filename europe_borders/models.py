from datetime import time
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone
from .zone_models import ZoneSettings, ZoneRun, ZoneReport, OfficialQueue  # noqa: F401


class CollectorSettings(models.Model):
    enabled = models.BooleanField('启用监测', default=True)
    auto_publish = models.BooleanField('日报校验通过后自动发布', default=True)
    daily_time = models.TimeField('日报发布时间（北京时间）', default=time(18,0))
    max_source_age_hours = models.PositiveSmallIntegerField('来源通报最长有效小时数', default=36, validators=[MinValueValidator(1),MaxValueValidator(72)])
    encrypted_dispatch_token = models.TextField(blank=True, editable=False)
    last_dispatch_at = models.DateTimeField('最近成功启动采集', null=True, blank=True, editable=False)
    last_dispatch_attempt_at = models.DateTimeField('最近尝试启动采集', null=True, blank=True, editable=False)
    dispatch_message = models.CharField('服务器调度状态', max_length=300, blank=True, editable=False)
    class Meta:
        verbose_name = verbose_name_plural = '欧洲口岸采集设置'
    def save(self,*args,**kwargs):
        self.pk=1
        super().save(*args,**kwargs)
    def __str__(self): return f'每小时采集 · 每日{self.daily_time:%H:%M}发布'


class Checkpoint(models.Model):
    slug = models.SlugField('口岸标识', unique=True)
    name = models.CharField('中文口岸名称', max_length=150)
    counterpart = models.CharField('欧洲一侧口岸', max_length=150)
    origin_country = models.CharField('排队所在国家', max_length=80, default='白俄罗斯')
    country = models.ForeignKey('web.Country', on_delete=models.PROTECT, verbose_name='进入国家')
    aliases = models.JSONField('官方原文名称匹配', default=list, help_text='JSON数组，填写俄文名称词干；新增口岸须核对可单独识别的货车统计。')
    enabled = models.BooleanField('纳入监测', default=True)
    article = models.ForeignKey('web.Article', on_delete=models.SET_NULL, null=True, blank=True, verbose_name='关联口岸介绍')
    order = models.PositiveIntegerField('排序', default=0)
    class Meta:
        ordering = ['order','pk']
        verbose_name = verbose_name_plural = '欧洲口岸与国家映射'
    def __str__(self): return f'{self.name} → {self.counterpart}'
    def clean(self):
        from django.core.exceptions import ValidationError
        if not isinstance(self.aliases,list) or not self.aliases or any(not isinstance(x,str) or not 3<=len(x)<=80 for x in self.aliases):
            raise ValidationError({'aliases':'请填写非空JSON数组，每个俄文名称词干3—80字。'})


class CollectionRun(models.Model):
    received_at = models.DateTimeField('服务器接收时间', default=timezone.now)
    fetched_at = models.DateTimeField('实际源站采集时间', null=True, blank=True)
    status = models.CharField('结果', choices=[('success','全部口岸校验通过'),('stale','已检查，来源暂无新通报'),('partial','部分口岸有数据'),('failed','失败，保留旧数据')], max_length=10)
    source_hash = models.CharField('源站页面SHA256', max_length=64, blank=True)
    raw_path = models.CharField('私有原始归档', max_length=250, blank=True)
    delivery_id = models.UUIDField('回传任务标识', unique=True)
    body_hash = models.CharField(max_length=64, editable=False)
    message = models.CharField('校验记录', max_length=1000, blank=True)
    observations = models.ManyToManyField('Observation', related_name='runs', blank=True)
    class Meta:
        ordering = ['-received_at','-pk']
        verbose_name = verbose_name_plural = '欧洲口岸采集日志'
    def __str__(self): return f'#{self.pk} · {self.get_status_display()}'


class Observation(models.Model):
    QUALIFIERS = [('exact','明确数量'),('more_than','超过'),('at_least','至少'),('about','约')]
    checkpoint = models.ForeignKey(Checkpoint, on_delete=models.PROTECT, verbose_name='口岸')
    fingerprint = models.CharField(max_length=64, unique=True, editable=False)
    queue_count = models.PositiveIntegerField('货车排队数量', validators=[MaxValueValidator(100000)])
    queue_qualifier = models.CharField('数量口径', choices=QUALIFIERS, default='exact', max_length=12)
    throughput_24h = models.PositiveIntegerField('源站24小时通行车辆数', null=True, blank=True, validators=[MaxValueValidator(100000)])
    throughput_window = models.CharField('通行量统计口径', max_length=250, blank=True)
    source_published_at = models.DateTimeField('官方通报发布时间')
    source_clock = models.CharField('原文统计时刻（源站未明确时区）', max_length=40, blank=True)
    source_url = models.URLField('官方通报链接', max_length=500)
    source_excerpt = models.TextField('用于核对的原文片段（仅后台）', max_length=1200)
    first_seen = models.DateTimeField('首次采集确认', default=timezone.now)
    last_seen = models.DateTimeField('最近采集确认', default=timezone.now)
    class Meta:
        ordering = ['-source_published_at','-pk']
        verbose_name = verbose_name_plural = '欧洲口岸历史快照'
    @property
    def queue_label(self): return {'exact':'','more_than':'>','at_least':'≥','about':'约'}[self.queue_qualifier]+str(self.queue_count)
    @property
    def throughput_label(self): return '暂无数据' if self.throughput_24h is None else str(self.throughput_24h)
    def __str__(self): return f'{self.checkpoint} · {self.queue_label}辆'


class DailyReport(models.Model):
    date = models.DateField('报告日期（北京时间）', unique=True)
    article = models.OneToOneField('web.Article', on_delete=models.PROTECT, related_name='europe_report', verbose_name='日报文章')
    run = models.ForeignKey(CollectionRun, on_delete=models.PROTECT, verbose_name='有效采集批次')
    observations = models.ManyToManyField(Observation, verbose_name='本期快照', blank=True)
    publication_hold = models.BooleanField('人工暂停自动发布', default=False)
    content_hash = models.CharField(max_length=64, blank=True, editable=False)
    class Meta:
        ordering = ['-date']
        verbose_name = verbose_name_plural = '欧洲口岸排队日报'
    def __str__(self): return f'{self.date} 欧洲入境口岸排队日报'
