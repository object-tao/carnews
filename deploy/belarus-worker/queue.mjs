// Both source adapters must supply one explicit truck count per configured port.
export function readSummary(data, ports) {
  if (!Array.isArray(data?.result)) return null;
  const names = new Map(ports.map(p => [p.toLowerCase(), p]));
  const found = new Map();
  for (const row of data.result) {
    const name = names.get(String(row?.name).trim().replace(/\s+/g,' ').toLowerCase());
    if (!name) continue;
    const value = row.countTruck;
    if (found.has(name) ||
        !(Number.isInteger(value) || (typeof value === 'string' && /^\d{1,6}$/.test(value))) ||
        Number(value) < 0 || Number(value) > 100000) return null;
    found.set(name, Number(value));
  }
  return found.size === ports.length ? ports.map(port => ({port, trucks:found.get(port)})) : null;
}

// Executed in the browser. Never return other columns or individual vehicle records.
export function tableSummary(ports) {
  if (location.origin !== 'https://mon.declarant.by' || !/^\/zone\/?$/.test(location.pathname)) return null;
  const names = new Map(ports.map(p => [p.toLowerCase(), p]));
  const clean = s => s.trim().replace(/\s+/g,' ').toLowerCase();
  for (const table of document.querySelectorAll('table')) {
    if (!table.getClientRects().length) continue;
    const rows = [...table.rows];
    const header = rows.find(r => r.querySelector('th'));
    if (!header || [...header.cells].some(c => c.colSpan !== 1)) continue;
    const trucks = [...header.cells].map((cell,i) => {
      const caption = clean(cell.innerText || cell.querySelector('[alt]')?.alt || cell.title || '');
      return /^(?:грузовые(?: автомобили| авто| тс)?|грузовики|фуры|количество грузовых автомобилей)$/.test(caption) ? i : -1;
    }).filter(i => i >= 0);
    if (trucks.length !== 1) continue;
    const result = [];
    for (const r of rows) {
      if (!r.getClientRects().length || r.cells.length !== header.cells.length) continue;
      const matches = [...r.cells].map(c => names.get(clean(c.innerText))).filter(Boolean);
      if (matches.length !== 1) continue;
      const raw = clean(r.cells[trucks[0]].innerText);
      result.push({name:matches[0], countTruck:/^\d{1,3} \d{3}$/.test(raw) ? raw.replace(' ','') : raw});
    }
    if (result.length === ports.length) return {result};
  }
  return null;
}

export async function send(secret, step, payload) {
  const path = '/integrations/belarus-queue/' + step + '/';
  const body = JSON.stringify(payload);
  const stamp = String(Math.floor(Date.now()/1000));
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), {name:'HMAC', hash:'SHA-256'}, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, enc.encode(stamp+'\nPOST\n'+path+'\n'+body));
  const signature = Array.from(new Uint8Array(digest), n=>n.toString(16).padStart(2,'0')).join('');
  const res = await fetch('https://truck.diwuzhou.cn'+path,{
    method:'POST', redirect:'error', body, signal:AbortSignal.timeout(15000),
    headers:{'Content-Type':'application/json','X-Europe-Timestamp':stamp,'X-Europe-Signature':signature}
  });
  if (!res.ok) throw new Error('Queue relay '+step+' HTTP '+res.status);
  return res.json();
}
