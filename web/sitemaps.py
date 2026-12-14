from django.contrib.sitemaps import Sitemap
from django.urls import reverse
from .models import Route
from django.db.models import Max,Q
from .views import public_articles, public_rates
class Pages(Sitemap):
    protocol='https'
    def items(self):
        from europe_borders.models import Observation
        from web.models import Article
        pages=['home','about','contact']
        if Route.objects.filter(published=True).exists(): pages.append('routes')
        if public_articles().filter(kind='news').exists(): pages.append('news')
        if public_articles().filter(kind='resources').exists() or Route.objects.filter(published=True).exists(): pages.append('resources')
        if public_rates().exists() or public_articles().filter(kind='news',category='参考运价').exists(): pages.append('prices')
        if public_articles().filter(Q(cgr_report__run__status='success')|Q(horgos_report__run__status='success')|Q(europe_report__isnull=False)).exists(): pages.append('border-updates')
        if Observation.objects.filter(checkpoint__enabled=True).exists(): pages.append('europe-border-updates')
        return pages
    def location(self,item): return reverse(item)
    def lastmod(self,item):
        if item=='routes': return Route.objects.filter(published=True).aggregate(value=Max('updated_at'))['value']
        if item in ['news','resources']: return public_articles().filter(kind=item).aggregate(value=Max('updated_at'))['value']
        if item in ['prices','border-updates']: return public_articles().filter(category='参考运价' if item=='prices' else '口岸动态').aggregate(value=Max('updated_at'))['value']
        if item=='europe-border-updates':
            from europe_borders.models import Observation
            return Observation.objects.filter(checkpoint__enabled=True).aggregate(value=Max('last_seen'))['value']
class Routes(Sitemap):
    protocol='https'
    def items(self): return Route.objects.filter(published=True)
    def lastmod(self,obj): return obj.updated_at
class Articles(Sitemap):
    protocol='https'
    def items(self): return public_articles()
    def lastmod(self,obj): return obj.updated_at

class FreightRates(Sitemap):
    protocol='https'
    def items(self): return public_rates()
    def lastmod(self,obj): return obj.updated_at
