from datetime import timedelta
import logging
import time
from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import close_old_connections
from django.utils import timezone
from faq_ai.feishu import notify_one
from faq_ai.models import Generation
from faq_ai.service import process_one
from market import pipeline as rates, feishu as rate_cards


class Command(BaseCommand):
    help = 'Process durable FAQ generation and Feishu card jobs; --once drains the current queue.'

    def add_arguments(self, parser): parser.add_argument('--once', action='store_true')

    def handle(self, *args, **options):
        lock = (settings.DATA_DIR / 'faq-ai-worker.lock').open('a')
        try:
            import fcntl
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except ImportError:
            pass  # Windows is used for local preview; the production worker uses flock.
        except BlockingIOError:
            return
        while True:
            close_old_connections()
            Generation.objects.filter(status='processing', updated_at__lt=timezone.now()-timedelta(minutes=10)).update(status='failed', error='上次任务中断，请在后台核对后重试。', updated_at=timezone.now())
            try:
                busy = process_one()
                notified = notify_one()
            except Exception:
                # Do not log upstream payloads, credentials or customer text.
                logging.getLogger(__name__).error('FAQ worker encountered an unexpected error; inspect job status in admin.')
                busy = notified = False
            try:
                busy = rates.process_one() or busy
                notified = rate_cards.notify_one() or notified
            except Exception:
                logging.getLogger(__name__).error('Rate worker encountered an unexpected error.')
                time.sleep(2)
            if not busy and not notified:
                if options['once']: break
                time.sleep(2)
