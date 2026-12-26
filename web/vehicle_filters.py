"""Search metadata derived from the same records as the interactive 3D scenes."""
import re
from collections import Counter
from dataclasses import dataclass

from django.urls import reverse


@dataclass(frozen=True)
class Section:
    slug: str
    label: str
    title: str
    summary: str
    keywords: str

    def get_absolute_url(self):
        return reverse('vehicle-3d', args=[self.slug])


SECTIONS = (
    Section('road-freight', '中欧卡航', '中欧卡航车型',
            '查看大通道、二节子、侧帘和厢式半挂车，对比货厢内高、容积及侧面、顶部和后门装卸方式。',
            '大通道,二节子,MEGA侧帘车,厢式车,冷藏车,保温车'),
    Section('flatbed', '普通平板', '普通平板车',
            '比较固定货台和伸缩平板的长度、轮组与装载方式。17米是车型名称，该系列示例的有效货台长度为16.5米。',
            '13.6米平板,17米平板,伸缩平板,挂车轴数,一线双轴,五线十轴,六线十二轴,七线十四轴,钢卷装载'),
    Section('heavy-haul', '大件运输', '大件运输车辆',
            '查看低平板、超低板、轴线车、炮车和拼接板的结构。轴线按模型初始布局标注，轴线数和车轴数分别统计。',
            '大件运输,低平板,超低板,轴线车,炮车,拼接板,SPMT'),
    Section('wind-power', '风电运输', '风电运输车辆',
            '按叶片、塔筒或机舱选择运输车辆，观察抽拉、举升、分体支承和法兰夹持等结构。',
            '风电大件,风叶运输车,塔筒运输车,机舱运输车'),
    Section('car-carriers', '车辆运输', '轿运车与叠板车',
            '查看商品车装载平台和半挂车叠装方案，对比单层、双层轿运车及不同叠放层数的车组。',
            '商品车运输,轿运车,叠板车,半挂车叠装'),
    Section('container', '集装箱运输', '集装箱骨架车',
            '按20尺、40尺或45尺箱型查看骨架车，比较锁位、底盘高度和集装箱装载方式。',
            '集装箱运输,骨架车,侧吊,伸缩骨架车,20GP,40HQ,45HQ'),
    Section('handling', '装卸与换装', '集装箱装卸与换装设备',
            '查看正面吊和轨道式龙门吊，演示公铁换装、准宽轨换装与堆场作业，进入中亚铁路口岸数字沙盘。',
            '正面吊,龙门吊,RMG,集装箱换装,铁路口岸,数字沙盘'),
)

# The site uses both model codes and Chinese names. These are labels for discovery,
# not vehicle approvals or cargo weight limits.
MODES = ('单体模型', '同屏对比', '作业演示', '数字沙盘')
CARGO = ('普通货物', '工程机械', '钢卷钢材', '超长管材', '变压器', '工业设备', '桥梁构件',
         '风电叶片', '风电塔筒', '风电机舱', '商品汽车', '半挂车', '集装箱', '冷链货物')
PARAMETERS = {
    'height': '货厢内高', 'volume': '货厢容积', 'access': '装卸方式',
    'axles': '挂车轴数', 'lines': '初始轴线', 'layout': '车轴布置', 'deck': '货台结构', 'feature': '结构特点',
    'support': '运输结构', 'layers': '装载层数', 'size': '集装箱尺寸', 'operation': '作业场景',
}


def section_slug(v):
    if v.gantry or v.reach:
        return 'handling'
    if v.container:
        return 'container'
    if v.stack or v.carrier:
        return 'car-carriers'
    if v.flatbed or v.slug == 'flat':
        return 'flatbed'
    if v.tower or v.nacelle or v.blade or v.slug == 'wind':
        return 'wind-power'
    if v.body or v.curtain_style:
        return 'road-freight'
    if v.axle or v.dolly or v.splice or v.deck_mm or v.stages:
        return 'heavy-haul'
    return next((s.slug for s in SECTIONS if v.kind.startswith(s.label)), 'other')


def display(v):
    if v.gantry == 12:
        return MODES[3], '进入数字沙盘'
    if v.gantry >= 8 or v.reach >= 8:
        return MODES[2], '查看作业演示' if v.gantry else '查看换装演示'
    if v.gantry == 7 or v.reach == 7:
        return MODES[1], '六机同屏对比'
    if v.container == 'loads':
        return MODES[1], '四种装载方式对比'
    if 'compare' in (v.container, v.stack, v.carrier, v.curtain_style):
        return MODES[1], '四车同屏对比' if v.curtain_style else '六车同屏对比'
    return MODES[0], '查看 3D 模型'


