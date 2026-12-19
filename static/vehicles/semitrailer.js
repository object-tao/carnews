// Shared cab, chassis and cargo bay for the curtain, box, insulated and steel trailers.
export function mount(canvas, { engine: kit, software, still, selectView, cooling }) {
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

  const studio = canvas.closest('.vr-studio');
  const by = (name) => studio.querySelector('#mega-' + name);
  const scale = by('scale');
  const engine = _u(canvas, { frustumSize: 8, pixelRatioCap: software ? 1 : 1.8, software, still });
  const { scene, root, camera, renderer, controls } = engine;
  renderer.shadowMap.autoUpdate = false;
  scene.background = new Be(0xf1f3f6);
  const model = studio.dataset.body;
  const insulated = model === 'thermo' || model === 'reefer';
  const steel = model === 'steel';
  const hardSided = insulated || steel || model === 'box' || model === 'mega-box';
  const adjustable = model === 'mega';
  const initialHeight = Number(studio.dataset.height) / 100;
  const rise = initialHeight === 2.7 ? 0.24 : 0;
  const FLOOR = -0.91 + rise,
    FR = 7.75,
    RE = -5.87,
    MID = 0.94,
    navy = 0x142956,
    blue = 0x244676,
    red = 0xb61329,
    silver = 0xbac6cd,
    black = 0x141c29,
    gun = 0x394859;
  const rig = new rt();
  root.add(rig);
  const add = (parent = rig) => {
    const a = new rt();
    parent.add(a);
    return a;
  };
  const tractor = add(),
    body = add(),
    frame = add(),
    cab = add(tractor),
    under = add(),
    doors = [],
    curtains = [],
    roof = add(),
    sliders = add(roof),
    pallets = [],
    bulkhead = add();
  const ground = gu({ y: -1.95, radius: 7.65 });
  rig.add(ground);
  ground.position.x = 2.32;
  ground.traverse((o) => {
    if (o.name === 'baseMount_ring') o.visible = false;
  });
  ground.userData.contactMaterial.uniforms.uOpacity.value = 0.41;
  const tx = [-4.29, -2.98, -1.67],
    sides = [-1, 1];
  function bolt(g, x, y, z, r = 0.018) {
    rod(g, alloy, x, y, z, r, 0.02, 'z', 6);
  }
  function tag(g, z, x, y, w, h) {
    panel(g, black, x, y, z, w, h, 0.025);
    panel(g, signal, x, y, z + Math.sign(z) * 0.02, w * 0.72, h * 0.55, 0.017);
  }
  const trailerGear = under;
  function axle(x, cabAxle = false, steer = false) {
    const under = cabAxle ? cab : trailerGear;
    const h = steer ? -1.445 : cabAxle ? -1.505 : -1.527;
    rod(under, iron, x, h, 0, 0.099, 1.975);
    for (let s of sides) {
      for (let off of steer ? [1.04] : cabAxle ? [0.786, 1.107] : [0.815, 1.097])
        (cabAxle ? tractor : rig).add(mr(x, s * off));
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
  for (let x of [6.195, 9.4]) {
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
    panel(cab, iron, 7.741, -1.184, s * 0.491, 4.99, 0.196, 0.187);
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
  for (let x of tx) axle(x);
  const deck = add();
  deck.position.y = rise;
  // Trailer chassis, landing legs, side guards, toolboxes and rear lighting
  for (let s of sides) {
    let z = s * 0.553;
    panel(frame, iron, 0.98, -1.125, z, 13.63, 0.195, 0.102);
    for (let y of [-1.041, -1.234]) panel(frame, shadowSteel, 0.95, y, z, 13.65, 0.031, 0.228);
    for (let x of [-5.18, -3.62, -2.28, -0.972, 0.235, 1.66, 3.19, 4.725, 6.73])
      panel(frame, iron, x, -1.044, s * 0.846, 0.076, 0.096, 0.71);
    for (let y of [-1.387, -1.589]) panel(frame, alloy, 1.636, y, s * 1.185, 4.939, 0.122, 0.061, 0.017);
    for (let x of [-0.76, 0.59, 2.48, 3.96]) {
      panel(frame, shadowSteel, x, -1.33, s * 1.138, 0.086, 0.636, 0.085);
      for (let y of [-1.387, -1.589]) bolt(frame, x, y, s * 1.224, 0.019);
    }
    panel(frame, black, 0.475, -1.406, s * 0.89, 1.974, 0.543, 0.452, 0.064);
    panel(frame, gun, 0.46, -1.406, s * 1.117, 1.859, 0.462, 0.022);
    for (let x of [-0.2, 1.12]) panel(frame, nickel, x, -1.29, s * 1.135, 0.177, 0.048, 0.026);
    panel(frame, iron, 4.414, -1.336, s * 0.863, 0.198, 0.614, 0.186);
    panel(frame, alloy, 4.414, -1.644, s * 0.863, 0.136, 0.206, 0.14);
    panel(frame, black, 4.414, -1.761, s * 0.863, 0.357, 0.05, 0.296);
    linkBar(frame, iron, [4.414, -1.497, s * 0.837], [3.624, -1.104, s * 0.576], 0.045);
    linkBar(frame, iron, [4.414, -1.508, s * 0.837], [4.414, -1.14, s * 0.034], 0.033);
    panel(deck, steelBlue, 0.94, -0.999, s * 1.23, 13.742, 0.185, 0.098);
    for (let j = 0; j < 24; j++) {
      const x = -5.603 + j * 0.567;
      panel(deck, j % 2 ? chrome : 0xc62232, x, -1.023, s * 1.284, 0.534, 0.047, 0.016);
      bolt(deck, x, -0.954, s * 1.284);
      if (j % 4 === 0) tag(deck, 1.3 * s, x, -1.074, 0.131, 0.055);
    }
    panel(frame, gun, -5.794, -1.407, s * 0.757, 0.139, 0.658, 0.141);
    panel(frame, tar, -5.965, -1.241, s * 0.833, 0.122, 0.224, 0.706, 0.047);
    for (let j = 0; j < 3; j++)
      panel(frame, [lacquer, red, signal][j], -6.033, -1.239, s * (0.64 + j * 0.191), 0.025, 0.13, 0.168);
  }
  panel(frame, nickel, -5.901, -1.684, 0, 0.138, 0.117, 2.463, 0.039);
  panel(frame, 0xe6b635, -5.89, -1.275, 0, 0.06, 0.166, 0.52);
  panel(deck, iron, MID, -0.981, 0, 13.688, 0.113, 2.458);
  if (!adjustable) {
    for (let s of sides) {
      panel(deck, iron, 0.94, -1.16, s * 0.553, 13.62, 0.205, 0.102);
      for (let k = 0; k < 18; k++) panel(deck, gun, -5.55 + k * 0.76, -1.09, s * 0.868, 0.072, 0.14, 0.694);
    }
  }
  packParts(deck);
  const floor = panel(body, 0xffffff, MID, FLOOR - 0.011, 0, 13.62, 0.022, 2.48);
  floor.material.map = plankMap();
  floor.material.roughness = 0.92;
  for (let j = 0; j < 12; j++) panel(frame, 0x614735, MID, FLOOR + 0.001, -1.15 + j * 0.209, 13.61, 0.002, 0.006);
  const posts = add();
  for (let s of sides) {
    panel(posts, steelBlue, FR + 0.052, 0.5, s * 1.222, 0.107, 1, 0.094);
    panel(posts, steelBlue, RE - 0.046, 0.5, s * 1.222, 0.094, 1, 0.094);
    for (let x of [FR + 0.05, RE - 0.052]) panel(roof, alloy, x, -0.158, s * 1.223, 0.084, 0.393, 0.078);
    panel(roof, alloy, MID, 0.057, s * 1.226, 13.805, 0.115, 0.112, 0.017);
    panel(roof, tar, MID, 0.002, s * 1.26, 13.786, 0.027, 0.023);
    for (let j = 0; j < 6; j++) tag(roof, s * 1.29, -5.77 + j * 2.68, 0.051, 0.102, 0.048);
  }
  panel(bulkhead, 0xbac6cf, FR + 0.039, 0.5, 0, 0.072, 1, 2.45);
  for (let j = -6; j <= 6; j++) panel(bulkhead, alloy, FR + 0.092, 0.5, j * 0.174, 0.04, 0.988, 0.041);
  bulkhead.position.y = FLOOR;
  for (let x of [FR + 0.054, RE - 0.055]) panel(roof, iron, x, 0.061, 0, 0.106, 0.12, 2.467);
  panel(sliders, 0xf2f3f4, 0, 0.088, 0, 13.62, 0.034, 2.414);
  for (let i = 0; i < 19; i++) panel(sliders, nickel, -6.652 + i * 0.739, 0.025, 0, 0.074, 0.049, 2.41);
  for (let g of [shell, cab, frame, under, bulkhead, roof, sliders]) packParts(g);

  posts.position.y = FLOOR;
  function makeTailLift() {
    const tray = add(),
      links = [];
    panel(tray, alloy, -0.73, -0.046, 0, 1.46, 0.085, 2.29);
    for (let k = 0; k < 24; k++) panel(tray, gun, -0.035 - 0.059 * k, 0.001, 0, 0.009, 0.005, 2.26);
    for (let s of sides) {
      panel(tray, signal, -0.73, 0.003, s * 1.126, 1.46, 0.008, 0.031);
      for (let k = 0; k < 7; k++)
        panel(tray, k % 2 ? red : chrome, -1.47, -0.046, s * (0.086 + 0.16 * k), 0.019, 0.059, 0.145);
      for (let k = 0; k < 2; k++) {
        let arm = add(tray);
        arm.position.set(-0.21, -0.085, s * (0.65 + k * 0.16));
        panel(arm, k ? iron : 0xd58623, 0.5, 0, 0, 1, 0.08, 0.086);
        rod(arm, nickel, 0, 0, 0, 0.056, 0.112);
        links.push({ arm, k });
      }
    }
    tray.visible = false;
    return () => {
      tray.visible = state.lifted;
      if (!tray.visible) return;
      const y = -1.83 + ((FLOOR + 1.83) * state.lift) / 100;
      tray.position.set(-6.16, y, 0);
      for (let { arm, k } of links) {
        let dy = -1.42 + k * 0.16 - y,
          dx = 0.97 + k * 0.21;
        arm.scale.x = Math.hypot(dx, dy);
        arm.rotation.z = Math.atan2(dy, dx);
      }
    };
  }
  const updateLift = hardSided ? makeTailLift() : null;
  function textile() {
    const [background, stripe1, stripe2, ink] = {
      thermo: ['#e6f1ed', '#5ccab2', '#008675', '#087263'],
      reefer: ['#edf6fe', '#3ccdda', '#007cc6', '#005693'],
      steel: ['#a9bbc9', '#fa5143', '#c02333', '#243954'],
    }[model] || ['#e0e7ee', '#fc3544', '#cb172b', model === 'mega-box' ? '#135b67' : '#142956'];
    const cv = document.createElement('canvas');
    cv.width = 4096;
    cv.height = 900;
    const ctx = cv.getContext('2d');
    if (hardSided) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, cv.width, cv.height);
    } else {
      let gradient = ctx.createLinearGradient(0, 0, 0, 900);
      gradient.addColorStop(0, '#112952');
      gradient.addColorStop(0.48, '#1b3868');
      gradient.addColorStop(1, '#0f2348');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 4096, 900);
      for (let i = 0; i < 4096; i += 170.6667) {
        const line = ctx.createLinearGradient(i, 0, i + 171, 0);
        line.addColorStop(0, '#05152b66');
        line.addColorStop(0.045, '#cedfff1f');
        line.addColorStop(0.22, '#ffffff00');
        line.addColorStop(0.95, '#00061309');
        line.addColorStop(1, '#0b162155');
        ctx.fillStyle = line;
        ctx.fillRect(i, 0, 171, 900);
      }
      for (let i = 0; i < 900; i += 4) {
        ctx.fillStyle = 'rgba(255,255,255,.024)';
        ctx.fillRect(0, i, 4096, 1);
      }
    }
    function stripe(x, w, c) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + w, 0);
      ctx.lineTo(x + w - 543, 900);
      ctx.lineTo(x - 543, 900);
      ctx.fill();
    }
    stripe(755, 65, stripe1);
    stripe(842, 216, stripe2);
    stripe(1083, 30, '#afcde0');
    const [title, tagline] = {
      thermo: ['THERMO', 'INSULATED BODY    /    13.62 M'],
      reefer: ['REEFER', 'COLD CHAIN    /    13.62 M'],
      steel: ['STEEL', 'DRY FREIGHT    /    13.62 M'],
      box: ['BOX', 'DRY FREIGHT    /    13.62 M'],
      'mega-box': ['MEGA BOX', 'HIGH VOLUME    /    13.62 M'],
      curtain: ['CURTAIN', 'SIDE ACCESS    /    13.62 M'],
      mega: ['MEGA', 'HIGH VOLUME    /    100 m³'],
    }[model];
    ctx.fillStyle = hardSided ? ink : '#f4f9ff';
    ctx.font = 'italic 900 317px Arial, sans-serif';
    ctx.fillText(title, adjustable ? 1232 : 1200, 517, 2020);
    ctx.font = 'bold 62px Arial, sans-serif';
    ctx.fillStyle = hardSided ? ink : '#c5d7eb';
    ctx.fillText(tagline, 1273, 642);
    ctx.fillStyle = hardSided ? ink : '#e9f3fc';
    ctx.font = 'bold 74px Arial, sans-serif';
    ctx.fillText(initialHeight.toFixed(2) + ' m', 3401, 366);
    ctx.font = 'bold 32px Arial, sans-serif';
    ctx.fillText(adjustable ? 'MAX. INTERNAL HEIGHT' : 'INTERNAL HEIGHT', 3403, 421);
    ctx.strokeStyle = hardSided ? ink : '#dce8fa';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(3354, 207);
    ctx.lineTo(3354, 565);
    ctx.moveTo(3322, 240);
    ctx.lineTo(3354, 207);
    ctx.lineTo(3387, 240);
    ctx.moveTo(3322, 532);
    ctx.lineTo(3354, 565);
    ctx.lineTo(3387, 532);
    ctx.stroke();
    let tex = new ns(cv);
    tex.colorSpace = Pt;
    tex.anisotropy = 8;
    return tex;
  }
  const textileTexture = textile();
  for (let s of sides) {
    const cloth = add(),
      steps = hardSided ? 1 : 288,
      rows = hardSided ? 1 : 10,
      points = [],
      idx = [],
      uv = [];
    cloth.position.set(FR, FLOOR, s * (hardSided ? 1.276 : 1.268));
    for (let i = 0; i <= steps; i++)
      for (let j = 0; j <= rows; j++) {
        let u = i / steps,
          v = j / rows,
          k = points.length;
        points.push(new L(-13.62 * u, v, 0));
        uv.push(s === 1 ? 1 - u : u, v);
        if (i && j) {
          let l = k - rows - 1;
          idx.push(l - 1, k - 1, k, l - 1, k, l);
        }
      }
    const mesh = gridSkin(cloth, 0xffffff, points, idx),
      geo = mesh.geometry,
      attr = geo.attributes.position;
    geo.setAttribute('uv', new attr.constructor(new Float32Array(uv), 2));
    mesh.material.map = textileTexture;
    mesh.material.metalness = 0.02;
    mesh.material.roughness = 0.75;
    mesh.frustumCulled = false;
    const clasps = add(cloth),
      pole = add(cloth);
    if (hardSided) {
      panel(clasps, 0xdce2e8, -6.81, 0.5, -s * 0.019, 13.62, 1, 0.034);
      if (insulated) {
        [0xe7eff3, 0xf6ca71, 0xa9b8c7].forEach((color, index) => {
          panel(clasps, color, -0.009, 0.5, -s * (0.007 + 0.012 * index), 0.021, 0.993, 0.012);
        });
      } else
        for (let i = 0; i <= 12; i++) {
          let x = -0.025 - i * 1.13;
          panel(clasps, 0xaebbc8, x, 0.5, s * 0.002, 0.009, 0.995, 0.003);
          if (steel) {
            panel(clasps, 0x8798a6, x, 0.5, s * 0.013, 0.048, 0.995, 0.023);
            for (let k = 1; k < 10; k++) bolt(clasps, x, k * 0.1, s * 0.029, 0.011);
            panel(clasps, gun, x, 0.5, -s * 0.044, 0.06, 0.99, 0.018);
          }
          for (let y of [0.016, 0.98]) bolt(clasps, x, y, s * 0.01, 0.012);
        }
      for (let y of [0.28, 0.63]) {
        panel(clasps, nickel, -6.81, y, -s * 0.041, 13.56, 0.035, 0.01);
        for (let k = 0; k < 112; k++) panel(clasps, gun, -0.1 - k * 0.121, y, -s * 0.048, 0.046, 0.017, 0.004);
      }
      panel(clasps, gun, -6.81, 0.043, -s * 0.043, 13.6, 0.085, 0.013);
      panel(clasps, alloy, -6.81, 0.09, -s * 0.045, 13.6, 0.009, 0.014);
    } else {
      for (let j = 0; j < 24; j++) {
        let x = -0.282 - j * 0.5675;
        panel(clasps, 0x151f31, x, 0.167, s * 0.028, 0.058, 0.355, 0.029);
        panel(clasps, alloy, x, 0.142, s * 0.049, 0.094, 0.137, 0.02);
        panel(clasps, tar, x, 0.143, s * 0.065, 0.062, 0.073, 0.012);
        panel(clasps, nickel, x, 0.125, s * 0.08, 0.043, 0.093, 0.014);
        rod(clasps, chrome, x, 0.187, s * 0.072, 0.013, 0.102, 'x', 10);
        panel(clasps, iron, x, 0.006, s * 0.043, 0.073, 0.084, 0.036);
      }
      rod(pole, alloy, 0, 0.5, 0, 0.032, 1, 'y');
    }
    packParts(clasps);
    const door = add(),
      leaf = add(door);
    door.position.set(RE - 0.082, FLOOR, s * 1.234);
    panel(leaf, 0xcad3dd, 0, 0.5, -s * 0.616, 0.067, 0.995, 1.224);
    if (insulated) {
      panel(leaf, 0x344354, 0.038, 0.5, -s * 0.616, 0.03, 0.99, 1.22);
      panel(leaf, 0xe6eff5, 0.059, 0.5, -s * 0.616, 0.026, 0.955, 1.157);
    }
    for (let i of [0.04, 1.186]) panel(leaf, alloy, -0.044, 0.5, -s * i, 0.033, 0.994, 0.052);
    for (let i of [0.038, 0.949]) panel(leaf, red, -0.049, i, -s * 0.611, 0.017, 0.017, 1.158);
    for (let i of [0.28, 0.967]) {
      rod(leaf, iron, -0.077, 0.497, -s * i, 0.024, 0.967, 'y');
      for (let p of [0.045, 0.253, 0.684, 0.952]) panel(leaf, chrome, -0.089, p, -s * i, 0.081, 0.027, 0.088);
      panel(leaf, shadowSteel, -0.088, 0.193, -s * i, 0.088, 0.045, 0.256);
      panel(leaf, nickel, -0.149, 0.193, -s * i, 0.032, 0.019, 0.208);
    }
    for (let i of [0.057, 0.294, 0.527, 0.729, 0.933]) {
      panel(leaf, iron, -0.068, i, -s * 0.061, 0.047, 0.026, 0.197);
      rod(leaf, nickel, -0.065, i, s * 0.013, 0.038, 0.041, 'y');
    }
    packParts(leaf);
    doors.push({ door, leaf, s });
    curtains.push({ cloth, mesh, attr, geo, clasps, pole, s });
  }
  const palletHeight = adjustable ? 1.342 : Number(studio.dataset.pallet) / 100;
  // The reefer's evaporator occupies the forward end of the cargo bay.
  function palletX(row) {
    return cooling ? MID - 0.074 + (row - 5) * 1.205 : MID + (row - 5) * 1.227;
  }
  function loadLayer(level) {
    const layer = add();
    const timber = 0xa8794a,
      wrap = level ? 0x91b7c9 : 0xc99b68;
    for (let i = 0; i < 11; i++) {
      const g = add(layer);
      for (let j = 0; j < 3; j++) {
        let x = palletX(i),
          z = (j - 1) * 0.815;
        for (let k of [-1, 0, 1]) {
          panel(g, timber, x, 0.012, z + k * 0.331, 1.2, 0.022, 0.127);
          for (let p of [-1, 0, 1]) panel(g, timber, x + p * 0.519, 0.061, z + k * 0.331, 0.146, 0.078, 0.121);
          panel(g, 0xbe925b, x + k * 0.519, 0.111, z, 0.155, 0.022, 0.8);
        }
        for (let k = -2; k <= 2; k++) panel(g, 0xd1a777, x, 0.133, z + k * 0.177, 1.2, 0.022, 0.091);
        for (let p of [-1, 1])
          for (let r = 0; r < 3; r++) {
            let y = 0.144 + 0.197 + r * 0.399;
            panel(g, wrap, x + p * 0.294, y, z, 0.583, 0.393, 0.781);
            panel(g, level ? 0x4e839f : 0xb28454, x + p * 0.294, y, z, 0.589, 0.398, 0.044);
          }
        for (let p of [-1, 1]) {
          panel(g, 0x334756, x + 0.431 * p, 0.747, z, 0.021, 1.208, 0.791);
          panel(g, 0xe7e6db, x, 0.979, z + p * 0.394, 0.219, 0.137, 0.006);
          for (let k = -3; k <= 3; k++)
            panel(g, iron, x + k * 0.019, 0.969, z + p * 0.399, k % 2 ? 0.012 : 0.005, 0.074, 0.004);
        }
      }
      packParts(g);
    }
    layer.position.y = FLOOR + level * palletHeight;
    layer.scale.y = palletHeight / 1.342;
    return layer;
  }
  pallets.push(loadLayer(0), loadLayer(1));
  // Place the exploded wall beside the vehicle hierarchy to keep their visibility independent.
  function wallSample() {
    const sample = add(root);
    sample.position.set(0.94, 0.58, 3.46);
    panel(sample, 0xc3d4df, 0, 0, -0.54, 2.09, 1.71, 0.049, 0.018);
    panel(sample, 0x8da2b3, 0, 0, 0.58, 2.09, 1.71, 0.043, 0.012);
    for (let k = -4; k <= 4; k++) for (let y of [-0.78, 0.78]) bolt(sample, k * 0.227, y, 0.61, 0.021);
    if (steel) {
      for (let x of [-0.97, -0.49, 0, 0.49, 0.97]) {
        panel(sample, iron, x, 0, 0, 0.042, 1.68, 0.161);
        for (let z of [-0.08, 0.08]) panel(sample, gun, x, 0, z, 0.115, 1.68, 0.016);
      }
      for (let y of [-0.817, 0.817]) panel(sample, iron, 0, y, 0, 2.06, 0.075, 0.17);
      for (let k = -4; k <= 4; k++) panel(sample, alloy, k * 0.227, 0, 0.615, 0.036, 1.68, 0.024);
    } else {
      panel(sample, 0xeeba55, 0, 0, 0, 2.07, 1.69, 0.274, 0.016);
      for (let k = 0; k < 48; k++) panel(sample, 0xffda83, -1 + k * 0.042, 0.847, 0, 0.015, 0.005, 0.25);
    }
    return packParts(sample);
  }
  const wall = steel || insulated ? wallSample() : null;
  const presets = {
    hero: [[2.49, 0.026, 0], [0.59, 0.307, 1], cooling ? 19.5 : 18.9, 7.05],
    wall: [[0.94, 0.58, 3.46], [1, 0.56, 1], 5.37, 3.9],
    air: [[0.1, 0.34, 0], [0, 0.01, 1], 17.9, 5.7],
    motor: [[8.1, 0.86, 0], [1, 0.15, 0.51], 4.6, 3.97],
    evap: [[7.43, 1.44, 0], [-1, 0.044, 0.42], 4.41, 2.83],
    side: [[2.49, 0.02, 0], [0, 0.015, 1], 18.7, 5.46],
    load: [[0.94, 0.466, 0], [0, 1, 0.002], 15.81, 4.79],
    rear: hardSided
      ? [[-5.87, -0.01, 0], [-1, 0.19, 0.59], 7.1, 5.85]
      : [[-5.31, 0.431, 0], [-1, 0.126, 0.396], 6.19, 5.17],
    chassis: [[1.42, -1, 0], [0.28, -1, 0.34], 18.59, 7.67],
    front: [[9.255, 0.133, 0], [1, 0.28, 0.82], 6.61, 5.21],
    wheel: [[-2.98, -1.348, 0.781], [0.426, -0.131, 1], 5.38, 2.92],
    internal: [[-0.1, 0.47, 0], [-0.68, 0.259, 1], 15.76, 6.15],
  };
  const state = {
    view: 'hero',
    open: 0,
    door: 0,
    roof: 0,
    layers: 0,
    height: initialHeight,
    night: false,
    glass: false,
    lifted: false,
    lift: 100,
  };
  let shown = { open: 0, door: 0, roof: 0 },
    applied = '';
  function geometry() {
    let h = state.height;
    rig.visible = state.view !== 'wall';
    if (wall) wall.visible = !rig.visible;
    tractor.visible = !['load', 'motor', 'evap', 'air'].includes(state.view);
    roof.visible = state.view !== 'evap';
    roof.position.y = FLOOR + h;
    bulkhead.scale.y = posts.scale.y = h;
    if (hardSided) {
      sliders.visible = !state.roof;
      sliders.position.x = MID;
      updateLift();
    } else {
      const cover = 1 - shown.roof * 0.978;
      sliders.scale.x = cover;
      sliders.position.x = FR - 6.81 * cover;
    }
    for (const { door, leaf, s } of doors) {
      leaf.scale.y = h;
      door.rotation.y = s * shown.door * (adjustable ? 1.9 : Math.PI * 1.5);
      if (!adjustable) door.position.z = s * (1.234 + 0.28 * Math.max(0, shown.door * 1.5 - 0.5));
    }
    for (const { cloth, mesh, attr, geo, clasps, pole, s } of curtains) {
      cloth.scale.y = h;
      if (hardSided) {
        cloth.visible = !state.open || s < 0;
        clasps.visible = !state.glass;
        if (mesh.material.transparent !== state.glass) {
          mesh.material.transparent = state.glass;
          mesh.material.opacity = state.glass ? 0.18 : 1;
          mesh.material.depthWrite = !state.glass;
          mesh.material.needsUpdate = true;
        }
        continue;
      }
      let frac = shown.open,
        len = 13.62 * (1 - frac * 0.939);
      clasps.scale.y = 1 / h;
      clasps.scale.x = len / 13.62;
      clasps.visible = frac < 0.85;
      pole.position.x = -len;
      for (let k = 0; k < attr.count; k++) {
        let u = Math.floor(k / 11) / 288,
          v = (k % 11) / 10,
          a = u * Math.PI * 48;
        let bulge =
          0.014 * Math.sin(a) +
          0.008 * Math.sin(2 * a + v * 5) +
          0.018 * Math.sin(v * Math.PI) * Math.sin(a * 0.5 + v * 4);
        attr.setXYZ(k, -len * u, v, s * (bulge * (1 - frac) + frac * (0.022 + 0.082 * Math.cos(a))));
      }
      attr.needsUpdate = true;
      geo.computeVertexNormals();
    }
    pallets[0].visible = state.layers > 0;
    pallets[1].visible = state.layers === 2;
  }
  let resetCamera = true;
  function fit() {
    const [target, dir, width, height] = presets[state.view],
      aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    // Reserve space for the width label on narrow screens.
    const margin = state.view === 'load' ? (13.62 * canvas.clientWidth) / Math.max(1, canvas.clientWidth - 66) : 0;
    const half = Math.max(width, height * aspect, margin) / 2;
    camera.left = -half;
    camera.right = half;
    camera.top = half / aspect;
    camera.bottom = -half / aspect;
    if (resetCamera) camera.zoom = 1;
    camera.updateProjectionMatrix();
    if (!resetCamera) return;
    resetCamera = false;
    controls.minPolarAngle = state.view === 'load' ? 0.0005 : 0.06;
    controls.target.set(...target);
    camera.position
      .set(...dir)
      .normalize()
      .multiplyScalar(25)
      .add(controls.target);
    controls.update();
  }
  function dimensions() {
    let svg = scale,
      width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (state.view !== 'load' || camera.zoom > 1.15 || camera.position.y - controls.target.y < 24.4) {
      svg.innerHTML = '';
      return;
    }
    function coord(x, z) {
      let q = new L(x, FLOOR + 2.69, z).project(camera);
      return [((q.x + 1) * width) / 2, ((1 - q.y) * height) / 2];
    }
    function measure(a, b, txt, d) {
      let dx = b[0] - a[0],
        dy = b[1] - a[1],
        n = Math.hypot(dx, dy) || 1,
        nx = -dy / n,
        ny = dx / n,
        x = a[0] + nx * d,
        y = a[1] + ny * d;
      return (
        '<g transform="translate(' +
        x +
        ' ' +
        y +
        ') rotate(' +
        (Math.atan2(dy, dx) * 180) / Math.PI +
        ')"><path d="M0 -4v8M0 0H' +
        n +
        'm0 -4v8" stroke="currentColor" fill="none"/><text x="' +
        n / 2 +
        '" y="-5" text-anchor="middle">' +
        txt +
        '</text></g>'
      );
    }
    let numerals = '';
    if (state.layers && shown.roof > 0.98) {
      for (let i = 0; i < 11; i++)
        for (let j = 0; j < 3; j++) {
          let [x, y] = coord(palletX(i), (j - 1) * 0.815);
          const size = Math.min(11, width / 46) * Math.min(1, camera.zoom);
          numerals +=
            '<circle cx="' +
            x +
            '" cy="' +
            y +
            '" r="' +
            size * 1.13 +
            '" fill="#172e4a"/><text x="' +
            x +
            '" y="' +
            (y + size * 0.35) +
            '" style="fill:white;font-size:' +
            size +
            'px" text-anchor="middle">' +
            (i * 3 + j + 1 + (state.layers - 1) * 33) +
            '</text>';
        }
    }
    svg.innerHTML =
      numerals +
      measure(coord(RE, -1.24), coord(FR, -1.24), '13.62 m', -14) +
      measure(coord(FR, -1.24), coord(FR, 1.24), '2.48 m', -12);
  }
  // State belongs to this model. The common viewer owns the requestAnimationFrame loop.
  let invalidate = () => {};
  const unit = cooling?.mountCooling({
    kit,
    studio,
    add,
    bolt,
    tractor,
    sides,
    FLOOR,
    height: initialHeight,
    state,
    shown,
    selectView,
    software,
    invalidate: () => invalidate(),
  });
  const loads = studio.querySelectorAll('[data-load]');
  const parts = hardSided
    ? { open: ['剖切侧壁', '恢复侧壁'], door: ['打开后门', '关闭后门'], roof: ['隐藏顶板', '恢复顶板'] }
    : { open: ['拉开侧帘', '关闭侧帘'], door: ['打开后门', '关闭后门'], roof: ['拉开滑顶', '关闭滑顶'] };
  // Each box has a canonical URL and its own deck height. Carry the camera preset
  // and load across the comparison link without changing the page's metadata.
  const otherBox = studio.querySelector('.vr-pair a:not([aria-current])');
  const comparison = otherBox && location.hash.match(/^#(hero|side|rear|load|internal|front|wheel|chassis)-([012])$/);
  if (comparison) state.layers = Number(comparison[2]);
  let timer = null;
  function showRows(count) {
    // Row zero is at the rear. Start at the bulkhead, then fill the upper layer.
    pallets.forEach((layer, level) =>
      layer.children.forEach((row, i) => {
        row.visible = 10 - i + level * 11 < count;
      }),
    );
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }
  function stopPlayback() {
    if (timer === null) return;
    clearInterval(timer);
    timer = null;
    by('play').textContent = '逐排装载演示';
    by('play').setAttribute('aria-pressed', 'false');
    showRows(22);
  }
  function refresh() {
    stopPlayback();
    by('height').textContent = state.height.toFixed(2) + ' m';
    if (adjustable) by('ht').value = Math.round(state.height * 100);
    else if (by('gap')) by('gap').textContent = Math.round((state.height - 2 * palletHeight) * 100);
    unit?.sync();
    if (hardSided) {
      if (otherBox) otherBox.hash = state.view + '-' + state.layers;
      by('glass').setAttribute('aria-pressed', String(state.glass));
      by('lift').setAttribute('aria-expanded', String(state.lifted));
      by('lift').textContent = state.lifted ? '收起尾板' : '展开选装尾板';
      studio.querySelector('#lift-controls').hidden = !state.lifted;
      by('liftH').value = state.lift;
      by('liftText').textContent = (0.12 + ((FLOOR + 1.83) * state.lift) / 100).toFixed(2) + ' m';
      by('liftH').setAttribute('aria-valuetext', by('liftText').textContent);
    }
    by('vol').textContent = (13.62 * 2.48 * state.height).toFixed(2) + ' m³';
    by('count').textContent = state.layers * 33 + ' 托';
    by('notice').textContent =
      state.layers === 2
        ? (state.view === 'load' ? '上层编号 34–66。' : '') +
          '双层示意，每托含货高约 ' +
          palletHeight.toFixed(2) +
          ' 米，需复核承压、总重与固定条件。'
        : '每托 1.20 × 0.80 米，单层按 11 × 3 排布。';
    for (const button of loads)
      button.setAttribute('aria-pressed', String(Number(button.dataset.load) === state.layers));
    for (const [key, labels] of Object.entries(parts)) {
      const button = by(key);
      button.setAttribute('aria-pressed', String(Boolean(state[key])));
      button.textContent = labels[state[key]];
    }
    invalidate();
  }
  function view(name) {
    resetCamera = true;
    state.view = name;
    if (hardSided) {
      state.glass = state.lifted = false;
      if (name === 'rear') state.open = state.roof = 0;
      if (name === 'side') state.roof = 0;
    }
    if (name === 'hero') state.open = state.door = state.roof = 0;
    if (name === 'wall') state.open = state.door = state.roof = 0;
    unit?.view(name);
    if (name === 'side') state.open = 1;
    if (name === 'rear') state.door = 1;
    if (name === 'internal') state.open = state.roof = 1;
    if (name === 'load') {
      state.open = state.door = 0;
      shown.roof = state.roof = 1;
      if (!state.layers) state.layers = 1;
    }
    refresh();
  }
  for (const button of loads) {
    button.onclick = () => {
      state.layers = Number(button.dataset.load);
      if (!['load', 'side', 'internal', 'rear', 'air'].includes(state.view)) selectView('side');
      if (state.view === 'load') state.roof = 1;
      else if (state.view === 'rear') state.door = 1;
      else if (!state.glass) state.open = 1;
      refresh();
    };
  }
  for (const key of Object.keys(parts)) {
    by(key).onclick = () => {
      if (['wall', 'motor', 'evap'].includes(state.view)) selectView('hero');
      if (key === 'door') state.lifted = false;
      if (key === 'open') state.glass = false;
      state[key] = 1 - state[key];
      refresh();
    };
  }
  if (hardSided) {
    by('glass').onclick = () => {
      if (['wall', 'motor', 'evap'].includes(state.view)) selectView('hero');
      state.glass = !state.glass;
      state.open = 0;
      refresh();
    };
    by('lift').onclick = () => {
      if (state.lifted) state.lifted = false;
      else {
        selectView('rear');
        state.lifted = true;
        state.lift = 100;
      }
      refresh();
    };
    by('liftH').oninput = (event) => {
      state.lift = event.target.valueAsNumber;
      refresh();
    };
  }
  if (adjustable) {
    by('ht').oninput = (event) => {
      state.height = event.target.valueAsNumber / 100;
      refresh();
    };
  } else {
    by('play').onclick = () => {
      if (timer !== null) {
        refresh();
        return;
      }
      state.layers ||= 1;
      state.roof = state.door = 0;
      shown.open = 1;
      selectView('side');
      const total = state.layers * 11;
      let count = 0;
      by('play').textContent = '结束演示';
      by('play').setAttribute('aria-pressed', 'true');
      const step = () => {
        showRows(count);
        by('count').textContent = 3 * count + ' 托';
        by('notice').textContent = '从前向后，每排 3 托。已装 ' + count + ' / ' + total + ' 排。';
        if (count++ >= total) refresh();
      };
      timer = setInterval(step, 470);
      step();
    };
  }
  by('reset').onclick = () => {
    unit?.reset();
    state.height = initialHeight;
    state.layers = 0;
    selectView('hero');
  };

  by('theme').onclick = () => {
    state.night = !state.night;
    studio.classList.toggle('vr-night', state.night);
    engine.setTheme(state.night ? 'dark' : 'light');
    scene.background = new Be(state.night ? 0x141b28 : 0xf1f3f6);
    renderer.shadowMap.needsUpdate = true;
    by('theme').setAttribute('aria-pressed', String(state.night));
    invalidate();
  };
  return {
    view,
    initialView: comparison?.[1],
    resize() {
      engine.resize();
      fit();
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
    render(dt) {
      for (const key of Object.keys(parts)) {
        const diff = state[key] - shown[key];
        if (still || (hardSided && key !== 'door') || Math.abs(diff) <= dt * 1.47) shown[key] = state[key];
        else {
          shown[key] += Math.sign(diff) * dt * 1.47;
          invalidate();
        }
      }
      const val = [
        state.view,
        shown.open,
        shown.door,
        shown.roof,
        state.height,
        state.layers,
        state.glass,
        state.lifted,
        state.lift,
      ].join();
      if (applied !== val) {
        geometry();
        applied = val;
        renderer.shadowMap.needsUpdate = true;
      }
      ground.visible = camera.position.y > -1.95 && state.view !== 'load';
      unit?.render();
      renderer.render(scene, camera);
      dimensions();
    },
    dispose() {
      unit?.dispose();
      stopPlayback();
      scale.replaceChildren();
      studio.classList.remove('vr-night');
      engine.dispose();
    },
  };
}
