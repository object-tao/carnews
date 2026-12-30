import re
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from django.db import transaction
from django.utils import timezone
from django.utils.crypto import salted_hmac

from .models import OfficialQueue, ZoneReport, ZoneRun, ZoneSettings

MINSK = ZoneInfo('Europe/Minsk')
BEIJING = ZoneInfo('Asia/Shanghai')
SOURCE = 'https://mon.declarant.by/#/zone'
GPK = 'https://gpk.gov.by/situation-at-the-border/arkhiv-ocheredey/'
MIRROR = 'https://roshansky.github.io/belarus-border-queue/'
COUNTRIES = {'lt': '立陶宛', 'pl': '波兰', 'lv': '拉脱维亚'}
PORTS = {
    'Бенякони': ('别尼亚科尼', 'lt'),
    'Берестовица': ('别列斯托维察', 'pl'),
    'Брест': ('布列斯特', 'pl'),
    'Брузги': ('布鲁兹吉', 'pl'),
    'Григоровщина': ('格里戈罗夫希纳', 'lv'),
    'Каменный Лог': ('卡缅内洛格', 'lt'),
    'Козловичи': ('科兹洛维奇', 'pl'),
}
ERRORS = {
    'verification': '来源返回验证页，未读取货车统计。',
    'access': '来源拒绝访问，未读取货车统计。',
    'layout': '未识别完整的七口岸货车排队表，请核对表头和口岸。',
    'browser': '浏览器加载官方页面失败。',
    'network': '来源连接或证书校验失败。',
    'timeout': '等待来源页面超时。',
    'invalid': '数据不完整、重复、时间异常或数量超出范围。',
    'archive_pending': '边防档案尚未更新到本期统计时点，等待重试。',
    'archive_network': '边防统计转载源暂时不可用。',
    'archive_layout': '边防统计转载数据格式或时间标签异常。',
    'archive_empty': '边防统计无可核实的货车数。',
    'expired': '超时未收到 Worker 回传。',
}


def worker_key():
    return salted_hmac('quantum.belarus.queue.v1', 'worker', algorithm='sha256').hexdigest()


def config():
    return ZoneSettings.objects.get_or_create(pk=1)[0]


@transaction.atomic
def claim(now):
    # Take a write lock before reading the daily state (including on SQLite).
    ZoneSettings.objects.filter(pk=1).update(heartbeat=now)
    settings = config()
    local = now.astimezone(MINSK)
    today = local.date()
    ZoneRun.objects.filter(status='running', started_at__lt=now-timedelta(minutes=4)).update(
        status='failed', message=ERRORS['expired'])
    if not settings.enabled:
        return None
    manual = settings.requested
    if manual:
        ZoneSettings.objects.filter(pk=1).update(requested=False)
    existing = ZoneReport.objects.filter(date=today).first()
    if existing and (not existing.gpk or hasattr(existing,'official')):
        return None
    if ZoneRun.objects.filter(status='running').exists():
        return None
    # Schedule against local calendar days. Missed ticks within a window can catch up.
    if not manual:
        target = datetime.combine(today, settings.daily_time, MINSK)
        minutes = (local - target).total_seconds() / 60
        if not 0 <= minutes < 45:
            return None
        offset = max(m for m in (0, 10, 30) if m <= minutes)
        if ZoneRun.objects.filter(date=today, started_at__gte=target+timedelta(minutes=offset)).exists():
            return None
    run = ZoneRun.objects.create(date=today, started_at=now, trigger='requested' if manual else 'cron')
    run.official_only = bool(existing)
    return run


def validate(entries, *, gpk=False):
    if not isinstance(entries, list) or len(entries) != len(PORTS):
        raise ValueError
    counts = {}
    for row in entries:
        if not isinstance(row, dict) or row.keys() != {'port', 'trucks'}:
            raise ValueError
        port, count = row['port'], row['trucks']
        if not isinstance(port, str) or port not in PORTS or port in counts:
            raise ValueError
        if gpk and (count is None or type(count) is int and count == 0):
            counts[port] = None
            continue
        if type(count) is not int or not 0 <= count <= 100000:
            raise ValueError
        counts[port] = count
    if not any(v is not None for v in counts.values()):
        raise ValueError
    return counts


def change(value, previous):
    if previous is None or value is None:
        return '—'
    return f'{value-previous:+,}' if value != previous else '持平'


def times(stamp):
    return f'明斯克 {stamp.astimezone(MINSK):%Y-%m-%d %H:%M} · 北京 {stamp.astimezone(BEIJING):%Y-%m-%d %H:%M}'


