"""Self-contained publication format shared with migration 0002. Keep v1 stable."""


def snapshot(guide):
    rows = []
    sources = {}
    for rule in guide.rules.filter(enabled=True).select_related('source').order_by('position', 'pk'):
        ref = rule.source
        if ref and ref.pk not in sources:
            sources[ref.pk] = dict(number=len(sources) + 1, name=ref.name, edition=ref.edition,
                                   url=ref.url, checked=str(ref.checked), effective=str(ref.effective or ''))
        rows.append(dict(id=rule.pk, chapter=rule.chapter, heading=rule.heading,
                         value=format(rule.value, 'f').rstrip('0').rstrip('.') if rule.value is not None else '',
                         unit=rule.unit, detail=rule.detail, basis=rule.basis, clause=rule.clause,
                         ref=sources[ref.pk]['number'] if ref else None))
    return dict(name=guide.name, code=guide.code, english=guide.english, summary=guide.summary,
                reviewed=str(guide.reviewed), note=guide.note, rules=rows, sources=list(sources.values()))
