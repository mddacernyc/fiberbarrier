(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Nav ---------- */
  const nav = document.querySelector('.nav');
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  window.addEventListener('scroll', () => nav.classList.toggle('scrolled', window.scrollY > 10), { passive: true });
  toggle.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });
  links.addEventListener('click', e => { if (e.target.tagName === 'A') links.classList.remove('open'); });

  /* ---------- Reveal on scroll ---------- */
  const revealTargets = document.querySelectorAll('.card, .stat, .step, .feas-item, .aud, .progress-card, .story-quote, .member, .compare, .journey, .road li, .lab-photo, .ingredient, .how-we-work');
  revealTargets.forEach(el => el.classList.add('reveal'));
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      io.unobserve(entry.target);
    });
  }, { threshold: 0.15 });
  revealTargets.forEach(el => io.observe(el));

  /* ---------- Hero counter ---------- */
  const counter = document.querySelector('[data-count]');
  function runCounter() {
    const target = +counter.dataset.count;
    const set = v => { counter.textContent = Math.round(v); };
    if (reduceMotion) { set(target); return; }
    const start = performance.now();
    const dur = 1600;
    (function tick() {
      const t = Math.min(Math.max((performance.now() - start) / dur, 0), 1);
      set(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
    })();
    // guarantee the final value even if animation frames are throttled
    setTimeout(() => set(target), dur + 200);
  }
  setTimeout(runCounter, 300);

  /* ---------- Progress bars ---------- */
  const barIO = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.querySelectorAll('.bar-fill').forEach(b => { b.style.width = b.dataset.width + '%'; });
      barIO.unobserve(entry.target);
    });
  }, { threshold: 0.4 });
  document.querySelectorAll('.progress-card').forEach(el => barIO.observe(el));

  /* ---------- Hero background: drifting droplets & fibers ---------- */
  const hero = document.getElementById('hero-canvas');
  const hctx = hero.getContext('2d');
  let hw, hh, dots = [];
  function sizeHero() {
    const dpr = window.devicePixelRatio || 1;
    hw = hero.offsetWidth; hh = hero.offsetHeight;
    hero.width = hw * dpr; hero.height = hh * dpr;
    hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(hw * hh / 16000);
    dots = Array.from({ length: n }, () => ({
      x: Math.random() * hw,
      y: Math.random() * hh,
      r: Math.random() * 4 + 1.5,
      vy: -(Math.random() * 0.3 + 0.1),
      vx: (Math.random() - 0.5) * 0.2,
      a: Math.random() * 0.35 + 0.1,
      c: Math.random() > 0.5 ? '63,179,192' : '46,123,196'
    }));
  }
  function drawHero(t) {
    hctx.clearRect(0, 0, hw, hh);
    // soft wave at the bottom, echoing the brand wave
    for (let k = 0; k < 2; k++) {
      hctx.beginPath();
      const base = hh - 40 - k * 26;
      hctx.moveTo(0, hh);
      for (let x = 0; x <= hw; x += 12) {
        hctx.lineTo(x, base + Math.sin(x / 70 + t / 1400 + k) * 10);
      }
      hctx.lineTo(hw, hh);
      hctx.fillStyle = k ? 'rgba(63,179,192,.08)' : 'rgba(31,95,168,.07)';
      hctx.fill();
    }
    dots.forEach(d => {
      d.y += d.vy; d.x += d.vx + Math.sin(t / 2000 + d.r) * 0.1;
      if (d.y < -10) { d.y = hh + 10; d.x = Math.random() * hw; }
      hctx.beginPath();
      hctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      hctx.fillStyle = `rgba(${d.c},${d.a})`;
      hctx.fill();
    });
    if (!reduceMotion) requestAnimationFrame(drawHero);
  }
  sizeHero();
  requestAnimationFrame(drawHero);

  /* ---------- Interactive model ---------- */
  const sim = document.getElementById('sim-canvas');
  const sctx = sim.getContext('2d');
  const countEl = document.getElementById('sim-count');
  const rateEl = document.getElementById('sim-rate');
  let sw, sh, fibers = [], mode = 'off', released = 0, lastSpawn = 0, coat = 0, simVisible = false;
  const REDUCTION = 0.95; // visual shedding cut when coated; readout shows the measured 85%+

  function sizeSim() {
    const dpr = window.devicePixelRatio || 1;
    sw = sim.offsetWidth; sh = sim.offsetHeight;
    sim.width = sw * dpr; sim.height = sh * dpr;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function fabricRect() {
    const w = Math.min(sw * 0.5, 420);
    return { x: (sw - w) / 2, y: sh * 0.16, w, h: Math.max(70, sh * 0.2) };
  }

  function spawnFiber() {
    const f = fabricRect();
    fibers.push({
      x: f.x + Math.random() * f.w,
      y: f.y + f.h,
      len: Math.random() * 10 + 6,
      ang: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.06,
      vy: Math.random() * 0.6 + 0.4,
      vx: (Math.random() - 0.5) * 0.6,
      hue: ['#e4566f', '#f2a33a', '#7c5cd6', '#e46f5c', '#3b82c4'][Math.floor(Math.random() * 5)],
      settled: false
    });
    released++;
    countEl.textContent = released.toLocaleString();
  }

  function drawFabric(f, t) {
    sctx.save();
    // fabric swatch with a gentle sway like it is in the wash
    const sway = Math.sin(t / 700) * 4;
    sctx.translate(sway, 0);
    sctx.fillStyle = '#5b7fa6';
    roundRect(f.x, f.y, f.w, f.h, 10); sctx.fill();
    // weave pattern
    sctx.strokeStyle = 'rgba(255,255,255,.18)';
    sctx.lineWidth = 2;
    for (let x = f.x + 8; x < f.x + f.w; x += 10) { sctx.beginPath(); sctx.moveTo(x, f.y + 4); sctx.lineTo(x, f.y + f.h - 4); sctx.stroke(); }
    for (let y = f.y + 8; y < f.y + f.h; y += 10) { sctx.beginPath(); sctx.moveTo(f.x + 4, y); sctx.lineTo(f.x + f.w - 4, y); sctx.stroke(); }
    // loose fuzzy fibers on the edge
    sctx.strokeStyle = 'rgba(91,127,166,.9)';
    sctx.lineWidth = 1.5;
    for (let i = 0; i < f.w; i += 7) {
      const wob = Math.sin(i * 0.9 + t / 300) * 3 * (1 - coat * 0.8);
      sctx.beginPath();
      sctx.moveTo(f.x + i, f.y + f.h);
      sctx.lineTo(f.x + i + wob, f.y + f.h + 8 * (1 - coat * 0.7));
      sctx.stroke();
    }
    // FiberBarrier coating glow
    if (coat > 0.01) {
      sctx.strokeStyle = `rgba(143,216,216,${coat})`;
      sctx.lineWidth = 6;
      sctx.shadowColor = 'rgba(63,179,192,.8)';
      sctx.shadowBlur = 18 * coat;
      roundRect(f.x - 4, f.y - 4, f.w + 8, f.h + 8, 14); sctx.stroke();
      sctx.shadowBlur = 0;
      sctx.fillStyle = `rgba(143,216,216,${coat * 0.22})`;
      roundRect(f.x - 4, f.y - 4, f.w + 8, f.h + 8, 14); sctx.fill();
      sctx.font = '600 13px "Space Grotesk", sans-serif';
      sctx.fillStyle = `rgba(13,41,68,${coat})`;
      sctx.textAlign = 'center';
      sctx.fillText('FIBERBARRIER COATING', f.x + f.w / 2, f.y - 14);
    }
    sctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    sctx.beginPath();
    sctx.moveTo(x + r, y);
    sctx.arcTo(x + w, y, x + w, y + h, r);
    sctx.arcTo(x + w, y + h, x, y + h, r);
    sctx.arcTo(x, y + h, x, y, r);
    sctx.arcTo(x, y, x + w, y, r);
    sctx.closePath();
  }

  function drawWater(t) {
    sctx.fillStyle = 'rgba(255,255,255,.25)';
    for (let i = 0; i < 3; i++) {
      sctx.beginPath();
      const base = sh * (0.08 + i * 0.03);
      sctx.moveTo(0, base);
      for (let x = 0; x <= sw; x += 10) sctx.lineTo(x, base + Math.sin(x / 50 + t / 900 + i * 2) * 4);
      sctx.lineTo(sw, base + 3); sctx.lineTo(0, base + 3);
      sctx.fill();
    }
    // drain label
    sctx.fillStyle = 'rgba(13,41,68,.45)';
    sctx.font = '600 12px "Space Grotesk", sans-serif';
    sctx.textAlign = 'left';
    sctx.fillText('WASH WATER → DRAIN → WATERWAYS', 16, sh - 14);
  }

  function stepSim(t) {
    if (!simVisible) { requestAnimationFrame(stepSim); return; }
    coat += ((mode === 'on' ? 1 : 0) - coat) * 0.05;
    sctx.clearRect(0, 0, sw, sh);
    drawWater(t);

    const baseInterval = 45; // ms between fibers with no protection
    const interval = mode === 'on' ? baseInterval / (1 - REDUCTION) : baseInterval;
    if (t - lastSpawn > interval) { spawnFiber(); lastSpawn = t; }

    const floor = sh - 30;
    fibers.forEach(p => {
      if (!p.settled) {
        p.y += p.vy; p.x += p.vx + Math.sin(t / 500 + p.len) * 0.3; p.ang += p.spin;
        if (p.y >= floor - Math.random() * 18) p.settled = true;
      }
      sctx.save();
      sctx.translate(p.x, p.y);
      sctx.rotate(p.ang);
      sctx.strokeStyle = p.hue;
      sctx.lineWidth = 2;
      sctx.lineCap = 'round';
      sctx.beginPath();
      sctx.moveTo(-p.len / 2, 0);
      sctx.quadraticCurveTo(0, -p.len / 4, p.len / 2, 0);
      sctx.stroke();
      sctx.restore();
    });
    // keep the scene from filling up forever
    if (fibers.length > 900) fibers.splice(0, fibers.length - 900);

    drawFabric(fabricRect(), t);
    requestAnimationFrame(stepSim);
  }

  document.querySelectorAll('.sim-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.sim-btn').forEach(b => b.classList.toggle('active', b === btn));
      mode = btn.dataset.mode;
      fibers = [];
      released = 0;
      countEl.textContent = '0';
      rateEl.textContent = mode === 'on' ? '85%+' : '0%';
    });
  });

  new IntersectionObserver(entries => {
    simVisible = entries[0].isIntersecting;
  }).observe(sim);

  sizeSim();
  requestAnimationFrame(stepSim);

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { sizeHero(); sizeSim(); }, 150);
  });
})();
