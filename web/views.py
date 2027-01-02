import json
import re
from django.shortcuts import render, get_object_or_404, redirect
from django.http import HttpResponse, JsonResponse, FileResponse, Http404
from django.db.models import F, Q
from django.core.paginator import Paginator
from django.utils import timezone
from django.conf import settings
from oversize.models import Guide as CountryGuide
from .guides import TOPICS, GUIDES, EDITED
from .models import Route, Article, Country, ResourceType, FreightRate
from .seo import public_page,canonical,breadcrumb_schema,organization,schema_json,absolute

def public_articles():
    return Article.objects.filter(published=True, published_at__lte=timezone.now()).filter(
        Q(cgr_report__isnull=True) | Q(cgr_report__run__status='success'),
        Q(horgos_report__isnull=True) | Q(horgos_report__run__status='success'),
    )


def public_topics():
    from django.db.models import Max
    return ResourceType.objects.filter(
        slug__in=TOPICS, articles__in=public_articles().filter(kind='resources')
    ).annotate(last_update=Max('articles__updated_at')).order_by('order', 'pk')
def home(request):
    from searchops.platforms import verification_tags
    return render(request,'home.html',{'verification_tags':verification_tags(),'title':'国际公路整车运输｜中亚、欧洲及英国卡车服务','routes':Route.objects.filter(published=True)[:4],'articles':public_articles().filter(story__isnull=True)[:3], 'headlines':public_articles().filter(story__isnull=False).prefetch_related('countries')[:3]})
def about(request): return render(request,'about.html',{'title':'关于我们'})
def contact(request):
    choices = Route.objects.filter(published=True)
    slug = request.GET.get('route')
    selected = get_object_or_404(choices, slug=slug) if slug else None
    return render(request, 'contact.html', {'title': '联系我们', 'routes': choices,
                                          'selected': selected, 'noindex': bool(slug)})
def routes(request):
    region = request.GET.get('region','')
    if region and region not in dict(Route.REGIONS): raise Http404
    items = Route.objects.filter(published=True)
    if region: items=items.filter(region=region)
    return render(request,'routes.html',{'title':(dict(Route.REGIONS)[region]+'国际公路整车运输线路') if region else '国际公路整车运输线路','routes':items,'regions':Route.REGIONS,'region':region,'noindex':bool(region or not items.exists()),'canonical':canonical(request,['region'])})
def route(request, slug):
    item=get_object_or_404(Route,published=True,slug=slug)
    from faq.models import Question
    crumbs=[('首页','/'),('运输线路','/routes/'),(item.title,item.get_absolute_url())]
    guide = GUIDES.get(item.slug)
    description = guide[0] if guide else item.summary
    schema = {'@context': 'https://schema.org', '@type': 'Service', 'name': item.title,
              'description': description, 'url': absolute(item.get_absolute_url()),
              'serviceType': '国际公路货物整车运输', 'areaServed': item.countries,
              'provider': {'@id': absolute('/#organization')}}
    resources = public_articles().filter(kind='resources')
    reports = public_articles().filter(
        kind='news', category='参考运价', countries__slug__in=guide[5] if guide else ()
    ).distinct().order_by(F('quote_date').desc(nulls_last=True), '-published_at', '-pk')
    return render(request, 'route.html', {
        'title': item.title + '国际公路整车运输', 'description': description, 'item': item,
        'edited': max(item.updated_at, EDITED) if guide else item.updated_at,
        'oversize_guides': CountryGuide.public().filter(
            slug__in={'china', *(guide[5] if guide else []), *item.country_tags.values_list('slug', flat=True)}),
        'guide': guide, 'monitor': guide[6] if guide else None,
        'linked_countries': item.country_tags.filter(articles__in=resources).distinct(),
        'breadcrumbs': crumbs, 'breadcrumb_schema': breadcrumb_schema(crumbs),
        'route_schema': schema_json(schema), 'reports': reports[:2],
        'related_resources': resources.filter(related_routes=item),
        'topics': public_topics().filter(slug__in=['vehicles', 'ports', 'heavy-cargo']),
        'related_faqs': Question.objects.public().filter(related_routes=item).distinct()[:6],
        'rates': public_rates().filter(route=item)[:3],
    })


