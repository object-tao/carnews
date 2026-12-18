from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from web.models import Article
from market.history import backfill
from market.models import Edition, Price


class Command(BaseCommand):
    help = '只从已公开的霍尔果斯文章回填缺失的对外运价，保留文章和 FAQ 原文'

    @transaction.atomic
    def handle(self, **kwargs):
        count = 0
        articles = Article.objects.filter(kind='news', category='参考运价', published=True,
            published_at__lte=timezone.now(), quote_date__isnull=False, slug__startswith='khorgos-',
            rate_edition__isnull=True).order_by('quote_date')
        for article in articles:
            backfill(article)
            count += 1
        self.stdout.write(f'新增 {count} 期，累计 {Edition.objects.count()} 期、{Price.objects.count()} 项报价。')
