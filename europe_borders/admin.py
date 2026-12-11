from django.contrib import admin,messages
from django.conf import settings
from django.urls import reverse
from django.utils import timezone
from django.utils.html import format_html
from .models import Checkpoint,CollectionRun,CollectorSettings,DailyReport,Observation
from .service import publish_daily

WORKFLOW='https://github.com/object-tao/carnews/actions/workflows/europe-borders.yml'


@admin.register(CollectorSettings)
class SettingsAdmin(admin.ModelAdmin):
    list_display=['__str__','enabled','auto_publish','connection_status']
    readonly_fields=['connection_status','manual_collection']
    actions=['publish_latest']
    fields=['enabled','auto_publish','daily_time','max_source_age_hours','connection_status','manual_collection']
    def has_add_permission(self,request): return not CollectorSettings.objects.exists()
    def has_delete_permission(self,request,obj=None): return False
    @admin.display(description='采集链路')
    def connection_status(self,obj): return '签名回传已配置；每小时由仓库定时采集，阿里云存库与生成日报。' if settings.EUROPE_RELAY_TOKEN else '回传凭证待服务器配置。'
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
