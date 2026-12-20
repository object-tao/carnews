// Stacked trailer models and demonstrations adapted from DB01–DB07.
export function mount(canvas, { engine: kit, chassis: parts, software, still, selectView }) {
  const {
    Be,
    L,
    _u,
    alloy,
    cabShell,
    gridSkin,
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
    shadowSteel,
    signal,
    tar,
    turning,
    tyre,
  } = kit;

  const host = canvas.closest('.vr-studio');
  const TYPE = ['double', 'triple', 'quad', 'alternating', 'stripped', 'lowbed', 'compare'].indexOf(
    host.dataset.stack,
  );
  const $ = (id) => document.getElementById('db-' + id),
    svg = host.querySelector('#tel-scale');
  const engine = _u(canvas, { frustumSize: 8, pixelRatioCap: software ? 1 : 1.45, software, still }),
    { scene, root, camera, renderer, controls } = engine;
  const { mr } = parts.wheelAndDeck(kit);
  const glassTint = 0x233845,
    blue = 0x244676,
    red = 0xb61329,
    black = 0x141c29,
    gun = 0x394859;
  let invalidate = () => {};
  function txt(id, value) {
    const node = $(id);
    if (node.textContent !== String(value)) node.textContent = value;
  }
  function pressed(node, on) {
    if (node.getAttribute('aria-pressed') !== String(on)) node.setAttribute('aria-pressed', String(on));
  }
  // Layer frames and wheels are cloned across the fleet. Only release unique
  // support and road geometry, plus the individual transparency materials.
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
      if (!o.isMesh) return;
      if (!shared.has(o.geometry)) {
        o.geometry.dispose();
        o.material.dispose();
      } else if (o.userData.own) o.material.dispose();
    });
  }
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
    clamp = (x) => Math.max(0, Math.min(1, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    val = (id) => +$(id).value,
    fmt = (n) => n.toFixed(2) + ' m',
    world = (g, x = 0, y = 0, z = 0) => vec(x, y, z).applyMatrix4(g.matrixWorld);
  function anchor(p, a, x, z = 0) {
    return vec(p.x + x * cos(a) + z * sin(a), 0, p.z - x * sin(a) + z * cos(a));
  }
  function follow(p, q, d) {
    let v = q.clone().sub(p).normalize();
    return p.clone().addScaledVector(v, d);
  }
  function yaw(p, q) {
    return Math.atan2(q.z - p.z, p.x - q.x);
  }

  const names = ['双层', '三层', '四层', '交错式', '拆轮式', '低平板'];
  const fleet = [],
    active = () => fleet[selected],
    gold = 0xf89626;
  let selected = 0,
    single = !compare,
    view = '整车',
    mode = 'park',
    road = false,
    ang = pi,
    dir = 0,
    t = 1,
    fitKey = '',
    oldTarget = null,
    ghost = false,
    tracks = true,
    sweep = true,
    tracking = false,
    sel = 0,
    R = 28,
    map = null,
    sceneKey = '';
  let tractorTemplate;
  function tractorUnit() {
    if (tractorTemplate) return tractorTemplate.clone();
    const tractor = new rt(),
      cab = add(tractor),
      paint = lacquer;
    function axle(x, steer) {
      const under = cab,
        h = steer ? -1.445 : -1.505;
      rod(under, iron, x, h, 0, 0.099, 1.975);
      for (let s of sides) {
        for (let off of steer ? [1.04] : [0.786, 1.107]) {
          const tire = mr(Math.max(6, x), s * off, steer);
          tire.position.x = x;
          tractor.add(tire);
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
    cabShell(shell, paint, 2.215);
    shell.scale.y = 0.965;
    shell.position.y = -0.07;
    for (let x of [4.91, 6.195, 9.4]) {
      axle(x, x > 9);
      for (let s of sides) {
        let arch = turning(
          cab,
          x > 9 ? paint : iron,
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
      panel(cab, iron, 7.051, -1.184, s * 0.491, 6.37, 0.196, 0.187);
      panel(cab, black, 7.727, -1.397, s * 0.862, 1.566, 0.522, 0.543, 0.086);
      panel(cab, paint, 7.701, -1.333, s * 1.165, 1.538, 0.568, 0.108, 0.043);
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
    {
      rod(cab, black, 6.527, -1.109, 0, 0.471, 0.105, 'y');
      rod(cab, alloy, 6.527, -1.061, 0, 0.126, 0.236, 'y');
      rod(cab, iron, 7.52, -1.416, 0, 0.085, 2.528, 'x');
      rod(cab, shadowSteel, 6.19, -1.506, 0, 0.204, 0.389);
    }
    panel(cab, iron, 9.707, -1.165, 0, 1.265, 0.502, 0.798, 0.066);

    packParts(shell);
    packParts(cab);

    tractor.position.set(-5.5525, 1.505, 0);
    tractorTemplate = tractor;
    return tractor.clone();
  }
  // The tractor and trailer pivot around the hitch. Sample both inner
  // wheel paths and the two rear corners through 90 or 180 degrees.
  function route(c) {
    let key = [R, ang].join();
    if (c.key === key) return;
    c.key = key;
    let arr = [],
      worst = 0,
      diff = 0,
      N = 640;
    for (let i = 0; i <= N; i++) {
      let s = -12 + ((R * ang + 57) * i) / N,
        a = Math.min(ang, Math.max(0, s / R)),
        e = s - a * R;
      let pivot = vec(R * sin(a) + e * cos(a), 0, R * cos(a) - e * sin(a)),
        wheel = anchor(pivot, a, 0, -1.04),
        row = [],
        err = 0;
      c.nodes.forEach(({ d, offset, tail }, j) => {
        let old = arr[i - 1]?.row[j],
          p = old ? follow(pivot, old.p, d) : anchor(pivot, 0, -d),
          h = yaw(pivot, p),
          inner = anchor(p, h, 0, -1.04);
        let theta = Math.atan2(inner.x, inner.z);
        if (theta >= 0 && theta <= ang) err = Math.max(err, R - 1.04 - inner.length());
        row.push({ p, h, inner, theta, dist: old ? old.dist + p.distanceTo(old.p) : 0 });
        pivot = anchor(p, h, offset);
      });
      let end = row.at(-1),
        tail = c.nodes.at(-1).tail;
      let corners = sides.map((q) => anchor(end.p, end.h, -tail, q * 1.28));
      arr.push({ row, wheel, corners, err, a });
      if (err > diff) {
        diff = err;
        worst = i;
      }
    }
    c.arr = arr;
    c.diff = diff;
    c.worst = worst;
  }
  function landscape() {
    let key = [ang, R].join();
    if (key === sceneKey) return;
    sceneKey = key;
    if (map) release(map);
    map = add();
    function point(s, z) {
      let h = Math.max(0, Math.min(ang, s / R)),
        e = s - h * R;
      return [(R + z) * sin(h) + e * cos(h), (R + z) * cos(h) - e * sin(h), h];
    }
    function strip(l, r, y, color) {
      let pts = [],
        indices = [];
      for (let i = 0; i <= 170; i++) {
        let s = -46 + ((ang * R + 92) * i) / 170;
        for (let z of [l, r]) {
          let [x, b] = point(s, z);
          pts.push(vec(x, y, b));
        }
        let k = i * 2;
        if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
      gridSkin(map, color, pts, indices);
    }
    strip(-12, 5, -0.04, 0x485967);
    strip(-11.6, -11.4, 0, led);
    strip(4.36, 4.57, 0, led);
    for (let s = -44; s < ang * R + 43; s += 3.6) {
      let [x, z, h] = point(s, -3.1);
      panel(map, gold, x, 0, z, 2, 0.03, 0.173).rotation.y = h;
      if (ang === pi) {
        let [a, b] = point(s, 5);
        panel(map, alloy, a, 0.56, b, 3.63, 0.215, 0.076).rotation.y = h;
        panel(map, gun, a, 0.247, b, 0.133, 0.64, 0.114);
        panel(map, gold, a, 0.74, b, 0.24, 0.174, 0.212).rotation.y = h;
      }
    }
    if (ang === pi) {
      panel(map, 0x526a56, -6, -0.264, 0, 108, 0.3, 112);
      let W = R - 13.6,
        pts = [],
        idx = [],
        nr = 17,
        nc = 73;
      for (let i = 0; i <= nc; i++)
        for (let j = 0; j <= nr; j++) {
          let u = i / nc,
            v = (j / nr) * 2 - 1,
            x = -45 + u * (44 + W * Math.sqrt(1 - v * v)),
            z = v * W;
          let y = Math.max(
            0,
            (1 - Math.abs(v) ** 1.38) *
              Math.min(1, 8 * u, 9 * (1 - u)) *
              (6.6 +
                1.5 * cos(x * 0.43) +
                sin(z * 1.113) +
                1.38 * sin(z * 0.68 + x * 0.471) +
                0.64 * cos(i * 11 + j * 9)),
          );
          let k = pts.length;
          pts.push(vec(x, y, z));
          if (i && j) idx.push(k - nr - 2, k - nr - 1, k, k - nr - 2, k, k - 1);
          if (i % 3 === 0 && j % 2 && (Math.abs(v) > 0.58 || i > 66 || (y < 5 && cos(i * 3 + j) > 0))) {
            rod(map, 0x392b1c, x, y + 0.63, z, 0.121, 1.66, 'y');
            for (let l = 0; l < 3; l++) {
              let pine = [vec(x, y + 2.33 + l * 0.61, z)],
                ix = [];
              for (let q = 0; q < 8; q++) {
                let r = 1.05 - l * 0.19;
                pine.push(vec(x + r * cos((pi * q) / 4), y + 0.49 + l * 0.68, z + r * sin((pi * q) / 4)));
                ix.push(0, 1 + ((q + 1) % 8), q + 1);
              }
              gridSkin(map, [0x0c372d, 0x144733, 0x235738][l], pine, ix);
            }
          }
        }
      gridSkin(map, 0x38483a, pts, idx);
      for (let k = 1; k <= 11; k++) {
        let [x, z, h] = point((k * pi * R) / 12, 4.85),
          sign = add(map);
        sign.position.set(x, 0, z);
        sign.rotation.y = h;
        rod(sign, iron, 0, 1, 0, 0.048, 2, 'y');
        panel(sign, gold, 0, 2, 0, 1.14, 1.03, 0.088);
        for (let a of sides)
          panel(sign, black, 0, 2 + 0.186 * a, -0.069, 0.631, 0.185, 0.023).rotation.z = -a * 0.655;
      }
    }
    packParts(map);
  }
  const click = (k, f) => ($(k).onclick = f),
    steel = 0x334858,
    white = 0xe2e9eb,
    tints = [0x1a5382, 0xb23225, 0x15847c, 0xd38321, 0x54607d],
    F = 1.28;
  let showCG = false,
    dim = true,
    heave = false,
    resume = 1;
  function link(g, col, a, b, r = 0.038) {
    linkBar(g, col, a, b, r);
  }
  function box(g, col, x, y, z, w, h, d) {
    return panel(g, col, x, y, z, w, h, d);
  }
  function axleSet(g, x, scale = 1) {
    let h = add(g);
    h.position.set(x, 0.423 * scale, 0);
    h.scale.set(scale, scale, 1);
    rod(h, iron, 0, 0, 0, 0.094, 2.05);
    for (let s of sides) {
      let z = 0.559 * s;
      rod(h, gun, 0, 0, z, 0.196, 0.223);
      rod(h, alloy, 0, 0, s * 0.698, 0.151, 0.079);
      rod(h, nickel, 0, 0, 0.955 * s, 0.118, 0.501);
      for (let j = 0; j < 10; j++) {
        let u = (pi * j) / 5;
        rod(h, nickel, 0.097 * cos(u), 0.097 * sin(u), s * 1.217, 0.014, 0.048, 'z', 6);
      }
      box(h, iron, 0.105, 0.128, z, 0.928, 0.108, 0.155).rotation.z = 0.08;
      for (let k of [-1, 1]) {
        rod(h, black, k * 0.321, 0.296, z, 0.133, 0.267, 'y');
        rod(h, nickel, k * 0.321, 0.42, z, 0.147, 0.03, 'y');
      }
      link(h, gold, [0.12, 0.034, z], [0.498, 0.481, z], 0.038);
      link(h, nickel, [-0.32, 0.164, z], [-0.487, 0.435, z], 0.024);
    }
    packParts(h);
    return h;
  }
  function wheelSet() {
    let g = new rt();
    for (let s of sides)
      for (let z of [0.792, 1.112]) {
        let wheel = mr(0, s * z);
        wheel.position.set(0, 0, s * z);
        g.add(wheel);
      }
    return g;
  }
  let wheel = reuse(wheelSet()),
    templates = new Map();
  function makeDeck(j) {
    if (templates.has(j)) return templates.get(j).clone();
    let g = new rt(),
      col = tints[j];
    box(g, 0x9ba8b1, 0, -0.048, 0, 12.8, 0.089, 2.43);
    for (let x = -6.25; x <= 6.3; x += 0.399) {
      box(g, steel, x, -0.142, 0, 0.079, 0.117, 2.458);
      box(g, 0x606e7b, x, -0.002, 0, 0.015, 0.005, 2.39);
    }
    for (let s of sides) {
      let z = 0.559 * s;
      box(g, col, 0, -0.244, z, 12.8, 0.321, 0.102);
      box(g, iron, 0, -0.391, z, 12.8, 0.042, 0.204);
      box(g, col, 0, -0.118, 1.211 * s, 12.8, 0.232, 0.102);
      for (let j = 0; j < 24; j++) {
        let x = -6.13 + j * 0.531;
        box(g, j % 2 ? led : red, x, -0.119, s * 1.268, 0.428, 0.06, 0.013);
        box(g, iron, x, -0.196, s * 1.271, 0.131, 0.04, 0.016);
        bolt(g, x - 0.133, -0.049, s * 1.27, 0.012);
        if (j % 4 === 0) rod(g, gold, x, -0.102, s * 1.29, 0.039, 0.036, 'z', 12);
      }
      for (let x of [-6.14, 6.14]) {
        box(g, gun, x, -0.09, s * 1.054, 0.31, 0.165, 0.231);
        rod(g, gold, x, -0.01, s * 1.058, 0.039, 0.022, 'y', 6);
      }
      for (let j of [-1, 1])
        box(g, white, 4.98, -0.119, s * 1.289, 0.173, 0.038, 0.015).rotation.z = j * 0.52;
      box(g, steel, 2.69, -0.365, s * 0.841, 0.21, 0.581, 0.21);
      box(g, alloy, 2.69, -0.643, s * 0.841, 0.154, 0.188, 0.159);
      box(g, iron, 2.69, -0.75, s * 0.841, 0.335, 0.048, 0.294);
      link(g, steel, [2.69, -0.574, s * 0.84], [3.47, -0.198, s * 0.7], 0.044);
      for (let i = 0; i < 3; i++)
        box(g, [red, led, gold][i], -6.428, -0.199, s * (1.088 - 0.165 * i), 0.065, 0.121, 0.141);
      box(g, gun, -6.139, -0.431, s * 0.514, 0.122, 0.667, 0.104);
    }
    box(g, iron, -6.127, -0.743, 0, 0.134, 0.101, 2.27);
    box(g, gun, 5.18, -0.212, 0, 1.625, 0.165, 1.49);
    rod(g, nickel, 5.18, -0.359, 0, 0.075, 0.193, 'y');
    rod(g, steel, 2.69, -0.58, 0, 0.037, 1.986);
    packParts(g);
    for (let i = 0; i < 3; i++) axleSet(g, -4.91 + i * 1.31).position.y -= F;
    templates.set(j, reuse(g));
    return g.clone();
  }
  function lowbed(parent) {
    let g = add(parent);
    for (let s of sides) {
      for (let z of [0.56, 1.31]) {
        box(g, blue, 0, 0.515, s * z, 13.4, 0.349, 0.13);
        box(g, gun, 0, 0.349, s * z, 13.42, 0.056, 0.185);
        link(g, blue, [6.63, 0.501, s * z], [7.92, 1.187, s * z], 0.176);
        link(g, blue, [-6.63, 0.501, s * z], [-7.79, 0.931, s * z], 0.162);
        box(g, blue, 8.696, 1.161, s * z, 1.89, 0.222, 0.164);
        box(g, blue, -9.411, 0.936, s * z, 3.414, 0.242, 0.171);
      }
      for (let i = 0; i < 33; i++)
        box(g, i % 2 ? led : red, -6.38 + i * 0.4, 0.54, s * 1.385, 0.307, 0.068, 0.016);
      for (let i = 0; i < 3; i++)
        box(g, [red, gold, led][i], -11.134, 0.874, s * (1.12 - i * 0.18), 0.079, 0.106, 0.152);
    }
    for (let x = -6.54; x < 6.6; x += 0.36) box(g, alloy, x, 0.646, 0, 0.344, 0.106, 2.59);
    for (let s of sides) {
      for (let i = 0; i < 8; i++) {
        let x = -10.91 + i * 0.42;
        box(g, i % 2 ? led : red, x, 0.965, s * 1.4, 0.294, 0.052, 0.016);
        bolt(g, x, 0.87, s * 1.41);
      }
      for (let i = 0; i < 6; i++) box(g, iron, -10.89 + i * 0.544, 1.077, s * 0.871, 0.252, 0.025, 0.442);
      for (let x = -6.12; x < 6.2; x += 1.09) {
        box(g, gun, x, 0.588, s * 1.381, 0.131, 0.091, 0.023);
        bolt(g, x, 0.419, s * 1.393, 0.022);
      }
      link(g, alloy, [6.83, 0.694, s * 0.92], [7.781, 1.208, s * 0.92], 0.053);
    }
    box(g, gun, 8.777, 1.208, 0, 1.83, 0.143, 2.47);
    box(g, steel, -9.392, 1.01, 0, 3.488, 0.112, 2.631);
    rod(g, nickel, 8.61, 1.046, 0, 0.121, 0.242, 'y');
    packParts(g);
    for (let i = 0; i < 3; i++) {
      let x = -10.44 + i * 1.073;
      axleSet(g, x, 0.846);
      let w = wheel.clone();
      w.scale.set(0.846, 0.846, 1);
      w.position.set(x, 0.423 * 0.846, 0);
      g.add(w);
    }
    return g;
  }
  function build(c) {
    if (c.body) release(c.body);
    c.body = add(c.trailer);
    c.layers = [];
    c.see = null;
    if (c.low) lowbed(c.body).position.x = c.center;
    for (let j = 0; j < c.n; j++) {
      let wrap = add(c.body),
        orient = add(wrap),
        mesh = makeDeck(j),
        wheels = add(orient),
        pairs = [];
      orient.add(mesh);
      for (let i = 0; i < 3; i++) {
        let w = wheel.clone();
        w.position.set(-4.91 + i * 1.31, 0.423 - F, 0);
        wheels.add(w);
        pairs.push(w);
      }
      let supports = add(c.body),
        posts = [],
        belts = [];
      for (let x of [-1.58, 1.52])
        for (let z of [-1.187, 1.187]) {
          let h = add(supports);
          h.position.set(x, 0, z);
          box(h, 0xb6844f, 0, 0.5, 0, 0.232, 1, 0.147);
          for (let y of [0.066, 0.934]) box(h, steel, 0, y, 0, 0.355, 0.099, 0.173);
          posts.push(h);
          let belt = add(supports);
          belt.position.set(x + 0.26, 0, Math.sign(z) * 1.314);
          box(belt, gold, 0, 0.5, 0, 0.087, 1, 0.036);
          box(belt, iron, 0, 0.38, 0, 0.121, 0.122, 0.061);
          belts.push(belt);
        }
      c.layers.push({ j, wrap, orient, mesh, wheels, pairs, supports, posts, belts });
    }
  }
  function defaults(c) {
    c.n = [2, 3, 4, 4, 5, 3][c.id];
    c.cfg = Array.from({ length: 5 }, (_, j) => ({
      rev: (c.id === 3 || c.id === 5) && j % 2 === 1,
      flip: false,
      bare: c.id === 4 && j > 0,
    }));
    c.gap = 0.12;
    c.mass = 6.8;
    build(c);
  }
  function carrier(c) {
    let yard = (c.yard = add(c.base)),
      cr = add(yard),
      x = c.mid - 8.4;
    box(yard, 0x62717b, c.mid, -0.12, 5, 37, 0.194, 31);
    for (let j = 0; j < 6; j++) {
      let z = 3.4 + j * 3.31;
      box(yard, led, c.mid, 0.004, z, 13.65, 0.014, 0.097);
      for (let s of sides) box(yard, gold, c.mid + 6.8 * s, 0, z - 1.6, 0.091, 0.018, 3.14);
    }
    cr.position.set(x, 0, 6.5);
    box(cr, gun, 0, 0.984, 0, 2.592, 0.474, 8.5);
    box(cr, gold, 0, 1.402, 0, 2.57, 0.473, 8.56);
    for (let s of sides) {
      for (let z of [-3.32, -2.22, 2.15, 3.25]) {
        rod(cr, tyre, 1.19 * s, 0.49, z, 0.49, 0.259, 'x', 32);
        rod(cr, alloy, 1.33 * s, 0.49, z, 0.288, 0.023, 'x');
      }
      for (let z of [-2.8, 2.8]) {
        box(cr, iron, s * 1.56, 0.86, z, 1.36, 0.201, 0.24);
        rod(cr, nickel, s * 2.18, 0.458, z, 0.083, 0.818, 'y');
        rod(cr, black, s * 2.18, 0.067, z, 0.33, 0.135, 'y');
      }
    }
    rod(cr, gun, 0, 1.743, 0, 1.204, 0.335, 'y');
    box(cr, gold, 0, 2.25, 0, 2.34, 0.885, 2.823);
    box(cr, gold, 0, 2.183, -3.447, 2.45, 1.645, 1.541);
    box(cr, glassTint, 0, 2.506, -3.461, 2.491, 0.824, 1.588);
    for (let i = 0; i < 4; i++) box(cr, blue, -0.947, 2.79 + i * 0.19, 0, 0.624, 0.178, 2.391);
    packParts(cr);
    c.boom = add(yard);
    c.boom.position.set(x, 2.71, 6.5);
    for (let j = 0; j < 4; j++)
      box(c.boom, j === 0 ? gold : gun, 0, j * 0.25 + 0.126, 0, 0.719 - j * 0.101, 0.256, 0.698 - j * 0.094);
    c.cable = add(yard);
    rod(c.cable, black, 0, 0.5, 0, 0.032, 1, 'y');
    c.sling = add(yard);
    box(c.sling, gold, 0, 0, 0, 6.42, 0.211, 0.233);
    rod(c.sling, iron, 0, 0.27, 0, 0.119, 0.48, 'y');
    for (let s of sides) {
      box(c.sling, gun, 3.04 * s, 0, 0, 0.181, 0.153, 2.64);
      for (let a of sides) link(c.sling, iron, [3.04 * s, 0, a * 1.26], [3.38 * s, -1.61, a * 1.27], 0.031);
    }
    c.plinth = add(c.trailer);
    for (let z of [-0.88, 0.88]) {
      let x = c.low ? 15.45 : 6.29;
      box(c.plinth, gun, x, 0.5, z, 0.15, 1, 0.15);
      box(c.plinth, iron, x, 0.021, z, 0.39, 0.045, 0.307);
    }
    c.receiver = add(yard);
    let rig = tractorUnit();
    rig.children[0].traverse((o) => {
      if (o.isMesh && o.material.color.getHex() === lacquer) {
        o.material = o.material.clone();
        o.material.color.set(0x1a5382);
      }
    });
    rig.position.y += 0.445;
    c.receiver.add(rig);
    c.sign = add(yard);
    c.sign.position.set(c.mid + 8.7, 0, 7.5);
    box(c.sign, blue, 0, 1.461, 0, 3.72, 2.922, 2.43);
    box(c.sign, glassTint, 0, 1.979, 0, 3.76, 1.18, 2.47);
    box(c.sign, white, 0, 3.042, 0, 4.12, 0.293, 2.72);
    c.arm = add(c.sign);
    c.arm.position.set(-1.57, 0.998, -1.47);
    for (let q = 0; q < 10; q++) box(c.arm, q % 2 ? red : white, 0, 0, -q * 0.622, 0.144, 0.172, 0.632);
  }
  function hoist(c, y, z, rot) {
    let x = c.mid,
      H = Math.max(11, c.hmax + 4);
    c.sling.position.set(x, y + 1.61, z);
    c.sling.rotation.y = rot;
    let v = vec(x, H, z).sub(c.boom.position);
    c.boom.scale.y = v.length();
    c.boom.quaternion.setFromUnitVectors(vec(0, 1, 0), v.normalize());
    c.cable.position.set(x, y + 1.61, z);
    c.cable.scale.y = H - y - 1.61;
  }
  let post, bridgeBody, bar, passway, gradeWorld;
  function roads() {
    passway = add();
    box(passway, 0x414f5e, 0, -0.092, 0, 72, 0.178, 10);
    for (let s of sides) box(passway, white, 0, 0.003, 4.49 * s, 72, 0.008, 0.106);
    for (let x = -35; x < 36; x += 3.6) box(passway, led, x, 0.004, 2.8, 1.747, 0.009, 0.085);
    post = add(passway);
    bar = add(passway);
    bridgeBody = add(passway);
    for (let s of sides) {
      box(post, steel, 0, 0.5, 3.52 * s, 0.247, 1, 0.247);
      box(bridgeBody, 0xadb3b5, 0, -4.1, s * 4.24, 4.253, 8.2, 0.81);
      box(bridgeBody, steel, 0, 0.843, s * 6.7, 5.455, 0.71, 0.131);
    }
    for (let i = 0; i < 24; i++)
      box(bar, i % 2 ? gold : black, 0, 0.137, (i - 11.5) * 0.309, 0.248, 0.274, 0.311);
    box(bridgeBody, 0x8798a6, 0, 0.379, 0, 6.3, 0.758, 19);
    for (let k = -9; k < 10; k++)
      for (let s of sides) box(bridgeBody, iron, 3 * s, 1.174, k, 0.067, 0.856, 0.07);
    for (let s of sides) box(bridgeBody, alloy, 3 * s, 1.604, 0, 0.09, 0.105, 19.2);
  }
  function makeSlope() {
    if (gradeWorld) release(gradeWorld);
    gradeWorld = add();
    for (let i = 0; i < 27; i++) {
      let x = -34 + i * 2.6,
        y = surfaceY(x);
      let p = box(gradeWorld, 0x51606b, x, y - 0.117, 0, 2.74, 0.212, 8.31);
      p.rotation.z = Math.atan((surfaceY(x + 1.3) - surfaceY(x - 1.3)) / 2.6);
      for (let s of sides) {
        box(gradeWorld, 0x566e51, x, y - 1.06, s * 7.1, 2.73, 1.79, 6.4);
        box(gradeWorld, gun, x, y + 0.319, s * 3.89, 0.12, 0.738, 0.103);
        box(gradeWorld, alloy, x, y + 0.716, s * 3.89, 2.71, 0.172, 0.086).rotation.z = p.rotation.z;
        if (i % 2 === 0) {
          rod(gradeWorld, 0x194839, x, y + 1.54, -6.511, 1.02, 3.32, 'y', 7);
          rod(gradeWorld, 0x356856, x, y + 3.42, -6.511, 0.621, 1.67, 'y', 7);
        }
      }
    }
  }
  function surfaceY(x) {
    return (val('grade') / 100) * (x < -14 ? 0 : x > 14 ? 28 : x + 14);
  }
  function pose(c) {
    let x = 0,
      a = 0;
    if (road) {
      let r = c.arr[Math.round(t * 640)].row;
      for (let i = 0; i <= 1; i++) {
        let g = c.nodes[i].group;
        g.position.copy(r[i].p);
        g.rotation.set(0, r[i].h, 0);
      }
      return;
    }
    if (mode === 'gate' || mode === 'bridge') {
      let bad = c.height - val('clearance') > 1e-6,
        stop = mode === 'gate' ? -6.69 : -9.67;
      x = -17 + (bad ? 17 + stop : 17 + c.len + 2) * t;
    }
    if (mode === 'slope') {
      x = -20 + t * 46;
      a = Math.atan((surfaceY(x + 3.8475) - surfaceY(x)) / 3.8475);
    }
    let y = mode === 'slope' ? surfaceY(x) : 0;
    c.lead.position.set(x, y, 0);
    c.lead.rotation.set(0, 0, a);
    let pin = vec(0.967, 1.044, 0)
        .applyAxisAngle(vec(0, 0, 1), a)
        .add(c.lead.position),
      d = c.wb,
      B = 0;
    if (mode === 'slope')
      for (let i = 0; i < 5; i++)
        B = Math.atan2(pin.y - 1.044 * cos(B) - surfaceY(pin.x - d * cos(B) + 1.044 * sin(B)), d * cos(B));
    c.trailer.position.copy(pin.sub(vec(d, 1.044, 0).applyAxisAngle(vec(0, 0, 1), B)));
    c.trailer.rotation.set(0, 0, B);
  }
  // The lowbed counts as a separate carrier. Other stacks keep layer one on the road.
  // Scrubbing an unfinished wheel demo should not replace a saved layer setting.
  function layerState(c, index) {
    const layer = c.cfg[index];
    return mode === 'wheels' && c === active() && index === sel && t < 1 ? { ...layer, bare: false } : layer;
  }
  function layout(c) {
    if (c.plinth) c.plinth.visible = false;
    c.lead.children[0].position.x = -5.5525;
    c.lead.children[0].visible = true;
    let lifting = mode === 'load' || mode === 'port',
      stage = mode === 'port' ? clamp((t - 0.27) / 0.73) : t;
    let base = c.low ? 0 : 1,
      q = lifting ? stage * (c.n - base) : c.n - base,
      idx = Math.min(c.n - 1, base + Math.floor(q)),
      m = base + q;
    let top = c.low ? 0.705 : 0,
      h = c.low ? 1.28 : 0,
      M = c.low ? 9.5 : 0,
      X = M * (c.wb - 9.75),
      Y = M * 0.634;
    c.done = 0;
    c.hmax = 0;
    for (let b of c.layers) {
      let { j, orient, wrap, posts, belts } = b,
        l = layerState(c, j),
        deep = l.bare ? 1.054 : F,
        space = j || c.low ? c.gap : 0;
      let y = top + space,
        deck = y + (l.flip ? 0 : deep),
        old = top;
      top = y + deep;
      b.y = deck;
      b.top = top;
      c.hmax = top;
      let loaded = j < m - 0.999999,
        flight = lifting && j === idx && q < c.n - base,
        z = 0,
        pos = deck,
        A = l.rev ? pi : 0;
      if (lifting && !loaded) {
        let v = flight ? clamp((m - j - 0.22) / 0.78) : 0,
          r = smooth((v - 0.22) / 0.56);
        z = (4.9 + (j - base) * 3.32) * (1 - r);
        let start = l.flip ? 0.12 : deep;
        pos =
          start + (top + 2.74 - start) * smooth(v / 0.26) - (top + 2.74 - deck) * smooth((v - 0.74) / 0.26);
        A *= r;
        if (flight) c.air = [pos + (l.flip ? deep : 0), z, A];
      }
      wrap.position.set(c.center, pos + (heave ? j * 0.932 : 0), z);
      orient.rotation.set(l.flip ? pi : 0, A, 0, 'YXZ');
      b.wheels.visible = !l.bare;
      b.supports.visible = loaded && (j > 0 || c.low) && !heave;
      b.supports.position.x = c.center;
      let below = j ? c.layers[j - 1] : null,
        lo = below ? below.y + (c.cfg[j - 1].flip ? 0.11 : -0.11) : old,
        hi = deck + (l.flip ? 0.11 : -0.11);
      for (let p of posts) {
        p.position.y = lo;
        p.scale.y = Math.max(0.05, hi - lo);
      }
      for (let r of belts) {
        r.position.y = lo;
        r.scale.y = Math.max(0.05, hi - lo + 0.096);
      }
      if (mode === 'wheels' && j === sel) {
        let f = smooth((t - 0.18) / 0.59);
        b.wheels.visible = t < 1;
        for (let k = 0; k < 3; k++)
          for (let ch of b.pairs[k].children) {
            let z = ch.userData.origin ?? (ch.userData.origin = ch.position.z);
            ch.position.z = z + Math.sign(z) * f * 2.41;
          }
      } else
        for (let w of b.pairs)
          for (let ch of w.children) if (ch.userData.origin !== undefined) ch.position.z = ch.userData.origin;
      if (loaded) {
        c.done++;
        h = Math.max(h, top);
        let weight = c.mass - (l.bare ? 0.96 : 0),
          dx = (-0.46 * c.mass + (l.bare ? 0.96 * 3.6 : 0)) / weight,
          dy = (-0.422 * c.mass + (l.bare ? 0.96 * 0.857 : 0)) / weight;
        M += weight;
        X += weight * (c.center + (l.rev ? -dx : dx));
        Y += weight * (deck + (l.flip ? -dy : dy));
      }
    }
    // Reactions about the kingpin and axle groups, in tonnes.
    c.height = Math.max(h, c.cabH);
    c.h = h;
    let pin = X / c.wb,
      front = 4.75 + (pin * 0.967) / 3.8475,
      drive = (9 + pin - front) / 2,
      rear = (M - pin) / 3;
    c.ax = [front, drive, drive, rear, rear, rear];
    c.pin = pin;
    c.total = M + 9;
    c.cg = [(X + (0.967 - c.wb) * M + 9 * 2.031) / c.total, (Y + 9 * 1.34) / c.total];
    if (lifting) {
      if (!c.yard) carrier(c);
      c.yard.visible = true;
      c.arm.rotation.x = mode === 'port' ? smooth(t / 0.06) * 1.48 : 1.48;
      if (mode === 'port') {
        let unpin = smooth((0.25 - t) / 0.08),
          join = smooth((0.115 - t) / 0.09);
        c.receiver.visible = t < 0.147;
        c.receiver.position.x = (1 - join) * 19;
        c.lead.children[0].position.x += unpin * 23;
        c.lead.children[0].visible = t > 0.147;
        c.plinth.visible = t < 0.266 && t > 0.012;
        c.plinth.scale.y = c.low ? 0.49 : 0.667;
      } else c.receiver.visible = false;
      let r = q - Math.floor(q);
      if (q >= c.n - base) hoist(c, c.hmax, 0, c.cfg.at(c.n - 1).rev ? pi : 0);
      else if (r < 0.22) {
        let v = r / 0.22,
          e = smooth(v),
          h = idx === 0 ? 0 : c.layers[idx - 1].top;
        hoist(
          c,
          h + (c.air[0] - h) * e + 2.6 * sin(v * pi),
          e * c.air[1],
          (idx && c.cfg[idx - 1].rev ? pi : 0) * (1 - e),
        );
      } else hoist(c, ...c.air);
    } else if (c.yard) c.yard.visible = false;
  }
  function update(c) {
    let g = c.base;
    g.visible = !single || c === active();
    if (!g.visible) return;
    g.position.set(
      single ? 0 : ((c.i % 2) - 0.5) * 28,
      0,
      single ? 0 : (Math.floor(c.i / 2) - 1) * (canvas.clientHeight < 520 ? 21 : 18),
    );
    c.ground.visible = mode === 'park' && view !== '底盘';
    if (road) route(c);
    layout(c);
    pose(c);
    if (ghost !== c.see) {
      c.see = ghost;
      for (let b of c.layers)
        b.mesh.traverse((o) => {
          if (!o.isMesh) return;
          if (!o.userData.own) {
            o.material = o.material.clone();
            o.userData.own = true;
          }
          o.material.transparent = ghost;
          o.material.opacity = ghost ? 0.213 : 1;
          o.material.depthWrite = !ghost;
          o.material.needsUpdate = true;
        });
    }
    g.updateMatrixWorld(true);
  }
  function cameraFit() {
    let c = active(),
      a = canvas.clientWidth / Math.max(1, canvas.clientHeight),
      p = vec(5.46 - c.len / 2, c.height * 0.5, 0),
      d = vec(0.49, 0.35, 1),
      w = c.len * 1.245,
      h = 11 + (heave ? 6 : 0);
    if (!single) {
      p = vec(-4, 2.68, 0);
      w = 61;
      h = 48;
      d = vec(0.107, 0.77, 1);
    }
    if (mode === 'load' || mode === 'port') {
      p = vec(c.mid + (mode === 'port' ? 3 : 0), 3.9, 6.5);
      w = mode === 'port' ? 44 : 38;
      h = 31;
      d = vec(0.29, 0.91, 1);
    }
    if (mode === 'gate' || mode === 'bridge') {
      p = vec(-1, 2.9, 0);
      d = vec(0.33, 0.18, 1);
      w = 68;
      h = 21;
    }
    if (mode === 'slope') {
      p = vec(-5, 2 + surfaceY(0), 0);
      w = 74;
      h = 29;
      d = vec(0.11, 0.16, 1);
    }
    if (view === '正侧') d = vec(0, 0.001, 1);
    if (view === '俯视' || view === '底盘') d = vec(0, view === '俯视' ? 1 : -1, 0.001);
    if (view === '车头') {
      p = vec(4, 2, 0);
      d = vec(1, 0.31, 0.84);
      w = 7.8;
      h = 6.8;
    }
    if (mode === 'wheels') {
      p = world(c.layers[sel].orient, -3.58, -0.68, 0);
      d = vec(-0.86, 0.49, 1);
      w = 12;
      h = 8;
    }
    if (view === '轮组') {
      p = world(c.layers[sel].orient, -3.58, -0.78, 0);
      d = vec(-0.44, 0.178, 1);
      w = 8;
      h = 6;
    }
    if (road) {
      p = vec((R - 40) / 2, 0, ang === pi ? 0 : (R - 42) / 2);
      d = ang === pi ? vec(0.18, 1, 0.42) : vec(0, 1, 0.001);
      w = R + 63;
      h = Math.max(2 * R + 24, R + 58);
    }
    if (tracking) {
      p = world(c.trailer, c.wb * 0.45, 2, 0);
      w = c.len * 1.61;
      h = c.len * 1.29;
      d = road ? vec(0.32, 1, 0.39) : vec(0.35, 0.23, 1);
    }

    if (canvas.clientHeight < 520 && (!single || mode !== 'park' || ['车头', '轮组'].includes(view)))
      h *= canvas.clientHeight / Math.max(155, canvas.clientHeight - 90);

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

  function overlay() {
    let c = active(),
      W = canvas.clientWidth,
      H = canvas.clientHeight,
      out = '',
      k = Math.round(t * 640);
    function xy(p) {
      p.project(camera);
      return [((1 + p.x) * W) / 2, ((1 - p.y) * H) / 2];
    }
    function label(p, s) {
      let [x, y] = xy(p);
      const narrow = W < 510,
        width = narrow ? (!single ? 91 : 106) : 116;
      x = Math.max(width / 2 + 2, Math.min(W - width / 2 - 2, x));
      if (narrow && single) y -= mode === 'gate' || mode === 'bridge' ? 14 : 7;
      y = Math.max(60, Math.min(H - 53, y));
      out +=
        '<g transform="translate(' +
        x +
        ' ' +
        y +
        ')"><rect x="' +
        -width / 2 +
        '" y="-10" width="' +
        width +
        '" height="20" rx="5" fill="#193958"/><text text-anchor="middle" fill="white" y="4" font-size="' +
        (narrow ? 10 : 11) +
        '">' +
        s +
        '</text></g>';
    }
    for (let b of fleet)
      if (b.base.visible) {
        if (!single) label(world(b.base, -4, 8.6, -1.2), names[b.id] + ' · ' + b.height.toFixed(2) + ' m');
        if (road) {
          let pts = b.arr.slice(0, k + 1).filter((_, i) => i % 3 === 0 || i === k),
            point = (v) =>
              xy(v.clone())
                .map((n) => n.toFixed(1))
                .join(',');
          if (sweep)
            out +=
              '<polygon fill="#ff8922" fill-opacity=".53" points="' +
              pts
                .map((r) => point(r.corners[0]))
                .concat(
                  pts
                    .slice()
                    .reverse()
                    .map((r) => point(r.corners[1])),
                )
                .join(' ') +
              '"/>';
          if (tracks)
            for (let i = -1; i < b.nodes.length; i++)
              out +=
                '<polyline fill="none" stroke="' +
                (i < 0 ? '#00dff8' : i === b.nodes.length - 1 ? '#ff304f' : '#ffe581') +
                '" stroke-width="' +
                (i < 0 || i === b.nodes.length - 1 ? 2 : 1) +
                '" points="' +
                pts.map((r) => point(i < 0 ? r.wheel : r.row[i].inner)).join(' ') +
                '"/>';
        }
      }

    if (single && mode === 'park' && !heave && dim && ['整车', '正侧'].includes(view)) {
      let xx = c.center - 6.89,
        base = world(c.trailer, xx, 0, 1.38),
        end = world(c.trailer, xx, c.h, 1.38),
        [u, v] = xy(base),
        [x, y] = xy(end);
      out +=
        '<path fill="none" stroke="#cf422e" stroke-width="1.5" d="M' +
        u +
        ' ' +
        v +
        'l-6 0h12m-6 0L' +
        x +
        ' ' +
        y +
        'h6h-12"/>';
      label(world(c.trailer, xx, c.h + 0.56, 1.38), '叠装顶高 ' + fmt(c.h));
    }
    if (showCG && single && !road && mode !== 'slope') {
      let [x, y] = xy(world(c.lead, ...c.cg, 0));
      out +=
        '<circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="9" fill="#ff5937" stroke="white" stroke-width="3"/><path d="M' +
        x +
        ' ' +
        y +
        'v-32" stroke="#cf422e"/>';
      label(world(c.lead, c.cg[0], c.cg[1] + 1.16, 0), '重心高 ' + fmt(c.cg[1]));
    }
    if (mode === 'bridge' || mode === 'gate')
      label(vec(0, val('clearance') + 1.69, 0), '净空 ' + fmt(val('clearance')));
    svg.innerHTML = out;
    let gap = +(val('clearance') - c.height).toFixed(4),
      off = mode === 'bridge' || mode === 'gate',
      lift = mode === 'load' || mode === 'port',
      L = layerState(c, sel);

    $('caption').hidden = false;
    txt('height', fmt(c.height));
    txt('top', fmt(c.h));
    txt('total', c.total.toFixed(2) + ' t');
    txt('count', c.n + ' 辆');
    txt('gaptext', Math.round(c.gap * 100) + ' cm');
    txt('percent', Math.round(t * 100) + '%');
    $('time').value = t * 1000;
    txt(
      'state',
      '选中层 · ' +
        (L.rev ? '反向' : '同向') +
        ' / ' +
        (L.flip ? '倒扣' : '正置') +
        ' / ' +
        (L.bare ? '已拆轮胎' : '保留轮胎'),
    );
    let warning = gap < 0 ? '超高 ' + fmt(-gap) + ' · 入口前停车' : '余高 ' + fmt(gap);
    txt(
      'caption',
      mode === 'wheels'
        ? '轮胎沿车轴移出 · 完成后更新层高'
        : road
          ? '青 · 前内轮　红 · 后内轮　橙 · 车尾扫掠'
          : off
            ? warning
            : lift
              ? mode === 'port' && t < 0.27
                ? t > 0.147
                  ? '卸车完成 · 支腿落地，原车驶离'
                  : t > 0.02
                    ? '接驳车倒车接挂'
                    : '交接完成 · 道闸关闭'
                : '已就位 ' + c.done + ' / ' + c.n + ' 辆　仅计已就位重量'
              : mode === 'slope'
                ? '纵坡 ' + val('grade') + '%　主挂俯仰联动'
                : !single
                  ? '统一比例 · 标注为整车高度'
                  : heave
                    ? '展开仅供观察 · 参数按合拢计算'
                    : '编组长 ' + fmt(c.len) + '　叠装顶高 ' + fmt(c.h),
    );

    $('caption').classList.toggle('db-warning', off && gap < 0);
    $('delta').classList.toggle('db-warning', !road && gap < 0);
    txt(
      'status',
      mode === 'port'
        ? '先卸上层，再交换牵引车。换车期间按接挂状态估算。'
        : lift
          ? '场内分层吊移，倒扣件按预翻转状态入场。'
          : '第 1 层从下往上计。层间余量为外廓间距。',
    );
    txt(
      'delta',
      road ? '当前内轮差 ' + fmt(c.arr[k].err) + ' · 峰值 ' + fmt(c.diff) : '净空检查 · ' + warning,
    );

    txt(
      'loadinfo',
      '重心高 ' +
        fmt(c.cg[1]) +
        '　鞍座载荷 ' +
        c.pin.toFixed(2) +
        ' t　重心位于驱动轴组中心' +
        (c.cg[0] > 0 ? '前方' : '后方') +
        fmt(Math.abs(c.cg[0])),
    );
    c.ax.forEach((n, i) => {
      const cell = bars[i];
      const value = n.toFixed(2);
      if (cell.textContent !== value) {
        cell.textContent = value;
        cell.title = '第 ' + (i + 1) + ' 轴 · ' + value + ' 吨';
        cell.className = n > 9 ? 'db-high' : n > 6 ? 'db-medium' : '';
      }
    });
    txt(
      'report',
      '从左至右为前轴、双驱动轴、挂车三轴。' + (c.low ? '承载低板单独计重。' : '最底层为行驶挂车。'),
    );

    for (const [id, on] of Object.entries({
      rev: L.rev,
      flip: L.flip,
      bare: L.bare,
      glass: ghost,
      cog: showCG,
      dim,
      explode: heave,
      tracks,
      sweep,
      follow: tracking,
      gate: mode === 'gate',
      bridge: mode === 'bridge',
      slope: mode === 'slope',
      hill: road && ang === pi,
      turn: road && ang !== pi,
      wheelDemo: mode === 'wheels',
      load: mode === 'load' && resume === 1,
      unload: mode === 'load' && resume === -1,
      port: mode === 'port',
    }))
      pressed($(id), !!on);
    $('pause').disabled = mode === 'park';
    txt('pause', mode === 'park' || dir ? '暂停' : atEnd() ? '重播' : '继续');
    if (compare) {
      pressed($('all'), !single);
      for (const button of buttons) {
        const b = fleet[button.dataset.stackIndex],
          cell = button.querySelector('span'),
          value = fmt(b.height);
        if (cell.textContent !== value) cell.textContent = value;
        pressed(button, c === b);
      }
    }
  }
  function atEnd() {
    return resume > 0 ? t === 1 : t === 0;
  }
  function render(dt) {
    if (dir) {
      t = clamp(
        t +
          (dir * dt) /
            (road
              ? 18
              : mode === 'wheels'
                ? 4.5
                : mode === 'load' || mode === 'port'
                  ? active().n * 4.5
                  : 12),
      );
      if ((dir > 0 && t === 1) || (dir < 0 && t === 0)) dir = 0;
    }

    if (mode === 'wheels' && t === 1) active().cfg[sel].bare = true;
    passway.visible = mode === 'bridge' || mode === 'gate';
    gradeWorld.visible = mode === 'slope';
    bridgeBody.visible = mode === 'bridge';
    bar.visible = post.visible = mode === 'gate';
    bar.position.y = bridgeBody.position.y = post.scale.y = val('clearance');
    if (road) landscape();
    if (map) map.visible = road;
    fleet.forEach(update);
    cameraFit();
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    overlay();
    if (dir) invalidate();
  }
  function menu() {
    let c = active();
    sel = c.n - 1;
    $('num').value = c.n;
    $('gap').value = Math.round(c.gap * 100);
    $('mass').value = c.mass;
    txt('omass', c.mass + ' t');
    txt('qty', c.low ? '出口挂车数 · 另加低板' : '挂车数 · 含底层');

    const list = $('layer');
    list.replaceChildren(
      ...c.layers.map(({ j }) => {
        const locked = !c.low && !j;
        const option = new Option('第 ' + (j + 1) + ' 层' + (locked ? ' · 行驶底层' : ''), j);
        option.disabled = locked;
        return option;
      }),
    );
    list.value = sel;
  }
  const buttons = host.querySelectorAll('[data-stack-index]');
  const bars = Array.from({ length: 6 }, () => $('bars').appendChild(document.createElement('span')));
  roads();
  makeSlope();
  function cabHeight(c) {
    c.lead.updateMatrixWorld(true);
    let h = 0;
    c.lead.traverse((o) => {
      if (!o.isMesh) return;
      let p = o.geometry.attributes.position;
      for (let j = 0; j < p.count; j++)
        h = Math.max(h, vec(p.getX(j), p.getY(j), p.getZ(j)).applyMatrix4(o.matrixWorld).y);
    });
    return h;
  }
  for (let id of compare ? [0, 1, 2, 3, 4, 5] : [TYPE]) {
    let base = add(),
      lead = add(base),
      trailer = add(base),
      low = id === 5,
      wb = low ? 17.98 : 8.78,
      center = low ? 9.37 : 3.6,
      mid = 0.967 - wb + center;
    let ground = gu({ y: 0, radius: 7.65 });
    base.add(ground);
    ground.traverse((o) => {
      if (o.name === 'baseMount_ring') o.visible = false;
    });
    ground.userData.contactMaterial.uniforms.uOpacity.value = 0.36;
    let c = {
      id,
      base,
      lead,
      trailer,
      low,
      wb,
      center,
      mid,
      ground,
      i: fleet.length,
      len: 5.46 + wb - 0.967 + (low ? 1.76 : 2.8),
      nodes: [
        { group: lead, d: 3.8475, offset: 0.967 },
        { group: trailer, d: wb, offset: 0, tail: low ? 1.76 : 2.8 },
      ],
    };
    ground.scale.x = c.len / 14;
    ground.position.x = 5.46 - c.len / 2;
    let truck = tractorUnit();
    truck.position.y += 0.445;
    lead.add(truck);
    c.cabH = cabHeight(c);
    fleet.push(c);
    defaults(c);
    layout(c);
  }
  // Presets and play controls use the same state transitions and selected view.
  const angles = { all: '整车', side: '正侧', top: '俯视', cab: '车头', tyre: '轮组', under: '底盘' };
  const modes = {
    wheels: 'wheels',
    load: 'load',
    port: 'port',
    gate: 'gate',
    bridge: 'bridge',
    slope: 'slope',
    turn: 'road',
    hill: 'road',
  };
  let pending = null;
  function show(key, options = {}) {
    pending = options;
    selectView(key);
  }
  function changeView(key) {
    const opt = pending || {};
    pending = null;
    const c = active();
    view = angles[key] || '整车';
    mode = modes[key] || 'park';
    single = opt.solo ?? (!compare || key !== 'all');
    road = mode === 'road';
    heave = key === 'explode';
    tracking = !!opt.follow;
    dir = opt.play || 0;
    resume = dir || (mode === 'port' ? -1 : 1);
    if (road) {
      ang = key === 'turn' ? pi / 2 : pi;
      route(c);
    }
    const lift = (c.low ? 1.6 : 0.6) / (c.n - (c.low ? 0 : 1));
    const positions = { load: lift, port: 0.08, wheels: 0.66, gate: 0.55, bridge: 0.55, slope: 0.55 };
    t = opt.position ?? (road ? c.worst / 640 : (positions[mode] ?? 1));
    fitKey = '';
  }
  function transport() {
    show('all', { solo: single });
  }
  function field(key, unit, fn) {
    const input = $(key);
    const display = () => txt('o' + key, val(key) + unit);
    input.oninput = () => {
      display();
      fn(val(key));
      invalidate();
    };
    display();
  }
  function curve() {
    return ang === pi ? 'hill' : 'turn';
  }
  field('clearance', ' m', () => {
    if (!['bridge', 'gate'].includes(mode)) show('gate');
  });
  field('grade', '%', () => {
    makeSlope();
    if (mode !== 'slope') show('slope');
  });
  field('rad', ' m', (v) => {
    R = v;
    if (!road) show(curve());
  });
  field('mass', ' t', (v) => (active().mass = v));
  for (const button of buttons)
    button.onclick = () => {
      // Restore the previous vehicle's comparison height after a partially completed lift.
      const previous = active();
      selected = Number(button.dataset.stackIndex);
      menu();
      show('all', { solo: true });
      if (previous !== active()) layout(previous);
    };
  if (compare) click('all', () => show('all'));
  $('num').oninput = () => {
    const c = active();
    c.n = val('num');
    build(c);
    menu();
    transport();
  };
  $('layer').onchange = () => {
    sel = val('layer');
    if (mode === 'wheels') show('tyre');
    invalidate();
  };
  $('gap').oninput = () => {
    active().gap = val('gap') / 100;
    transport();
  };
  for (const k of ['rev', 'flip', 'bare'])
    click(k, () => {
      const cfg = active().cfg[sel];
      cfg[k] = !cfg[k];
      transport();
    });
  for (const k of ['alt', 'strip', 'normal'])
    click(k, () => {
      const c = active();
      for (let i = c.low ? 0 : 1; i < c.n; i++) {
        const layer = c.cfg[i];
        if (k === 'alt') layer.rev = !!(i % 2);
        else if (k === 'strip') layer.bare = true;
        else layer.rev = layer.flip = layer.bare = false;
      }
      transport();
    });
  for (const key of ['load', 'gate', 'bridge', 'slope', 'turn', 'hill'])
    click(key, () => show(key, { position: 0, play: 1 }));
  click('wheelDemo', () => show('wheels', { position: 0, play: 1 }));
  click('unload', () => show('load', { position: 1, play: -1 }));
  click('port', () => show('port', { position: 1, play: -1 }));
  click('back', transport);
  click('explode', () => (heave ? transport() : show('explode')));
  click('pause', () => {
    if (dir) dir = 0;
    else if (mode !== 'park') {
      if (atEnd()) t = resume > 0 ? 0 : 1;
      dir = resume;
    }
    invalidate();
  });
  $('time').oninput = () => {
    const position = val('time') / 1000;
    if (mode === 'park') show('load', { position });
    else {
      t = position;
      dir = 0;
      invalidate();
    }
  };
  click('peak', () => show(curve()));
  click('tracks', () => {
    tracks = !tracks;
    invalidate();
  });
  click('sweep', () => {
    sweep = !sweep;
    invalidate();
  });
  click('follow', () => {
    if (mode === 'park') show(curve(), { position: 0.43, play: 1, follow: true });
    else {
      tracking = !tracking;
      fitKey = '';
      invalidate();
    }
  });
  click('glass', () => {
    ghost = !ghost;
    invalidate();
  });
  click('cog', () => {
    showCG = !showCG;
    if (showCG && (!single || road || mode === 'slope')) show('all', { solo: true });
    invalidate();
  });
  click('dim', () => {
    dim = !dim;
    if (dim && (!single || mode !== 'park' || heave || !['整车', '正侧'].includes(view)))
      show('all', { solo: true });
    invalidate();
  });
  click('reset', () => {
    selected = 0;
    ghost = showCG = false;
    dim = tracks = sweep = true;
    ang = pi;
    for (const k of ['rad', 'grade', 'clearance']) {
      $(k).value = $(k).defaultValue;
      txt('o' + k, val(k) + (k === 'grade' ? '%' : ' m'));
    }
    R = val('rad');
    makeSlope();
    for (const c of fleet) defaults(c);
    menu();
    show('all');
  });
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
      engine.dispose();
    },
  };
}