def snapshot(counts, day, source_kind):
    previous = ZoneReport.public().filter(source_kind=source_kind, date__range=(day-timedelta(days=6), day-timedelta(days=1)))
    samples = {p.date: {r['port']:r['trucks'] for r in p.rows} for p in previous}
    yesterday = samples.get(day-timedelta(days=1), {})
    for port, (name, code) in PORTS.items():
        value = counts[port]
        week = [n for n in [value, *(v.get(port) for v in samples.values())] if n is not None]
        yield dict(port=port, name=name, code=code, country=COUNTRIES[code], trucks=value,
                   delta=change(value, yesterday.get(port)), avg=round(sum(week)/len(week), 1) if week else None, days=len(week))


def table_line(row):
    count = f"{row['trucks']:,}" if row['trucks'] is not None else '待核实'
    mean = f"{row['avg']:,}（{row['days']} 天）" if row['days'] else '—'
    return f"| {row['name']} | {row['port']} | {row['country']} | {count} | {row['delta']} | {mean} |"


def country_summary(rows, code, name):
    selected = [r['trucks'] for r in rows if r['code'] == code]
    values = [n for n in selected if n is not None]
    if not values:
        return f'{name}方向待核实'
    scope = f'（已核实 {len(values)}/{len(selected)} 个口岸）' if len(values)<len(selected) else ''
    return f'{name}方向 {sum(values):,} 辆{scope}'


def add_official(report, run, counts, *, page_time=''):
    # Keep the published fallback, its historical series and its poster intact.
    counts = validate([dict(port=p, trucks=n) for p, n in counts.items()])
    if not report.gpk or run.date != report.date:
        raise ValueError('仅可为边防转载补充完整的官网数据。')
    if page_time:
        # A screenshot's wall clock has no known offset. Never turn it into a fetch timestamp.
        if (run.trigger != 'manual' or run.fetched_at is not None or len(page_time) != 16
                or datetime.strptime(page_time, '%Y-%m-%d %H:%M').date() != report.date):
            raise ValueError('截图时间应与日报日期一致。')
    elif not run.fetched_at:
        raise ValueError('缺少官网读取时间。')
    rows = list(snapshot(counts, report.date, 'zone'))
    if page_time:
        for row in rows:
            row.update(delta='—', avg=None, days=0)
    supplement = OfficialQueue.objects.create(report=report, run=run, rows=rows, page_time=page_time,
        total=sum(counts.values()), published=config().auto_publish)
    run.status = 'success'
    run.message = f'电子等候区补充记录，7 个口岸共 {supplement.total:,} 辆。' + (
        '已在当期报告中单独展示。' if supplement.published else '待审核。')
    run.save()
    return supplement


