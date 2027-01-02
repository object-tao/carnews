"""Staff-only, read-only reporting for the truck virtual host."""
from contextlib import closing
from datetime import datetime, timedelta
import sqlite3
from pathlib import Path

from django import forms
from django.conf import settings
from django.core.exceptions import PermissionDenied
from django.core.paginator import Paginator
from django.template.response import TemplateResponse
from django.utils import timezone

from .crawl_log import DATABASE, IDENTITIES, PLATFORMS, PURPOSES, RESOURCES, ZONE


def choices(values):
    return [('', '全部'), *values.items()]


class Filters(forms.Form):
    start = forms.DateField(label='开始日期（北京时间）',widget=forms.DateInput(attrs={'type':'date'}))
    end = forms.DateField(label='结束日期（含当日）',widget=forms.DateInput(attrs={'type':'date'}))
    platform = forms.ChoiceField(label='平台',choices=choices({x:x for x in PLATFORMS}),required=False)
    purpose = forms.ChoiceField(label='访问类型',choices=choices(PURPOSES),required=False)
    identity = forms.ChoiceField(label='身份核验',choices=choices(IDENTITIES),required=False)
    resource = forms.ChoiceField(label='资源类型',choices=choices(RESOURCES),required=False)
    status = forms.ChoiceField(label='响应状态',choices=choices({
        '2xx':'2xx 成功','3xx':'3xx 重定向','4xx':'4xx 请求错误','5xx':'5xx 服务错误'}),required=False)
    q = forms.CharField(label='页面路径',max_length=200,required=False,
                        widget=forms.TextInput(attrs={'placeholder':'如 /routes/、/resources/3d/'}))

    def clean(self):
        data=super().clean()
        if data.get('start') and data.get('end'):
            if data['start']>data['end']:
                raise forms.ValidationError('开始日期应早于或等于结束日期。')
            if data['start'].year<1970 or data['end'].year>9998:
                raise forms.ValidationError('请选择有效日期。')
        return data


METRICS="""
    COUNT(*) AS hits,
    COUNT(*) FILTER(WHERE resource='page' AND purpose!='ref') AS pages,
    COUNT(DISTINCT path) FILTER(WHERE resource='page' AND purpose!='ref') AS paths,
    COUNT(DISTINCT path) FILTER(WHERE resource='page' AND purpose!='ref' AND status BETWEEN 200 AND 299) AS success,
    COUNT(*) FILTER(WHERE identity='verified') AS verified,
    COUNT(*) FILTER(WHERE identity='declared') AS declared,
    COUNT(*) FILTER(WHERE identity='mismatch') AS mismatch,
    COUNT(*) FILTER(WHERE resource='meta') AS metadata,
    COUNT(*) FILTER(WHERE resource='asset') AS assets,
    COUNT(*) FILTER(WHERE resource='page' AND purpose IN ('ai','user')) AS ai,
    COUNT(*) FILTER(WHERE purpose='ref') AS referrals,
    COUNT(*) FILTER(WHERE status BETWEEN 400 AND 499) AS client_errors,
    COUNT(*) FILTER(WHERE status BETWEEN 500 AND 599) AS server_errors
"""


def timestamp(value):
    return datetime.fromtimestamp(value,ZONE) if value is not None else None


def midnight(day):
    return int(datetime.combine(day,datetime.min.time(),tzinfo=ZONE).timestamp())


