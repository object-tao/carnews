// Container chassis, lock positions and loading scenarios from CX01–CX08.
export function mount(canvas, { engine: kit, chassis: parts, software, still, selectView }) {
  const { Be, L, Pt, _u, alloy, gu, iron, led, nickel, ns, packParts, rod, tyre } = kit;
  const host = canvas.closest('.vr-studio');
  const TYPE = [
    'short',
    'standard',
    'multi',
    'telescopic',
    'gooseneck',
    'sidelifter',
    'compare',
    'loads',
  ].indexOf(host.dataset.container);
  const $ = (id) => document.getElementById('cx-' + id),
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
  const compare = TYPE >= 6,
    pi = Math.PI,
    vec = (x, y, z) => new L(x, y, z),
    clamp = (x) => Math.max(0, Math.min(1, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    val = (id) => +$(id).value,
    fmt = (n) => n.toFixed(2) + ' m',
    world = (g, x = 0, y = 0, z = 0) => vec(x, y, z).applyMatrix4(g.matrixWorld);
  const names = ['短骨架', '标准骨架', '多功能', '伸缩式', '鹅颈式', '液压侧吊'];
  const fleet = [],
    active = () => fleet[selected];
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
    R = 28;
  const click = (k, f) => ($(k).onclick = f);
  let showCG = false,
    dim = true,
    heave = false,
    resume = 1;
  const {
    add,
    axleSet,
    black,
    blue,
    bolt,
    box,
    cabHeight,
    gold,
    gun,
    link,
    makeSlope,
    pose,
    red,
    release,
    route,
    sides,
    silver,
    steel,
    surfaceY,
    tractorUnit,
    updateRoad,
    wheel,
    wheelPaths,
    white,
  } = parts.trailerRig(kit, root, val);

  const four = TYPE === 7,
    plans = ['20GP', '20HQ', '40GP', '40HQ', '45HQ', '双 20GP', '20GP 靠后', '20GP 居中'],
    allowed = [
      [0, 1],
      [2, 3],
      [7, 6, 5, 2, 3],
      [0, 1, 2, 3, 4, 5],
      [3, 4, 2],
      [0, 2, 3],
    ],
    initial = [0, 2, 5, 4, 3, 2],
    samples = [7, 6, 5, 2],
    L20 = 6.058,
    L40 = 12.192,
    L45 = 13.716,
    crimson = 0xb83e27,
    teal = 0x127378;
  let openDoor = false;
  const labelName = (c) => (four ? plans[c.type] : names[c.id]),
    transfer = () => ['load', 'port', 'rail', 'side'].includes(mode);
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
  function rebuild(c) {
    for (let k of ['chassis', 'boxes', 'extra', 'machine']) if (c[k]) release(c[k]);
    c.chassis = add(c.trailer);
    c.boxes = add(c.trailer);
    c.extra = null;
    c.machine = null;
    let k = c.type,
      L = k === 4 ? L45 : k < 2 && c.id !== 5 ? L20 : L40,
      H = [1, 3, 4].includes(k) ? 2.896 : 2.591;
    c.L = L;
    c.floor = [1.31, 1.34, 1.34, 1.335, 1.08, 1.432][c.id];
    c.axN = c.id === 0 ? 2 : 3;
    c.rear = c.id === 5 ? 3.12 : c.id === 0 ? 1.68 : 2.63;
    c.center = (c.id === 3 ? Math.max(L, 8.32) : L) / 2 - c.rear;
    c.units =
      k === 5
        ? [container(c, L20, H, c.center + 3.067, 0), container(c, L20, H, c.center - 3.067, 1)]
        : [container(c, k === 6 || k === 7 || k === 0 ? L20 : L, H, c.center - (k === 6 ? 3.067 : 0), 0)];
    c.frontGap = c.id === 5 ? 0.52 : 1.05;
    c.wb = (c.id === 3 ? Math.max(L, 8.32) : L) - c.rear - c.frontGap;
    c.nodes[1].tail = c.rear + (c.id === 5 ? 0.82 : 0.17);
    c.nodes[1].d = c.wb;
    c.key = '';
    frame(c);
    if (c.id === 5) sideRig(c);
  }
  function defaults(c) {
    c.limited = false;
    c.type = four ? samples[c.i] : initial[c.id];
    c.loads = [c.type === 5 ? 9 : 18, 9];
    rebuild(c);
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
  function sideRig(c) {
    let g = (c.machine = add(c.trailer));
    c.rams = [];
    for (let s of sides) {
      let x = c.center + s * (c.units[0].L / 2 + 0.415),
        base = add(g);
      base.position.x = x;
      box(base, steel, 0, 1.38, 0, 0.726, 0.334, 2.49);
      box(base, gold, 0, 1.69, -0.59, 0.583, 0.407, 1.07);
      for (let j = 0; j < 5; j++) box(base, black, 0, 1.429, 0.25 + j * 0.17, 0.732, 0.107, 0.077);
      let pivot = vec(0, 1.83, -0.64),
        boom1 = strut(base, gold, 0.376),
        boom2 = strut(base, blue, 0.298),
        inner = strut(base, gold, 0.191),
        cyl = strut(base, iron, 0.094, true),
        piston = strut(base, nickel, 0.059, true),
        ram = strut(base, gold, 0.083, true),
        shaft = strut(base, alloy, 0.046, true);
      let knuckle = add(base),
        end = add(base);
      for (let a of [knuckle, end]) {
        rod(a, iron, 0, 0, 0, 0.191, 0.434, 'x');
        rod(a, nickel, 0, 0, 0, 0.102, 0.451, 'x', 8);
      }
      let chains = sides.map(() => strut(base, black, 0.018, true)),
        foot = add(base),
        leg = strut(base, blue, 0.262),
        rodEnd = strut(base, silver, 0.143),
        hyd = strut(base, gold, 0.077, true);
      box(foot, iron, 0, 0, 0, 0.714, 0.091, 0.55);
      rod(foot, alloy, 0, 0.111, 0, 0.129, 0.16, 'y');
      c.rams.push((lift, z, y, H, out) => {
        let u = vec(0, 1.51, 0.745),
          v = vec(0, 1.02 - 0.967 * out, 1.09 + 1.64 * out);
        foot.position.copy(v);
        let m = u.clone().lerp(v, 0.59);
        leg(u, m);
        rodEnd(m, v);
        hyd(vec(0, 1.103, 0.553), m);
        let K = vec(0, 2.85 + 2.187 * lift, -0.71 + z * 0.384),
          E = vec(0, 1.904 + (H + y + 1.085 - 1.904) * lift, z);
        boom1(pivot, K);
        let I = K.clone().lerp(E, 0.58);
        boom2(K, I);
        inner(I, E);
        knuckle.position.copy(K);
        end.position.copy(E);
        let T = vec(0, 1.63, 0.148),
          U = pivot.clone().lerp(K, 0.69),
          V = T.clone().lerp(U, 0.56);
        cyl(T, V);
        piston(V, U);
        let A = pivot.clone().lerp(K, 0.648),
          B = K.clone().lerp(E, 0.377),
          M = A.clone().lerp(B, 0.57);
        ram(A, M);
        shaft(M, B);
        for (let i = 0; i < 2; i++)
          chains[i](E, E.clone().lerp(vec(-s * 0.51, y + H, z + sides[i] * 1.127), lift));
      });
    }
  }
  function yard(c) {
    let g = (c.extra = add(c.trailer)),
      X = c.center,
      z = 4.93,
      L = c.L;
    box(g, 0x646f79, X, -0.104, 2, 33, 0.179, 15);
    for (let x = -15; x <= 15; x += 3) box(g, white, X + x, 0.003, 2.5, 1.749, 0.014, 0.109);
    if (mode === 'rail') {
      for (let j = -12; j <= 12; j++) box(g, 0x816850, X + j * 0.876, 0.054, z, 0.219, 0.11, 2.61);
      for (let s of sides) {
        box(g, steel, X, 0.182, z + s * 0.76, 23, 0.206, 0.109);
        box(g, nickel, X, 0.283, z + s * 0.76, 23, 0.032, 0.154);
        box(g, 0x923620, X, 1.124, z + s * 1.117, 14.72, 0.275, 0.154);
        for (let a of sides)
          for (let i of [-0.69, 0.69]) {
            let x = X + a * 5.064 + i;
            rod(g, iron, x, 0.68, z + s * 0.753, 0.39, 0.149);
            rod(g, alloy, x, 0.68, z + s * 0.826, 0.289, 0.046);
            rod(g, black, x, 0.68, z, 0.097, 1.58);
            box(g, gun, x, 0.812, z + s * 0.959, 1.51, 0.187, 0.114);
          }
      }
      box(g, 0xa84e28, X, 1.272, z, 14.79, 0.069, 2.516);
    } else if (mode === 'port') {
      let r = add(g);
      r.position.z = z;
      for (let s of sides) box(r, steel, X, 1.016, s * 0.565, L + 0.26, 0.334, 0.136);
      for (let b of c.units)
        for (let a of sides) box(r, teal, b.x + a * (b.L / 2 - 0.102), 1.214, 0, 0.19, 0.132, 2.478);
      for (let k of [-1, 0, 1]) {
        let x = X - L / 2 + 2.61 + k * 1.21;
        axleSet(r, x);
        let w = wheel.clone();
        r.add(w);
        w.position.set(x, 0.423, 0);
      }
      for (let s of sides) box(r, iron, X + L / 2 - 1.76, 0.554, s * 0.89, 0.192, 1.108, 0.226);
    } else
      for (let b of c.units)
        for (let a of sides) box(g, 0x99652e, b.x + a * (b.L / 2 - 0.3), 0.082, z, 0.177, 0.164, 2.49);
    if (c.id !== 5) {
      for (let s of sides) {
        let x = X + s * (L / 2 + 1.551);
        for (let a of [-2.37, 7.61]) {
          box(g, teal, x, 4.621, a, 0.351, 9.241, 0.346);
          box(g, gun, x, 0.372, a, 1.582, 0.744, 0.641);
        }
        box(g, teal, x, 9.105, 2.61, 0.536, 0.633, 10.76);
      }
      for (let a of [-2.37, 7.61]) box(g, teal, X, 9.178, a, L + 3.811, 0.452, 0.325);
      let lift = (c.lift = add(g)),
        b = c.units[0];
      box(lift, gold, 0, 0, 0, b.L, 0.262, 0.394);
      c.cables = [];
      for (let s of sides) {
        box(lift, gold, s * (b.L / 2 - 0.181), 0, 0, 0.353, 0.277, 2.454);
        for (let a of sides) {
          let cable = add(g);
          rod(cable, black, 0, 0.5, 0, 0.024, 1, 'y');
          c.cables.push({ cable, s, a });
        }
      }
      c.trolley = add(g);
      for (let s of sides) {
        box(c.trolley, blue, s * (b.L / 2 - 0.146), 9.544, 2.61, 0.486, 0.362, 10.62);
        box(c.trolley, steel, 0, 9.541, 2.61 + s * 4.371, b.L + 0.23, 0.264, 0.217);
      }
      c.hoist = add(c.trolley);
      for (let s of sides) {
        box(c.hoist, gold, s * (b.L / 2 - 0.146), 9.872, 0, 0.632, 0.346, 2.185);
        rod(c.hoist, gun, s * (b.L / 2 - 0.146), 10.066, 0, 0.24, 1.648);
      }
    }
  }
  function configure(c) {
    let k = c.type,
      isExtend = mode === 'extend',
      L = isExtend ? L20 + (L45 - L20) * smooth(t) : c.L;
    c.wb = (c.id === 3 ? Math.max(L, 8.32) : L) - c.rear - c.frontGap;
    c.nodes[1].d = c.wb;
    c.len = 5.46 + c.wb - 0.967 + c.nodes[1].tail;
    c.ground.position.x = 5.46 - c.len / 2;
    c.ground.scale.x = c.len / 14;
    c.pinplate.position.x = c.wb;
    for (let j = 0; j < c.rails.length; j += 2) {
      let r = c.rails[j];
      let span = c.wb + c.rear + c.frontGap,
        overlap = c.id === 3 ? 3.75 : 0;
      r.scale.x = span + 0.12 - overlap;
      r.position.x = (span + overlap) * 0.5 - c.rear;
      c.rails[j + 1].position.x = c.wb - (L < 7 ? 0.67 : 1.231);
    }
    let handling = transfer(),
      q = handling ? t * c.units.length : 0,
      which = Math.min(Math.floor(q), c.units.length - 1);
    let M = [3.41, 5.18, 5.44, 6.15, 5.62, 9.3][c.id],
      X = M * (c.wb * 0.296),
      Y = M * 0.868,
      H = c.cabH,
      load = 0;
    if (handling && c.extraKind !== mode) {
      if (c.extra) release(c.extra);
      c.extra = null;
    }
    if (handling && !c.extra) {
      yard(c);
      c.extraKind = mode;
    }
    if (c.extra) c.extra.visible = handling;
    let locked = mode === 'lock' ? t : mode === 'empty' || mode === 'extend' ? 0 : 1;
    for (let b of c.units) {
      let u = clamp((q - b.i - (b.i ? 0.14 : 0)) / (b.i ? 0.86 : 1)),
        f = smooth((u - 0.3) / 0.4),
        start = smooth((u - 0.166) / 0.137),
        end = smooth((u - 0.7) / 0.134),
        dest = mode === 'rail' ? 1.306 : mode === 'port' ? 1.28 : 0.164;
      let y = c.floor + start * 1.449 - end * (c.floor + 1.449 - dest),
        z = f * 4.93,
        aboard = u <= 0.166 && !isExtend && mode !== 'empty';
      b.g.position.set(b.x, y + (heave ? 1.94 : 0), z);
      b.g.visible = mode !== 'empty' && !isExtend;
      let cut = view === '旋锁',
        state = [cut, ghost].join();
      if (b.see !== state) {
        b.see = state;
        for (let part of [b.shell, b.rim, ...b.doors.map((a) => a.door)])
          part.traverse((o) => {
            if (!o.isMesh) return;
            let on = cut || (part === b.shell && ghost);
            o.material.transparent = on || !!o.material.map;
            o.material.opacity = on ? (cut ? 0.105 : 0.148) : 1;
            o.material.depthWrite = !on;
            o.material.needsUpdate = true;
          });
      }
      for (let { door, s } of b.doors)
        door.rotation.y = openDoor && !handling && b === c.units.at(-1) ? s * 1.73 : 0;
      b.goods.visible = c.loads[b.i] > 0 && view !== '鹅颈' && view !== '旋锁';
      if (aboard) {
        let m = c.loads[b.i] + b.tare;
        M += m;
        load += m;
        X += b.x * m;
        Y += m * (c.floor + b.H * 0.493);
        H = Math.max(H, c.floor + b.H);
      }
      if (handling && b.i === which && c.id !== 5) {
        let h = b.H + y + 0.166 + 1.986 * (1 - smooth(u / 0.15) + smooth((u - 0.85) / 0.15));
        let hx = b.x,
          hz = z;
        if (which === 1 && q < 1.14) {
          let f = smooth((q - 1) / 0.14);
          hx = c.units[0].x + (b.x - c.units[0].x) * f;
          hz = 4.93 * (1 - f);
          h += (dest - c.floor) * (1 - f);
        }
        c.lift.position.set(hx, h, hz);
        c.trolley.position.x = hx;
        c.hoist.position.z = hz;
        for (let { cable, s, a } of c.cables) {
          cable.position.set(hx + s * (b.L / 2 - 0.144), h, hz + a * 0.83);
          cable.scale.y = 9.89 - h;
        }
      }
      if (c.id === 5) {
        let lift = handling ? Math.min(smooth((t - 0.05) / 0.112), smooth((1 - t - 0.05) / 0.112)) : 0;
        for (let run of c.rams)
          run(lift, z, y, b.H, handling ? Math.min(smooth(t / 0.11), smooth((1 - t) / 0.11)) : 0);
      }
    }
    for (let { stem, x, s, live } of c.locks) {
      let b = c.units.find((b) => Math.abs(Math.abs(b.x - x) - b.L / 2 + 0.102) < 0.06);
      let rot = handling ? 1 - smooth((q - (b?.i ? 1.14 : 0)) / 0.14) : locked;
      stem.position.y = live ? (heave ? 0.49 : 0) : -0.146;
      stem.rotation.y = live ? (rot * pi) / 2 : 0;
      stem.parent.position.x = isExtend
        ? Math.max(L, 8.32) / 2 - c.rear + Math.sign(x - c.center) * (L / 2 - 0.102)
        : x;
    }
    let pin = X / c.wb,
      front = 4.75 + (pin * 0.967) / 3.8475,
      drive = (9 + pin - front) / 2;
    c.ax = [front, drive, drive, ...Array(c.axN).fill((M - pin) / c.axN)];
    c.height = H;
    c.pin = pin;
    c.total = M + 9;
    c.load = load;
    c.cg = [(X + (0.967 - c.wb) * M + 9 * 2.031) / c.total, (Y + 9 * 1.34) / c.total];
  }
  function update(c) {
    c.base.visible = !single || c === active();
    if (!c.base.visible) return;
    c.base.position.set(
      single || four ? 0 : ((c.i % 2) - 0.5) * 24,
      0,
      single
        ? 0
        : four
          ? (c.i - 1.5) * (canvas.clientHeight < 520 ? 11.4 : 9.5)
          : (Math.floor(c.i / 2) - 1) * (canvas.clientHeight < 520 ? 18 : 15.8),
    );
    c.ground.visible = ['park', 'empty', 'extend', 'lock'].includes(mode) && view !== '底盘';
    configure(c);
    if (road) route(c, R, ang);
    pose(c, mode, t);
    let r = road ? c.arr[Math.round(t * 640)] : null;
    for (let w of c.wheels) w.rotation.z = r ? -r.row[1].dist / (0.423 * w.scale.x) : 0;
    for (let w of c.lead.children[0].children)
      if (w.userData.r) {
        w.rotation.z = r ? -r.row[0].dist / w.userData.r : 0;
        w.rotation.y = r && w.userData.steer ? r.a - r.row[0].h : 0;
      }
    c.base.updateMatrixWorld(true);
  }
  function cameraFit() {
    let c = active(),
      a = canvas.clientWidth / Math.max(1, canvas.clientHeight),
      p = vec(5.46 - c.len / 2, c.height * 0.5, 0),
      d = vec(0.49, 0.35, 1),
      w = c.len * 1.245,
      h = 11 + (heave ? 6 : 0);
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

    if (!single) {
      p = vec(four && canvas.clientHeight < 550 ? -10 : -3, 2, 0);
      w = four ? 32 : 51;
      h = four ? 43 : 40;
      d = four ? vec(0.025, 1.12, 1) : vec(0.062, 0.76, 1);
    }
    if (transfer()) {
      p = vec(-3.87, c.id === 5 ? 2.29 : 4.51, 2);
      d = vec(0.475, 0.47, 1);
      w = 25;
      h = c.id === 5 ? 14 : 20;
    }
    if (view === '轮组') {
      p = world(c.trailer, 0, 0.83, 0);
      w = 8;
      h = 5.3;
      d = vec(-0.3, 0.17, 1);
    }
    if (view === '旋锁') {
      let u = c.units.at(-1);
      p = world(c.trailer, u.x - u.L / 2 + 0.102, c.floor, 1.15);
      d = vec(-0.613, 0.52, 1);
      w = 1.91;
      h = 1.48;
    }
    if (view === '侧吊') {
      p = vec(-4.9, 2.49, 2.52);
      w = 15;
      h = 10;
      d = vec(-1, 0.251, 0.29);
    }
    if (view === '鹅颈') {
      p = world(c.trailer, c.wb - 1.31, 1.1, 0);
      d = vec(-0.37, -0.44, 1);
      w = 7.34;
      h = 4.8;
    }
    if (view === '箱尾') {
      p = world(c.trailer, -c.rear, 2, 0);
      w = 9;
      h = 6;
      d = vec(-1, 0.236, 0.49);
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

    if (canvas.clientHeight < 520 && (!single || mode !== 'park' || !['正侧', '整车'].includes(view)))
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
        width = narrow ? (!single ? (four ? 112 : 97) : 106) : 116;
      x = Math.max(width / 2 + 2, Math.min(W - width / 2 - 2, x));
      if (four && !single && H < 550) x = W / 2 - width / 2 - 15;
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
        if (!single) {
          const y = four && H < 550 ? 1.7 : H < 520 ? 7.55 : 5.94;
          label(world(b.base, -3, y, -0.75), labelName(b) + ' · ' + b.total.toFixed(1) + ' t');
        }
        if (road) out += wheelPaths(b, k, xy, tracks, sweep);
      }
    if (
      single &&
      !heave &&
      dim &&
      ['park', 'empty', 'extend'].includes(mode) &&
      ['整车', '正侧'].includes(view)
    ) {
      let a = world(c.trailer, -c.rear, 0, 1.36),
        b = world(c.trailer, -c.rear, c.height, 1.36),
        [x, y] = xy(a),
        [u, v] = xy(b);
      out +=
        '<path fill="none" stroke="#c83420" stroke-width="1.4" d="M' +
        x +
        ' ' +
        y +
        'L' +
        u +
        ' ' +
        v +
        'h7h-14"/>';
      label(world(c.trailer, -c.rear, c.height + 0.53, 1.36), '车高 ' + fmt(c.height));
    }
    if (showCG && single && !road) {
      let [x, y] = xy(world(c.lead, ...c.cg, 0));
      out += '<circle cx="' + x + '" cy="' + y + '" r="8" stroke="white" stroke-width="3" fill="#ef5124"/>';
      label(world(c.lead, c.cg[0], c.cg[1] + 1.7, 0), '重心高 ' + fmt(c.cg[1]));
    }
    let off = mode === 'gate' || mode === 'bridge',
      gap = +(val('clearance') - c.height).toFixed(4),
      warning = gap < 0 ? '超高 ' + fmt(-gap) + ' · 入口前停车' : '静态余高 ' + fmt(gap);
    if (off) label(vec(0, val('clearance') + 2, 0), '净空 ' + fmt(val('clearance')));
    svg.innerHTML = out;

    $('caption').hidden = false;
    txt('height', fmt(c.height));
    txt('total', c.total.toFixed(2) + ' t');
    txt('loadWeight', c.load.toFixed(2) + ' t');
    txt('name', labelName(c));
    let u = c.units[0];
    txt(
      'spec',
      (c.units.length === 2 ? '2 × ' : '') +
        u.L +
        ' × 2.438 × ' +
        u.H +
        ' m　' +
        (c.units.length === 2 ? '中缝 76 mm' : '示例皮重 ' + u.tare + ' t'),
    );
    txt(
      'caption',
      !single
        ? '同一比例 · 标签显示示例总重'
        : road
          ? '青 · 前内轮　红 · 后内轮　橙 · 车尾扫掠'
          : off
            ? warning
            : mode === 'extend'
              ? '伸缩梁 · 当前适配长度 ' + fmt(L20 + (L45 - L20) * smooth(t))
              : transfer()
                ? { load: '场地吊装', side: '液压侧吊', port: '公路车辆换装', rail: '公铁换装' }[mode] +
                  '　车上箱重 ' +
                  c.load.toFixed(2) +
                  ' t'
                : mode === 'lock'
                  ? '旋锁转角 ' + Math.round(90 * t) + '°'
                  : mode === 'empty'
                    ? '空载 · ' + c.locks.length + ' 个锁位'
                    : '整车长 ' + fmt(c.len) + '　有效锁位 ' + c.units.length * 4 + ' 个',
    );

    $('caption').classList.toggle('cx-warning', off && gap < 0);
    $('delta').classList.toggle('cx-warning', !road && gap < 0);
    txt('percent', Math.round(t * 100) + '%');
    $('time').value = t * 1000;
    txt(
      'phase',
      mode === 'lock'
        ? '拖动进度观察锁头与手柄同步旋转。'
        : transfer()
          ? '左端为本车装妥，右端为卸至目标位置。仅计本车上已落位的箱重。'
          : mode === 'extend'
            ? '空架从 20 尺伸至 45 尺，切换箱型自动匹配梁长。'
            : c.id === 4
              ? '低位纵梁与前部鹅颈 · 适配带鹅颈槽的箱底。'
              : '选择旋锁特写，可拖动进度查看锁头旋转。',
    );
    txt('delta', road ? '内轮差 ' + fmt(c.arr[k].err) + '　峰值 ' + fmt(c.diff) : warning);

    txt(
      'report',
      '鞍座载荷 ' +
        c.pin.toFixed(2) +
        ' t　挂车轴组 ' +
        trailerMass(c) +
        ' t　重心高 ' +
        fmt(c.cg[1]) +
        '　重心位于驱动轴组' +
        (c.cg[0] > 0 ? '前方' : '后方') +
        fmt(Math.abs(c.cg[0])),
    );
    const bars = $('bars');
    if (bars.children.length !== c.ax.length)
      bars.replaceChildren(...c.ax.map(() => document.createElement('span')));
    c.ax.forEach((n, i) => {
      const cell = bars.children[i],
        value = n.toFixed(2);
      if (cell.textContent !== value) {
        cell.textContent = value;
        cell.title = '第 ' + (i + 1) + ' 轴 · ' + value + ' 吨';
        cell.className = n > 9 || n < 0 ? 'cx-high' : n > 7 ? 'cx-medium' : '';
      }
    });
    for (const [id, on] of Object.entries({
      ghost,
      door: openDoor,
      cog: showCG,
      dim,
      explode: heave,
      empty: mode === 'empty',
      tracks,
      sweep,
      follow: tracking,
      gate: mode === 'gate',
      bridge: mode === 'bridge',
      slope: mode === 'slope',
      hill: road && ang === pi,
      turn: road && ang !== pi,
      lock: mode === 'lock',
      port: mode === 'port',
      load: mode === 'load' && resume === -1,
      unload: mode === 'load' && resume === 1,
      full: mode === 'park' && !heave && !openDoor && view === '整车',
    }))
      pressed($(id), !!on);
    const playable = !['empty', 'park'].includes(mode);
    $('pause').disabled = !playable;
    txt('pause', !playable || dir ? '暂停' : atEnd() ? '重播' : '继续');
    if (compare) {
      pressed($('all'), !single);
      for (const button of buttons) {
        const b = fleet[button.dataset.cxIndex],
          cell = button.querySelector('span');
        const value = b.pin.toFixed(2) + ' / ' + trailerMass(b) + ' t';
        if (cell.textContent !== value) cell.textContent = value;
        pressed(button, c === b);
      }
    }
  }
  function trailerMass(c) {
    return c.ax
      .slice(3)
      .reduce((x, y) => x + y, 0)
      .toFixed(2);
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
              : mode === 'lock'
                ? 2.8
                : mode === 'extend'
                  ? 6
                  : mode === 'rail' || mode === 'port'
                    ? 18
                    : 12),
      );
      if ((dir > 0 && t === 1) || (dir < 0 && t === 0)) dir = 0;
    }
    updateRoad(mode, R, ang);
    fleet.forEach(update);
    cameraFit();
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    overlay();
    if (dir) invalidate();
  }

  const buttons = host.querySelectorAll('[data-cx-index]');
  function menu() {
    const c = active();
    const type = $('type');
    type.replaceChildren(...(four ? [c.type] : allowed[c.id]).map((i) => new Option(plans[i], i)));
    type.value = c.type;
    type.disabled = four;
    $('limit').hidden = !c.limited;
    $('rearWeight').hidden = c.units.length === 1;
    txt('firstLabel', c.units.length === 1 ? '货物净重' : '前箱货重');
    for (const [i, mass] of c.loads.entries()) {
      $('w' + i).value = mass;
      txt('m' + i, mass + ' t');
    }
  }
  for (const i of [0, 1])
    $('w' + i).oninput = () => {
      const mass = val('w' + i);
      active().limited = false;
      $('limit').hidden = true;
      active().loads[i] = mass;
      txt('m' + i, mass + ' t');
      invalidate();
    };
  for (let id of four ? [2, 2, 2, 2] : compare ? [0, 1, 2, 3, 4, 5] : [TYPE]) {
    let base = add(),
      lead = add(base),
      trailer = add(base),
      ground = gu({ y: 0, radius: 7.65 });
    base.add(ground);
    ground.traverse((o) => {
      if (o.name === 'baseMount_ring') o.visible = false;
    });
    ground.userData.contactMaterial.uniforms.uOpacity.value = 0.35;
    let c = {
      base,
      lead,
      trailer,
      ground,
      i: fleet.length,
      id,
      nodes: [
        { group: lead, d: 3.8475, offset: 0.967 },
        { group: trailer, offset: 0 },
      ],
    };
    let truck = tractorUnit();
    truck.position.y += 0.445;
    lead.add(truck);
    c.cabH = cabHeight(c);
    fleet.push(c);
    defaults(c);
    configure(c);
  }

  const angles = {
    all: '整车',
    side: '正侧',
    top: '俯视',
    cab: '车头',
    tyre: '轮组',
    under: '底盘',
    lock: '旋锁',
    rear: '箱尾',
    neck: '鹅颈',
    end: '侧吊',
  };
  const modes = {
    lock: 'lock',
    empty: 'empty',
    load: 'load',
    port: 'port',
    gate: 'gate',
    bridge: 'bridge',
    slope: 'slope',
    turn: 'road',
    hill: 'road',
    extend: 'extend',
    sidelift: 'side',
    rail: 'rail',
    end: 'rail',
  };
  let pending = null;
  function show(key, options = {}) {
    pending = options;
    selectView(key);
  }
  function changeView(key) {
    const opt = pending || {};
    pending = null;
    const previous = active();
    // Each special view needs the appropriate chassis, including in the six-way comparison.
    const target = { extend: 3, neck: 4, sidelift: 5, rail: 5, end: 5 }[key];
    if (compare && target !== undefined) selected = target;
    if (opt.index !== undefined) selected = opt.index;
    const c = active();
    if (key === 'extend' && c.type !== 4) {
      changePlan(c, 4);
    }
    if (previous !== c || key === 'extend') menu();
    if (view === '旋锁' || view === '鹅颈' || key === 'all' || previous !== c) ghost = false;
    if (previous !== c) {
      // Clear any temporary load or stroke on the departing vehicle.
      mode = 'park';
      view = '整车';
      heave = openDoor = false;
      configure(previous);
    }
    view = angles[key] || '整车';
    mode = modes[key] || 'park';
    single = opt.solo ?? (!compare || key !== 'all');
    road = mode === 'road';
    heave = key === 'explode';
    openDoor = key === 'rear';
    if (['ghost', 'neck', 'lock'].includes(key)) ghost = true;
    tracking = !!opt.follow;
    dir = opt.play || 0;
    resume = dir || 1;
    if (road) {
      ang = key === 'turn' ? pi / 2 : pi;
      configure(c);
      route(c, R, ang);
    }
    const lift = c.units.length === 2 ? 0.255 : 0.5;
    const positions = {
      load: lift,
      port: lift,
      gate: 0.55,
      bridge: 0.55,
      slope: 0.55,
      lock: 0.5,
      extend: 0.52,
      side: 0.53,
      rail: 0.53,
    };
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

  for (const button of buttons)
    button.onclick = () => show('all', { index: Number(button.dataset.cxIndex), solo: true });
  if (compare) click('all', () => show('all'));
  function changePlan(c, type) {
    const total = c.loads[0] + (c.type === 5 ? c.loads[1] : 0);
    c.type = type;
    c.limited = type !== 5 && total > 28;
    // Redistribute cargo in quarter-tonne steps. Single boxes use the same 28 t slider limit as the source.
    const front = Math.round(total * 2) / 4;
    c.loads = c.type === 5 ? [front, total - front] : [Math.min(total, 28), 9];
    rebuild(c);
  }
  $('type').onchange = () => {
    changePlan(active(), val('type'));
    menu();
    transport();
  };
  for (const key of ['gate', 'bridge', 'slope', 'turn', 'hill', 'port', 'lock'])
    click(key, () => show(key, { position: 0, play: 1 }));
  for (const key of ['extend', 'sidelift', 'rail'])
    if ($(key)) click(key, () => show(key, { position: 0, play: 1 }));
  for (const key of ['end', 'neck', 'empty']) if ($(key)) click(key, () => show(key));
  click('full', transport);
  click('load', () => show('load', { position: 1, play: -1 }));
  click('unload', () => show('load', { position: 0, play: 1 }));
  click('close', () => show('lock'));
  click('door', () => (openDoor ? transport() : show('rear')));
  click('explode', () => (heave ? transport() : show('explode')));
  click('ghost', () => {
    if (['旋锁', '鹅颈'].includes(view) || mode === 'empty' || mode === 'extend') show('ghost');
    else if (!ghost && view === '整车' && mode === 'park' && single && !heave) show('ghost');
    else if (ghost && host.querySelector('[data-view="ghost"][aria-current]')) transport();
    else {
      ghost = !ghost;
      invalidate();
    }
  });
  click('pause', () => {
    if (dir) dir = 0;
    else if (!['park', 'empty'].includes(mode)) {
      if (atEnd()) t = resume > 0 ? 0 : 1;
      dir = resume;
    }
    invalidate();
  });
  $('time').oninput = () => {
    const position = val('time') / 1000;
    if (['park', 'empty'].includes(mode)) show('load', { position });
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
    if (!road) show(curve(), { position: 0.43, play: 1, follow: true });
    else {
      tracking = !tracking;
      fitKey = '';
      invalidate();
    }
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
