"""Aggregate truck-only combined logs. No IP, user agent or query is persisted."""
from collections import defaultdict
from datetime import datetime, timedelta
from ipaddress import ip_address, ip_network
import json
import re
import socket
import time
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
    'Googlebot': ('https://developers.google.cn/static/crawling/ipranges/common-crawlers.json',
                  'https://developers.google.com/static/crawling/ipranges/common-crawlers.json'),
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
    for agent, sources in FEEDS.items():
        for url in (sources,) if isinstance(sources, str) else sources:
            try:
                with opener.open(url, timeout=6) as response:
                    payload = json.loads(response.read(2_000_000))
                networks = [ip_network(item.get('ipv4Prefix') or item.get('ipv6Prefix'))
                            for item in payload['prefixes']]
                if networks:
                    feeds[agent] = networks
                    break
            except (OSError, ValueError, KeyError, TypeError, AttributeError):
                continue
    if 'Googlebot' in feeds:
        feeds['GoogleOther'] = feeds['Googlebot']
    return feeds


def baidu_dns(address):
    # Check only an IP literal from the nginx remote address. Resolve forward
    # only after the PTR owner is within the official DNS namespace.
    try:
        ip = ip_address(address)
        if not ip.is_global or ip.is_multicast:
            return False
        host = socket.gethostbyaddr(str(ip))[0].lower().rstrip('.')
        if not host.endswith(('.baidu.com', '.baidu.jp')):
            return False
        return any(ip_address(row[4][0]) == ip for row in socket.getaddrinfo(host + '.', None))
    except (OSError, ValueError):
        return False


def classify(agent, address, ref, target, feeds, verify_baidu):
    agent = agent.lower()
    for name, purpose in BOTS.items():
        if re.search(r'(?<![a-z0-9])' + re.escape(name.lower()) + r'(?![a-z0-9])', agent):
            if name == 'Baiduspider' and verify_baidu(address):
                return name, purpose, '正反向 DNS 匹配'
            verified = False
            if name in feeds:
                ip = ip_address(address)
                verified = any(ip in network for network in feeds[name])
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
    # Bound DNS work per import. Keep only an in-memory batch cache.
    verified_baidu = {}
    deadline = time.monotonic() + 60

    def verify_baidu(address):
        if address not in verified_baidu:
            if len(verified_baidu) >= 256 or time.monotonic() > deadline:
                return False
            verified_baidu[address] = baidu_dns(address)
        return verified_baidu[address]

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
            info = classify(v['agent'], v['ip'], v['ref'], target, feeds, verify_baidu)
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
