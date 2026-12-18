"""Read a freight sheet without evaluating formulas or using fee fields as prices."""
import csv
import io
import re
from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from zipfile import ZipFile

from web.rate_posters import VEHICLES, COUNTRIES

LIMIT = 5 * 1024 * 1024
MAX_ROWS, MAX_COLS = 500, 100
EXTENSIONS = ('.xlsx', '.csv', '.txt', '.tsv')
CITIES = {
    '哈萨克斯坦': '阿拉木图 阿斯塔纳 卡拉干达 奇姆肯特 库斯塔奈 阿克托别 阿克套 阿特劳 塔拉兹',
    '乌兹别克斯坦': '塔什干 努库斯 撒马尔罕 布哈拉 纳沃伊 卡尔西 费尔干纳 浩罕 纳曼干 阿尔马雷克',
    '塔吉克斯坦': '苦盏 杜尚别',
    '俄罗斯': '莫斯科 圣彼得堡 叶卡捷琳堡',
    '白俄罗斯': '明斯克',
}
KNOWN = {city:country for country, names in CITIES.items() for city in names.split()}
DATES = re.compile(r'(?<!\d)(20\d\d)[年./_-]?(\d{1,2})[月./_-]?(\d{1,2})日?(?!\d)')


class SheetError(ValueError):
    pass


def clean(value):
    if value is None:
        return ''
    if isinstance(value, datetime):
        return value.date().isoformat()
    return re.sub(r'\s+', '', str(value)).replace('，', ',')


def _excel(raw):
    from openpyxl import load_workbook
    from openpyxl.utils import get_column_letter
    try:
        with ZipFile(io.BytesIO(raw)) as z:
            if len(z.infolist()) > 400 or sum(p.file_size for p in z.infolist()) > 24*1024*1024:
                raise SheetError('Excel 解压后过大，请只保留报价工作表。')
            for p in z.infolist():
                if p.filename.lower().endswith(('.xml', '.rels')):
                    xml = z.read(p).replace(b'\x00', b'').upper()
                    if b'<!DOCTYPE' in xml or b'<!ENTITY' in xml:
                        raise SheetError('不支持包含外部实体的工作簿。')
                if p.filename.endswith('vbaProject.bin') or 'externalLinks/' in p.filename:
                    raise SheetError('请移除宏或外部链接，复制为数值后上传。')
        # Read the saved calculation results only. A formula with no saved result is not a blank quote.
        result = []
        for cached in (True, False):
            book = load_workbook(io.BytesIO(raw), data_only=cached, read_only=True, keep_links=False)
            try:
                if len(book.worksheets) > 12:
                    raise SheetError('工作表过多，请只保留报价工作表。')
                if cached:
                    for sheet in book:
                        if sheet.sheet_state != 'visible':
                            continue
                        sheet.reset_dimensions()
                        rows = []
                        for n, row in enumerate(sheet.iter_rows(), 1):
                            if n > MAX_ROWS or len(row) > MAX_COLS:
                                raise SheetError('工作表超出 500 行或 100 列，请清除多余的空行和列。')
                            rows.append([clean(c.value) for c in row])
                        if any('总计' in row or '总价' in row for row in rows):
                            result.append((sheet.title, rows))
                    if len(result) != 1:
                        raise SheetError('请保留一张含“总计”或“总价”列的可见报价表。')
                else:
                    name, rows = result[0]
                    sheet = book[name]
                    sheet.reset_dimensions()
                    for n, row in enumerate(sheet.iter_rows()):
                        for i, cell in enumerate(row):
                            if cell.data_type == 'f' and not rows[n][i]:
                                raise SheetError(f'{get_column_letter(i+1)}{n+1} 公式没有计算结果。请用 Excel 或 WPS 重算并保存，或直接粘贴数值。')
            finally:
                book.close()
        return result[0]
    except SheetError:
        raise
    except Exception as exc:
        raise SheetError('无法读取 Excel，请确认文件未加密且格式为 .xlsx。') from exc


def read_rows(name, raw):
    ext = Path(name).suffix.lower()
    if not raw or len(raw) > LIMIT or ext not in EXTENSIONS:
        raise SheetError('请提交不超过 5 MB 的 XLSX、CSV、TXT 或 TSV 文件。')
    if ext == '.xlsx':
        return _excel(raw)
    for enc in (('utf-16',) if raw.startswith((b'\xff\xfe', b'\xfe\xff')) else ('utf-8-sig','gb18030')):
        try:
            text = raw.decode(enc)
            break
        except UnicodeError:
            pass
    else:
        raise SheetError('文件编码无法识别，请另存为 UTF-8。')
    delim = '\t' if '\t' in text else (';' if text.count(';') > text.count(',') else ',')
    rows = []
    try:
        for row in csv.reader(io.StringIO(text), delimiter=delim, strict=True):
            if len(row) > MAX_COLS or len(rows) >= MAX_ROWS:
                raise SheetError('最多支持 500 行、100 列。')
            rows.append([clean(v) for v in row])
    except csv.Error as exc:
        raise SheetError('CSV 分隔符或引号不匹配，请从 Excel 重新复制。') from exc
    return '', rows


