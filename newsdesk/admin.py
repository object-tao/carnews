from django import forms
from django.contrib import admin,messages
from django.core.exceptions import PermissionDenied, ValidationError
from django.core.paginator import Paginator
from django.http import Http404
from django.shortcuts import get_object_or_404,redirect
from django.template.response import TemplateResponse
from django.urls import path, reverse
from django.db import models, transaction
from django.utils import timezone
from faq_ai.credentials import credentials

from .models import Region,Source,Glossary,Item,Settings,Log,Translation,TOPICS
from .worker import summary
from .collect import submit
from .editor import spent,provider,publish,withdraw
from .language import needs_translation


@admin.register(Region)
class RegionAdmin(admin.ModelAdmin):
    list_display=['name','slug']


@admin.register(Glossary)
class TermsAdmin(admin.ModelAdmin):
    list_display=['term','translation']
    search_fields=['term','translation']


@admin.register(Source)
class SourceAdmin(admin.ModelAdmin):
    list_display=['name','region','grade','enabled','trusted','checked','message','failures']
    list_filter=['enabled','grade','trusted','region']
    search_fields=['name','url']
    readonly_fields=['checked','message','failures']

    def has_change_permission(self,request,obj=None):
        return request.user.is_superuser

    has_add_permission=has_change_permission
    has_delete_permission=has_change_permission


@admin.register(Settings)
class SettingsAdmin(admin.ModelAdmin):
    list_display=['__str__','enabled','interval','auto','daily','last_scan','heartbeat']
    readonly_fields=['last_scan','heartbeat']
    fieldsets=[
        ('定时与发布',{'fields':['enabled','interval','lookback','daily','auto','requested','heartbeat','last_scan']}),
        ('筛选与写稿',{'fields':['include','exclude','model','instructions']}),
        ('配图',{'fields':['image_model','image_fee','image_limit']}),
        ('调用与费用',{'fields':['calls','tokens','unit_in','unit_out','budget']}),
        ('日报通知',{'fields':['chat','digest_time']}),
    ]

    def has_change_permission(self,request,obj=None):
        return request.user.is_superuser

    has_view_permission=has_change_permission

    def has_add_permission(self,request):
        return False

    def has_delete_permission(self,request,obj=None):
        return False


@admin.register(Log)
class LogAdmin(admin.ModelAdmin):
    list_display=['created','action','item','model','tokens','cost','detail']
    list_filter=['action','created']
    search_fields=['detail','item__headline','item__raw_title']
    list_select_related=['item']

    def has_change_permission(self,request,obj=None):
        return False

    def has_add_permission(self,request):
        return False

    def has_delete_permission(self,request,obj=None):
        return False


class Intake(forms.ModelForm):
    class Meta:
        model=Item
        fields=['region','url','raw_title','posted','raw']
        labels={'raw':'粘贴原文（有网址时可留空）','raw_title':'来源或原文标题'}
        widgets={'posted':forms.DateInput(format='%Y-%m-%d',attrs={'type':'date'}),
                 'raw':forms.Textarea(attrs={'rows':6,'placeholder':'支持中文、俄文、英文及其他语言。请勿包含私人或保密信息。'})}


