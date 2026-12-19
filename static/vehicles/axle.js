// Axle-line vehicle geometry and motion adapted from the supplied AX01 to AX06 models.
export function mount(canvas, { engine: kit, chassis, software, still, selectView }) {
  const { Be, L, _u, alloy, chrome, iron, lacquer, led, nickel, packParts, panel, rod, signal, steelBlue, tar } = kit;

  const host = canvas.closest('.vr-studio');
  const nodes = new Map(Array.from(host.querySelectorAll('[id^="ax-"]'), (el) => [el.id.slice(3), el]));
  const $ = (id) => nodes.get(id),
    svg = host.querySelector('#tel-scale');
  const engine = _u(canvas, { frustumSize: 8, pixelRatioCap: software ? 1 : 1.8, software, still }),
    { scene, root, camera, renderer, controls } = engine;
  let invalidate = () => {};
  const { add, black, cutPlate, flange, ground, gun, hexBolt, hose, marine, mr, plankMap, red, sides, tag, tractor } =
    chassis.build(kit, root, true);
  const N = ['fixed', 'hydraulic', 'modular', 'twin', 'bridge', 'spmt'].indexOf(host.dataset.axle);
  const initialCount = Number(host.dataset.lines),
    initialMass = Number(host.dataset.mass),
    initialCols = N === 3 || N === 5 ? 2 : 1;
  const val = (id) => Number($(id)?.value ?? 0);
  function txt(id, value) {
    const node = $(id);
    if (node && node.textContent !== value) node.textContent = value;
  }
  function pressed(button, isOn) {
    if (button && button.getAttribute('aria-pressed') !== String(isOn))
      button.setAttribute('aria-pressed', String(isOn));
  }
  const rad = Math.PI / 180,
    TAU = 2 * Math.PI,
    G = -1.95;
  const paint = [0x244f79, 0x096977, 0x264778][N % 3],
    gold = 0xe9a129,
    orange = 0xee9a14,
    shade = 0x344252,
    timberMap = plankMap();
  const vec = (x, y, z) => new L(x, y, z),
    cos = Math.cos,
    sin = Math.sin,
    rig = add(),
    floater = add(rig);
  function platform(parent, a, b, w) {
    let c = (a + b) / 2,
      len = b - a,
      rails = add(parent);
    for (let s of sides) {
      panel(rails, paint, c, -0.101, s * (w - 0.081), len, 0.192, 0.151);
      for (let y of [-0.02, -0.18]) panel(rails, steelBlue, c, y, s * (w - 0.081), len, 0.023, 0.176);
      for (let k = 0; k < Math.floor(len / 0.41); k++) {
        let x = a + 0.207 + k * 0.41;
        panel(rails, k % 2 ? chrome : 0xd52a32, x, -0.082, s * (w + 0.003), 0.366, 0.045, 0.017);
        hexBolt(rails, x, -0.147, s * (w + 0.006), 0.017);
        if (k % 3 === 1) {
          tag(rails, s * (w + 0.02), x, -0.135, 0.128, 0.045);
          panel(rails, iron, x, -0.008, s * (w - 0.256), 0.184, 0.023, 0.122);
          rod(rails, alloy, x, 0.005, s * (w - 0.256), 0.023, 0.133, 'x');
        }
      }
      for (let k = 0; k < 5; k++) {
        let d = (w - 0.533) / 5;
        let board = panel(parent, 0xe4c79d, c, -0.044, s * (0.363 + (k + 0.5) * d), len - 0.023, 0.074, d - 0.008);
        board.material.map = timberMap;
      }
    }
    panel(rails, shade, c, -0.043, 0, len, 0.075, 0.712);
    for (let x = a + 0.046; x < b; x += 0.164) panel(rails, nickel, x, -0.003, 0, 0.029, 0.011, 0.692);
    for (let x = a + 0.16; x < b; x += 0.52) panel(rails, gun, x, -0.125, 0, 0.106, 0.089, 2 * w - 0.25);
    packParts(rails);
  }
  function beamLink(g, col, a, b, r) {
    let p = new L(...a),
      q = new L(...b),
      d = q.clone().sub(p),
      m = p.lerp(q, 0.5);
    let o = rod(g, col, m.x, m.y, m.z, r, d.length(), 'y', 12);
    o.quaternion.setFromUnitVectors(new L(0, 1, 0), d.normalize());
    return o;
  }
  function tie(o, a, b) {
    let p = new L(...a),
      q = new L(...b),
      d = q.clone().sub(p);
    o.position.copy(p.lerp(q, 0.5));
    o.scale.y = d.length();
    o.quaternion.setFromUnitVectors(new L(0, 1, 0), d.normalize());
  }
  const sp = N === 5,
    bridge = N === 4,
    modular = N >= 2,
    tow = N === 2 || bridge,
    pitch = sp ? 1.52 : 1.49,
    W = sp ? 1.227 : 1.574,
    baseH = sp ? 1.49 : N === 0 ? 1.1 : 1.236,
    clamp = (x) => Math.max(0, Math.min(1, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    fmt = (x) => x.toFixed(2) + ' m',
    deg = (x) => (x / rad).toFixed(1) + '°';
  let count = initialCount,
    cols = initialCols,
    duo = tow,
    view = 'all',
    anim = '',
    action = '',
    t = 1,
    loaded = true,
    progress = 0,
    assembly = 1,
    expl = 0,
    opening = false,
    comp = 0,
    level = false,
    heat = false,
    cg = false,
    dims = true,
    tags = true,
    ghost = false,
    night = false,
    mode = 0,
    last = '',
    fitKey = '',
    oldTarget = null,
    base = 0,
    end = 0,
    start = 0,
    stageH = 0,
    slope = 0,
    roll = 0,
    deckY = 0,
    frontForce = 0,
    rearForce = 0,
    cargo = 0,
    turnMax = 0,
    joinX = 0,
    split = 0,
    longGap = 0,
    sideGap = 0,
    distance = 0;
  const ink = 0x20384a,
    steel = 0x304657,
    edge = 0x708594,
    accent = sp ? 0xd54a27 : 0x006d74,
    cream = 0xc5d3d3,
    oil = 0x759594,
    rows = [],
    linksX = [],
    ppus = [],
    rams = [],
    cabTyres = [],
    bridgeArms = [],
    weights = [],
    unit = add(floater),
    hook = add(unit),
    sling = add(unit),
    coil = add(unit),
    wall = add(unit),
    rigid = add(floater),
    deck = add(floater),
    brGroup = add(floater),
    apron = add();
  rig.add(tractor);

  // The combination and bridge models alone use a second tractor.
  const push = tow ? tractor.clone() : add(),
    pushLink = add(rig);
  if (tow) {
    rig.add(push);
    const pushPlate = add(push);
    panel(pushPlate, ink, 6.091, -0.601, 0, 2.231, 0.444, 2.201, 0.046);
    for (let j = 0; j < 5; j++)
      panel(pushPlate, j % 2 ? shade : steel, 6.091, -0.259 + j * 0.193, 0, 2.19, 0.173, 2.154, 0.038);
    for (let s of sides) panel(pushPlate, orange, 6.084, 0.103, s * 1.116, 0.178, 1.199, 0.055);
    panel(pushPlate, paint, 10.78, -1.124, 0, 0.435, 0.431, 2.437, 0.054);
    for (let s of sides) rod(pushPlate, orange, 11.042, -1.134, s * 0.189, 0.158, 0.166);
    packParts(pushPlate);
  }
  const bar = rod(pushLink, orange, 0, 0, 0, 0.097, 1, 'y'),
    barInner = rod(pushLink, gun, 0, 0, 0, 0.136, 1, 'y'),
    hitchA = add(pushLink),
    hitchB = add(pushLink);
  for (let g of [hitchA, hitchB]) {
    rod(g, gun, 0, 0, 0, 0.189, 0.367);
    rod(g, chrome, 0, 0, 0, 0.112, 0.453);
    panel(g, shade, 0, 0, 0, 0.366, 0.246, 0.244);
  }

  const neck = add(floater);
  if (!sp) {
    for (let s of sides) {
      let z = 0.978 * s;
      cutPlate(neck, paint, z, 0.198, [
        [3.585, 0.007],
        [3.749, 0.292],
        [4.575, 0.662],
        [7.407, 0.662],
        [7.566, 0.226],
        [4.648, 0.209],
        [4.04, -0.113],
      ]);
      flange(neck, steelBlue, z, 0.423, [3.741, 0.286], [4.594, 0.695]);
      flange(neck, steelBlue, z, 0.423, [4.575, 0.69], [7.505, 0.69]);
      for (let j = 0; j < 10; j++) {
        let x = 4.737 + j * 0.269;
        panel(neck, marine, x, 0.426, z, 0.047, 0.433, 0.351);
        hexBolt(neck, x, 0.569, z + s * 0.182, 0.024);
      }
      rod(neck, alloy, 4.098, 0.257, s * 1.088, 0.157, 0.161);
      rod(neck, gun, 4.098, 0.257, s * 1.188, 0.085, 0.055);
      panel(neck, black, 5.118, 0.443, s * 1.172, 0.741, 0.192, 0.021);
      for (let j = 0; j < 5; j++)
        panel(neck, signal, 4.848 + j * 0.133, 0.44, s * 1.192, 0.057, 0.166, 0.011).rotation.z = 0.324;
      for (let j = 0; j < 3; j++)
        hose(
          neck,
          j ? tar : red,
          0.019,
          [3.78, 0.34, z],
          [4.31, 1.11, z],
          [5.135, 0.668, z],
          [5.642, 0.7 + j * 0.05, z],
        );
    }
    for (let x of [4.39, 5.32, 6.578, 7.269]) panel(neck, marine, x, 0.39, 0, 0.174, 0.354, 1.898);
    rod(neck, gun, 6.376, 0.056, 0, 0.526, 0.31, 'y');
    for (let k = 0; k < 16; k++) panel(neck, nickel, 5.341 + 0.112 * k, 0.685, 0, 0.064, 0.028, 1.621);

    packParts(neck);
  }
  for (let cabRoot of [tractor, push])
    cabRoot.traverse((o) => {
      if (o.name === 'wheelAssembly') cabTyres.push(o);
    });
  function cylinder(g, a, b, r = 0.08) {
    let p = rod(g, orange, 0, 0, 0, r, 1, 'y'),
      q = rod(g, chrome, 0, 0, 0, r * 0.68, 1, 'y');
    let set = (u, v) => {
      let mid = u.map((x, i) => x * 0.44 + v[i] * 0.56);
      tie(p, u, mid);
      tie(q, mid, v);
    };
    set(a, b);
    return { p, q, set };
  }
  for (let s of sides) {
    if (N !== 0 && !sp) {
      rams.push(cylinder(floater, [0, 0, 0], [1, 1, 0], 0.114));
      rod(neck, orange, 4.61, 0.49, s * 1.156, 0.153, 0.159);
      rod(neck, gun, 4.61, 0.49, s * 1.253, 0.073, 0.043);
    }
  }
  function moduleEnd(g, x, sg) {
    panel(g, steel, x, -0.18, 0, 0.136, 0.35, 2 * W - 0.17);
    for (let s of sides) {
      let z = s * (W - 0.44);
      for (let j of [-1, 1]) {
        panel(g, paint, x + sg * 0.062, -0.2, z + j * 0.121, 0.28, 0.238, 0.088, 0.024);
        rod(g, chrome, x + sg * 0.12, -0.2, z + j * 0.169, 0.069, 0.04);
      }
      for (let j = 0; j < 4; j++)
        rod(g, [red, chrome, gold, black][j], x + sg * 0.074, -0.145, s * (0.237 + j * 0.101), 0.035, 0.093, 'x');
      panel(g, gun, x + sg * 0.084, -0.287, z, 0.062, 0.123, 0.493);
      for (let j = 0; j < 3; j++)
        panel(g, [signal, lacquer, led][j], x + sg * 0.12, -0.29, z + s * (j - 1) * 0.145, 0.036, 0.08, 0.117, 0.011);
    }
  }
  function power(g) {
    panel(g, steel, 0, -0.28, 0, 2.52, 0.215, 2.17, 0.06);
    panel(g, accent, 0, 0.077, 0, 2.356, 0.66, 2.02, 0.079);
    for (let s of sides) {
      for (let x of [-0.69, 0.38]) {
        panel(g, steel, x, 0.064, s * 1.017, 0.88, 0.443, 0.036, 0.018);
        for (let j = 0; j < 7; j++) panel(g, edge, x, -0.112 + j * 0.055, s * 1.04, 0.785, 0.022, 0.029);
      }
      for (let k = 0; k < 10; k++)
        panel(g, k % 2 ? cream : red, -1.189, -0.238, (k - 4.5) * 0.197, 0.06, 0.109, 0.18);
      rod(g, orange, 0.828, 0.59, s * 0.868, 0.065, 0.231, 'y');
      hose(
        g,
        black,
        0.031,
        [1, 0.26, s * 0.8],
        [1.42, 0.38, s * 0.63],
        [1.753, 0.28, s * 0.52],
        [1.91, -0.155, s * 0.489],
      );
    }
    for (let x of [-0.56, 0.54]) {
      rod(g, gun, x, 0.419, 0, 0.463, 0.053, 'y', 40);
      for (let i = 0; i < 9; i++) panel(g, edge, x, 0.455, 0, 0.811, 0.014, 0.025).rotation.y = (i * Math.PI) / 9;
      rod(g, nickel, x, 0.469, 0, 0.105, 0.042, 'y');
    }
    panel(g, gun, -1.175, 0.091, 0, 0.136, 0.486, 1.72);
    for (let i = 0; i < 23; i++) panel(g, edge, -1.254, 0.084, (i - 11) * 0.071, 0.042, 0.417, 0.017);
    packParts(g);
  }
  function axleRow(parent) {
    let g = add(parent),
      plate = add(g),
      parts = [],
      pin = add(g),
      heatBar = panel(g, accent, 0, 0.024, 0, pitch - 0.095, 0.072, W * 2 + 0.103, 0.021);
    platform(plate, -pitch / 2, pitch / 2, W);
    for (let s of sides) {
      panel(plate, paint, 0, -0.18, s * 0.489, pitch, 0.213, 0.225);
      panel(plate, steel, 0, -0.283, s * 0.489, pitch, 0.041, 0.331);
      for (let x of [-0.54, 0.54]) {
        panel(plate, marine, x, -0.134, s * 0.977, 0.095, 0.186, W - 0.58);
        hexBolt(plate, x, -0.11, s * (W + 0.016), 0.034);
      }
      rod(pin, orange, 0, -0.19, s * (W - 0.28), 0.085, 0.4, 'y');
      rod(pin, gun, 0, 0.023, s * (W - 0.28), 0.1, 0.047, 'y', 8);
      if (modular) {
        for (let j = 0; j < 3; j++)
          rod(plate, [tar, chrome, orange][j], 0, -0.226, s * (W - 0.32 + j * 0.055), 0.019, pitch, 'x', 10);
        panel(plate, steel, -0.44, -0.217, s * (W - 0.259), 0.127, 0.119, 0.239);
        for (let j = 0; j < 4; j++) hexBolt(plate, 0.183 + j * 0.078, -0.1, s * (W + 0.026), 0.023);
      }
      let pivot = add(g),
        a = add(pivot),
        hub = add(a),
        tires = [],
        r = sp ? 0.362 : 0.423;
      rod(pivot, steel, 0, -0.251, 0, 0.326, 0.102, 'y', 32);
      rod(pivot, chrome, 0, -0.314, 0, 0.264, 0.056, 'y', 32);
      for (let i = 0; i < 10; i++)
        rod(pivot, alloy, 0.282 * cos((TAU * i) / 10), -0.306, 0.282 * sin((TAU * i) / 10), 0.025, 0.052, 'y', 6);
      rod(hub, iron, 0, 0, 0, 0.104, sp ? 0.79 : 1.21);
      panel(hub, paint, 0.083, 0.137, 0, 0.417, 0.192, 0.218, 0.045);
      rod(hub, gun, 0.209, 0.21, 0, 0.09, 0.34);
      for (let d of [-1, 1]) {
        rod(hub, gun, 0, 0, d * 0.153, 0.18, 0.091);
        hexBolt(hub, 0.102, 0.174, d * 0.14, 0.04, d);
      }
      for (let d of sp ? [-0.234, 0.234] : [-0.55, -0.304, 0.304, 0.55]) {
        let wheel = mr(0, d);
        wheel.position.set(0, 0, d);
        wheel.children[0].scale.set(r, r, sp ? 0.314 : 0.295);
        a.add(wheel);
        tires.push({ wheel, d });
      }
      let ram = cylinder(pivot, [0.164, -0.2, 0], [0.21, -0.49, 0], 0.101);
      let arm = rod(pivot, paint, 0, 0, 0, 0.062, 1, 'y');
      let pipe = add(pivot);
      hose(
        pipe,
        tar,
        0.024,
        [-0.21, -0.19, 0.129],
        [-0.31, -0.36, 0.185],
        [-0.188, -0.493, 0.147],
        [0.086, -0.4, 0.1],
      );
      packParts(hub);
      parts.push({ pivot, a, tires, ram, arm, s, r, pipe, hub });
    }
    return { g, plate, parts, pin, heatBar };
  }
  function girder() {
    if (!bridge) return;
    for (let s of sides) {
      let arm = add(brGroup);
      bridgeArms.push({ arm, s });
      for (let k of sides) {
        let x = k * 5.98;
        panel(arm, paint, x, 0.52, 0, 3.42, 0.914, 0.428, 0.052);
        panel(arm, steel, x, 0.032, 0, 3.54, 0.126, 0.53);
        rod(arm, orange, x, 0.48, 0, 0.253, 0.585);
        rod(arm, gun, x, 0.48, 0, 0.148, 0.64);
        for (let j = 0; j < 6; j++) panel(arm, marine, k * (4.56 + j * 0.537), 0.494, 0, 0.067, 0.932, 0.501);
        for (let j of [-1, 1])
          hose(
            arm,
            tar,
            0.031,
            [x, 1, j * 0.121],
            [x - k * 0.63, 1.11, j * 0.123],
            [x - k * 1.14, 0.94, j * 0.14],
            [k * 4.33, 0.291, j * 0.163],
          );
        panel(arm, steel, k * 4.14, -0.19, 0, 0.792, 2.29, 0.324, 0.058);
        for (let j of [-1, 1]) {
          rod(arm, orange, k * 4.124, 0.302, j * 0.219, 0.111, 1.23, 'y');
          rod(arm, chrome, k * 4.124, -0.633, j * 0.219, 0.077, 0.755, 'y');
        }
      }
      packParts(arm);
    }
  }
  girder();
  const bridgePins = add(brGroup),
    cradle = add(brGroup);
  if (bridge)
    for (let s of sides)
      for (let k of sides) {
        rod(bridgePins, orange, k * 6.06, 0.72, s * 2.04, 0.109, 1.139, 'y');
        rod(bridgePins, steel, k * 6.06, 1.327, s * 2.04, 0.153, 0.079, 'y', 8);
      }
  if (bridge) {
    for (let s of sides) {
      panel(cradle, paint, 0, 0.289, s * 2.048, 8.65, 0.618, 0.277);
      for (let y of [0.041, 0.598]) panel(cradle, steel, 0, y, s * 2.048, 8.71, 0.069, 0.402);
      for (let j = -9; j <= 9; j++) {
        panel(cradle, marine, j * 0.451, 0.326, s * 2.048, 0.054, 0.504, 0.364);
        hexBolt(cradle, j * 0.451, 0.331, s * 2.25, 0.042);
      }
      for (let x of [-3.269, -2.27, 2.27, 3.269]) panel(cradle, steel, x, 0.114, 0, 0.387, 0.228, 4.124);
      for (let k of sides) {
        rod(cradle, orange, k * 4.135, 0.351, s * 2.049, 0.167, 0.58);
        rod(cradle, gun, k * 4.135, 0.351, s * 2.049, 0.101, 0.61);
      }
    }
    packParts(cradle);
  }

  // Reuse running gear up to the largest layout selected. Only the fixed
  // sections and cross-members need rebuilding when the axle count changes.
  function rebuild() {
    for (let r of rows) r.g.visible = false;
    for (let o of linksX) o.visible = false;
    for (let p of ppus) p.visible = false;
    split = bridge ? count / 2 : N === 2 && count === 10 ? 4 : Math.floor(count / 2);
    const span = count * pitch + (bridge ? 9.4 : 0);
    base = N === 0 ? Math.max(9.914, count * pitch + 2.7) : N === 1 ? Math.max(8.6, count * pitch + 2.7) : span;
    end = -base / 2;
    start = -end;
    joinX = end + split * pitch;
    let index = 0;
    for (let k = 0; k < cols; k++) {
      for (let i = 0; i < count; i++) {
        let row = rows[index] || (rows[index] = axleRow(deck));
        index++;
        row.g.visible = true;
        row.k = k;
        row.i = i;
        row.x = modular ? end + (i + 0.5) * pitch + (bridge && i >= split ? 9.4 : 0) : end + (0.5 + i) * pitch;
      }
      if (!linksX[k]) {
        let b = add(deck);
        moduleEnd(b, 0, -1);
        packParts(b);
        linksX[k] = b;
        let pg = add(deck);
        if (sp) power(pg);
        ppus[k] = pg;
      }
    }
    for (let o of [...rigid.children]) {
      o.traverse((m) => {
        if (m.isMesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
      rigid.remove(o);
    }
    if (!modular && base - count * pitch > 0.005) {
      platform(rigid, end + count * pitch, start, W);
      for (let s of sides)
        panel(rigid, paint, (end + count * pitch + start) / 2, -0.198, s * 0.508, base - count * pitch, 0.224, 0.27);
    }
    if (!modular) for (let s of sides) panel(rigid, paint, 0, -0.202, s * (W - 0.119), base, 0.185, 0.132);
    if (bridge)
      for (let s of sides) {
        let g = add(rigid);
        g.position.x = s * 6.06;
        rod(g, gun, 0, 0.092, 0, 1.063, 0.179, 'y', 48);
        panel(g, paint, 0, 0.202, 0, 1.075, 0.254, 4.498);
        for (let z of sides) rod(g, chrome, 0, 0.366, z * 2.054, 0.202, 0.35, 'y');
      }
    if (cols === 2)
      for (let i = 0; i < count; i++) {
        let x = rows[i].x;
        panel(rigid, steel, x, -0.124, 0, 0.383, 0.164, 0.913);
        for (let s of sides) rod(rigid, gold, x, 0.022, s * 0.119, 0.069, 0.113, 'y', 6);
      }
    if (!sp && cols === 2) panel(rigid, paint, start - 0.18, -0.117, 0, 0.352, 0.232, 4.368);
    packParts(rigid);
    fitKey = last = prevFade = '';
  }
  // Transformer, core, windings and lifting frame.
  const cover = add(unit),
    tank = add(wall);
  panel(tank, cream, 0, 1.51, 0, 5.024, 2.66, 2.36, 0.173);
  for (let y of [0.184, 2.804]) panel(tank, oil, 0, y, 0, 5.267, 0.158, 2.612, 0.045);
  for (let x of [-2.15, -1.32, 0, 1.32, 2.15]) panel(coil, steel, x, 0.077, 0, 0.246, 0.154, 2.821);
  for (let x of [-1.5, 0, 1.5]) {
    rod(coil, steel, x, 1.41, 0, 0.39, 2.323, 'y', 32);
    for (let k = 0; k < 21; k++)
      rod(coil, k % 7 === 0 ? 0x85421a : 0xcd742b, x, 0.481 + k * 0.096, 0, 0.626, 0.082, 'y', 40);
  }
  for (let y of [0.326, 2.59]) panel(coil, steel, 0, y, 0, 4.458, 0.228, 0.712);
  for (let s of sides) {
    for (let i = -12; i <= 12; i++) rod(tank, steel, i * 0.203, 2.903, s * 1.24, 0.033, 0.063, 'y', 6);
    for (let k = -1; k <= 1; k++) {
      let x = k * 1.567;
      for (let j = -7; j <= 7; j++)
        panel(wall, 0x8ca7a9, x + j * 0.088, 1.437, s * 1.498, 0.051, 1.768, 0.428, 0.018);
      for (let y of [0.515, 2.36]) {
        rod(wall, oil, x, y, s * 1.48, 0.088, 1.448, 'x');
        rod(wall, steel, x, y, s * 1.328, 0.084, 0.398);
        rod(wall, red, x, y, s * 1.256, 0.119, 0.047);
      }
    }
    for (let x of [-2.137, 2.137]) {
      panel(wall, steel, x, 2.989, s * 1.018, 0.23, 0.326, 0.178, 0.032);
      rod(wall, gold, x, 3.068, s * 1.018, 0.076, 0.23);
    }
    for (let x of [-2.49, 2.49]) {
      panel(wall, oil, x, 1.551, s * 0.782, 0.254, 2.481, 0.149);
      for (let j = 0; j < 7; j++) hexBolt(wall, x, 0.52 + j * 0.315, s * 0.879, 0.036);
    }
    for (let a of [-1, 1]) panel(cover, oil, a * 1.67, 3.14, -0.796, 0.139, 0.641, 0.112);
  }
  rod(cover, cream, 0, 3.514, -0.818, 0.424, 4.568, 'x', 48);
  for (let x of [-2.27, -1.722, 1.722, 2.27]) rod(cover, oil, x, 3.514, -0.818, 0.438, 0.067, 'x', 48);
  rod(cover, steel, 2.329, 3.512, -0.818, 0.196, 0.061, 'x');
  rod(cover, cream, 2.368, 3.512, -0.818, 0.141, 0.032, 'x');
  hose(
    cover,
    oil,
    0.064,
    [-2.24, 3.52, -0.818],
    [-2.563, 3.52, -0.818],
    [-2.563, 3.19, -0.133],
    [-2.214, 2.809, -0.111],
  );
  for (let i = -1; i <= 1; i++) {
    let x = 1.517 * i;
    rod(cover, steel, x, 2.938, 0.422, 0.253, 0.124, 'y');
    rod(cover, 0x674239, x, 3.51, 0.422, 0.103, 1.088, 'y');
    for (let k = 0; k < 11; k++) rod(cover, 0x754c3a, x, 3.044 + k * 0.086, 0.422, 0.204 - 0.006 * k, 0.041, 'y', 28);
    rod(cover, chrome, x, 4.027, 0.422, 0.121, 0.166, 'y');
    rod(cover, 0xc38e3d, x, 4.152, 0.422, 0.063, 0.136, 'y');
  }
  panel(wall, steel, 2.667, 1.488, 0, 0.39, 1.123, 1.13, 0.034);
  panel(wall, cream, 2.879, 1.489, 0, 0.04, 1.045, 1.04);
  for (let i = -1; i <= 1; i++) rod(wall, [red, gold, accent][i + 1], 2.92, 1.72, i * 0.22, 0.052, 0.085, 'x');
  for (let i = 0; i < 7; i++) panel(wall, steel, 2.91, 1.15 + i * 0.052, 0, 0.024, 0.022, 0.663);
  for (let j = 0; j < 2; j++)
    for (let s of sides)
      hose(
        wall,
        black,
        0.025,
        [2.71, 0.962, 0.213 * s + j * 0.09],
        [2.7, 0.419, 0.213 * s + j * 0.09],
        [2.413, 0.324, s * 0.797],
        [2.181, 0.26, s * 1.109],
      );
  panel(hook, orange, 0, 0, 0, 4.85, 0.238, 0.287, 0.042);
  for (let j = -9; j <= 9; j++) panel(hook, gun, j * 0.24, 0, 0.149, 0.094, 0.214, 0.016).rotation.z = 0.35;
  for (let s of sides) {
    panel(hook, orange, s * 2.137, 0, 0, 0.277, 0.231, 2.396, 0.032);
    for (let k of sides) {
      beamLink(hook, steel, [s * 2.137, 0.054, k * 1.018], [0, 1.782, 0], 0.037);
      rod(sling, steel, s * 2.137, 4.023, k * 1.018, 0.031, 1.91, 'y');
      rod(hook, gun, s * 2.137, -0.094, k * 1.018, 0.098, 0.21);
    }
  }
  panel(hook, orange, 0, 1.83, 0, 0.496, 0.576, 0.266, 0.062);
  rod(hook, gun, 0, 1.88, 0, 0.167, 0.321);
  for (let s of sides) rod(hook, gun, s * 0.122, 3.98, 0, 0.029, 4, 'y');
  for (let g of [tank, wall, cover, coil, hook, sling]) packParts(g);
  function fade(g, on) {
    g.traverse((o) => {
      if (o.isMesh) {
        o.material.transparent = on;
        o.material.opacity = on ? 0.155 : 1;
        o.material.depthWrite = !on;
        o.castShadow = !on;
      }
    });
  }
  const tyreSide = sp ? 0.624 : 0.782;
  panel(apron, 0x768594, 0, -0.102, 0, 86, 0.185, 32);
  for (let j = -20; j <= 20; j++)
    for (let s of sides) panel(apron, cream, j * 2, 0.002, 5.47 * s, 1.236, 0.008, 0.077);
  for (let i = -9; i <= 9; i++) for (let s of sides) panel(apron, 0xaebdc3, i * 4, 0, s * 9.82, 0.04, 0.008, 9);
  for (let i = -5; i <= 5; i++) panel(apron, 0x97a7b0, 0, 0, i * 2, 82, 0.006, 0.021);
  packParts(apron);
  apron.position.y = G;
  // Additional static load only. Use the two group centres as supports,
  // or the rear group and the tractor saddle for a semi-trailer.
  function calc() {
    let rearN = modular ? split : count,
      xa = rows.slice(0, rearN).reduce((v, r) => v + r.x, 0) / rearN,
      xb = modular ? rows.slice(split, count).reduce((v, r) => v + r.x, 0) / (count - split) : start + 2.5;
    cargo = loaded ? val('mass') * smooth((t - 0.717) / 0.144) : 0;
    frontForce = (cargo * (val('off') / 100 - xa)) / (xb - xa);
    rearForce = cargo - frontForce;
    for (let i = 0; i < count; i++)
      weights[i] = (i < rearN ? rearForce / rearN : frontForce / (count - split)) / cols;
  }
  function color(i) {
    let f = (weights[i] * count * cols) / Math.max(0.0001, cargo - (modular ? 0 : frontForce));
    return !cargo
      ? 0x728294
      : f > 1.14
        ? 0xc03131
        : f > 1.04
          ? 0xc66917
          : f < 0.86
            ? 0x2a5693
            : f < 0.96
              ? 0x137ea0
              : 0x007865;
  }
  let prevFade = '',
    heading = 0;
  function layout() {
    let sep = 1 - smooth(assembly / 0.79),
      pinUp = (1 - smooth((assembly - 0.79) / 0.21)) * 1.08;
    longGap = action === 'join' && !bridge ? sep * 4.7 : 0;
    sideGap = action === 'pair' ? sep * 3.88 : 0;
    slope = val('bank') * rad;
    roll = slope * (1 - comp);
    deckY = baseH + val('lift') / 100;
    stageH = bridge ? val('gap') / 100 + 0.228 : deckY;
    distance = progress * 13;
    let phase = sp ? smooth(progress / 0.185) : 1,
      run = sp ? clamp((progress - 0.185) / 0.815) : progress;
    heading = sp && mode === 3 ? run * TAU : 0;
    let dir = mode === 1 ? Math.PI / 2 : mode === 2 ? Math.PI / 4 : 0;
    if (sp) distance = mode === 3 ? 0 : run * 9;
    rig.position.set(distance * cos(dir), 0, -distance * sin(dir));
    rig.rotation.y = heading;
    floater.position.y = G + deckY;
    floater.rotation.x = -roll;
    let apart = expl > 0.001;
    const coupled = !(view === 'body' || apart || (action && assembly < 1));
    deck.visible = true;
    deck.position.y = 0;
    rigid.visible = !apart && (bridge || !(assembly < 1 && action));
    rigid.position.y = 0.086 * expl;
    unit.position.set(0, stageH - deckY + 5.04 * (1 - smooth(t / 0.716)), 0);
    unit.visible = loaded && !apart;
    unit.scale.setScalar(1);
    hook.position.y = 4.98 + smooth((t - 0.86) / 0.14) * 1.98;
    hook.visible = t < 0.998;
    sling.visible = t < 0.884;
    brGroup.visible = !apart;
    brGroup.position.y = bridge && action === 'join' ? sep * 3.62 : 0;
    bridgePins.position.y = bridge ? pinUp : 0;
    cradle.position.y = stageH - deckY - 0.228;
    for (let { s, arm } of bridgeArms) arm.position.z = s * 2.045;
    neck.visible = tractor.visible = !sp && coupled;
    neck.position.x = start - 3.88;
    neck.position.y = 0.018;
    let adjustment = 1.11 - deckY;
    neck.rotation.z = N === 0 ? 0 : Math.atan2(adjustment, 2.5);
    neck.position.y += N === 0 ? 0 : -3.88 * sin(neck.rotation.z);
    tractor.position.set(start - 3.88, 0, 0);
    tractor.rotation.x = -slope;
    for (let j = 0; j < rams.length; j++) {
      let z = sides[j] * 1.18;
      rams[j].set([start - 0.43, -0.145, z], [start + 0.725, 0.478 + adjustment * 0.294, z]);
      rams[j].p.visible = rams[j].q.visible = neck.visible;
    }
    push.visible = pushLink.visible = duo && coupled;
    push.position.set(end - 13.94, 0, 0);
    push.rotation.x = -slope;
    let u = [end - 0.05, G + deckY - 0.24, 0],
      v = [end - 2.9, -1.13, 0];
    hitchA.position.set(...u);
    hitchB.position.set(...v);
    tie(bar, u, v);
    tie(barInner, u, [end - 1.09, G + deckY - 0.284, 0]);
    for (let w of cabTyres) w.rotation.z = -distance / w.children[0].scale.x;
    let local = val('steer') * rad;
    turnMax = 0;
    calc();
    for (let k = 0; k < cols; k++) {
      let z0 = cols === 1 ? 0 : (k ? 1 : -1) * (W + 0.083 + sideGap * 0.5);
      let backX = end - longGap / 2;
      linksX[k].position.set(backX, 0, z0);
      linksX[k].visible = !apart;
      ppus[k].visible = sp && !apart;
      ppus[k].position.set(backX - 1.327, 0.024, z0);
      for (let i = 0; i < count; i++) {
        let { g, plate, parts, pin, heatBar, x } = rows[k * count + i];
        let off = i < split ? -1 : 1;
        g.position.set(x + (off * longGap) / 2 + (i - (count - 1) / 2) * 0.21 * expl, 0, z0);
        plate.position.y = expl * 0.845;
        heatBar.visible = heat && !apart;
        heatBar.material.color.setHex(color(i));
        pin.visible = modular && (i === split || i === 0) && !bridge;
        pin.position.set(-pitch / 2 + 0.118, pinUp + 0.845 * expl, 0);
        for (let { pivot, a, tires, ram, arm, s, r, pipe, hub } of parts) {
          let z = s * (tyreSide + expl * 0.91),
            pos = z0 + z;
          let yaw = sp
            ? (mode === 3 ? Math.atan2(x, pos) : dir) * phase
            : Math.atan(
                (Math.tan(local) * x) / (Math.max(Math.abs(rows[0].x), rows[count - 1].x) + pos * Math.tan(local)),
              );
          turnMax = Math.max(turnMax, Math.abs(yaw));
          pivot.position.set(0, 0, z);
          pivot.rotation.y = yaw;
          let yy = -deckY + r + pos * (Math.tan(slope) - Math.tan(roll)) - 0.76 * expl;
          a.position.y = yy;
          hub.position.y = 0;
          ram.set([-0.035, -0.31, 0], [0.207, yy + 0.148, 0]);
          tie(arm, [-0.212, -0.278, 0], [0.188, yy + 0.16, 0]);
          pipe.position.y = -expl * 0.232;
          for (let { wheel, d } of tires) {
            wheel.position.z = d + Math.sign(d) * expl * (0.26 + Math.abs(d) * 0.81);
            wheel.rotation.z = -(sp && mode === 3 ? heading * Math.hypot(x, pos) : distance) / r;
          }
        }
      }
    }
    apron.rotation.x = -slope;
    apron.visible =
      (!!progress || Math.abs(slope) > 0.0001 || anim === 'drive') && !apart && view !== 'body' && view !== 'under';
    ground.visible = !apron.visible && !apart && view !== 'body' && view !== 'under';
    ground.scale.x = (base + 11 + (duo ? 10 : 0)) / 15;
    ground.position.x = sp ? -1 : duo ? -1 : 3;
    let f = [ghost, count, cols].join();
    if (f !== prevFade) {
      fade(tank, ghost);
      fade(deck, ghost);
      fade(rigid, ghost);
      for (let row of rows) for (let o of row.parts) fade(o.pivot, false);
      for (let row of rows) fade(row.heatBar, false);
      prevFade = f;
    }
    rig.updateMatrixWorld(true);
  }
  const world = (g, x, y, z) => vec(x, y, z).applyMatrix4(g.matrixWorld);
  function setCamera() {
    let a = canvas.clientWidth / Math.max(1, canvas.clientHeight),
      aim = (x, y, z = 0) => world(rig, x, y, z),
      Lft = end - (duo ? 9.34 : sp ? 2.7 : 0),
      Rgt = start + (sp ? 0 : 7.44),
      mid = (Lft + Rgt) / 2;
    let p = aim(mid, t < 0.998 ? 4 : 0.34),
      d = vec(0.46, 0.41, 1),
      w = (Rgt - Lft + cols * 1.36) * 1.064,
      h = t < 0.998 ? 19 : Math.max(11, cols * 4.9);
    if (sp) {
      d = vec(-0.54, 0.59, 1);
      w += 2;
      h = Math.max(h, 14);
    }
    if (bridge) d = vec(0.23, 0.42, 1);
    if (view === 'top' || view === 'under') {
      d = vec(0, view === 'top' ? 1 : -1, 0.0001);
      h = cols * 4.2 + 3.2;
    }
    if (view === 'side') d = vec(0, 0.001, 1);
    if (view === 'dock') {
      p = aim(0, -0.83);
      w = base + 10;
      h = cols * 3.8 + 10;
      d = vec(-0.183, 1, 0.586);
    }
    if (bridge && view === 'dock') {
      p = aim(0, 1);
      w = base + 3;
      h = 14;
      d = vec(0.18, 0.56, 1);
    }
    if (view === 'apart') {
      p = aim(0, -1);
      d = vec(0.14, 0.67, 1);
      w = base * 1.33 + 4;
      h = cols * 4 + 9;
    }
    if (view === 'axle') {
      p = aim(rows[1].x, -1.35, cols === 1 ? 0 : W);
      w = 6.4;
      h = 4.7;
      d = vec(-0.54, 0.127, 1);
    }
    if (view === 'body') {
      p = world(unit, 0, 1.98, 0);
      w = 10.8;
      h = 8.31;
      d = vec(0.44, 0.34, 1);
    }
    if (view === 'gear') {
      p = aim(bridge ? 5.27 : modular ? joinX : start + 0.622, -0.627, cols === 2 ? 0 : 0.43);
      w = bridge ? 10 : 7.71;
      h = 6;
      d = vec(-0.46, 0.424, 1);
    }
    if (view === 'cab') {
      p = aim(sp ? end - 1.09 : start + 4.53, sp ? -0.61 : 0.13);
      w = sp ? cols * 3.3 + 3 : 9.3;
      h = 6.8;
      d = vec(sp ? -1 : 1, 0.426, 0.81);
    }
    if (view === 'tow') {
      p = aim(end - 1.89, -0.643);
      w = 9.59;
      h = 5.28;
      d = vec(0.14, 0.469, 1);
    }
    if (view === 'level') {
      p = aim(0, 0.44);
      w = cols * 4 + 5;
      h = 9;
      d = vec(-1, 0.049, 0.014);
    }
    if (view === 'track') {
      p = vec(sp ? 0 : mid + 6, 0, 0);
      d = vec(0.013, 1, 0.013);
      w = sp ? base + 14 : Rgt - Lft + 18;
      h = sp ? (mode === 3 ? Math.max(18, base * 1.46 + 7) : 23) : 17;
      if (sp && mode !== 3)
        p = vec(
          4.5 * cos((mode * Math.PI) / (mode === 1 ? 2 : 8)),
          0,
          -4.5 * sin((mode * Math.PI) / (mode === 1 ? 2 : 8)),
        );
    }
    let key = [view, duo, count, cols, t < 0.998, mode].join(),
      s = Math.max(w, h * a) / 2;
    camera.left = -s;
    camera.right = s;
    camera.top = s / a;
    camera.bottom = -s / a;
    camera.far = 870;
    if (key !== fitKey || !oldTarget) {
      camera.zoom = 1;
      controls.target.copy(p);
      camera.position.copy(d.normalize().multiplyScalar(260).add(p));
    } else {
      let delta = p.clone().sub(oldTarget);
      controls.target.add(delta);
      camera.position.add(delta);
    }
    oldTarget = p;
    fitKey = key;
    camera.updateProjectionMatrix();
    controls.update();
  }
  const driveNames = ['直行', '横移', '斜行', '原地回转'];
  function annotate() {
    let w = canvas.clientWidth,
      h = canvas.clientHeight,
      out = '',
      col = night ? '#f6bd58' : '#b52c40';
    const point = (v) => {
      let q = v.clone().project(camera);
      return [((1 + q.x) * w) / 2, ((1 - q.y) * h) / 2];
    };
    function line(a, b, c = col, sz = 1.2) {
      out +=
        '<line x1="' +
        a[0] +
        '" y1="' +
        a[1] +
        '" x2="' +
        b[0] +
        '" y2="' +
        b[1] +
        '" stroke="' +
        c +
        '" stroke-width="' +
        sz +
        '"/>';
    }
    function label(x, y, text, fill, small = false) {
      let r = small ? 16 : text.length * 5.9 + 9;
      x = Math.max(r, Math.min(w - r, x));
      out +=
        '<rect x="' +
        (x - r) +
        '" y="' +
        (y - 11) +
        '" width="' +
        2 * r +
        '" height="22" rx="5" fill="' +
        (fill || (night ? '#213444' : 'white')) +
        '" opacity=".95"/><text x="' +
        x +
        '" y="' +
        (y + 4) +
        '" text-anchor="middle" font-size="' +
        (small ? 10 : 12) +
        '" font-weight="600" fill="' +
        (fill || night ? 'white' : '#233c50') +
        '">' +
        text +
        '</text>';
    }
    function tagAt(g, x, y, z, text, i, j) {
      let q = point(world(g, x, y, z));
      line(q, [w * i, h * j]);
      out += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="3.4" fill="' + col + '"/>';
      label(w * i, Math.max(62, Math.min(h - 58, h * j)), text);
    }
    if (tags && view === 'body') {
      tagAt(unit, 0, 3.51, -0.819, '储油柜', 0.22, 0.24);
      tagAt(unit, 1.52, 4, 0.422, '高压套管', 0.77, 0.24);
      tagAt(unit, 2.82, 1.46, 0, '控制箱', 0.86, 0.65);
      tagAt(unit, 0, 1.39, 1.51, ghost ? '铁芯与绕组' : '散热器', 0.31, 0.78);
    }
    if (tags && view === 'apart') {
      let r = rows[(cols - 1) * count + Math.floor(count / 2)];
      tagAt(r.plate, 0, 0, 0, '承载梁', 0.32, 0.22);
      tagAt(r.parts[1].pivot, 0, -0.44, 0, '转盘与油缸', 0.68, 0.27);
      tagAt(r.parts[1].a, 0, 0, 1, '轮胎总成', 0.74, 0.8);
    }
    if (tags && view === 'axle') {
      let o = rows[(cols - 1) * count + 1].parts[1];
      tagAt(o.pivot, 0, -0.256, 0, '转向盘', 0.31, 0.25);
      tagAt(o.ram.q, 0, 0, 0, '液压缸', 0.7, 0.25);
      tagAt(o.hub, 0, 0, 0, '短轴', 0.64, 0.79);
    }
    if (tags && bridge && view === 'dock') {
      tagAt(bridgePins, 6.06, 1.327, 2.04, '支座锁销', 0.76, 0.25);
      tagAt(cradle, 0, 0.34, 2.02, '下沉承载梁', 0.42, 0.72);
    }
    if (tags && view === 'gear' && bridge) {
      tagAt(brGroup, 6, 0.49, 2.08, '回转支座', 0.8, 0.24);
      tagAt(cradle, 4.14, 0.34, 2, '升降连接销', 0.27, 0.75);
    }
    if (tags && view === 'gear' && !bridge) {
      if (modular) tagAt(rows[split].pin, -0.01, 0.02, W - 0.28, '连接销', 0.37, 0.26);
      else tagAt(neck, 4.1, 0.26, 1.1, N ? '液压铰点' : '鹅颈加强板', 0.55, 0.26);
    }
    if (tags && view === 'tow') tagAt(bar, 0, 0, 0, '刚性推杆', 0.38, 0.27);
    if (tags && view === 'cab' && sp) tagAt(ppus[cols - 1], 0, 0.43, 0, '动力模块 PPU', 0.47, 0.23);
    if ((cg || heat) && unit.visible) {
      let [x, y] = point(world(unit, val('off') / 100, 1.58, 0));
      line([x - 11, y], [x + 11, y]);
      line([x, y - 11], [x, y + 11]);
      label(x, y - 25, '重心');
    }
    if (heat && view === 'side' && w > 535 && count * 34 < (w * base) / (base + 10 + (duo ? 10 : 0))) {
      for (let i = 0; i < count; i++) {
        let [x, y] = point(world(rows[i].g, 0, -deckY, 0));
        label(x, y + 19, weights[i].toFixed(1), '#' + color(i).toString(16).padStart(6, '0'), true);
      }
    }
    if (['top', 'under', 'track'].includes(view) && (sp || val('steer') || anim === 'steer')) {
      for (let r of rows)
        if (r.g.visible)
          for (let o of r.parts) {
            let a = point(world(o.pivot, -0.36, -0.44, 0)),
              b = point(world(o.pivot, 0.42, -0.44, 0));
            line(a, b, '#fff', 4);
            line(a, b, '#be273b', 2.4);
            for (let d of [-1, 1]) line(b, point(world(o.pivot, 0.213, -0.44, d * 0.145)), '#be273b', 2);
          }
      if (mode === 3) {
        let [x, y] = point(world(rig, 0, 0, 0));
        out += '<circle cx="' + x + '" cy="' + y + '" r="7" fill="#f69e20" stroke="white" stroke-width="2"/>';
      }
    }
    if (view === 'level') {
      line([w * 0.12, h * 0.61], [w * 0.88, h * 0.61]);
      label(w * 0.5, Math.min(h - 61, h * 0.77), '横坡 ' + deg(slope) + '  /  台面 ' + deg(roll));
    }
    if (dims && ['all', 'side', 'dock'].includes(view)) {
      let a = point(world(floater, end - longGap * 0.5, 0, 0)),
        b = point(world(floater, start + longGap * 0.5, 0, 0)),
        y = Math.min(h * 0.811, h - 62);
      for (let x of [a[0], b[0]]) line([x, y - 5], [x, y + 5]);
      line([a[0], y], [b[0], y]);
      label((a[0] + b[0]) / 2, y, (longGap ? '分离跨度 ' : bridge ? '车组跨度 ' : '台面 ') + fmt(base + longGap));
    }
    svg.innerHTML = out;
  }
  const layouts = [
    '整体车架 · 切换轴线时更换整车规格',
    '液压鹅颈 · 观察油缸与鹅颈联动',
    '前后模块以插销连接，可切换双列',
    '双列并板 · 观察横向连接梁',
    '前后模块承托双侧梁，货物置于中段',
    '双胎摆动桥 · 每列每线 4 胎',
  ];

  const lineButtons = host.querySelectorAll('[data-n]'),
    modeButtons = host.querySelectorAll('[data-m]');
  let chartKey;
  function updateChart() {
    const key = [count, cols, cargo, val('off')].join();
    if (chartKey === key) return;
    chartKey = key;
    const chart = $('chart');
    chart.replaceChildren();
    // Keep the two columns of modules on separate rows, even for ten lines.
    chart.style.gridTemplateColumns = 'repeat(' + (count > 6 ? count / 2 : count) + ',minmax(0,1fr))';
    for (let k = 0; k < cols; k++)
      for (let i = 0; i < count; i++) {
        const cell = document.createElement('div'),
          label = document.createElement('small');
        label.textContent = (cols === 1 ? '' : k ? 'B' : 'A') + (i + 1);
        cell.style.backgroundColor = '#' + color(i).toString(16).padStart(6, '0');
        cell.append(label, weights[i].toFixed(1));
        chart.append(cell);
      }
  }
  function sync() {
    let spec = bridge
      ? '前 ' + (count - split) + ' ＋ 后 ' + split + ' 线'
      : (cols > 1 ? '双列 × ' : '') + count + ' 线 · ' + count * 2 * cols + ' 轴';
    txt('lengthM', spec);
    txt('wheelsM', count * cols * (sp ? 4 : 8) + (sp ? ' 条平台胎' : ' 条挂车胎'));
    txt('deckH', fmt(stageH));
    txt('heightM', unit.visible ? fmt(deckY + unit.position.y + 4.22) : '—');
    txt(
      'desc',
      !N && count === 4
        ? '挂车名义长 13.60 m（含鹅颈） · 整体车架'
        : action
          ? (action === 'join' ? (bridge ? '承载桥安装　' : '纵向对接　') : '横向并板　') +
            (assembly < 0.79 ? (bridge ? '梁体下放' : '模块靠拢') : assembly < 1 ? '插销锁定' : '已连接')
          : layouts[N] + (modular && !bridge ? ' · ' + split + '＋' + (count - split) + ' 线' : ''),
    );
    txt('phase', !loaded ? '空车' : t < 0.716 ? '下放' : t < 0.86 ? '转移载荷' : t < 0.998 ? '撤离吊具' : '已落座');
    txt('angleM', sp && mode === 3 ? '回转 ' + Math.round(heading / rad) + '°' : deg(turnMax));
    txt('stM', val('steer') + '°');
    txt('bankM', '侧倾 ' + deg(roll));
    txt('bankR', deg(slope));
    txt('liftR', fmt(deckY));
    txt('gapR', fmt(val('gap') / 100));
    txt('massM', val('mass') + ' t');
    txt('offM', fmt(val('off') / 100));
    txt('total', cargo.toFixed(1) + ' t');
    txt(
      'explain',
      sp
        ? '红箭头表示轮组方向。先转向，再沿指定方向行驶。'
        : duo
          ? '前车牵引，后车通过推杆助推。转向可单独演示。'
          : '俯视观察各线转角，行驶演示采用直线路径。',
    );
    txt(
      'reaction',
      (modular ? '前组 ' : '鞍座 ') +
        frontForce.toFixed(1) +
        ' t　后组 ' +
        rearForce.toFixed(1) +
        ' t。蓝色低于均值，绿色接近均值（±4%），橙红色高于均值。',
    );

    if (heat) updateChart();
    $('hm').hidden = !heat;
    if (modular) {
      $('dock').hidden = !action;
      $('dock').value = assembly * 1000;
    }
    $('hook').value = t * 1000;
    $('travel').value = progress * 1000;
    $('legend').hidden = false;
    txt('clear', view === 'body' ? '变压器透视' : '底盘透视');
    txt('heat', heat ? '隐藏轴荷' : '显示轴荷');
    txt('apart', opening ? '恢复整车' : '结构分解');
    for (let [id, a, name] of [
      ['go', 'drive', '行驶演示'],
      ['hoisting', 'lift', '吊装演示'],
      ['turn', 'steer', '联动转向'],
      ['join', 'join', bridge ? '承载桥安装' : '纵向拼接'],
      ['pair', 'pair', '横向并板'],
    ])
      txt(id, anim === a ? '暂停' : name);
    const drivePhase = progress === 1 ? '已完成' : progress < 0.185 ? '轮组定向' : '行驶';
    txt(
      'legend',
      view === 'track' && sp
        ? driveNames[mode] + '　' + drivePhase + ' ' + Math.round(progress * 100) + '%'
        : heat
          ? '静载增量　' + cargo.toFixed(1) + ' t'
          : unit.visible
            ? val('mass') + ' t  /  ' + $('phase').textContent
            : spec,
    );

    for (const b of lineButtons) pressed(b, Number(b.dataset.n) === count);
    for (const b of modeButtons) pressed(b, Number(b.dataset.m) === mode);
    for (const [id, on] of Object.entries({
      double: duo,
      cols: cols === 2,
      level,
      heat,
      cg,
      dims,
      tags,
      clear: ghost,
      apart: opening,
      empty: !loaded,
      seat: loaded && t === 1,
    }))
      pressed($(id), on);
  }
  let cycle = 0;
  function render(dt) {
    if (anim === 'lift') {
      t = clamp(t + dt / 8);
      if (t === 1) anim = '';
    }
    if (anim === 'drive') {
      progress = clamp(progress + dt / (sp && mode === 3 ? 16 : 10));
      if (progress === 1) anim = '';
    }
    if (anim === 'join' || anim === 'pair') {
      assembly = clamp(assembly + dt / 5.8);
      if (assembly === 1) anim = '';
    }
    if (anim === 'steer') {
      cycle = clamp(cycle + dt / 8);
      $('steer').value = Math.round(24 * sin(cycle * TAU));
      if (cycle === 1) anim = '';
    }
    comp = still ? Number(level) : clamp(comp + (level ? 1 : -1) * dt * 0.65);
    expl = still ? Number(opening) : clamp(expl + (opening ? 1 : -1) * dt * 0.87);
    let stamp = [
      view,
      anim,
      action,
      assembly,
      opening,
      expl,
      t,
      progress,
      mode,
      loaded,
      count,
      cols,
      level,
      comp,
      duo,
      heat,
      ghost,
      tags,
      cg,
      dims,
      night,
      ...['lift', 'gap', 'steer', 'bank', 'mass', 'off'].map(val),
    ].join();
    if (stamp !== last || !fitKey) {
      last = stamp;
      layout();
      setCamera();
      sync();
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, camera);
    annotate();
    if (anim || comp !== +level || expl !== +opening) invalidate();
  }

  // Keep the selected view and its static fallback in sync with the controls.
  function seat() {
    anim = action = '';
    opening = false;
    expl = progress = cycle = 0;
    assembly = t = 1;
    loaded = true;
    if (!sp) $('steer').value = 0;
  }
  function clean() {
    seat();
    level = ghost = heat = false;
    comp = 0;
    $('bank').value = 0;
  }
  function configure(lines, columns) {
    clean();
    if (count !== lines || cols !== columns) {
      count = lines;
      cols = columns;
      rebuild();
    }
    selectView('all');
  }
  function setupDock(kind, start) {
    clean();
    if (kind === 'pair' && cols !== 2) {
      cols = 2;
      rebuild();
    }
    loaded = false;
    action = kind;
    assembly = start;
  }
  function changeView(next) {
    if (opening && next !== 'apart') seat();
    if (action && !['dock', 'gear', 'top', 'side'].includes(next)) seat();
    if (next === 'apart' && !opening) {
      clean();
      opening = true;
      loaded = false;
    }
    if (next === 'dock' && !action) setupDock(N === 3 ? 'pair' : 'join', 0.26);
    if (next === 'tow') {
      seat();
      duo = true;
    }
    if (next === 'body') seat();
    if (next === 'level' && view !== 'level') {
      seat();
      if (!val('bank')) $('bank').value = 2.7;
    }
    if (next === 'track' && view !== 'track' && anim !== 'drive' && !progress) {
      clean();
      mode = 3;
      progress = 0.535;
    }
    view = next;
    fitKey = '';
  }
  function pause(motion) {
    if (anim !== motion) return false;
    anim = '';
    invalidate();
    return true;
  }
  for (const button of lineButtons) button.onclick = () => configure(Number(button.dataset.n), cols);
  if (modular) {
    if (!bridge) $('cols').onclick = () => configure(count, 3 - cols);
    for (const kind of bridge ? ['join'] : ['join', 'pair']) {
      $(kind).onclick = () => {
        if (pause(kind)) return;
        setupDock(kind, action === kind && assembly < 1 ? assembly : 0);
        selectView('dock');
        anim = kind;
      };
    }
    $('dock').oninput = () => {
      anim = '';
      assembly = val('dock') / 1000;
      if (view !== 'dock') selectView('dock');
    };
  }
  if (tow) {
    $('double').onclick = () => {
      duo = !duo;
      seat();
      selectView('all');
    };
    $('hitch').onclick = () => selectView('tow');
  }
  function drive(start, play) {
    clean();
    progress = start;
    anim = play ? 'drive' : '';
    selectView(sp ? 'track' : 'all');
  }
  $('go').onclick = () => {
    if (!pause('drive')) drive(progress === 1 ? 0 : progress, true);
  };
  $('travel').oninput = () => {
    const position = val('travel') / 1000;
    if (view !== (sp ? 'track' : 'all') || !progress) drive(position, false);
    anim = '';
    progress = position;
  };
  $('home').onclick = () => {
    clean();
    selectView('all');
  };
  if (sp) {
    for (const button of modeButtons)
      button.onclick = () => {
        mode = Number(button.dataset.m);
        drive(0, true);
      };
  } else {
    $('turn').onclick = () => {
      if (pause('steer')) return;
      const old = cycle < 1 ? cycle : 0;
      clean();
      selectView('under');
      cycle = old;
      anim = 'steer';
    };
    $('steer').oninput = () => {
      const angle = val('steer');
      if (!['under', 'top', 'axle'].includes(view)) {
        clean();
        selectView('under');
      }
      anim = '';
      cycle = 0;
      $('steer').value = angle;
    };
  }
  $('apart').onclick = () => selectView(opening ? 'all' : 'apart');
  $('clear').onclick = () => {
    ghost = !ghost;
    invalidate();
  };
  $('hook').oninput = () => {
    const position = val('hook') / 1000;
    seat();
    if (view !== 'all') selectView('all');
    t = position;
  };
  $('hoisting').onclick = () => {
    if (pause('lift')) return;
    const start = t === 1 ? 0 : t;
    seat();
    selectView('all');
    t = start;
    anim = 'lift';
  };
  $('empty').onclick = () => {
    seat();
    loaded = false;
    selectView('all');
  };
  $('seat').onclick = () => {
    seat();
    selectView('all');
  };
  $('level').onclick = () => {
    seat();
    if (!val('bank')) $('bank').value = 2.7;
    level = !level;
    selectView('level');
  };
  $('bank').oninput = () => {
    const angle = val('bank');
    if (view !== 'level' && view !== 'axle') selectView('level');
    $('bank').value = angle;
  };
  if (N !== 0)
    $('lift').oninput = () => {
      if (view === 'body' || opening) selectView('all');
    };
  if (bridge)
    $('gap').oninput = () => {
      if (view !== 'side' || action) {
        seat();
        selectView('side');
      }
    };
  $('susp').onclick = () => {
    seat();
    selectView('axle');
  };
  function showLoad() {
    if (!loaded || action || view === 'body') seat();
    heat = true;
    if (view !== 'side') selectView('side');
  }
  $('heat').onclick = () => {
    if (heat) heat = false;
    else showLoad();
    invalidate();
  };
  $('mass').oninput = $('off').oninput = showLoad;
  $('dims').onclick = () => {
    dims = !dims;
    invalidate();
  };
  $('tags').onclick = () => {
    tags = !tags;
    invalidate();
  };
  $('cg').onclick = () => {
    cg = !cg;
    invalidate();
  };
  $('reset').onclick = () => {
    duo = tow;
    mode = 0;
    cg = false;
    dims = tags = true;
    $('off').value = 0;
    if (N !== 0) $('lift').value = 0;
    if (bridge) $('gap').value = 35;
    $('mass').value = initialMass;
    configure(initialCount, initialCols);
  };
  $('theme').onclick = () => {
    night = !night;
    host.classList.toggle('vr-night', night);
    engine.setTheme(night ? 'dark' : 'light');
    scene.background = new Be(night ? 0x141b28 : 0xf1f4f7);
    $('theme').textContent = night ? '浅色背景' : '深色背景';
    last = '';
    invalidate();
  };
  controls.maxDistance = 640;
  controls.minPolarAngle = 0.0005;
  renderer.shadowMap.autoUpdate = false;
  scene.background = new Be(0xf1f4f7);
  rebuild();
  return {
    view: changeView,
    render,
    resize() {
      engine.resize();
      last = fitKey = '';
    },
    onChange(fn) {
      invalidate = fn;
      controls.addEventListener('change', fn);
    },
    zoomBy(factor) {
      camera.zoom = Math.min(controls.maxZoom, Math.max(controls.minZoom, camera.zoom * factor));
      camera.updateProjectionMatrix();
    },
    rotate(horizontal, vertical) {
      const center = controls.target,
        delta = camera.position.clone().sub(center);
      const tilt = Math.min(
        controls.maxPolarAngle,
        Math.max(controls.minPolarAngle, controls.getPolarAngle() + vertical),
      );
      delta.setFromSphericalCoords(delta.length(), tilt, controls.getAzimuthalAngle() + horizontal);
      camera.position.copy(center).add(delta);
      controls.update();
    },

    dispose() {
      svg.replaceChildren();
      $('legend').hidden = true;
      host.classList.remove('vr-night');
      engine.dispose();
    },
  };
}
