'use strict';
(() => {
  const sidebar = document.getElementById('qa-sidebar');
  if (!sidebar) return;
  const toggle = document.querySelector('.qa-menu-toggle');
  const close = document.querySelector('.qa-sidebar-close');
  const backdrop = document.querySelector('.qa-menu-backdrop');
  const mobile = window.matchMedia('(max-width: 1000px)');
  const setOpen = (open, restoreFocus = false) => {
    document.body.classList.toggle('qa-menu-open', open && mobile.matches);
    toggle?.setAttribute('aria-expanded', String(open && mobile.matches));
    sidebar.inert = mobile.matches && !open;
    sidebar.setAttribute('aria-hidden', String(mobile.matches && !open));
    if (open && mobile.matches) close?.focus();
    if (!open && restoreFocus) toggle?.focus();
  };
  toggle?.addEventListener('click', () => setOpen(!document.body.classList.contains('qa-menu-open')));
  close?.addEventListener('click', () => setOpen(false, true));
  backdrop?.addEventListener('click', () => setOpen(false, true));
  mobile.addEventListener('change', () => setOpen(false));
  document.addEventListener('keydown', (event) => {
    if (!mobile.matches || !document.body.classList.contains('qa-menu-open')) return;
    if (event.key === 'Escape') setOpen(false, true);
    if (event.key !== 'Tab') return;
    const controls = [...sidebar.querySelectorAll('a,button,input')].filter((node) => node.getClientRects().length && !node.disabled);
    if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1)?.focus(); }
    else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0]?.focus(); }
  });
  const search = document.getElementById('qa-nav-search');
  search?.addEventListener('input', () => {
    const query = search.value.trim().toLocaleLowerCase();
    let visible = 0;
    sidebar.querySelectorAll('.qa-nav-group').forEach((group) => {
      let groupVisible = false;
      group.querySelectorAll('[data-nav-label]').forEach((item) => {
        item.hidden = !item.dataset.navLabel.toLocaleLowerCase().includes(query);
        if (!item.hidden) { groupVisible = true; visible += 1; }
      });
      group.hidden = !groupVisible;
    });
    const empty = sidebar.querySelector('.qa-nav-empty');
    if (empty) empty.hidden = visible > 0;
  });
  setOpen(false);
})();
