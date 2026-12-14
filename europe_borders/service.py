"""Signed relay ingestion, deduplicated observations and daily snapshot publication."""
from datetime import datetime, timedelta
import base64
import gzip
import hashlib
import io
import json
from pathlib import Path
from uuid import UUID
from zoneinfo import ZoneInfo
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from .models import Checkpoint, CollectionRun, CollectorSettings, DailyReport, Observation
from .parser import PORTS, SOURCE_URL, SourceError, parse_bulletins

BEIJING = ZoneInfo('Asia/Shanghai')


def settings_row(): return CollectorSettings.objects.get_or_create(pk=1)[0]


def active_ports(): return Checkpoint.objects.filter(enabled=True).select_related('country', 'article')


def latest_observations(*, cutoff=None, country=''):
    result=[]
    for port in active_ports():
        if country and port.country.slug != country: continue
        qs=Observation.objects.filter(checkpoint=port)
        if cutoff: qs=qs.filter(first_seen__lte=cutoff)
        item=qs.order_by('-source_published_at','-pk').first()
        result.append((port,item))
    return result


def decode_html(payload):
    if payload.get('source_url') != SOURCE_URL or payload.get('version') != 1: raise SourceError('采集来源或协议版本不匹配。')
    encoded=payload.get('html_gzip_base64', '')
    if not isinstance(encoded,str) or len(encoded)>1500000: raise SourceError('源站归档大小异常。')
    try:
        with gzip.GzipFile(fileobj=io.BytesIO(base64.b64decode(encoded, validate=True))) as stream:
            raw=stream.read(1500001)
        if len(raw)>1500000: raise SourceError('源站页面超出大小限制。')
        return raw.decode('utf-8-sig')
    except (ValueError,OSError,EOFError,UnicodeError): raise SourceError('源站归档格式无效。') from None


def ingest(payload, *, body_hash, now=None):
    now=now or timezone.now()
    config=settings_row()
    if not config.enabled: return None, False
    try:
        if not isinstance(payload.get('delivery_id'),str) or not isinstance(payload.get('fetched_at'),str): raise ValueError()
        delivery_id=UUID(payload['delivery_id'])
        fetched=datetime.fromisoformat(payload['fetched_at'].replace('Z','+00:00'))
        if fetched.utcoffset() is None or not now-timedelta(minutes=20)<=fetched<=now+timedelta(minutes=5): raise ValueError()
    except (ValueError,TypeError,KeyError): raise SourceError('回传标识或实际采集时间无效。') from None
    existing=CollectionRun.objects.filter(delivery_id=delivery_id).first()
    if existing:
        if existing.body_hash != body_hash: raise SourceError('同一任务标识的回传内容不一致。')
        return existing, False
    run=CollectionRun.objects.create(delivery_id=delivery_id,body_hash=body_hash,received_at=now,fetched_at=fetched,status='failed')
    try:
        if payload.get('error'): raise SourceError('官方来源采集失败，保留此前有效数据。请在采集任务中重试。')
        html=decode_html(payload)
        raw=html.encode()
        run.source_hash=hashlib.sha256(raw).hexdigest()
        run.raw_path=f'cgr/europe/raw/{now.astimezone(BEIJING):%Y/%m}/{delivery_id}.html.gz'
        destination=settings.DATA_DIR/run.raw_path
        destination.parent.mkdir(parents=True,exist_ok=True)
        destination.write_bytes(gzip.compress(raw))
        ports=list(active_ports())
        mapping={port.slug:{'aliases':[name.casefold() for name in port.aliases]} for port in ports}
        if not mapping: raise SourceError('尚未启用监测口岸。')
        rows=parse_bulletins(html,now=now,ports=mapping)
        rows=[row for row in rows if datetime.fromisoformat(row['source_published_at'])<=now+timedelta(minutes=5)]
        if not rows: raise SourceError('官方来源未提供时间有效的目标口岸通报。')
        known={port.slug:port for port in ports}
        with transaction.atomic():
            if not settings_row().enabled: raise SourceError('管理员已暂停监测，本轮未写入快照。')
            observations=[]
            for row in rows:
                values={key:row[key] for key in ['queue_count','queue_qualifier','throughput_24h','throughput_window','source_published_at','source_clock','source_url','source_excerpt']}
                values['source_published_at']=datetime.fromisoformat(values['source_published_at'])
                semantic={key:row[key] for key in row if key!='source_excerpt'}
                fingerprint=hashlib.sha256(json.dumps(semantic,ensure_ascii=False,sort_keys=True).encode()).hexdigest()
                obs,created=Observation.objects.get_or_create(fingerprint=fingerprint,defaults={'checkpoint':known[row['port']],'first_seen':fetched,'last_seen':fetched,**values})
                if not created and obs.last_seen<fetched: Observation.objects.filter(pk=obs.pk).update(last_seen=fetched)
                observations.append(obs)
            run.observations.set(observations)
            run.status='success' if len(observations)==len(ports) else 'partial'
            run.message=f'已校验{len(observations)}/{len(ports)}个口岸；缺少通行辆数的指标保留为空。'
            if run.status=='success' and any(obs.source_published_at<now-timedelta(hours=config.max_source_age_hours) for obs in observations):
                run.status='stale'
                run.message='已成功检查官方来源，暂未发布有效期内的新通报；旧数据保留原始日期，暂停新日报。'
            run.save()
        return run,True
    except SourceError as exc:
        run.status='failed';run.message=str(exc);run.save()
        return run,True


