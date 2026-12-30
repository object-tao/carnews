from datetime import date, timedelta
from itertools import groupby
import json
from urllib.parse import urlencode
from django.conf import settings
from django.core.paginator import Paginator
from django.db.models import Q
from django.http import Http404, HttpResponse, HttpResponseBadRequest
from django.shortcuts import get_object_or_404, render
from django.utils import timezone
from .catalog import COUNTRIES, SOURCE_URL
from .models import Checkpoint, CollectionRun, DailyReport
from .posters import reservation_cards


def public_reports():
    return DailyReport.objects.filter(article__published=True, article__published_at__lte=timezone.now(), run__status='success').select_related('article', 'run')


def may_preview(request):
    return (request.GET.get('preview') == '1' and request.user.is_active and request.user.is_staff
            and request.user.has_perm('cgr.view_dailyreport') and request.user.has_perm('cgr.view_observation'))


def filtered_observations(request, report):
    country = request.GET.get('country', '')
    node = request.GET.get('port', '')
    q = request.GET.get('q', '').strip()[:100]
    day = request.GET.get('day', '')
    if country and country not in dict(COUNTRIES):
        raise ValueError('请选择有效的国家或地区。')
    if node and (not node.isascii() or not node.isdigit() or len(node) > 10):
        raise ValueError('请选择有效的口岸。')
    selected_day = date.fromisoformat(day) if day else None
    # Public access is based on the report's immutable selected run, never an arbitrary run id.
    items = report.run.observations.select_related('checkpoint', 'checkpoint__article').order_by('checkpoint__country', 'checkpoint_id', 'day')
    if country:
        items = items.filter(checkpoint__country=country)
    if node:
        items = items.filter(checkpoint_id=int(node))
    if q:
        q = q.replace('波基图', '巴克图').replace('杜拉特', '都拉塔')
        items = items.filter(Q(checkpoint__name__icontains=q) | Q(checkpoint__source_name__icontains=q))
    if selected_day:
        items = items.filter(day=selected_day)
    return items


def report_context(request, report):
    observations = list(filtered_observations(request, report))
    dates = sorted({o.day for o in observations})
    grouped = []
    for code, label in COUNTRIES:
        nodes = []
        country_rows = [o for o in observations if o.checkpoint.country == code]
        for _, group in groupby(country_rows, key=lambda o: o.checkpoint_id):
            cells = list(group)
            checkpoint = cells[0].checkpoint
            tiers = sorted({tier for cell in cells for tier in cell.quotas}, key=int)
            earliest = []
            for tier in tiers:
                first = next((cell for cell in cells if cell.quotas.get(tier, 0) > 0), None)
                earliest.append({'tier': tier, 'day': first.day if first else None})
            article = checkpoint.article
            info_url = article.get_absolute_url() if article and article.published and article.published_at and article.published_at <= timezone.now() else ''
            nodes.append({'checkpoint': checkpoint, 'cells': cells, 'first': cells[0], 'earliest': earliest, 'info_url': info_url})
        if nodes:
            grouped.append({'code': code, 'name': label, 'nodes': nodes})
    ports = Checkpoint.objects.filter(observation__runs=report.run).distinct()
    if request.GET.get('country'):
        ports = ports.filter(country=request.GET['country'])
    parameters = request.GET.copy()
    parameters.pop('page', None)
    parameters.pop('history_page', None)
    parameters.pop('date', None)
    query = parameters.urlencode()
    latest_run = CollectionRun.objects.order_by('-started_at', '-pk').first()
    stale = report.run.started_at < timezone.now() - timedelta(hours=26)
    recent_failure = bool(latest_run and latest_run.status == 'failed' and latest_run.started_at > report.run.started_at)
    return {
        'report': report, 'item': report.article, 'groups': grouped, 'dates': dates,
        'observations': observations, 'page': Paginator(observations, 100).get_page(request.GET.get('page')),
        'ports': ports, 'country_options': COUNTRIES, 'country': request.GET.get('country', ''),
        'selected_port': request.GET.get('port', ''), 'q': request.GET.get('q', '').strip()[:100],
        'selected_day': request.GET.get('day', ''), 'filter_query': query,
        'page_query': urlencode({**parameters.dict(), **({'date': request.GET['date']} if request.GET.get('date') else {})}),
        'node_count': sum(len(g['nodes']) for g in grouped), 'row_count': len(observations),
        'stale': stale, 'recent_failure': recent_failure, 'source_url': SOURCE_URL,
        'is_preview': may_preview(request),
        'related_resources': report.article.related_resources.filter(published=True, published_at__lte=timezone.now()),
    }


