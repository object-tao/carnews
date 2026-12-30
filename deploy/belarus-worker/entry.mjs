import puppeteer from '@cloudflare/puppeteer';
import {archiveSnapshot, readSummary, tableSummary, send} from './queue.mjs';

const aggregate = 'https://belarusborder.by/info/checkpoint';
const snapshot = rows => ({rows, read_at:new Date().toISOString()});
function fresh(response) {
  const date = Date.parse(response.headers.get('date'));
  return Number(response.headers.get('age') || 0) < 300 && Number.isFinite(date) && Math.abs(Date.now()-date) < 300000;
}

async function collect(env, ports) {
  // Optional operator-issued access, provisioned only as a Worker secret.
  if (env.QUEUE_API_TOKEN) {
    try {
      const url = new URL(aggregate);
      url.searchParams.set('token', env.QUEUE_API_TOKEN);
      const res = await fetch(url, {redirect:'error', cache:'no-store', signal:AbortSignal.timeout(15000)});
      if (res.ok && fresh(res)) {
        const rows = readSummary(await res.json(), ports);
        if (rows) return snapshot(rows);
      }
    } catch { /* The public waiting-zone table is independent of API availability. */ }
  }
  let browser;
  try {
    browser = await puppeteer.launch(env.BROWSER);
    const page = await browser.newPage();
    const res = await page.goto('https://mon.declarant.by/#/zone',{waitUntil:'domcontentloaded', timeout:30000});
    if (!res?.ok() || new URL(page.url()).origin !== 'https://mon.declarant.by') return {error:'access'};
    for (let i=0; i<7; i++) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      const rows = readSummary(await page.evaluate(tableSummary, ports), ports);
      if (rows) return snapshot(rows);
    }
    return {error:/verification|challenge|captcha/i.test(await page.title()) ? 'verification' : 'layout'};
  } catch (err) {
    return {error:err.name==='TimeoutError' ? 'timeout' : /net::ERR_/.test(err.message) ? 'network' : 'browser'};
  } finally {
    if (browser) await browser.close().catch(()=>{});
  }
}

export default {
  async scheduled(event, env) {
    if (!env.RELAY) throw new Error('Queue relay is not configured');
    const {id,ports,officialOnly} = await send(env.RELAY, 'start', {});
    if (!id) return;
    let result = await collect(env, ports);
    if (result.error && !officialOnly) {
      const primary = result.error;
      try {
        result = {...await archiveSnapshot(ports), primary};
      } catch (err) {
        result = {primary, error:/^archive_(pending|layout|empty)$/.test(err.message) ? err.message : 'archive_network'};
      }
    }
    const payload = {id, ...result};
    // Lost acknowledgments are safe to retry with the original run identifier.
    try {
      await send(env.RELAY, 'finish', payload);
    } catch {
      await send(env.RELAY, 'finish', payload);
    }
  }
};
