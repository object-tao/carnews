"""Permission-aware navigation and small, real-time dashboard summaries."""
from django import template
from django.apps import apps
from django.urls import reverse

register = template.Library()
ORDER = ['newsdesk', 'faq_ai', 'web', 'oversize', 'faq', 'searchops', 'europe_borders', 'cgr', 'horgos', 'auth']
LABELS = {'searchops': 'SEO 与 AI 引用', 'faq_ai': 'AI 与飞书', 'web': '内容与资源', 'faq': '卡车 / 卡航 FAQ', 'europe_borders':'欧洲入境口岸', 'cgr': '口岸动态', 'horgos': '霍尔果斯采集', 'auth': '用户与权限'}
ICONS = {'newsdesk':'document', 'oversize': 'globe', 'searchops': 'globe', 'faq_ai': 'spark', 'web': 'document', 'faq': 'message', 'europe_borders':'globe', 'cgr': 'globe', 'horgos': 'truck', 'auth': 'users'}


@register.simple_tag
def workspace_navigation(available_apps, request):
    from market.views import nav
    groups = []
    items = [{'name': name, 'url': url, 'icon':'truck', 'active': request.path == url or
              (url.endswith('records/') and request.path.startswith(url))} for name,url in nav(request.user)]
    if items:
        groups.append({'name':'运价管理','items':items})
    for app in sorted(available_apps or [], key=lambda item: ORDER.index(item['app_label']) if item['app_label'] in ORDER else 99):
        items = []
        for model in app['models']:
            url = model.get('admin_url') or model.get('add_url')
            if url:
                items.append({'name': model['name'], 'url': url, 'active': request.path.startswith(url), 'icon': ICONS.get(app['app_label'], 'grid')})
        if app['app_label']=='searchops' and request.user.is_superuser:
            monitor=reverse('admin:searchops_monitor')
            if request.path==monitor:
                for entry in items:
                    entry['active']=False
            groups.insert(0,{'name':'站点监测','items':[{'name':'搜索与 AI 抓取监测','url':monitor,
                            'active':request.path==monitor,'icon':'globe'}]})
        if app['app_label']=='newsdesk' and request.user.has_perm('newsdesk.view_item'):
            url=reverse('admin:newsdesk_desk')
            board=reverse('admin:newsdesk_board')
            if request.path==url or request.path.startswith(board):
                for entry in items:
                    entry['active']=False
            items.insert(0,{'name':'采编工作台','url':url,'active':request.path==url,'icon':'document'})
            items.insert(1,{'name':'新闻审核发布','url':board,'active':request.path.startswith(board),'icon':'document'})
        if items: groups.append({'name': LABELS.get(app['app_label'], app['name']), 'items': items})
    return groups


@register.simple_tag
def workspace_summary(available_apps):
    models = {f"{app['app_label']}.{model['object_name']}".lower(): model for app in available_apps or [] for model in app['models']}
    stats = []
    for label, title, description, icon in [
        ('web.article', '内容文章', '资讯、资源与业务知识', 'document'),
        ('faq.question', 'FAQ 问答', '可持续积累的运输经验', 'message'),
        ('web.route', '运输线路', '跨境公路服务网络', 'truck'),
        ('web.country', '国家与地区', '按目的地组织业务资料', 'globe'),
    ]:
        model = models.get(label)
        if model and model.get('admin_url'):
            stats.append({'name': title, 'description': description, 'count': apps.get_model(label).objects.count(), 'url': model['admin_url'], 'icon': icon})
    quick = []
    for label, title, description, icon in [
        ('faq_ai.generation', 'AI 生成 FAQ', '粘贴业务报价，整理成专业问答', 'spark'),
        ('web.article', '发布资讯与资源', '维护行业资讯、口岸与运输知识', 'document'),
        ('faq.question', '编写 FAQ', '手动编辑问题、答案与参考来源', 'message'),
        ('web.route', '添加运输线路', '完善目的国家和服务范围', 'truck'),
    ]:
        model = models.get(label)
        if model and model.get('add_url'): quick.append({'name': title, 'description': description, 'url': model['add_url'], 'icon': icon})
    groups = []
    for app in sorted(available_apps or [], key=lambda item: ORDER.index(item['app_label']) if item['app_label'] in ORDER else 99):
        visible = [model for model in app['models'] if model.get('admin_url') or model.get('add_url')]
        if visible: groups.append({'name': LABELS.get(app['app_label'], app['name']), 'models': visible, 'icon': ICONS.get(app['app_label'], 'grid')})
    return {'stats': stats, 'quick': quick, 'groups': groups}
