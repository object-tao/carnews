from django.contrib import admin, messages
from django.core.exceptions import ValidationError
from django.urls import reverse
from django.utils.html import format_html

from .models import Guide, Revision, Rule, Source


@admin.register(Guide)
class GuideAdmin(admin.ModelAdmin):
    list_display = ('name', 'position', 'reviewed', 'edition', 'edit_rules', 'edit_sources', 'preview')
    list_editable = ('position',)
    search_fields = ('name', 'english', 'code')
    actions = ['release', 'withdraw']
    readonly_fields = ('edition', 'edit_rules', 'edit_sources', 'preview')
    fieldsets = (
        (None, {'fields': ('name', ('english', 'code'), 'slug', 'position', 'summary', 'reviewed', 'note'),
                'description': '保存仅修改草稿。先维护资料来源，再录入规则和问答。预览完成后在国家列表勾选并发布。'}),
        ('发布管理', {'fields': ('edition', 'edit_sources', 'edit_rules', 'preview')}),
    )

    def get_queryset(self, request):
        return super().get_queryset(request).select_related('live')

    def get_readonly_fields(self, request, obj=None):
        return self.readonly_fields + (('slug',) if obj and obj.revisions.exists() else ())

    @admin.display(description='线上版本')
    def edition(self, obj):
        if obj and obj.live_id:
            return format_html('<a href="{}">已发布 #{}</a>', obj.get_absolute_url(), obj.live_id)
        return '未发布'

    @admin.display(description='章节')
    def edit_rules(self, obj):
        if obj and obj.pk:
            return format_html('<a href="{}?guide__id__exact={}">规则与问答</a>',
                               reverse('admin:oversize_rule_changelist'), obj.pk)

    @admin.display(description='资料')
    def edit_sources(self, obj):
        if obj and obj.pk:
            return format_html('<a href="{}?guide__id__exact={}">管理来源</a>',
                               reverse('admin:oversize_source_changelist'), obj.pk)

    @admin.display(description='草稿')
    def preview(self, obj):
        if obj and obj.pk:
            return format_html('<a href="{}" target="_blank" rel="noopener">预览草稿 ↗</a>',
                               reverse('oversize-preview', args=[obj.pk]))

    @admin.action(description='发布所选国家的当前草稿', permissions=['change'])
    def release(self, request, queryset):
        for guide in queryset:
            try:
                status = '已发布' if guide.publish(request.user) else '内容未变'
            except ValidationError as error:
                self.message_user(request, f'{guide.name} · {"，".join(error.messages)}', level=messages.ERROR)
                continue
            if status == '已发布':
                self.log_change(request, guide, f'发布 #{guide.live_id}')
            self.message_user(request, f'{guide.name} · {status}')

    @admin.action(description='下线所选国家，保留历史版本', permissions=['change'])
    def withdraw(self, request, queryset):
        for guide in queryset.filter(live__isnull=False):
            self.log_change(request, guide, f'下线 #{guide.live_id}')
            guide.live = None
            guide.save(update_fields=['live'])
            self.message_user(request, f'{guide.name}已下线')

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Source)
class SourceAdmin(admin.ModelAdmin):
    list_display = ('name', 'guide', 'edition', 'effective', 'checked')
    list_filter = ('guide',)
    search_fields = ('name', 'edition', 'guide__name')
    list_select_related = ('guide',)

    def get_readonly_fields(self, request, obj=None):
        return ('guide',) if obj and obj.rules.exists() else ()


@admin.register(Rule)
class RuleAdmin(admin.ModelAdmin):
    list_display = ('heading', 'guide', 'chapter', 'value', 'unit', 'basis', 'position', 'enabled')
    list_filter = ('guide', 'chapter', 'basis', 'enabled')
    list_select_related = ('guide', 'source')
    list_editable = ('position', 'enabled')
    search_fields = ('heading', 'detail', 'guide__name', 'clause')
    fields = ('guide', 'chapter', 'heading', ('value', 'unit'), 'detail', 'basis', 'source',
              'clause', ('position', 'enabled'))

    def get_form(self, request, obj=None, **kwargs):
        form = super().get_form(request, obj, **kwargs)
        if obj and 'source' in form.base_fields:
            form.base_fields['source'].queryset = Source.objects.filter(guide=obj.guide).select_related('guide')
        return form


@admin.register(Revision)
class RevisionAdmin(admin.ModelAdmin):
    list_display = ('__str__', 'created', 'editor')
    list_filter = ('guide',)
    readonly_fields = ('guide', 'created', 'editor', 'position', 'data')

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
