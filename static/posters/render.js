'use strict';
const pens = { blue: '#1A2757', deep: '#0B1838', red: '#C61D29', gold: '#FFCA58', paper: '#FFFFFF' };
const cn = 'PosterSC, "Microsoft YaHei", "PingFang SC", sans-serif',
  en = 'PosterInter, sans-serif';
export function renderPoster(d, meta, pic, logo, flag, { showLogo, showLink }) {
  const { blue, deep, red, gold, paper } = pens;
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 2400;
  const c = canvas.getContext('2d', { alpha: false });

  c.imageSmoothingQuality = 'high';
  const box = (x, y, w, h, fill) => {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  };
  const stroke = (x, y, a, b, col, t) => {
    c.strokeStyle = col;
    c.lineWidth = t;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.stroke();
  };
  const polygon = (p, color) => {
    c.fillStyle = color;
    c.beginPath();
    p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
  };
  function shade(a, b, steps) {
    const g = c.createLinearGradient(0, a, 0, b);
    for (let [at, v] of steps) g.addColorStop(at, v);
    box(0, a, 1600, b - a, g);
  }
  function text(value, x, y, px, weight, color, font = cn, align = 'left', track = 0, max = 1560) {
    c.save();
    c.textAlign = align;
    c.textBaseline = 'alphabetic';
    c.fillStyle = color;
    c.letterSpacing = track + 'px';
    c.font = weight + ' ' + px + 'px ' + font;
    let m = c.measureText(value);
    if (m.width > max) {
      px = Math.floor((px * max) / m.width);
      c.font = weight + ' ' + px + 'px ' + font;
      m = c.measureText(value);
    }
    const top = Math.round(y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    const start = align === 'right' ? x - m.width : align === 'center' ? x - m.width / 2 : x;
    if (start < -1 || start + m.width > 1601 || y < 0 || y > 2400) throw Error('超出画布 ' + value);
    c.fillText(value, x, top);
    c.restore();

    return m.width;
  }
  function mark(x, y) {
    c.drawImage(logo, x, y - 50, 122, 100);
    text('深圳昆腾', x + 146, y - 21, 53, 900, blue, cn, 'left', 3);
    text('Quantum', x + 148, y + 31, 34, 760, blue, en, 'left', 1.6);
  }
  function brand(y) {
    if (showLogo) {
      mark(77, y);
    } else {
      stroke(76, y, 470, y, '#BAC7D8', 3);
      stroke(1130, y, 1524, y, '#BAC7D8', 3);
    }
    const divider = showLogo ? 1172 : 714;
    text(d.metrics ? '报告日期' : '报价日期', divider - 30, y, 36, 600, blue, cn, 'right', 1);
    stroke(divider, y - 24, divider, y + 24, red, 5);
    text(meta.date.replaceAll('-', '.'), divider + 353, y, 56, 790, blue, en, 'right', 0, 321);
  }
  function arrow(x, y, w, color) {
    const end = x + w;
    polygon(
      [
        [x, y - 6],
        [end - 27, y - 6],
        [end - 53, y - 32],
        [end - 34, y - 32],
        [end, y],
        [end - 34, y + 32],
        [end - 53, y + 32],
        [end - 27, y + 6],
        [x, y + 6],
      ],
      color,
    );
  }
  function banner(x, y, width) {
    c.drawImage(flag, x, y - width * 0.375, width, width * 0.75);
    c.lineWidth = 1.5;
    c.strokeStyle = '#16275B20';
    c.strokeRect(x, y - width * 0.375, width, width * 0.75);
  }
  function route(y, color, arrColor, flagged = true) {
    const total = meta.origin.length + d.country.length,
      gap = 160;
    const px = Math.min(161, Math.floor(((flagged ? 1284 : 1448) - gap) / total) + 3);
    const advance = text(meta.origin, 72, y, px, 900, color, cn, 'left', -3);
    arrow(72 + advance + 25, y + 4, gap - 50, arrColor);
    text(d.country, 72 + advance + gap, y, px, 900, color, cn, 'left', -3);
    if (flagged) banner(1404, y + 1, 118);
  }
  function qr(x, y) {
    const n = meta.matrix.length,
      pitch = Math.floor(360 / (n + 8)),
      pad = 4 * pitch;
    const inset = Math.floor((360 - (n + 8) * pitch) / 2);
    x += inset;
    y += inset;
    box(x, y, n * pitch + 2 * pad, n * pitch + 2 * pad, paper);
    meta.matrix.forEach((row, i) =>
      row.forEach((on, j) => {
        if (on) box(x + pad + j * pitch, y + pad + i * pitch, pitch, pitch, '#081738');
      }),
    );
  }
  function foot(night = false) {
    const primary = night ? paper : blue,
      secondary = night ? '#C7D4EA' : '#3B4D6A';
    box(0, 2020, 1600, 380, night ? deep : paper);
    const headline = d.metrics ? '数据来源：中国电子口岸' : '含运费及境外转关费用';
    const note = d.metrics ? '数据截至北京时间 ' + d.as_of : '本期价格仅供参考，订车前请重新确认。';
    if (!showLink) {
      text(headline, 800, 2150, 60, 790, primary, cn, 'center');
      text(note, 800, 2266, 48, 520, secondary, cn, 'center');
      return;
    }
    box(76, 2087, 9, 51, night ? '#F3444B' : red);
    text(headline, 110, 2113, 48, 790, primary);
    text(note, 76, 2210, 41, 520, secondary);
    text('truck.diwuzhou.cn', 76, 2307, 40, 730, primary, en);
    text('扫码查阅', 1130, 2184, 39, 680, primary, cn, 'right', 1);
    text('本期原文', 1130, 2240, 39, 680, primary, cn, 'right', 1);
    qr(1165, 2030);
  }
  function units(y, color, anchor = 1522, sz = 43) {
    const width = text('美元 / 车', anchor, y, sz, 700, color, cn, 'right', 1);
    text('USD', anchor - width - 24, y + 1, sz, 800, color, en, 'right', 0.6);
  }
  function landscape(y) {
    const height = Math.round((1600 * pic.naturalHeight) / pic.naturalWidth);
    c.drawImage(pic, 0, y, 1600, height);
    return y + height;
  }
  if (d.metrics) {
    box(0, 0, 1600, 2400, paper);
    brand(90);
    const start = text('霍尔果斯口岸', 82, 242, 140, 900, blue);
    text('放行报告', start + 118, 242, 140, 900, red);
    landscape(344);
    drawReleaseStats(d, { box, text, stroke });
    foot(true);
    return canvas;
  }
  const label = d.vehicle.replace(/([56]轴)$/, ' $1');
  const road = 'KHORGOS   /   ' + d.en;
  const count = d.prices.length;
  if (count >= 3 && count <= 9) {
    const night = '#0D2045';
    box(0, 0, 1600, 2400, night);
    landscape(pic.naturalHeight / pic.naturalWidth > 0.52 ? 250 : 324);
    box(0, 0, 1600, 324, '#F7FAFF');
    shade(324, 516, [
      [0, '#F7FAFF'],
      [0.27, '#F7FAFFF2'],
      [0.68, '#ECF6FF9E'],
      [1, '#DEF2FF00'],
    ]);
    shade(937, 1100, [
      [0, '#0D204500'],
      [0.48, '#0D2045CF'],
      [1, night],
    ]);
    box(0, 1100, 1600, 920, night);
    brand(92);
    route(264, blue, red);
    box(78, 388, 74, 11, red);
    text(label, 183, 395, 66, 820, blue, cn, 'left', 0, 700);
    text(road, 1524, 396, 32, 730, blue, en, 'right', 2.8, 611);
    const secondary = '#CADAF2';
    text('目的城市', 78, 1107, 44, 660, secondary);
    text('整车参考运价', 1192, 1107, 44, 660, secondary, cn, 'right');
    units(1107, secondary, 1522, 41);
    stroke(77, 1165, 1524, 1165, '#8097B9', 3);
    const rowH = 835 / d.prices.length;
    for (let i = 0; i < d.prices.length; i++) {
      const { city, amount } = d.prices[i],
        y = 1165 + rowH * (i + 0.5);
      text(city, 78, y, 58, 730, paper, cn, 'left', 0, 790);
      text(amount, 1524, y, 67, 760, gold, en, 'right', 0.6);
      if (i + 1 < d.prices.length)
        stroke(78, Math.round(y + rowH / 2), 1524, Math.round(y + rowH / 2), '#3C5071', 2);
    }
    foot();
  } else if (count >= 10) {
    box(0, 0, 1600, 2400, paper);
    landscape(pic.naturalHeight / pic.naturalWidth > 0.52 ? 388 : 427);
    shade(1147, 1289, [
      [0, '#0B193800'],
      [1, '#0B1938DD'],
    ]);
    brand(90);
    route(235, blue, red, true);
    polygon(
      [
        [0, 334],
        [665, 334],
        [623, 450],
        [0, 450],
      ],
      red,
    );
    text(label, 78, 392, 66, 860, paper, cn, 'left', 0, 507);
    polygon(
      [
        [683, 334],
        [1600, 334],
        [1600, 450],
        [641, 450],
      ],
      blue,
    );
    text(road, 1519, 393, 39, 680, paper, en, 'right', 4.2, 782);
    box(0, 1216, 1600, 908, paper);
    polygon(
      [
        [0, 1216],
        [820, 1216],
        [797, 1230],
        [0, 1230],
      ],
      red,
    );
    polygon(
      [
        [820, 1216],
        [1600, 1216],
        [1600, 1230],
        [797, 1230],
      ],
      blue,
    );
    text('目的城市及整车参考运价', 78, 1303, 47, 800, blue);
    units(1303, blue, 1524, 43);
    stroke(76, 1368, 1524, 1368, blue, 3);
    const half = Math.ceil(count / 2),
      h = 625 / half;
    stroke(800, 1398, 800, 1950, '#D1D8E3', 2);
    for (let i = 0; i < d.prices.length; i++) {
      const { city, amount } = d.prices[i],
        right = i >= half,
        idx = i % half;
      const x = right ? 862 : 78,
        y = 1367 + h * (idx + 0.5);
      text(city, x, y, 55, 760, deep, cn, 'left', 0, 298);
      text(amount, x + 661, y, 64, 790, red, en, 'right', -0.8, 339);
      if (idx < half - 1) stroke(x, y + h / 2, x + 662, y + h / 2, '#D3DCE9', 2);
    }
    foot(true);
  } else {
    box(0, 0, 1600, 2400, '#F9FBFF');
    brand(95);
    stroke(77, 185, 1523, 185, '#BAC7D8', 2);
    route(330, blue, red, true);
    text(label, 78, 510, 91, 870, blue, cn, 'left', 0, 726);
    box(71, 602, 112, 12, red);
    text(road, 1523, 524, 41, 700, blue, en, 'right', 3.3, 662);
    const end = landscape(627);
    shade(627, 768, [
      [0, '#F9FBFF'],
      [0.55, '#F9FBFF66'],
      [1, '#F9FBFF00'],
    ]);
    shade(1399, end, [
      [0, '#0B183800'],
      [1, deep],
    ]);
    box(0, end, 1600, 2020 - end, deep);
    text('目的城市', 79, 1566, 45, 630, '#BDCEE7');
    text('整车参考运价', 1175, 1566, 45, 630, '#BDCEE7', cn, 'right');
    units(1566, '#BDCEE7', 1523, 42);
    stroke(78, 1632, 1522, 1632, '#526786', 3);
    const names = {
      莫斯科: 'Москва',
      圣彼得堡: 'Санкт-Петербург',
      明斯克: 'Мінск',
      杜尚别: 'Душанбе',
      苦盏: 'Худжанд',
      叶卡捷琳堡: 'Екатеринбург',
    };
    for (let i = 0; i < d.prices.length; i++) {
      const { city, amount } = d.prices[i],
        y = count === 1 ? 1816 : 1724 + i * 181;
      text(city, 78, y - (names[city] ? 23 : 0), 80, 820, paper, cn, 'left', 0, 670);
      if (names[city]) text(names[city], 82, y + 61, 38, 600, '#BFCFE9', en, 'left', 1.8);
      text(amount, 1521, y, 114, 800, paper, en, 'right', -1.2, 716);
      if (count > 1 && !i) stroke(78, 1816, 1522, 1816, '#526786', 2);
    }
    box(0, 2009, 1600, 11, red);
    foot();
  }
  return canvas;
}

function drawReleaseStats({ metrics, vehicle_types: vehicles, cargo_types: cargo }, { box, text, stroke }) {
  const { blue, red, gold, paper } = pens;
  const muted = '#526884';
  const track = '#E4EBF4';
  box(0, 853, 1600, 239, blue);
  metrics.forEach((metric, i) => {
    const x = 212 + 392 * i;
    if (i) stroke(x - 196, 904, x - 196, 1042, '#53648A', 2);
    text(metric.label, x, 920, 48, 650, '#E5EFFF', cn, 'center');
    const ink = metric.kind === 'release' ? gold : paper;
    const width = text(metric.value, x - 22, 1019, 90, 800, ink, en, 'center', 0, 292);
    text('辆', x - 12 + width / 2, 1036, 34, 600, ink);
  });

  function heading(label, section, y) {
    box(76, y - 28, 11, 56, red);
    text(label, 115, y, 59, 850, blue);
    const note = !section.consistent
      ? '分项合计与放行总数不一致，暂不显示占比'
      : section.empty
        ? '放行总数为零，暂无占比'
        : '按放行量统计';
    text(note + ' · 单位：辆', 1524, y, 36, 570, section.consistent ? muted : red, cn, 'right', 0, 925);
  }

  heading('整车出境类型', vehicles, 1168);
  vehicles.items.forEach((item, i) => {
    const x = 76 + i * 762;
    box(x, 1255, 26, 26, i ? red : blue);
    text(item.label, x + 51, 1268, 49, 700, blue);
    text(item.value, x + (vehicles.show_shares ? 470 : 684), 1268, 66, 790, blue, en, 'right', 0, 299);
    if (vehicles.show_shares) text(item.share + '%', x + 684, 1268, 48, 680, muted, en, 'right', 0, 195);
  });
  box(76, 1334, 1448, 22, track);
  if (vehicles.show_shares) {
    const first = Math.round((1448 * Number(vehicles.items[0].width)) / 100);
    box(76, 1334, first, 22, blue);
    box(76 + first, 1334, 1448 - first, 22, red);
  }

  heading('重车货类分布', cargo, 1438);
  cargo.items.forEach((item, i) => {
    const y = 1534 + 86 * i;
    if (i) stroke(76, y - 43, 1524, y - 43, track, 2);
    text(item.label, 76, y, 48, 680, blue, cn, 'left', 0, 516);
    if (cargo.show_shares) {
      box(635, y - 10, 440, 20, track);
      box(635, y - 10, (440 * Number(item.width)) / 100, 20, blue);
      text(item.share + '%', 1524, y, 44, 620, muted, en, 'right', 0, 185);
    }
    text(item.value, cargo.show_shares ? 1288 : 1524, y, 57, 800, blue, en, 'right', 0, 187);
  });
}
