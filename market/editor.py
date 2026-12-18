"""Editorial copy is built from verified rows. The model never supplies an amount."""
import json
import re
from decimal import Decimal

from django.conf import settings
from django.utils import timezone
from faq_ai.credentials import credentials
from faq_ai.models import Configuration, Invocation
from faq_ai.service import IntegrationError, api_json
from web.rate_posters import VEHICLES
from .history import DEFAULT, MONEY, matrix, prices_of
from .models import Batch


def editorial_plan(batch, facts, questions):
    """Constrain model output to a selection of true statements and questions."""
    if not batch.options['ai']:
        return {}, '按规则生成'
    config = Configuration.objects.first()
    if not config or not config.enabled or not (config.model or settings.ARK_MODEL):
        return {}, '豆包未启用，按规则生成'
    key = credentials(config)['ARK_API_KEY']
    if not key:
        return {}, '豆包未配置，按规则生成'
    today = timezone.localdate()
    count = Invocation.objects.filter(created_at__date=today).count() + Batch.objects.filter(ai_called__date=today).count()
    if count >= config.daily_limit:
        raise IntegrationError('已达到每日豆包调用上限。')
    batch.ai_called = timezone.now()
    batch.save(update_fields=['ai_called'])
    choices = {'focus': facts, 'questions': [q for q,a in questions]}
    schema = {'type':'object','additionalProperties':False,'required':list(choices),
              'properties':{k:{'type':'array','items':{'type':'integer'}} for k in choices}}
    schema['properties']['search_question'] = {'type':'string'}
    schema['required'].append('search_question')
    prompt = ('你是国际卡车运价编辑。用提供的已验证语句编排行情分析和常见问答。'
              '从 focus 选出最有参考价值的不同国家及代表车型，按重要性列出最多四个序号。'
              '从 questions 选择读者最可能询问的四个不同问题。序号均从 0 开始。'
              '另写一个自然的报价费用范围问题 search_question，使用“这份报价包含哪些费用？”一类问句，'
              '不带数字、地名、价格或承诺。仅输出 JSON。')
    payload = {'model':config.model or settings.ARK_MODEL, 'thinking':{'type':'disabled'},
               'max_output_tokens':650, 'text':{'format':{'type':'json_schema','name':'market_plan',
                                                         'strict':True,'schema':schema}},
               'input':[{'role':'system','content':prompt},
                        {'role':'user','content':json.dumps(choices,ensure_ascii=False)}]}
    data = api_json('https://ark.cn-beijing.volces.com/api/v3/responses',payload,bearer=key,timeout=40)
    try:
        plan = json.loads(''.join(p['text'] for item in data['output'] if item['type']=='message'
                                  for p in item['content'] if p['type']=='output_text'))
        for k,values in choices.items():
            selected = plan[k]
            if not isinstance(selected,list) or not 1 <= len(selected) <= 4 or any(
                    type(i) != int or not 0 <= i < len(values) for i in selected):
                raise ValueError
    except (ValueError, TypeError, KeyError, AttributeError):
        raise IntegrationError('豆包未返回可核实的分析选项。') from None
    # Keep model-written copy interrogative and limited to the public fee topic.
    question = plan.get('search_question','')
    if not isinstance(question,str) or not re.fullmatch(
            r'(?:这份|本期|这次|上面|表中|这张表的|本次)?(?:整车|参考|整车参考|运输|卡车)?'
            r'(?:运价|价格|报价|总价)(?:里|中)?(?:已经|都|已|具体)?(?:包含|涵盖|包括|含)(?:了)?'
            r'(?:哪些|什么)(?:运输|具体|方面的)?费用(?:项目|呢)?[？?]',question):
        plan.pop('search_question',None)
    return plan, '豆包编排，系统核算'


def date_label(day):
    return f'{day.year}年{day.month}月{day.day}日'


def describe(scope):
    return MONEY[scope['currency']] + '/' + scope['unit']


