import base64
import hashlib
import hmac
import json
import ssl
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.http import Http404, HttpResponse


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def cipher(secret):
    return Fernet(base64.urlsafe_b64encode(hmac.digest(secret.encode(), b'truck-baidu-token-v1', 'sha256')))


def key():
    return hmac.new(settings.SECRET_KEY.encode(), ('truck-indexnow-v1:' + settings.SITE_URL).encode(),
                    hashlib.sha256).hexdigest()


def verify(request, proof):
    if request.get_host() != urlsplit(settings.SITE_URL).netloc or not hmac.compare_digest(proof, key()):
        raise Http404
    return HttpResponse(proof, content_type='text/plain; charset=utf-8', headers={'X-Robots-Tag': 'noindex'})


def verification_tags():
    from .models import SearchConfig
    config = SearchConfig.objects.first()
    if not config:
        return {}
    return {name: value for name, value in [
        ('google-site-verification', config.google),
        ('msvalidate.01', config.bing),
        ('baidu-site-verification', config.baidu),
    ] if value}


def send(engine, urls, config):
    opener = build_opener(NoRedirect)
    try:
        if engine == 'indexnow':
            proof = key()
            with opener.open(settings.SITE_URL + '/' + proof + '.txt', timeout=10) as response:
                if response.status != 200 or response.read(256) != proof.encode():
                    return False, '域名密钥文件不匹配'
            body = json.dumps({'host': urlsplit(settings.SITE_URL).hostname, 'key': proof,
                               'urlList': urls}).encode()
            req = Request('https://api.indexnow.org/indexnow', data=body,
                          headers={'Content-Type': 'application/json; charset=utf-8'})
        else:
            for secret in [settings.SECRET_KEY, *settings.SECRET_KEY_FALLBACKS]:
                try:
                    token = cipher(secret).decrypt(config.encrypted_token.encode()).decode()
                    break
                except InvalidToken:
                    continue
            else:
                return False, '请重新配置百度推送令牌'
            args = urlencode({'site': settings.SITE_URL, 'token': token})
            req = Request('https://data.zz.baidu.com/urls?' + args, data='\n'.join(urls).encode(),
                          headers={'Content-Type': 'text/plain'})
        with opener.open(req, timeout=12) as response:
            if engine == 'indexnow':
                if response.status == 202:
                    return True, 'HTTP 202 已接收，等待密钥核验'
                return response.status == 200, f'HTTP {response.status} 平台响应'
            result = json.loads(response.read(32768))
            if isinstance(result, dict) and result.get('success') == len(urls):
                return True, '百度已接收全部网址'
            return False, '百度未确认全部接收，请核对站点属性和配额'
    except HTTPError as exc:
        return False, f'HTTP {exc.code} 拒绝请求'
    except (URLError, OSError, ValueError) as exc:
        if isinstance(getattr(exc, 'reason', exc), ssl.SSLCertVerificationError):
            return False, 'HTTPS 证书校验失败，已暂停本次提交'
        return False, '网络或回执解析异常'
