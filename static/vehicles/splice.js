// Platform geometry and assembly sequences adapted from the supplied PJ01 to PJ06 models.
export function mount(canvas, { engine: kit, chassis, software, still, selectView }) {
  const {
    Be,
    L,
    _u,
    alloy,
    chrome,
    iron,
    lacquer,
    led,
    nickel,
    ns,
    packParts,
    panel,
    rod,
    rt,
    signal,
    steelBlue,
    tar,
    tyre,
  } = kit;

  const host = canvas.closest('.vr-studio');
  const nodes = new Map(Array.from(host.querySelectorAll('[id^="pj-"]'), (el) => [el.id.slice(3), el]));
  const $ = (id) => nodes.get(id),
    svg = host.querySelector('#tel-scale');
  const engine = _u(canvas, { frustumSize: 8, pixelRatioCap: software ? 1 : 1.8, software, still }),
    { scene, root, camera, renderer, controls } = engine;
  let invalidate = () => {};
  const {
    add,
    black,
    cutPlate,
    flange,
    ground,
    gun,
    hexBolt,
    hose,
    marine,
    mr,
    plankMap,
    red,
    sides,
    tag,
    tractor,
  } = chassis.build(kit, root, true);
  const N = ['inline', 'twin', 'span', 'well', 'frame', 'matrix'].indexOf(host.dataset.splice);
  const config = host.querySelector('.vr-splice').dataset;
  const cargoName = host.dataset.cargo;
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
        let board = panel(
          parent,
          0xe4c79d,
          c,
          -0.044,
          s * (0.363 + (k + 0.5) * d),
          len - 0.023,
          0.074,
          d - 0.008,
        );
        board.material.map = timberMap;
      }
    }
    panel(rails, shade, c, -0.043, 0, len, 0.075, 0.712);
    for (let x = a + 0.046; x < b; x += 0.164) panel(rails, nickel, x, -0.003, 0, 0.029, 0.011, 0.692);
    for (let x = a + 0.16; x < b; x += 0.52) panel(rails, gun, x, -0.125, 0, 0.106, 0.089, 2 * w - 0.25);
    packParts(rails);
  }
  function radial(g, col, x, y, z, a, r1, r2, w, d) {
    let mid = (r1 + r2) / 2;
    let o = panel(g, col, x, y + mid * Math.cos(a), z + mid * Math.sin(a), d, r2 - r1, w);
    o.rotation.x = a;
    return o;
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
  const tow = N >= 2,
    pitch = 1.49,
    W = 1.574,
    baseH = 1.237,
    clamp = (x) => Math.max(0, Math.min(1, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    fmt = (x) => x.toFixed(2) + ' m',
    deg = (x) => (x / rad).toFixed(1) + '°';
  let count = 0,
    cols = 1,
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
    last = '',
    fitKey = '',
    oldTarget = null,
    base = 0,
    end = 0,
    start = 0,
    span = 0,
    stageH = 0,
    slope = 0,
    roll = 0,
    deckY = 0,
    frontForce = 0,
    rearForce = 0,
    cargo = 0,
    turnMax = 0,
    split = 0,
    longGap = 0,
    sideGap = 0,
    distance = 0;
  const ink = 0x20384a,
    steel = 0x304657,
    edge = 0x708594,
    accent = 0x006d74,
    cream = 0xc5d3d3,
    oil = 0x759594,
    rows = [],
    linksX = [],
    rams = [],
    cabTyres = [],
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
  // A second tractor can be connected at the rear of any of the six layouts.
  const push = tractor.clone(),
    pushLink = add(),
    pushPlate = add(push);
  rig.add(push);
  rig.add(pushLink);
  panel(pushPlate, ink, 6.091, -0.601, 0, 2.231, 0.444, 2.201, 0.046);
  for (let j = 0; j < 5; j++)
    panel(pushPlate, j % 2 ? shade : steel, 6.091, -0.259 + j * 0.193, 0, 2.19, 0.173, 2.154, 0.038);
  for (let s of sides) panel(pushPlate, orange, 6.084, 0.103, s * 1.116, 0.178, 1.199, 0.055);
  panel(pushPlate, paint, 10.78, -1.124, 0, 0.435, 0.431, 2.437, 0.054);
  for (let s of sides) rod(pushPlate, orange, 11.042, -1.134, s * 0.189, 0.158, 0.166);
  packParts(pushPlate);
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
    if (true) {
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
        rod(
          g,
          [red, chrome, gold, black][j],
          x + sg * 0.074,
          -0.145,
          s * (0.237 + j * 0.101),
          0.035,
          0.093,
          'x',
        );
      panel(g, gun, x + sg * 0.084, -0.287, z, 0.062, 0.123, 0.493);
      for (let j = 0; j < 3; j++)
        panel(
          g,
          [signal, lacquer, led][j],
          x + sg * 0.12,
          -0.29,
          z + s * (j - 1) * 0.145,
          0.036,
          0.08,
          0.117,
          0.011,
        );
    }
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
      {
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
        rod(
          pivot,
          alloy,
          0.282 * cos((TAU * i) / 10),
          -0.306,
          0.282 * sin((TAU * i) / 10),
          0.025,
          0.052,
          'y',
          6,
        );
      rod(hub, iron, 0, 0, 0, 0.104, 1.21);
      panel(hub, paint, 0.083, 0.137, 0, 0.417, 0.192, 0.218, 0.045);
      rod(hub, gun, 0.209, 0.21, 0, 0.09, 0.34);
      for (let d of [-1, 1]) {
        rod(hub, gun, 0, 0, d * 0.153, 0.18, 0.091);
        hexBolt(hub, 0.102, 0.174, d * 0.14, 0.04, d);
      }
      for (let d of [-0.55, -0.304, 0.304, 0.55]) {
        let wheel = mr(0, Math.sign(d) * (Math.abs(d) > 0.4 ? 1.1 : 0.6));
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

  const types = ['模块直连', '中间加长梁', '凹心货台', '开放框架'];
  const palette = [0x1768b0, 0x168269, 0xb85822, 0x8748b4],
    rowsByJoint = [],
    fixtures = [],
    slabs = [],
    crossPieces = [],
    loose = add(floater),
    socket = add(floater),
    frameParts = add(brGroup),
    hold = add(brGroup);
  let mods = [],
    selected = 0,
    kind = 0,
    step = 0,
    breadth = 0,
    extension = 0,
    drop = 0,
    hyd = false,
    pins = 1,
    linesOn = 1,
    reversed = false,
    focusX = 0,
    focusZ = 0,
    cx = 0,
    oldTint = '',
    dx = 0,
    dz = 0,
    raised = 0,
    showLoad = true,
    beamRise = 0,
    plan = [],
    sums = [0, 0, 0, 0],
    cargoX = 0,
    bodyLength = 0,
    bodyWidth = 0,
    bodyHeight = 0;
  const shoes = [],
    tank = add(wall),
    cover = add(unit),
    hoistSpec = [
      [6, 3.65, 4.22],
      [7.5, 4, 4.32],
      [14.6, 3.4, 4.82],
      [5.8, 3.42, 6.25],
      [12.5, 3.95, 4.75],
      [14, 5.5, 6.24],
    ][N];
  [bodyLength, bodyWidth, bodyHeight] = hoistSpec;
  // Each cargo has its own supporting frame, lifting points and sling geometry.
  function makeGoods() {
    if (!N) {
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
        for (let k = 0; k < 11; k++)
          rod(cover, 0x754c3a, x, 3.044 + k * 0.086, 0.422, 0.204 - 0.006 * k, 0.041, 'y', 28);
        rod(cover, chrome, x, 4.027, 0.422, 0.121, 0.166, 'y');
        rod(cover, 0xc38e3d, x, 4.152, 0.422, 0.063, 0.136, 'y');
      }
      panel(wall, steel, 2.667, 1.488, 0, 0.39, 1.123, 1.13, 0.034);
      panel(wall, cream, 2.879, 1.489, 0, 0.04, 1.045, 1.04);
      for (let i = -1; i <= 1; i++)
        rod(wall, [red, gold, accent][i + 1], 2.92, 1.72, i * 0.22, 0.052, 0.085, 'x');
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
    } else if (N === 1) {
      for (let s of sides) {
        panel(wall, steel, 0, 0.115, s * 1.26, 6.96, 0.23, 0.442);
        panel(wall, accent, 0, 0.412, s * 1.24, 5.48, 0.38, 0.658, 0.065);
        for (let i = -4; i <= 4; i++) rod(wall, nickel, i * 0.573, 0.625, s * 1.48, 0.07, 0.09, 'y', 6);
      }
      let core = add(unit);
      core.position.y = 2.25;
      rod(coil, chrome, 0, 2.25, 0, 0.383, 7.62, 'x', 48);
      for (let j = 0; j < 22; j++)
        rod(coil, j % 5 ? 0xb66b32 : steel, (j - 10.5) * 0.202, 2.25, 0, 1.275, 0.171, 'x', 48);
      rod(tank, 0x287b81, 0, 2.25, 0, 1.853, 4.96, 'x', 64);
      for (let i = 0; i < 44; i++) radial(core, accent, 0, 0, 0, (TAU * i) / 44, 1.841, 1.969, 0.092, 4.606);
      for (let s of sides) {
        for (let [x, r, w, c] of [
          [2.48, 1.934, 0.25, steel],
          [2.71, 1.54, 0.31, edge],
          [3, 1.025, 0.281, accent],
          [3.29, 0.648, 0.31, steel],
          [3.68, 0.729, 0.135, alloy],
        ])
          rod(wall, c, x * s, 2.25, 0, r, w, 'x', 48);
        for (let k = 0; k < 32; k++)
          rod(
            wall,
            nickel,
            s * 2.639,
            2.25 + 1.782 * cos((TAU * k) / 32),
            1.782 * sin((TAU * k) / 32),
            0.063,
            0.145,
            'x',
            6,
          );
      }
      packParts(core);
    } else if (N === 2 || N === 4) {
      let r = N === 2 ? 1.67 : 1.918,
        l = bodyLength - 2.37,
        y = r + 0.443;
      rod(tank, N === 2 ? 0xb5c3c8 : 0xc8d4d1, 0, y, 0, r, l, 'x', 64);
      for (let i = -3; i <= 3; i++) rod(tank, edge, i * l * 0.157, y, 0, r + 0.016, 0.052, 'x', 64);
      for (let s of sides) {
        for (let k = 0; k < 13; k++)
          rod(tank, cream, s * (l / 2 + k * 0.06), y, 0, r * Math.sqrt(1 - (k / 13) ** 2), 0.077, 'x', 48);
        for (let [x, w, b, c] of [
          [0.814, 0.59, 0.327, steel],
          [1.084, 0.133, 0.553, oil],
        ])
          rod(wall, c, s * (l / 2 + x), y, 0, b, w, 'x', 36);
        for (let k = 0; k < 16; k++)
          rod(
            wall,
            alloy,
            s * (l / 2 + 1.154),
            y + 0.473 * cos((k * TAU) / 16),
            0.473 * sin((k * TAU) / 16),
            0.035,
            0.108,
            'x',
            6,
          );
        let x = s * l * 0.302,
          shoe = add(unit);
        shoes.push({ shoe, s, x });
        panel(shoe, steel, x, 0.108, 0, 0.772, 0.216, 2.997);
        for (let k of sides)
          panel(shoe, paint, x, 0.509, k * 1.063, 0.574, 0.953, 0.312).rotation.x = -k * 0.47;
        rod(shoe, 0x387789, x, y, 0, r + 0.042, 0.207, 'x', 64);
        for (let k of [-1, 1]) rod(shoe, steel, x + k * 0.1, y, 0, r + 0.06, 0.036, 'x', 64);
        for (let k of sides) {
          panel(shoe, steel, x, 0.291, k * 1.345, 0.642, 0.164, 0.173);
          for (let a of sides) rod(shoe, alloy, x + a * 0.228, 0.403, k * 1.345, 0.049, 0.096, 'y', 6);
        }
        packParts(shoe);
        for (let k = 0; k < 2; k++) {
          let j = s * (0.99 + 2.702 * k);
          rod(wall, oil, j, y + r + 0.107, 0, 0.235, 0.42, 'y');
          rod(wall, steel, j, y + r + 0.332, 0, 0.357, 0.118, 'y');
          for (let n = 0; n < 12; n++)
            rod(
              wall,
              alloy,
              j + 0.294 * cos((n * TAU) / 12),
              y + r + 0.414,
              0.294 * sin((n * TAU) / 12),
              0.034,
              0.083,
              'y',
              6,
            );
        }
      }
      for (let i = -4; i <= 4; i++)
        rod(
          coil,
          0xae6f32,
          0,
          y + 0.833 * cos((i * TAU) / 9),
          0.833 * sin((i * TAU) / 9),
          0.15,
          l * 0.87,
          'x',
        );
      for (let x of [-0.31, 0, 0.31]) rod(coil, steel, x * l, y, 0, r * 0.82, 0.08, 'x', 48);
      if (N === 2)
        for (let s of sides)
          hose(
            wall,
            edge,
            0.063,
            [s * 3.69, y + r + 0.36, 0],
            [s * 3.69, y + r + 0.619, 0.34],
            [s * 3.69, y + 1.07, 1.469],
            [s * 0.812, y + 1.07, 1.469],
            [s * 0.812, y + 1.15, 1.197],
          );
    } else if (N === 3) {
      for (let j of [-1, 1]) {
        panel(wall, steel, 0, 0.187, j * 1.147, 5.758, 0.374, 0.496);
        for (let k of sides) {
          let x = j * 2.163,
            z = k * 1.152;
          rod(wall, chrome, x, 3.171, z, 0.213, 5.672, 'y', 40);
          for (let y of [1.189, 4.766, 5.962]) {
            rod(wall, gun, x, y, z, 0.338, 0.194, 'y');
            rod(wall, alloy, x, y + 0.19, z, 0.288, 0.226, 'y', 6);
          }
        }
      }
      for (let [y, c, h] of [
        [0.719, 0x17777d, 0.762],
        [1.224, edge, 0.231],
        [3.49, 0x146379, 0.557],
        [5.317, 0x126f78, 0.957],
      ]) {
        panel(tank, c, 0, y, 0, 5.35, h, 3.061, 0.073);
        for (let k = 0; k < 16; k++)
          panel(wall, steel, (k - 7.5) * 0.311, y, h * 0.02 + 1.541, 0.102, h * 0.843, 0.062);
      }
      for (let x of [-1.144, 0, 1.144]) {
        rod(coil, chrome, x, 4.338, 0, 0.38, 1.211, 'y');
        rod(wall, steel, x, 4.772, 0, 0.593, 0.552, 'y');
        rod(wall, orange, x, 5.961, 0, 0.594, 0.352, 'y');
        for (let s of sides) rod(wall, gun, x, 3.13, s * 0.89, 0.161, 0.774, 'y');
      }
      for (let i = 0; i < 24; i++)
        panel(wall, i % 2 ? orange : gun, (i - 11.5) * 0.154, 3.309, 1.546, 0.118, 0.172, 0.043).rotation.z =
          -0.39;
      for (let k = 0; k < 4; k++)
        hose(
          wall,
          k % 2 ? ink : orange,
          0.043,
          [-1.21 + k * 0.147, 6.03, 0],
          [-1.69, 6.147, -1.64],
          [-2.727, 5.839, -1.689],
          [-2.727, 1.04, -1.686],
          [-2.3, 0.627, -1.131],
        );
    } else {
      for (let z of [-2.46, 0, 2.46])
        for (let y of [0.179, 3.169, 5.161]) {
          panel(tank, paint, 0, y, z, 13.912, 0.233, 0.177);
          for (let k of sides) panel(tank, steel, 0, y + k * 0.113, z, 13.973, 0.049, 0.289);
        }
      for (let i = 0; i < 5; i++) {
        let x = (i - 2) * 3.395;
        for (let y of [0.165, 3.162, 5.161]) panel(tank, paint, x, y, 0, 0.213, 0.237, 5.156);
        for (let s of sides) {
          panel(tank, paint, x, 2.71, s * 2.46, 0.2, 5.38, 0.21);
          if (i < 4) beamLink(tank, edge, [x, 0.31, s * 2.46], [x + 3.36, 3.046, s * 2.46], 0.077);
          for (let k = 0; k < 3; k++) hexBolt(tank, x, 0.114 + k * 0.118, s * 2.575, 0.042, s);
        }
      }
      for (let i = -2; i <= 2; i++) {
        let x = i * 2.59;
        rod(wall, i % 2 ? cream : oil, x, 1.638, -0.557, 0.958, 2.369, 'y', 36);
        for (let y of [0.659, 2.83]) rod(wall, steel, x, y, -0.557, 0.988, 0.095, 'y', 36);
        rod(wall, edge, x, 3.28, -0.557, 0.133, 0.934, 'y');
        hose(
          coil,
          orange,
          0.095,
          [x, 3.5, -0.557],
          [x, 3.81, -0.557],
          [x, 3.94, 0.95],
          [x, 1.142, 1.21],
          [x + 0.667, 0.742, 1.22],
        );
        rod(coil, accent, x + 0.68, 0.791, 1.21, 0.311, 0.973, 'x');
      }
      for (let j = 0; j < 5; j++) {
        let z = -1.679 + j * 0.777;
        rod(coil, [edge, orange, steel, oil, accent][j], 0, 4.371, z, 0.202, 13.719, 'x');
        for (let i = -4; i <= 4; i++) rod(coil, nickel, i * 1.563, 4.371, z, 0.248, 0.089, 'x');
      }
      for (let s of sides) {
        for (let i = -6; i <= 6; i++) rod(tank, orange, i, 5.72, s * 2.46, 0.026, 1.079, 'y', 8);
        for (let y of [5.71, 6.238]) rod(tank, orange, 0, y, s * 2.46, 0.034, 12.037, 'x', 8);
      }
      for (let i = 0; i < 19; i++) rod(wall, orange, -6.6, 0.393 + i * 0.304, 2.69, 0.028, 0.706, 'x', 8);
      for (let x of [-6.952, -6.248]) rod(wall, orange, x, 3.154, 2.69, 0.033, 6.02, 'y', 8);
    }
    for (let g of [wall, tank, coil, cover]) packParts(g);
  }
  makeGoods();
  for (let s of sides) {
    let x = s * bodyLength * 0.293;
    panel(hook, orange, x, 0, 0, 0.267, 0.198, bodyWidth + 0.48);
    for (let k of sides) {
      let z = k * (bodyWidth * 0.5 + 0.131);
      beamLink(hook, gun, [x, 0, z], [0, 2.69, 0], 0.033);
      rod(sling, steel, x, (bodyHeight + 1.19) * 0.5, z, 0.033, bodyHeight + 1.19, 'y');
    }
    panel(sling, orange, x, -0.042, 0, 0.219, 0.085, bodyWidth + 0.45);
  }
  panel(hook, gold, 0, 0, 0, bodyLength * 0.629, 0.271, 0.359);
  for (let j = -8; j <= 8; j++)
    panel(hook, ink, j * bodyLength * 0.032, 0, 0.184, 0.118, 0.244, 0.02).rotation.z = 0.35;
  panel(hook, gold, 0, 2.71, 0, 0.642, 0.796, 0.314, 0.055);
  rod(hook, gun, 0, 2.74, 0, 0.209, 0.36);
  for (let s of sides) rod(hook, gun, s * 0.144, 4.68, 0, 0.034, 3.9, 'y');
  packParts(hook);
  packParts(sling);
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
  const tyreSide = 0.782;
  panel(apron, 0x768594, 0, -0.102, 0, 86, 0.185, 32);
  for (let j = -20; j <= 20; j++)
    for (let s of sides) panel(apron, cream, j * 2, 0.002, 5.47 * s, 1.236, 0.008, 0.077);
  for (let i = -9; i <= 9; i++)
    for (let s of sides) panel(apron, 0xaebdc3, i * 4, 0, s * 9.82, 0.04, 0.008, 9);
  for (let i = -5; i <= 5; i++) panel(apron, 0x97a7b0, 0, 0, i * 2, 82, 0.006, 0.021);
  packParts(apron);
  apron.position.y = G;

  function emptyMesh(g) {
    for (let obj of [...g.children]) {
      obj.traverse((m) => {
        if (m.isMesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
      g.remove(obj);
    }
  }
  function joint(x, z, number, column, unitSide) {
    const o = add(socket),
      ears = add(o),
      pin = add(o),
      pad = add(o),
      plug = add(o),
      tube = add(o);
    o.position.set(x, 0, z);
    for (let q of [-1, 1]) {
      panel(ears, steel, q * 0.252, -0.154, 0, 0.431, 0.232, 0.375, 0.027);
      panel(ears, paint, q * 0.236, -0.016, 0, 0.408, 0.062, 0.438);
      for (let j of sides) rod(ears, chrome, q * 0.298, 0.029, j * 0.135, 0.042, 0.052, 'y', 6);
      panel(ears, orange, q * 0.132, -0.095, 0.19, 0.222, 0.045, 0.021);
    }
    for (let h of [-0.25, -0.071]) panel(ears, edge, 0, h, 0, 0.223, 0.079, 0.288, 0.022);
    rod(pin, orange, 0, -0.126, 0, 0.069, 0.489, 'y');
    rod(pin, gun, 0, 0.126, 0, 0.107, 0.049, 'y', 8);
    rod(pin, chrome, 0, 0.176, 0, 0.055, 0.045, 'y');
    rod(pin, alloy, 0, 0.175, 0, 0.019, 0.274);
    for (let j = 0; j < 3; j++) {
      let y = 0.066 + j * 0.115,
        c = [0xd04a36, 0x16779c, 0xe6a621][j];
      for (let s of sides) {
        panel(pad, steel, 0.486 * s, 0.146, 0.196, 0.178, 0.474, 0.119);
        rod(pad, nickel, s * 0.372, y, 0.219, 0.048, 0.137, 'x', 12);
        rod(pad, c, s * 0.33, y, 0.219, 0.051, 0.042, 'x', 12);
      }
      rod(plug, alloy, 0.269, y, 0.219, 0.045, 0.097, 'x', 12);
      rod(plug, c, 0.202, y, 0.219, 0.046, 0.056, 'x', 12);
      hose(
        tube,
        c,
        0.027,
        [-0.328, y, 0.219],
        [-0.148, y + 0.06, 0.273],
        [0.024, y + 0.067, 0.302],
        [0.181, y, 0.219],
      );
    }
    for (let g of [ears, pin, pad, plug, tube]) packParts(g);
    rowsByJoint.push({ o, number, column, unitSide, ears, pin, pad, plug, tube, x, z });
  }
  function buildBeam() {
    emptyMesh(frameParts);
    emptyMesh(hold);
    crossPieces.length = 0;
    if (!kind) return;
    let Lb = span,
      ww = breadth / 2,
      decl = kind === 2 ? drop : kind === 3 ? 0.43 : 0;
    let y0 = -decl;
    frameParts.position.x = hold.position.x = cx;
    for (let s of sides) {
      let railZ = s * (ww - 0.214);
      if (kind === 3) {
        panel(frameParts, paint, 0, 0.163, railZ, Lb, 0.712, 0.376);
        for (let y of [-0.225, 0.553]) panel(frameParts, steel, 0, y, railZ, Lb, 0.079, 0.503);
        for (let j = -Lb / 2 + 0.458; j < Lb / 2; j += 0.474) {
          panel(frameParts, accent, j, 0.136, railZ, 0.054, 0.721, 0.466);
          rod(frameParts, nickel, j, 0.145, railZ + s * 0.247, 0.035, 0.035, 'z', 6);
        }
      } else {
        for (let y of [-0.381, -0.058]) panel(frameParts, steel, 0, y0 + y, railZ, Lb, 0.061, 0.292);
        panel(frameParts, paint, 0, y0 - 0.21, railZ, Lb, 0.331, 0.16);
        for (let j = -Lb / 2 + 0.168; j < Lb / 2; j += 0.52) {
          panel(frameParts, marine, j, y0 - 0.203, railZ, 0.071, 0.34, 0.24);
          panel(
            frameParts,
            j % 0.98 < 0.49 ? red : cream,
            j,
            y0 - 0.103,
            s * (ww - 0.051),
            0.351,
            0.061,
            0.03,
          );
        }
      }
      for (let a of sides) {
        let x = a * (Lb / 2 - 0.385);
        if (kind !== 1) {
          panel(frameParts, paint, x, y0 * 0.52 + 0.072, railZ, 0.715, decl + 0.635, 0.368, 0.061);
          cutPlate(frameParts, steel, railZ, 0.397, [
            [x - a * 0.827, y0 - 0.14],
            [x - a * 0.3, 0.265],
            [x + a * 0.282, 0.231],
            [x + a * 0.278, y0 - 0.168],
          ]);
          for (let k of sides) {
            rod(
              frameParts,
              orange,
              x + k * 0.196,
              y0 * 0.35 + 0.14,
              railZ + s * 0.211,
              0.076,
              decl + 0.352,
              'y',
            );
            rod(frameParts, chrome, x + k * 0.196, y0 * 0.62 - 0.228, railZ + s * 0.211, 0.048, 0.34, 'y');
          }
        }
        rod(frameParts, orange, x, 0.07, railZ, 0.128, 0.588);
        rod(frameParts, steel, x, 0.07, railZ + s * 0.308, 0.074, 0.057);
      }
    }
    if (kind === 3) {
      for (let s of sides) {
        let b = add(hold);
        crossPieces.push({ b, s });
        panel(b, steel, 0, -0.555, 0, 0.481, 0.244, breadth);
        panel(b, paint, 0, -0.403, 0, 0.688, 0.07, breadth);
        for (let k of sides) {
          panel(b, steel, 0, -0.046, k * (ww - 0.227), 0.721, 0.778, 0.176);
          for (let j = 0; j < 3; j++)
            rod(b, gold, 0, -0.21 + 0.186 * j, k * (ww - 0.226), 0.065, 0.806, 'x', 8);
        }
        packParts(b);
      }
    } else {
      let width = 2 * ww - 0.57,
        ns = Math.max(3, Math.ceil(width / 1.49));
      for (let i = 0; i < ns; i++) {
        let z = (i - (ns - 1) / 2) * (width / ns);
        panel(frameParts, paint, 0, y0 - 0.241, z, Lb, 0.332, 0.109);
        panel(frameParts, edge, 0, y0 - 0.388, z, Lb, 0.053, 0.282);
        let m = panel(
          hold,
          kind === 2 ? 0x879899 : 0xe2be90,
          0,
          y0 - 0.036,
          z,
          Lb - 0.026,
          0.072,
          width / ns - 0.014,
        );
        if (kind === 1) m.material.map = timberMap;
      }
      for (let x = -Lb * 0.5 + 0.21; x < Lb * 0.5; x += 0.577)
        panel(frameParts, steel, x, y0 - 0.161, 0, 0.121, 0.176, width + 0.123);
      for (let x of sides)
        panel(frameParts, steel, x * (Lb * 0.5 - 0.219), y0 - 0.147, 0, 0.347, 0.224, breadth - 0.126);
    }
    for (let g of [frameParts, hold]) packParts(g);
  }

  // Split at the module boundary closest to the midpoint. Reuse existing
  // wheel sets when rearranging the modules or adjusting platform width.
  function selectModule(index) {
    selected = index;
    for (const b of $('mods').querySelectorAll('[data-pick]')) pressed(b, +b.dataset.pick === selected);
    $('remove').disabled = mods.length === 1;
    $('left').disabled = !selected;
    $('right').disabled = selected >= mods.length - 1;
    last = fitKey = '';
    invalidate();
  }
  const addButtons = host.querySelectorAll('[data-add]'),
    colButtons = host.querySelectorAll('[data-col]'),
    kindButtons = host.querySelectorAll('[data-kind]');
  function rebuild() {
    count = mods.reduce((a, b) => a + b, 0);
    let cut = 1,
      best = Infinity;
    for (let i = 1; i < mods.length; i++) {
      let a = mods.slice(0, i).reduce((x, y) => x + y, 0);
      if (Math.abs(a - count / 2) < best) {
        cut = i;
        best = Math.abs(a - count / 2);
      }
    }
    split = mods.length === 1 ? Math.floor(count / 2) : mods.slice(0, cut).reduce((a, b) => a + b, 0);
    span = kind ? val('span') : 0;
    drop = val('gap') / 100;
    extension = val('width') / 100;
    step = 2 * W + 0.122 + extension;
    breadth = cols === 1 ? W * 2 + extension : W * 2 + step * (cols - 1);
    base = count * pitch + span;
    start = base / 2;
    end = -start;
    cx = end + split * pitch + span * 0.5;
    cargoX = kind ? cx : 0;
    plan = [];
    let i = 0;
    for (let [m, n] of mods.entries()) {
      let startX = end + i * pitch + (kind && m >= cut ? span : 0);
      plan.push({ m, n, i, startX, endX: startX + n * pitch });
      i += n;
    }
    for (let r of rows) r.g.visible = false;
    for (let o of linksX) o.visible = false;
    emptyMesh(rigid);
    emptyMesh(socket);
    emptyMesh(loose);
    rowsByJoint.length = 0;
    fixtures.length = 0;
    slabs.length = 0;
    for (let k = 0; k < cols; k++) {
      let z = (k - (cols - 1) / 2) * step;
      for (let seg of plan) {
        let { m, n, i, startX, endX } = seg;
        for (let j = 0; j < n; j++) {
          let index = k * count + i + j,
            r = rows[index] || (rows[index] = axleRow(deck));
          Object.assign(r, { k, i: i + j, x: startX + (j + 0.5) * pitch, m, z });
          r.g.visible = true;
          r.pin.visible = false;
        }
        let s = add(loose);
        s.position.set((startX + endX) * 0.5, 0, z);
        for (let d of sides) {
          panel(s, steel, 0, -0.255, d * (W - 0.089), n * pitch - 0.068, 0.095, 0.125);
          if (cols === 1) {
            let width = Math.max(0.021, extension * 0.5);
            panel(s, edge, 0, -0.068, d * (W + width / 2), n * pitch - 0.012, 0.127, width);
            for (let a = (-n * pitch) / 2 + 0.278; a < (n * pitch) / 2; a += 0.593)
              panel(s, paint, a, -0.132, d * W, 0.138, 0.142, 2 * width + 0.294);
          }
        }
        packParts(s);
        slabs.push({ s, m, k, z, startX, endX });
        if (m > 0) joint(startX, z + W - 0.254, m, k, 1);
        if (kind && m === cut - 1) joint(endX, z + W - 0.254, m + 1, k, -1);
        if (k > 0)
          for (let q of [-1, 1]) {
            let x = (startX + endX) * 0.5 + q * ((n * pitch) / 2 - 0.524),
              mid = z - step / 2,
              g = add(rigid);
            for (let a of sides) {
              let z1 = step / 2 - W + 0.217;
              panel(g, steel, 0, 0.023, z1 * a, 0.393, 0.121, 0.243, 0.022);
              for (let b of sides) rod(g, alloy, 0.124 * b, 0.086, z1 * a, 0.035, 0.061, 'y', 6);
            }
            for (let b of sides) {
              let z1 = step / 2 - W + 0.208;
              hose(
                g,
                b > 0 ? 0x1b75a9 : 0xc54624,
                0.031,
                [0.067 * b, 0.113, -z1],
                [0.067 * b, 0.198, -z1 * 0.58],
                [0.067 * b, 0.198, z1 * 0.58],
                [0.067 * b, 0.113, z1],
              );
            }
            panel(g, paint, 0, -0.138, 0, 0.488, 0.228, step - 0.987);
            for (let side of sides) {
              panel(g, steel, 0, -0.064, side * (step * 0.5 - 0.683), 0.579, 0.158, 0.56);
              rod(g, orange, 0, 0.021, side * (step * 0.5 - 0.683), 0.087, 0.215, 'y', 8);
            }
            for (let j of [-1, 1]) panel(g, steel, j * 0.229, -0.091, 0, 0.055, 0.152, step - 1.13);
            packParts(g);
            fixtures.push({ g, x, mid, k, m });
          }
      }
      if (!linksX[k]) {
        let b = add(deck);
        moduleEnd(b, 0, -1);
        packParts(b);
        linksX[k] = b;
      }
    }
    if (cols > 1)
      for (let s of sides) {
        panel(rigid, paint, s * (start - 0.18), -0.131, 0, 0.392, 0.252, breadth - 0.445);
        for (let k = 0; k < cols; k++)
          rod(rigid, nickel, s * (start - 0.178), 0, (k - (cols - 1) / 2) * step, 0.097, 0.113, 'y', 8);
      }
    packParts(rigid);
    buildBeam();
    $('space').max = span ? Math.min(span - 1.841, bodyLength * 0.846) : 12;
    let lim = Math.floor(
      Math.min(
        bodyLength * 0.35,
        (kind
          ? span / 2 + (Math.min(count - split, split) * pitch) / 2
          : (Math.min(count - split, split) * pitch) / 2) - 0.1,
      ) * 100,
    );

    lim = Math.floor(lim / 5) * 5;
    $('off').min = -lim;
    $('off').max = lim;
    let ml = cols === 1 ? 60 : Math.floor(Math.min(bodyWidth * 0.4, (step * (cols + 1)) / 6 - 0.014) * 100);
    ml = Math.floor(ml / 5) * 5;
    $('lat').max = ml;
    $('lat').min = -ml;

    $('mods').replaceChildren();
    for (const [index, lines] of mods.entries()) {
      if (index) {
        const joint = document.createElement('span');
        joint.textContent = kind && index === cut ? '梁' : '＋';
        $('mods').append(joint);
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = lines + '线';
      button.dataset.pick = index;
      button.setAttribute('aria-label', '选择第 ' + (index + 1) + ' 块模块，' + lines + ' 线');
      button.onclick = () => selectModule(index);
      $('mods').append(button);
    }
    selectModule(selected);
    for (const b of addButtons) b.disabled = count + Number(b.dataset.add) > 24;
    for (const b of colButtons) pressed(b, Number(b.dataset.col) === cols);
    for (const b of kindButtons) pressed(b, Number(b.dataset.kind) === kind);
    $('mid').hidden = !kind;
    $('framing').hidden = kind !== 3;
    $('bctrl').hidden = kind !== 2;
    $('info').textContent =
      '后 → 前　每列 ' + count + ' 线 · ' + cols * mods.length + ' 个模块　最多 24 线／列';
    oldTint = fitKey = last = '';
    invalidate();
  }

  // Static cargo contribution, excluding tare. Distribute longitudinal
  // reactions over the two groups, then laterally over columns or half axles.
  function calc() {
    let xa = end + (split * pitch) / 2,
      xb = start - ((count - split) * pitch) / 2;
    cargo = unit.visible ? val('mass') * smooth((t - 0.717) / 0.144) : 0;
    frontForce = (cargo * (cargoX + val('off') / 100 - xa)) / (xb - xa);
    rearForce = cargo - frontForce;
    sums.fill(0);
    let lat = val('lat') / 100;
    for (let k = 0; k < cols; k++)
      for (let i = 0; i < count; i++) {
        let z = (k - (cols - 1) / 2) * step;
        let f = i < split ? rearForce / split : frontForce / (count - split),
          w = f * (1 / cols + (cols === 1 ? 0 : (z * lat) / ((step * step * cols * (cols * cols - 1)) / 12)));
        weights[k * count + i] = w;
        let a = i < split ? 0 : 2;
        for (let s of sides) {
          let l = z + s * 0.782;
          sums[a + (l > 0 ? 1 : 0)] += w * (cols === 1 ? 0.5 + (s * lat) / 1.564 : 0.5);
        }
      }
  }
  function color(j) {
    let f = (weights[j] * count * cols) / Math.max(0.001, cargo);
    return !cargo
      ? 0x748797
      : f > 1.13
        ? 0xc03a30
        : f > 1.04
          ? 0xb36912
          : f < 0.87
            ? 0x305f97
            : f < 0.96
              ? 0x0c839f
              : 0x087967;
  }
  function positionParts() {
    let whole = ['seq', 'reverse'].includes(action),
      u = assembly;
    let longitudinal = whole ? smooth(u / 0.37) : action === 'join' ? smooth(u / 0.64) : 1;
    let transverse = whole ? smooth((u - 0.27) / 0.33) : action === 'pair' ? smooth(u / 0.62) : 1;
    let lower = whole ? smooth((u - 0.445) / 0.215) : action === 'replace' ? smooth(u / 0.68) : 1;
    pins = whole ? smooth((u - 0.66) / 0.146) : action === 'hose' ? 1 : smooth((u - 0.68) / 0.159);
    linesOn = whole
      ? smooth((u - 0.826) / 0.174)
      : smooth((u - (action === 'hose' ? 0.05 : 0.84)) / (action === 'hose' ? 0.91 : 0.16));
    dx = (1 - longitudinal) * Math.min(3.57, 14 / mods.length);
    dz = (1 - transverse) * 2.669;
    beamRise = (1 - lower) * 4.61;
    longGap = dx * (mods.length - 1);
    sideGap = dz * (cols - 1);
    let mx = (m) => (m - (mods.length - 1) / 2) * dx,
      mz = (k) => (k - (cols - 1) / 2) * dz;
    for (let { s, k, m, z, startX, endX } of slabs) s.position.set((startX + endX) / 2 + mx(m), 0, z + mz(k));
    loose.visible = !expl;
    rigid.visible = !expl && longGap < 0.01 && sideGap < 0.01;
    for (let { g, x, mid } of fixtures) g.position.set(x, (1 - pins) * 1.12, mid);
    for (let j of rowsByJoint) {
      let { o, number, column, x, z, pin, pad, plug, tube } = j;
      o.visible = !expl && longGap < 0.13 && beamRise < 0.13;
      o.position.set(x, 0, z + mz(column));
      pin.position.y = (1 - pins) * 0.921;
      plug.position.x = -(1 - linesOn) * 0.374;
      plug.position.y = (1 - linesOn) * 0.291;
      tube.scale.x = 0.254 + 0.746 * linesOn;
      tube.position.x = -0.328 * (1 - tube.scale.x);
      tube.rotation.z = -(1 - linesOn) * 0.66;
    }
    let joint =
      rowsByJoint.find((j) => j.column === cols - 1 && j.number === Math.max(1, selected)) ||
      rowsByJoint.at(-1);
    focusX = joint ? joint.x : 0;
    focusZ = joint ? joint.o.position.z : 0;
    frameParts.position.y = hold.position.y = beamRise;
    brGroup.visible = !expl;
    for (let { b, s } of crossPieces) b.position.set((s * val('space')) / 2, 0, 0);
    for (let { shoe, s, x } of shoes) shoe.position.x = kind === 3 ? (s * val('space')) / 2 - x : 0;
  }
  // Use lower detail tyres in distant views of large assemblies.
  let simpleWheel = null;
  function wheelLOD() {
    let simple = count * cols > 14 && camera.zoom < 1.75 && !['gear', 'axle', 'apart'].includes(view);
    for (let r of rows)
      if (r.g.visible && r.coarse !== simple) {
        r.coarse = simple;
        for (let part of r.parts)
          for (let { wheel, d } of part.tires) {
            if (simple && !wheel.children[1]) {
              if (!simpleWheel) {
                simpleWheel = new rt();
                rod(simpleWheel, tyre, 0, 0, 0, 0.417, 0.212, 'z', 20);
                rod(simpleWheel, alloy, 0, 0, 0, 0.246, 0.221, 'z', 20);
                rod(simpleWheel, iron, 0, 0, 0, 0.19, 0.228, 'z', 16);
                rod(simpleWheel, nickel, 0, 0, 0, 0.111, 0.24, 'z', 12);
              }
              wheel.add(simpleWheel.clone());
            }
            wheel.children[0].visible = !simple;
            if (wheel.children[1]) wheel.children[1].visible = simple;
          }
      }
  }
  function layout() {
    positionParts();
    slope = val('bank') * rad;
    roll = slope * (1 - comp);
    deckY = baseH + val('lift') / 100;
    stageH = deckY + (kind === 2 ? -drop : kind === 3 ? -0.366 : 0);
    distance = progress * 14;
    rig.position.x = distance;
    floater.position.y = G + deckY;
    floater.rotation.x = -roll;
    let apart = opening || expl > 0.001,
      coupled = !apart && (!action || assembly === 1) && !['gear', 'body', 'dock', 'focus'].includes(view);
    raised = 5.04 * (1 - smooth(t / 0.716));
    showLoad = kind ? span >= bodyLength + 0.7 : base >= bodyLength + 0.19;
    unit.position.set(cargoX, stageH - deckY + raised, 0);
    // Temporarily hide the cargo in close-ups without unloading it on return.
    unit.visible = loaded && !apart && showLoad && view !== 'gear' && view !== 'focus';
    hook.position.y = bodyHeight + 1.19 + smooth((t - 0.855) / 0.145) * 2.12;
    hook.visible = t < 0.999;
    sling.visible = t < 0.868;
    neck.visible = tractor.visible = coupled;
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

    let tint = [ghost, hyd, cols, count, kind, split].join(),
      repaint = tint !== oldTint;
    if (repaint) {
      fade(tank, ghost);
      fade(frameParts, ghost);
      fade(hold, ghost);
      fade(rigid, ghost);
      oldTint = tint;
    }
    for (let k = 0; k < cols; k++) {
      let z0 = (k - (cols - 1) / 2) * (step + dz);
      linksX[k].position.set(end - longGap / 2, 0, z0);
      linksX[k].visible = !apart;
      for (let i = 0; i < count; i++) {
        let { g, plate, parts, pin, heatBar, x, m } = rows[k * count + i];
        g.position.set(
          x + (m - (mods.length - 1) / 2) * dx + (i - (count - 1) / 2) * 0.238 * expl,
          0,
          z0 + expl * (k - (cols - 1) / 2) * 2.03,
        );
        plate.position.y = expl * 0.845;
        heatBar.visible = heat && !apart;
        heatBar.material.color.setHex(
          hyd ? palette[(i < split ? 0 : 2) + (z0 > 0.01 ? 1 : 0)] : color(k * count + i),
        );
        if (repaint) {
          if (!rows[k * count + i].tubes) {
            let tubes = [];
            rows[k * count + i].tubes = tubes;
            for (let d of sides) {
              let o = add(g);
              tubes.push(o);
              rod(o, ink, 0, -0.408, d * 0.566, 0.049, pitch, 'x', 10);
              hose(
                o,
                ink,
                0.037,
                [-0.198, -0.408, d * 0.566],
                [-0.115, -0.496, d * 0.552],
                [0.065, -0.547, d * 0.611],
                [0.148, -0.538, d * 0.773],
              );
              rod(o, ink, 0, -0.411, d * 0.566, 0.084, 0.149, 'x', 8);
            }
          }
          rows[k * count + i].tubes.forEach((o, j) => {
            o.visible = hyd;
            o.traverse((m) => {
              if (m.isMesh)
                m.material.color.setHex(palette[(i < split ? 0 : 2) + (z0 + sides[j] * 0.782 > 0 ? 1 : 0)]);
            });
          });
          fade(plate, ghost || hyd);
          for (let { pivot, ram, arm, s, pipe } of parts) {
            let a = (i < split ? 0 : 2) + (z0 + s * 0.782 > 0 ? 1 : 0);
            pipe.traverse((o) => {
              if (o.isMesh) o.material.color.setHex(hyd ? palette[a] : tar);
            });
            ram.p.material.color.setHex(hyd ? palette[a] : orange);
            ram.q.material.color.setHex(hyd ? palette[a] : chrome);
            arm.material.color.setHex(hyd ? palette[a] : paint);
          }
        }
        for (let { pivot, a, tires, ram, arm, s, r, pipe, hub } of parts) {
          let z = s * (tyreSide + expl * 0.44),
            pos = z0 + z;
          let yaw = Math.atan(
            (Math.tan(local) * x) /
              (Math.max(Math.abs(rows[0].x), rows[count - 1].x) + pos * Math.tan(local)),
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
            wheel.rotation.z = -distance / r;
          }
        }
      }
    }

    apron.rotation.x = -slope;
    apron.visible = (progress > 0 || !!slope || anim === 'drive') && !apart && view !== 'under';
    ground.visible = !apron.visible && !apart && view !== 'under';
    ground.scale.x = (base + 19 + longGap) / 15;
    ground.scale.z = Math.max(1, (breadth + sideGap + 4) / 14);
    ground.position.x = duo ? -1 : 3;
    rig.updateMatrixWorld(true);
  }
  const world = (g, x, y, z) => vec(x, y, z).applyMatrix4(g.matrixWorld);
  function setCamera() {
    let a = canvas.clientWidth / Math.max(1, canvas.clientHeight),
      aim = (x, y, z = 0) => world(rig, x, y, z),
      l = end - (duo ? 9.44 : 0),
      r = start + 7.54;
    let p = aim((r + l) / 2, t < 0.999 ? 4.47 : 1.081),
      w = (r - l + breadth * 0.61) * 1.109,
      h = t < 0.999 ? 24 : Math.max(12.7, breadth * 1.06 + 8),
      d = vec(0.411, 0.423, 1);
    if (kind === 2 || kind === 3) d = vec(0.263, 0.343, 1);
    if (view === 'side') d = vec(0, 0, 1);
    if (view === 'under' || view === 'top') {
      d = vec(0, view === 'top' ? 1 : -1, 0.001);
      h = breadth + 5;
    }
    if (view === 'dock' || view === 'apart') {
      p = aim(0, 0);
      w = base + (mods.length - 1) * Math.min(3.57, 14 / mods.length) + 7;
      h = breadth + cols * 3 + 8;
      d = vec(0.14, 1, 0.64);
    }
    if (view === 'axle') {
      p = aim(rows[0].x, -1.16, breadth / 2 - 1.26);
      w = 6;
      h = 4.4;
      d = vec(-0.463, 0.184, 1);
    }
    if (view === 'body') {
      p = world(unit, 0, bodyHeight * 0.5, 0);
      w = bodyLength * 1.32 + 2;
      h = bodyHeight * 1.62 + 2;
      d = vec(0.48, 0.386, 1);
    }
    if (view === 'gear') {
      p = aim(focusX, -0.682, focusZ);
      w = 3.25;
      h = 2.58;
      d = vec(0.525, 0.53, 1);
    }
    if (view === 'focus') {
      p = aim(cx, 0.33 + beamRise / 2);
      w = span + breadth * 0.58 + 5;
      h = Math.max(12, breadth * 1.51);
      d = vec(0.35, 0.793, 1);
    }
    if (view === 'cab') {
      p = aim(start + 4.47, 0.04);
      w = 9.5;
      h = 7;
      d = vec(1, 0.364, 0.89);
    }
    if (view === 'tow') {
      p = aim(end - 1.87, -0.67);
      w = 9.8;
      h = 5.8;
      d = vec(0.17, 0.472, 1);
    }
    if (view === 'level') {
      p = aim(0, 0.48);
      w = breadth + 6;
      h = 12;
      d = vec(-1, 0.04, 0.007);
    }
    let key = [view, duo, count, cols, t < 0.998].join(),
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
      label(w * i, Math.max(61, Math.min(h - 58, h * j)), text);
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
    if (tags && view === 'tow') tagAt(bar, 0, 0, 0, '刚性推杆', 0.38, 0.27);
    if (['top', 'under'].includes(view) && (val('steer') || anim === 'steer')) {
      for (let r of rows)
        if (r.g.visible)
          for (let o of r.parts) {
            let a = point(world(o.pivot, -0.36, -0.44, 0)),
              b = point(world(o.pivot, 0.42, -0.44, 0));
            line(a, b, '#fff', 4);
            line(a, b, '#be273b', 2.4);
            for (let d of [-1, 1]) line(b, point(world(o.pivot, 0.213, -0.44, d * 0.145)), '#be273b', 2);
          }
    }
    if (view === 'level') {
      line([w * 0.12, h * 0.61], [w * 0.88, h * 0.61]);
      label(w * 0.5, Math.min(h - 61, h * 0.77), '横坡 ' + deg(slope) + '  /  台面 ' + deg(roll));
    }

    if (tags && view === 'gear') {
      tagAt(floater, focusX, 0.106 + (1 - pins) * 0.921, focusZ, '连接锁销', 0.246, 0.246);
      tagAt(floater, focusX + 0.33, 0.288, focusZ + 0.217, '液压快换接头', 0.737, 0.266);
      tagAt(floater, focusX - 0.26, -0.113, focusZ + 0.137, '连接耳板', 0.28, 0.761);
    }
    if (tags && view === 'focus' && kind) {
      tagAt(frameParts, span / 2 - 0.367, 0, breadth / 2 - 0.182, '端部连接座', 0.783, 0.288);
      tagAt(
        hold,
        kind === 3 ? val('space') / 2 : 0,
        stageH - deckY,
        0,
        kind === 3 ? '可调横梁' : types[kind],
        0.32,
        0.759,
      );
    }
    if (tags && view === 'body') {
      tagAt(unit, 0, bodyHeight * 0.78, 0, cargoName, 0.3, 0.217);
      tagAt(unit, bodyLength * 0.17, 0.209, bodyWidth * 0.27, '底部支承', 0.733, 0.748);
    }
    if ((cg || heat) && unit.visible) {
      let [x, y] = point(world(unit, val('off') / 100, bodyHeight * 0.42, val('lat') / 100));
      line([x - 12, y], [x + 12, y]);
      line([x, y - 12], [x, y + 12]);
      label(x, y - 24, '重心');
    }
    if (dims && ['side', 'all', 'dock', 'top'].includes(view)) {
      let a = point(world(floater, end - longGap / 2, 0, 0))[0],
        b = point(world(floater, start + longGap / 2, 0, 0))[0],
        y = Math.min(0.81 * h, h - 62);
      line([a, y], [b, y]);
      for (let x of [a, b]) line([x, y - 6], [x, y + 6]);
      label((a + b) * 0.5, y, (longGap ? '分离跨度 ' : '挂板长 ') + fmt(base + longGap));
    }
    svg.innerHTML = out;
  }

  // The controls can be off screen while the 3D view remains sticky.
  // Only regenerate the load grid when its numeric values change.
  let gridKey;
  function updateLoads() {
    const key = [heat, hyd, cols, count, ...weights.slice(0, count * cols), ...sums].join();
    if (gridKey === key) return;
    gridKey = key;
    $('matrix').hidden = !hyd;
    $('hm').hidden = !heat;
    if (heat) {
      const chart = $('chart');
      chart.replaceChildren();
      const size = Math.ceil(count / Math.ceil(count / 6));
      chart.style.gridTemplateColumns = 'repeat(' + size + ',minmax(0,1fr))';
      for (let j = 0; j < count * cols; j++) {
        const cell = document.createElement('div'),
          label = document.createElement('small');
        label.textContent = String.fromCharCode(65 + Math.floor(j / count)) + ((j % count) + 1);
        if (j % count === 0) cell.style.gridColumnStart = 1;
        cell.style.backgroundColor = '#' + color(j).toString(16).padStart(6, '0');
        cell.append(label, weights[j].toFixed(1));
        chart.append(cell);
      }
    }
    if (hyd) {
      $('matrix').replaceChildren();
      sums.forEach((weight, i) => {
        const cell = document.createElement('span');
        cell.style.backgroundColor = '#' + palette[i].toString(16).padStart(6, '0');
        cell.textContent = ['左后', '右后', '左前', '右前'][i] + ' ' + weight.toFixed(1) + ' t';
        $('matrix').append(cell);
      });
    }
  }
  function sync() {
    let n = count * cols;
    txt('lengthM', base.toFixed(2) + ' × ' + breadth.toFixed(2));
    txt('deckH', fmt(stageH));
    txt('heightM', 2 * n + ' ／ ' + 8 * n);
    txt('stat', cols + ' 列 × ' + count + ' 线 · ' + n * 8 + ' 胎');
    txt('widthM', fmt(breadth));
    txt('spanM', fmt(span));
    txt('spaceM', fmt(val('space')));
    txt('kind', types[kind]);
    txt(
      'stage',
      assembly === 1
        ? '已拼装'
        : assembly === 0 && reversed
          ? '已拆解'
          : (longGap > 0.018
              ? '纵向模块'
              : sideGap > 0.017
                ? '横向并板'
                : beamRise > 0.01
                  ? '中间梁'
                  : pins < 1
                    ? '锁销'
                    : '油管') +
            ' ' +
            Math.round(assembly * 100) +
            '%',
    );
    txt(
      'hint',
      !showLoad
        ? (kind ? '请加长承载段' : '请增加纵向模块') + '，当前空间不足，已隐藏货物。'
        : kind === 3
          ? '双侧纵梁支承横梁，滑动调节两个支点。'
          : kind === 2
            ? '调整下沉量可改变货顶离地高度。'
            : kind
              ? '可切换凹心货台或开放框架。'
              : '选择中间梁后，前后模块将分开。',
    );
    txt(
      'phase',
      !unit.visible ? '空车' : t < 0.716 ? '下放' : t < 0.86 ? '转移载荷' : t < 0.998 ? '吊具撤离' : '已落座',
    );
    txt('angleM', deg(turnMax));
    txt('stM', val('steer') + '°');
    txt('bankM', '侧倾 ' + deg(roll));
    txt('bankR', deg(slope));
    txt('liftR', fmt(deckY));
    txt('gapR', fmt(drop));
    txt('massM', val('mass') + ' t');
    txt('offM', fmt(val('off') / 100));
    txt('latM', fmt(val('lat') / 100));
    txt('total', cargo.toFixed(1) + ' t');
    txt(
      'explain',
      duo ? '前车牵引 · 后车通过推杆助推。转向可单独演示。' : '行驶采用直线路径，可用底盘视角观察联动转向。',
    );
    txt(
      'reaction',
      '前组 ' +
        frontForce.toFixed(1) +
        ' t　后组 ' +
        rearForce.toFixed(1) +
        ' t。蓝色低于均值，绿色接近均值（±4%），橙红色高于均值。',
    );
    updateLoads();
    $('legend').hidden = false;
    $('build').value = assembly * 1000;
    $('hook').value = t * 1000;
    $('travel').value = progress * 1000;
    for (let [id, a, name] of [
      ['go', 'drive', '行驶演示'],
      ['hoisting', 'lift', '吊装演示'],
      ['turn', 'steer', '联动转向'],
    ])
      txt(id, anim === a ? '暂停' : name);
    txt('pause', !action || anim === 'build' ? '暂停' : assembly === 1 ? '反向拆解' : '继续');
    $('pause').disabled = !action;
    txt(
      'legend',
      view === 'gear'
        ? '接头特写　/　' + Math.round(linesOn * 100) + '%'
        : hyd
          ? '液压分组 · 四区示意'
          : unit.visible
            ? cargoName + '　' + val('mass') + ' t  /  ' + $('phase').textContent
            : cols + ' 列 × ' + count + ' 线 · 空载',
    );
    txt(
      'note',
      view === 'apart'
        ? '分解间距仅用于展示装配关系'
        : view === 'gear'
          ? '锁销固定后，三路快换接头随管束对接。'
          : view === 'level'
            ? '红线为水平参考线'
            : view === 'tow'
              ? '后推牵引车与挂板尾梁之间的刚性推杆'
              : view === 'under'
                ? '红色箭头显示转向角'
                : action
                  ? '拖动进度条查看装配细节 · 点击落座恢复装载'
                  : hyd
                    ? '四区配色对应左后、右后、左前、右前'
                    : !showLoad
                      ? $('hint').textContent
                      : (duo ? '前拉后推　·　' : '') +
                        types[kind] +
                        (unit.visible ? '　·　货顶 ' + fmt(stageH + bodyHeight + raised) : ''),
    );

    for (const id of actions) pressed($(id), id === action);
    for (const [id, on] of Object.entries({
      double: duo,
      level,
      heat,
      cg,
      dims,
      tags,
      clear: ghost,
      circuits: hyd,
      apart: opening,
      empty: !unit.visible,
      seat: unit.visible && t === 1,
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
      progress = clamp(progress + dt / 10);
      if (progress === 1) anim = '';
    }
    if (anim === 'steer') {
      cycle = clamp(cycle + dt / 8);
      $('steer').value = Math.round(24 * sin(cycle * TAU));
      if (cycle === 1) anim = '';
    }
    comp = still ? Number(level) : clamp(comp + (level ? 1 : -1) * dt * 0.65);
    expl = still ? Number(opening) : clamp(expl + (opening ? 1 : -1) * dt * 0.87);

    if (anim === 'build') {
      assembly = clamp(
        assembly + ((reversed ? -1 : 1) * dt) / (['seq', 'reverse'].includes(action) ? 9 : 5.5),
      );
      if (assembly === (reversed ? 0 : 1)) anim = '';
    }
    let stamp = [
      view,
      anim,
      action,
      assembly,
      opening,
      expl,
      t,
      progress,
      loaded,
      count,
      cols,
      kind,
      level,
      comp,
      duo,
      heat,
      hyd,
      ghost,
      tags,
      cg,
      dims,
      night,
      ...['lift', 'gap', 'space', 'steer', 'bank', 'mass', 'lat', 'off'].map(val),
    ].join();
    if (stamp !== last || !fitKey) {
      last = stamp;
      layout();
      setCamera();
      sync();
      renderer.shadowMap.needsUpdate = true;
    }
    wheelLOD();
    renderer.render(scene, camera);
    annotate();
    if (anim || comp !== +level || expl !== +opening) invalidate();
  }

  const actions = ['seq', 'join', 'pair', 'hose', 'reverse', 'replace'];
  function startMotion(a) {
    anim = a;
    invalidate();
  }
  function restore() {
    anim = action = '';
    opening = false;
    expl = progress = cycle = 0;
    assembly = t = 1;
    loaded = true;
    reversed = false;
    $('steer').value = 0;
  }
  function clean() {
    restore();
    level = hyd = heat = ghost = false;
    comp = 0;
    $('bank').value = 0;
  }
  function configure() {
    clean();
    selected = Math.min(selected, mods.length - 1);
    rebuild();
    selectView('all');
  }
  function ensurePair() {
    if (mods.length === 1) {
      mods.push(mods[0]);
      selected = 1;
      rebuild();
    }
  }
  function prepareAssembly(id) {
    if (id !== 'pair') ensurePair();
    if (id === 'pair' && cols === 1) {
      cols = 2;
      rebuild();
    }
    clean();
    action = id;
    reversed = id === 'reverse';
    assembly = reversed ? 1 : 0;
    loaded = false;
  }
  function build(id) {
    prepareAssembly(id);
    selectView(id === 'hose' ? 'gear' : id === 'replace' ? 'focus' : 'dock');
    startMotion('build');
  }
  function changeView(next) {
    if (opening && next !== 'apart') restore();
    if (
      action &&
      next !== 'dock' &&
      !(next === 'focus' && action === 'replace') &&
      !(next === 'gear' && action === 'hose')
    )
      restore();
    if (next === 'gear') {
      ensurePair();
      if (!action) restore();
    }
    if (next === 'tow') {
      restore();
      duo = true;
    }
    if (next === 'body') {
      fitLoad();
      restore();
    }
    if (next === 'apart') {
      clean();
      opening = true;
      loaded = false;
    }
    if (next === 'dock' && !action) {
      prepareAssembly('seq');
      assembly = 0.13;
    }
    if (next === 'focus' && !action) {
      restore();
      if (!kind) {
        ensurePair();
        kind = 1;
        $('span').value = Math.max(val('span'), Math.ceil(bodyLength + 1.5));
        rebuild();
      }
    }
    if (next === 'level' && view !== 'level' && !val('bank')) $('bank').value = 1.9;
    view = next;
    fitKey = '';
  }
  for (const id of actions) $(id).onclick = () => build(id);
  $('build').oninput = () => {
    let s = val('build') / 1000;
    if (!action) build('seq');
    anim = '';
    assembly = s;
    invalidate();
  };
  $('pause').onclick = () => {
    if (anim === 'build') {
      startMotion('');
      return;
    }
    if (!action) {
      build('seq');
      return;
    }
    if (assembly === 0) reversed = false;
    if (assembly === 1) reversed = true;
    startMotion('build');
  };
  for (let b of addButtons)
    b.onclick = () => {
      if (count + +b.dataset.add <= 24) {
        mods.splice(++selected, 0, +b.dataset.add);
        configure();
      }
    };
  for (let b of colButtons)
    b.onclick = () => {
      cols = +b.dataset.col;
      configure();
    };
  for (let b of kindButtons)
    b.onclick = () => {
      let before = kind;
      kind = +b.dataset.kind;
      if (kind) {
        ensurePair();
        $('span').value = Math.max(val('span'), Math.ceil(bodyLength + 1.5));
      }
      configure();
      if (kind && kind !== before) build('replace');
    };
  for (let [id, sgn] of [
    ['left', -1],
    ['right', 1],
  ])
    $(id).onclick = () => {
      let n = selected + sgn;
      if (n < 0 || n >= mods.length) return;
      [mods[selected], mods[n]] = [mods[n], mods[selected]];
      selected = n;
      configure();
    };
  $('remove').onclick = () => {
    if (mods.length <= 1) return;
    mods.splice(selected, 1);
    if (mods.length < 2) kind = 0;
    configure();
  };

  for (const id of ['span', 'width', 'gap'])
    $(id).oninput = () => {
      if (action || opening || ['gear', 'dock', 'body'].includes(view)) {
        restore();
        selectView('all');
      }
      rebuild();
    };
  $('space').oninput = () => {
    if (view !== 'focus' || action) {
      restore();
      selectView('focus');
    }
    invalidate();
  };
  $('focus').onclick = () => {
    restore();
    selectView('focus');
  };
  $('circuits').onclick = () => {
    const on = !hyd;
    restore();
    hyd = on;
    heat = false;
    selectView(on ? 'under' : 'all');
  };
  $('apart').onclick = () => selectView(opening ? 'all' : 'apart');
  $('clear').onclick = () => {
    ghost = !ghost;
    invalidate();
  };
  $('double').onclick = () => {
    duo = !duo;
    restore();
    selectView('all');
  };
  $('hitch').onclick = () => selectView('tow');
  $('go').onclick = () => {
    if (anim === 'drive') {
      startMotion('');
      return;
    }
    const position = progress;
    clean();
    progress = position >= 1 ? 0 : position;
    selectView('all');
    startMotion('drive');
  };
  $('travel').oninput = () => {
    const position = val('travel') / 1000;
    if (!progress || view !== 'all') {
      clean();
      selectView('all');
    }
    anim = '';
    progress = position;
    invalidate();
  };
  $('home').onclick = () => {
    clean();
    selectView('all');
  };
  $('turn').onclick = () => {
    if (anim === 'steer') {
      startMotion('');
      return;
    }
    const resume = cycle < 1 ? cycle : 0;
    clean();
    cycle = resume;
    selectView('under');
    startMotion('steer');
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
    invalidate();
  };
  function fitLoad() {
    if (kind ? span >= bodyLength + 0.7 : base >= bodyLength + 0.19) return;
    if (kind) $('span').value = Math.ceil(bodyLength + 1);
    else while (mods.reduce((a, b) => a + b, 0) * pitch < bodyLength + 0.2) mods.push(2);
    rebuild();
  }

  function seat() {
    fitLoad();
    restore();
    selectView('all');
  }
  $('hook').oninput = () => {
    const position = val('hook') / 1000;
    seat();
    t = position;
  };
  $('hoisting').onclick = () => {
    if (anim === 'lift') {
      startMotion('');
      return;
    }
    const old = t;
    seat();
    t = old === 1 ? 0 : old;
    startMotion('lift');
  };
  $('empty').onclick = () => {
    restore();
    loaded = false;
    selectView('all');
  };
  $('seat').onclick = seat;
  $('level').onclick = () => {
    restore();
    if (!val('bank')) $('bank').value = 1.9;
    level = !level;
    selectView('level');
  };
  $('bank').oninput = () => {
    const bank = val('bank');
    if (view !== 'level' && view !== 'axle') {
      restore();
      selectView('level');
    }
    $('bank').value = bank;
    invalidate();
  };
  $('lift').oninput = () => {
    if (view === 'body' || opening) {
      restore();
      selectView('all');
    }
    invalidate();
  };
  $('susp').onclick = () => {
    restore();
    selectView('axle');
  };
  $('heat').onclick = () => {
    heat = !heat;
    if (heat) {
      hyd = false;
      if (!loaded || view === 'body' || action) restore();
      selectView('side');
    }
    invalidate();
  };
  $('mass').oninput =
    $('off').oninput =
    $('lat').oninput =
      () => {
        if (!loaded) restore();
        if (!heat && !hyd) {
          heat = true;
          selectView('side');
        }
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
  $('cg').onclick = () => {
    cg = !cg;
    invalidate();
  };
  function reset() {
    clean();
    selected = 0;
    cols = Number(config.columns);
    mods = config.modules.split(',').map(Number);
    kind = Number(config.middle);
    duo = tow;
    cg = false;
    dims = tags = true;
    $('space').max = 12;
    for (const id of ['space', 'span', 'gap', 'width', 'mass', 'off', 'lift', 'lat'])
      $(id).value = $(id).defaultValue;
    rebuild();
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
