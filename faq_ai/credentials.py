"""Write-only admin credentials, encrypted at rest; environment values take precedence."""
import base64
from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from django.conf import settings
from .models import Configuration


NAMES = ['ARK_API_KEY', 'FEISHU_APP_ID', 'FEISHU_APP_SECRET', 'FEISHU_VERIFICATION_TOKEN', 'FEISHU_ENCRYPT_KEY']


def cipher(secret):
    key = HKDF(algorithm=hashes.SHA256(), length=32, salt=b'quantum-faq-credentials-v1', info=b'credentials-at-rest').derive(secret.encode())
    return Fernet(base64.urlsafe_b64encode(key))


def encrypt(value): return cipher(settings.SECRET_KEY).encrypt(value.encode()).decode()


def decrypt(value):
    for secret in [settings.SECRET_KEY, *settings.SECRET_KEY_FALLBACKS]:
        try: return cipher(secret).decrypt(value.encode()).decode()
        except InvalidToken: pass
    raise ValueError('接入凭证无法解密，请重新填写，或恢复对应的服务器密钥。')


def credentials(config=None):
    config = config if config is not None else Configuration.objects.first()
    stored = config.credentials if config else {}
    return {name: getattr(settings, name, '') or (decrypt(stored[name]) if stored.get(name) else '') for name in NAMES}
