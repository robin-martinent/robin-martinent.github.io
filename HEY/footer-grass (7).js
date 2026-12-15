/* Epis de ble et herbe folle en ASCII dans le footer, theme clair uniquement */
(() => {
  const canvas = document.getElementById('footerGrass');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const root = document.documentElement;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  const WHEAT = ['#b9a64a', '#c4a63a', '#a8a055', '#cdb25a'];   // tiges dorees
  const EARS = ['#d0a000', '#c99a10', '#dcae20'];                // epis
  const GREENS = ['#a8d98f', '#7cc45c', '#4c9a3f'];
  const WHEAT_SPACING = 11.3;   // ecart moyen entre deux epis
  const TUFT_EVERY = 69;      // une touffe d'herbe folle environ tous les x pixels
  const FINE_PATCH = 123;     // ecart moyen entre deux nappes d'herbe fine
  const FINE_SPACING = 7;      // ecart entre deux brins d'herbe fine
  const RADIUS = 150;         // zone d'action de la souris
  const PUSH = 80;            // ecartement maximal
  const GROW_MS = 2200;       // duree de la pousse

  const R = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  let plants = [], w = 0, h = 0, raf = 0, visible = false, start = null;
  const mouse = { x: -999, y: -999, sx: -999, sy: -999 };

  // curl : environ une plante sur six se recourbe vers le bas, les autres restent droites
  const make = (p) => Object.assign({ phase: R(0, 6.28), push: 0, speed: 0, curl: Math.random() < 0.17 ? R(22, 42) * (Math.random() < 0.5 ? -1 : 1) : 0 }, p);

  function build() {
    const dpr = window.devicePixelRatio || 1;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    plants = [];
    const maxLen = (ch) => Math.max(4, Math.floor((h - 24) / ch));

    // Herbe folle : touffes de taille et de forme variees, derriere et devant le ble
    const tuft = (cx, size, layer) => {
      const n = Math.round(R(4, 6) * size);
      for (let i = 0; i < n; i++) {
        const fs = Math.round(R(14, 22));
        const fch = Math.round(fs * 0.67);
        plants.push(make({
          x: cx + R(-10, 10) * size, ch: fch, font: 'bold ' + fs + 'px',
          len: Math.min(maxLen(fch), Math.max(3, Math.round(R(2, 10) * size * 0.8))),
          color: pick(GREENS), lean: (i - (n - 1) / 2) * R(12, 20) + R(-8, 8),
          pow: R(1.3, 1.7), wind: R(5, 8), delay: R(0.2, 0.5) + layer * 0.1, layer
        }));
      }
    };
    for (let cx = R(10, 120); cx < w; cx += R(0.6, 1.5) * TUFT_EVERY) tuft(cx, R(0.7, 1.4), 0);

    // Herbe fine : quelques nappes placees au hasard, plus de rares brins isoles
    const patches = [];
    for (let cx = R(0, 150); cx < w; cx += R(1.5, 4) * FINE_PATCH) patches.push({ cx, r: R(40, 110) });
    for (let layer = 0; layer < 3; layer++) {
      for (let x = layer * 3; x < w; x += R(0.7, 1.6) * FINE_SPACING) {
        const inPatch = patches.some((q) => Math.abs(x - q.cx) < q.r * (0.6 + 0.4 * Math.random()));
        if (!inPatch && Math.random() > 0.04) continue;
        const fs = Math.round(R(11, 16));    // taille du caractere, hauteur du brin suit
        const fch = Math.round(fs * 0.7);
        plants.push(make({
          x, ch: fch, font: fs + 'px', color: GREENS[layer],
          len: Math.min(maxLen(fch), Math.max(3, Math.round((R(3, 12) + layer) * 0.8))),
          lean: R(-6, 6), pow: 2, wind: R(4, 6), delay: R(0, 0.4), layer: layer === 2 ? 2 : 0,
          tipChar: pick([',', "'", '`'])
        }));
      }
    }

    // Epis de ble : hauteur, inclinaison, ecart et epi tous differents
    for (let x = R(5, 25); x < w; x += R(0.5, 1.6) * WHEAT_SPACING) {
      const young = Math.random() < 0.12;      // quelques tiges encore vertes et courtes
      const ch = Math.random() < 0.5 ? 13 : 12;
      plants.push(make({
        x, ch, font: 'bold 15px',
        len: Math.min(maxLen(ch), Math.round(young ? R(4, 7) : R(7, 13) * 1.1 * (Math.random() < 0.25 ? R(0.55, 0.85) : R(0.9, 1.25)))),
        color: young ? pick(GREENS) : pick(WHEAT),
        lean: R(-22, 22) * (Math.random() < 0.15 ? 2 : 1),   // de temps en temps un epi tres penche
        pow: R(1.5, 2.2), wind: R(7, 12), delay: R(0.15, 0.6), layer: 1,
        ear: young ? null : Array.from({ length: Math.round(R(2, 4)) }, (_, i) => i === 0 ? '&' : pick(['#', '#', '%'])),
        earColor: pick(EARS)
      }));
    }
    for (let cx = R(60, 200); cx < w; cx += R(1, 2.2) * TUFT_EVERY) tuft(cx, R(0.5, 1), 2);
    plants.sort((a, b) => a.layer - b.layer);
  }

  function drawPlant(p, t, progress, still) {
    const grow = Math.max(0, Math.min(1, (progress - p.delay) / 0.65));
    const count = Math.ceil(p.len * grow);
    if (!count) return;

    let target = 0;
    const dx = p.x - mouse.sx;
    const top = h - p.len * p.ch - 40;
    if (!still && Math.abs(dx) < RADIUS && mouse.sy > top - 40 && mouse.sy < h + 30) {
      const f = 1 - Math.abs(dx) / RADIUS;
      const edge = Math.min(1, Math.max(0, (mouse.sy - top + 40) / 60));   // fondu en hauteur
      target = (dx < 0 ? -1 : 1) * PUSH * f * f * (3 - 2 * f) * edge;
    }
    p.speed = (p.speed + (target - p.push) * 0.035) * 0.9;
    p.push += p.speed;

    const wind = still ? 0 : Math.sin(t * 1.1 + p.x * 0.012 + p.phase * 0.3) * p.wind
                           + Math.sin(t * 2.3 + p.x * 0.03 + p.phase) * p.wind * 0.3;
    const bend = p.lean + wind + p.push;

    ctx.font = p.font + " 'JetBrains Mono', monospace";
    ctx.fillStyle = p.color;
    // La tige est une courbe : les caracteres sont poses a distance egale le long de
    // la courbe (et non a hauteur egale), donc jamais d'ecart meme quand elle penche fort
    const H = p.len * p.ch, N = 40;
    const xs = [], ys = [], cum = [0];
    for (let n = 0; n <= N; n++) {
      const u = n / N;
      xs.push(p.x + bend * Math.pow(u, p.pow) + p.curl * Math.pow(u, 4));
      ys.push(h - 2 - u * H);
      if (n) cum.push(cum[n - 1] + Math.hypot(xs[n] - xs[n - 1], ys[n] - ys[n - 1]));
    }
    let j = 0, x = p.x, y = h, r = 0;
    for (let i = 0; i < count; i++) {
      const s = i * p.ch;
      while (j < N - 1 && cum[j + 1] < s) j++;
      const f = Math.min(1, Math.max(0, (s - cum[j]) / ((cum[j + 1] - cum[j]) || 1)));
      x = xs[j] + (xs[j + 1] - xs[j]) * f;
      y = ys[j] + (ys[j + 1] - ys[j]) * f;
      r = (xs[j + 1] - xs[j]) / (ys[j] - ys[j + 1]);          // decalage lateral par unite de hauteur
      const c = Math.abs(r) > 2.4 ? '_' : r > 0.14 ? '/' : r < -0.14 ? '\\' : '|';
      ctx.fillText(p.tipChar && i === p.len - 1 ? p.tipChar : c, x, y);
    }
    if (p.ear && count === p.len) {
      ctx.fillStyle = p.earColor;
      p.ear.forEach((c, k) => ctx.fillText(c, x + r * p.ch * 0.8 * (k + 1), y - (k + 1) * p.ch * 0.8));
    }
  }

  function draw(now) {
    if (start === null) start = now;
    // la position de la souris est lissee : le mouvement des brins reste continu
    if (mouse.x < -900 || mouse.sx < -900) { mouse.sx = mouse.x; mouse.sy = mouse.y; }
    else { mouse.sx += (mouse.x - mouse.sx) * 0.18; mouse.sy += (mouse.y - mouse.sy) * 0.18; }
    const still = calm.matches;
    const progress = still ? 1 : Math.min(1, (now - start) / GROW_MS);
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    for (const p of plants) drawPlant(p, now / 1000, progress, still);
  }

  function loop(now) {
    draw(now);
    raf = calm.matches ? 0 : requestAnimationFrame(loop);
  }

  // L'animation ne tourne que si le footer est visible et le theme clair
  function update() {
    const on = visible && root.classList.contains('theme-light');
    if (on && !raf) {
      if (!plants.length || canvas.clientWidth !== w || canvas.clientHeight !== h) build();
      raf = requestAnimationFrame(loop);
    } else if (!on && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  window.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
  }, { passive: true });
  const leave = () => { mouse.x = mouse.y = -999; };
  document.addEventListener('pointerleave', leave);
  window.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') leave(); });
  window.addEventListener('pointercancel', leave);

  new ResizeObserver(() => {
    if (canvas.clientWidth && (canvas.clientWidth !== w || canvas.clientHeight !== h)) {
      build();
      if (calm.matches && visible) requestAnimationFrame(draw);
    }
  }).observe(canvas);

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(canvas.parentElement);

  new MutationObserver(update).observe(root, { attributes: true, attributeFilter: ['class'] });
})();
