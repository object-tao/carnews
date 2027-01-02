from django.core.management.base import BaseCommand
from django.conf import settings
from newsdesk.models import Log
from newsdesk.worker import run


class Command(BaseCommand):
    help='国际卡车新闻采集、复核和发布'

    def add_arguments(self,parser):
        parser.add_argument('--force',action='store_true')
        parser.add_argument('--collect-only',action='store_true')

    def handle(self,*args,**options):
        # The systemd timer and manual CLI use a single host-local lock.
        import os
        with (settings.DATA_DIR/'newsdesk.lock').open('a+b') as guard:
            try:
                if os.name=='nt':
                    import msvcrt
                    guard.seek(0)
                    msvcrt.locking(guard.fileno(),msvcrt.LK_NBLCK,1)
                else:
                    import fcntl
                    fcntl.flock(guard,fcntl.LOCK_EX|fcntl.LOCK_NB)
            except OSError:
                return '已有任务在执行'
            try:
                return run(options['force'],options['collect_only'])
            except Exception as exc:
                Log.objects.create(action='运行异常',detail=type(exc).__name__)
                raise
