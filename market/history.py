"""Store only published (already adjusted) prices in the queryable ledger."""
import hashlib
import json
from decimal import Decimal
from django.utils import timezone
from web.rate_posters import poster_catalog
from web.templatetags.content import article_body
from .models import Edition, Price, Rules
from .sheets import SheetError

SCOPE = ('country', 'origin', 'currency', 'unit', 'terms')
MONEY = {'USD': '美元', 'CNY': '人民币', 'EUR': '欧元'}


def scope_of(options):
    return {k: options[k] for k in SCOPE}


DEFAULT = {k: getattr(Rules(), k) for k in SCOPE}


def series(scope):
    return '/'.join(scope[k] for k in SCOPE)


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def public_editions():
    return Edition.objects.filter(article__published=True, article__published_at__lte=timezone.now(),
                                  article__category='参考运价', article__kind='news').select_related('article')


def prices_of(groups):
    return {(country, city, vehicle): Decimal(amount)
            for country, cities in groups.items() for city, prices in cities.items()
            for vehicle, amount in prices.items()}


def matrix(edition):
    if not edition:
        return {}
    return {(r.country,r.city,r.vehicle): r.amount for r in edition.prices.all()}


def to_groups(cards):
    groups = {}
    for card in cards:
        for row in card['prices']:
            group = groups.setdefault(card['country'], {}).setdefault(row['city'], {})
            vehicle = card['vehicle'].split('（第')[0]
            if vehicle in group:
                raise SheetError('一个城市的同一车型出现多次。')
            group[vehicle] = row['amount'].replace(',', '')
    return groups


def store_edition(article, groups, scope, *, posters=True, faq=True, qa=None):
    edition, _ = Edition.objects.update_or_create(article=article, defaults={
        'day': article.quote_date, 'series': series(scope), 'scope': scope,
        'posters': posters, 'faq': faq, 'qa': qa or [], 'body_hash': digest(article.body),
        'fingerprint': digest(groups)})
    edition.prices.all().delete()
    Price.objects.bulk_create([Price(edition=edition, country=c, city=n, vehicle=v, amount=amt)
                               for (c,n,v),amt in prices_of(groups).items()])
    return edition


def backfill(article):
    cards = poster_catalog(article_body(article), article.quote_date)
    if not cards:
        raise SheetError(f'未能验证 {article.slug} 的报价表。')
    return store_edition(article, to_groups(cards), DEFAULT)


def compare(groups, prior, threshold):
    rows, warnings = [], []
    stats = dict(up=0, down=0, flat=0, new=0)
    old = matrix(prior)
    current = prices_of(groups)
    for key, price in current.items():
        country, city, vehicle = key
        orig = old.get(key)
        delta = price - orig if orig else None
        change = 100 * delta / orig if orig else None
        flag = change is not None and abs(change) > Decimal(str(threshold))
        if flag:
            warnings.append(f'{city} · {vehicle} 变化 {change:+.2f}%，超过审核阈值。')
        stats['new' if orig is None else 'up' if delta>0 else 'down' if delta<0 else 'flat'] += 1
        rows.append(dict(country=country, city=city, vehicle=vehicle, amount=f'{price:,.2f}',
                         old=f'{orig:,.2f}' if orig else '', change=f'{change:+.2f}%' if orig else '',
                         flag=flag))
    missing = {k[1] for k in old if k[0] not in ('俄罗斯','白俄罗斯')} - {k[1] for k in current}
    if missing:
        warnings.append('相较上期缺少城市，请核实 ' + '、'.join(sorted(missing)))
    return stats, rows, warnings
