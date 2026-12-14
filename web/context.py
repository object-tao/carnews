from .models import SiteSettings
from django.conf import settings
from .seo import DESCRIPTIONS,absolute,organization,schema_json
from django.templatetags.static import static
def site(request):
    obj=SiteSettings.objects.first() or SiteSettings()
    name=request.resolver_match.url_name if request.resolver_match else ''
    entity={'@context':'https://schema.org','@graph':[organization(obj),{'@type':'WebSite','@id':absolute('/#website'),'url':absolute('/'),'name':obj.brand+'国际公路整车运输','inLanguage':'zh-CN','publisher':{'@id':absolute('/#organization')}}]}
    return {'site':obj,'canonical':absolute(request.path),'default_description':DESCRIPTIONS.get(name,DESCRIPTIONS['home']),
            'default_share_image':absolute(static('images/hero-truck-960.webp')),'entity_schema':schema_json(entity) if name in ['home','about'] else '',
            'baidu_analytics_enabled':not settings.DEBUG}
