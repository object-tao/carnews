"""Persist uploads first. Parse, write copy and publish outside the HTTP request."""
import base64
import logging
from datetime import datetime, time, timedelta
from pathlib import Path
from types import SimpleNamespace

from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from django.conf import settings
from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.utils import timezone

from faq_ai.service import IntegrationError
from web.models import Article, Country, Route
from web.rate_posters import poster_catalog
from web.templatetags.content import article_body
from . import editor, questions
from .history import (DEFAULT, compare, digest, public_editions, scope_of, series,
                      store_edition, to_groups)
from .models import Batch, Edition, Price, Rules
from .sheets import LIMIT, EXTENSIONS, SheetError, parse


def staff(user):
    return user.is_active and user.is_staff


def can_submit(user):
    return staff(user) and user.has_perm('market.add_batch')


def can_publish(user):
    return staff(user) and user.has_perm('market.publish_rates')


def defaults():
    return Rules.objects.filter(pk=1).first() or Rules()


def options(rule):
    return {f.name: str(getattr(rule,f.name)) if f.name in ('markup','threshold') else getattr(rule,f.name)
            for f in Rules._meta.fields if not f.primary_key}


def vault(secret):
    raw = HKDF(algorithm=hashes.SHA256(),length=32,salt=b'quantum-market-v1',
               info=b'private-rate-sheet').derive(secret.encode())
    return Fernet(base64.urlsafe_b64encode(raw))


def decrypt(batch):
    for key in [settings.SECRET_KEY,*settings.SECRET_KEY_FALLBACKS]:
        try:
            return vault(key).decrypt(bytes(batch.encrypted))
        except InvalidToken:
            pass
    raise SheetError('原表无法解密，请核对服务器密钥。')


def enqueue(user, name, raw=None, rule=None, day=None, publish_day=None, **channel):
    if not can_submit(user):
        raise PermissionDenied
    name = Path(name.replace(chr(92),'/')).name
    if len(name)>210 or Path(name).suffix.lower() not in EXTENSIONS or (not raw and not channel.get('file_key')):
        raise SheetError('需要 Excel、CSV 或 TXT 格式的报价表。')
    if raw and len(raw)>LIMIT:
        raise SheetError('文件不能超过 5 MB。')
    values = options(rule or defaults())
    if not can_publish(user):
        values['auto'] = False
    data = dict(owner=user, name=name, day=day, publish_day=publish_day, options=values,
                encrypted=vault(settings.SECRET_KEY).encrypt(raw) if raw else b'', **channel)
    if channel.get('message_id'):
        return Batch.objects.get_or_create(message_id=channel['message_id'],defaults=data)[0]
    return Batch.objects.create(**data)


def finish(batch, status, error=''):
    batch.status = status
    batch.error = error[:360]
    batch.pending = batch.options['notify']
    batch.notice = ''
    batch.save()


def lookup(day, scope):
    current = Edition.objects.select_related('article').filter(series=series(scope),day=day).first()
    prior = public_editions().filter(series=series(scope),day__lt=day).order_by('-day').first()
    version = digest([(e.pk,e.revised.isoformat(),e.article.updated_at.isoformat()) if e else None
                      for e in (current, prior)])
    return current, prior, version


def validate_copy(content, day, scope, groups):
    html = article_body(SimpleNamespace(body=content['body'],body_format='markdown'))
    cards = poster_catalog(html, day, scope)
    if to_groups(cards) != groups or any(s in html for s in ('司机','税点','上浮比例','原始总价')):
        raise SheetError('正文、运价表与海报数据不一致，已停止发布。')
    return len(cards)


def prepare(batch):
    if not can_submit(batch.owner):
        raise SheetError('提交人的上传权限已停用。')
    if not batch.encrypted:
        from .feishu import download
        batch.encrypted = vault(settings.SECRET_KEY).encrypt(download(batch))
        batch.file_key = ''
        batch.save(update_fields=['encrypted','file_key'])
    scope = scope_of(batch.options)
    known = dict(Price.objects.order_by().values_list('city','country').distinct())
    day, groups, excluded, warnings = parse(batch.name, decrypt(batch),batch.options['markup'],batch.day,known)
    batch.day = day
    batch.publish_day = batch.publish_day or day
    current, prior, version = lookup(day, scope)
    stats, rows, changes = compare(groups, prior, batch.options['threshold'])
    warnings.extend(changes)
    batch.details = {'groups':groups,'rows':rows,'excluded':excluded,'warnings':warnings,'stats':stats,
                     'cities':sum(map(len,groups.values())),'version':version,
                     'prior':prior.day.isoformat() if prior else '', 'replace':bool(current)}
    if current:
        if current.fingerprint == digest(groups) and current.body_hash == digest(current.article.body):
            batch.edition = current
            finish(batch,'duplicate')
            return
        warnings.insert(0,'同一天已有不同的报价或正文。确认更新将替换原文并保留原网址。')
    if day > timezone.localdate() and batch.publish_day < day:
        raise SheetError('报价日期在未来，请检查报价日期和发布日期。')
    if not prior:
        warnings.append('暂无同起运地、币种和费用范围的历史报价，请核对首期数据。')
    if not can_publish(batch.owner):
        warnings.append('需要具有发布权限的管理员审核。')
    facts, questions_list = editor.ideas(scope, groups, prior)
    try:
        plan, source = editor.editorial_plan(batch, facts, questions_list)
    except (IntegrationError, ValueError):
        plan, source = {}, '豆包调用未完成，已生成规则稿'
        warnings.append('豆包调用失败，请审核规则稿或重新处理。')
    content = editor.compose(scope, day, groups, prior, stats, plan, facts, questions_list)
    cards = validate_copy(content, day, scope, groups)
    batch.details.update(content=content, editor=source, posters=cards if batch.options['posters'] else 0)
    if not warnings and batch.options['auto']:
        # The unreviewed state must never become visible between validation and publication.
        with transaction.atomic():
            finish(batch,'ready')
            publish(batch.pk,batch.owner,version,automatic=True)
    else:
        finish(batch,'review' if warnings else 'ready')


