import hashlib
import hmac
import json
import re
import time
from django.conf import settings
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET,require_POST
from .relay import signature
from .parser import SourceError
from .service import ingest,settings_row


def verified(request, token=None):
    if token is None: token=settings.EUROPE_RELAY_TOKEN
    if len(token)<32 or len(request.body)>1600000: return False
    stamp=request.headers.get('X-Europe-Timestamp','')
    supplied=request.headers.get('X-Europe-Signature','')
    if len(stamp)>12 or not stamp.isdigit() or abs(time.time()-int(stamp))>300 or not re.fullmatch(r'[a-f0-9]{64}',supplied): return False
    expected=signature(token,request.method,request.path,stamp,request.body)
    return hmac.compare_digest(expected,supplied)


@require_GET
def relay_config(request):
    if not verified(request): return JsonResponse({'error':'Unauthorized'},status=403)
    return JsonResponse({'enabled':settings_row().enabled})


@csrf_exempt
@require_POST
def receive(request):
    if not verified(request): return JsonResponse({'error':'Unauthorized'},status=403)
    try:
        payload=json.loads(request.body)
        if not isinstance(payload,dict): raise ValueError()
        run,created=ingest(payload,body_hash=hashlib.sha256(request.body).hexdigest())
        if run is None: return JsonResponse({'status':'disabled','created':False})
        return JsonResponse({'status':run.status,'created':created,'run_id':run.pk,'ports':run.observations.count()})
    except (ValueError,TypeError,SourceError): return JsonResponse({'error':'Invalid source delivery'},status=400)
