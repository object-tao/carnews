"""Catalogue of locally hosted, reviewed interactive vehicle models."""
from dataclasses import dataclass

from django.http import Http404
from django.shortcuts import render
from django.templatetags.static import static
from django.urls import reverse

from .seo import absolute, breadcrumb_schema, schema_json


@dataclass(frozen=True)
class Vehicle:
    slug: str
    name: str
    kind: str
    summary: str
    module: str
    specs: tuple
    views: tuple
    cargos: tuple

    def get_absolute_url(self):
        return reverse('vehicle-3d', args=[self.slug])

    @property
    def cover(self):
        return self.views[0][3]


MODELS = (
    Vehicle(
        slug='five-line-ten-axle-trailer',
        name='五线十轴-挂车',
        kind='大件运输低平板挂车',
        summary='配合 6×4 牵引车使用。通过三维模型查看鹅颈、低货台、平衡梁和液压爬梯，了解五线十轴的轮组布置。',
        module='vehicles/five-line.js',
        specs=(('挂车轴线', '5 线'), ('挂车车轴', '10 轴'), ('挂车轮胎', '40 条'),
               ('货台长度', '约 11.8 m'), ('货台离地', '约 800 mm'), ('挂车自重', '约 22 t')),
        views=(
            ('hero', '整车', '沿车身从前向后看。鹅颈连接牵引车和低货台，后部依次布置五组轮系。', 'vehicles/hero.webp'),
            ('axles', '轮组拆解', '沿车长方向看，挂车共有五线，每线两根轴。每轴两侧各装双胎，合计 40 条轮胎，不含牵引车。', 'vehicles/axles.webp'),
            ('neckDetail', '鹅颈', '观察挂车前端的抬高段，以及下方牵引销和牵引车鞍座的连接位置。', 'vehicles/neckDetail.webp'),
            ('deckDetail', '低平板', '沿货台边缘观察主梁、横梁和铺板。模型中的低货台长约 11.8 米，离地约 800 毫米。', 'vehicles/deckDetail.webp'),
            ('bogieDetail', '悬挂', '隐藏近侧轮组后，可以看见平衡梁的中央支点和连接两根车轴的悬挂结构。', 'vehicles/bogieDetail.webp'),
            ('rampDetail', '液压爬梯', '观察车尾的双爬梯、铰接点和液压缸。梯板以尾部铰接点为轴转动。', 'vehicles/rampDetail.webp'),
            ('frontDetail', '车头', '这是牵引车的正前方视角。可以观察驾驶室、前轮与鹅颈的相对位置。', 'vehicles/frontDetail.webp'),
            ('treadDetail', '轮胎', '放大观察牵引车前轮的轮辋、螺栓和胎面花纹。挂车轮胎的排列见轮组拆解。', 'vehicles/treadDetail.webp'),
            ('bottomDetail', '底盘', '从牵引车下方观察车架、传动轴和驱动桥，旋转模型可以看到鞍座下方的空间。', 'vehicles/bottomDetail.webp'),
        ),
        cargos=(('empty', '空载'), ('tower', '风电塔筒'), ('transformer', '变压器'), ('girder', '桥箱梁')),
    ),
)


def catalogue(request, slug=None):
    index = reverse('vehicles-3d')
    crumbs = [('首页', reverse('home')), ('资源库', reverse('resources')), ('3D车型', index)]
    if slug is None:
        template = 'vehicles/list.html'
        context = {
            'models': MODELS, 'title': '3D车型｜大件运输车辆模型',
            'description': '浏览国际公路运输车辆的三维模型，按车型了解挂车结构、货台、轮组和装卸部件。',
            'keywords': '3D车型,卡车三维模型,大件运输车型,低平板挂车',
            'share_image': absolute(static(MODELS[0].cover)),
            'schema': schema_json({
                '@context': 'https://schema.org', '@type': 'ItemList', 'name': '3D车型',
                'itemListElement': [
                    {'@type': 'ListItem', 'position': i, 'name': v.name, 'url': absolute(v.get_absolute_url())}
                    for i, v in enumerate(MODELS, 1)
                ],
            }),
        }
    else:
        vehicle = next((v for v in MODELS if v.slug == slug), None)
        if not vehicle:
            raise Http404
        crumbs.append((vehicle.name, vehicle.get_absolute_url()))
        template = 'vehicles/detail.html'
        context = {
            'vehicle': vehicle, 'title': vehicle.name + '｜3D车型与结构详解',
            'description': vehicle.kind + '。' + vehicle.summary,
            'keywords': ','.join([vehicle.name, vehicle.kind, '3D车型'] + [v[1] for v in vehicle.views]),
            'share_image': absolute(static(vehicle.cover)),
            'schema': schema_json({
                '@context': 'https://schema.org', '@type': '3DModel', 'name': vehicle.name,
                'url': absolute(vehicle.get_absolute_url()), 'description': vehicle.summary,
                'image': absolute(static(vehicle.cover)), 'inLanguage': 'zh-CN',
            }),
        }
    return render(request, template, {
        **context, 'breadcrumbs': crumbs, 'breadcrumb_schema': breadcrumb_schema(crumbs),
    })
