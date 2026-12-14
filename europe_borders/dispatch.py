"""ECS owns the hourly schedule; GitHub only supplies the source-network runner."""
from datetime import timedelta
import json
from urllib.error import HTTPError, URLError
from urllib.request import Request, build_opener
from django.utils import timezone
from .credentials import dispatch_token
from .models import CollectionRun
from .relay import NoRedirect
from .service import settings_row

API='https://api.github.com/repos/object-tao/carnews/actions/workflows/europe-borders.yml/dispatches'


def dispatch_collection(*,now=None,force=False):
    now=now or timezone.now()
    config=settings_row()
    if not config.enabled: return 'paused'
    if not force:
        latest=CollectionRun.objects.first()
        # A successful source check without a new bulletin still counts as execution.
        if latest and latest.status in ['success','stale','partial'] and latest.fetched_at and latest.fetched_at>now-timedelta(minutes=55): return 'recent'
        if config.last_dispatch_at and config.last_dispatch_at>now-timedelta(minutes=55): return 'pending'
        if config.last_dispatch_attempt_at and config.last_dispatch_attempt_at>now-timedelta(minutes=5): return 'retry_later'
    config.last_dispatch_attempt_at=now
    try:
        token=dispatch_token(config)
        if not token: raise ValueError('待配置本仓库专用 Actions 读写 Token；GitHub 原有定时任务继续作为补充。')
        request=Request(API,data=json.dumps({'ref':'main'}).encode(),headers={
            'Authorization':'Bearer '+token,'Accept':'application/vnd.github+json',
            'X-GitHub-Api-Version':'2026-03-10','Content-Type':'application/json',
            'User-Agent':'Quantum-Europe-Scheduler/1.0'},method='POST')
        with build_opener(NoRedirect()).open(request,timeout=25) as response:
            if response.status==200:
                acknowledgement=json.loads(response.read(16000))
                if not isinstance(acknowledgement,dict) or type(acknowledgement.get('workflow_run_id')) is not int or acknowledgement['workflow_run_id']<=0:
                    raise ValueError('GitHub 未返回有效的采集任务编号。')
            elif response.status!=204: raise ValueError('GitHub 未确认采集任务启动。')
        config.last_dispatch_at=now
        config.dispatch_message='服务器已启动境外采集任务，等待签名回传。'
        result='dispatched'
    except HTTPError as exc:
        config.dispatch_message=f'GitHub 调度返回 HTTP {exc.code}，请检查 Token 有效期及本仓库 Actions 读写权限。'
        result='failed'
    except (URLError,TimeoutError,OSError):
        config.dispatch_message='连接 GitHub 调度接口失败，服务器将在下一轮重试。'
        result='failed'
    except ValueError:
        config.dispatch_message='专用调度凭证或启动确认无效；请在后台配置有效的本仓库 Actions 读写 Token。'
        result='unconfigured'
    config.save(update_fields=['last_dispatch_at','last_dispatch_attempt_at','dispatch_message'])
    return result
