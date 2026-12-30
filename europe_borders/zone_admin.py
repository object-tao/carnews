from datetime import datetime, timedelta

from django import forms
from django.contrib import admin
from django.urls import reverse
from django.utils import timezone
from django.utils.html import format_html

from .models import OfficialQueue, ZoneReport, ZoneRun, ZoneSettings
from .zone_service import MINSK, PORTS, add_official, create_report

FIELDS = {f'port_{i}': port for i, port in enumerate(PORTS)}


class SettingsForm(forms.ModelForm):
    observed = forms.CharField(label='读取时间（默认明斯克）', required=False, help_text='YYYY-MM-DD HH:MM')
    screenshot = forms.BooleanField(label='使用官网截图原时间（时区未注明）', required=False,
        help_text='仅适用于已有边防日报的日期。勾选后按页面所示日期和时间录入，不换算时区。')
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
            raise forms.ValidationError('核录须填写全部七个口岸的货车数、时间并勾选确认。')
        try:
            stamp = datetime.strptime(data['observed'], '%Y-%m-%d %H:%M')
        except ValueError:
            raise forms.ValidationError('请输入时间，格式为 YYYY-MM-DD HH:MM。')
        now = timezone.now()
        if not data.get('screenshot'):
            stamp = stamp.replace(tzinfo=MINSK)
            if not now-timedelta(hours=24) <= stamp <= now:
                raise forms.ValidationError('只允许核录过去 24 小时的数据。')
        existing = ZoneReport.objects.filter(date=stamp.date()).first()
        if data.get('screenshot') and not existing:
            raise forms.ValidationError('截图核录需有同日边防日报。')
        if (existing and (not existing.gpk or hasattr(existing,'official'))) or ZoneRun.objects.filter(
                date=stamp.date(),status='running',started_at__gte=now-timedelta(minutes=4)).exists():
            raise forms.ValidationError('该日已有官网读数或正在采集，请勿重复录入。')
        self.entry = stamp, {p:data[k] for k,p in FIELDS.items()}
        return data


@admin.register(ZoneSettings)
class SettingsAdmin(admin.ModelAdmin):
    form = SettingsForm
    change_form_template = 'admin/europe_borders/zone_settings.html'

    list_display = ['__str__','enabled','auto_publish','heartbeat']
    readonly_fields = ['heartbeat']
    fieldsets = [
        ('定时任务', {'fields':['enabled','auto_publish','daily_time','heartbeat','requested']}),
        ('官网电子等候区 · 人工核录', {'fields':['observed','screenshot',*FIELDS,'confirm'],
          'description':'仅核录官网实际显示的货车数，不能用零填补缺失。已有当日边防转载时，核录结果在原日报内独立展示。启用自动发布时，确认保存后生效。'}),
    ]

    def changeform_view(self, request, object_id=None, form_url='', extra_context=None):
        context = {**(extra_context or {}), 'queue_names':[(port, PORTS[port][0]) for port in FIELDS.values()]}
        return super().changeform_view(request, object_id, form_url, context)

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
            page_time = stamp.strftime('%Y-%m-%d %H:%M') if form.cleaned_data.get('screenshot') else ''
            run = ZoneRun.objects.create(date=stamp.date(), fetched_at=None if page_time else stamp, trigger='manual')
            report = ZoneReport.objects.select_for_update().filter(date=stamp.date()).first()
            if report:
                add_official(report, run, counts, page_time=page_time)
            else:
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


@admin.register(OfficialQueue)
class OfficialAdmin(admin.ModelAdmin):
    list_display = ['report','run','page_time','total','published']
    list_select_related = ['report','run']
    readonly_fields = ['report','run','page_time','rows','total']

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
