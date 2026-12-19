// Transport dolly geometry and kinematics adapted from the supplied DP01 to DP05 models.
export function mount(canvas, { engine: kit, chassis, software, still, selectView }) {
  const {
    Be,
    L,
    _u,
    alloy,
    chrome,
    gridSkin,
    iron,
    lacquer,
    led,
    nickel,
    packParts,
    panel,
    qt,
    rod,
    signal,
    solid,
    steelBlue,
    tar,
    turning,
  } = kit;

  const host = canvas.closest('.vr-studio');
  const nodes = new Map(Array.from(host.querySelectorAll('[id^="dp-"]'), (el) => [el.id.slice(3), el]));
  const $ = (id) => nodes.get(id),
    svg = host.querySelector('#tel-scale');
  const engine = _u(canvas, { frustumSize: 8, pixelRatioCap: software ? 1 : 1.8, software, still }),
    { scene, root, camera, renderer, controls } = engine;
  let invalidate = () => {};
  const N = ['towed', 'beam', 'heavy', 'pole', 'remote'].indexOf(host.dataset.dolly);
  const initialCount = [3, 3, 4, 3, 4][N],
    cargoName = host.dataset.cargo;
  const { add, black, cutPlate, flange, ground, gun, hexBolt, hose, marine, mr, plankMap, red, sides, tag, tractor } =
    chassis.build(kit, root, N !== 0);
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
    sin = Math.sin;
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
  function ring(g, col, x, r, thick, width, start = 0, arc = Math.PI * 2) {
    let m = turning(
      g,
      col,
      [
        [r - thick, -width / 2],
        [r, -width / 2],
        [r, width / 2],
        [r - thick, width / 2],
        [r - thick, -width / 2],
      ],
      start,
      arc,
      96,
    );
    m.rotation.y = Math.PI / 2;
    m.position.x = x;
    return m;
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
  const clamp = (x) => Math.min(1, Math.max(0, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    fmt = (x) => x.toFixed(2) + ' m',
    deg = (a) => (a / rad).toFixed(1) + '°',
    wrap = (a) => Math.atan2(sin(a), cos(a)),
    world = (g, x, y, z) => vec(x, y, z).applyMatrix4(g.matrixWorld);
  const beam = N === 1,
    heavy = N === 2,
    pole = N === 3,
    remote = N === 4,
    direct = !heavy && !beam && !remote,
    modular = heavy || remote,
    W = modular ? 1.59 : 1.38,
    pitch = 1.47,
    cream = 0xc5d3d3,
    steel = 0x273f52,
    accent = 0xb93825,
    edge = 0x63778b,
    ink = 0x20344b,
    land = add(),
    load = add(),
    goods = add(load),
    outer = add(goods),
    hoist = add(load),
    rigging = add(load),
    pieces = [],
    telescopes = [],
    drawbar = add(),
    bankplate = add(),
    haz = add(),
    cabTyres = [],
    hues = [0x35627b, 0xb3aa98, 0x227781, 0x226a86, 0xd3d6cf],
    half = [1.08, 1.23, 2.02, 1.33, 1.94][N],
    high = [2.16, 2.46, 2.89, 2.67, 3.88][N],
    hue = hues[N];
  let count = initialCount,
    track = true,
    env = remote,
    view = 'all',
    mode = 2,
    road = false,
    loaded = true,
    dims = true,
    tags = true,
    heat = false,
    cg = false,
    glass = false,
    night = false,
    anim = '',
    last = '',
    fitKey = '',
    oldTarget = null,
    expl = 0,
    sep = 0,
    opening = false,
    separating = false,
    level = false,
    comp = 0,
    t = 1,
    ext = 1,
    progress = 0,
    len = 0,
    span = 0,
    gap = 0,
    fo = 0,
    bo = 0,
    slope = 0,
    roll = 0,
    hd = 0,
    frontLoad = 0,
    backLoad = 0,
    facing = 0,
    fr = 0,
    rr = 0,
    F,
    R,
    C,
    current,
    paths = [],
    cache = '',
    zlast = '',
    upBy = 0,
    dir = 1;
  const A = add(),
    B = add(),
    L0 = add(A),
    L1 = add(B);
  A.add(tractor);
  tractor.traverse((o) => {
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
        r = 0.423;
      rod(pivot, steel, 0, -0.251, 0, 0.326, 0.102, 'y', 32);
      rod(pivot, chrome, 0, -0.314, 0, 0.264, 0.056, 'y', 32);
      for (let i = 0; i < 10; i++)
        rod(pivot, alloy, 0.282 * cos((TAU * i) / 10), -0.306, 0.282 * sin((TAU * i) / 10), 0.025, 0.052, 'y', 6);
      rod(hub, iron, 0, 0, 0, 0.104, 1.21);
      panel(hub, paint, 0.083, 0.137, 0, 0.417, 0.192, 0.218, 0.045);
      rod(hub, gun, 0.209, 0.21, 0, 0.09, 0.34);
      for (let d of [-1, 1]) {
        rod(hub, gun, 0, 0, d * 0.153, 0.18, 0.091);
        hexBolt(hub, 0.102, 0.174, d * 0.14, 0.04, d);
      }
      for (let d of modular ? [-0.55, -0.304, 0.304, 0.55] : [-0.304, 0.304]) {
        let wheel = mr(0, d);
        wheel.position.set(0, 0, d);
        wheel.children[0].scale.set(r, r, 0.295);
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

  const neck = add(L0);
  if (modular) {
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
  function makeEnd(g, front) {
    let base = add(g),
      disc = add(g),
      ringG = add(g),
      saddle = add(g),
      rows = [],
      back = add(g),
      motor = add(g),
      bridge = add(g),
      dr = front && direct;
    let max = dr ? 0 : heavy ? 6 : count;
    for (let i = 0; i < max; i++) {
      let r = axleRow(g);
      rows.push(r);
      if (!modular)
        for (let part of r.parts) {
          if (part.s === 1) rod(r.g, gun, 0, -0.797, 0, 0.082, 1.45);
        }
    }
    if (!dr) {
      moduleEnd(back, 0, front ? 1 : -1);
      packParts(back);
      panel(bridge, paint, 0, -0.183, 0, 1, 0.25, 0.642);
      panel(bridge, steel, 0, -0.318, 0, 1, 0.046, 0.742);
      for (let s of sides) rod(bridge, s > 0 ? orange : tar, 0, -0.308, s * 0.415, 0.027, 1, 'x');
    }
    if (beam || (remote && !front) || (heavy && !front)) {
      power(motor);
      motor.rotation.y = front ? Math.PI : 0;
      if (beam) {
        let op = add(motor);
        panel(op, gun, -0.42, 0.51, 0.161, 1.293, 0.159, 1.263);
        panel(op, 0x264657, -0.42, 1.176, 0.156, 1.157, 1.245, 1.131, 0.078);
        for (let s of sides)
          for (let k of sides) panel(op, orange, -0.42 + s * 0.556, 1.2, 0.161 + k * 0.545, 0.091, 1.294, 0.096);
        panel(op, orange, -0.42, 1.888, 0.161, 1.472, 0.151, 1.448, 0.055);
        rod(op, signal, -0.611, 2.072, 0.423, 0.083, 0.201, 'y');
        for (let j = 0; j < 3; j++) panel(op, steel, -0.452, -0.16 + j * 0.247, 1.136, 0.793, 0.078, 0.261);
        packParts(op);
      } else motor.scale.set(0.655, 0.84, 0.883);
    }
    for (let s of sides) {
      panel(base, paint, 0, 0.068, s * 0.68, 2.46, 0.143, 0.359);
      for (let x of [-1.077, 1.077]) {
        panel(base, steel, x, 0.094, s * 0.907, 0.29, 0.167, 0.73);
        rod(base, chrome, x, 0.178, s * 0.96, 0.063, 0.063, 'y', 6);
      }
    }
    for (let [y, r, d, c] of [
      [0.167, 1.142, 0.129, steel],
      [0.257, 1.062, 0.066, chrome],
    ])
      rod(base, c, 0, y, 0, r, d, 'y', 64);
    rod(ringG, gun, 0, 0.318, 0, 1.048, 0.081, 'y', 64);
    for (let k = 0; k < 44; k++) {
      let a = (TAU * k) / 44;
      panel(ringG, gold, 1.056 * cos(a), 0.324, 1.056 * sin(a), 0.104, 0.094, 0.082).rotation.y = -a;
      rod(base, nickel, 1.09 * cos(a), 0.243, 1.09 * sin(a), 0.027, 0.049, 'y', 6);
      rod(disc, gun, 0.97 * cos(a), 0.466, 0.97 * sin(a), 0.03, 0.035, 'y', 6);
    }
    rod(disc, paint, 0, 0.407, 0, 1.059, 0.1, 'y', 64);
    rod(disc, orange, 0, 0.469, 0, 0.267, 0.084, 'y', 32);
    for (let s of sides) {
      panel(saddle, steel, s * 0.547, 0.551, 0, 0.336, 0.212, 2 * half + 0.398);
      for (let j of sides) {
        panel(saddle, orange, s * 0.549, 0.551, j * (half + 0.209), 0.326, 0.158, 0.066);
        hexBolt(saddle, s * 0.549, 0.551, j * (half + 0.256), 0.043, j);
      }
    }
    panel(saddle, gun, 0, 0.68, 0, 1.61, 0.083, 2 * half + 0.268);
    for (let s of sides) {
      if (!N || remote) {
        let a = Math.PI * 0.253 * s;
        panel(saddle, orange, 0, 0.846, s * half * 0.58, 1.424, 0.254, half * 0.969).rotation.x = -a;
        panel(saddle, tar, 0, 0.928, s * half * 0.533, 1.43, 0.083, half * 0.967).rotation.x = -a;
      } else {
        panel(saddle, orange, 0, 0.885, s * (half + 0.097), 1.36, 0.423, 0.172);
        for (let j of [-1, 1]) hexBolt(saddle, j * 0.492, 0.92, s * (half + 0.192), 0.044, s);
      }
    }
    for (let g of [base, disc, saddle, ringG]) packParts(g);
    return { g, base, disc, saddle, ringG, rows, back, motor, bridge, front, dr };
  }
  const ends = [makeEnd(L0, true), makeEnd(L1, false)];
  if (heavy || remote)
    for (let s of sides) {
      cylinder(neck, [3.52, -0.11, s * 1.14], [4.59, 0.518, s * 1.14], 0.116);
    }
  if (pole) {
    for (let j = 0; j < 6; j++) {
      let g = add(drawbar),
        d = 0.475 - j * 0.051,
        b = panel(g, j % 2 ? edge : paint, 0, 0, 0, 1, d, d);
      let lock = add(g);
      panel(lock, orange, 0, 0, 0, 0.319, d + 0.079, d + 0.092, 0.034);
      rod(lock, gun, 0, 0, 0, 0.077, d + 0.169);
      rod(lock, nickel, 0, 0, 0, 0.045, d + 0.201);
      panel(lock, gold, 0, d * 0.5 + 0.114, 0, 0.159, 0.169, 0.075);
      telescopes.push({ g, b, lock, d });
      for (let k = 0; k < 9; k++) rod(g, steel, k * 0.096 - 0.432, 0, 0, 0.036, d + 0.019);
    }
  }
  // The cargo and its fittings move as a single load between two rotating supports.
  function detailCargo() {
    if (!N) {
      ring(outer, hue, 0, half, 0.109, 1);
      for (let i = -4; i <= 4; i++) {
        let g = add(load);
        pieces.push([g, i * 0.123]);
        ring(g, steel, 0, half + 0.022, 0.039, 0.134);
        for (let k of [-1, 1]) ring(g, edge, k * 0.067, half + 0.026, 0.028, 0.022);
        if (Math.abs(i) === 4) {
          ring(g, edge, 0, half + 0.113, 0.19, 0.192);
          for (let j = 0; j < 28; j++)
            rod(g, gun, 0, 1.141 * cos((j * TAU) / 28), 1.141 * sin((j * TAU) / 28), 0.037, 0.238, 'x', 8);
        }
        packParts(g);
      }
    } else if (beam) {
      panel(outer, hue, 0, 1.074, 0, 1, 0.311, 2.46);
      panel(outer, 0xb3aea3, 0, -0.04, 0, 1, 2.17, 0.342);
      panel(outer, 0x938f84, 0, -1.01, 0, 1, 0.44, 0.964);
      for (let s of sides) {
        panel(outer, 0xa8a498, 0, 0.809, s * 0.293, 1, 0.376, 0.48).rotation.x = s * 0.566;
        panel(outer, 0x99958d, 0, -0.796, s * 0.236, 1, 0.363, 0.371).rotation.x = -s * 0.62;
        for (let j = -22; j <= 22; j++) {
          let a = add(load);
          pieces.push([a, j * 0.0218]);
          rod(a, 0x795945, 0, 1.282, s * 0.929, 0.022, 0.146, 'y', 8);
          rod(a, 0x795945, 0, 1.349, s * 0.993, 0.022, 0.131);
        }
      }
      for (let i = -3; i <= 3; i++) {
        let g = add(load);
        pieces.push([g, i * 0.161]);
        panel(g, 0xb9b2a5, 0, -0.04, 0, 0.294, 2.116, 1.658);
      }
    } else if (heavy) {
      for (let s of sides) {
        panel(outer, hue, 0, s * 1.39, 0, 1, 0.11, 4.04);
        panel(outer, 0x256079, 0, 0, s * 1.693, 1, 2.72, 0.096);
        for (let k of [-1, 1]) panel(outer, steel, 0, k * 1.147, s * 1.76, 1, 0.094, 0.157);
        for (let k = 0; k < 7; k++) panel(goods, 0x8dafb5, 0, s * 1.261, (k - 3) * 0.448, 1, 0.167, 0.072);
      }
      for (let i = -13; i <= 13; i++) {
        let a = add(load);
        pieces.push([a, i * 0.038]);
        for (let s of sides) {
          panel(a, hue, 0, 0, s * 1.786, 0.117, 2.696, 0.227);
          panel(a, edge, 0, 0, s * 1.912, 0.252, 2.706, 0.055);
          for (let k = -4; k <= 4; k++) hexBolt(a, 0, k * 0.278, s * 1.956, 0.031, s);
          beamLink(a, steel, [0, -1.297, -s * 1.534], [0, 1.297, s * 1.534], 0.062);
          panel(a, steel, 0, s * 1.289, 0, 0.129, 0.112, 3.32);
        }
        packParts(a);
      }
    } else if (pole) {
      for (let s of sides) for (let k of sides) panel(outer, hue, 0, s * 1.201, k * 1.199, 1, 0.269, 0.262);
      for (let i = 0; i < 18; i++) {
        let a = add(goods);
        a.position.x = (i + 0.5) / 18 - 0.5;
        for (let s of sides) {
          panel(a, hue, -0.5 / 18, 0, s * 1.195, 0.004, 2.365, 0.193);
          for (let k of sides) {
            let o = panel(a, k === 1 ? edge : hue, 0, 0, s * 1.192, 0.005, 2.331, 0.124);
            pieces.push([o, 'brace', k]);
          }
          panel(a, steel, -0.5 / 18, s * 1.19, 0, 0.004, 0.144, 2.395);
        }
      }
    } else {
      rod(outer, hue, 0, 0, 0, 1.776, 1, 'x', 64);
      for (let s of sides) {
        let a = add(load);
        pieces.push([a, 0.5 * s]);
        for (let j = 0; j < 8; j++)
          rod(a, cream2, s * j * 0.073, 0, 0, 1.778 * Math.sqrt(1 - (j / 8) ** 2), 0.084, 'x', 48);
        rod(a, steel, s * 0.57, 0, 0, 0.425, 0.398, 'x');
        rod(a, edge, s * 0.795, 0, 0, 0.589, 0.094, 'x', 40);
        for (let k = 0; k < 18; k++)
          rod(a, nickel, s * 0.822, 0.491 * cos((k * TAU) / 18), 0.491 * sin((k * TAU) / 18), 0.035, 0.174, 'x', 8);
        packParts(a);
      }
      for (let i = -6; i <= 6; i++) {
        let a = add(load);
        pieces.push([a, i * 0.077]);
        ring(a, edge, 0, 1.815, 0.082, 0.079);
        if (i % 3 === 0) {
          ring(a, 0x337683, 0, 1.824, 0.082, 0.343);
          ring(a, nickel, 0.174, 1.83, 0.075, 0.054);
        }
        if (i === 2 || i === -3) {
          rod(a, oil2, 0, 1.78, 0, 0.284, 0.361, 'y');
          rod(a, steel, 0, 1.94, 0, 0.378, 0.074, 'y');
          for (let k = 0; k < 12; k++)
            rod(a, nickel, 0.314 * cos((k * TAU) / 12), 1.989, 0.314 * sin((k * TAU) / 12), 0.027, 0.054, 'y', 8);
        }
        packParts(a);
      }
    }
  }
  const cream2 = 0xb2c3c4,
    oil2 = 0x367685;
  detailCargo();
  const hookSets = [];
  for (let s of sides) {
    let a = add(hoist),
      b = add(rigging);
    hookSets.push({ a, b, s });
    panel(a, orange, 0, high / 2 + 1.671, 0, 0.328, 0.276, half * 2 + 0.832, 0.039);
    for (let j of sides) {
      beamLink(a, gun, [0, high / 2 + 1.715, j * (half + 0.262)], [0, high / 2 + 3.106, 0], 0.038);
      rod(b, 0xca7623, 0, 0.824, j * (half + 0.162), 0.058, high + 1.648, 'y');
      rod(a, gun, 0, high / 2 + 4.56, j * 0.127, 0.03, 2.912, 'y');
    }
    panel(b, orange, 0, -high / 2 - 0.053, 0, 0.241, 0.104, 2 * half + 0.396);
    panel(a, gold, 0, high / 2 + 3.12, 0, 0.528, 0.64, 0.303, 0.068);
    rod(a, gun, 0, high / 2 + 3.141, 0, 0.174, 0.366);
    packParts(a);
    packParts(b);
  }
  panel(bankplate, 0x7d8a98, 0, -0.098, 0, 81, 0.187, 8);
  for (let s of sides) panel(bankplate, cream2, 0, 0.005, s * 3.72, 81, 0.013, 0.073);
  const roadR = remote ? 44 : 49,
    sweep = remote ? Math.PI : 1.92,
    arcLen = roadR * sweep,
    startS = -95,
    finishS = arcLen + 105;
  function path(s, b = 0, y = G) {
    let ang = clamp(s / arcLen) * sweep,
      d = s - Math.min(arcLen, Math.max(0, s));
    return vec((roadR + b) * sin(ang) + cos(ang) * d, y, (roadR + b) * cos(ang) - roadR - sin(ang) * d);
  }
  const angle = (s) => clamp(s / arcLen) * sweep;
  function place(g, p, a, x = 0) {
    g.position.set(p.x - x * cos(a), 0, p.z + x * sin(a));
    g.rotation.y = a;
  }
  let seed = 509;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function ridge(g, p, w, h, col, rough = 0.13) {
    const pts = [],
      ind = [],
      k = 9,
      arr = Array.from({ length: k }, () => 1 + rnd() * rough);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < k; j++) {
        let a = (TAU * j) / k,
          r = arr[j] * [1, 0.91, 0.577, 0.117][i] * w;
        pts.push(
          vec(
            p.x + r * cos(a) + w * i * 0.039,
            p.y + h * ([-0.16, 0.346, 0.798, 1][i] + (rnd() - 0.5) * 0.151),
            p.z + 0.872 * r * sin(a),
          ),
        );
        let x = i * k + j,
          v = i * k + ((j + 1) % k);
        if (i) ind.push(x - k, x, v - k, v - k, x, v);
      }
    for (let j = 1; j < k - 1; j++) ind.push(k * 3, k * 3 + j, k * 3 + j + 1);
    let o = gridSkin(g, col, pts, ind);
    o.material.flatShading = true;
  }
  function tree(g, p, h, bright = false) {
    rod(g, 0x6d503a, p.x, p.y + h * 0.26, p.z, h * 0.036, h * 0.57, 'y', 7);
    for (let j = 0; j < 3; j++)
      solid(
        g,
        new qt(0.03, h * (0.239 - 0.041 * j), h * 0.459, 8),
        bright ? [0x1b493e, 0x265f48, 0x36815e][j] : [0x284841, 0x31604d, 0x407557][j],
        p.x,
        p.y + h * (0.415 + j * 0.176),
        p.z,
      );
  }
  function strip(g, b1, b2, h1, h2, col) {
    let a = [],
      ids = [];
    for (let k = 0; k <= 180; k++) {
      let s = startS + ((finishS - startS) * k) / 180;
      a.push(path(s, b1, G + h1), path(s, b2, G + h2));
      let i = k * 2;
      if (i) ids.push(i - 2, i - 1, i, i - 1, i + 1, i);
    }
    gridSkin(g, col, a, ids);
  }
  function stampRoad(s, l, w, b, col, y = 0.022) {
    let p = path(s, b, G + y),
      o = panel(land, col, p.x, p.y, p.z, l, 0.018, w);
    o.rotation.y = angle(s);
  }

  strip(land, -6, 6, 0, 0, 0x515e6a);
  for (let s of sides) {
    strip(land, 6 * s, 7.5 * s, 0, -0.13, 0x998b78);
    strip(land, 5.62 * s, 5.79 * s, 0.026, 0.026, 0xeee9d6);
    strip(land, 7.5 * s, s > 0 ? 68 : -roadR + 0.01, -0.131, s > 0 ? -8 : 0.43, 0x718372);
    for (let i = startS; i < finishS; i += 5.1) {
      let p = path(i, s * 6.48);
      rod(land, cream2, p.x, G + 0.38, p.z, 0.102, 0.821, 'y', 8);
      rod(land, red, p.x, G + 0.65, p.z, 0.109, 0.174, 'y', 8);
      if (s > 0)
        beamLink(
          land,
          edge,
          path(i, s * 6.48, G + 0.536).toArray(),
          path(i + 5.1, s * 6.48, G + 0.536).toArray(),
          0.064,
        );
    }
  }
  for (let i = startS; i < finishS; i += 5.1) stampRoad(i, 2.68, 0.149, 0, 0xf9bd4b);
  if (remote) {
    for (let i = -70; i < arcLen + 74; i += 5.6) {
      let y = -21 - rnd() * 7;
      ridge(
        land,
        path(i, y, G - 0.838),
        4.5 + rnd() * 3,
        5 + 6 * rnd(),
        [0x7e786c, 0x867e70, 0x566757][Math.floor(3 * rnd())],
      );
      tree(land, path(i, -15.9 - rnd() * 4, G - 0.14), 3 + 4 * rnd());
      tree(land, path(i, 14 + rnd() * 9, G - 1.98), 3.5 + 3 * rnd());
    }
    for (let k = 0; k < 12; k++) {
      let a = (k * TAU) / 12;
      ridge(land, vec(10 * cos(a), G, 10 * sin(a) - roadR), 8, 9 + rnd() * 8, 0x607160);
    }
    for (let i = 9; i < arcLen; i += 14) {
      let p = path(i, 6.87),
        a = add(land);
      a.position.copy(p);
      a.rotation.y = angle(i);
      rod(a, steel, 0, 1.149, 0, 0.084, 2.31, 'y');
      panel(a, ink, 0, 2.196, 0, 1.371, 1.109, 0.13);
      for (let s of sides)
        for (let k of sides)
          panel(a, gold, s * 0.29, 2.195 + k * 0.198, -0.08, 0.55, 0.13, 0.031).rotation.z = -k * 0.887;
    }
  }
  packParts(land);
  land.traverse((o) => (o.castShadow = false));
  if (remote) {
    for (let i = 0; i < 10; i++) rod(haz, i % 2 ? 0xffc347 : 0x962e28, 0, 0.333 + i * 0.666, 0, 0.91, 0.667, 'y', 32);
    rod(haz, red, 0, 6.77, 0, 1.13, 0.266, 'y', 32);
    packParts(haz);
  }
  function yawOf(a, b) {
    return Math.atan2(b.z - a.z, a.x - b.x);
  }
  function localPoint(p, a, x, z = 0) {
    return vec(p.x + x * cos(a) + z * sin(a), G + 0.12, p.z - x * sin(a) + z * cos(a));
  }
  function distTo(p) {
    let dx = haz.position.x - p.c.x,
      dz = haz.position.z - p.c.z;
    let u = Math.abs(dx * cos(p.yaw) - dz * sin(p.yaw)) - len * 0.5,
      v = Math.abs(dx * sin(p.yaw) + dz * cos(p.yaw)) - half;
    return Math.hypot(Math.max(0, u), Math.max(0, v)) + Math.min(0, Math.max(u, v)) - 0.91;
  }

  // Sample front and rear positions at the same 601 stations in every mode.
  // Solve the rear station at a fixed chord length before applying steering.
  // Clearance here is only the plan-view rectangle against the marker cylinder.
  function calcPath(m) {
    let arr = [],
      best = Infinity,
      idx = 0,
      metres = 0,
      offset = m === 2 && remote ? 2.04 : 0;
    let trackP = (s) => path(s, offset * smooth((s + 24) / 24) * smooth((arcLen + 24 - s) / 24));
    let prevR,
      prevF,
      prevYaw,
      prevDist = 0;
    for (let i = 0; i <= 600; i++) {
      let s = -24 + ((arcLen + span + 48) * i) / 600,
        f = trackP(s),
        a = yawOf(trackP(s + 0.08), trackP(s - 0.08)),
        lo = 0,
        hi = span * 1.8;
      for (let k = 0; k < 23; k++) {
        let d = (lo + hi) * 0.5;
        if (trackP(s - d).distanceTo(f) < span) lo = d;
        else hi = d;
      }
      let b = s - (lo + hi) * 0.5,
        r = trackP(b),
        ra = yawOf(trackP(b + 0.08), trackP(b - 0.08)),
        yaw = yawOf(f, r),
        steer = 0;
      if (m !== 2 && i) {
        let assist =
          m === 1
            ? Math.max(-val('steer') * rad, Math.min(val('steer') * rad, wrap(ra - yaw) + wrap(yaw - prevYaw) * 1.28))
            : 0;
        if (m === 1)
          assist = Math.min(
            55 * rad,
            Math.max(
              -55 * rad,
              assist + val('trim') * rad * smooth((s - span * 0.5) / 27) * smooth((arcLen + span * 0.5 - s) / 27),
            ),
          );
        let ray = prevYaw + assist,
          v = vec(cos(ray), 0, -sin(ray)),
          d = f.clone().sub(prevR),
          p = d.dot(v),
          disc = Math.max(0, p * p - d.lengthSq() + span * span);
        r = prevR.clone().addScaledVector(v, p - Math.sqrt(disc));
        yaw = yawOf(f, r);
        r = localPoint(f, yaw, -span);
        r.y = G;
        ra = yaw;
        steer = assist;
      }
      let c = localPoint(f, yaw, fo - len / 2);
      if (i) {
        metres += prevR.distanceTo(r);
        prevDist += prevF.distanceTo(f);
      }
      let row = { f, r, c, a, ra, yaw, steer, metres, prevDist, b, s };
      row.clearance = distTo(row);
      if (row.clearance < best) {
        best = row.clearance;
        idx = i;
      }
      arr.push(row);
      prevR = r;
      prevF = f;
      prevYaw = yaw;
    }
    return { arr, best, idx };
  }
  function getRoad() {
    let key = [len, fo, bo, val('rock'), val('steer'), val('trim')].join();
    if (cache === key) return;
    cache = key;
    haz.position.copy(path(arcLen * 0.5, -val('rock')));
    paths = remote ? [0, 1, 2].map(calcPath) : [null, null, calcPath(2)];
    if (remote)
      for (let k = 0; k < 3; k++) {
        let el = $('test' + k),
          v = paths[k].best;
        el.textContent = v < 0 ? '重叠 ' + fmt(-v) : '净距 ' + fmt(v);
        el.style.color = v < 0 ? '#b32232' : '#086859';
      }
  }
  function setLoad() {
    len = val('len');
    fo = val('fo');
    bo = val('bo');
    span = len - fo - bo;
    let D = val('mass') * (loaded ? smooth((t - 0.72) / 0.147) : 0);
    frontLoad = (D * (len * 0.5 - bo + val('offset'))) / span;
    backLoad = D - frontLoad;
    gap = span + sep * 7;
    drawbar.visible = pole && !separating && !sep;
    if (drawbar.visible) gap = span - (span - Math.max(8, span / 6 + 1.97)) * (1 - ext);
    slope = road ? 0 : val('slope') * rad;
    roll = slope * (1 - comp);
    hd = 1.216 + val('lift') / 100;
    if (remote && !road) getRoad();
    if (road) {
      getRoad();
      current = paths[mode].arr[progress];
      F = current.f;
      R = current.r;
      C = current.c;
      fr = current.a;
      rr = current.ra;
      facing = current.yaw;
    } else {
      F = vec(gap * 0.5, G, 0);
      R = vec(-gap * 0.5, G, 0);
      fr = rr = facing = 0;
      C = vec((fo - bo) * 0.5, G, 0);
    }
    place(A, F, fr);
    place(B, R, rr);
    let fc = direct ? 0 : (count * pitch) / 2;
    tractor.visible = !beam;
    tractor.position.x = direct ? -6.38 : fc - 3.88;
    tractor.rotation.x = -slope;
    neck.visible = !direct && !beam;
    neck.position.set(fc - 3.88, 0, 0);
    for (let w of cabTyres) w.rotation.z = road ? -current.prevDist / w.children[0].scale.x : 0;
    for (let o of ends) {
      let { front, g, rows, base, disc, saddle, ringG, motor, back, bridge, dr } = o,
        n = front ? 1 : -1;
      g.position.y = G + hd;
      g.rotation.x = -roll;
      let rel = wrap(facing - (front ? fr : rr));
      disc.rotation.y = saddle.rotation.y = rel;
      ringG.rotation.y = rel * 0.5;
      base.position.y = expl * 0.42;
      ringG.position.y = expl * 1.01;
      disc.position.y = expl * 1.64;
      saddle.position.y = expl * 2.33;
      if (dr) continue;
      let width = count * pitch;
      motor.position.set(n * (width / 2 + (beam ? 1.28 : 0.88)), beam ? -0.186 : -0.17, 0);
      motor.visible = expl < 0.4;
      back.position.set((n * width) / 2, 0, 0);
      bridge.scale.x = width;
      let alpha = front ? 0 : road ? current.steer : 0,
        kappa = 0;
      if (road) {
        let arr = paths[mode].arr,
          l = arr[Math.max(0, progress - 1)],
          u = arr[Math.min(600, progress + 1)];
        kappa = front
          ? wrap(u.a - l.a) / Math.max(0.01, u.prevDist - l.prevDist)
          : wrap(u.ra - l.ra) / Math.max(0.01, u.metres - l.metres);
      }
      for (let i = 0; i < rows.length; i++) {
        let r = rows[i];
        r.g.visible = i < count;
        if (i >= count) continue;
        let x = (i - (count - 1) / 2) * pitch;
        r.g.position.x = x * (1 + 0.183 * expl);
        r.plate.position.y = expl * 0.161;
        r.pin.visible = false;
        r.heatBar.visible = heat && expl < 0.01;
        r.heatBar.material.color.setHex(
          (front ? frontLoad : backLoad) > Math.max(0.01, frontLoad + backLoad) * 0.52
            ? 0xd06b20
            : (front ? frontLoad : backLoad) < (frontLoad + backLoad) * 0.48
              ? 0x3078a0
              : 0x088074,
        );
        for (let { pivot, a, tires, ram, arm, s, r: radius } of r.parts) {
          let z = s * ((modular ? 0.78 : 0.936) + expl * 0.912),
            yy = -hd + radius + z * (Math.tan(slope) - Math.tan(roll)) - expl * 0.66;
          pivot.position.z = z;
          pivot.rotation.y = Math.atan2(sin(alpha) + x * kappa, cos(alpha) + z * kappa);
          a.position.y = yy;
          ram.set([-0.08, -0.28, 0], [0.21, yy + 0.162, 0]);
          tie(arm, [-0.231, -0.261, 0], [0.19, yy + 0.141, 0]);
          for (let { wheel, d } of tires) {
            wheel.position.z = (modular ? d : Math.sign(d) * 0.184) + Math.sign(d) * expl * (Math.abs(d) + 0.21);
            wheel.rotation.z = road ? -(front ? current.prevDist : current.metres) / radius : 0;
          }
        }
      }
    }
    let scaled = remote ? len - 1.764 : len;
    goods.scale.x = scaled;
    for (let [g, k, sign] of pieces) {
      if (k === 'brace') {
        g.rotation.z = sign * Math.atan2(-1 / 18, 2.331);
        g.scale.x = 0.094 / len;
        g.scale.y = Math.hypot(2.331, 1 / 18) / 2.331;
      } else g.position.x = scaled * k;
    }
    upBy = 5.19 * (1 - smooth(t / 0.72));
    load.position.set(C.x, G + hd + 0.731 + high / 2 + upBy, C.z);
    load.rotation.y = facing;
    load.rotation.x = -roll;
    load.visible = loaded;
    for (let { a, b, s } of hookSets) {
      a.position.x = b.position.x = s * len * 0.237;
      a.position.y = smooth((t - 0.845) / 0.151) * 2.6;
    }
    hoist.visible = loaded && t < 0.999;
    rigging.visible = loaded && t < 0.864;
    drawbar.position.set((F.x + R.x) / 2, G + hd - 0.245, (F.z + R.z) / 2);
    drawbar.rotation.y = facing;
    for (let [i, { g, b, lock }] of telescopes.entries()) {
      let section = span / 6 + 0.37;
      g.position.x = ((i - 2.5) * (gap - section)) / 5;
      g.scale.x = section;
      b.scale.x = 1;
      lock.position.x = 0.475;
      lock.scale.x = 1 / section;
      lock.position.y = 0.102 * Math.sin(Math.PI * ext);
    }
    let fade = glass;
    if (zlast !== fade) {
      for (let g of [outer, ...ends.flatMap((o) => o.rows.map((r) => r.plate))])
        g.traverse((o) => {
          if (o.isMesh) {
            o.material.transparent = glass;
            o.material.depthWrite = !glass;
            o.material.opacity = glass ? 0.164 : 1;
            o.castShadow = !glass;
          }
        });
      zlast = fade;
    }
    land.visible = road;
    haz.visible = remote && road;
    ground.visible = !road && !slope && view !== 'under' && !expl;
    ground.scale.x = (gap + 19) / 15;
    ground.position.x = 3;
    bankplate.visible = !!slope && view !== 'under';
    bankplate.position.y = G;
    bankplate.rotation.x = -slope;
    for (let g of [A, B, load, drawbar]) g.updateMatrixWorld(true);
  }
  function setCamera() {
    let a = canvas.clientWidth / Math.max(1, canvas.clientHeight),
      d = vec(0.485, 0.408, 1),
      wide = gap + bo + Math.max(fo, direct ? 5 : 11.8),
      p = C.clone().add(vec(beam ? 0 : 3, 3, 0)),
      w = wide * 1.095,
      h = t < 0.999 ? 24 : Math.max(12, wide * 0.24);
    if (!loaded) {
      p = F.clone()
        .lerp(R, 0.5)
        .add(vec(beam ? 0 : 3, 2, 0));
      w = (gap + 18) * 1.112;
    }
    if (road) {
      p = C.clone().add(vec(0, 2.5, 0));
      d = vec(0.184, 0.93, 1);
      w = len + 24;
      h = len + 24;
    }
    if (view === 'map') {
      p = vec(remote ? -16 : -12, 0, remote ? -roadR : -32);
      d = vec(0, 1, 0.0001);
      w = remote ? 164 : 185;
      h = remote ? 132 : 136;
    }
    if (view === 'side') d = vec(0, 0.001, 1);
    if (view === 'top') d = vec(0, 1, 0.0001);
    if (view === 'under') d = vec(0, -1, 0.021);
    if (view === 'body') {
      p = world(load, 0, 0, 0);
      d = vec(-1.17, 0.47, 1);
      w = len * 0.85 + 4;
      h = len * 0.362 + 7;
    }
    if (view === 'cab') {
      p = beam ? world(L0, (count * pitch) / 2 + 1, 0.6, 0) : world(tractor, 8, 0.071, 0);
      d = vec(1, 0.35, 0.84);
      w = 10;
      h = 7;
    }
    if (['gear', 'axle', 'split', 'susp'].includes(view)) {
      let front = view === 'gear';
      p = world(front ? L0 : L1, 0, view === 'split' ? 0.541 : view === 'susp' ? -0.643 : 0.144, 0);
      d = view === 'susp' ? vec(-0.54, 0.143, 1) : vec(front ? 0.563 : -0.572, 0.481, 1);
      w = view === 'susp' ? 6.58 : view === 'split' ? 11.8 : 10.7;
      h = view === 'split' ? 10.73 : 7.2;
    }
    if (view === 'tow') {
      p = world(telescopes[2].lock, 0, 0, 0);
      d = vec(0.58, 0.27, 1);
      w = 7;
      h = 4.9;
    }
    if (view === 'level') {
      p = world(L1, 0, 1, 0);
      d = vec(-1, 0.051, 0.03);
      w = 10;
      h = 9.3;
    }
    if (view === 'obstacle') {
      p = haz.position.clone().add(vec(0, 2, 0));
      d = vec(0.03, 1, 0.13);
      w = 25;
      h = 24;
    }
    if (view === 'follow') {
      d = vec(0.218, 0.796, 1);
      w = len + 24;
      h = 1.08 * len + 22;
    }
    let key = [view, road, loaded, t < 0.999, count].join(),
      s = Math.max(w, h * a) / 2;
    camera.left = -s;
    camera.right = s;
    camera.top = s / a;
    camera.bottom = -s / a;
    camera.far = 870;
    if (key !== fitKey || !oldTarget) {
      camera.zoom = 1;
      controls.target.copy(p);
      camera.position.copy(d.normalize().multiplyScalar(273).add(p));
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
      label(w * i, Math.max(61, Math.min(h - 56, h * j)), text);
    }

    if (road && ['map', 'follow', 'obstacle'].includes(view)) {
      let samples = paths[mode].arr,
        projection = (p) =>
          point(p)
            .map((n) => n.toFixed(1))
            .join(',');
      if (env) {
        let pathD = '';
        for (let i = 0; i <= 600; i += 3) {
          let o = samples[i];
          pathD +=
            'M' +
            [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ]
              .map(([a, b]) => projection(localPoint(o.c, o.yaw, (len * a) / 2, half * b)))
              .join('L') +
            'Z';
        }
        out += '<path d="' + pathD + '" fill="#f3a318" fill-opacity=".28"/>';
        let edgePath = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]
          .map(([a, b]) => projection(localPoint(C, facing, (len * a) / 2, half * b)))
          .join(' ');
        out += '<polygon points="' + edgePath + '" stroke="#ffcc56" stroke-width="1.6" fill="none"/>';
      }
      if (track) {
        for (let [key, color] of [
          ['f', '#19dbe4'],
          ['r', '#fa4265'],
        ]) {
          let pts = samples
            .filter((v, i) => i % 3 === 0)
            .map((o) => projection(o[key]))
            .join(' ');
          out +=
            '<polyline points="' +
            pts +
            '" fill="none" stroke="' +
            color +
            '" stroke-width="2.3" stroke-dasharray="' +
            (key === 'r' ? '5 3' : '0') +
            '"/>';
          let [x, y] = point(current[key]);
          out += '<circle cx="' + x + '" cy="' + y + '" r="4.2" fill="' + color + '" stroke="white"/>';
        }
      }
      if (remote) {
        let [x, y] = point(haz.position),
          warn = current.clearance < 0;
        if (x > 0 && x < w && y > 0 && y < h) {
          out +=
            '<circle cx="' +
            x +
            '" cy="' +
            y +
            '" r="8" fill="none" stroke="' +
            (warn ? '#ff1638' : '#fff') +
            '" stroke-width="2"/>';
          if (tags) {
            line([x, y], [x - 46, y - 34]);
            label(
              x - 56,
              Math.max(60, Math.min(y - 41, h - 60)),
              (warn ? '重叠 ' : '净距 ') + fmt(Math.abs(current.clearance)),
              warn ? '#bb2441' : '#116b68',
            );
          }
        }
      }
      if (tags && view === 'follow') {
        tagAt(L1, 0, 0.19, 0, '后炮车', 0.21, 0.7);
        tagAt(L0, 0, 0.24, 0, '前支点', 0.76, 0.31);
      }
    } else {
      if (tags && view === 'all' && w > 460) {
        tagAt(L1, 0, 0.52, 0, '后转盘', 0.18, 0.32);
        tagAt(L0, 0, 0.52, 0, '前转盘', 0.76, 0.335);
        if (loaded) tagAt(load, 0, high / 2, 0, cargoName, 0.46, 0.252);
      }
      if (tags && ['split', 'gear', 'axle'].includes(view)) {
        let o = ends[view === 'gear' ? 0 : 1];
        tagAt(o.disc, 0, 0.421, 0.89, '回转上盘', 0.72, 0.292);
        tagAt(o.ringG, 0, 0.329, 1.049, '回转齿圈', 0.24, 0.39);
        tagAt(o.saddle, 0.41, 0.628, 0, '承载鞍座', 0.43, 0.211);
        if (!o.dr) tagAt(o.rows[1].parts[1].pivot, 0.12, -0.39, 0, '液压摆动桥', 0.68, 0.765);
      }
      if (tags && view === 'susp') {
        let o = ends[1].rows[Math.floor(count / 2)].parts[1];
        tagAt(o.ram.q, 0, 0, 0, '液压缸', 0.29, 0.3);
        tagAt(o.a, 0, 0, 0.217, '轮毂', 0.73, 0.72);
      }
      if (tags && view === 'body') {
        tagAt(load, 0, high * 0.42, 0, cargoName, 0.5, 0.26);
      }
      if (tags && view === 'tow') tagAt(telescopes[2].lock, 0, 0.17, 0, '套筒锁销', 0.37, 0.28);
      if (view === 'level') {
        line([0.15 * w, 0.6 * h], [0.85 * w, 0.6 * h]);
        label(0.5 * w, Math.min(0.77 * h, h - 61), '横坡 ' + deg(slope) + '　台面 ' + deg(roll));
      }
      if (dims && ['side', 'top', 'all'].includes(view)) {
        let x1 = point(world(L1, 0, 0, 0))[0],
          x2 = point(world(L0, 0, 0, 0))[0],
          y = Math.min(h * 0.77, h - 61);
        line([x1, y], [x2, y]);
        for (let x of [x1, x2]) line([x, y - 6], [x, y + 6]);
        label((x1 + x2) * 0.5, y, '支点间距 ' + fmt(gap));
      }
    }
    if ((cg || heat) && loaded) {
      let [x, y] = point(world(load, val('offset'), 0, 0));
      line([x - 11, y], [x + 11, y]);
      line([x, y - 11], [x, y + 11]);
      label(x, y - 24, '重心');
    }
    if (heat && !road && view === 'side') {
      label(point(world(L1, 0, 0, 0))[0], h * 0.685, '后 ' + backLoad.toFixed(1) + ' t');
      label(point(world(L0, 0, 0, 0))[0], h * 0.685, '前 ' + frontLoad.toFixed(1) + ' t');
    }
    svg.innerHTML = out;
  }
  const hints = [
    '牵引车后部回转鞍座 · 三轴随动后车',
    '前后自行车组 · 双转盘支承 T 梁',
    '双液压模块 · 可分别观察回转盘和独立短轴',
    '空载伸缩 · 六节套筒与锁销',
    '前后转盘独立回转 · 后部液压转向',
  ];

  const lineButtons = host.querySelectorAll('[data-n]'),
    modeButtons = host.querySelectorAll('[data-m]');
  const modes = ['被动随行', '遥控转向', '前后协同'];
  let loadKey;
  function showReactions() {
    const key = [frontLoad, backLoad, count].join();
    if (key === loadKey) return;
    loadKey = key;
    txt('forces', '前组 ' + frontLoad.toFixed(1) + ' t　后组 ' + backLoad.toFixed(1) + ' t');
    const chart = $('chart');
    chart.style.gridTemplateColumns = 'repeat(' + count + ',minmax(0,1fr))';
    chart.replaceChildren();
    const max = Math.max(0.01, frontLoad / (direct ? 1 : count), backLoad / count);
    for (const [n, f, name] of [
      [direct ? 1 : count, frontLoad, direct ? '前鞍座' : '前'],
      [count, backLoad, '后'],
    ]) {
      for (let i = 0; i < n; i++) {
        const ratio = f / n / max;
        const cell = document.createElement('div'),
          label = document.createElement('small');
        if (n === 1) cell.style.gridColumn = '1/-1';
        cell.style.backgroundColor = ratio > 0.93 ? '#b53c21' : ratio > 0.73 ? '#90530a' : '#196f8c';
        label.textContent = name + (n > 1 ? i + 1 : '');
        cell.append(label, (f / n).toFixed(1));
        chart.append(cell);
      }
    }
  }
  function sync() {
    txt('lengthM', fmt(len));
    txt('deckH', fmt(gap));
    txt('heightM', deg(wrap(facing - fr)) + ' ／ ' + deg(wrap(facing - rr)));
    txt('distM', heavy ? '共 ' + 2 * count + ' 线 ' + 4 * count + ' 轴' : fmt(gap));
    txt('lenM', fmt(len));
    txt('frontM', fmt(fo));
    txt('backM', fmt(bo));
    txt('massM', val('mass') + ' t');
    txt('offsetM', fmt(val('offset')));
    txt(
      'phase',
      !loaded ? '空载' : t < 0.72 ? '双点下放' : t < 0.867 ? '载荷转移' : t < 0.999 ? '吊具回收' : '已落座',
    );
    txt('trimM', (val('trim') > 0 ? '+' : '') + val('trim') + '°');
    txt('pct', Math.round(progress / 6) + '%');
    txt('rockM', fmt(val('rock')));
    txt('steerM', val('steer') + '°');
    txt('slopeM', deg(slope));
    txt('levelM', '侧倾 ' + deg(roll));
    txt('liftM', fmt(hd + 0.731));
    txt('drive', anim === 'drive' ? '暂停' : '过弯演示');
    txt('hoist', anim === 'lift' ? '暂停' : '吊装演示');
    txt('extend', anim === 'extend' ? '暂停' : '拉杆伸缩');
    txt('gapM', road && remote ? (current.clearance < 0 ? '重叠 ' : '') + fmt(Math.abs(current.clearance)) : '—');

    txt(
      'guide',
      road
        ? [
            track ? '青线为前支点，红虚线为后支点。' : '',
            env ? '橙色为全程货物扫掠范围。' : '',
            remote ? '下方对比各模式的全程最小净距。' : '',
          ].join('') || '可开启支点轨迹和货物扫掠。'
        : hints[N],
    );
    $('legend').hidden = false;
    txt(
      'legend',
      road
        ? remote
          ? modes[mode] + (mode === 1 ? '　后轮指令 ' + deg(current.steer) : '　后车方向 ' + deg(rr))
          : '货物方向 ' + deg(facing)
        : loaded
          ? val('mass') + ' t　/　' + $('phase').textContent
          : opening
            ? '分解视图'
            : '空车',
    );

    $('prog').value = progress;
    $('hook').value = t * 1000;
    if (pole) {
      $('rod').value = ext * 1000;
      txt('rodM', Math.round(ext * 100) + '%');
    }
    $('loadBox').hidden = !heat;
    if (heat) showReactions();
    txt('apart', separating ? '重新连接' : '车组分离');
    txt('split', opening ? '恢复整车' : '结构分解');
    txt('heat', heat ? '隐藏轴荷' : '轴荷热力图');
    for (const button of lineButtons) pressed(button, Number(button.dataset.n) === count);
    for (const button of modeButtons) pressed(button, Number(button.dataset.m) === mode);
    for (const [id, state] of Object.entries({
      apart: separating,
      split: opening,
      tracks: track,
      envelope: env,
      studio: !road,
      map: view === 'map',
      follow: view === 'follow',
      glass,
      level,
      heat,
      cg,
      dims,
      tags,
      seat: loaded && t === 1,
      empty: !loaded,
    }))
      pressed($(id), state);
  }
  let clock = 0;
  function render(dt) {
    if (anim === 'drive') {
      clock = clamp(clock + dt / (remote ? 32 : 23));
      progress = Math.round(600 * clock);
      if (progress === 600) anim = '';
    }
    if (anim === 'lift') {
      t = clamp(t + dt / 9);
      if (t === 1) anim = '';
    }
    if (anim === 'extend') {
      ext = clamp(ext + (dir * dt) / 6);
      if (ext === 1 || ext === 0) anim = '';
    }
    comp = still ? Number(level) : clamp(comp + (level ? 1 : -1) * dt * 0.73);
    expl = still ? Number(opening) : clamp(expl + (opening ? 1 : -1) * dt * 0.862);
    sep = still ? Number(separating) : clamp(sep + (separating ? 1 : -1) * dt * 0.45);
    let stamp = [
      view,
      mode,
      count,
      road,
      loaded,
      progress,
      t,
      sep,
      expl,
      comp,
      ext,
      level,
      opening,
      separating,
      anim,
      track,
      env,
      glass,
      night,
      dims,
      tags,
      heat,
      cg,
      ...['rock', 'steer', 'trim', 'len', 'fo', 'bo', 'slope', 'lift', 'mass', 'offset'].map(val),
    ].join();
    if (stamp !== last || !fitKey) {
      last = stamp;
      setLoad();
      setCamera();
      sync();
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, camera);
    annotate();
    if (anim || expl !== +opening || sep !== +separating || comp !== +level) invalidate();
  }

  // Keep the view, caption and preview link synchronized. A turntable
  // close-up can pause a bend without moving either support back to the studio.
  function flat() {
    anim = '';
    road = false;
    loaded = true;
    opening = separating = false;
    sep = expl = 0;
    ext = t = 1;
    progress = clock = 0;
  }
  function studio() {
    flat();
    level = false;
    comp = 0;
    $('slope').value = 0;
  }
  function enterRoad() {
    if (!road) {
      studio();
      road = true;
      heat = false;
    }
  }
  function locate(index) {
    anim = '';
    progress = index;
    clock = progress / 600;
    invalidate();
  }
  function changeView(next) {
    if (['map', 'follow', 'obstacle'].includes(next)) {
      const starting = !road;
      enterRoad();
      if (next === 'obstacle') {
        setLoad();
        locate(paths[mode].idx);
      } else if (starting) locate(300);
    } else if (next === 'split') {
      studio();
      loaded = false;
      opening = true;
      heat = false;
    } else if (next === 'tow') {
      if (road || separating || opening) studio();
    } else if (road && ['gear', 'axle', 'susp'].includes(next)) {
      anim = '';
    } else {
      if (road || opening || (separating && next !== 'all') || (next === 'body' && !loaded)) flat();
      if (next === 'level' && view !== 'level' && !val('slope')) $('slope').value = 2.6;
    }
    view = next;
    fitKey = '';
  }
  function pause(kind) {
    if (anim !== kind) return false;
    anim = '';
    invalidate();
    return true;
  }
  $('drive').onclick = () => {
    if (pause('drive')) return;
    enterRoad();
    if (!['map', 'follow', 'axle', 'gear', 'susp'].includes(view)) selectView('map');
    if (progress === 600) locate(0);
    clock = progress / 600;
    anim = 'drive';
    invalidate();
  };
  $('map').onclick = () => selectView('map');
  $('follow').onclick = () => selectView('follow');
  $('studio').onclick = () => {
    studio();
    selectView('all');
  };
  $('prog').oninput = () => {
    const position = val('prog');
    if (!road) selectView('map');
    locate(position);
  };
  $('bend').onclick = () => {
    selectView('map');
    locate(300);
  };
  for (const id of ['tracks', 'envelope'])
    $(id).onclick = () => {
      if (id === 'tracks') track = !track;
      else env = !env;
      if (!road || !['map', 'follow', 'obstacle'].includes(view)) selectView('map');
      invalidate();
    };
  if (remote) {
    for (const b of modeButtons)
      b.onclick = () => {
        mode = Number(b.dataset.m);
        selectView('map');
      };
    for (let i = 0; i < modes.length; i++)
      $('jump' + i).onclick = () => {
        mode = i;
        selectView('obstacle');
      };
    function adjust() {
      mode = 1;
      if (!road) selectView('map');
      invalidate();
    }
    $('steer').oninput = $('trim').oninput = adjust;
    for (const [id, sign] of [
      ['leftCmd', 1],
      ['rightCmd', -1],
      ['midCmd', 0],
    ])
      $(id).onclick = () => {
        $('trim').value = sign ? val('trim') + 2 * sign : 0;
        adjust();
      };
    $('rock').oninput = () => {
      if (!road) selectView('map');
      invalidate();
    };
  }
  for (const button of lineButtons)
    button.onclick = () => {
      count = Number(button.dataset.n);
      fitKey = '';
      invalidate();
    };
  $('apart').onclick = () => {
    if (separating) {
      separating = false;
      invalidate();
      return;
    }
    studio();
    heat = false;
    loaded = false;
    separating = true;
    selectView('all');
  };
  $('split').onclick = () => selectView(opening ? 'all' : 'split');
  $('glass').onclick = () => {
    glass = !glass;
    invalidate();
  };
  if (pole) {
    function prepareRod() {
      if (road || opening || separating || loaded) {
        studio();
        loaded = false;
        heat = false;
      }
      if (!['all', 'side', 'top', 'tow'].includes(view)) selectView('all');
    }
    $('extend').onclick = () => {
      if (pause('extend')) return;
      prepareRod();
      if (ext === 1) dir = -1;
      if (ext === 0) dir = 1;
      anim = 'extend';
      invalidate();
    };
    $('rodview').onclick = () => selectView('tow');
    $('rod').oninput = () => {
      const position = val('rod') / 1000;
      prepareRod();
      anim = '';
      ext = position;
    };
  }
  function checkLen() {
    $('fo').max = direct ? 1.55 : beam ? 2.6 : heavy ? 4 : 4.4;
    $('bo').max = beam ? 2.6 : Math.min(11, val('len') * 0.33);
    const limit = Math.min(3, val('len') * 0.5 - Math.max(val('fo'), val('bo')) - 0.6);
    $('offset').min = -limit;
    $('offset').max = limit;
    if (separating || opening || !loaded) {
      flat();
      selectView('all');
    }
    invalidate();
  }
  for (const id of ['len', 'fo', 'bo']) $(id).oninput = checkLen;
  $('hook').oninput = () => {
    const time = val('hook') / 1000;
    studio();
    if (view !== 'all') selectView('all');
    t = time;
  };
  $('hoist').onclick = () => {
    if (pause('lift')) return;
    const time = t;
    studio();
    selectView('all');
    t = time >= 1 ? 0 : time;
    anim = 'lift';
  };
  $('seat').onclick = () => {
    flat();
    selectView('all');
  };
  $('empty').onclick = () => {
    flat();
    loaded = false;
    selectView('all');
  };
  $('level').onclick = () => {
    flat();
    if (!val('slope')) $('slope').value = 2.6;
    level = !level;
    selectView('level');
  };
  $('slope').oninput = () => {
    const slopeValue = val('slope');
    if (road || !['level', 'susp'].includes(view)) {
      flat();
      selectView('level');
    }
    $('slope').value = slopeValue;
  };
  $('susp').onclick = () => selectView('susp');
  function reactions() {
    if (road || !loaded) flat();
    heat = true;
    if (view !== 'side') selectView('side');
  }
  $('heat').onclick = () => {
    if (heat) heat = false;
    else reactions();
    invalidate();
  };
  $('mass').oninput = $('offset').oninput = reactions;
  $('cg').onclick = () => {
    cg = !cg;
    invalidate();
  };
  $('dims').onclick = () => {
    dims = !dims;
    invalidate();
  };
  $('tags').onclick = () => {
    tags = !tags;
    invalidate();
  };
  function reset() {
    studio();
    mode = 2;
    dims = tags = track = true;
    env = remote;
    glass = heat = cg = false;
    count = initialCount;
    $('bo').max = 11;
    for (const slider of host.querySelectorAll('.vr-dolly input')) slider.value = slider.defaultValue;
    checkLen();
  }
  $('reset').onclick = () => {
    reset();
    selectView('all');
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

  reset();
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
