from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone


class Configuration(models.Model):
    credentials = models.JSONField(default=dict, editable=False)
    enabled = models.BooleanField('启用生成', default=False)
    model = models.CharField('豆包模型 / 接入点 ID', max_length=150, blank=True)
    instructions = models.TextField('编辑偏好', blank=True, max_length=2000, help_text='用于调整问题措辞；价格、货物参数和发布校验始终以提交资料为准。')
    daily_limit = models.PositiveIntegerField('每日最多生成次数', default=50, validators=[MinValueValidator(1), MaxValueValidator(1000)])
    updated_at = models.DateTimeField('修改时间', auto_now=True)

    class Meta:
        verbose_name = verbose_name_plural = '接口与生成设置'

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    def __str__(self): return '豆包与飞书接入设置'


class FeishuMember(models.Model):
    open_id = models.CharField('飞书用户 Open ID', unique=True, max_length=150)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, verbose_name='对应后台用户')
    enabled = models.BooleanField('允许使用', default=True)

    class Meta:
        verbose_name = verbose_name_plural = '飞书授权人员'

    def __str__(self): return str(self.user)


class Generation(models.Model):
    STATUSES = [('queued', '等待生成'), ('processing', '生成中'), ('ready', '待保存 / 发布'), ('review', '待补充核对'), ('done', '已保存 FAQ'), ('failed', '生成失败')]
    raw_text = models.TextField('业务原文', max_length=4000)
    category = models.ForeignKey('faq.Category', on_delete=models.PROTECT, verbose_name='FAQ 子栏目')
    quote_date = models.DateField('报价日期', default=timezone.localdate)
    fees = models.CharField('费用包含项', max_length=500, blank=True)
    source_url = models.URLField('来源页面', max_length=1000, blank=True)
    auto_publish = models.BooleanField('生成成功后直接发布', default=False)
    submitted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, verbose_name='提交人')
    channel = models.CharField('提交渠道', choices=[('admin', '后台'), ('feishu', '飞书')], max_length=10, default='admin')
    fingerprint = models.CharField(max_length=64, unique=True, editable=False)
    message_id = models.CharField('飞书原消息 ID', max_length=200, null=True, blank=True, unique=True, editable=False)
    chat_id = models.CharField(max_length=200, blank=True, editable=False)
    card_message_id = models.CharField(max_length=200, blank=True, editable=False)
    notify_pending = models.BooleanField(default=False, editable=False)
    notification_error = models.CharField('卡片发送状态', max_length=300, blank=True, editable=False)
    status = models.CharField('状态', choices=STATUSES, max_length=20, default='queued', editable=False)
    result = models.JSONField('生成结果', default=dict, editable=False)
    issues = models.JSONField('待核对事项', default=list, editable=False)
    duplicate_ids = models.JSONField('相似 FAQ', default=list, editable=False)
    question = models.OneToOneField('faq.Question', on_delete=models.SET_NULL, null=True, blank=True, verbose_name='生成的 FAQ', editable=False)
    error = models.CharField('错误信息', max_length=300, blank=True, editable=False)
    model_used = models.CharField('实际模型', max_length=150, blank=True, editable=False)
    usage = models.JSONField('API 用量', default=dict, editable=False)
    attempts = models.PositiveIntegerField('调用次数', default=0, editable=False)
    created_at = models.DateTimeField('提交时间', auto_now_add=True)
    updated_at = models.DateTimeField('最近处理', auto_now=True)

    class Meta:
        ordering = ['-created_at', '-pk']
        verbose_name = verbose_name_plural = 'FAQ 生成记录'

    def __str__(self): return f'#{self.pk} {self.get_status_display()} · {self.raw_text[:45]}'


class ReceivedMessage(models.Model):
    message_id = models.CharField(max_length=200, unique=True)
    generation = models.ForeignKey(Generation, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)


class Invocation(models.Model):
    generation = models.ForeignKey(Generation, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
