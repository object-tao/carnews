from datetime import date,timedelta
from django.core.paginator import Paginator
from django.http import Http404,HttpResponseBadRequest
from django.shortcuts import get_object_or_404,render
from django.urls import reverse
from django.utils import timezone
from .models import Checkpoint,CollectionRun,DailyReport,Observation
from .service import active_ports,latest_observations,settings_row
from web.seo import public_page,canonical


def dashboard(request):
    config=settings_row()
    country=request.GET.get('country','')
    selected=request.GET.get('date','')
    country_options=list(active_ports().order_by('country__name').values_list('country__slug','country__name').distinct())
    if country and country not in dict(country_options): return HttpResponseBadRequest('请选择有效的监测国家。')
    try: day=date.fromisoformat(selected) if selected else None
    except ValueError: return HttpResponseBadRequest('日期格式应为 YYYY-MM-DD。')
    now=timezone.now()
    rows=[]
    latest_run=CollectionRun.objects.first()
    latest_ids=set(latest_run.observations.values_list('pk',flat=True)) if latest_run else set()
    for port,obs in latest_observations(country=country):
        stale=obs is None or obs.source_published_at<now-timedelta(hours=config.max_source_age_hours)
        delayed=stale or obs.last_seen<now-timedelta(hours=2) or bool(latest_run and latest_run.status in ['failed','partial'] and obs.pk not in latest_ids and latest_run.received_at>obs.last_seen)
        previous=Observation.objects.filter(checkpoint=port).exclude(pk=obs.pk).first() if obs else None
        change=None
        if obs and previous and obs.queue_qualifier==previous.queue_qualifier=='exact':
            delta=obs.queue_count-previous.queue_count
            change=(f'+{delta}' if delta>0 else str(delta))+'辆' if delta else '数量相同'
        rows.append({'port':port,'observation':obs,'stale':stale,'delayed':delayed,'change':change,'previous':previous})
    history=Observation.objects.filter(checkpoint__enabled=True).select_related('checkpoint','checkpoint__country')
    if country: history=history.filter(checkpoint__country__slug=country)
    if day: history=history.filter(source_published_at__date=day)
    reports=DailyReport.objects.filter(article__published=True,article__published_at__lte=now).select_related('article').order_by('-date')
    if country: reports=reports.filter(observations__checkpoint__country__slug=country).distinct()
    if day: reports=reports.filter(date=day)
    params=request.GET.copy();params.pop('page',None)
    return render(request,'europe_borders/dashboard.html',{
        'title':'欧洲入境口岸排队：波兰、拉脱维亚方向货车动态','description':'查看白俄罗斯驶入波兰、拉脱维亚方向的官方口岸货车排队通报、来源更新时间和历史日报。',
        'rows':rows,'history':public_page(history,request.GET.get('page'),20),'reports':reports[:15],
        'country_options':country_options,'country':country,'selected_date':selected,'query':params.urlencode(),
        'paused':not config.enabled,'latest_run':latest_run,'collection_delayed':not latest_run or latest_run.received_at<now-timedelta(hours=2),'noindex':bool(country or selected or request.GET.get('page') or not any(row['observation'] for row in rows)),
        'canonical':canonical(request,['country','date','page']),
    })


def preview(request,pk):
    if not request.user.is_active or not request.user.is_staff or not request.user.has_perm('europe_borders.view_dailyreport'): raise Http404
    report=get_object_or_404(DailyReport.objects.select_related('article'),pk=pk)
    response=render(request,'article.html',{'item':report.article,'title':report.article.title,'preview':True,'noindex':True})
    response['Cache-Control']='private, no-store';response['X-Robots-Tag']='noindex, nofollow'
    return response
