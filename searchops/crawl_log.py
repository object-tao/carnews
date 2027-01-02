"""Truck-only log reader. Runs independently of Django with the Python standard library."""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack, closing
from datetime import datetime, timedelta, timezone
import gzip
from hashlib import sha256
from ipaddress import ip_address, ip_network
import json
import os
from pathlib import Path
import re
import socket
import sqlite3
import stat
import time
import zlib
from urllib.parse import parse_qs, urlsplit
from urllib.request import HTTPRedirectHandler, build_opener

DATABASE = Path('/var/lib/kunteng-truck-crawl/monitor.sqlite3')
ZONE = timezone(timedelta(hours=8))
LOG = re.compile(r'truck\.diwuzhou\.cn\.access\.log(?:\.(\d+)(?:\.gz)?)?')
LINE = re.compile(r'^(\S+) \S+ \S+ \[([^\]]+)\] "([A-Z]{3,10}) (/\S*) HTTP/[\d.]+" '
                  r'(\d{3}) \S+ "([^"]*)" "([^"]*)"(?: [\d.]+)?$')
PURPOSES = {'search':'搜索引擎', 'ai':'AI 搜索', 'user':'AI 用户触发', 'training':'训练或数据采集',
            'ref':'AI 来源访问', 'other':'用途未确认'}
IDENTITIES = {'verified':'已核验', 'declared':'仅声明身份', 'mismatch':'核验不匹配', 'ref':'来源声明'}
RESOURCES = {'page':'网页','asset':'静态资源','meta':'robots、站点地图与导引','hidden':'内部或敏感路径（已隐藏）'}
# Only canonical labels are saved, never the raw user-agent string.
AGENTS = {
    'OAI-SearchBot': ('OpenAI / ChatGPT','ai'), 'ChatGPT-User': ('OpenAI / ChatGPT','user'),
    'GPTBot': ('OpenAI / ChatGPT','training'), 'Claude-SearchBot': ('Anthropic / Claude','ai'),
    'Claude-User': ('Anthropic / Claude','user'), 'ClaudeBot': ('Anthropic / Claude','training'),
    'PerplexityBot': ('Perplexity','ai'), 'Perplexity-User': ('Perplexity','user'),
    'Googlebot': ('Google','search'), 'GoogleOther': ('Google','other'), 'bingbot': ('Bing','search'),
    'Baiduspider': ('百度','search'), 'YandexBot': ('Yandex','search'), 'Applebot': ('Apple','search'),
    'Bytespider': ('字节跳动','other'), 'DeepSeekBot': ('DeepSeek','other'),
    'Sogou web spider': ('搜狗','search'), 'Sogou inst spider': ('搜狗','search'),
    '360Spider': ('360','search'), 'YisouSpider': ('神马','search'),
    'DuckDuckBot': ('DuckDuckGo','search'), 'DuckAssistBot': ('DuckDuckGo','ai'),
    'CCBot': ('Common Crawl','training'), 'Amazonbot': ('Amazon','other'),
    'meta-externalagent': ('Meta','other'), 'meta-externalfetcher': ('Meta','user'),
}
SITES = {
    'chatgpt.com':'OpenAI / ChatGPT', 'chat.openai.com':'OpenAI / ChatGPT', 'claude.ai':'Anthropic / Claude',
    'perplexity.ai':'Perplexity', 'gemini.google.com':'Google', 'copilot.microsoft.com':'Bing',
    'doubao.com':'字节跳动', 'yuanbao.tencent.com':'腾讯元宝', 'kimi.moonshot.cn':'Kimi', 'kimi.com':'Kimi',
    'chat.deepseek.com':'DeepSeek', 'tongyi.aliyun.com':'阿里千问', 'qianwen.com':'阿里千问',
}
PLATFORMS = sorted(set(SITES.values()) | {platform for platform,_ in AGENTS.values()})
BOT = re.compile(r'(?<![a-z0-9])('+'|'.join(map(re.escape,AGENTS))+r')(?![a-z0-9])',re.I)
CANONICAL = {n.casefold():n for n in AGENTS}
DNS = {'Baiduspider':('.baidu.com','.baidu.jp'),'Googlebot':('.googlebot.com',),'bingbot':('.search.msn.com',)}
FEEDS = {
    'Googlebot':'https://developers.google.cn/static/crawling/ipranges/common-crawlers.json',
    'GPTBot':'https://openai.com/gptbot.json', 'ChatGPT-User':'https://openai.com/chatgpt-user.json',
    'OAI-SearchBot':'https://openai.com/searchbot.json',
    'Applebot':'https://search.developer.apple.com/applebot.json',
    'PerplexityBot':'https://www.perplexity.ai/perplexitybot.json',
    'Perplexity-User':'https://www.perplexity.ai/perplexity-user.json',
}
ASSET = re.compile(r'\.(?:css|js|ico|svg|png|jpe?g|gif|webp|woff2?|ttf|avif|map|glb|wasm)$',re.I)
PUBLIC = re.compile(r'/(?:|(?:routes|resources|prices|faq|news|articles|article-images|download|about|contact|static)'
                    r'(?:/[\w.-]+)*/?|favicon\.ico|robots\.txt|sitemap[\w.-]*\.xml|llms(?:-full)?\.txt)')
