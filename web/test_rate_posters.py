from datetime import date
from types import SimpleNamespace

from django.test import SimpleTestCase, override_settings

from web.rate_posters import poster_catalog
from web.templatetags.content import article_body


SAMPLE = """
## 报价范围与费用说明

| 项目 | 本期说明 |
| --- | --- |
| 起运地 | 中国新疆霍尔果斯 |
| 报价日期 | 2026年12月15日 |
| 计价单位 | 美元/车（USD/车） |
| 已含费用 | 运费、境外转关费用 |

## 霍尔果斯至哈萨克斯坦整车参考运价

| 目的城市 | 大通道5轴 | 大通道6轴 |
| --- | --- | --- |
| 阿拉木图 | 4,914.00 | 5,787.60 |
| 阿斯塔纳 | 询价 | 7,301.40 |

### 平板车

| 目的城市 | 17米平板5轴 |
| --- | --- |
| 阿拉木图 | 6,879.60 |

## 霍尔果斯至俄罗斯参考运价

| 目的城市 | 车型 | 总价（USD/车） |
| --- | --- | --- |
| 莫斯科 | 大通道5轴 | 11,466.00 |
| 圣彼得堡 | 大通道5轴 | 12,558.00 |

## 其他资料

| 目的城市 | 大通道5轴 |
| --- | --- |
| 明斯克 | 1,234.00 |
"""


def cards(body):
    html = article_body(SimpleNamespace(body_format="markdown", body=body))
    return poster_catalog(html, date(2026, 12, 15))


@override_settings(STORAGES={"staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}})
class RatePostersTests(SimpleTestCase):
    def test_combines_split_and_supplemental_tables_without_repricing(self):
        result = cards(SAMPLE)
        self.assertEqual([(r["country"], r["vehicle"], len(r["prices"])) for r in result], [
            ("哈萨克斯坦", "大通道5轴", 1), ("哈萨克斯坦", "大通道6轴", 2),
            ("哈萨克斯坦", "17米平板5轴", 1), ("俄罗斯", "大通道5轴", 2),
        ])
        self.assertEqual(result[2]["prices"], [{"city": "阿拉木图", "amount": "6,879.60"}])
        self.assertEqual(result[-1]["prices"][-1]["amount"], "12,558.00")
        self.assertTrue(result[-1]["image"].endswith("/ru.webp"))
        self.assertEqual(len(cards(SAMPLE.replace("4,914.00", "询价"))), 3)

    def test_never_guesses_dates_currency_or_charges(self):
        for token in ("美元/车", "霍尔果斯", "境外转关费用", "12月15日"):
            with self.subTest(token=token):
                self.assertEqual(cards(SAMPLE.replace(token, "其他")), [])

    def test_reject_conflicting_or_malformed_prices(self):
        for before, after in (("阿斯塔纳", "阿拉木图"), ("5,787.60", "0.00"), ("11,466.00", "11,46.00")):
            with self.subTest(before=before):
                self.assertEqual(cards(SAMPLE.replace(before, after)), [])
