"""Conservative parsing of the Belarus Border Committee's public bulletins."""
from datetime import datetime, timezone
from html.parser import HTMLParser
import re

SOURCE_URL = 'https://t.me/s/gpkgovby'
PORTS = {
    'kozlovichi': {'name': '卡兹洛维奇 → Kukuryki', 'country': '波兰', 'country_slug': 'poland', 'aliases': ['козлович', 'кукурык']},
    'grigorovshchina': {'name': '格里戈洛夫希奇纳 → Pāternieki', 'country': '拉脱维亚', 'country_slug': 'latvia', 'aliases': ['григоровщин', 'патерниек']},
}


class SourceError(Exception): pass


class BulletinParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.posts = []
        self.current = None
        self.depth = 0
        self.text_depth = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'div': self.depth += 1
        post = attrs.get('data-post', '')
        if re.fullmatch(r'gpkgovby/\d+', post):
            self.current = {'post': post, 'parts': [], 'published_at': '', 'depth': self.depth}
        if self.current and tag == 'div' and 'tgme_widget_message_text' in attrs.get('class', '').split():
            self.text_depth = self.depth
        if self.current and tag == 'time' and attrs.get('datetime'): self.current['published_at'] = attrs['datetime']
        if self.current and self.text_depth is not None and tag == 'br': self.current['parts'].append('\n')

    def handle_endtag(self, tag):
        if tag != 'div': return
        if self.text_depth == self.depth: self.text_depth = None
        if self.current and self.current['depth'] == self.depth:
            post = self.current
            self.posts.append({'id': post['post'], 'text': ''.join(post['parts']), 'published_at': post['published_at']})
            self.current = None
        self.depth -= 1

    def handle_data(self, data):
        if self.current and self.text_depth is not None: self.current['parts'].append(data)


NUM = r'\d(?:[\d \u00a0\u202f]{0,20}\d)?'
UNIT = r'(?:грузовик[а-я]*|фур[а-я]*|большегруз[а-я]*|грузовых\s+(?:авто[а-я]*|машин[а-я]*|транспортных\s+средств)|единиц[а-я]*|авто(?:мобил[а-я]*)?)'
COUNT = re.compile(r'(?:(?P<qual>более|свыше|около|порядка|примерно|не\s+менее)\s+)?(?P<count>'+NUM+r')\s*'+UNIT, re.I)
OTHER_PORTS = ['бобровник', 'берестовиц', 'шальчининк', 'бенякон', 'мядининк', 'каменн', 'тереспол', 'брест', 'кузниц', 'брузг']


def normalize(text): return re.sub(r'[^\S\n]+', ' ', text).strip()


def matched_port(text, ports=None):
    ports = ports or PORTS
    text = text.casefold()
    return [slug for slug, port in ports.items() if any(alias in text for alias in port['aliases'])]


def parse_bulletins(html, now=None, ports=None):
    ports = ports or PORTS
    now = now or datetime.now(timezone.utc)
    parser = BulletinParser()
    parser.feed(html)
    if not parser.posts: raise SourceError('未找到官方通报，页面结构可能变化。')
    records = {}
    for post in parser.posts:
        try:
            published = datetime.fromisoformat(post['published_at'].replace('Z', '+00:00'))
            if published.utcoffset() is None: continue
            if (published-now).total_seconds() > 600: continue
        except (ValueError, TypeError): continue
        sentences = [normalize(part) for part in re.split(r'\n+|(?<=[.!?])\s+', post['text']) if part.strip()]
        cargo_section = None
        for index, sentence in enumerate(sentences):
            lower = sentence.casefold()
            if len(sentence)>5000: continue
            if '🚗' in sentence or '🚌' in sentence or 'легков' in lower: cargo_section = False
            elif '🚛' in sentence or '🚚' in sentence or re.search(r'грузовик|фур|большегруз',lower): cargo_section = True
            if cargo_section is not True: continue
            found = matched_port(lower, ports)
            if len(found) != 1: continue
            slug = found[0]
            other_aliases = [alias for alias in OTHER_PORTS if not any(alias.startswith(own) or own.startswith(alias) for own in ports[slug]['aliases'])]
            if any(alias in lower for alias in other_aliases): continue
            # Cars and buses have separate statistics. Combined crossing totals are not allocated.
            if any(word in lower for word in ['легков', 'автобус', 'дво', 'двух', 'двумя']): continue
            if not any(word in lower for word in ['перед', 'ожида', 'фиксиру', 'очеред', 'скоп', 'загруж']): continue
            if 'из ес' in lower or 'из польши' in lower or 'из латвии' in lower: continue
            counts = list(COUNT.finditer(sentence))
            # A single truck count or an explicitly queue-oriented generic "vehicles" count.
            if len(counts) != 1: continue
            match = counts[0]
            value = int(re.sub(r'\D', '', match['count']))
            if not 0 <= value <= 100000: continue
            # Reject time/percentage fragments and counts explicitly referring to processed vehicles.
            if '%' in sentence[match.end():match.end()+2] or re.search(r'\d\s*%', match.group()): continue
            qualifier = {'более':'more_than', 'свыше':'more_than', 'около':'about', 'порядка':'about', 'примерно':'about', 'не менее':'at_least'}.get((match['qual'] or '').lower(), 'exact')
            throughput = None
            window = ''
            for candidate in sentences[index:index+2]:
                names = matched_port(candidate, ports)
                if names and names != [slug]: continue
                if any(alias in candidate.casefold() for alias in other_aliases): continue
                if not re.search(r'за\s+(?:(?:последние|прошедшие)\s+)?(?:24\s+час[а-я]*|сутки)\b', candidate, re.I): continue
                accepted = re.search(r'(?:пропуст[а-я]*|проследовал[а-я]*|оформил[а-я]*|принял[а-я]*)\s+(?:из\s+[^.]{0,35}?\s+)?('+NUM+r')\s*(?:грузовик[а-я]*|фур[а-я]*|большегруз[а-я]*)\b', candidate, re.I)
                if accepted:
                    throughput = int(re.sub(r'\D', '', accepted[1]))
                    if throughput > 100000: throughput = None
                    else: window = '源站通报“24小时/一昼夜”；未给出精确起止时刻'
            source_clock = re.search(r'(?:по состоянию на|на)\s+(\d{1,2}[:.]\d{2})', post['text'], re.I)
            record = {'port':slug, 'queue_count':value, 'queue_qualifier':qualifier, 'throughput_24h':throughput,
                      'throughput_window':window, 'source_published_at':published.isoformat(),
                      'source_clock':source_clock[1] if source_clock else '', 'source_url':'https://t.me/'+post['id'],
                      'source_excerpt':sentence[:1200]}
            if slug not in records or published > datetime.fromisoformat(records[slug]['source_published_at']): records[slug] = record
    if not records: raise SourceError('官方通报未包含可单独确认的目标口岸货车排队数据。')
    return list(records.values())
