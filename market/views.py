import io
from types import SimpleNamespace
from datetime import timedelta
from django import forms
from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied
from django.core.paginator import Paginator
from django.http import HttpResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import path, reverse
from django.utils import timezone

from faq_ai.credentials import credentials
from faq_ai.models import Configuration, FeishuMember
from .history import DEFAULT, public_editions, series
from .models import Batch, Price, Rules
from .pipeline import (can_publish, can_submit, defaults, decrypt, enqueue, publish)
from .sheets import LIMIT, VEHICLES, SheetError


class SettingsForm(forms.ModelForm):
    class Meta:
        model = Rules
        exclude = []


class UploadForm(SettingsForm):
    file = forms.FileField(label='选择文件',required=False,
                           widget=forms.FileInput(attrs={'accept':'.xlsx,.csv,.txt,.tsv'}))
    pasted = forms.CharField(label='或粘贴表格',required=False,strip=False,max_length=500000,
        widget=forms.Textarea(attrs={'rows':4,'placeholder':'从 Excel 或 WPS 复制两行表头和报价行，粘贴到这里'}))
    day = forms.DateField(label='报价日期',required=False,widget=forms.DateInput(attrs={'type':'date'}))
    publish_day = forms.DateField(label='发布日期',required=False,widget=forms.DateInput(attrs={'type':'date'}))

    def clean(self):
        result = super().clean()
        f, text = result.get('file'),result.get('pasted','').strip()
        if bool(f)==bool(text):
            raise forms.ValidationError('请选择一个文件或粘贴一份报价。')
        if f and f.size>LIMIT:
            raise forms.ValidationError('文件不能超过 5 MB。')
        return result


def nav(user):
    items = [
        ('market-upload','上传报价',can_submit(user)),
        ('market-records','运价记录',can_submit(user) or user.has_perm('market.view_batch') or can_publish(user)),
        ('market-prices','运价数据库',user.has_perm('market.view_price')),
        ('market-trend','运价分析',user.has_perm('market.view_price')),
        ('market-settings','发布规则',user.has_perm('market.change_rules')),
    ]
    return [(label,reverse(name)) for name,label,allowed in items if allowed]


def page(request,title,template,**context):
    request.current_app = admin.site.name
    return render(request,'admin/market/'+template+'.html',{
        **admin.site.each_context(request),'title':title,'menu':nav(request.user),**context})


def upload(request, settings_page=False):
    if settings_page:
        if not request.user.has_perm('market.change_rules'):
            raise PermissionDenied
        form = SettingsForm(request.POST or None,instance=defaults())
    else:
        if not can_submit(request.user):
            raise PermissionDenied
        form = UploadForm(request.POST or None, request.FILES or None,instance=defaults())
        if not can_publish(request.user):
            form.fields['auto'].disabled=True
            form.initial['auto']=False
    if request.method=='POST' and form.is_valid():
        if settings_page:
            rule = form.save(commit=False)
            rule.pk = 1
            rule.save()
            messages.success(request,'默认规则已保存，仅应用于之后提交的任务。')
            return redirect('market-settings')
        data = form.cleaned_data
        f = data['file']
        try:
            job = enqueue(request.user,f.name if f else '粘贴报价.txt',
                          f.read() if f else data['pasted'].encode(),form.instance,data['day'],data['publish_day'])
            return redirect('market-detail',job.pk)
        except SheetError as exc:
            form.add_error(None,str(exc))
    config = Configuration.objects.first()
    try:
        keys = credentials(config)
    except ValueError:
        keys = {}
    from django.conf import settings
    ai = bool(config and config.enabled and (config.model or settings.ARK_MODEL) and keys.get('ARK_API_KEY'))
    binding = FeishuMember.objects.filter(user=request.user,enabled=True).exists()
    bot = all(keys.get('FEISHU_'+k) for k in ['APP_ID','APP_SECRET','VERIFICATION_TOKEN','ENCRYPT_KEY'])
    return page(request,'发布规则' if settings_page else '上传报价','upload',form=form,
                rules=settings_page,ai=ai,binding=binding,bot=bot,
                params=[form[k] for k in ('country','origin','currency','unit','terms','markup','threshold')],
                checks=[form[k] for k in ('auto','ai','faq','posters','notify')])