@admin.register(Item)
class DeskAdmin(admin.ModelAdmin):
    list_display=['title_link','status','region','source','posted','note_short','created']
    list_filter=['status','region','topic','manual','created']
    search_fields=['raw_title','headline','url','raw','summary','translation__title','translation__body']
    list_select_related=['source','region','translation']
    formfield_overrides={models.DateField:{
        'widget':forms.DateInput(format='%Y-%m-%d',attrs={'type':'date'})}}
    filter_horizontal=['countries']
    fields=['posted','topic','region','countries','headline','summary','body','keywords','seo']
    change_form_template='admin/newsdesk/review.html'
    change_list_template='admin/newsdesk/inbox.html'

    @admin.display(description='来源标题 / 中文标题')
    def title_link(self,obj):
        return str(obj)[:64]

    @admin.display(description='处理情况')
    def note_short(self,obj):
        return obj.note[:60]

    def get_urls(self):
        return [
            path('desk/',self.admin_site.admin_view(self.desk),name='newsdesk_desk'),
            path('publish/',self.admin_site.admin_view(self.board),name='newsdesk_board'),
            path('publish/<int:pk>/',self.admin_site.admin_view(self.preview),name='newsdesk_preview'),
        ]+super().get_urls()

    def has_delete_permission(self,request,obj=None):
        return False

    def has_add_permission(self,request):
        return False

    def has_change_permission(self,request,obj=None):
        if obj and obj.status in ('fetch','processing','live','queue'):
            return False
        return super().has_change_permission(request,obj)

    def can_publish(self,request):
        return request.user.has_perms(('newsdesk.change_item','web.change_article','web.add_article'))

    def board(self,request):
        if not self.has_view_permission(request):
            raise PermissionDenied
        Q=models.Q
        complete=~(Q(headline='')|Q(summary='')|Q(body=''))
        stages={
            'draft':('待发布',Q(status='review')&complete),
            'raw':('待处理素材',Q(status='review')&~complete),
            'working':('加工中',Q(status__in=['fetch','queue','processing'])),
            'live':('已发布',Q(status='live')),
            'hold':('已撤稿',Q(status='hold')),
            'failed':('失败',Q(status='failed')),
        }
        stage=request.GET.get('stage','draft')
        if stage not in stages:
            stage='draft'
        q=request.GET.get('q','').strip()[:180]
        topic=request.GET.get('topic','')
        region=request.GET.get('region','')
        rows=Item.objects.all()
        if q:
            rows=rows.filter(Q(headline__icontains=q)|Q(raw_title__icontains=q)|Q(url__icontains=q)|
                             Q(source__name__icontains=q)|Q(translation__title__icontains=q)|Q(keywords__icontains=q))
        if topic in TOPICS:
            rows=rows.filter(topic=topic)
        if region:
            rows=rows.filter(region__slug=region)
        counts=rows.aggregate(**{k:models.Count('pk',filter=cond) for k,(_,cond) in stages.items()})
        tabs=[(k,label,counts[k]) for k,(label,_) in stages.items()]
        size=request.GET.get('size','20')
        size=int(size) if size in ('20','50','100') else 20
        rows=rows.filter(stages[stage][1]).select_related('translation','region','article','source').order_by('-changed','-pk')
        page=Paginator(rows,size).get_page(request.GET.get('page'))
        return TemplateResponse(request,'admin/newsdesk/board.html',{
            **self.admin_site.each_context(request),'title':'新闻审核发布','page':page,'q':q,
            'stage':stage,'tabs':tabs,'regions':Region.objects.all(),'region':region,'topic':topic,
            'topics':TOPICS,'sizes':[20,50,100],'size':size,'can_publish':self.can_publish(request),
            'auto':Settings.objects.get(pk=1).auto})

    def preview(self,request,pk):
        if not self.has_view_permission(request):
            raise PermissionDenied
        board=reverse('admin:newsdesk_board')+'?'+request.GET.urlencode()
        if request.method=='POST':
            if not self.can_publish(request):
                raise PermissionDenied
            try:
                with transaction.atomic():
                    item=get_object_or_404(Item.objects.select_for_update(),pk=pk)
                    if request.POST.get('version')!=item.changed.isoformat():
                        raise ValidationError('稿件已更新，请重新核对。')
                    if not request.POST.get('confirmed'):
                        raise ValidationError('请先核对来源、时间和稿件内容。')
                    if not item.topic:
                        item.topic=request.POST.get('topic','')
                        if item.topic not in TOPICS:
                            raise ValidationError('请选择新闻主题。')
                        item.save(update_fields=['topic'])
                    publish(item.pk,actor=request.user.get_username())
            except ValidationError as exc:
                messages.error(request,'、'.join(exc.messages))
            else:
                messages.success(request,'已发布《'+item.headline+'》')
                return redirect(board)
        item=get_object_or_404(Item.objects.select_related('source','region','article','translation'),pk=pk)
        return TemplateResponse(request,'admin/newsdesk/preview.html',{
            **self.admin_site.each_context(request),'title':'新闻预览与审核','story':item,'board':board,
            'version':item.changed.isoformat(),'topics':TOPICS,'history':Log.objects.filter(item=item)[:40],
            'foreign':needs_translation(item.raw_title+'\n'+item.raw),
            'can_publish':self.can_publish(request) and item.has_draft and item.status in ('review','hold')})

    def desk(self,request):
        if not self.has_view_permission(request):
            raise PermissionDenied
        form=Intake()
        cfg=Settings.objects.get(pk=1)
        if request.method=='POST':
            if request.POST.get('action')=='collect':
                if not request.user.is_superuser:
                    raise PermissionDenied
                Settings.objects.update(requested=True)
                messages.info(request,'已申请采集，将在下一次轮询执行。' if cfg.enabled else '当前已暂停，恢复采集后执行。')
                return redirect('admin:newsdesk_desk')
            if not request.user.has_perm('newsdesk.add_item'):
                raise PermissionDenied
            form=Intake(request.POST)
            if form.is_valid():
                try:
                    item=submit(**form.cleaned_data)
                except (ValidationError,ValueError) as exc:
                    form.add_error(None,'链接或正文已入库，请在原始新闻中搜索。' if hasattr(exc,'error_dict') else
                                   '、'.join(exc.messages) if hasattr(exc,'messages') else '链接无效')
                else:
                    messages.success(request,'已导入。手动稿件须审核后发布。')
                    return redirect('admin:newsdesk_item_change',item.pk)
        try:
            ready=all(provider(cfg))
            keys=credentials()
            notify=bool(cfg.chat and keys['FEISHU_APP_ID'] and keys['FEISHU_APP_SECRET'])
        except ValueError:
            ready=notify=False
        calls,tokens,cost=spent()
        return TemplateResponse(request,'admin/newsdesk/desk.html',{
            **self.admin_site.each_context(request),'title':'新闻采编工作台','stats':summary().items(),
            'form':form,'config':cfg,'calls':calls,'tokens':tokens,'cost':cost,
            'ready':ready,'notify':notify,'sources':Source.objects.filter(enabled=True).count(),
            'bad':Source.objects.filter(enabled=True,failures__gt=0).count(),
            'pending':Item.objects.filter(status='queue').count(),
            'latest':Item.objects.exclude(status__in=['duplicate','skip']).select_related('source','region','translation')[:10],
            'recent':Log.objects.exclude(action='来源异常')[:6]})

    def changeform_view(self,request,object_id=None,form_url='',extra_context=None):
        if not object_id:
            raise Http404
        obj=get_object_or_404(Item,pk=object_id)
        if request.method=='POST':
            if not request.user.has_perm('newsdesk.change_item'):
                raise PermissionDenied
            if request.POST.get('version')!=obj.changed.isoformat():
                messages.warning(request,'状态已变化，请重新核对。')
                return redirect('admin:newsdesk_item_change',obj.pk)
            action=request.POST.get('decision')
            if action:
                try:
                    if action in ('publish','withdraw'):
                        if not self.can_publish(request):
                            raise PermissionDenied
                        if action=='publish':
                            if not request.POST.get('confirmed'):
                                raise ValidationError('请勾选已核对原文及发布时间。')
                            publish(obj.pk,actor=request.user.get_username())
                        else:
                            withdraw(obj.pk,request.user.get_username())
                    elif action=='translate' and obj.raw and needs_translation(obj.raw_title+'\n'+obj.raw):
                        copy,_=Translation.objects.get_or_create(item=obj)
                        if not copy.complete:
                            Translation.objects.filter(pk=copy.pk,complete=False).update(failures=0,retry_at=None)
                            messages.info(request,'已申请翻译，将按采编额度处理。')
                        return redirect('admin:newsdesk_item_change',obj.pk)
                    elif action in ('retry','ignore') and obj.status not in ('live','processing','fetch'):
                        if action=='retry' and obj.article_id:
                            raise ValidationError('曾发布的稿件请在此处手动校订。')
                        # A human intervention must not silently become an automatic publication.
                        changed=Item.objects.filter(pk=obj.pk,changed=obj.changed,status=obj.status).update(
                            status=('queue' if obj.raw else 'fetch') if action=='retry' else 'skip',
                            note='管理员已申请重新加工' if action=='retry' else '管理员已忽略',
                            manual=True,attempts=0,retry_at=None,changed=timezone.now())
                        if not changed:
                            raise ValidationError('请刷新并重试')
                        Log.objects.create(action='人工处理',item=obj,detail=request.user.get_username()+' '+action)
                    else:
                        raise ValidationError('当前状态不允许此操作。')
                except ValidationError as exc:
                    messages.error(request,'、'.join(exc.messages))
                else:
                    messages.success(request,'稿件状态已更新。')
                return redirect('admin:newsdesk_item_change',obj.pk)
        context={'can_publish':self.can_publish(request),'can_edit':request.user.has_perm('newsdesk.change_item'),
                 'foreign':needs_translation(obj.raw_title+'\n'+obj.raw),
                 'story':obj,'version':obj.changed.isoformat(),'show_save_and_continue':True}
        return super().changeform_view(request,object_id,form_url,context)

    def save_model(self,request,obj,form,change):
        obj.manual=True
        obj.status='review'
        obj.note='编辑已保存，请核对后签发'
        super().save_model(request,obj,form,change)
        Log.objects.create(action='保存草稿',item=obj,detail=request.user.get_username())

    def response_change(self,request,obj):
        messages.success(request,'已保存草稿，请核对预览后发布。')
        return redirect('admin:newsdesk_item_change',obj.pk)
