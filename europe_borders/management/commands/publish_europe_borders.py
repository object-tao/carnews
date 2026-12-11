from django.core.management.base import BaseCommand
from django.conf import settings
from europe_borders.service import publish_daily


class Command(BaseCommand):
    help='Publish the Europe border daily report from fresh validated source snapshots.'
    def add_arguments(self,parser): parser.add_argument('--force',action='store_true')
    def handle(self,*args,**options):
        lock=(settings.DATA_DIR/'europe-report.lock').open('a')
        try:
            import fcntl
            fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except ImportError: pass
        except BlockingIOError: return
        report=publish_daily(force=options['force'])
        if report: self.stdout.write(f'Europe report {report.date}: '+('published' if report.article.published else 'draft / held'))
