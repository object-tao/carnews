"""Small projections of the same verified, filtered calendar shown in cgr/board.html."""
from collections import Counter

from django.utils import timezone


def reservation_cards(report, groups, dates, *, filtered=False):
    if not groups or not dates:
        return [], []
    day = report.date if report.date in dates else dates[0]
    common = {
        'day': day.isoformat(),
        'start': dates[0].isoformat(),
        'end': dates[-1].isoformat(),
        'captured': timezone.localtime(report.run.started_at).strftime('%H:%M'),
        'filtered': filtered,
    }
    overview = []
    details = []
    china = []
    totals = Counter()
    for group in groups:
        rows = []
        for node in group['nodes']:
            cell = next((entry for entry in node['cells'] if entry.day == day), None)
            if cell is None:
                # A missing observation must not be counted as zero or closed.
                return [], []
            rows.append({
                'name': node['checkpoint'].name,
                'state': cell.state,
                'quotas': cell.quotas,
                'earliest': {entry['tier']: entry['day'].isoformat() if entry['day'] else None
                             for entry in node['earliest']},
            })
        counts = Counter(row['state'] for row in rows)
        totals.update(counts)
        overview.append({'name': group['name'], 'size': len(rows), 'states': dict(counts)})

        direction = group['name'] if group['name'].endswith('方向') else group['name'] + '方向'
        details.extend(_sheets(rows, common, direction))
        if group['code'] == 'cn':
            # Use the same observations for both formats, even on filtered calendars.
            focus = {**common, 'china': True}
            if len(rows) > 1:
                china.extend(_sheets(rows, focus, '中哈口岸总览'))
            for row in rows:
                china.extend(_sheets([row], focus, row['name']))

    return [{
        **common, 'title': '筛选结果总览' if filtered else '各方向总览',
        'size': sum(totals.values()), 'directions': overview, 'states': dict(totals),
    }, *details], china


def _sheets(rows, common, title):
    # Limit rows and columns independently. A new source tier must never
    # displace another tier or get added to its quota.
    tiers = sorted({key for row in rows for key in row['earliest']}, key=int)
    pages = [(rows[i:i + 10], tiers[j:j + 2]) for i in range(0, len(rows), 10)
             for j in range(0, max(1, len(tiers)), 2)]
    for number, (batch, columns) in enumerate(pages, 1):
        suffix = f'（{number}／{len(pages)}）' if len(pages) > 1 else ''
        yield {
            **common, 'title': title + suffix, 'size': len(batch),
            'nodes': batch, 'tiers': columns,
        }
