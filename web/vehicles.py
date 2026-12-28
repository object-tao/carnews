"""Catalogue of locally hosted, reviewed interactive vehicle models."""
from dataclasses import dataclass

from django.http import Http404
from django.shortcuts import render
from django.templatetags.static import static
from django.urls import reverse

from .vehicle_filters import catalogue_sections, entry, facets, section_slug
from .seo import absolute, breadcrumb_schema, schema_json


@dataclass(frozen=True)
class AxleConfig:
    design: str
    lines: int
    mass: int

    @property
    def modular(self):
        return self.design not in ('fixed', 'hydraulic')

    @property
    def pusher(self):
        return self.design in ('modular', 'bridge')


@dataclass(frozen=True)
class DollyConfig:
    design: str
    cargo: str
    length: int
    mass: int
    front: float
    rear: float


@dataclass(frozen=True)
class SpliceConfig:
    design: str
    cargo: str
    mass: int
    modules: tuple[int, ...]
    columns: int
    middle: int
    span: int
    extension_cm: int


@dataclass(frozen=True)
class Flatbed:
    length_mm: int
    lines: int
    axles: int
    loaded: int
    half: int
    maximum: int


@dataclass(frozen=True)
class Vehicle:
    slug: str
    name: str
    kind: str
    summary: str
    module: str
    specs: tuple
    views: tuple
    cargos: tuple = ()
    controls: str = 'vehicles/five-line-controls.html'
    notes: tuple = ()
    body: str = ''
    height_cm: int = 0
    pallet_cm: int = 127
    stages: int = 0
    stroke: float = 0
    deck_mm: int = 0
    tower: str = ''
    blade: str = ''
    nacelle: str = ''
    axle: AxleConfig | None = None
    dolly: DollyConfig | None = None
    splice: SpliceConfig | None = None
    curtain_style: str = ''
    carrier: str = ''
    stack: str = ''
    container: str = ''
    reach: int = 0
    gantry: int = 0
    flatbed: Flatbed | None = None

    @property
    def uses_chassis(self):
        return bool(self.stages or self.deck_mm or self.tower or self.blade or self.nacelle
                    or self.axle or self.dolly or self.splice or self.curtain_style or self.carrier
                    or self.stack or self.container or self.reach or self.gantry)

    @property
    def hard_sided(self):
        return self.body in ('box', 'mega-box', 'thermo', 'reefer', 'steel')

    @property
    def box_comparison(self):
        return self.body in ('box', 'mega-box')

    def get_absolute_url(self):
        return reverse('vehicle-3d', args=[self.slug])

    @property
    def cover(self):
        return self.views[0][3]


def freight_trailer(slug, name, kind, summary, height_cm, *, pallet_cm=127):
    """Fixed-height trailers share a pallet layout and the first eight camera positions."""
    curtain = slug == 'curtain'
    height = height_cm / 100
    volume = 13.62 * 2.48 * height
    gap = height_cm - 2 * pallet_cm
    views = (
        ('hero', '整车', '侧帘、双开后门和滑顶可独立开合，便于比较三个方向的装卸空间。' if curtain else
         '车厢两侧和顶板固定，货物从后门装卸。切换透明厢壁可以观察内部。'),
        ('side', '侧面', '侧帘向前收起，露出侧向装卸空间。立柱和固定装置做了简化。' if curtain else
         '剖切近侧厢壁，查看托盘排布和底部防撞板。剖切仅用于观察内部。'),
        ('rear', '后门', '查看双开后门、锁杆和铰链。装车前还需核对门框净开口。' if curtain else
         '从尾部查看双开门与锁杆。选装液压尾板可在接近地面和货台高度之间升降。'),
        ('load', '托盘俯视', '沿车长排 11 排，每排 3 托。单层 33 个欧标托盘的净占地为 13.20 × 2.40 米。'),
        ('internal', '货厢', '拉开侧帘和滑顶，观察货厢地板及上方净空。' if curtain else
         '隐藏顶板和近侧厢壁，观察两道横向固定轨和下方防撞板。'),
        ('front', '车头', '从前方查看 4×2 牵引车、驾驶室和鞍座的位置。'),
        ('wheel', '轮组', '近看三轴挂车的轮胎、轮辋及空气悬挂。'),
        ('chassis', '底盘', '从下方观察驱动桥、挂车三轴、支腿和车架横梁。'),
    )
    extra_notes = ()
    if slug in ('thermo', 'reefer'):
        views += (('wall', '保温夹层', '夹芯板分层示意。从外向内依次是外蒙皮、黄色隔热芯材和内衬，层间距离已放大。'),)
    if slug == 'steel':
        views += (('wall', '钢板与加强骨架', '查看外侧钢板和铆钉、中间的加强骨架与内衬板。各层间距已放大。'),)
    if slug == 'reefer':
        views += (
            ('motor', '制冷外机', '隐藏牵引车后，可以看到前壁外侧的冷凝风扇、检修盖和散热格栅。'),
            ('evap', '蒸发器', '蒸发器和风机组位于货厢前壁上方。此视角隐藏顶架和风道，便于观察风扇与护网。'),
            ('air', '气流路径', '冷气从顶部送出，在车尾下沉后沿底部回到前壁。打开后门可观察冷气外逸。'),
        )
        extra_notes = ('制冷演示中显示的是模拟设定温度。箭头仅表示气流方向，装货时移至近侧显示。模型未计算实际厢温、制冷能力或通风净距。',)
    elif slug == 'thermo':
        extra_notes = ('本车型利用隔热夹芯板减缓热量传递，未配置主动制冷机组。',)
    return Vehicle(
        slug=slug, body=slug, name=name, kind='中欧卡航 · ' + kind, summary=summary,
        height_cm=height_cm, pallet_cm=pallet_cm, module='vehicles/semitrailer.js', controls='vehicles/semitrailer-controls.html',
        specs=(('货厢内高', f'{height:.2f} m'), ('几何容积', f'{volume:.2f} m³'), ('单层欧标托盘', '33 托'),
               ('货厢内长', '13.62 m'), ('货厢内宽', '2.48 m'), ('挂车车轴', '3 轴')),
        views=tuple((key, label, text, f'vehicles/{slug}/{key}.webp') for key, label, text in views),
        notes=(
            '车型由 4×2 牵引车和三轴半挂车组成。' + (
                '侧帘可收至前端，滑顶可打开，侧面净开口还受立柱及固定件位置影响。' if curtain else
                '硬质侧壁与顶板固定，剖切、透明和隐藏顶板仅供观察内部。液压尾板为选装演示。'),
            f'欧标托盘尺寸为 1.20 × 0.80 米。按每托含货高 {pallet_cm / 100:.2f} 米计算，双层总高约 {pallet_cm / 50:.2f} 米。'
            + (f'模型顶部余量约 {gap} 厘米。' if slug in ('curtain', 'box', 'mega-box') else '双层仅作位置演示，未核算堆码承压及通风净距。'),
            *extra_notes,
            '66 托仅为双层排布示意。实际装载需复核门洞、货物承压、固定方式、限重及轴荷。几何容积按内长、内宽和内高相乘计算。',
        ),
    )


def telescopic_trailer(slug, name, kind, summary, *, stages, stroke, length, axles):
    """Lengths refer to the trailer, excluding the cab, ramps and any overhang."""
    low = slug == 'low'
    travel = stages * stroke
    views = (
        ('all', '整车', summary),
        ('side', '正侧', '拖动行程条，观察后轴组与尾梁随主梁伸出而移动。'),
        ('top', '俯视', '从上方对比前后货台的位置和中间的伸缩空间。'),
        ('beam', '主梁', '单独查看套接的主梁。切换分解视图，可对照各节内梁的位置。'),
        ('pin', '锁止销', '橙色部件为锁止销。移动时退出，停在孔位对齐处时插入。'),
        ('under', '底盘', '从车底观察主梁、车架横梁与后轴组的连接。'),
        ('axle', '轴组', f'调节后轴转向，观察挂车的 {axles} 根车轴如何联动。'),
        ('cab', '车头', '查看牵引车驾驶室、前轮和车架。'),
        ('tail', '车尾', '调节液压爬梯，观察油缸与铰点的联动。' if low else '查看尾梁、尾灯和后部防护结构。'),
    )
    cargos = ('空车', '钢梁', '钢管', '设备')
    if slug == 'wind':
        views += (
            ('hub', '叶根法兰', '转动视角，观察叶根的环形法兰、螺栓孔与弧形托架。'),
            ('cradle', '后支座', '后支座随轴组移动，支撑叶片末段。支撑位置仅作示意。'),
        )
        cargos += ('风叶',)
    return Vehicle(
        slug=slug, name=name, kind='大件运输 · ' + kind, summary=summary, stages=stages, stroke=stroke,
        module='vehicles/telescopic.js', controls='vehicles/telescopic-controls.html',
        specs=(('收拢长度', f'{length:.2f} m'), ('全展长度', f'{length + travel:.2f} m'), ('伸缩级数', f'{stages} 级'),
               ('最大伸出', f'{travel} m'), ('单级行程', f'{stroke} m'), ('挂车车轴', f'{axles} 轴')),
        views=tuple((key, label, text, f'vehicles/{slug}/{key}.webp') for key, label, text in views),
        cargos=tuple(enumerate(cargos)),
        notes=('挂车长度从前缘量至尾梁，不含牵引车、爬梯和外伸货物。伸缩间隙不等于连续承载面。',
               '主梁颜色、锁销动作与转向角度仅作原理演示。示例尺寸不用于配载、选车或道路通行判断。'),
    )