def report(conn,data,number,size):
    where=['at>=?','at<?']
    params=[midnight(data['start']),midnight(data['end']+timedelta(days=1))]
    for key in ('platform','purpose','identity','resource'):
        if data[key]:
            where.append(key+'=?')
            params.append(data[key])
    if data['status']:
        where.append('status BETWEEN ? AND ?')
        base=int(data['status'][0])*100
        params.extend([base,base+99])
    if data['q']:
        where.append('instr(lower(path),lower(?))>0')
        params.append(data['q'])

    def rows(columns,tail='',extra=()):
        sql='SELECT '+columns+' FROM event WHERE '+' AND '.join(where)+' '+tail
        result=[]
        for row in conn.execute(sql,(*params,*extra)):
            entry=dict(row)
            for field in ('at','checked','first_at','last_at'):
                if field in entry:
                    entry[field]=timestamp(entry[field])
            for field,labels in [('purpose',PURPOSES),('identity',IDENTITIES),('resource',RESOURCES)]:
                if field in entry:
                    entry[field+'_label']=labels.get(entry[field],'其他')
            result.append(entry)
        return result

    counts=rows(METRICS)[0]
    platforms=rows('platform, min(at) first_at, max(at) last_at,'+METRICS,
                   'GROUP BY platform ORDER BY hits DESC,platform')
    days=rows("date(at,'unixepoch','+8 hours') AS day,"+METRICS,'GROUP BY day ORDER BY day')
    peak=max([1]+[d['hits'] for d in days])
    for day in days:
        day['height']=max(2,round(100*day['hits']/peak))
    paths=rows('path,resource,count(*) hits,sum(status>=400) errors,max(at) last_at',
               'GROUP BY path,resource ORDER BY hits DESC,last_at DESC,path LIMIT 30')
    errors=rows('platform,path,resource,status,count(*) hits,max(at) last_at',
                'AND status>=400 GROUP BY platform,path,resource,status '
                'ORDER BY (status>=500) DESC,hits DESC,last_at DESC LIMIT 30')
    page=Paginator(range(counts['hits']),size).get_page(number)
    events=rows('*','ORDER BY at DESC,id DESC LIMIT ? OFFSET ?',(size,(page.number-1)*size))
    cards=[('总请求',counts['hits']),('爬虫网页请求',counts['pages']),
           ('成功网页路径（2xx）',counts['success']),('已核验请求',counts['verified']),
           ('抓取导引请求',counts['metadata']),
           ('4xx / 5xx 请求',f"{counts['client_errors']} / {counts['server_errors']}"),
           ('AI 搜索及用户触发网页',counts['ai']),('AI 来源访问',counts['referrals'])]
    return dict(counts=counts,cards=cards,platforms=platforms,days=days,paths=paths,errors=errors,page=page,events=events)


def dashboard(model_admin,request):
    if not request.user.is_superuser:
        raise PermissionDenied
    size=request.GET.get('size','20')
    size=int(size) if size in ('20','50','100') else 20
    ctx={**model_admin.admin_site.each_context(request),'title':'搜索与 AI 抓取监测',
         'sizes':[20,50,100],'size':size}
    today=timezone.localdate(timezone=ZONE)
    data=request.GET.copy()
    period=data.get('range')
    if period in ('7','30','all') or 'start' not in data:
        data['start']=(today-timedelta(days=6 if period=='7' else 29)).isoformat()
    if period in ('7','30','all') or 'end' not in data:
        data['end']=today.isoformat()
    try:
        db=Path(getattr(settings,'CRAWL_DB',DATABASE))
        with closing(sqlite3.connect(db.as_uri()+'?mode=ro',uri=True,timeout=3)) as conn:
            conn.row_factory=sqlite3.Row
            conn.execute('PRAGMA query_only=ON')
            conn.execute('BEGIN')
            state=conn.execute('SELECT * FROM sync WHERE id=1').fetchone()
            if state:
                start=timestamp(state['started'])
                synced=timestamp(state['refreshed'])
                ctx.update(first=start,last=timestamp(state['ended']),synced=synced,files=state['files'],
                           warnings=state['warnings'],stale=timezone.now()-synced>timedelta(minutes=20))
                if period=='all':
                    data['start']=start.date().isoformat()
                ctx['form']=Filters(data,label_suffix='')
                if ctx['form'].is_valid():
                    ctx.update(report(conn,ctx['form'].cleaned_data,request.GET.get('page'),size))
    except (sqlite3.Error, OSError):
        ctx['unavailable']=True
    if 'form' not in ctx:
        ctx['form']=Filters(data,label_suffix='')
    return TemplateResponse(request,'admin/searchops/monitor.html',ctx)
