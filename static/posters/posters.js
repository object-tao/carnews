const root = document.querySelector('[data-poster-cards]');
const $ = (id) => document.getElementById('rp-' + id);
const config = root.dataset;
const isReport = config.posterCards === 'report-card';
const isReservation = config.posterCards === 'reservation-cards';
const isRate = config.posterCards === 'rate-cards';
function readCards(id) {
  const data = JSON.parse(document.getElementById(id).textContent);
  if (isRate) return data;
  const image = root.querySelector('.rp-strip img').src;
  return (isReport ? [data] : data).map((card) => ({
    ...card,
    image,
    flag: card.china ? null : config.flag,
  }));
}
const cards = readCards(config.posterCards);
const officialCard = cards[0]?.official ? { ...cards[0].official, image: cards[0].image } : null;
const chinaCards = isReservation && document.getElementById('china-cards') ? readCards('china-cards') : null;
let activeCards = chinaCards || cards;
const dialog = $('dialog'),
  country = $('country'),
  vehicle = $('vehicle'),
  art = $('art');
const formats = ['png', 'jpg'];
const displayOptions = () => ({ showLogo: $('logo').checked, showLink: $('link').checked });
const reportName = (card) => (card.china ? '中哈口岸预约日报_' : '哈萨克斯坦口岸预约日报_') + config.date;
function filename(card) {
  if (isReservation) {
    const title = card.title.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_');
    return reportName(card) + '_' + title + '_预约日' + card.day;
  }
  if (card.queue && $('queue-source')) return (card.gpk ? '白俄罗斯边防统计_' : '白俄罗斯电子等候区_') + config.date;
  if (card.queue) return '白俄罗斯口岸货车排队日报_' + config.date;
  if (isReport) return '霍尔果斯口岸【' + config.date + '】放行报告';
  return config.date + '_' + config.origin + '至' + card.country + '_' + card.vehicle;
}
const byCountry = () => cards.filter((card) => card.code === country.value);
function currentCard() {
  if (isReservation) return activeCards[$('sheet').selectedIndex];
  if (officialCard && $('queue-source').value === 'official') return officialCard;
  return isReport ? cards[0] : byCountry()[vehicle.selectedIndex];
}
const message = (text) => {
  $('status').textContent = text;
};
let preview, job, resources;
let version = 0;

async function image(url) {
  const pic = new Image();
  pic.src = url;
  await pic.decode();
  return pic;
}

async function prepare() {
  const [vendor, renderer, logo] = await Promise.all([
    import(config.vendor),
    import(config.renderer),
    image(config.logo),
    document.fonts.load('900 80px PosterSC', '霍尔果斯'),
    document.fonts.load('800 40px PosterInter', 'Москва2026.12 USD'),
  ]);
  const qr = vendor.qrcode(0, 'M');
  qr.addData(config.url, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const matrix = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
  return { vendor, renderer, logo, meta: { date: config.date, ...config, matrix } };
}

function encode(canvas, format) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Image encoding failed'))),
      format === 'png' ? 'image/png' : 'image/jpeg',
      0.96,
    );
  });
}
async function generate(card, types, options) {
  if (!resources)
    resources = prepare().catch((err) => {
      resources = null;
      throw err;
    });
  const [assets, pic, flag] = await Promise.all([
    resources,
    image(card.image),
    card.flag ? image(card.flag) : null,
  ]);
  const canvas = assets.renderer.renderPoster(card, assets.meta, pic, assets.logo, flag, options);
  try {
    const files = {};
    for (const type of types) files[type] = await encode(canvas, type);
    return files;
  } finally {
    // Return the canvas backing store before rendering the next truck on mobile.
    canvas.width = canvas.height = 0;
  }
}

