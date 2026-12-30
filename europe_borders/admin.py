from django import forms
import re
from django.contrib import admin,messages
from django.conf import settings
from django.urls import reverse
from django.utils import timezone
from django.utils.html import format_html
from .models import Checkpoint,CollectionRun,CollectorSettings,DailyReport,Observation
from .service import publish_daily
from . import zone_admin  # noqa: F401
from .credentials import encrypt
from .dispatch import dispatch_collection

WORKFLOW='https://github.com/object-tao/carnews/actions/workflows/europe-borders.yml'


class SettingsForm(forms.ModelForm):
    dispatch_token=forms.CharField(label='GitHub 专用调度 Token',required=False,widget=forms.PasswordInput(render_value=False),max_length=500,help_text='仅选择 object-tao/carnews 仓库，Repository permissions → Actions: Read and write。加密保存，留空保留；请设置到期提醒并及时更换。')
    clear_dispatch_token=forms.BooleanField(label='清除已保存的调度 Token',required=False)
    class Meta:
        model=CollectorSettings
        fields=['enabled','auto_publish','daily_time','max_source_age_hours']
    def clean_dispatch_token(self):
        value=self.cleaned_data['dispatch_token'].strip()
        if value and not re.fullmatch(r'github_pat_[A-Za-z0-9_]+',value): raise forms.ValidationError('请使用只授权本仓库的 Fine-grained Token，避免使用个人账号的广泛权限凭证；不要附带空格或换行。')
        return value
    def save(self,commit=True):
        obj=super().save(commit=False)
        if self.cleaned_data.get('clear_dispatch_token'): obj.encrypted_dispatch_token=''
        if self.cleaned_data.get('dispatch_token'): obj.encrypted_dispatch_token=encrypt(self.cleaned_data['dispatch_token'])
        if commit: obj.save()
        return obj


@admin.register(CollectorSettings)
class SettingsAdmin(admin.ModelAdmin):
    form=SettingsForm
    change_form_template='admin/europe_borders/settings.html'
    list_display=['__str__','enabled','auto_publish','connection_status']
    readonly_fields=['connection_status','manual_collection','last_dispatch_at','last_dispatch_attempt_at','dispatch_message']
    actions=['publish_latest']
    fields=['enabled','auto_publish','daily_time','max_source_age_hours','connection_status','dispatch_token','clear_dispatch_token','last_dispatch_at','last_dispatch_attempt_at','dispatch_message','manual_collection']
    def has_view_permission(self,request,obj=None): return request.user.is_superuser
    def has_change_permission(self,request,obj=None): return request.user.is_superuser
    def has_add_permission(self,request): return request.user.is_superuser and not CollectorSettings.objects.exists()
    def has_delete_permission(self,request,obj=None): return False
    @admin.display(description='采集链路')
    def connection_status(self,obj):
        relay='签名回传已配置' if settings.EUROPE_RELAY_TOKEN else '签名回传未配置'
        dispatch='服务器主动调度已配置' if settings.EUROPE_DISPATCH_TOKEN or obj.encrypted_dispatch_token else '服务器主动调度待填写专用 Token；当前仅 GitHub 补充定时任务'
        latest=CollectionRun.objects.first()
        return f'{relay}；{dispatch}。最近来源检查：{latest.get_status_display() if latest else "暂无"}。'
    def response_change(self,request,obj):
        if '_collect_now' in request.POST:
            result=dispatch_collection(force=True)
            obj.refresh_from_db()
            self.message_user(request,obj.dispatch_message or result,messages.SUCCESS if result=='dispatched' else messages.WARNING)
        return super().response_change(request,obj)
    @admin.display(description='手动补采')
    def manual_collection(self,obj): return format_html('<a href="{}" target="_blank" rel="noopener">打开采集任务 ↗</a>，在 GitHub 点击 Run workflow。采集完成后返回本后台查看日志。',WORKFLOW)
    @admin.action(description='用最新有效快照生成今日日报',permissions=['change'])
    def publish_latest(self,request,queryset):
        if not request.user.has_perm('europe_borders.change_dailyreport'):
            self.message_user(request,'需要日报修改权限。',messages.ERROR);return
        report=publish_daily(force=True)
        self.message_user(request,'今日日报已处理。' if report else '暂无同批次完整有效数据，未生成或发布日报。',messages.SUCCESS if report else messages.WARNING)


@admin.register(Checkpoint)
class CheckpointAdmin(admin.ModelAdmin):
    list_display=['name','counterpart','origin_country','country','enabled']
    list_filter=['enabled','country']
    search_fields=['name','counterpart']
    fields=['slug','name','counterpart','origin_country','country','aliases','enabled','article','order']
    def get_readonly_fields(self,request,obj=None): return ['slug'] if obj else []


class ReadOnlyAdmin(admin.ModelAdmin):
    def has_add_permission(self,request): return False
    def has_delete_permission(self,request,obj=None): return False
    def has_change_permission(self,request,obj=None): return False
    def get_readonly_fields(self,request,obj=None): return [field.name for field in self.model._meta.fields]


@admin.register(CollectionRun)
class RunAdmin(ReadOnlyAdmin):
    list_display=['id','status','fetched_at','received_at','message']
    list_filter=['status','received_at']
    readonly_fields=['observations']
    def get_readonly_fields(self,request,obj=None): return super().get_readonly_fields(request,obj)+['observations']


@admin.register(Observation)
class ObservationAdmin(ReadOnlyAdmin):
    list_display=['checkpoint','queue_label','throughput_label','source_published_at','first_seen','last_seen']
    list_filter=['checkpoint__country','checkpoint','source_published_at','queue_qualifier']
    search_fields=['checkpoint__name','checkpoint__counterpart','source_excerpt']
    list_select_related=['checkpoint','checkpoint__country']


@admin.register(DailyReport)
class ReportAdmin(admin.ModelAdmin):
    list_display=['date','article','publication_hold','preview_link']
    readonly_fields=['date','article','run','observations','content_hash','preview_link']
    fields=readonly_fields+['publication_hold']
    actions=['withdraw','publish']
    def has_add_permission(self,request): return False
    def has_delete_permission(self,request,obj=None): return False
    @admin.display(description='预览')
    def preview_link(self,obj): return format_html('<a href="{}" target="_blank" rel="noopener">预览日报 ↗</a>',reverse('europe-border-preview',args=[obj.pk]))
    @admin.action(description='撤回并暂停自动发布',permissions=['change'])
    def withdraw(self,request,queryset):
        for report in queryset:
            report.publication_hold=True;report.save(update_fields=['publication_hold'])
            report.article.published=False;report.article.save(update_fields=['published','updated_at'])
    @admin.action(description='发布所选日报',permissions=['change'])
    def publish(self,request,queryset):
        for report in queryset:
            report.publication_hold=False;report.save(update_fields=['publication_hold'])
            report.article.published=True;report.article.published_at=report.article.published_at or timezone.now()
            report.article.save(update_fields=['published','published_at','updated_at'])
