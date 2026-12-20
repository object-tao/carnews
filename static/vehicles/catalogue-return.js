// Keep shared detail URLs clean. Only restore a list opened in this tab.
try {
  const back = document.querySelector('[data-catalogue-return]');
  const raw = sessionStorage.getItem('vehicle.origin');
  if (raw && back && document.referrer) {
    const state = JSON.parse(raw);
    const source = new URL(state.list, location.origin);
    const ref = new URL(document.referrer);
    const root = back.pathname;
    if (state.detail === location.pathname && ref.origin === location.origin &&
        source.origin === ref.origin && source.pathname === ref.pathname &&
        (source.pathname === root || source.pathname.startsWith(root) &&
          /^[a-z0-9-]+\/$/.test(source.pathname.slice(root.length)))) {
      back.href = source.href;
      back.addEventListener('click', () => {
        try { sessionStorage.setItem('vehicle.return', raw); } catch {}
      });
    }
  }
} catch {
  // Storage is optional, including in private browsing.
}
