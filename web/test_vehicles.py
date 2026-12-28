import json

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
        self.assertContains(response, '<h2>MEGA 侧帘车</h2>')
        self.assertContains(response, 'class="vr-card"', count=len(MODELS))
        self.assertNotContains(response, 'viewer.js')
        self.assertNotContains(response, 'studio.js')
        for vehicle in MODELS:
            self.assertContains(response, vehicle.get_absolute_url())
            self.assertNotContains(response, vehicle.module)
        self.assertEqual(self.client.get(index + 'unknown/').status_code, 404)

    def test_detail_assets_parameters_and_fallback_links(self):
        self.assertIsNotNone(finders.find('vehicles/studio.js'))
        for vehicle in MODELS:
            detail = self.client.get(vehicle.get_absolute_url())
            self.assertContains(detail, f'<h1>{vehicle.name}</h1>')
            self.assertContains(detail, 'aria-current="location"')
            self.assertContains(detail, 'id="vr-canvas"')
            self.assertContains(detail, 'data-engine="/static/vehicles/studio.js"')
            self.assertContains(detail, '三维示意模型')
            self.assertContains(detail, '3DModel')
            self.assertNotContains(detail, '免许可')
            self.assertIsNotNone(finders.find(vehicle.module))
            for key, name, caption, image in vehicle.views:
                self.assertIsNotNone(finders.find(image), image)
                self.assertContains(detail, f'data-view="{key}"')
                self.assertContains(detail, f'href="/static/{image}"')

    def test_model_specific_controls_and_loading_assumptions(self):
        mega = self.client.get(reverse('vehicle-3d', args=['mega-curtainsider']))
        self.assertContains(mega, 'data-view="', count=8)
        for key in ('open', 'door', 'roof', 'scale', 'vol', 'height', 'ht', 'reset'):
            self.assertContains(mega, f'id="mega-{key}"', count=1)
        for layer in range(3):
            self.assertContains(mega, f'data-load="{layer}"', count=1)
        self.assertContains(mega, '66 托仅为双层排布示意')
        self.assertContains(mega, '车组总重 40 吨')
        self.assertNotContains(mega, 'rampTravel')
        trailer = self.client.get(reverse('vehicle-3d', args=['five-line-ten-axle-trailer']))
        self.assertContains(trailer, 'id="rampTravel"')
        self.assertNotContains(trailer, 'id="mega-ht"')

    def test_mega_comparison_is_readable_without_the_viewer(self):
        page = self.client.get(reverse('vehicle-3d', args=['mega-curtainsider']))
        self.assertContains(page, 'id="mega-comparison"', count=1)
        self.assertContains(page, 'href="' + reverse('vehicle-3d', args=['curtain']) + '"')
        self.assertContains(page, 'https://mp.weixin.qq.com/s/7kvJ1UlanI1-1OD94_fLlw')
        self.assertContains(page, '<th scope="row">', count=7)
        for height, label in ((270, '超出 14 cm'), (300, '余高 16 cm')):
            self.assertContains(page, f'data-clearance="{height}"', count=1)
            self.assertContains(page, label)
            self.assertContains(page, f'{13.62 * 2.48 * height / 100:.2f} m³')
        self.assertContains(page, '22–24 吨')
        for ext in ('css', 'js'):
            asset = f'vehicles/mega-guide.{ext}'
            self.assertContains(page, asset)
            self.assertTrue(finders.find(asset))
        faq = json.loads(page.context['mega_schema'])
        self.assertEqual(faq['@type'], 'FAQPage')
        self.assertEqual(len(faq['mainEntity']), 4)
        for question in faq['mainEntity']:
            self.assertContains(page, question['name'])
            self.assertContains(page, question['acceptedAnswer']['text'])
        for slug in ('curtain', 'mega-box', 'reefer'):
            other = self.client.get(reverse('vehicle-3d', args=[slug]))
            self.assertNotContains(other, 'mega-guide.')
            self.assertNotContains(other, 'id="mega-comparison"')

    def test_fixed_height_trailers_have_their_own_specs_and_matching_controls(self):
        cases = (
            ('box', 'BOX 标准厢式车', 270, '91.20 m³', 16),
            ('curtain', 'CURTAIN 标准侧帘车', 270, '91.20 m³', 16),
            ('mega-box', 'MEGA BOX 高容积厢式车', 295, '99.64 m³', 41),
        )
        listing = self.client.get(reverse('vehicles-3d'))
        for slug, name, height, volume, gap in cases:
            with self.subTest(slug=slug):
                self.assertContains(listing, f'<h2>{name}</h2>', count=1)
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                self.assertContains(page, f'data-body="{slug}" data-height="{height}"')
                self.assertContains(page, f'<h1>{name}</h1>')
                self.assertContains(page, volume)
                self.assertContains(page, f'顶部余量约 {gap} 厘米')
                self.assertContains(page, 'data-view="', count=8)
                self.assertContains(page, 'id="mega-play"', count=1)
                self.assertContains(page, '66 托仅为双层排布示意')
                self.assertNotContains(page, 'id="mega-ht"')
                if slug == 'curtain':
                    self.assertContains(page, '拉开滑顶')
                    self.assertNotContains(page, 'id="mega-lift"')
                    self.assertNotContains(page, '剖切侧壁')
                else:
                    self.assertContains(page, '剖切侧壁')
                    self.assertContains(page, '透明厢壁')
                    self.assertContains(page, 'id="mega-liftH"')
                    self.assertContains(page, '实际装卸从后门进行')
                    self.assertNotContains(page, '拉开滑顶')
                    for variant in ('box', 'mega-box'):
                        self.assertContains(page, f'href="/resources/3d/{variant}/"')

    def test_special_bodies_keep_their_own_wall_and_cooling_features(self):
        listing = self.client.get(reverse('vehicles-3d'))
        for slug, name in [('thermo', 'THERMO 保温厢式车'), ('reefer', 'REEFER 冷藏半挂车'),
                           ('steel', 'STEEL 钢制厢式车')]:
            with self.subTest(slug=slug):
                self.assertContains(listing, f'<h2>{name}</h2>', count=1)
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                self.assertContains(page, f'<h1>{name}</h1>')
                self.assertContains(page, 'data-view="wall"', count=1)
                self.assertContains(page, 'data-view="', count=12 if slug == 'reefer' else 9)
                self.assertContains(page, '91.20 m³')
                self.assertContains(page, 'id="mega-lift"')
                self.assertContains(page, 'id="mega-play"')
                self.assertNotContains(page, '切换厢式车规格')
                if slug == 'reefer':
                    self.assertIsNotNone(finders.find('vehicles/cooling.js'))
                    self.assertContains(page, 'data-cooling="/static/vehicles/cooling.js"')
                    for view in ('air', 'motor', 'evap'):
                        self.assertContains(page, f'data-view="{view}"')
                    self.assertContains(page, '模拟设定温度')
                    self.assertContains(page, 'min="-25" max="20" value="-18"')
                    self.assertContains(page, 'data-pallet="101"')
                    self.assertContains(page, '双层总高约 2.02 米')
                    self.assertNotContains(page, '2.54 米')
                else:
                    self.assertNotContains(page, 'data-cooling=')
                    self.assertNotContains(page, 'id="cool-power"')
                    self.assertContains(page, 'data-pallet="127"')
                    self.assertContains(page, '双层总高约 2.54 米')
                    self.assertContains(page, '未配置主动制冷机组' if slug == 'thermo' else '钢板与加强骨架')

    def test_telescopic_trailers_match_their_travel_and_equipment(self):
        for slug, stages, stroke, closed, axles in (
            ('flat', 1, 7, 14.6, 3), ('wind', 4, 10, 18, 5), ('low', 2, 7, 14.6, 4),
        ):
            with self.subTest(slug=slug):
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                self.assertContains(page, 'data-scene="/static/vehicles/telescopic.js"')
                self.assertContains(page, f'data-stages="{stages}" data-stroke="{stroke}"')
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertNotContains(page, 'data-deck-mm=')
                self.assertContains(page, f'<dd>{closed:.2f} m</dd>')
                self.assertContains(page, f'<dd>{closed + stages * stroke:.2f} m</dd>')
                self.assertContains(page, f'<dd>{axles} 轴</dd>')
                self.assertContains(page, 'data-view="', count=11 if slug == 'wind' else 9)
                self.assertContains(page, 'data-c="', count=5 if slug == 'wind' else 4)
                self.assertContains(page, 'id="tel-rampTravel"', count=int(slug == 'low'))
                for key in ('hub', 'cradle'):
                    self.assertContains(page, f'data-view="{key}"', count=int(slug == 'wind'))
                for key in ('beam', 'pin', 'axle', 'tail'):
                    self.assertContains(page, f'data-view="{key}"', count=1)
                self.assertNotContains(page, 'id="mega-scale"')

    def test_lowbeds_have_front_loading_and_matching_extensions(self):
        self.assertIsNotNone(finders.find('vehicles/chassis.js'))
        for slug, stages, height, length, axles, tractor in (
            ('rgn', 0, 400, '9.60', '3 轴', '6×4'),
            ('ext', 1, 350, '13.20', '4 轴', '6×4'),
            ('mod', 2, 450, '16.80', '6 轴线', '8×4'),
        ):
            with self.subTest(slug=slug):
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                stroke = '3.6' if stages else '0'
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertContains(page, 'data-scene="/static/vehicles/lowbed.js"')
                self.assertContains(page, f'data-stages="{stages}" data-stroke="{stroke}"')
                self.assertContains(page, f'data-deck-mm="{height}"')
                self.assertContains(page, f'<dd>{height} mm</dd>')
                self.assertContains(page, f'<dd>{length} m</dd>')
                self.assertContains(page, f'<dd>{tractor}</dd>')
                self.assertContains(page, f'<dd>{axles}</dd>')
                self.assertContains(page, 'data-view="', count=9)
                for key in ('neck', 'beam', 'axle', 'compare'):
                    self.assertContains(page, f'data-view="{key}"', count=1)
                for control in ('time', 'play', 'next', 'back', 'lift', 'steer', 'detail'):
                    self.assertContains(page, f'id="bed-{control}"', count=1)
                for control in ('travel', 'extend', 'auto'):
                    self.assertContains(page, f'id="bed-{control}"', count=int(stages > 0))
                self.assertContains(page, 'data-c="', count=3)
                self.assertNotContains(page, 'id="tel-travel"')

    def test_tower_supports_dimensions_and_front_rear_modules(self):
        for slug, design, stroke, metric, limits, span in (
            ('t01', 'flat', '4.8', '挂车长度', '13.60–28.00 m', '12.6–27 m'),
            ('t02', 'deep', '3.4', '凹心段长度', '9.60–19.80 m', '9–19.2 m'),
            ('t03', 'adapter', '0', '目标端距', '12.00–26.00 m', '12–26 m'),
        ):
            with self.subTest(slug=slug):
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                adapter = design == 'adapter'
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertContains(page, 'data-scene="/static/vehicles/tower.js"')
                self.assertContains(page, f'data-tower="{design}"')
                self.assertContains(page, f'data-stages="{0 if adapter else 3}" data-stroke="{stroke}"')
                self.assertContains(page, f'<dt>{metric}</dt><dd>{limits}</dd>')
                self.assertContains(page, f'<dd>{span}</dd>')
                self.assertContains(page, 'data-view="', count=8 if adapter else 9)
                self.assertContains(page, 'data-view="beam"', count=int(not adapter))
                for key in ('end', 'support', 'axle', 'under'):
                    self.assertContains(page, f'data-view="{key}"', count=1)
                for key in ('play', 'time', 'tubeLen', 'dia', 'travel', 'lift', 'steer', 'glass', 'wheels'):
                    self.assertContains(page, f'id="tw-{key}"', count=1)
                self.assertContains(page, '夹爪特写' if adapter else '主梁透视')
                self.assertNotContains(page, '主梁伸出量' if adapter else '目标端距')
                self.assertNotContains(page, '150 t')

    def test_blade_trailers_have_distinct_controls_and_camera_positions(self):
        for slug, design, axes, length in (
            ('b01', 'extend', '六线十二轴', '40–90 m'),
            ('b02', 'split', '前后三轴', '50–110 m'),
            ('b03', 'lift', '六线十二轴', '40–90 m'),
        ):
            with self.subTest(slug=slug):
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                extend = design == 'extend'
                self.assertContains(page, 'data-scene="/static/vehicles/blade.js"')
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertContains(page, f'data-blade="{design}"')
                self.assertContains(page, f'<dd>{axes}</dd>')
                self.assertContains(page, f'<dd>{length}</dd>')
                self.assertContains(page, 'data-view="', count=10 if extend else 11)
                self.assertContains(page, 'data-view="beam"', count=int(extend))
                for key in ('tip', 'hub', 'joint', 'axle'):
                    self.assertContains(page, f'data-view="{key}"', count=1)
                for key in ('follow', 'map'):
                    self.assertContains(page, f'data-view="{key}"', count=int(not extend))
                for key in ('play', 'size', 'hoist', 'loaded', 'steer', 'empty', 'wheels', 'measure'):
                    self.assertContains(page, f'id="blade-{key}"', count=1)
                for key in ('span', 'extend', 'explode'):
                    self.assertContains(page, f'id="blade-{key}"', count=int(extend))
                for key in ('progress', 'route', 'exit'):
                    self.assertContains(page, f'id="blade-{key}"', count=int(not extend))
                for key in ('raise', 'yaw', 'roll', 'pine', 'rock', 'guide'):
                    self.assertContains(page, f'id="blade-{key}"', count=int(design == 'lift'))
                self.assertNotContains(page, '100 t')
                if extend:
                    self.assertContains(page, 'data-stages="5" data-stroke="11.28"')
                    self.assertContains(page, '<dd>70.00 m</dd>')

    def test_nacelle_transport_models(self):
        for slug, design, axes, deck, mass in (
            ('n01', 'heavy', '六线十二轴', '1.10 m', '76 t'),
            ('n02', 'recessed', '前二线＋后四线', '0.45 m', '64 t'),
            ('n03', 'modular', '十线二十轴', '1.20 m', '105 t'),
        ):
            with self.subTest(slug=slug):
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                modular = design == 'modular'
                self.assertContains(page, 'data-scene="/static/vehicles/nacelle.js"')
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertContains(page, f'data-nacelle="{design}"')
                for value in (axes, deck, mass):
                    self.assertContains(page, f'<dd>{value}</dd>')
                self.assertContains(page, '不能用于实际配载')
                self.assertContains(page, 'data-view="', count=11 if modular else 9)
                for key in ('gear', 'body', 'level', 'axle'):
                    self.assertContains(page, f'data-view="{key}"', count=1)
                for key in ('tow', 'wide'):
                    self.assertContains(page, f'data-view="{key}"', count=int(modular))
                for key in ('liftTime', 'explode', 'trans', 'loadView', 'chart', 'level', 'steer', 'params'):
                    self.assertContains(page, f'id="nac-{key}"', count=1)
                for key in ('progress', 'drive', 'dual', 'push'):
                    self.assertContains(page, f'id="nac-{key}"', count=int(modular))

    def test_axle_vehicle_configurations_and_controls(self):
        for slug, design, lines, mass, wheels, views in (
            ('ax01', 'fixed', 4, 72, 32, 10),
            ('ax02', 'hydraulic', 6, 90, 48, 10),
            ('ax03', 'modular', 10, 128, 80, 12),
            ('ax04', 'twin', 6, 142, 96, 11),
            ('ax05', 'bridge', 12, 166, 96, 12),
            ('ax06', 'spmt', 6, 108, 48, 12),
        ):
            with self.subTest(slug=slug):
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                self.assertContains(page, 'data-scene="/static/vehicles/axle.js"')
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertContains(page, f'data-axle="{design}" data-lines="{lines}" data-mass="{mass}"')
                self.assertContains(page, f'<dd>{wheels} 条</dd>')
                self.assertContains(page, f'<dd>{mass} t</dd>')
                self.assertContains(page, '示例货重不代表车辆核载')
                self.assertContains(page, 'data-view="', count=views)
                self.assertContains(page, 'data-n="', count=5)
                self.assertContains(page, 'data-m="', count=4 if design == 'spmt' else 0)
                for key in ('hook', 'heat', 'chart', 'level', 'travel', 'mass', 'off', 'apart', 'clear'):
                    self.assertContains(page, f'id="ax-{key}"', count=1)
                modular = design not in ('fixed', 'hydraulic')
                pusher = design in ('modular', 'bridge')
                for key, enabled in (('join', modular), ('dock', modular), ('gap', design == 'bridge'),
                                     ('cols', modular and design != 'bridge'), ('lift', design != 'fixed'),
                                     ('pair', modular and design != 'bridge'), ('double', pusher),
                                     ('hitch', pusher), ('steer', design != 'spmt'), ('turn', design != 'spmt')):
                    self.assertContains(page, f'id="ax-{key}"', count=int(enabled))
                for key, enabled in (('tow', pusher), ('dock', modular), ('track', design == 'spmt')):
                    self.assertContains(page, f'data-view="{key}"', count=int(enabled))

    def test_fixed_flatbed_series_and_load_presets(self):
        listing = self.client.get(reverse('vehicles-3d'))
        cases = (
            ('136', 13.6, 13600, (5, 6, 7)),
            ('17', 17, 16500, (5, 6, 7, 8)),
        )
        for code, label, length, counts in cases:
            for count in counts:
                slug = f'flat-{code}-{count}'
                with self.subTest(slug=slug):
                    title = f'{label}米平板 {count}线{count}轴'
                    self.assertContains(listing, f'<h2>{title}</h2>', count=1)
                    page = self.client.get(reverse('vehicle-3d', args=[slug]))
                    self.assertContains(page, f'data-flat-mm="{length}"')
                    self.assertContains(page, f'data-flat-axles="{count}"')
                    self.assertContains(page, 'data-chassis="/static/vehicles/five-line.js"')
                    self.assertContains(page, 'data-scene="/static/vehicles/flatbed.js"')
                    self.assertContains(page, f'<dd>{length / 1000:g} m</dd>')
                    self.assertContains(page, f'<dd>{count * 4} 条</dd>')
                    for value in (0, (18, 21, 24, 28)[count - 5], count * 7):
                        self.assertContains(page, f'data-flat-load="{value}"', count=1)
                    for key in ('hero', 'side', 'top', 'axles', 'neckDetail', 'deckDetail',
                                'bogieDetail', 'rampDetail', 'frontDetail', 'treadDetail',
                                'bottomDetail', 'cargo'):
                        self.assertContains(page, f'data-view="{key}"', count=1)
                        self.assertContains(page, f'href="/static/vehicles/{slug}/{key}.webp"')
                    for key in ('showSpring', 'rampTravel', 'flat-cab', 'flat-weight', 'flat-reset'):
                        self.assertContains(page, f'id="{key}"', count=1)
                    self.assertNotContains(page, '合规装载')
                    self.assertNotContains(page, '免许可')

    def test_paired_flatbeds_have_independent_lines_axles_and_controls(self):
        listing = self.client.get(reverse('vehicle-3d', args=['flatbed']))
        facets = {key: options for key, _, options in listing.context['extra']}
        self.assertEqual(set(facets['layout']), {'一线单轴', '一线双轴'})
        for lines in (5, 6, 7):
            axles = lines * 2
            with self.subTest(lines=lines):
                slug = f'flat-136-{lines}-{axles}'
                title = f'13.6米平板 {lines}线{axles}轴'
                self.assertContains(listing, f'<h2>{title}</h2>', count=1)
                self.assertIn(f'{lines}线', facets['lines'])
                self.assertIn(f'{axles}轴', facets['axles'])
                row = next(r for r in listing.context['rows'] if r['vehicle'].slug == slug)
                tags = row['filters']['tags']
                self.assertEqual(tags['lines'], [f'{lines}线'])
                self.assertEqual(tags['axles'], [f'{axles}轴'])
                self.assertEqual(tags['layout'], ['一线双轴'])
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                self.assertContains(page, f'<h1>{title}</h1>')
                self.assertContains(page, f'data-flat-lines="{lines}"')
                self.assertContains(page, f'data-flat-axles="{axles}"')
                self.assertContains(page, 'data-flat-mm="13600"')
                self.assertContains(page, f'<dd>{axles * 4} 条</dd>')
                self.assertContains(page, 'data-view="', count=13)
                self.assertContains(page, 'data-view="pairDetail"', count=1)
                self.assertContains(page, 'id="flat-separate"', count=1)
                self.assertContains(page, 'id="flat-line"', count=1)
                self.assertNotContains(page, 'id="flat-total"')
                self.assertNotContains(page, '自重按示例')
                for preset in (24, 12, 0):
                    self.assertContains(page, f'data-flat-load="{preset}"', count=1)
                standard = self.client.get(reverse('vehicle-3d', args=[f'flat-136-{lines}']))
                self.assertNotContains(standard, 'pairDetail')
                self.assertNotContains(standard, 'id="flat-separate"')
                self.assertContains(standard, 'id="flat-total"')

    def test_gantry_cranes_and_intermodal_yards(self):
        listing = self.client.get(reverse('vehicles-3d'))
        self.assertContains(listing, '进入数字沙盘', count=1)
        self.assertIsNotNone(finders.find('vehicles/yard.js'))
        for number, span in enumerate(('20', '18', '18', '32', '22', '22', '18–32',
                                       '20', '32', '18', '22', '32'), 1):
            slug = f'rmg{number:02d}'
            with self.subTest(slug=slug):
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                self.assertContains(page, 'data-scene="/static/vehicles/gantry.js"')
                self.assertContains(page, 'data-yard="/static/vehicles/yard.js"')
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertContains(page, f'data-gantry="{number}"')
                self.assertContains(page, f'<dd>{span} m</dd>')
                self.assertContains(page, 'data-rmg-pick=', count=6 if number == 7 else 0)
                self.assertContains(page, 'id="rmg-meter', count=4)
                for key in ('all', 'top', 'follow', 'trolley', 'lock', 'wheels', 'explode', 'glass'):
                    self.assertContains(page, f'data-view="{key}"', count=1)
                for key, enabled in (('second', number in (9, 12)), ('hall', number == 5),
                                     ('truck', number in (10, 12)), ('reach', number == 12),
                                     ('gauge', number not in (7, 10, 11))):
                    self.assertContains(page, f'data-view="{key}"', count=int(enabled))
                self.assertContains(page, '虚拟场站和设备配置')

    def test_reach_stackers_and_transfers(self):
        listing = self.client.get(reverse('vehicles-3d'))
        self.assertContains(listing, '查看换装演示', count=3)
        for number, spec in enumerate(('6.4 m', '5 m', '7.5 m', '8 m', '6.5 m', '7.25 m',
                                       '6 款', '接驳骨架车', '准轨铁路平车', '宽轨 1520 mm'), 1):
            slug = f'rs{number:02d}'
            with self.subTest(slug=slug):
                url = reverse('vehicle-3d', args=[slug])
                self.assertContains(listing, f'href="{url}"')
                page = self.client.get(url)
                self.assertContains(page, 'data-scene="/static/vehicles/reach.js"')
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertContains(page, f'data-reach="{number}"')
                self.assertContains(page, 'data-yard="/static/vehicles/yard.js"')
                self.assertContains(page, f'<dd>{spec}</dd>')
                self.assertContains(page, 'data-pick=', count=6 if number == 7 else 0)
                self.assertContains(page, 'data-step=', count=8)
                self.assertContains(page, 'id="rs-weight" type="range" min="2" max="55" step="0.5" '
                                    f'value="{3 if number in (2, 7) else 22}"')
                for key in ('all', 'side', 'top', 'follow', 'cab', 'spreader', 'lock', 'under',
                            'explode', 'manual', 'stack', 'road', 'intermodal', 'rail', 'gauge'):
                    self.assertContains(page, f'data-view="{key}"', count=1)
                    self.assertContains(page, f'href="/static/vehicles/{slug}/{key}.webp"')

    def test_container_chassis_and_load_comparisons(self):
        for slug, design, plan, floor, total in (
            ('cx01', 'short', '20GP', '1.31 m', '32.63 t'),
            ('cx02', 'standard', '40GP', '1.34 m', '35.91 t'),
            ('cx03', 'multi', '双 20GP', '1.34 m', '36.88 t'),
            ('cx04', 'telescopic', '45HQ', '1.335 m', '37.95 t'),
            ('cx05', 'gooseneck', '40HQ', '1.08 m', '36.51 t'),
            ('cx06', 'sidelifter', '40GP', '1.432 m', '40.03 t'),
            ('cx07', 'compare', '6 款', '18 t', '2 × 9 t'),
            ('cx08', 'loads', '4 种', '多功能骨架车', '18 t'),
        ):
            with self.subTest(slug=slug):
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                self.assertContains(page, 'data-scene="/static/vehicles/container.js"')
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertContains(page, f'data-container="{design}"')
                for spec in (plan, floor, total):
                    self.assertContains(page, f'<dd>{spec}</dd>')
                for key in ('all', 'side', 'top', 'cab', 'tyre', 'under', 'empty', 'lock', 'rear',
                            'ghost', 'explode', 'load', 'port', 'gate', 'bridge', 'slope', 'turn', 'hill'):
                    self.assertContains(page, f'data-view="{key}"', count=1)
                for model, keys in (('telescopic', ('extend',)), ('gooseneck', ('neck',)),
                                    ('sidelifter', ('sidelift', 'rail', 'end'))):
                    for key in keys:
                        count = int(design in (model, 'compare'))
                        self.assertContains(page, f'data-view="{key}"', count=count)
                        self.assertContains(page, f'id="cx-{key}"', count=count)
                for key in ('type', 'w0', 'w1', 'time', 'door', 'unload', 'sweep', 'cog', 'bars', 'reset'):
                    self.assertContains(page, f'id="cx-{key}"', count=1)
                samples = {'compare': 6, 'loads': 4}.get(design, 0)
                self.assertContains(page, 'data-cx-index="', count=samples)
                self.assertContains(page, 'id="cx-all"', count=int(bool(samples)))
                self.assertContains(page, '不能作为吊装或通行依据')

    def test_stacked_trailers_and_comparison(self):
        for slug, design, count, height, total in (
            ('db01', 'double', '2 辆', '4.04 m', '22.60 t'),
            ('db02', 'triple', '3 辆', '4.08 m', '29.40 t'),
            ('db03', 'quad', '4 辆', '5.48 m', '36.20 t'),
            ('db04', 'alternating', '4 辆', '5.48 m', '36.20 t'),
            ('db05', 'stripped', '5 辆', '5.98 m', '39.16 t'),
            ('db06', 'lowbed', '3 辆', '4.91 m', '38.90 t'),
            ('db07', 'compare', '6 种', '2–5 辆', '15 个'),
        ):
            with self.subTest(slug=slug):
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                self.assertContains(page, 'data-scene="/static/vehicles/stack.js"')
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertContains(page, f'data-stack="{design}"')
                for spec in (count, height, total):
                    self.assertContains(page, f'<dd>{spec}</dd>')
                self.assertContains(page, 'data-view="', count=15)
                for key in ('all', 'side', 'top', 'cab', 'tyre', 'under', 'explode', 'wheels', 'load',
                            'port', 'gate', 'bridge', 'slope', 'turn', 'hill'):
                    self.assertContains(page, f'data-view="{key}"', count=1)
                for key in ('num', 'layer', 'rev', 'flip', 'bare', 'gap', 'mass', 'time', 'unload',
                            'clearance', 'rad', 'grade', 'sweep', 'peak', 'cog', 'bars', 'reset'):
                    self.assertContains(page, f'id="db-{key}"', count=1)
                self.assertContains(page, 'data-stack-index="', count=6 if design == 'compare' else 0)
                self.assertContains(page, 'id="db-all"', count=int(design == 'compare'))
                self.assertContains(page, '不能作为吊装或通行依据')
                if design == 'lowbed':
                    self.assertContains(page, '<dd>另加低平板</dd>')

    def test_car_carriers_and_six_way_comparison(self):
        for slug, design, capacity, length, sections in (
            ('jy01', 'flat', '3 位', '14.85 m', '1 段'),
            ('jy02', 'semi', '6 位', '14.90 m', '1 段'),
            ('jy03', 'central', '8 位', '19.74 m', '2 段'),
            ('jy04', 'european', '8 位', '20.24 m', '4 段'),
            ('jy05', 'enclosed', '6 位', '14.70 m', '1 段'),
            ('jy06', 'extended', '10 位', '24.84 m', '5 段'),
            ('jy07', 'compare', '6 款', '6 种', '90°'),
        ):
            with self.subTest(slug=slug):
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                self.assertContains(page, 'data-scene="/static/vehicles/carrier.js"')
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertContains(page, f'data-carrier="{design}"')
                for spec in (capacity, length, sections):
                    self.assertContains(page, f'<dd>{spec}</dd>')
                self.assertContains(page, 'data-view="', count=12)
                for key in ('all', 'side', 'top', 'cab', 'car', 'lift', 'under', 'load', 'turn',
                            'port', 'apart', 'explode'):
                    self.assertContains(page, f'data-view="{key}"', count=1)
                for key in ('caption', 'model', 'count', 'load', 'unload', 'port', 'time', 'turn',
                            'bend', 'segment', 'angle', 'shift', 'glass', 'bars', 'mass', 'reset'):
                    self.assertContains(page, f'id="jy-{key}"', count=1)
                self.assertContains(page, 'data-b="', count=6 if design == 'compare' else 0)
                self.assertContains(page, 'id="jy-all"', count=int(design == 'compare'))
                self.assertContains(page, '不能作为实际配载、换装或通行依据')

    def test_longhaul_models_and_comparison(self):
        for slug, style, length, volume, pallets in (
            ('dt01', 'standard', '16 m', '112 m³', '39 位'),
            ('dt02', 'extended', '17.5 m', '131.25 m³', '42 位'),
            ('dt03', 'heavy', '13.5 m', '94.5 m³', '33 位'),
            ('dt04', 'tandem', '7.70 m', '123.43 m³', '39 位'),
            ('dt05', 'compare', '4 款', '5 种', '90°'),
        ):
            with self.subTest(slug=slug):
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                self.assertContains(page, 'data-scene="/static/vehicles/longhaul.js"')
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertContains(page, f'data-curtain-style="{style}"')
                for spec in (length, volume, pallets):
                    self.assertContains(page, f'<dd>{spec}</dd>')
                self.assertContains(page, 'data-view="', count=12)
                for key in ('open', 'load', 'turn', 'inside', 'joint', 'rear'):
                    self.assertContains(page, f'data-view="{key}"', count=1)
                for key in ('guide', 'near', 'far', 'roof', 'door', 'load', 'weight', 'cap', 'radius',
                            'progress', 'double', 'bend', 'reset'):
                    self.assertContains(page, f'id="dt-{key}"', count=1)
                self.assertContains(page, 'data-c="', count=5)
                self.assertContains(page, 'data-p="', count=3 if style in ('tandem', 'compare') else 0)
                self.assertContains(page, 'id="dt-rows"', count=int(style == 'compare'))
                self.assertContains(page, 'data-i="', count=4 if style == 'compare' else 0)
                self.assertContains(page, '不能作为通行或配载依据')
                if style == 'compare':
                    for model in ('普通篷布', 'MEGA', '大通道', '二节子'):
                        self.assertContains(page, f'<b>{model}</b>')
                if style == 'heavy':
                    self.assertContains(page, '五轴指挂车本身，另配三轴牵引车')

    def test_splice_platform_defaults_assembly_and_controls(self):
        for slug, design, cargo, modules, cols, middle, length, mass in (
            ('pj01', 'inline', '电力变压器', '3,3', 1, 0, '8.94', 98),
            ('pj02', 'twin', '大型发电机', '3,3', 2, 0, '8.94', 142),
            ('pj03', 'span', '化工反应器', '4,4', 1, 1, '28.92', 124),
            ('pj04', 'well', '工业压力机', '3,4', 1, 2, '19.43', 115),
            ('pj05', 'frame', '卧式容器', '4,4', 1, 3, '26.92', 136),
            ('pj06', 'matrix', '石化工艺模块', '4,4,4', 2, 0, '17.88', 238),
        ):
            with self.subTest(slug=slug):
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                self.assertContains(page, 'data-scene="/static/vehicles/splice.js"')
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertContains(page, f'data-splice="{design}" data-cargo="{cargo}"')
                self.assertContains(page, f'data-modules="{modules}"')
                self.assertContains(page, f'data-columns="{cols}" data-middle="{middle}"')
                lines = sum(map(int, modules.split(',')))
                for value in (f'{cols} 列 × {lines} 线', f'{length} m', f'{lines * cols * 8} 条', f'{mass} t'):
                    self.assertContains(page, f'<dd>{value}</dd>')
                self.assertContains(page, '不能作为运输或吊装设计依据')
                self.assertContains(page, 'data-view="', count=13)
                for key in ('gear', 'focus', 'tow', 'apart', 'dock', 'level'):
                    self.assertContains(page, f'data-view="{key}"', count=1)
                for key in ('seq', 'pair', 'join', 'hose', 'reverse', 'build', 'replace', 'gap', 'space',
                            'steer', 'mass', 'heat', 'circuits', 'reset', 'legend'):
                    self.assertContains(page, f'id="pj-{key}"', count=1)

    def test_dolly_models_and_special_controls(self):
        for slug, design, cargo, length, mass, span in (
            ('dp01', 'towed', '长钢管', 30, 24, '24.80'),
            ('dp02', 'beam', '预制 T 梁', 40, 83, '35.50'),
            ('dp03', 'heavy', '钢箱梁', 42, 128, '34.00'),
            ('dp04', 'pole', '钢桁架', 34, 42, '27.80'),
            ('dp05', 'remote', '长筒形设备', 50, 102, '40.00'),
        ):
            with self.subTest(slug=slug):
                page = self.client.get(reverse('vehicle-3d', args=[slug]))
                self.assertContains(page, 'data-scene="/static/vehicles/dolly.js"')
                self.assertContains(page, 'data-chassis="/static/vehicles/chassis.js"')
                self.assertContains(page, f'data-dolly="{design}" data-cargo="{cargo}"')
                for value in (f'{length} m', f'{mass} t', f'{span} m'):
                    self.assertContains(page, f'<dd>{value}</dd>')
                self.assertContains(page, '不能作为通行、吊装或配载依据')
                self.assertContains(page, 'data-view="', count=14 if design in ('pole', 'remote') else 13)
                for key in ('map', 'follow', 'split', 'susp', 'gear', 'axle'):
                    self.assertContains(page, f'data-view="{key}"', count=1)
                self.assertContains(page, 'data-view="tow"', count=int(design == 'pole'))
                self.assertContains(page, 'data-view="obstacle"', count=int(design == 'remote'))
                self.assertContains(page, 'data-m="', count=3 if design == 'remote' else 0)
                self.assertContains(page, 'data-n="', count=4 if design == 'heavy' else 0)
                for key in ('len', 'fo', 'bo', 'hook', 'heat', 'level', 'tracks', 'envelope', 'prog', 'drive'):
                    self.assertContains(page, f'id="dp-{key}"', count=1)
                for key in ('rod', 'extend', 'rodview'):
                    self.assertContains(page, f'id="dp-{key}"', count=int(design == 'pole'))
                for key in ('rock', 'steer', 'trim', 'jump0', 'jump1', 'jump2', 'gapM'):
                    self.assertContains(page, f'id="dp-{key}"', count=int(design == 'remote'))

    @override_settings(ALLOWED_HOSTS=['truck.diwuzhou.cn', 'testserver'])
    def test_model_sections_and_search_pages(self):
        from .vehicles import SECTIONS
        from .vehicle_filters import section_slug
        from collections import Counter
        import json

        listing = self.client.get(reverse('vehicles-3d'))
        sitemap = self.client.get('/sitemap.xml', HTTP_HOST='truck.diwuzhou.cn', secure=True)
        llms = self.client.get('/llms.txt')
        counts = Counter(section_slug(v) for v in MODELS)
        self.assertEqual(sum(counts.values()), len(MODELS))
        self.assertEqual({s.slug: n for s, n in SECTIONS}, counts)
        self.assertFalse(set(counts).intersection(v.slug for v in MODELS))
        for section, count in SECTIONS:
            with self.subTest(section=section.slug):
                url = section.get_absolute_url()
                page = self.client.get(url)
                self.assertTrue(allowed(url))
                self.assertContains(sitemap, f'<loc>https://truck.diwuzhou.cn{url}</loc>', count=1)
                self.assertContains(llms, url)
                self.assertContains(listing, f'href="{url}"')
                self.assertContains(page, f'<h1>{section.title}</h1>')
                self.assertContains(page, 'class="vr-card"', count=count)
                self.assertNotContains(page, 'noindex')
                data = json.loads(page.context['schema'])
                self.assertEqual(data['numberOfItems'], count)
                expected = [v for v in MODELS if section_slug(v) == section.slug]
                self.assertEqual(page.context['models'], expected)
                self.assertEqual([item['name'] for item in data['itemListElement']], [v.name for v in expected])
                filtered = self.client.get(url, {'q': '17米', 'axles': '5轴'})
                self.assertContains(filtered, 'name="robots" content="noindex,follow"')
                self.assertContains(filtered, f'rel="canonical" href="https://truck.diwuzhou.cn{url}"')

    def test_filters_survive_switching_to_an_incompatible_category(self):
        url = reverse('vehicle-3d', args=['flatbed'])
        page = self.client.get(url, {'cargo': '冷链货物', 'view': '作业演示'})
        options = {key: choices for key, _, choices in page.context['groups']}
        self.assertIn('冷链货物', options['cargo'])
        self.assertIn('作业演示', options['view'])
        self.assertNotContains(self.client.get(url, {'cargo': 'unknown-cargo'}), 'unknown-cargo')

    def test_vehicle_search_facets(self):
        from .vehicle_filters import entry, CARGO, MODES
        from dataclasses import replace

        rows = {v.slug: entry(v)['filters']['tags'] for v in MODELS}
        for slug, tags in rows.items():
            self.assertTrue(tags['style'], slug)
            if 'cargo' in tags:
                self.assertTrue(tags['cargo'] and set(tags['cargo']) <= set(CARGO), slug)
            self.assertIn(tags['view'][0], MODES)
        for slug in ['rs07', 'rmg07', 'cx07', 'cx08', 'dt05', 'db07', 'jy07']:
            self.assertEqual(rows[slug]['view'], ['同屏对比'])
        self.assertEqual(rows['rmg12']['view'], ['数字沙盘'])
        self.assertEqual(rows['rs09']['operation'], ['公铁换装'])
        self.assertEqual(rows['rmg08']['view'], ['作业演示'])
        self.assertEqual(rows['cx04']['size'], ['20尺', '40尺', '45尺'])
        self.assertEqual(rows['five-line-ten-axle-trailer']['axles'], ['10轴'])
        self.assertEqual(rows['five-line-ten-axle-trailer']['lines'], ['5线'])
        self.assertNotIn('axles', rows['ax05'])
        self.assertEqual(rows['flat-17-5']['style'], ['17米平板'])
        self.assertEqual(rows['flat-17-5']['axles'], ['5轴'])
        self.assertIn('变压器', rows['pj01']['cargo'])
        self.assertIn('冷链货物', rows['reefer']['cargo'])
        self.assertIn('工业设备', rows['ext']['cargo'])
        self.assertNotIn('height', rows['dt04'])
        extra = replace(next(v for v in MODELS if v.slug == 'flat-17-5'), slug='new-variant')
        self.assertEqual(entry(extra)['section'], 'flatbed')
        self.assertEqual(entry(extra)['filters']['tags'], rows['flat-17-5'])

    @override_settings(ALLOWED_HOSTS=['truck.diwuzhou.cn', 'testserver'])
    def test_public_search_integration(self):
        sitemap = self.client.get('/sitemap.xml', HTTP_HOST='truck.diwuzhou.cn', secure=True)
        self.assertContains(self.client.get('/llms.txt'), '/resources/3d/')
        for url in [reverse('vehicles-3d'), *(v.get_absolute_url() for v in MODELS)]:
            self.assertTrue(allowed(url))
            self.assertContains(sitemap, f'<loc>https://truck.diwuzhou.cn{url}</loc>', count=1)
            self.assertContains(self.client.get(url), f'rel="canonical" href="https://truck.diwuzhou.cn{url}"')
        self.assertFalse(allowed('/resources/3d/model/viewer.js'))