def lowbed_trailer(slug, name, kind, summary, *, stages, deck_mm, axles, tractor):
    """The model measures the well between the gooseneck and the rear axle group."""
    modular = slug == 'mod'
    views = (
        ('all', '整车', '凹心货台位于可拆卸鹅颈与后轴组之间。前装演示可分步查看挖掘机从车头方向驶上货台的过程。'),
        ('side', '正侧', '从侧面观察货台与地面的距离，调节台面高度可查看货顶高度变化。'),
        ('top', '俯视', '从上方观察前装通道、履带对正与设备在货台上的位置。'),
        ('neck', '鹅颈', '近看鹅颈锁销和液压机构。拖动前装进度条，观察鹅颈如何与货台分离、重新连接。'),
        ('beam', '主梁', '观察内外主梁的套接关系，分解后可查看各节主梁的位置。' if stages else
         '两根纵梁贯穿固定货台。分解后可以看到铺板与纵梁的相对位置。'),
        ('axle', '轴组', '六条轴线，每条轴线左右各有一组独立短轴轮架。' if modular else
         f'调节后轴转向，观察挂车 {axles} 根车轴的转角变化。'),
        ('under', '底盘', '从下方查看双纵梁、连接座和后部轴组。'),
        ('cab', '车头', f'查看 {tractor} 牵引车的驾驶室与前轮布置。'),
        ('compare', '高度对比', '上方为台面高 1 米的普通低平板，下方为超低板。两车装载相同的示例货物。'),
    )
    return Vehicle(
        slug=slug, name=name, kind='大件运输 · ' + kind, summary=summary, stages=stages, deck_mm=deck_mm,
        stroke=3.6 if stages else 0,
        module='vehicles/lowbed.js', controls='vehicles/lowbed-controls.html',
        specs=(('货台初始长度', '9.60 m'), ('初始台面高度', f'{deck_mm} mm'),
               ('挂车轴线' if modular else '挂车车轴', f'{axles} 轴线' if modular else f'{axles} 轴'),
               ('牵引车', tractor), ('最大伸出', f'{3.6 * stages:.2f} m' if stages else '固定货台'),
               ('货台最大长度', f'{9.6 + 3.6 * stages:.2f} m')),
        views=tuple((key, label, text, f'vehicles/{slug}/{key}.webp') for key, label, text in views),
        cargos=((0, '空车'), (1, '挖掘机'), (2, '工业设备')),
        notes=(
            '长度只量取凹心货台段。台面和货顶高度均以地面为基准，对比用普通低平板的台面高度设为 1 米。',
            *(('每级抽拉行程为 3.60 米，伸出区没有连续铺板。伸缩演示自动卸货，前装演示自动收拢货台。',) if stages else ()),
            '模型简化了载荷、固定、支撑及液压回路。前装动画仅演示结构与动作，不作为实际装卸或通行依据。',
        ),
    )


def tower_trailer(slug, name, kind, summary, *, design, stroke, tube_range, dimension, limits):
    """Three wind tower configurations share a hoist and a five-line rear bogie."""
    adapter = design == 'adapter'
    views = (
        ('all', '整车', summary),
        ('side', '正侧', '从侧面观察筒顶离地高度。调节大端直径或液压高度，比较就位后的外廓。'),
        ('top', '俯视', '从上方观察锥形塔筒两端的直径差，以及支撑点与车架的位置。'),
        ('end', '端面', '隐藏牵引车，从大端观察法兰孔、加强环和筒内检修梯。'),
        ('support', '夹持器' if adapter else '鞍座',
         '拖动吊装进度，观察橙色夹爪与端部法兰对接。' if adapter else
         '鞍座弧面与对应位置的筒径同步变化，深色部分为缓冲垫。'),
    )
    if not adapter:
        views += (('beam', '主梁', '三节内梁用不同颜色区分。调节伸出量可查看梁段套接和锁销位置。'),)
    views += (
        ('axle', '轴组', '模型后轴组有五条轴线，每条轴线左右各一根短轴，每根短轴四个轮胎，共 40 个轮胎。'),
        ('under', '底盘', '从下方查看前后模块和独立轮架。' if adapter else '从下方查看纵梁、横托与后部轮架。'),
        ('cab', '车头', '观察 8×4 牵引车的驾驶室与双转向前轴。'),
    )
    return Vehicle(
        slug=slug, name=name, kind='风电大件运输 · ' + kind, summary=summary, tower=design,
        stages=0 if adapter else 3, stroke=stroke,
        module='vehicles/tower.js', controls='vehicles/tower-controls.html',
        specs=(('塔筒长度', tube_range), ('大端直径', '3.2–5.2 m'), ('后轴组', '五线十轴'),
               (dimension, limits), ('小端直径', '大端的 84%'), ('牵引车', '8×4')),
        views=tuple((key, label, text, f'vehicles/{slug}/{key}.webp') for key, label, text in views),
        notes=(
            '前后模块通过适配器连接塔筒两端的法兰。夹爪退开时，实际显示的端距大于筒长。空车调距仅演示相对位置。'
            if adapter else f'{dimension}按{"挂车前缘至尾端" if design == "flat" else "前后鞍座所在的凹心货台段"}量取。每级抽拉行程为 {stroke:.2f} 米。',
            '调节塔筒长度和直径代表更换塔筒规格。实际塔筒不可伸缩。吊具、支承及液压联动均为原理演示，模型未核算载荷、稳定性或通行条件。',
        ),
    )


def blade_trailer(slug, name, kind, summary, *, design):
    """Blade length is a specimen dimension, separate from the trailer and its projection."""
    extend = design == 'extend'
    split = design == 'split'
    lift = design == 'lift'
    views = (
        ('all', '整车', summary),
        ('side', '正侧', '纵向总长按牵引车朝向投影，比较不同姿态下的最高点与叶尖离地高度。'),
        ('top', '俯视', '从上方观察叶尖外伸和车架支点的位置。'),
        ('hub', '叶根', '观察叶根法兰与环形螺栓组。'),
        ('joint', '油缸' if lift else '支座',
         '双侧液压缸推动举升臂，底部转台控制水平回转。' if lift else '支架承托叶片后段，随叶片规格移动。'),
        ('axle', '轴组', '后模块三轴转向，前后模块通过双转盘协同过弯。' if split else
         '六条轴线，每线左右各一根短轴。选择轴组分解可查看十二根短轴和轮胎布置。'),
        ('under', '底盘', '从下方观察车架、悬挂与轮组。'),
        ('cab', '车头', '查看 8×4 牵引车的双转向前桥和后部驱动桥。'),
        ('tip', '叶尖', '从圆形叶根到扭转翼型，观察叶片末端的预弯形状。'),
    )
    if extend:
        views += (('beam', '五级主梁', '调节挂车长度，观察五节内梁依次伸出、套接与定位。'),)
        extra = (('收拢长度', '13.60 m'), ('全展长度', '70.00 m'), ('每级行程', '11.28 m'))
        note = '挂车长度从收拢到全展为 13.60 至 70.00 米。改变挂车长度时自动卸载叶片，选择已装载可重新匹配支座。'
    else:
        views += (
            ('follow', '跟车视角', '拖动行驶进度，观察举升、回转和变桨联动。' if lift else '拖动行驶进度，观察前后模块沿弯道依次转向。'),
            ('map', '弯道全景', '从上方查看模拟弯道、车辆姿态和叶片扫过的区域。'),
        )
        if split:
            extra = (('前模块', '3 轴'), ('后模块', '3 轴'), ('示例支点间距', '叶长的 72%'))
            note = '前后模块间没有连续主梁。模型按叶长的 72% 设置支点间距，依据同一条道路中心线和固定支点间距模拟转弯。'
        else:
            extra = (('液压举升', '0°–60°'), ('水平回转', '±180°'), ('轴向旋转', '±180°'))
            note = '山区场景中的红色虚线表示叶片水平放置时的参考位置。松树段与岩体段采用预设动作，未进行碰撞验证。'
    return Vehicle(
        slug=slug, name=name, kind='风电大件运输 · ' + kind, summary=summary, blade=design,
        stages=5 if extend else 0, stroke=11.28 if extend else 0,
        module='vehicles/blade.js', controls='vehicles/blade-controls.html',
        specs=(('叶片长度', '50–110 m' if split else '40–90 m'), ('挂车轴组', '前后三轴' if split else '六线十二轴'),
               ('牵引车', '8×4'), *extra),
        views=tuple((key, label, text, f'vehicles/{slug}/{key}.webp') for key, label, text in views),
        notes=(note, '最高点计入车头和叶片，不含吊具。支撑、吊点与转角仅作原理演示，未核算风载、重心、受力或路线净空。'),
    )


def nacelle_trailer(slug, name, summary, *, design, axes, deck, mass):
    modular = design == 'modular'
    views = [
        ('all', '整车', summary),
        ('side', '正侧', '从侧面查看机舱底座与台面的位置。货顶离地高度不含吊具。'),
        ('top', '俯视', '从上方对照机舱宽度、台面边缘和牵引车的位置。'),
        ('body', '机舱', '查看机舱罩、主轴法兰和运输底座。去壳后可查看内部部件。'),
        ('gear', '齿轮箱', '两级齿轮各由 32 齿带动 16 齿，输出转速为主轴的四倍。传动仅作独立演示。'),
        ('axle', '悬挂', '查看左右短轴、轮组和液压悬挂，观察各线转向角的变化。'),
        ('under', '底盘', '从底部查看纵梁、横梁与各组轮胎的排列。'),
        ('cab', '车头', '查看 8×4 牵引车的驾驶室与前轴。'),
        ('level', '调平', '红线为水平参考。改变横坡，比较液压调平前后的台面侧倾角。'),
    ]
    if modular:
        views.extend([
            ('tow', '后推连接', '后车通过刚性推杆连接模块尾梁，可切换单车牵引和前拉后推。'),
            ('wide', '坡道全景', '从上方观察车组在模拟坡道上的位置，拖动进度条查看不同坡段。'),
        ])
    return Vehicle(
        slug=slug, name=name, kind='风电大件运输 · 机舱运输', summary=summary, nacelle=design,
        module='vehicles/nacelle.js', controls='vehicles/nacelle-controls.html',
        specs=(('挂车轴组', axes), ('初始台高', deck), ('机舱示例质量', mass),
               ('牵引配置', '双 8×4' if modular else '8×4'), ('机舱初始长宽高', '10.40 × 3.78 × 3.76 m'),
               ('重心纵向偏移', '±1.30 m')),
        views=tuple((key, label, caption, f'vehicles/{slug}/{key}.webp') for key, label, caption in views),
        notes=('机舱质量、尺寸和重心可独立调整。静载增量只计算水平状态下的机舱载荷，未计车辆自重、坡道力、制动、冲击、绑扎及悬挂刚度，不能用于实际配载。',
               '传动演示用于观察机舱内部结构。实际运输时设备不运转。'),
    )


