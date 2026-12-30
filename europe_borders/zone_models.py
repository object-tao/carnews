"""Daily electronic waiting-zone snapshots, independent of border bulletins."""
import uuid
from datetime import time

from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


class ZoneSettings(models.Model):
    enabled = models.BooleanField('启用 Cloudflare 采集', default=True)
    auto_publish = models.BooleanField('校验通过后发布', default=True)
    daily_time = models.TimeField('明斯克采集时间', default=time(0, 5), help_text='按 5 分钟设置，明斯克比北京晚 5 小时。')
    requested = models.BooleanField('申请下次轮询时采集一次', default=False, help_text='约 5 分钟内执行。已有边防转载时仅补采官网，当天已有官网数据时跳过。')
    heartbeat = models.DateTimeField('最近收到 Worker 轮询', null=True, editable=False)

    class Meta:
        verbose_name = verbose_name_plural = '白俄排队 · 采集设置'

    def clean(self):
        if self.daily_time and (self.daily_time.minute % 5 or self.daily_time.second or self.daily_time.microsecond):
            raise ValidationError({'daily_time': '请按整 5 分钟设置。'})

    def __str__(self):
        return f'白俄罗斯电子排队 · 每天 {self.daily_time:%H:%M}（明斯克）'


class ZoneRun(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    date = models.DateField('明斯克日期', db_index=True)
    started_at = models.DateTimeField('开始时间', default=timezone.now)
    fetched_at = models.DateTimeField('实际读取时间', null=True)
    trigger = models.CharField('触发方式', max_length=10, choices=[('cron','定时'),('requested','后台请求'),('manual','人工核录')])
    status = models.CharField('结果', max_length=10, default='running', choices=[('running','采集中'),('success','校验通过'),('failed','未取得完整数据')])
    message = models.CharField('校验说明', max_length=300, blank=True)

    class Meta:
        ordering = ['-started_at']
        verbose_name = verbose_name_plural = '白俄排队 · 运行记录'

    def __str__(self):
        return f'{self.date} · {self.get_status_display()}'


class ZoneReport(models.Model):
    date = models.DateField('明斯克日期', unique=True)
    run = models.OneToOneField(ZoneRun, on_delete=models.PROTECT, verbose_name='采集任务')
    article = models.OneToOneField('web.Article', related_name='zone_report', on_delete=models.PROTECT, verbose_name='日报')
    source_kind = models.CharField('统计口径', max_length=10, default='zone', choices=[
        ('zone','电子等候区'), ('gpk','白俄罗斯边防委员会统计（公开转载）')])
    observed_at = models.DateTimeField('统计时间', null=True, blank=True)
    rows = models.JSONField('各口岸货车数量')
    total = models.PositiveIntegerField('已确认货车数小计')
    qa = models.JSONField('问答')

    class Meta:
        ordering = ['-date']
        verbose_name = verbose_name_plural = '白俄排队 · 每日报告'

    @property
    def coverage(self):
        return sum(row['trucks'] is not None for row in self.rows)

    @property
    def gpk(self):
        return self.source_kind == 'gpk'

    def __str__(self):
        return f'{self.date} · {self.get_source_kind_display()} · 已核实 {self.coverage} 个口岸'

    @classmethod
    def public(cls):
        return cls.objects.filter(article__published=True, article__published_at__lte=timezone.now()).select_related('article','run')


class OfficialQueue(models.Model):
    """A separate primary source reading when the daily article used GPK."""
    report = models.OneToOneField(ZoneReport, on_delete=models.PROTECT, related_name='official', verbose_name='当日边防统计')
    run = models.OneToOneField(ZoneRun, on_delete=models.PROTECT, verbose_name='官网读取记录')
    page_time = models.CharField('官网显示时间（时区未注明）', max_length=16, blank=True)
    rows = models.JSONField('电子等候区货车数')
    total = models.PositiveIntegerField('七口岸合计')
    published = models.BooleanField('在当日日报中展示', default=False)

    class Meta:
        ordering = ['-report__date']
        verbose_name = verbose_name_plural = '白俄排队 · 官网补充记录'

    def __str__(self):
        return f'{self.report.date} · 电子等候区 {self.total:,} 辆'
