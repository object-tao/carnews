"""Lightweight script checks for source routing and Chinese-language publication."""
import re

HAN = re.compile(r'[\u3400-\u4dbf\u4e00-\u9fff\U00020000-\U0002fa1f]')
KANA = re.compile(r'[\u3041-\u3096\u30a1-\u30fa]')
FOREIGN = re.compile(r'[^\W\d_\u3400-\u4dbf\u4e00-\u9fff]+')


def needs_translation(text):
    # Ignore URLs and common acronyms embedded in Chinese transport news.
    text=re.sub(r'https?://\S+', '', text)
    for line in text.splitlines():
        words=FOREIGN.findall(line)
        if not words:
            continue
        han=len(HAN.findall(line))
        if not han or KANA.search(line):
            return True
        prose=[w for w in words if len(w)>1 and not (len(w)<=6 and w.isascii() and w.isupper())]
        if len(prose)>=4 or sum(map(len,prose))>max(9,han*2):
            return True
    return False


def chinese_copy(text):
    if not HAN.search(text):
        return False
    # A Chinese heading must not disguise a foreign body or an untranslated Q&A.
    for line in re.split(r'[\r\n。！？]+',text):
        if not line.strip():
            continue
        if KANA.search(line):
            return False
        words=FOREIGN.findall(line)
        if not HAN.search(line) and any(len(w)>1 and not (w.isascii() and w.isupper() and len(w)<=6)
                                        for w in words):
            return False
        if len(words)>=4 and sum(map(len,words))>max(14,len(HAN.findall(line))*2):
            return False
    return True


def untranslated_fields(item):
    return [name for name,text in [('标题',item.headline),('摘要',item.summary),('正文',item.body),
                                   ('SEO 标题',item.seo),('关键词',item.keywords)]
            if text and not chinese_copy(text)]
