from datetime import date
from django.contrib.sitemaps import Sitemap
from django.urls import reverse
from .models import Route
from oversize.models import Guide
from .vehicles import MODELS, SECTIONS
from django.db.models import Max,Q
from .views import public_articles, public_rates, public_topics
class Pages(Sitemap):
    protocol='https'
    def items(self):
        from europe_borders.models import Observation
        pages=['home','about','contact','vehicles-3d', *(section for section, _ in SECTIONS), *MODELS]
        if Route.objects.filter(published=True).exists(): pages.append('routes')
        if public_articles().filter(kind='news').exists(): pages.append('news')
        if public_articles().filter(kind='resources').exists() or Route.objects.filter(published=True).exists(): pages.append('resources')
        if public_rates().exists() or public_articles().filter(kind='news',category='参考运价').exists(): pages.append('prices')
        if public_articles().filter(Q(cgr_report__run__status='success')|Q(horgos_report__run__status='success')|Q(europe_report__isnull=False)|Q(zone_report__isnull=False)).exists(): pages.append('border-updates')
        if public_articles().filter(zone_report__isnull=False).exists(): pages.append('belarus-queue')
        if Observation.objects.filter(checkpoint__enabled=True).exists(): pages.append('europe-border-updates')
        rules = list(Guide.public())
        if rules:
            pages.extend(['oversize-index', *rules])
        return pages
    def location(self,item):
        return reverse(item) if isinstance(item, str) else item.get_absolute_url()
    def lastmod(self,item):
        if getattr(item, 'slug', None) == 'mega-curtainsider': return date(2026, 12, 28)
        if isinstance(item, Guide): return item.live.created
        if item=='oversize-index': return Guide.public().aggregate(value=Max('live__created'))['value']
        if item=='routes': return Route.objects.filter(published=True).aggregate(value=Max('updated_at'))['value']
        if item in ['news','resources']: return public_articles().filter(kind=item).aggregate(value=Max('updated_at'))['value']
        if item == 'prices':
            stamps = [qs.aggregate(value=Max('updated_at'))['value'] for qs in
                      (public_articles().filter(kind='news', category='参考运价'), public_rates())]
            return max(filter(None, stamps), default=None)
        if item == 'border-updates':
            return public_articles().filter(category='口岸动态').aggregate(value=Max('updated_at'))['value']
        if item=='belarus-queue':
            return public_articles().filter(zone_report__isnull=False).aggregate(value=Max('updated_at'))['value']
        if item=='europe-border-updates':
            from europe_borders.models import Observation
            return Observation.objects.filter(checkpoint__enabled=True).aggregate(value=Max('first_seen'))['value']
class Topics(Sitemap):
    protocol = 'https'
    def items(self): return public_topics()
    def location(self, item): return reverse('resource-topic', args=[item.slug])
    def lastmod(self, item): return item.last_update


class Routes(Sitemap):
    protocol='https'
    def items(self): return Route.objects.filter(published=True)
    def lastmod(self, obj):
        from .guides import GUIDES, EDITED
        return max(obj.updated_at, EDITED) if obj.slug in GUIDES else obj.updated_at
class Articles(Sitemap):
    protocol='https'
    def items(self): return public_articles()
    def lastmod(self,obj): return obj.updated_at

class FreightRates(Sitemap):
    protocol='https'
    def items(self): return public_rates()
    def lastmod(self,obj): return obj.updated_at
