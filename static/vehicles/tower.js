// Wind tower geometry and hoist kinematics adapted from the supplied T01, T02 and T03 exhibits.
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
    nickel,
    packParts,
    panel,
    rod,
    signal,
    steelBlue,
    tar,
    turning,
  } = kit;

  const studio = canvas.closest('.vr-studio');
  const by = (id) => studio.querySelector('#tw-' + id);
  const engine = _u(canvas, { frustumSize: 8, pixelRatioCap: software ? 1 : 1.8, software, still }),
    { scene, root, camera, renderer, controls } = engine;
  let invalidate = () => {};
  const {
    add,
    axle,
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
  // Flat and recessed trailers use three nested beams. The adapter vehicle
  // instead adjusts the spacing of two independent modules.
  const flat = studio.dataset.tower === 'flat',
    deep = studio.dataset.tower === 'deep',
    clip = studio.dataset.tower === 'adapter';
  const lines = 5,
    W = 1.69,
    G = -1.95,
    A = flat ? 7.6 : 3.55,
    B = flat ? 1.81 : deep ? -6.05 : -9.65,
    R = B - 7.81,
    J = flat ? 1.55 : -1.25,
    stroke = Number(studio.dataset.stroke),
    max = clip ? 14 : Number(studio.dataset.stages) * stroke,
    F = flat ? 7.1 : deep ? 3.25 : 3.05,
    base = flat ? 12.6 : deep ? 9 : 12,
    LIFT = deep ? 0.45 : clip ? 0.48 : 1.47,
    initialTravel = flat ? 5.4 : deep ? 4.2 : 8,
    paint = flat ? 0x244f79 : deep ? 0x096977 : 0x264778,
    gold = 0xe9a129,
    orange = 0xee9a14,
    shade = 0x344252,
    bed = add(),
    rear = add(),
    tail = add(rear),
    axles = [],
    coupling = add(tractor),
    jaw = add(tractor),
    bars = [],
    beamRoot = add(),
    timberMap = plankMap(),
    jack = [];
  let lift = LIFT,
    e = initialTravel,
    diam = 4.3,
    rigT = 1,
    empty = false,
    glass = false,
    split = false,
    shadeBeam = false,
    night = false,
    dims = true,
    view = 'all',
    motion = '',
    sign = 1,
    key = '',
    D = G + lift,
    len = base + e,
    C = 0,
    X = 0,
    seat = 0,
    rad = 0;
  function cylinder(g, x, y, z, x2, y2, r) {
    let b = add(g),
      pipe = add(b),
      shaft = add(b);
    b.position.set(x, y, z);
    rod(pipe, orange, 0, 0.28, 0, r, 0.56, 'y');
    for (let l of [0.05, 0.528]) rod(pipe, gun, 0, l, 0, r * 1.13, 0.055, 'y');
    rod(shaft, chrome, 0, -0.24, 0, r * 0.62, 0.48, 'y');
    rod(shaft, iron, 0, 0, 0, r * 1.06, 0.17);
    rod(b, gun, 0, 0, 0, r * 1.13, 0.19);
    const move = (u, v) => {
      let d = Math.hypot(u - x, v - y);
      b.rotation.z = Math.atan2(x - u, v - y);
      shaft.position.y = d;
      pipe.scale.y = Math.min(1, d * 1.18);
      shaft.scale.y = Math.max(0.64, d * 1.14);
    };
    move(x2, y2);
    return move;
  }
  if (!flat) {
    for (let s of sides) {
      let z = s * 0.92;
      cutPlate(coupling, paint, z, 0.178, [
        [3.59, -1.21],
        [3.64, -0.69],
        [4.52, 0.065],
        [4.91, 0.136],
        [7.48, 0.136],
        [7.58, -0.341],
        [4.92, -0.41],
        [4.08, -1.23],
      ]);
      for (let [a, b] of [
        [
          [3.62, -0.695],
          [4.52, 0.063],
        ],
        [
          [4.52, 0.063],
          [4.92, 0.141],
        ],
        [
          [4.92, 0.141],
          [7.52, 0.141],
        ],
        [
          [4.13, -1.16],
          [4.94, -0.421],
        ],
        [
          [4.94, -0.421],
          [7.51, -0.382],
        ],
      ])
        flange(coupling, steelBlue, z, 0.388, a, b, 0.055);
      for (let k = 0; k < 9; k++) panel(coupling, marine, 4.92 + k * 0.31, -0.117, z, 0.06, 0.476, 0.328);
      for (let k = 0; k < 14; k++) hexBolt(coupling, 4.88 + 0.187 * k, 0.047, s * 1.022, 0.024);
      panel(coupling, black, 6.34, -0.122, s * 1.116, 0.872, 0.198, 0.025);
      for (let k = 0; k < 5; k++)
        panel(coupling, gold, 6.03 + k * 0.149, -0.12, s * 1.134, 0.071, 0.181, 0.016).rotation.z = 0.41;
      for (let k = 0; k < 3; k++)
        hose(
          coupling,
          k === 1 ? red : tar,
          0.026,
          [3.82, -0.71, z],
          [4.01, -0.43, z],
          [4.57, 0.19 + k * 0.06, z],
          [5.27, 0.174, z],
        );
      for (let [x, y] of [
        [4.56, -0.214],
        [3.887, -0.869],
        [5.22, -0.151],
      ]) {
        rod(coupling, alloy, x, y, s * 1.065, 0.156, 0.127);
        rod(coupling, gun, x, y, s * 1.14, 0.084, 0.058);
        for (let k = 0; k < 6; k++)
          hexBolt(coupling, x + 0.118 * Math.sin(k * 1.047), y + 0.118 * Math.cos(k * 1.047), s * 1.138, 0.018);
      }
      panel(jaw, marine, 3.823, 0.301, z, 0.328, 0.78, 0.197, 0.036);
      panel(jaw, paint, 3.717, -0.065, z, 0.563, 0.234, 0.36, 0.044);
      rod(jaw, alloy, 3.624, -0.073, s * 1.107, 0.111, 0.166);
      rod(jaw, orange, 3.624, -0.073, s * 1.193, 0.075, 0.155);
      jack.push(cylinder(tractor, 4.36, -0.29, s * 1.206, 3.884, G + lift + 0.06, 0.083));
    }
    for (let x of [4.86, 5.63, 6.35, 7.32]) panel(coupling, paint, x, -0.092, 0, 0.216, 0.392, 1.84);
    panel(coupling, iron, 6.19, -0.604, 0, 2.28, 0.447, 1.287, 0.08);
    for (let i = 0; i < 17; i++) panel(coupling, nickel, 5.04 + 0.129 * i, 0.124, 0, 0.085, 0.061, 1.435);
    panel(jaw, gun, 3.824, 0.086, 0, 0.24, 0.27, 1.89);
    packParts(coupling);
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

  platform(tail, R, flat ? J - 0.01 : B - 0.92, W);
  tail.position.y = flat ? G + LIFT : -0.606;
  for (const s of sides) {
    if (deep) {
      let z = s * (W - 0.25);
      cutPlate(rear, paint, z, 0.265, [
        [B - 1.27, -0.695],
        [B - 0.898, -0.615],
        [B - 0.132, -1.235],
        [B, -1.731],
        [B - 0.479, -1.748],
        [B - 1.25, -1.143],
      ]);
      flange(rear, steelBlue, z, 0.389, [B - 0.929, -0.62], [B - 0.168, -1.248]);
      for (let k = 0; k < 5; k++) hexBolt(rear, B - 0.972 + 0.134 * k, -0.849 - 0.107 * k, z + s * 0.141, 0.035);
      jack.push(cylinder(rear, B - 1.04, -0.811, z + s * 0.181, B - 0.22, G + lift - 0.055, 0.082));
    }
    panel(rear, marine, (R + B - 1.16) / 2, flat ? -0.812 : -0.904, s * 0.51, B - R - 1.16, 0.275, 0.187);
    panel(rear, iron, R + 0.117, -1.165, s * 0.787, 0.186, 0.788, 0.115);
    panel(rear, black, R - 0.077, -0.941, s * 0.941, 0.112, 0.228, 0.731, 0.046);
    for (let k = 0; k < 3; k++)
      panel(rear, [lacquer, red, signal][k], R - 0.14, -0.94, s * (0.729 + 0.208 * k), 0.025, 0.143, 0.167, 0.013);
  }
  panel(rear, alloy, R, -1.555, 0, 0.154, 0.121, 2 * W - 0.16);
  for (let k = 0; k < lines; k++) {
    let x = R + 0.777 + k * 1.29;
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
  jaw.position.y = G + lift;
  const clamp = (x) => Math.min(1, Math.max(0, x)),
    ease = (x) => x * x * (3 - 2 * x),
    stage = (a, b) => ease(clamp((rigT - a) / (b - a))),
    fmt = (x) => x.toFixed(2) + ' m',
    nose = add(bed),
    aft = add(bed),
    pads = [],
    holders = [],
    ringEnds = [],
    tower = add(),
    shellSkin = add(tower),
    insides = add(tower),
    slings = add(),
    slingParts = [],
    arms = [];
  const tone = [0x20466a, 0xd18418, 0x087e82, 0xa63443],
    runway = flat ? 5.8 : 4.61;
  if (!clip) {
    platform(nose, J, A, W);
    if (deep) platform(aft, B, J - 0.01, W);
    for (let s of sides) {
      for (let i = 0; i <= 3; i++) {
        let g = add(beamRoot),
          w = 0.589 - i * 0.122,
          bh = (flat ? 0.491 : 0.321) - i * (flat ? 0.086 : 0.058),
          l = runway - i * 0.079,
          col = tone[i];
        for (let k of sides) {
          panel(g, col, l / 2, 0, k * (w / 2 - 0.011), l, bh, 0.021);
          panel(g, col, l / 2, k * (bh / 2 - 0.01), 0, l, 0.019, w);
          panel(g, gun, 0.081, 0, k * (w / 2 + 0.006), 0.162, bh + 0.021, 0.032);
          for (let x = 0.195; x < l - 0.092; x += stroke / 12) {
            rod(g, nickel, x, 0, k * (w / 2 + 0.004), 0.057, 0.011);
            rod(g, tar, x, 0, k * (w / 2 + 0.012), 0.042, 0.013);
            panel(g, chrome, x + 0.081, 0, (k * w) / 2, 0.012, 0.043, 0.011);
          }
        }
        packParts(g);
        let pin = add(g);
        if (i < 3) {
          rod(pin, nickel, 0.195, 0, 0, 0.036, w + 0.169);
          rod(pin, orange, 0.195, 0, s * (w / 2 + 0.077), 0.072, 0.098, 'z', 8);
        }
        bars.push({ g, pin, i, s });
      }
      for (let a of flat ? [2.73, 4.17] : []) {
        panel(nose, iron, a, -0.443, s * 1.032, 0.152, 0.681, 0.194);
        panel(nose, alloy, a, -0.91, s * 1.032, 0.112, 0.284, 0.133);
        panel(nose, tar, a, -1.083, s * 1.032, 0.314, 0.06, 0.269);
      }
      if (flat) {
        panel(nose, paint, 6.049, -0.328, s * 0.568, 2.981, 0.384, 0.189);
        panel(nose, nickel, 3.038, -0.783, s * 1.376, 2.819, 0.127, 0.054);
        panel(nose, iron, 2.97, -0.479, s * 1.143, 2.23, 0.388, 0.372, 0.041);
      }
    }
    if (flat) rod(nose, iron, 6.41, -0.468, 0, 0.483, 0.198, 'y');
    for (let i = 1; i < 3; i++) {
      let g = add(bed);
      panel(g, paint, 0, -0.124, 0, 0.437, 0.235, 3.35);
      for (let j = -2; j <= 2; j++) panel(g, alloy, j * 0.074, 0.002, 0, 0.055, 0.019, 3.21);
      pads.push(g);
    }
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
  for (let i = 0; i < 2; i++) {
    let g = add(tower),
      dir = i ? -1 : 1;
    // Each hole connects the inner and outer faces through a cylindrical bore.
    const plate = [],
      bores = [],
      qi = [],
      bi = [];
    function quad(p, k, a, b, c, d) {
      let j = p.length;
      p.push(a, b, c, d);
      k.push(j, j + 1, j + 2, j, j + 2, j + 3);
    }
    const vec = (x, r, a) => new L(x, r * Math.cos(a), r * Math.sin(a));
    for (let j = 0; j < 64; j++) {
      let a = (j * Math.PI) / 32,
        half = Math.PI / 64;
      function edge(k, x, hole) {
        let t = (k % 24) / 6,
          l = Math.floor(t),
          u = t - l;
        if (hole) {
          let b = (k / 24 - 0.125) * Math.PI * 2;
          return vec(x, 0.9365, a).add(vec(0, 0.0186, a + b));
        }
        return vec(
          x,
          l === 0 ? 1 : l === 1 ? 1 - 0.127 * u : l === 2 ? 0.873 : 0.873 + 0.127 * u,
          a + half * (l === 0 ? 2 * u - 1 : l === 1 ? 1 : l === 2 ? 1 - 2 * u : -1),
        );
      }
      for (let k = 0; k < 24; k++) {
        let p = 0.049,
          q = -p;
        for (let side of [p, q])
          quad(
            plate,
            qi,
            edge(k, side, false),
            edge(k + 1, side, false),
            edge(k + 1, side, true),
            edge(k, side, true),
          );
        quad(bores, bi, edge(k, p, true), edge(k, q, true), edge(k + 1, q, true), edge(k + 1, p, true));
        if (k < 6 || (k >= 12 && k < 18))
          quad(plate, qi, edge(k, p, false), edge(k, q, false), edge(k + 1, q, false), edge(k + 1, p, false));
      }
    }
    gridSkin(g, 0xa5b5bf, plate, qi);
    gridSkin(g, gun, bores, bi);
    ring(g, alloy, dir * 0.046, 0.885, 0.015, 0.023);
    for (let j = 0; j < 12; j++)
      radial(g, 0x657a88, -dir * 0.096, 0, 0, (j * Math.PI) / 6, 0.884, 0.991, 0.013, 0.093);
    packParts(g);
    ringEnds.push(g);
  }
  const outer = turning(
    shellSkin,
    0xc1ced5,
    [
      [0.84, 0],
      [0.869, -0.18],
      [0.949, -0.68],
      [1, -1],
    ],
    0,
    Math.PI * 2,
    128,
  );
  outer.rotation.y = Math.PI / 2;
  const inner = turning(
    shellSkin,
    0x556673,
    [
      [0.979, -1],
      [0.819, 0],
    ],
    0,
    Math.PI * 2,
    128,
  );
  inner.rotation.y = Math.PI / 2;
  for (let t of [0.066, 0.275, 0.49, 0.705, 0.92]) {
    let r = 0.84 + 0.16 * t;
    ring(insides, alloy, -t, r - 0.018, 0.028, 0.006);
    ring(insides, 0x96a6ae, -t, r + 0.003, 0.007, 0.002);
  }
  for (let t of [0.1, 0.124, 0.876, 0.9])
    ring(insides, flat ? 0x216585 : deep ? 0x008b89 : 0xd07522, -t, 0.845 + 0.16 * t, 0.009, 0.012);
  for (let s of sides) beamLink(insides, gun, [-0.042, -0.794, s * 0.106], [-0.959, -0.939, s * 0.106], 0.008);
  for (let j = 0; j < 42; j++) rod(insides, alloy, -0.044 - j * 0.022, -0.795 - 0.00349 * j, 0, 0.006, 0.23);
  packParts(insides);
  for (let i = 0; i < 2; i++) {
    const dir = i ? -1 : 1;
    if (!clip) {
      let support = add(),
        arc = add(),
        legs = [];
      panel(support, paint, 0, 0.077, 0, 1.05, 0.153, 3.197, 0.027);
      for (let s of sides) {
        panel(support, gun, 0, 0.158, s * 1.322, 0.826, 0.102, 0.359);
        for (let k = 0; k < 5; k++) rod(support, chrome, -0.321 + 0.159 * k, 0.221, s * 1.338, 0.036, 0.033, 'y', 6);
        let post = add(support);
        panel(post, paint, 0, 0.5, 0, 0.594, 1, 0.156);
        for (let x of [-0.29, 0.29]) panel(post, steelBlue, x, 0.5, 0, 0.056, 1, 0.326);
        panel(post, orange, 0, 0.49, 0.089 * s, 0.159, 0.61, 0.026);
        legs.push(post);
      }
      for (let x of [-0.334, 0.334]) ring(arc, paint, x, 1.122, 0.092, 0.105, -2.324, 1.506);
      ring(arc, steelBlue, 0, 1.065, 0.053, 0.719, -2.324, 1.506);
      ring(arc, tar, 0, 1.017, 0.017, 0.685, -2.324, 1.506);
      for (let j = -5; j <= 5; j++) radial(arc, alloy, 0, 0, 0, Math.PI + j * 0.141, 1.059, 1.109, 0.027, 0.779);
      packParts(support);
      packParts(arc);
      holders.push({ support, arc, legs, i });
    } else {
      let g = add(),
        carrier = add(g),
        forks = [];
      panel(g, paint, dir * 0.711, 0.21, 0, 1.197, 0.373, 2.743, 0.046);
      rod(g, iron, dir * 0.824, 0.077, 0, 0.781, 0.178, 'y', 48);
      for (let s of sides) {
        panel(g, paint, dir * 0.589, 1.053, s * 0.715, 0.348, 1.896, 0.254);
        panel(g, orange, dir * 0.798, 0.781, s * 1.043, 0.186, 1.335, 0.212);
        rod(g, chrome, dir * 0.798, 1.718, s * 1.043, 0.064, 1.124, 'y');
        beamLink(g, gun, [dir * 1.187, 0.256, s * 1.221], [dir * 0.569, 1.594, s * 0.703], 0.095);
        for (let k = 0; k < 9; k++) bolt(g, dir * 0.585, 0.436 + k * 0.161, s * 0.851, 0.034);
      }
      panel(carrier, paint, dir * 0.338, 0, 0, 0.341, 1.574, 1.749, 0.087);
      rod(carrier, iron, dir * 0.509, 0, 0, 0.586, 0.228, 'x', 48);
      rod(carrier, gold, dir * 0.661, 0, 0, 0.289, 0.135, 'x', 36);
      for (let k = 0; k < 12; k++)
        rod(
          carrier,
          chrome,
          dir * 0.641,
          0.473 * Math.cos(k * 0.524),
          0.473 * Math.sin(k * 0.524),
          0.044,
          0.079,
          'x',
          6,
        );
      for (let a of [0.61, 1.89, Math.PI * 2 - 1.89, Math.PI * 2 - 0.61]) {
        let arm = add(carrier),
          shoe = add(arm),
          reach = add(arm);
        arm.rotation.x = a;
        panel(arm, paint, dir * 0.272, 0.678, 0, 0.297, 1.3, 0.395);
        panel(reach, nickel, dir * 0.276, 0.5, 0, 0.218, 1, 0.258);
        panel(shoe, orange, dir * 0.141, 0, 0, 0.205, 0.232, 0.487, 0.035);
        panel(shoe, gun, -dir * 0.015, -0.102, 0, 0.322, 0.082, 0.416);
        panel(shoe, orange, -dir * 0.111, -0.039, 0, 0.079, 0.173, 0.413);
        for (let s of sides) rod(shoe, chrome, dir * 0.27, 0, s * 0.157, 0.052, 0.091, 'x', 8);
        packParts(shoe);
        forks.push({ shoe, reach });
      }
      packParts(carrier);
      packParts(g);
      arms.push({ g, carrier, forks, dir, i });
    }
  }
  const yoke = add(slings);
  panel(yoke, orange, 0, 0, 0, 1, 0.206, 0.257);
  for (let k = 0; k <= 16; k++) panel(yoke, 0x3b4650, -0.492 + 0.0615 * k, 0, 0.132, 0.009, 0.202, 0.012);
  packParts(yoke);
  for (let i = 0; i < 2; i++) {
    let g = add(slings);
    ring(g, 0xe58b13, 0, 1.036, 0.032, 0.232, -Math.PI, Math.PI);
    let ropes = [];
    for (let s of sides) {
      let cable = rod(slings, orange, 0, 0, 0, 0.046, 1, 'y');
      ropes.push([s, cable]);
    }
    let hook = add(slings);
    panel(hook, gun, 0, 0.094, 0, 0.309, 0.292, 0.306, 0.05);
    rod(hook, orange, 0, 0.089, 0, 0.118, 0.342);
    rod(hook, iron, 0, 0.886, 0, 0.027, 1.33, 'y');
    let spread = panel(hook, orange, 0, -0.068, 0, 0.181, 0.162, 2.15);
    slingParts.push({ g, ropes, hook, i, spread });
  }
  const garages = [];
  if (clip) {
    for (let i = 0; i < 2; i++) {
      let q = add();
      panel(q, paint, 0, 0, 0, 2.048, 0.296, 2.529, 0.052);
      for (let s of sides) {
        panel(q, steelBlue, 0, 0.128, s * 1.28, 2.077, 0.068, 0.17);
        for (let j = 0; j < 7; j++) {
          panel(q, j % 2 ? chrome : red, -0.854 + j * 0.285, 0, s * 1.278, 0.233, 0.057, 0.019);
          hexBolt(q, -0.854 + j * 0.285, -0.081, s * 1.29, 0.015);
        }
      }
      packParts(q);
      garages.push(q);
    }
  }
  const wheelAxles = [];
  rear.traverse((o) => {
    if (o.name === 'wheelAssembly') wheelAxles.push(o.parent);
  });
  let apart = false,
    opened = 0,
    height = 0,
    overhead = 0,
    focus = '',
    oldStyle = '';
  const mean = () => F - len / 2;
  function layout() {
    rad = diam / 2;
    len = base + e;
    D = G + lift;
    X = F - len;
    let gap = clip ? 0.425 * (1 - stage(0.62, 0.84)) : 0;
    opened = gap;
    let liftOff = empty ? 0 : 2.72 * (1 - stage(0.055, 0.615));
    seat = clip ? D : D + 0.373;
    C = seat + rad + liftOff;
    height = C - G + rad;
    overhead = C + rad + 1.588 + stage(0.895, 1) * 1.441;
    let visibility = rigT < 0.995 && !empty;
    let isolate = view === 'beam' && !clip,
      only = view === 'axle' && apart,
      struct = isolate || only;
    rear.position.x = -e - gap;
    tractor.position.x = gap;
    rear.visible = !isolate;
    tractor.visible = !struct && view !== 'end';
    bed.visible = !struct && !clip;
    beamRoot.visible = !clip && !only;
    if (flat) {
      tail.position.y = D;
      bed.position.y = D;
    } else if (deep) {
      bed.position.y = D;
      jaw.position.y = D;
      aft.position.x = -e;
      jack.forEach((f, k) => (k < 2 ? f(3.884, D + 0.056) : f(B - 0.22, D - 0.062)));
    } else {
      jaw.position.y = -0.719;
      jack.forEach((f) => f(3.884, -0.668));
      garages.forEach((g, i) => {
        g.visible = !struct;
        g.position.set(i ? X - gap - 1.019 : F + gap + 1.014, -0.679, 0);
      });
    }
    for (let [a, k] of axles) {
      a.rotation.y = ((+by('steer').value * Math.PI) / 180) * (1 - k * 0.205);
      let s = Math.sign(a.position.z);
      a.position.z = s * (apart ? 1.92 : 0.828);
      a.position.x = R + 0.777 + k * 1.29 + (apart ? (k - 2) * 0.46 : 0);
    }
    for (let o of wheelAxles) o.rotation.z = (e + gap) / 0.423;
    if (only) for (let child of rear.children) child.visible = axles.some(([a]) => a === child);
    else for (let child of rear.children) child.visible = true;
    let matkey = [shadeBeam, split, glass].join();
    bars.forEach(({ g, pin, s, i }) => {
      let dis = Math.min(e, i * stroke);
      g.position.set(J - dis, D - (flat ? 0.31 : 0.193) + (split ? i * 0.967 : 0), s * (split ? 1.097 : 0.847));
      let f = clamp((e - i * stroke) / stroke);
      pin.position.z =
        s *
        (split || (f > 0.001 && f < 0.999 && (motion === 'move' || Math.abs(f * 12 - Math.round(f * 12)) > 0.006))
          ? 0.827
          : 0);
      pin.visible = split || i === 0 || e >= i * stroke;
      if (matkey !== oldStyle)
        g.traverse((m) => {
          if (m.isMesh) {
            let q = !split && shadeBeam && i < 3;
            m.material.transparent = q;
            m.material.opacity = q ? 0.22 : 1;
            m.material.depthWrite = !q;
            m.castShadow = !q;
          }
        });
    });
    pads.forEach((p, i) => {
      p.position.x = J - (i + 1) * stroke;
      p.visible = e > (i + 1) * stroke + 0.27;
    });
    tower.position.set(F, C, 0);
    tower.visible = !struct && !empty;
    shellSkin.scale.set(len, rad, rad);
    insides.scale.set(len, rad, rad);
    for (let i = 0; i < 2; i++) {
      let r = rad * (i ? 1 : 0.84);
      ringEnds[i].position.x = i ? -len : 0;
      ringEnds[i].scale.set(1, r, r);
    }
    if (matkey !== oldStyle)
      shellSkin.traverse((o) => {
        if (o.isMesh) {
          o.material.transparent = glass;
          o.material.opacity = glass ? 0.145 : 1;
          o.material.depthWrite = !glass;
          o.castShadow = !glass;
        }
      });
    oldStyle = matkey;
    for (let { support, arc, legs, i } of holders) {
      let x = i ? X + 1.036 : F - 1.036,
        r = rad * (0.84 + (0.16 * (F - x)) / len);
      support.visible = arc.visible = !struct;
      support.position.set(x, D, 0);
      arc.position.set(x, seat + rad, 0);
      arc.scale.set(1, r, r);
      legs.forEach((leg, j) => {
        leg.position.set(0, 0.1, (j ? 1 : -1) * r * 0.572);
        leg.scale.y = rad + 0.272 - r * 0.857;
      });
    }
    for (let { g, carrier, forks, dir, i } of arms) {
      let r = rad * (i ? 1 : 0.84),
        x = i ? X : F,
        spread = clip && split ? 0.793 : 0;
      g.visible = !struct;
      g.position.set(x + dir * (gap + spread), -0.533, 0);
      carrier.position.y = seat + rad + 0.533;
      for (let { reach, shoe } of forks) {
        let radius = 0.928 * r - 0.226 * (1 - stage(0.825, 0.913));
        reach.scale.y = radius;
        shoe.position.y = radius;
        shoe.position.x = dir * (0.135 * (1 - stage(0.754, 0.862)) + (split ? 0.293 : 0));
      }
    }
    slings.visible = visibility && !struct;
    yoke.position.set(mean(), overhead, 0);
    yoke.scale.x = len * 0.584;
    for (let { g, ropes, hook, i, spread } of slingParts) {
      let u = i ? 0.78 : 0.22,
        x = F - u * len,
        r = rad * (0.84 + 0.16 * u);
      g.position.set(x, C, 0);
      g.scale.set(1, r, r);
      hook.position.set(x, overhead, 0);
      spread.scale.z = r;
      for (let [s, o] of ropes) tie(o, [x, C, s * 1.025 * r], [x, overhead - 0.065, s * 1.025 * r]);
      g.visible = rigT < 0.895;
      ropes.forEach(([, o]) => (o.visible = g.visible));
    }
    ground.position.x = (11 + R - e) / 2;
    ground.scale.x = (21 - R + e) / 17;
  }

  const svg = studio.querySelector('#tel-scale'),
    topPanel = by('phase');
  function pose(reset) {
    let r = R - e - opened,
      mid = (r + 11.36) / 2,
      w = (12.6 - r) * 1.092;
    let elevated = slings.visible,
      high = elevated ? overhead + 1.72 : empty ? (clip ? seat + rad * 1.88 : 2.31) : Math.max(C + rad, 2.2),
      y = (high + G) / 2;
    let bh = (high - G) * 1.49 + 1.24;
    const p = {
      all: [[mid, y, 0], [-0.48, 0.37, 1], w, bh + 2.7],
      side: [[mid, y, 0], [0, 0.001, 1], w, bh],
      top: [[mid, 0, 0], [0, 1, 0.001], w, 9.15],
      under: [[mid, -0.53, 0], [0.255, -1, 0.58], w, 10.14],
      cab: [[8.55, 0.056, 0.15], [1, 0.29, 0.744], 8.749, 6.48],
      end: [[X, C, 0], [-1, 0.001, 0.001], diam * 1.91, diam * 1.54 + 1.16],
      support: [
        [X + (clip ? -0.38 : 1.054), seat + (clip ? rad * 0.788 : 0.66), 0.47],
        [-0.687, 0.36, 1],
        clip ? 9.3 : 7.68,
        clip ? 8.02 : 5.66,
      ],
      beam: [
        [J + (runway - e) / 2, D + (split ? 1.207 : 0), 0],
        [0.263, 0.448, 1],
        (runway + e) * 1.216,
        split ? 8.46 : 5.87,
      ],
      axle: [
        [r + 3.35, -1.204, 0],
        apart ? [0.267, -1, 0.449] : [-0.39, 0.208, 1],
        apart ? 12.68 : 10.12,
        apart ? 9.74 : 5.86,
      ],
    };
    let [c, d, width, height] = p[view],
      a = canvas.clientWidth / Math.max(1, canvas.clientHeight),
      half = Math.max(width, height * a) / 2;
    camera.left = -half;
    camera.right = half;
    camera.top = half / a;
    camera.bottom = -half / a;
    camera.far = 210;
    if (reset) {
      controls.target.set(...c);
      camera.position
        .set(...d)
        .normalize()
        .multiplyScalar(74)
        .add(controls.target);
      camera.zoom = 1;
    } else {
      camera.position.add(new L(...c).sub(controls.target));
      controls.target.set(...c);
    }
    camera.updateProjectionMatrix();
    controls.update();
  }
  function marks() {
    if (!dims) {
      svg.innerHTML = '';
      return;
    }
    const w = canvas.clientWidth,
      b = canvas.clientHeight,
      c = night ? '#ff95a2' : '#b52134',
      t = night ? '#74ece4' : '#046971';
    let str = '';
    function pos(x, y, z = 0) {
      let q = new L(x, y, z).project(camera);
      return [((1 + q.x) * w) / 2, ((1 - q.y) * b) / 2];
    }
    function label(x, y, s, color) {
      let k = s.length * 7.31 + 26;
      x = Math.max(k / 2 + 3, Math.min(x, w - k / 2 - 3));
      return (
        '<rect x="' +
        (x - k / 2) +
        '" y="' +
        (y - 11) +
        '" rx="5" width="' +
        k +
        '" height="22" fill="var(--paper)"/><text text-anchor="middle" x="' +
        x +
        '" y="' +
        (y + 4) +
        '" fill="' +
        color +
        '">' +
        s +
        '</text>'
      );
    }
    function span(a, d, h, s, col) {
      let x = a[0],
        u = d[0];
      if (Math.abs(x - u) < 43 || Math.min(x, u) < 0 || Math.max(x, u) > w) return;
      str +=
        '<path d="M' +
        x +
        ' ' +
        a[1] +
        'V' +
        h +
        'H' +
        u +
        'V' +
        d[1] +
        '" stroke="' +
        col +
        '" fill="none" stroke-dasharray="3 3" opacity=".7"/><path d="M' +
        x +
        ' ' +
        (h - 5) +
        'v10m0 -5H' +
        u +
        'm0 -5v10" stroke="' +
        col +
        '"/>' +
        label((x + u) / 2, h, s, col);
    }
    function upright(a, d, s, col) {
      let x = a[0];
      str +=
        '<path d="M' +
        x +
        ' ' +
        a[1] +
        'V' +
        d[1] +
        'm-5 0h10M' +
        (x - 5) +
        ' ' +
        a[1] +
        'h10" stroke="' +
        col +
        '"/>' +
        label(x + (x > w * 0.65 ? -45 : 45), (a[1] + d[1]) / 2, s, col);
    }
    if (['all', 'side', 'top', 'under'].includes(view)) {
      let x = flat ? R - e : deep ? B - e : X - opened,
        u = flat ? A : deep ? A : F + opened;
      span(
        pos(x, D),
        pos(u, D),
        Math.min(b * 0.808, b - 61),
        (flat ? '挂车 ' : deep ? '凹心段 ' : '端距 ') + fmt(u - x),
        c,
      );
      if (!empty && view !== 'under' && !slings.visible)
        span(pos(X, C + rad), pos(F, C + 0.84 * rad), Math.max(68, b * 0.213), '筒长 ' + fmt(len), t);
      if (!empty && view === 'side') upright(pos(X - 0.328, G), pos(X - 0.328, C + rad), '高 ' + fmt(height), c);
    } else if (view === 'end') upright(pos(X, C - rad), pos(X, C + rad), 'Ø ' + fmt(diam), t);
    else if (view === 'beam')
      span(pos(J - e, D), pos(J + runway, D), Math.min(b * 0.81, b - 61), '梁组 ' + fmt(runway + e), t);
    else if (view === 'axle' && apart) {
      for (let k = 0; k < 5; k++) {
        let [x, y] = pos(R - e - opened + 0.777 + k * 1.29 + (k - 2) * 0.46, -1.53, 0);
        str += label(x, y, '线 ' + (5 - k), t);
      }
    }
    svg.innerHTML = str;
  }
  function refresh() {
    by('lengthM').textContent = fmt(flat ? 13.6 + e : deep ? 9.6 + e : len + 2 * opened);
    by('diaM').textContent = (diam * 0.84).toFixed(2) + ' / ' + diam.toFixed(2);
    by('heightM').textContent = empty ? '—' : fmt(height);
    by('len').textContent = fmt(len);
    by('diamVal').textContent = fmt(diam);
    by('travelVal').textContent = clip ? fmt(len) : '+' + fmt(e);
    by('tubeLen').value = len;
    by('dia').value = diam;
    by('travel').value = clip ? len : e;
    by('time').value = rigT * 1000;
    by('lift').value = lift;
    by('liftVal').textContent = fmt(lift);
    by('deg').textContent = by('steer').value + '°';
    by('extra').textContent = clip
      ? '前后模块独立调距，中间由塔筒连接。'
      : '三级行程　' +
        [0, 1, 2]
          .map((k) => clamp((e - k * stroke) / stroke) * stroke)
          .map((x) => x.toFixed(2))
          .join(' / ') +
        ' m';
    topPanel.textContent = empty
      ? '空车'
      : rigT < 0.055
        ? '悬吊待落'
        : rigT < 0.615
          ? '垂直下放'
          : rigT < 0.895
            ? clip
              ? '法兰对接'
              : '鞍座承托'
            : rigT < 0.995
              ? '吊具撤离'
              : '已就位';
    by('play').textContent = motion === 'hoist' ? '暂停' : rigT > 0 && rigT < 1 && !empty ? '继续吊装' : '吊装演示';
    by('auto').textContent = motion === 'move' ? '暂停' : clip ? '自动调距' : '自动伸缩';

    by('time').setAttribute('aria-valuetext', topPanel.textContent);
    for (let [id, val] of [
      ['glass', glass],
      ['xray', clip ? view === 'support' && glass && !split : shadeBeam],
      ['split', split],
      ['dims', dims],
      ['wheels', apart],
      ['clear', empty],
    ])
      by(id).ariaPressed = String(val);
  }
  function render(dt) {
    if (motion === 'hoist') {
      rigT = Math.min(1, rigT + dt / 9);
      if (rigT === 1) motion = '';
      invalidate();
    }
    if (motion === 'move') {
      e += (sign * dt * max) / 10;
      if (e >= max) {
        e = max;
        sign = -1;
      } else if (e <= 0) {
        e = 0;
        sign = 1;
      }
      invalidate();
    }
    let stamp = [
      e,
      diam,
      rigT,
      empty,
      glass,
      split,
      shadeBeam,
      apart,
      view,
      lift,
      night,
      dims,
      motion,
      by('steer').value,
    ].join();
    if (stamp !== key) {
      layout();
      refresh();
      let f = [view, split, apart].join();
      pose(f !== focus);
      focus = f;
      key = stamp;
      renderer.shadowMap.needsUpdate = true;
    }
    ground.visible = view !== 'beam' && !apart && camera.position.y > G;
    renderer.render(scene, camera);
    marks();
  }
  function setView(k) {
    view = k;
    apart = split = false;
    shadeBeam = k === 'beam';
    if (k === 'end') {
      empty = false;
      motion = '';
      rigT = 1;
    }
    if (k === 'support' && motion === 'move') motion = '';
    focus = key = '';
    invalidate();
  }
  function full() {
    if (['beam', 'axle', 'under', 'end', 'cab'].includes(view) || apart) selectView('all');
    split = false;
  }
  function place(t) {
    motion = '';
    rigT = t;
    empty = false;
    full();
    invalidate();
  }
  function move(x) {
    if (view === 'support') selectView('all');
    e = x;
    motion = '';
    empty = true;
    rigT = 1;
    if (view !== 'beam') full();
    invalidate();
  }

  by('tubeLen').min = base;
  by('tubeLen').max = base + max;
  by('travel').min = clip ? base : 0;
  by('travel').max = clip ? base + max : max;
  by('lift').min = LIFT - (flat ? 0.09 : deep ? 0.06 : 0.12);
  by('lift').max = LIFT + (clip ? 0.56 : 0.16);
  by('tubeLen').oninput = () => {
    e = +by('tubeLen').value - base;
    motion = '';
    empty = false;
    if (view === 'beam' || apart) selectView('all');
    invalidate();
  };
  by('dia').oninput = () => {
    if (motion === 'move') motion = '';
    diam = +by('dia').value;
    empty = false;
    if (view === 'beam' || apart) selectView('all');
    invalidate();
  };
  by('travel').oninput = () => move(+by('travel').value - (clip ? base : 0));
  by('time').oninput = () => place(+by('time').value / 1000);
  by('clear').onclick = () => {
    move(e);
    selectView('all');
  };
  by('air').onclick = () => place(0);
  by('stow').onclick = () => place(1);
  by('play').onclick = () => {
    if (motion === 'hoist') motion = '';
    else {
      place(rigT >= 1 || empty ? 0 : rigT);
      motion = 'hoist';
    }
    invalidate();
  };
  by('short').onclick = () => move(0);
  by('long').onclick = () => move(max);
  by('auto').onclick = () => {
    if (motion === 'move') motion = '';
    else {
      move(e);
      sign = e >= max ? -1 : e <= 0 ? 1 : sign;
      motion = 'move';
    }
    invalidate();
  };
  by('steer').oninput = () => {
    if (view === 'beam') selectView('axle');
    invalidate();
  };
  by('lift').oninput = () => {
    lift = +by('lift').value;
    invalidate();
  };
  by('glass').onclick = () => {
    glass = !glass;
    empty = false;
    motion = '';
    if (view === 'beam' || apart) selectView('all');
    invalidate();
  };
  by('xray').onclick = () => {
    if (clip) {
      selectView('support');
      glass = true;
      empty = false;
      motion = '';
      rigT = 1;
    } else if (view === 'beam' && !split) shadeBeam = !shadeBeam;
    else selectView('beam');
    invalidate();
  };
  by('split').onclick = () => {
    if (clip) {
      empty = false;
      rigT = 1;
    }
    if (split) {
      selectView('all');
      return;
    }
    selectView(clip ? 'support' : 'beam');
    motion = '';
    split = true;
    shadeBeam = false;
    invalidate();
  };
  by('wheels').onclick = () => {
    if (apart) {
      selectView('all');
      return;
    }
    motion = '';
    selectView('axle');
    apart = true;
    invalidate();
  };
  by('dims').onclick = () => {
    dims = !dims;
    invalidate();
  };
  by('reset').onclick = () => {
    lift = LIFT;
    e = initialTravel;
    diam = 4.3;
    by('steer').value = 0;
    glass = false;
    dims = true;
    place(1);
    selectView('all');
  };
  by('theme').onclick = () => {
    night = !night;
    studio.classList.toggle('vr-night', night);
    engine.setTheme(night ? 'dark' : 'light');
    scene.background = new Be(night ? 0x141b28 : 0xf1f4f7);
    by('theme').textContent = night ? '浅色背景' : '深色背景';
    invalidate();
  };
  controls.maxDistance = 140;
  controls.minPolarAngle = 0.0005;
  renderer.shadowMap.autoUpdate = false;
  scene.background = new Be(0xf1f4f7);

  return {
    view: setView,
    render,
    resize() {
      engine.resize();
      focus = key = '';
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
      studio.classList.remove('vr-night');
      engine.dispose();
    },
  };
}
