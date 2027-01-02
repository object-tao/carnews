"""Optional, bounded creation of clearly marked illustrations, never a documentary photo."""
import base64
from io import BytesIO

from django.core.files.base import ContentFile
from django.utils import timezone
from PIL import Image

from .models import Item, Log
from .editor import provider, spent
from faq_ai.service import api_json


def illustrate(cfg):
    today=timezone.localdate()
    used=Log.objects.filter(action='AI 配图',created__date=today)
    if not cfg.image_model or not cfg.image_fee or used.count()>=cfg.image_limit:
        return
    item=Item.objects.select_related('article','region').filter(
        status='live',article__published=True,article__image='',article__published_at__date=today
    ).exclude(pk__in=used.exclude(item=None).values('item')).first()
    if not item or (cfg.budget and spent()[2]+cfg.image_fee>cfg.budget):
        return
    key=provider(cfg)[1]
    if not key:
        return
    record=Log.objects.create(item=item,action='AI 配图',model=cfg.image_model,cost=cfg.image_fee,
                              detail='已预留费用，请按实际账单核对')
    try:
        text=(f'绘制一张横幅编辑插画，主题为{item.region.name}的{item.topic}。'
              '现代长途重型卡车在公路上行驶，远景为简洁的货运场站，深蓝与红色点缀，白天，克制的平面插画风。'
              '不含可识别人物、标志、旗帜、文字、车牌、地图和事故场景。')
        data=api_json('https://ark.cn-beijing.volces.com/api/v3/images/generations',{
            'model':cfg.image_model,'prompt':text,'size':'2K','response_format':'b64_json','watermark':True,
        },bearer=key,timeout=115,max_bytes=15*1024*1024)
        raw=base64.b64decode(data['data'][0]['b64_json'],validate=True)
        with Image.open(BytesIO(raw)) as picture:
            if picture.format not in ('JPEG','WEBP','PNG') or picture.width*picture.height>12500000:
                raise ValueError
            picture.thumbnail((1600,1200))
            output=BytesIO()
            picture.convert('RGB').save(output,format='WEBP',quality=88)
        article=item.article
        article.refresh_from_db()
        if article.published and not article.image:
            article.image.save(article.slug+'.webp',ContentFile(output.getvalue()),save=False)
            article.image_caption=item.region.name+' · 国际公路运输示意图'
            article.image_note='AI生成插画，非新闻现场实拍。'
            article.save(update_fields=['image','image_caption','image_note','updated_at'])
        record.detail='已完成配图检查'
    except Exception as exc:
        record.detail=f'生成失败，保留原文。{type(exc).__name__}，实际费用待核对'
    record.save()
