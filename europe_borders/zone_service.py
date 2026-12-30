from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from django.db import transaction
from django.utils import timezone
from django.utils.crypto import salted_hmac

from .models import ZoneReport, ZoneRun, ZoneSettings

MINSK = ZoneInfo('Europe/Minsk')
BEIJING = ZoneInfo('Asia/Shanghai')
SOURCE = 'https://mon.declarant.by/zone'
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
    if ZoneReport.objects.filter(date=today).exists() or ZoneRun.objects.filter(status='running').exists():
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
    return ZoneRun.objects.create(date=today, started_at=now, trigger='requested' if manual else 'cron')


def validate(entries):
    if not isinstance(entries, list) or len(entries) != len(PORTS):
        raise ValueError
    counts = {}
    for row in entries:
        if not isinstance(row, dict) or row.keys() != {'port', 'trucks'}:
            raise ValueError
        port, count = row['port'], row['trucks']
        if not isinstance(port, str) or port not in PORTS or port in counts:
            raise ValueError
        if type(count) is not int or not 0 <= count <= 100000:
            raise ValueError
        counts[port] = count
    return counts


def change(value, previous):
    if previous is None:
        return '—'
    return f'{value-previous:+,}' if value != previous else '持平'


def times(stamp):
    return f'明斯克 {stamp.astimezone(MINSK):%Y-%m-%d %H:%M} · 北京 {stamp.astimezone(BEIJING):%Y-%m-%d %H:%M}'


def snapshot(counts, day):
    previous = ZoneReport.public().filter(date__range=(day-timedelta(days=6), day-timedelta(days=1)))
    samples = {p.date: {r['port']:r['trucks'] for r in p.rows} for p in previous}
    yesterday = samples.get(day-timedelta(days=1), {})
    for port, (name, code) in PORTS.items():
        value = counts[port]
        week = [v[port] for v in samples.values() if port in v] + [value]
        yield dict(port=port, name=name, code=code, country=COUNTRIES[code], trucks=value,
                   delta=change(value, yesterday.get(port)), avg=round(sum(week)/len(week), 1), days=len(week))


def create_report(run, counts, now):
    from web.models import Article, Country

    day = run.date
    rows = list(snapshot(counts, day))
    total = sum(counts.values())
    by_country = '、'.join(f"{name}方向 {sum(r['trucks'] for r in rows if r['code']==code):,} 辆"
                           for code, name in COUNTRIES.items())
    label = f'{day:%Y年%m月%d日}'
    title = f'白俄罗斯口岸货车排队日报（{label}）'
    summary = f'{label}明斯克时间 {run.fetched_at.astimezone(MINSK):%H:%M}，白俄罗斯 7 个口岸电子等候区排队货车合计 {total:,} 辆。其中{by_country}。'
    qa = [
        [f'{label}白俄罗斯出口岸有多少辆货车排队？', summary],
        ['排队数量能否直接换算成通关时间？', '不能。排队数量是采集时点的等候区存量，实际等待时间还受通行速度、放行安排等因素影响。'],
    ]
    method = '人工核录' if run.trigger == 'manual' else '自动采集'
    body = [
        f'**{method}时点**　{times(run.fetched_at)}', '## 白俄罗斯出境货车排队情况',
        '| 白俄口岸 | 俄文名称 | 前往 | 排队（辆） | 较前日（辆） | 近 7 日均值（样本天数） |\n'
        '| --- | --- | --- | ---: | ---: | ---: |\n' +
        '\n'.join(f"| {r['name']} | {r['port']} | {r['country']} | {r['trucks']:,} | {r['delta']} | {r['avg']:,}（{r['days']} 天） |" for r in rows),
        '统计范围为表中七个口岸的电子等候区。0 表示该时点排队计数为零，口岸是否开放请另查通行公告。前一日无样本时显示“—”，均值只计入含当日在内的近七个自然日中有数据的日期。',
        '## 常见问题',
    ]
    for question, answer in qa:
        body.extend(['### '+question, answer])
    body.append(f'[白俄罗斯电子排队系统（Белтаможсервис）]({SOURCE}) · [查看每日趋势](/news/border-updates/europe/queue/)')
    publish = config().auto_publish
    article = Article(
        title=title, slug=f'belarus-queue-{day}', kind='news', category='口岸动态', summary=summary,
        body='\n\n'.join(body), body_format='markdown', source=SOURCE, author='深圳昆腾口岸数据整理',
        seo_title=title+'｜波兰、立陶宛、拉脱维亚方向',
        seo_keywords='白俄罗斯口岸排队,中欧卡航,波兰,立陶宛,拉脱维亚,白俄电子排队,'+','.join(r['name'] for r in rows),
        published=publish, published_at=now if publish else None)
    article.full_clean()
    article.save()
    tags = []
    for name, slug in [('白俄罗斯','belarus'), ('波兰','poland'), ('立陶宛','lithuania'), ('拉脱维亚','latvia')]:
        tags.append(Country.objects.get_or_create(name=name, defaults={'slug':slug})[0])
    article.countries.set(tags)
    report = ZoneReport.objects.create(date=day, run=run, article=article, rows=rows, total=total, qa=qa)
    run.status = 'success'
    run.message = f'7 个口岸，共 {total:,} 辆。' + ('已发布。' if publish else '已存为草稿。')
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
        if error or set(data) != {'id', 'rows', 'read_at'}:
            raise ValueError
        stamp = datetime.fromisoformat(data['read_at'])
        if (timezone.is_naive(stamp) or stamp.astimezone(MINSK).date()!=run.date
                or not run.started_at-timedelta(seconds=10) <= stamp <= now+timedelta(seconds=10)):
            raise ValueError
        counts = validate(data['rows'])
    except (ValueError, TypeError, OverflowError):
        run.status = 'failed'
        run.message = ERRORS.get(error, ERRORS['invalid']) if isinstance(error,str) else ERRORS['invalid']
        run.save(update_fields=['status','message'])
    else:
        run.fetched_at = stamp
        create_report(run, counts, now)
    return run.status
