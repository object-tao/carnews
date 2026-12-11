"""Public-source collection runs outside the restricted server egress network."""
import base64
from datetime import datetime,timezone
import gzip
import hashlib
import hmac
import json
import os
from urllib.request import HTTPRedirectHandler,Request,build_opener
from uuid import uuid4

SOURCE='https://t.me/s/gpkgovby'
BASE='https://truck.diwuzhou.cn'


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None


def signature(token,method,path,stamp,body):
    message=f'{stamp}\n{method}\n{path}\n'.encode()+body
    return hmac.new(token.encode(),message,hashlib.sha256).hexdigest()


def signed_request(token,path,payload=None):
    method='GET' if payload is None else 'POST'
    body=b'' if payload is None else json.dumps(payload,separators=(',',':')).encode()
    stamp=str(int(datetime.now(timezone.utc).timestamp()))
    headers={'Content-Type':'application/json','X-Europe-Timestamp':stamp,'X-Europe-Signature':signature(token,method,path,stamp,body),'User-Agent':'Quantum-Europe-Border-Relay/1.0'}
    request=Request(BASE+path,data=body if method=='POST' else None,method=method,headers=headers)
    with build_opener(NoRedirect()).open(request,timeout=35) as response:
        if response.url!=BASE+path: raise ValueError('Unexpected ingest redirect')
        return json.loads(response.read(100000))


def main():
    token=os.environ.get('EUROPE_RELAY_TOKEN','')
    if len(token)<32: raise SystemExit('Configure the Europe relay credential before collection.')
    config=signed_request(token,'/integrations/europe-border/config/')
    if not config.get('enabled'):
        print('Europe collection is paused in the website settings.');return
    payload={'version':1,'delivery_id':str(uuid4()),'fetched_at':datetime.now(timezone.utc).isoformat(),'source_url':SOURCE}
    try:
        request=Request(SOURCE,headers={'User-Agent':'Mozilla/5.0 (compatible; Quantum-Border-Monitor/1.0; +https://truck.diwuzhou.cn/contact/)','Cache-Control':'no-cache'})
        with build_opener(NoRedirect()).open(request,timeout=40) as response:
            if response.status!=200 or response.url!=SOURCE: raise ValueError('Source response is not the expected page')
            raw=response.read(1500001)
        if len(raw)>1500000: raise ValueError('Source page too large')
        payload['html_gzip_base64']=base64.b64encode(gzip.compress(raw)).decode()
    except Exception:
        payload['error']='Official source could not be collected in this run.'
    result=signed_request(token,'/integrations/europe-border/ingest/',payload)
    # No credentials or source/customer payloads are printed in Actions logs.
    print(json.dumps({key:result.get(key) for key in ['status','created','run_id','ports']}))
    if result.get('status')=='failed' or payload.get('error'): raise SystemExit(1)


if __name__=='__main__': main()
