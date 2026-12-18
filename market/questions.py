"""Stable city pages and existing vehicle families, never one URL per date."""
from decimal import Decimal
from django.conf import settings
from faq.models import Question, Category, Reference
from web.models import Country
from web.rate_posters import VEHICLES
from .editor import date_label, describe, difference
from .history import DEFAULT, digest, matrix, public_editions
from .models import ManagedFAQ
from .sheets import CITIES, SheetError

SLUGS = dict(zip(' '.join(CITIES.values()).split(), (
    'almaty astana karaganda shymkent kostanay aktobe aktau atyrau taraz '
    'tashkent nukus samarkand bukhara navoi karshi fergana kokand namangan almalyk '
    'khujand dushanbe moscow saint-petersburg yekaterinburg minsk').split(), strict=True))
FAMILIES = [('curtainsider','大通道车',0,2),('high-volume','大容积车',2,6),
            ('13m-flatbed','13米平板车',6,8),('17m-flatbed','17米平板车',8,10)]


def sync(edition, groups, prior):
    if not edition.faq or public_editions().filter(series=edition.series, day__gt=edition.day).exists():
        return 0, []
    category = Category.objects.filter(slug='pricing-and-fees',enabled=True).first()
    if not category:
        raise SheetError('请先启用运价与费用 FAQ 栏目。')
    scope = edition.scope
    origin = scope['origin']
    unit = describe(scope)
    old = matrix(prior)
    when = date_label(edition.day)
    count, skipped = 0, []
    for country, cities in groups.items():
        for city, values in cities.items():
            base = 'khorgos-to-'+SLUGS[city] if scope == DEFAULT and city in SLUGS else (
                'truck-to-'+digest([country, city, scope])[:16])
            sections = [('truck','整车运输',0,len(VEHICLES))]
            if scope == DEFAULT and city in ('阿拉木图','塔什干','杜尚别'):
                sections += FAMILIES
            for family,title,start,end in sections:
                selected = [v for v in list(VEHICLES)[start:end] if v in values]
                if not selected:
                    continue
                slug = f'{base}-{family}-freight-cost'
                question = Question.objects.filter(slug=slug).first()
                if question:
                    tracked = ManagedFAQ.objects.filter(question=question).first()
                    # Adopt only the known, previously published market series. Preserve manual edits.
                    if (question.category_id != category.pk or not question.published or
                        (tracked and tracked.updated != question.updated_at) or
                        (not tracked and (city not in question.question or not question.references.filter(
                            url__startswith=settings.SITE_URL+'/articles/khorgos-').exists()))):
                        skipped.append(question.question)
                        continue
                else:
                    question = Question(slug=slug, category=category, published=True,
                                        published_at=edition.article.published_at)
                head = selected[0]
                amount = lambda v: f'{Decimal(values[v]):,.2f}'
                question.question = f'{origin}到{city}{title}多少钱？'
                question.short_answer = (f'{when}，{origin}到{country}{city}的{head}参考总价为 {amount(head)} {unit}，'
                                         f'包含{scope["terms"]}。订车前请确认当日价格。')
                column = f'较{date_label(prior.day)}' if prior else '对比上期'
                lines = [f'| 车型 | 参考总价（{unit}） | {column} |','| --- | ---: | --- |']
                for v in selected:
                    before = old.get((country,city,v))
                    delta = difference(Decimal(values[v])-before,unit) if before else '无同口径报价'
                    lines.append(f'| {v} | {amount(v)} | {delta} |')
                question.scope = f'适用{when}从{origin}出发的参考报价。车辆尺寸、重量和装卸要求需另行确认。'
                question.body = '\n'.join(lines)+'\n\n## 报价来源\n\n'+f'[{edition.article.title}]({edition.article.get_absolute_url()})'
                question.seo_title = question.question + '｜'+when+'参考运价'
                question.seo_keywords = ','.join([origin, country, city, title, *selected])
                question.seo_description = question.short_answer
                question.alternative_questions = '\n'.join(f'{origin}到{city}{v}运费多少钱？' for v in selected)
                question.reviewed_on = None
                question.reviewer = ''
                question.save()
                question.countries.set(Country.objects.filter(name=country))
                question.related_routes.set(edition.article.related_routes.all())
                source = settings.SITE_URL + '/articles/'
                question.references.filter(url__startswith=source+'khorgos-').delete()
                question.references.filter(url__startswith=source+'truck-rates-').delete()
                for report in (edition,prior):
                    if report:
                        Reference.objects.create(question=question, title=report.article.title,
                            url=settings.SITE_URL+report.article.get_absolute_url(),note=date_label(report.day))
                ManagedFAQ.objects.update_or_create(question=question,defaults={'edition':edition,'updated':question.updated_at})
                count += 1
    return count, skipped
