from django.conf import settings
from django.core.management.base import BaseCommand
from europe_borders.dispatch import dispatch_collection


class Command(BaseCommand):
    help='Start the Europe source runner from the server hourly, independent of GitHub cron.'
    def add_arguments(self,parser): parser.add_argument('--force',action='store_true')
    def handle(self,*args,**options):
        with (settings.DATA_DIR/'europe-dispatch.lock').open('a') as lock:
            try:
                import fcntl
                fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
            except ImportError: pass
            except BlockingIOError: return
            self.stdout.write(dispatch_collection(force=options['force']))