def dashboard(request):
    from web.models import Article
    from web.seo import public_page,canonical
    from django.db.models.functions import Coalesce
    countries = [('cn', '中国'), ('kz', '哈萨克斯坦')] + [(key, label) for key, label in COUNTRIES if key != 'cn'] + [('pl','波兰'),('lv','拉脱维亚'),('lt','立陶宛'),('by','白俄罗斯')]
    country = request.GET.get('country', '')
    source = request.GET.get('source', '')
    selected = request.GET.get('date', '')
    q = request.GET.get('q', '').strip()[:100]
    if country and country not in dict(countries) or source not in ['', 'horgos', 'cgr','europe','zone']:
        return HttpResponseBadRequest('筛选参数无效。')
    articles = Article.objects.filter(published=True, published_at__lte=timezone.now()).filter(
        Q(cgr_report__run__status='success') | Q(horgos_report__run__status='success') | Q(europe_report__isnull=False) | Q(zone_report__isnull=False))
    if source == 'horgos': articles = articles.filter(horgos_report__isnull=False)
    if source == 'cgr': articles = articles.filter(cgr_report__isnull=False)
    if source == 'zone': articles = articles.filter(zone_report__isnull=False)
    if source == 'europe': articles = articles.filter(europe_report__isnull=False)
    if country: articles = articles.filter(countries__name=dict(countries)[country])
    if q: articles = articles.filter(Q(title__icontains=q) | Q(summary__icontains=q))
    articles = articles.annotate(report_date=Coalesce('cgr_report__date', 'horgos_report__date','europe_report__date','zone_report__date'))
    if selected:
        try: articles = articles.filter(report_date=date.fromisoformat(selected))
        except ValueError: return HttpResponseBadRequest('报告日期格式应为 YYYY-MM-DD。')
    articles = articles.distinct().order_by('-report_date', '-published_at', '-pk')
    params = request.GET.copy()
    params.pop('history_page', None)
    history=public_page(articles,request.GET.get('history_page'),10)
    highlights = []
    if history.number == 1 and not (q or country or source or selected):
        for key, label, meaning in [
            ('zone', '白俄罗斯货车排队日报', '按明斯克日期查看，统计来源及时间见各期日报。'),
            ('europe', '白俄罗斯出境至欧盟', '通报时点的货车排队量。过境量须另看统计时段。'),
            ('horgos', '霍尔果斯口岸', '当日车辆预约与放行汇总，分别统计整车与重车。'),
            ('cgr', '哈萨克斯坦与周边口岸', '按方向、预约日期和档位查看名额，不能据此推算通行量。'),
        ]:
            field = key + '_report'
            row = articles.filter(**{field + '__isnull': False}).select_related(field + '__run').first()
            if not row:
                continue
            run = getattr(row, field).run
            stamp = run.fetched_at if key in ('europe','zone') else run.started_at
            highlights.append({'key': key, 'label': label, 'meaning': meaning, 'row': row, 'stamp': stamp,
                               'stale': not stamp or stamp < timezone.now() - timedelta(hours=36)})
    return render(request, 'cgr/dashboard.html', {
        'highlights': highlights,
        'title': '口岸动态：欧洲入境排队、霍尔果斯车辆与哈萨克斯坦预约日报',
        'description': '按国家、来源和日期查阅口岸汇总文章，了解欧洲入境排队、霍尔果斯车辆预约与放行及哈萨克斯坦口岸预约概况。',
        'history': history,'canonical':canonical(request,['source','country','date','q','history_page']),'noindex':bool(source or country or selected or q or not history.paginator.count),
        'history_query': params.urlencode(), 'country_options': countries,
        'country': country, 'source': source, 'selected_date': selected, 'q': q,
    })


def detail(request, report):
    if not may_preview(request) and not public_reports().filter(pk=report.pk).exists():
        raise Http404
    try: context = report_context(request, report)
    except ValueError: return HttpResponseBadRequest('筛选参数无效。')
    item = report.article
    if not context['is_preview']:
        context['reservation_cards'], context['china_cards'] = reservation_cards(
            report, context['groups'], context['dates'],
            filtered=any(context[k] for k in ('country', 'selected_port', 'q', 'selected_day')),
        )
    schema = {'@context': 'https://schema.org', '@type': 'Article', 'headline': item.title,
              'description': item.summary, 'datePublished': item.published_at.isoformat() if item.published_at else None,
              'dateModified': item.updated_at.isoformat(), 'inLanguage': 'zh-CN', 'articleSection': '口岸动态',
              'mainEntityOfPage': settings.SITE_URL + item.get_absolute_url(),
              'author': {'@type': 'Organization', 'name': item.author}, 'citation': SOURCE_URL,
              'keywords': item.seo_keywords.split(',')}
    from web.models import SiteSettings
    from web.seo import organization,breadcrumb_schema
    schema['publisher']=organization(SiteSettings.objects.first() or SiteSettings())
    crumbs=[('首页','/'),('口岸动态','/news/border-updates/'),(item.title,item.get_absolute_url())]
    context.update(breadcrumbs=crumbs,breadcrumb_schema=breadcrumb_schema(crumbs))
    context.update(title=item.seo_title or item.title, description=item.summary, keywords=item.seo_keywords,
                   is_article=True, schema=json.dumps(schema, ensure_ascii=False).replace('<', '\\u003c'),noindex=bool(any(request.GET.get(key) for key in ['country','port','day','q','page']) or may_preview(request)),canonical=settings.SITE_URL+item.get_absolute_url())
    response = render(request, 'cgr/report.html', context)
    if may_preview(request):
        response['X-Robots-Tag'] = 'noindex, nofollow'
        response['Cache-Control'] = 'private, no-store'
    return response


def preview(request, pk):
    if not may_preview(request):
        raise Http404
    return detail(request, get_object_or_404(DailyReport.objects.select_related('article', 'run'), pk=pk, run__status='success'))


def export(request, pk, format):
    if not may_preview(request): raise Http404
    from .exports import make_export
    reports = DailyReport.objects.select_related('article', 'run').filter(run__status='success')
    report = get_object_or_404(reports, pk=pk)
    if format not in ('csv', 'xlsx', 'html'):
        raise Http404
    try:
        observations = list(filtered_observations(request, report))
    except ValueError:
        return HttpResponseBadRequest('筛选参数无效。')
    data, content_type = make_export(report, observations, format)
    response = HttpResponse(data, content_type=content_type)
    response['Content-Disposition'] = f'attachment; filename="CGR-{report.date}-run-{report.run_id}.{format}"'
    response['X-Robots-Tag'] = 'noindex'
    response['Cache-Control'] = 'private, no-store' if may_preview(request) else 'no-store'
    return response
