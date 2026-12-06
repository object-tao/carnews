import json
from types import SimpleNamespace
from django import forms
from django.conf import settings
from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied, ValidationError
from django.http import HttpResponseRedirect
from django.template.response import TemplateResponse
from django.urls import path, reverse
from django.utils import timezone
from django.utils.html import format_html, format_html_join
from faq.models import Category, Question
from web.templatetags.content import article_body
from .models import Configuration, FeishuMember, Generation
from .service import IntegrationError, access, api_json, save_faq, submit
from .credentials import NAMES, credentials, encrypt


class GenerateForm(forms.Form):
    raw_text = forms.CharField(label='业务文字', max_length=4000, widget=forms.Textarea(attrs={'rows': 7, 'cols': 85, 'placeholder': '霍尔果斯-海拉顿，13m5轴，货物高3m，9100kg，价格：15000USD'}), help_text='一条文字生成一篇FAQ；金额直接展示，单位默认USD/车。请提交可公开使用的报价。')
    category = forms.ModelChoiceField(label='FAQ 子栏目', queryset=Category.objects.filter(enabled=True))
    quote_date = forms.DateField(label='报价日期', initial=timezone.localdate, widget=forms.DateInput(attrs={'type': 'date'}, format='%Y-%m-%d'), help_text='默认今天，请按实际报价日期调整。')
    fees = forms.CharField(label='费用包含项', max_length=500, required=False, help_text='例如：运费及境外转关费；留空则公开说明“费用包含范围需确认”。')
    source_url = forms.URLField(label='来源页面', max_length=1000, required=False)
    auto_publish = forms.BooleanField(label='生成成功后直接发布', required=False, help_text='校验通过且无相似FAQ时发布；需要补充或核对时保留生成结果。')


class ConfigurationForm(forms.ModelForm):
    class Meta:
        model = Configuration
        fields = '__all__'

    ark_api_key = forms.CharField(label='豆包 API Key', required=False, widget=forms.PasswordInput(render_value=False), help_text='留空保留已保存的值。')
    feishu_app_id = forms.CharField(label='飞书 App ID', required=False, widget=forms.PasswordInput(render_value=False))
    feishu_app_secret = forms.CharField(label='飞书 App Secret', required=False, widget=forms.PasswordInput(render_value=False))
    feishu_verification_token = forms.CharField(label='飞书 Verification Token', required=False, widget=forms.PasswordInput(render_value=False))
    feishu_encrypt_key = forms.CharField(label='飞书 Encrypt Key', required=False, widget=forms.PasswordInput(render_value=False))
    clear_credentials = forms.MultipleChoiceField(label='清除已保存的凭证', choices=[(name, name) for name in NAMES], required=False, widget=forms.CheckboxSelectMultiple, help_text='仅在停用或更换凭证时选择；服务器环境中配置的值优先。')

    def save(self, commit=True):
        obj = super().save(commit=False)
        stored = dict(obj.credentials)
        for name in self.cleaned_data.get('clear_credentials', []): stored.pop(name, None)
        for name in NAMES:
            value = self.cleaned_data.get(name.lower(), '').strip()
            if value: stored[name] = encrypt(value)
        obj.credentials = stored
        if commit: obj.save()
        return obj


