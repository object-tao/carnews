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
  const zone = /^\/zone\/?$/.test(location.pathname) ||
    (location.pathname === '/' && /^#\/zone\/?$/.test(location.hash));
  if (location.origin !== 'https://mon.declarant.by' || !zone) return null;
  const names = new Map(ports.map(p => [p.toLowerCase(), p]));
  const clean = s => s.trim().replace(/\s+/g,' ').toLowerCase();
  const number = s => /^\d{1,3} \d{3}$/.test(s) ? s.replace(' ','') : s;
  const truck = /^(?:грузовые(?: автомобили| авто| тс)?|грузовики|фуры|количество грузовых автомобилей|货车|truck|trucks|local_shipping)$/;
  function truckHeader(cell) {
    if (truck.test(clean(cell.innerText))) return true;
    return [cell,...cell.querySelectorAll('[title],[alt],[aria-label],[class],[data-icon],use')].some(node =>
      ['title','alt','aria-label','class','data-icon','href'].some(key => {
        const label = clean(node.getAttribute(key) || '');
        return truck.test(label) || /(?:^|[\s#])(?:fa-truck|mdi-truck|icon-truck|truck-icon)(?:\s|$)/.test(label);
      }));
  }
  for (const table of document.querySelectorAll('table')) {
    if (!table.getClientRects().length) continue;
    const rows = [...table.rows];
    const header = rows.find(r => r.querySelector('th'));
    if (!header || [...header.cells].some(c => c.colSpan !== 1)) continue;
    const cells = [...header.cells];
    const trucks = cells.map((cell,i)=>truckHeader(cell) ? i : -1).filter(i=>i>=0);
    if (trucks.length !== 1) continue;
    const icons = !truck.test(clean(cells[trucks[0]].innerText));
    if (icons && !(cells.length===7 && trucks[0]===2 &&
        /^(名称|наименование|название|пункт пропуска)/.test(clean(cells[0].innerText)) &&
        /zo内车辆总数|всего|общее.*тс|тс.*зо/.test(clean(cells[5].innerText)) &&
        /优先事项|приоритет|льгот|вне очеред/.test(clean(cells[6].innerText)))) continue;
    const result = [];
    for (const r of rows) {
      if (!r.getClientRects().length || r.cells.length !== cells.length) continue;
      const values = [...r.cells].map(c=>number(clean(c.innerText)));
      const matches = values.map(value => names.get(value)).filter(Boolean);
      if (matches.length !== 1) continue;
      if (icons && (!names.has(values[0]) || !values.slice(1,6).every(s=>/^\d{1,6}$/.test(s)) ||
          values.slice(1,5).reduce((sum,n)=>sum+Number(n),0)!==Number(values[5]))) return null;
      result.push({name:matches[0],countTruck:values[trucks[0]]});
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

// Keys published by roshansky/belarus-border-queue. Only the trucks series
// is relevant. Their importer can coerce an unparseable field to zero.
const archiveKeys = {
  'Бенякони':'benekainys', 'Берестовица':'berestovitsa', 'Брест':'brest',
  'Брузги':'bruzgi', 'Григоровщина':'grigorov', 'Каменный Лог':'stone_log',
  'Козловичи':'kozlovichi',
};
const hour = 3600000;
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const pad = value => String(value).padStart(2,'0');

export function readArchive(data, ports, now) {
  if (ports.length !== 7 || new Set(ports).size !== 7) throw new Error('archive_layout');
  // GPK publishes at even hours in Minsk. Wait for the new slot at midnight
  // instead of presenting the previous day's 22:00 as today's data.
  const local = new Date(now + 3*hour);
  local.setUTCHours(local.getUTCHours() - local.getUTCHours()%2, 0, 0, 0);
  const target = local.getTime() - 3*hour;
  const label = pad(local.getUTCDate())+' '+months[local.getUTCMonth()]+', '+pad(local.getUTCHours())+':00';
  const rows = ports.map(port=>{
    const series = data?.[archiveKeys[port]];
    if (!series || !['timestamps','labels','trucks'].every(k => Array.isArray(series[k])) ||
        series.labels.length !== series.timestamps.length || series.trucks.length !== series.timestamps.length) {
      throw new Error('archive_layout');
    }
    const i = series.timestamps.lastIndexOf(target);
    if (i === -1) throw new Error('archive_pending');
    if (series.timestamps.indexOf(target) !== i || series.labels[i] !== label) throw new Error('archive_layout');
    const count = series.trucks[i];
    if (count === null || count === 0) return {port,trucks:null};
    if (!Number.isSafeInteger(count) || count < 0 || count > 100000) throw new Error('archive_layout');
    return {port,trucks:count};
  });
  if (!rows.some(row=>row.trucks!==null)) throw new Error('archive_empty');
  return {rows, source:'gpk', observed_at:new Date(target).toISOString()};
}

export async function archiveSnapshot(ports) {
  const repo = 'roshansky/belarus-border-queue';
  const file = 'gpk_real_archive.json';
  const get = (url, timeout) => fetch(url, {redirect:'error', signal:AbortSignal.timeout(timeout),
    headers:{'User-Agent':'Quantum-Border-Reports/1.0 (+https://truck.diwuzhou.cn/)'}});
  // Prefer an immutable citation. The public raw file stays available even when
  // the unauthenticated GitHub API quota on a shared egress IP is exhausted.
  let revision = 'main';
  try {
    const commits = await get('https://api.github.com/repos/'+repo+'/commits?sha=main&path='+file+'&per_page=1',8000);
    if (commits.ok) {
      const sha = (await commits.json())?.[0]?.sha;
      if (/^[a-f0-9]{40}$/.test(sha)) revision=sha;
    }
  } catch { /* use main */ }
  const raw = await get('https://raw.githubusercontent.com/'+repo+'/'+revision+'/'+file, 23000);
  if (!raw.ok || Number(raw.headers.get('content-length')) > 12000000) throw new Error('archive_network');
  const data = await raw.json();
  const now = Date.now();
  return {...readArchive(data,ports,now), revision, read_at:new Date(now).toISOString()};
}