def articles(request, kind, topic=None):
    if kind not in ['news','resources']: raise Http404
    items = public_articles().filter(kind=kind).select_related('resource_type').prefetch_related('countries')
    q = request.GET.get('q','').strip()[:100]
    category = request.GET.get('category','')
    country = request.GET.get('country','')
    resource_type = request.GET.get('type','') if kind == 'resources' else ''
    topics = {t.slug: t for t in public_topics()} if kind == 'resources' else {}
    if topic:
        if topic not in topics or (resource_type and resource_type != topic):
            raise Http404
        resource_type = topic
    if resource_type and resource_type!='routes' and not ResourceType.objects.filter(slug=resource_type).exists(): raise Http404
    if country.startswith('cgr-'):
        from cgr.catalog import COUNTRIES
        code=country.removeprefix('cgr-')
        if code in dict(COUNTRIES): return redirect('/news/border-updates/?country='+code,permanent=True)
    if country and not Country.objects.filter(slug=country).exists(): raise Http404
    news_regions=[]
    news_region=since=''
    if kind=='news':
        from datetime import timedelta
        from newsdesk.models import Region
        news_regions=list(Region.objects.all())
        news_region=request.GET.get('region','')
        since=request.GET.get('since','')
        if news_region:
            if news_region=='all-news':
                items=items.filter(story__isnull=False)
            elif news_region in {r.slug for r in news_regions}:
                items=items.filter(story__region__slug=news_region)
            else:
                raise Http404
        if since:
            if since not in ('1','7','30','90'):
                raise Http404
            items=items.filter(published_at__date__gte=timezone.localdate()-timedelta(days=int(since)-1))
    category_items = items.filter(resource_type__slug=resource_type) if resource_type and resource_type != 'routes' else items
    categories = sorted(set(category_items.values_list('category',flat=True)))
    knowledge_guide = None
    if resource_type == 'knowledge' and not (q or category or country):
        knowledge_guide = public_articles().filter(slug='heavy-haul-handbook', kind='resources', resource_type__slug='knowledge').first()
    vehicle_guide = None
    if resource_type == 'vehicles' and not (q or category or country):
        vehicle_guide = public_articles().filter(slug='vehicle-handbook', kind='resources', resource_type__slug='vehicles').first()
    bridge_guide = None
    if resource_type == 'bridges' and not (q or category or country):
        bridge_guide = public_articles().filter(slug='bridge-handbook', kind='resources', resource_type__slug='bridges').first()
    heavy_cargo_guide = None
    country_rules_guide = None
    if resource_type == 'heavy-cargo' and not (q or category or country):
        heavy_cargo_guide = public_articles().filter(slug='heavy-cargo-handbook', kind='resources', resource_type__slug='heavy-cargo').first()
        country_rules_guide = public_articles().filter(slug='country-heavy-haul-handbook', kind='resources', resource_type__slug='heavy-cargo').first()
    route_items = Route.objects.filter(published=True).prefetch_related('country_tags')
    if q:
        items = items.filter(Q(title__icontains=q)|Q(body__icontains=q)|Q(summary__icontains=q)|Q(location__icontains=q)|Q(countries__name__icontains=q)).distinct()
        route_items = route_items.filter(Q(title__icontains=q)|Q(body__icontains=q)|Q(countries__icontains=q)|Q(country_tags__name__icontains=q)).distinct()
    if country:
        items = items.filter(countries__slug=country)
        route_items = route_items.filter(country_tags__slug=country)
    if category: items = items.filter(category=category)
    if resource_type and resource_type != 'routes': items = items.filter(resource_type__slug=resource_type)
    # Routes are shared records, not copied into resource articles.
    if resource_type == 'routes': items = route_items
    params = request.GET.copy()
    params.pop('page', None)
    params.pop('type', None)
    filter_params = params.copy()
    filter_params.pop('category', None)
    filter_query = filter_params.urlencode()
    if resource_type and not topic: params['type'] = resource_type
    page_query = params.urlencode()
    page = public_page(items,request.GET.get('page'),9)
    if resource_type in topics and not topic and not (q or category or country):
        from django.urls import reverse
        url = reverse('resource-topic', args=[resource_type])
        args = params.copy()
        args.pop('type', None)
        if page.number > 1:
            args['page'] = page.number
        return redirect(url + ('?' + args.urlencode() if args else ''), permanent=True)
    crumbs = [('首页','/'), ('资源库','/resources/'), (topics[topic].name,request.path)] if topic else []
    base_title='行业资讯' if kind=='news' else '资源库'
    if resource_type: base_title+=' · '+('线路介绍' if resource_type=='routes' else ResourceType.objects.get(slug=resource_type).name)
    return render(request,'articles.html',{
        'title':base_title+(f' · 第{page.number}页' if page.number>1 else ''), 'page':page,'q':q,'kind':kind,
        'topic':topic, 'description':TOPICS.get(topic),
        'news_regions':news_regions,'news_region':news_region,'since':since,
        'breadcrumbs':crumbs, 'breadcrumb_schema':breadcrumb_schema(crumbs) if topic else '',
        'canonical':canonical(request, ([] if topic else ['type']) + ['country','category','q','page','region','since']),
        'noindex':bool(news_region or since or q or category or country or (resource_type and not topic) or not (page.paginator.count or (kind=='resources' and not resource_type and route_items.exists()))),
        'category':category,'categories':categories,'countries':Country.objects.all(),'country':country,
        'resource_types':ResourceType.objects.all(),'resource_type':resource_type,'knowledge_guide':knowledge_guide,
        'vehicle_guide':vehicle_guide,
        'bridge_guide':bridge_guide,
        'heavy_cargo_guide':heavy_cargo_guide,
        'country_rules_guide':country_rules_guide,
        'route_preview':route_items[:3] if kind == 'resources' and not resource_type and not category else [],
        'filter_query':filter_query,'page_query':page_query,
    })