@admin.register(Configuration)
class ConfigurationAdmin(admin.ModelAdmin):
    form = ConfigurationForm
    list_display = ['__str__', 'enabled', 'model', 'daily_limit', 'connection_status']
    readonly_fields = ['connection_status', 'connection_test', 'updated_at']
    fields = ['enabled', 'model', 'daily_limit', 'instructions', 'connection_status', 'ark_api_key', 'feishu_app_id', 'feishu_app_secret', 'feishu_verification_token', 'feishu_encrypt_key', 'clear_credentials', 'connection_test', 'updated_at']

    def has_add_permission(self, request): return request.user.is_superuser and not Configuration.objects.exists()
    def has_change_permission(self, request, obj=None): return request.user.is_superuser
    def has_view_permission(self, request, obj=None): return request.user.is_superuser
    def has_delete_permission(self, request, obj=None): return False

    @admin.display(description='服务器配置状态')
    def connection_status(self, obj):
        try: values = credentials(obj)
        except ValueError: return '凭证无法解密，请重新填写或恢复对应的服务器密钥。'
        return format_html('豆包密钥：{}；飞书凭证：{}；回调校验：{}。可在下方填写；加密保存，留空保留。服务器环境值优先。', '已配置' if values['ARK_API_KEY'] else '未配置', '已配置' if values['FEISHU_APP_ID'] and values['FEISHU_APP_SECRET'] else '未配置', '已配置' if values['FEISHU_VERIFICATION_TOKEN'] and values['FEISHU_ENCRYPT_KEY'] else '未配置')

    @admin.display(description='连接测试')
    def connection_test(self, obj): return '保存配置后，点击页面底部“测试豆包连接”。此操作会调用一次模型。'

    change_form_template = 'admin/faq_ai/configuration.html'

    def response_change(self, request, obj):
        if '_test_connection' in request.POST:
            try:
                api_key = credentials(obj)['ARK_API_KEY']
                if not api_key or not (obj.model or settings.ARK_MODEL): raise IntegrationError('请先配置豆包 API Key 和模型 / 接入点 ID。')
                data = api_json('https://ark.cn-beijing.volces.com/api/v3/responses', {'model': obj.model or settings.ARK_MODEL, 'max_output_tokens': 64, 'thinking': {'type': 'disabled'}, 'input': '只回复：连接成功'}, bearer=api_key, timeout=20)
                if not data.get('output'): raise IntegrationError('模型未返回有效响应。')
                self.message_user(request, '豆包连接成功。')
            except (IntegrationError, ValueError) as exc: self.message_user(request, str(exc), messages.ERROR)
            return HttpResponseRedirect(request.path)
        return super().response_change(request, obj)


@admin.register(FeishuMember)
class FeishuMemberAdmin(admin.ModelAdmin):
    list_display = ['user', 'open_id', 'enabled']
    search_fields = ['user__username', 'open_id']
    autocomplete_fields = ['user']
    def has_module_permission(self, request): return request.user.is_superuser
    def has_view_permission(self, request, obj=None): return request.user.is_superuser
    def has_add_permission(self, request): return request.user.is_superuser
    def has_change_permission(self, request, obj=None): return request.user.is_superuser
    def has_delete_permission(self, request, obj=None): return request.user.is_superuser


