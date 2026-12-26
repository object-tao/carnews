from django.contrib.admin.views.decorators import staff_member_required
from django.core.exceptions import PermissionDenied
from django.db.models import Q
from django.shortcuts import get_object_or_404, render
from django.urls import reverse
from django.views.decorators.cache import never_cache
from django.templatetags.static import static

from faq.models import Question
from web.guides import GUIDES
from web.models import Route
from web.seo import absolute, breadcrumb_schema, schema_json
from web.views import public_articles
from .editions import snapshot
from .models import Guide, CHAPTERS, EVIDENCE


def navigation(guides):
    for guide in guides:
        data = guide.live.data
        code = data['code'].lower()
        yield dict(url=guide.get_absolute_url(), name=data['name'], summary=data['summary'],
                   flag=static(f'posters/{code}.svg') if code in 'cn kz uz kg tm tj ru by am ge az'.split() else '',
                   code=data['code'], slug=guide.slug, reviewed=data['reviewed'])


def base():
    crumbs = [('首页', '/'), ('运输线路', '/routes/'), ('超限规则', reverse('oversize-index'))]
    return crumbs


def index(request):
    countries = list(navigation(Guide.public()))
    crumbs = base()
    schema = {'@context': 'https://schema.org', '@type': 'ItemList', 'name': '公路运输超限规则',
              'itemListElement': [
                  {'@type': 'ListItem', 'position': n, 'name': c['name'] + '超限规则', 'url': absolute(c['url'])}
                  for n, c in enumerate(countries, 1)]}
    return render(request, 'oversize/index.html', {
        'countries': countries, 'breadcrumbs': crumbs, 'breadcrumb_schema': breadcrumb_schema(crumbs),
        'title': '各国公路运输超限规则查询｜大件运输尺寸、总重与轴荷',
        'description': '按国家查询公路运输超高、超宽、超长、车货总重、轴荷和大件运输许可，查看适用车型、核对日期和法规来源。',
        'keywords': '超限规则,国际公路运输,大件运输许可,车辆限高,轴荷,中亚运输',
        'noindex': not countries, 'schema': schema_json(schema),
    })


def country(request, slug):
    guide = get_object_or_404(Guide.public(), slug=slug)
    return detail(request, guide, guide.live.data)


@never_cache
@staff_member_required
def preview(request, pk):
    if not request.user.has_perm('oversize.change_guide'):
        raise PermissionDenied
    guide = get_object_or_404(Guide, pk=pk)
    return detail(request, guide, snapshot(guide), preview=True)


def detail(request, guide, data, preview=False):
    name, code = data['name'], data['code'].lower()
    title = name + '公路运输超限规则'
    crumbs = base() + [(title, guide.get_absolute_url())]
    current = absolute(guide.get_absolute_url())
    grouped = {key: [] for key, _ in CHAPTERS}
    labels = dict(EVIDENCE)
    for rule in data['rules']:
        grouped[rule['chapter']].append({**rule, 'label': labels[rule['basis']]})
    chapters = [dict(key=key, title=label, rows=grouped[key]) for key, label in CHAPTERS if grouped[key]]
    metrics = []
    for key, label in CHAPTERS[:5]:
        rows = grouped[key]
        if not rows:
            continue
        first = rows[0]
        if key == 'weight' and len(rows) > 1 and first['basis'] != 'pending':
            metrics.append((key, '车货总重', '按车型查表', '轴数与组合条件'))
        elif key == 'axle' and first['basis'] != 'pending':
            metrics.append((key, '轴荷与轴组', '查看条件', first['heading']))
        else:
            value = first['value'] + ' ' + first['unit'] if first['value'] else first['label']
            caption = ('历史版本 · ' if first['basis'] == 'history' else '') + first['heading']
            metrics.append((key, label, value, caption))
    schema = {'@context': 'https://schema.org', '@type': 'WebPage', 'name': title,
              'url': current, 'description': data['summary'], 'inLanguage': 'zh-CN',
              'about': {'@type': 'Country', 'name': name, 'alternateName': data['english']},
              'citation': [s['url'] for s in data['sources']],
              'hasPart': [{'@type': 'WebPageElement', 'name': c['title'], 'url': current+'#'+c['key']}
                          for c in chapters]}
    if not preview:
        schema['dateModified'] = guide.live.created.isoformat()
    faq = {'@context': 'https://schema.org', '@type': 'FAQPage', 'url': current + '#faq',
           'mainEntity': [{'@type': 'Question', 'name': r['heading'],
                           'acceptedAnswer': {'@type': 'Answer', 'text': r['label'] + ' · ' + r['detail']}}
                          for r in grouped['faq']]}
    route_keys = [key for key, value in GUIDES.items() if guide.slug in value[5]]
    linked = Route.objects.filter(published=True)
    if code != 'cn':
        linked = linked.filter(Q(country_tags__slug=guide.slug) | Q(slug__in=route_keys)).distinct()
    items = public_articles().filter(kind='resources')
    return render(request, 'oversize/country.html', {
        'guide': guide, 'data': data, 'chapters': chapters, 'metrics': metrics,
        'countries': list(navigation(Guide.public())), 'preview': preview, 'noindex': preview,
        'history': any(r['basis'] == 'history' for r in data['rules']),
        'partial': any(r['basis'] == 'pending' for key, _ in CHAPTERS[:5] for r in grouped[key]),
        'title': title + '｜限高、限宽、限重与大件运输许可', 'description': data['summary'],
        'keywords': f'{name}超限规则,{name}大件运输,{name}限高,{name}限宽,{name}轴荷,超限运输许可',
        'breadcrumbs': crumbs, 'breadcrumb_schema': breadcrumb_schema(crumbs),
        'schema': schema_json(schema), 'faq_schema': schema_json(faq) if grouped['faq'] else '',
        'research': items.filter(slug=f'{code}-heavy-haul-transport-rules').first(),
        'routes': linked[:4], 'questions': Question.objects.public().filter(countries__slug=guide.slug,
            question__regex='超限|大件|超高|超宽|轴荷|限重').distinct()[:3],
        'updates': guide.revisions.filter(pk__lte=guide.live_id).values_list('created', 'data__note')[:5]
                   if guide.live_id else [],
    })
