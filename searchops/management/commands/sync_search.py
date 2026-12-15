import json
from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import F
from django.utils import timezone

from searchops.models import Page, Receipt, SearchConfig
from searchops.platforms import send
from searchops.snapshot import allowed, snapshot


@transaction.atomic
def reconcile(pages, baseline=None):
    config, _ = SearchConfig.objects.get_or_create(pk=1)
    previous = Page.objects.in_bulk()
    if not config.checked and not previous:
        # First installation without a pre-release snapshot: acknowledge the
        # current catalogue locally without notifying for historical pages.
        for path, digest in (baseline if baseline is not None else pages).items():
            if not allowed(path):
                raise CommandError('基线存在非公开路径。')
            previous[path] = Page(path=path, digest=digest, indexnow=digest, baidu=digest)
        Page.objects.bulk_create(previous.values())
    removed = [p for p, row in previous.items() if row.digest and p not in pages]
    if len(removed) > max(10, len(previous) // 4):
        raise CommandError('大量网址同时消失，暂停通知并等待核对。')
    now = timezone.now()
    new, changes = [], []
    for path in set(previous) | set(pages):
        digest = pages.get(path, '')
        row = previous.get(path)
        if not row:
            new.append(Page(path=path, digest=digest, changed=now))
        elif row.digest != digest:
            row.digest = digest
            row.changed = now
            changes.append(row)
    Page.objects.bulk_create(new)
    Page.objects.bulk_update(changes, ['digest', 'changed'])
    if not config.quota or not config.encrypted_token:
        Page.objects.exclude(baidu=F('digest')).update(baidu=F('digest'))
    Page.objects.filter(digest='').exclude(baidu='').update(baidu='')
    config.size = len(pages)
    config.checked = now
    config.save(update_fields=['size', 'checked'])
    return config


def submit(config, engine):
    now = timezone.now()
    receipts = Receipt.objects.filter(engine=engine)
    last = receipts.first()
    if last and last.retry_at and last.retry_at > now:
        return
    maximum = 100
    if engine == 'baidu':
        used = sum(len(paths) for paths in receipts.filter(at__date=timezone.localdate()).values_list('paths', flat=True))
        maximum = min(maximum, config.quota - used)
        if maximum < 1 or not config.encrypted_token:
            return
    elif not config.indexnow:
        return
    pending = Page.objects.exclude(**{engine: F('digest')}).order_by('changed', 'path')
    rows = list(pending[:maximum])
    if not rows:
        return
    paths = [row.path for row in rows]
    if any(not allowed(p) for p in paths):
        raise CommandError('待提交路径校验失败。')
    ok, message = send(engine, [settings.SITE_URL + p for p in paths], config)
    failures = 0 if ok else min(8, (last.failures if last else 0) + 1)
    retry = None if ok else now + timedelta(minutes=min(1440, 30 * 2**failures))
    with transaction.atomic():
        Receipt.objects.create(engine=engine, accepted=ok, result=message, paths=paths,
                               failures=failures, retry_at=retry)
        if ok:
            for row in rows:
                setattr(row, engine, row.digest)
            Page.objects.bulk_update(rows, [engine])
    return ok, message, len(paths)


class Command(BaseCommand):
    help = '核验站点地图并对比正文。只有 --submit 才会向平台发送增量更新。'

    def add_arguments(self, parser):
        parser.add_argument('--submit', action='store_true')
        parser.add_argument('--baseline', help='仅用于首次上线的站内路径与摘要 JSON')

    def handle(self, *args, **options):
        if not options['submit']:
            self.stdout.write(f'已核验 {len(snapshot())} 个公开页面，未推送。')
            return
        if settings.DEBUG or settings.SITE_URL != 'https://truck.diwuzhou.cn':
            raise CommandError('仅允许在本站生产环境推送。')
        # The file lock also covers manual runs overlapping the systemd timer.
        import fcntl
        with (settings.DATA_DIR / 'search-sync.lock').open('a') as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                raise CommandError('已有搜索通知任务正在运行。') from None
            baseline = json.loads(Path(options['baseline']).read_text()) if options['baseline'] else None
            config = reconcile(snapshot(), baseline)
            self.stdout.write(f'公开规范网址 {config.size}')
            for engine in ['indexnow', 'baidu']:
                result = submit(config, engine)
                if result:
                    self.stdout.write(f'{engine} · {result[1]} · {result[2]} 条')
            Page.objects.filter(digest='', indexnow='', baidu='').delete()