@admin.register(Generation)
class GenerationAdmin(admin.ModelAdmin):
    class Media:
        css = {'all': ['faq-ai-admin.css']}
    change_form_template = 'admin/faq_ai/generation.html'
    list_display = ['id', 'status', 'raw_summary', 'submitted_by', 'channel', 'auto_publish', 'quote_date', 'question_link', 'created_at']
    list_filter = ['status', 'channel', 'auto_publish', 'category', 'quote_date']
    search_fields = ['raw_text', 'submitted_by__username', 'question__question']
    list_select_related = ['submitted_by', 'question']
    readonly_fields = ['raw_text', 'category', 'quote_date', 'fees', 'source_url', 'auto_publish', 'submitted_by', 'channel', 'status', 'result_preview', 'issues_preview', 'similar_links', 'question_link', 'error', 'notification_error', 'model_used', 'usage', 'attempts', 'created_at', 'updated_at']
    fields = readonly_fields
    actions = None

    def has_module_permission(self, request): return access(request.user)
    def has_view_permission(self, request, obj=None): return access(request.user) and (obj is None or obj.submitted_by_id == request.user.pk or request.user.is_superuser)
    def has_change_permission(self, request, obj=None): return self.has_view_permission(request, obj)
    def has_add_permission(self, request): return access(request.user)
    def has_delete_permission(self, request, obj=None): return False

    def get_queryset(self, request):
        qs = super().get_queryset(request)
        return qs if request.user.is_superuser else qs.filter(submitted_by=request.user)

    def add_view(self, request, form_url='', extra_context=None):
        if not access(request.user): raise PermissionDenied
        initial = {'category': Category.objects.filter(slug='pricing-and-fees', enabled=True).first()}
        if request.GET.get('from'):
            old = self.get_queryset(request).filter(pk=request.GET['from']).first()
            if old: initial.update({key: getattr(old, key) for key in ['raw_text', 'category', 'quote_date', 'fees', 'source_url']})
        form = GenerateForm(request.POST if request.method == 'POST' else None, initial=initial)
        if request.method == 'POST' and form.is_valid():
            try:
                job, created = submit(request.user, **form.cleaned_data)
                self.message_user(request, '已提交生成，请稍后刷新此页查看结果。' if created else '发现相同提交，已打开原生成记录。')
                return HttpResponseRedirect(reverse('admin:faq_ai_generation_change', args=[job.pk]))
            except ValidationError as exc: form.add_error(None, exc)
        config = Configuration.objects.first()
        try: configured = bool(credentials(config)['ARK_API_KEY'])
        except ValueError: configured = False
        return TemplateResponse(request, 'admin/faq_ai/generate.html', {**self.admin_site.each_context(request), 'title': 'AI生成FAQ', 'form': form, 'opts': self.model._meta, 'ready': bool(config and config.enabled and configured and (config.model or settings.ARK_MODEL)), 'has_view_permission': True})

    def get_urls(self):
        return [path('<int:object_id>/operate/', self.admin_site.admin_view(self.operate), name='faq_ai_generation_operate')] + super().get_urls()

    def operate(self, request, object_id):
        if request.method != 'POST': raise PermissionDenied
        job = self.get_object(request, str(object_id))
        if not job or not self.has_change_permission(request, job): raise PermissionDenied
        action = request.POST.get('action')
        try:
            if action in ['draft', 'publish']:
                item = save_faq(job.pk, request.user, publish=action == 'publish')
                self.log_change(request, job, '保存草稿' if action == 'draft' else '直接发布FAQ')
                return HttpResponseRedirect(reverse('admin:faq_question_change', args=[item.pk]))
            elif action == 'retry' and job.status == 'failed' and not job.question_id:
                Generation.objects.filter(pk=job.pk, status='failed', question__isnull=True).update(status='queued', error='', updated_at=timezone.now())
                self.message_user(request, '已重新提交生成。')
            elif action == 'resend' and job.chat_id:
                Generation.objects.filter(pk=job.pk).update(notify_pending=True, updated_at=timezone.now())
                self.message_user(request, '已安排重新发送飞书卡片。')
            else: raise ValidationError('当前状态不支持此操作。')
        except ValidationError as exc: self.message_user(request, '；'.join(exc.messages), messages.ERROR)
        return HttpResponseRedirect(reverse('admin:faq_ai_generation_change', args=[job.pk]))

    def changeform_view(self, request, object_id=None, form_url='', extra_context=None):
        obj = self.get_object(request, object_id) if object_id else None
        return super().changeform_view(request, object_id, form_url, {**(extra_context or {}), 'show_save': False, 'show_save_and_continue': False, 'show_save_and_add_another': False, 'can_publish_faq': access(request.user, publish=True), 'job': obj})

    def raw_summary(self, obj): return obj.raw_text[:55]
    raw_summary.short_description = '业务文字'

    @admin.display(description='生成结果预览')
    def result_preview(self, obj):
        if not obj.result: return '生成完成后展示；可刷新页面查看。'
        detail = article_body(SimpleNamespace(body_format='markdown', body=obj.result.get('body', '')))
        return format_html('<section class="faq-ai-preview"><h2>{}</h2><p>{}</p>{}<p>SEO标题：{}<br>关键词：{}</p></section>', obj.result.get('question', ''), obj.result.get('short_answer', ''), detail, obj.result.get('seo_title', ''), obj.result.get('seo_keywords', ''))

    @admin.display(description='待核对事项')
    def issues_preview(self, obj): return '；'.join(obj.issues) or '无'

    @admin.display(description='相似FAQ')
    def similar_links(self, obj):
        return format_html_join('、', '<a href="{}">{}</a>', ((reverse('admin:faq_question_change', args=[item.pk]), item.question) for item in Question.objects.filter(pk__in=obj.duplicate_ids))) or '无'

    @admin.display(description='FAQ编辑入口')
    def question_link(self, obj):
        return format_html('<a href="{}">编辑FAQ</a>', reverse('admin:faq_question_change', args=[obj.question_id])) if obj.question_id else '尚未保存'