def article(request,slug):
    item=get_object_or_404(public_articles(),slug=slug)
    if hasattr(item, 'cgr_report'):
        from cgr.views import detail
        return detail(request, item.cgr_report)
    keywords=list(dict.fromkeys(word.strip() for word in re.split('[,，]',item.seo_keywords) if word.strip()))
    schema={'@context':'https://schema.org','@type':'Article','headline':item.title,'description':item.summary,'datePublished':item.published_at.isoformat(),'dateModified':item.updated_at.isoformat(),'author':{'@type':'Organization','name':item.author},'mainEntityOfPage':settings.SITE_URL+item.get_absolute_url(),'inLanguage':'zh-CN','articleSection':item.category}
    if keywords: schema['keywords']=keywords
    from .models import SiteSettings
    schema['publisher']=organization(SiteSettings.objects.first() or SiteSettings())
    if item.image: schema['image']=absolute('/article-images/'+item.slug+'/')
    references=list(item.references.values_list('url',flat=True))
    if item.source: references.append(item.source)
    if references: schema['citation']=list(dict.fromkeys(references))
    parent_name,parent_url=('资源库','/resources/') if item.kind=='resources' else ('行业资讯','/news/')
    if item.category=='参考运价': parent_name,parent_url='参考运价','/prices/'
    elif item.category=='口岸动态': parent_name,parent_url='口岸动态','/news/border-updates/'
    crumbs=[('首页','/'),(parent_name,parent_url),(item.title,item.get_absolute_url())]
    context={'title':item.seo_title or item.title,'description':item.summary,'keywords':', '.join(keywords),'is_article':True,'item':item,'related_resources':item.related_resources.filter(published=True,published_at__lte=timezone.now()),'related_routes':item.related_routes.filter(published=True)}
    context.update(breadcrumbs=crumbs,breadcrumb_schema=breadcrumb_schema(crumbs),historical_rate=item.category=='参考运价' and item.quote_date and item.quote_date<timezone.localdate())
    if item.image: context['share_image']=schema['image']
    if slug.endswith('-heavy-haul-transport-rules'):
        context['oversize_guide'] = CountryGuide.public().filter(live__data__code=slug.split('-')[0].upper()).first()
    template='article.html'
    if item.kind=='news' and hasattr(item,'story'):
        schema['@type']='NewsArticle'
        schema['about']=item.story.region.name
        context['news_story']=item.story
        context['news_assisted']=item.story.log_set.filter(action__in=['AI 撰稿','示范稿']).exists()
    if item.kind == 'news' and item.category == '参考运价' and item.quote_date and item.body_format == 'markdown':
        from .rate_posters import poster_catalog
        from .templatetags.content import article_body
        context['market_html'] = article_body(item)
        from market.history import digest, MONEY
        edition = getattr(item, 'rate_edition', None)
        scope = edition.scope if edition else None
        if not edition or edition.posters:
            context['rate_cards'] = poster_catalog(context['market_html'], item.quote_date, scope)
            if scope:
                context.update(poster_scope=scope, poster_currency=MONEY[scope['currency']])
        if edition and edition.qa and digest(item.body) == edition.body_hash:
            qa = {'@context':'https://schema.org','@type':'FAQPage','mainEntity':[
                {'@type':'Question','name':q,'acceptedAnswer':{'@type':'Answer','text':a}} for q,a in edition.qa]}
            context['market_schema'] = json.dumps(qa,ensure_ascii=False).replace('<',r'\u003c')
    if hasattr(item, 'horgos_report'):
        from horgos.presentation import report_context
        context.update(report_context(item.horgos_report))
        template='horgos/report.html'
        schema['citation']='中国电子口岸'
    if hasattr(item, 'zone_report'):
        from europe_borders.zone_service import GPK, MIRROR, SOURCE, times
        from europe_borders.zone_views import official_context
        report = item.zone_report
        context.update(official_context(report))
        schema['citation'] = [GPK,MIRROR,item.source] if report.gpk else SOURCE
        if context.get('official_reading'):
            schema['citation'].append(SOURCE)
        context.update(zone_report=report, report_card={
            'queue':True, 'rows':report.rows, 'total':report.total,
            'gpk':report.gpk, 'coverage':report.coverage,
            'observed':times(report.observed_at or report.run.fetched_at),
            'as_of':times(report.run.fetched_at), 'manual':report.run.trigger=='manual',
        })
        if extra := context.get('official_reading'):
            context['report_card']['official'] = {
                'queue':True, 'rows':extra.rows, 'total':extra.total, 'gpk':False,
                'manual':extra.run.trigger=='manual', 'page_time':extra.page_time, 'as_of':context['official_clock'],
            }
        qa = {'@context':'https://schema.org','@type':'FAQPage','mainEntity':[
            {'@type':'Question','name':q,'acceptedAnswer':{'@type':'Answer','text':a}} for q,a in report.qa]}
        context['market_schema'] = json.dumps(qa,ensure_ascii=False).replace('<',r'\u003c')
    if hasattr(item, 'europe_report'):
        context['europe_report']=item.europe_report
        schema['citation']=list(item.europe_report.observations.values_list('source_url',flat=True).distinct())
    context['schema']=json.dumps(schema,ensure_ascii=False).replace(chr(60),chr(92)+'u003c')
    return render(request,template,context)