@transaction.atomic
def publish(pk, user, version, automatic=False):
    if not can_publish(user):
        raise PermissionDenied
    # Conditional write serializes concurrent review clicks on SQLite.
    allowed = ['scheduled'] if automatic and Batch.objects.filter(pk=pk,status='scheduled').exists() else ['ready','review']
    if not Batch.objects.filter(pk=pk,status__in=allowed).update(approved_by=user):
        raise SheetError('此任务已处理，请刷新页面。')
    batch = Batch.objects.get(pk=pk)
    details = batch.details
    scope = scope_of(batch.options)
    current, prior, live = lookup(batch.day,scope)
    if not version or live != version or details['version'] != version:
        raise SheetError('审核期间报价已变化，请重新校验。')
    if automatic and batch.status != 'scheduled' and (details['warnings'] or not batch.options['auto']):
        raise SheetError('有待核对事项，不能自动发布。')
    if batch.publish_day > timezone.localdate():
        finish(batch,'scheduled')
        return None
    content = details['content']
    groups = details['groups']
    validate_copy(content,batch.day,scope,groups)
    if current:
        article = current.article
        if not article.published or article.category != '参考运价' or article.quote_date != batch.day:
            raise SheetError('原文章已撤下或修改日期，请先核对原文章。')
    else:
        slug = ('khorgos-central-asia-freight-rates-' if scope==DEFAULT else
                'truck-rates-'+digest(scope)[:8]+'-')+str(batch.day)
        if Article.objects.filter(slug=slug).exists() or Article.objects.filter(
                category='参考运价',quote_date=batch.day,rate_edition__isnull=True).exists():
            raise SheetError('已有未归档的同日文章或相同网址，已停止发布。')
        article = Article(slug=slug,kind='news',category='参考运价',quote_date=batch.day)
    for field in ['title','summary','body','seo_title','seo_keywords']:
        setattr(article,field,content[field])
    article.published_at = timezone.make_aware(datetime.combine(batch.publish_day,time.min))
    article.body_format = 'markdown'
    article.published = True
    article.full_clean()
    article.save()
    countries = Country.objects.filter(name__in=groups)
    routes = Route.objects.filter(slug__in=content['routes'],published=True)
    if countries.count() != len(groups) or routes.count()!=len(content['routes']):
        raise SheetError('缺少对应国家或已发布的运输线路，请在后台核对。')
    article.countries.set(countries)
    article.related_routes.set(routes)
    batch.edition = store_edition(article, groups, scope, posters=batch.options['posters'],
                                  faq=batch.options['faq'], qa=content['qa'])
    count, skipped = questions.sync(batch.edition, groups, prior)
    details.update(faq_count=count, skipped=skipped)
    finish(batch,'published')
    return article


def process_one():
    catch_up = timezone.now()-timedelta(minutes=10)
    Batch.objects.filter(status='running',updated__lt=catch_up).update(
        status='failed', error='任务中断，请重新校验。',pending=True)
    due = Batch.objects.filter(status='scheduled',publish_day__lte=timezone.localdate()).select_related(
        'approved_by').order_by('publish_day','day','pk').first()
    if due:
        try:
            publish(due.pk,due.approved_by,due.details['version'],automatic=True)
        except Exception:
            Batch.objects.filter(pk=due.pk,status='scheduled').update(status='failed',updated=timezone.now(),
                pending=due.options['notify'],error='定时发布前数据或权限有变化，请重新校验。')
        return True
    pk = Batch.objects.filter(status='queued').order_by('pk').values_list('pk',flat=True).first()
    if not pk or not Batch.objects.filter(pk=pk,status='queued').update(status='running',updated=timezone.now()):
        return False
    batch = Batch.objects.select_related('owner').get(pk=pk)
    try:
        prepare(batch)
    except (SheetError,IntegrationError) as exc:
        finish(batch,'failed',str(exc))
    except Exception as exc:
        logging.getLogger(__name__).error('Market import %d failed (%s)',pk,type(exc).__name__)
        finish(batch,'failed','校验失败，未发布。请检查栏目、权限与数据格式后重试。')
    return True
