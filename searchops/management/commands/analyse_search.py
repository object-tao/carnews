import sys

from django.core.management.base import BaseCommand, CommandError
from searchops.traffic import aggregate, ranges, replace


class Command(BaseCommand):
    help = '按北京时间重算最近 14 日的抓取与来源汇总。仅接收本站轮转日志流。'

    def handle(self, *args, **options):
        complete = False

        def lines():
            nonlocal complete
            for raw in sys.stdin:
                if raw.strip() == 'END-TRUCK-LOGS':
                    complete = True
                    return
                yield raw

        feeds = ranges()
        start, parsed, rows = aggregate(lines(), feeds)
        if not complete or not parsed:
            raise CommandError('日志输入不完整，保留原汇总。')
        replace(start, rows)
        self.stdout.write(f'自 {start} 起解析 {parsed} 条，生成 {len(rows)} 组。有效 IP 表 {", ".join(feeds)}')
