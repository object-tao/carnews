// RMG01–RMG12: rail-mounted gantry cranes and container transfer scenarios.
export function mount(canvas, { engine: kit, chassis: parts, yard, software, still, selectView }) {
  const { Be, L, _u, alloy, gu, iron, led, nickel, packParts, panel, rod, rt } = kit;
  const host = canvas.closest('.vr-studio');
  const TYPE = Number(host.dataset.gantry) - 1;
  const $ = (id) => document.getElementById('rmg-' + id),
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

  const { add, black, bolt, box, gold, gun, link, red, release, sides, steel, white, blue, silver } = rig;
  const equipment = yard.equipment(kit, parts, rig);
  const { strut } = parts.containerParts(kit, rig);
  const roadUnit = (row, shade) => equipment.roadUnit(row, shade, boxLen);
  const railUnit = (row, gauge) => equipment.railUnit(row, gauge, boxLen);
  const body = (g, col, x, y, z, w, h, d, r = 0.06) => panel(g, col, x, y, z, w, h, d, r);
  const glassTint = 0x233845,
    teal = 0x127378,
    dark = 0x182631,
    cream = 0xe6ede9,
    bk = 0x243340,
    L20 = 6.058,
    L40 = 12.192,
    sin = Math.sin;
  const cl = (a, b, x) => smooth((x - a) / (b - a)),
    mix = (x, y, q) => x + (y - x) * q,
    pct = (f) => (f * 100).toFixed(1) + '%';
  let fleet = [],
    selected = 0,
    single = !compare,
    view = '总览',
    t = 0,
    dir = 0,
    fitKey = '',
    oldTarget = null,
    ghost = false,
    heave = false,
    env,
    kind = 1,
    boxLen = L40,
    H = 2.591,
    level = 3;
  const active = () => fleet[selected];
  const yard12 = TYPE === 11,
    multi = TYPE === 8 || yard12,
    stacking = TYPE === 10,
    roadjob = TYPE === 9,
    dual = TYPE === 7 || TYPE === 8 || yard12,
    shade = [0xe68a18, 0x078781, 0x226399, 0xc13f2e, 0xeb9d21, 0x126e85],
    units = ['标准双梁', '单悬臂', '双悬臂', '多股道', '室内库', '自动化'],
    span = [20, 18, 18, 32, 22, 22],
    spacing = 15.3;

  let manualMode = false,
    anti = true,
    wide = false,
    locked = true,
    roof = false,
    labels = true,
    reach = null,
    act = 0;
  function brace(g, a, b, c, w, d = w) {
    let p = vec(...a),
      q = vec(...b),
      v = q.clone().sub(p),
      mid = p.clone().lerp(q, 0.5),
      o = box(g, c, mid.x, mid.y, mid.z, w, v.length(), d);
    o.quaternion.setFromUnitVectors(vec(0, 1, 0), v.normalize());
    return o;
  }
  function railings(g, x, y, z, len, along = false) {
    let a = add(g);
    a.position.set(x, y, z);
    if (along) a.rotation.y = pi / 2;
    for (let h of [0.48, 0.97]) rod(a, gold, 0, h, 0, 0.032, len, 'x', 7);
    for (let k = 0; k <= Math.ceil(len / 1.49); k++)
      rod(a, gold, (k / Math.ceil(len / 1.49) - 0.5) * len, 0.495, 0, 0.033, 0.996, 'y', 7);
    packParts(a);
  }
  function track(g, x, width, len, move = false) {
    let a = add(g);
    a.position.x = x;
    if (!move)
      for (let z = -len / 2; z < len / 2; z += 0.785) box(a, 0x877968, 0, 0.052, z, 2.56, 0.096, 0.241);
    for (let p of move ? [0] : sides) {
      let xx = move ? 0 : p * (width + 0.072) * 0.5;
      for (let [y, h, w] of [
        [0.116, 0.045, 0.174],
        [0.19, 0.14, 0.033],
        [0.271, 0.058, 0.072],
      ])
        box(a, y > 0.24 ? nickel : steel, xx, y, 0, w, h, len);
      if (move) box(a, 0x909ca3, 0, 0.048, 0, 0.69, 0.093, len);
    }
    packParts(a);
  }
  function bogie(g, s, k) {
    let a = add(g);
    a.position.z = k * g.userData.wheelZ;
    for (let j of [-1.5, -0.5, 0.5, 1.5]) {
      let z = j * 0.752;
      rod(a, iron, 0, 0.648, z, 0.349, 0.211, 'x', 28);
      for (let m of sides) {
        rod(a, bk, m * 0.121, 0.648, z, 0.374, 0.029, 'x');
        rod(a, nickel, m * 0.178, 0.648, z, 0.235, 0.065, 'x');
        rod(a, steel, m * 0.229, 0.648, z, 0.122, 0.067, 'x', 10);
      }
      box(a, gun, 0, 1.016, z, 0.466, 0.177, 0.657);
    }
    box(a, dark, 0, 1.196, 0, 0.659, 0.248, 3.464);
    box(a, gold, 0, 1.323, 0, 0.691, 0.118, 3.452);
    for (let z of [-0.77, 0.77]) {
      rod(a, steel, s * 0.443, 0.929, z, 0.242, 0.618, 'x');
      for (let t = 0; t < 7; t++) rod(a, bk, s * (0.338 + t * 0.061), 0.929, z, 0.259, 0.022, 'x', 12);
    }
    rod(a, iron, 0, 1.23, k * 1.926, 0.171, 0.456);
    for (let j = 0; j < 6; j++)
      box(a, j % 2 ? black : gold, s * 0.344, 1.174, (j - 2.5) * 0.405, 0.028, 0.194, 0.218).rotation.x =
        0.41;
    packParts(a);
  }
  function crane(g, id, no) {
    let rootG = add(g),
      col = shade[id],
      S = span[id],
      top = stacking ? 19.4 : id === 3 ? 16 : 14.8,
      left = id === 2 ? 6 : 0,
      right = id === 1 || id === 2 ? 6 : 0,
      len = S + left + right + 1.44,
      mid = (right - left) * 0.5;
    let bridge = add(rootG),
      cart = add(rootG),
      hoist = add(rootG),
      turn = add(hoist),
      frameG = add(turn),
      feet = [],
      lines = [],
      pins = [],
      extensions = [],
      drums = [],
      winding = add(cart);
    for (let s of sides) {
      let foot = add(rootG),
        gap = id === 1 || id === 2 ? 9.65 : 4.51;
      foot.userData.wheelZ = gap;
      feet.push({ foot, s });
      foot.position.x = (s * S) / 2;
      for (let k of sides) {
        bogie(foot, s, k);
        brace(foot, [0, 1.44, k * gap], [0, top - 0.5, k * 2.262], col, 0.816, 0.994);
        for (let j of [1.771, 3.21, top - 2.02]) {
          let z = k * (gap - ((gap - 2.262) * (j - 1.44)) / (top - 1.94));
          box(foot, steel, 0, j, z, 0.876, 0.122, 1.055);
          for (let q of [-0.36, 0.36]) bolt(foot, 0.416 * s, j + 0.048, z + q, 0.067);
        }
        box(foot, steel, 0, top - 0.116, k * 2.23, 1.168, 0.41, 1.604);
        link(foot, gun, [0, top - 4.59, k * 3], [0, top - 1.66, -k * 2.604], 0.083);
      }
      box(foot, col, 0, 1.817, 0, 0.824, 0.739, gap * 2 + 1.35);
      box(foot, col, 0, top - 1.09, 0, 0.723, 0.754, 5.11);
      if (s < 0) {
        for (let a of [-0.33, 0.33])
          rod(foot, iron, -0.548, top / 2 + 0.766, gap + 0.016 + a, 0.038, top - 1.29, 'y');
        for (let h = 1.69; h < top + 1.08; h += 0.355) rod(foot, alloy, -0.547, h, gap + 0.016, 0.031, 0.73);
        for (let h = 2.55; h < top; h += 1.13) {
          link(
            foot,
            iron,
            [0, h, gap - ((gap - 2.262) * (h - 1.44)) / (top - 1.94)],
            [-0.53, h, gap - 0.303],
            0.044,
          );
        }
        box(foot, gun, -0.6, 2.09, -1.21, 0.422, 0.77, 0.621);
        rod(foot, dark, -0.61, 2.85, -1.21, 0.804, 0.519, 'x', 40);
        for (let q of [-0.352, 0.352]) rod(foot, iron, -0.61 + q, 2.85, -1.21, 0.958, 0.109, 'x', 48);
        for (let j = 0; j < 8; j++)
          rod(foot, 0x803e21, -0.861 + j * 0.07, 2.85, -1.21, 0.849, 0.034, 'x', 32);
        link(foot, black, [-0.974, 2.64, -1.9], [-0.974, 0.201, -2.573], 0.065);
      } else {
        box(foot, cream, 0.679, 2.814, 0, 0.634, 1.242, 2.461);
        for (let j = 0; j < 12; j++) box(foot, gun, 1.005, 2.548 + 0.058 * j, 0.57, 0.017, 0.033, 0.753);
      }
      packParts(foot);
    }
    for (let k of sides) {
      let z = k * 2.238;
      box(bridge, col, mid, top + 0.77, z, len, 1.57, 1.04);
      for (let h of [0, 1.548]) box(bridge, bk, mid, top + h, z, len, 0.109, 1.135);
      for (let x = mid - len / 2 + 0.26; x < mid + len / 2; x += 1.422)
        for (let j of sides) box(bridge, col, x, top + 0.762, z + 0.539 * j, 0.088, 1.483, 0.087);
      box(bridge, nickel, mid, top + 1.709, z, len, 0.154, 0.131);
      box(bridge, gun, mid, top + 1.386, z + k * 0.93, len, 0.105, 1.119);
      railings(bridge, mid, top + 1.44, z + k * 1.427, len);
      for (let s of sides) {
        box(bridge, steel, mid + s * (len / 2 - 0.132), top + 1.655, z, 0.232, 0.665, 0.862);
        rod(bridge, black, mid + s * (len / 2 - 0.326), top + 1.782, z, 0.133, 0.319, 'x');
      }
      for (let i = -2; i <= 2; i++)
        box(bridge, led, mid + (i * len) / 5, top - 0.128, z, 0.586, 0.121, 0.358);
      if (id === 5)
        for (let i = -3; i <= 3; i++) {
          box(bridge, white, i * 2.57, top - 0.231, z, 0.287, 0.233, 0.259);
          rod(bridge, black, i * 2.57, top - 0.398, z, 0.106, 0.148, 'y');
        }
    }
    for (let j of [-1, 1]) {
      box(bridge, col, mid + j * (len / 2 - 0.55), top + 0.75, 0, 0.788, 1.339, 4.49);
      for (let s of sides) {
        rod(cart, iron, j * 1.39, 2.094, s * 2.24, 0.301, 0.237);
        rod(cart, nickel, j * 1.39, 2.094, s * 2.38, 0.181, 0.041);
      }
      box(cart, gun, 0, 2.339, j * 2.154, 3.75, 0.297, 0.496);
      box(cart, steel, j * 1.512, 2.406, 0, 0.471, 0.254, 4.358);
      let drum = add(winding);
      drum.position.set(0, 3.128, j * 0.786);
      drums.push(drum);
      rod(drum, iron, 0, 0, 0, 0.461, 2.41, 'x', 36);
      for (let i = -9; i <= 9; i++) rod(drum, alloy, i * 0.112, 0, 0, 0.473, 0.044, 'x', 28);
      for (let s of sides) rod(drum, col, s * 1.129, 0, 0, 0.57, 0.106, 'x', 36);
      box(drum, white, 0, 0.47, 0, 1.9, 0.037, 0.095);
      packParts(drum);
      box(winding, blue, 1.513, 3.126, j * 0.792, 0.633, 0.893, 0.924);
      rod(winding, teal, -1.481, 3.126, j * 0.792, 0.391, 0.71, 'x');
    }
    box(cart, col, 0, 2.546, 0, 3.811, 0.157, 4.65);
    railings(cart, 0, 2.61, -2.446, 3.998);
    railings(cart, 0, 2.61, 2.487, 3.998);
    for (let k of sides) box(cart, bk, k * 0.742, 1.119, 4.142, 0.146, 3.278, 0.157);
    box(cart, iron, 0, 2.401, 3.47, 1.905, 0.22, 2.999);
    if (id !== 5) {
      body(cart, col, 0, -0.64, 4.111, 2.123, 0.56, 1.847);
      body(cart, glassTint, 0, 0.413, 4.111, 1.989, 1.62, 1.738);
      body(cart, cream, 0, 1.248, 4.111, 2.13, 0.167, 1.89);
      for (let s of [-0.93, 0, 0.93]) box(cart, bk, s, 0.386, 4.994, 0.06, 1.699, 0.074);
    } else {
      body(cart, cream, 0, 1.714, 4.123, 1.65, 1.12, 1.012);
      for (let i of sides) rod(cart, black, i * 0.453, 1.041, 4.123, 0.198, 0.468, 'y');
    }
    for (let s of sides)
      for (let j of sides) {
        rod(cart, gun, s * 0.978, 1.94, j * 1.452, 0.32, 0.215, 'x');
        rod(hoist, steel, s * 0.651, 0.871, j * 1.523, 0.244, 0.221, 'x');
        for (let d of sides) lines.push({ s, j, d, fn: strut(rootG, 0x253344, 0.029, true) });
      }
    box(hoist, bk, 0, 0.655, 0, 1.716, 0.309, 3.643);
    rod(hoist, gun, 0, 0.486, 0, 0.677, 0.264, 'y', 40);
    rod(turn, nickel, 0, 0.364, 0, 0.615, 0.098, 'y');
    box(frameG, dark, 0, 0.247, 0, 1.252, 0.341, 5.817);
    for (let s of sides) {
      let beam = add(frameG),
        slide = add(frameG);
      extensions.push({ s, beam, slide });
      box(beam, gold, s * 0.324, 0.177, 0, 0.441, 0.278, 1);
      box(slide, gold, 0, 0.155, 0, 2.43, 0.294, 0.332);
      for (let j of sides) {
        let pin = add(slide);
        pin.position.set(j * 1.13, 0, 0);
        pins.push(pin);
        rod(pin, nickel, 0, 0.049, 0, 0.035, 0.264, 'y');
        box(pin, red, 0, -0.073, 0, 0.071, 0.058, 0.129);
        rod(pin, gun, 0, 0.133, 0, 0.059, 0.046, 'y', 6);
        box(pin, red, 0.113, 0.17, 0, 0.269, 0.042, 0.038);
        box(slide, iron, j * 1.129, 0.091, 0, 0.187, 0.218, 0.292);
        rod(slide, teal, j * 0.819, 0.361, 0, 0.068, 0.122, 'y');
        box(slide, gold, j * 1.239, 0.012, 0.067 * s, 0.044, 0.213, 0.259).rotation.z = j * 0.33;
      }
    }
    for (let b of [bridge, cart, winding, turn, hoist, frameG]) packParts(b);
    return {
      id,
      rootG,
      bridge,
      cart,
      hoist,
      turn,
      frameG,
      feet,
      lines,
      pins,
      extensions,
      drums,
      winding,
      S,
      top,
      col,
      no,
      left,
      right,
    };
  }

  let roofPanels,
    hall,
    cargoPool = {},
    jobTime = 28;
  const rx = 6.54,
    Z = 22.95,
    stopZ = 54.3;
  function freight(parent, color) {
    let key = color % 6;
    if (!cargoPool[key]) {
      let a = equipment.makeBox(new rt(), key, boxLen, H);
      a.goods.visible = false;
      cargoPool[key] = a.g;
    }
    let o = cargoPool[key].clone();
    parent.add(o);
    return o;
  }
  function buildHall(g) {
    hall = add(g);
    roofPanels = add(g);
    for (let s of sides) {
      for (let j = -4; j <= 4; j++) {
        let z = j * 6;
        box(hall, steel, 14 * s, 11, z, 0.38, 22, 0.38);
        brace(hall, [s * 14, 21.85, z], [0, 25.4, z], blue, 0.427, 0.27);
        brace(hall, [s * 14, 18.23, z], [s * 10, 22.84, z], gun, 0.25);
        box(hall, blue, 0, 21.79, z, 28.13, 0.209, 0.184);
      }
      box(roofPanels, silver, 7 * s, 23.72, 0, 14.62, 0.178, 49).rotation.z = -s * 0.248;
      for (let k = 0; k < 4; k++) box(roofPanels, glassTint, 14 * s, 4.42 + k * 4.36, 0, 0.088, 1.27, 47);
    }
    packParts(hall);
  }
  function tower(g, x, z, w, d, h) {
    let b = add(g);
    b.position.set(x, 0, z);
    box(b, white, 0, h / 2, 0, w, h, d);
    box(b, blue, 0, h + 0.14, 0, w + 0.4, 0.321, d + 0.4);
    for (let s of sides)
      for (let i = 1; i <= Math.floor(h / 2.8); i++) {
        box(b, glassTint, (s * w) / 2, i * 2.71 - 0.8, 0, 0.091, 1.341, d - 0.41);
        box(b, glassTint, 0, i * 2.71 - 0.8, (s * d) / 2, w - 0.383, 1.341, 0.091);
        for (let j = 1; j < d - 1; j += 1.651)
          box(b, alloy, (s * w) / 2, i * 2.71 - 0.8, j - d / 2, 0.112, 1.44, 0.114);
      }
    for (let k of sides) box(b, alloy, k * w * 0.241, h + 0.594, 0, 1.786, 0.806, 2.147);
    packParts(b);
  }
  function terminal(g) {
    let ground = add(g);
    box(ground, 0x89969e, 2, -0.121, 0, 62, 0.221, 148);
    for (let x of [-13, 14.3, 19.4, 25.6])
      for (let z = -60; z < 60; z += 4) box(ground, white, x, 0.009, z, 0.112, 0.016, 2.241);
    for (let z = -59; z <= 60; z += 4) {
      box(ground, bk, -17, 0.976, z, 0.09, 1.952, 0.09);
      for (let y of [0.39, 1.65]) box(ground, steel, -17, y, z, 0.089, 0.076, 4.14);
    }
    for (let z of [-51, -9, 29, 54])
      for (let x of [-15, 17]) {
        rod(ground, steel, x, 6, z, 0.113, 12, 'y');
        box(ground, gun, x, 12, z, 2.178, 0.64, 0.234);
        for (let i = -2; i < 3; i++) box(ground, led, x + i * 0.418, 12, z + 0.139, 0.363, 0.497, 0.051);
      }
    for (let x of [3.75, 9.29]) {
      box(ground, teal, x, 3.44, -47, 0.435, 6.88, 0.428);
      for (let i = 0; i < 5; i++)
        box(ground, i % 2 ? gold : iron, x, 0.291 + i * 0.381, -47, 0.462, 0.37, 0.453);
    }
    box(ground, blue, 6.52, 6.98, -47, 6.255, 0.544, 1.233);
    tower(g, 15, -47, 5.8, 7, 5.7);
    tower(g, -22, 10, 8, 16, 11.8);
    for (let x of [21, 24.15, 27.36])
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 1 + ((j + Math.round(x)) % 3); k++) {
          let o = freight(g, j + k + Math.round(x));
          o.position.set(x, H * k, -31 + j * 14.3);
        }
    for (let z of [-26, 14]) {
      let r = add(g);
      r.position.set(18.23, 0, z);
      r.rotation.y = -pi / 2;
      roadUnit(r, true);
    }
    packParts(ground);
  }
  function station(id) {
    let baseG = add(env),
      worldG = add(baseG),
      count = multi ? 6 : TYPE === 7 ? 3 : 1,
      spread = span[id],
      extent = multi ? 109 : TYPE === 7 ? 68 : 46;
    let st = {
      base: baseG,
      g: worldG,
      id,
      count,
      cranes: [],
      cargo: [],
      row: [],
      start: -3.22,
      finish: 3.22,
      zs: [],
      extent,
    };
    let tarmac = add(worldG);
    if (yard12) terminal(worldG);
    else if (!compare) box(tarmac, 0x8897a1, 0, -0.134, 0, spread + 24, 0.243, extent + 3);
    else {
      let m = gu({ y: 0, radius: 13.5 });
      m.traverse((o) => {
        if (o.name === 'baseMount_ring') o.visible = false;
      });
      worldG.add(m);
    }
    for (let s of sides) {
      track(worldG, (s * spread) / 2, 0, extent, true);
      for (let k of sides)
        box(tarmac, red, (s * spread) / 2, 0.611, k * (extent * 0.5 - 0.59), 0.586, 0.642, 0.311);
    }
    if (id === 4) buildHall(worldG);
    if (roadjob) {
      st.start = -5.4;
      st.finish = 3.22;
    }
    if (stacking) {
      st.start = -4.5;
      st.finish = 4.48;
    }
    if (id === 1) st.finish = 11.7;
    if (id === 2 && !roadjob) {
      st.start = -11.7;
      st.finish = 11.7;
    }
    if (id === 3 && !compare && !multi)
      for (let q of [-10.14, 10.14]) {
        track(worldG, q, 1.435, extent);
        for (let j of [-1, 0, 1]) {
          let r = add(worldG);
          r.position.set(q, 0, j * spacing);
          r.rotation.y = pi / 2;
          railUnit(r, 1.435);
        }
      }
    let tracksHere = !compare && !stacking;
    const train1 = add(worldG),
      train2 = add(worldG);
    st.train1 = train1;
    st.train2 = train2;
    if (tracksHere) {
      if (!roadjob) track(worldG, st.start, 1.435, extent);
      track(worldG, st.finish, 1.52, extent);
    }
    for (let i = 0; i < count; i++) {
      let z = (i - (count - 1) / 2) * spacing;
      st.zs.push(z);
      let o = freight(worldG, i + id + 1);
      st.cargo.push(o);
      if (tracksHere)
        for (let s of [0, 1]) {
          if (!s && roadjob) continue;
          let row = add(s ? train2 : train1);
          row.position.set(s ? st.finish : st.start, 0, z);
          row.rotation.y = pi / 2;
          railUnit(row, s ? 1.52 : 1.435);
          for (let k of sides) box(row, gun, k * 7.481, 0.873, 0, 0.479, 0.286, 0.358);
        }
    }
    if (yard12 || roadjob) {
      let roadG = add(worldG);
      roadG.position.x = yard12 ? rx : st.start;
      roadG.rotation.y = -pi / 2;
      st.truck = roadUnit(roadG, false);
      st.roadG = roadG;
      for (let s of sides)
        for (let z = -extent / 2; z < extent / 2; z += 3.2)
          box(tarmac, white, roadG.position.x + 1.91 * s, 0.009, z, 0.098, 0.018, 1.827);
      if (yard12) {
        reach = equipment.make(2, 0);
        reach.ground.visible = false;
        reach.base.position.set(3.43, 0, stopZ);
        worldG.add(reach.base);
        for (let i = 0; i < 2; i++) {
          let q = freight(worldG, 5 - i);
          q.position.set(10.17, i * H, stopZ);
        }
      }
    }
    if (stacking) {
      for (let i = 0; i < level - 1; i++) {
        let b = freight(worldG, i + 3);
        b.position.set(st.finish, H * i, 0);
      }
      for (let x of [-4.5, 0, 4.48])
        for (let z of [-15, 15])
          for (let j = 0; j < (x === 0 ? 2 : 1); j++) {
            let b = freight(worldG, j + Math.round(x + 6));
            b.position.set(x, H * j, z);
          }
    }
    for (let i = 0; i < (multi ? 2 : 1); i++) st.cranes.push(crane(worldG, id, i));
    packParts(tarmac);
    return st;
  }
  function rebuild() {
    if (env) release(env);
    env = add();
    cargoPool = {};
    fleet = [];
    let ids = compare
      ? [0, 1, 2, 3, 4, 5]
      : [TYPE < 6 ? TYPE : TYPE === 7 ? 0 : TYPE === 8 ? 3 : roadjob ? 2 : stacking ? 5 : 3];
    for (let id of ids) fleet.push(station(id));
    jobTime = yard12 ? 61 : TYPE === 8 || TYPE === 7 ? 76 : 32;

    fitKey = '';
  }
  function sequence(c) {
    let x = mix(3.11, 6.74, cl(0.61, 0.79, t)),
      d = cl(0.6, 0.8, t) * 0.92 * (1 - cl(0.86, 0.98, t)),
      h = 1.34 + 6.72 * cl(0.54, 0.61, t) + (H * 2 - 8.06) * cl(0.79, 0.846, t);
    let y = h + H + 1.25 + 2.51 * (1 - cl(0.452, 0.526, t) + cl(0.88, 0.957, t));
    return {
      drive: d,
      run: x - d - c.pivot.x,
      dy: y - c.pivot.y,
      lock: cl(0.526, 0.54, t) - cl(0.85, 0.879, t),
      boxX: x,
      boxY: h,
      boxZ: 0,
      side: 0,
      yaw: 0,
      loaded: t >= 0.54 && t < 0.85,
      leg: cl(0.49, 0.53, t) - cl(0.578, 0.609, t),
      steer: 0,
    };
  }
  function roll(st, z, lock) {
    let r = st.truck;
    st.roadG.position.z = z;
    for (let w of r.wheels) w.rotation.z = z / 0.423;
    for (let w of r.truck.children) if (w.userData.r) w.rotation.z = z / w.userData.r;
    for (let l of r.locks) if (l.live) l.stem.rotation.y = (lock * pi) / 2;
  }
  function cycle(st, c, n, u, from, to, z, prior) {
    let A = roadjob ? 1.34 : stacking || compare ? 0 : 1.35,
      B = stacking ? (level - 1) * H : yard12 && !c.no ? 1.34 : compare ? 0 : 1.35;
    let up = Math.max(A, B) + 2.45,
      l = cl(0.29, 0.413, u),
      d = cl(0.62, 0.739, u),
      m = cl(0.414, 0.618, u),
      back = cl(0.824, 0.993, u),
      lower = cl(0.136, 0.229, u);
    let y = mix(A, up, l) + (B - up) * d,
      x = mix(from, to, m);
    let f = (u - 0.412) / 0.21,
      envelope = f > 0 && f < 1 ? sin(pi * f) ** 2 : 0;
    let sway = (anti ? 0.068 : 0.762) * envelope * sin(f * 3.8 * pi);
    let tx = mix(from, to, m - back),
      tz = mix(prior, z, cl(0.019, 0.137, u)),
      cartY = y + H + 2.21 * (1 - lower + cl(0.812, 0.913, u));
    let a = {
      x: tx,
      z: tz,
      y: cartY,
      sway,
      rot: 0,
      spin: cl(0.23, 0.285, u) - cl(0.746, 0.795, u),
      loaded: u >= 0.29 && u < 0.743,
      breadth: boxLen,
      move: m,
      progress: u,
    };
    if (n >= 0) {
      let obj = st.cargo[n];
      obj.position.set(x + sway, y, z);
      if (roadjob && u < 0.23) obj.position.z = st.roadG.position.z;
      if (dual && u < 0.21) obj.position.z += st.train1.position.z;
      if (!yard12 && dual && u > 0.82) obj.position.z += st.train2.position.z;
    }
    return a;
  }
  function operate(c, a) {
    let E = heave ? 1 : 0;
    c.rootG.position.z = a.z;
    c.bridge.position.y = 1.93 * E;
    for (let { foot, s } of c.feet) foot.position.x = s * (c.S / 2 + E * 1.8);
    c.cart.position.set(a.x, c.top + E * 4.2, 0);
    c.winding.position.y = 1.37 * E;
    for (let drum of c.drums) drum.rotation.x = a.y * 2.47;
    c.hoist.position.set(a.x + a.sway, a.y + E * 0.57, 0);
    c.turn.rotation.y = a.rot;
    c.frameG.position.y = -E * 0.811;
    for (let { beam, slide, s } of c.extensions) {
      beam.scale.z = a.breadth / 2 - 0.115;
      beam.position.z = (beam.scale.z * s) / 2;
      slide.position.z = (a.breadth / 2 - 0.099) * s;
    }
    for (let p of c.pins) p.rotation.y = (a.spin * pi) / 2;
    for (let { s, j, d, fn } of c.lines)
      fn(
        vec(a.x + 0.977 * s, c.top + 1.91 + E * 4.2, j * 1.45 + d * 0.243),
        vec(a.x + a.sway + 0.651 * s, a.y + 0.871 + E * 0.57, j * 1.523 + d * 0.204),
      );
    // Static reactions, with each corner distributed across four wheels.
    let mass = val('weight'),
      rated = val('limit'),
      dead = 88 + c.S * 2.45 + 1.4 * (c.left + c.right),
      hoist = 8 + (a.loaded ? mass : 0),
      moving = hoist + 23;
    let moment = 23 * a.x + hoist * (a.x + a.sway) + 1.4 * (c.right - c.left) * (c.S * 0.5 + 3);
    let right = (dead + moving) / 2 + moment / c.S;
    let loads = [dead + moving - right, right].flatMap((v) => [v / 2, v / 2]);
    c.data = {
      ...a,
      loads,
      dead,
      total: dead + moving,
      util: a.loaded ? mass / rated : 0,
      force: loads.map((v) => (v * 9.81) / 4),
      rope: Math.hypot(c.top + 1.039 - a.y, a.sway),
    };
  }
  function refresh(st, i) {
    let grid = compare && !single;
    st.base.visible = grid || i === selected;
    if (!st.base.visible) return;
    st.base.position.set(grid ? (i % 2) * 52 - 26 : 0, 0, grid ? (Math.floor(i / 2) - 1) * 40 : 0);
    if (hall && st.id === 4) {
      roofPanels.visible = roof;
      hall.visible = !['轨距', '小车', '跟随'].includes(view);
      if (!hall.visible) roofPanels.visible = false;
    }
    // Each crane handles three groups between entry and departure.
    let q = clamp((t - 0.067) / 0.868) * 3,
      j = Math.min(2, Math.floor(q));
    st.train1.position.z = dual && !yard12 ? -12 * (1 - cl(0, 0.067, t)) : 0;
    st.train2.position.z = dual && !yard12 ? 12 * cl(0.94, 1, t) : 0;
    if (roadjob) roll(st, -18 * (1 - cl(0, 0.14, t)) + 18 * cl(0.83, 1, t), 1 - cl(0.14, 0.19, t));
    if (yard12) {
      equipment.poseStacker(reach, sequence(reach), boxLen);
      roll(
        st,
        mix(-Z, stopZ, cl(0.35, 0.49, t)) + 22 * cl(0.9, 1, t),
        cl(0.29, 0.35, t) - cl(0.491, 0.525, t),
      );
    }
    st.cargo.forEach((o, n) => {
      let done = dual && !yard12 && n % 3 < j;
      o.position.set(done ? st.finish : st.start, 1.35, st.zs[n] + (done ? st.train2 : st.train1).position.z);
      o.rotation.y = pi / 2;
    });
    for (let c of st.cranes) {
      let n = yard12 ? 1 + 3 * c.no : dual ? j + 3 * c.no : 0,
        u = yard12 ? clamp(c.no ? (t - 0.11) / 0.52 : t / 0.35) : dual ? q - j : t,
        z = st.zs[n],
        o = st.cargo[n];
      let a = cycle(
        st,
        c,
        n,
        u,
        st.start,
        yard12 && !c.no ? rx : st.finish,
        z,
        z - (j && dual && !yard12 ? spacing : 5),
      );
      if (yard12 && !c.no && t > 0.35)
        o.position.set(
          t >= 0.49 ? 3.43 + reach.state.boxX : rx,
          t >= 0.49 ? reach.state.boxY : 1.34,
          Math.min(stopZ, st.roadG.position.z),
        );
      if (manualMode && c.no === act) {
        a = {
          x: val('mx'),
          z: (multi ? (c.no ? Z : -Z) : 0) + val('mz'),
          y: val('my'),
          rot: (val('mr') * pi) / 180,
          spin: +locked,
          loaded: locked,
          sway: 0,
          breadth: val('mw'),
          progress: 0,
        };
        o.position.set(st.start, compare || stacking ? 0 : 1.35, z);
        if (locked) {
          o.position.set(a.x, a.y - H, a.z);
          o.rotation.y += a.rot;
        }
      }
      operate(c, a);
      for (let { slide } of c.extensions)
        for (let child of slide.children) if (child.isMesh) child.visible = view !== '旋锁';
    }
    st.base.updateMatrixWorld(true);
  }
  function cameraFit() {
    let c = active().cranes[act],
      b = c.data,
      a = canvas.clientWidth / canvas.clientHeight,
      p = vec(0, 7, 0),
      d = vec(0.77, 0.53, 1),
      w = 46,
      h = 34;
    if (dual || roadjob || stacking) {
      d = vec(1, 0.8, 0.42);
      w = yard12 ? 163 : multi ? 124 : dual ? 86 : 65;
      h = yard12 ? 105 : multi ? 76 : dual ? 54 : 47;
      p.y = 4;
    }
    if (compare && !single) {
      d = vec(0.04, 1, 1);
      w = 118;
      h = 116;
    }
    if (view === '俯视') {
      d = vec(0.001, 1, 0.0001);
      h = multi ? 140 : compare && !single ? 127 : dual ? 82 : 60;
    }
    if (view === '跟随') {
      p = yard12 && !act && t > 0.35 ? world(active().cargo[1], 0, 2) : world(c.hoist, 0, -1);
      d = vec(1, 0.55, 0.6);
      w = 31;
      h = 19;
    }
    if (view === '小车') {
      p = world(c.cart, 0, 1);
      w = 14;
      h = 10;
    }
    if (view === '旋锁') {
      p = world(c.pins[3]);
      d = vec(1, 0.49, 1);
      w = 1.65;
      h = 1.21;
    }
    if (view === '轮组') {
      p = world(c.feet[1].foot, 0, 1, c.feet[1].foot.userData.wheelZ);
      w = 9;
      h = 6;
    }
    if (view === '轨距') {
      p = vec((active().start + active().finish) / 2, 0, multi ? 49 : dual ? 26 : 10);
      d = vec(0, 1, 0.37);
      w = Math.abs(active().start - active().finish) + 6;
      h = 8;
    }
    if (view === '正面吊') {
      p = vec(6, 5, stopZ);
      w = 33;
      h = 22;
      d = vec(-0.66, 0.61, 1);
    }
    if (view === '骨架车') {
      p = vec(active().roadG.position.x, 3, active().roadG.position.z);
      d = vec(0.97, 0.54, 0.68);
      w = 32;
      h = 21;
    }
    if (active().id === 4 && single && ['总览', '俯视'].includes(view)) {
      w = 61;
      h = 48;
      p.y = 11;
    }
    camera.near = view === '旋锁' ? 244.2 : view === '轮组' ? 239 : 0.1;

    if (canvas.clientHeight < 520) h *= canvas.clientHeight / Math.max(150, canvas.clientHeight - 90);
    let key = [view, selected, single, act].join(),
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
    let st = active(),
      c = st.cranes[act],
      b = c.data,
      W = canvas.clientWidth,
      V = canvas.clientHeight,
      out = '';

    const boxes = [];
    function tagAt(p, label, col = '#173955') {
      p.project(camera);
      const small = W < 540,
        fs = small ? 10 : 12,
        w =
          Math.ceil(
            label.replace(/[ -~]/g, '').length * fs + (label.match(/[ -~]/g) || []).length * fs * 0.58,
          ) + (small ? 10 : 18),
        h = small ? 19 : 23;
      const x = ((1 + p.x) * W) / 2,
        y = ((1 - p.y) * V) / 2;
      if (x < 0 || y < 0 || x > W || y > V) return;
      let left = Math.max(5, Math.min(W - w - 5, x - w / 2));
      const grid = compare && !single;
      if (grid) left = x < W / 2 ? Math.min(left, W / 2 - w - 3) : Math.max(left, W / 2 + 3);
      // Keep labels apart and leave room for the view controls.
      const topLimit = small ? 49 : 56;
      const top = [grid && small ? -h - 3 : -h - 10, 9, -2 * h - 15, h + 14, -3 * h - 20, 2 * h + 19]
        .map((d) => y + d)
        .find(
          (a) =>
            a >= topLimit &&
            a + h < V - 41 &&
            boxes.every(
              (r) => left + w + 4 < r.x || left > r.x + r.w + 4 || a + h + 3 < r.y || a > r.y + h + 3,
            ),
        );
      if (top === undefined) return;
      boxes.push({ x: left, y: top, w });
      out +=
        '<g><path stroke="' +
        col +
        '" d="M' +
        x +
        ' ' +
        y +
        'L' +
        (left + w / 2) +
        ' ' +
        (top + h / 2) +
        '"/><circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="3" fill="#f79228" stroke="white"/><rect x="' +
        left +
        '" y="' +
        top +
        '" width="' +
        w +
        '" height="' +
        h +
        '" rx="5" fill="' +
        col +
        '" opacity=".94"/><text x="' +
        (left + w / 2) +
        '" y="' +
        (top + h / 2 + fs * 0.35) +
        '" fill="white" font-size="' +
        fs +
        '" text-anchor="middle">' +
        label +
        '</text></g>';
    }
    if (labels && view === '轨距') {
      for (let [x, l] of [
        [st.start, '准轨 1435 mm'],
        [st.finish, '宽轨 1520 mm'],
      ])
        tagAt(vec(x, 0.31, multi ? 49 : dual ? 26 : 10), l);
    } else if (labels) {
      if (view === '总览' || view === '俯视') {
        if (compare && !single)
          fleet.forEach((s, i) =>
            tagAt(world(s.base, 0, 21), units[i] + (W < 540 ? ' ' : ' · ') + span[i] + ' m'),
          );
        else {
          for (let k of st.cranes)
            tagAt(
              world(k.cart, 0, 4),
              (k.no ? 'B' : 'A') + ' 机 · ' + (k.data.loaded ? val('weight') + ' t' : '空钩'),
              '#077771',
            );
          if (yard12) {
            tagAt(vec(24, 7, -14), '集装箱堆场');
            tagAt(vec(5, 11, stopZ), '正面吊');
            tagAt(vec(-22, 12, 10), '调度中心');
            tagAt(vec(7, 8, -47), '公路闸口');
          } else if (!stacking && !compare) {
            tagAt(vec(st.start, 1, dual ? st.extent * 0.39 : 11), roadjob ? '公路装卸区' : '准轨 1435');
            tagAt(vec(st.finish, 1, dual ? st.extent * 0.39 : 11), '宽轨 1520', '#a45021');
          }
        }
      }
      if (view === '小车') tagAt(world(c.cart, 0, 2), '起升卷筒');
      if (view === '旋锁') tagAt(world(c.pins[3], 0, 0.23), '旋锁 ' + Math.round(b.spin * 90) + '°');
    }
    if (out || svg.firstChild) svg.innerHTML = out;
  }

  function render(dt) {
    if (dir) {
      t = clamp(t + (dir * dt * val('speed')) / jobTime);
      if (t === 1 || t === 0) dir = 0;
    }
    fleet.forEach(refresh);
    cameraFit();
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    overlay();
    let c = active().cranes[act],
      b = c.data,
      f = b.progress;
    let step = stages.filter(([v]) => t >= v).pop() || stages[0];

    const phase = manualMode
      ? '手动操控'
      : yard12
        ? step[1]
        : dual && t < 0.067
          ? '准轨入场'
          : dual && t > 0.935
            ? '宽轨发车'
            : (dual ? '第 ' + Math.min(3, 1 + Math.floor(clamp((t - 0.067) / 0.868) * 3)) + ' 组 · ' : '') +
              (f < 0.136
                ? '大车定位'
                : f < 0.23
                  ? '落吊具'
                  : f < 0.29
                    ? '锁箱'
                    : f < 0.414
                      ? '起升'
                      : f < 0.62
                        ? '跨区横移'
                        : f < 0.74
                          ? '落箱'
                          : f < 0.82
                            ? '解锁'
                            : '回程');
    txt('phase', phase);
    txt('percent', Math.round(100 * t) + '%');
    $('time').value = t * 1000;

    txt('span', c.S + ' m');
    txt('load', (b.loaded ? val('weight') : 0) + ' t');
    txt('status', b.spin > 0.99 ? '已锁止' : b.spin > 0 ? '旋转中' : '未锁止');
    if (compare) txt('chosen', '当前数据 · ' + units[selected]);
    if (multi) txt('chosen', '当前数据 · ' + (act ? 'B' : 'A') + ' 机');
    $('caption').hidden = false;
    txt(
      'caption',
      view === '轨距'
        ? '两轨内侧间距相差 85 mm　·　独立线路'
        : heave
          ? '分解示意　/　支腿 · 主梁 · 小车 · 吊具'
          : compare && !single
            ? '六种设备同步运行　·　可选择单机'
            : (multi && !yard12 ? (act ? 'B' : 'A') + ' 机　/　' : '') +
              phase +
              '　·　' +
              (anti ? '防摆开启' : '自由摆动'),
    );

    for (const [k, value] of Object.entries({
      z: fmt(b.z),
      x: fmt(b.x),
      y: fmt(b.y),
      breadth: fmt(b.breadth),
      sway: Math.round(1000 * b.sway) + ' mm',
      spin: Math.round(b.spin * 90) + '°',
    }))
      txt(k, value);
    let warn = b.util > 1 || Math.min(...b.loads) < 0;
    txt(
      'warning',
      (warn ? '超限示意' : '载荷率') + ' ' + pct(b.util) + '　总支承 ' + b.total.toFixed(1) + ' t',
    );
    $('warning').style.color = warn ? '#c13524' : '#087970';

    for (const [i, load] of b.loads.entries()) {
      txt('load' + i, load.toFixed(1) + ' t · ' + b.force[i].toFixed(1) + ' kN/轮');
      $('meter' + i).value = load;
    }
    for (const [k, v] of Object.entries({
      anti,
      explode: heave,
      glass: ghost,
      manual: manualMode,
      lock: manualMode ? locked : b.spin > 0.99,
      extend: wide && manualMode,
      start: dir > 0,
      reverse: dir < 0,
      labels,
      roof,
    })) {
      const button = $(k);
      if (button) pressed(button, v);
    }
    for (const el of picks) pressed(el, +el.dataset.rmgPick === selected);
    for (const [i, el] of stepButtons.entries()) pressed(el, !manualMode && stages[i] === step);
    $('motion').hidden = !manualMode;
    $('pause').disabled = !dir;
    if (dir) invalidate();
  }

  const click = (k, f) => {
    const el = $(k);
    if (el) el.onclick = f;
  };
  const picks = host.querySelectorAll('[data-rmg-pick]');
  const stages = yard12
    ? [
        [0, '铁路就位'],
        [0.18, 'A 机装车'],
        [0.35, '骨架车转运'],
        [0.49, '正面吊接箱'],
        [0.61, '起升前移'],
        [0.79, '堆场落箱'],
        [0.88, '设备撤离'],
        [1, '作业完成'],
      ]
    : dual
      ? [
          [0, '准轨入场'],
          [0.21, '首组换装'],
          [0.5, '中段换装'],
          [0.79, '末组换装'],
          [0.94, '宽轨离场'],
          [1, '完成'],
        ]
      : [
          [0, '就位'],
          [0.28, '锁箱'],
          [0.4, '起吊'],
          [0.51, '横移'],
          [0.74, '落箱'],
          [1, '回程完成'],
        ];

  const stepButtons = stages.map(([time, label]) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = label;
    el.onclick = () => jump(time);
    $('steps').append(el);
    return el;
  });
  const sliders = ['weight', 'limit', 'mz', 'mx', 'my', 'mr', 'mw'];
  const views = {
    all: '总览',
    top: '俯视',
    follow: '跟随',
    second: '跟随',
    trolley: '小车',
    lock: '旋锁',
    wheels: '轮组',
    gauge: '轨距',
    truck: '骨架车',
    reach: '正面吊',
  };
  let pickOne = false;
  function changeView(key) {
    fitKey = '';
    view = views[key] || '总览';
    if (compare) {
      if (key === 'all') single = pickOne;
      else if (key !== 'top') single = true;
      pickOne = false;
    }
    if (key === 'follow' || key === 'second') act = key === 'second' ? 1 : 0;
    if (key === 'all') act = 0;
    if (key === 'explode') {
      dir = 0;
      manualMode = false;
    }
    heave = key === 'explode';
    if ((key === 'glass' || key === 'all') && ghost !== (key === 'glass')) {
      ghost = key === 'glass';
      tint();
    }
    if (key === 'hall') roof = true;
    if (key === 'all') roof = false;
  }
  function overview() {
    pickOne = single;
    selectView('all');
  }
  function jump(x) {
    if (heave) overview();
    dir = 0;
    manualMode = false;
    t = x;
    invalidate();
  }
  function tint() {
    for (const st of fleet)
      for (const c of st.cranes)
        c.rootG.traverse((o) => {
          if (!o.isMesh) return;
          if (!o.userData.tint) {
            o.material = o.material.clone();
            o.userData.tint = true;
          }
          o.material.transparent = ghost;
          o.material.opacity = ghost ? 0.27 : 1;
          o.material.depthWrite = !ghost;
          o.material.needsUpdate = true;
        });
    invalidate();
  }
  function updateLength(length) {
    $('mw').value = length;
    txt('mwv', $('mw').value);
    wide = val('mw') !== boxLen;
  }
  function setup() {
    kind = val('kind');
    boxLen = kind ? L40 : L20;
    H = kind === 2 ? 2.896 : 2.591;
    level = val('level');
    locked = true;
    updateLength(boxLen);
    rebuild();
    if (ghost) tint();
    invalidate();
  }
  function reset() {
    selected = act = dir = 0;
    single = !compare;
    anti = labels = true;
    ghost = roof = manualMode = heave = false;
    $('kind').value = 1;
    $('level').value = 3;
    $('speed').value = 1;
    for (const key of sliders) {
      $(key).value = $(key).defaultValue;
      txt(key + 'v', $(key).value);
    }
    t = yard12 ? 0.19 : 0.51;
    setup();
  }
  function manualOn() {
    if (heave) overview();
    if (!manualMode) {
      locked = true;
      updateLength(boxLen);
    }
    manualMode = true;
    dir = 0;
    invalidate();
  }
  for (const key of sliders)
    $(key).oninput = () => {
      if (key === 'mw') {
        locked = false;
        wide = val('mw') !== boxLen;
      }
      txt(key + 'v', $(key).value);
      invalidate();
    };
  for (const el of picks)
    el.onclick = () => {
      selected = +el.dataset.rmgPick;
      single = true;
      overview();
    };
  click('all', () => selectView('all'));
  click('reset', () => {
    reset();
    selectView('all');
  });
  $('kind').onchange = $('level').onchange = setup;
  $('time').oninput = () => jump(val('time') / 1000);
  for (const d of [-1, 1])
    click(d === 1 ? 'start' : 'reverse', () => {
      jump(d === 1 && t === 1 ? 0 : d === -1 && !t ? 1 : t);
      dir = d;
    });
  click('pause', () => {
    dir = 0;
    invalidate();
  });
  click('anti', () => {
    anti = !anti;
    invalidate();
  });
  click('labels', () => {
    labels = !labels;
    invalidate();
  });
  click('roof', () => {
    roof = !roof;
    invalidate();
  });
  click('explode', () => (heave ? overview() : selectView('explode')));
  click('glass', () => {
    ghost = !ghost;
    tint();
  });
  click('manual', () => {
    if (manualMode) jump(t);
    else manualOn();
  });
  click('lock', () => {
    const prev = manualMode ? locked : active().cranes[act].data.spin > 0.99;
    manualOn();
    locked = !prev;
    if (locked) updateLength(boxLen);
  });
  click('extend', () => {
    manualOn();
    locked = false;
    updateLength(wide ? boxLen : kind ? L20 : L40);
  });
  renderer.shadowMap.autoUpdate = false;
  scene.background = new Be(0xf1f4f7);
  reset();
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
