// Reach stackers, container handling and intermodal transfers from RS01–RS10.
export function mount(canvas, { engine: kit, chassis: parts, software, still, selectView }) {
  const { Be, L, _u, alloy, gu, iron, lacquer, led, nickel, packParts, panel, rod, rt, seal, turning, tyre } =
    kit;
  const host = canvas.closest('.vr-studio');
  const TYPE = Number(host.dataset.reach) - 1;
  const $ = (id) => document.getElementById('rs-' + id),
    svg = host.querySelector('#tel-scale');
  const engine = _u(canvas, { frustumSize: 8, pixelRatioCap: software ? 1 : 1.45, software, still }),
    { scene, root, camera, renderer, controls } = engine;
  let invalidate = () => {};
  function txt(id, value) {
    const node = $(id);
    if (node.textContent !== String(value)) node.textContent = value;
  }
  function pressed(node, on) {
    if (node.getAttribute('aria-pressed') !== String(on)) node.setAttribute('aria-pressed', String(on));
  }
  const compare = TYPE === 6,
    pi = Math.PI,
    vec = (x, y, z) => new L(x, y, z),
    clamp = (x) => Math.max(0, Math.min(1, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    val = (id) => +$(id).value,
    fmt = (n) => n.toFixed(2) + ' m',
    world = (g, x = 0, y = 0, z = 0) => vec(x, y, z).applyMatrix4(g.matrixWorld);

  const rig = parts.trailerRig(kit, root, val, { yardOnly: true });
  const { add, black, bolt, box, gold, gun, link, red, release, sides, steel, tractorUnit, white } = rig;
  const { container, frame, strut } = parts.containerParts(kit, rig);
  const L20 = 6.058,
    L40 = 12.192,
    glassTint = 0x233845,
    teal = 0x127378,
    cos = Math.cos,
    sin = Math.sin;
  const fleet = [],
    active = () => fleet[selected];
  let selected = 0,
    single = !compare,
    view = '整机',
    dir = 0,
    t = 0,
    fitKey = '',
    oldTarget = null,
    ghost = false,
    showCG = false,
    heave = false;
  const click = (k, f) => ($(k).onclick = f);
  const names = ['标准重箱', '轻型空箱', '铁路专用', '长轴距重型', '纯电动', '多功能'];
  // Wheelbase (m), illustrative machine mass (t), paint, and example loads at 3, 5, 8 m (t).
  const conf = [
      [6.4, 70, 0xef9924, [45, 31, 16]],
      [5, 39, 0x129299, [10, 7, 4]],
      [7.5, 82, 0xc63726, [45, 41, 31]],
      [8, 91, 0x255697, [45, 43, 37]],
      [6.5, 76, 0x118370, [45, 31, 16]],
      [7.25, 80, 0xe87f24, [45, 37, 22]],
    ],
    dark = 0x182631,
    cream = 0xe6ede9,
    bk = 0x243340,
    orange = 0xff7526,
    cl = (a, b, x) => smooth((x - a) / (b - a)),
    mix = (x, y, q) => x + (y - x) * q;
  let job = 'manual',
    routeId = 1,
    kind = 1,
    boxLen = L40,
    H = 2.591,
    level = 3,
    lever = 1,
    jacks = false,
    claws = false,
    narrow = false,
    env,
    carrierA,
    carrierB,
    rowA,
    rowB,
    lastDir = 1;
  function body(g, col, x, y, z, w, h, d, r = 0.06) {
    return panel(g, col, x, y, z, w, h, d, r);
  }
  function tyreUnit() {
    let g = new rt();
    turning(
      g,
      tyre,
      [
        [0.43, -0.26],
        [0.84, -0.26],
        [0.9, -0.202],
        [0.9, 0.202],
        [0.84, 0.26],
        [0.43, 0.26],
        [0.43, -0.26],
      ],
      0,
      2 * pi,
      52,
    );
    for (let i = 0; i < 42; i++) {
      let a = (i * pi) / 21;
      for (let s of sides) {
        let h = box(g, 0x242a2f, 0.891 * cos(a), 0.891 * sin(a), s * 0.105, 0.047, 0.091, 0.221);
        h.rotation.order = 'ZXY';
        h.rotation.z = a;
        h.rotation.x = s * 0.24;
      }
    }
    rod(g, gun, 0, 0, 0, 0.544, 0.55, 'z', 44);
    rod(g, nickel, 0, 0, 0.265, 0.491, 0.067, 'z', 44);
    rod(g, steel, 0, 0, 0.31, 0.408, 0.049, 'z', 44);
    rod(g, black, 0, 0, 0.361, 0.256, 0.094);
    rod(g, alloy, 0, 0, 0.415, 0.16, 0.037);
    for (let i = 0; i < 12; i++) {
      let a = (i * pi) / 6;
      rod(g, nickel, 0.322 * cos(a), 0.322 * sin(a), 0.36, 0.035, 0.079, 'z', 6);
      rod(g, seal, 0.445 * cos(a), 0.445 * sin(a), 0.299, 0.029, 0.014);
    }
    packParts(g);
    return g;
  }
  let bigWheel = tyreUnit();
  function make(id, i) {
    let [wb, m, col, series] = conf[id],
      base = add(),
      machine = add(base),
      rig = add(machine),
      cab = add(machine),
      motor = add(machine),
      wheels = [],
      pumps = [],
      legs = [],
      pins = [],
      slides = [],
      hooks = [],
      tyres = add(machine),
      pivot = vec(-wb + 0.21, 3.77, 0);
    let c = {
      id,
      i,
      wb,
      m,
      col,
      series,
      base,
      machine,
      rig,
      cab,
      motor,
      wheels,
      pumps,
      legs,
      pins,
      slides,
      hooks,
      tyres,
      pivot,
      boxes: add(base),
    };
    let ground = gu({ y: 0, radius: 8.55 });
    base.add(ground);
    ground.position.x = -0.55;
    ground.traverse((o) => {
      if (o.name === 'baseMount_ring') o.visible = false;
    });
    ground.userData.contactMaterial.uniforms.uOpacity.value = 0.34;
    c.ground = ground;
    body(rig, bk, -wb / 2, 1.167, 0, wb + 1.55, 1.09, 2.47, 0.17);
    body(rig, col, -wb / 2, 1.842, 0, wb + 1.398, 0.52, 2.881, 0.13);
    body(rig, col, -wb - 0.797, 1.739, 0, 1.484, 2.145, 3.54, 0.33);
    body(rig, gun, -wb - 1.145, 2.729, 0, 0.716, 0.365, 3.128, 0.12);
    for (let x of [0, -wb]) {
      rod(tyres, iron, x, 0.916, 0, 0.273, 3.34);
      for (let s of sides) {
        let hub = add(tyres);
        hub.position.set(x, 0.916, s * 1.497);
        for (let d of x ? [0] : [-0.298, 0.298]) {
          let w = bigWheel.clone();
          w.position.z = d;
          w.rotation.y = s < 0 ? pi : 0;
          hub.add(w);
        }
        wheels.push({ hub, rear: x !== 0, s });
        let arch = turning(
          rig,
          col,
          [
            [0.969, -0.32],
            [1.043, -0.32],
            [1.043, 0.32],
            [0.969, 0.32],
            [0.969, -0.32],
          ],
          0.16,
          pi - 0.32,
          33,
        );
        arch.position.set(x, 0.916, s * 1.568);
        arch.scale.z = x ? 1.19 : 2.088;
        link(rig, iron, [x - 0.52, 1.28, s * 1.04], [x + 0.44, 1.151, s * 1.04], 0.084);
      }
    }
    for (let s of sides) {
      body(rig, gun, -wb + 0.41, 2.77, s * 0.75, 0.823, 1.97, 0.329, 0.12);
      link(rig, col, [-wb + 0.17, 3.68, s * 0.74], [-wb + 1.917, 1.997, s * 0.74], 0.221);
      rod(rig, iron, -wb + 0.21, 3.77, s * 0.75, 0.327, 0.62);
      rod(rig, nickel, -wb + 0.21, 3.77, s * 1.099, 0.194, 0.093, 'z', 12);
      for (let j = 0; j < 8; j++)
        bolt(rig, -wb + 0.21 + 0.151 * cos((j * pi) / 4), 3.77 + 0.151 * sin((j * pi) / 4), s * 1.159, 0.026);
      box(rig, iron, -wb / 2, 2.119, s * 1.403, wb - 0.92, 0.126, 0.123);
      for (let j = 0; j < 4; j++) {
        box(rig, black, -2.01, 0.623 + 0.318 * j, s * 1.592, 0.924, 0.092, 0.368);
        for (let k = 0; k < 8; k++)
          box(rig, alloy, -2.382 + 0.107 * k, 0.679 + 0.318 * j, s * 1.599, 0.042, 0.02, 0.313);
      }
      for (let j of [-2.48, -1.546]) {
        rod(rig, alloy, j, 1.334, s * 1.768, 0.031, 1.677, 'y');
        link(rig, gun, [j, 1.94, s * 1.744], [j - 0.236, 2.628, s * 1.583], 0.04);
      }
      box(rig, red, -wb - 1.53, 1.711, s * 1.229, 0.052, 0.171, 0.411);
      box(rig, led, 0.717, 1.893, s * 1.313, 0.046, 0.089, 0.191);
      for (let j = 0; j < 6; j++)
        box(
          rig,
          j % 2 ? black : gold,
          -wb - 1.538,
          1.019,
          s * (0.205 + j * 0.212),
          0.054,
          0.214,
          0.126,
        ).rotation.x = 0.49;
      let leg = add(machine);
      leg.position.set(0.638, 0, s * 1.462);
      box(leg, bk, 0, 1.463, 0, 0.412, 0.92, 0.383);
      rod(leg, col, 0, 1.291, 0, 0.152, 0.937, 'y');
      let piston = add(leg);
      rod(piston, nickel, 0, 0.528, 0, 0.096, 0.946, 'y');
      box(piston, black, 0, 0.082, 0, 0.559, 0.156, 0.501);
      legs.push(piston);
      leg.visible = [2, 3, 5].includes(id);
      let cyl = strut(machine, col, 0.154, true),
        chromeRod = strut(machine, nickel, 0.102, true),
        hose = strut(machine, black, 0.024, true),
        baseP = vec(-1.106, 1.736, s * 0.996);
      rod(rig, gun, baseP.x, baseP.y, baseP.z, 0.263, 0.445);
      pumps.push((a, e) => {
        let p = pivot.clone().add(vec(3.59 * cos(a), 3.59 * sin(a), s * 0.669));
        p.y += e;
        let q = baseP.clone().lerp(p, 0.624);
        cyl(baseP, q);
        chromeRod(q, p);
        hose(baseP.clone().add(vec(0, 0, s * 0.195)), q.clone().add(vec(0, 0, s * 0.195)));
      });
    }
    body(motor, col, 0, 0, 0, 1.71, 0.922, 2.484, 0.138);
    motor.position.set(-wb + 1.976, 2.507, 0);
    for (let s of sides) {
      box(motor, black, 0, 0.023, s * 1.243, 1.343, 0.582, 0.052);
      for (let i = -4; i <= 4; i++)
        box(motor, id === 4 ? teal : steel, 0, i * 0.061, s * 1.279, 1.291, 0.029, 0.039);
      if (id === 4)
        for (let k = 0; k < 4; k++)
          body(motor, 0x3faeab, (k - 1.5) * 0.37, 0.493, s * 0.66, 0.32, 0.144, 0.945, 0.025);
    }
    if (id !== 4) {
      rod(motor, iron, -0.365, 0.812, -1.039, 0.112, 1.377, 'y');
      rod(motor, alloy, -0.365, 1.522, -1.039, 0.087, 0.291, 'y');
    } else {
      link(motor, orange, [-0.711, 0.55, 1.101], [0.711, 0.55, 1.101], 0.053);
      box(motor, led, 0, 0.11, 1.299, 0.491, 0.156, 0.018);
    }
    cab.position.set(-2.879, 2.101, 1.137);
    body(cab, gun, 0, 0.078, 0, 1.971, 0.343, 1.496, 0.102);
    let glass = body(cab, glassTint, 0, 1.091, 0, 1.801, 1.864, 1.381, 0.097);
    glass.material.transparent = true;
    glass.material.opacity = 0.55;
    glass.material.depthWrite = false;
    for (let s of sides) {
      for (let f of sides) box(cab, black, s * 0.853, 1.027, f * 0.641, 0.093, 1.904, 0.098);
      box(cab, bk, 0.081, 0.662, s * 0.695, 1.793, 0.081, 0.05);
      box(cab, bk, -0.203, 1.061, s * 0.697, 0.058, 1.727, 0.045);
      box(cab, nickel, 0.421, 0.844, s * 0.726, 0.231, 0.037, 0.029);
      link(cab, iron, [0.715, 1.636, s * 0.678], [0.932, 1.734, s * 0.999], 0.028);
      body(cab, gun, 0.924, 1.627, s * 0.992, 0.132, 0.362, 0.144, 0.051);
      rod(cab, led, 0.96, 2.082, s * 0.494, 0.086, 0.076, 'x');
    }
    body(cab, cream, 0, 2.041, 0, 1.975, 0.15, 1.569, 0.066);
    rod(cab, gold, -0.621, 2.22, 0.542, 0.088, 0.221, 'y');
    body(cab, black, -0.427, 0.909, 0, 0.196, 0.781, 0.588, 0.08);
    body(cab, gun, -0.188, 0.598, 0, 0.614, 0.198, 0.594, 0.065);
    rod(cab, black, 0.486, 0.677, 0, 0.047, 0.729, 'y');
    rod(cab, iron, 0.481, 1.035, 0, 0.207, 0.041, 'y');
    box(cab, teal, 0.617, 1.142, 0.381, 0.092, 0.245, 0.311);
    let boom = add(machine),
      outer = add(boom),
      arm = add(boom),
      tip = add(boom);
    Object.assign(c, { boom, arm, tip });
    body(outer, col, 3.101, 0, 0, 6.284, 0.903, 1.115, 0.095);
    for (let s of sides) {
      box(outer, steel, 3.161, -0.08, s * 0.564, 4.906, 0.129, 0.031);
      for (let j = 0; j < 4; j++) rod(outer, iron, 3.321, 0.188 + j * 0.052, s * 0.594, 0.019, 5.441, 'x');
      for (let x of [0.269, 5.923, 6.146]) box(outer, bk, x, 0, s * 0.579, 0.113, 0.981, 0.082);
      for (let k = 0; k < 3; k++)
        box(outer, white, 5.104 + k * 0.229, 0, s * 0.597, 0.115, 0.493, 0.028).rotation.z = -0.27;
      rod(outer, nickel, 3.59, 0, s * 0.653, 0.162, 0.287);
    }
    box(arm, gun, 0, 0, 0, 1, 0.723, 0.912);
    box(tip, steel, 0, 0, 0, 1, 0.567, 0.692);
    let pendant = add(machine),
      rotor = add(pendant),
      head = add(rotor);
    Object.assign(c, { pendant, rotor, head });
    rod(pendant, iron, 0, -0.221, 0, 0.219, 0.591, 'y');
    rod(pendant, col, 0, 0, 0, 0.277, 0.93);
    rod(pendant, alloy, 0, 0, 0, 0.164, 1.031);
    for (let j = 0; j < 4; j++)
      rod(rotor, j % 2 ? nickel : iron, 0, -0.47 - j * 0.074, 0, 0.631 - j * 0.029, 0.081, 'y', 48);
    for (let i = 0; i < 18; i++)
      rod(rotor, alloy, 0.55 * cos((i * pi) / 9), -0.667, 0.55 * sin((i * pi) / 9), 0.025, 0.092, 'y', 6);
    box(head, dark, 0, -0.776, 0, 5.671, 0.342, 1.16);
    for (let s of sides) {
      let slide = add(head),
        beam = add(head);
      box(beam, gold, 0, -0.951, s * 0.332, 1, 0.305, 0.449);
      slides.push({ slide, beam, s });
      box(slide, gold, 0, -1.104, 0, 0.35, 0.284, 2.428);
      for (let f of sides) {
        let pin = add(slide);
        pin.position.set(0, -1.277, f * 1.13);
        rod(pin, nickel, 0, 0, 0, 0.04, 0.21, 'y');
        box(pin, red, 0, -0.089, 0, 0.134, 0.064, 0.062);
        box(pin, red, 0, 0.111, 0.129, 0.033, 0.029, 0.259);
        pins.push(pin);
        box(slide, gun, 0, -1.108, f * 1.13, 0.384, 0.245, 0.219);
        box(slide, led, 0, -0.914, f * 0.917, 0.16, 0.107, 0.097);
        if (id === 5) {
          let hook = add(slide);
          hook.position.set(0, -1.081, f * 1.18);
          box(hook, col, 0, -1.485, 0, 0.209, 3.057, 0.178);
          box(hook, gun, 0, -3, -f * 0.192, 0.316, 0.15, 0.472);
          hooks.push({ hook, f });
        }
      }
    }
    for (let b of [rig, outer, motor, tyres]) packParts(b);
    if (id === 1) {
      rig.scale.z = 0.925;
      outer.scale.z = 0.86;
    }
    if (id === 4) {
      for (let k = 0; k < 5; k++)
        box(rig, 0x1d5964, -wb + 1.644 + k * 0.301, 1.64, 1.493, 0.242, 0.684, 0.127);
      link(rig, orange, [-wb + 1.44, 1.921, 1.581], [-wb + 3.02, 1.921, 1.581], 0.034);
    }
    if (id === 3) {
      for (let s of sides) box(rig, gun, -wb - 1.272, 1.292, s * 0.733, 0.901, 0.664, 1.471);
    }
    if (id === 2) {
      for (let s of sides) box(rig, white, -wb * 0.57, 1.809, s * 1.46, 2.042, 0.136, 0.045);
    }
    return c;
  }
  function makeBox(parent, color = 0) {
    let b = container({ id: color, i: 0, boxes: parent }, boxLen, H, 0, 0);
    b.g.rotation.y = pi / 2;
    return b;
  }
  function roadUnit(row, shade) {
    let c = {
      id: 2,
      axN: 3,
      wb: 8.512,
      center: 3.466,
      rear: 2.63,
      L: L40,
      floor: 1.34,
      units: [{ x: 3.466, L: boxLen }],
    };
    let truck = tractorUnit();
    truck.position.x += c.wb - 0.967 - c.center;
    truck.position.y += 0.445;
    row.add(truck);
    if (shade)
      truck.children[0].traverse((o) => {
        if (o.isMesh && o.material.color.getHex() === lacquer) {
          o.material = o.material.clone();
          o.userData.own = true;
          o.material.color.set(0x235c96);
        }
      });
    c.truck = truck;
    c.chassis = add(row);
    c.chassis.position.x = -c.center;
    frame(c);
    for (let j = 0; j < c.rails.length; j += 2) {
      c.rails[j].scale.x = c.L + 0.12;
      c.rails[j].position.x = c.center;
    }
    c.pinplate.position.x = c.wb;
    for (let l of c.locks) if (!l.live) l.stem.position.y = -0.14;
    return c;
  }
  function railUnit(row, gauge) {
    let g = add(env);
    g.position.x = row.position.x;
    g.rotation.y = pi / 2;
    for (let i = -41; i <= 41; i++) box(g, 0x806e59, i * 0.83, 0.049, 0, 0.233, 0.092, 2.63);
    for (let s of sides) {
      for (let [y, h, w] of [
        [0.108, 0.033, 0.147],
        [0.185, 0.143, 0.044],
        [0.273, 0.055, 0.072],
      ])
        box(g, y > 0.26 ? alloy : iron, 0, y, (s * (gauge + 0.072)) / 2, 69, h, w);
      box(row, 0x89342a, 0, 1.116, s * 1.132, 14.71, 0.267, 0.16);
      for (let k = -12; k <= 12; k++) box(row, 0xd07739, k * 0.56, 1.119, s * 1.223, 0.081, 0.291, 0.037);
      for (let a of sides) {
        for (let x of [a * 4.43, a * 6.06]) {
          rod(row, iron, x, 0.692, (s * gauge) / 2, 0.397, 0.17, 'z', 36);
          rod(row, alloy, x, 0.692, s * (gauge / 2 + 0.077), 0.266, 0.059);
          rod(row, black, x, 0.692, 0, 0.109, 1.659);
          rod(row, iron, x, 0.692, s * 0.961, 0.171, 0.168);
        }
        box(row, gun, a * 5.24, 0.764, s * 0.962, 2.017, 0.24, 0.167);
        for (let j = 0; j < 6; j++)
          rod(row, nickel, a * 5.24, 0.598 + j * 0.049, s * 0.993, 0.14, 0.023, 'y');
      }
    }
    box(row, 0xb55937, 0, 1.263, 0, 14.79, 0.098, 2.504);
    for (let i = -18; i <= 18; i++) box(row, 0x843728, i * 0.396, 1.312, 0, 0.021, 0.012, 2.45);
    for (let s of sides)
      for (let z of sides) box(row, gold, s * (boxLen / 2 - 0.093), 1.331, z * 1.13, 0.164, 0.036, 0.149);
    packParts(g);
    packParts(row);
  }
  let envKey = '';
  function refresh() {
    const key = [job, routeId, kind, level].join();
    if (key === envKey) return;
    envKey = key;

    if (env) release(env);
    env = add();
    for (let a of fleet) {
      if (a.cargo?.L !== boxLen || a.cargo?.H !== H) {
        if (a.cargo) release(a.cargo.g);
        a.cargo = makeBox(a.base, (a.id + 1) % 6);
        a.cargo.goods.visible = false;
      }
      a.ground.visible = job === 'manual';
    }
    if (job === 'manual') return;
    box(env, 0x77848c, 1, -0.113, 0, 36, 0.204, 66);
    for (let z = -30; z <= 30; z += 3.4)
      for (let x of [-10, 1.54, 5.49, 9.87]) box(env, white, x, 0.003, z, 0.093, 0.009, 1.81);
    if (job === 'stack') {
      for (let i = 0; i < level - 1; i++) {
        let b = makeBox(env, (i + 2) % 6);
        b.goods.visible = false;
        b.g.position.set(6.44, H * i, 0);
      }
      return;
    }
    rowA = add(env);
    rowB = add(env);
    rowA.rotation.y = rowB.rotation.y = pi / 2;
    rowA.position.x = 3.42;
    rowB.position.x = 7.64;
    carrierA = carrierB = null;
    if (routeId === 2) railUnit(rowA, 1.435);
    else carrierA = roadUnit(rowA, false);
    if (routeId) railUnit(rowB, routeId === 2 ? 1.52 : 1.435);
    else carrierB = roadUnit(rowB, true);
    for (let x of [-12, 12]) {
      for (let z of [-21, 21]) {
        let tower = add(env);
        tower.position.set(x, 0, z);
        rod(tower, gun, 0, 4.3, 0, 0.096, 8.6, 'y');
        for (let i = -1; i <= 1; i++) {
          box(tower, iron, 0, 8.62, i * 0.71, 0.179, 0.547, 0.622);
          box(tower, white, x > 0 ? -0.102 : 0.102, 8.62, i * 0.71, 0.046, 0.429, 0.568);
        }
      }
    }
    for (let i = 0; i < 3; i++) {
      let b = makeBox(env, i);
      b.g.position.set(14.36, H * i, -14.8);
      b.goods.visible = false;
    }
  }
  const phases = ['进场', '对位', '锁箱', '起升', '移箱', '落位', '解锁', '驶离'],
    cuts = [0, 0.14, 0.24, 0.31, 0.44, 0.62, 0.75, 0.83, 1];
  function sequence(c) {
    let dock = job === 'port',
      A = dock ? 3.42 : 3.05,
      B = dock ? 7.64 : 6.44,
      from = dock ? (routeId === 2 ? 1.35 : 1.34) : 0,
      to = dock ? (routeId ? 1.35 : 1.34) : H * (level - 1),
      height = Math.max(from, to) + 1.49;
    let approach = cl(0.01, 0.14, t),
      down = cl(0.14, 0.24, t),
      lock = cl(0.24, 0.309, t) - cl(0.75, 0.825, t),
      raise = cl(0.31, 0.44, t),
      move = cl(0.44, 0.62, t),
      lower = cl(0.62, 0.75, t),
      leave = cl(0.83, 0.91, t),
      go = cl(0.91, 1, t);
    let drive = (dock ? 1.08 : 0.81) * move * (1 - leave) - 1.19 * (1 - approach + go);
    let boxX = mix(A, B, move),
      boxY = from + (height - from) * raise + (to - height) * lower,
      boxZ = 0;
    let dest = 0,
      source = 0;
    if (dock) {
      source = 19 * (1 - approach) - 21 * cl(0.835, 1, t);
      dest = 19 * (1 - cl(0, 0.175, t)) - 21 * go;
      rowA.position.z = source;
      rowB.position.z = dest;
      for (let [carrier, z] of [
        [carrierA, source],
        [carrierB, dest],
      ])
        if (carrier) {
          for (let w of carrier.wheels) w.rotation.z = z / 0.423;
          for (let child of carrier.truck.children)
            if (child.userData.r) child.rotation.z = z / child.userData.r;
        }
      boxZ = t < 0.3 ? source : dest;
      for (let r of [carrierA, carrierB])
        if (r)
          for (let o of r.locks)
            if (o.live)
              o.stem.rotation.y = (pi / 2) * (r === carrierA ? 1 - cl(0.16, 0.225, t) : cl(0.76, 0.828, t));
    }
    let y = boxY + H + 1.25 + 1.25 * (1 - down + leave);
    let x = boxX - 1.18 * (1 - approach) - 2.37 * leave;
    let run = x - drive - c.pivot.x,
      dy = y - c.pivot.y;
    return {
      drive,
      run,
      dy,
      lock,
      boxX,
      boxY,
      boxZ,
      side: 0,
      yaw: 0,
      loaded: t >= 0.31 && t < 0.75,
      leg: cl(0.177, 0.24, t) - cl(0.41, 0.44, t) + cl(0.62, 0.66, t) - cl(0.83, 0.91, t),
      steer: 0,
    };
  }
  function position(c) {
    let automatic = job !== 'manual',
      m = c.machine,
      e = heave ? 1 : 0;
    let a = (val('angle') * pi) / 180,
      len = val('length'),
      yaw = (val('spin') * pi) / 180,
      side = val('offset'),
      p = automatic
        ? sequence(c)
        : {
            drive: 0,
            run: cos(a) * len,
            dy: sin(a) * len,
            side,
            yaw,
            lock: lever,
            leg: +jacks,
            loaded: !!lever && !narrow,
          };
    let minX = Math.abs(cos(p.yaw)) * 1.219 + (Math.abs(sin(p.yaw)) * boxLen) / 2 + 1.23;
    if (!automatic) {
      p.dy = Math.max(p.dy, H + 1.25 - c.pivot.y + 0.04);
      p.run = Math.max(p.run, minX - c.pivot.x);
      p.boxX = p.run + c.pivot.x + side * sin(yaw);
      p.boxY = p.loaded ? c.pivot.y + p.dy - 1.25 - H : 0;
      p.boxZ = side * cos(yaw);
    }
    a = Math.atan2(p.dy, p.run);
    len = Math.hypot(p.dy, p.run);
    m.position.x = p.drive;
    let r = p.run + c.pivot.x,
      y = c.pivot.y + p.dy;
    c.boom.position.copy(c.pivot);
    c.boom.position.y += e * 2.19;
    c.boom.rotation.z = a;
    let l = (len - 5.91) * 0.62;
    c.arm.scale.x = l + 0.31;
    c.arm.position.x = 6 + l * 0.5;
    c.tip.scale.x = len - 5.91 - l + 0.211;
    c.tip.position.x = (len + 5.91 + l) / 2;
    c.motor.position.y = 2.507 + e * 1.48;
    c.motor.position.z = -e * 3.21;
    c.cab.position.set(-2.879 + val('cab'), 2.101 + 1.077 * e, 1.137 + e * 2.417);
    c.tyres.position.y = -0.83 * e;
    for (let { hub, rear, s } of c.wheels) {
      hub.position.z = (1.497 + e * 0.93) * s;
      hub.rotation.y = rear && !automatic ? (val('steer') * pi) / 180 : 0;
      for (let w of hub.children) w.rotation.z = (-p.drive / 0.915) * s;
    }
    for (let fn of c.pumps) fn(a, e * 2.19);
    for (let piston of c.legs) piston.position.y = 0.681 * (1 - p.leg);
    c.pendant.position.set(r, y + 0.823 * e, 0);
    c.rotor.rotation.y = pi / 2 + p.yaw;
    c.head.position.x = -p.side;
    let span = (narrow && !claws ? (boxLen === L20 ? L40 : L20) : boxLen) / 2 - 0.099;
    for (let { slide, beam, s } of c.slides) {
      slide.position.x = s * span;
      beam.position.x = (s * span) / 2;
      beam.scale.x = span;
    }
    for (let pin of c.pins) pin.rotation.y = (p.lock * pi) / 2;
    for (let { hook, f } of c.hooks) {
      hook.rotation.x = claws ? 0 : f * pi * 0.5;
      hook.visible = claws || (!automatic && narrow);
    }
    let b = c.cargo;
    b.g.visible = !narrow;
    b.g.position.set(p.boxX, p.boxY, p.boxZ);
    b.g.rotation.y = pi / 2 + p.yaw;
    if (c.see !== ghost || c.seen !== b) {
      c.seen = b;
      c.see = ghost;
      for (let group of [b.shell, b.rim, ...b.doors.map((o) => o.door)])
        group.traverse((o) => {
          if (o.isMesh) {
            o.material.transparent = ghost || !!o.material.map;
            o.material.depthWrite = !ghost;
            o.material.opacity = ghost ? 0.13 : 1;
            o.material.needsUpdate = true;
          }
        });
    }
    c.state = { ...p, r, y, a, len };
    measure(c);
    c.base.updateMatrixWorld(true);
  }
  function limits(c, r) {
    let a = c.series;
    return r < 3 ? a[0] : r < 5 ? mix(a[0], a[1], (r - 3) / 2) : r <= 8 ? mix(a[1], a[2], (r - 5) / 3) : 0;
  }
  // Simplified static moments about the front axle, using the attachment's mass distribution.
  function measure(c) {
    let p = c.state,
      q = val('weight'),
      M = p.loaded ? q : 0,
      R = p.boxX - p.drive;
    let dead = c.m - 13,
      total = c.m + M,
      X = -dead * 0.675 * c.wb + 8 * (c.pivot.x + 0.46 * p.run) + 5 * p.r + M * R;
    let Y = dead * 1.53 + 8 * (c.pivot.y + 0.46 * p.dy) + 5 * (p.y - 0.72) + M * (p.boxY + H * 0.5);
    let rear = -X / c.wb,
      front = total - rear;
    let cap = limits(c, R);
    c.data = {
      total,
      rear,
      front,
      R,
      cap,
      cx: X / total,
      cy: Y / total,
      warn:
        rear <= 0
          ? '倾覆预警 · 后桥反力为零或负'
          : R > 8
            ? '超出示意曲线范围'
            : M > cap
              ? '超载预警 · 超过示例曲线'
              : rear / total < 0.075
                ? '后桥减载 · 接近前倾边界'
                : !M
                  ? '未承载箱体'
                  : q > cap * 0.9
                    ? '接近示意载荷上限'
                    : '未触发示意预警',
    };
  }
  function cameraFit() {
    let c = active(),
      a = canvas.clientWidth / Math.max(1, canvas.clientHeight),
      p = vec(-0.5, 3.32, 0),
      d = vec(0.46, 0.377, 1),
      w = 24,
      h = 13 + heave * 4;
    if (!single) {
      p = vec(0, 2, 0);
      d = vec(0.07, 0.81, 1);
      w = 60;
      h = 52;
    } else if (job === 'port') {
      p = vec(1.1, 2.4, 0);
      d = vec(0.488, 0.697, 1);
      w = 30;
      h = 23;
    } else if (job === 'stack') {
      p = vec(0, 6.43, 0);
      d = vec(0.42, 0.329, 1);
      w = 31;
      h = 24;
    } else {
      h = Math.max(h, c.state.y + 4);
      p.y = Math.max(3, c.state.y * 0.465);
      w = Math.max(w, c.state.r + 16);
    }
    if (view === '正侧') d = vec(0.0001, 0.12, 1);
    if (view === '俯视') {
      d = vec(0.0002, 1, 0.0002);
      h = job === 'port' ? 36 : 23;
    }
    if (view === '轨距') {
      p = vec(5.7, 0.65, 8.59);
      d = vec(0.04, 1, 0.09);
      w = 12;
      h = 7;
    }
    if (view === '跟随') {
      p = world(c.pendant, 0, -1.7, 0);
      d = vec(0.82, 0.423, 0.725);
      w = 21;
      h = 13;
    }
    if (view === '吊具') {
      p = world(c.head, 0, -0.76, 0);
      d = vec(0.98, 0.546, 0.395);
      w = 17;
      h = 8;
    }
    if (view === '旋锁') {
      p = world(c.pins[0]);
      d = vec(-0.452, 0.329, 1);
      w = 2.636;
      h = 1.942;
    }
    if (view === '驾驶室') {
      p = world(c.cab, 0, 1, 0);
      d = vec(0.66, 0.333, 1);
      w = 7.4;
      h = 6.3;
    }
    if (view === '底盘') {
      p = world(c.machine, -3, 1, 0);
      d = vec(0.3, -0.874, 1);
      w = 16;
      h = 10;
    }
    if (canvas.clientHeight < 520) h *= canvas.clientHeight / Math.max(160, canvas.clientHeight - 94);
    let key = [view, selected, single, job].join(),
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
  // While orbiting only the projected markers change. Keep the load plot intact.
  let plotKey;
  function chart(c) {
    const key = [c.id, c.data.R, c.state.loaded, val('weight')].join();
    if (key === plotKey) return;
    plotKey = key;
    let D = c.data,
      max = c.id === 1 ? 15 : 55,
      X = (r) => 25 + Math.min(10, Math.max(0, r)) * 24,
      Y = (q) => 91 - (76 * Math.min(max, q)) / max,
      parts = '';
    for (let n of [0, 0.5, 1])
      parts +=
        '<path stroke="#dae5e9" d="M25 ' +
        Y(max * n) +
        'H267"/><text x="2" y="' +
        (Y(max * n) + 4) +
        '">' +
        max * n +
        '</text>';
    for (let r of [3, 5, 8]) {
      let x = X(r),
        y = Y(limits(c, r));
      parts +=
        '<circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="3.5" fill="#0d7975"/><text x="' +
        x +
        '" y="107" text-anchor="middle">' +
        r +
        ' m</text><text x="' +
        x +
        '" y="' +
        (y - 6) +
        '" text-anchor="middle">' +
        limits(c, r) +
        ' t</text>';
    }
    $('plot').innerHTML =
      '<svg viewBox="0 0 284 112" font-size="10" fill="#28475a"><path fill="#0e837522" stroke="#087579" stroke-width="2" d="M25 ' +
      Y(c.series[0]) +
      'L97 ' +
      Y(c.series[0]) +
      'L145 ' +
      Y(c.series[1]) +
      'L217 ' +
      Y(c.series[2]) +
      'V91H25Z"/>' +
      parts +
      '<path stroke="#ce543b" stroke-dasharray="3 2" d="M' +
      X(D.R) +
      ' 5V91"/><circle fill="#d03e29" stroke="white" cx="' +
      X(D.R) +
      '" cy="' +
      Y(c.state.loaded ? val('weight') : 0) +
      '" r="5"/></svg>';
  }
  function overlay() {
    let c = active(),
      p = c.state,
      D = c.data,
      parts = '',
      auto = job !== 'manual',
      W = canvas.clientWidth,
      J = canvas.clientHeight;

    function mark(v, s, col = '#183750', lane = 0) {
      v.project(camera);
      const width = W < 470 ? 96 : 120,
        half = width / 2;
      let x = Math.min(W - half - 4, Math.max(half + 4, ((1 + v.x) * W) / 2)),
        y = Math.min(J - 48, Math.max(54, ((1 - v.y) * J) / 2));
      if (lane) x = lane < 0 ? Math.min(x, W / 2 - half - 3) : Math.max(x, W / 2 + half + 3);
      parts +=
        '<g transform="translate(' +
        x +
        ' ' +
        y +
        ')"><rect x="-' +
        half +
        '" y="-11" width="' +
        width +
        '" height="21" rx="5" fill="' +
        col +
        '"/><text text-anchor="middle" font-size="' +
        (width < 100 ? 10 : 11) +
        '" y="4" fill="white">' +
        s +
        '</text></g>';
    }
    if (!single) {
      for (let b of fleet)
        mark(
          world(b.base, -2.2, 7.53, -2),
          names[b.id] + ' · ' + b.series[0] + ' t',
          '#183750',
          b.i % 2 ? 1 : -1,
        );
    } else {
      if (job === 'port' && ['整机', '俯视'].includes(view)) {
        mark(vec(2.4, 1.5, 8.41), routeId === 2 ? '准轨 · 1435 mm' : '发运骨架车', '#183750', -1);
        mark(
          vec(8.68, 1.5, 8.42),
          routeId === 0 ? '接驳骨架车' : routeId === 2 ? '宽轨 · 1520 mm' : '铁路 · 1435 mm',
          '#057671',
          1,
        );
      }
      if (view === '轨距' && job === 'port') {
        for (let [x, width, caption] of [
          [3.42, 1.435, '1435 mm'],
          [7.64, 1.52, '1520 mm'],
        ]) {
          let q = vec(x - width / 2, 0.32, 8.6).project(camera),
            r = vec(x + width / 2, 0.32, 8.6).project(camera);
          parts +=
            '<path d="M' +
            ((1 + q.x) * W) / 2 +
            ' ' +
            ((1 - q.y) * J) / 2 +
            'L' +
            ((1 + r.x) * W) / 2 +
            ' ' +
            ((1 - r.y) * J) / 2 +
            '" stroke="#ef4223" stroke-width="4"/>';
          mark(vec(x, 0.45, 8.1), caption, '#183750', x < 5 ? -1 : 1);
        }
      }
      if (showCG) {
        let v = world(c.machine, D.cx, D.cy, 0);
        mark(v.clone().add(vec(0, 1.01, 0)), '重心高 ' + fmt(D.cy));
        v.project(camera);
        parts +=
          '<circle fill="#ff6030" stroke="white" stroke-width="2" r="7" cx="' +
          ((1 + v.x) * W) / 2 +
          '" cy="' +
          ((1 - v.y) * J) / 2 +
          '"/>';
      }
    }
    if (parts || svg.firstChild) svg.innerHTML = parts;

    txt('radius', fmt(D.R));
    txt('height', fmt(p.y - 1.25));
    txt('total', D.total.toFixed(1) + ' t');
    $('caption').hidden = false;
    const labels =
      job === 'stack' ? ['准备', '对位', '锁箱', '举升', '前伸', '堆垛', '解锁', '收臂'] : phases;
    let step = cuts.findIndex((v) => v > t) - 1;
    if (step < 0) step = 7;
    txt('attach', narrow ? '恢复吊具' : kind ? '缩至 20 尺' : '伸至 40 尺');
    txt('percent', Math.round(100 * t) + '%');
    $('time').value = t * 1000;
    txt('phase', auto ? (dir < 0 ? '反向 · ' : '') + labels[step] : '手动演示');
    txt(
      'job',
      job === 'port'
        ? ['公路骨架车换装', '公路与铁路换装', '1435 mm ↔ 1520 mm'][routeId]
        : job === 'stack'
          ? '堆垛至第 ' + level + ' 层'
          : '设备结构与动作',
    );

    for (let [i, b] of steps.entries()) {
      const label = labels[i];
      if (b.textContent !== label) b.textContent = label;
      pressed(b, auto && i === step);
    }
    txt(
      'hint',
      auto
        ? '可拖动进度，点击节点定位。反向播放可还原。'
        : '调整下方参数查看载荷变化。手动区设有箱体离地及回转间距限制。',
    );
    txt(
      'caption',
      !single
        ? '同一比例 · 选择设备查看载荷示例'
        : heave
          ? '底盘 / 动力舱 / 臂架 / 吊具'
          : job === 'port'
            ? ['公路 → 公路', '公路 → 铁路', '准轨 → 宽轨'][routeId] +
              '　' +
              (p.loaded ? '已吊起' : t < 0.31 ? '发运侧' : '接收侧')
            : job === 'stack'
              ? '堆垛目标 ' + level + ' 层　箱底 ' + fmt(p.boxY)
              : '臂长 ' +
                fmt(p.len) +
                '　仰角 ' +
                ((p.a * 180) / pi).toFixed(1) +
                '°　锁头 ' +
                Math.round(90 * p.lock) +
                '°',
    );
    txt('alarm', D.warn);
    $('alarm').style.background =
      D.rear <= 0 || D.R > 8 || (p.loaded && val('weight') > D.cap)
        ? '#ffdfda'
        : D.warn.includes('接近')
          ? '#fbe9c7'
          : '#e0f2ee';
    chart(c);
    $('values').innerHTML =
      '示意载荷曲线　' +
      (D.R > 8 ? '超出范围' : D.cap.toFixed(1) + ' t') +
      '　模拟承载 ' +
      (p.loaded ? val('weight') : 0) +
      ' t<br>重心高 ' +
      fmt(D.cy) +
      '　前桥' +
      (D.cx > 0 ? '前方 ' : '后方 ') +
      fmt(Math.abs(D.cx)) +
      '<br>臂长 ' +
      fmt(p.len) +
      '　仰角 ' +
      ((p.a * 180) / pi).toFixed(1) +
      '°';
    $('bars').innerHTML = [D.front, D.rear]
      .map(
        (v, i) =>
          '<span style="background:' +
          (v <= 0 ? '#bc382e' : i ? '#097775' : '#23476d') +
          '">' +
          (i ? '后桥 ' : '前桥 ') +
          v.toFixed(1) +
          ' t</span>',
      )
      .join('');

    if (compare) {
      txt('readout', '当前数据 · ' + names[c.id] + '正面吊');
      for (const el of picks) pressed(el, +el.dataset.pick === selected);
    }
    for (let [k, v] of Object.entries({
      port: job === 'port',
      stack: job === 'stack',
      manual: !auto && single,
      cog: showCG,
      ghost,
      blast: heave,
      jack: p.leg > 0.5,
      lock: p.lock > 0.5,
      attach: narrow,
      hook: claws,
    }))
      pressed($(k), !!v);
    txt('pause', dir ? '暂停' : auto && t > 0 && t < 1 ? '继续' : '播放');
    $('jack').disabled = ![2, 3, 5].includes(c.id);
    $('hook').hidden = c.id !== 5;
  }
  function render(dt) {
    if (dir) {
      t = clamp(t + (dir * dt * val('speed')) / (job === 'stack' ? 21 : 29));
      if ((dir > 0 && t === 1) || (dir < 0 && t === 0)) dir = 0;
    }
    for (let c of fleet) {
      c.base.visible = !single || c === active();
      if (!c.base.visible) continue;
      c.base.position.set(
        single ? 0 : ((c.i % 2) - 0.5) * 26,
        0,
        single ? 0 : (Math.floor(c.i / 2) - 1) * 20.5,
      );
      position(c);
    }
    cameraFit();
    // Hide the yard floor and carriers when inspecting the underside of the machine.
    env.visible = camera.position.y >= 0;
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    overlay();
    if (dir) invalidate();
  }

  const picks = host.querySelectorAll('[data-pick]'),
    steps = host.querySelectorAll('[data-step]');
  const angles = {
    side: '正侧',
    top: '俯视',
    follow: '跟随',
    cab: '驾驶室',
    spreader: '吊具',
    lock: '旋锁',
    under: '底盘',
  };
  const routes = ['road', 'intermodal', 'rail'];
  const fields = { weight: ' t', length: ' m', angle: '°', spin: '°', offset: ' m', cab: ' m', steer: '°' };
  for (const id of compare ? [0, 1, 2, 3, 4, 5] : [TYPE < 6 ? TYPE : TYPE === 7 ? 0 : 2])
    fleet.push(make(id, fleet.length));

  let pending;
  function show(key, options = {}) {
    pending = options;
    selectView(key);
  }
  function changeView(key) {
    const opt = pending || {};
    pending = null;
    fitKey = '';
    if (angles[key]) {
      single = true;
      view = angles[key];
      if (key === 'lock') ghost = true;
    } else {
      const first = key === 'all';
      single = !(first && compare);
      if (first) routeId = TYPE >= 7 ? TYPE - 7 : TYPE === 2 ? 1 : 0;
      if (routes.includes(key)) routeId = routes.indexOf(key);
      if (key === 'gauge') routeId = 2;
      $('route').value = routeId;
      job =
        key === 'stack'
          ? 'stack'
          : routes.includes(key) || key === 'gauge' || (first && TYPE >= 7)
            ? 'port'
            : 'manual';
      view = key === 'gauge' ? '轨距' : '整机';
      dir = opt.dir || 0;
      lastDir = dir || 1;
      t = opt.time ?? (job === 'manual' ? 0 : job === 'stack' ? 0.57 : 0.51);
      heave = key === 'explode';
      narrow = claws = ghost = false;
      lever = 1;
      jacks = false;
    }
    refresh();
  }
  const action = () => (job === 'stack' ? 'stack' : routes[routeId]);
  function manual() {
    if (job !== 'manual' || !single) show('manual');
  }
  function updateBox() {
    kind = val('kind');
    boxLen = kind ? L40 : L20;
    H = kind === 2 ? 2.896 : 2.591;
  }
  function resetDefaults() {
    selected = 0;
    showCG = false;
    $('kind').value = TYPE === 1 ? 0 : 1;
    updateBox();
    level = 3;
    $('level').value = level;
    $('speed').value = 1;
    for (const [k, unit] of Object.entries(fields)) {
      $(k).value = $(k).defaultValue;
      txt('o' + k, val(k) + unit);
    }
  }
  for (const el of picks)
    el.onclick = () => {
      selected = Number(el.dataset.pick);
      show('manual');
    };
  if (compare) click('all', () => show('all'));
  for (const [i, b] of steps.entries())
    b.onclick = () => show(action(), { time: (cuts[i] + cuts[i + 1]) / 2 });
  for (const [k, unit] of Object.entries(fields)) {
    $(k).oninput = () => {
      if (k !== 'weight') manual();
      txt('o' + k, val(k) + unit);
      invalidate();
    };
  }
  click('port', () => show(routes[routeId], { time: 0 }));
  click('stack', () => show('stack', { time: 0 }));
  click('manual', () => show('manual'));
  click('gauge', () => show('gauge'));
  click('start', () => show(action(), { time: 0, dir: 1 }));
  click('reverse', () => show(action(), { time: 1, dir: -1 }));
  click('pause', () => {
    if (job === 'manual') show(action(), { time: 0, dir: 1 });
    else {
      if (dir) dir = 0;
      else dir = lastDir = t === 1 ? -1 : t === 0 ? 1 : lastDir;
      invalidate();
    }
  });
  $('time').oninput = () => {
    const x = val('time') / 1000;
    if (job === 'manual') show(action(), { time: x });
    t = x;
    dir = 0;
    invalidate();
  };
  $('route').onchange = () => show(routes[val('route')]);
  $('level').onchange = () => {
    level = val('level');
    show('stack');
  };
  $('kind').onchange = () => {
    updateBox();
    narrow = claws = false;
    lever = 1;
    dir = 0;
    refresh();
    invalidate();
  };
  click('ghost', () => {
    ghost = !ghost;
    invalidate();
  });
  click('cog', () => {
    showCG = !showCG;
    invalidate();
  });
  click('blast', () => show(heave ? 'manual' : 'explode'));
  click('lock', () => {
    manual();
    lever = 1 - lever;
    narrow = false;
    claws = false;
    invalidate();
  });
  click('jack', () => {
    manual();
    jacks = !jacks;
    invalidate();
  });
  click('attach', () => {
    manual();
    narrow = !narrow;
    claws = false;
    lever = narrow ? 0 : 1;
    invalidate();
  });
  click('hook', () => {
    manual();
    claws = !claws;
    narrow = claws;
    lever = claws ? 0 : 1;
    invalidate();
  });
  click('reset', () => {
    resetDefaults();
    show('all');
  });
  renderer.shadowMap.autoUpdate = false;
  scene.background = new Be(0xf1f4f7);
  resetDefaults();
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
