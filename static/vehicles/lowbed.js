// RGN, EXT and MOD low-bed geometry and animation adapted from the three supplied exhibits.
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
    linkBar,
    nickel,
    packParts,
    panel,
    rod,
    shadowSteel,
    signal,
    steelBlue,
    tar,
  } = kit;

  const studio = canvas.closest('.vr-studio');
  const by = (id) => studio.querySelector('#bed-' + id);
  const scale = studio.querySelector('#tel-scale');
  const N = Number(studio.dataset.stages),
    stroke = Number(studio.dataset.stroke);
  const LIFT = Number(studio.dataset.deckMm) / 1000;
  const engine = _u(canvas, { frustumSize: 8, pixelRatioCap: software ? 1 : 1.8, software, still }),
    { scene, root, camera, renderer, controls } = engine;
  let invalidate = () => {};
  const {
    add,
    axle,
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
  } = chassis.build(kit, root, N === 2);

  // All coordinates are in metres. A and B bound the closed well, J is its sliding joint.
  const G = -1.95,
    A = 3.55,
    B = -6.05,
    J = -1.25,
    lines = [3, 4, 6][N],
    W = N === 2 ? 1.69 : 1.49,
    R = B - 1.36 - lines * 1.29,
    max = N * stroke,
    paint = [0x244f79, 0x096977, 0x264778][N],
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
    pegs = [],
    beamRoot = add(),
    walk = add(),
    timberMap = plankMap(),
    jack = [];
  let view = 'all',
    t = 1,
    e = 0,
    lift = LIFT,
    h = lift,
    cargo = 1,
    motion = '',
    sign = 1,
    split = false,
    glass = false,
    dims = true,
    night = false,
    lastKey = '',
    zoomKey = '';
  const clamp01 = (a) => Math.min(1, Math.max(0, a)),
    smooth = (x) => x * x * (3 - 2 * x),
    seg = (a, b) => smooth(clamp01((t - a) / (b - a)));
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
    const pin = rod(jaw, orange, 3.624, -0.073, s * 1.193, 0.075, 0.155);
    pegs.push([pin, s]);
    jack.push(cylinder(tractor, 4.36, -0.29, s * 1.206, 3.884, G + lift + 0.06, 0.083));
  }
  for (let x of [4.86, 5.63, 6.35, 7.32]) panel(coupling, paint, x, -0.092, 0, 0.216, 0.392, 1.84);
  panel(coupling, iron, 6.19, -0.604, 0, 2.28, 0.447, 1.287, 0.08);
  for (let i = 0; i < 17; i++) panel(coupling, nickel, 5.04 + 0.129 * i, 0.124, 0, 0.085, 0.061, 1.435);
  panel(jaw, gun, 3.824, 0.086, 0, 0.24, 0.27, 1.89);
  packParts(coupling);
  function platform(parent, a, b, w, standard = false) {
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
  let nose = add(bed),
    aft = add(bed);
  platform(nose, J, A, W);
  platform(aft, B, J - 0.012, W);
  if (N === 0) panel(nose, paint, J, -0.083, 0, 0.146, 0.151, 2 * W);
  for (let s of sides) {
    for (let i = 0; i <= N; i++) {
      let g = add(beamRoot),
        w = 0.466 - i * 0.115,
        bh = 0.207 - i * 0.046,
        len = N ? 4.485 - i * 0.092 : 9.58,
        col = [paint, 0xcb771a, 0x10818a][i];
      for (let k of sides) {
        panel(g, col, len / 2, 0, k * (w / 2 - 0.009), len, bh, 0.018);
        panel(g, col, len / 2, k * (bh / 2 - 0.009), 0, len, 0.018, w);
        for (let x = 0.185; x < len - 0.05; x += 0.3) {
          rod(g, nickel, x, 0, k * (w / 2 + 0.001), 0.043, 0.007);
          rod(g, black, x, 0, k * (w / 2 + 0.006), 0.032, 0.01);
        }
        panel(g, alloy, 0.065, 0, k * (w / 2 + 0.009), 0.128, bh, 0.016);
      }
      packParts(g);
      let lock = add(g);
      rod(lock, signal, 0.185, 0, 0, 0.031, w + 0.13);
      rod(lock, orange, 0.185, 0, s * (w / 2 + 0.078), 0.064, 0.052, 'z', 8);
      bars.push({ g, i, s, lock });
    }
    for (let a of [A - 0.14, B + 0.135]) {
      panel(a > 0 ? nose : aft, gun, a, -0.113, s * 0.88, 0.266, 0.178, 0.56);
      rod(a > 0 ? nose : aft, nickel, a, -0.104, s * 1.143, 0.089, 0.195);
    }
    cutPlate(walk, gun, s * 0.919, 0.858, [
      [0, 0],
      [1.19, -0.192],
      [1.19, -0.218],
      [0, -0.178],
    ]);
    for (let k = 0; k < 10; k++)
      panel(walk, nickel, 0.09 + k * 0.108, -0.009 - k * 0.0175, s * 0.919, 0.035, 0.021, 0.84);
  }
  packParts(walk);
  const bolster = add(bed);
  if (N === 2) {
    panel(bolster, paint, 0, -0.102, 0, 0.49, 0.21, 2 * W);
    for (let k = 0; k < 5; k++) panel(bolster, alloy, -0.18 + k * 0.09, 0.009, 0, 0.054, 0.018, 2 * W);
  }
  platform(tail, R, B - 0.92, W);
  tail.position.y = -0.606;
  for (let s of sides) {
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
    panel(rear, marine, (R + B - 1.16) / 2, -0.904, s * 0.51, B - R - 1.16, 0.275, 0.187);
    panel(rear, iron, R + 0.117, -1.165, s * 0.787, 0.186, 0.788, 0.115);
    panel(rear, black, R - 0.077, -0.941, s * 0.941, 0.112, 0.228, 0.731, 0.046);
    for (let k = 0; k < 3; k++)
      panel(rear, [lacquer, red, signal][k], R - 0.14, -0.94, s * (0.729 + 0.208 * k), 0.025, 0.143, 0.167, 0.013);
  }
  panel(rear, alloy, R, -1.555, 0, 0.154, 0.121, 2 * W - 0.16);
  for (let k = 0; k < lines; k++) {
    let x = R + 0.777 + k * 1.29;
    if (N < 2) {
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
  const dig = add(),
    machine = add(),
    yellow = 0xf0a117,
    nav = 0x26323d,
    tint = 0x214353,
    topH = 3.06;
  function excavator(g) {
    for (let s of sides) {
      let z = 0.979 * s;
      panel(g, gun, 0, 0.412, z, 2.996, 0.622, 0.454, 0.158);
      for (let x of [-1.456, 1.456]) {
        rod(g, iron, x, 0.425, z, 0.376, 0.518);
        rod(g, shade, x, 0.425, z + s * 0.262, 0.296, 0.024);
        rod(g, nickel, x, 0.425, z + s * 0.286, 0.129, 0.039);
        for (let j = 0; j < 8; j++)
          hexBolt(g, x + 0.206 * Math.cos(j * 0.7854), 0.425 + 0.206 * Math.sin(j * 0.7854), z + s * 0.287, 0.022, s);
        for (let j = -5; j <= 5; j++) {
          let a = (j * Math.PI) / 11;
          panel(
            g,
            tar,
            x + Math.sign(x) * 0.393 * Math.cos(a),
            0.425 + 0.393 * Math.sin(a),
            z,
            0.061,
            0.112,
            0.568,
          ).rotation.z = Math.sign(x) * a;
        }
      }
      for (let j = 0; j < 24; j++) {
        let x = -1.383 + j * 0.12;
        for (let y of [0.033, 0.815]) {
          panel(g, tar, x, y, z, 0.112, 0.055, 0.57);
          panel(g, gun, x, y + (y > 0.4 ? 0.031 : -0.031), z, 0.029, 0.018, 0.551);
        }
        if (j % 3 === 0) {
          rod(g, tar, x, 0.255, z + s * 0.236, 0.149, 0.084);
          rod(g, alloy, x, 0.255, z + s * 0.281, 0.079, 0.042);
        }
      }
      panel(g, iron, 0.03, 0.505, z + s * 0.24, 2.428, 0.127, 0.064);
    }
    panel(g, gun, 0, 0.575, 0, 2.175, 0.309, 1.71);
    rod(g, iron, 0, 0.82, 0, 0.819, 0.226, 'y', 48);
    rod(g, nickel, 0, 0.936, 0, 0.849, 0.067, 'y', 48);
    panel(g, nav, 0.084, 1.07, 0, 3.026, 0.217, 2.52, 0.071);
    panel(g, yellow, 0.982, 1.667, 0, 1.619, 1.05, 2.495, 0.167);
    panel(g, nav, 1.746, 1.704, 0, 0.145, 0.592, 2.254, 0.061);
    for (let j = -7; j <= 7; j++) panel(g, gun, 1.824, 1.725, j * 0.138, 0.022, 0.326, 0.043);
    for (let s of sides) {
      panel(g, nav, 1.12, 1.697, s * 1.247, 0.956, 0.538, 0.021);
      for (let j = 0; j < 9; j++) panel(g, gun, 0.749 + 0.092 * j, 1.697, s * 1.27, 0.032, 0.428, 0.021);
      tag(g, s * 1.229, 1.507, 1.34, 0.218, 0.073);
    }
    panel(g, yellow, 0.571, 2.205, 0, 0.811, 0.159, 1.269, 0.044);
    rod(g, iron, 1.136, 2.328, -0.687, 0.064, 0.509, 'y');
    panel(g, nav, -0.559, 2.041, 0.713, 1.395, 1.739, 1.019, 0.071);
    panel(g, tint, -0.565, 2.312, 0.708, 1.42, 1.062, 1.053, 0.047);
    panel(g, yellow, -0.55, 2.923, 0.713, 1.49, 0.124, 1.134, 0.043);
    for (let x of [-1.238, -0.327, 0.095])
      for (let z of [0.21, 1.216]) panel(g, gun, x, 2.274, z, 0.069, 1.173, 0.063);
    panel(g, alloy, -0.589, 1.575, 1.241, 0.198, 0.038, 0.03);
    for (let z of [0.344, 1.056]) panel(g, led, -1.271, 2.903, z, 0.06, 0.087, 0.149);
    rod(g, orange, -0.056, 3.018, 0.807, 0.072, 0.084, 'y');
    panel(g, yellow, -0.581, 1.374, -0.773, 1.222, 0.419, 0.842, 0.061);
    const p = [
      [-0.54, 1.365],
      [-1.917, 2.59],
      [-3.713, 2.118],
      [-2.832, 0.64],
    ];
    for (let j = 0; j < 3; j++) {
      let a = p[j],
        b = p[j + 1];
      flange(g, yellow, -0.368, 0.372, a, b, j === 2 ? 0.292 : 0.358);
      flange(g, 0xd7810d, -0.173, 0.023, a, b, 0.123);
    }
    for (let a of p) {
      rod(g, yellow, a[0], a[1], -0.368, 0.184, 0.405);
      rod(g, gun, a[0], a[1], -0.368, 0.093, 0.468);
      rod(g, nickel, a[0], a[1], -0.368, 0.058, 0.514);
    }
    for (let z of [-0.642, -0.095]) {
      for (let [x, y, u, vv] of [
        [-0.959, 1.24, -2.227, 2.453],
        [-1.86, 2.845, -3.784, 2.358],
        [-3.977, 2.052, -3.298, 0.721],
      ]) {
        let pt = [x + 0.581 * (u - x), y + 0.581 * (vv - y), z];
        linkBar(g, gun, [x, y, z], pt, 0.066);
        linkBar(g, chrome, pt, [u, vv, z], 0.044);
        rod(g, iron, x, y, z, 0.083, 0.092);
        rod(g, iron, u, vv, z, 0.083, 0.092);
      }
      hose(g, tar, 0.021, [-0.616, 1.798, z], [-1.887, 3.354, z], [-2.266, 2.828, z], [-3.767, 2.264, z]);
    }
    for (let z of [-0.921, 0.191])
      cutPlate(g, gun, z, 0.073, [
        [-3.365, 0.886],
        [-2.853, 0.766],
        [-2.16, 0.122],
        [-3.127, 0.139],
        [-3.479, 0.374],
      ]);
    panel(g, iron, -3.071, 0.197, -0.367, 0.788, 0.128, 1.149);
    panel(g, iron, -3.375, 0.473, -0.367, 0.119, 0.61, 1.129).rotation.z = 0.287;
    for (let j = 0; j < 6; j++) panel(g, nickel, -2.537, 0.137, -0.86 + 0.201 * j, 0.312, 0.084, 0.095);
    packParts(g);
  }
  excavator(dig);
  for (let x of [-2.2, 2.2]) panel(machine, gun, x, 0.094, 0, 0.313, 0.188, 2.427);
  panel(machine, 0x91a6ae, 0, 1.457, 0, 5.41, 2.552, 1.788, 0.063);
  for (let s of sides) {
    for (let k = 0; k < 24; k++) panel(machine, 0x62808c, -2.498 + k * 0.217, 1.426, s * 1.038, 0.087, 2.212, 0.398);
    for (let y of [0.322, 2.543]) panel(machine, steelBlue, 0, y, s * 1.107, 5.336, 0.113, 0.076);
    for (let j = -1; j <= 1; j++) {
      let x = j * 1.66;
      rod(machine, gun, x, 2.93, s * 0.48, 0.104, 0.523, 'y');
      for (let k = 0; k < 4; k++) rod(machine, alloy, x, 2.827 + 0.103 * k, s * 0.48, 0.185, 0.038, 'y');
    }
  }
  rod(machine, 0xbac8d1, 0, 3.078, 0, 0.227, 4.29, 'x');
  packParts(machine);
  const reference = add(),
    refBed = add(reference),
    refDig = dig.clone(),
    refMach = machine.clone();
  platform(refBed, R, A, W);
  refBed.position.y = G + 1;
  const refTractor = tractor.clone(),
    refRear = rear.clone();
  reference.add(refTractor, refRear, refDig, refMach);
  refTractor.children[tractor.children.indexOf(jaw)].position.y = G + 1;
  refRear.children[0].visible = false;
  refRear.children.forEach((o) => {
    if (o.isMesh) o.visible = false;
  });
  for (let dir of sides) {
    panel(refBed, gun, (R + B) / 2, -0.189, dir * 0.596, B - R, 0.149, 0.216);
    panel(refBed, gun, R + 0.074, -0.351, dir * 0.886, 0.114, 0.536, 0.126);
    panel(refBed, red, R - 0.017, -0.197, dir * 1.053, 0.044, 0.138, 0.425);
  }
  panel(refBed, alloy, R, -0.591, 0, 0.11, 0.125, 2.5);
  for (let s of sides) panel(refBed, marine, (R + A) / 2, -0.211, s * 0.621, A - R, 0.216, 0.167);
  reference.position.y = 5.29;
  const primeWheels = [],
    trailingWheels = [];
  tractor.traverse((o) => {
    if (o.name === 'wheelAssembly') primeWheels.push(o.parent);
  });
  rear.traverse((o) => {
    if (o.name === 'wheelAssembly') trailingWheels.push(o.parent);
  });
  let showref = false;
  const ends = [0, 0.13, 0.21, 0.365, 0.52, 0.716, 0.865, 0.938, 1],
    labels = [
      '待装',
      '货台下降',
      '鹅颈解锁',
      '车头驶离',
      '挖掘机对正',
      '驶上货台',
      '鹅颈回位',
      '插销锁定',
      '货台提升',
    ];
  const fmt = (x) => x.toFixed(2) + ' m',
    mm = (x) => Math.round(x * 1000) + ' mm';

  // Progress t describes the complete front-loading sequence. Keep the wheels,
  // supports, locks and excavator tied to the same timeline while scrubbing.
  let travelX = 0,
    px = 0,
    pz = 0,
    py = 0,
    actualH = 0;
  function layout() {
    const lower = seg(0, 0.13) - seg(0.938, 1),
      free = seg(0.13, 0.21) - seg(0.865, 0.938),
      move = seg(0.21, 0.365) - seg(0.716, 0.865);
    travelX = 12.72 * move;
    h = lift * (1 - lower) + 0.216 * lower;
    let y = G + h;
    tractor.position.x = travelX;
    primeWheels.forEach((o) => (o.rotation.z = -travelX / o.children[0].scale.x));
    trailingWheels.forEach((o) => (o.rotation.z = e / 0.423));
    jaw.position.y = y + 0.236 * move;
    pegs.forEach(([p, s]) => (p.position.z = s * (1.193 + 0.288 * free)));
    rear.position.x = -e;
    bed.position.y = y;
    aft.position.x = -e;
    jack.forEach((fn, k) => (k < 2 ? fn(3.884, jaw.position.y + 0.056) : fn(B - 0.22, y - 0.062)));
    walk.position.set(A, y, 0);
    walk.visible = move > 0.148;
    walk.scale.x = Math.max(0.001, Math.min(1, (move - 0.148) * 2));
    bolster.position.x = J - Math.min(e, stroke);
    bolster.visible = N === 2 && e > stroke + 0.48;
    let isolated = view === 'beam';
    if (isolated && !N && split) {
      for (let o of [nose, aft]) o.position.y = 0.76;
    } else for (let o of [nose, aft]) o.position.y = 0;
    bars.forEach(({ g, i, s, lock }) => {
      g.position.set(
        N ? J - Math.min(i * stroke, e) : B,
        y - 0.116 + (split ? i * 0.72 : 0),
        s * (0.83 + (split ? 0.32 : 0)),
      );
      lock.visible = !!N && i < N;
      lock.position.z =
        s * (split || motion === 'extend' || Math.abs(e / 0.3 - Math.round(e / 0.3)) > 0.004 ? 0.45 : 0);
      g.traverse((o) => {
        if (o.isMesh) {
          let translucent = glass && i < N && !split;
          o.material.transparent = translucent;
          o.material.opacity = translucent ? 0.215 : 1;
          o.material.depthWrite = !translucent;
        }
      });
    });
    axles.forEach(
      ([g, k]) => (g.rotation.y = ((+by('steer').value * Math.PI) / 180) * (1 - (k / (lines - 1)) * 0.88)),
    );
    const arc = (seg(0.365, 0.52) * Math.PI) / 2,
      drive = seg(0.52, 0.716);
    px = 7.29 + 3.45 * Math.cos(arc) - 7.42 * drive;
    pz = -3.45 + 3.45 * Math.sin(arc) - 5 * (1 - seg(0.278, 0.365));
    const level = (x) => h * clamp01((A + 1.19 - x) / 1.19);
    let front = level(px - 1.46),
      back = level(px + 1.46);
    py = G + (front + back) * 0.5;
    dig.position.set(px, py, pz);
    dig.rotation.set(0, Math.PI / 2 - arc, Math.atan2(back - front, 2.92), 'YXZ');
    machine.position.set(-1.23, y, 0);
    let visibility = seg(0.278, 0.313);
    dig.visible = cargo === 1 && visibility > 0 && !isolated;
    if (cargo === 1)
      dig.traverse((o) => {
        if (o.isMesh) {
          o.material.opacity = visibility;
          o.material.transparent = visibility < 1;
          o.material.depthWrite = visibility === 1;
        }
      });
    machine.visible = cargo === 2 && !isolated;
    actualH = dig.visible ? py - G + topH : machine.visible ? h + 3.305 : 0;
    if (dig.visible && drive > 0 && drive < 1) {
      let top = new L(-0.056, topH, 0.807).applyEuler(dig.rotation);
      actualH = py - G + top.y;
    }
    showref = view === 'compare';
    reference.visible = showref;
    refDig.visible = cargo === 1;
    refMach.visible = cargo === 2;
    refDig.position.set(-0.13, G + 1, 0);
    refMach.position.set(-1.23, G + 1, 0);
    for (let g of [tractor, rear, bed]) g.visible = !isolated;
    walk.visible = walk.visible && !isolated;
    if (!N && split) bed.visible = true;
    ground.position.x = (10 + travelX + R - e) / 2;
    ground.scale.x = (24 + travelX + e) / 16;
    ground.visible = !showref && !isolated;
  }
  function pose(reset) {
    let r = R - e,
      l = 11.28 + travelX,
      mid = (r + l) / 2,
      w = (l - r + 1) * 1.108;
    const presets = {
      all: [[mid, -0.156, 0], [0.536, 0.344, 1], w, 9.3],
      side: [[mid, -0.081, 0], [0, 0.001, 1], w, 7.26],
      top: [[mid, -0.12, dig.visible ? pz * 0.5 : 0], [0, 1, 0.002], w, dig.visible ? 10.3 - pz : 10.3],
      under: [[mid, -1.11, 0], [0.176, -1, 0.519], w, 8.76],
      beam: [
        [N ? J + (4.48 - e) / 2 : -1.25, G + h - 0.111 + (split ? N * 0.36 : 0), 0],
        [0.234, 0.576, 1],
        N ? (4.59 + e) * 1.22 : 11.6,
        split ? 6.278 : 4.62,
      ],
      axle: [[r + (B - R) * 0.46, -1.23, 0], [-0.331, 0.261, 1], (B - R) * 1.38, 5.08],
      neck: [[4.334 + travelX, -0.699, 0.4], [-0.554, 0.244, 1], 6.81, 4.549],
      cab: [[8.104 + travelX, 0.082, 0], [1, 0.341, 0.802], 8.4, 6.16],
      compare: [[(R + 11) / 2, 2.86, 0], [0, 0, 1], (12.3 - R) * 1.113, 14.4],
    };
    let [c, d, width, height] = presets[view];
    if (view === 'all' && dig.visible) {
      height += Math.min(5, -pz * 0.76);
    }
    // Leave space above and below the two vehicles for labels on compact screens.
    const viewport = Math.max(1, canvas.clientHeight);
    if (showref && compact()) {
      height = Math.max(height, (10.2 * viewport) / Math.max(1, viewport - 128));
      c[1] += (18 * height) / viewport;
    }
    let asp = canvas.clientWidth / viewport,
      half = Math.max(width, height * asp) / 2;
    camera.left = -half;
    camera.right = half;
    camera.top = half / asp;
    camera.bottom = -half / asp;
    camera.far = 200;
    if (reset) {
      controls.target.set(...c);
      camera.position
        .set(...d)
        .normalize()
        .multiplyScalar(70)
        .add(controls.target);
      camera.zoom = 1;
    } else {
      camera.position.add(new L(...c).sub(controls.target));
      controls.target.set(...c);
    }
    camera.updateProjectionMatrix();
    controls.update();
  }
  function compact() {
    return canvas.clientWidth < 630 || canvas.clientHeight < 460;
  }
  function annotate() {
    const svg = scale,
      w = canvas.clientWidth,
      b = canvas.clientHeight,
      shade = night ? '#ff97a1' : '#b22336',
      teal = night ? '#66d6df' : '#056376';
    if (!dims) {
      svg.replaceChildren();
      return;
    }
    let str = '';
    function pos(x, y, z = 0) {
      let p = new L(x, y, z).project(camera);
      return [((p.x + 1) * w) / 2, ((1 - p.y) * b) / 2];
    }
    function text(x, y, t, col) {
      let width = t.length * 7.6 + 29;
      return (
        '<rect fill="var(--paper)" rx="5" x="' +
        (x - width / 2) +
        '" y="' +
        (y - 12) +
        '" width="' +
        width +
        '" height="23"/><text x="' +
        x +
        '" y="' +
        (y + 4) +
        '" fill="' +
        col +
        '" text-anchor="middle">' +
        t +
        '</text>'
      );
    }
    function line(a, c, Y, label, col) {
      let x = a[0],
        u = c[0];
      if (Math.abs(x - u) < 54 || Math.min(x, u) < 0 || Math.max(x, u) > w) return '';
      str +=
        '<path d="M' +
        x +
        ' ' +
        a[1] +
        'V' +
        Y +
        'H' +
        u +
        'V' +
        c[1] +
        '" stroke="' +
        col +
        '" stroke-dasharray="3 3" fill="none" opacity=".62"/><path d="M' +
        x +
        ' ' +
        (Y - 5) +
        'v10m0 -5H' +
        u +
        'm0 -5v10" stroke="' +
        col +
        '"/>' +
        text((x + u) / 2, Y, label, col);
    }
    function heightLine(x, u, v, txt, color) {
      let a = pos(x, u),
        c = pos(x, v),
        X = Math.min(w - 8, Math.max(9, a[0]));
      str +=
        '<path d="M' +
        X +
        ' ' +
        a[1] +
        'V' +
        c[1] +
        'm-5 0h10M' +
        (X - 5) +
        ' ' +
        a[1] +
        'h10" stroke="' +
        color +
        '"/>' +
        text(Math.max(76, Math.min(w - 76, X + 69)), (a[1] + c[1]) / 2, txt, color);
    }

    if (showref) {
      const ht = cargo === 1 ? topH : 3.305;
      for (const [dy, level, name, color] of [
        [5.29, 1, '普通低平板', shade],
        [0, h, '超低板', teal],
      ]) {
        const label = name + ' · ' + mm(level);
        if (compact()) {
          const y = dy ? 69 : b - 20;
          str += text(w * 0.27, y, label, color) + text(w * 0.77, y, '货顶 ' + fmt(level + ht), color);
        } else {
          const point = pos(R + 1, G + level + ht + dy);
          str += text(Math.max(90, point[0] + 51), point[1] - 7, label, color);
          heightLine(1.99, G + dy, G + dy + level + ht, '货顶 ' + fmt(level + ht), color);
        }
      }
    } else {
      const lower = compact() ? b - 62 : Math.min(b * 0.795, b - 92);
      if (['all', 'side', 'top', 'under'].includes(view)) {
        line(pos(B - e, G + h), pos(A, G + h), lower, '货台 ' + fmt(A - B + e), shade);
        if (view !== 'top' && view !== 'under') {
          if (compact()) {
            if (!e) str += text(actualH ? w * 0.28 : w / 2, 68, '离地 ' + mm(h), teal);
            if (actualH && t >= 0.716) str += text(w * 0.74, 68, '货顶 ' + fmt(actualH), teal);
          } else {
            const p = pos(A, G + h, W);
            str += text(Math.min(w - 59, Math.max(59, p[0])), lower + 29, '离地 ' + mm(h), teal);
            if (actualH && t >= 0.716) heightLine(2.235, G, G + actualH, fmt(actualH), teal);
          }
        }
        if (e > 0.02) line(pos(J - e, G + h), pos(J, G + h), Math.max(65, b * 0.213), '伸出 ' + fmt(e), teal);
      } else if (view === 'beam')
        line(
          pos(N ? J - e : B, G + h),
          pos(N ? J + 4.485 : A, G + h),
          Math.min(b * 0.796, b - 63),
          '梁长 ' + fmt(N ? 4.485 + e : 9.58),
          teal,
        );
    }
    svg.innerHTML = str;
  }
  function ui() {
    let k = ends.findIndex((a) => a >= t - 1e-7);
    if (k < 0) k = 8;
    by('phase').textContent = t === 1 ? (cargo ? '已装载' : '已连接') : labels[k];
    by('time').value = Math.round(t * 1000);
    by('play').textContent = motion === 'load' ? '暂停' : t === 1 || !t ? '播放全程' : '继续播放';
    by('desc').textContent =
      t === 1
        ? '拖动进度条，分步查看货台落地、鹅颈分离和前装过程。'
        : [
            '空车准备。',
            '液压机构降低台面，货台底部接近地面。',
            '锁销退出，鹅颈与货台分离。',
            '牵引车带鹅颈前移，让出前装通道。',
            '挖掘机从侧前方转入，对正两条履带。',
            '履带通过前端引板，设备驶上货台。',
            '牵引车倒回，鹅颈对准连接座。',
            '锁销插入连接座。',
            '液压缸将货台抬至设定高度。',
          ][k];
    by('lengthM').textContent = fmt(A - B + e);
    by('deckH').textContent = by('mm').textContent = mm(h);
    by('total').textContent = actualH ? fmt(actualH) : '—';
    by('lift').min = t < 1 ? 216 : 270;
    by('lift').step = t < 1 ? 1 : 5;
    by('lift').value = Math.round(h * 1000);
    by('deg').textContent = by('steer').value + '°';

    if (N) {
      by('travel').value = e;
      by('amount').textContent = '+' + fmt(e);
      by('auto').textContent = motion === 'extend' ? '暂停' : '自动伸缩';
      by('extra').textContent =
        N === 2
          ? '一级 ' + fmt(Math.min(stroke, e)) + '　/　二级 ' + fmt(Math.max(0, e - stroke))
          : '行程 0–3.60 m · 伸缩演示自动卸货';
    }
    by('diff').hidden = !showref;
    if (showref) by('diff').textContent = '相同货物的货顶降低 ' + mm(1 - h) + '。';
    by('time').setAttribute('aria-valuetext', by('phase').textContent);
    for (let b of studio.querySelectorAll('[data-c]')) b.ariaPressed = String(+b.dataset.c === cargo);
    for (let [id, val] of [
      ['measure', dims],
      ['xray', glass],
      ['explode', split],
    ])
      by(id).ariaPressed = String(val);
    by('detail').textContent = showref ? '返回整车' : '与普通低平板同屏对比';
  }
  function render(dt) {
    if (motion === 'load') {
      t = Math.min(1, t + dt / 18);
      if (t >= 1) motion = '';
      invalidate();
    }
    if (motion === 'extend') {
      e += sign * dt * 0.89;
      if (e >= max) {
        e = max;
        sign = -1;
      }
      if (e <= 0) {
        e = 0;
        sign = 1;
      }
      invalidate();
    }
    let key = [view, t, e, lift, cargo, by('steer').value, glass, split, dims, motion, night].join();
    if (lastKey !== key) {
      layout();
      ui();
      let z = [view, split].join();
      pose(zoomKey !== z);
      zoomKey = z;
      lastKey = key;
      renderer.shadowMap.needsUpdate = true;
    }
    ground.visible = !showref && view !== 'beam' && camera.position.y > G;
    renderer.render(scene, camera);
    annotate();
  }
  function preset(k) {
    if (k === 'compare') {
      motion = '';
      e = 0;
      t = 1;
      if (!cargo) cargo = 1;
    }
    canvas.parentElement.classList.toggle('vr-comparison', k === 'compare');
    view = k;
    split = false;
    glass = k === 'beam';
    zoomKey = '';
    lastKey = '';
    invalidate();
  }
  function step(x) {
    motion = '';
    t = x;
    cargo = 1;
    e = 0;
    if (!['all', 'side', 'neck', 'top'].includes(view)) selectView('all');
    invalidate();
  }
  by('time').oninput = () => step(+by('time').value / 1000);
  by('next').onclick = () => step(ends.find((a) => a > t + 0.00001) ?? 0);
  by('back').onclick = () => step([...ends].reverse().find((a) => a < t - 0.00001) ?? 0);
  by('play').onclick = () => {
    if (motion === 'load') motion = '';
    else {
      step(t >= 1 ? 0 : t);
      if (view === 'neck') selectView('all');
      motion = 'load';
    }
    invalidate();
  };
  if (N) {
    by('travel').max = max;
    function change(x) {
      motion = '';
      e = x;
      sign = e >= max ? -1 : 1;
      cargo = 0;
      t = 1;
      if (!['all', 'side', 'beam', 'under', 'top'].includes(view)) selectView('all');
      lastKey = '';
      invalidate();
    }
    by('travel').oninput = () => change(+by('travel').value);
    by('closeAll').onclick = () => change(0);
    by('extend').onclick = () => change(max);
    by('auto').onclick = () => {
      if (motion === 'extend') motion = '';
      else {
        let d = sign;
        change(e);
        sign = e >= max ? -1 : e <= 0 ? 1 : d;
        motion = 'extend';
      }
      invalidate();
    };
  }
  by('lift').oninput = () => {
    lift = Math.max(0.27, +by('lift').value / 1000);
    if (t < 1) {
      motion = '';
      t = 1;
    }
    if (view === 'beam') selectView('all');
    invalidate();
  };
  by('steer').oninput = () => {
    if (view === 'beam' || view === 'compare') selectView('axle');
    invalidate();
  };
  by('measure').onclick = () => {
    dims = !dims;
    invalidate();
  };
  by('xray').onclick = () => {
    if (view !== 'beam') selectView('beam');
    else if (!N && !split) selectView('all');
    else {
      glass = !glass;
      split = false;
    }
    invalidate();
  };
  by('explode').onclick = () => {
    if (split) {
      selectView('all');
      return;
    }
    selectView('beam');
    split = true;
    glass = false;
    invalidate();
  };
  by('detail').onclick = () => selectView(view === 'compare' ? 'all' : 'compare');
  for (let b of studio.querySelectorAll('[data-c]'))
    b.onclick = () => {
      cargo = +b.dataset.c;
      t = 1;
      motion = '';
      if (cargo) e = 0;
      if (view !== 'compare' || !cargo) selectView('all');
      invalidate();
    };
  by('reset').onclick = () => {
    t = 1;
    e = 0;
    lift = LIFT;
    cargo = 1;
    motion = '';
    dims = true;
    by('steer').value = 0;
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
    view: preset,
    render,
    resize() {
      engine.resize();
      zoomKey = '';
      lastKey = '';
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
      scale.replaceChildren();
      canvas.parentElement.classList.remove('vr-comparison');
      studio.classList.remove('vr-night');
      engine.dispose();
    },
  };
}