def records_for(user):
    qs = Batch.objects.select_related('owner','edition__article').defer('encrypted')
    if can_publish(user) or user.has_perm('market.view_batch'):
        return qs
    if can_submit(user):
        return qs.filter(owner=user)
    raise PermissionDenied


def records(request):
    jobs = records_for(request.user)
    status = request.GET.get('status','')
    if status:
        jobs = jobs.filter(status=status)
    return page(request,'运价记录','records',status=status,states=Batch.STATES,params='status='+status,
                listing=Paginator(jobs,20).get_page(request.GET.get('page')))


def detail(request,pk):
    job = get_object_or_404(records_for(request.user),pk=pk)
    review = can_publish(request.user)
    owner = request.user == job.owner
    if request.method=='POST':
        action = request.POST.get('action')
        try:
            if action=='publish':
                if not request.POST.get('confirm'):
                    raise SheetError('请先勾选确认本次发布。')
                published = publish(pk,request.user,request.POST.get('version'))
                messages.success(request,'运价已发布。' if published else '已安排在指定日期发布。')
            elif not review and not owner:
                raise PermissionDenied
            elif action=='cancel':
                Batch.objects.filter(pk=pk,status__in=['review','ready','failed','scheduled']).update(
                    status='cancelled',pending=False,updated=timezone.now())
            elif action=='retry' and job.status in ('review','ready','failed'):
                dates = {}
                for k in ('day','publish_day'):
                    try:
                        dates[k] = forms.DateField(required=False).clean(request.POST.get(k))
                    except forms.ValidationError:
                        raise SheetError('请检查日期格式。') from None
                if job.status=='failed' and not job.encrypted and not job.file_key:
                    raise SheetError('请重新上传。')
                # A new record preserves the previous review and the original sealed upload.
                updated = dict(job.options,auto=False)
                if not job.encrypted:
                    Batch.objects.filter(pk=pk,status='failed').update(status='queued',error='',options=updated,
                        pending=False,updated=timezone.now(),**dates)
                else:
                    new = Batch.objects.create(name=job.name,owner=job.owner,encrypted=job.encrypted,
                                               options=updated,**dates)
                    return redirect('market-detail',new.pk)
            elif action=='resend' and job.options['notify']:
                Batch.objects.filter(pk=pk).update(pending=True,updated=timezone.now())
            else:
                raise PermissionDenied
        except SheetError as exc:
            messages.error(request,str(exc))
        return redirect('market-detail',pk)
    return page(request,'报价任务 #'+str(pk),'detail',job=job,d=job.details,review=review,
                preview=SimpleNamespace(body=job.details['content']['body'],body_format='markdown') if job.details.get('content') else None,
                operate=review or owner,can_read=request.user.has_perm('market.download_source'),
                waiting=job.status in ('running','queued'),can_retry=job.status in ('review','ready','failed'),
                pending_review=job.status in ('ready','review'))


def original(request,pk):
    if not request.user.has_perm('market.download_source'):
        raise PermissionDenied
    job = get_object_or_404(records_for(request.user),pk=pk)
    try:
        from django.http import FileResponse
        return FileResponse(io.BytesIO(decrypt(job)), as_attachment=True,filename=job.name,
                            content_type='application/octet-stream')
    except SheetError as exc:
        return HttpResponse(str(exc),status=409,content_type='text/plain')


