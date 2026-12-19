// Wind blade geometry and kinematics adapted from the supplied B01, B02 and B03 models.
export function mount(canvas, { engine: kit, chassis, software, still, selectView }) {
  const {
    $e,
    Be,
    L,
    _u,
    alloy,
    chrome,
    gridSkin,
    iron,
    lacquer,
    nickel,
    packParts,
    panel,
    qt,
    rod,
    shadowSteel,
    signal,
    steelBlue,
    surface,
    tar,
    turning,
  } = kit;

  const host = canvas.closest('.vr-studio');
  const by = (id) => host.querySelector('#blade-' + id);
  const engine = _u(canvas, { frustumSize: 8, pixelRatioCap: software ? 1 : 1.8, software, still }),
    { scene, root, camera, renderer, controls } = engine;
  let invalidate = () => {};
  const { add, axle, black, cutPlate, ground, gun, hexBolt, marine, mr, plankMap, red, sides, tag, tractor } =
    chassis.build(kit, root, true);
  const tel = host.dataset.blade === 'extend',
    dual = host.dataset.blade === 'split',
    up = host.dataset.blade === 'lift';
  const stroke = Number(host.dataset.stroke),
    travelLimit = stroke * Number(host.dataset.stages);
  const G = -1.95,
    D = -0.29,
    W = dual ? 1.48 : 1.68,
    lines = dual ? 3 : 6,
    A = 7.6,
    J = 2.25,
    R = dual ? -2.1 : -6,
    B = R + 1.36 + lines * 1.29,
    rad = Math.PI / 180,
    TAU = 2 * Math.PI,
    paint = tel ? 0x194b71 : dual ? 0x086e72 : 0xa72a22,
    orange = 0xea9217,
    shade = 0x374553,
    rear = add(),
    tail = add(rear),
    axles = [],
    bars = [],
    timberMap = plankMap();
  function solid(g, geo, col, x, y, z) {
    const part = new $e(geo, surface(col));
    part.position.set(x, y, z);
    part.castShadow = true;
    part.receiveShadow = true;
    g.add(part);
    return part;
  }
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
  platform(tail, R, dual ? 2.11 : J - 0.015, W);
  tail.position.y = D;
  for (let s of sides) {
    panel(rear, marine, (R + B - 1.16) / 2, -0.837, s * 0.51, B - R - 1.16, 0.275, 0.187);
    panel(rear, iron, R + 0.117, -1.165, s * 0.787, 0.186, 0.788, 0.115);
    panel(rear, black, R - 0.077, -0.941, s * 0.941, 0.112, 0.228, 0.731, 0.046);
    for (let k = 0; k < 3; k++)
      panel(rear, [lacquer, red, signal][k], R - 0.14, -0.94, s * (0.729 + 0.208 * k), 0.025, 0.143, 0.167, 0.013);
  }
  panel(rear, alloy, R, -1.555, 0, 0.154, 0.121, 2 * W - 0.16);
  for (let k = 0; k < lines; k++) {
    let x = R + 0.777 + k * 1.29;
    if (dual) {
      let pivot = add(rear);
      pivot.position.x = x;
      const targetAxle = add(pivot);
      targetAxle.position.x = -x;
      axle(x, targetAxle);
      packParts(targetAxle);
      axles.push([pivot, k]);
      for (let s of sides) rod(rear, shadowSteel, x, -1.019, s * 0.576, 0.191, 0.212, 'y');
    } else
      for (let s of sides) {
        let a = add(rear);
        a.position.set(x, -1.527, s * 0.828);
        axles.push([a, k]);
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
        rod(a, orange, 0.203, 0.464, 0, 0.087, 0.352, 'y');
        rod(a, nickel, 0.203, 0.628, 0, 0.058, 0.127, 'y');
        for (let d of [-1, 1]) {
          rod(a, gun, 0, 0.006, d * 0.184, 0.173, 0.139);
          hexBolt(a, 0.109, 0.177, d * 0.151, 0.047, d);
        }
        panel(rear, paint, x, -0.912, s * 0.828, 1.18, 0.213, 0.511);
        packParts(a);
      }
  }
  packParts(rear);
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
  const clamp = (a) => Math.max(0, Math.min(1, a)),
    smooth = (a) => clamp(a) ** 2 * (3 - 2 * clamp(a)),
    fmt = (a) => a.toFixed(2) + ' m',
    deg = (a) => a.toFixed(1) + '°',
    sin = Math.sin,
    cos = Math.cos,
    vec = (x, y, z) => new L(x, y, z),
    unit = add(),
    base = add(unit),
    nose = add(unit),
    land = add(),
    beam = add(),
    collars = [],
    frontAx = [],
    rams = [],
    bridges = [],
    windHead = add(),
    slew = add(windHead),
    hinge = add(slew),
    rotor = add(hinge),
    foils = add(rotor),
    skin = add(foils),
    bones = add(foils),
    rack = add(),
    towerEnd = add(),
    saddle = add(towerEnd),
    rig = add(rotor),
    hoists = [],
    rim = add(rotor);
  let size = dual ? 84 : up ? 58 : 72,
    extra = 0,
    elev = up ? 24 : 0,
    yaw = 0,
    roll = 0,
    t = 1,
    empty = false,
    progress = 0,
    road = false,
    glass = false,
    ghost = false,
    explode = false,
    apart = false,
    night = false,
    measure = true,
    mode = 'all',
    anim = '',
    direction = 1,
    stamp = '',
    fitKey = '',
    phase = '',
    headAngle = 0,
    maxH = 0,
    tipH = 0,
    bodyLength = 0;
  const RC = dual ? 0 : -1.998,
    HX = dual ? 1 : tel ? 5.91 : RC,
    rootH = up ? 1.215 : 1.437,
    pivotX = up ? -1.86 : 0;
  platform(nose, dual ? -1.075 : J, A, W);
  nose.position.y = D;
  for (let s of sides) {
    panel(base, paint, 5.928, -0.687, s * 0.631, 3.21, 0.421, 0.18);
    panel(base, nickel, 3.586, -1.241, s * 1.351, 2.167, 0.132, 0.074);
    panel(base, gun, 3.641, -0.831, s * 1.116, 2.144, 0.574, 0.402, 0.065);
    for (let j = 0; j < 3; j++) {
      panel(base, iron, 2.981 + j * 0.67, -0.791, s * 1.329, 0.598, 0.396, 0.029);
      panel(base, alloy, 2.981 + j * 0.67, -0.704, s * 1.366, 0.112, 0.035, 0.022);
    }
    for (let x of [2.72, 4.313]) {
      panel(base, iron, x, -0.963, s * 0.877, 0.187, 0.838, 0.177);
      panel(base, nickel, x, -1.443, s * 0.877, 0.136, 0.277, 0.148);
      panel(base, black, x, -1.597, s * 0.877, 0.309, 0.053, 0.29);
    }
  }
  rod(base, iron, 6.38, -0.934, 0, 0.47, 0.207, 'y');
  if (dual) {
    for (let i = 0; i < 3; i++) {
      let x = -0.42 + i * 1.24,
        g = add(unit);
      g.position.x = x;
      const targetAxle = add(g);
      targetAxle.position.x = -x;
      axle(x, targetAxle);
      packParts(targetAxle);
      frontAx.push(g);
      for (let s of sides) panel(base, paint, x, -0.714, s * 0.57, 0.927, 0.507, 0.206);
    }
    for (let s of sides) panel(base, gun, 0.742, -0.614, s * 0.66, 3.64, 0.246, 0.173);
  }
  if (up) for (let s of sides) panel(base, paint, -0.778, -0.644, s * 0.567, 7.837, 0.324, 0.203);
  packParts(base);
  if (tel) {
    for (let i = 0; i <= 5; i++) {
      let g = add(beam),
        l = 12.47 - 0.081 * i,
        w = 1.232 - i * 0.156,
        h = 0.582 - i * 0.084,
        col = [0x1d4260, 0xd48213, 0x117781, 0xb32c39, 0x385d99, 0x48776c][i];
      for (let s of sides) {
        panel(g, col, -l / 2, 0, s * (w / 2 - 0.014), l, h, 0.028);
        panel(g, col, -l / 2, s * (h / 2 - 0.013), 0, l, 0.026, w);
        for (let x = 0.172; x < l; x += 0.47) {
          rod(g, alloy, -x, 0, s * (w / 2 + 0.004), 0.047, 0.009);
          rod(g, black, -x, 0, s * (w / 2 + 0.011), 0.035, 0.007);
        }
        panel(g, gun, -l + 0.078, 0, (s * w) / 2, 0.152, h + 0.03, 0.037);
        for (let k of [-1, 1]) panel(g, nickel, -l / 2, k * (h / 2 - 0.025), (s * w) / 2, l, 0.011, 0.01);
      }
      packParts(g);
      let pin = add(g);
      if (i < 5) {
        rod(pin, chrome, -l + 0.15, 0, 0, 0.039, w + 0.131);
        rod(pin, orange, -l + 0.15, 0, w / 2 + 0.08, 0.071, 0.091, 'z', 8);
      }
      bars.push({ g, pin, i });
      if (i > 0 && i < 5) {
        let q = add(beam);
        panel(q, paint, 0, 0, 0, 0.528, 0.221, 3.07);
        for (let j = -2; j <= 2; j++) panel(q, alloy, j * 0.096, 0.125, 0, 0.074, 0.036, 3.044);
        bridges.push(q);
      }
    }
  }
  const yel = 0xea9c1e;
  function turntable(g, y, r) {
    for (let j = 0; j < 4; j++)
      rod(g, [paint, gun, alloy, paint][j], 0, y + 0.102 * j, 0, r - j * 0.039, 0.104, 'y', 64);
    for (let k = 0; k < 36; k++) {
      let a = (k * TAU) / 36;
      rod(g, chrome, r * 0.913 * cos(a), y + 0.358, r * 0.913 * sin(a), 0.038, 0.041, 'y', 6);
    }
  }
  if (up) {
    turntable(windHead, -1.442, 1.465);
    panel(slew, paint, 0, -0.968, 0, 4.51, 0.302, 2.816, 0.092);
    for (let s of sides) {
      cutPlate(slew, paint, s * 0.734, 0.256, [
        [-1.048, -0.933],
        [-0.347, 0.195],
        [0.257, 0.219],
        [1.29, -0.945],
      ]);
      rod(slew, iron, 0, 0, s * 0.919, 0.245, 0.244);
      rod(slew, alloy, 0, 0, s * 1.045, 0.145, 0.056);
      for (let k = 0; k < 8; k++)
        hexBolt(slew, 0.171 * cos((k * Math.PI) / 4), 0.171 * sin((k * Math.PI) / 4), s * 1.055, 0.024);
      for (let k = 0; k < 4; k++)
        panel(slew, k % 2 ? shade : 0x516071, 1.665, -0.695 + k * 0.217, s * 0.624, 1.127, 0.205, 1.221, 0.043);
      panel(slew, orange, 1.739, -0.411, s * 1.246, 0.117, 0.893, 0.052);
      panel(hinge, paint, -0.835, 0, s * 0.561, 1.822, 0.507, 0.231, 0.035);
      let body = rod(slew, yel, 0, 0, 0, 0.142, 1, 'y'),
        piston = rod(slew, chrome, 0, 0, 0, 0.081, 1, 'y'),
        cap = rod(slew, gun, 0, 0, 0, 0.162, 1, 'y');
      rod(slew, iron, -1.932, -0.827, s * 1.056, 0.183, 0.287);
      rod(hinge, gun, -1.124, -0.168, s * 1.056, 0.134, 0.22);
      rams.push({ body, piston, cap, s });
    }
    rod(hinge, gun, -1.476, 0, 0, 1.284, 0.323, 'x', 72);
    rod(hinge, yel, -1.674, 0, 0, 1.235, 0.118, 'x', 72);
    for (let k = 0; k < 32; k++) {
      let a = (k * TAU) / 32;
      rod(hinge, gun, -1.747, 1.145 * cos(a), 1.145 * sin(a), 0.045, 0.057, 'x', 6);
    }
    packParts(hinge);
  } else {
    turntable(windHead, D - rootH + 0.07, 1.38);
    panel(windHead, paint, -0.272, -1.253, 0, 1.903, 0.236, 2.725);
    for (let s of sides) {
      panel(windHead, paint, 0.158, -0.376, s * 1.089, 0.381, 1.817, 0.202);
      beamLink(windHead, paint, [-1.112, -1.144, s * 1.141], [0.102, 0.328, s * 1.089], 0.091);
      beamLink(windHead, yel, [0.22, -0.92, s * 0.907], [0.221, 0.63, s * 0.771], 0.071);
    }
    rod(windHead, gun, 0.222, 0, 0, 1.209, 0.211, 'x', 64);
    turntable(towerEnd, D + 0.066, 1.305);
    panel(towerEnd, paint, 0, D + 0.473, 0, 1.38, 0.186, 2.883, 0.034);
    for (let s of sides) {
      panel(towerEnd, paint, 0, D + 1.274, s * 1.349, 0.259, 1.64, 0.181);
      beamLink(towerEnd, alloy, [0.648, D + 0.576, s * 1.308], [0, D + 1.763, s * 1.308], 0.062);
    }
    panel(saddle, yel, 0, -0.136, 0, 0.756, 0.207, 2.383, 0.035);
    panel(saddle, black, 0, -0.036, 0, 0.762, 0.071, 2.391);
    for (let s of sides) {
      let col = rod(towerEnd, alloy, 0, 0, s * 0.856, 0.104, 1, 'y');
      collars.push({ s, col });
      panel(saddle, orange, 0, 0.155, s * 1.145, 0.746, 0.493, 0.152);
    }
  }
  function section(u, a) {
    let f = smooth((u - 0.054) / 0.211),
      ch = (1 - f) * 1.117 + f * (2.52 * (1 - u) ** 0.718 + 0.026),
      th = (1 - f) * 1.117 + f * (0.493 * (1 - u) + 0.034),
      tw = 0.49 * (1 - u);
    let z = cos(a) * ch,
      y = sin(a) * th * (1 + 0.423 * f * cos(a)) + 0.109 * f * sin(a) ** 2;
    return vec(-u, y * cos(tw) + z * sin(tw) + 2.127 * u ** 4, z * cos(tw) - y * sin(tw) + 0.831 * u * u);
  }
  const pts = [],
    M = 48,
    samples = [];
  for (let i = 0; i <= 120; i++)
    for (let j = 0; j < M; j++) {
      let p = section(i / 120, (j * TAU) / M);
      pts.push(p);
      if (i % 2 === 0 && j % 2 === 0) samples.push(p);
    }
  for (let [a, b, col] of [
    [0, 5, 0x768c9e],
    [5, 79, 0x5e809c],
    [79, 85, 0xc12135],
    [85, 92, 0xaebfca],
    [92, 99, 0xc22135],
    [99, 106, 0xaebfca],
    [106, 120, 0xc22135],
  ]) {
    let tri = [];
    for (let i = 1; i <= b - a; i++)
      for (let j = 0; j < M; j++) {
        let x = i * M + j,
          y = i * M + ((j + 1) % M);
        tri.push(x - M, y - M, x, y - M, y, x);
      }
    let o = gridSkin(skin, col, pts.slice(a * M, (b + 1) * M), tri);
    o.material.roughness = 0.681;
  }
  for (let j = 1; j < 24; j++) {
    let u = j / 25,
      verts = [],
      ix = [];
    for (let k = 0; k <= M; k++) {
      let p = section(u, (k * TAU) / M);
      verts.push(p, vec(-u, p.y * 0.881 + 0.119 * 2.127 * u ** 4, p.z * 0.881 + 0.119 * 0.831 * u * u));
      if (k) {
        let a = k * 2;
        ix.push(a - 2, a - 1, a, a - 1, a + 1, a);
      }
    }
    gridSkin(bones, 0x476379, verts, ix);
  }
  for (let k = 0; k < 2; k++)
    for (let j = 0; j < 42; j++) {
      let a = section(j / 42, 1.63 + k * 0.4),
        b = section((j + 1) / 42, 1.63 + k * 0.4);
      panel(bones, 0xc99132, (a.x + b.x) / 2, (a.y + b.y) * 0.41, (a.z + b.z) * 0.49, 0.024, 0.095, 0.101);
    }
  packParts(bones);
  ring(rim, 0xb4c0cb, 0.007, 1.165, 0.192, 0.151);
  ring(rim, gun, 0.091, 1.104, 0.08, 0.042);
  for (let j = 0; j < 56; j++) {
    let a = (j * TAU) / 56;
    rod(rim, nickel, 0.109, 1.067 * cos(a), 1.067 * sin(a), 0.046, 0.119, 'x', 6);
    rod(rim, tar, 0.176, 1.067 * cos(a), 1.067 * sin(a), 0.031, 0.036, 'x', 12);
  }
  packParts(rim);
  const spread = panel(rig, yel, 0, 0, 0, 1, 0.19, 0.272);
  for (let u of [0.153, 0.631]) {
    let dist = 0,
      foot = 20;
    for (let j = 0; j < M; j++) {
      let p = section(u, (j * TAU) / M);
      dist = Math.max(dist, Math.abs(p.z));
      foot = Math.min(foot, p.y);
    }
    let g = add(rig);
    panel(g, orange, 0, foot - 0.056, 0, 0.187, 0.103, dist * 2 + 0.237);
    panel(g, yel, 0, 3.127, 0, 0.194, 0.184, dist * 2 + 0.285);
    for (let s of sides) panel(g, orange, 0, (foot + 3.127) / 2, s * (dist + 0.066), 0.151, 3.127 - foot, 0.074);
    rod(g, iron, 0, 4.109, 0, 0.027, 1.913, 'y');
    hoists.push({ g, u });
  }
  const roadR = dual ? 72 : 32,
    sweep = dual ? 1.76 : 1.96,
    arcLen = roadR * sweep;

  // The two modules travel along the same centreline. Solve for the rear
  // station using the straight-line separation of the two turntables.
  function path(s, b = 0, y = G) {
    let ang = clamp(s / arcLen) * sweep,
      d = s - Math.min(arcLen, Math.max(0, s));
    return vec((roadR + b) * sin(ang) + cos(ang) * d, y, (roadR + b) * cos(ang) - roadR - sin(ang) * d);
  }
  const angle = (s) => clamp(s / arcLen) * sweep;
  function station(s, l, sign) {
    let base = path(s),
      lo = 0,
      hi = l * 1.7;
    for (let i = 0; i < 23; i++) {
      let m = (lo + hi) / 2;
      if (base.distanceTo(path(s + m * sign)) < l) lo = m;
      else hi = m;
    }
    return s + (sign * (lo + hi)) / 2;
  }
  function place(g, p, a, x = 0) {
    g.position.set(p.x - x * cos(a), 0, p.z + x * sin(a));
    g.rotation.y = a;
  }
  let seed = 509;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const hazards = [],
    trace = add(),
    startS = dual ? -128 : -109,
    finishS = arcLen + (dual ? 161 : 107);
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
  if (!tel) {
    strip(land, -5, 5, 0.004, 0.004, 0x48515c);
    for (let sign of sides) {
      strip(land, sign * 5, sign * 6.4, 0, -0.081, 0x918b79);
      strip(land, sign * 4.65, sign * 4.812, 0.029, 0.029, 0xf2f0dc);
      strip(
        land,
        sign * 6.4,
        sign * (sign > 0 ? 67 : roadR - 0.2),
        -0.081,
        sign > 0 && up ? -4 : 0,
        up ? 0x5e7250 : 0x779579,
      );
    }
    for (let s = startS; s < finishS; s += 5.1) stampRoad(s, 2.62, 0.168, 0, 0xffce61);
    for (let s = startS; s < finishS; s += 5.5)
      for (let b of [-5.47, 5.47]) {
        let p = path(s, b);
        panel(land, 0xe4e4df, p.x, G + 0.371, p.z, 0.167, 0.842, 0.159);
        panel(land, 0xbc3324, p.x, G + 0.605, p.z, 0.177, 0.126, 0.171);
      }
    if (up) {
      for (let s = -72; s < arcLen + 85; s += 4.3) {
        let p = path(s, -13 - rnd() * 4, G - 0.74);
        ridge(land, p, 4.371 + rnd() * 2.04, 4.22 + rnd() * 6, [0x827e70, 0x706659, 0x68726b][Math.floor(rnd() * 3)]);
        if (s < 0 || s > arcLen || Math.floor(s) % 2 === 0)
          tree(land, path(s, -8 - rnd() * 2, G - 0.14), 3 + rnd() * 4);
      }
      for (let j = 0; j < 96; j++) {
        let s = -72 + rnd() * (arcLen + 156);
        tree(land, path(s, 13 + rnd() * 24, G - 1.291), 3.12 + rnd() * 5);
      }
      for (let s = -78; s < arcLen + 76; s += 13)
        ridge(land, path(s, -26, G - 1.8), 8 + rnd() * 4, 10 + rnd() * 10, 0x5c7065);
      for (let s = 0; s < arcLen; s += 3) {
        let p = path(s, 5.83, G + 0.679),
          q = path(Math.min(arcLen, s + 3), 5.83, G + 0.679);
        beamLink(land, alloy, p.toArray(), q.toArray(), 0.089);
        rod(land, gun, p.x, G + 0.32, p.z, 0.067, 0.731, 'y', 8);
      }
      for (let [s, h, b, kind] of [
        [8, 9.2, 9.5, '松树'],
        [31, 7.4, 10.2, '岩体'],
      ]) {
        let p = path(s, b, G - 0.16);
        if (s === 8) tree(land, p, h, true);
        else ridge(land, p, 3.337, h, 0xa38160);
        hazards.push({ p, h, kind });
        let mark = turning(
          land,
          orange,
          [
            [3.623, 0],
            [3.796, 0],
          ],
          0,
          TAU,
          52,
        );
        mark.rotation.x = -Math.PI / 2;
        mark.position.set(p.x, G + 0.11, p.z);
      }
    } else {
      for (let i = 0; i < 60; i++) {
        let s = startS + rnd() * (finishS - startS);
        tree(land, path(s, 10 + rnd() * 12, G - 0.13), 2 + rnd() * 3);
      }
    }
    packParts(land);
    land.traverse((o) => {
      o.castShadow = false;
    });
  }
  let manualFrame = false,
    traceBars = [];
  if (up)
    for (let k = 0; k < 26; k++) {
      let o = panel(trace, 0xdb302b, 0, 0, 0, 1, 0.165, 0.179);
      o.material.emissive.setHex(0xad1d25);
      o.castShadow = false;
      traceBars.push(o);
    }
  let showGuide = true,
    bent = 0,
    carP = vec(0, 0, 0),
    rearP = vec(0, 0, 0),
    cabP = vec(0, 0, 0),
    tip = vec(0, 0, 0),
    hub = vec(0, 0, 0),
    spanDist = 0,
    supHeight = 0,
    stationNow = 0,
    roadYaw = 0,
    hi = 0,
    theta = 0,
    backAngle = 0;
  // Each wheel spins about its own hub. Its parent also carries the axle
  // or cab, which must stay level as the vehicle turns.
  function wheelMotion(group) {
    const wheels = [];
    group.traverse((wheel) => {
      if (wheel.name === 'wheelAssembly') wheels.push(wheel);
    });
    return (distance) => {
      for (const wheel of wheels) wheel.rotation.z = -distance / wheel.children[0].scale.x;
    };
  }
  const rollRear = wheelMotion(rear);
  const rollFront = wheelMotion(unit);
  const rollTractor = wheelMotion(tractor);
  function setRoad() {
    const f = progress;
    if (up) {
      elev = 7 + 38 * smooth((f - 0.017) / 0.267) - 31 * smooth((f - 0.762) / 0.233);
      yaw = -18 * smooth((f - 0.17) / 0.26) + 18 * smooth((f - 0.64) / 0.253);
      roll = 54 * smooth((f - 0.103) / 0.3) - 54 * smooth((f - 0.661) / 0.303);
      phase = f < 0.25 ? '入弯举升' : f < 0.49 ? '抬高叶尖' : f < 0.76 ? '回转避障' : '出弯回正';
      stationNow = -23 + f * (arcLen + 67);
    } else {
      stationNow = -23 + f * (arcLen + spanDist + 44);
      phase =
        stationNow < 0
          ? '接近弯道'
          : stationNow < arcLen
            ? '前车入弯'
            : stationNow < arcLen + spanDist
              ? '后车跟随'
              : '出弯回正';
    }
  }
  function assemble() {
    spanDist = size * 0.72;
    if (road) setRoad();
    const dist = dual ? spanDist : tel ? extra + HX - RC : 0;
    let s = road ? stationNow : 0,
      backS = dual ? station(s, dist, -1) : s,
      frontS = road ? station(s, 6.38 - HX, 1) : 6.38 - HX;
    carP = road ? path(s, 0, 0) : vec(HX, 0, 0);
    rearP = road ? path(backS, 0, 0) : vec(HX - dist, 0, 0);
    cabP = road ? path(frontS, 0, 0) : vec(6.38, 0, 0);
    theta = road ? Math.atan2(carP.z - cabP.z, cabP.x - carP.x) : 0;
    headAngle = road ? angle(frontS) : 0;
    backAngle = dual && road ? angle(backS) : theta;
    let chord = dual && road ? Math.atan2(rearP.z - carP.z, carP.x - rearP.x) : theta;
    bent = (chord - backAngle) / rad;
    roadYaw = chord;
    place(tractor, cabP, headAngle, 6.38);
    place(unit, carP, theta, HX);
    place(rear, rearP, backAngle, RC);
    place(windHead, carP, chord);
    windHead.position.y = rootH;
    place(towerEnd, rearP, chord);
    const lifting = (1 - smooth((t - 0.078) / 0.735)) * 4.817;
    slew.rotation.y = yaw * rad;
    hinge.rotation.z = -elev * rad;
    rotor.position.set(pivotX - (up ? 0.834 : 0) * (1 - smooth((t - 0.813) / 0.143)), lifting, 0);
    rotor.rotation.x = roll * rad;
    foils.scale.x = size;
    rig.visible = t < 0.961 && !empty;
    spread.scale.x = size * 0.484;
    spread.position.set(-size * 0.392, 3.136, 0);
    for (let a of hoists) a.g.position.x = -a.u * size;
    let frac = Math.min(0.992, dist / size),
      min = 99,
      offset = 0;
    for (let j = 0; j < M; j++) {
      let pt = section(frac, (j * TAU) / M);
      min = Math.min(min, pt.y);
      offset += pt.z / M;
    }
    supHeight = rootH + min;
    saddle.position.set(0, supHeight, offset);
    for (let { col, s } of collars) tie(col, [0, D + 0.461, s * 0.841], [0, supHeight - 0.141, offset + s * 0.841]);
    for (let { body, piston, cap, s } of rams) {
      let a = vec(-1.932, -0.827, s * 1.056),
        b = vec(-1.124, -0.168, s * 1.056).applyEuler(hinge.rotation),
        u = a.clone().lerp(b, 0.609);
      tie(body, a.toArray(), u.toArray());
      tie(piston, u.toArray(), b.toArray());
      tie(cap, a.clone().lerp(b, 0.56).toArray(), a.clone().lerp(b, 0.637).toArray());
    }
    let iso = mode === 'beam',
      only = apart;
    tractor.visible = unit.visible = !iso && !only;
    rear.visible = !iso;
    windHead.visible = !iso && !only;
    towerEnd.visible = !up && !iso && !only;
    rotor.visible = !empty;
    beam.visible = tel && !only;
    ground.visible = !road && !iso && !only;
    land.visible = road;
    trace.visible = up && road && showGuide;
    ground.position.x = (11 + rearP.x) / 2;
    ground.scale.x = (19 - rearP.x) / 16;
    for (let { g, pin, i } of bars) {
      let travel = Math.min(extra, i * stroke);
      g.position.set(6.8 - travel, D - 0.48 + (explode ? i * 0.979 : 0), 0);
      pin.position.z = explode || anim === 'extend' ? 0.975 : 0;
      pin.visible = explode || extra >= i * stroke;
      g.traverse((o) => {
        if (o.isMesh) {
          let yes = ghost && i < 5 && !explode;
          o.material.transparent = yes;
          o.material.opacity = yes ? 0.186 : 1;
          o.material.depthWrite = !yes;
          o.castShadow = !yes;
        }
      });
    }
    bridges.forEach((o, i) => {
      o.position.set(6.8 - (i + 1) * stroke, D - 0.126, 0);
      o.visible = !iso && extra > (i + 1) * stroke + 0.66;
    });
    for (let [g, i] of axles) {
      let sgn = Math.sign(g.position.z);
      g.rotation.y = road
        ? Math.atan((i - (lines - 1) / 2) * 1.29 * (backS >= 0 && backS < arcLen ? 1 / roadR : 0)) +
          backAngle -
          (dual ? backAngle : theta)
        : +by('steer').value * rad * (1 - i * 0.154);
      g.position.x = R + 0.777 + i * 1.29 + (apart ? (i - (lines - 1) / 2) * 0.509 : 0);
      g.position.z = dual ? 0 : sgn * (apart ? 2.06 : 0.828);
    }
    for (let child of rear.children) child.visible = !apart || axles.some(([o]) => o === child);
    const curvature = s >= 0 && s < arcLen ? 1 / roadR : 0;
    frontAx.forEach((o, k) => (o.rotation.y = road ? angle(s) - theta + Math.atan((k - 1) * 1.24 * curvature) : 0));
    rollRear(road ? backS : -extra);
    rollFront(road ? s : 0);
    rollTractor(road ? frontS : 0);
    skin.traverse((o) => {
      if (o.isMesh) {
        o.material.transparent = glass;
        o.material.depthWrite = !glass;
        o.material.opacity = glass ? 0.178 : 1;
        o.castShadow = !glass;
      }
    });
    windHead.updateMatrixWorld(true);
    hub = vec(0, 0, 0).applyMatrix4(rotor.matrixWorld);
    tip = section(1, 0).applyMatrix4(foils.matrixWorld);
    let xAxis = vec(cos(headAngle), 0, -sin(headAngle)),
      left = rearP.dot(xAxis) - (dual ? 2.24 : 4.14),
      right = cabP.dot(xAxis) + 4.24;
    hi = G + 4.0;
    if (!empty)
      for (let a of samples) {
        let p = a.clone().applyMatrix4(foils.matrixWorld),
          x = p.dot(xAxis);
        left = Math.min(x, left);
        right = Math.max(x, right);
        hi = Math.max(hi, p.y);
      }
    bodyLength = right - left;
    maxH = hi - G;
    tipH = tip.y - G;
    if (road && up) {
      trace.position.copy(carP);
      trace.position.y = rootH;
      trace.rotation.y = theta;
      traceBars.forEach((o, i) => {
        o.position.x = pivotX - (size * (i + 0.5)) / 26;
        o.scale.x = size / 41;
      });
    }
  }
  const $ = by,
    svg = host.querySelector('#tel-scale');
  function frameView(reset) {
    let w = canvas.clientWidth,
      h = canvas.clientHeight,
      a = w / Math.max(h, 1);
    let toward = (u, b, r) => vec(u, b, r).applyAxisAngle(vec(0, 1, 0), theta);
    let target = carP.clone(),
      dir = toward(0.46, 0.405, 1),
      width = 0,
      height = 0;
    const set = (q, d, l, b) => {
      target = q;
      dir = d;
      width = l;
      height = b;
    };

    if (mode === 'map') {
      let mid = path(arcLen * 0.5, 0, 0),
        m = sweep / 2;
      let run = dual ? spanDist + 30 : 57,
        edge = roadR * (1 - cos(m)) + run * sin(m);
      mid.addScaledVector(vec(sin(m), 0, cos(m)), -edge * 0.44);
      set(mid, vec(0.006 * sin(m), 1, 0.006 * cos(m)), 2.21 * (roadR * sin(m) + run * cos(m)), edge * 1.59);
    } else if (mode === 'beam')
      set(
        vec(0.565 - extra / 2, D + (explode ? 1.99 : -0.41), 0),
        vec(0.28, 0.42, 1),
        (12.47 + extra) * 1.18,
        explode ? 11.41 : 4.18,
      );
    else if (mode === 'cab')
      set(
        cabP.clone().add(vec(2.098, 0.09, 0).applyAxisAngle(vec(0, 1, 0), headAngle)),
        vec(1, 0.31, 0.816).applyAxisAngle(vec(0, 1, 0), headAngle),
        8.53,
        6.38,
      );
    else if (mode === 'hub')
      set(hub.clone(), vec(0.557, 0.22, 1).applyAxisAngle(vec(0, 1, 0), roadYaw + yaw * rad), 8.9, 7.71);
    else if (mode === 'joint')
      set(
        (up ? carP : rearP).clone().add(vec(0, up ? 0.65 : 1.1, 0)),
        toward(-0.478, 0.291, 1),
        up ? 9.2 : 10.708,
        7.83,
      );
    else if (mode === 'axle')
      set(
        rearP.clone().add(vec(0, -1.11, 0)),
        apart ? vec(0.124, 1, 0.227) : toward(-0.39, 0.236, 1),
        apart ? 14.5 : dual ? 7.52 : 11.49,
        apart ? 10.75 : 5.363,
      );
    else if (mode === 'tip') set(tip.clone().lerp(hub, 0.065), toward(0.22, 0.67, 1), size * 0.24, 7.36);
    else {
      if (mode === 'side') dir = toward(0, 0.001, 1);
      if (mode === 'top') dir = vec(0, 1, 0.002);
      if (mode === 'under') dir = toward(0.17, -1, 0.483);
      if (road && mode === 'follow')
        dir = up ? toward(0.585, 0.484, 1) : vec(0.37, 1, 0.738).applyAxisAngle(vec(0, 1, 0), roadYaw);
      if (mode === 'all' && up) dir = toward(0.313, 0.449, 1);
      const corners = [];
      for (let p of [cabP, carP, rearP]) {
        for (let y of [G, 2.2])
          for (let x of [-4.03, 4.514]) for (let z of [-1.62, 1.62]) corners.push(p.clone().add(toward(x, y, z)));
      }
      if (!empty) {
        for (let i = 0; i < samples.length; i += 4) corners.push(samples[i].clone().applyMatrix4(foils.matrixWorld));
        if (rig.visible)
          for (let u of [0.153, 0.631]) corners.push(vec(-size * u, 5.2, 0).applyMatrix4(rotor.matrixWorld));
      }
      const z = dir.clone().normalize(),
        x = vec(0, 1, 0).cross(z).normalize(),
        y = z.clone().cross(x).normalize();
      let lim = [x, y, z].map((q) => {
        let vals = corners.map((o) => o.dot(q));
        return [Math.min(...vals), Math.max(...vals)];
      });
      target = vec(0, 0, 0);
      [x, y, z].forEach((q, i) => target.addScaledVector(q, (lim[i][0] + lim[i][1]) / 2));
      width = (lim[0][1] - lim[0][0]) * (road ? 1.24 : 1.112);
      height = Math.max(8, (lim[1][1] - lim[1][0]) * (road ? 1.365 : 1.49));
    }
    let half = Math.max(width, height * a) * 0.5;
    camera.left = -half;
    camera.right = half;
    camera.top = half / a;
    camera.bottom = -half / a;
    camera.far = 980;
    if (reset || (road && mode === 'follow' && (anim === 'drive' || manualFrame))) {
      controls.target.copy(target);
      camera.position.copy(dir.normalize().multiplyScalar(386).add(target));
      if (reset) camera.zoom = 1;
    } else {
      camera.position.add(target.clone().sub(controls.target));
      controls.target.copy(target);
    }
    camera.updateProjectionMatrix();
    controls.update();
  }
  function annotate() {
    let html = '',
      w = canvas.clientWidth,
      h = canvas.clientHeight;
    const pos = (p) => {
      let a = p.clone().project(camera);
      return [((a.x + 1) * w) / 2, ((1 - a.y) * h) / 2];
    };
    const red = night ? '#ff9a99' : '#bd2435',
      green = night ? '#87e7dc' : '#126964';
    function word(x, y, txt, c) {
      let len = txt.length * 7.1 + 28;
      x = Math.max(len / 2 + 3, Math.min(w - len / 2 - 3, x));
      html +=
        '<rect x="' +
        (x - len / 2) +
        '" y="' +
        (y - 11) +
        '" rx="6" width="' +
        len +
        '" height="22" fill="var(--paper)" opacity=".94"/><text text-anchor="middle" x="' +
        x +
        '" y="' +
        (y + 4) +
        '" fill="' +
        c +
        '">' +
        txt +
        '</text>';
    }
    function line(p, q, Y, label, color) {
      let [x, y] = pos(p),
        [u, b] = pos(q);
      if (Math.abs(u - x) < 73 || Math.min(x, u) < 0 || Math.max(x, u) > w) return;
      html +=
        '<path d="M' +
        x +
        ' ' +
        y +
        'V' +
        Y +
        'H' +
        u +
        'V' +
        b +
        '" fill="none" stroke="' +
        color +
        '" stroke-dasharray="3 3" opacity=".61"/><path d="M' +
        x +
        ' ' +
        (Y - 6) +
        'v12m0 -6H' +
        u +
        'm0 -6v12" stroke="' +
        color +
        '"/>';
      word((u + x) / 2, Y, label, color);
    }
    if (!measure) {
      svg.innerHTML = '';
      return;
    }
    if (road && ['map', 'follow', 'all', 'top'].includes(mode)) {
      let marks = up
        ? hazards.map((o) => [o.p.clone().add(vec(0, o.h, 0)), o.kind])
        : [
            [carP, '前模块'],
            [rearP, '后模块'],
          ];
      for (let [p, name] of marks) {
        let [x, y] = pos(p);
        if (x < 0 || x > w || y < 90 || y > h - 33) continue;
        html += '<circle cx="' + x + '" cy="' + y + '" r="4.3" fill="#e24731" stroke="white"/>';
        word(x, y - 20, name, red);
      }
    } else if (apart) {
      for (let k = 0; k < lines; k++) {
        let [x, y] = pos(vec(rearP.x - ((lines - 1) / 2 - k) * 1.799, -1.55, 0));
        word(x, y, (dual ? '轴 ' : '线 ') + (lines - k), green);
      }
    } else if (mode === 'beam') {
      line(vec(-5.67 - extra, D, 0), vec(6.8, D, 0), Math.min(h * 0.808, h - 62), '伸出 ' + fmt(extra), green);
    } else if (!road && ['side', 'top', 'all', 'under'].includes(mode)) {
      if (tel)
        line(vec(R - extra, D, 0), vec(A, D, 0), Math.min(h * 0.799, h - 62), '挂车 ' + fmt(13.6 + extra), red);
      if (dual) line(carP, rearP, Math.min(h * 0.794, h - 62), '支点间距 ' + fmt(spanDist), red);
      if (!empty && !up && !rig.visible) line(hub, tip, Math.max(68, h * 0.218), '叶片 ' + size + ' m', green);
      if (up && !empty) {
        let [x, y] = pos(tip),
          [u, b] = pos(vec(tip.x, G, tip.z));
        if (x > 1 && x < w && Math.abs(b - y) > 40) {
          html += '<path d="M' + x + ' ' + y + 'L' + u + ' ' + b + '" stroke="' + red + '" stroke-dasharray="4 3"/>';
          word(x + 47, (y + b) / 2, '叶尖 ' + fmt(tipH), red);
        }
      }
    }
    svg.innerHTML = html;
  }
  function sync() {
    $('lengthM').textContent = fmt(bodyLength);
    $('heightM').textContent = fmt(maxH);
    $('tipM').textContent = empty ? '—' : fmt(tipH);

    $('size').value = size;
    $('len').textContent = size + ' m';
    $('hoist').value = t * 1000;
    $('hoistState').textContent = empty ? '空车' : t === 1 ? '已就位' : Math.round(100 * t) + '%';
    if (tel) {
      $('span').value = 13.6 + extra;
      $('spanVal').textContent = fmt(13.6 + extra);
      $('extra').textContent =
        '五级行程（米） ' +
        Array.from({ length: 5 }, (_, i) => (clamp(extra / stroke - i) * stroke).toFixed(2)).join(' / ');
    } else {
      $('progress').value = progress * 1000;
      $('phase').textContent = road ? phase : '展台模式';
    }
    if (up) {
      $('raise').value = elev;
      $('ang').textContent = deg(elev);
      $('yaw').value = yaw;
      $('yawtxt').textContent = deg(yaw);
      $('roll').value = roll;
      $('rolltxt').textContent = deg(roll);
    }
    $('loadmsg').textContent = empty
      ? '当前为空车，选择已装载可自动匹配支座。'
      : t < 0.961
        ? '拖动滑块可观察下放与对位。'
        : tel
          ? '支撑位置与叶片规格联动。调整挂车长度将自动卸货。'
          : dual
            ? '支点间距 ' + fmt(spanDist) + '，中间无连续主梁。'
            : '吊装从水平姿态开始。手动转向车头一侧时联动抬高，低角度举升前回正。';

    const legend = $('legend');
    legend.hidden = !road;
    legend.textContent = road
      ? phase +
        ' · ' +
        (up ? '举升 ' + deg(elev) + ' · 回转 ' + deg(yaw) : '支点 ' + fmt(spanDist) + ' · 后转盘 ' + deg(bent))
      : '';
    $('deg').textContent = road ? '随动' : deg(+$('steer').value);
    $('steer').disabled = road;
    for (let [id, val] of [
      ['glass', glass],
      ['xray', ghost],
      ['explode', explode],
      ['measure', measure],
      ['empty', empty],
      ['loaded', !empty && t === 1],
      ['map', mode === 'map'],
      ['follow', mode === 'follow'],
      ['wheels', apart],
      ['guide', road && showGuide],
    ])
      if ($(id)) $(id).ariaPressed = String(val);
    for (let [id, code, label] of [
      ['play', 'lift', '吊装演示'],
      ['route', 'drive', '过弯演示'],
      ['extend', 'extend', '自动伸缩'],
      ['elevate', 'elevate', '举升动画'],
      ['spin', 'spin', '回转动画'],
      ['pitch', 'pitch', '变桨动画'],
    ])
      if ($(id)) $(id).textContent = anim === code ? '暂停' : label;
  }
  function render(dt) {
    if (anim) {
      if (anim === 'extend') {
        extra += direction * dt * 5.65;
        if (extra >= travelLimit) {
          extra = travelLimit;
          direction = -1;
        }
        if (extra <= 0) {
          extra = 0;
          direction = 1;
        }
      }
      if (anim === 'lift') {
        t = Math.min(1, t + dt / 9);
        if (t === 1) anim = '';
      }
      if (anim === 'drive') {
        progress = Math.min(1, progress + dt / (up ? 26 : 25));
        if (progress >= 1) anim = '';
      }
      if (anim === 'elevate') {
        elev += direction * dt * 8;
        if (elev >= 60) {
          elev = 60;
          direction = -1;
        }
        if (elev <= 0) {
          elev = 0;
          direction = 1;
        }
      }
      if (anim === 'spin') yaw = ((yaw + 180 + dt * 19) % 360) - 180;
      if (anim === 'pitch') roll = ((roll + 180 + dt * 31) % 360) - 180;
      invalidate();
    }
    const q = [
      size,
      anim,
      t,
      empty,
      progress,
      road,
      mode,
      apart,
      extra,
      night,
      elev,
      yaw,
      roll,
      ghost,
      explode,
      measure,
      glass,
      showGuide,
      $('steer').value,
    ].join();
    if (stamp !== q) {
      stamp = q;
      assemble();
      sync();
      let key = [mode, apart, explode, road].join();
      frameView(key !== fitKey);
      manualFrame = false;
      fitKey = key;
      renderer.shadowMap.needsUpdate = true;
    }
    ground.visible = !road && mode !== 'beam' && !apart && camera.position.y > G;
    renderer.render(scene, camera);
    annotate();
  }

  function view(v) {
    if (v === 'follow' || v === 'map') {
      if (!road) {
        progress = 0;
        road = true;
        loaded();
        anim = '';
        if (up) showGuide = true;
      }
    } else if (road) {
      road = false;
      anim = '';
    }
    mode = v;
    apart = explode = false;
    ghost = v === 'beam';
    if (v === 'beam') {
      anim = '';
      road = false;
    }
    if (v === 'tip' && empty) {
      anim = '';
      loaded();
    }
    fitKey = stamp = '';
    invalidate();
  }
  function start(a) {
    anim = a;
    invalidate();
  }
  function loaded() {
    empty = false;
    t = 1;
    if (tel) extra = spanFor();
    invalidate();
  }
  function spanFor() {
    return Math.min(travelLimit, Math.max(0, size * 0.717 - HX + RC));
  }
  function studio() {
    road = false;
    anim = '';
    if (['map', 'follow', 'beam'].includes(mode) || apart) selectView('all');
    invalidate();
  }
  function flat() {
    studio();
    loaded();
    elev = yaw = roll = 0;
  }
  function free(x) {
    empty = true;
    extra = x;
    anim = '';
    t = 1;
    if (mode !== 'beam') selectView('all');
    invalidate();
  }
  function roadStart(m) {
    selectView(m);
  }
  $('size').oninput = () => {
    size = +$('size').value;
    if (!road) {
      studio();
      loaded();
    }
    invalidate();
  };
  if (tel) {
    $('span').oninput = () => free(+$('span').value - 13.6);
    $('short').onclick = () => free(0);
    $('long').onclick = () => free(travelLimit);
    $('extend').onclick = () => {
      if (anim === 'extend') start('');
      else {
        free(extra);
        direction = extra >= travelLimit ? -1 : extra <= 0 ? 1 : direction;
        start('extend');
      }
    };
  }
  $('hoist').oninput = () => {
    flat();
    t = +$('hoist').value / 1000;
    selectView('all');
  };
  $('play').onclick = () => {
    if (anim === 'lift') start('');
    else {
      let old = t;
      flat();
      t = old >= 1 ? 0 : old;
      selectView('all');
      start('lift');
    }
  };
  $('empty').onclick = () => {
    studio();
    empty = true;
    t = 1;
    selectView('all');
  };
  $('loaded').onclick = () => {
    studio();
    loaded();
    selectView('all');
  };
  $('glass').onclick = () => {
    if (empty) {
      anim = '';
      loaded();
    }
    if (mode === 'beam' || apart) selectView('all');
    glass = !glass;
    invalidate();
  };
  $('measure').onclick = () => {
    measure = !measure;
    invalidate();
  };
  $('steer').oninput = () => {
    if (apart || mode === 'beam') selectView('axle');
    invalidate();
  };
  $('wheels').onclick = () => {
    if (apart) {
      selectView('all');
      return;
    }
    studio();
    selectView('axle');
    apart = true;
    invalidate();
  };
  if (tel) {
    $('xray').onclick = () => {
      if (mode !== 'beam' || explode) selectView('beam');
      else ghost = !ghost;
      invalidate();
    };
    $('explode').onclick = () => {
      if (explode) {
        selectView('all');
        return;
      }
      selectView('beam');
      explode = true;
      ghost = false;
      invalidate();
    };
  } else {
    $('progress').oninput = () => {
      let f = +$('progress').value / 1000;
      anim = '';
      if (!road) roadStart('follow');
      progress = f;
      manualFrame = true;
      invalidate();
    };
    $('route').onclick = () => {
      if (anim === 'drive') {
        start('');
        return;
      }
      roadStart(mode === 'map' ? 'map' : 'follow');
      if (progress >= 1) progress = 0;
      start('drive');
    };
    $('map').onclick = () => roadStart('map');
    $('follow').onclick = () => roadStart('follow');
    $('exit').onclick = () => {
      studio();
      selectView('all');
    };
  }
  if (up) {
    function manual() {
      if (road) studio();
      if (empty || t < 1) loaded();
      anim = '';
      if (apart) selectView('all');
      invalidate();
    }
    $('raise').oninput = () => {
      manual();
      elev = +$('raise').value;
      if (Math.abs(yaw) > 137 && elev < 32) yaw = 0;
    };
    $('yaw').oninput = () => {
      manual();
      yaw = +$('yaw').value;
      if (Math.abs(yaw) > 137) elev = Math.max(elev, 32);
    };
    $('roll').oninput = () => {
      manual();
      roll = +$('roll').value;
    };
    for (let [id, a] of [
      ['elevate', 'elevate'],
      ['spin', 'spin'],
      ['pitch', 'pitch'],
    ])
      $(id).onclick = () => {
        if (anim === a) {
          start('');
          return;
        }
        manual();
        if (a === 'elevate') {
          yaw = 0;
          roll = 0;
          direction = elev >= 60 ? -1 : 1;
        }
        if (a === 'spin') elev = Math.max(elev, 32);
        start(a);
      };
    for (let [id, stake, b] of [
      ['pine', 8, 9.5],
      ['rock', 31, 10.2],
    ])
      $(id).onclick = () => {
        anim = '';
        roadStart('follow');
        showGuide = true;
        const off = Math.asin((6.38 - HX) / (2 * roadR));
        const mark = stake + roadR * (Math.acos((roadR * cos(off)) / (roadR + b)) - off);
        progress = (mark + 23) / (arcLen + 67);
        manualFrame = true;
        invalidate();
      };
    $('guide').onclick = () => {
      if (!road) {
        roadStart('follow');
        showGuide = true;
      } else showGuide = !showGuide;
      invalidate();
    };
  }
  $('reset').onclick = () => {
    anim = '';
    size = dual ? 84 : up ? 58 : 72;
    elev = up ? 24 : 0;
    roll = yaw = 0;
    progress = 0;
    road = false;
    glass = false;
    measure = true;
    $('steer').value = 0;
    loaded();
    selectView('all');
  };
  $('theme').onclick = () => {
    night = !night;
    host.classList.toggle('vr-night', night);
    engine.setTheme(night ? 'dark' : 'light');
    scene.background = new Be(night ? 0x141b28 : 0xf1f4f7);
    $('theme').textContent = night ? '浅色背景' : '深色背景';
    stamp = '';
    invalidate();
  };
  controls.maxDistance = 640;
  controls.minPolarAngle = 0.0005;
  renderer.shadowMap.autoUpdate = false;
  scene.background = new Be(0xf1f4f7);

  loaded();
  return {
    view,
    render,
    resize() {
      engine.resize();
      stamp = fitKey = '';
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