def download(request,slug):
    item=get_object_or_404(public_articles(),slug=slug)
    if not item.attachment: raise Http404
    return FileResponse(item.attachment.open('rb'),as_attachment=True,filename=item.attachment.name.rsplit('/',1)[-1])
def robots(request):
    private=['/admin/','/media/','/integrations/','/faq/preview/','/border-reports/','/europe-border-reports/','/healthz/']
    return HttpResponse('User-agent: *\n'+''.join('Disallow: '+path+'\n' for path in private)+'Sitemap: '+settings.SITE_URL+'/sitemap.xml\n',content_type='text/plain')

def llms(request):
    text='# Quantum 深圳昆腾国际公路整车运输\n\n深圳市昆腾电子商务有限公司。服务中国出发至中亚、欧洲及英国、俄罗斯与白俄罗斯、东南亚的国际公路货物整车运输。\n\n## 公开栏目\n'
    links=[('运输线路','/routes/'),('行业资讯','/news/'),('口岸动态','/news/border-updates/'),('欧洲入境口岸排队','/news/border-updates/europe/'),('白俄罗斯货车排队日报','/news/border-updates/europe/queue/'),('参考运价','/prices/'),('运输资料库','/resources/'),('卡车与卡航 FAQ','/faq/'),('关于我们','/about/'),('业务咨询','/contact/')]
    from .vehicles import SECTIONS
    rules = list(CountryGuide.public())
    if rules:
        links.append(('各国公路运输超限规则', '/routes/oversize-rules/'))
        links += [(g.live.data['name'] + '公路运输超限规则', g.get_absolute_url()) for g in rules]
    links.append(('3D车型', '/resources/3d/'))
    links += [('3D车型 · ' + section.title, section.get_absolute_url()) for section, _ in SECTIONS]
    links += [(r.title, r.get_absolute_url()) for r in Route.objects.filter(published=True)]
    links += [(t.name, f'/resources/type/{t.slug}/') for t in public_topics()]
    text+=''.join(f'- [{name}]({absolute(path)})\n' for name,path in links)
    text+='\n## 引用说明\n引用报价、口岸数据和国别研究资料时，请同时保留日期、单位、适用条件和来源链接。历史运价不代表当前正式报价；不同口岸统计分别表示预约、放行或排队数量，不能互相替代。以各页面可见正文为准，缺失数据不能视为零。\n'
    return HttpResponse(text,content_type='text/plain; charset=utf-8')
