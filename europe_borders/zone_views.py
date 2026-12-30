import json
from datetime import timedelta
from uuid import UUID

from django.http import JsonResponse, HttpResponseBadRequest
from django.shortcuts import render
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .integration import verified
from .models import OfficialQueue, ZoneReport, ZoneRun
from .zone_service import COUNTRIES, PORTS, SOURCE, MIRROR, MINSK, claim, config, finish, times, worker_key


@csrf_exempt
@require_POST
def receive(request, action):
    if len(request.body) > 4096 or not verified(request, worker_key()):
        return JsonResponse({'error':'Unauthorized'}, status=403)
    now = timezone.now()
    if action == 'start':
        run = claim(now)
        return JsonResponse({'id':str(run.pk), 'ports':list(PORTS), 'officialOnly':run.official_only} if run else {'id':None})
    try:
        data = json.loads(request.body)
        if not isinstance(data, dict) or not isinstance(data.get('id'), str):
            raise ValueError
        status = finish(UUID(data['id']), data, now)
    except (ZoneRun.DoesNotExist, ValueError, UnicodeError):
        return JsonResponse({'error':'Invalid delivery'}, status=400)
    return JsonResponse({'status':status})


def dashboard(request):
    from web.seo import canonical
    country = request.GET.get('country', '')
    if country and country not in COUNTRIES:
        return HttpResponseBadRequest('未知口岸方向。')
    reports = ZoneReport.public()
    latest = reports.first()
    today = timezone.now().astimezone(MINSK).date()
    settings = config()
    run = ZoneRun.objects.first()
    ctx = {
        'title':'白俄罗斯口岸货车排队日报与历史趋势｜波兰、立陶宛、拉脱维亚',
        'description':'查询白俄罗斯七个口岸的排队货车数、前日变化、七日平均和最近三十天趋势。按明斯克日期记录。',
        'canonical':canonical(request, []), 'noindex':bool(country or not latest),
        'country':country, 'countries':COUNTRIES.items(), 'source':SOURCE, 'mirror':MIRROR, 'latest':latest,
        'enabled':settings.enabled, 'daily_time':settings.daily_time,
        'failed':run and run.status=='failed' and run.date==today and not (latest and latest.date==today),
        'old':latest and latest.date<today, 'history':reports[:10],
    }
    if latest:
        ctx.update(official_context(latest, country))
        def selected(report):
            return [r for r in report.rows if not country or r['code']==country]
        rows = selected(latest)
        start = today-timedelta(days=29)
        def verified(report):
            return {r['port']:r['trucks'] for r in selected(report) if r['trucks'] is not None}
        ports = verified(latest)
        totals = {}
        if ports:
            for p in reports.filter(date__range=(start, today), source_kind=latest.source_kind):
                counts = verified(p)
                if counts.keys() == ports.keys():
                    totals[p.date] = sum(counts.values())
        scale = max(1, max(totals.values(), default=0))
        series = []
        for i in range(30):
            day = start+timedelta(days=i)
            count = totals.get(day)
            height = max(2, round(100*count/scale)) if count is not None else None
            series.append(dict(day=day, count=count, height=height))
        ctx.update(rows=rows, total=sum(ports.values()) if ports else None, coverage=len(ports),
                   observed=times(latest.observed_at or latest.run.fetched_at), clock=times(latest.run.fetched_at),
                   series=series, start=start, today=today, days=len(totals), direction=COUNTRIES.get(country,'全部方向'))
    return render(request,'europe_borders/queue.html',ctx)


def official_context(report, country=''):
    if not report.gpk:
        return {}
    extra = OfficialQueue.objects.select_related('run').filter(report=report, published=True).first()
    if not extra:
        return {}
    rows = [r for r in extra.rows if not country or r['code']==country]
    total = sum(r['trucks'] for r in rows)
    return {'official_reading':extra, 'official_rows':rows, 'official_total':total, 'official_count':f'{total:,}',
            'official_clock':extra.page_time or times(extra.run.fetched_at)}


@require_GET
def worksheet(request):
    # The public worksheet runs locally. No form submissions or third-party scripts.
    response = render(request, 'europe_borders/worksheet.html', {
        'ports':[(port, name, COUNTRIES[code]) for port,(name,code) in PORTS.items()], 'source':SOURCE,
    })
    response['X-Robots-Tag'] = 'noindex, nofollow'
    response['Referrer-Policy'] = 'no-referrer'
    response['Content-Security-Policy'] = (
        "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; "
        "form-action 'none'; base-uri 'none'; frame-ancestors 'none'")
    return response
