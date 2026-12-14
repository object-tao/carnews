"""Shared public URL, pagination and evidence metadata rules."""
import json
from urllib.parse import urlencode
from django.conf import settings
from django.core.paginator import Paginator, InvalidPage
from django.http import Http404
from django.templatetags.static import static

DESCRIPTIONS={
    'home':'深圳昆腾提供中国出发至中亚、欧洲及英国、俄罗斯与白俄罗斯、东南亚的国际公路货物整车运输服务，并整理口岸动态、参考运价与运输知识。',
    'about':'了解深圳市昆腾电子商务有限公司与 Quantum 国际公路整车运输服务，查看业务区域、合作方式及公开联系方式。',
    'contact':'联系深圳昆腾，提交起讫地、货物尺寸重量、车型、装卸条件和计划出货日期，咨询跨境公路整车运输方案与正式报价。',
    'routes':'查看中国出发至中亚、欧洲及英国、俄罗斯与白俄罗斯、东南亚的国际公路整车运输线路、适用条件及相关资料。',
    'news':'查阅跨境卡车运输行业资讯、欧洲口岸排队、霍尔果斯放行、哈萨克斯坦口岸预约日报及按日期整理的参考运价。',
    'resources':'按类型与国家查阅陆路口岸、货运车型、运输线路、桥梁节点、大件配载与运输知识，核对资料来源和适用条件。',
    'prices':'查询霍尔果斯及国际公路整车参考运价，比较报价日期、城市和车型，核对币种、每车计价、费用范围与报价有效期。',
}

def absolute(path): return settings.SITE_URL+path

def schema_json(value): return json.dumps(value,ensure_ascii=False).replace('<','\\u003c')

def public_page(items,number,size):
    raw=str(number or '1')
    if not raw.isascii() or not raw.isdigit() or len(raw)>7 or int(raw)<1: raise Http404
    try: return Paginator(items,size).page(int(raw))
    except InvalidPage: raise Http404 from None

def canonical(request,keys=()):
    params={}
    for key in keys:
        value=request.GET.get(key,'')
        if key.endswith('page') and value.isascii() and value.isdigit(): value=str(int(value))
        if value and not (key.endswith('page') and value=='1'): params[key]=value
    return absolute(request.path)+('?' + urlencode(params) if params else '')

def organization(site):
    result={'@type':'Organization','@id':absolute('/#organization'),'name':site.brand,'legalName':site.company,'url':absolute('/'),'logo':absolute(static('logo.png'))}
    if site.phone: result['telephone']=site.phone
    return result

def breadcrumb_schema(items):
    return schema_json({'@context':'https://schema.org','@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':i,'name':name,'item':absolute(url)} for i,(name,url) in enumerate(items,1)]})
