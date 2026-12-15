"""Aggregate truck-only combined logs. No IP, user agent or query is persisted."""
from collections import defaultdict
from datetime import datetime, timedelta
from ipaddress import ip_address, ip_network
import json
import re
from urllib.request import build_opener
from urllib.parse import urlsplit, parse_qs
from zoneinfo import ZoneInfo

from django.db import transaction
from django.utils import timezone

from .models import Traffic, Page
from .platforms import NoRedirect
from .snapshot import allowed

BEIJING = ZoneInfo('Asia/Shanghai')
LINE = re.compile(
    r'^(?P<ip>\S+) - \S+ \[(?P<stamp>[^]]+)\] "(?P<method>GET|HEAD) (?P<target>\S+) [^"]+" '
    r'(?P<code>[0-9]{3}) \S+ "(?P<ref>[^"]*)" "(?P<agent>[^"]*)"(?: (?P<elapsed>[0-9.]+))?$'
)
FEEDS = {
    'Googlebot': 'https://developers.google.com/static/crawling/ipranges/common-crawlers.json',
    'bingbot': 'https://www.bing.com/toolbox/bingbot.json',
    'Applebot': 'https://search.developer.apple.com/applebot.json',
    'GPTBot': 'https://openai.com/gptbot.json',
    'OAI-SearchBot': 'https://openai.com/searchbot.json',
}
BOTS = {
    'OAI-SearchBot': 'AI 搜索', 'GPTBot': '模型训练', 'ChatGPT-User': '用户触发',
    'Claude-SearchBot': 'AI 搜索', 'Claude-User': '用户触发', 'ClaudeBot': '模型训练',
    'PerplexityBot': 'AI 搜索', 'Perplexity-User': '用户触发',
    'Googlebot': '搜索抓取', 'bingbot': '搜索抓取', 'Applebot': '搜索抓取',
    'Baiduspider': '搜索抓取', 'Sogou web spider': '搜索抓取', 'Bytespider': '其他抓取',
    'YandexBot': '搜索抓取', 'DuckDuckBot': '搜索抓取', 'GoogleOther': '其他抓取',
}
AI = {'chatgpt.com': 'ChatGPT', 'chat.openai.com': 'ChatGPT', 'perplexity.ai': 'Perplexity',
      'claude.ai': 'Claude', 'gemini.google.com': 'Gemini', 'copilot.microsoft.com': 'Copilot',
      'doubao.com': '豆包', 'kimi.com': 'Kimi', 'kimi.moonshot.cn': 'Kimi', 'chat.deepseek.com': 'DeepSeek',
      'yuanbao.tencent.com': '腾讯元宝'}
GROUPS = {'routes': '线路', 'resources': '资源', 'news': '资讯', 'articles': '文章', 'prices': '运价',
          'faq': 'FAQ', 'about': '公司', 'contact': '咨询', '': '首页'}


def ranges():
    feeds = {}
    opener = build_opener(NoRedirect)
    for agent, url in FEEDS.items():
        try:
            with opener.open(url, timeout=6) as response:
                payload = json.loads(response.read(2_000_000))
            networks = [ip_network(item.get('ipv4Prefix') or item.get('ipv6Prefix'))
                        for item in payload['prefixes']]
            if networks:
                feeds[agent] = networks
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            # A missing feed is never evidence of a verified crawler.
            continue
    return feeds


def classify(agent, address, ref, target, feeds):
    agent = agent.lower()
    for name, purpose in BOTS.items():
        if re.search(r'(?<![a-z0-9])' + re.escape(name.lower()) + r'(?![a-z0-9])', agent):
            verified = name in feeds and any(ip_address(address) in network for network in feeds[name])
            return name, purpose, '匹配平台 IP 段' if verified else '身份未核验'
    if re.search('bot|crawler|spider|curl|python|headless', agent):
        return None
    host = (urlsplit(ref).hostname or '').lower()
    utm = parse_qs(target.query, max_num_fields=50).get('utm_source', [''])[0].lower()
    for domain, name in AI.items():
        if host == domain or host.endswith('.' + domain):
            return name, 'AI 来源请求', 'Referer'
        if utm in {domain, name.lower()}:
            return name, 'AI 来源请求', 'UTM'
    return None


def group(path):
    if 'border-report-' in path or path.startswith('/news/border-updates/'):
        return '口岸'
    if 'freight-rates-' in path:
        return '运价'
    return GROUPS.get(path.split('/')[1], '抓取入口')


def aggregate(lines, feeds, days=14):
    today = timezone.localdate()
    start = today - timedelta(days=days - 1)
    public = set(Page.objects.exclude(digest='').values_list('path', flat=True))
    stats = defaultdict(lambda: {'success': set(), 'hits': 0, 'client_errors': 0, 'server_errors': 0,
                                 'timed': 0, 'slow': 0, 'slow_paths': {}})
    parsed = 0
    for raw in lines:
        if len(raw) > 16384:
            continue
        match = LINE.match(raw.rstrip())
        if not match:
            continue
        v = match.groupdict()
        try:
            day = datetime.strptime(v['stamp'], '%d/%b/%Y:%H:%M:%S %z').astimezone(BEIJING).date()
            if not start <= day <= today:
                continue
            parsed += 1
            target = urlsplit(v['target'])
            path = target.path
            if target.netloc or not (allowed(path) or path in ['/llms.txt', '/sitemap.xml', '/robots.txt']):
                continue
            info = classify(v['agent'], v['ip'], v['ref'], target, feeds)
            if not info:
                continue
            seconds = float(v['elapsed']) if v['elapsed'] else None
        except (ValueError, OverflowError):
            continue
        row = stats[(day, *info, group(path), v['method'])]
        row['hits'] += 1
        code = int(v['code'])
        if 200 <= code < 300 or code == 304:
            row['success'].add(path)
        row['client_errors'] += 400 <= code < 500
        row['server_errors'] += 500 <= code < 600
        if seconds is not None:
            row['timed'] += 1
            if seconds >= 2:
                row['slow'] += 1
                if path in public:
                    row['slow_paths'][path] = max(row['slow_paths'].get(path, 0), seconds)
    rows = []
    for (day, source, purpose, identity, section, method), row in stats.items():
        pages = len(row.pop('success'))
        rows.append(Traffic(day=day, source=source, purpose=purpose, identity=identity,
                            group=section, method=method, pages=pages, **row))
    return start, parsed, rows


@transaction.atomic
def replace(start, rows):
    Traffic.objects.filter(day__gte=start).delete()
    Traffic.objects.bulk_create(rows)