def detect_day(name, sheet, rows):
    # Prices such as 20260 in vehicle columns are not calendar dates.
    values = [v for row in rows for v in row if '日期' in v or '年' in v or DATES.fullmatch(v)]
    for group in (values, [sheet], [name]):
        matches = {m for value in group for m in DATES.findall(value)}
        if matches:
            if len(matches) > 1:
                raise SheetError('发现多个报价日期，请指定报价日期。')
            try:
                return date(*map(int, matches.pop()))
            except ValueError:
                raise SheetError('日期无效，请手动填写报价日期。') from None
    raise SheetError('未识别到日期，请补充报价日期，或在文件名中写入完整年月日。')


def money(text, location):
    if text in ('', '询价', '-', '—', '无', '暂无'):
        return Decimal(0)
    if not re.fullmatch(r'(?:\d{1,7}|\d{1,3}(?:,\d{3}){1,2})(?:\.\d{1,10})?', text):
        raise SheetError(location + '金额无效，请检查数值、公式及千分位。')
    return Decimal(text.replace(',', ''))


def columns(rows):
    for n, row in enumerate(rows):
        idx = [i for i, v in enumerate(row) if v in ('总计','总价')]
        if idx:
            break
    else:
        raise SheetError('没有识别到各车型的总价或总计列。')
    if not n or idx != list(range(6, 3+4*len(idx), 4)):
        raise SheetError('需要两行表头，每种车型依次为司机、转关、税点、总计。')
    first = rows[n-1]
    if first[1] not in ('目的地/车型','目的地','目的城市','城市','目的地／车型') or first[2] != '国家':
        raise SheetError('表头前三列应为序号、目的地/车型、国家。')
    columns = {}
    for i in idx:
        if row[i-3] not in ('司机','运费','司机运费') or row[i-2:i] != ['转关','税点']:
            raise SheetError(f'第 {i+1} 列前的费用字段不匹配，无法安全识别总价。')
        vehicle = re.split('[（(]',first[i-3])[0].replace('平板车','平板')
        if vehicle not in VEHICLES or vehicle in columns:
            raise SheetError(f'第 {i-2} 列车型未识别或重复，请核对名称和轴数。')
        columns[vehicle] = i
    if any(row[idx[-1]+1:]) or any(first[idx[-1]+1:]):
        raise SheetError('最后一组表头缺少总价列或存在多余列。')
    return n+1, columns


def parse(name, raw, markup, explicit=None, known=None):
    sheet, rows = read_rows(name, raw)
    width = max(map(len, rows), default=0)
    for row in rows:
        row.extend([''] * (width - len(row)))
    start, indices = columns(rows)
    day = explicit or detect_day(name, sheet, rows[:start])
    scale = 1 + Decimal(str(markup)) / 100
    previous = dict(known or {})
    previous.update(KNOWN)
    groups, excluded, warnings, seen = {}, [], [], set()
    current = ''
    if set(indices) != set(VEHICLES):
        warnings.append('表格缺少常用车型，请核对后再发布。')
    for n, row in enumerate(rows[start:], start+1):
        if not any(row):
            continue
        city = row[1]
        if row[2]:
            current = row[2]
        if any(row[max(indices.values())+1:]) or not re.fullmatch(r'[\u4e00-\u9fff·]{2,12}', city):
            raise SheetError(f'第 {n} 行城市或列数异常，请去除备注及错列。')
        # Historical vendor files merge Minsk into the Russian block.
        country = '白俄罗斯' if city == '明斯克' and current == '俄罗斯' else current
        if country not in COUNTRIES or previous.get(city, country) != country:
            raise SheetError(f'第 {n} 行城市与国家不匹配，请核对合并单元格。')
        if city in seen:
            raise SheetError(f'第 {n} 行 {city} 重复，请确认后只保留一行。')
        seen.add(city)
        if city not in previous:
            warnings.append(f'新城市，请确认 {country} · {city} 的归属与名称。')
        for vehicle, i in indices.items():
            label = f'第 {n} 行 {city} · {vehicle} '
            total = money(row[i], label)
            freight = money(row[i-3], label)
            if total in (0,520) or not freight:
                reason = '运费缺失，排除残留总价' if total not in (0,520) else '无有效总价'
                excluded.append(label+reason)
                if country not in ('俄罗斯','白俄罗斯') or freight:
                    warnings.append(label+reason)
                continue
            amount = (total*scale).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
            if amount < 1 or amount >= 1000000:
                raise SheetError(label+'超出可支持的价格范围。')
            if total < 1000 or total < freight:
                warnings.append(label+'总价异常偏低，请复核。')
            groups.setdefault(country,{}).setdefault(city,{})[vehicle] = str(amount)
    if not groups:
        raise SheetError('没有有效报价，请确认运费和总价均有填写。')
    return day, groups, excluded, warnings
