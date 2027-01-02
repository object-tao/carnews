from datetime import timedelta
from django import forms
from django.utils import timezone
from django.conf import settings
from django.contrib import admin
from django.urls import path
from django.db.models import F, Q, Sum
from django.utils.html import format_html

from .models import Citation, Page, Receipt, Review, SearchConfig, Traffic
from .platforms import cipher
from .monitor import dashboard


class SearchForm(forms.ModelForm):
    token = forms.RegexField(r'^[A-Za-z0-9_-]{8,128}$', label='百度普通收录令牌', required=False,
                             widget=forms.PasswordInput(render_value=False),
                             help_text='留空保留原令牌。仅在 HTTPS 证书有效时推送。')
    remove = forms.BooleanField(label='清除百度令牌', required=False)

    class Meta:
        model = SearchConfig
        fields = ['google', 'bing', 'baidu', 'indexnow', 'quota']

    def clean(self):
        values = super().clean()
        if values.get('remove') and values.get('token'):
            self.add_error('remove', '清除与更新不能同时选用。')
        if values.get('quota') and (values.get('remove') or
                                    not (values.get('token') or self.instance.encrypted_token)):
            self.add_error('quota', '启用前请填写令牌，清除令牌时请将额度设为 0。')
        return values

    def save(self, commit=True):
        obj = super().save(commit=False)
        obj.pk = 1
        if self.cleaned_data.get('remove'):
            obj.encrypted_token = ''
        elif self.cleaned_data.get('token'):
            obj.encrypted_token = cipher(settings.SECRET_KEY).encrypt(self.cleaned_data['token'].encode()).decode()
        if commit:
            obj.save()
        return obj


@admin.register(SearchConfig)
class SiteAdmin(admin.ModelAdmin):
    form = SearchForm
    list_display = ('__str__', 'checked', 'size', 'indexnow', 'pending', 'token_state')
    readonly_fields = ('checked', 'size', 'pending', 'token_state', 'sitemap')
    fieldsets = [
        ('站点地图', {'fields': ('sitemap', 'checked', 'size', 'pending')}),
        ('首页验证标签', {'fields': ('google', 'bing', 'baidu'),
                      'description': '在各平台添加 https://truck.diwuzhou.cn/ 属性，选择 HTML 标签。仅粘贴 content 值，保存后返回平台验证并提交站点地图。'} ),
        ('增量通知', {'fields': ('indexnow', 'token_state', 'token', 'quota', 'remove'),
                    'description': '平台收到通知后仍需自行抓取和决定是否收录。请在网址推送回执查看结果。'}),
    ]

    @admin.display(description='站点地图')
    def sitemap(self, obj):
        return format_html('<a href="{0}/sitemap.xml">{0}/sitemap.xml</a>', settings.SITE_URL)

    @admin.display(description='待通知')
    def pending(self, obj):
        return 'IndexNow {} · 百度 {}'.format(*(Page.objects.exclude(**{k: F('digest')}).count()
                                               for k in ['indexnow', 'baidu']))

    @admin.display(description='百度推送')
    def token_state(self, obj):
        return ('已启用' if obj.quota else '已暂停') if obj.encrypted_token else '未配置'

    def has_module_permission(self, request):
        return request.user.is_superuser

    def has_view_permission(self, request, obj=None):
        return request.user.is_superuser

    has_change_permission = has_view_permission

    def has_add_permission(self, request):
        return request.user.is_superuser and not SearchConfig.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


class EvidenceAdmin(admin.ModelAdmin):
    def has_change_permission(self, request, obj=None):
        return False

    has_delete_permission = has_change_permission
    has_add_permission = has_change_permission


@admin.register(Receipt)
class ReceiptAdmin(EvidenceAdmin):
    list_display = ('at', 'engine', 'total', 'accepted', 'result', 'retry_at')
    list_filter = ('engine', 'accepted')
    fields = ('at', 'engine', 'accepted', 'result', 'retry_at', 'paths')
    date_hierarchy = 'at'

    @admin.display(description='网址数')
    def total(self, obj):
        return len(obj.paths)


@admin.register(Traffic)
class TrafficAdmin(EvidenceAdmin):
    def get_urls(self):
        return [path('monitor/', self.admin_site.admin_view(self.monitor),
                     name='searchops_monitor')] + super().get_urls()

    def monitor(self, request):
        return dashboard(self,request)

    list_display = ('day', 'source', 'purpose', 'identity', 'group', 'method', 'hits', 'pages',
                    'client_errors', 'server_errors', 'timed', 'slow')
    list_filter = ('purpose', 'identity', 'source', 'group', 'day')
    date_hierarchy = 'day'
    change_list_template = 'admin/searchops/traffic.html'

    def changelist_view(self, request, extra_context=None):
        if not self.has_view_permission(request):
            return super().changelist_view(request, extra_context)
        end = timezone.localdate()
        start = end - timedelta(days=6)
        totals = Traffic.objects.filter(day__range=[start, end]).aggregate(
            verified=Sum('hits', filter=Q(identity__in=['匹配平台 IP 段', '正反向 DNS 匹配']), default=0),
            claimed=Sum('hits', filter=Q(identity='身份未核验'), default=0),
            referrals=Sum('hits', filter=Q(purpose='AI 来源请求'), default=0),
            errors=Sum('server_errors', default=0),
        )
        return super().changelist_view(request, {**(extra_context or {}), 'totals': totals,
                                                 'period_start': start, 'period_end': end})


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ('week', 'platform', 'group', 'indexed', 'impressions', 'clicks', 'leads', 'quotes', 'ratio')
    list_filter = ('platform', 'group', 'week')

    @admin.display(description='询盘到报价')
    def ratio(self, obj):
        return f'{obj.quotes / obj.leads:.1%}' if obj.leads and obj.quotes is not None else '—'


@admin.register(Citation)
class CitationAdmin(admin.ModelAdmin):
    list_display = ('day', 'platform', 'question', 'url', 'stale')
    list_filter = ('platform', 'stale', 'day')
    search_fields = ('question', 'summary', 'url')
    date_hierarchy = 'day'
