(() => {
  const menu = document.getElementById('rule-menu');
  const mobile = matchMedia('(max-width: 830px)');
  const list = menu.querySelector('.rule-links');
  const sections = Array.from(document.querySelectorAll('.rule-layout article > section'), section => ({
    section, link: list.querySelector('a[href="#' + section.id + '"]')
  }));
  let current, scheduled = false;
  function mark() {
    scheduled = false;
    let selected = sections[0];
    for (const entry of sections) {
      if (entry.section.getBoundingClientRect().top <= (mobile.matches ? 90 : 50)) selected = entry;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      selected = sections[sections.length - 1];
    }
    if (current === selected.link) return;
    if (current) current.removeAttribute('aria-current');
    current = selected.link;
    current.setAttribute('aria-current', 'location');
    menu.querySelector('summary span').textContent = current.textContent;
    if (menu.open && !list.matches(':focus-within')) {
      const item = current.getBoundingClientRect(), box = list.getBoundingClientRect();
      if (item.top < box.top || item.bottom > box.bottom) list.scrollTop += item.top - box.top - 10;
    }
  }
  function layout() {
    menu.open = !mobile.matches;
    mark();
  }
  layout();
  mobile.addEventListener('change', layout);
  window.addEventListener('scroll', () => {
    if (!scheduled) requestAnimationFrame(mark);
    scheduled = true;
  }, {passive: true});
  window.addEventListener('load', mark);
  list.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a || !mobile.matches) return;
    menu.open = false;
    // The collapsing panel changes the document height, including for repeated anchors.
    requestAnimationFrame(() => document.getElementById(a.hash.slice(1)).scrollIntoView());
  });
  const status = document.querySelector('.rule-status');
  let timer;
  document.querySelectorAll('.rule-copy').forEach(button => {
    if (document.querySelector('.rule-draft')) return;
    button.hidden = false;
    button.addEventListener('click', async () => {
      const url = new URL(location.pathname, location.origin);
      url.hash = button.dataset.copy;
      try {
        await navigator.clipboard.writeText(url.href);
        clearTimeout(timer);
        status.textContent = '已复制本节链接';
        timer = setTimeout(() => { status.textContent = ''; }, 2000);
      } catch {
        window.prompt('请复制本节链接', url.href);
      }
    });
  });
})();
