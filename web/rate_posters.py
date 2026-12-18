"""Project only the published Khorgos USD tables into shareable rate cards."""
import re
from datetime import date
from html.parser import HTMLParser

from django.templatetags.static import static


COUNTRIES = {
    "哈萨克斯坦": ("kz", "KAZAKHSTAN"),
    "乌兹别克斯坦": ("uz", "UZBEKISTAN"),
    "塔吉克斯坦": ("tj", "TAJIKISTAN"),
    "俄罗斯": ("ru", "RUSSIA"),
    "白俄罗斯": ("by", "BELARUS"),
}
VEHICLES = {
    "大通道5轴": "curtain5",
    "大通道6轴": "curtain6",
    "120立方车5轴": "jumbo5",
    "120立方车6轴": "jumbo6",
    "130立方车": "volume130",
    "140立方车": "volume140",
    "13米平板5轴": "flat13-5",
    "13米平板6轴": "flat13-6",
    "17米平板5轴": "kz",
    "17米平板6轴": "flat17-6",
}
SCENES = {("ru", "大通道5轴"): "ru", ("uz", "大通道6轴"): "uz"}
TOTAL = re.compile(r"(?:[1-9]\d{0,5}|[1-9]\d{0,2},\d{3})\.\d{2}", re.ASCII)


class PublicTables(HTMLParser):
    """Read the same sanitized HTML as the page. An h2 ends the previous section."""

    def __init__(self, origin="霍尔果斯"):
        self.origin = origin
        super().__init__()
        self.tables = []
        self.country = self.field = None
        self.rows = None
        self.row = []

    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self.rows = []
        elif tag == "tr":
            self.row = []
        elif tag in {"h2", "th", "td"}:
            self.field = []

    def handle_data(self, data):
        if self.field is not None:
            self.field.append(data)

    def handle_endtag(self, tag):
        if tag == "h2" and self.field is not None:
            m = re.fullmatch(re.escape(self.origin) + r"至(.+?)(?:整车)?参考运价", "".join(self.field).strip())
            self.country = m[1] if m and m[1] in COUNTRIES else None
            self.field = None
        elif tag in {"th", "td"} and self.field is not None:
            self.row.append("".join(self.field).strip())
            self.field = None
        elif tag == "tr" and self.rows is not None:
            self.rows.append(self.row)
        elif tag == "table" and self.rows:
            self.tables.append((self.country, self.rows))
            self.rows = None


def _matching_scope(rows, quoted, start, units, terms):
    info = {r[0]: r[1] for r in rows if len(r) == 2}
    when = info.get("报价日期") or info.get("市场报价日期", "")
    match = re.fullmatch(r"(\d{4})年(\d{1,2})月(\d{1,2})日", when)
    return (
        match and tuple(map(int, match.groups())) == (quoted.year, quoted.month, quoted.day)
        and info.get("起运地") == start
        and info.get("计价单位") == units
        and (info.get("已含费用") or info.get("已明确包含的费用")) == terms
    )


def poster_catalog(html: str, quoted: date, scope=None):
    start, units, terms, origin = "中国新疆霍尔果斯", "美元/车（USD/车）", "运费、境外转关费用", "霍尔果斯"
    if scope:
        origin = scope['origin']
        start = scope['country'] + ('新疆' if origin == '霍尔果斯' and scope['country'] == '中国' else '') + origin
        code, unit = scope['currency'], scope['unit']
        currency = {'USD':'美元','CNY':'人民币','EUR':'欧元'}[code]
        units = f'{currency}/{unit}（{code}/{unit}）'
        terms = scope['terms']
    tables = PublicTables(origin)
    tables.feed(html)
    tables.close()
    if not any(_matching_scope(rows, quoted, start, units, terms) for country, rows in tables.tables if not country):
        return []

    groups = {}
    for country, rows in tables.tables:
        header = rows[0]
        if not country or not header or header[0] != "目的城市":
            continue
        supplemental = header[1:] == ["车型", "总价（USD/车）"]
        if not supplemental and any(v not in VEHICLES for v in header[1:]):
            continue
        for row in rows[1:]:
            if len(row) != len(header) or not re.fullmatch(r"[\u3400-\u9fff·]{1,12}", row[0]):
                return []
            pairs = [row[1:]] if supplemental else zip(header[1:], row[1:])
            for vehicle, amount in pairs:
                if amount in {"", "询价", "—", "-"}:
                    continue
                if vehicle not in VEHICLES or not TOTAL.fullmatch(amount):
                    return []
                prices = groups.setdefault((country, vehicle), {})
                # Never silently replace a city or truncate a full table.
                if row[0] in prices or len(prices) >= (12 if not scope else 500):
                    return []
                prices[row[0]] = amount

    cards = []
    for (country, vehicle), prices in groups.items():
        code, en = COUNTRIES[country]
        scene = SCENES.get((code, vehicle), VEHICLES[vehicle])
        values = [{"city": city, "amount": amount} for city, amount in prices.items()]
        for index in range(0, len(values), 12):
            suffix = f"（第{index//12+1}页）" if len(values) > 12 else ""
            cards.append({
                "code": code, "country": country, "en": en, "vehicle": vehicle + suffix,
                "image": static(f"posters/{scene}.webp"), "flag": static(f"posters/{code}.svg"),
                "prices": values[index:index+12],
            })
    return cards