def create_report(run, counts, now, *, observed=None, revision=None, primary=None):
    from web.models import Article, Country

    day = run.date
    gpk = revision is not None
    kind = 'gpk' if gpk else 'zone'
    observed = observed or run.fetched_at
    rows = list(snapshot(counts, day, kind))
    known = [n for n in counts.values() if n is not None]
    total = sum(known)
    by_country = '、'.join(country_summary(rows, code, name) for code, name in COUNTRIES.items())
    label = f'{day:%Y年%m月%d日}'
    clock = observed.astimezone(MINSK)
    title = f'白俄罗斯口岸货车排队日报（{label}）'
    method = '人工核录' if run.trigger == 'manual' else '自动采集'
    if gpk:
        url = f'https://github.com/roshansky/belarus-border-queue/blob/{revision}/gpk_real_archive.json'
        method_label = '白俄罗斯边防委员会（GPK）统计 · 公开转载'
        quantity = f'7 个口岸中 {len(known)} 个有可核实数据，排队货车小计 {total:,} 辆'
        if len(known) < len(rows):
            quantity += f'，另有 {len(rows)-len(known)} 个口岸待核实'
        summary = f'{label}明斯克时间 {clock:%H:%M}，据白俄罗斯边防委员会排队统计公开转载，{quantity}。{by_country}。'
        note = ('本期采用白俄罗斯边防委员会的时点统计。转载档案对部分未提供或无法解析的货车数也可能记为 0，'
                '因此相关口岸标为“待核实”，不计入小计。小计仅覆盖有可核实数据的口岸。')
        sources = f'[白俄罗斯边防委员会排队档案]({GPK}) · [公开转载图表]({MIRROR}) · [本期数据文件]({url})'
        intro = [f'**数据来源**　{method_label}', f'**统计时间**　{times(observed)}',
                 f'**采集时间**　{times(run.fetched_at)}', note]
    else:
        url = SOURCE
        quantity = f'7 个口岸电子等候区排队货车合计 {total:,} 辆'
        summary = f'{label}明斯克时间 {clock:%H:%M}，白俄罗斯{quantity}。其中{by_country}。'
        intro = [f'**{method}时点**　{times(observed)}',
                 '统计范围为表中七个口岸的电子等候区。0 表示该时点排队计数为零，口岸是否开放请另查通行公告。']
        sources = f'[白俄罗斯电子排队系统（Белтаможсервис）]({SOURCE})'
    qa = [
        [f'{label}白俄罗斯出境口岸有多少辆货车排队？', summary],
        ['排队数量能否直接换算成通关时间？', '不能。排队数量是统计时点的车辆数，实际等待时间还受通行速度、放行安排等因素影响。'],
    ]
    body = [
        *intro, '## 白俄罗斯出境货车排队情况',
        '| 白俄口岸 | 俄文名称 | 前往 | 排队（辆） | 较前日（辆） | 近 7 日均值（样本天数） |\n'
        '| --- | --- | --- | ---: | ---: | ---: |\n' +
        '\n'.join(table_line(r) for r in rows),
        '仅比较同一来源的有效样本。与前一天无法比较时显示“—”，均值只计入含当日在内的近七个自然日中有数据的日期。',
        '## 常见问题',
    ]
    for question, answer in qa:
        body.extend(['### '+question, answer])
    body.append(sources + ' · [查看每日趋势](/news/border-updates/europe/queue/)')
    publish = config().auto_publish
    article = Article(
        title=title, slug=f'belarus-queue-{day}', kind='news', category='口岸动态', summary=summary,
        body='\n\n'.join(body), body_format='markdown', source=url, author='深圳昆腾口岸数据整理',
        seo_title=title+'｜波兰、立陶宛、拉脱维亚方向',
        seo_keywords='白俄罗斯口岸排队,中欧卡航,波兰,立陶宛,拉脱维亚,'+('白俄罗斯边防统计,' if gpk else '白俄电子排队,')+','.join(r['name'] for r in rows),
        published=publish, published_at=now if publish else None)
    article.full_clean()
    article.save()
    tags = []
    for name, slug in [('白俄罗斯','belarus'), ('波兰','poland'), ('立陶宛','lithuania'), ('拉脱维亚','latvia')]:
        tags.append(Country.objects.get_or_create(name=name, defaults={'slug':slug})[0])
    article.countries.set(tags)
    report = ZoneReport.objects.create(date=day, run=run, article=article, rows=rows, total=total, qa=qa,
                                         source_kind=kind, observed_at=observed)
    run.status = 'success'
    run.message = (ERRORS.get(primary,'') + f'采用边防统计转载（明斯克 {clock:%H:%M}）。' if gpk else '') + quantity + '。' + ('已发布。' if publish else '已存为草稿。')
    run.save()
    return report


@transaction.atomic
def finish(run_id, data, now):
    run = ZoneRun.objects.select_for_update().get(pk=run_id)
    if run.status != 'running':
        return run.status
    error = data.get('error')
    try:
        if not config().enabled or now-run.started_at > timedelta(minutes=4):
            error = 'expired'
            raise ValueError
        gpk = data.get('source') == 'gpk'
        expected = {'id', 'rows', 'read_at'}
        if gpk:
            expected.update({'source','observed_at','revision','primary'})
        if error or set(data) != expected:
            raise ValueError
        stamp = datetime.fromisoformat(data['read_at'])
        if (timezone.is_naive(stamp) or stamp.astimezone(MINSK).date()!=run.date
                or not run.started_at-timedelta(seconds=10) <= stamp <= now+timedelta(seconds=10)):
            raise ValueError
        observed = stamp
        revision = None
        if gpk:
            observed = datetime.fromisoformat(data['observed_at'])
            revision = data['revision']
            if (not re.fullmatch(r'main|[0-9a-f]{40}', revision) or
                    data['primary'] not in ('verification','access','layout','browser','network','timeout') or
                    timezone.is_naive(observed)):
                raise ValueError
            local = stamp.astimezone(MINSK)
            if observed != local.replace(hour=local.hour//2*2, minute=0, second=0, microsecond=0):
                raise ValueError
        counts = validate(data['rows'], gpk=gpk)
        existing = ZoneReport.objects.select_for_update().filter(date=run.date).first()
        if existing and (gpk or not existing.gpk or hasattr(existing,'official')):
            raise ValueError
    except (ValueError, TypeError, OverflowError):
        run.status = 'failed'
        run.message = ERRORS.get(error, ERRORS['invalid']) if isinstance(error,str) else ERRORS['invalid']
        if isinstance(data.get('primary'),str):
            run.message = ERRORS.get(data['primary'],'') + run.message
        run.save(update_fields=['status','message'])
    else:
        run.fetched_at = stamp
        if existing:
            add_official(existing, run, counts)
        else:
            create_report(run, counts, now, observed=observed, revision=revision, primary=data.get('primary'))
    return run.status
