"""Repository-scoped dispatch credential; encrypted and never echoed by admin."""
import base64
from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from django.conf import settings


def cipher(secret):
    key=HKDF(algorithm=hashes.SHA256(),length=32,salt=b'quantum-europe-dispatch-v1',info=b'credentials-at-rest').derive(secret.encode())
    return Fernet(base64.urlsafe_b64encode(key))


def encrypt(value): return cipher(settings.SECRET_KEY).encrypt(value.encode()).decode()


def dispatch_token(config):
    if settings.EUROPE_DISPATCH_TOKEN: return settings.EUROPE_DISPATCH_TOKEN
    if not config.encrypted_dispatch_token: return ''
    for secret in [settings.SECRET_KEY,*settings.SECRET_KEY_FALLBACKS]:
        try: return cipher(secret).decrypt(config.encrypted_dispatch_token.encode()).decode()
        except InvalidToken: pass
    raise ValueError('专用调度凭证无法解密，请重新填写。')
