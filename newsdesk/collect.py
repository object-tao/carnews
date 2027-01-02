import hashlib
import re
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from urllib.parse import urlsplit

from django.utils import timezone

from .models import Source, Item, Log
from .net import Reader, canonical
from .parsing import DEFAULT, Page, listing, matches, when, clean


def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()


def normalize(s):
    return re.sub(r'[\W_]+','',s.casefold())


def signature(s):
    return set(re.findall(r'(?=(...))',normalize(s)[:500]))


def similar(a,b):
    return bool(len(a)>6 and len(b)>6 and len(a & b)/len(a | b)>.64)


def filters(settings):
    return (DEFAULT + [s.strip() for s in settings.include.splitlines() if s.strip()],
            [s.strip() for s in settings.exclude.splitlines() if s.strip()])


def reason(exc):
    if type(exc) is ValueError and len(str(exc))<100:
        return str(exc)
    return type(exc).__name__+'，暂未取得有效内容'


# Navigation pages and institutional profiles can have a current footer date.
SECTIONS = re.compile(r'/(?:topic|membership|training|services|getting_around|komite|customs-info|about-us|what-we-do|comission/direction|zwfw|information/transport)(?:/|$)',re.I)
DETAIL_PREFIXES = {
    'www.iru.org':'/news-resources/newsroom/',
    'www.ela.europa.eu':'/en/news/',
    'transport.ec.europa.eu':'/news-events/news/',
    'taxation-customs.ec.europa.eu':'/news/',
    'www.lta.gov.sg':'/content/ltagov/en/newsroom/',
    'eec.eaeunion.org':'/news/',
    'www.asmap.ru':'/detail-news/',
    'bamap.org':'/information/news/',
    'fiata.org':'/n/',
}


def section(url):
    parsed=urlsplit(url)
    path=parsed.path
    prefix=DETAIL_PREFIXES.get(parsed.hostname)
    if prefix:
        return not path.startswith(prefix) or path==prefix
    return (not path.strip('/') and not parsed.query) or bool(SECTIONS.search(path))


def classify(item, settings):
    item.content_hash=digest(normalize(item.raw))
    item.retry_at=None
    warning=getattr(item,'date_warning','')
    item.note=''
    item.status='queue'
    include,exclude=filters(settings)
    text=item.raw_title+' '+item.raw
    if not item.manual and (section(item.url) or NON_NEWS.search(item.raw_title)):
        item.status,item.note='skip','来源栏目、服务页或无关内容'
    elif not item.manual and item.posted and not timezone.localdate()-timedelta(days=settings.lookback-1)<=item.posted<=timezone.localdate():
        item.status,item.note='skip','日期不在采集窗口'
    elif len(clean(item.raw))<100:
        if not item.manual and len(clean(item.raw))>=35:
            item.status,item.note='review','短公告或附件，需核对原文'
        else:
            item.status,item.note='failed','正文不足，可能为动态页面或附件。请核对原文后手动补录。'
    elif Item.objects.filter(content_hash=item.content_hash).exclude(pk=item.pk).exclude(status__in=['failed','skip','duplicate']).exists():
        item.status,item.note='duplicate','同一正文已入库'
    elif not item.manual and (matches(item.raw_title,exclude) or not matches(text,include)):
        item.status,item.note='skip','未通过关键词过滤'
    elif not item.manual and item.source.grade=='D':
        item.status,item.note='review','D 级仅作为选题线索'
    elif warning:
        item.status,item.note='review',warning
    elif not item.manual and not item.posted:
        item.status,item.note='review','未识别可靠的原文日期，需核对后再申请生成'
    else:
        pool=Item.objects.filter(created__gte=timezone.now()-timedelta(days=30)).exclude(pk=item.pk).exclude(status__in=['failed','skip','duplicate'])
        tokens=signature(item.raw_title)
        if any(similar(tokens,signature(t)) for t in pool.values_list('raw_title',flat=True)[:500]):
            item.status,item.note='duplicate','标题与既有新闻高度相似，请核对是否有新进展'


# Reject recurring navigation, job adverts and passenger-only announcements before spending AI tokens.
NON_NEWS=re.compile(
    r'国际道路运输分会$|物流企业家年会|新年贺词|临时用工|招聘|招录|人员公示|聘用|干部公示|新年寄语|团拜|走访|入围名单|客运班车|客运航线|跨境支付|考察交流|'
    r'常务理事会|年度工作会议|考核工作的公告|跨境电子商务公共服务平台|shipping a car from the us|logistics employment map|'
    r'awards|webinar|newsletter|press releases$|cross-border (?:coach|remote work)|'
    r'contact us|careers|employment by|upskill|yearbook|warehousing and|about us|inland waterway|'
    r'ассоциация международных автомобильных перевозчиков$|вакансии|трудоустройств',re.I)


