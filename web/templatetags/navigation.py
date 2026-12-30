"""Public navigation. Use the same categories and destinations as the listing pages."""
from django import template
from django.db.models import Exists, OuterRef
from django.urls import reverse

from faq.models import Category
from web.models import ResourceType, Route
from web.views import public_topics

register = template.Library()


def resource_links():
    types = ResourceType.objects.annotate(
        is_topic=Exists(public_topics().filter(pk=OuterRef('pk')))
    )
    index = reverse('resources')
    yield 'all', '全部资料', index
    for kind in types:
        url = (reverse('resource-topic', args=[kind.slug]) if kind.is_topic
               else f'{index}?type={kind.slug}')
        yield kind.slug, kind.name, url
        if kind.slug == 'vehicles':
            yield 'viewer-3d', '3D车型', reverse('vehicles-3d')
    if not any(kind.slug == 'vehicles' for kind in types):
        yield 'viewer-3d', '3D车型', reverse('vehicles-3d')
    yield 'routes', '线路介绍', index + '?type=routes'


def selection(context):
    request = context['request']
    page = request.resolver_match.url_name if request.resolver_match else None
    item = context.get('item')
    if page in ('oversize-index', 'oversize-country', 'oversize-preview'):
        return 'routes', 'oversize'
    if page in ('routes', 'route'):
        return 'routes', context.get('region') or getattr(item, 'region', 'all')
    if page in ('vehicles-3d', 'vehicle-3d'):
        return 'resources', 'viewer-3d'
    if page in ('resources', 'resource-topic'):
        return 'resources', context.get('resource_type') or 'all'
    if getattr(item, 'kind', None) == 'resources':
        return 'resources', getattr(item.resource_type, 'slug', 'all')
    if page in ('faq-index', 'faq-category', 'faq-detail', 'faq-preview'):
        category = context.get('category') or getattr(item, 'category', None)
        return 'faq', getattr(category, 'slug', 'all')
    if page in ('prices', 'freight-rate') or getattr(item, 'category', None) == '参考运价':
        return 'news', 'prices'
    if page in ('europe-border-updates','belarus-queue') or context.get('europe_report') or context.get('zone_report'):
        return 'news', 'europe'
    if page == 'border-updates':
        source = request.GET.get('source')
        return 'news', source if source in ('cgr', 'horgos') else 'borders'
    if context.get('horgos_report'):
        return 'news', 'horgos'
    if page == 'cgr-preview' or (page == 'article' and context.get('report')):
        return 'news', 'cgr'
    if getattr(item, 'category', None) == '口岸动态':
        return 'news', 'borders'
    if page == 'news' or getattr(item, 'kind', None) == 'news':
        return 'news', 'news'
    return page, None


@register.inclusion_tag('main-nav.html', takes_context=True)
def main_nav(context):
    current, selected = selection(context)
    routes = reverse('routes')
    news = reverse('news')
    borders = reverse('border-updates')
    faq = reverse('faq-index')
    sections = [
        ('home', '首页', reverse('home'), []),
        ('routes', '运输线路', routes, [
            ('all', '全部区域', routes),
            *((key, label, f'{routes}?region={key}') for key, label in Route.REGIONS),
            ('oversize', '超限规则', reverse('oversize-index')),
        ]),
        ('about', '关于我们', reverse('about'), []),
        ('news', '行业资讯', news, [
            ('news', '行业新闻', news),
            ('prices', '参考运价', reverse('prices')),
            ('borders', '口岸动态', borders),
            ('horgos', '霍尔果斯放行报告', borders + '?source=horgos#history'),
            ('cgr', '哈萨克斯坦预约日报', borders + '?source=cgr#history'),
            ('europe', '欧洲入境口岸排队', reverse('europe-border-updates')),
        ]),
        ('resources', '资源库', reverse('resources'), list(resource_links())),
        ('faq', '卡车/卡航 FAQ', faq, [
            ('all', '全部主题', faq),
            *((cat.slug, cat.name, cat.get_absolute_url())
              for cat in Category.objects.filter(enabled=True).only('slug', 'name')),
        ]),
    ]
    return {'sections': sections, 'current': current, 'selected': selected}
