// Geometry and kinematics adapted from the supplied FLAT, WIND and LOW exhibits.
// The site viewer owns rendering, camera input and the static image fallback.
export function mount(canvas, { engine: kit, software, still, selectView }) {
  const {
    Be,
    L,
    Pt,
    _u,
    alloy,
    cabShell,
    chrome,
    embossTire,
    gridSkin,
    gu,
    iron,
    lacquer,
    led,
    linkBar,
    nickel,
    ns,
    packParts,
    panel,
    perforatedWheel,
    rod,
    rt,
    shadowSteel,
    signal,
    steelBlue,
    tar,
    turning,
    tyre,
  } = kit;
  const studio = canvas.closest('.vr-studio');
  const by = (id) => studio.querySelector('#tel-' + id);
  let invalidate = () => {};
  const N = Number(studio.dataset.stages),
    S = Number(studio.dataset.stroke);
  const low = studio.classList.contains('vr-low'),
    wind = studio.classList.contains('vr-wind');
  const engine = _u(canvas, { frustumSize: 8, pixelRatioCap: software ? 1 : 1.8, software, still }),
    { scene, root, camera, renderer, controls } = engine;
  const red = 0xb61329,
    black = 0x141c29;
  function mr(i, e) {
    let truck = i > 5,
      outer = truck ? Math.abs(e) > 0.94 : Math.abs(e) > 0.93,
      drive = truck && i < 9,
      key = outer + '-' + drive;
    if (!tireCache.has(key)) {
      let g = new rt(),
        core = new rt();
      let path = [
        [0.974, -0.29],
        [0.996, -0.27],
      ];
      for (let z of [-0.177, -0.06, 0.06, 0.177])
        path.push([1, z - 0.015], [0.962, z - 0.009], [0.962, z + 0.009], [1, z + 0.015]);
      path.push([0.996, 0.27], [0.974, 0.29]);
      let tread = turning(g, tyre, path, 0, Math.PI * 2, 64);
      embossTire(tread, false, drive);
      let wall = [
        [0.974, 0.29],
        [0.949, 0.314],
        [0.912, 0.333],
        [0.862, 0.346],
        [0.836, 0.349],
        [0.826, 0.344],
        [0.818, 0.35],
        [0.735, 0.359],
        [0.656, 0.35],
        [0.624, 0.341],
        [0.605, 0.348],
        [0.584, 0.348],
        [0.555, 0.327],
        [0.545, 0.287],
      ];
      let side = turning(g, tyre, wall, 0, Math.PI * 2, 64);
      embossTire(side, true, false);
      turning(
        core,
        tyre,
        wall
          .slice()
          .reverse()
          .map(([x, y]) => [x, -y]),
      );
      turning(core, nickel, [
        [0.29, -0.316],
        [0.553, -0.316],
        [0.574, -0.34],
        [0.59, -0.336],
        [0.591, 0.331],
        [0.576, 0.368],
        [0.555, 0.373],
        [0.535, 0.354],
        [0.53, 0.32],
        [0.5, 0.26],
        [0.482, 0.254],
      ]);
      rod(core, shadowSteel, 0, 0, 0.102, 0.495, 0.151);
      if (outer) {
        perforatedWheel(core);
        turning(core, chrome, [
          [0.531, 0.323],
          [0.539, 0.359],
          [0.555, 0.373],
          [0.571, 0.362],
          [0.579, 0.346],
        ]);
        turning(core, alloy, [
          [0.305, 0.336],
          [0.3, 0.354],
          [0.277, 0.361],
          [0.18, 0.361],
          [0.172, 0.351],
        ]);
        rod(core, iron, 0, 0, 0.241, 0.299, 0.21);
        rod(core, alloy, 0, 0, 0.357, 0.212, 0.072);
        rod(core, iron, 0, 0, 0.408, 0.19, 0.057);
        rod(core, nickel, 0, 0, 0.444, 0.155, 0.04);
        rod(core, shadowSteel, 0, 0, 0.468, 0.106, 0.014);
        rod(core, chrome, 0, 0, 0.48, 0.073, 0.017);
        for (let j = 0; j < 10; j++) {
          let a = ((j + 0.5) * Math.PI) / 5,
            x = Math.cos(a),
            y = Math.sin(a);
          rod(core, iron, x * 0.254, y * 0.254, 0.368, 0.042, 0.021, 'z', 12);
          rod(core, chrome, x * 0.254, y * 0.254, 0.396, 0.034, 0.046, 'z', 6);
          rod(core, shadowSteel, x * 0.254, y * 0.254, 0.423, 0.017, 0.013, 'z', 10);
          rod(core, chrome, x * 0.174, y * 0.174, 0.446, 0.012, 0.022, 'z', 6);
        }
        rod(core, tar, 0, 0.509, 0.352, 0.013, 0.093, 'z', 8);
      } else rod(core, iron, 0, 0, 0.29, 0.36, 0.095);
      g.add(packParts(core));
      tireCache.set(key, g);
    }
    let t = new rt(),
      w = tireCache.get(key).clone();
    t.name = 'wheelAssembly';
    w.rotation.y = e < 0 ? Math.PI : 0;
    let R = truck ? (drive ? 0.445 : 0.505) : 0.423;
    w.scale.set(R, R, truck ? 0.42 : 0.36);
    t.add(w);
    t.position.set(i, -1.95 + R, e);
    return t;
  }

  const tireCache = new Map();
  function plankMap() {
    let c = document.createElement('canvas');
    c.width = 1024;
    c.height = 128;
    let p = c.getContext('2d'),
      seed = 722;
    let rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    p.fillStyle = '#997551';
    p.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 720; i++) {
      let x = rng() * 1140 - 210,
        y = rng() * 128;
      p.strokeStyle = rng() > 0.44 ? 'rgba(63,35,14,.18)' : 'rgba(246,209,151,.21)';
      p.lineWidth = rng() * 1.75;
      p.beginPath();
      p.moveTo(x, y);
      p.bezierCurveTo(x + 55, y + rng() * 6 - 3, x + 132, y - rng() * 4, x + 240 * rng() + 150, y + rng() * 4 - 2);
      p.stroke();
    }
    let map = new ns(c);
    map.colorSpace = Pt;
    map.anisotropy = 8;
    return map;
  }
  const marine = 0x23486c,
    gun = 0x394859,
    brass = 0xc99747,
    ochre = 0xf69c17;
  function cutPlate(g, c, z, thick, profile) {
    const pts = [],
      idx = [],
      n = profile.length;
    for (let side of [-1, 1]) for (let [x, y] of profile) pts.push(new L(x, y, z + (side * thick) / 2));
    for (let j = 1; j < n - 1; j++) idx.push(0, j, j + 1, n, n + j + 1, n + j);
    for (let j = 0; j < n; j++) {
      let k = (j + 1) % n,
        r = pts.length;
      for (let i of [j, k, k + n, j + n]) pts.push(pts[i].clone());
      idx.push(r, r + 1, r + 2, r, r + 2, r + 3);
    }
    return gridSkin(g, c, pts, idx);
  }
  function flange(g, c, z, w, p, q, h = 0.046) {
    let [x, y] = p,
      [u, v] = q;
    panel(g, c, (x + u) / 2, (y + v) / 2, z, Math.hypot(x - u, y - v) + 0.008, h, w).rotation.z = Math.atan2(
      v - y,
      u - x,
    );
  }
  function hexBolt(g, x, y, z, r = 0.023, dir = Math.sign(z) || 1) {
    rod(g, iron, x, y, z, 0.99 * r, 0.017, 'z', 10);
    rod(g, nickel, x, y, z + 0.014 * dir, 0.79 * r, 0.026, 'z', 6);
  }
  function hose(g, c, r, ...points) {
    let a = new L(...points[0]),
      b = new L(...points[1]),
      d = new L(...points[2]),
      e = new L(...points[3]),
      prev = a;
    for (let i = 1; i <= 12; i++) {
      let p = i / 12,
        q = 1 - p,
        now = a
          .clone()
          .multiplyScalar(q * q * q)
          .addScaledVector(b, 3 * q * q * p)
          .addScaledVector(d, 3 * p * p * q)
          .addScaledVector(e, p * p * p);
      linkBar(g, c, prev.toArray(), now.toArray(), r);
      prev = now;
    }
  }
  function rigNeck(h) {
    const g = new rt();
    // Twin cranked webs with cap plates, gussets and service fittings
    for (let s of [-1, 1]) {
      let z = s * 0.873;
      const upper = [
          [2.57, -0.411],
          [3.09, -0.357],
          [4.104, 0.147],
          [4.36, 0.197],
          [5.874, 0.197],
          [6.025, 0.081],
        ],
        lower = [
          [2.57, -0.765],
          [3.347, -0.774],
          [4.391, -0.304],
          [4.58, -0.26],
          [5.874, -0.26],
          [6.025, -0.15],
        ];
      for (let i = 1; i < upper.length; i++) {
        cutPlate(g, marine, z, 0.112, [upper[i - 1], upper[i], lower[i], lower[i - 1]]);
        for (let edge of [upper, lower]) flange(g, steelBlue, z, 0.342, edge[i - 1], edge[i], 0.068);
      }
      for (let x of [2.805, 3.055, 3.384, 3.74, 4.04, 4.36, 4.677, 5.192, 5.66]) {
        const y = (line) => {
          let i = line.findIndex((p) => p[0] >= x),
            [a, b] = line[i - 1],
            [c, d] = line[i];
          return b + ((d - b) * (x - a)) / (c - a);
        };
        panel(g, steelBlue, x, (y(upper) + y(lower)) / 2, z, 0.047, y(upper) - y(lower), 0.305);
      }
      cutPlate(g, iron, s * 0.956, 0.052, [
        [3.292, -0.318],
        [4.108, 0.071],
        [4.207, -0.196],
        [3.349, -0.634],
      ]);
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 2; j++) hexBolt(g, 3.412 + i * 0.164, -0.524 + i * 0.081 + j * 0.171, s * 0.987, 0.027);
      for (let x of [3.016, 4.41, 5.532]) {
        const y = x < 3.1 ? -0.555 : -0.037;
        rod(g, steelBlue, x, y, s * 1.006, 0.146, 0.165);
        rod(g, alloy, x, y, s * 1.098, 0.11, 0.037);
        rod(g, iron, x, y, s * 1.124, 0.068, 0.024, 'z', 12);
        rod(g, nickel, x, y, s * 1.146, 0.043, 0.026, 'z', 6);
        for (let j = 0; j < 6; j++)
          hexBolt(
            g,
            x + 0.088 * Math.cos((j * Math.PI) / 3),
            y + 0.088 * Math.sin((j * Math.PI) / 3),
            s * 1.122,
            0.012,
          );
      }
      panel(g, tar, 5.048, -0.024, s * 1.056, 0.648, 0.253, 0.027);
      for (let j = 0; j < 4; j++)
        panel(g, signal, 4.796 + j * 0.146, -0.023, s * 1.075, 0.069, 0.224, 0.015).rotation.z = 0.397;
      for (let j = 0; j < 2; j++) {
        let w = s * (0.653 - j * 0.068);
        hose(g, j ? tar : 0x984332, 0.024, [2.48, -0.376, w], [3.096, -0.43, w], [3.79, 0.272, w], [4.451, 0.272, w]);
        rod(g, brass, 2.461, -0.379, w, 0.037, 0.101, 'x', 8);
        rod(g, iron, 2.415, -0.419, w, 0.038, 0.091, 'y', 10);
        rod(g, nickel, 4.478, 0.272, w, 0.041, 0.116, 'x', 8);
        rod(g, brass, 4.581, 0.272, w, 0.05, 0.089, 'x', 6);
      }
      panel(g, iron, 4.686, 0.236, s * 0.602, 0.129, 0.238, 0.258, 0.027);
      panel(g, steelBlue, 5.856, 0.274, s * 0.462, 0.141, 0.293, 0.425);
      for (let j = 0; j < 3; j++) {
        rod(g, alloy, 5.953, 0.298, s * (0.329 + 0.132 * j), 0.045, 0.091, 'x', 8);
        rod(g, [lacquer, signal, tar][j], 6.011, 0.298, s * (0.329 + 0.132 * j), 0.032, 0.041, 'x', 10);
      }
    }
    for (let x of [4.483, 5.17, 5.852]) panel(g, steelBlue, x, -0.051, 0, 0.156, 0.41, 1.769);
    panel(g, iron, 5.15, -0.294, 0, 1.627, 0.112, 1.711, 0.049);
    rod(g, shadowSteel, 5.15, -0.353, 0, 0.682, 0.034, 'y', 48);
    panel(g, steelBlue, 5.131, 0.151, 0, 1.574, 0.058, 1.487);
    for (let j = 0; j < 14; j++) panel(g, nickel, 4.46 + j * 0.103, 0.191, 0, 0.047, 0.029, 0.841);
    for (let x of [2.79, 3.285, 3.785, 4.16])
      panel(g, iron, x, Math.max(-0.561, Math.min(-0.094, -0.558 + (x - 3) * 0.408)), 0, 0.118, 0.207, 1.709);
    h.add(packParts(g));
  }
  function rigRamps(rig) {
    const parts = [],
      base = new rt(),
      px = -8.542,
      py = -0.599;
    panel(base, steelBlue, -8.415, -0.798, 0, 0.224, 0.451, 3.476);
    for (let s of [-1, 1]) {
      const leaf = new rt(),
        bed = new rt(),
        z = s * 0.853;
      leaf.position.set(px, py, z);
      rig.add(leaf);
      for (let d of [-1, 1]) {
        const w = d * 0.499;
        cutPlate(bed, marine, w, 0.078, [
          [0.012, 0.056],
          [-2.903, 0.056],
          [-3.278, -0.011],
          [-2.883, -0.139],
          [0.012, -0.139],
        ]);
        panel(bed, steelBlue, -1.435, 0.062, w, 2.901, 0.042, 0.123);
        panel(bed, steelBlue, -1.427, -0.143, w, 2.882, 0.037, 0.126);
        for (let j = 0; j < 9; j++) {
          let x = -0.195 - 0.316 * j;
          panel(bed, iron, x, -0.021, w, 0.037, 0.176, 0.119);
          hexBolt(bed, x, -0.047, d * 0.571, 0.023, d);
        }
        rod(bed, iron, 0, 0, w, 0.116, 0.196);
        rod(base, alloy, px, py, z + w, 0.064, 0.373);
        for (let k of [-1, 1]) {
          let v = z + w + k * 0.133;
          panel(base, marine, px + 0.067, py, v, 0.259, 0.219, 0.06, 0.029);
          rod(base, steelBlue, px, py, v, 0.119, 0.071);
          rod(base, alloy, px, py, v + 0.049 * k, 0.062, 0.057, 'z', 12);
        }
      }
      for (let j = 0; j < 14; j++) {
        let x = -0.185 - 0.2035 * j;
        panel(bed, iron, x, 0.013, 0, 0.105, 0.128, 0.973);
        panel(bed, nickel, x, 0.082, 0, 0.1, 0.019, 0.96);
        for (let k = -3; k <= 3; k++)
          panel(bed, gun, x, 0.097, k * 0.131, 0.072, 0.015, 0.047).rotation.y = (k % 2 ? 1 : -1) * 0.506;
      }
      for (let d of [-1, 1]) panel(bed, steelBlue, -1.459, -0.1, d * 0.244, 2.86, 0.123, 0.066);
      cutPlate(bed, gun, 0, 1.114, [
        [-2.861, 0.093],
        [-3.274, 0.008],
        [-3.274, -0.012],
        [-2.867, -0.135],
      ]);
      for (let j = 0; j < 8; j++)
        panel(bed, j % 2 ? signal : tar, -3.043, 0.064, -0.49 + j * 0.14, 0.349, 0.017, 0.138).rotation.z = 0.2;
      for (let j = 0; j < 6; j++)
        panel(bed, j % 2 ? chrome : lacquer, -0.272 - j * 0.459, 0.011, s * 0.547, 0.404, 0.056, 0.023);
      // Body-side clevis and rod-end trunnion
      const w = s * 0.652,
        worldZ = z + w;
      panel(base, steelBlue, px + 0.073, py - 0.393, worldZ, 0.202, 0.37, 0.15, 0.021);
      cutPlate(bed, marine, w * 0.84, 0.244, [
        [-0.914, -0.066],
        [-1.348, -0.066],
        [-1.201, -0.235],
        [-1.063, -0.235],
      ]);
      rod(bed, iron, -1.14, -0.145, w, 0.093, 0.224);
      rod(bed, alloy, -1.14, -0.145, w + s * 0.118, 0.056, 0.035, 'z', 8);
      rod(base, iron, px + 0.019, py - 0.489, worldZ, 0.101, 0.235);
      rod(base, alloy, px + 0.019, py - 0.489, worldZ + s * 0.122, 0.062, 0.048, 'z', 8);
      leaf.add(packParts(bed));
      const actuator = new rt(),
        jacket = new rt(),
        ram = new rt();
      actuator.position.set(px + 0.019, py - 0.489, worldZ);
      rig.add(actuator);
      rod(jacket, 0xbe5420, 0, 0.443, 0, 0.077, 0.705, 'y', 32);
      for (let u of [0.116, 0.749, 0.806]) {
        rod(jacket, iron, 0, u, 0, 0.087, 0.051, 'y');
        rod(jacket, nickel, 0, u + 0.026, 0, 0.085, 0.012, 'y');
      }
      for (let u of [0.184, 0.711]) {
        rod(jacket, brass, 0, u, s * 0.096, 0.029, 0.067, 'z', 6);
        rod(jacket, iron, 0, u, s * 0.135, 0.024, 0.03);
      }
      rod(jacket, iron, 0, 0.052, 0, 0.05, 0.106, 'y');
      rod(jacket, nickel, 0, 0.443, s * 0.121, 0.013, 0.55, 'y', 10);
      rod(ram, chrome, 0, -0.46, 0, 0.042, 0.889, 'y', 28);
      rod(ram, iron, 0, -0.098, 0, 0.051, 0.069, 'y', 12);
      actuator.add(packParts(jacket), ram);
      parts.push({ leaf, actuator, ram });
      // Tail light clusters and hydraulic supply connections
      panel(base, tar, -8.552, -0.916, s * 1.097, 0.098, 0.131, 0.608, 0.031);
      for (let i = 0; i < 3; i++) {
        let Z = s * (0.901 + i * 0.194);
        panel(base, [chrome, 0xb51219, signal][i], -8.609, -0.918, Z, 0.031, 0.092, 0.167, 0.015);
        for (let j = -2; j <= 2; j++)
          rod(base, [led, 0xff4543, 0xffbc33][i], -8.631, -0.92, Z + j * 0.029, 0.011, 0.013, 'x', 8);
      }
      hose(
        base,
        tar,
        0.018,
        [-8.085, -0.735, s * 1.63],
        [-8.316, -0.828, s * 1.824],
        [-8.45, -1.106, s * 1.77],
        [-8.527, -1.088, s * 1.61],
      );
    }
    rig.add(packParts(base));
    let amount = 0;
    return (dt) => {
      let goal = Number(by('rampTravel').value) / 100;
      amount += Math.sign(goal - amount) * Math.min(Math.abs(goal - amount), Math.min(1, dt) * 1.1);
      let theta = 0.38 - 1.835 * amount;
      rig.userData.fold = amount;
      for (let { leaf, actuator, ram } of parts) {
        leaf.rotation.z = theta;
        let x = -1.14 * Math.cos(theta) + 0.145 * Math.sin(theta) - 0.019,
          y = -1.14 * Math.sin(theta) - 0.145 * Math.cos(theta) + 0.489;
        actuator.rotation.z = Math.atan2(-x, y);
        ram.position.y = Math.hypot(x, y);
      }
      return [px - 1.785 * Math.cos(theta), py - 1.785 * Math.sin(theta), 0.863];
    };
  }
  const add = (parent = root) => {
    const a = new rt();
    parent.add(a);
    return a;
  };
  const tractor = add(),
    cab = add(tractor),
    under = add();
  const ground = gu({ y: -1.95, radius: 7.65 });
  root.add(ground);
  ground.position.x = 0;
  ground.traverse((o) => {
    if (o.name === 'baseMount_ring') o.visible = false;
  });
  ground.userData.contactMaterial.uniforms.uOpacity.value = 0.41;
  let targetAxle;
  const sides = [-1, 1];
  function bolt(g, x, y, z, r = 0.018) {
    rod(g, alloy, x, y, z, r, 0.02, 'z', 6);
  }
  function tag(g, z, x, y, w, h) {
    panel(g, black, x, y, z, w, h, 0.025);
    panel(g, signal, x, y, z + Math.sign(z) * 0.02, w * 0.72, h * 0.55, 0.017);
  }
  function axle(x, cabAxle = false, steer = false) {
    const under = cabAxle ? cab : targetAxle;
    const h = steer ? -1.445 : cabAxle ? -1.505 : -1.527;
    rod(under, iron, x, h, 0, 0.099, 1.975);
    for (let s of sides) {
      for (let off of steer ? [1.04] : cabAxle ? [0.786, 1.107] : [0.815, 1.097])
        (cabAxle ? tractor : targetAxle).add(mr(x, s * off));
      let b = s * 0.552;
      rod(under, shadowSteel, x, h, b, 0.175, 0.189);
      rod(under, alloy, x, h, b + s * 0.105, 0.192, 0.033);
      for (let i = 0; i < 8; i++)
        bolt(under, x + 0.139 * Math.cos(i * 0.7854), h + 0.139 * Math.sin(i * 0.7854), s * 0.689);
      panel(under, iron, x, h + 0.129, b, 0.311, 0.114, 0.182);
      if (steer) continue;
      panel(under, shadowSteel, x + 0.083, h + 0.14, b, 0.91, 0.095, 0.139).rotation.z = 0.15;
      panel(under, iron, x + 0.43, h + 0.319, b, 0.135, 0.327, 0.147);
      rod(under, alloy, x + 0.43, h + 0.189, b, 0.05, 0.216);
      rod(under, black, x - 0.223, h + 0.269, b, 0.125, 0.192, 'y');
      for (let k of [-1, 1]) rod(under, nickel, x - 0.223, h + 0.269 + k * 0.095, b, 0.133, 0.026, 'y');
      linkBar(under, 0xce7026, [x + 0.025, h + 0.049, b - s * 0.122], [x + 0.231, -1.231, b - s * 0.122], 0.04);
      linkBar(under, nickel, [x + 0.231, -1.231, b - s * 0.122], [x + 0.291, -1.108, b - s * 0.122], 0.02);
      rod(under, iron, x + 0.114, h, s * 0.341, 0.088, 0.176);
      panel(under, black, x - 0.508, -1.66, s * 0.952, 0.033, 0.409, 0.595);
    }
  }
  // Low-deck 4x2 tractor
  const shell = add(cab);
  cabShell(shell, lacquer, 2.215);
  shell.scale.y = 0.965;
  shell.position.y = -0.07;
  for (let x of [5.32, 6.58, 9.4]) {
    axle(x, true, x > 9);
    for (let s of sides) {
      let arch = turning(
        cab,
        x > 9 ? lacquer : iron,
        [
          [0.542, -0.221],
          [0.6, -0.221],
          [0.6, 0.221],
          [0.542, 0.221],
          [0.542, -0.221],
        ],
        0.155,
        Math.PI - 0.31,
        32,
      );
      arch.position.set(x, x > 9 ? -1.445 : -1.505, s * 1.013);
      if (x > 9) tag(cab, s * 1.25, x, -0.873, 0.186, 0.066);
    }
  }
  for (let s of sides) {
    panel(cab, iron, 7.35, -1.184, s * 0.491, 5.9, 0.196, 0.187);
    panel(cab, black, 7.727, -1.397, s * 0.862, 1.566, 0.522, 0.543, 0.086);
    panel(cab, lacquer, 7.701, -1.333, s * 1.165, 1.538, 0.568, 0.108, 0.043);
    for (let j = 0; j < 3; j++) panel(cab, tar, 8.194, -1.391 - j * 0.071, s * 1.223, 0.302, 0.034, 0.018);
    panel(cab, alloy, 7.74, -1.071, s * 1.225, 1.386, 0.023, 0.016);
    rod(cab, iron, 8.316, 0.064, s * 0.904, 0.087, 1.995, 'y');
    for (let j = 0; j < 2; j++) panel(cab, black, 8.317, 0.709 + j * 0.343, s * 0.943, 0.159, 0.085, 0.165);
    panel(cab, shadowSteel, 8.304, 0.396, s * 1.11, 0.125, 2.254, 0.05);
    let prev = [7.806, -0.118, s * 0.54];
    for (let j = 1; j <= 40; j++) {
      let u = j / 40,
        next = [
          7.806 + u * 0.656,
          -0.118 + 0.44 * u + 0.061 * Math.sin(u * 40),
          s * (0.54 + 0.063 * Math.cos(u * 40)),
        ];
      linkBar(cab, s < 0 ? black : red, prev, next, 0.021);
      prev = next;
    }
  }
  rod(cab, black, 6.527, -1.109, 0, 0.471, 0.105, 'y');
  rod(cab, alloy, 6.527, -1.061, 0, 0.126, 0.236, 'y');
  rod(cab, iron, 7.52, -1.416, 0, 0.085, 2.528, 'x');
  rod(cab, shadowSteel, 6.19, -1.506, 0, 0.204, 0.389);
  panel(cab, iron, 9.707, -1.165, 0, 1.265, 0.502, 0.798, 0.066);
  // F and R are the ends of the closed trailer. J is the telescopic joint.
  const F = 7.6,
    R = wind ? -10.4 : -7,
    J = 1.3,
    base = F - R,
    max = N * S,
    D = low ? -0.68 : -0.348,
    Y = D - 0.368,
    W = low ? 1.63 : 1.31,
    colors = [0x204973, 0xd17916, 0x087e8c, 0xb32c43, 0x5066af],
    rear = add(),
    fixed = add(),
    axles = [],
    tubes = [],
    pins = [],
    pads = [],
    load = add(),
    ramps = add(rear),
    map = plankMap();
  let v = 'all',
    e = wind ? max : low ? 4 : 3,
    run = false,
    dir = 1,
    xray = false,
    split = false,
    dims = true,
    loaded = wind ? 4 : 0,
    night = false;
  packParts(cab);
  for (let k = 0; k < N + (wind ? 1 : 2); k++) {
    let x = R + 1.13 + k * 1.225;
    targetAxle = add(rear);
    axle(x);
    packParts(targetAxle);
    let pivot = add(rear);
    pivot.position.x = x;
    pivot.add(targetAxle);
    targetAxle.position.x = -x;
    axles.push(pivot);
    for (let s of sides) {
      panel(under, iron, x, -1.053, s * 0.572, 0.78, 0.15, 0.17);
      panel(under, gun, x, -1.026, s * 0.99, 1.05, 0.048, 0.594, 0.016);
      rod(under, nickel, x, -1.02, s * 0.55, 0.208, 0.065, 'y');
    }
  }
  rear.add(packParts(under));
  function bed(p, a, b, w) {
    let g = add(p),
      l = b - a,
      c = (a + b) / 2;
    for (let s of sides) {
      panel(g, marine, c, D - 0.142, s * (w - 0.072), l, 0.269, 0.132);
      for (let y of [D - 0.018, D - 0.267]) panel(g, steelBlue, c, y, s * (w - 0.082), l, 0.033, 0.188);
      for (let k = 0; k < Math.floor(l / 0.46); k++) {
        let x = a + 0.229 + k * 0.46;
        panel(g, k % 2 ? chrome : 0xca2536, x, D - 0.105, s * (w + 0.003), 0.431, 0.056, 0.017);
        hexBolt(g, x, D - 0.211, s * (w + 0.007), 0.022);
        if (k % 3 === 0) {
          tag(g, s * (w + 0.016), x, D - 0.195, 0.126, 0.059);
          panel(g, iron, x, D - 0.016, s * (w - 0.22), 0.143, 0.029, 0.089);
        }
        panel(g, iron, x, D - 0.173, (s * (w + 0.62)) / 2, 0.083, 0.171, w - 0.62);
      }
      for (let j = 0; j < 4; j++) {
        let z = s * (0.409 + ((j + 0.5) * (w - 0.561)) / 4);
        let plank = panel(p, 0xf8e0c4, c, D - 0.044, z, l - 0.014, 0.074, (w - 0.561) / 4 - 0.008);
        plank.material.map = map;
      }
      for (let k = 0; k < Math.floor(l / 1.32); k++) {
        let x = a + 0.51 + 1.32 * k;
        panel(g, black, x, D - 0.035, s * (w - 0.283), 0.227, 0.035, 0.093);
        rod(g, nickel, x, D - 0.004, s * (w - 0.283), 0.022, 0.192, 'x');
      }
    }
    panel(g, steelBlue, c, D - 0.048, 0, l, 0.085, 0.816);
    for (let i = 0; i < l - 0.12; i += 0.21) panel(g, alloy, a + 0.099 + i, D - 0.001, 0, 0.024, 0.014, 0.766);
    packParts(g);
  }
  bed(fixed, J, low ? 4.22 : F, W);
  bed(rear, R, J - 0.014, W);
  if (low) {
    let neck = add(fixed);
    neck.position.set(1.575, -0.363, 0);
    neck.scale.y = 0.778;
    rigNeck(neck);
  } else {
    panel(fixed, marine, 6.06, -0.735, 0, 2.96, 0.424, 1.66);
    for (let s of sides) {
      panel(fixed, iron, 6, -0.722, s * 0.846, 2.99, 0.111, 0.061);
      for (let k = 0; k < 8; k++) hexBolt(fixed, 4.75 + k * 0.347, -0.72, s * 0.893);
    }
  }
  rod(fixed, iron, 6.38, -0.937, 0, 0.44, 0.214, 'y');
  for (let s of sides) {
    panel(fixed, iron, 3.68, -1.055, s * 0.971, 0.204, 0.625, 0.191);
    panel(fixed, nickel, 3.68, -1.507, s * 0.971, 0.145, 0.286, 0.135);
    panel(fixed, tar, 3.68, -1.661, s * 0.971, 0.351, 0.053, 0.262);
    linkBar(fixed, iron, [3.68, -1.34, s * 0.97], [2.85, D - 0.211, s * 0.951], 0.039);
    for (let a of [fixed, rear]) {
      let x = a === fixed ? 2.38 : -0.01;
      panel(a, gun, x, -1.148, s * 1.008, 1.61, 0.421, 0.463, 0.053);
      panel(a, iron, x, -1.14, s * 1.242, 1.532, 0.355, 0.023);
      for (let t of [-0.53, 0.53]) panel(a, chrome, x + t, -1.067, s * 1.261, 0.16, 0.042, 0.028);
      for (let y of [-1.413, -1.619]) panel(a, alloy, x, y, s * 1.235, 1.678, 0.097, 0.064);
      for (let t of [-0.689, 0.689]) panel(a, iron, x + t, -1.306, s * 1.157, 0.083, 0.714, 0.069);
    }
  }
  let rampFn;
  if (low) {
    ramps.position.set(R + 8.542, D + 0.538, 0);
    rampFn = rigRamps(ramps);
  }
  if (!low) {
    panel(rear, steelBlue, R + 0.032, D - 0.347, 0, 0.188, 0.61, 2.61);
    panel(rear, nickel, R + 0.011, -1.612, 0, 0.189, 0.132, 2.46);
    for (let s of sides) {
      panel(rear, gun, R + 0.104, -1.184, s * 0.76, 0.13, 0.876, 0.12);
      panel(rear, tar, R - 0.093, D - 0.389, s * 0.859, 0.101, 0.23, 0.74, 0.028);
      for (let k = 0; k < 3; k++)
        panel(
          rear,
          [red, signal, chrome][k],
          R - 0.153,
          D - 0.389,
          s * (0.631 + k * 0.226),
          0.024,
          0.15,
          0.19,
          0.012,
        );
    }
  }
  const L0 = S + (wind ? 1.15 : 0.94);
  for (let i = 0; i <= N; i++) {
    let g = add(),
      h = 0.513 - 0.072 * i,
      w = 1.01 - 0.146 * i,
      col = colors[i],
      len = L0 - i * 0.059;
    for (let s of sides) {
      panel(g, col, -len / 2, s * (h / 2 - 0.013), 0, len, 0.026, w);
      panel(g, col, -len / 2, 0, s * (w / 2 - 0.013), len, h - 0.049, 0.026);
      for (let y of [-1, 1]) panel(g, nickel, -len / 2, y * (h / 2 - 0.047), (s * w) / 2, len, 0.016, 0.009);
      for (let k = 0; k <= S * 2; k++) {
        let x = -0.173 - k * 0.5;
        rod(g, alloy, x, 0, s * (w / 2 + 0.002), 0.071, 0.006);
        rod(g, black, x, 0, s * (w / 2 + 0.007), 0.053, 0.009);
        panel(g, chrome, x + 0.117, 0, s * (w / 2 + 0.006), 0.013, 0.055, 0.009);
      }
      panel(g, gun, -0.096, 0, s * (w / 2 + 0.017), 0.198, h + 0.023, 0.032);
      for (let y of [-1, 1]) hexBolt(g, -0.072, y * (h / 2 - 0.039), s * (w / 2 + 0.04), 0.024);
    }
    packParts(g);
    tubes.push(g);
    if (i < N) {
      let pin = add();
      rod(pin, alloy, 0, 0, 0, 0.045, w + 0.26);
      rod(pin, ochre, 0, 0, w / 2 + 0.138, 0.109, 0.089, 'z', 12);
      rod(pin, tar, 0, 0, w / 2 + 0.185, 0.044, 0.017);
      panel(pin, signal, 0, 0.099, w / 2 + 0.159, 0.046, 0.212, 0.04);
      pins.push(pin);
    }
    if (i && i < N) {
      let p = add();
      panel(p, marine, 0, -0.094, 0, 0.51, 0.184, W * 1.99);
      for (let k = -2; k <= 2; k++) panel(p, alloy, k * 0.098, 0.002, 0, 0.08, 0.026, W * 1.96);
      for (let s of sides) tag(p, W * s, 0, -0.074, 0.33, 0.09);
      pads.push(p);
    }
  }
  const freight = [add(load), add(load), add(load), add(load)];
  const start = low ? 3.73 : 7.18,
    end = R - max + 0.72,
    span = start - end,
    cx = (start + end) / 2;
  for (let k = 1; k <= 3; k++) {
    let g = freight[k];
    for (let a of [start - 0.94, end + 1.12]) {
      panel(g, 0xb6874d, a, D + 0.103, 0, 0.354, 0.204, 2.38);
      for (let s of sides) {
        panel(g, ochre, a, D + 0.558, s * 1.148, 0.13, 1.126, 0.122);
        panel(g, iron, a, D + 0.143, s * 1.148, 0.162, 0.262, 0.148);
      }
    }
    if (k === 1) {
      for (let s of sides) {
        panel(g, 0x557389, cx, D + 0.773, s * 0.566, span, 1.13, 0.084);
        for (let y of [0.248, 1.298]) panel(g, 0x7692a4, cx, D + y, s * 0.566, span, 0.087, 0.768);
        for (let x = start - 0.17; x > end; x -= 1.55)
          panel(g, 0x617e94, x, D + 0.773, s * 0.566, 0.057, 0.99, 0.604);
      }
    } else if (k === 2) {
      for (let j = 0; j < 5; j++) {
        let z = j < 3 ? (j - 1) * 0.673 : (j - 3.5) * 0.673,
          y = D + (j < 3 ? 0.541 : 1.124);
        let pipe = turning(g, 0x536273, [
          [0.289, -span / 2],
          [0.332, -span / 2],
          [0.332, span / 2],
          [0.289, span / 2],
          [0.289, -span / 2],
        ]);
        pipe.rotation.y = Math.PI / 2;
        pipe.position.set(cx, y, z);
        for (let x of [end + 0.04, start - 0.04, cx]) rod(g, nickel, x, y, z, 0.336, 0.053, 'x');
      }
    } else {
      rod(g, 0xced9dd, cx, D + 1.287, 0, 1.08, span, 'x', 48);
      for (let x of [end, start, cx, end + 1.07, start - 1.07]) {
        rod(g, 0x62798b, x, D + 1.287, 0, 1.125, 0.109, 'x', 48);
        for (let j = 0; j < 20; j++)
          rod(
            g,
            alloy,
            x,
            D + 1.287 + 0.993 * Math.cos(j * 0.31416),
            0.993 * Math.sin(j * 0.31416),
            0.04,
            0.163,
            'x',
            6,
          );
      }
      for (let j = 0; j < 3; j++) {
        let x = start - 3 - j * 3;
        rod(g, gun, x, D + 2.487, 0, 0.146, 0.464, 'y');
        rod(g, alloy, x, D + 2.74, 0, 0.23, 0.071, 'y');
      }
    }
    packParts(g);
  }
  const blade = add(load);
  if (wind) {
    const points = [],
      idx = [],
      M = 48;
    for (let i = 0; i <= 110; i++) {
      let u = i / 110,
        blend = Math.min(1, u * 4),
        ch = (1 - blend) * 1.12 + blend * (2.34 * (1 - u) ** 0.73 + 0.036),
        th = (1 - blend) * 1.12 + blend * (0.44 * (1 - u) + 0.025),
        tw = (1 - u) * 0.51;
      for (let j = 0; j < M; j++) {
        let a = (j * 2 * Math.PI) / M,
          z = Math.cos(a) * ch,
          y = Math.sin(a) * th * (1 + blend * 0.44 * Math.cos(a)),
          p = i * M + j,
          q = i * M + ((j + 1) % M);
        points.push(
          new L(
            6.92 - 58 * u,
            D + 1.625 + y * Math.cos(tw) + z * Math.sin(tw) + u ** 5 * 1.71,
            z * Math.cos(tw) - y * Math.sin(tw) + u * u * 0.87,
          ),
        );
        if (i) idx.push(p - M, q - M, p, q - M, q, p);
      }
    }
    for (let [a, b, c] of [
      [0, 3, 0x406484],
      [3, 83, 0x8096a9],
      [83, 88, 0xca2636],
      [88, 94, 0xa3b3c3],
      [94, 100, 0xd22731],
      [100, 105, 0x97abbc],
      [105, 110, 0xcd162c],
    ]) {
      let part = gridSkin(
        blade,
        c,
        points.slice(a * M, (b + 1) * M),
        idx.slice(a * M * 6, b * M * 6).map((j) => j - a * M),
      );
      part.material.roughness = 0.68;
    }
    for (let i = 0; i < 2; i++)
      rod(blade, i ? 0xd4dce4 : gun, 6.94 + i * 0.094, D + 1.625, 0, i ? 1.071 : 1.157, 0.119, 'x', 64);
    rod(blade, 0x3c5064, 7.099, D + 1.625, 0, 0.914, 0.025, 'x', 64);
    for (let j = 0; j < 42; j++)
      rod(
        blade,
        iron,
        7.098,
        D + 1.625 + 1.014 * Math.cos(j * 0.1496),
        1.014 * Math.sin(j * 0.1496),
        0.036,
        0.124,
        'x',
        8,
      );
    for (let x of [5.94, -48.9]) {
      let holder = add(),
        mount = x < 0 ? rear : fixed;
      mount.add(holder);
      holder.name = 'saddle';
      if (x < 0) holder.position.x = max;
      let blade = holder;

      let back = x < 0;
      if (back) {
        panel(blade, tar, x, D + 2.927, 0.79, 0.59, 0.073, 0.665);
        for (let side of sides) {
          linkBar(blade, ochre, [x, D + 0.25, side * 1.13], [x, D + 2.74, 0.635 + side * 0.29], 0.076);
          panel(blade, marine, x, D + 3.067, 0.79 + side * 0.342, 0.48, 0.374, 0.061);
        }
      } else {
        panel(blade, tar, x, D + 0.499, 0, 0.65, 0.035, 0.674);
      }
      panel(blade, marine, x, D + 0.131, 0, 1.18, 0.243, 2.58);
      panel(
        blade,
        ochre,
        x,
        D + (back ? 1.57 : 0.36),
        back ? 0.64 : 0,
        0.58,
        back ? 2.66 : 0.32,
        back ? 0.879 : 1.73,
      );
      for (let s of sides) {
        panel(blade, marine, x, D + 1.03, s * 1.198, 0.3, 2.02, 0.139);
        linkBar(blade, steelBlue, [x + 0.49, D + 0.18, s * 1.14], [x, D + 1.74, s * 1.14], 0.07);
        if (!back) panel(blade, ochre, x, D + 0.73, s * 0.816, 0.661, 0.18, 0.68).rotation.x = -s * 0.75;
      }
    }
    packParts(blade);
    freight.push(blade);
  }

  const cargoButtons = [...studio.querySelectorAll('[data-c]')];
  const names = cargoButtons.map((button) => button.textContent);
  by('travel').max = max;
  by('stages').innerHTML = colors
    .slice(1, N + 1)
    .map(
      (c, i) =>
        '<div>第 ' +
        (i + 1) +
        ' 级<i><em style="background:#' +
        c.toString(16).padStart(6, '0') +
        '"></em></i><span></span></div>',
    )
    .join('');
  const stageEls = [...by('stages').children];
  let lastFrame = '',
    oldE = -1;
  function pose(reset = false) {
    const r = R - e,
      left = r - (low ? 3.5 : loaded === 4 ? 1.8 : 1),
      mid = (left + 11) / 2,
      width = (11 - left) * 1.13;
    const stage = Math.min(N - 1, Math.floor(Math.max(0, e - 0.001) / S));
    const focus = J - e + Math.min(e, stage * S);
    const views = {
      hub: [[6.2, 0.89, 0], [0.83, 0.24, 1], 7.44, 5.37],
      cradle: [[r + 1.5, 1, 0], [-0.42, 0.29, 1], 8.8, 6.98],
      all: [[mid, 0.03, 0], [0.55, 0.394, 1], width, 8.9],
      side: [[mid, -0.21, 0], [0, 0.003, 1], width, 7.5],
      top: [[mid, 0, 0], [0, 1, 0.004], width, 6.8],
      under: [[mid, -0.84, 0], [0.18, -1, 0.477], width, 7.4],
      pin: [[focus - 0.16, Y, 0.49], [0.45, 0.33, 1], 3.19, 1.98],
      beam: [
        [J - (e + L0) / 2, Y + (split ? N * 0.49 : 0), 0],
        [0.26, 0.42, 1],
        (L0 + e) * 1.18,
        split ? (N + 1) * 1.67 : 4.4,
      ],
      axle: [[r + 2.68, -1.3, 0.54], [-0.51, 0.216, 1], wind ? 9.7 : 8.1, 4.83],
      tail: [[r - 0.73, -0.46, 0], [-1, 0.41, 0.71], 8.4, 6.87],
      cab: [[8.53, 0.12, 0], [1, 0.325, 0.704], 8.73, 6.44],
    };
    let [c, d, w, h] = views[v],
      aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight),
      a = Math.max(w, h * aspect) / 2;
    camera.left = -a;
    camera.right = a;
    camera.top = a / aspect;
    camera.bottom = -a / aspect;
    camera.far = 190;
    if (reset) {
      camera.zoom = 1;
      controls.target.set(...c);
      camera.position
        .set(...d)
        .normalize()
        .multiplyScalar(68)
        .add(controls.target);
    } else {
      let shift = new L(...c).sub(controls.target);
      camera.position.add(shift);
      controls.target.set(...c);
    }
    camera.updateProjectionMatrix();
    controls.update();
  }
  function view(k) {
    if (k === 'hub' || k === 'cradle') {
      loaded = 4;
      e = max;
      run = false;
    }
    v = k;
    split = false;
    xray = ['pin', 'beam'].includes(k);
    pose(true);
    update();
  }
  function update() {
    by('play').textContent = run ? '暂停' : e === 0 || e === max ? '自动伸缩' : '播放伸缩';
    for (let b of cargoButtons) b.ariaPressed = String(loaded === +b.dataset.c);
    by('xray').ariaPressed = String(xray);
    by('explode').ariaPressed = String(split);
    by('measure').ariaPressed = String(dims);
    by('tip').textContent = split
      ? '分解视图将各节主梁上下错开，保留实际纵向位置。'
      : xray
        ? '半透明外梁可观察内梁。选择“锁止销”查看孔位与插销。'
        : '选择主梁或锁止销可查看套接细节。拖动行程条可逐级抽拉。';
    by('loadInfo').textContent = loaded
      ? names[loaded] + ' · 示意长度 ' + (loaded === 4 ? '58.00' : span.toFixed(2)) + ' m。调整行程将自动卸货。'
      : '选货后自动全展。伸缩过程中保持空车。';
    by('angle').textContent = by('steer').value + '°';
    if (low) by('fold').textContent = +by('rampTravel').value > 50 ? '放下爬梯' : '收起爬梯';
    lastFrame = '';
    invalidate();
  }
  function render(dt) {
    if (run) {
      e += (dir * dt * max) / (N * 2.1 + 3);
      if (e >= max) {
        e = max;
        dir = -1;
      } else if (e <= 0) {
        e = 0;
        dir = 1;
      }
      invalidate();
    }
    if (low) {
      rampFn(still ? 2 : dt);
      if (Math.abs(ramps.userData.fold - +by('rampTravel').value / 100) > 0.0001) invalidate();
    }
    let isolated = v === 'beam' || v === 'pin';
    if (oldE !== e) {
      pose();
      oldE = e;
    }
    let stamp = [e, v, xray, split, loaded, run, by('steer').value, ramps.userData.fold].join();
    if (stamp !== lastFrame) {
      lastFrame = stamp;
      for (let g of [tractor, rear, fixed, load]) g.visible = !isolated;
      if (wind)
        for (let g of [rear, fixed])
          for (let child of g.children) if (child.name === 'saddle') child.visible = loaded === 0 || loaded === 4;
      rear.position.x = -e;
      ground.position.x = 1.45 - e / 2;
      ground.scale.x = (22 + e) / 16;
      axles.forEach((a, k) => (a.rotation.y = ((+by('steer').value * Math.PI) / 180) * (1 - k / axles.length)));
      freight.forEach((g, i) => (g.visible = i === loaded));
      tubes.forEach((g, i) => {
        let offset = Math.min(e, i * S),
          x = J - e + offset,
          y = Y + (split ? i * 0.998 : 0);
        g.position.set(x, y, 0);
        g.traverse((o) => {
          if (!o.isMesh) return;
          let translucent = xray && !split && i < N;
          o.material.transparent = translucent;
          o.material.opacity = translucent ? 0.195 : 1;
          o.material.depthWrite = !translucent;
          o.castShadow = !translucent;
        });
        if (i < N) {
          let travel = Math.min(S, Math.max(0, e - i * S)),
            free = (run && e >= i * S && e <= (i + 1) * S) || Math.abs(travel * 2 - Math.round(travel * 2)) > 0.005;
          pins[i].position.set(x - 0.173, y, free || split ? 1.15 : 0);
          pins[i].visible = split || i === 0 || e > i * S - 0.001;
          if (i) {
            pads[i - 1].position.set(x, D, 0);
            pads[i - 1].visible = !isolated && travel > 0.52;
          }
          stageEls[i].querySelector('em').style.width = (travel / S) * 100 + '%';
          stageEls[i].querySelector('span').textContent = travel.toFixed(2) + ' m';
        }
      });
      by('travel').value = e;
      by('lengthM').textContent = (base + e).toFixed(2) + ' m';
      by('delta').textContent = '+' + e.toFixed(2) + ' m';
      renderer.shadowMap.needsUpdate = true;
    }
    ground.visible = !isolated && camera.position.y > -1.95;
    renderer.render(scene, camera);
    measure();
  }
  function measure() {
    const svg = by('scale'),
      w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!dims || !['side', 'all', 'top', 'under', 'beam'].includes(v)) {
      svg.innerHTML = '';
      return;
    }
    function point(x, y, z) {
      let q = new L(x, y, z).project(camera);
      return [((q.x + 1) * w) / 2, ((1 - q.y) * h) / 2];
    }
    let beam = v === 'beam',
      a = point(beam ? J - e - L0 : R - e, beam ? Y : D, 0),
      b = point(beam ? J : F, beam ? Y : D, 0),
      y = h < 360 ? h * 0.765 : h * 0.815;
    function line(a, b, y, txt, col) {
      let x = a[0],
        z = b[0];
      if (Math.abs(z - x) < 54 || Math.min(x, z) < 0 || Math.max(x, z) > w) return '';
      return (
        '<path d="M' +
        x +
        ' ' +
        a[1] +
        'V' +
        y +
        'H' +
        z +
        'V' +
        b[1] +
        '" fill="none" stroke="' +
        col +
        '" stroke-dasharray="3 3" opacity=".54"/><path d="M' +
        x +
        ' ' +
        (y - 6) +
        'v12m0 -6H' +
        z +
        'm0 -6v12" stroke="' +
        col +
        '" /><rect x="' +
        ((x + z) / 2 - 51) +
        '" y="' +
        (y - 11) +
        '" width="102" height="22" rx="5" fill="var(--paper)"/><text text-anchor="middle" fill="' +
        col +
        '" x="' +
        (x + z) / 2 +
        '" y="' +
        (y + 4) +
        '">' +
        txt +
        '</text>'
      );
    }
    let text = line(
      a,
      b,
      y,
      (beam ? '梁组 ' : '挂车 ') + (beam ? L0 + e : base + e).toFixed(2) + ' m',
      night ? '#ff8497' : '#b1233b',
    );
    if (e > 0.05 && !split) {
      let c = point(J - e, D, 0),
        d = point(J, D, 0);
      if (Math.abs(c[0] - d[0]) > 106)
        text += line(
          c,
          d,
          Math.max(64, h * 0.209),
          '伸出 ' + e.toFixed(2) + ' m',
          night ? '#65dfe3' : '#086877',
        );
    }
    svg.innerHTML = text;
  }

  // A change of extension always unloads the cargo. Do not leave the camera
  // pointed at a blade fitting once the blade has been removed.
  function updateTravel() {
    if (v === 'hub' || v === 'cradle') selectView('all');
    else update();
  }
  for (const button of cargoButtons)
    button.onclick = () => {
      run = false;
      loaded = Number(button.dataset.c);
      if (loaded) {
        e = max;
        dir = -1;
        if (low) by('rampTravel').value = 100;
      }
      selectView('all');
    };
  function go(x) {
    loaded = 0;
    run = false;
    e = x;
    dir = x === max ? -1 : 1;
    updateTravel();
  }
  by('travel').oninput = () => go(+by('travel').value);
  by('closeAll').onclick = () => go(0);
  by('extend').onclick = () => go(max);
  by('play').onclick = () => {
    loaded = 0;
    run = !run;
    if (e >= max) dir = -1;
    if (e <= 0) dir = 1;
    updateTravel();
  };
  by('steer').oninput = update;
  by('xray').onclick = () => {
    if (!split && !xray && v !== 'beam' && v !== 'pin') {
      selectView('beam');
      return;
    }
    if (split) {
      split = false;
      xray = true;
      pose(true);
    } else xray = !xray;
    update();
  };
  by('explode').onclick = () => {
    if (split) {
      selectView('all');
      return;
    }
    selectView('beam');
    split = true;
    xray = false;
    pose(true);
    update();
  };
  by('measure').onclick = () => {
    dims = !dims;
    update();
  };
  if (low) {
    const slider = by('rampTravel');
    slider.oninput = () => {
      run = false;
      loaded = 0;
      if (v !== 'tail') selectView('tail');
      else update();
    };
    by('fold').onclick = () => {
      slider.value = +slider.value > 50 ? 0 : 100;
      slider.oninput();
    };
  }
  by('reset').onclick = () => {
    loaded = 0;
    run = false;
    e = 0;
    dir = 1;
    by('steer').value = 0;
    if (low) by('rampTravel').value = 100;
    dims = true;
    selectView('all');
  };
  by('theme').onclick = () => {
    night = !night;
    studio.classList.toggle('vr-night', night);
    engine.setTheme(night ? 'dark' : 'light');
    scene.background = new Be(night ? 0x141b28 : 0xf1f4f7);
    renderer.shadowMap.needsUpdate = true;
    by('theme').textContent = night ? '浅色背景' : '深色背景';
    invalidate();
  };
  controls.maxDistance = 120;
  controls.minPolarAngle = 0.0005;
  renderer.shadowMap.autoUpdate = false;
  scene.background = new Be(0xf1f4f7);
  if (low) rampFn(2);
  return {
    view,
    render,
    resize() {
      engine.resize();
      pose(true);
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
      by('scale').replaceChildren();
      studio.classList.remove('vr-night');
      engine.dispose();
    },
  };
}
