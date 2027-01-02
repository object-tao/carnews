"""Public HTTPS only. Resolve once and connect to that address, including on redirects."""
import codecs
import gzip
import io
import http.client
import ipaddress
import re
import socket
import ssl
import time
from urllib.parse import urlsplit, urlunsplit, urljoin, quote, parse_qsl, urlencode
from urllib.robotparser import RobotFileParser

BOT = 'QuantumTruckNews'
LIMIT = 2_000_000


def canonical(raw):
    p = urlsplit(raw.strip())
    host = (p.hostname or '').encode('idna').decode().lower()
    if (p.scheme != 'https' or not host or not re.fullmatch(r'[a-z0-9.-]+', host)
            or '.' not in host or p.port not in (443, None) or p.username is not None
            or len(raw)>950 or any(c in raw for c in '\r\n\\')):
        raise ValueError('仅接受公网 HTTPS 网址')
    params = [(k,v) for k,v in parse_qsl(p.query, keep_blank_values=True, max_num_fields=40)
              if not k.lower().startswith(('utm_', 'gclid','fbclid'))]
    url = urlunsplit(('https',host,quote(p.path or '/',safe='/%:;@!$&()*+,=-._~'),urlencode(params),''))
    if len(url)>1000:
        raise ValueError('链接过长')
    return url


def addresses(host):
    infos = socket.getaddrinfo(host,443,type=socket.SOCK_STREAM)
    for *_,addr in infos:
        ip = ipaddress.ip_address(addr[0])
        if (not ip.is_global or ip.is_multicast or ip.is_reserved or
                (ip.version==6 and (ip.ipv4_mapped or ip.sixtofour or ip.teredo or ip in ipaddress.ip_network('64:ff9b::/96')))):
            raise ValueError('非公网地址')
    return sorted(infos, key=lambda x:x[0]!=socket.AF_INET)


def request(url):
    p = urlsplit(url)
    infos = addresses(p.hostname)
    connection = http.client.HTTPSConnection(p.hostname,timeout=9,context=ssl.create_default_context())

    def pinned(*args, **kwargs):
        family,kind,proto,_,target = infos[0]
        sock = socket.socket(family,kind,proto)
        try:
            sock.settimeout(9)
            sock.connect(target)
            return sock
        except Exception:
            sock.close()
            raise
    connection._create_connection = pinned
    try:
        connection.request('GET',urlunsplit(('', '', p.path,p.query,'')),
                           headers={'User-Agent':BOT+'/1.0 (+https://truck.diwuzhou.cn/contact/)',
                                    'Accept':'text/html, application/rss+xml, application/atom+xml, application/xml, text/plain'})
        response = connection.getresponse()
        if response.status != 200:
            return response.status,response.getheader('Location','')
        encoding=response.getheader('Content-Encoding','identity')
        if encoding not in ('identity','gzip'):
            raise ValueError('不支持压缩传输')
        mime = response.headers.get_content_type()
        if not (mime.startswith('text/') or 'xml' in mime):
            raise ValueError('仅支持网页或订阅源')
        data = response.read(LIMIT+1)
        if len(data)>LIMIT:
            raise ValueError('页面过大')
        if encoding=='gzip':
            data=gzip.GzipFile(fileobj=io.BytesIO(data)).read(LIMIT+1)
            if len(data)>LIMIT:
                raise ValueError('页面过大')
        enc = response.headers.get_content_charset()
        declared = re.search(br'charset\s*=\s*["\x27]?([\w-]+)',data[:4000],re.I)
        if not enc and declared:
            enc=declared.group(1).decode('ascii','ignore')
        try:
            codec=codecs.lookup(enc or 'utf8').name
        except LookupError:
            codec='utf-8'
        if codec not in ('utf-8','gbk','gb2312','gb18030','cp1251','iso8859-1','iso8859-2','cp1252','cp874','big5'):
            codec='utf-8'
        return 200,data.decode(codec,'replace')
    finally:
        connection.close()


class Reader:
    def __init__(self):
        self.policies = {}
        self.last = {}

    def get(self, url, host=None):
        for _ in range(4):
            url = canonical(url)
            p = urlsplit(url)
            if host and host != p.hostname:
                raise ValueError('站外跳转，暂停采集')
            host = p.hostname
            if host not in self.policies:
                robots = RobotFileParser()
                rules = 'https://'+host+'/robots.txt'
                code,text = request(rules)
                if code in (301,302,307,308) and text:
                    target=canonical(urljoin(rules,text))
                    if urlsplit(target).hostname==host:
                        code,text=request(target)
                if code not in (200,404,410):
                    raise ValueError(f'robots.txt HTTP {code}')
                robots.parse(text.splitlines() if code==200 else [])
                self.policies[host] = robots
                self.last[host] = time.monotonic()
            robots = self.policies[host]
            if not robots.can_fetch(BOT,url):
                raise ValueError('来源禁止自动访问')
            rate = robots.request_rate(BOT)
            delay = max(1.2, robots.crawl_delay(BOT) or 0, rate.seconds/rate.requests if rate and rate.requests else 0)
            if delay>10:
                raise ValueError('来源限频，需单独设置低频采集')
            time.sleep(max(0,self.last[host]+delay-time.monotonic()))
            self.last[host] = time.monotonic()
            code,body = request(url)
            if code in (301,302,303,307,308) and body:
                url=urljoin(url,body)
                continue
            if code!=200:
                raise ValueError(f'HTTP {code}')
            return url,body
        raise ValueError('重定向过多')
