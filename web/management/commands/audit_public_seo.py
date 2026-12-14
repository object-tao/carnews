"""Audit every advertised URL through the actual anonymous Django response."""
from html.parser import HTMLParser
import json
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET
from django.conf import settings
from django.core.management.base import BaseCommand,CommandError
from django.test import Client,override_settings


class Head(HTMLParser):
    def __init__(self): super().__init__();self.canonical=[];self.robots=[];self.description=[]
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if tag=='link' and attrs.get('rel')=='canonical': self.canonical.append(attrs.get('href',''))
        if tag=='meta':
            if attrs.get('name')=='robots': self.robots.append(attrs.get('content','').lower())
            if attrs.get('name')=='description': self.description.append(attrs.get('content',''))


class Command(BaseCommand):
    help='Validate all sitemap HTML URLs: unique local canonical, HTTP 200, indexable, public metadata.'
    def handle(self,*args,**options):
        host=urlsplit(settings.SITE_URL).netloc
        issues=[]
        with override_settings(ALLOWED_HOSTS=[*settings.ALLOWED_HOSTS,host]):
            client=Client(HTTP_HOST=host)
            xml=client.get('/sitemap.xml',secure=True)
            if xml.status_code!=200: raise CommandError('Sitemap does not return 200.')
            urls=[node.text for node in ET.fromstring(xml.content).iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
            if len(urls)!=len(set(urls)): issues.append({'error':'Duplicate sitemap URL'})
            for url in urls:
                parts=urlsplit(url)
                if parts.scheme!='https' or parts.netloc!=host or parts.query or parts.fragment:
                    issues.append({'url':url,'error':'Noncanonical sitemap address'});continue
                response=client.get(parts.path,secure=True)
                if response.status_code!=200:
                    issues.append({'url':url,'status':response.status_code});continue
                parser=Head();parser.feed(response.content.decode())
                if parser.canonical!=[url]: issues.append({'url':url,'error':'Canonical mismatch','canonical':parser.canonical})
                robots=','.join(parser.robots)+','+response.get('X-Robots-Tag','').lower()
                if 'noindex' in robots: issues.append({'url':url,'error':'Noindex URL in sitemap'})
                if len(parser.description)!=1 or not parser.description[0]: issues.append({'url':url,'error':'Missing or duplicate description'})
        self.stdout.write(json.dumps({'urls':len(urls),'issues':issues},ensure_ascii=False))
        if issues: raise CommandError('Public sitemap audit failed.')
