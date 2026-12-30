"""Take one validated, anonymous snapshot of the canonical HTML catalogue."""
from hashlib import sha256
import re
from urllib.parse import urlsplit
from xml.etree import ElementTree

from django.conf import settings
from django.core.management.base import CommandError
from django.test import Client, override_settings

from web.management.commands.audit_public_seo import Head

PUBLIC_PATH = re.compile(r'/(?:|(?:about|contact|routes|resources|prices|news|faq)/|'
                         r'(?:articles|routes|routes/oversize-rules|prices|faq|resources/type|faq/category)/[-\w]+/|'
                         r'resources/3d/(?:[-\w]+/)?|'
                         r'news/border-updates/(?:europe/(?:queue/)?)?)', re.ASCII)


def allowed(path):
    return bool(PUBLIC_PATH.fullmatch(path)) and path != '/faq/preview/'


def fingerprint(html, head):
    # Ignore navigation, analytics, template whitespace, editable "last updated"
    # labels and the hourly confirmation clock when the observation is unchanged.
    body = html.partition('<main id="main">')[2].partition('</main>')[0]
    if not body.strip():
        raise CommandError('缺少公开正文，已停止通知。')
    body = re.sub(r'更新[于：:\s]*\d{4}[-年]\d{2}[-月]\d{2}日?', '', body)
    links = re.findall(r'(?:href|src)="([^"]+)"', body)
    title = html.partition('<title>')[2].partition('</title>')[0]
    text = ' '.join(re.sub('<[^>]+>', ' ', body).split())
    text = re.sub(r'(最近采集确认|最近执行检查|最近核验)[:：\s]*\d{4}-\d\d-\d\d \d\d:\d\d', '', text)
    return sha256('\n'.join([title, *head.description, text, *links]).encode()).hexdigest()


def snapshot():
    host = urlsplit(settings.SITE_URL).netloc
    with override_settings(ALLOWED_HOSTS=[host]):
        client = Client(HTTP_HOST=host)
        xml = client.get('/sitemap.xml', secure=True)
        if xml.status_code != 200:
            raise CommandError('站点地图访问失败。')
        pages = {}
        for loc in ElementTree.fromstring(xml.content).findall('.//{*}loc'):
            url = loc.text or ''
            path = urlsplit(url).path
            if not allowed(path) or url != settings.SITE_URL + path or path in pages:
                raise CommandError('站点地图含非规范或重复网址。')
            response = client.get(path, secure=True)
            html = response.content.decode('utf8')
            head = Head()
            head.feed(html.partition('</head>')[0])
            robots = (','.join(head.robots) + response.get('X-Robots-Tag', '')).lower()
            if (response.status_code != 200 or head.canonical != [url] or 'noindex' in robots
                    or len(head.description) != 1 or not head.description[0]):
                raise CommandError(f'公开页检查未通过 {path}')
            pages[path] = fingerprint(html, head)
        if '/' not in pages:
            raise CommandError('站点地图缺少首页。')
        return pages