def health(request):
    from django.db import connection
    with connection.cursor() as c: c.execute('SELECT 1')
    return JsonResponse({'status':'ok'})

def contact_qr(request):
    from .models import SiteSettings
    site = SiteSettings.objects.first()
    if not site or not site.qr: raise Http404
    return FileResponse(site.qr.open('rb'))

def public_rates():
    return FreightRate.objects.filter(published=True, published_at__lte=timezone.now(), route__published=True).select_related('route')

def freight_rates(request):
    items = public_rates()
    reports = public_articles().filter(kind='news', category='参考运价').prefetch_related('countries').order_by(F('quote_date').desc(nulls_last=True), '-published_at', '-pk')
    q = request.GET.get('q','').strip()[:100]
    country = request.GET.get('country','')
    status = request.GET.get('status','')
    if country and not Country.objects.filter(slug=country).exists(): raise Http404
    if status not in ['','valid','expired','upcoming','reports']: raise Http404
    today = timezone.localdate()
    if q:
        items = items.filter(Q(origin__icontains=q)|Q(destination__icontains=q)|Q(vehicle__icontains=q)|Q(cargo__icontains=q)|Q(route__title__icontains=q))
        reports = reports.filter(Q(title__icontains=q)|Q(summary__icontains=q)|Q(body__icontains=q))
    if country:
        items = items.filter(route__country_tags__slug=country)
        reports = reports.filter(countries__slug=country)
    if status == 'valid': items = items.filter(valid_from__lte=today, valid_until__gte=today)
    elif status == 'expired': items = items.filter(valid_until__lt=today)
    elif status == 'upcoming': items = items.filter(valid_from__gt=today)
    if status in ['valid','expired','upcoming']: reports = reports.none()
    elif status == 'reports': items = items.none()
    params = request.GET.copy()
    params.pop('page',None)
    report_params = request.GET.copy()
    report_params.pop('report_page',None)
    page=public_page(items,request.GET.get('page'),9)
    report_page=public_page(reports,request.GET.get('report_page'),9)
    return render(request,'rates.html',{'title':'国际公路整车参考运价','page':page,'report_page':report_page,'q':q,'country':country,'countries':Country.objects.all(),'status':status,'page_query':params.urlencode(),'report_page_query':report_params.urlencode(),'canonical':canonical(request,['country','status','q','page','report_page']),'noindex':bool(q or country or status or not (page.paginator.count or report_page.paginator.count))})

def freight_rate(request,slug):
    item = get_object_or_404(public_rates(),slug=slug)
    return render(request,'rate.html',{'title':str(item),'item':item,'description':'管理员维护的整车运输参考运价；请核对有效期与适用条件。'})

def resource_image(request,slug):
    item = get_object_or_404(public_articles(),slug=slug)
    if not item.image: raise Http404
    variant=request.GET.get('size','')
    from .image_variants import SIZES,display_image
    from PIL import Image,UnidentifiedImageError
    if variant and variant not in SIZES: raise Http404
    try:
        response = HttpResponse(display_image(item.image,variant),content_type='image/webp') if variant else FileResponse(item.image.open('rb'))
    except (OSError,UnidentifiedImageError,Image.DecompressionBombError):
        raise Http404 from None
    response['Cache-Control'] = 'no-store'
    return response
