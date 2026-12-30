from datetime import datetime, timedelta

from django import forms
from django.contrib import admin
from django.urls import reverse
from django.utils import timezone
from django.utils.html import format_html

from .models import ZoneReport, ZoneRun, ZoneSettings
from .zone_service import MINSK, PORTS, create_report

FIELDS = {f'port_{i}': port for i, port in enumerate(PORTS)}


class SettingsForm(forms.ModelForm):
    observed = forms.CharField(label='实际读取时间（明斯克）', required=False, help_text='YYYY-MM-DD HH:MM')
    confirm = forms.BooleanField(label='已对照官方电子等候区货车统计核实全部数值', required=False)
    for key, port in FIELDS.items():
        locals()[key] = forms.IntegerField(label=f'{PORTS[port][0]} · {port}', min_value=0, max_value=100000, required=False)

    class Meta:
        model = ZoneSettings
        fields = ['enabled','auto_publish','daily_time','requested']

    def clean(self):
        data = super().clean()
        self.entry = None
        if not (data.get('confirm') or data.get('observed') or any(data.get(k) is not None for k in FIELDS)):
            return data
        if not data.get('confirm') or not data.get('observed') or any(data.get(k) is None for k in FIELDS):
            raise forms.ValidationError('核录须填写全部七个口岸的货车数、明斯克时间并勾选确认。')
        try:
            stamp = datetime.strptime(data['observed'], '%Y-%m-%d %H:%M').replace(tzinfo=MINSK)
        except ValueError:
            raise forms.ValidationError('请输入明斯克时间，格式为 YYYY-MM-DD HH:MM。')
        now = timezone.now()
        if not now-timedelta(hours=24) <= stamp <= now:
            raise forms.ValidationError('只允许核录过去 24 小时的数据。')
        if ZoneReport.objects.filter(date=stamp.date()).exists() or ZoneRun.objects.filter(
                date=stamp.date(),status='running',started_at__gte=now-timedelta(minutes=4)).exists():
            raise forms.ValidationError('该日已有报告或正在采集，请勿重复录入。')
        self.entry = stamp, {p:data[k] for k,p in FIELDS.items()}
        return data


@admin.register(ZoneSettings)
class SettingsAdmin(admin.ModelAdmin):
    form = SettingsForm
    list_display = ['__str__','enabled','auto_publish','heartbeat']
    readonly_fields = ['heartbeat']
    fieldsets = [
        ('定时任务', {'fields':['enabled','auto_publish','daily_time','heartbeat','requested']}),
        ('人工核录（可选）', {'classes':['collapse'], 'fields':['observed',*FIELDS,'confirm'],
          'description':'官方页面需人工验证时，可核录一次完整汇总。请勿用零填补缺失值。勾选自动发布时，保存后立即发布。'}),
    ]

    def has_view_permission(self, request, obj=None):
        return request.user.is_superuser

    has_change_permission = has_view_permission

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def save_model(self, request, obj, form, change):
        obj.save(update_fields=SettingsForm.Meta.fields)
        if form.entry:
            stamp, counts = form.entry
            run = ZoneRun.objects.create(date=stamp.date(), fetched_at=stamp, trigger='manual')
            create_report(run, counts, timezone.now())
            self.message_user(request, run.message)


class ReadOnlyAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(ZoneRun)
class RunAdmin(ReadOnlyAdmin):
    list_display = ['date','trigger','started_at','fetched_at','status','message']
    list_filter = ['status','trigger','date']


@admin.register(ZoneReport)
class ReportAdmin(ReadOnlyAdmin):
    list_display = ['date','source_kind','observed_at','total','run','article_link']
    list_select_related = ['article','run']
    list_filter = ['source_kind','article__published','date']

    @admin.display(description='日报')
    def article_link(self, obj):
        return format_html('<a href="{}">{} · 编辑文章</a>', reverse('admin:web_article_change',args=[obj.article_id]),
                           '已发布' if obj.article.published else '草稿')