def axle_vehicle(slug, name, summary, *, design, lines, mass):
    config = AxleConfig(design, lines, mass)
    spmt = design == 'spmt'
    bridge = design == 'bridge'
    wheels = 4 if spmt else 8
    columns = 2 if design in ('twin', 'spmt') else 1
    layout = f'双列 × {lines}线' if columns == 2 else f'{lines}线'
    if bridge:
        layout = f'前{lines // 2}＋后{lines // 2}线'
    views = [
        ('all', '整车', summary),
        ('side', '正侧', '观察承载面和变压器的位置。货顶离地高度不含吊具。'),
        ('top', '俯视', '从上方查看台面、转向轮组和变压器的相对位置。'),
        ('body', '变压器', '查看变压器的储油柜、高压套管和散热器。开启透视可观察铁芯与绕组。'),
        ('gear', '连接处', '查看承载桥的回转支座和升降连接销。' if bridge else
         '查看模块之间的连接销。' if config.modular else '查看鹅颈与货台前端的连接结构。'),
        ('axle', '悬挂', '从侧下方查看转向盘、液压缸与短轴。'),
        ('under', '底盘', '查看各线轮组与车架。转向时红色箭头标出轮组方向。'),
        ('cab', '动力模块' if spmt else '牵引车', '查看平台端部的动力模块（PPU）。' if spmt else '查看前端牵引车与驾驶室。'),
        ('level', '调平', '红线表示水平位置，可调节模拟横坡，对比调平前后的台面侧倾角。'),
        ('apart', '结构分解', '查看承载梁、转盘、液压缸和轮胎总成。部件间距仅用于展示装配关系。'),
    ]
    if config.modular:
        views.append(('dock', '承载桥安装' if bridge else '模块组装',
                      '观察承载桥的下放与锁定。' if bridge else '观察模块靠拢和插销锁定的过程。'))
    if config.pusher:
        views.append(('tow', '后推连接', '查看后车前端与模块尾梁之间的刚性推杆。'))
    if spmt:
        views.append(('track', '全向行驶', '红色箭头标出轮组方向。选择直行、横移、斜行或原地回转，观察轮组如何转向。'))
    return Vehicle(
        slug=slug, name=name, kind='大件运输 · 轴线车', summary=summary, axle=config,
        module='vehicles/axle.js', controls='vehicles/axle-controls.html',
        specs=(('初始布局', layout), ('平台轮胎' if spmt else '挂车轮胎', f'{lines * columns * wheels} 条'),
               ('示例货重', f'{mass} t'), ('每列可选轴线', '4 / 6 / 8 / 10 / 12 线'),
               ('每列每线轮胎', f'{wheels} 条'), ('重心纵向偏移', '±1.10 m')),
        views=tuple((key, label, caption, f'vehicles/{slug}/{key}.webp') for key, label, caption in views),
        notes=('轴荷图仅展示变压器在水平状态下带来的静载增量。按前后支点力矩平衡、组内均分、左右对称估算，'
               '未计车辆自重、动态冲击、液压回路和道路限值。示例货重不代表车辆核载，不能用于实际运输或吊装设计。',),
    )


def dolly_vehicle(slug, name, summary, layout, config):
    beam = config.design == 'beam'
    remote = config.design == 'remote'
    views = [
        ('all', '整车', summary),
        ('side', '正侧', '从侧面比较前后支点的位置与货物两端的悬出长度。'),
        ('top', '俯视', '从上方观察货物、前后转盘与轮组的相对位置。'),
        ('body', '货物', f'查看{config.cargo}的外形与支承方式。可调节货物长度和两端的支点位置。'),
        ('gear', '前转盘', '查看前支点的回转上盘、齿圈和承载鞍座。'),
        ('axle', '后转盘', '观察后转盘及下方轮组，过弯时可在此查看转盘夹角。'),
        ('under', '底盘', '从底部观察前后车组、轮组和货物支点的布局。'),
        ('cab', '动力端' if beam else '车头', '查看前车的动力模块与操作台。' if beam else '查看车头和牵引车前轴。'),
        ('susp', '悬挂', '查看后炮车的液压缸与轮毂。'),
        ('level', '横坡调平', '以红线为水平参考，改变横坡，比较调平前后的台面侧倾角。'),
        ('split', '结构分解', '分层查看后转盘、齿圈、液压悬挂与轮组。分解距离仅用于展示装配关系。'),
        ('map', '弯道全景', '从上方观察前后支点轨迹和长筒形设备通过 180° 发卡弯时的扫掠范围。' if remote
         else '从上方观察双转盘如何在保持支点间距的同时随车组过弯。'),
        ('follow', '跟车过弯', '跟随货物观察前后车组的方向变化，拖动过弯进度条可定位到任意一段。'),
    ]
    if config.design == 'pole':
        views.append(('tow', '拉杆锁销', '查看六节套筒之间的锁销，空载时可调整拉杆行程。'))
    if remote:
        views.append(('obstacle', '障碍物特写', '对比三种转向方式下货物与标记圆柱的最小水平净距，点击结果定位最近时刻。'))
    return Vehicle(
        slug=slug, name=name, kind='大件运输 · 分体式炮车', summary=summary, dolly=config,
        module='vehicles/dolly.js', controls='vehicles/dolly-controls.html',
        specs=(('示例货物', config.cargo), ('初始货长', f'{config.length} m'), ('示例货重', f'{config.mass} t'),
               ('车组配置', layout), ('初始支点间距', f'{config.length - config.front - config.rear:.2f} m'),
               ('货长调节范围', '20–55 m')),
        views=tuple((key, label, caption, f'vehicles/{slug}/{key}.webp') for key, label, caption in views),
        notes=('轴荷图按水平简支模型估算货物带来的静载增量，组内均分。未计车辆自重、鞍座再分配、坡度及冲击。示例货重不代表车辆核载。',
               '扫掠范围按货物的水平矩形包络沿途采样。' + ('净距仅针对标记圆柱，重叠表示平面投影相交。' if remote else '') +
               '未校核车体、路缘、地形和高程，不能作为通行、吊装或配载依据。'),
    )


def splice_vehicle(slug, name, summary, config):
    views = [
        ('all', '整车', summary),
        ('side', '正侧', '从侧面查看货物支承位置、平台高度和前后模块的间距。'),
        ('top', '俯视', '比较各列轮组和横向连接件的位置，拖动平台总宽滑块观察变化。'),
        ('body', '货物', f'观察{config.cargo}的外形和底部支承。空间不足时，载入货物会自动补足平台长度。'),
        ('gear', '连接机构', '选择纵向模块后，查看相邻模块之间的锁销、耳板和液压快换接头。'),
        ('axle', '悬挂', '观察转向盘、液压缸和短轴之间的连接。'),
        ('under', '底盘', '从下方观察轮组排列，开启联动转向可比较各线转角。'),
        ('cab', '牵引车', '查看前部牵引车和转向轮组。'),
        ('tow', '后推杆', '启用前拉后推，查看后推车与挂板之间的刚性推杆。'),
        ('level', '横坡调平', '调整横坡，对比调平前后的台面侧倾角。红线为水平参考。'),
        ('apart', '轮组分解', '分层查看承载梁、转盘、悬挂油缸和轮胎总成。分解间距仅用于展示。'),
        ('dock', '拼装过程', '拖动装配进度条，查看纵向拼接、横向并板、锁销就位和油管对接。'),
        ('focus', '中间承载结构', '查看中间承载段和端部连接座。直连状态下将切换到中间加长梁。'),
    ]
    layout = '＋'.join(map(str, config.modules))
    lines = sum(config.modules)
    return Vehicle(
        slug=slug, name=name, kind='大件运输 · 模块拼接板', summary=summary, splice=config,
        module='vehicles/splice.js', controls='vehicles/splice-controls.html',
        specs=(('示例货物', config.cargo), ('初始布局', f'{config.columns} 列 × {lines} 线'),
               ('示例货重', f'{config.mass} t'), ('每列模块', f'{layout} 线'),
               ('初始挂板长', f'{lines * 1.49 + (config.span if config.middle else 0):.2f} m'),
               ('挂板轮胎', f'{lines * config.columns * 8} 条')),
        views=tuple((key, label, caption, f'vehicles/{slug}/{key}.webp') for key, label, caption in views),
        notes=('可组合 1 至 4 列，每列 2 至 24 线。每线含两根短轴、八条轮胎，数量不含牵引车和后推车。',
               '轴荷图仅估算货物增加的水平静载。前后支点取各组轴线中心的均值，组内均分，横向按列中心线性分配，单列按左右短轴分配。'
               '未计车辆自重、动态冲击、实际液压回路及道路限制，不能作为运输或吊装设计依据。'),
    )


def curtain_vehicle(slug, name, style, summary, specs):
    compare = style == 'compare'
    tandem = style == 'tandem'
    views = [
        ('all', '整车', summary),
        ('side', '正侧', '观察所选车型的货厢长度和轴组位置。'),
        ('top', '俯视', '从上方观察滑顶开启后的货厢。装载托盘后可在宽屏查看底层托位编号。'),
        ('inside', '厢内', '查看货厢内的地板和侧立柱。二节子可切换主车和挂车。' if tandem or compare
         else '自动打开侧帘和滑顶，查看货厢地板、侧立柱及装载空间。'),
        ('rear', '后门', '打开尾门，查看门框与装卸开口。'),
        ('under', '底盘', '从下方观察车架、悬挂和轴组布局。'),
        ('cab', '车头', '查看驾驶室和前轮结构。'),
        ('wheel', '车轴', '查看挂车轴组、轮胎及悬挂结构。'),
        ('joint', '牵引连接', '查看主车与中置轴挂车之间的 A 字牵引杆。' if tandem
         else '比较半挂车的鞍座与二节子的牵引杆。' if compare else '查看牵引车鞍座与半挂车牵引销。'),
        ('open', '全部开启', '同时打开左右侧帘、滑顶及后门，观察不同装卸方向。'),
        ('load', '装载排布', '按当前货物、尺寸和示例净载上限装满，比较体积与重量利用率。'),
        ('turn', '转弯轨迹', '模拟 90° 转弯。青色表示前内轮，黄色表示主车后内轮，红色表示挂车内轮。'),
    ]
    return Vehicle(
        slug=slug, name=name, kind='中欧卡航 · 车型对比' if compare else '中欧卡航 · 篷布车',
        summary=summary, curtain_style=style, specs=specs, module='vehicles/longhaul.js',
        controls='vehicles/longhaul-controls.html',
        views=tuple((key, label, caption, f'vehicles/{slug}/{key}.webp') for key, label, caption in views),
        notes=('容积按货厢净尺寸计算，双厢分别计算后相加。欧标托盘按 1.20 × 0.80 米固定方向整排摆放，预留约 1 厘米行距，未做混排优化。',
               '装载件数取空间和示例净载上限允许件数的较小值。二节子的两段货厢共用一个净载上限。模型未校核轴荷、堆码强度及绑扎条件。',
               '转弯轨迹按低速无侧滑铰接模型估算，轴组简化为单轴。内轮差取弯内前内轮与最内侧后轴组内轮的轨迹半径差峰值。'
               '未计车身扫掠和道路边界，不能作为通行或配载依据。'),
    )


