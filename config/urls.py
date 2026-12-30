from django.contrib import admin
from django.urls import path, re_path, include
from searchops.platforms import verify
from django.contrib.sitemaps.views import sitemap
from web import views, vehicles
from oversize import views as rule_views
from web.sitemaps import Pages, Topics, Routes, Articles, FreightRates
from cgr import views as cgr_views
from faq import views as faq_views
from faq.sitemaps import FAQPages, FAQCategories, FAQQuestions
from faq_ai.feishu import webhook as faq_feishu_webhook
from europe_borders import views as europe_views, integration as europe_integration, zone_views
urlpatterns = [
    path('',include('market.views')),
    re_path(r'^(?P<proof>[a-f0-9]{64})\.txt$', verify, name='indexnow-proof'),
    path('resources/3d/', vehicles.catalogue, name='vehicles-3d'),
    path('resources/3d/<slug:slug>/', vehicles.catalogue, name='vehicle-3d'),
    path('resources/type/<slug:topic>/', views.articles, {'kind':'resources'}, name='resource-topic'),
    path('routes/oversize-rules/', rule_views.index, name='oversize-index'),
    path('routes/oversize-rules/<slug:slug>/', rule_views.country, name='oversize-country'),
    path('oversize-preview/<int:pk>/', rule_views.preview, name='oversize-preview'),
    path('llms.txt',views.llms,name='llms'),
    path('news/border-updates/europe/', europe_views.dashboard, name='europe-border-updates'),
    path('europe-border-reports/<int:pk>/preview/', europe_views.preview, name='europe-border-preview'),
    path('news/border-updates/europe/queue/', zone_views.dashboard, name='belarus-queue'),
    path('news/border-updates/europe/queue/check/', zone_views.worksheet, name='belarus-queue-check'),
    path('integrations/belarus-queue/start/', zone_views.receive, {'action':'start'}, name='queue-start'),
    path('integrations/belarus-queue/finish/', zone_views.receive, {'action':'finish'}, name='queue-finish'),
    path('integrations/europe-border/config/', europe_integration.relay_config, name='europe-relay-config'),
    path('integrations/europe-border/ingest/', europe_integration.receive, name='europe-relay-ingest'),
    path('integrations/feishu/faq/', faq_feishu_webhook, name='faq-feishu-webhook'),
    path('faq/', faq_views.listing, name='faq-index'),
    path('faq/category/<slug:slug>/', faq_views.listing, name='faq-category'),
    path('faq/preview/<int:pk>/', faq_views.preview, name='faq-preview'),
    path('faq/<slug:slug>/image/', faq_views.image, name='faq-image'),
    path('faq/<slug:slug>/', faq_views.detail, name='faq-detail'),
    path('news/border-updates/', cgr_views.dashboard, name='border-updates'),
    path('border-reports/<int:pk>/export/<str:format>/', cgr_views.export, name='cgr-export'),
    path('border-reports/<int:pk>/preview/', cgr_views.preview, name='cgr-preview'),
]
urlpatterns += [path('article-images/<slug:slug>/',views.resource_image,name='resource-image'),path('prices/',views.freight_rates,name='prices'),path('prices/<slug:slug>/',views.freight_rate,name='freight-rate'),path('contact/qr/',views.contact_qr,name='contact-qr'),path('',views.home,name='home'),path('about/',views.about,name='about'),path('contact/',views.contact,name='contact'),path('routes/',views.routes,name='routes'),path('routes/<slug:slug>/',views.route,name='route'),path('news/',views.articles,{'kind':'news'},name='news'),path('resources/',views.articles,{'kind':'resources'},name='resources'),path('articles/<slug:slug>/',views.article,name='article'),path('download/<slug:slug>/',views.download,name='download'),path('admin/',admin.site.urls),path('robots.txt',views.robots),path('healthz/',views.health),path('sitemap.xml',sitemap,{'sitemaps':{'pages':Pages,'topics':Topics,'routes':Routes,'articles':Articles,'prices':FreightRates,'faq-pages':FAQPages,'faq-categories':FAQCategories,'faq-questions':FAQQuestions}})]
