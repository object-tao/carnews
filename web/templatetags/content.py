import bleach
import markdown
from django import template
from django.utils.html import linebreaks
from django.utils.safestring import mark_safe
register = template.Library()

@register.simple_tag
def country_link(item,country):
    from urllib.parse import urlencode
    if item.kind=='news' and item.category=='口岸动态':
        from cgr.catalog import COUNTRIES
        names={name:code for code,name in COUNTRIES}
        names.update({'中国':'cn','哈萨克斯坦':'kz','波兰':'pl','拉脱维亚':'lv','白俄罗斯':'by'})
        code=country.slug.removeprefix('cgr-') if country.slug.startswith('cgr-') else names.get(country.name,'')
        return '/news/border-updates/'+('?' + urlencode({'country':code}) if code else '')
    if item.kind=='news' and item.category!='参考运价':
        return '/news/?'+urlencode({'country':country.slug})
    return ('/prices/' if item.kind=='news' and item.category=='参考运价' else '/resources/')+'?'+urlencode({'country':country.slug})

@register.filter
def article_body(article):
    if article.body_format != 'markdown':
        return mark_safe(linebreaks(article.body, autoescape=True))
    html = markdown.markdown(article.body, extensions=['tables','fenced_code','sane_lists'])
    # User files and administrator content are untrusted HTML. Only editorial formatting survives.
    html = bleach.clean(html, tags=['p','br','h2','h3','h4','ul','ol','li','strong','em','blockquote','table','thead','tbody','tr','th','td','a','pre','code','hr'], attributes={'a':['href','title']}, protocols=['https','http'], strip=True)
    return mark_safe(html)