def difference(delta, unit):
    if delta == 0:
        return '持平'
    return ('上调' if delta>0 else '下调') + f' {abs(delta):,.2f} {unit}'


def ideas(scope, groups, prior):
    facts, questions = [], []
    old = matrix(prior)
    origin, unit = scope['origin'], describe(scope)
    for country, cities in groups.items():
        changes = []
        for city, prices in cities.items():
            first = next(iter(prices))
            for vehicle, amount in prices.items():
                key = (country,city,vehicle)
                if key in old:
                    changes.append((city,vehicle,Decimal(amount)-old[key]))
            label = f'{origin}到{city}'
            questions.append((f'{label}，{first}多少钱？',
                              f'{label}的{first}参考总价为 {Decimal(prices[first]):,.2f} {unit}，已含{scope["terms"]}。'))
            for a,b in [('大通道5轴','大通道6轴'),('13米平板5轴','17米平板5轴')]:
                if a in prices and b in prices:
                    left,right = Decimal(prices[a]),Decimal(prices[b])
                    questions.append((f'{label}，{a}和{b}的运价相差多少？',
                        f'{a}为 {left:,.2f} {unit}，{b}为 {right:,.2f} {unit}，价差为 {abs(right-left):,.2f} {unit}。'))
        if changes:
            up = sum(d>0 for _,_,d in changes)
            down = sum(d<0 for _,_,d in changes)
            main = f'{country}有{len(changes)}项可比报价，其中{down}项下调、{up}项上调、{len(changes)-up-down}项持平。'
            for city,vehicle,delta in sorted(changes,key=lambda x:-abs(x[2]))[:3]:
                facts.append(main + f'{city}的{vehicle}与上期相比{difference(delta,unit)}。')
        else:
            for city, prices in list(cities.items())[:2]:
                vehicle = next(iter(prices))
                facts.append(f'{country}本期覆盖{len(cities)}城，{origin}到{city}的{vehicle}参考总价为 {Decimal(prices[vehicle]):,.2f} {unit}。')
    return facts, questions


def select_unique(items, selected, countries, limit):
    # Diversify the first examples by region, then use the remaining selections.
    ordered = [items[i] for i in selected] + items
    used, result = set(), []
    for item in ordered:
        label = item if isinstance(item,str) else item[0]
        key = next((c for c in countries if label.startswith(c)), label.split('，')[0])
        if key not in used:
            used.add(key)
            result.append(item)
    if not isinstance(items[0],str):
        result.extend(item for item in dict.fromkeys(ordered) if item not in result)
    return result[:limit]


