// Wind turbine nacelle geometry and kinematics adapted from the supplied N01, N02 and N03 models.
export function mount(canvas, { engine: kit, chassis, software, still, selectView }) {
  const {
    Be,
    L,
    _u,
    alloy,
    chrome,
    coachwork,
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
  const nodes = new Map();
  const by = (id) => {
    if (!nodes.has(id)) nodes.set(id, host.querySelector('#nac-' + id));
    return nodes.get(id);
  };
  const engine = _u(canvas, { frustumSize: 8, pixelRatioCap: software ? 1 : 1.8, software, still }),
    { scene, root, camera, renderer, controls } = engine;
  let invalidate = () => {};
  const {
    add,
    black,
    bolt,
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
  const N = ['heavy', 'recessed', 'modular'].indexOf(host.dataset.nacelle);
  const low = N === 1,
    mod = N === 2,
    G = -1.95,
    W = mod ? 1.82 : 1.695,
    lines = mod ? 10 : 6,
    A = low ? 0.53 : 3.88,
    R = low ? -17.82 : mod ? -10.48 : -9.84,
    B = low ? -11.66 : R,
    X0 = (A + B) / 2,
    def = [1.1, 0.45, 1.2][N],
    rad = Math.PI / 180,
    TAU = 2 * Math.PI,
    paint = [0x244f79, 0x096977, 0x264778][N],
    gold = 0xe9a129,
    orange = 0xee9a14,
    shade = 0x344252,
    timberMap = plankMap();
  const vec = (x, y, z) => new L(x, y, z),
    cos = Math.cos,
    sin = Math.sin,
    rig = add(),
    roadG = add(),
    floater = add(rig),
    springs = [],
    axleXs = [],
    frameTop = add(floater);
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

  function makeAxles() {
    for (let k = 0; k < lines; k++) {
      let x = low ? (k < 4 ? R + 0.799 + 1.287 * k : 1.821 + (k - 4) * 1.287) : R + 0.811 + 1.29 * k;
      axleXs.push(x);
      for (let s of sides) {
        let a = add(rig);
        a.position.set(x, -1.527, s * 0.828);
        for (let d of [-0.555, -0.319, 0.319, 0.555]) {
          let wheel = mr(x, s * (0.828 + d));
          wheel.position.set(0, 0, s * d);
          wheel.children[0].scale.z = 0.302;
          a.add(wheel);
        }
        rod(a, iron, 0, 0, 0, 0.106, 1.224);
        panel(a, paint, 0.103, 0.178, 0, 0.523, 0.218, 0.26, 0.052);
        rod(a, alloy, 0, 0.343, 0, 0.158, 0.232, 'y');
        rod(a, gun, 0, 0.497, 0, 0.226, 0.128, 'y');

        for (let d of [-1, 1]) {
          rod(a, gun, 0, 0.006, d * 0.184, 0.173, 0.139);
          hexBolt(a, 0.109, 0.177, d * 0.151, 0.047, d);
        }
        packParts(a);
        suspension(a, k, x, s);
      }
    }
  }
  const $ = by,
    clamp = (x) => Math.max(0, Math.min(1, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    fmt = (x) => x.toFixed(2) + ' m',
    degrees = (x) => (x / rad).toFixed(1) + '°',
    ink = 0x263947,
    sea = 0x116f79,
    teal = 0x178791,
    warm = 0xea9d15,
    carrier = add(floater),
    hoist = add(carrier),
    housing = add(carrier),
    inside = add(carrier),
    skid = add(carrier),
    front = add(inside),
    box = add(inside),
    generator = add(inside),
    cool = add(inside),
    yawPart = add(inside),
    outerShell = add(housing),
    cover = add(housing),
    mainSpin = add(front),
    driveGear = add(box),
    middleGear = add(box),
    fastGear = add(box),
    shaftOut = add(generator),
    fan = add(cool),
    marker = add(carrier),
    ropes = [],
    swatches = [];
  let view = 'all',
    style = 'normal',
    lifting = 1,
    lift = def,
    loaded = true,
    road = false,
    duo = mod,
    move = '',
    autoLevel = false,
    progress = 0,
    grade = 0,
    bank = 0,
    comp = 0,
    trans = false,
    rot = 0,
    expl = 0,
    axSep = false,
    chart = false,
    showCG = false,
    tags = true,
    dims = true,
    night = false,
    last = '',
    fitKey = '',
    at = 0,
    top = 0,
    liftBy = 0,
    showLift = false,
    snapshot = '';
  const values = { len: 10.4, width: 3.78, height: 3.76, mass: mod ? 105 : low ? 64 : 76, cg: 0 };
  const NORM = 10.4,
    bodyY = 3.76;
  const steel = 0x49617a;
  rig.add(tractor);
  platform(frameTop, low ? B : R, A, W);
  for (let s of sides) {
    panel(frameTop, paint, X0, -0.166, s * 0.789, A - B, 0.196, 0.243);
    for (let x = B + 0.48; x < A - 0.12; x += 0.61) {
      panel(frameTop, gun, x, -0.137, s * 1.046, 0.127, 0.152, 1.155);
      panel(frameTop, alloy, x, -0.025, s * 1.374, 0.194, 0.053, 0.208);
    }
    if (low) {
      for (let [x, k] of [
        [B, -1],
        [A, 1],
      ]) {
        let z = s * 1.299;
        cutPlate(frameTop, paint, z, 0.224, [
          [x, -0.18],
          [x + 0.066 * k, 0.096],
          [x + 0.766 * k, 0.812],
          [x + 1.136 * k, 0.812],
          [x + 0.449 * k, -0.125],
        ]);
        flange(frameTop, steelBlue, z, 0.365, [x + 0.011 * k, 0.047], [x + 0.814 * k, 0.814], 0.062);
        for (let u = 0; u < 5; u++)
          hexBolt(frameTop, x + k * (0.204 + 0.132 * u), 0.039 + 0.127 * u, z + s * 0.132, 0.037);
        beamLink(
          frameTop,
          orange,
          [x + 0.327 * k, -0.038, z + s * 0.14],
          [x + 0.989 * k, 0.595, z + s * 0.14],
          0.052,
        );
      }
    }
  }
  if (low) {
    let a = add(frameTop),
      b = add(frameTop);
    platform(a, R, B - 0.773, W);
    platform(b, A + 0.775, 4.108, W);
    a.position.y = b.position.y = 0.814;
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
  neck.position.y = low ? 0.814 : 0;
  for (let s of sides) {
    panel(frameTop, gun, R - 0.037, (low ? 0.814 : 0) - 0.372, s * 1.113, 0.142, 0.196, 0.846, 0.029);
    for (let j = 0; j < 3; j++)
      panel(
        frameTop,
        [signal, lacquer, led][j],
        R - 0.121,
        (low ? 0.814 : 0) - 0.365,
        s * (0.87 + j * 0.237),
        0.023,
        0.123,
        0.199,
        0.012,
      );
    panel(frameTop, iron, R + 0.037, (low ? 0.814 : 0) - 0.383, s * 0.76, 0.124, 0.589, 0.112);
  }
  panel(frameTop, alloy, R - 0.031, (low ? 0.814 : 0) - 0.66, 0, 0.155, 0.118, 2 * W - 0.193);
  if (mod)
    for (let k = 0; k < 2; k++) {
      let x = R + (k ? 7.904 : 3.952);
      for (let s of sides) {
        panel(frameTop, gun, x, -0.115, s * 1.821, 0.242, 0.25, 0.066);
        for (let j of [-1, 1]) hexBolt(frameTop, x + j * 0.065, -0.113, s * 1.867, 0.034);
      }
    }
  function suspension(g, i, x, s) {
    let c = rod(rig, warm, 0, 0, 0, 0.104, 1, 'y'),
      ram = rod(rig, chrome, 0, 0, 0, 0.071, 1, 'y');
    panel(floater, paint, x, (low ? 0.814 : 0) - 0.227, s * 0.839, 0.822, 0.143, 0.389);
    rod(g, gun, 0.239, 0.163, 0, 0.091, 0.297);
    springs.push({ c, ram, g, s, i, x });
  }
  makeAxles();
  for (let i = 0; i < lines; i++) {
    let m = panel(floater, teal, axleXs[i], (low ? 0.814 : 0) - 0.031, 0, 0.747, 0.121, 2 * W + 0.163, 0.026);
    m.visible = false;
    swatches.push(m);
  }
  const push = mod ? tractor.clone() : add(),
    pushLink = add();
  if (mod) {
    const pushPlate = add(push);
    root.add(push);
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
  const wheels = [];
  for (let p of [push, rig])
    p.traverse((o) => {
      if (o.name === 'wheelAssembly') wheels.push(o);
    });
  const livery = [0x245c88, 0x008d85, 0xbe3330][N],
    offWhite = 0xd0dce3;
  coachwork(outerShell, offWhite, [
    [0.45, -4.258, 4.592, 1.458, 0.293],
    [0.634, -4.446, 4.879, 1.721, 0.328],
    [0.942, -4.471, 5.066, 1.79, 0.425],
    [2.849, -4.471, 5.169, 1.79, 0.416],
    [3.119, -4.338, 5.124, 1.71, 0.428],
    [3.337, -4.033, 4.787, 1.449, 0.502],
    [3.408, -3.82, 4.61, 1.274, 0.562],
  ]);
  coachwork(outerShell, livery, [
    [0.69, -4.47, 4.94, 1.746, 0.327],
    [0.964, -4.493, 5.078, 1.807, 0.417],
    [1.024, -4.49, 5.089, 1.804, 0.414],
  ]);
  for (let s of sides) {
    for (let k = 0; k < 7; k++) {
      let x = -3.692 + 1.291 * k;
      panel(cover, 0x899aa9, x, 1.971, s * 1.793, 0.014, 1.881, 0.014);
      for (let y of [1.137, 2.733]) bolt(cover, x, y, s * 1.81, 0.021);
    }
    panel(cover, livery, -2.548, 2.459, s * 1.804, 2.87, 0.204, 0.026);
    for (let j = 0; j < 3; j++)
      panel(cover, offWhite, -1.277 - 0.176 * j, 2.459, s * 1.822, 0.063, 0.27, 0.013).rotation.z = -0.38;
    panel(cover, 0x8093a4, 3.551, 2.171, s * 1.811, 1.799, 0.988, 0.067, 0.031);
    panel(cover, ink, 3.551, 2.171, s * 1.855, 1.641, 0.856, 0.023);
    for (let k = 0; k < 11; k++) panel(cover, 0x637481, 3.551, 1.79 + k * 0.076, s * 1.876, 1.618, 0.038, 0.025);
    panel(cover, 0x909da9, 1.38, 1.884, s * 1.806, 0.928, 1.619, 0.03, 0.013);
    panel(cover, 0xd2dee7, 1.38, 1.884, s * 1.835, 0.865, 1.544, 0.034, 0.015);
    panel(cover, shade, 1.098, 1.907, s * 1.862, 0.141, 0.048, 0.042);
    for (let x of [-2.727, 2.748]) {
      panel(skid, steel, x, 0.181, s * 1.143, 0.621, 0.223, 0.49);
      panel(skid, yelC(), x, 0.107, s * 1.433, 0.759, 0.139, 0.271);
      for (let k = -1; k < 2; k++) rod(skid, chrome, x + k * 0.231, 0.201, s * 1.446, 0.043, 0.067, 'y', 6);
      panel(cover, gun, x, 3.444, s * 1.053, 0.317, 0.111, 0.281, 0.025);
      let loop = turning(
        cover,
        orange,
        [
          [0.066, -0.048],
          [0.124, -0.048],
          [0.124, 0.048],
          [0.066, 0.048],
          [0.066, -0.048],
        ],
        0,
        TAU,
        28,
      );
      loop.position.set(x, 3.532, s * 1.053);
    }
  }
  function yelC() {
    return warm;
  }
  for (let x of [-2.727, 2.748]) {
    panel(skid, ink, x, 0.084, 0, 0.477, 0.168, 3.2);
    panel(skid, marine, x, 0.257, 0, 0.302, 0.187, 2.994);
    for (let z of [-1, 1]) panel(skid, gun, x, 0.381, z, 0.456, 0.167, 0.53);
  }
  for (let z of [-0.936, 0.936]) panel(skid, paint, 0, 0.372, z, 7.066, 0.167, 0.221);
  for (let j = 0; j < 4; j++) {
    let x = -2.705 + j * 1.716;
    panel(cover, 0xaabcc9, x, 3.428, 0, 1.591, 0.055, 1.641, 0.026);
    for (let k of [-1, 1]) panel(cover, alloy, x, 3.475, k * 0.706, 1.449, 0.051, 0.066);
  }
  panel(cover, ink, 3.616, 3.484, 0, 1.397, 0.137, 2.139, 0.059);
  for (let i = 0; i < 17; i++) panel(cover, alloy, 3.012 + i * 0.076, 3.568, 0, 0.038, 0.041, 2.06);
  rod(cover, iron, 4.544, 3.471, 0, 0.09, 0.199, 'y');
  rod(cover, signal, 4.544, 3.659, 0, 0.078, 0.202, 'y');
  for (let s of sides) rod(cover, gun, 5.122, 1.303, s * 0.876, 0.086, 0.17, 'x');
  const axisY = 2.257,
    lower = 1.177;
  function bolts(g, x, y, z, r, count = 24, material = chrome) {
    for (let i = 0; i < count; i++) {
      let a = (i * TAU) / count;
      rod(g, material, x, y + r * cos(a), z + r * sin(a), 0.031, 0.065, 'x', 6);
    }
  }
  mainSpin.position.y = axisY;
  rod(mainSpin, 0x768891, -3.18, 0, 0, 0.292, 3.776, 'x', 64);
  for (let [x, r, w, col] of [
    [-5.068, 1.038, 0.245, gun],
    [-4.92, 0.913, 0.204, alloy],
    [-4.719, 0.593, 0.31, iron],
    [-4.12, 0.387, 0.19, orange],
    [-2.792, 0.344, 0.099, chrome],
    [-1.673, 0.419, 0.12, orange],
  ]) {
    rod(mainSpin, col, x, 0, 0, r, w, 'x', 64);
  }
  ring(mainSpin, chrome, -5.186, 1.046, 0.1, 0.048);
  bolts(mainSpin, -5.212, 0, 0, 0.831, 36, nickel);
  rod(mainSpin, shade, -5.207, 0, 0, 0.54, 0.061, 'x', 64);
  rod(mainSpin, black, -5.245, 0, 0, 0.328, 0.026, 'x', 56);
  panel(mainSpin, orange, -5.239, 0.64, 0, 0.026, 0.178, 0.073);
  for (let x of [-3.689, -2.115]) {
    panel(front, sea, x, 1.28, 0, 0.49, 1.052, 1.027, 0.07);
    panel(front, gun, x, 0.833, 0, 0.86, 0.113, 1.728);
    for (let z of [-0.69, 0.69]) rod(front, chrome, x, 0.941, z, 0.078, 0.126, 'y', 6);
    for (let d of [-1, 1]) {
      let a = ring(front, sea, x + d * 0.146, 0.757, 0.265, 0.231);
      a.position.y = axisY;
      let b = ring(front, chrome, x + d * 0.267, 0.535, 0.156, 0.074);
      b.position.y = axisY;
      bolts(front, x + d * 0.266, axisY, 0, 0.668, 18);
    }
  }
  for (let s of sides) {
    panel(yawPart, shade, -0.266, 0.594, s * 0.806, 7.768, 0.256, 0.379);
    for (let x of [-3.3, -2.3, -1.3, -0.3, 0.7, 1.7, 2.7])
      panel(yawPart, iron, x, 0.681, s * 0.352, 0.19, 0.188, 0.744);
  }
  for (let j = 0; j < 3; j++)
    rod(yawPart, [steel, alloy, gun][j], -0.284, 0.431 + j * 0.082, 0, 1.366 - j * 0.073, 0.112, 'y', 72);
  for (let k = 0; k < 54; k++) {
    let a = (k * TAU) / 54;
    panel(yawPart, nickel, -0.284 + 1.337 * cos(a), 0.506, 1.337 * sin(a), 0.144, 0.137, 0.079).rotation.y = -a;
  }
  driveGear.position.y = axisY;
  middleGear.position.y = lower;
  fastGear.position.y = axisY;
  function gear(g, x, n, color, offset) {
    const r = n * 0.0225;
    let body = add(g);
    body.rotation.x = offset;
    ring(body, color, x, r - 0.021, r * 0.256, 0.269);
    rod(body, gun, x, 0, 0, r * 0.343, 0.337, 'x', 48);
    for (let i = 0; i < 6; i++) radial(body, color, x, 0, 0, (i * TAU) / 6, r * 0.235, r * 0.787, 0.089, 0.175);
    for (let i = 0; i < n; i++) radial(body, color, x, 0, 0, (i * TAU) / n, r - 0.039, r + 0.038, 0.064, 0.236);
    bolts(body, x + 0.145, 0, 0, r * 0.861, Math.max(6, n / 2), gun);
    panel(body, 0xb42621, x + 0.152, r * 0.784, 0, 0.021, r * 0.179, 0.044);
    packParts(body);
  }
  gear(driveGear, -1.072, 32, 0xe5a12c, 0);
  gear(middleGear, -1.072, 16, nickel, Math.PI / 16);
  gear(middleGear, -0.29, 32, 0x238c99, 0);
  gear(fastGear, -0.29, 16, orange, Math.PI / 16);
  rod(driveGear, chrome, -1.317, 0, 0, 0.175, 0.66, 'x');
  rod(middleGear, alloy, -0.674, 0, 0, 0.111, 1.437, 'x');
  rod(fastGear, chrome, 0.149, 0, 0, 0.126, 1.217, 'x');
  for (let x of [-1.454, 0.123]) {
    for (let s of sides) panel(box, shade, x, 1.875, s * 0.868, 0.107, 2.142, 0.106);
    panel(box, sea, x, 0.839, 0, 0.255, 0.222, 2.049);
  }
  for (let s of sides) panel(box, gun, -0.651, 2.955, s * 0.87, 1.791, 0.102, 0.097);
  shaftOut.position.y = axisY;
  rod(shaftOut, chrome, 1.97, 0, 0, 0.127, 2.867, 'x');
  for (let [x, r, w, col] of [
    [0.766, 0.412, 0.201, gun],
    [0.977, 0.652, 0.075, alloy],
    [1.156, 0.296, 0.205, orange],
    [1.473, 0.379, 0.143, gun],
    [2.668, 0.483, 1.978, 0xb27840],
    [3.685, 0.42, 0.163, alloy],
  ])
    rod(shaftOut, col, x, 0, 0, r, w, 'x', 40);
  bolts(shaftOut, 0.653, 0, 0, 0.313, 12);
  for (let j = 0; j < 8; j++) radial(shaftOut, chrome, 1.021, 0, 0, (j * TAU) / 8, 0.409, 0.589, 0.036, 0.016);
  panel(generator, red, 0.977, axisY + 0.531, 0, 0.258, 0.286, 0.479, 0.046);
  for (let s of sides) {
    panel(generator, gun, 2.711, 1.047, s * 0.555, 2.291, 0.209, 0.396);
    panel(generator, sea, 2.72, 1.378, s * 0.545, 1.879, 0.657, 0.233, 0.076);
  }
  for (let x of [1.817, 3.665]) {
    let q = ring(generator, sea, x, 0.894, 0.324, 0.237);
    q.position.y = axisY;
    bolts(generator, x - 0.122, axisY, 0, 0.792, 24);
  }
  for (let j = 0; j < 30; j++) {
    let a = (j * TAU) / 30;
    if (cos(a) < 0.35 || sin(a) < -0.275) radial(generator, 0x337283, 2.74, axisY, 0, a, 0.704, 0.884, 0.128, 1.79);
    radial(generator, 0xc07835, 2.74, axisY, 0, a, 0.549, 0.689, 0.092, 1.757);
  }
  panel(cool, shade, 4.426, 1.928, 0, 0.412, 2.15, 2.35, 0.079);
  for (let i = -9; i <= 9; i++) panel(cool, nickel, 4.198, 1.94 + i * 0.101, 0, 0.046, 0.048, 2.142);
  fan.position.set(4.115, 1.986, 0);
  for (let k = 0; k < 8; k++) radial(fan, gun, 0, 0, 0, (k * TAU) / 8, 0.139, 0.77, 0.193, 0.078);
  rod(fan, alloy, -0.044, 0, 0, 0.18, 0.157, 'x');
  for (let s of sides)
    hose(
      cool,
      sea,
      0.065,
      [4.4, 1.39, s * 0.96],
      [4.4, 0.641, s * 1.178],
      [1.261, 0.719, s * 1.147],
      [1.21, 1.28, s * 0.81],
    );
  for (let g of [
    cover,
    skid,
    front,
    box,
    generator,
    cool,
    yawPart,
    mainSpin,
    fastGear,
    middleGear,
    driveGear,
    shaftOut,
    fan,
  ])
    packParts(g);
  const centerBall = add(marker);
  for (let r of [0, 0.5 * Math.PI]) {
    let m = turning(centerBall, red, [
      [0.187, -0.02],
      [0.228, -0.02],
      [0.228, 0.02],
      [0.187, 0.02],
    ]);
    m.rotation.y = r;
  }
  rod(centerBall, orange, 0, 0, 0, 0.108, 0.176, 'y');
  const hookBar = add(hoist);
  panel(hookBar, warm, 0, 0, 0, 5.965, 0.244, 0.284, 0.036);
  for (let k = 0; k < 25; k++)
    panel(hookBar, gun, -2.73 + k * 0.227, 0, 0.15, 0.106, 0.176, 0.012).rotation.z = 0.332;
  for (let x of [-2.727, 2.748]) {
    panel(hookBar, orange, x, 0.031, 0, 0.343, 0.231, 2.443);
    for (let s of sides) {
      rod(hookBar, gun, x, 1.156, s * 0.262, 0.031, 2.122, 'y');
      let rope = rod(hoist, gun, 0, 0, 0, 0.029, 1, 'y');
      ropes.push({ rope, x, s });
    }
    panel(hookBar, ink, x, 0.304, 0, 0.364, 0.377, 0.676, 0.056);
    rod(hookBar, orange, x, 0.296, 0, 0.116, 0.71);
  }
  packParts(hookBar);
  const smoothRamp = (x, a, b) => (x < a ? 0 : x > b ? x - (a + b) / 2 : (x - a) ** 2 / (2 * (b - a)));
  function alt(x) {
    return 0.079 * (smoothRamp(x, -44, -12) - smoothRamp(x, 13, 45));
  }
  const gradeAt = (x) => Math.atan(0.079 * (clamp((x + 44) / 32) - clamp((x - 13) / 32)));
  const crossAt = (x) => rad * 2.75 * sin((x + 55) * 0.052) * smooth((x + 72) / 22) * (1 - smooth((x - 40) / 28));
  function roadPoint(x, z, y = 0) {
    return vec(x, G + alt(x) + z * Math.tan(crossAt(x)) + y, z);
  }
  function asphalt(a, b, dy, dy2, col) {
    let v = [],
      idx = [];
    for (let k = 0; k <= 146; k++) {
      let x = -152 + 2 * k;
      v.push(roadPoint(x, a, dy), roadPoint(x, b, dy2));
      let j = k * 2;
      if (k) idx.push(j - 2, j - 1, j, j - 1, j + 1, j);
    }
    gridSkin(roadG, col, v, idx);
  }
  if (mod) {
    asphalt(-5, 5, 0, 0, 0x444f5c);
    for (let s of sides) {
      asphalt(5 * s, 6.25 * s, 0, -0.139, 0x98886f);
      asphalt(6.25 * s, 59 * s, -0.139, s > 0 ? -16 : 6, 0x60704c);
      asphalt(4.47 * s, 4.651 * s, 0.024, 0.024, 0xe6e6e1);
    }
    for (let x = -130; x < 131; x += 5) {
      let o = panel(roadG, 0xffce54, x, G + alt(x) + 0.024, 0, 2.505, 0.023, 0.164);
      o.rotation.z = gradeAt(x);
      for (let s of sides) {
        let pt = roadPoint(x, s * 5.42);
        rod(roadG, iron, x, pt.y + 0.296, pt.z, 0.068, 0.802, 'y', 8);
        rod(roadG, signal, x, pt.y + 0.756, pt.z, 0.089, 0.188, 'y', 8);
        if (s > 0)
          beamLink(
            roadG,
            0x7d8c96,
            roadPoint(x, 5.42, 0.564).toArray(),
            roadPoint(x + 5, 5.42, 0.564).toArray(),
            0.077,
          );
      }
    }
    for (let j = 0; j < 69; j++) {
      let x = -128 + 3.81 * j,
        w = 3.4 + 2.71 * rnd();
      ridge(roadG, roadPoint(x, -8.93 - w, -1.13), w, 5 + rnd() * 7, [0x687066, 0x817d6b, 0x9a8d7b][j % 3]);
      if (j % 3 === 0) ridge(roadG, roadPoint(x, -30, -1.44), 12 + rnd() * 4, 14 + rnd() * 13, 0x485e56);
      tree(roadG, roadPoint(x, -6.751 - rnd() * 2, -0.31), 3.7 + rnd() * 5);
      tree(roadG, roadPoint(x, 21 + 14 * rnd(), -6.6), 2 + rnd() * 3.1);
    }
    for (let x of [-46, -18, 19, 49]) {
      let p = roadPoint(x, -5.431);
      rod(roadG, nickel, p.x, p.y + 1.53, p.z, 0.058, 3.06, 'y');
      panel(roadG, gun, x, p.y + 2.8, p.z, 1.764, 1.093, 0.124);
      for (let j = -1; j < 2; j++) {
        panel(roadG, gold, x + j * 0.476, p.y + 2.991, p.z + 0.069, 0.433, 0.112, 0.031).rotation.z = -0.68;
        panel(roadG, gold, x + j * 0.476, p.y + 2.654, p.z + 0.069, 0.433, 0.112, 0.031).rotation.z = 0.68;
      }
    }
    packParts(roadG);
    roadG.traverse((o) => (o.castShadow = false));
  }
  const slab = add();
  panel(slab, 0x87959f, X0, G - 0.074, 0, A - R + 15, 0.142, 6.4);
  for (let s of sides) panel(slab, 0xe5ebf3, X0, G + 0.006, s * 2.836, A - R + 15, 0.012, 0.087);
  for (let i = 0; i < 21; i++) panel(slab, 0xb0bac1, R - 2 + i * 1.601, G + 0.003, 0, 0.015, 0.007, 6.187);
  // Two idealised supports on level ground. Only the added mass of the nacelle
  // contributes here. The heavy lowbed shares the load with its tractor saddle.
  let pushX = 0,
    worldCenter,
    gearCenter,
    effectiveBank = 0;
  let lastLoad;
  function loadCalc() {
    let xcg = X0 + values.cg,
      frontCount = low ? 2 : mod ? 5 : 0,
      backCount = lines - frontCount;
    let avg = (arr) => arr.reduce((sum, x) => sum + x, 0) / arr.length;
    let a = avg(axleXs.slice(0, backCount)),
      b = frontCount ? avg(axleXs.slice(backCount)) : 6.38;
    const loadT = loaded ? values.mass * smooth((lifting - 0.748) / 0.131) : 0;
    const loadKey = [loadT, xcg].join();
    if (loadKey === lastLoad) return;
    lastLoad = loadKey;
    const frontShare = (loadT * (xcg - a)) / (b - a);
    const backShare = loadT - frontShare;
    const shares = axleXs.map((x, i) => (i < backCount ? backShare / backCount : frontShare / frontCount));
    const max = Math.max(...shares, 0.001),
      total = shares.reduce((a, b) => a + b, 0) / lines;
    swatches.forEach((o, i) => {
      const n = shares[i] / Math.max(0.001, total);
      o.material.color.setHex(!loadT ? 0x87909d : n > 1.06 ? 0xdf7730 : n < 0.94 ? 0x3677a2 : 0x068079);
    });
    $('chart').innerHTML = shares
      .map(
        (value, i) =>
          '<div>' +
          value.toFixed(1) +
          '<i style="height:' +
          Math.round((49 * value) / max) +
          'px;background:#' +
          swatches[i].material.color.getHexString() +
          '"></i><small>' +
          (lines - i) +
          '</small></div>',
      )
      .reverse()
      .join('');
    $('reactions').textContent =
      (low ? '前两线 ' : mod ? '前五线 ' : '牵引鞍座 ') +
      frontShare.toFixed(1) +
      ' t　' +
      (low ? '后四线 ' : mod ? '后五线 ' : '后六线 ') +
      backShare.toFixed(1) +
      ' t。合计 ' +
      loadT.toFixed(1) +
      ' t。相对各线均值偏差超过 6% 时，高为橙、低为蓝。';
  }
  function world(g, x, y, z) {
    return vec(x, y, z).applyMatrix4(g.matrixWorld);
  }
  function layout() {
    at = road ? -67 + progress * 141 : 0;
    const yRoad = road ? alt(at) : 0;
    grade = road ? Math.atan((alt(at + 3) - alt(at + R)) / (3 - R)) : 0;
    if (road) bank = crossAt(at + X0);
    effectiveBank = bank * (1 - comp);
    rig.position.set(at, yRoad, 0);
    rig.rotation.z = grade;
    let residual = (x) => (road ? alt(at + x) - yRoad - x * Math.tan(grade) : 0);
    tractor.position.y = residual(7.72);
    tractor.rotation.x = -(road ? crossAt(at + 7.7) : bank);
    tractor.rotation.z = road ? gradeAt(at + 7.7) - grade : 0;
    tractor.position.y -= 7.7 * Math.sin(tractor.rotation.z);
    floater.position.y = G + lift;
    floater.rotation.x = -effectiveBank;
    for (let { g, s, i, c, ram, x } of springs) {
      let z = s * (axSep ? 1.965 : 0.828),
        ba = road ? crossAt(at + x) : bank;
      g.position.x = x + (axSep ? (i - lines / 2 + 0.5) * 0.31 : 0);
      g.position.z = z;
      g.position.y = G + 0.423 + residual(x) + Math.tan(ba) * z;
      g.rotation.x = -ba;
      g.rotation.y = +$('steer').value * rad * (1 - (2 * i) / (lines - 1));
      let p = vec(x + 0.176, g.position.y + 0.098, z),
        q = vec(x + 0.176, G + lift + (low ? 0.814 : 0) - 0.134 + effectiveBank * z, z);
      let end = p.clone().lerp(q, 0.54);
      tie(c, p.toArray(), end.toArray());
      tie(ram, end.toArray(), q.toArray());
      c.visible = ram.visible = !axSep;
    }
    tractor.visible = !axSep;
    floater.visible = !axSep;
    pushX = at + R - 13.94;
    let sPush = road ? gradeAt(pushX + 7.71) : 0;
    push.position.set(pushX, road ? alt(pushX + 7.71) - 7.71 * sin(sPush) : 0, 0);
    push.rotation.z = sPush;
    push.rotation.x = -(road ? crossAt(pushX + 7.71) : bank);
    push.visible = pushLink.visible = duo && !axSep;
    for (let o of wheels) o.rotation.z = road ? -at / o.children[0].scale.x : 0;
    slab.rotation.x = -bank;
    slab.position.y = G - G * cos(bank);
    slab.visible = !road && !axSep && Math.abs(bank) > 0.0001;
    ground.position.x = X0 - (duo ? 5 : 0);
    ground.scale.x = (15 - R + (duo ? 13 : 0)) / 16;
    ground.visible = !road && !axSep && !slab.visible;
    roadG.visible = road;
    let scaledLen = values.len / NORM;
    carrier.scale.set(scaledLen, values.height / bodyY, values.width / 3.776);
    liftBy = 4.77 * (1 - smooth((lifting - 0.026) / 0.721));
    carrier.position.set(X0, liftBy, 0);
    carrier.visible = loaded;
    showLift = loaded && lifting < 0.997;
    hoist.visible = showLift;
    let drop = smooth((lifting - 0.856) / 0.144);
    hookBar.position.y = 5.186 + 1.451 * drop;
    for (let { rope, x, s } of ropes) {
      tie(rope, [x, 3.532, s * 1.053], [x, hookBar.position.y, s * 1.053]);
      rope.visible = lifting < 0.885;
    }
    const e = expl;
    housing.position.y = 4.56 * e;
    front.position.x = -2.27 * e;
    box.position.y = 1.074 * e;
    generator.position.x = 1.52 * e;
    cool.position.x = 3.546 * e;
    yawPart.position.y = -1.19 * e;
    housing.visible = style !== 'open' && view !== 'gear';
    let st = [style, view].join();
    if (st !== snapshot) {
      housing.traverse((o) => {
        if (o.isMesh) {
          let clear = style === 'glass';
          o.material.transparent = clear;
          o.material.opacity = clear ? 0.115 : 1;
          o.material.depthWrite = !clear;
          o.castShadow = !clear;
        }
      });
      snapshot = st;
    }
    marker.position.set(values.cg / scaledLen, 1.78, 0);
    marker.visible = (showCG || chart) && loaded;
    centerBall.rotation.y = rot * 0.35;
    mainSpin.rotation.x = driveGear.rotation.x = rot;
    middleGear.rotation.x = -2 * rot;
    fastGear.rotation.x = shaftOut.rotation.x = rot * 4;
    fan.rotation.x = -rot * 3;
    rig.updateMatrixWorld(true);
    push.updateMatrixWorld(true);
    let p = world(floater, R - 0.072, -0.28, 0),
      q = world(push, 11.041, -1.13, 0);
    hitchA.position.copy(p);
    hitchB.position.copy(q);
    tie(bar, p.toArray(), q.toArray());
    tie(barInner, p.toArray(), p.clone().lerp(q, 0.353).toArray());
    worldCenter = world(carrier, 0, 1.872, 0);
    gearCenter = world(box, -0.679, 1.775, 0);
    top = lift + values.height + liftBy;
    if (chart) loadCalc();
  }
  const svg = host.querySelector('#tel-scale'),
    init = { ...values },
    params = [
      ['len', '长度', 8.6, 11.3, 0.1],
      ['width', '宽度', 3, 4.2, 0.01],
      ['height', '高度', 3.1, 4.5, 0.01],
      ['mass', '质量', 40, 145, 1],
      ['cg', '重心偏移（正值向车头）', -1.3, 1.3, 0.05],
    ];
  let prevTarget = null;
  function setNacCamera() {
    let solo = ['body', 'gear'].includes(view),
      gearOnly = view === 'gear';
    for (let o of floater.children) if (o !== carrier && !swatches.includes(o)) o.visible = !solo;
    for (let o of swatches) o.visible = chart && !solo && !axSep;
    if (solo) {
      tractor.visible = push.visible = pushLink.visible = roadG.visible = slab.visible = false;
      for (let { g, c, ram } of springs) g.visible = c.visible = ram.visible = false;
    } else for (let { g } of springs) g.visible = true;
    front.visible = cool.visible = generator.visible = skid.visible = yawPart.visible = !gearOnly;
    let end = R - (duo ? 9.4 : 0),
      span = 11.4 - end,
      mid = (end + 11.4) / 2;
    let p = world(rig, mid, showLift ? 3.7 : 0.19, 0),
      d = vec(0.49, 0.34, 1),
      w = span * 1.109 + 1,
      h = showLift ? 18 : 11;
    if (road) d = vec(0.065, 0.32, 1);
    if (view === 'side') d = vec(0, 0, 1);
    if (view === 'top') d = vec(0, 1, 0.0001);
    if (view === 'under') d = vec(0.23, -1, 0.24);
    if (view === 'wide') {
      p = vec(0, 1, 0);
      d = vec(0.055, 0.89, 1);
      w = 193;
      h = 67;
    }
    if (view === 'body') {
      p = worldCenter.clone();
      p.y += expl * 1.66;
      d = vec(-0.38, 0.27, 1);
      w = values.len * 1.32 + 6 * expl;
      h = 8 + expl * 7.8;
    }
    if (gearOnly) {
      p = gearCenter;
      d = vec(1, 0.22, 0.5);
      w = 5;
      h = 4.67;
    }
    if (view === 'cab') {
      p = world(tractor, 8, 0.01, 0);
      d = vec(1, 0.32, 0.81);
      w = 9.45;
      h = 6.8;
    }
    if (view === 'axle') {
      p = world(rig, axSep ? (axleXs[0] + axleXs[lines - 1]) / 2 : axleXs[1], G + 0.65, 0);
      d = axSep ? vec(0.03, 1, 0.33) : vec(-0.39, 0.25, 1);
      w = axSep ? axleXs[lines - 1] - axleXs[0] + 6.8 : 7.6;
      h = axSep ? 10 : 4.8;
    }
    if (view === 'tow') {
      p = world(floater, R - 1.7, -0.22, 0);
      d = vec(0.2, 0.48, 1);
      w = 9;
      h = 5.4;
    }
    if (view === 'level') {
      p = world(floater, X0, 0.94, 0);
      d = vec(-1, 0.04, 0.018);
      w = 9;
      h = 8.8;
    }
    let key = [view, duo, road, axSep, showLift].join(),
      a = canvas.clientWidth / Math.max(1, canvas.clientHeight),
      s = Math.max(w, h * a) / 2;
    camera.left = -s;
    camera.right = s;
    camera.top = s / a;
    camera.bottom = -s / a;
    camera.far = 850;
    if (key !== fitKey || !prevTarget) {
      camera.zoom = 1;
      controls.target.copy(p);
      camera.position.copy(d.normalize().multiplyScalar(255).add(p));
    } else {
      let delta = p.clone().sub(prevTarget);
      controls.target.add(delta);
      camera.position.add(delta);
    }
    prevTarget = p;
    fitKey = key;
    camera.updateProjectionMatrix();
    controls.update();
  }
  function annotate() {
    let w = canvas.clientWidth,
      h = canvas.clientHeight,
      out = '',
      col = night ? '#f2be58' : '#bd3243';
    let pt = (v) => {
      let q = v.clone().project(camera);
      return [((1 + q.x) * w) / 2, ((1 - q.y) * h) / 2];
    };
    function line(a, b, c = col) {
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
        '" stroke-width="1.25"/>';
    }
    function label(x, y, t) {
      let r = t.length * 5.6 + 11;
      out +=
        '<rect x="' +
        (x - r) +
        '" y="' +
        (y - 11) +
        '" width="' +
        r * 2 +
        '" height="22" rx="6" fill="' +
        (night ? '#203448' : '#ffffff') +
        '" opacity=".95"/><text x="' +
        x +
        '" y="' +
        (y + 4) +
        '" text-anchor="middle" font-size="12" font-weight="600" fill="' +
        (night ? 'white' : '#15354a') +
        '">' +
        t +
        '</text>';
    }
    function tag(o, x, y, z, t, k, l) {
      let p = pt(world(o, x, y, z));
      line(p, [w * k, h * l]);
      out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.6" fill="' + col + '"/>';
      label(Math.max(33, Math.min(w - 33, w * k)), Math.max(58, Math.min(h - 56, h * l)), t);
    }
    if (tags && view === 'body') {
      if (style === 'normal') {
        tag(housing, 0, 3.6, 0, '机舱罩', 0.55, 0.24);
        tag(front, -4.91, 2.25, 0, '主轴法兰', 0.15, 0.29);
        tag(skid, 0, 0.12, 1.4, '运输底座', 0.64, 0.79);
      } else {
        tag(front, -3.2, 2.25, 0, '主轴承', 0.12, 0.27);
        tag(box, -0.65, 2.25, 0, '增速箱', 0.34, 0.23);
        tag(generator, 2.62, 2.25, 0, '发电机', 0.73, 0.25);
        tag(cool, 4.38, 2.09, 0, '冷却器', 0.91, 0.37);
        tag(yawPart, -0.36, 0.42, 0, '偏航支承', 0.36, 0.82);
        tag(generator, 0.97, 2.24, 0, '制动盘', 0.68, 0.81);
        if (expl) tag(housing, 0, 3.45, 0, '机舱罩', 0.53, 0.19);
      }
    }
    if (tags && view === 'gear') {
      tag(box, -1.07, 2.26, 0, '低速输入', 0.76, 0.23);
      tag(box, -0.69, 1.17, 0, '中间轴', 0.72, 0.78);
      tag(box, -0.29, 2.26, 0, '高速输出', 0.22, 0.29);
    }
    if ((showCG || chart) && loaded && !axSep && view !== 'gear') {
      let p = pt(world(carrier, marker.position.x, 1.78, 0));
      line([p[0] - 10, p[1]], [p[0] + 10, p[1]]);
      line([p[0], p[1] - 10], [p[0], p[1] + 10]);
      label(p[0], p[1] - 25, '重心');
    }
    if (view === 'level') {
      line([w * 0.15, h * 0.61], [w * 0.85, h * 0.61]);
      label(w * 0.5, Math.min(h * 0.8, h - 62), '横坡 ' + degrees(bank) + '  /  台面 ' + degrees(effectiveBank));
    }
    if (dims && loaded && !axSep && ['side', 'all', 'top'].includes(view)) {
      let a = pt(world(carrier, -5.2, 0, 0)),
        b = pt(world(carrier, 5.2, 0, 0)),
        y = Math.min(h * 0.806, h - 62);
      for (let x of [a[0], b[0]]) line([x, y - 6], [x, y + 6]);
      line([a[0], y], [b[0], y]);
      label((a[0] + b[0]) / 2, y, '舱长 ' + fmt(values.len));
    }
    svg.innerHTML = out;
  }
  function sync() {
    const write = (id, text) => {
      const node = $(id);
      if (node.textContent !== text) node.textContent = text;
    };
    write('lengthM', [values.len, values.width, values.height].map((v) => v.toFixed(2)).join(' × '));
    write('deckH', fmt(lift));
    write('heightM', loaded ? fmt(top) : '—');
    write(
      'phase',
      !loaded
        ? '空车'
        : lifting < 0.026
          ? '吊起'
          : lifting < 0.748
            ? '下放'
            : lifting < 0.88
              ? '落座承载'
              : lifting < 0.997
                ? '吊具脱离'
                : '已装载',
    );
    write('play', move === 'lift' ? '暂停' : '吊装演示');
    if (mod) write('drive', move === 'drive' ? '暂停' : '上坡演示');
    write('trans', trans ? '暂停传动' : '启动传动');
    write(
      'rpm',
      '主轴 ' +
        $('speed').value +
        '  →  中间轴 ' +
        $('speed').value * 2 +
        '  →  输出 ' +
        $('speed').value * 4 +
        ' rpm',
    );
    write('levelRead', '侧倾 ' + degrees(effectiveBank));
    write('bankVal', degrees(bank));
    write('liftVal', fmt(lift));
    write('steerVal', $('steer').value + '°');
    if (mod) {
      write('grade', road ? '纵坡 ' + (Math.tan(grade) * 100).toFixed(1) + '%' : '峰值 7.9%');
      write(
        'roadmsg',
        road
          ? (duo ? '前车牵引 · 刚性推杆后推' : '前车牵引') + '　横坡 ' + degrees(bank)
          : '进入山路后，拖动进度条查看任意坡段。',
      );
      $('progress').value = 1000 * progress;
    }
    $('legend').hidden = false;
    write(
      'legend',
      view === 'gear'
        ? '两级增速  /  1 ∶ 4'
        : axSep
          ? lines + ' 线 · ' + 2 * lines + ' 根短轴 · ' + 8 * lines + ' 条轮胎'
          : road
            ? '纵坡 ' +
              (100 * Math.tan(grade)).toFixed(1) +
              '%　横坡 ' +
              degrees(bank) +
              '　台面侧倾 ' +
              degrees(effectiveBank)
            : loaded
              ? values.mass + ' t　/　' + $('phase').textContent
              : '空载',
    );
    $('liftTime').value = lifting * 1000;
    $('loadBox').hidden = !chart;
    $('bank').value = bank / rad;
    $('lift').value = lift;
    for (let [id] of params) {
      $(id).value = values[id];
      write(id + 'Val', id === 'mass' ? values.mass + ' t' : fmt(values[id]));
    }
    for (const [id, active] of Object.entries({
      tags,
      dims,
      marker: showCG,
      dual: duo,
      loadView: chart,
      level: autoLevel,
      axView: axSep,
      wide: view === 'wide',
      follow: road && view === 'all',
      studio: !road,
      empty: !loaded,
      seat: loaded && lifting === 1,
      normal: style === 'normal',
      glass: style === 'glass',
      open: style === 'open',
      explode: style === 'explode',
    })) {
      const button = $(id);
      if (button && button.getAttribute('aria-pressed') !== String(active)) {
        button.setAttribute('aria-pressed', String(active));
      }
    }
  }
  function render(dt) {
    if (move === 'drive') {
      progress = clamp(progress + dt / 24);
      if (progress === 1) move = '';
    }
    if (move === 'lift') {
      lifting = clamp(lifting + dt / 9);
      if (lifting === 1) move = '';
    }
    if (trans) rot += (dt * TAU * $('speed').value) / 60;
    let goal = style === 'explode' ? 1 : 0;
    expl = still ? goal : clamp(expl + (goal ? 1 : -1) * dt * 0.85);
    comp = still ? +autoLevel : clamp(comp + (autoLevel ? 1 : -1) * dt * 0.66);
    let state = [
      view,
      style,
      lifting,
      lift,
      loaded,
      road,
      duo,
      move,
      autoLevel,
      progress,
      bank,
      comp,
      trans,
      rot,
      expl,
      axSep,
      chart,
      showCG,
      tags,
      dims,
      night,
      $('steer').value,
      $('speed').value,
      ...Object.values(values),
    ].join();
    if (state !== last || !fitKey) {
      last = state;
      layout();
      setNacCamera();
      sync();
      renderer.shadowMap.needsUpdate = true;
    }
    ground.visible = !road && !axSep && !slab.visible && camera.position.y > G && !['body', 'gear'].includes(view);
    renderer.render(scene, camera);
    annotate();
    if (move || trans || expl !== goal || comp !== +autoLevel) invalidate();
  }

  // All camera changes pass through the catalogue viewer, so the selected
  // link, caption and static fallback stay aligned with the live scene.
  let studioLevel = false;
  function studio() {
    if (road) {
      autoLevel = studioLevel;
      comp = Number(autoLevel);
    }
    road = false;
    move = '';
    bank = 0;
  }
  function seat() {
    loaded = true;
    lifting = 1;
    style = 'normal';
    expl = 0;
    trans = false;
    move = '';
  }
  function inspect(s) {
    studio();
    seat();
    style = s;
    selectView('body');
  }
  function hill() {
    if (!road) {
      seat();
      studioLevel = autoLevel;
      road = true;
      autoLevel = true;
      comp = 1;
      duo = true;
    }
  }
  function changeView(v) {
    if (v === 'wide') hill();
    if (v === 'tow') duo = true;
    if (v === 'gear' || v === 'body') {
      studio();
      loaded = true;
      lifting = 1;
      if (v === 'gear') {
        style = 'open';
        expl = 0;
      }
    } else {
      if (style !== 'glass') style = 'normal';
      expl = 0;
      trans = false;
    }
    if (v === 'level') {
      if (road) studio();
      if (view !== 'level' && !bank) bank = 2.6 * rad;
    }
    view = v;
    axSep = false;
    fitKey = '';
  }
  $('params').innerHTML = params
    .map(
      ([id, label, min, max, step]) => `<div class="vr-row">
      <label for="nac-${id}">${label}</label>
      <output for="nac-${id}" id="nac-${id}Val" aria-live="off"></output>
    </div>
    <input id="nac-${id}" type="range" min="${min}" max="${max}" step="${step}">`,
    )
    .join('');
  for (let [id] of params)
    $(id).oninput = () => {
      values[id] = +$(id).value;
      if (id === 'cg') showCG = true;
      invalidate();
    };

  $('lift').min = (def - 0.08).toFixed(2);
  $('lift').max = (def + 0.18).toFixed(2);
  $('lift').oninput = () => {
    lift = +$('lift').value;
    if (['body', 'gear'].includes(view)) {
      seat();
      selectView('all');
    }
  };
  $('steer').oninput = () => {
    if (!axSep && view !== 'under' && view !== 'top' && view !== 'axle') selectView('axle');
  };
  $('bank').oninput = () => {
    if (road) studio();
    if (view !== 'level') {
      seat();
      selectView('level');
    }
    bank = +$('bank').value * rad;
  };
  $('level').onclick = () => {
    if (!road) {
      if (!bank) bank = 2.6 * rad;
      seat();
      selectView('level');
    }
    autoLevel = !autoLevel;
    invalidate();
  };
  $('loadView').onclick = () => {
    chart = !chart;
    if (chart) {
      if (!loaded || ['body', 'gear'].includes(view)) seat();
      selectView('side');
    }
    invalidate();
  };
  $('axView').onclick = () => {
    if (axSep) {
      selectView('all');
      return;
    }
    studio();
    seat();
    selectView('axle');
    axSep = true;
  };
  $('liftTime').oninput = () => {
    studio();
    seat();
    if (view !== 'all' || axSep) selectView('all');
    lifting = +$('liftTime').value / 1000;
  };
  $('play').onclick = () => {
    if (move === 'lift') {
      move = '';
      invalidate();
      return;
    }
    let t = lifting;
    studio();
    seat();
    selectView('all');
    lifting = t >= 1 ? 0 : t;
    move = 'lift';
  };
  $('empty').onclick = () => {
    studio();
    seat();
    loaded = false;
    selectView('all');
  };
  $('seat').onclick = () => {
    seat();
    selectView('all');
  };
  for (const s of ['normal', 'glass', 'open', 'explode'])
    $(s).onclick = () => {
      if (s === 'normal') {
        seat();
        selectView('all');
        return;
      }
      if (s === 'glass' && loaded && !axSep && view !== 'gear' && style !== 'explode') {
        style = s;
        invalidate();
        return;
      }
      if (style === 'explode' && s === 'explode') {
        style = 'open';
        invalidate();
        return;
      }
      inspect(s);
    };
  $('trans').onclick = () => {
    if (!trans && (!['gear', 'body'].includes(view) || ['explode', 'normal'].includes(style))) inspect('open');
    trans = !trans;
    invalidate();
  };
  $('tags').onclick = () => {
    tags = !tags;
    invalidate();
  };
  $('dims').onclick = () => {
    dims = !dims;
    invalidate();
  };
  $('marker').onclick = () => {
    showCG = !showCG;
    invalidate();
  };

  if (mod) {
    $('dual').onclick = () => {
      duo = !duo;
      selectView('all');
    };
    $('push').onclick = () => selectView('tow');
    $('drive').onclick = () => {
      if (move === 'drive') {
        move = '';
        invalidate();
        return;
      }
      hill();
      selectView(view === 'wide' ? 'wide' : 'all');
      if (progress >= 1) progress = 0;
      move = 'drive';
    };
    $('progress').oninput = () => {
      if (!road) {
        hill();
        selectView('all');
      }
      move = '';
      progress = +$('progress').value / 1000;
    };
    $('wide').onclick = () => selectView('wide');
    $('follow').onclick = () => {
      hill();
      selectView('all');
    };
    $('studio').onclick = () => {
      studio();
      seat();
      selectView('all');
    };
  }
  $('reset').onclick = () => {
    studio();
    seat();
    Object.assign(values, init);
    chart = showCG = autoLevel = false;
    tags = dims = true;
    progress = comp = rot = 0;
    lift = def;
    duo = mod;
    $('steer').value = 0;
    $('speed').value = 10;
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
