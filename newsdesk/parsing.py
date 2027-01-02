"""Small adapters for dated article links and RSS/Atom feeds. All extracted text is untrusted."""
from datetime import date
from email.utils import parsedate_to_datetime
from html import unescape
from html.parser import HTMLParser
import re
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree

from .net import canonical

DEFAULT_TERMS = """跨境 公路运输 汽车运输 国际道路 道路运输 货运 口岸 海关 边检 通关 物流 货车 卡航 集卡 卡车 超限 大件 换装 限行 限重 风电设备 工程机械 道路封闭 公路通道 友谊关 霍尔果斯 都拉塔 巴克图 磨憨
truck lorr freight cross-border haulier logistics customs cargo corridor oversized transit permit intermodal
груз фур границ тамож транзит транспортн автоперев перевоз автодорог коридор логист
жүк тасымал шекара кеден yuk bojxona chegara kargo tải  ขนส่ง ศุลกากร ชายแดน ຂົນສົ່ງ ດ່ານ
ciężar granic przejści przewoz drogowy odpraw maut güter lkw fracht zoll routier douane camion fret tải hàng"""
BLOCK_TERMS = '招聘信息 招标公告 干部任免 乘用车销量 轿车评测 旅游攻略 个人简历 彩票 博彩 招商加盟'
# Split only on spaces here. Editable phrases below can contain spaces.
DEFAULT = DEFAULT_TERMS.casefold().split()+['road transport','road haulage','border crossing','heavy goods','vận tải','hải quan','cửa khẩu','пункт пропуска','货物运输','通行安排','公路口岸','边境通道','道路封闭']



def clean(s):
    return ' '.join((s or '').split())


def when(text):
    matches = re.findall(r'(?<!\d)(20[12]\d)[/.年-]?([01]?\d)[/.月-]?([0-3]?\d)(?!\d)',text)
    for parts in matches:
        try:
            return date(*map(int,parts))
        except ValueError:
            pass
    m = re.search(r'\b(\d{1,2})[./-](\d{1,2})[./-](20[12]\d)\b',text)
    if m:
        try:
            return date(*map(int,reversed(m.groups())))
        except ValueError:
            pass
    months = 'jan feb mar apr may jun jul aug sep oct nov dec янв фев мар апр май июн июл авг сен окт ноя дек'.split()
    m = re.search(r'(?i)\b(\d{1,2})\s+([a-zа-я]{3,})\s+(20[12]\d)\b', text)
    if m:
        name=m[2].casefold()[:3].replace('мая','май')
        if name in months:
            try:
                return date(int(m[3]),months.index(name)%12+1,int(m[1]))
            except ValueError:
                pass
    try:
        return parsedate_to_datetime(text[:60]).date()
    except (TypeError, ValueError, OverflowError):
        return None


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.skip = None
        self.links, self.lines, self.paras = [], [], []
        self.active = None
        self.heading = self.title = self.date = ''
        self.part = ''
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        if self.skip:
            return
        a = dict(attrs)
        if tag in ('style','script','svg','noscript','iframe','template'):
            self.skip=tag
        elif tag=='meta':
            key = (a.get('property') or a.get('name') or '').lower()
            if key in ('article:published_time','date','pubdate','publishdate','releasedate','datepublished','publication_date'):
                self.date=self.date or a.get('content') or ''
            if key=='og:title':
                self.heading=a.get('content') or ''
        elif tag=='time' and not self.date:
            self.date=a.get('datetime') or ''
        elif tag=='a' and a.get('href'):
            self.active=[a['href'], a.get('title') or '', []]
        elif tag in ('title','h1','h2','p'):
            self.part=tag
            self.buf=[]

    def handle_endtag(self, tag):
        if self.skip:
            if self.skip==tag:
                self.skip=None
            return
        if tag=='a' and self.active:
            href,title,bits=self.active
            label=clean(' '.join(bits))
            self.links.append((href, clean(title) if len(title)>len(label) else label))
            self.active=None
        if tag==self.part:
            line=clean(''.join(self.buf))
            if tag in ('p','h2') and len(line)>=12:
                self.paras.append(line)
            elif tag=='h1' and not self.heading:
                self.heading=line
            elif tag=='title':
                self.title=line
            self.part=''

    def handle_data(self, data):
        if not self.skip:
            if self.active:
                self.active[2].append(data)
            if self.part:
                self.buf.append(data)
            if len(data.strip())>=5:
                self.lines.append(clean(data))

    def extract(self, url):
        lines=self.paras if len(''.join(self.paras))>=140 else [s for s in self.lines if len(s)>30]
        body='\n'.join(dict.fromkeys(s for s in lines if not re.search(
            r'版权所有|网站标识码|ICP备|公网安备|cookie policy|subscribe to|all rights reserved|type your search above|forgot your password|更新时间设置',s,re.I)))[:16000]
        label = clean(self.heading or self.title)[:300]
        metadata=when(self.date)
        visible=None
        for line in self.lines:
            if len(line)<90 and re.search(r'发布时间|发布日期|published|^\s*\d{1,2}[./ -](?:[a-zа-я]{3,}|\d\d)[./ -]20\d\d|^\d{4}[-年./]\d{1,2}[月./-]',line,re.I):
                visible=when(line)
                if visible:
                    break
        self.conflict=bool(visible and metadata and visible!=metadata)
        self.date_hint=when(urlsplit(url).path)
        return label,body,visible or metadata or self.date_hint


def feed_links(xml):
    if re.search(r'<!ENTITY|<!DOCTYPE',xml,re.I):
        raise ValueError('不支持含实体的订阅')
    root=ElementTree.fromstring(xml)
    for elem in root.iter():
        if elem.tag.split('}')[-1] not in ('item','entry'):
            continue
        fields={child.tag.split('}')[-1]:clean(child.text) for child in elem}
        link=next((child.get('href') for child in elem if child.tag.endswith('link') and
                   child.get('rel','alternate')=='alternate' and child.get('href')),fields.get('link'))
        if link:
            yield link,unescape(fields.get('title','')),when(fields.get('published') or fields.get('pubDate') or fields.get('updated') or '')


def listing(url, raw):
    feed=re.search(r'<(?:rss|feed|rdf:RDF)\b',raw[:1200],re.I)
    items=feed_links(raw) if feed else ((href,title,None) for href,title in Page(raw).links)
    seen=set()
    for href,title,stamp in items:
        title=clean(title)
        if len(title)<8 or href.startswith(('#','?','javascript:')):
            continue
        try:
            link=canonical(urljoin(url,href))
        except (ValueError,UnicodeError):
            continue
        path=urlsplit(link).path.lower()
        if (urlsplit(url).hostname!=urlsplit(link).hostname or link in seen or link==url
                or re.search(r'\.(pdf|jpg|png|jpeg|zip|rar|docx?|xlsx?|mp[34])$',path)):
            continue
        seen.add(link)
        yield link,title[:300],stamp


def matches(text,words):
    text=text.casefold()
    return [word for word in words if word and word.casefold() in text]
