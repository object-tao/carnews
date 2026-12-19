from django.contrib.staticfiles import finders
from django.test import TestCase, override_settings
from django.urls import reverse

from searchops.snapshot import allowed
from .vehicles import MODELS


@override_settings(STORAGES={
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
})
class VehicleCatalogueTests(TestCase):
    def test_menu_list_and_preserved_article_category(self):
        index = reverse('vehicles-3d')
        nav = self.client.get('/').content.decode().split('id="submenu-resources"')[1].split('</div>')[0]
        self.assertIn(f'href="{index}"', nav)
        self.assertIn('3D车型', nav)
        self.assertIn('车型介绍', nav)
        response = self.client.get(index)
        self.assertContains(response, '五线十轴-挂车')
        self.assertContains(response, 'class="vr-card"', count=len(MODELS))
        self.assertNotContains(response, 'viewer.js')
        for vehicle in MODELS:
            self.assertContains(response, vehicle.get_absolute_url())
            self.assertNotContains(response, vehicle.module)
        self.assertEqual(self.client.get(index + 'unknown/').status_code, 404)

    def test_detail_assets_parameters_and_fallback_links(self):
        for vehicle in MODELS:
            detail = self.client.get(vehicle.get_absolute_url())
            self.assertContains(detail, f'<h1>{vehicle.name}</h1>')
            self.assertContains(detail, 'aria-current="location"')
            self.assertContains(detail, 'id="vr-canvas"')
            self.assertContains(detail, '三维示意模型')
            self.assertContains(detail, '3DModel')
            self.assertNotContains(detail, '免许可')
            self.assertIsNotNone(finders.find(vehicle.module))
            for key, name, caption, image in vehicle.views:
                self.assertIsNotNone(finders.find(image), image)
                self.assertContains(detail, f'data-view="{key}"')
                self.assertContains(detail, f'href="/static/{image}"')

    @override_settings(ALLOWED_HOSTS=['truck.diwuzhou.cn', 'testserver'])
    def test_public_search_integration(self):
        sitemap = self.client.get('/sitemap.xml', HTTP_HOST='truck.diwuzhou.cn', secure=True)
        self.assertContains(self.client.get('/llms.txt'), '/resources/3d/')
        for url in [reverse('vehicles-3d'), *(v.get_absolute_url() for v in MODELS)]:
            self.assertTrue(allowed(url))
            self.assertContains(sitemap, f'<loc>https://truck.diwuzhou.cn{url}</loc>', count=1)
            self.assertContains(self.client.get(url), f'rel="canonical" href="https://truck.diwuzhou.cn{url}"')
        self.assertFalse(allowed('/resources/3d/model/viewer.js'))