def report_body(records,run,report_date):
    lines=[f'本期汇总**白俄罗斯驶入欧洲方向**的官方货车排队通报，报告日期为**{report_date:%Y年%m月%d日}（北京时间）**。各口岸数据对应下表注明的官方发布时间。',
           f'本轮实际采集：北京时间 **{run.fetched_at.astimezone(BEIJING):%Y-%m-%d %H:%M}**。',
           '## 口岸排队与通行情况',
           '| 进入国家 | 排队所在国及口岸 → 欧洲口岸 | 货车排队数量（辆） | 源站24小时通行量（辆） | 官方通报发布时间（北京时间） |\n| --- | --- | ---: | ---: | --- |']
    for port,obs in records:
        label=str(port).replace('|','／')
        lines.append(f'| {port.country.name} | {port.origin_country} · {label} | {obs.queue_label} | {obs.throughput_label} | {obs.source_published_at.astimezone(BEIJING):%Y-%m-%d %H:%M} |')
    lines += ['\n## 数据口径',
              '- 排队数量表示官方通报中各口岸对应的货车等待数量；“>”“≥”“约”沿用源站表述。\n- “暂无数据”表示源站没有明确提供对应辆数，与实际数量为零分别记录。\n- 24小时通行量仅采纳源站明确公布的货车数量，通行比例保留其原始口径。\n- 通报发布时间和实际采集时间分别展示；现场车辆流动及口岸安排请结合最新官方通知。',
              '## 各口岸来源与统计说明']
    for port,obs in records:
        lines.append(f'### {port}\n\n来源：[白俄罗斯边防委员会官方通报]({obs.source_url})。')
        if obs.source_clock: lines.append(f'原文统计时刻：**{obs.source_clock}**（原文未明确时区，保留原始表述）。')
        lines.append(f'24小时通行量：{obs.throughput_window}。' if obs.throughput_24h is not None else '本条官方通报未给出可确认的24小时货车通行辆数。')
    lines += ['## 历史数据与运输安排',
              '[查看欧洲入境口岸最新数据与历史记录](/news/border-updates/europe/) · [查看口岸日报列表](/news/border-updates/?source=europe) · [联系深圳昆腾](/contact/)']
    return '\n\n'.join(lines)


@transaction.atomic
def publish_daily(*, now=None, force=False):
    from web.models import Article,Country
    now=now or timezone.now()
    config=settings_row()
    local=now.astimezone(BEIJING)
    if not config.enabled or (not force and local.time().replace(tzinfo=None)<config.daily_time): return None
    latest_run=CollectionRun.objects.order_by('-received_at','-pk').first()
    if not latest_run or latest_run.status!='success' or latest_run.fetched_at<now-timedelta(hours=2): return None
    snapshots={obs.checkpoint_id:obs for obs in latest_run.observations.all()}
    records=[(port,snapshots.get(port.pk)) for port in active_ports()]
    if not records or any(obs is None or obs.source_published_at<now-timedelta(hours=config.max_source_age_hours) for _,obs in records): return None
    content_hash=hashlib.sha256(json.dumps([(p.pk,o.pk) for p,o in records]).encode()).hexdigest()
    report=DailyReport.objects.select_for_update().select_related('article').filter(date=local.date()).first()
    if report and report.content_hash==content_hash:
        if config.auto_publish and not report.publication_hold and not report.article.published:
            report.article.published=True
            report.article.published_at=report.article.published_at or now
            report.article.save(update_fields=['published','published_at','updated_at'])
        return report
    title=f'中欧卡车入欧口岸排队日报（{local:%Y年%m月%d日}）'
    summary=f'{local:%Y年%m月%d日}白俄罗斯驶入欧洲的口岸货车排队通报，覆盖'+ '、'.join(port.country.name for port,_ in records)+'方向，列示来源时间、排队数量及源站可提供的24小时通行辆数。'
    body=report_body(records,latest_run,local.date())
    defaults={'title':title,'kind':'news','category':'口岸动态','summary':summary[:300],'body':body,'body_format':'markdown','source':SOURCE_URL,'seo_title':title+'｜欧洲入境口岸动态','seo_keywords':'中欧卡车排队,欧洲口岸排队,白俄罗斯口岸,波兰口岸,卡兹洛维奇,格里戈洛夫希奇纳,拉脱维亚口岸,货车排队,口岸动态','author':'深圳昆腾口岸数据整理'}
    article=report.article if report else Article(slug=f'europe-border-report-{local.date()}')
    # An editor withdrawing the article has the same effect as holding the report.
    held=report.publication_hold if report else False
    for key,value in defaults.items(): setattr(article,key,value)
    article.published=config.auto_publish and not held
    if article.published and not article.published_at: article.published_at=now
    article.full_clean(validate_unique=False)
    article.save()
    tags=[port.country for port,_ in records]
    origin=Country.objects.filter(name='白俄罗斯').first()
    if origin: tags.append(origin)
    article.countries.set(tags)
    article.related_resources.set([p.article_id for p,_ in records if p.article_id])
    if report is None: report=DailyReport.objects.create(date=local.date(),article=article,run=latest_run)
    report.observations.set([o for _,o in records]);report.content_hash=content_hash;report.run=latest_run
    report.save(update_fields=['content_hash','run'])
    return report
