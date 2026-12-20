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
      p.bezierCurveTo(x + 55, y + rng() * 6 - 3, x + 132, y - rng() * 4, x + 240 * rng() + 150, y + rng() * 4 - 2);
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
      linkBar(under, 0xce7026, [x + 0.025, h + 0.049, b - s * 0.122], [x + 0.231, -1.231, b - s * 0.122], 0.04);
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