function clearPreview() {
  preview = null;
  art.hidden = true;
  art.removeAttribute('src');
  $('full').removeAttribute('src');
  $('zoom').disabled = true;
  $('share').hidden = $('copy').hidden = true;
  for (const type of formats) {
    const link = $(type);
    if (link.hasAttribute('href')) URL.revokeObjectURL(link.href);
    link.removeAttribute('href');
  }
}

function busy(state) {
  for (const id of ['country-zip', 'current-zip', 'all', 'format']) if ($(id)) $(id).disabled = state;
  for (const id of ['country', 'vehicle', 'sheet', 'china', 'world', 'logo', 'link', 'queue-source'])
    if ($(id)) $(id).disabled = !!job;
  $('stop').hidden = !job;
}

async function select() {
  const ticket = ++version;
  const card = currentCard();
  clearPreview();
  busy(true);
  $('retry').hidden = true;
  $('wait').hidden = false;
  $('wait').textContent = '正在生成海报…';
  const caption = isReservation
    ? card.title
    : isReport
      ? (card.queue ? '七口岸排队汇总' : '放行与预约汇总')
      : card.prices.length + ' 城 · ' + config.currency + '/' + config.unit;
  $('caption').textContent = caption + ' · 1600 × 2400 像素';
  message('');
  try {
    const files = await generate(card, formats, displayOptions());
    if (ticket !== version) return;
    for (const type of formats) {
      const link = $(type);
      link.href = URL.createObjectURL(files[type]);
      link.download = filename(card) + '.' + type;
    }
    art.alt = !isRate
      ? filename(card)
      : config.origin + '至' + card.country + ' ' + card.vehicle + ' ' + config.date + ' 整车运价海报';
    art.src = $('jpg').href;
    await art.decode();
    if (ticket !== version) return;
    $('wait').hidden = true;
    art.hidden = false;
    $('zoom').disabled = false;
    preview = files;
    $('copy').hidden = !(navigator.clipboard?.write && window.ClipboardItem);
    const share = new File([files.jpg], $('jpg').download, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [share] })) {
      preview.share = share;
      $('share').hidden = false;
    }
    busy(false);
  } catch (error) {
    if (ticket !== version) return;
    clearPreview();
    $('wait').hidden = false;
    $('wait').textContent = '海报暂时无法生成';
    message('请检查网络后重新生成，或刷新页面。');
    $('retry').hidden = false;
    console.error(error);
  }
}

function chooseCountry() {
  const last = vehicle.value;
  const list = byCountry();
  vehicle.replaceChildren(...list.map((card) => new Option(card.vehicle, card.vehicle)));
  if (list.some((c) => c.vehicle === last)) vehicle.value = last;
  else if (country.value === 'kz') setDefault('17米平板5轴');
  else if (country.value === 'uz') setDefault('大通道6轴');
  function setDefault(value) {
    if (list.some((c) => c.vehicle === value)) vehicle.value = value;
  }
  $('country-zip').textContent = '本国 ' + list.length + ' 张';
  select();
}

async function archive(list, scope) {
  const token = {};
  job = token;
  busy(true);
  const choice = isReport ? 'both' : $('format').value;
  const options = displayOptions();
  const types = choice === 'both' ? formats : [choice];
  const chunks = [];
  try {
    const { vendor } = await resources;
    const zip = new vendor.Zip((err, part) => {
      if (err) throw err;
      chunks.push(new Blob([part]));
    });
    for (const [i, card] of list.entries()) {
      if (job !== token) return;
      message(
        isReport
          ? '正在打包报告海报…'
          : '正在打包 ' +
              (i + 1) +
              ' / ' +
              list.length +
              ' · ' +
              (isReservation ? card.title : card.country + ' ' + card.vehicle),
      );
      const files = !isRate && card === currentCard() ? preview : await generate(card, types, options);
      if (job !== token) return;
      for (const type of types) {
        const entry = new vendor.ZipPassThrough(filename(card) + '.' + type);
        zip.add(entry);
        entry.push(new Uint8Array(await files[type].arrayBuffer()), true);
      }
    }
    if (job !== token) return;
    zip.end();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(chunks, { type: 'application/zip' }));
    if (isRate) link.download = config.date + '_' + config.origin + '_' + scope + '_运价海报_' + choice + '.zip';
    else if (list.length === 1) link.download = filename(list[0]) + '.zip';
    else link.download = reportName(list[0]) + '_预约日' + list[0].day + '_' + choice + '.zip';
    link.textContent = '重新下载 ZIP';
    message('已生成 ' + list.length + ' 张海报。');
    $('status').append(link);
    link.click();
    setTimeout(() => {
      URL.revokeObjectURL(link.href);
      link.remove();
    }, 120000);
  } catch (error) {
    if (job !== token) return;
    message('打包未完成，请重试或单独下载 JPG。');
    console.error(error);
  } finally {
    if (job === token) {
      job = null;
      busy(false);
    }
  }
}

