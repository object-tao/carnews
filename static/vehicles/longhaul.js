// Curtainside and tandem geometry, packing and turn simulation adapted from DT01–DT05.
export function mount(canvas, { engine: kit, chassis, software, still, selectView }) {
  const {
    Be,
    L,
    Pt,
    _u,
    alloy,
    cabShell,
    chrome,
    gridSkin,
    gu,
    iron,
    lacquer,
    linkBar,
    nickel,
    ns,
    packParts,
    panel,
    rod,
    rt,
    shadowSteel,
    signal,
    steelBlue,
    tar,
    turning,
  } = kit;

  const host = canvas.closest('.vr-studio');
  const TYPE = ['standard', 'extended', 'heavy', 'tandem', 'compare'].indexOf(host.dataset.curtainStyle);
  const $ = (id) => document.getElementById('dt-' + id),
    svg = host.querySelector('#tel-scale');
  const controlsPanel = host.querySelector('.vr-longhaul');
  const { mr, plankMap } = chassis.wheelAndDeck(kit);
  const engine = _u(canvas, { frustumSize: 8, pixelRatioCap: software ? 1 : 1.8, software, still }),
    { scene, root, camera, renderer, controls } = engine;
  let invalidate = () => {};
  const red = 0xb61329,
    black = 0x141c29,
    gun = 0x394859;
  function txt(id, value) {
    const el = $(id);
    if (el.textContent !== String(value)) el.textContent = value;
  }
  function pressed(button, on) {
    if (button.getAttribute('aria-pressed') !== String(on)) button.setAttribute('aria-pressed', String(on));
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
  const compare = TYPE === 4,
    cos = Math.cos,
    sin = Math.sin,
    pi = Math.PI,
    vec = (x, y, z) => new L(x, y, z),
    G = -1.95,
    clamp = (x) => Math.max(0, Math.min(1, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    val = (id) => +$(id).value,
    fmt = (n) => n.toFixed(2) + ' m',
    pct = (f) => (f * 100).toFixed(1) + '%',
    world = (g, x = 0, y = 0, z = 0) => vec(x, y, z).applyMatrix4(g.matrixWorld);
  // Name, fabric marking, internal L/W/H, deck height, illustrative payload,
  // fabric colour and trailer axle count. The comparison has its own lineup.
  const defs = [
    ['大通道', 'LONG', 16, 2.5, 2.8, 1.17, 24, '#173b68', 3],
    ['高容积', 'XL', 17.5, 2.5, 3, 1.04, 23, '#076869', 3],
    ['五轴重载', 'HEAVY', 13.5, 2.5, 2.8, 1.18, 35, '#8d2e3c', 5],
    ['二节子', 'TANDEM', 7.7, 2.45, 3, 1.04, 23, '#966021', 2],
    ['普通篷布', 'STANDARD', 13.6, 2.48, 2.7, 1.21, 24, '#45566a', 3],
    ['MEGA', 'MEGA', 13.62, 2.48, 3, 1.04, 23, '#067473', 3],
  ];
  const carTypes = compare ? [4, 5, 0, 3] : [TYPE],
    cargoDefs = [
      ['欧标托盘', 1.2, 0.8, 1.34, 350],
      ['国内托盘', 1.2, 1, 1.34, 470],
      ['纸箱', 0.6, 0.4, 0.45, 9],
      ['家具包装', 1.88, 0.78, 0.94, 72],
      ['袋装货', 0.84, 0.57, 0.37, 26],
    ],
    texCache = new Map(),
    timber = plankMap(),
    pool = [],
    trucks = [],
    channels = ['near', 'far', 'roof', 'door'];
  let selected = 0,
    part = 0,
    view = 'all',
    single = !compare,
    glass = false,
    dims = true,
    night = false,
    cargo = 0,
    double = false,
    fraction = 0,
    road = false,
    progress = 0,
    tracks = true,
    anim = '',
    fitKey = '',
    oldTarget = null,
    radius = 23;
  const active = () => trucks[selected],
    specimen = () => active().boxes[part === 2 ? 1 : 0];
  function fabric(id) {
    if (texCache.has(id)) return texCache.get(id);
    const cv = document.createElement('canvas');
    cv.width = 2048;
    cv.height = 450;
    const ctx = cv.getContext('2d');
    ctx.scale(0.5, 0.5);
    ctx.fillStyle = defs[id][7];
    ctx.fillRect(0, 0, 4096, 900);
    let g = ctx.createLinearGradient(0, 0, 0, 900);
    g.addColorStop(0, '#00142e66');
    g.addColorStop(0.45, '#ecf4ff15');
    g.addColorStop(1, '#05172f66');
    ctx.fillStyle = g;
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
    function stripe(x, w, c) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + w, 0);
      ctx.lineTo(x + w - 543, 900);
      ctx.lineTo(x - 543, 900);
      ctx.fill();
    }
    stripe(755, 65, '#fc3544');
    stripe(842, 216, '#cb172b');
    stripe(1083, 30, '#afcde0');

    ctx.fillStyle = '#f2f6f7';
    ctx.font = 'italic 900 283px Arial,sans-serif';
    ctx.fillText(defs[id][1], 1200, 520, 2360);
    ctx.font = 'bold 62px Arial,sans-serif';
    ctx.fillStyle = '#c7dfed';
    ctx.fillText(
      id === 3 ? 'ROAD TRAIN    /    02 COMPARTMENTS' : 'CURTAIN SIDE    /    INTERNATIONAL',
      1229,
      649,
    );
    let tex = new ns(cv);
    tex.colorSpace = Pt;
    tex.anisotropy = 4;
    texCache.set(id, tex);
    return tex;
  }
  function makeCar(id, index) {
    let dual = id === 3,
      spec = defs[id],
      base = add(),
      tractor = add(base),
      cab = add(tractor),
      trailer = add(base),
      boxes = [],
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
          let tire = mr(cabAxle ? x : 0, s * off, steer);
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
    for (let x of dual ? [9.4] : id === 2 ? [4.91, 6.195, 9.4] : [6.195, 9.4]) {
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
        dual || id === 2 ? 7.051 : 7.741,
        -1.184,
        s * 0.491,
        dual || id === 2 ? 6.37 : 4.99,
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
    let car = {
      id,
      index,
      spec,
      dual,
      base,
      tractor,
      trailer,
      boxes,
      mainTyres,
      ground,
      cap: spec[6],
      start: 7.43,
      pivot: 6.195,
      draw: 1.66,
      driveX: dual || id === 2 ? 5.5525 : 6.195,
      data: null,
    };
    function buildBox(num) {
      let rearUnit = dual && num === 1,
        rigid = dual && !rearUnit,
        h = rearUnit ? 3.1 : spec[4],
        w = spec[3],
        floor = G + (rearUnit ? 1.01 : spec[5]),
        box = add(rigid ? tractor : trailer),
        doors = [],
        handles = [],
        curtains = [],
        textileTexture = fabric(id);
      let floorGroup = add(box),
        frame = add(box),
        roof = add(box),
        tail = add(box),
        head = add(box),
        roofFold = add(box),
        under = add(box),
        posts = [],
        bays = [],
        wheels = [],
        cargoBay = add(box),
        textures = [],
        fixed = add(box);
      let old = rearUnit ? 8.8 : spec[2];
      let b = {
        num,
        rearUnit,
        rigid,
        box,
        h,
        w,
        floor,
        len: old,
        original: old,
        doors,
        handles,
        curtains,
        roof,
        roofFold,
        head,
        tail,
        frame,
        floorGroup,
        under,
        posts,
        bays,
        wheels,
        cargoBay,
        fixed,
        materials: [],
        go: { near: 0, far: 0, roof: 0, door: 0 },
        at: { near: 0, far: 0, roof: 0, door: 0 },
        stamp: '',
        packKey: '',
        slots: [],
        units: [],
        lastSize: '',
      };
      boxes.push(b);
      panel(floorGroup, iron, -0.5, -0.075, 0, 1, 0.109, w + 0.026);
      panel(floorGroup, 0xffffff, -0.5, -0.013, 0, 1, 0.025, w).material.map = timber;
      for (let s of sides) {
        panel(floorGroup, iron, -0.5, -0.202, s * 0.529, 1, 0.194, 0.108);
        for (let y of [-0.119, -0.303]) panel(floorGroup, shadowSteel, -0.5, y, s * 0.529, 1, 0.029, 0.214);
        panel(floorGroup, steelBlue, -0.5, -0.082, s * (w / 2 + 0.012), 1, 0.167, 0.096);
        for (let i = 0; i < 28; i++) {
          let x = -(i + 0.5) / 28;
          panel(floorGroup, i % 2 ? chrome : 0xbd2434, x, -0.093, s * (w / 2 + 0.07), 0.033, 0.051, 0.017);
          if (i % 3 === 1) panel(floorGroup, iron, x, -0.168, s * 0.811, 0.008, 0.132, 0.814);
        }
        for (let parent of [head, tail]) {
          panel(
            parent,
            steelBlue,
            parent === head ? 0.047 : -0.047,
            h / 2,
            s * 1.222,
            0.101,
            h + 0.044,
            0.096,
          );
          tag(parent, s * 1.282, 0, h - 0.08, 0.124, 0.05);
        }
        panel(roof, alloy, -0.5, h + 0.057, s * 1.226, 1, 0.115, 0.112);
        panel(roof, tar, -0.5, h + 0.004, s * 1.268, 1, 0.022, 0.036);
        for (let i = 0; i < 6; i++) tag(roof, s * 1.29, -0.015 - i * 0.193, h + 0.057, 0.011, 0.051);
        for (let i = 1; i < 4; i++) {
          let g = add(box);
          posts.push({ g, s, i });
          panel(g, edge, 0, h / 2, s * 1.187, 0.077, h, 0.06);
          for (let y of [0.133, h - 0.131]) {
            panel(g, gun, 0, y, s * 1.187, 0.137, 0.237, 0.086);
            bolt(g, 0, y, s * 1.238);
          }
          packParts(g);
        }
        panel(tail, gun, -0.016, -0.478, s * 0.757, 0.142, 0.696, 0.142);
        panel(tail, tar, -0.157, -0.332, s * 0.833, 0.122, 0.224, 0.706, 0.047);
        for (let j = 0; j < 3; j++)
          panel(tail, [lacquer, red, signal][j], -0.228, -0.331, s * (0.64 + j * 0.191), 0.025, 0.13, 0.168);
        if (!rigid && !rearUnit) {
          panel(fixed, iron, -3.34, -0.431, s * 0.863, 0.198, 0.614, 0.186);
          panel(fixed, alloy, -3.34, -0.734, s * 0.863, 0.136, 0.206, 0.14);
          panel(fixed, black, -3.34, -0.846, s * 0.863, 0.357, 0.05, 0.296);
          linkBar(fixed, iron, [-3.34, -0.611, s * 0.837], [-4.124, -0.164, s * 0.576], 0.045);
          linkBar(fixed, iron, [-3.34, -0.611, s * 0.837], [-3.34, -0.149, s * 0.034], 0.033);
        }
        let guards = add(box),
          tool = add(box);
        bays.push({ guards, tool });
        for (let y of [-0.474, -0.664]) panel(guards, alloy, -0.5, y, s * 1.182, 1, 0.117, 0.056);
        for (let x of [-0.05, -0.32, -0.643, -0.96])
          panel(guards, shadowSteel, x, -0.443, s * 1.131, 0.021, 0.591, 0.083);
        panel(tool, black, 0, -0.486, s * 0.901, 1.548, 0.49, 0.45, 0.042);
        panel(tool, gun, 0, -0.486, s * 1.131, 1.465, 0.421, 0.022);
        for (let x of [-0.44, 0.44]) panel(tool, nickel, x, -0.391, s * 1.156, 0.138, 0.046, 0.022);
        packParts(guards);
        packParts(tool);
      }
      panel(tail, nickel, -0.137, -0.789, 0, 0.145, 0.126, 2.467, 0.032);
      panel(tail, 0xe6b635, -0.208, -0.362, 0, 0.059, 0.161, 0.517);
      panel(head, 0xbac6cf, 0.044, h * 0.5, 0, 0.079, h, 2.457);
      for (let j = -6; j <= 6; j++) panel(head, alloy, 0.091, h * 0.5, j * 0.176, 0.043, h - 0.04, 0.038);
      for (let g of [head, tail]) panel(g, iron, 0, h + 0.067, 0, 0.115, 0.118, 2.481);
      if (rearUnit) {
        for (let s of sides) linkBar(fixed, steelBlue, [0, -0.302, s * 0.896], [car.draw, -0.284, 0], 0.087);
        rod(fixed, chrome, car.draw, -0.284, 0, 0.146, 0.101, 'y');
        for (let j = 0; j < 3; j++)
          linkBar(
            fixed,
            [tar, red, orange][j],
            [0.011, -0.161, j * 0.094],
            [car.draw, -0.247, 0.02 + j * 0.051],
            0.022,
          );
      }
      if (rigid) {
        panel(tail, steelBlue, -0.326, -0.306, 0, 0.692, 0.139, 0.241);
        rod(tail, orange, -0.567, -0.258, 0, 0.091, 0.276, 'y');
        gear = add(box);
        rubber = [];
        axle(-old + 1.447);
        axle(-old + 2.749);
        b.rearAxle = gear;
        b.rubber = rubber;
        packParts(gear);
      }
      if (!rigid) {
        for (let j = 0; j < spec[8]; j++) {
          gear = add(box);
          rubber = [];
          axle(0);
          for (let s of sides) {
            let arch = turning(
              gear,
              black,
              [
                [0.466, -0.253],
                [0.49, -0.253],
                [0.49, 0.253],
                [0.466, 0.253],
              ],
              0.225,
              pi - 0.45,
              24,
            );
            arch.position.set(0, -1.527, s * 0.937);
            panel(gear, gun, 0, -1.16, s * 0.553, 0.55, 0.179, 0.332, 0.018);
          }
          packParts(gear);
          wheels.push({ g: gear, rubber, j });
        }
      }
      for (let i = 0; i < 24; i++) {
        let a = add(roofFold),
          bar = panel(a, nickel, 0, 0.014, 0, 0.058, 0.05, w - 0.067),
          skin = panel(a, 0xe4e9ea, 0, 0.061, 0, 1, 0.026, w - 0.09);
        b.materials.push(skin.material);
        textures.push({ a, bar, skin, i });
      }
      b.textures = textures;
      for (let g of [frame, tail, head, roof, fixed]) packParts(g);
      for (let s of sides) {
        const cloth = add(box),
          steps = 288,
          rows = 10,
          points = [],
          idx = [],
          uv = [];
        cloth.position.set(0, 0, s * 1.268);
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
        packParts(clasps);

        const door = add(box),
          leaf = add(door);
        door.position.set(0, 0, s * 1.234);
        panel(leaf, 0xcad3dd, 0, 0.5, -s * 0.616, 0.067, 0.995, 1.224);
        for (let i of [0.04, 1.186]) panel(leaf, alloy, -0.044, 0.5, -s * i, 0.033, 0.994, 0.052);
        for (let i of [0.038, 0.949]) panel(leaf, red, -0.049, i, -s * 0.611, 0.017, 0.017, 1.158);
        for (let i of [0.28, 0.967]) {
          rod(leaf, iron, -0.077, 0.497, -s * i, 0.024, 0.967, 'y');
          for (let p of [0.045, 0.253, 0.684, 0.952])
            panel(leaf, chrome, -0.089, p, -s * i, 0.081, 0.027, 0.088);
          panel(leaf, shadowSteel, -0.088, 0.193, -s * i, 0.088, 0.045, 0.256);
          let handle = add(door);
          handle.position.set(-0.144, 0.193 * h, -s * i);
          panel(handle, nickel, 0, 0, -s * 0.106, 0.042, 0.051, 0.212);
          handles.push({ handle, s });
        }
        for (let i of [0.057, 0.294, 0.527, 0.729, 0.933]) {
          panel(leaf, iron, -0.068, i, -s * 0.061, 0.047, 0.026, 0.197);
          rod(leaf, nickel, -0.065, i, s * 0.013, 0.038, 0.041, 'y');
        }
        packParts(leaf);
        doors.push({ door, leaf, s });
        curtains.push({ cloth, attr, geo, clasps, pole, s });
      }
      for (let { cloth } of curtains) {
        let m = cloth.children[0].material;
        b.materials.push(m);
      }
      for (let { leaf } of doors)
        leaf.traverse((o) => {
          if (o.isMesh && o.material.color.getHex() === 0xcad3dd) b.materials.push(o.material);
        });
    }
    buildBox(0);
    if (dual) buildBox(1);
    return car;
  }
  const edge = 0x66859a,
    orange = 0xe59119;
  for (let [i, id] of carTypes.entries()) trucks.push(makeCar(id, i));
  // Reposition sections and running gear without recreating the vehicle.
  function dimensions(car) {
    let first = car.boxes[0],
      last = car.boxes.at(-1);
    car.hitch = car.dual ? car.start - first.len - 0.567 : car.pivot;
    car.front = car.dual ? car.hitch - car.draw : car.start;
    car.rear = car.front - last.len;
    car.axmid = car.dual ? car.front - last.len * 0.589 : car.rear + 1.45 + (last.wheels.length - 1) * 0.661;
    car.backX = car.dual ? car.start - first.len + 2.098 : car.driveX;
    car.ground.position.x = (10.86 + car.rear) / 2;
    car.ground.scale.x = (12 - car.rear) / 14.9;
    for (let b of car.boxes) {
      if (b.lastSize === b.len) continue;
      b.lastSize = b.len;
      b.stamp = '';
      b.floorGroup.scale.x = b.roof.scale.x = b.len;
      b.tail.position.x = -b.len;
      if (b.rigid) b.rearAxle.position.set(b.original - b.len, -b.floor, 0);
      for (let { g, j } of b.wheels)
        g.position.set(car.axmid - car.front + (j - (b.wheels.length - 1) * 0.5) * 1.322, -b.floor, 0);
      let low = b.rigid ? -b.len + 3.38 : b.wheels.at(-1).g.position.x + 0.62,
        hi = b.rigid ? -3.18 : b.rearUnit ? -0.42 : -3.68;
      for (let { guards, tool } of b.bays) {
        guards.visible = hi - low > 0.449;
        guards.position.x = hi;
        guards.scale.x = Math.max(0.1, hi - low);
        tool.visible = hi - low > 1.79;
        tool.position.x = (low + hi) / 2;
      }
      for (let { door } of b.doors) door.position.x = -b.len - 0.084;
    }
  }
  function dress(b) {
    let key = [b.len, glass, ...Object.values(b.at)].join();
    if (key === b.stamp) return;
    b.stamp = key;
    let h = b.h,
      n = b.len;
    for (let { door, leaf, s } of b.doors) {
      leaf.scale.y = h;
      door.rotation.y = s * smooth((b.at.door - 0.18) / 0.82) * (b.rigid ? 1.55 : 1.934);
    }
    for (let { handle, s } of b.handles) handle.rotation.x = s * smooth(b.at.door / 0.22) * 1.49;
    for (let { cloth, attr, geo, clasps, pole, s } of b.curtains) {
      let frac = b.at[s === 1 ? 'near' : 'far'],
        len = n * (1 - frac * 0.938);
      cloth.scale.y = h;
      clasps.scale.y = 1 / h;
      clasps.scale.x = len / 13.62;
      clasps.visible = frac < 0.84;
      pole.position.x = -len;
      for (let k = 0; k < attr.count; k++) {
        let u = Math.floor(k / 11) / 288,
          v = (k % 11) / 10,
          a = u * pi * 48;
        let bulge = 0.014 * sin(a) + 0.008 * sin(2 * a + v * 5) + 0.018 * sin(v * pi) * sin(a * 0.5 + v * 4);
        attr.setXYZ(k, -len * u, v, s * (bulge * (1 - frac) + frac * (0.022 + 0.082 * cos(a))));
      }
      attr.needsUpdate = true;
      geo.computeVertexNormals();
    }
    for (let { g, i, s } of b.posts) {
      let open = b.at[s === 1 ? 'near' : 'far'];
      g.position.x = -i * (0.25 * n * (1 - open) + open * 0.16);
    }
    b.roofFold.position.y = h;
    for (let { a, bar, skin, i } of b.textures) {
      let alpha = b.at.roof,
        span = n / 24,
        dx = span * (1 - 0.918 * alpha);
      a.position.x = -dx * i;
      bar.position.y = 0.014;
      skin.position.set(-dx / 2, 0.071 + 0.089 * alpha, 0);
      skin.scale.x = Math.hypot(dx, 0.178 * alpha) + 0.007;
      skin.rotation.z = (i % 2 ? -1 : 1) * Math.atan2(0.178 * alpha, dx);
    }
    for (let m of b.materials) {
      m.transparent = glass;
      m.opacity = glass ? 0.154 : 1;
      m.depthWrite = !glass;
    }
    b.roofFold.traverse((o) => {
      if (o.isMesh) o.castShadow = !glass;
    });
    for (let { cloth } of b.curtains) cloth.children[0].castShadow = !glass;
  }
  function item(kind) {
    if (pool[kind]) return pool[kind];
    let g = new rt(),
      [name, x, z, y] = cargoDefs[kind];
    if (kind < 2) {
      for (let j of [-1, 0, 1]) {
        panel(g, 0x976642, 0, 0.012, j * (z / 2 - 0.069), 1.2, 0.022, 0.124);
        for (let k of [-1, 0, 1])
          panel(g, 0xaa7a4b, k * 0.519, 0.061, j * (z / 2 - 0.069), 0.144, 0.078, 0.121);
        panel(g, 0xbe925b, j * 0.519, 0.111, 0, 0.155, 0.022, z);
      }
      for (let k = -2; k <= 2; k++) panel(g, 0xd1a777, 0, 0.133, (k * (z - 0.103)) / 4, 1.2, 0.022, 0.09);
      for (let d of sides)
        for (let r = 0; r < 3; r++) {
          panel(g, kind ? 0x6f99ad : 0xc08c55, d * 0.294, 0.341 + r * 0.399, 0, 0.583, 0.391, z - 0.019);
          panel(g, kind ? 0x44677f : 0x91603b, d * 0.294, 0.341 + r * 0.399, 0, 0.586, 0.397, 0.045);
        }
      for (let s of sides) {
        panel(g, 0x244858, 0.429 * s, 0.742, 0, 0.023, 1.193, z - 0.008);
        panel(g, cream, 0, 0.977, s * (z * 0.5 - 0.005), 0.217, 0.136, 0.01);
        for (let k = -3; k <= 3; k++)
          panel(g, iron, k * 0.02, 0.971, (s * z) / 2, k % 2 ? 0.012 : 0.005, 0.083, 0.005);
      }
    } else if (kind === 2) {
      panel(g, 0xc89761, 0, 0.225, 0, 0.592, 0.442, 0.393);
      panel(g, 0xa6794f, 0, 0.225, 0, 0.076, 0.445, 0.397);
      for (let s of sides) panel(g, cream, -0.172, 0.303, s * 0.198, 0.148, 0.083, 0.003);
    } else if (kind === 3) {
      panel(g, 0x8fa6b5, 0, 0.47, 0, 1.86, 0.928, 0.767, 0.049);
      for (let s of sides) {
        panel(g, gun, s * 0.678, 0.47, 0, 0.053, 0.937, 0.774);
        panel(g, 0xdec5a1, s * 0.868, 0.47, 0, 0.137, 0.94, 0.776);
        panel(g, cream, 0.22, 0.64, s * 0.384, 0.323, 0.161, 0.009);
      }
    } else {
      panel(g, 0xd6cfba, 0, 0.181, 0, 0.827, 0.361, 0.561, 0.119);
      panel(g, 0x207784, 0, 0.178, 0, 0.221, 0.364, 0.565, 0.086);
      for (let s of sides) panel(g, cream, s * 0.404, 0.168, 0, 0.028, 0.066, 0.521);
    }
    packParts(g);
    pool[kind] = g;
    return g;
  }
  const cream = 0xe8e8dc;
  // Use fixed orientations and spacing from the source models. Reuse
  // complete rows, then add individual units to the last partial row.
  function planBox(b) {
    let [name, x, z, y] = cargoDefs[cargo];
    let key = [cargo, double, b.len, b.h].join();
    if (b.packKey === key) return;
    b.packKey = key;
    let nx = Math.floor((b.len + 0.01) / (x + 0.01)),
      nz = Math.floor((b.w + 0.008) / (z + 0.008)),
      ny = Math.floor((b.h + 0.005) / (y + 0.005));
    if (cargo < 2) ny = Math.min(ny, double ? 2 : 1);
    b.slots = [];
    b.nx = nx;
    b.nz = nz;
    b.ny = ny;
    for (let i = 0; i < nx; i++)
      for (let l = 0; l < ny; l++)
        for (let j = 0; j < nz; j++) {
          b.slots.push([
            -(b.len - (nx - 1) * (x + 0.01)) * 0.5 - i * (x + 0.01),
            l * (y + 0.005),
            (j - (nz - 1) / 2) * (z + 0.008),
          ]);
        }
    if (b.lastCargo !== cargo) {
      b.cargoBay.clear();
      b.units = [];
      b.lastCargo = cargo;
    }
    b.show = -1;
  }
  const stackCache = new Map();
  function loadUnits(b, n) {
    if (b.show === n) return;
    b.show = n;
    let step = b.nz * b.ny,
      rows = Math.floor(n / step),
      key = [cargo, b.nz, b.ny].join();
    if (b.stackKey !== key) {
      b.cargoBay.clear();
      b.stacks = [];
      b.units = [];
      b.stackKey = key;
    }
    if (rows && !stackCache.has(key)) {
      let g = new rt();
      for (let i = 0; i < step; i++)
        for (let mesh of item(cargo).children) {
          let m = mesh.clone();
          m.position.y += b.slots[i][1];
          m.position.z += b.slots[i][2];
          g.add(m);
        }
      packParts(g);
      stackCache.set(key, g);
    }
    for (let i = 0; i < rows; i++) {
      let g = b.stacks[i];
      if (!g) {
        g = stackCache.get(key).clone();
        b.stacks.push(g);
        b.cargoBay.add(g);
      }
      g.visible = true;
      g.position.x = b.slots[i * step][0];
    }
    for (let i = rows; i < b.stacks.length; i++) b.stacks[i].visible = false;
    let remaining = n - rows * step;
    for (let i = 0; i < remaining; i++) {
      let g = b.units[i];
      if (!g) {
        g = item(cargo).clone();
        b.units.push(g);
        b.cargoBay.add(g);
      }
      g.visible = true;
      g.position.set(...b.slots[rows * step + i]);
    }
    for (let i = remaining; i < b.units.length; i++) b.units[i].visible = false;
  }
  function packing(car) {
    let vol = 0,
      space = 0,
      pallets = 0,
      weight = val('weight'),
      [, x, z, y] = cargoDefs[cargo];
    for (let b of car.boxes) {
      planBox(b);
      vol += b.len * b.h * b.w;
      space += b.slots.length;
      pallets += Math.floor((b.len + 0.01) / 1.21) * 3;
    }
    let maxByMass = Math.floor((car.cap * 1000) / weight),
      limit = Math.min(space, maxByMass),
      n = Math.round(fraction * limit),
      loadedVol = n * x * y * z,
      kg = n * weight;
    let first = car.boxes[0],
      n0 = car.dual
        ? Math.min(
            first.slots.length,
            Math.max(n - car.boxes[1].slots.length, Math.round((n * first.len * first.h * first.w) / vol)),
          )
        : n;
    loadUnits(first, n0);
    if (car.dual) loadUnits(car.boxes[1], n - n0);
    car.data = {
      vol,
      space,
      pallets,
      limit,
      n,
      kg,
      loadedVol,
      maxByMass,
      volF: loadedVol / vol,
      kgF: kg / (car.cap * 1000),
    };
  }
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
  function turnPath(s, R = radius) {
    let t = Math.min(pi / 2, Math.max(0, s / radius)),
      e = s - radius * t;
    return vec(R * sin(t) + e * cos(t), 0, R * cos(t) - e * sin(t));
  }
  function computeRoute(c) {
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
        p = turnPath(s),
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
  function roadShape() {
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
          let p = turnPath(s, radius + r);
          p.y = G + dy;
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
      let p = turnPath(s, radius - 3.1),
        o = panel(roadMesh, 0xe5bb62, p.x, G + 0.004, p.z, 1.84, 0.012, 0.106);
      o.rotation.y = (clamp(s / ((radius * pi) / 2)) * pi) / 2;
    }
    packParts(roadMesh);
    for (let car of trucks) {
      car.asphalt = roadMesh.clone();
      car.base.add(car.asphalt);
    }
  }
  function syncCar(c) {
    dimensions(c);
    packing(c);
    computeRoute(c);
    let g = c.base,
      many = !single,
      i = c.index;
    g.visible = many || c === active();
    let z = many ? (i - 1.5) * 8.16 : 0;
    g.position.set(0, 0, z);
    c.ground.visible = !road && view !== 'under';
    if (c.asphalt) c.asphalt.visible = road;
    let a = c.route[progress];
    if (road) {
      let grid = radius + 48;
      g.position.set(many ? ((i % 2) - 0.5) * grid : 0, 0, many ? (Math.floor(i / 2) - 0.5) * grid : 0);
      c.tractor.position.copy(anchor(a.rear, a.ang, -c.backX));
      c.tractor.rotation.y = a.ang;
      c.trailer.position.copy(anchor(a.trailer, a.beta, -c.axmid));
      c.trailer.rotation.y = a.beta;
    } else
      for (let g of [c.tractor, c.trailer]) {
        g.position.set(0, 0, 0);
        g.rotation.y = 0;
      }
    for (let { tire, steer, r } of c.mainTyres) {
      tire.rotation.y = road && steer ? a.steering : 0;
      tire.rotation.z = road ? -a.travelB / r : 0;
    }
    for (let b of c.boxes) {
      b.box.position.set(b.rigid ? c.start : c.front, b.floor, 0);
      for (let { rubber } of b.wheels)
        for (let { tire, r } of rubber) tire.rotation.z = road ? -a.travelT / r : 0;
      if (b.rigid) for (let { tire, r } of b.rubber) tire.rotation.z = road ? -a.travelB / r : 0;
      dress(b);
    }
    g.updateMatrixWorld(true);
  }
  function cameraFit() {
    let a = canvas.clientWidth / Math.max(1, canvas.clientHeight),
      c = active(),
      b = specimen(),
      len = 11.2 - c.rear,
      mid = 11.2 - len / 2,
      p = vec(mid, 0.091, 0),
      d = vec(0.531, 0.345, 1),
      w = len * 1.094 + 1.38,
      h = 10.44;
    if (!single) {
      p = vec(-3.1, 0, 0);
      d = vec(0.105, 1.18, 1);
      w = 33.9;
      h = 29.8;
    }
    if (view === 'side') {
      d = vec(0, 0.002, 1);
      h = 8.55;
    }
    if (view === 'top' || view === 'under') {
      d = vec(0, view === 'top' ? 1 : -1, 0.0003);
      h = single ? 7.25 : 37;
      w = single ? len * 1.123 : 29;
    }
    if (view === 'inside') {
      p = world(b.box, -b.len * 0.5, b.h * 0.46, 0);
      d = vec(-0.51, 0.233, 1);
      w = b.len * 1.209 + 1.32;
      h = 6.49;
    }
    if (view === 'rear') {
      b = c.boxes.at(-1);
      p = world(b.box, -b.len + 0.32, b.h * 0.46, 0);
      d = vec(-1, 0.123, 0.38);
      w = 7.19;
      h = 6.14;
    }
    if (view === 'wheel') {
      p = vec(c.axmid, -1.29, 0.6);
      d = vec(-0.29, 0.077, 1);
      w = c.id === 2 ? 9 : 6.8;
      h = 4.55;
    }
    if (view === 'cab') {
      p = vec(9, 0.092, 0);
      d = vec(1, 0.311, 0.77);
      w = 7.54;
      h = 5.64;
    }
    if (view === 'joint') {
      p = vec(c.hitch, -0.99, 0);
      d = vec(0.078, 0.16, 1);
      w = 5.74;
      h = 4.22;
    }
    if (road) {
      let gap = radius + 48;
      p = vec((radius - 37) * 0.5, 0, (radius - 32) * 0.5);
      d = vec(0, 1, 0.0001);
      w = gap * (single ? 1.11 : 2.02);
      h = gap * (single ? 1.215 : 2.28);
    }
    // Keep the first and last comparison rows clear of the floating toolbar and caption.
    if ((!single || road) && canvas.clientHeight < 520) {
      h *= canvas.clientHeight / Math.max(150, canvas.clientHeight - 88);
    }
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
    let w = canvas.clientWidth,
      h = canvas.clientHeight,
      out = '',
      col = night ? '#ffc871' : '#b12a42';
    const point = (v) => {
      let q = v.clone().project(camera);
      return [((1 + q.x) * w) / 2, ((1 - q.y) * h) / 2];
    };
    function line(a, b, c = col, sz = 1.2) {
      out +=
        '<line x1="' +
        a[0] +
        '" y1="' +
        a[1] +
        '" x2="' +
        b[0] +
        '" y2="' +
        b[1] +
        '" stroke="' +
        c +
        '" stroke-width="' +
        sz +
        '"/>';
    }
    function label(x, y, t, color, small = false) {
      let r = small
        ? 8
        : Math.ceil(Array.from(t).reduce((a, ch) => a + (/[^\x00-\xff]/.test(ch) ? 6.2 : 3.54), 8));
      x = Math.max(r + 3, Math.min(w - r - 3, x));
      out +=
        '<rect x="' +
        (x - r) +
        '" y="' +
        (y - (small ? 7 : 11)) +
        '" width="' +
        2 * r +
        '" height="' +
        (small ? 14 : 22) +
        '" rx="5" fill="' +
        (color || (night ? '#172c43' : 'white')) +
        '" opacity=".96"/><text x="' +
        x +
        '" y="' +
        (y + 3.8) +
        '" text-anchor="middle" font-size="' +
        (small ? 9 : 12) +
        '" font-weight="600" fill="' +
        (color || night ? 'white' : '#203449') +
        '">' +
        t +
        '</text>';
    }
    for (let c of trucks)
      if (c.base.visible) {
        let d = c.data;
        if (road) {
          let a = c.route[progress],
            coord = (p) => point(world(c.base, p.x, G + 0.06, p.z));
          if (tracks) {
            for (let [key, color] of [
              ['ref', '#11cad1'],
              ['inside', '#ffbd43'],
              ['inner', '#fb5265'],
            ]) {
              let pts = c.route
                .filter((_, j) => j % 3 === 0)
                .map((t) =>
                  coord(t[key])
                    .map((x) => x.toFixed(1))
                    .join(','),
                )
                .join(' ');
              out +=
                '<polyline points="' +
                pts +
                '" fill="none" stroke="' +
                color +
                '" stroke-width="' +
                (single ? 2.4 : 1.6) +
                '" stroke-linecap="round"/>';
              let [x, y] = coord(a[key]);
              out += '<circle cx="' + x + '" cy="' + y + '" r="3.1" fill="' + color + '" stroke="white"/>';
            }
            let b = c.route[c.worst].innermost,
              e = b
                .clone()
                .normalize()
                .multiplyScalar(radius - 1.04),
              p = coord(b),
              q = coord(e);
            line(p, q, 'white', 3.6);
            line(p, q, '#b7293d', 1.75);
            if (single) label(p[0] - 38, p[1] - 12, '峰值 ' + fmt(c.diff), c.spec[7]);
          }
          if (!single) {
            let [x, y] = coord(vec(-10, 0, -3));
            label(
              x,
              Math.max(61, Math.min(h - 54, y)),
              c.spec[0] + (w < 510 ? '' : '  ' + fmt(c.diff)),
              c.spec[7],
            );
          }
          continue;
        }
        if (!single) {
          let [x, y] = point(world(c.base, c.rear - 1.26, 0.5, 0));
          label(
            x - (w < 510 ? 38 : 68),
            Math.max(60, Math.min(h - 52, y)),
            c.spec[0] + (w < 510 ? '' : '  ' + d.vol.toFixed(1) + ' m³'),
            c.spec[7],
          );
        }
        if (single && dims && ['all', 'side', 'top', 'inside', 'open', 'load'].includes(view)) {
          for (let b of c.boxes) {
            if (view === 'inside' && b !== specimen()) continue;
            let a = point(world(b.box, -b.len)),
              e = point(world(b.box, 0)),
              y = Math.min(0.785 * h, h - 62);
            for (let x of [a[0], e[0]]) line([x, y - 6], [x, y + 6]);
            line([a[0], y], [e[0], y]);
            label((a[0] + e[0]) / 2, y, fmt(b.len));
          }
        }
        if (single && view === 'top' && cargo < 2 && dims && w > 510) {
          let base = 0;
          for (let b of c.boxes) {
            for (let i = 0; i < b.show; i++) {
              let [x, y, z] = b.slots[i];
              if (y > 0.6) continue;
              let p = point(world(b.box, x, 1.35, z));
              label(p[0], p[1], String(++base), '#193655', true);
            }
          }
        }
      }
    svg.innerHTML = out;
  }

  // Rebuild length controls only when a different comparison row is selected.
  let editing = null;
  function redrawSizes() {
    const car = active();
    if (car !== editing) {
      editing = car;
      $('sizes').replaceChildren();
      for (const b of car.boxes) {
        const row = document.createElement('div'),
          label = document.createElement('label'),
          output = document.createElement('b'),
          input = document.createElement('input');
        row.className = 'vr-row';
        input.type = 'range';
        input.step = '.01';
        input.min = car.dual ? (b.rigid ? 6.6 : 7) : car.id === 2 ? 13 : 12;
        input.max = car.dual ? (b.rigid ? 9 : 10.2) : 18;
        input.id = 'dt-size' + b.num;
        input.value = b.len;
        label.htmlFor = input.id;
        label.textContent = car.dual ? (b.rigid ? '主车内长' : '挂车内长') : '货厢内长';
        output.id = 'dt-l' + b.num;
        row.append(label, output);
        input.oninput = () => {
          b.len = Number(input.value);
          invalidate();
        };
        $('sizes').append(row, input);
      }
      $('presets').hidden = car.dual;
      txt('edit', car.spec[0]);
    }
    if ($('part')) $('part').hidden = !car.dual || !single;
    $('cap').value = car.cap;
  }
  const choices = controlsPanel.querySelectorAll('[data-c],[data-p],[data-l]');
  const comparisonRows = controlsPanel.querySelectorAll('[data-i]');
  for (const [i, button] of comparisonRows.entries()) {
    button.querySelector('b').style.borderColor = trucks[i].spec[7];
    button.onclick = () => {
      selected = i;
      part = trucks[i].dual && view === 'rear' ? 2 : 0;
      redrawSizes();
      if (view === 'inside') openSet(['near', 'roof'], 1);
      if (view === 'rear') openSet(['door'], 1);
      fit();
    };
  }
  function flags() {
    return (single ? [active()] : trucks).flatMap((c) =>
      c.boxes.filter((b) => !single || !part || part === b.num + 1),
    );
  }
  function sync() {
    let c = active(),
      d = c.data,
      [name, x, z, y] = cargoDefs[cargo],
      v = val('weight');
    let lengths = c.boxes.map((b) => b.len.toFixed(2)).join(' + ');
    txt('lengthM', lengths);
    txt('volume', d.vol.toFixed(2) + ' m³');
    txt(
      'positions',
      c.dual
        ? c.boxes.map((b) => 3 * Math.floor((b.len + 0.01) / 1.21)).join(' + ') + ' = ' + d.pallets
        : d.pallets + ' 位',
    );
    txt(
      'metrics',
      c.boxes
        .map((b) => b.len.toFixed(2) + ' × ' + b.w.toFixed(2) + ' × ' + b.h.toFixed(2) + ' m')
        .join('　＋　'),
    );
    for (let b of c.boxes) {
      txt('l' + b.num, fmt(b.len));
      $('size' + b.num).value = b.len;
    }
    txt(
      'sect',
      !single ? '四车同步' : c.dual ? ['双厢同步', '主车货厢', '挂车货厢'][part] : c.spec[8] + ' 轴挂车',
    );
    txt('count', d.n + ' / ' + d.limit + (cargo < 2 ? ' 托' : ' 件'));
    txt('weightR', v + ' kg');
    txt('capR', c.cap + ' t');
    txt(
      'pack',
      name +
        ' ' +
        x +
        ' × ' +
        z +
        ' × ' +
        y +
        ' m。' +
        c.boxes.map((b) => b.nx + ' 排 × ' + b.nz + ' 列 × ' + b.ny + ' 层').join(' ＋ ') +
        (c.dual ? '。两厢各装 ' + c.boxes.map((b) => b.show).join('、') + ' 件' : ''),
    );
    $('load').value = Math.round(fraction * 1000);
    $('progress').value = progress;
    txt('volR', d.loadedVol.toFixed(1) + ' m³ · ' + pct(d.volF));
    txt('massR', (d.kg / 1000).toFixed(2) + ' t · ' + pct(d.kgF));
    let byMass = d.maxByMass < d.space;
    txt('limitText', byMass ? '先到重量上限' : d.maxByMass === d.space ? '件数上限相同' : '先用完货位');
    for (let [id, f, lim] of [
      ['volbar', d.volF, !byMass],
      ['massbar', d.kgF, byMass],
    ]) {
      $(id).style.width = pct(f);
      $(id).classList.toggle('limit', lim);
    }
    txt(
      'compareText',
      '按排布可装 ' +
        d.space +
        ' 件，按净载可装 ' +
        d.maxByMass +
        ' 件。当前组合最多 ' +
        d.limit +
        ' 件，剩余空间未必能再放下一件。',
    );
    txt('diff', '峰值 ' + fmt(c.diff));
    txt('radiusR', fmt(radius));
    txt(
      'roadText',
      '青色为前内轮，黄色为主车后内轮，红色为挂车内轮。' +
        (c.dual ? '二节子按牵引杆铰接示意。' : '挂车按轴组中心跟随鞍座。'),
    );
    txt('animate', anim === 'load' ? '暂停' : '装载演示');
    txt('drive', anim === 'turn' ? '暂停' : '转弯演示');
    let title = road
      ? '轨迹对比 · 前轴半径 ' + radius + ' m'
      : view === 'under'
        ? '车架与悬挂'
        : view === 'joint'
          ? c.dual
            ? '中置轴挂车 · A 字牵引杆'
            : '鞍座与牵引销'
          : view === 'inside'
            ? name + ' · ' + d.n + ' 件'
            : !single
              ? '同一比例　/　' + name + '　' + v + ' kg/件'
              : d.n
                ? name + '　' + d.n + ' 件 · ' + (d.kg / 1000).toFixed(2) + ' t'
                : '';
    txt('guide', title);
    $('guide').hidden = !title;
    txt(
      'note',
      road
        ? '低速转弯示意 · 青色前轮 / 黄色主车后轮 / 红色挂车轮组'
        : !single
          ? '按同一比例展示 · 选择车型可分别调整参数'
          : view === 'top'
            ? '从货厢前端开始排布 · 数字表示底层托位'
            : c.id === 2
              ? '五轴指挂车本身 · 净载上限仅为示例'
              : c.dual
                ? '两段货厢独立计算，连接间隙不计入容积'
                : '以货厢内尺寸计算 · 载重为可调示例',
    );

    if (compare) {
      txt('compareLimit', road ? '内轮差' : '最多');
      for (const [i, button] of comparisonRows.entries()) {
        const car = trucks[i];
        const values = [
          car.data.vol.toFixed(1),
          car.data.n,
          road ? car.diff.toFixed(2) + ' m' : car.data.limit,
        ];
        for (const [j, value] of values.entries()) {
          const cell = button.children[j + 1];
          if (cell.textContent !== String(value)) cell.textContent = value;
        }
        pressed(button, i === selected);
      }
      pressed($('single'), single);
      pressed($('together'), !single);
    }
    const targets = flags();
    for (const b of choices)
      pressed(b, +b.dataset.c === cargo || +b.dataset.p === part || +b.dataset.l === c.boxes[0].len);
    for (const k of channels)
      pressed(
        $(k),
        targets.every((b) => b.go[k] === 1),
      );
    for (const [id, on] of Object.entries({
      glass,
      dims,
      track: tracks,
      double,
      empty: fraction === 0,
      full: fraction === 1,
    }))
      pressed($(id), on);
    $('double').disabled = cargo >= 2;
  }
  let clock = 0;
  function render(dt) {
    if (anim === 'load') {
      fraction = clamp(fraction + dt / 8.5);
      if (fraction === 1) anim = '';
    }
    if (anim === 'turn') {
      clock = clamp(clock + dt / 16);
      progress = Math.round(clock * 600);
      if (progress === 600) anim = '';
    }
    let playing = false;
    for (let c of trucks)
      for (let b of c.boxes)
        for (let k of channels) {
          let df = b.go[k] - b.at[k];
          if (Math.abs(df) > 0.00001) {
            if (still) {
              b.at[k] = b.go[k];
              continue;
            }
            b.at[k] += Math.sign(df) * Math.min(Math.abs(df), dt * (k === 'door' ? 0.72 : 0.644));
            playing = true;
          }
        }
    radius = val('radius');
    if (road) roadShape();
    trucks.forEach(syncCar);
    cameraFit();
    sync();
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    overlay();
    if (anim || playing) invalidate();
  }

  function fit() {
    fitKey = '';
    invalidate();
  }
  function openSet(keys, value, all = false) {
    for (const b of all ? trucks.flatMap((c) => c.boxes) : flags()) for (const k of keys) b.go[k] = value;
    invalidate();
  }
  function changeView(next) {
    const enteringTurn = next === 'turn' && !road;
    road = next === 'turn';
    view = next;
    if (!road && anim === 'turn') anim = '';
    if (!['all', 'top', 'under', 'open', 'load', 'turn'].includes(next)) single = true;
    if (next === 'rear' && active().dual) part = 2;
    if (next === 'top') openSet(['roof'], 1);
    if (next === 'inside') openSet(['near', 'roof'], 1);
    if (next === 'rear') openSet(['door'], 1);
    if (next === 'open') openSet(channels, 1, true);
    if (next === 'load') {
      anim = '';
      fraction = 1;
      openSet(['near', 'roof'], 1, true);
    }
    if (enteringTurn) {
      anim = '';
      glass = false;
      openSet(channels, 0, true);
      for (const c of trucks) for (const b of c.boxes) for (const k of channels) b.at[k] = 0;
      progress = 310;
      clock = progress / 600;
    }
    redrawSizes();
    fit();
  }
  function expose() {
    if (road || ['under', 'wheel', 'cab', 'joint'].includes(view)) selectView('all');
    openSet([view === 'top' ? 'roof' : 'near'], 1, !single);
  }
  function startTurn() {
    if (!road) selectView('turn');
    invalidate();
  }
  for (const b of controlsPanel.querySelectorAll('[data-p]'))
    b.onclick = () => {
      part = +b.dataset.p;
      if (view === 'inside') openSet(['near', 'roof'], 1);
      fit();
    };
  for (let k of channels)
    $(k).onclick = () => {
      if (road) selectView('all');
      let target = flags();
      openSet([k], target.every((b) => b.go[k]) ? 0 : 1);
    };
  $('allOpen').onclick = () => {
    if (road) selectView('all');
    openSet(channels, 1);
  };
  $('shut').onclick = () => {
    glass = false;
    openSet(channels, 0);
  };
  $('glass').onclick = () => {
    glass = !glass;
    invalidate();
  };
  $('dims').onclick = () => {
    dims = !dims;
    invalidate();
  };
  for (let b of controlsPanel.querySelectorAll('[data-l]'))
    b.onclick = () => {
      active().boxes[0].len = +b.dataset.l;
      invalidate();
    };
  function setCargo(i) {
    cargo = i;
    double = false;
    anim = '';
    $('weight').value = cargoDefs[i][4];
    fraction = 1;
    expose();
    invalidate();
  }
  for (let b of controlsPanel.querySelectorAll('[data-c]')) b.onclick = () => setCargo(+b.dataset.c);
  $('double').onclick = () => {
    double = !double;
    fraction = 1;
    expose();
  };
  $('load').oninput = () => {
    anim = '';
    fraction = val('load') / 1000;
    expose();
  };
  $('weight').oninput = () => invalidate();
  $('cap').oninput = () => {
    active().cap = val('cap');
    invalidate();
  };
  $('empty').onclick = () => {
    anim = '';
    fraction = 0;
    invalidate();
  };
  $('full').onclick = () => {
    anim = '';
    fraction = 1;
    expose();
  };
  $('animate').onclick = () => {
    if (anim === 'load') {
      anim = '';
      invalidate();
      return;
    }
    expose();
    if (fraction === 1) fraction = 0;
    anim = 'load';
    invalidate();
  };
  $('light').onclick = () => setCargo(2);
  $('dense').onclick = () => {
    setCargo(0);
    $('weight').value = 1050;
  };

  $('drive').onclick = () => {
    if (anim === 'turn') {
      anim = '';
      invalidate();
      return;
    }
    const start = road && progress < 600 ? progress : 0;
    startTurn();
    progress = start;
    clock = progress / 600;
    anim = 'turn';
  };
  $('progress').oninput = () => {
    startTurn();
    anim = '';
    progress = val('progress');
    clock = progress / 600;
    invalidate();
  };
  $('bend').onclick = () => {
    startTurn();
    anim = '';
    dimensions(active());
    computeRoute(active());
    progress = active().worst;
    clock = progress / 600;
    invalidate();
  };
  $('track').onclick = () => {
    tracks = !tracks;
    invalidate();
  };
  $('exitRoad').onclick = () => selectView('all');
  $('radius').oninput = () => {
    radius = val('radius');
    startTurn();
  };
  if (compare)
    for (const id of ['single', 'together'])
      $(id).onclick = () => {
        single = id === 'single';
        part = 0;
        if (!road) selectView('all');
        else {
          redrawSizes();
          fit();
        }
      };
  function reset() {
    for (let c of trucks) {
      c.cap = c.spec[6];
      for (let b of c.boxes) {
        b.len = b.original;
        for (let k of channels) b.at[k] = b.go[k] = 0;
      }
    }
    selected = part = progress = cargo = clock = fraction = 0;
    anim = '';
    tracks = dims = true;
    double = glass = road = false;
    single = !compare;
    $('weight').value = 350;
    $('radius').value = 23;
    radius = 23;
    redrawSizes();
  }
  $('reset').onclick = () => {
    reset();
    selectView('all');
  };
  $('theme').onclick = () => {
    night = !night;
    host.classList.toggle('vr-night', night);
    engine.setTheme(night ? 'dark' : 'light');
    scene.background = new Be(night ? 0x141b28 : 0xf1f4f7);
    $('theme').textContent = night ? '浅色背景' : '深色背景';
    invalidate();
  };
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
      $('guide').hidden = true;
      host.classList.remove('vr-night');
      engine.dispose();
    },
  };
}