SENSITIVE = re.compile(r'/(?:admin|preview|api|export|private|login|reset|token|internal|integrations)(?:/|$)'
                       r'|(?:^|/)\.|[a-f0-9]{24,}|\d{11,}',re.I)


def location(path):
    if len(path)>350 or not PUBLIC.fullmatch(path) or SENSITIVE.search(path):
        return '/[hidden]', 'hidden'
    if path in ('/robots.txt','/llms.txt','/llms-full.txt') or path.startswith('/sitemap'):
        return path,'meta'
    if path.startswith(('/static/','/article-images/','/download/')) or ASSET.search(path) or path.endswith(('/image/','/qr/')):
        return path,'asset'
    return path,'page'


def identify(agent,ref,query,resource):
    match=BOT.search(agent)
    if match:
        label=CANONICAL[match[1].casefold()]
        return (*AGENTS[label],label,'')
    if resource!='page' or re.search(r'bot|crawl|spider|curl|headless|python',agent,re.I):
        return
    host=(urlsplit(ref).hostname or '').lower()
    for site,platform in SITES.items():
        if host==site or host.endswith('.'+site):
            return platform,'ref','Referer',site
    utm=parse_qs(query,max_num_fields=50).get('utm_source',[''])[0].lower()
    if utm in SITES:
        return SITES[utm],'ref','UTM',utm


def read_line(line):
    m=LINE.fullmatch(line.decode('utf-8','replace').rstrip())
    if not m:
        return None,None
    address,stamp,method,url,status,ref,agent=m.groups()
    try:
        at=int(datetime.strptime(stamp,'%d/%b/%Y:%H:%M:%S %z').timestamp())
    except (ValueError,OverflowError):
        return None,None
    try:
        target=urlsplit(url)
        if target.netloc or not target.path.startswith('/'):
            return at,None
        path,resource=location(target.path)
        match=identify(agent,ref,target.query,resource)
        if match:
            ip=ip_address(address)
            mask=str(ip_network(f'{ip}/{24 if ip.version==4 else 48}',strict=False))
            return at,(at,*match,path,resource,int(status),method,mask,ip)
    except (ValueError,KeyError):
        pass
    return at,None