def car_carrier(slug, name, design, summary, *, length=0, spaces=0, sections=1):
    compare = design == 'compare'
    single_deck = design == 'flat'
    views = [
        ('all', '六车同屏' if compare else '整车', summary),
        ('side', '侧面', '从侧面观察商品车排布、承载平台及车轴位置。'),
        ('top', '俯视', '从上方查看商品车与运输车平台的相对位置。'),
        ('cab', '车头', '查看驾驶室、前轮和车架。'),
        ('car', '商品车', '查看所选商品车的车身和车轮。切换车型后可比较尺寸、单车质量和车位数。'),
        ('lift', '承载板' if single_deck else '液压平台', '调整单层承载板的高度与倾角。' if single_deck
         else '观察平台和举升机构。多段平台可单独调节高度和倾角。'),
        ('under', '底盘', '从下方查看主车和挂车的轴组、车架及连接位置。'),
        ('load', '装卸过程', '拖动进度条逐辆查看装卸顺序，或使用下方按钮播放与暂停。'),
        ('turn', '转弯轨迹', '在 90° 弯道观察前内轮、主车后内轮和挂车内轮轨迹。前轴中心的模拟转弯半径为 25 米。'),
        ('port', '口岸换装', '查看两辆同型轿运车尾对尾转移商品车。仅假设平台等高，画面展示转移顺序。'),
        ('apart', '主挂分离', '拉开主车与挂车，观察两部分的连接结构。'),
        ('explode', '结构分解', '分层查看轮组、车架、承载平台和商品车。分解距离仅用于展示。'),
    ]
    if compare:
        specs = (('同屏车型', '6 款'), ('商品车类型', '6 种'), ('模拟转弯', '90°'),
                 ('默认商品车', '普通轿车'), ('示例车长', '4.80 m'), ('示例单车质量', '1.60 t'))
    else:
        tandem = design in ('central', 'european')
        specs = (('4.8 米轿车位', f'{spaces} 位'), ('单层平台合长' if tandem else '平台长度', f'{length:.2f} m'),
                 ('装载层数', '1 层' if single_deck else '2 层'),
                 ('承载板' if single_deck else '上层平台', f'{sections} 段'),
                 ('默认商品车', '普通轿车'), ('示例单车质量', '1.60 t'))
    return Vehicle(
        slug=slug, name=name, kind='商品车运输 · 六车对比' if compare else '商品车运输 · 轿运车',
        summary=summary, carrier=design, specs=specs, module='vehicles/carrier.js',
        controls='vehicles/carrier-controls.html',
        views=tuple((key, label, caption, f'vehicles/{slug}/{key}.webp') for key, label, caption in views),
        notes=('默认商品车长 4.80 米、宽 1.85 米、高 1.48 米。按车长加 0.09 米间隔逐段估算车位，不校核净空、承载强度或绑扎条件。',
               '轴荷按静态支点力矩、示例自重和轴组均分估算，仅统计已就位车辆。转弯采用低速无侧滑近似。'
               '演示数据不能作为实际配载、换装或通行依据。'),
    )


def trailer_stack(slug, name, design, summary, *, count=0, height='', total=''):
    compare = design == 'compare'
    lowbed = design == 'lowbed'
    views = (
        ('all', '六车同屏' if compare else '整车', summary),
        ('side', '正侧', '对照牵引车与叠装顶高，整车高度取两者中的较大值。'),
        ('top', '俯视', '查看挂车的朝向、车架与牵引车的相对位置。'),
        ('cab', '车头', '查看三轴牵引车的驾驶室与驱动轴组。'),
        ('tyre', '轮组', '选择不同层，观察轮胎、轮毂和悬架。已拆轮的层只保留车轴组件。'),
        ('under', '底盘', '从下方观察底层承载结构、轴组和牵引连接。'),
        ('explode', '分层展开', '拉开层间距离，对照各层轮组和车架朝向。数据按合拢状态计算。'),
        ('wheels', '轮胎拆卸', '拖动进度查看所选层的轮胎移出过程。演示结束后按拆轮状态重新计算。'),
        ('load', '逐层吊装', '查看挂车从场地吊移到承载平台的过程，重量只计已就位挂车。'),
        ('port', '口岸交接', '查看逐层卸车、支腿落地、原车驶离和接驳车接挂。'),
        ('gate', '限高架', '调整示例净空高度，比较车辆高度与限高架下沿。超高时模型在入口前停车。'),
        ('bridge', '桥梁通过', '观察桥下净空与整车高度的差值。此视图未计算桥梁承载能力。'),
        ('slope', '山区坡道', '改变纵坡，观察牵引车与挂车在坡脚、坡顶的俯仰变化。'),
        ('turn', '90° 转弯', '调整前轴转弯半径，查看前后轮迹、内轮差与车尾扫掠。'),
        ('hill', '发卡弯', '对比 180° 回转时的内轮差与尾部扫掠范围，开启跟车可近看转弯过程。'),
    )
    if compare:
        specs = (('叠装方案', '6 种'), ('挂车数可调', '2–5 辆'), ('演示视角', '15 个'),
                 ('默认层间余量', '12 cm'), ('示例单挂质量', '6.80 t'), ('默认转弯半径', '28 m'))
    else:
        specs = (('出口挂车' if lowbed else '挂车数（含底层）', f'{count} 辆'),
                 ('示例整车高度', height), ('示例总重', total),
                 ('承载方式', '另加低平板' if lowbed else '底层挂车行驶'),
                 ('默认层间余量', '12 cm'), ('示例单挂质量', '6.80 t'))
    return Vehicle(
        slug=slug, name=name, kind='半挂车叠装运输 · 六车对比' if compare else '半挂车叠装运输 · 叠板车',
        summary=summary, stack=design, specs=specs, module='vehicles/stack.js',
        controls='vehicles/stack-controls.html',
        views=tuple((key, label, caption, f'vehicles/{slug}/{key}.webp') for key, label, caption in views),
        notes=('模型按牵引车 9 吨、承载低平板 9.5 吨估算。每层拆下的轮胎总成按 0.96 吨计，留在场地。支架与绑带质量忽略。',
               '高度、重心和轴荷为示例配置的平地静态估算。未校核吊点、强度、动态稳定性及实际线路条件，不能作为吊装或通行依据。'),
    )


def container_chassis(slug, name, design, summary, *, plan='', floor='', total='', options=''):
    compare = design == 'compare'
    loads = design == 'loads'
    views = [
        ('all', '六车同屏' if compare else '四种装载' if loads else '整车', summary),
        ('side', '正侧', '从侧面观察箱体位置、车架高度和挂车轴组。'),
        ('top', '俯视', '从上方查看集装箱在底盘上的前后位置。'),
        ('cab', '车头', '查看牵引车驾驶室和前轴。'),
        ('tyre', '轮组', '查看挂车轮胎、轮毂及悬挂结构。'),
        ('under', '底盘', '查看纵梁、横梁、支腿和牵引连接。'),
        ('empty', '空骨架', '移开集装箱，查看横梁和备用锁位。空载状态不计箱体和货物重量。'),
        ('lock', '旋锁特写', '观察锁头与手柄，拖动进度查看旋锁从 0° 转到 90°。'),
        ('rear', '箱门开启', '切到箱尾查看开启的箱门与内部货物。双箱方案展示后箱。'),
        ('ghost', '箱体透视', '透过箱壁查看箱内货物分布。画面中的货物仅作示意。'),
        ('explode', '结构分解', '分开箱体与底盘，观察箱角和旋锁的对应位置。数据按装妥状态计算。'),
        ('load', '场地吊装', '拖动进度查看吊装或吊卸。双箱按顺序转移，可分别调节前后箱货重。'),
        ('port', '口岸换装', '查看集装箱从本车转移至接驳骨架车的过程。'),
        ('gate', '限高架', '调节净空高度，与整车高度比较。模型超高时在入口前停车。'),
        ('bridge', '桥梁通过', '观察桥下静态余高。模型不计算桥梁承载能力。'),
        ('slope', '山区坡道', '调节纵坡，观察牵引车和挂车通过坡脚与坡顶时的变化。'),
        ('turn', '90° 转弯', '调整转弯半径，查看内轮差和车尾扫掠。'),
        ('hill', '发卡弯', '观察 180° 回转中的轮迹，可开启跟车视角或定位最大内轮差。'),
    ]
    if compare or design == 'telescopic':
        views.append(('extend', '空架伸缩', '查看伸缩式骨架车从 20 尺到 45 尺的空架调节过程。'))
    if compare or design == 'gooseneck':
        views.append(('neck', '鹅颈槽', '观察低底盘前部鹅颈与箱底凹槽的配合位置。'))
    if compare or design == 'sidelifter':
        views.extend((
            ('sidelift', '液压侧吊', '查看支腿展开、吊臂举升和集装箱侧向转移。'),
            ('rail', '公铁换装', '查看侧吊骨架车与铁路平车之间的集装箱换装。'),
            ('end', '端面观察', '沿车身方向观察液压侧吊臂、油缸和支腿动作。'),
        ))
    if compare:
        specs = (('骨架车', '6 款'), ('单箱货重示例', '18 t'), ('双箱货重示例', '2 × 9 t'),
                 ('箱长范围', '20–45 尺'), ('默认净空', '4.50 m'), ('默认转弯半径', '28 m'))
    elif loads:
        specs = (('装载方式', '4 种'), ('对比底盘', '多功能骨架车'), ('默认货物净重', '18 t'),
                 ('单 20 尺', '居中或靠后'), ('双 20 尺', '前后各 9 t'), ('单 40 尺', '40GP'))
    else:
        specs = (('默认装载', plan), ('承载面高度', floor), ('示例总重', total),
                 ('挂车轴数', '2 轴' if design == 'short' else '3 轴'),
                 ('默认货物净重', '18 t'), ('示例箱型与锁位', options))
    return Vehicle(
        slug=slug, name=name, kind='集装箱运输 · 装载对比' if loads else '集装箱运输 · 骨架车',
        summary=summary, container=design, specs=specs, module='vehicles/container.js',
        controls='vehicles/container-controls.html',
        views=tuple((key, label, caption, f'vehicles/{slug}/{key}.webp') for key, label, caption in views),
        notes=('示例总重包括牵引车、骨架、已落位集装箱的自重和箱内货物。双 20 尺方案按前后两箱分别计算。',
               '轴荷按平地静态受力及轴组均分估算，货物按均布处理。未校核强度、稳定性、作业半径和实际净空，不能作为吊装或通行依据。'),
    )