def road_tags(v, specs):
    body = {'tandem': '二节子', 'compare': '篷布车对比'}.get(v.curtain_style, '大通道')
    if v.body:
        body = {'mega': '侧帘车', 'curtain': '侧帘车', 'thermo': '保温车',
                'reefer': '冷藏车'}.get(v.body, '厢式车')
    tags = {
        'style': [body],
        'cargo': ['冷链货物'] if v.body in ('thermo', 'reefer') else ['普通货物'],
        'access': ['后门'] if v.hard_sided else ['后门', '侧帘', '滑顶'],
    }
    height = specs.get('货厢内高') or specs.get('内高') or specs.get('常见内高')
    volume = specs.get('几何容积') or specs.get('合计容积')
    if height:
        tags['height'] = [height]
    if volume:
        tags['volume'] = [volume]
    return tags


def heavy_tags(v, specs):
    if v.axle:
        style = 'SPMT' if v.axle.design == 'spmt' else '轴线车'
        features = ['液压调平']
        if v.axle.modular:
            features.append('模块拼接')
        return {'style': [style], 'cargo': ['变压器'], 'feature': features, 'lines': [f'{v.axle.lines}线']}
    if v.splice:
        return {'style': ['拼接板'], 'cargo': ['工业设备'] + (['变压器'] if '变压器' in specs.get('示例货物', '') else []),
                'feature': ['液压调平', '模块拼接'], 'lines': [f'{sum(v.splice.modules)}线']}
    if v.dolly:
        cargo = {'dp01': '超长管材', 'dp02': '桥梁构件', 'dp03': '桥梁构件',
                 'dp04': '钢卷钢材', 'dp05': '工业设备'}.get(v.slug)
        tags = {'style': ['炮车'], 'cargo': [cargo] if cargo else []}
        if v.slug in ('dp03', 'dp05'):
            tags['feature'] = ['液压转向' if v.slug == 'dp05' else '液压轴线']
        if v.slug == 'dp04':
            tags['feature'] = ['抽拉伸缩']
        return tags
    tags = {'style': ['超低板' if v.deck_mm else '低平板'], 'cargo': ['工程机械', '工业设备']}
    if v.slug == 'five-line-ten-axle-trailer':
        tags.update(lines=['5线'], cargo=['变压器', '桥梁构件', '风电塔筒'], feature=['液压爬梯'])
    if v.slug == 'mod':
        tags['lines'] = ['6线']
    if v.slug in ('ext', 'mod', 'low'):
        tags['feature'] = ['抽拉伸缩']
    if v.slug == 'low':
        tags['cargo'] += ['超长管材', '钢卷钢材']
        tags['feature'].append('液压爬梯')
    if v.slug == 'rgn':
        tags['feature'] = ['可拆鹅颈']
    return tags



def vehicle_tags(v, section, specs):
    if section == 'road-freight':
        return road_tags(v, specs)
    if section == 'flatbed':
        if v.flatbed:
            return {'style': [v.name.split()[0]], 'deck': ['固定货台'], 'cargo': ['钢卷钢材', '工程机械'],
                    'lines': [f'{v.flatbed.lines}线'],
                    'layout': ['一线单轴' if v.flatbed.lines == v.flatbed.axles else '一线双轴']}
        return {'style': ['伸缩平板'], 'deck': ['伸缩货台'], 'cargo': ['超长管材', '钢卷钢材', '工业设备']}
    if section == 'heavy-haul':
        return heavy_tags(v, specs)
    if section == 'wind-power':
        part = '塔筒' if v.tower else '机舱' if v.nacelle else '叶片'
        support = {'b01': '抽拉伸缩', 'wind': '抽拉伸缩', 'b02': '前后分体', 'b03': '液压举升',
                   't01': '抽拉伸缩', 't02': '凹心支承', 't03': '法兰夹持', 'n01': '重型低平板',
                   'n02': '凹心支承', 'n03': '液压模块'}.get(v.slug)
        return {'style': [part], 'cargo': ['风电' + part], 'support': [support] if support else []}
    if section == 'car-carriers':
        tags = {'style': ['轿运车' if v.carrier else '叠板车'], 'cargo': ['商品汽车' if v.carrier else '半挂车']}
        # Count only the stacked trailers, excluding a separate low-bed carrier.
        layers = specs.get('装载层数') or specs.get('挂车数（含底层）') or specs.get('出口挂车')
        if layers:
            tags['layers'] = [layers.split()[0] + '层']
        return tags
    if section == 'container':
        style = {'short': '短骨架车', 'standard': '标准骨架车', 'multi': '多功能', 'telescopic': '伸缩式',
                 'gooseneck': '鹅颈低底盘', 'sidelifter': '液压侧吊', 'compare': '车型对比', 'loads': '装载对比'}
        sizes = [f'{n}尺' for n in (20, 40, 45) if str(n) in specs.get('示例箱型与锁位', '')]
        return {'style': [style.get(v.container, '骨架车')], 'cargo': ['集装箱'], 'size': sizes}
    if section == 'handling':
        scenes = {
            'rs08': ['公路换装'], 'rs09': ['公铁换装'], 'rs10': ['准宽轨换装'],
            'rmg08': ['准宽轨换装'], 'rmg09': ['整列换装'], 'rmg10': ['公铁换装'],
            'rmg11': ['堆场作业'], 'rmg12': ['准宽轨换装', '堆场作业', '口岸沙盘'],
        }
        return {'style': ['正面吊' if v.reach else '龙门吊'], 'cargo': ['集装箱'],
                'operation': scenes.get(v.slug, [])}
    return {'style': [v.kind]}


