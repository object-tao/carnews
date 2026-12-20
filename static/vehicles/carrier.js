// Car carriers, lifting platforms and transfer demonstrations adapted from JY01–JY07.
export function mount(canvas, { engine: kit, chassis, software, still, selectView }) {
  const {
    Be,
    L,
    _u,
    alloy,
    cabShell,
    coachwork,
    gu,
    iron,
    lacquer,
    led,
    linkBar,
    nickel,
    packParts,
    panel,
    rod,
    rt,
    seal,
    shadowSteel,
    signal,
    tar,
    turning,
    tyre,
  } = kit;

  const host = canvas.closest('.vr-studio');
  const TYPE = ['flat', 'semi', 'central', 'european', 'enclosed', 'extended', 'compare'].indexOf(
    host.dataset.carrier,
  );
  const $ = (id) => document.getElementById('jy-' + id),
    svg = host.querySelector('#tel-scale');
  const engine = _u(canvas, { frustumSize: 8, pixelRatioCap: software ? 1 : 1.45, software, still }),
    { scene, root, camera, renderer, controls } = engine;
  const { mr } = chassis.wheelAndDeck(kit);
  let invalidate = () => {};
  function txt(id, value) {
    const node = $(id);
    if (node.textContent !== String(value)) node.textContent = value;
  }
  function pressed(node, on) {
    if (node.getAttribute('aria-pressed') !== String(on)) node.setAttribute('aria-pressed', String(on));
  }
  // Rebuilding the decks must not release the cached car and wheel geometry.
  const shared = new WeakSet();
  function reuse(group) {
    group.traverse((o) => {
      if (o.isMesh) shared.add(o.geometry);
    });
    return group;
  }
  function release(group) {
    group.removeFromParent();
    group.traverse((o) => {
      if (!o.isMesh || shared.has(o.geometry)) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  }
  const glassTint = 0x233845,
    blue = 0x244676,
    red = 0xb61329,
    silver = 0xbac6cd,
    black = 0x141c29,
    gun = 0x394859;
  const add = (parent = root) => {
    const a = new rt();
    parent.add(a);
    return a;
  };
  const sides = [-1, 1];
  function bolt(g, x, y, z, r = 0.018) {
    rod(g, alloy, x, y, z, r, 0.02, 'z', 6);
  }
  function tag(g, z, x, y, w, h) {
    panel(g, black, x, y, z, w, h, 0.025);
    panel(g, signal, x, y, z + Math.sign(z) * 0.02, w * 0.72, h * 0.55, 0.017);
  }
  const compare = TYPE === 6,
    cos = Math.cos,
    sin = Math.sin,
    pi = Math.PI,
    vec = (x, y, z) => new L(x, y, z),
    G = -1.95,
    clamp = (x) => Math.max(0, Math.min(1, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    val = (id) => +$(id).value,
    world = (g, x = 0, y = 0, z = 0) => vec(x, y, z).applyMatrix4(g.matrixWorld);
  // Passenger vehicle dimensions in metres, followed by mass in tonnes.
  const names = ['单层平板', '双层半挂', '中置轴双层', '欧式多段液压', '全封闭厢式', '加长双层'],
    models = [
      ['小型轿车', 4.2, 1.75, 1.45, 1.28],
      ['普通轿车', 4.8, 1.85, 1.48, 1.6],
      ['中型 SUV', 4.8, 1.9, 1.7, 1.93],
      ['大型 SUV', 5.2, 2, 1.85, 2.42],
      ['商务 MPV', 5.3, 2, 1.95, 2.36],
      ['新能源轿车', 4.9, 1.92, 1.5, 2.07],
    ],
    trucks = [],
    cache = new Map(),
    colors = [0xe5e7e8, 0x1a5382, 0xc14532, 0x94b4c3, 0x253543, 0xe3a945],
    amber = 0xf0922c;
  let selected = 0,
    single = !compare,
    road = false,
    view = '整车',
    mode = 'park',
    t = 1,
    dir = 0,
    fitKey = '',
    oldTarget,
    ghost = false,
    split = false,
    ex = 0,
    ties = true,
    tail = false,
    model = 1,
    seg = -1,
    pausedDirection = 1;
  const active = () => trucks[selected],
    floor = G + 1.09;

  const radius = 25;
  const { anchor, computeRoute, roadShape } = chassis.createTurn(kit, trucks, G);
  function auto(color) {
    let key = model * 10 + color;
    if (cache.has(key)) return cache.get(key).clone();
    let g = new rt(),
      paint = colors[color],
      suv = model >= 2 && model <= 4,
      van = model === 4,
      ev = model === 5;
    coachwork(g, paint, [
      [0.16, -2.21, 2.23, 0.81, 0.16],
      [0.23, -2.37, 2.36, 0.89, 0.21],
      [0.5, -2.4, 2.4, 0.916, 0.24],
      [0.64, -2.37, 2.37, 0.925, 0.21],
      [0.75, -2.32, 2.14, 0.914, 0.23],
      [0.85, -2.25, 1.53, 0.896, 0.16],
      [0.89, -1.91, 1.21, 0.868, 0.16],
    ]);
    let a = suv ? -2.23 : -1.83,
      b = van ? -2.08 : suv ? -1.91 : -1.04,
      f = van ? 0.94 : ev ? 0.39 : 0.46;
    let pane = coachwork(g, glassTint, [
      [0.854, a, 1.38, 0.88, 0.14],
      [0.926, a + 0.05, 1.26, 0.875, 0.14],
      [1.333, b - 0.07, f + 0.1, 0.753, 0.116],
      [1.411, b, f, 0.704, 0.15],
    ]);
    pane.material.transparent = true;
    pane.material.opacity = 0.61;
    pane.material.depthWrite = false;
    panel(g, black, 0.931, 0.923, 0, 0.398, 0.129, 1.49, 0.048);
    for (let x of van ? [-1.51, -0.72, 0.24] : [-0.75, 0.24])
      for (let z of [-0.405, 0.405]) {
        panel(g, 0x685347, x, 0.998, z, 0.123, 0.454, 0.499, 0.06).rotation.z = 0.147;
        panel(g, 0xac8a6b, x - 0.051, 1.255, z, 0.137, 0.143, 0.279, 0.046);
        panel(g, 0xa98e6f, x + 0.213, 0.936, z, 0.446, 0.105, 0.482, 0.039);
      }
    let steering = turning(
      g,
      black,
      [
        [0.135, -0.015],
        [0.161, -0.015],
        [0.161, 0.015],
        [0.135, 0.015],
        [0.135, -0.015],
      ],
      0,
      pi * 2,
      24,
    );
    steering.rotation.y = pi / 2;
    steering.rotation.z = 0.38;
    steering.position.set(0.722, 1.038, -0.413);
    rod(g, gun, 0.775, 1.016, -0.413, 0.052, 0.203, 'x');
    panel(g, gun, 0.679, 1.297, 0, 0.063, 0.087, 0.247, 0.028);
    coachwork(g, paint, [
      [1.385, b - 0.046, f + 0.058, 0.739, 0.13],
      [1.44, b + 0.028, f - 0.025, 0.69, 0.19],
      [1.48, b + 0.19, f - 0.156, 0.559, 0.183],
    ]);
    panel(g, black, 2.382, 0.43, 0, 0.056, 0.251, 1.27, 0.025);
    for (let j = 0; j < 5; j++) panel(g, ev ? paint : gun, 2.414, 0.33 + j * 0.046, 0, 0.012, 0.025, 1.18);
    for (let s of sides) {
      panel(g, seal, s * 2.39, 0.238, 0, 0.034, 0.071, 1.4);
      panel(g, led, s * 2.42, 0.46, 0, 0.016, 0.123, 0.4);
      panel(g, black, 2.357, 0.637, s * 0.641, 0.11, 0.118, 0.442, 0.039);
      panel(g, led, 2.417, 0.675, s * 0.635, 0.018, 0.027, 0.408);
      for (let j of [0.554, 0.671]) rod(g, 0xbbe2fd, 2.415, 0.622, s * j, 0.034, 0.02, 'x');
      panel(g, black, 2.343, 0.36, s * 0.755, 0.137, 0.168, 0.191, 0.027);
      panel(g, led, 2.415, 0.324, s * 0.753, 0.015, 0.027, 0.137);
      panel(g, gun, 1.66, 0.834, s * 0.42, 0.99, 0.012, 0.013).rotation.z = -0.068;
      panel(g, 0x26364a, -1.47, 0.834, s * 0.853, 0.265, 0.012, 0.031);
      panel(g, 0x212935, 0.93, 0.966, s * 1.128, 0.14, 0.03, 0.028);
      panel(g, red, -2.36, 0.665, s * 0.614, 0.09, 0.126, 0.449, 0.039);
      panel(g, red, -2.363, 0.693, 0, 0.046, 0.036, 1.16);
      panel(g, black, 0, 0.202, s * 0.882, 2.3, 0.097, 0.067);
      for (let [x, X, w] of [
        [a + 0.09, b + 0.057, 0.084],
        [-0.31, -0.32, 0.06],
        [1.31, f, 0.053],
        ...(suv ? [[-1.48, -1.37, 0.045]] : []),
      ]) {
        linkBar(g, x === -0.31 ? black : paint, [x, 0.872, s * 0.872], [X, 1.401, s * 0.716], w);
      }
      linkBar(g, nickel, [a + 0.09, 0.9, s * 0.879], [1.28, 0.9, s * 0.879], 0.019);
      for (let x of [-1.18, -0.24, 0.99]) {
        panel(g, gun, x, 0.61, s * 0.922, 0.012, 0.46, 0.009);
        if (x < 0) panel(g, nickel, x + 0.18, 0.774, s * 0.921, 0.166, 0.035, 0.03);
      }
      panel(g, black, 0.87, 0.938, s * 0.934, 0.16, 0.058, 0.16);
      panel(g, paint, 0.87, 0.98, s * 1.04, 0.203, 0.114, 0.163, 0.046);
      panel(g, nickel, 0.773, 0.972, s * 1.04, 0.018, 0.087, 0.135);
      if (suv) panel(g, gun, -0.57, 1.482, s * 0.61, 2.17, 0.039, 0.038);
      for (let x of [-1.53, 1.53]) {
        let z = s * 0.87;
        rod(g, tyre, x, 0.342, z, 0.342, 0.239, 'z', 40);
        rod(g, black, x, 0.342, s * 0.991, 0.271, 0.014, 'z', 40);
        rod(g, iron, x, 0.342, s * 1.005, 0.193, 0.011);
        rod(g, alloy, x, 0.342, s * 1.021, 0.062, 0.042);
        let rim = turning(
          g,
          alloy,
          [
            [0.235, -0.01],
            [0.248, -0.01],
            [0.248, 0.01],
            [0.235, 0.01],
            [0.235, -0.01],
          ],
          0,
          pi * 2,
          36,
        );
        rim.position.set(x, 0.342, s * 1.022);
        for (let j = 0; j < 5; j++) {
          let u = j * pi * 0.4;
          rod(g, seal, x + 0.044 * cos(u), 0.342 + 0.044 * sin(u), s * 1.044, 0.009, 0.012, 'z', 6);
        }
        for (let j = 0; j < 10; j++) {
          let u = (j * pi) / 5;
          panel(
            g,
            nickel,
            x + 0.146 * cos(u),
            0.342 + 0.146 * sin(u),
            s * 1.018,
            0.201,
            0.029,
            0.018,
          ).rotation.z = u + 0.13;
        }
        let arch = turning(
          g,
          suv ? gun : paint,
          [
            [0.352, -0.025],
            [0.382, -0.025],
            [0.382, 0.025],
            [0.352, 0.025],
            [0.352, -0.025],
          ],
          0,
          pi,
          36,
        );
        arch.position.set(x, 0.343, s * 0.98);
      }
    }
    packParts(g);
    let [, l, w, h] = models[model];
    g.scale.set(l / 4.84, h / 1.49, w / 2.05);
    cache.set(key, reuse(g));
    return g.clone();
  }
  const decks = new Map();
  function deck(len) {
    let key = len.toFixed(3);
    if (decks.has(key)) return decks.get(key).clone();
    let g = new rt();
    for (let s of sides) {
      panel(g, blue, 0, -0.118, s * 1.117, len, 0.194, 0.106);
      panel(g, alloy, 0, -0.05, s * 0.801, len, 0.096, 0.603);
      panel(g, nickel, 0, 0.009, s * 1.092, len, 0.06, 0.027);
      for (let j = 0; j < len - 0.09; j += 0.163) {
        let x = j - len / 2 + 0.08;
        for (let z of [0.64, 0.8, 0.96]) panel(g, gun, x, 0.002, z * s, 0.093, 0.006, 0.066);
        if (Math.round(j / 0.163) % 4 === 0) {
          panel(g, led, x, -0.11, s * 1.172, 0.231, 0.036, 0.012);
          bolt(g, x, -0.169, s * 1.172);
        }
      }
      for (let x of [-len * 0.44, len * 0.44]) rod(g, amber, x, -0.1, s * 1.18, 0.039, 0.022);
    }
    for (let x = -len / 2 + 0.13; x < len / 2; x += 0.66) panel(g, iron, x, -0.158, 0, 0.089, 0.103, 2.22);
    packParts(g);
    decks.set(key, reuse(g));
    return g.clone();
  }
  // Tractor, trailer and the fixed sections of each carrier.
  function makeCar(id, index) {
    let dual = id === 2 || id === 3,
      base = add(),
      tractor = add(base),
      cab = add(tractor),
      trailer = add(base),
      mainTyres = [],
      gear,
      rubber;
    let ground = gu({ y: G, radius: 7.65 });
    base.add(ground);
    ground.traverse((o) => {
      if (o.name === 'baseMount_ring') o.visible = false;
    });
    ground.userData.contactMaterial.uniforms.uOpacity.value = 0.38;
    function axle(x, cabAxle = false, steer = false) {
      const under = cabAxle ? cab : gear;
      const h = steer ? -1.445 : cabAxle ? -1.505 : -1.527;
      rod(under, iron, x, h, 0, 0.099, 1.975);
      for (let s of sides) {
        for (let off of steer ? [1.04] : cabAxle ? [0.786, 1.107] : [0.786, 1.069]) {
          let tire = reuse(mr(cabAxle ? x : 0, s * off, steer));
          tire.position.x = x;
          (cabAxle ? tractor : gear).add(tire);
          (cabAxle ? mainTyres : rubber).push({ tire, steer, r: tire.children[0].scale.x });
        }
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
        linkBar(
          under,
          0xce7026,
          [x + 0.025, h + 0.049, b - s * 0.122],
          [x + 0.231, -1.231, b - s * 0.122],
          0.04,
        );
        linkBar(under, nickel, [x + 0.231, -1.231, b - s * 0.122], [x + 0.291, -1.108, b - s * 0.122], 0.02);
        rod(under, iron, x + 0.114, h, s * 0.341, 0.088, 0.176);
        panel(under, black, x - 0.508, -1.66, s * 0.952, 0.033, 0.409, 0.595);
      }
    }

    const shell = add(cab);
    cabShell(shell, lacquer, 2.215);
    shell.scale.y = 0.965;
    shell.position.y = -0.07;
    for (let x of dual ? [9.4] : id === 5 ? [4.91, 6.195, 9.4] : [6.195, 9.4]) {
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
      panel(
        cab,
        iron,
        dual || id === 5 ? 7.051 : 7.741,
        -1.184,
        s * 0.491,
        dual || id === 5 ? 6.37 : 4.99,
        0.196,
        0.187,
      );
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
    if (!dual) {
      rod(cab, black, 6.527, -1.109, 0, 0.471, 0.105, 'y');
      rod(cab, alloy, 6.527, -1.061, 0, 0.126, 0.236, 'y');
      rod(cab, iron, 7.52, -1.416, 0, 0.085, 2.528, 'x');
      rod(cab, shadowSteel, 6.19, -1.506, 0, 0.204, 0.389);
    }
    panel(cab, iron, 9.707, -1.165, 0, 1.265, 0.502, 0.798, 0.066);

    packParts(shell);
    packParts(cab);

    let len = [14.85, 14.9, 9.87, 10.12, 14.7, 24.84][id],
      front = 7.48,
      end = front - len,
      hitch = dual ? end - 0.45 : 6.527,
      backX = dual ? end + 1.92 : id === 5 ? 5.55 : 6.195,
      rear = dual ? end - 1.66 - len : end,
      axmid = dual ? rear + len * 0.46 : rear + (id === 5 ? 4.48 : 3.13),
      count = [2, 2, 2, 2, 2, 3][id],
      c = {
        id,
        index,
        base,
        tractor,
        trailer,
        ground,
        mainTyres,
        dual,
        len,
        front,
        hitch,
        backX,
        rear,
        axmid,
        count,
        parts: [],
        cars: [],
        beds: [],
        lifts: [],
        doors: [],
        wheels: [],
        end,
      };
    ground.position.x = (11 + rear) / 2;
    ground.scale.x = (12 - rear) / 14;
    function axleGroup(parent, mid, num, first) {
      gear = add(parent);
      rubber = [];
      for (let i = 0; i < num; i++) axle(mid + (i - (num - 1) / 2) * 1.247);
      packParts(gear);
      c.wheels.push({ gear, rubber, first });
    }
    if (dual) axleGroup(tractor, backX, 2, true);
    axleGroup(trailer, axmid, count, false);
    if (dual) {
      for (let s of sides) linkBar(trailer, gun, [end - 1.76, -1.31, s * 0.86], [hitch, -1.31, 0], 0.086);
      panel(tractor, iron, end - 0.23, -1.31, 0, 0.6, 0.148, 0.194);
      rod(tractor, amber, hitch, -1.31, 0, 0.102, 0.337, 'y');
      c.bridge = deck(1.64);
      tractor.add(c.bridge);
      c.bridge.position.set(end - 0.83, floor, 0);
    }
    for (let k = 0; k < (dual ? 2 : 1); k++) {
      let first = dual && !k,
        p = first ? tractor : trailer,
        r = first ? end : rear,
        mid = r + len / 2,
        frame = add(p),
        body = add(p),
        bed = { p, r, first, frame, body, mid, k };
      c.beds.push(bed);
      let low = deck(len);
      body.add(low);
      low.position.set(mid, floor, 0);
      bed.low = low;
      for (let s of sides) {
        panel(frame, gun, mid, -1.246, s * 0.494, len, 0.253, 0.149);
        panel(frame, iron, mid, -1.365, s * 0.494, len, 0.04, 0.234);
        for (let x = r + 0.21; x < r + len; x += 0.81)
          panel(frame, alloy, x, -1.162, s * 0.838, 0.058, 0.078, 0.644);
        if (!first && !dual) {
          panel(frame, iron, 3.78, -1.49, s * 0.883, 0.159, 0.579, 0.153);
          panel(frame, black, 3.78, -1.79, s * 0.883, 0.32, 0.061, 0.23);
        }
        if (!first) {
          panel(frame, iron, r, -1.49, 0, 0.141, 0.16, 2.41);
          for (let j = 0; j < 3; j++)
            panel(
              frame,
              [red, amber, led][j],
              r - 0.08,
              -1.465,
              s * (1.069 - j * 0.154),
              0.031,
              0.104,
              0.141,
            );
        }
        if (id === 4) {
          panel(body, 0xd2dbe2, mid, 1.134, s * 1.265, len, 4.23, 0.067);
          for (let j = 0; j < len; j += 0.36) panel(body, silver, r + j, 1.13, s * 1.307, 0.03, 4.2, 0.029);
          panel(body, blue, mid, -0.5, s * 1.335, len, 0.492, 0.03);
          let door = add(p);
          door.position.set(r - 0.05, floor, s * 1.29);
          panel(door, silver, 0, 2.1, -s * 0.64, 0.078, 4.2, 1.28);
          for (let z of [0.21, 1.01]) rod(door, alloy, -0.08, 2.09, -s * z, 0.033, 4, 'y');
          c.doors.push({ door, s });
        }
      }
      if (id === 4) {
        panel(body, silver, mid, 3.25, 0, len, 0.07, 2.63);
        panel(body, silver, r + len, 1.1, 0, 0.07, 4.24, 2.61);
      }
      packParts(frame);
      packParts(body);
    }
    c.ramp = deck(5.22);
    trailer.add(c.ramp);
    return c;
  }

  // Recalculate each deck separately, leaving 9 cm per vehicle.
  // The upper deck is loaded first. The two segmented carriers have
  // an independently adjustable lift for each upper position.
  function build(c) {
    for (let o of c.parts) release(o);
    c.parts = [];
    c.cars = [];
    c.lifts = [];
    let n = Math.floor(c.len / (models[model][1] + 0.09)),
      pitch = c.len / n,
      adv = [3, 5].includes(c.id);
    function put(p, g = new rt()) {
      p.add(g);
      c.parts.push(g);
      return g;
    }
    for (let upper of c.id ? [true, false] : [false])
      for (let b of c.beds) {
        let num = adv ? n : 1,
          d = c.len / num;
        if (upper)
          for (let j = 0; j < num; j++) {
            let x = b.r + c.len - d * (j + 0.5),
              g = put(b.p, deck(d - 0.031)),
              l = { g, x, b, rods: [], shift: 0, angle: adv ? (j % 2 ? -3 : 3) : 0, j, d };
            c.lifts.push(l);
            for (let s of sides)
              for (let sign of sides) {
                let pos = x + sign * (d * 0.5 - 0.292),
                  z = s * 1.245,
                  a = put(b.p),
                  u = add(a),
                  v = add(a);
                panel(b.frame, blue, pos, 0.345, z, 0.112, 2.68, 0.106).name = 'post';
                rod(u, amber, 0, 0.5, 0, 0.062, 1, 'y');
                rod(u, black, 0, 0.47, 0.078 * s, 0.012, 0.83, 'y');
                for (let j of [0.16, 0.81]) rod(u, nickel, 0, j, 0.078 * s, 0.019, 0.038, 'y');
                rod(v, nickel, 0, 0.5, 0, 0.033, 1, 'y');
                for (let h of [0.04, 0.92, 0.965]) rod(u, iron, 0, h, 0, 0.074, 0.046, 'y');
                let clampG = add(g);
                clampG.position.set(pos - x, -0.09, z);
                panel(clampG, gun, 0, 0, 0, 0.26, 0.294, 0.175);
                bolt(clampG, 0, 0, s * 0.107, 0.052);
                l.rods.push({ a, u, v, pos, z, sign });
              }
          }
        if (c.index < 0) continue;
        for (let j = 0; j < n; j++) {
          let x = b.r + c.len - pitch * (j + 0.5),
            lift = upper ? c.lifts.find((l) => l.b === b && l.j === (adv ? j : 0)) : null;
          let g = put(b.p),
            body = auto((j + 2 * b.k + (upper ? 0 : 2)) % 6);
          g.add(body);
          let belt = add(g);
          for (let s of sides)
            for (let h of sides) {
              let X = 1.53 * h * body.scale.x,
                Z = 1.03 * s * body.scale.z;
              for (let f of sides) {
                panel(belt, amber, X + f * 0.383, 0.074, Z, 0.089, 0.129, 0.195);
                linkBar(belt, 0xff7422, [X + f * 0.43, 0.044, Z], [X, 0.73 * body.scale.y, Z], 0.024);
              }
            }
          packParts(belt);
          c.cars.push({ g, x, upper, b, lift, belt, flip: adv && j % 2 === 1 });
        }
      }
    c.n = n * c.beds.length;
    computeRoute(c, radius);
  }
  let twin = null;
  for (let id of compare ? [0, 1, 2, 3, 4, 5] : [TYPE]) {
    let c = makeCar(id, trucks.length);
    trucks.push(c);
    build(c);
  }
  function rebuild(c) {
    for (let b of c.beds) for (let m of [...b.frame.children]) if (m.name === 'post') release(m);
    build(c);
  }
  // Align the two rear edges across a six metre transfer platform.
  function pair() {
    let c = active();
    if (twin && twin.id !== c.id) {
      release(twin.base);
      twin = null;
    }
    if (!twin) {
      twin = makeCar(c.id, -1);
      build(twin);
      twin.base.rotation.y = pi;
      twin.base.position.x = 2 * c.rear - 6;
      let bridge = deck(5.99);
      twin.base.add(bridge);
      twin.link = bridge;
      for (let s of sides)
        for (let j = 0; j < 6; j++)
          panel(twin.base, amber, c.rear - j - 0.5, G + 0.02, s * 1.63, 0.61, 0.035, 0.102);
    }
    twin.base.visible = true;
    for (let b of twin.beds)
      if (twin.id === 4 && !b.ghost) {
        b.ghost = true;
        b.body.traverse((m) => {
          if (m.isMesh) {
            m.material = m.material.clone();
            m.material.transparent = true;
            m.material.opacity = 0.17;
            m.material.depthWrite = false;
          }
        });
      }
    twin.link.position.set(c.rear - 3, floor + (c.id && t > 0.5 ? 2.22 : 0), 0);
    for (let { door, s } of twin.doors) door.rotation.y = s * 1.65;
    twin.ramp.visible = false;
    for (let l of twin.lifts) liftAt(l, 2.22, 0);
  }
  function liftAt(l, H, A) {
    l.g.position.set(l.x, floor + H, 0);
    l.g.rotation.z = A;
    for (let { a, u, v, pos, z, sign } of l.rods) {
      let dx = sign * (l.d / 2 - 0.292),
        h = H + sin(A) * dx - 0.1,
        side = dx * (cos(A) - 1) + sign * 0.12;
      a.position.set(pos - sign * 0.12, floor, z);
      a.rotation.z = -Math.atan2(side, h);
      let len = Math.hypot(h, side);
      u.scale.y = Math.min(1.08, len * 0.85);
      v.position.y = u.scale.y;
      v.scale.y = len - u.scale.y;
    }
  }
  function update(c) {
    let { base: g, tractor, trailer, id, cars, n, dual, rear } = c,
      i = c.index,
      many = !single;
    g.visible = many || c === active();
    if (!g.visible) return;
    g.position.set(
      many ? ((i % 2) - 0.5) * (road ? 76 : mode === 'load' || tail ? 41 : 33) : 0,
      0,
      many ? (Math.floor(i / 2) - 1) * (road ? 76 : canvas.clientHeight < 520 ? 20 : 17) : 0,
    );
    c.ground.visible = !road && view !== '底盘';
    if (c.asphalt) c.asphalt.visible = road;
    let a = c.route[Math.round(t * 600)];
    if (road) {
      tractor.position.copy(anchor(a.rear, a.ang, -c.backX));
      tractor.rotation.y = a.ang;
      trailer.position.copy(anchor(a.trailer, a.beta, -c.axmid));
      trailer.rotation.y = a.beta;
    } else {
      tractor.position.set(split ? 4 : 0, 0, 0);
      trailer.position.set(0, 0, 0);
      tractor.rotation.y = trailer.rotation.y = 0;
    }
    for (let { tire, steer, r } of c.mainTyres) {
      tire.rotation.y = road && steer ? a.steering : 0;
      tire.rotation.z = road ? -a.travelB / r : 0;
    }
    for (let { gear, rubber, first } of c.wheels) {
      gear.position.y = -1.1 * ex;
      for (let { tire, r } of rubber) tire.rotation.z = road ? -(first ? a.travelB : a.travelT) / r : 0;
    }
    let port = mode === 'port',
      loading = mode === 'load',
      park = mode === 'park',
      N = cars.length,
      q = loading ? t * (N + 2 + (id ? 1 : 0)) : N + 3,
      down = id && loading ? 1 - smooth(q - n - 1) : 0;
    let open = tail ? 1 : loading ? Math.min(smooth(q), smooth(N + 2 + (id ? 1 : 0) - q)) : 0;
    if (c.bridge) {
      c.bridge.visible = !split && !road && (!!open || port);
      c.bridge.position.y = floor + (port && t > 0.5 ? 2.22 : down * 0.35);
    }
    if (port && twin.bridge) {
      twin.bridge.visible = true;
      twin.bridge.position.y = floor + (t > 0.5 ? 2.22 : 0);
    }
    let angle = (1 - open) * 1.57 + open * Math.asin((1.09 + 0.35 * down) / 5.22);
    c.ramp.visible = open > 0 || !!ex;
    c.ramp.scale.x = 0.37 + 0.63 * open;
    c.ramp.rotation.z = angle;
    c.ramp.position.set(
      rear - 2.61 * cos(angle) * c.ramp.scale.x,
      floor - 2.61 * sin(angle) * c.ramp.scale.x,
      0,
    );
    for (let { door, s } of c.doors) door.rotation.y = s * (port ? 1.65 : open * 1.65);
    for (let b of c.beds) {
      b.body.position.y = ex * 0.89;
      b.low.position.y = floor + (!id && park ? b.shift || 0 : 0);
      b.low.rotation.z = !id && park ? ((b.angle || 0) * pi) / 180 : 0;
      let see =
        ghost ||
        (id === 4 && (view === '商品车' || view === '液压' || ex || port || (loading && t > 0 && t < 1)));
      if (b.ghost !== see) {
        b.ghost = see;
        b.body.traverse((m) => {
          if (m.isMesh) {
            if (!m.userData.own) {
              m.material = m.material.clone();
              m.userData.own = true;
            }
            m.material.transparent = see;
            m.material.opacity = see ? 0.18 : 1;
            m.material.depthWrite = !see;
            m.material.needsUpdate = true;
          }
        });
      }
    }
    for (let l of c.lifts)
      liftAt(l, 2.22 - 1.87 * down + (park ? l.shift : 0) + ex * 2.28, park ? (l.angle * pi) / 180 : 0);
    let loads = [],
      count = 0;
    cars.forEach(({ g: obj, x, b, upper, lift, belt, flip }, k) => {
      let step = k + 1 + (!upper && id ? 1 : 0),
        f = loading ? clamp(q - step) : 1,
        A = lift ? lift.g.rotation.z : 0,
        H = lift ? lift.g.position.y + sin(A) * (x - lift.x) : floor + 0.89 * ex;
      let X = x,
        Y = H + 0.028 + ex * 0.52;
      if (!upper && !id && park) {
        A = b.low.rotation.z;
        Y += sin(A) * (x - b.mid) + b.low.position.y - floor;
      }
      if (f > 1 - 1e-8) f = 1;
      if (loading && f < 1) {
        X = rear - 8 + (x - rear + 8) * smooth(f);
        let run = 5.22 * cos(angle),
          rise = clamp((X - rear + run) / run);
        Y = G + 0.027 + (H - G) * rise;
        A = ((H - G) / 5.1) * clamp(X - rear + 6.1) * clamp(rear + 1 - X);
      }
      if (port) {
        let order = upper ? n + (n - 1 - k) : N - 1 - k,
          frac = clamp(t * N - order),
          target = cars[(upper || !id ? 0 : n) + (order % n)];
        X = x + smooth(frac) * (2 * rear - 6 - target.x - x);
        if (frac > 0) f = 0;
      }
      obj.position.set(X, Y, 0);
      obj.rotation.order = 'ZYX';
      obj.rotation.z = A;
      obj.rotation.y = flip ? pi : 0;
      obj.visible = port || f > 0;
      belt.visible = ties && f === 1 && !ex;
      if (f === 1) {
        count++;
        loads.push({ x, first: b.first });
      }
    });
    // Static support reactions for fully seated cars. Tare is illustrative.
    c.loaded = count;
    let front = 0,
      back = 0,
      trail = 0;
    function addMass(x, m) {
      let r = (9.4 - x) / (9.4 - c.backX);
      front += m * (1 - r);
      back += m * r;
    }
    for (let { x, first } of loads) {
      let m = models[model][4];
      if (first) addMass(x, m);
      else {
        let r = (c.hitch - x) / (c.hitch - c.axmid);
        trail += r * m;
        addMass(c.hitch, m * (1 - r));
      }
    }
    let nr = dual || id === 5 ? 2 : 1;
    c.axles = [
      4.8 + front,
      ...Array(nr).fill((back + (dual ? 6 : 3.5)) / nr),
      ...Array(c.count).fill((trail + (id === 5 ? 7 : 4.8)) / c.count),
    ];
    g.updateMatrixWorld(true);
  }
  function cameraFit() {
    let c = active(),
      a = canvas.clientWidth / Math.max(1, canvas.clientHeight),
      len = 11.3 - c.rear,
      p = vec(11.3 - len / 2, 0.21 + ex, 0),
      d = vec(0.438, 0.31, 1),
      w = len * 1.115,
      h = 11 + 4 * ex;
    if (mode === 'load' || tail) {
      w += 9;
      p.x -= 4;
    }
    if (split) {
      w += 5;
      p.x += 2;
    }
    if (!single) {
      p = vec(-1, 0.6, 0);
      w = 71;
      h = 46;
      d = vec(0.09, 0.72, 1);
    }
    if (!single && (mode === 'load' || tail)) {
      w = 84;
      p.x = -4;
    }
    if (view === '侧面') d = vec(0, 0.001, 1);
    if (view === '俯视' || view === '底盘') d = vec(0, view === '底盘' ? -1 : 1, 0.001);
    if (view === '车头') {
      p = vec(9, 0, 0);
      d = vec(1, 0.3, 0.86);
      w = 7;
      h = 6;
    }
    if (view === '商品车') {
      let car = c.cars[0];
      p = world(car.g, 0, 0.68, 0);
      w = 7;
      h = 4.8;
      d = vec(0.83, 0.38, 1);
    }
    if (view === '液压') {
      p = vec(c.lifts.at(-1)?.x || c.rear + 1, 0.23, 0);
      w = 8;
      h = 7;
    }
    if (mode === 'port') {
      p = vec(c.rear - 3, 0, 0);
      w = len * 2 + 9;
      d = vec(0.025, 0.419, 1);
    }
    if (road) {
      p = vec(-5, 0, -4);
      d = vec(0, 1, 0.001);
      w = single ? 78 : 155;
      h = single ? 89 : 251;
    }

    if (
      canvas.clientHeight < 520 &&
      (!single || road || mode === 'port' || view === '液压' || view === '商品车')
    )
      h *= canvas.clientHeight / Math.max(160, canvas.clientHeight - 94);
    let key = [view, selected, single, road].join(),
      s = Math.max(w, h * a) / 2;
    camera.left = -s;
    camera.right = s;
    camera.top = s / a;
    camera.bottom = -s / a;
    camera.far = 790;
    if (key !== fitKey || !oldTarget) {
      camera.zoom = 1;
      controls.target.copy(p);
      camera.position.copy(d.normalize().multiplyScalar(245).add(p));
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

  const fleet = host.querySelectorAll('[data-b]');
  function labelAxles(c) {
    const bars = $('bars');
    if (bars.children.length !== c.axles.length) {
      bars.replaceChildren(...c.axles.map(() => document.createElement('span')));
    }
    c.axles.forEach((weight, i) => {
      const node = bars.children[i],
        v = weight.toFixed(1);
      if (node.textContent !== v) {
        node.textContent = v;
        node.className = weight > 9 ? 'jy-high' : weight > 6 ? 'jy-medium' : '';
        node.title = '第 ' + (i + 1) + ' 轴 · ' + v + ' 吨';
      }
    });
  }
  function info() {
    let c = active(),
      N = c.cars.length,
      m = models[model],
      out = '',
      W = canvas.clientWidth,
      H = canvas.clientHeight;
    function xy(p) {
      p.project(camera);
      return [((1 + p.x) * W) / 2, ((1 - p.y) * H) / 2];
    }

    function label(point, text) {
      const [x, y] = xy(point),
        narrow = W < 510;
      const lanes = road && !single;
      const width = narrow ? (lanes ? 78 : 94) : 112;
      // In the six-lane plan, put the labels outside each pair of turns.
      const offset = lanes ? (38 * W * camera.zoom) / (camera.right - camera.left) + width / 2 + 4 : 0;
      const cx = Math.max(width / 2 + 2, Math.min(W - width / 2 - 2, x + (x < W / 2 ? -offset : offset))),
        cy = Math.max(60, Math.min(H - 52, y - (!single && !road && narrow ? 6 : 0)));
      out +=
        '<g transform="translate(' +
        cx +
        ' ' +
        cy +
        ')"><rect rx="5" x="' +
        -width / 2 +
        '" y="-10" width="' +
        width +
        '" height="20" fill="#14314a"/><text y="4" fill="white" text-anchor="middle" font-size="' +
        (narrow ? 10 : 11) +
        '">' +
        text +
        '</text></g>';
    }
    for (let b of trucks)
      if (b.base.visible) {
        if (road) {
          for (let [k, color] of [
            ['ref', '#00c8ed'],
            ['inside', '#f8bc28'],
            ['inner', '#ff422d'],
          ]) {
            let points = b.route
              .slice(0, 1 + Math.round(t * 600))
              .filter((_, i, points) => i % 3 === 0 || i === points.length - 1)
              .map((r) =>
                xy(r[k].clone().add(b.base.position))
                  .map((n) => n.toFixed(1))
                  .join(','),
              )
              .join(' ');
            out +=
              '<polyline fill="none" stroke="' + color + '" stroke-width="2.3" points="' + points + '"/>';
          }
          label(
            world(b.base, 0, 0, 0),
            (single || W >= 510 ? names[b.id] : 'JY0' + (b.id + 1)) + ' ' + b.diff.toFixed(2) + 'm',
          );
        } else if (!single)
          label(world(b.base, 0, b.id ? 5.31 : 3.7, 0), names[b.id] + ' · ' + b.cars.length + ' 位');
      }
    if (mode === 'port') {
      label(vec(6, 4.2, 0), '发运车');
      label(vec(2 * c.rear - 12, 4.2, 0), '接驳车');
    }
    svg.innerHTML = out;

    $('caption').hidden = false;
    txt('name', names[c.id]);
    txt('count', c.loaded + ' / ' + N + ' 辆');
    txt('weight', (c.loaded * m[4]).toFixed(2) + ' t');
    txt('size', m.slice(1, 4).join(' × ') + ' m　单车 ' + m[4] + ' t');
    txt('status', Math.round(t * 100) + '%');
    $('time').value = t * 1000;
    txt(
      'caption',
      road
        ? '青 · 前轮　黄 · 主车后轮　红 · 挂车轮组'
        : mode === 'port'
          ? '尾对尾换装　已转移 ' + Math.floor(t * N) + ' / ' + N + ' 辆'
          : mode === 'load'
            ? t === 0
              ? '空载待装'
              : t === 1
                ? '满位 · 完成'
                : ((dir || pausedDirection) < 0 ? '卸车' : '装车') + ' · 已就位 ' + c.loaded + ' 辆'
            : ex
              ? '结构分解 · 轮组 / 车架 / 平台 / 商品车'
              : !single
                ? '同一比例 · 选择车型可单独查看'
                : names[c.id] + '　单层平台合长 ' + (c.len * c.beds.length).toFixed(2) + ' m',
    );
    txt(
      'note',
      road
        ? '前轮半径 25 m · 当前内轮差 ' +
            c.route[Math.round(t * 600)].deviation.toFixed(2) +
            ' m · 峰值 ' +
            c.diff.toFixed(2) +
            ' m'
        : mode === 'port'
          ? '假设两车同高，逐层通过临时连接平台。统计仅含发运车。'
          : '拖动进度查看装卸。双层车型先装上层，再升起平台装下层。',
    );
    labelAxles(c);
    txt(
      'mass',
      '从车头到车尾 · 含示例自重 ' + c.axles.reduce((a, b) => a + b, 0).toFixed(1) + ' t · 仅统计已就位车辆',
    );

    const canPause = mode !== 'park';
    $('pause').disabled = !canPause;
    txt(
      'pause',
      !canPause || dir
        ? '暂停'
        : (t === 1 && pausedDirection > 0) || (t === 0 && pausedDirection < 0)
          ? '重播'
          : '继续',
    );
    for (const [k, on] of Object.entries({
      glass: ghost,
      apart: split,
      explode: ex,
      tie: ties,
      ramp: tail,
      turn: road,
      port: mode === 'port',
      load: mode === 'load' && dir === 1,
      unload: mode === 'load' && dir === -1,
      empty: mode === 'load' && t === 0,
      full: mode === 'park' && !split && !ex && !tail,
    }))
      pressed($(k), !!on);
    if (compare) {
      pressed($('all'), !single);
      for (const button of fleet) {
        const truck = trucks[button.dataset.b],
          cell = button.querySelector('span');
        pressed(button, truck === c);
        const line = !truck.base.visible
          ? truck.cars.length + ' 位'
          : road
            ? '峰值 ' + truck.diff.toFixed(2) + ' m'
            : truck.loaded + ' / ' + truck.cars.length + ' 辆';
        if (cell.textContent !== line) cell.textContent = line;
      }
    }
  }
  function render(dt) {
    if (dir) {
      t = clamp(t + (dir * dt) / (road ? 14 : active().cars.length * 2.35 + 4));
      if ((t === 0 && dir < 0) || (t === 1 && dir > 0)) dir = 0;
    }
    if (road) roadShape(radius);
    if (twin) twin.base.visible = false;
    if (mode === 'port') pair();
    trucks.forEach(update);
    cameraFit();
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    info();
    if (dir) invalidate();
  }

  // The same view can be opened from a static preview, a preset or a running
  // demonstration. Keep the site view selector and the canvas in sync.
  const angles = {
    all: '整车',
    side: '侧面',
    top: '俯视',
    cab: '车头',
    car: '商品车',
    lift: '液压',
    under: '底盘',
  };
  let pending = null;
  function show(key, options = {}) {
    pending = options;
    selectView(key);
  }
  function changeView(key) {
    const options = pending || {};
    pending = null;
    view = angles[key] || '整车';
    mode = ['turn', 'port', 'load'].includes(key) ? key : 'park';
    road = mode === 'turn';
    split = key === 'apart';
    ex = Number(key === 'explode');
    tail = !!options.ramp;
    if (options.solo !== undefined) single = options.solo;
    else if (key === 'all') single = !compare;
    else if (!['load', 'turn'].includes(key)) single = true;
    dir = options.play || 0;
    pausedDirection = dir || 1;
    t =
      options.position ?? (road ? active().worst / 600 : mode === 'port' ? 0.45 : mode === 'load' ? 0.39 : 1);
    fitKey = '';
  }
  function setSliders() {
    const c = active(),
      platform = c.lifts[seg] || c.lifts[0] || c.beds[0];
    for (const key of ['shift', 'angle']) {
      const slider = $(key);
      slider.value = platform[key] || 0;
      txt(key === 'shift' ? 'height' : 'tilt', slider.value + (key === 'shift' ? ' m' : '°'));
    }
  }
  function menu() {
    const c = active(),
      list = $('segment');
    seg = -1;
    list.replaceChildren(new Option(c.id ? '全部上层平台' : '单层承载板', '-1'));
    c.lifts.forEach((lift, i) => {
      const prefix = c.dual ? (lift.b.first ? '主车' : '挂车') : '上层';
      list.append(new Option(prefix + ' · 第 ' + (lift.j + 1) + ' 段', i));
    });
    list.disabled = !c.id;
    setSliders();
  }
  $('segment').onchange = () => {
    seg = val('segment');
    setSliders();
  };
  for (const key of ['shift', 'angle'])
    $(key).oninput = () => {
      if (!single || mode !== 'park' || split || ex || tail) show('all', { solo: true });
      const c = active(),
        platforms = c.id ? c.lifts : c.beds;
      for (const platform of seg < 0 ? platforms : [platforms[seg]]) platform[key] = val(key);
      txt(key === 'shift' ? 'height' : 'tilt', $(key).value + (key === 'shift' ? ' m' : '°'));
      invalidate();
    };
  function changeModel() {
    model = val('model');
    for (const car of trucks) {
      for (const bed of car.beds) bed.shift = bed.angle = 0;
      rebuild(car);
    }
    if (twin) rebuild(twin);
    menu();
  }
  $('model').onchange = () => {
    changeModel();
    show('all', { solo: single });
  };
  for (const button of fleet)
    button.onclick = () => {
      selected = Number(button.dataset.b);
      menu();
      show('all', { solo: true });
    };
  if (compare) $('all').onclick = () => show('all');
  $('load').onclick = () => show('load', { position: mode === 'load' && t < 1 ? t : 0, play: 1 });
  $('unload').onclick = () => show('load', { position: mode === 'load' && t > 0 ? t : 1, play: -1 });
  $('pause').onclick = () => {
    if (dir) {
      pausedDirection = dir;
      dir = 0;
    } else if (mode !== 'park') {
      if (t === 1 && pausedDirection > 0) t = 0;
      if (t === 0 && pausedDirection < 0) t = 1;
      dir = pausedDirection;
    }
    invalidate();
  };
  $('empty').onclick = () => show('load', { position: 0 });
  $('full').onclick = () => show('all', { solo: single });
  $('next').onclick = () => {
    const c = active(),
      total = c.cars.length;
    const placed = mode === 'load' && c.loaded < total ? c.loaded : 0;
    const beforeLowerDeck = c.id && placed >= c.n ? 1 : 0;
    show('load', { position: (placed + 2 + beforeLowerDeck) / (total + (c.id ? 3 : 2)) });
  };
  $('port').onclick = () => show('port', { position: 0, play: 1 });
  $('turn').onclick = () => show('turn', { position: 0, play: 1 });
  $('bend').onclick = () => show('turn');
  $('time').oninput = () => {
    const value = val('time') / 1000;
    if (mode === 'park') show('load', { position: value });
    t = value;
    dir = 0;
    invalidate();
  };
  $('glass').onclick = () => {
    ghost = !ghost;
    invalidate();
  };
  $('tie').onclick = () => {
    ties = !ties;
    invalidate();
  };
  $('apart').onclick = () => show(split ? 'all' : 'apart', { solo: true });
  $('explode').onclick = () => show(ex ? 'all' : 'explode', { solo: true });
  $('ramp').onclick = () => show('all', { solo: single, ramp: !tail });
  $('level').onclick = () => {
    for (const b of [...active().lifts, ...active().beds]) b.shift = b.angle = 0;
    show('all', { solo: true });
    setSliders();
  };
  $('reset').onclick = () => {
    selected = 0;
    ghost = false;
    ties = true;
    $('model').value = 1;
    if (model !== 1) changeModel();
    else {
      for (const c of trucks) {
        for (const lift of c.lifts) {
          lift.angle = [3, 5].includes(c.id) ? (lift.j % 2 ? -3 : 3) : 0;
          lift.shift = 0;
        }
        for (const bed of c.beds) bed.shift = bed.angle = 0;
      }
      menu();
    }
    show('all');
  };
  renderer.shadowMap.autoUpdate = false;
  scene.background = new Be(0xf1f4f7);
  menu();
  return {
    view: changeView,
    render,
    resize() {
      engine.resize();
      fitKey = '';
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
      $('caption').hidden = true;
      host.classList.remove('vr-night');
      engine.dispose();
    },
  };
}
