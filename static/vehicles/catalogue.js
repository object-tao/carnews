(() => {
  const root = document.querySelector('#vehicle-catalogue');
  if (!root) return;
  const $ = selector => root.querySelector(selector);
  const all = selector => Array.from(root.querySelectorAll(selector));
  const query = $('#cat-query');
  const sort = $('#cat-sort');
  const list = $('.vr-list');
  const options = $('#cat-options');
  const toggle = $('.cat-toggle');
  const mobile = matchMedia('(max-width: 700px)');
  const section = $('.cat-sections [aria-current]');
  const inSection = location.pathname !== root.dataset.root;
  const fields = all('[data-key]').map(group => ({
    key: group.dataset.key,
    label: group.getAttribute('aria-label'),
    select: group.matches('select'),
    group,
    choices: [...group.querySelectorAll('button,option')],
  }));
  const keys = ['q', ...fields.map(f => f.key), 'sort'];
  const form = new Map();
  const collator = new Intl.Collator('zh-CN', {numeric: true});
  let expanded = false;
  let order = '';
  let shareTimer;

  // Keep units separate so 五轴 matches 5线5轴 but not 15轴, 5轴线 or 5.5米.
  function normalize(text) {
    const digits = '零一二三四五六七八九';
    return text.normalize('NFKC').toLowerCase()
      .replace(/([一二三四五六七八九]?)十([一二三四五六七八九]?)(?=轴|线|米|层|尺)/g,
        (_, a, b) => String((digits.indexOf(a) || 1) * 10 + digits.indexOf(b)))
      .replace(/[一二三四五六七八九](?=轴|线|米|层|尺)/g, s => String(digits.indexOf(s)))
      .replace(/(\d)\s*(?:米|m(?![a-z]))/g, '$1米')
      .replace(/(\d)\s+(?=[线轴层尺])/g, '$1')
      .replace(/(\d)轴线/g, '$1线')
      .replace(/(rmg|rs|cx|jy|db|ax|dt|pj|dp)\s*[- ]?\s*(?=\d)/g, '$1')
      .replace(/1线(?:两|2)轴/g, '1线双轴')
      .replace(/风叶/g, '叶片')
      .replace(/蓬布/g, '篷布')
      .replace(/厢式|箱式/g, '厢式')
      .replace(/[\s/、，,·-]+/g, ' ').trim();
  }

  function matches(text, term) {
    if (!/^\d/.test(term)) return text.includes(term);
    let i = text.indexOf(term);
    while (i >= 0) {
      if (i === 0 || !/[\d.]/.test(text[i - 1])) return true;
      i = text.indexOf(term, i + 1);
    }
    return false;
  }

  const data = JSON.parse(document.getElementById('cat-data').textContent);
  const rows = Array.from(list.children, (li, index) => {
    const {tags, search} = data[index];
    const labels = Object.values(tags).flat().filter(t => t !== '钢卷钢材');
    return {li, tags, name: li.querySelector('h2').textContent,
            text: normalize(search + ' ' + labels.join(' '))};
  });

  function readUrl() {
    const params = new URLSearchParams(location.search);
    form.clear();
    query.value = (params.get('q') || '').slice(0, query.maxLength);
    if (query.value.trim()) form.set('q', query.value.trim());
    for (const {key, choices} of fields) {
      const value = params.get(key);
      if (value && choices.some(el => el.value === value)) form.set(key, value);
    }
    sort.value = ['asc','desc'].includes(params.get('sort')) ? params.get('sort') : '';
    if (sort.value) form.set('sort', sort.value);
  }

  function link(path, allowed = keys) {
    const url = new URL(path, location.origin);
    for (const key of allowed) {
      if (form.has(key)) url.searchParams.set(key, form.get(key));
    }
    return url;
  }

  function set(key, value) {
    if (value) form.set(key, value);
    else form.delete(key);
    history.replaceState(null, '', link(location.pathname));
    paint();
  }

  function showOptions() {
    options.hidden = mobile.matches && !expanded;
    toggle.setAttribute('aria-expanded', String(!options.hidden));
    $('#cat-toggle-label').textContent = options.hidden ? '展开筛选' : '收起筛选';
  }

  function chips() {
    const tray = $('#cat-chips');
    tray.replaceChildren();
    function add(label, fn) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label + '  ×';
      button.setAttribute('aria-label', '移除' + label);
      button.onclick = fn;
      tray.append(button);
    }
    if (inSection) add(section.firstChild.textContent.trim(), () => {
      location.assign(link(root.dataset.root, ['q','cargo','view','sort']));
    });
    if (form.has('q')) add(form.get('q'), () => {
      query.value = '';
      set('q', '');
      query.focus();
    });
    for (const {key, label, select} of fields) {
      if (form.has(key)) add((select ? label + ' ' : '') + form.get(key), () => set(key, ''));
    }
    $('.cat-applied').hidden = !tray.childElementCount;
  }

  function paint() {
    const text = normalize(form.get('q') || '');
    const terms = text.replace(/(\d+(?:\.\d+)?(?:线|轴|米|尺|层))/g, ' $1 ').split(/\s+/).filter(Boolean);
    const selected = fields.filter(f => form.has(f.key));
    const available = new Map(fields.map(f => [f.key, new Set()]));
    let visible = 0;
    for (const row of rows) {
      row.li.hidden = true;
      if (!terms.every(t => matches(row.text, t))) continue;
      const missed = selected.filter(f => !row.tags[f.key]?.includes(form.get(f.key)));
      if (!missed.length) {
        row.li.hidden = false;
        visible++;
      }
      // An option replaces the current value within its own group.
      if (missed.length > 1) continue;
      for (const field of missed.length ? missed : fields) {
        for (const value of row.tags[field.key] || []) available.get(field.key).add(value);
      }
    }
    for (const {group, select, key, choices} of fields) {
      const value = form.get(key) || '';
      if (select) group.value = value;
      for (const el of choices) {
        el.disabled = !!el.value && value !== el.value && !available.get(key).has(el.value);
        if (!select) el.setAttribute('aria-pressed', String(value === el.value));
      }
    }
    if (sort.value !== order) {
      order = sort.value;
      const items = rows.slice();
      if (order) items.sort((a, b) => (order === 'asc' ? 1 : -1) * collator.compare(a.name, b.name));
      list.replaceChildren(...items.map(r => r.li));
    }
    $('#cat-count').textContent = visible;
    $('.cat-empty').hidden = !!visible;
    $('#cat-help').hidden = !form.has('cargo') || !visible;
    $('#cat-address').hidden = true;
    $('#cat-share span').textContent = '复制链接';
    chips();
  }

  query.addEventListener('input', e => {
    if (!e.isComposing) set('q', query.value.trim());
  });
  query.addEventListener('compositionend', () => set('q', query.value.trim()));
  sort.onchange = () => set('sort', sort.value);
  for (const {key, select, group, choices} of fields) {
    if (select) group.onchange = () => set(key, group.value);
    else for (const el of choices) el.onclick = () => set(key, el.value);
  }
  for (const button of all('[data-reset]')) button.onclick = () => {
    if (inSection) return location.assign(root.dataset.root);
    history.replaceState(null, '', location.pathname);
    readUrl();
    paint();
  };
  toggle.onclick = () => {
    expanded = !expanded;
    showOptions();
  };
  mobile.addEventListener('change', showOptions);
  $('#cat-share').onclick = async () => {
    const url = link(location.pathname).href;
    const label = $('#cat-share span');
    clearTimeout(shareTimer);
    try {
      await navigator.clipboard.writeText(url);
      label.textContent = '已复制';
    } catch {
      const address = $('#cat-address');
      address.value = url;
      address.hidden = false;
      address.select();
      label.textContent = '手动复制';
    }
    shareTimer = setTimeout(() => { label.textContent = '复制链接'; }, 2500);
  };

  // Keep common selections when drilling down. Each section has its own technical fields.
  for (const a of all('.cat-sections a')) a.onclick = e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (a !== section) location.assign(link(a.pathname, ['q', 'cargo', 'view', 'sort']));
  };
  list.addEventListener('click', e => {
    const a = e.target.closest('.vr-card');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const state = {list: location.pathname + location.search, detail: a.pathname, y: scrollY, expanded};
    history.replaceState(state, '', location.href);
    try { sessionStorage.setItem('vehicle.origin', JSON.stringify(state)); } catch {}
  });
  function restore() {
    let state = history.state;
    try {
      const saved = sessionStorage.getItem('vehicle.return');
      sessionStorage.removeItem('vehicle.return');
      if (saved) state = JSON.parse(saved);
    } catch {}
    if (state?.list !== location.pathname + location.search) return;
    expanded = state.expanded;
    showOptions();
    requestAnimationFrame(() => scrollTo({top: state.y, behavior: 'instant'}));
  }

  readUrl();
  paint();
  for (const el of all('[data-enhance]')) el.hidden = false;
  showOptions();
  addEventListener('pageshow', restore);
  addEventListener('popstate', () => { readUrl(); paint(); restore(); });
})();
