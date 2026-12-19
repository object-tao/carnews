(() => {
  const header = document.querySelector('.site-header');
  if (!header) return;
  const menu = header.querySelector('.menu');
  const nav = header.querySelector('#nav');
  const compact = window.matchMedia('(max-width: 1150px)');
  let opened = null;
  let timer;

  function show(group) {
    clearTimeout(timer);
    if (group === opened) return;
    if (opened) {
      opened.classList.remove('is-open');
      opened.querySelector('.nav-toggle').setAttribute('aria-expanded', 'false');
    }
    opened = group;
    if (group) {
      group.classList.add('is-open');
      group.querySelector('.nav-toggle').setAttribute('aria-expanded', 'true');
    }
  }

  function setMenu(expanded) {
    show(null);
    nav.classList.toggle('open', expanded);
    menu.setAttribute('aria-expanded', String(expanded));
  }

  menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  compact.addEventListener('change', () => setMenu(false));
  for (const group of nav.querySelectorAll('.nav-group')) {
    const button = group.querySelector('.nav-toggle');
    const panel = group.querySelector('.nav-panel');
    button.addEventListener('click', () => show(opened === group ? null : group));
    group.addEventListener('pointerenter', event => {
      if (compact.matches || event.pointerType !== 'mouse') return;
      clearTimeout(timer);
      timer = setTimeout(() => show(group), 100);
    });
    group.addEventListener('pointerleave', event => {
      if (compact.matches || event.pointerType !== 'mouse') return;
      clearTimeout(timer);
      if (!panel.contains(document.activeElement)) timer = setTimeout(() => show(null), 170);
    });
    group.addEventListener('keydown', event => {
      if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
      event.preventDefault();
      show(group);
      const links = Array.from(panel.querySelectorAll('a'));
      const index = links.indexOf(document.activeElement);
      const down = event.key === 'ArrowDown';
      const next = index === -1 ? (down ? 0 : links.length - 1) : index + (down ? 1 : -1);
      links[(next + links.length) % links.length].focus();
    });
  }

  function dismiss(event) {
    if (!header.contains(event.target)) setMenu(false);
    // On touchscreens the old panel must stay in place until the new button receives its click.
    else if (!compact.matches && opened && !opened.contains(event.target)) show(null);
  }
  document.addEventListener('click', dismiss);
  document.addEventListener('focusin', dismiss);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (opened) {
      const button = opened.querySelector('.nav-toggle');
      show(null);
      button.focus();
    } else if (nav.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  window.addEventListener('pageshow', () => setMenu(false));
  header.classList.add('nav-ready');

  // Categories belong to one resource type. Drop a stale category when switching types.
  const type = document.querySelector('.library-search select[name="type"]');
  const category = type?.form.elements.namedItem('category');
  if (category) {
    type.addEventListener('change', () => {
      category.value = '';
      category.disabled = type.value !== (type.querySelector('[selected]')?.value || '');
    });
  }
})();
