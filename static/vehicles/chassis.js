// Each scene owns its wheel cache and deck texture.
export function wheelAndDeck(kit) {
  const {
    Pt,
    alloy,
    chrome,
    embossTire,
    iron,
    nickel,
    ns,
    packParts,
    perforatedWheel,
    rod,
    rt,
    shadowSteel,
    tar,
    turning,
    tyre,
  } = kit;
  function mr(i, e, steer = false) {
    let truck = i > 5,
      outer = truck ? Math.abs(e) > 0.94 : Math.abs(e) > 0.93,
      drive = truck && !steer,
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
      p.bezierCurveTo(
        x + 55,
        y + rng() * 6 - 3,
        x + 132,
        y - rng() * 4,
        x + 240 * rng() + 150,
        y + rng() * 4 - 2,
      );
      p.stroke();
    }
    let map = new ns(c);
    map.colorSpace = Pt;
    map.anisotropy = 8;
    return map;
  }
  return { mr, plankMap };
}

export function build(kit, root, modular = false) {
  const { mr, plankMap } = wheelAndDeck(kit);
  const {
    L,
    alloy,
    cabShell,
    gridSkin,
    gu,
    iron,
    lacquer,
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
  } = kit;
  const red = 0xb61329,
    black = 0x141c29;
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
  const add = (parent = root) => {
    const a = new rt();
    parent.add(a);
    return a;
  };
  const tractor = add(),
    cab = add(tractor);
  const ground = gu({ y: -1.95, radius: 7.65 });
  root.add(ground);
  ground.position.x = 0;
  ground.traverse((o) => {
    if (o.name === 'baseMount_ring') o.visible = false;
  });
  ground.userData.contactMaterial.uniforms.uOpacity.value = 0.41;
  const sides = [-1, 1];
  function bolt(g, x, y, z, r = 0.018) {
    rod(g, alloy, x, y, z, r, 0.02, 'z', 6);
  }
  function tag(g, z, x, y, w, h) {
    panel(g, black, x, y, z, w, h, 0.025);
    panel(g, signal, x, y, z + Math.sign(z) * 0.02, w * 0.72, h * 0.55, 0.017);
  }
  function axle(x, targetAxle, steer = false) {
    const cabAxle = targetAxle === tractor,
      under = cabAxle ? cab : targetAxle;
    const h = steer ? -1.445 : cabAxle ? -1.505 : -1.527;
    rod(under, iron, x, h, 0, 0.099, 1.975);
    for (let s of sides) {
      for (let off of steer ? [1.04] : cabAxle ? [0.786, 1.107] : [0.815, 1.097])
        targetAxle.add(mr(x, s * off, steer));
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
  // The modular 8×4 uses a second steering axle and shorter side tanks.
  const shell = add(cab);
  cabShell(shell, lacquer, 2.215);
  shell.scale.y = 0.965;
  shell.position.y = -0.07;
  for (let x of modular ? [5.32, 6.58, 8.12, 9.4] : [5.32, 6.58, 9.4]) {
    axle(x, tractor, x > 7.9);
    for (let s of sides) {
      let arch = turning(
        cab,
        x > 7.9 ? lacquer : iron,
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
      arch.position.set(x, x > 7.9 ? -1.445 : -1.505, s * 1.013);
      if (x > 7.9) tag(cab, s * 1.25, x, -0.873, 0.186, 0.066);
    }
  }
  for (let s of sides) {
    panel(cab, iron, 7.35, -1.184, s * 0.491, 5.9, 0.196, 0.187);
    if (modular) {
      panel(cab, black, 7.199, -1.397, s * 0.862, 0.38, 0.522, 0.543, 0.086);
      panel(cab, lacquer, 7.199, -1.333, s * 1.165, 0.411, 0.568, 0.108, 0.043);
      for (let j = 0; j < 3; j++) panel(cab, tar, 7.23, -1.391 - j * 0.071, s * 1.223, 0.302, 0.034, 0.018);
      panel(cab, alloy, 7.205, -1.071, s * 1.225, 0.38, 0.023, 0.016);
    } else {
      panel(cab, black, 7.727, -1.397, s * 0.862, 1.566, 0.522, 0.543, 0.086);
      panel(cab, lacquer, 7.701, -1.333, s * 1.165, 1.538, 0.568, 0.108, 0.043);
      for (let j = 0; j < 3; j++) panel(cab, tar, 8.194, -1.391 - j * 0.071, s * 1.223, 0.302, 0.034, 0.018);
      panel(cab, alloy, 7.74, -1.071, s * 1.225, 1.386, 0.023, 0.016);
    }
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
  packParts(cab);
  return {
    add,
    tractor,
    ground,
    sides,
    tag,
    bolt,
    axle,
    mr,
    plankMap,
    cutPlate,
    flange,
    hexBolt,
    hose,
    red,
    black,
    marine,
    gun,
    brass,
    ochre,
  };
}

// Shared 90-degree turn for curtainsiders and car carriers. Keep each
// viewer's meshes separate and reuse its road until the radius changes.
export function createTurn(kit, trucks, groundY) {
  const { L, gridSkin, packParts, panel, rt } = kit;
  const vec = (x, y, z) => new L(x, y, z);
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const { cos, sin, PI: pi } = Math;

  // Sample a 90-degree arc and its approaches. Each trailing axle
  // group follows its previous point at a fixed distance from the hitch.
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
  function turnPath(s, radius, R = radius) {
    let t = Math.min(pi / 2, Math.max(0, s / radius)),
      e = s - radius * t;
    return vec(R * sin(t) + e * cos(t), 0, R * cos(t) - e * sin(t));
  }
  function computeRoute(c, radius) {
    let key = [radius, c.backX, c.hitch, c.axmid].join();
    if (c.routeKey === key) return;
    c.routeKey = key;
    let mid = (radius * pi) / 2,
      rb,
      tt,
      arr = [],
      diff = 0,
      worst = 0,
      travelT = 0,
      travelB = 0;
    for (let i = 0; i <= 600; i++) {
      let s = -12 + ((mid + 44) * i) / 600,
        p = turnPath(s, radius),
        a = (clamp(s / mid) * pi) / 2;
      let rear = rb ? follow(p, rb, 9.4 - c.backX) : anchor(p, 0, c.backX - 9.4);
      let ang = yaw(p, rear),
        pin = anchor(rear, ang, c.hitch - c.backX);
      let trailer = tt ? follow(pin, tt, c.hitch - c.axmid) : anchor(pin, 0, c.axmid - c.hitch),
        beta = yaw(pin, trailer);
      if (i) {
        travelT += tt.distanceTo(trailer);
        travelB += rb.distanceTo(rear);
      }
      rb = rear;
      tt = trailer;
      let inner = anchor(trailer, beta, 0, -1.069),
        inside = anchor(rear, ang, 0, -1.069),
        ref = anchor(p, a, 0, -1.04);
      let innermost = inner.length() < inside.length() ? inner : inside;
      let deviation =
        innermost.x >= 0 && innermost.z >= 0 ? Math.max(0, radius - 1.04 - innermost.length()) : 0;
      if (deviation > diff) {
        diff = deviation;
        worst = i;
      }
      arr.push({
        p,
        ang,
        beta,
        rear,
        trailer,
        ref,
        inner,
        inside,
        steering: a - ang,
        travelT,
        travelB,
        deviation,
        innermost,
      });
    }
    c.route = arr;
    c.diff = diff;
    c.worst = worst;
  }
  let roadMesh = null,
    roadRad = 0;
  function disposeGroup(g) {
    g.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    g.parent?.remove(g);
  }
  function roadShape(radius) {
    if (roadRad === radius) return;
    if (roadMesh) disposeGroup(roadMesh);
    for (let car of trucks) {
      if (car.asphalt) car.base.remove(car.asphalt);
    }
    roadMesh = new rt();
    roadRad = radius;
    function band(inset, outset, hue, dy) {
      let pts = [],
        idx = [];
      for (let j = 0; j <= 110; j++) {
        let s = -41 + (((radius * pi) / 2 + 82) * j) / 110;
        for (let r of [inset, outset]) {
          let p = turnPath(s, radius, radius + r);
          p.y = groundY + dy;
          pts.push(p);
        }
        let k = j * 2;
        if (j) idx.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
      let g = gridSkin(roadMesh, hue, pts, idx);
      g.receiveShadow = true;
      g.castShadow = false;
    }
    band(-10, 4, 0x465562, -0.016);
    band(-11, -10, 0x889487, -0.021);
    band(4, 5, 0x889487, -0.021);
    for (let off of [-9.64, 3.57]) band(off, off + 0.124, 0xe9e6da, 0.005);
    for (let s = -38; s < (radius * pi) / 2 + 38; s += 3.3) {
      let p = turnPath(s, radius, radius - 3.1),
        o = panel(roadMesh, 0xe5bb62, p.x, groundY + 0.004, p.z, 1.84, 0.012, 0.106);
      o.rotation.y = (clamp(s / ((radius * pi) / 2)) * pi) / 2;
    }
    packParts(roadMesh);
    for (let car of trucks) {
      car.asphalt = roadMesh.clone();
      car.base.add(car.asphalt);
    }
  }
  return { anchor, computeRoute, roadShape };
}

// The stacked-trailer and container models share the same tractor, suspension,
// yard and road geometry. All caches belong to one mounted scene.
export function trailerRig(kit, root, val, { yardOnly = false } = {}) {
  const {
    L,
    alloy,
    cabShell,
    gridSkin,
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
  } = kit;
  const silver = 0xbac6cd,
    blue = 0x244676,
    red = 0xb61329,
    black = 0x141c29,
    gun = 0x394859;

  const { mr } = wheelAndDeck(kit);
  const steel = 0x334858,
    white = 0xe2e9eb,
    gold = 0xf89626;
  const { cos, sin, PI: pi } = Math,
    vec = (x, y, z) => new L(x, y, z);
  let map = null,
    sceneKey = '';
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
        o.material.map?.dispose();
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
          tire.userData.steer = steer;
          tire.userData.r = tire.children[0].scale.x;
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
    tractorTemplate = reuse(tractor);
    return tractor.clone();
  }
  // The tractor and trailer pivot around the hitch. Sample both inner
  // wheel paths and the two rear corners through 90 or 180 degrees.
  function route(c, R, ang) {
    let key = [R, ang, c.nodes[1].d, c.nodes[1].tail].join();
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
  function landscape(R, ang) {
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
  const wheel = reuse(wheelSet());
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
  function pose(c, mode, t) {
    let x = 0,
      a = 0;
    if (mode === 'road') {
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
  if (!yardOnly) {
    roads();
    makeSlope();
  }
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

  function updateRoad(mode, R, ang) {
    const road = mode === 'road';
    passway.visible = mode === 'bridge' || mode === 'gate';
    gradeWorld.visible = mode === 'slope';
    bridgeBody.visible = mode === 'bridge';
    bar.visible = post.visible = mode === 'gate';
    bar.position.y = bridgeBody.position.y = post.scale.y = val('clearance');
    if (road) landscape(R, ang);
    if (map) map.visible = road;
  }
  function wheelPaths(b, k, xy, tracks, sweep) {
    let out = '';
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

    return out;
  }
  return {
    add,
    sides,
    blue,
    red,
    silver,
    black,
    gun,
    bolt,
    steel,
    white,
    gold,
    reuse,
    release,
    link,
    box,
    axleSet,
    wheel,
    tractorUnit,
    cabHeight,
    route,
    pose,
    surfaceY,
    makeSlope,
    updateRoad,
    wheelPaths,
  };
}

// ISO boxes, chassis locks and hydraulic struts are common to the CX and RS scenes.
export function containerParts(kit, rig, four = false) {
  const { L, Pt, alloy, iron, led, nickel, ns, packParts, rod } = kit;
  const { add, axleSet, black, blue, bolt, box, gold, gun, link, red, sides, steel, wheel, white } = rig;
  const pi = Math.PI,
    L20 = 6.058,
    L45 = 13.716,
    crimson = 0xb83e27,
    teal = 0x127378,
    vec = (x, y, z) => new L(x, y, z);
  function lettering(g, s, w, h, x, y, z, side) {
    let el = document.createElement('canvas');
    el.width = 768;
    el.height = 128;
    let p = el.getContext('2d');
    p.fillStyle = '#ebf3f4';
    p.font = 'bold 101px Arial';
    p.textAlign = 'center';
    p.fillText(s, 384, 103, 745);
    let texture = new ns(el);
    texture.colorSpace = Pt;
    texture.repeat.set(1, 1);
    texture.needsUpdate = true;
    let part = box(g, white, x, y, z, w, h, 0.003);
    if (side < 0) part.rotation.y = pi;
    part.material = part.material.clone();
    part.material.map = texture;
    part.material.transparent = true;
    part.material.alphaTest = 0.25;
    part.material.needsUpdate = true;
  }
  function container(c, L, H, x, i) {
    let g = add(c.boxes),
      shell = add(g),
      rim = add(g),
      doors = [],
      goods = add(g),
      color = [0x1a5382, crimson, teal, 0x2557a0, 0x90432e, 0x187675][(c.id + i + (four ? c.i : 0)) % 6];
    for (let s of sides) {
      let z = s * 1.193;
      box(shell, color, 0, H / 2, z, L - 0.176, H - 0.164, 0.035);
      for (let X = -L / 2 + 0.31; X < L / 2 - 0.21; X += 0.278)
        box(shell, color, X, H / 2, z + s * 0.011, 0.133, H - 0.266, 0.056);
      for (let y of [0.083, H - 0.074]) box(rim, color, 0, y, z, L - 0.18, 0.146, 0.059);
      for (let a of sides) {
        let X = a * (L / 2 - 0.083);
        box(rim, color, X, H / 2, s * 1.15, 0.144, H - 0.16, 0.118);
        for (let y of [0.058, H - 0.058]) {
          box(rim, gun, X, y, s * 1.15, 0.177, 0.116, 0.151);
          box(rim, black, X, y, s * 1.228, 0.076, 0.054, 0.007);
          box(rim, black, X, y + 0.056, z - s * 0.047, 0.118, 0.012, 0.058);
        }
      }
    }
    box(shell, color, 0, H - 0.042, 0, L - 0.149, 0.081, 2.36);
    if (c.id === 4) {
      box(shell, color, -2.146, 0.052, 0, L - 4.44, 0.081, 2.36);
      for (let sign of sides) {
        box(shell, color, L / 2 - 2.22, 0.052, sign * 0.975, 4.296, 0.081, 0.402);
        box(shell, steel, L / 2 - 2.22, 0.123, sign * 0.763, 4.296, 0.212, 0.04);
      }
      box(shell, gun, L / 2 - 2.22, 0.222, 0, 4.296, 0.057, 1.51);
    } else box(shell, color, 0, 0.052, 0, L - 0.149, 0.081, 2.36);
    box(shell, color, L * 0.5 - 0.049, H / 2, 0, 0.066, H - 0.22, 2.23);
    for (let z = -1; z < 1; z += 0.227) box(shell, color, L / 2 - 0.035, H / 2, z, 0.061, H - 0.31, 0.121);
    for (let X = -L / 2 + 0.32; X < L / 2 - 0.21; X += 0.336)
      box(shell, color, X, H - 0.026, 0, 0.142, 0.036, 2.07);
    packParts(shell);
    packParts(rim);
    for (let sign of sides) {
      lettering(
        shell,
        L === L20
          ? '20  /  ' + (H > 2.7 ? 'HQ' : 'GP')
          : L === L45
            ? '45  /  HQ'
            : '40  /  ' + (H > 2.7 ? 'HQ' : 'GP'),
        L === L20 ? 2.61 : 3.95,
        L === L20 ? 0.48 : 0.71,
        0,
        H * 0.61,
        sign * 1.236,
        sign,
      );
      lettering(shell, 'INTERMODAL', L === L20 ? 1.87 : 2.51, 0.238, 0, H * 0.398, sign * 1.236, sign);
      box(shell, gold, -L * 0.5 + 0.37, H - 0.365, sign * 1.239, 0.192, 0.203, 0.011);
      for (let j = 0; j < 4; j++)
        box(shell, white, L * 0.5 - 0.58, H - 0.28 - 0.074 * j, sign * 1.238, 0.52 - j * 0.067, 0.032, 0.011);
    }
    for (let s of sides) {
      let door = add(g);
      door.position.set(-L / 2, 0, s * 1.1);
      doors.push({ door, s });
      box(door, black, 0, H / 2, -s * 0.55, 0.074, H - 0.136, 1.096);
      box(door, color, -0.023, H / 2, -s * 0.55, 0.086, H - 0.195, 1.037);
      for (let j = 0; j < 5; j++)
        box(door, color, -0.067, 0.416 + (j * (H - 0.78)) / 4, -s * 0.55, 0.038, 0.211, 0.924);
      for (let z of [0.241, 0.831]) {
        rod(door, alloy, -0.104, H / 2, -s * z, 0.023, H - 0.115, 'y');
        for (let y of [0.147, 0.72, H - 0.51, H - 0.151])
          box(door, nickel, -0.11, y, -s * z, 0.058, 0.051, 0.09);
        box(door, alloy, -0.136, 0.86, -s * (z - 0.119), 0.024, 0.039, 0.271);
      }
      for (let y of [0.27, 0.97, H - 0.97, H - 0.27]) {
        box(door, iron, -0.12, y, 0, 0.043, 0.085, 0.322);
        rod(door, nickel, -0.137, y, 0, 0.041, 0.147, 'y');
      }
      if (s === 1) box(door, gold, -0.141, 1.72, -0.471, 0.034, 0.202, 0.29);
      packParts(door);
    }
    for (let j = 0; j < Math.floor((L - 0.28) / 1.16); j++)
      for (let s of sides) {
        let X = L / 2 - 0.74 - j * 1.16;
        box(goods, 0xb98454, X, 0.182, s * 0.558, 1.102, 0.117, 1.022);
        for (let y of [0.65, 1.472]) {
          box(goods, 0xd7af78, X, y, s * 0.558, 1.071, 0.805, 0.994);
          box(goods, 0x8c633b, X, y, s * 0.558, 0.063, 0.816, 1.001);
          box(goods, white, X + 0.274, y, s * 1.059, 0.25, 0.127, 0.006);
        }
      }
    packParts(goods);
    return {
      g,
      shell,
      rim,
      goods,
      doors,
      x,
      L,
      H,
      i,
      tare: L === L20 ? (H > 2.7 ? 2.35 : 2.22) : L === L45 ? 4.8 : H > 2.7 ? 3.89 : 3.73,
    };
  }
  function cross(c, x, live) {
    let h = add(c.chassis);
    h.position.set(x, c.floor, 0);
    box(h, blue, 0, -0.12, 0, 0.189, 0.204, 2.496);
    for (let s of sides) {
      let z = s * 1.129;
      box(h, gun, 0, -0.071, z, 0.24, 0.138, 0.234);
      box(h, white, 0, -0.137, s * 1.259, 0.154, 0.066, 0.022);
      link(h, nickel, [0, -0.34, s * 0.585], [0, -0.156, s * 0.994], 0.049);
      let stem = add(h);
      stem.position.z = z;
      rod(stem, alloy, 0, -0.08, 0, 0.036, 0.352, 'y');
      box(stem, gold, 0, 0.085, 0, 0.122, 0.061, 0.055);
      box(stem, gold, 0, -0.254, 0.123 * s, 0.036, 0.029, 0.276);
      rod(stem, red, 0, -0.273, s * 0.251, 0.025, 0.092, 'y');
      c.locks.push({ stem, live, x, s });
    }
  }
  function frame(c) {
    let g = c.chassis,
      f = c.floor,
      end = -c.rear,
      n = c.axN;
    c.rails = [];
    c.wheels = [];
    c.locks = [];
    for (let s of sides) {
      let z = 0.55 * s,
        beam = add(g);
      c.rails.push(beam);
      let H = c.id === 4 ? 0.216 : 0.341;
      box(beam, blue, 0, f - H * 0.5 - 0.035, z, 1, H, 0.101);
      for (let y of [f - 0.048, f - H - 0.035]) box(beam, steel, 0, y, z, 1, 0.049, 0.188);
      if (c.id === 3) {
        box(g, blue, end + 2.46, f - 0.239, z, 5.05, 0.358, 0.245);
        for (let i = 0; i < 10; i++) {
          let x = end + 0.25 + i * 0.48;
          rod(g, nickel, x, f - 0.227, z + s * 0.13, 0.042, 0.037);
          bolt(g, x, f - 0.227, z + s * 0.151);
        }
        box(g, gold, end + 4.879, f - 0.23, z, 0.166, 0.401, 0.279);
      }
      if (c.id === 4) {
        link(g, blue, [c.wb - 3.1, f - 0.121, z], [c.wb - 2.14, f + 0.078, z], 0.134);
        box(g, blue, c.wb - 1.02, f + 0.069, z, 2.24, 0.147, 0.17);
      }
      let leg = add(g);
      c.rails.push(leg);
      leg.position.x = c.wb - (c.id === 0 ? 0.52 : 1.1);
      box(leg, gun, 0, f - 0.426, s * 0.842, 0.178, 0.533, 0.184);
      box(leg, alloy, 0, f - 0.764, s * 0.842, 0.13, 0.169, 0.144);
      box(leg, black, 0, f - 0.854, s * 0.842, 0.307, 0.057, 0.245);
      link(leg, iron, [0, f - 0.561, s * 0.837], [-0.78, f - 0.165, s * 0.545], 0.036);
      for (let i = 0; i < n; i++) {
        let x = (i - (n - 1) / 2) * 1.255;
        box(g, black, x - 0.566, 0.444, s * 0.952, 0.042, 0.564, 0.561);
        box(g, gun, x, 0.881, s * 0.967, 1.129, 0.043, 0.607);
        box(g, white, x, 0.839, s * 1.269, 0.902, 0.055, 0.018);
      }
      for (let j = 0; j < 3; j++)
        box(g, [red, gold, led][j], end - 0.153, 0.62, s * (1.07 - j * 0.17), 0.065, 0.111, 0.154);
    }
    for (let i = 0; i < n; i++) {
      let x = (i - (n - 1) / 2) * 1.255,
        r = c.id === 4 ? 0.872 : 1;
      axleSet(g, x, r);
      let w = wheel.clone();
      w.position.set(x, 0.423 * r, 0);
      w.scale.set(r, r, 1);
      g.add(w);
      c.wheels.push(w);
    }
    for (let x = end + 0.39; x < 2.73; x += 1.11) box(g, iron, x, f - 0.202, 0, 0.137, 0.172, 1.136);
    box(g, iron, end - 0.072, 0.601, 0, 0.136, 0.175, 2.417);
    box(g, led, end - 0.152, 0.597, 0, 0.018, 0.145, 0.433);
    c.pinplate = add(g);
    box(c.pinplate, iron, 0, 1.137, 0, 1.25, 0.128, 1.37);
    rod(c.pinplate, nickel, 0, 1.045, 0, 0.087, 0.276, 'y');
    let X = c.center,
      A = c.L / 2 - 0.102;
    if (c.id === 5)
      for (let a of sides)
        for (let s of sides) box(g, iron, X + a * (c.L / 2 + 0.165), 1.269, s * 0.563, 0.971, 0.241, 0.174);
    if (c.id === 3)
      for (let s of sides)
        for (let j = 0; j < 3; j++)
          box(
            c.rails[s === -1 ? 0 : 2],
            gold,
            -0.47 + 0.022 * j,
            -0.005 + f - 0.223,
            0.672 * s,
            0.011,
            0.135,
            0.019,
          );
    let slots = c.units.flatMap((b) => [b.x + b.L / 2 - 0.102, b.x - b.L / 2 + 0.102]);
    for (let a of slots) cross(c, a, true);
    if (c.id === 2)
      for (let a of [-A, A, -0.14, 0.14, -2.927, 2.927])
        if (!slots.some((x) => Math.abs(x - X - a) < 0.02)) cross(c, X + a, false);
  }
  function strut(g, color, w, round = false) {
    let group = add(g);
    if (round) rod(group, color, 0, 0.5, 0, w, 1, 'y');
    else box(group, color, 0, 0.5, 0, w, 1, w * 0.85);
    return (a, b) => {
      let v = b.clone().sub(a);
      group.position.copy(a);
      group.scale.y = v.length();
      group.quaternion.setFromUnitVectors(vec(0, 1, 0), v.normalize());
    };
  }
  return { container, frame, strut };
}
