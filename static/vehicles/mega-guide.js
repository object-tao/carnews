(() => {
  const trial = document.getElementById('mega-stack');
  const input = trial.querySelector('#mg-height');
  const examples = trial.querySelectorAll('[data-clearance]');

  function update() {
    const height = input.valueAsNumber;
    const stack = 2 * height;
    input.setAttribute('aria-valuetext', height + ' 厘米');
    trial.querySelector('#mg-unit').textContent = height + ' 厘米';
    trial.querySelector('#mg-total').textContent = (stack / 100).toFixed(2) + ' 米';

    for (const example of examples) {
      const gap = Number(example.dataset.clearance) - stack;
      const result = example.querySelector('.mg-result');
      result.classList.toggle('mg-over', gap <= 0);
      result.textContent = gap === 0 ? '无余量' : (gap < 0 ? '超出 ' : '余高 ') + Math.abs(gap) + ' cm';

      // One drawing unit per cm. Keep the 14 cm pallet base fixed while scaling the cartons.
      example.querySelector('.mg-box').setAttribute('transform',
        'translate(0 -14) scale(1 ' + (height - 14) / 128 + ') translate(0 14)');
      example.querySelector('.mg-upper').setAttribute('y', 330 - height);
      const excess = example.querySelector('.mg-excess');
      excess.setAttribute('y', 330 - stack);
      excess.setAttribute('height', Math.max(0, -gap));
      example.querySelector('.mg-limit').setAttribute('stroke', gap <= 0 ? '#bd1b32' : '#1a466f');
    }
  }
  input.addEventListener('input', update);
  trial.querySelector('#mg-controls').hidden = false;
  update();
})();
