// REEFER exhibit: front-mounted refrigeration, evaporator, ducts and airflow.
export function mountCooling({
  kit,
  studio,
  add,
  bolt,
  tractor,
  sides,
  FLOOR,
  height,
  state,
  shown,
  selectView,
  software,
  invalidate,
}) {
  const { rod, panel, turning, qt, solid, chrome, iron, alloy, nickel, packParts } = kit;
  const gun = 0x394859,
    black = 0x141c29;
  const unit = add(),
    duct = add(),
    rotors = [],
    arrows = [],
    T = FLOOR + height;
  tractor.position.x = 0.36;
  function fan(x, y, z, r, side) {
    rod(unit, 0x111d2e, x, y, z, r + 0.018, 0.034, 'x', 48);
    let f = add();
    f.position.set(x + side * 0.03, y, z);
    rotors.push(f);
    for (let i = 0; i < 7; i++) {
      let a = (i * 6.283) / 7;
      let blade = panel(
        f,
        0x6e899b,
        0,
        Math.cos(a) * r * 0.56,
        Math.sin(a) * r * 0.56,
        0.025,
        r * 0.78,
        r * 0.24,
        0.009,
      );
      blade.rotation.x = a + 0.27;
    }
    rod(f, chrome, 0, 0, 0, r * 0.21, 0.07, 'x');
    for (let k = 1; k <= 5; k++) {
      let ring = turning(
        unit,
        gun,
        [
          [(r * k) / 5 - 0.005, -0.003],
          [(r * k) / 5, 0.004],
          [(r * k) / 5 + 0.005, -0.003],
        ],
        0,
        Math.PI * 2,
        48,
      );
      ring.position.set(x + side * 0.064, y, z);
      ring.rotation.y = Math.PI / 2;
    }
    for (let a = 0; a < 4; a++)
      panel(unit, iron, x + side * 0.07, y, z, 0.013, r * 2, 0.012).rotation.x = (a * Math.PI) / 4;
  }
  panel(unit, 0xe2ebef, 8.11, T - 1.17, 0, 0.56, 2.28, 2.04, 0.116);
  panel(unit, gun, 8.395, T - 0.545, 0, 0.07, 0.875, 1.85, 0.032);
  for (let s of sides) {
    fan(8.44, T - 0.54, s * 0.441, 0.37, 1);
    panel(unit, 0x183358, 8.404, T - 1.618, s * 0.69, 0.038, 1.095, 0.396, 0.018);
    for (let k = 0; k < 13; k++) panel(unit, nickel, 8.43, T - 1.22 - k * 0.063, s * 0.69, 0.028, 0.016, 0.31);
    for (let k = 0; k < 15; k++) panel(unit, gun, 8.132, T - 0.28 - k * 0.052, s * 1.023, 0.31, 0.024, 0.012);
    panel(unit, 0x007baf, 8.11, T - 1.95, s * 1.025, 0.37, 0.089, 0.013);
    panel(unit, black, 8.136, T - 1.47, s * 1.029, 0.295, 0.278, 0.023);
    panel(unit, 0x21b5ba, 8.136, T - 1.421, s * 1.044, 0.231, 0.082, 0.016);
    for (let k = 0; k < 4; k++) bolt(unit, 8.049 + 0.056 * k, T - 1.536, s * 1.05, 0.017);
  }
  panel(unit, black, 8.41, T - 1.65, 0, 0.045, 0.98, 0.86);
  for (let k = 0; k < 19; k++) panel(unit, alloy, 8.44, T - 1.204 - 0.049 * k, 0, 0.029, 0.015, 0.827);
  panel(unit, gun, 7.718, FLOOR + 1.12, 0, 0.056, 2.19, 1.76);
  for (let j = -8; j <= 8; j++) panel(unit, alloy, 7.666, FLOOR + 1.12, j * 0.1, 0.054, 2.12, 0.042);
  panel(unit, 0xe6edee, 7.554, T - 0.316, 0, 0.374, 0.59, 2.227, 0.046);
  for (let j of [-1, 0, 1]) fan(7.356, T - 0.31, j * 0.67, 0.219, -1);
  for (let s of sides) {
    panel(duct, 0xacc9d8, 0.87, T - 0.063, s * 0.879, 12.91, 0.108, 0.375, 0.038);
    for (let i = 0; i < 22; i++) {
      let x = -5.38 + i * 0.586;
      panel(duct, gun, x, T - 0.119, s * 0.88, 0.22, 0.01, 0.258);
      for (let k = 0; k < 4; k++) panel(duct, alloy, x - 0.077 + k * 0.05, T - 0.128, s * 0.88, 0.011, 0.018, 0.249);
    }
  }
  panel(unit, alloy, 3.12, -1.44, -0.814, 1.44, 0.535, 0.56, 0.082);
  for (let x of [2.634, 3.606]) panel(unit, iron, x, -1.44, -0.814, 0.071, 0.557, 0.578, 0.025);
  rod(unit, black, 3.27, -1.289, -1.106, 0.087, 0.061);
  packParts(duct);
  packParts(unit);
  for (let i = 0; i < 42; i++) {
    let o = add();
    let color = i < 21 ? 0x004fdb : 0xcb1613;
    rod(o, color, -0.091, 0, 0, 0.039, 0.32, 'x', 10);
    let head = solid(o, new qt(0, 0.103, 0.205, 12), color, 0.152, 0, 0);
    head.rotation.z = -Math.PI / 2;
    o.children.forEach((m) => {
      m.material.emissive.setHex(color);
      m.material.emissiveIntensity = 0.23;
      m.castShadow = false;
    });
    arrows.push(o);
  }
  const powerButton = studio.querySelector('#cool-power');
  const flowButton = studio.querySelector('#cool-flow');
  const status = studio.querySelector('#cool-status');
  const temp = studio.querySelector('#cool-temp');
  const value = studio.querySelector('#cool-value');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let power = false,
    flow = false,
    visible = true,
    timer;
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && power) invalidate();
  });
  observer.observe(studio.querySelector('canvas'));
  function sync() {
    powerButton.textContent = power ? '停止机组' : '启动机组';
    powerButton.setAttribute('aria-pressed', String(power));
    flowButton.textContent = flow ? '隐藏气流' : '冷气循环';
    flowButton.setAttribute('aria-pressed', String(flow));
    status.textContent = !power ? '已停机' : state.door ? '后门开启 · 冷气外逸' : '机组运行';
    value.textContent = temp.value + ' °C';
    temp.setAttribute('aria-valuetext', value.textContent);
    invalidate();
  }
  powerButton.onclick = () => {
    power = !power;
    if (!power) flow = false;
    sync();
  };
  flowButton.onclick = () => {
    if (flow) {
      flow = false;
      sync();
    } else selectView('air');
  };
  temp.oninput = sync;
  function view(name) {
    flow = name === 'air';
    if (flow) power = true;
    if (name === 'air' || name === 'evap') {
      state.open = 1;
      state.roof = Number(name === 'evap');
    }
    if (name === 'motor') state.open = state.roof = 0;
    if (name === 'evap' || name === 'motor') {
      state.door = shown.door = 0;
      state.layers = 0;
    }
  }
  function render() {
    duct.visible = !state.roof && state.view !== 'evap';
    const ts = reduced.matches ? 0 : performance.now();
    const on = power && flow && state.view === 'air';
    if (power) for (let rotor of rotors) rotor.rotation.x = ts * 0.006;
    arrows.forEach((o, i) => {
      let cold = i < 21,
        t = ((ts * 0.000117 + (i % 21) / 21) % 1) * 15.16;
      let leak = shown.door > 0.42;
      o.visible = on && (!leak || cold || i % 3 === 0);
      if (!o.visible) return;
      let dir = cold ? -1 : 1,
        v = Math.min(t, 12.86),
        drop = Math.max(0, t - 12.86);
      let x = cold ? 7.19 - v : -5.67 + v,
        y = cold ? T - 0.33 - drop : FLOOR + 0.23 + drop;
      let z = state.layers ? 1.345 : 0.54;
      if (leak && cold && t > 11.9) {
        x = 7.19 - t;
        y = T - 0.33 - (t - 11.9) * 0.72;
        z = 0.54;
      }
      o.position.set(x, y, z);
      o.rotation.z = leak && cold && t > 11.9 ? -2.52 : drop > 0 ? (dir * Math.PI) / 2 : cold ? Math.PI : 0;
    });
    if (
      power &&
      !reduced.matches &&
      visible &&
      (on || ['motor', 'evap', 'hero', 'internal', 'side'].includes(state.view))
    ) {
      if (!software) invalidate();
      else if (!timer)
        timer = setTimeout(() => {
          timer = null;
          invalidate();
        }, 200);
    }
  }
  return {
    sync,
    view,
    render,
    reset() {
      power = flow = false;
      temp.value = temp.defaultValue;
    },
    dispose() {
      observer.disconnect();
      clearTimeout(timer);
    },
  };
}