def reach_stacker(number, name, summary, *, wheelbase='', mass='', loads=''):
    slug = f'rs{number:02d}'
    kind = '集装箱装卸 · 正面吊'
    first = '整机'
    if number == 7:
        first = '六机同屏'
        specs = (('同屏设备', '6 款'), ('模型轴距', '5–8 m'), ('示例自重', '39–91 t'),
                 ('初始箱型', '40GP'), ('初始箱重', '3 t'), ('示例半径', '3 / 5 / 8 m'))
    elif number >= 8:
        first = '换装全景'
        kind = '集装箱装卸 · 换装演示'
        source, target = (
            ('发运骨架车', '接驳骨架车'),
            ('公路骨架车', '准轨铁路平车'),
            ('准轨 1435 mm', '宽轨 1520 mm'),
        )[number - 8]
        specs = (('发运侧', source), ('接收侧', target), ('换装步骤', '8 步'),
                 ('正面吊', '标准重箱' if number == 8 else '铁路专用'),
                 ('初始箱型', '40GP'), ('初始箱重', '22 t'))
    else:
        specs = (('模型轴距', wheelbase), ('示例自重', mass), ('示例载荷', loads),
                 ('对应工作半径', '3 / 5 / 8 m'), ('初始箱型', '20GP' if number == 2 else '40GP'),
                 ('初始箱重', '3 t' if number == 2 else '22 t'))
    views = (
        ('all', first, summary),
        ('side', '正侧', '从侧面观察臂架仰角、伸出长度与配重位置。'),
        ('top', '俯视', '从上方观察吊具回转和箱体侧移。'),
        ('follow', '跟随', '播放换装或堆垛过程，视角跟随吊具移动。'),
        ('cab', '驾驶室', '观察驾驶室与伸缩臂的位置关系。'),
        ('spreader', '吊具', '观察吊具伸缩、回转与侧移。'),
        ('lock', '旋锁特写', '透过箱体查看吊具锁头的转动。'),
        ('under', '底盘', '从下方查看底盘、车桥及转向轮。'),
        ('explode', '结构分解', '分开动力舱、臂架、吊具和底盘，查看主要部件。'),
        ('manual', '手动操作', '调整臂长、仰角和箱重，观察工作半径与前后桥受力变化。'),
        ('stack', '堆垛', '选择目标层数，查看起升、前伸、堆垛及收臂。'),
        ('road', '公路换装', '查看集装箱在两辆公路骨架车之间转移的过程。'),
        ('intermodal', '公铁换装', '查看集装箱从公路骨架车移至铁路平车。'),
        ('rail', '准宽轨换装', '对比准轨与宽轨平车之间的集装箱换装过程。'),
        ('gauge', '轨距对比', '从上方观察两侧钢轨内缘间距，比较 1435 mm 与 1520 mm 轨距。'),
    )
    return Vehicle(
        slug=slug, name=f'{slug.upper()} {name}', kind=kind, summary=summary, specs=specs,
        reach=number, module='vehicles/reach.js', controls='vehicles/reach-controls.html',
        views=tuple((key, label, caption, f'vehicles/{slug}/{key}.webp') for key, label, caption in views),
        notes=('模型提供 20GP、40GP 和 40HQ 三种箱型。箱重包含集装箱自重及货物重量。',
               '载荷曲线、重心及桥荷为教学示例。请以实际设备的载荷表和现场作业方案为准。'),
    )


def gantry_crane(number, name, summary):
    slug = f'rmg{number:02d}'
    tandem = number in (9, 12)
    first = '六机同屏' if number == 7 else '口岸全景' if number == 12 else '作业全景' if number >= 8 else '总览'
    views = [
        ('all', first, summary),
        ('top', '俯视', '从上方观察走行轨道、主梁和吊具的相对位置。'),
        ('follow', 'A 机跟随' if tandem else '跟随', '跟随 A 机转运箱，观察后续公路转运与堆场落箱。' if number == 12
         else '跟随吊具观察锁箱、起升、横移和落箱。'),
    ]
    if tandem:
        views.append(('second', 'B 机跟随', '切换到 B 机，跟随吊具并查看该机的载荷和轮压。'))
    views.extend((
        ('trolley', '起升小车', '查看卷筒、钢丝绳和小车沿主梁的横移。'),
        ('lock', '旋锁特写', '观察锁头与集装箱角件的配合，拖动进度查看旋锁角度。'),
        ('wheels', '走行轮组', '查看大车支腿下方的走行台车、车轮和轨道。'),
        ('explode', '结构分解', '分开支腿、主梁、起升小车和吊具，观察各机构的连接。'),
        ('glass', '设备透视', '透过主梁与支腿查看吊具和箱体的位置。'),
    ))
    if number not in (7, 10, 11):
        views.append(('gauge', '轨距对比', '观察准轨与宽轨的钢轨内缘间距，模型中两者相差 85 mm。'))
    if number == 5:
        views.append(('hall', '库房围护', '查看换装库的墙面和屋面，切换围护显隐可观察库内作业。'))
    if number in (10, 12):
        views.append(('truck', '骨架车', '跟随公路骨架车，观察车架锁位和集装箱交接。'))
    if number == 12:
        views.append(('reach', '正面吊', '在正面吊视角下选择接箱、起升或落箱步骤，查看堆场作业。'))

    configs = (
        ('20 m', '标准双梁', '跨内换装'), ('18 m', '单侧悬臂', '向外伸出 6 m'),
        ('18 m', '双侧悬臂', '各伸出 6 m'), ('32 m', '大跨度', '4 条股道'),
        ('22 m', '室内库', '围护显隐'), ('22 m', '自动化', '传感器布置'),
        ('18–32 m', '6 款设备', '同屏对比'), ('20 m', '单机换装', '3 节平车'),
        ('32 m', '双机协同', '6 节平车'), ('18 m', '公铁换装', '骨架车与平车'),
        ('22 m', '堆场作业', '1–5 层'), ('32 m', '口岸沙盘', '铁路、公路与堆场'),
    )
    span, design, feature = configs[number - 1]
    return Vehicle(
        slug=slug, name=f'{slug.upper()} {name}', gantry=number, summary=summary,
        kind='铁路口岸 · 数字沙盘' if number == 12 else '集装箱换装 · 轨道式龙门吊',
        module='vehicles/gantry.js', controls='vehicles/gantry-controls.html',
        specs=(('模型跨度', span), ('场景配置', design), ('演示重点', feature),
               ('可选箱型', '20GP / 40GP / 40HQ'), ('初始箱重', '22 t'), ('示例额定载荷', '41 t')),
        views=tuple((key, label, caption, f'vehicles/{slug}/{key}.webp') for key, label, caption in views),
        notes=('防摆效果按阻尼响应模拟。轮压按静态支承载荷估算，未考虑动态冲击和风载。',),
    )


def fixed_flatbed(length, lines, summary, *, paired=False):
    long_deck = length == 17
    length_mm = 16500 if long_deck else 13600
    axles = lines * (2 if paired else 1)
    # Compare paired layouts at the same sample weight. Keep the supplied
    # presets for the existing through-axle models. Neither is a rating.
    loaded, half = (24, 12) if paired else {5: (35, 18), 6: (42, 21), 7: (49, 24), 8: (56, 28)}[lines]
    config = Flatbed(length_mm, lines, axles, loaded, half, 112 if axles == 8 else 100)
    slug = f'flat-{"17" if long_deck else "136"}-{lines}' + (f'-{axles}' if paired else '')
    effective = f'{length_mm / 1000:g}'
    tires = axles * 4
    layout = ('每排左右各有一根短轴，两个编号为一组。' if paired else '每排一根车轴。')
    views = (
        ('hero', '整车', f'查看 6×4 牵引车与{length}米平板挂车的连接，切换装载、半载或空载示例。'),
        ('side', '正侧', f'沿车身观察 {effective} 米有效货台和挂车下方的 {lines} 排轮组。'
         + ('从侧面看，左右短轴重叠。切换到“数线数轴”可看清两侧。' if paired else '')),
        ('top', '俯视', '从上方观察木铺板、两侧绑扎点和钢卷的相对位置。'),
        ('axles', '数线数轴', f'从车头往车尾数，挂车共 {lines} 排，{layout}每轴两端各有两条轮胎，合计 {tires} 条。'),
    )
    if paired:
        views += (('pairDetail', '一线双轴', '单独查看第一排。拖动滑块分开左右轮组，每侧一根短轴，轴的两端各装双胎。'),)
    views += (
        ('neckDetail', '牵引连接', '观察挂车前部车架、牵引销与牵引车鞍座的连接。'),
        ('deckDetail', '裸板货台', '移开货物，查看木铺板、边梁、插桩孔和绑扎环。'),
        ('bogieDetail', '悬挂', '隐藏近侧轮胎，观察挂车车轴与悬挂、纵梁之间的连接。'),
        ('rampDetail', '液压爬梯', '拖动滑块，查看挂车尾部双爬梯和液压缸的联动。'),
        ('frontDetail', '车头', '切换标准、平头、长头和高顶驾驶室，观察不同的车头轮廓。'),
        ('treadDetail', '轮胎', '近看挂车一侧的双胎、轮辋、胎面和轮毂紧固件。'),
        ('bottomDetail', '底盘', '从下方观察挂车纵梁、横梁与各排轮组的相对位置。'),
        ('cargo', '钢卷装载', '观察钢卷、垫木和绑带。切换载荷查看每轴、每胎的均摊货重。'),
    )
    return Vehicle(
        slug=slug, name=f'{length}米平板 {lines}线{axles}轴',
        kind='普通平板车 · 一线双轴' if paired else '普通平板车 · 固定货台',
        summary=summary, flatbed=config, module='vehicles/flatbed.js', controls='vehicles/flatbed-controls.html',
        specs=(('有效长度', f'{effective} m'), ('挂车车轴', f'{axles} 轴'), ('挂车轮胎', f'{tires} 条'),
               ('挂车轴线', f'{lines} 线'), ('牵引车', '6×4'), ('装载示例', f'{loaded} t')),
        views=tuple((key, label, caption, f'vehicles/{slug}/{key}.webp') for key, label, caption in views),
        notes=(('“17米”是车型名称，所附车型资料标注的货台有效长度为 16.5 米。' if long_deck
                else '货台有效长度为 13.6 米。') + '轴数和轮胎数仅统计挂车。',
               *((f'每线两根短轴，{lines} 线共 {axles} 轴。按每轴 4 条轮胎绘制，挂车共 {tires} 条轮胎。'
                  '三款双轴平板均用 24 吨货物演示，便于在相同货重下比较。',) if paired else ()),
               '载荷示例仅将货重按挂车轴数和轮胎数均摊，未计自重、鞍座分担和重心偏移。实际轴荷与装运条件需单独核算。'),
    )


