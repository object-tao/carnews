// Fixed flatbeds from flat-136-{5,6,7} and flat-17-{5,6,7,8}.
// Each line has one through axle, with a twin wheel pair on each end.
export function mount(canvas, { engine: kit, chassis, software, still, selectView }) {
  const {
    Be,
    L,
    _u,
    alloy,
    chrome,
    gu,
    iron,
    linkBar,
    nickel,
    packParts,
    panel,
    rod,
    rt,
    shadowSteel,
    steelBlue,
    tar,
    turning,
  } = kit;
  const host = canvas.closest('.vr-studio');
  const $ = (key) => document.getElementById('flat-' + key);
  const svg = host.querySelector('#tel-scale'),
    ramp = document.getElementById('rampTravel'),
    spring = document.getElementById('showSpring');
  const length = Number(host.dataset.flatMm) / 1000,
    count = Number(host.dataset.flatAxles);
  const front = 3.4,
    rear = front - length,
    middle = (front + rear) / 2;
  // Preserve axle spacing from the attachments and reference the group to the tail.
  const pitch = count < 7 ? 1.9 : 1.7,
    center = rear + 6.8;
  const lines = Array.from({ length: count }, (_, i) => center + (i - (count - 1) / 2) * pitch);
  const { kg, mr, rigDeck, rigNeck, rigRamps, groundPads, hexBolt, marine, gun } = chassis.trailerParts(
    kit,
    lines,
  );
  const engine = _u(canvas, { frustumSize: 11, pixelRatioCap: software ? 1 : 1.5, software, still });
  const { scene, root, camera, renderer, controls } = engine;
  const vec = (x, y, z) => new L(x, y, z);
  const group = (parent = root) => {
    const g = new rt();
    parent.add(g);
    return g;
  };
  const sides = [-1, 1];
  let invalidate = () => {},
    active = 'hero',
    cameraDirty = true;
  const wheels = [],
    tractor = kg(),
    shadows = group(),
    bed = group(),
    deck = group(bed),
    frame = group(bed),
    neck = group(),
    tail = group(),
    axles = group(),
    springs = group(),
    cargo = group(bed);
  root.add(tractor);
  groundPads(shadows, false);
  const ground = gu({ y: -1.95, radius: length * 0.64 });
  ground.traverse((o) => {
    if (o.name === 'baseMount_ring') o.visible = false;
  });
  ground.userData.contactMaterial.uniforms.uOpacity.value = 0.4;
  shadows.add(ground);
  ground.position.x = (rear + 10.6) / 2;
  rigNeck(neck);
  rod(neck, iron, 5.15, -0.334, 0, 0.167, 0.086, 'y');
  rod(neck, alloy, 5.15, -0.47, 0, 0.093, 0.203, 'y');
  rod(neck, iron, 5.15, -0.58, 0, 0.137, 0.056, 'y');
  // Only the deck panels change length. Wheels, neck, hinges and cylinders retain their sizes.
  rigDeck(deck);
  deck.scale.x = length / 11.8;
  deck.position.x = front * (1 - deck.scale.x);
  tail.position.x = rear + 8.4;
  const advance = rigRamps(tail);
  advance(Infinity);
  for (const s of sides) {
    panel(frame, steelBlue, middle, -0.82, s * 0.638, length, 0.326, 0.115);
    for (const y of [-0.656, -0.989]) panel(frame, marine, middle, y, s * 0.638, length, 0.048, 0.318);
    const ribs = Math.ceil(length / 0.62);
    for (let i = 0; i < ribs; i++) {
      const x = rear + ((i + 0.5) * length) / ribs;
      panel(frame, marine, x, -0.816, s * 0.626, 0.044, 0.301, 0.281);
      hexBolt(frame, x, -0.774, s * 0.781, 0.023);
    }
    for (let j = 0; j < 3; j++)
      rod(
        frame,
        [tar, 0x923325, iron][j],
        middle,
        -0.976,
        s * (0.37 + j * 0.061),
        0.017,
        length - 0.26,
        'x',
        10,
      );
  }
  const beams = Math.ceil(length / 0.95);
  for (let i = 0; i < beams; i++)
    panel(frame, gun, rear + ((i + 0.5) * length) / beams, -0.725, 0, 0.128, 0.182, 3.16);
  packParts(frame);

  for (const x of lines) {
    rod(axles, iron, x, -1.526, 0, 0.11, 2.62);
    for (const s of sides) {
      for (const offset of [-0.167, 0.167]) {
        const wheel = mr(x, s * (1.175 + offset));
        wheels.push(wheel);
        root.add(wheel);
      }
      const z = s * 0.58;
      rod(axles, shadowSteel, x, -1.526, s * 0.647, 0.132, 0.17);
      rod(axles, iron, x, -1.526, s * 0.784, 0.193, 0.096);
      rod(axles, nickel, x, -1.526, s * 0.835, 0.172, 0.021);
      rod(axles, tar, x, -1.326, s * 0.389, 0.101, 0.178);
      rod(axles, alloy, x, -1.326, s * 0.475, 0.106, 0.026);
      linkBar(axles, iron, [x, -1.326, s * 0.451], [x + 0.092, -1.53, s * 0.552], 0.026);
      panel(axles, iron, x, -1.487, z, 0.259, 0.188, 0.163, 0.027);
      for (let layer = 0; layer < 6; layer++) {
        const half = 0.62 - layer * 0.055;
        for (const d of sides) {
          const spring = panel(
            springs,
            layer % 2 ? iron : shadowSteel,
            x + (half * d) / 2,
            -1.261 - layer * 0.021,
            z,
            half + 0.006,
            0.021,
            0.158,
          );
          spring.rotation.z = d * 0.145;
        }
      }
      for (const d of sides) {
        panel(springs, marine, x + 0.61 * d, -1.086, z, 0.15, 0.291, 0.202, 0.021);
        rod(springs, nickel, x + 0.61 * d, -1.17, z, 0.052, 0.25);
        hexBolt(springs, x + 0.61 * d, -1.17, s * 0.731, 0.036);
        rod(axles, nickel, x + d * 0.094, -1.438, z, 0.016, 0.417, 'y', 10);
        rod(axles, alloy, x + d * 0.094, -1.65, z, 0.026, 0.046, 'y', 6);
      }
      panel(axles, steelBlue, x, -1.644, z, 0.301, 0.036, 0.189);
      linkBar(springs, 0xae6723, [x, -1.486, s * 0.425], [x - 0.139, -1.105, s * 0.436], 0.039);
      linkBar(springs, chrome, [x - 0.139, -1.105, s * 0.436], [x - 0.189, -0.906, s * 0.436], 0.024);
    }
  }
  packParts(axles);
  packParts(springs);

  // Steel coils rest on timber cradles. Weight is a teaching input, not inferred from mesh volume.
  for (const delta of [-2.62, 0, 2.62]) {
    const roll = group(cargo);
    roll.position.set(middle + delta, 0.69, 0);
    turning(
      roll,
      0x657585,
      [
        [0.35, -0.88],
        [0.35, 0.88],
        [0.99, 0.88],
        [1, 0.86],
        [1, -0.86],
        [0.99, -0.88],
        [0.35, -0.88],
      ],
      0,
      Math.PI * 2,
      72,
    );
    for (const s of sides) {
      for (let j = 0; j < 15; j++) {
        const r = 0.354 + j * 0.043;
        turning(
          roll,
          j % 2 ? alloy : nickel,
          [
            [r, 0.883 * s],
            [r + 0.042, 0.883 * s],
          ],
          0,
          Math.PI * 2,
          64,
        );
      }
      panel(roll, 0x895a31, s * 0.49, -1.013, 0, 0.24, 0.225, 2.28, 0.018);
      panel(roll, 0x99683a, s * 0.635, -0.884, 0, 0.24, 0.16, 2.21, 0.016).rotation.z = s * 0.58;
      turning(roll, shadowSteel, [
        [1.004, s * 0.53 - 0.043],
        [1.004, s * 0.53 + 0.043],
      ]);
      const strapColor = 0xe6841d;
      for (const d of sides) {
        const strap = panel(roll, strapColor, s * 0.422, -0.104, d * 1.217, 0.08, 2.157, 0.031);
        strap.rotation.x = -d * 0.314;
      }
      panel(roll, strapColor, s * 0.422, 0.916, 0, 0.08, 0.028, 1.794);
    }
    packParts(roll);
  }
  const presets = host.querySelectorAll('[data-flat-load]');
  const weight = $('weight'),
    cab = $('cab');
  $('length').textContent = length + ' m';
  $('tires').textContent = wheels.length + ' 条';
  function readings() {
    const load = +weight.value;
    $('mass').textContent = load + ' t';
    $('axle').textContent = (load / count).toFixed(1) + ' t';
    $('tire').textContent = (load / wheels.length).toFixed(2) + ' t';
    $('total').textContent = 22 + load + ' t';
    for (const el of presets) el.setAttribute('aria-pressed', String(+el.dataset.flatLoad === load));
    invalidate();
  }
  for (const el of presets)
    el.onclick = () => {
      weight.value = el.dataset.flatLoad;
      readings();
    };
  weight.oninput = readings;
  cab.onchange = () => {
    cameraDirty = true;
    invalidate();
  };
  spring.onchange = () => invalidate();
  $('reset').onclick = () => {
    weight.value = weight.defaultValue;
    cab.value = '0';
    spring.checked = true;
    ramp.value = '100';
    readings();
    selectView('hero');
  };
  readings();
  const tireX = lines[1];
  function fit() {
    const longNose = cab.value === '2',
      nose = longNose ? 12.8 : 11;
    const fullWidth = nose - rear + 1.35;
    const mid = (rear + nose) / 2;
    const spread = (count - 1) * pitch;
    const views = {
      hero: [[mid, -0.41, 0], [0.71, 0.39, 1], fullWidth * 0.965, 9.7],
      side: [[mid, -0.36, 0], [0.001, 0.056, 1], fullWidth, 6.3],
      top: [[mid, -0.48, 0], [0, 1, 0.0001], fullWidth, 6.5],
      axles: [[center, -1.35, 0], [0, 1, 0.0001], spread + 2.05, 6.9],
      neckDetail: [[4.76, -0.44, 0], [-0.46, 0.47, 1], 6.6, 4.75],
      deckDetail: [[middle, -0.53, 0.1], [-0.43, 0.88, 1], length + 2.9, 9.3],
      bogieDetail: [[tireX, -1.24, 0.46], [0.16, -0.19, 1], 3.6, 2.12],
      rampDetail: [[rear - 1.06, -0.11, 0], [-1, 0.37, 0.78], 7.4, 5.94],
      frontDetail: [[longNose ? 10.18 : 9.34, 0.13, 0], [1, 0.32, 0.72], longNose ? 8.1 : 6.6, 5.68],
      treadDetail: [[tireX, -1.5, 1.18], [0.59, 0.13, 1], 2.04, 1.6],
      bottomDetail: [[middle, -1.13, 0], [0.19, -1, 0.52], length + 2, 6.7],
      cargo: [[middle, 0.09, 0], [-0.42, 0.44, 1], 10.8, 6.7],
    };
    const [point, direction, width, height] = views[active];
    const p = vec(...point),
      a = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const s =
      Math.max(width, (height * a * canvas.clientHeight) / Math.max(120, canvas.clientHeight - 100)) / 2;
    camera.left = -s;
    camera.right = s;
    camera.top = s / a;
    camera.bottom = -s / a;
    camera.near = 0.1;
    camera.far = 790;
    camera.zoom = 1;
    controls.target.copy(p);
    camera.position.copy(
      vec(...direction)
        .normalize()
        .multiplyScalar(245)
        .add(p),
    );
    camera.updateProjectionMatrix();
    controls.update();
    cameraDirty = false;
  }
  function annotate() {
    if (active !== 'axles') return;
    const W = canvas.clientWidth,
      H = canvas.clientHeight;
    const radius = Math.min(14, W / (count * 2.8));
    let out = '';
    for (const [index, x] of lines.entries()) {
      const p = vec(x, -1.526, 0).project(camera);
      const cx = ((1 + p.x) * W) / 2,
        cy = ((1 - p.y) * H) / 2;
      out +=
        '<g transform="translate(' +
        cx +
        ' ' +
        cy +
        ')"><circle r="' +
        radius +
        '" stroke="white" stroke-width="1.5" fill="#192e54"/><text y="4" fill="white" text-anchor="middle">' +
        (count - index) +
        '</text></g>';
    }
    svg.innerHTML = out;
  }
  function view(key) {
    active = key;
    cameraDirty = true;
    svg.replaceChildren();
    $('ramp').hidden = key !== 'rampDetail';
    $('spring').hidden = key !== 'bogieDetail';
    if (key === 'rampDetail') ramp.value = '0';
    else ramp.value = '100';
    if (key === 'cargo' && +weight.value === 0) {
      weight.value = weight.defaultValue;
      readings();
    }
    $('caption').hidden = false;
  }
  scene.background = new Be(0xf1f4f7);
  renderer.shadowMap.autoUpdate = false;
  return {
    view,
    render(dt) {
      if (cameraDirty) fit();
      const diagram = active === 'axles',
        suspension = active === 'bogieDetail',
        bare = active === 'deckDetail';
      const load = +weight.value;
      const weightOnDeck = load > 0 && !bare;
      tractor.visible = neck.visible = tail.visible = !diagram;
      tractor.userData.bodies.forEach((body, i) => {
        body.visible = i === +cab.value;
      });
      bed.visible = !diagram;
      cargo.visible = weightOnDeck;
      for (const wheel of wheels) wheel.visible = !(suspension && spring.checked && wheel.position.z > 0);
      shadows.visible = camera.position.y > -1.95 && !diagram && !suspension;
      if (!diagram) {
        // Keep all tires on the ground as the springs and deck settle together.
        const sag = weightOnDeck ? Math.min(1, load / 100) * 0.065 : 0;
        bed.position.y = neck.position.y = tail.position.y = -sag;
        springs.scale.y = 1 - sag / 0.62;
        springs.position.y = -1.526 * (1 - springs.scale.y);
        advance(still || active !== 'rampDetail' ? Infinity : dt);
        if (Math.abs(tail.userData.fold - +ramp.value / 100) > 0.0001) invalidate();
      }
      $('caption').textContent = diagram
        ? count + ' 线 · ' + count + ' 轴 · ' + wheels.length + ' 条挂车轮胎'
        : active === 'rampDetail'
          ? '爬梯收起 ' + Math.round(100 * tail.userData.fold) + '%'
          : bare
            ? '有效长度 ' + length + ' m · 裸板展示'
            : suspension
              ? spring.checked
                ? '近侧轮胎已隐藏'
                : '双胎与悬挂'
              : length + ' m · ' + count + ' 轴 · ' + (load ? '示例货重 ' + load + ' t' : '空载');
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      annotate();
    },
    resize() {
      engine.resize();
      cameraDirty = true;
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