class DirectOnly(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None


def get_ranges(name):
    with build_opener(DirectOnly).open(FEEDS[name],timeout=6) as response:
        records=json.loads(response.read(2_000_000))['prefixes']
    nets=[ip_network(row.get('ipv4Prefix') or row['ipv6Prefix']) for row in records]
    if not nets or any(not net.prefixlen for net in nets):
        raise ValueError('empty list or default network')
    return nets


def check_dns(key):
    name,ip=key
    try:
        ptr=socket.gethostbyaddr(str(ip))[0].lower().rstrip('.')
        if not ptr.endswith(DNS[name]):
            return 'mismatch','反向 DNS 域名与平台规则不符'
        addresses=socket.getaddrinfo(ptr+'.',None)
        if any(ip_address(row[4][0])==ip for row in addresses):
            return 'verified','反向 DNS 域名匹配，正向解析回到来源地址'
        return 'mismatch','正向 DNS 未解析回来源地址'
    except (OSError,ValueError):
        return 'declared','DNS 核验未完成'


def verify(conn,requests,now,network):
    keys=Counter((row[3],row[-1]) for row in requests if row[2]!='ref')
    verdict={k:('declared','仅识别到客户端标识，缺少独立核验依据') for k in keys}
    if not network:
        return verdict
    def feed(agent):
        return 'Googlebot' if agent=='GoogleOther' else agent

    # Prefer the platform list for high-volume Google requests. Use DNS for
    # Googlebot if unavailable, and reserve the rest for the busiest sources.
    for name in {feed(key[0]) for key in keys}&FEEDS.keys():
        saved=conn.execute('SELECT updated,ranges FROM feed WHERE agent=?',(name,)).fetchone()
        try:
            if saved and now-saved[0]<86400:
                nets=list(map(ip_network,json.loads(saved[1])))
            else:
                nets=get_ranges(name)
                conn.execute('INSERT OR REPLACE INTO feed VALUES (?,?,?)',
                             (name,now,json.dumps(list(map(str,nets)))))
        except (ValueError,KeyError,TypeError,AttributeError,OSError):
            continue
        for key in keys:
            if feed(key[0])==name:
                if any(key[1] in net for net in nets):
                    verdict[key]=('verified','来源地址匹配该标识公布的 IP 段')
                else:
                    verdict[key]=('mismatch','来源地址与核验时的公开 IP 段不匹配')
    dns=[k for k,_ in keys.most_common() if k[0] in DNS and k[1].is_global
         and not k[1].is_multicast and verdict[k][0]=='declared'][:512]
    with ThreadPoolExecutor(max_workers=10) as pool:
        jobs={k:pool.submit(check_dns,k) for k in dns}
        for key,job in jobs.items():
            verdict[key]=job.result()
    return verdict


SCHEMA="""
CREATE TABLE IF NOT EXISTS feed(agent TEXT PRIMARY KEY, updated INTEGER, ranges TEXT);
CREATE TABLE IF NOT EXISTS cursor_log(first TEXT PRIMARY KEY, pos INTEGER, archive TEXT);
CREATE TABLE IF NOT EXISTS sync(id INTEGER PRIMARY KEY, started INTEGER, ended INTEGER,
                               refreshed INTEGER, files INTEGER, warnings INTEGER);
CREATE TABLE IF NOT EXISTS event(
  id INTEGER PRIMARY KEY, at INTEGER, platform TEXT, purpose TEXT, agent TEXT, origin TEXT, path TEXT,
  resource TEXT, status INTEGER, method TEXT, mask TEXT, identity TEXT, reason TEXT, checked INTEGER
);
CREATE INDEX IF NOT EXISTS event_time ON event(at);
"""


def open_sources(stack,directory):
    result=[]
    for file in directory.iterdir():
        match=LOG.fullmatch(file.name)
        if not match or file.is_symlink() or not file.is_file():
            continue
        try:
            flags=os.O_RDONLY|getattr(os,'O_NOFOLLOW',0)|getattr(os,'O_NONBLOCK',0)|getattr(os,'O_BINARY',0)
            fd=os.open(file,flags)
        except FileNotFoundError:
            continue   # nginx rotated between listing and open
        if not stat.S_ISREG(os.fstat(fd).st_mode):
            os.close(fd)
            continue
        stream=stack.enter_context(os.fdopen(fd,'rb'))
        result.append((int(match[1] or 0),file.suffix=='.gz',stream))
    return sorted(result,key=lambda row:row[0],reverse=True)


def read_more(db,stream,archive):
    # Match a log across rename and gzip. Offsets are uncompressed bytes and
    # advance only after a complete line, not after each distinct request.
    first=stream.readline(131072)
    if not first.endswith(b'\n'):
        if len(first)==131072:
            raise ValueError('unexpected initial line')
        return [],[]
    key=sha256(first).hexdigest()
    previous=db.execute('SELECT pos,archive FROM cursor_log WHERE first=?',(key,)).fetchone()
    if previous and archive and previous[1]==archive:
        return [],[]
    pos=previous[0] if previous else 0
    stream.seek(pos)
    dates,events=[],[]
    while True:
        line=stream.readline(131072)
        if not line:
            break
        if not line.endswith(b'\n'):
            if len(line)<131072:
                break
            while line and not line.endswith(b'\n'):
                line=stream.readline(131072)
            if not line:
                break
        else:
            at,entry=read_line(line)
            if at is not None:
                dates.append(at)
            if entry:
                events.append(entry)
        pos=stream.tell()
    db.execute('INSERT OR REPLACE INTO cursor_log VALUES(?,?,?)',(key,pos,archive))
    return dates,events


def collect(sources,database,network=True):
    if not sources:
        raise RuntimeError('no truck access logs')
    with closing(sqlite3.connect(database,timeout=10)) as db, db:
        db.executescript(SCHEMA)
        db.execute('BEGIN IMMEDIATE')
        old=db.execute('SELECT started,ended FROM sync WHERE id=1').fetchone()
        coverage=[stamp for stamp in (old or []) if stamp is not None]
        requests=[]
        warnings=0
        for _,compressed,raw in sources:
            try:
                if compressed:
                    info=os.fstat(raw.fileno())
                    with gzip.GzipFile(fileobj=raw) as stream:
                        dates,rows=read_more(db,stream,f'{info.st_size}/{info.st_mtime_ns}')
                else:
                    dates,rows=read_more(db,raw,'')
            except (OSError,EOFError,ValueError,zlib.error):
                warnings+=1
                continue
            if dates:
                coverage.extend((min(dates),max(dates)))
            requests.extend(rows)
        if warnings==len(sources) or not coverage:
            raise RuntimeError('no usable log data')
        verdict=verify(db,requests,int(time.time()),network)
        now=int(time.time())
        for row in requests:
            if row[2]=='ref':
                evidence=('ref',row[3]+' 来源标记，仅表示请求来源',None)
            else:
                result=verdict[row[3],row[-1]]
                evidence=(*result,now if result[0]!='declared' else None)
            db.execute('INSERT INTO event VALUES (NULL,?,?,?,?,?,?,?,?,?,?,?,?,?)',(*row[:-1],*evidence))
        db.execute('INSERT OR REPLACE INTO sync VALUES(1,?,?,?,?,?)',
                   (min(coverage),max(coverage),now,len(sources),warnings))
        return len(requests)


if __name__=='__main__':
    import fcntl
    import pwd
    account=pwd.getpwnam('kunteng-crawl')
    with ExitStack() as files:
        sources=open_sources(files,Path('/var/log/nginx'))
        # Only opening the fixed virtual host's logs requires privilege.
        os.setgroups([])
        os.setgid(account.pw_gid)
        os.setuid(account.pw_uid)
        os.umask(0o027)
        lock=files.enter_context(DATABASE.with_suffix('.lock').open('a+b'))
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        print('New monitor events:',collect(sources,DATABASE))