MODELS = (
    fixed_flatbed(13.6, 5, '五排轮组，每排左右各一根短轴，共 40 条挂车轮胎。切换俯视图可辨认五线十轴的横向布局。', paired=True),
    fixed_flatbed(13.6, 6, '六线十二轴平板，六排轮组共 48 条挂车轮胎。展开第一排轮组，查看两根短轴与两端双胎的连接。', paired=True),
    fixed_flatbed(13.6, 7, '七排轮组共十四根短轴、56 条挂车轮胎。对照正侧与底盘视角，查看两侧悬挂和货台纵梁的相对位置。', paired=True),
    fixed_flatbed(13.6, 5, '13.6 米裸板货台配五排双胎轮组，用钢卷示例查看货台、绑扎点和悬挂布置。'),
    fixed_flatbed(13.6, 6, '在 13.6 米货台下布置六根车轴。切换俯视与底盘视角，查看横梁和轮组的位置。'),
    fixed_flatbed(13.6, 7, '七排轮组布置在 13.6 米平板下方，适合对比同长度不同轴数的货重均摊。'),
    fixed_flatbed(17, 5, '五线五轴长平板，有效货台长 16.5 米。侧视可见前部连接段与后部轮组之间的空间。'),
    fixed_flatbed(17, 6, '六轴长平板配 16.5 米有效货台，查看长货台上的铺板分段、边梁和绑扎点。'),
    fixed_flatbed(17, 7, '从底盘观察七排车轴和悬挂与 16.5 米货台的连接，切换装载示例查看每轴均摊货重。'),
    fixed_flatbed(17, 8, '八排轮组共 32 条挂车轮胎，货台有效长度 16.5 米。拆解视角可逐排核对轴线。'),
    gantry_crane(1, '标准双梁轨道式龙门吊', '观察大车沿轨道走行、小车沿双梁横移，以及吊具锁箱与起升的配合。'),
    gantry_crane(2, '单悬臂式龙门吊', '跟随集装箱从跨内移到单侧悬臂下方，观察小车越过支腿后的轮压变化。'),
    gantry_crane(3, '双悬臂式龙门吊', '查看吊具在两侧悬臂之间转运箱体，比较主梁两端的支承载荷。'),
    gantry_crane(4, '大跨度多股道龙门吊', '从俯视角查看四条股道，观察大跨度主梁下的跨线换装。'),
    gantry_crane(5, '室内铁路换装库', '切换库房围护，观察龙门吊与室内钢结构、准轨和宽轨线路的相对位置。'),
    gantry_crane(6, '自动化智能龙门吊', '查看自动化机型的传感器布置、起升小车和吊具，比较防摆开关前后的横摆量。'),
    gantry_crane(7, '龙门吊六机同屏对比', '同屏比较六种龙门吊配置的跨度、悬臂和场地布局，选择单机查看机构与载荷。'),
    gantry_crane(8, '准轨宽轨集装箱换装', '按三组查看集装箱从 1435 mm 准轨平车换装至 1520 mm 宽轨平车的过程。'),
    gantry_crane(9, '双龙门吊整列协同换装', '两台龙门吊分区处理六节平车，分别跟随 A 机与 B 机观察整列换装。'),
    gantry_crane(10, '公路骨架车与铁路换装', '跟随骨架车进场，观察龙门吊将集装箱从公路车架转移到宽轨铁路平车。'),
    gantry_crane(11, '集装箱堆场多层堆垛', '选择一至五层堆垛目标，比较吊具的起升高度和落箱位置。'),
    gantry_crane(12, '中亚铁路口岸数字沙盘', '在虚拟口岸查看双机协同、准宽轨换装、骨架车接驳和正面吊堆垛。'),
    reach_stacker(1, '标准重箱正面吊', '查看重箱吊具与箱角的连接，调整臂长和仰角，观察重心与前后桥受力的变化。',
                  wheelbase='6.4 m', mass='70 t', loads='45 / 31 / 16 t'),
    reach_stacker(2, '空箱正面吊', '从 20 尺空箱示例出发，查看轻型设备的吊具伸缩、起升和多层堆垛。',
                  wheelbase='5 m', mass='39 t', loads='10 / 7 / 4 t'),
    reach_stacker(3, '铁路专用正面吊', '查看铁路专用机型的支腿和伸缩臂，跟随吊具完成公路与铁路之间的换装。',
                  wheelbase='7.5 m', mass='82 t', loads='45 / 41 / 31 t'),
    reach_stacker(4, '长轴距重型正面吊', '查看加长底盘、配重和支腿布局，比较不同工作半径下的载荷示例。',
                  wheelbase='8 m', mass='91 t', loads='45 / 43 / 37 t'),
    reach_stacker(5, '纯电动正面吊', '分解查看电动机型的动力舱和臂架，通过旋锁特写观察锁箱动作。',
                  wheelbase='6.5 m', mass='76 t', loads='45 / 31 / 16 t'),
    reach_stacker(6, '多功能正面吊', '展开辅助抓臂、切换吊具长度，观察多功能吊具与支腿的动作。',
                  wheelbase='7.25 m', mass='80 t', loads='45 / 37 / 22 t'),
    reach_stacker(7, '正面吊六机同屏对比', '按同一比例比较六款正面吊的车身、轴距和臂架，选择单机查看示例载荷曲线。'),
    reach_stacker(8, '公路骨架车换装', '观察两辆骨架车的对位与交接，逐步查看重箱正面吊锁箱、起升、移箱和落位。'),
    reach_stacker(9, '公路铁路换装', '跟随铁路专用正面吊，将集装箱从公路骨架车转移至准轨铁路平车。'),
    reach_stacker(10, '准轨宽轨换装', '查看集装箱从 1435 mm 准轨平车换装至 1520 mm 宽轨平车的过程，俯视比较轨距。'),
    container_chassis('cx01', 'CX01 20尺短骨架车', 'short',
                      '短轴距双轴挂车承载单只 20 尺箱。切换普箱和高箱，查看整车高度与锁位。',
                      plan='20GP', floor='1.31 m', total='32.63 t', options='20GP、20HQ'),
    container_chassis('cx02', 'CX02 40尺标准骨架车', 'standard',
                      '三轴骨架搭载单只 40 尺箱。观察四角旋锁、箱门及口岸换装过程。',
                      plan='40GP', floor='1.34 m', total='35.91 t', options='40GP、40HQ'),
    container_chassis('cx03', 'CX03 多功能骨架车', 'multi',
                      '切换单 20 尺、双 20 尺与单 40 尺方案，比较锁位与前后箱配重对轴荷的影响。',
                      plan='双 20GP', floor='1.34 m', total='36.88 t', options='20GP 居中、靠后、双箱及 40GP、40HQ'),
    container_chassis('cx04', 'CX04 伸缩式骨架车', 'telescopic',
                      '观察纵梁伸缩与锁位移动，比较不同箱长下的车身长度和转弯轨迹。',
                      plan='45HQ', floor='1.335 m', total='37.95 t', options='20GP、20HQ、双 20GP、40GP、40HQ、45HQ'),
    container_chassis('cx05', 'CX05 鹅颈低底盘骨架车', 'gooseneck',
                      '从箱底观察鹅颈槽与前部纵梁的配合，比较高箱承载面和整车高度。',
                      plan='40HQ', floor='1.08 m', total='36.51 t', options='40GP、40HQ、45HQ'),
    container_chassis('cx06', 'CX06 液压侧吊骨架车', 'sidelifter',
                      '通过侧面和端面观察液压机构、支腿及吊臂，演示场地侧吊与公铁换装。',
                      plan='40GP', floor='1.432 m', total='40.03 t', options='20GP、40GP、40HQ'),
    container_chassis('cx07', 'CX07 骨架车六车同屏对比', 'compare',
                      '按同一比例对比六款骨架车，点选单车可查看锁位、箱型和轴荷分布。'),
    container_chassis('cx08', 'CX08 四种装载方式对比', 'loads',
                      '用同一款多功能骨架车对比 20 尺居中、20 尺靠后、双 20 尺及单 40 尺时的鞍座载荷与挂车轴荷。'),
    trailer_stack('db01', 'DB01 双层叠板车', 'double',
                  '一辆挂车作为行驶底层，上方叠放另一辆挂车。可观察支撑位置和层间余量。',
                  count=2, height='4.04 m', total='22.60 t'),
    trailer_stack('db02', 'DB02 三层叠板车', 'triple',
                  '底层挂车承载两辆挂车。调节层间余量，观察整车高度及净空变化。',
                  count=3, height='4.08 m', total='29.40 t'),
    trailer_stack('db03', 'DB03 四层叠板车', 'quad',
                  '四辆挂车同向叠放，可逐层展开，查看轮组、车架及层间支撑。',
                  count=4, height='5.48 m', total='36.20 t'),
    trailer_stack('db04', 'DB04 正反交错式叠板车', 'alternating',
                  '第二层和第四层反向布置。切换挂车朝向，比较鞍座载荷与轴荷分布。',
                  count=4, height='5.48 m', total='36.20 t'),
    trailer_stack('db05', 'DB05 拆轮式叠板车', 'stripped',
                  '底层保留行驶轮组，上方四辆挂车拆除轮胎。可逐层恢复轮胎，对照顶高与总重变化。',
                  count=5, height='5.98 m', total='39.16 t'),
    trailer_stack('db06', 'DB06 低平板承载式叠板车', 'lowbed',
                  '独立低平板承载三辆出口挂车。切换弯道视图，观察长轴距下的轮迹与车尾扫掠。',
                  count=3, height='4.91 m', total='38.90 t'),
    trailer_stack('db07', 'DB07 叠板车六车同屏对比', 'compare',
                  '按相同比例对比六种叠装方案。选中单车调整层数、朝向或拆轮状态，再回到同屏查看高度差。'),
    car_carrier('jy01', 'JY01 单层平板轿运车', 'flat',
                '单层平台承托商品车。展开尾梯，观察车辆逐辆驶入、就位和绑带固定的过程。',
                length=14.85, spaces=3),
    car_carrier('jy02', 'JY02 双层半挂轿运车', 'semi',
                '整段上层平台通过液压机构升降。观察上层装车、平台举升和下层装车的先后顺序。',
                length=14.90, spaces=6),
    car_carrier('jy03', 'JY03 中置轴双层轿运车', 'central',
                '主车和中置轴挂车各有 9.87 米承载平台。可分别调节上层平台，查看装卸衔接与转弯轨迹。',
                length=19.74, spaces=8, sections=2),
    car_carrier('jy04', 'JY04 欧式多段液压轿运车', 'european',
                '主车与挂车均采用分段液压平台。选择其中一段调节高度和倾角，观察相邻车位的错层布置。',
                length=20.24, spaces=8, sections=4),
    car_carrier('jy05', 'JY05 全封闭厢式轿运车', 'enclosed',
                '封闭厢体内设双层平台。开启透视查看内部车位、尾门及上下层装卸顺序。',
                length=14.70, spaces=6),
    car_carrier('jy06', 'JY06 加长双层轿运车', 'extended',
                '加长平台配合分段举升机构。切换商品车类型，比较车位数量、示例轴荷和转弯内轮差。',
                length=24.84, spaces=10, sections=5),
    car_carrier('jy07', 'JY07 六车同屏对比', 'compare',
                '按同一比例对比六款轿运车。切换轿车、SUV 或 MPV，比较车位与装卸过程，也可点选单车查看细节。'),
    curtain_vehicle('dt01', 'DT01 标准大通道篷布车', 'standard',
                    '16 米单厢加长侧帘半挂车。调节内长，查看单层托盘排布和滑顶、侧帘的开启方式。',
                    (('初始内长', '16 m'), ('几何容积', '112 m³'), ('单层欧标托位', '39 位'),
                     ('内宽', '2.50 m'), ('内高', '2.80 m'), ('示例净载上限', '24 t'))),
    curtain_vehicle('dt02', 'DT02 加长高容积大通道', 'extended',
                    '低底盘、高货厢的侧帘半挂车。以 17.5 米假设配置演示轻泡货装载，比较体积与重量利用率。',
                    (('初始内长', '17.5 m'), ('几何容积', '131.25 m³'), ('单层欧标托位', '42 位'),
                     ('内宽', '2.50 m'), ('内高', '3.00 m'), ('示例净载上限', '23 t'))),
    curtain_vehicle('dt03', 'DT03 五轴重载大通道', 'heavy',
                    '五轴指挂车本身，另配三轴牵引车。切换重货和轻泡货，比较净载与货位对装载件数的影响。',
                    (('初始内长', '13.5 m'), ('几何容积', '94.5 m³'), ('单层欧标托位', '33 位'),
                     ('内宽', '2.50 m'), ('内高', '2.80 m'), ('示例净载上限', '35 t'))),
    curtain_vehicle('dt04', 'DT04 二节子篷布车', 'tandem',
                    '主车货厢与中置轴挂车通过牵引杆连接。两厢可分别调整内长和开合状态，查看各自的托盘排布。',
                    (('货厢数量', '2 段'), ('合计容积', '123.43 m³'), ('单层欧标托位', '39 位'),
                     ('主车内长', '7.70 m'), ('挂车内长', '8.80 m'), ('合计示例净载上限', '23 t'))),
    curtain_vehicle('dt05', 'DT05 四车同屏对比', 'compare',
                    '按同一比例对比普通篷布车、MEGA、大通道和二节子。同步装载同类货物，比较可装件数和转弯内轮差。',
                    (('同屏车型', '4 款'), ('货物类型', '5 种'), ('模拟转弯', '90°'),
                     ('普通篷布车内长', '13.60 m'), ('MEGA 内长', '13.62 m'), ('大通道内长', '16.00 m'))),
    splice_vehicle('pj01', 'PJ01 标准纵向拼接板',
                   '两块三线模块纵向串接，承托电力变压器。可分步查看耳板对齐、锁销就位与油管连接。',
                   SpliceConfig('inline', '电力变压器', 98, (3, 3), 1, 0, 10, 25)),
    splice_vehicle('pj02', 'PJ02 横向并列拼接板',
                   '两列模块并排承托大型发电机。调整列间距，观察并板连接件和横向重心偏移对各列载荷的影响。',
                   SpliceConfig('twin', '大型发电机', 142, (3, 3), 2, 0, 10, 38)),
    splice_vehicle('pj03', 'PJ03 中间加长梁式拼接板',
                   '前后四线模块之间接入 17 米加长梁，承托卧式化工反应器。可演示中间梁吊入和端部连接。',
                   SpliceConfig('span', '化工反应器', 124, (4, 4), 1, 1, 17, 43)),
    splice_vehicle('pj04', 'PJ04 凹心式拼接板',
                   '三线与四线模块之间设置下沉货台，用于展示工业压力机装载。调整下沉量，比较承载面和货顶高度。',
                   SpliceConfig('well', '工业压力机', 115, (3, 4), 1, 2, 9, 55)),
    splice_vehicle('pj05', 'PJ05 框架式拼接板',
                   '双纵梁与可调横梁组成开放框架，承托卧式容器。拖动横梁间距滑块观察支承位置的变化。',
                   SpliceConfig('frame', '卧式容器', 136, (4, 4), 1, 3, 15, 115)),
    splice_vehicle('pj06', 'PJ06 纵横多模块拼接板',
                   '每列三块四线模块纵向拼接，再将两列横向并板，承托石化工艺模块。可对比液压分组和各线载荷。',
                   SpliceConfig('matrix', '石化工艺模块', 238, (4, 4, 4), 2, 0, 16, 38)),
    dolly_vehicle('dp01', 'DP01 普通牵引式炮车',
                  '长钢管由牵引车后部的回转鞍座和三轴后炮车共同支承。切换过弯视角，观察后车随行轨迹。',
                  '6×4 牵引车＋三轴后炮车', DollyConfig('towed', '长钢管', 30, 24, 1.2, 4)),
    dolly_vehicle('dp02', 'DP02 自行式运梁炮车',
                  '前后动力车组通过双转盘承托预制 T 梁。查看双点吊装、落座及两端支点的载荷变化。',
                  '前后自行式动力车组', DollyConfig('beam', '预制 T 梁', 40, 83, 2.2, 2.3)),
    dolly_vehicle('dp03', 'DP03 重型液压轴线炮车',
                  '两组液压模块分担钢箱梁载荷。前后各可选三至六线，切换后可对比每线静载增量。',
                  '前后各 3–6 线', DollyConfig('heavy', '钢箱梁', 42, 128, 4, 4)),
    dolly_vehicle('dp04', 'DP04 伸缩拉杆式炮车',
                  '六节套筒式拉杆连接前后车组。空载时观察拉杆伸缩与锁销动作，装载后查看钢桁架的支点位置。',
                  '六节套筒式拉杆', DollyConfig('pole', '钢桁架', 34, 42, 1.2, 5)),
    dolly_vehicle('dp05', 'DP05 遥控转向式后炮车',
                  '长筒形设备通过模拟发卡弯。对比被动随行、遥控转向和前后协同三种方式的轨迹与水平净距。',
                  '8×4 牵引车＋液压转向后车', DollyConfig('remote', '长筒形设备', 50, 102, 4, 6)),
    axle_vehicle('ax01', 'AX01 固定式轴线半挂车',
                 '固定鹅颈连接整体式货台。切换轴线数量，对比不同规格半挂车的轮组布局与鞍座受力。',
                 design='fixed', lines=4, mass=72),
    axle_vehicle('ax02', 'AX02 液压鹅颈式轴线车',
                 '铰接式鹅颈两侧装有液压缸。升降货台，观察鹅颈角度和油缸行程如何变化。',
                 design='hydraulic', lines=6, mass=90),
    axle_vehicle('ax03', 'AX03 液压模块组合式轴线车',
                 '前后模块通过插销纵向拼接。切换单列和双列，查看前车牵引、后车通过刚性推杆助推的结构。',
                 design='modular', lines=10, mass=128),
    axle_vehicle('ax04', 'AX04 横向并板式轴线车',
                 '两列模块并排承托变压器。从俯视角度查看模块横向靠拢、连接梁就位和两列轴荷分布。',
                 design='twin', lines=6, mass=142),
    axle_vehicle('ax05', 'AX05 桥式轴线运输车',
                 '前后轴组支承两侧承载桥，变压器位于下沉梁上。调节桥底净空，观察货顶离地高度变化。',
                 design='bridge', lines=12, mass=166),
    axle_vehicle('ax06', 'AX06 自行式液压模块运输车',
                 'SPMT 由车载动力模块驱动。切换直行、横移、斜行和原地回转，观察各轮组独立转向。',
                 design='spmt', lines=6, mass=108),
    nacelle_trailer('n01', 'N01 重型低平板机舱运输车',
                    '鹅颈连接牵引鞍座，后部六线承托货台。移动机舱重心，比较鞍座与后轴组的静载增量。',
                    design='heavy', axes='六线十二轴', deck='1.10 m', mass='76 t'),
    nacelle_trailer('n02', 'N02 凹心式超低板机舱运输车',
                    '机舱坐落在前二线和后四线之间的下沉货台上。调节台面高度，观察货顶离地高度变化。',
                    design='recessed', axes='前二线＋后四线', deck='0.45 m', mass='64 t'),
    nacelle_trailer('n03', 'N03 液压模块式机舱运输车',
                    '十线液压模块由前后两辆牵引车配合。切换跟车与全景视角，观察上坡时推杆和悬挂的变化。',
                    design='modular', axes='十线二十轴', deck='1.20 m', mass='105 t'),
    blade_trailer('b01', 'B01 多级抽拉式叶片板', '五级抽拉',
                  '查看五级主梁如何展开，切换叶片长度，观察叶根法兰与后支座的位置变化。', design='extend'),
    blade_trailer('b02', 'B02 前后分体式叶片运输车', '双转盘协同转向',
                  '前后三轴模块分别承托叶片。切换跟车和全景视角，观察前车入弯、后车跟随与出弯回正。', design='split'),
    blade_trailer('b03', 'B03 液压举升式叶片运输车', '山区转运',
                  '调节举升角度、水平回转和轴向旋转，观察叶尖在松树段与岩体段的轨迹变化。', design='lift'),
    tower_trailer('t01', 'T01 抽拉式塔筒板', '高位鞍座',
                  '查看锥形塔筒吊装到前后高位鞍座的过程，调节筒长观察三级抽拉主梁联动。',
                  design='flat', stroke=4.8, tube_range='12.6–27 m', dimension='挂车长度', limits='13.60–28.00 m'),
    tower_trailer('t02', 'T02 凹心式塔筒板', '低位鞍座',
                  '查看塔筒落入鹅颈和后轴组之间的凹心段，比较台面高度与筒径对筒顶高度的影响。',
                  design='deep', stroke=3.4, tube_range='9–19.2 m', dimension='凹心段长度', limits='9.60–19.80 m'),
    tower_trailer('t03', 'T03 法兰夹持式塔筒运输车', '液压法兰适配器',
                  '调节前后独立模块间距，观察夹爪对接塔筒两端法兰的过程及筒底净高变化。',
                  design='adapter', stroke=0, tube_range='12–26 m', dimension='目标端距', limits='12.00–26.00 m'),
    lowbed_trailer('rgn', 'RGN 可拆卸鹅颈超低板', '固定货台',
                   '分步查看货台下降、鹅颈解锁、挖掘机前装和重新连接的过程。',
                   stages=0, deck_mm=400, axles=3, tractor='6×4'),
    lowbed_trailer('ext', 'EXT 抽拉式超低板', '单级抽拉',
                   '将凹心货台从 9.60 米展开至 13.20 米，观察主梁套接、锁销和四轴转向。',
                   stages=1, deck_mm=350, axles=4, tractor='6×4'),
    lowbed_trailer('mod', 'MOD 重载模块式超低板', '双级抽拉',
                   '查看双级抽拉主梁、六轴线独立轮架和 8×4 牵引车，对比同一设备装在不同货台上的高度。',
                   stages=2, deck_mm=450, axles=6, tractor='8×4'),
    telescopic_trailer('flat', 'FLAT 可伸缩普通平板半挂车', '直通平板',
                       '沿车长方向展开单级平板，查看伸缩主梁与锁止销，模拟装载钢梁或钢管。',
                       stages=1, stroke=7, length=14.6, axles=3),
    telescopic_trailer('wind', 'WIND 多级伸缩风叶运输车', '风电叶片运输',
                       '观察四级主梁依次伸出，查看 58 米风叶的叶根法兰、托架与后支座。',
                       stages=4, stroke=10, length=18, axles=5),
    telescopic_trailer('low', 'LOW 抽拉式低平板半挂车', '鹅颈低货台',
                       '查看鹅颈与低货台的连接，演示两级主梁抽拉、活动横托移动和液压双爬梯收放。',
                       stages=2, stroke=7, length=14.6, axles=4),
    freight_trailer('thermo', 'THERMO 保温厢式车', '隔热保温半挂车',
                    '查看外蒙皮、隔热芯材与内衬的分层结构，了解没有主动制冷机组的保温货厢。', 270),
    freight_trailer('reefer', 'REEFER 冷藏半挂车', '主动制冷半挂车',
                    '查看制冷外机、厢内蒸发器和保温夹层。启动冷气循环，比较后门开合时的送风和回风路径。', 270, pallet_cm=101),
    freight_trailer('steel', 'STEEL 钢制厢式车', '钢制硬厢半挂车',
                    '从分解视图查看钢板、铆钉和加强骨架，再从侧面观察托盘排列。固定式车厢从尾部双开门装卸。', 270),
    freight_trailer('box', 'BOX 标准厢式车', '标准硬厢半挂车',
                    '固定侧壁和顶板围成封闭货厢，货物从后门装卸。可透视厢壁，观察托盘排列与选装液压尾板升降。', 270),
    freight_trailer('curtain', 'CURTAIN 标准侧帘车', '标准侧帘半挂车',
                    '拉开侧帘可从侧面装卸，滑顶和后门也能独立打开。可逐排查看欧标托盘从车厢前端向后排布。', 270),
    freight_trailer('mega-box', 'MEGA BOX 高容积厢式车', '高容积硬厢半挂车',
                    '较低的货台为封闭货厢留出更多高度。与标准厢式车相比，模型内高增加 25 厘米，单层托盘位相同。', 295),
    Vehicle(
        slug='mega-curtainsider',
        body='mega', height_cm=300,
        name='MEGA 侧帘车',
        kind='中欧卡航 · 高容积侧帘半挂车',
        summary='由 4×2 低底盘牵引车和三轴挂车组成。侧帘、后门和滑顶可分别打开，方便从侧面、尾部和顶部观察装卸空间。',
        module='vehicles/semitrailer.js',
        controls='vehicles/semitrailer-controls.html',
        specs=(('货厢内长', '13.62 m'), ('模型内宽', '2.48 m'), ('单层欧标托盘', '33 托'),
               ('常见内高', '2.95–3.00 m'), ('挂车自重', '7.2–8.0 t'), ('参考载重', '22–24 t')),
        views=(
            ('hero', '整车', '低位鞍座与三轴挂车相连。打开侧帘，可以看到货厢的侧向装卸空间。', 'vehicles/mega/hero.webp'),
            ('side', '侧面', '侧帘可收至挂车前端，便于从侧面装卸。立柱及固定装置做了简化。', 'vehicles/mega/side.webp'),
            ('rear', '后门', '从尾部观察对开门、锁杆与铰链。实际装卸还需核对门框净开口。', 'vehicles/mega/rear.webp'),
            ('load', '托盘俯视', '每层沿车长排 11 列、车宽排 3 排。33 个欧标托盘的净占地为 13.20 × 2.40 米。', 'vehicles/mega/load.webp'),
            ('internal', '货厢', '从斜上方查看货厢内部。双层示意中，每托连货高约 1.34 米。', 'vehicles/mega/internal.webp'),
            ('front', '车头', '从驾驶室前方观察 4×2 牵引车与低位鞍座的布置。', 'vehicles/mega/front.webp'),
            ('wheel', '轮组', '三轴轮组采用小直径轮胎和空气悬挂，以降低货台高度。', 'vehicles/mega/wheel.webp'),
            ('chassis', '底盘', '从车底查看驱动桥、挂车三轴、空气弹簧、支腿和车架横梁。', 'vehicles/mega/chassis.webp'),
        ),
        notes=(
            '常见内宽为 2.46–2.48 米。模型以 13.62 × 2.48 米为底面，几何容积按底面积乘内高计算，实际可用空间受结构和装载方式影响。',
            '单层可排 33 个 1.20 × 0.80 米的欧标托盘。66 托仅为双层排布示意，需另核货高、堆码承压、重量与固定条件。',
            '模型参数表按车组总重 40 吨估算参考载重。地板面载荷参考值约 5 吨/平方米，不能直接换算为局部轮压或整车许可载荷。',
        ),
    ),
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


ENTRIES = tuple(map(entry, MODELS))
SECTIONS = catalogue_sections(ENTRIES)


def mega_guide(vehicle):
    questions = (
        ('MEGA 侧帘车为什么能多装约 10 方？',
         '低位鞍座、低底盘和小直径车轮为货厢让出高度。本站两款模型的底面均为 13.62 × 2.48 米，'
         '内高从 2.70 米增加到 3.00 米，几何容积增加约 10.13 立方米。单层欧标托盘位仍为 33 个。'),
        ('模型能排 66 托，实际就能装 66 托吗？',
         '还要算重量。例如每托连货 380 千克，66 托合计 25.08 吨，已经超过本站模型 22–24 吨的参考载重。'
         '即使高度有余量，也要按实车核载、逐轴受力和沿线限制重新核算。'),
        ('货物连包装高 2.92 米，能从 3 米内高的车尾装入吗？',
         '仅看内高无法判断。以 DSV 公布的一款 MEGA 为例，内高 2.94 米，后门净高 2.90 米，'
         '侧开口高 2.87 米。2.92 米高的货物竖直通过这两个开口都差几厘米。订车前请取得实车开口实测值和装卸方案。'),
        ('中欧卡航途中换车，怎样保留双层装载方案？',
         '请各段承运人逐车确认最低内高、装卸开口、托盘含货高度、单托毛重及允许堆码层数。'
         '若换装后的车辆只能装一层，应提前核算拆垛、临时堆存和增加车辆的费用。'),
    )
    return {
        'title': 'MEGA 侧帘车 3D 模型｜与标准侧帘车的七项对比及双层装载试算',
        'description': '查看中欧卡航 MEGA 侧帘车 3D 模型，对比标准侧帘车的内高、容积、轮胎、托盘箱和载重。'
                       '按单托含货高度试算双层余量，了解后门及侧向装载限制。',
        'keywords': 'MEGA侧帘车,标准侧帘车,中欧卡航,高容积半挂车,低底盘,低扁平比轮胎,欧标托盘,双层装载,3D车型',
        'mega_questions': questions,
        'mega_schema': schema_json({
            '@context': 'https://schema.org', '@type': 'FAQPage',
            'url': absolute(vehicle.get_absolute_url()) + '#mega-faq', 'inLanguage': 'zh-CN',
            'mainEntity': [{'@type': 'Question', 'name': question,
                            'acceptedAnswer': {'@type': 'Answer', 'text': answer}}
                           for question, answer in questions],
        }),
    }


def catalogue(request, slug=None):
    index = reverse('vehicles-3d')
    crumbs = [('首页', reverse('home')), ('资源库', reverse('resources')), ('3D车型', index)]
    section = next((s for s, count in SECTIONS if s.slug == slug), None)
    if slug is None or section:
        template = 'vehicles/list.html'
        rows = ENTRIES
        heading = '3D车型与运输设备库'
        description = ('查看中欧卡航、普通平板、大件、风电、车辆和集装箱运输的3D车型，'
                       '按货物、车型和参数查找模型，对比车辆结构，观看正面吊、龙门吊换装演示和铁路口岸数字沙盘。')
        keywords = '卡车三维模型,中欧卡航,平板车,大件运输车型,低平板挂车,风电运输,集装箱,正面吊,龙门吊'
        if section:
            heading = section.title
            description, keywords = section.summary, section.keywords
            crumbs.append((heading, section.get_absolute_url()))
            rows = [row for row in ENTRIES if row['section'] == section.slug]
        models = [row['vehicle'] for row in rows]
        context = {
            'rows': rows, 'models': models, 'sections': SECTIONS, 'section': section, 'total': len(MODELS),
            'heading': heading, 'title': heading + ('｜3D车型与运输设备库' if section else '｜中欧卡航与大件运输'),
            'description': description, 'keywords': '3D车型,' + keywords, 'noindex': bool(request.GET),
            'share_image': absolute(static(models[0].cover)),
            **facets(rows, section, request.GET),
            'schema': schema_json({
                '@context': 'https://schema.org', '@type': 'ItemList', 'name': heading,
                'description': description, 'url': absolute(request.path), 'numberOfItems': len(models),
                'itemListElement': [
                    {'@type': 'ListItem', 'position': i, 'name': v.name, 'url': absolute(v.get_absolute_url())}
                    for i, v in enumerate(models, 1)
                ],
            }),
        }
    else:
        vehicle = next((v for v in MODELS if v.slug == slug), None)
        if not vehicle:
            raise Http404
        section = next(s for s, _ in SECTIONS if s.slug == section_slug(vehicle))
        crumbs.append((section.label, section.get_absolute_url()))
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
        if vehicle.body == 'mega':
            context.update(mega_guide(vehicle))
    return render(request, template, {
        **context, 'breadcrumbs': crumbs, 'breadcrumb_schema': breadcrumb_schema(crumbs),
    })