def select_links(source, reader, seen, settings):
    link,raw=reader.get(source.url)
    options=list(listing(link,raw))
    if not options:
        raise ValueError('列表为空或结构已变化，请核对来源')
    include,exclude=filters(settings)
    candidates=[]
    today=timezone.localdate()
    for url,title,stamp in options:
        if section(url) or digest(url) in seen or matches(title,exclude) or NON_NEWS.search(title):
            continue
        hint=stamp or when(urlsplit(url).path)
        if hint and not today-timedelta(days=settings.lookback-1)<=hint<=today:
            continue
        hits=matches(title,include)
        if not hits or re.search(r'^(首頁|首页|about us|privacy|contact us|all news|subscribe|招聘|人事任免)',title,re.I):
            continue
        score=(len(hits)>=2,bool(hint),len(title)>20)
        candidates.append((score,url,title,stamp))
    return sorted(candidates,key=lambda v:v[0],reverse=True)[:5]


def fetch(item, reader):
    link,raw=reader.get(item.url)
    page=Page(raw)
    title,body,posted=page.extract(link)
    if page.conflict or (item.posted and posted and item.posted!=posted):
        item.date_warning='网页可见时间与元数据或订阅源日期不一致，须人工核对'
    elif not item.posted and posted and not page.date and posted==page.date_hint and not any(
            when(line)==posted for line in page.lines if len(line)<90):
        item.date_warning='仅能根据链接推断日期，须核对原文'
    if not item.raw_title or (title and len(title)>12 and not NON_NEWS.search(title) and not re.search('ассоциация международных|详细信息|Azerbaijan Republic State Customs Committee',title,re.I)):
        item.raw_title=title or item.raw_title
    item.raw=body
    item.posted=posted or item.posted
    return item


def gather(sources, seen, settings):
    # One reader per host, no database operations in worker threads.
    reader=Reader()
    results=[]
    for source in sources:
        rows=[]
        errors=[]
        try:
            for _,url,title,stamp in select_links(source,reader,seen,settings):
                try:
                    rows.append(fetch(Item(url=url,key=digest(url),source=source,region_id=source.region_id,
                                           raw_title=title,posted=stamp),reader))
                except Exception as exc:
                    errors.append(reason(exc))
        except Exception as exc:
            errors.append(reason(exc))
        results.append((source,rows,errors))
    return results


def scan(settings, sources):
    seen=set(Item.objects.values_list('key',flat=True))
    hosts=defaultdict(list)
    for source in sources:
        hosts[urlsplit(source.url).hostname].append(source)
    added=failed=0
    with ThreadPoolExecutor(max_workers=6) as pool:
        for batch in pool.map(lambda group:gather(group,seen,settings),hosts.values()):
            for source,rows,errors in batch:
                if not Source.objects.filter(pk=source.pk,enabled=True,url=source.url).exists():
                    continue
                saved=0
                for row in rows:
                    if Item.objects.filter(key=row.key).exists():
                        continue
                    classify(row,settings)
                    _,created=Item.objects.get_or_create(key=row.key,defaults={
                        key:getattr(row,key) for key in ('raw_title','url','raw','region_id','posted','content_hash','status','note','source_id')})
                    saved+=int(created)
                added+=saved
                now=timezone.now()
                bad=bool(errors and not rows)
                failed+=int(bad)
                retry=now+timedelta(minutes=20) if bad and not source.failures else None
                msg=f'新增 {saved} 条' + (f'，{len(errors)} 项异常，{errors[0]}' if errors else '')
                Source.objects.filter(pk=source.pk).update(checked=now,message=msg,failures=source.failures+1 if bad else 0,retry_at=retry)
                if errors:
                    Log.objects.create(action='来源异常',detail=source.name+' · '+msg)
    Log.objects.create(action='定时采集',detail=f'检查 {len(sources)} 个来源，新增 {added} 条，{failed} 个来源未成功')
    return added,failed


def submit(region, url='', raw='', raw_title='', posted=None):
    from .models import Settings
    from django.core.exceptions import ValidationError
    url=canonical(url) if url else ''
    raw=raw.strip()
    if not url and not raw:
        raise ValidationError('请提供新闻网址或粘贴原文。')
    key=digest(url or normalize(raw))
    item=Item(region=region,url=url,key=key,raw=raw,raw_title=raw_title,posted=posted,manual=True)
    if raw:
        classify(item,Settings.objects.get(pk=1))
        if item.status=='failed':
            raise ValidationError(item.note)
    item.full_clean()
    item.save()
    Log.objects.create(action='手动导入',item=item)
    return item
