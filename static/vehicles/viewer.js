const studio = document.querySelector('.vr-studio');
const stage = studio.querySelector('.vr-stage');
const canvas = stage.querySelector('canvas');
const preview = stage.querySelector('img');
const tools = stage.querySelector('.vr-tools');
const status = stage.querySelector('#vr-status');
const help = stage.querySelector('#vr-help');
const caption = studio.querySelector('#vr-caption');
const adjustments = studio.querySelector('#vr-adjust');
const ramp = studio.querySelector('#rampTravel');
const full = tools.querySelector('[data-action="full"]');
const views = Array.from(studio.querySelectorAll('[data-view]'));
let selected = views[0];
let scene;
let still = false;
let frame;
let previous = 0;
let remaining = 0;

// Render while something is changing. An idle view needs no animation loop.
function drawFor(seconds = 0) {
  remaining = still ? 0 : Math.max(remaining, seconds);
  if (scene && !frame) frame = requestAnimationFrame(draw);
}

function draw(now) {
  frame = null;
  if (!scene) return;
  const dt = Math.min(.1, Math.max(.001, (now - previous) / 1000));
  previous = now;
  try {
    scene.render(dt);
  } catch {
    fallback();
    return;
  }
  if (!preview.hidden) {
    preview.hidden = true;
    tools.hidden = adjustments.hidden = false;
    status.textContent = '3D 视图';
  }
  remaining -= dt;
  if (remaining > 0) drawFor();
}

function resize() {
  if (!scene || !canvas.clientHeight) return;
  scene.resize();
  drawFor();
}

function setView(link) {
  const name = link.dataset.view;
  selected.removeAttribute('aria-current');
  selected = link;
  selected.setAttribute('aria-current', 'true');
  caption.textContent = link.dataset.caption;
  for (const control of adjustments.children) {
    control.hidden = control.dataset.for !== 'all' && control.dataset.for !== name;
  }
  if (!scene) {
    preview.src = link.href;
    preview.alt = link.textContent + '模型预览';
    return;
  }
  scene.view(name);
  resize();
  drawFor(name === 'axles' ? 2.5 : 0);
}

function fallback() {
  scene?.dispose();
  scene = null;
  cancelAnimationFrame(frame);
  canvas.hidden = tools.hidden = adjustments.hidden = true;
  preview.hidden = false;
  status.textContent = '静态视图';
  help.textContent = '当前使用模型图片，可切换部件查看特写';
  setView(selected);
}

for (const link of views) {
  // A fast spin can suppress the next synthetic click on touch screens.
  // Only handle a short, stationary tap here. Leave scrolling and long presses native.
  let tap;
  link.addEventListener('touchstart', event => {
    tap = event.touches.length === 1 ? event : null;
  }, {passive: true});
  link.addEventListener('touchend', event => {
    const start = tap;
    tap = null;
    if (!start || event.touches.length || event.timeStamp - start.timeStamp > 400 || !event.cancelable) return;
    const from = start.changedTouches[0], to = event.changedTouches[0];
    if (from.identifier !== to.identifier || Math.hypot(to.clientX - from.clientX, to.clientY - from.clientY) > 9) return;
    event.preventDefault();
    setView(link);
  }, {passive: false});
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setView(link);
  });
}

function syncFull() {
  const expanded = document.fullscreenElement === stage || stage.classList.contains('vr-cover');
  full.setAttribute('aria-pressed', String(expanded));
  full.title = expanded ? '退出全屏' : '全屏查看';
  full.setAttribute('aria-label', full.title);
  resize();
}

async function toggleFull() {
  if (document.fullscreenElement === stage) {
    await document.exitFullscreen();
  } else if (stage.classList.contains('vr-cover')) {
    stage.classList.remove('vr-cover');
  } else {
    try {
      await stage.requestFullscreen();
    } catch {
      stage.classList.add('vr-cover');
    }
  }
  syncFull();
}

document.addEventListener('fullscreenchange', syncFull);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && stage.classList.contains('vr-cover')) toggleFull();
});

function zoom(factor) {
  scene.zoomBy(factor);
  drawFor();
}

tools.addEventListener('click', event => {
  switch (event.target.closest('button')?.dataset.action) {
    case 'out': zoom(1/1.25); break;
    case 'in': zoom(1.25); break;
    case 'reset': setView(selected); break;
    case 'full': toggleFull(); break;
  }
});
canvas.addEventListener('keydown', event => {
  if (!scene) return;
  switch (event.key) {
    case 'ArrowLeft': scene.rotate(-.15, 0); break;
    case 'ArrowRight': scene.rotate(.15, 0); break;
    case 'ArrowUp': scene.rotate(0, -.15); break;
    case 'ArrowDown': scene.rotate(0, .15); break;
    case '+': case '=': zoom(1.25); break;
    case '-': zoom(1/1.25); break;
    case 'Home': setView(selected); break;
    default: return;
  }
  event.preventDefault();
  drawFor();
});
adjustments.addEventListener('input', event => drawFor(event.target === ramp ? 1.6 : 0));
for (const button of adjustments.querySelectorAll('[data-ramp]')) {
  button.addEventListener('click', () => {
    ramp.value = button.dataset.ramp;
    drawFor(1.6);
  });
}

async function start() {
  status.textContent = '加载模型中';
  try {
    const gl = window.WebGL2RenderingContext && canvas.getContext('webgl2', {antialias:true, powerPreference:'high-performance'});
    if (!gl) {
      fallback();
      return;
    }
    const [engine, model, cooling, chassis, yard] = await Promise.all([
      import(studio.dataset.engine), import(studio.dataset.scene),
      studio.dataset.cooling ? import(studio.dataset.cooling) : null,
      studio.dataset.chassis ? import(studio.dataset.chassis) : null,
      studio.dataset.yard ? import(studio.dataset.yard) : null
    ]);
    canvas.hidden = false;
    // Software rendering is expensive. Keep the geometry, skip animated transitions and shadows.
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const software = Boolean(debug && /swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)));
    still = software || matchMedia('(prefers-reduced-motion: reduce)').matches;
    scene = model.mount(canvas, {
      engine, software, still, cooling, chassis, yard,
      selectView: name => setView(views.find(link => link.dataset.view === name))
    });
    scene.onChange(() => drawFor());
    canvas.addEventListener('webglcontextlost', fallback, {once:true});
    help.textContent = matchMedia('(pointer:coarse)').matches ? '单指旋转 · 双指缩放' : '拖动旋转 · 滚轮缩放 · 右键平移';
    new ResizeObserver(resize).observe(stage);
    setView(views.find(link => link.dataset.view === scene.initialView) || selected);
  } catch {
    fallback();
  }
}
start();