if (isReservation) {
  function setScope(list) {
    activeCards = list;
    const china = list === chinaCards;
    $('china')?.setAttribute('aria-pressed', String(china));
    $('world')?.setAttribute('aria-pressed', String(!china));
    $('sheet').replaceChildren(
      ...list.map((card, i) => {
        const suffix = china
          ? card.size > 1
            ? ' · ' + card.size + ' 个口岸'
            : ''
          : ' · ' + card.size + ' 个节点';
        return new Option(card.title + suffix, String(i));
      }),
    );
    $('all').hidden = list.length === 1;
    $('all').textContent = (china ? '中哈 ' : '全部 ') + list.length + ' 张';
    if (dialog.open) select();
  }
  if ($('china')) {
    $('china').onclick = () => setScope(chinaCards);
    $('world').onclick = () => setScope(cards);
  }
  setScope(activeCards);
  $('sheet').onchange = select;
  $('current-zip').onclick = () => archive([currentCard()]);
} else if (isRate) {
  for (const [code, name] of new Map(cards.map((c) => [c.code, c.country])))
    country.add(new Option(name, code));
  country.onchange = chooseCountry;
  vehicle.onchange = select;
  $('country-zip').onclick = () => archive(byCountry(), byCountry()[0].country);
}
if ($('queue-source')) {
  const updateTime = () => {
    const d = currentCard();
    $('queue-time').textContent = d.gpk ? '统计时间 ' + d.observed
      : d.page_time ? '官网显示时间 ' + d.page_time + '（时区未注明）' : '读取时间 ' + d.as_of;
  };
  updateTime();
  $('queue-source').onchange = () => { updateTime(); select(); };
}
$('logo').onchange = select;
$('link').onchange = select;
$('open').onclick = () => {
  dialog.showModal();
  dialog.scrollTop = 0;
  if (isRate) chooseCountry();
  else select();
};
$('close').onclick = () => dialog.close();
dialog.onclose = () => {
  ++version;
  job = null;
  clearPreview();
  busy(false);
  message('');
};
$('zoom').onclick = () => {
  $('full').src = $('png').href;
  $('full').alt = art.alt;
  $('large').showModal();
  $('large').scrollTop = $('large').scrollLeft = 0;
};
$('large').querySelector('button').onclick = () => $('large').close();
$('retry').onclick = select;
$('stop').onclick = () => {
  job = null;
  busy(false);
  message('已取消打包。');
};
$('all').onclick = () => archive(isReport ? [currentCard()] : activeCards, '全部');
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': preview.png })]);
    message('已复制海报，可直接粘贴。');
  } catch {
    message('浏览器未允许复制，请先下载或长按保存。');
  }
};
$('share').onclick = async () => {
  try {
    await navigator.share({ files: [preview.share] });
  } catch (err) {
    if (err.name !== 'AbortError') message('当前设备无法直接分享，请先下载 JPG。');
  }
};
if (dialog.showModal && HTMLCanvasElement.prototype.toBlob) root.hidden = false;