def sample(request):
    if not can_submit(request.user):
        raise PermissionDenied
    from openpyxl import Workbook
    from openpyxl.utils import get_column_letter
    from openpyxl.styles import Font, PatternFill
    from .sheets import CITIES
    sheet = Workbook()
    ws = sheet.active
    ws.title = '整车运价'
    ws.append(['报价日期',''])
    ws['B1'].number_format = 'yyyy-mm-dd'
    ws.append(['序号','目的地/车型','国家'])
    for i,v in enumerate(VEHICLES):
        x = 4+i*4
        ws.merge_cells(start_row=2,start_column=x,end_row=2,end_column=x+3)
        ws.cell(2,x,v)
        for j,label in enumerate(['司机','转关','税点','总计']):
            ws.cell(3,x+j,label)
            ws.column_dimensions[get_column_letter(x+j)].width=13
    for country,cities in CITIES.items():
        for city in cities.split():
            ws.append([ws.max_row-2,city,country])
    for row in ws.iter_rows(min_row=2,max_row=3):
        for cell in row:
            cell.font=Font(bold=True,color='FFFFFF')
            cell.fill=PatternFill('solid',fgColor='1A2757' if cell.row==2 else '245C83')
    ws.freeze_panes='D4'
    ws.column_dimensions['A'].width=15
    ws.column_dimensions['B'].width=22
    ws.column_dimensions['C'].width=22
    buf=io.BytesIO()
    sheet.save(buf)
    return HttpResponse(buf.getvalue(),content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                        headers={'Content-Disposition':'attachment; filename="truck-rates.xlsx"'})


def prices(request,trend=False):
    if not request.user.has_perm('market.view_price'):
        raise PermissionDenied
    editions = public_editions()
    lines = Price.objects.filter(edition__in=editions).select_related('edition__article')
    all_lines=lines
    fields = ('edition__series','country','city','vehicle')
    filters = []
    for field,label,default in zip(fields,['报价口径','国家','城市','车型'],[series(DEFAULT),'哈萨克斯坦','阿拉木图','大通道5轴']):
        key = field.split('__')[-1]
        choices = list((lines if trend else all_lines).order_by(field).values_list(field,flat=True).distinct())
        value = request.GET.get(key,'')
        if trend and value not in choices:
            value = default if default in choices else next(iter(choices),'')
        if value:
            lines = lines.filter(**{field:value})
        filters.append((key,label,choices,value))
    days = request.GET.get('days','all')
    if days in ('7','30','90'):
        lines = lines.filter(edition__day__gte=timezone.localdate()-timedelta(days=int(days)-1))
    for key,lookup in [('start','gte'),('end','lte')]:
        try:
            day = forms.DateField(required=False).clean(request.GET.get(key))
        except forms.ValidationError:
            return HttpResponse('无效日期',status=400)
        if day:
            lines = lines.filter(**{'edition__day__'+lookup:day})
    params = request.GET.copy()
    params.pop('page',None)
    context = dict(trend=trend,filters=filters,params=params.urlencode(),days=days)
    if trend:
        points=list(lines.order_by('edition__day'))
        if points:
            lo,hi=min(r.amount for r in points),max(r.amount for r in points)
            span=max(1,(points[-1].edition.day-points[0].edition.day).days)
            for row in points:
                row.x = round(32+736*(row.edition.day-points[0].edition.day).days/span,1)
                row.y = round(181-140*float((row.amount-lo)/(hi-lo)),1) if hi>lo else 110
            context.update(points=points,latest=points[-1],low=lo,high=hi,mean=sum(r.amount for r in points)/len(points))
    context['listing']=Paginator(lines.order_by('-edition__day','city','pk'),40).get_page(request.GET.get('page'))
    return page(request,'运价分析' if trend else '运价数据库','prices',**context)


def admin_path(route,view,name,**kwargs):
    return path('admin/market/'+route,admin.site.admin_view(view),kwargs,name='market-'+name)


urlpatterns = [
    admin_path('',upload,'upload'),
    admin_path('sample/',sample,'sample'),
    admin_path('records/',records,'records'),
    admin_path('records/<int:pk>/',detail,'detail'),
    admin_path('records/<int:pk>/source/',original,'original'),
    admin_path('prices/',prices,'prices'),
    admin_path('trend/',prices,'trend',trend=True),
    admin_path('settings/',upload,'settings',settings_page=True),
]
