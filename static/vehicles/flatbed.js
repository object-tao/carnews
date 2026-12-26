// A transverse line carries one through axle or two independent short axles.
// Both layouts use twin tires at each axle end.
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
    count = Number(host.dataset.flatAxles),
    lineCount = Number(host.dataset.flatLines),
    paired = count === 2 * lineCount,
    separate = $('separate');
  const front = 3.4,
    rear = front - length,
    middle = (front + rear) / 2;
  // Preserve axle spacing from the attachments and reference the group to the tail.
  const pitch = lineCount < 7 ? 1.9 : 1.7,
    center = rear + 6.8;
  const lines = Array.from({ length: lineCount }, (_, i) => center + (i - (lineCount - 1) / 2) * pitch);
  const firstLine = lines[lineCount - 1];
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
    shortAxles = [],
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
  groundPads(shadows, false, paired ? 0.8 : undefined);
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

  // Each short axle has its own spring seat, brake drums and four wheels.
  // Local z is measured from the seat so the inner hubs face the centre gap.
  function shortAxle(x, z, number) {
    const shaft = group(axles);
    shaft.position.set(x, -1.526, z);
    shaft.userData.mount = z;
    shaft.userData.number = number;
    shortAxles.push(shaft);
    rod(shaft, iron, 0, 0, 0, 0.086, 1.2);
    panel(shaft, steelBlue, 0, -0.109, 0, 0.31, 0.042, 0.18);
    panel(shaft, iron, 0, 0.045, 0, 0.26, 0.177, 0.17, 0.025);
    for (const side of sides) {
      rod(shaft, shadowSteel, 0, 0, side * 0.14, 0.178, 0.08);
      rod(shaft, nickel, 0, 0, side * 0.18, 0.148, 0.018);
      for (const distance of [0.33, 0.605]) {
        const wheel = mr(x, z + side * distance, distance > 0.5, side);
        wheel.scale.z = 0.77;
        wheel.userData.mount = z;
        wheel.userData.offset = side * distance;
        root.add(wheel);
        wheels.push(wheel);
      }
    }
    packParts(shaft);
  }

  for (const [i, x] of lines.entries()) {
    if (!paired) rod(axles, iron, x, -1.526, 0, 0.11, 2.62);
    for (const s of sides) {
      const z = s * (paired ? 0.8 : 0.58);
      if (paired) {
        shortAxle(x, z, (lineCount - i) * 2 - (s < 0 ? 1 : 0));
      } else {
        for (const offset of [-0.167, 0.167]) {
          const wheel = mr(x, s * (1.175 + offset));
          wheels.push(wheel);
          root.add(wheel);
        }
        rod(axles, shadowSteel, x, -1.526, s * 0.647, 0.132, 0.17);
        rod(axles, iron, x, -1.526, s * 0.784, 0.193, 0.096);
        rod(axles, nickel, x, -1.526, s * 0.835, 0.172, 0.021);
        rod(axles, tar, x, -1.326, s * 0.389, 0.101, 0.178);
        rod(axles, alloy, x, -1.326, s * 0.475, 0.106, 0.026);
        linkBar(axles, iron, [x, -1.326, s * 0.451], [x + 0.092, -1.53, s * 0.552], 0.026);
        panel(axles, iron, x, -1.487, z, 0.259, 0.188, 0.163, 0.027);
      }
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
        hexBolt(springs, x + 0.61 * d, -1.17, z + s * 0.151, 0.036);
        if (paired) {
          panel(springs, steelBlue, x + 0.61 * d, -0.994, s * 0.72, 0.25, 0.085, 0.43);
        }
        const clamps = paired ? springs : axles;
        rod(clamps, nickel, x + d * 0.094, -1.438, z, 0.016, 0.417, 'y', 10);
        rod(clamps, alloy, x + d * 0.094, -1.65, z, 0.026, 0.046, 'y', 6);
      }
      if (!paired) panel(axles, steelBlue, x, -1.644, z, 0.301, 0.036, 0.189);
      const damper = paired ? s * 0.68 : s * 0.425;
      linkBar(springs, 0xae6723, [x, -1.486, damper], [x - 0.139, -1.105, damper + s * 0.011], 0.039);
      linkBar(springs, chrome, [x - 0.139, -1.105, damper + s * 0.011], [x - 0.189, -0.906, damper + s * 0.011], 0.024);
    }
  }
  if (!paired) packParts(axles);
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
    if (paired) $('line').textContent = (load / lineCount).toFixed(1) + ' t';
    else $('total').textContent = 22 + load + ' t';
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
  if (paired) {
    separate.oninput = () => invalidate();
    $('join').onclick = () => {
      separate.value = '0';
      invalidate();
    };
  }
  $('reset').onclick = () => {
    weight.value = weight.defaultValue;
    cab.value = '0';
    spring.checked = true;
    if (paired) separate.value = separate.defaultValue;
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
    const spread = (lineCount - 1) * pitch;
    const views = {
      hero: [[mid, -0.41, 0], [0.71, 0.39, 1], fullWidth * 0.965, 9.7],
      side: [[mid, -0.36, 0], [0.001, 0.056, 1], fullWidth, 6.3],
      top: [[mid, -0.48, 0], [0, 1, 0.0001], fullWidth, 6.5],
      axles: [[center, -1.35, 0], [0, 1, 0.0001], spread + 2.05, 6.9],
      pairDetail: [[firstLine, -1.526, 0], [1, 0.54, 0.27], 5.9, 2.6],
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
    if (active !== 'axles' && active !== 'pairDetail') return;
    const W = canvas.clientWidth,
      H = canvas.clientHeight;
    const radius = Math.min(14, W / (lineCount * 2.8));
    let out = '';
    function badge(x, z, number) {
      const p = vec(x, -1.526, z).project(camera);
      const cx = ((1 + p.x) * W) / 2,
        cy = ((1 - p.y) * H) / 2;
      const color = z > 0 ? '#b21b32' : '#192e54';
      let y = cy;
      if (paired) {
        // Keep the labels clear of the short shafts even on narrow screens.
        const single = active === 'pairDetail';
        const sign = single ? -1 : Math.sign(z);
        const pixels = (W * camera.zoom) / (camera.right - camera.left);
        const edge = cy + sign * pixels * (single ? 0.23 : 0.82);
        y = cy + sign * (pixels * (single ? 0.59 : 0.84) + radius + 7);
        out += `<line x1="${cx}" y1="${edge}" x2="${cx}" y2="${y}" stroke="${color}" stroke-width="1.4"/>`;
      }
      out += `<g transform="translate(${cx} ${y})">
        <circle r="${radius}" stroke="white" stroke-width="1.5" fill="${color}"/>
        <text y="4" fill="white" text-anchor="middle">${number}</text></g>`;
    }
    if (paired) {
      for (const shaft of shortAxles) {
        if (shaft.visible) badge(shaft.position.x, shaft.position.z, shaft.userData.number);
      }
    } else {
      lines.forEach((x, i) => badge(x, 0, lineCount - i));
    }
    svg.innerHTML = out;
  }
  function view(key) {
    active = key;
    cameraDirty = true;
    svg.replaceChildren();
    $('ramp').hidden = key !== 'rampDetail';
    $('spring').hidden = key !== 'bogieDetail';
    if (paired) $('pair').hidden = key !== 'pairDetail';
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
      const singleLine = active === 'pairDetail',
        diagram = active === 'axles' || singleLine,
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
      springs.visible = !(diagram && paired);
      const gap = singleLine ? Number(separate.value) / 100 : 0;
      for (const shaft of shortAxles) {
        shaft.visible = !singleLine || shaft.position.x === firstLine;
        shaft.position.z = shaft.userData.mount * (1 + gap);
      }
      for (const wheel of wheels) {
        if (paired) wheel.position.z = wheel.userData.mount * (1 + gap) + wheel.userData.offset;
        wheel.visible = !(suspension && spring.checked && wheel.position.z > 0) &&
          (!singleLine || wheel.position.x === firstLine);
      }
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
      let caption;
      if (singleLine) caption = '第一线 · 2 根短轴 · 8 条轮胎';
      else if (diagram) caption = `${lineCount} 线 · ${count} 轴 · ${wheels.length} 条挂车轮胎`;
      else if (active === 'rampDetail') caption = '爬梯收起 ' + Math.round(100 * tail.userData.fold) + '%';
      else if (bare) caption = `有效长度 ${length} m · 裸板展示`;
      else if (suspension) caption = spring.checked ? '近侧轮胎已隐藏' : '双胎与悬挂';
      else {
        const layout = paired ? `${lineCount}线${count}轴` : `${count} 轴`;
        caption = `${length} m · ${layout} · ${load ? '示例货重 ' + load + ' t' : '空载'}`;
      }
      $('caption').textContent = caption;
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