def entry(v):
    section = section_slug(v)
    mode, action = display(v)
    specs = dict(v.specs)
    tags = vehicle_tags(v, section, specs)
    tags['view'] = [mode]
    axles = specs.get('挂车车轴') or specs.get('挂车轴数')
    if not axles and (v.curtain_style == 'heavy' or v.body == 'mega'):
        axles = '5轴' if v.curtain_style == 'heavy' else '3轴'
    if v.blade in ('extend', 'lift') or v.nacelle == 'heavy':
        axles = '12轴'
    if v.nacelle == 'modular':
        axles = '20轴'
    if axles:
        tags['axles'] = [axles.replace(' ', '')]
    # Index model attributes, not incidental dimensions in explanatory paragraphs.
    terms = [v.slug, v.name, v.kind, specs.get('示例货物', ''), specs.get('有效长度', ''),
             specs.get('示例箱型与锁位', ''), *(s.label for s in SECTIONS if s.slug == section)]
    terms += [name for _, name in v.cargos]
    if v.gantry:
        terms.append('轨道吊 门式起重机')
    if v.reach:
        terms.append('集装箱正面起重机')
    if '钢卷钢材' in tags.get('cargo', []):
        terms.append('钢材')
    if v.flatbed:
        terms.append('固定平板车 钢卷')
    if v.slug == 'flat':
        terms.append('伸缩平板车')
    if v.curtain_style == 'compare':
        terms.append('大通道 MEGA 二节子')
    if v.container:
        terms.append('骨架车')
    if v.curtain_style:
        terms.append('篷布车')
    if v.flatbed or v.slug == 'flat':
        terms.append('平板半挂车')
    if v.slug == 'rgn':
        terms.append('挖机')
    if v.slug in ('mega-box', 'box', 'steel'):
        terms.append('箱式车')
    if v.carrier:
        terms.append('轿运车 商品车')
    if v.blade or v.slug == 'wind':
        terms.append('风叶 叶片')
    if v.axle:
        terms.append('轴线车')
    if v.slug == 'rmg12':
        terms.append('正面吊')
    return {'vehicle': v, 'section': section, 'mode': mode, 'action': action,
            'filters': {'tags': tags, 'search': ' '.join(terms)}}


def catalogue_sections(entries):
    counts = Counter(row['section'] for row in entries)
    sections = SECTIONS
    if counts['other']:
        sections += (Section('other', '其他设备', '其他运输设备', '查看其他运输设备的结构与作业方式。', '运输设备'),)
    return tuple((s, counts[s.slug]) for s in sections if counts[s.slug])


def facets(rows, section, params):
    def values(key):
        options = {value for row in rows for value in row['filters']['tags'].get(key, [])}

        def order(label):
            number = re.match(r'[0-9.]+', label)
            return (float(number[0]) if number else float('inf'), label)
        return sorted(options, key=order)

    groups = []
    extra = []
    if section:
        groups.append(('style', '设备类型' if section.slug == 'handling' else '车型分类', values('style')))
        for key, label in PARAMETERS.items():
            options = values(key)
            if options:
                if section.slug == 'flatbed' and key == 'lines':
                    label = '挂车轴线'
                extra.append((key, label, options))
    # Retain valid cross-section filters even when this combination has no results.
    for key, label, choices in (('cargo', '按货物找车', CARGO), ('view', '展示类型', MODES)):
        selected = params.get(key)
        present = values(key)
        options = [c for c in choices if c in present or c == selected]
        if len(options) > 1 or selected in options:
            groups.append((key, label, options))
    return {'groups': groups, 'extra': extra, 'filter_rows': [r['filters'] for r in rows]}