def compose(scope, day, groups, prior, stats, plan, facts, questions):
    origin, unit, when = scope['origin'], describe(scope), date_label(day)
    start = scope['country'] + ('新疆' if origin=='霍尔果斯' and scope['country']=='中国' else '') + origin
    total = len(prices_of(groups))
    count = sum(map(len,groups.values()))
    regions = []
    if any(c not in ('俄罗斯','白俄罗斯') for c in groups):
        regions.append('中亚')
    regions += [c for c in ('俄罗斯','白俄罗斯') if c in groups]
    region = '、'.join(regions) if len(groups)>1 else next(iter(groups))
    title = f'{origin}至{region}整车参考运价（{when}）'
    lead = []
    for cities in groups.values():
        city = next(iter(cities))
        v = next(iter(cities[city]))
        lead.append(f'到{city}的{v}为 **{Decimal(cities[city][v]):,.2f} {unit}**')
    terms = scope['terms']
    summary = f'{when}{start}至{region}{count}城整车参考运价，共{total}项{unit}总价，包含{terms}。'
    body = [f'{when}从**{start}**发车，'+'，'.join(lead)+'。以上为参考总价，包含'+terms+'。']
    if prior:
        same = total-stats['new']
        comparison = f'{stats["down"]}项下调、{stats["flat"]}项持平、{stats["up"]}项上调'
        summary += f'与{date_label(prior.day)}相比，{same}项可比报价中{comparison}。'
        body += ['## 与上期相比，哪些线路运价变了？',
                 f'对照[{date_label(prior.day)}整车参考运价]({prior.article.get_absolute_url()})，按目的城市和车型比较，{same}项可比报价中**{comparison}**。本期另有{stats["new"]}项没有上期同车型报价。']
    else:
        body.append('## 各国代表线路运价')
    body.append('\n'.join('- '+line for line in select_unique(facts,plan.get('focus',[]),groups,5)))
    scope_rows = [('起运地',start),('报价日期',when),('计价单位',unit+'（'+scope['currency']+'/'+scope['unit']+'）'),
                  ('已含费用',terms),('目的地','、'.join(f'{c}{len(r)}城' for c,r in groups.items()))]
    body += ['## 报价范围与费用说明','| 项目 | 本期说明 |\n| --- | --- |\n'+'\n'.join(f'| {a} | {b} |' for a,b in scope_rows),
             '请按目的城市、车型和轴数查价。标为“询价”的组合本期没有有效报价。实际运价请在订车前确认。']
    for country,cities in groups.items():
        body.append(f'## {origin}至{country}整车参考运价')
        for subtitle,vs in [('大通道及大容积车型',list(VEHICLES)[:6]),('平板车型',list(VEHICLES)[6:])]:
            vehicles = [v for v in vs if any(v in r for r in cities.values())]
            if not vehicles:
                continue
            lines = ['| 目的城市 | '+' | '.join(vehicles)+' |','| --- |'+' ---: |'*len(vehicles)]
            for city, values in cities.items():
                if any(v in values for v in vehicles):
                    lines.append('| '+city+' | '+' | '.join(f'{Decimal(values[v]):,.2f}' if v in values else '询价' for v in vehicles)+' |')
            body.extend([f'### {subtitle}（{unit}）','\n'.join(lines)])
    qa = select_unique(questions,plan.get('questions',[]),[],4)
    qa.extend([
        (plan.get('search_question','这些报价包含哪些费用？'),f'本期按{unit}计价，已含{terms}。清关、税费、装卸等其他费用请逐项核对。'),
        ('工厂提货能直接使用这份报价吗？',f'报价从{start}起算。工厂到起运点的费用需单独确认。'),
        ('这份报价适用于哪天发车的货物？',f'报价日期为{when}。请提供预计装货日和具体收货地址，订车前确认当日价格。'),
        ('选择车型还要提供哪些信息？','请提供包装后尺寸、件数、单件重量、总重量、装卸方式及是否允许换装。'),
        ('没有找到对应车型时怎样询价？','请提供目的城市、装货时间和意向车型，联系业务人员核实可安排的车辆。')])
    body.append('## 常见问题')
    for question,answer in qa:
        body.extend(['### '+question,answer])
    routes = []
    if scope['country']=='中国':
        if '中亚' in regions:
            routes.append('central-asia')
        if any(c in groups for c in ['俄罗斯','白俄罗斯']):
            routes.append('russia-belarus')
    links = ['- [车型选型指南](/articles/vehicle-handbook/)','- [各期参考运价](/prices/)','- [整车询价](/contact/#inquiry)']
    if scope == DEFAULT:
        links.insert(0,'- [霍尔果斯口岸介绍](/resources/?q=霍尔果斯)')
    if prior:
        links.append(f'- [上一期参考运价]({prior.article.get_absolute_url()})')
    body.extend(['## 相关资料与运输咨询','\n'.join(links)])
    keys = [f'{origin}到{region}运价',when+'卡车运价',*groups,'国际公路整车运输',terms]
    keys.extend(dict.fromkeys(k[2] for k in prices_of(groups)))
    keys.extend(city+'运费' for cities in groups.values() for city in cities)
    return dict(title=title,seo_title=f'{origin}到{region}卡车运价｜{count}城车型报价（{day}）',
                seo_keywords=','.join(keys)[:500],summary=summary,body='\n\n'.join(body),routes=routes,qa=qa)
