/* Flappy Bird на фоне: играет сам (автопилот). Без картинок и библиотек. */
(function () {
  var CFG = {
    gravity: 1500,   // px/с²
    flap: -420,      // импульс прыжка, px/с
    speed: 150,      // скорость труб, px/с
    pipeW: 62,
    spacing: 300,    // расстояние между трубами по X
    radius: 13,      // радиус «хитбокса» птицы
    deathPause: 1.2  // пауза после столкновения, с
  };

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function makeState(W, H) {
    var s = { W: W, H: H, bird: { x: clamp(W * 0.28, 60, 260), y: H / 2, vy: 0 },
              pipes: [], score: 0, cool: 0, dead: false, deadT: 0, deaths: 0 };
    spawnPipes(s);
    return s;
  }

  function spawnPipes(s) {
    var gapH = clamp(s.H * 0.3, 190, 240);
    while (!s.pipes.length || s.pipes[s.pipes.length - 1].x < s.W) {
      var last = s.pipes[s.pipes.length - 1];
      var x = last ? last.x + CFG.spacing : s.bird.x + 380;
      var prev = last ? last.gapY + last.gapH / 2 : s.H / 2;
      var minC = 70 + gapH / 2, maxC = s.H - 120 - gapH / 2;
      var c = clamp(prev + rand(-130, 130), minC, Math.max(minC, maxC));
      s.pipes.push({ x: x, gapY: c - gapH / 2, gapH: gapH, passed: false });
    }
  }

  function step(s, dt) {
    dt = Math.min(dt, 0.033);
    var b = s.bird, r = CFG.radius, i, p;

    if (s.dead) {
      s.deadT += dt;
      b.vy += CFG.gravity * dt; b.y = Math.min(b.y + b.vy * dt, s.H + 40);
      if (s.deadT > CFG.deathPause) {
        var d = s.deaths + 1; var n = makeState(s.W, s.H); n.deaths = d;
        for (var k in n) s[k] = n[k];
      }
      return;
    }

    // --- автопилот: целимся чуть ниже центра ближайшего просвета ---
    var target = s.H / 2;
    for (i = 0; i < s.pipes.length; i++) {
      p = s.pipes[i];
      if (p.x + CFG.pipeW > b.x - r) { target = p.gapY + p.gapH / 2 + p.gapH * 0.18; break; }
    }
    s.cool -= dt;
    if ((b.y > target || b.y > s.H - 90) && s.cool <= 0) { b.vy = CFG.flap; s.cool = 0.1; }

    // --- физика ---
    b.vy += CFG.gravity * dt;
    b.y += b.vy * dt;
    if (b.y < r) { b.y = r; b.vy = 0; }

    for (i = 0; i < s.pipes.length; i++) {
      p = s.pipes[i];
      p.x -= CFG.speed * dt;
      if (!p.passed && p.x + CFG.pipeW < b.x - r) { p.passed = true; s.score++; }
      if (b.x + r > p.x && b.x - r < p.x + CFG.pipeW &&
          (b.y - r < p.gapY || b.y + r > p.gapY + p.gapH)) { s.dead = true; s.deadT = 0; b.vy = -200; }
    }
    if (b.y > s.H - r) { s.dead = true; s.deadT = 0; }

    while (s.pipes.length && s.pipes[0].x + CFG.pipeW < -20) s.pipes.shift();
    spawnPipes(s);
  }

  // для проверки в node
  if (typeof module !== 'undefined') { module.exports = { makeState: makeState, step: step, CFG: CFG }; }
  if (typeof document === 'undefined') return;

  var canvas = document.getElementById('flappy');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var state, dpr = 1;

  function resize(force) {
    var W = window.innerWidth, H = window.innerHeight;
    if (!force && state && W === state.W && Math.abs(H - state.H) < 150) return; // адресная строка на телефоне
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    state = makeState(W, H);
  }

  function glowRect(x, y, w, h, color) {
    ctx.fillStyle = 'rgba(14,10,31,.85)';
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.shadowColor = color; ctx.shadowBlur = 12;
    ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
  }

  function draw(s) {
    ctx.clearRect(0, 0, s.W, s.H);
    var i, p, lip = 8;
    for (i = 0; i < s.pipes.length; i++) {
      p = s.pipes[i];
      var w = CFG.pipeW, bot = p.gapY + p.gapH;
      glowRect(p.x, -4, w, p.gapY + 4, '#00f0ff');
      glowRect(p.x - lip / 2, p.gapY - 22, w + lip, 22, '#00f0ff');
      glowRect(p.x, bot, w, s.H - bot + 4, '#00f0ff');
      glowRect(p.x - lip / 2, bot, w + lip, 22, '#00f0ff');
    }
    // птица
    var b = s.bird;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(clamp(b.vy / 600, -0.5, 0.9));
    ctx.shadowColor = s.dead ? '#ff2bd6' : '#f9f002'; ctx.shadowBlur = 16;
    ctx.fillStyle = s.dead ? '#ff2bd6' : '#f9f002';
    ctx.fillRect(-16, -11, 32, 22);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff2bd6'; ctx.fillRect(16, -3, 9, 7);           // клюв
    ctx.fillStyle = '#fff';    ctx.fillRect(4, -8, 8, 8);            // глаз
    ctx.fillStyle = '#05020d'; ctx.fillRect(8, -6, 4, 4);
    ctx.fillStyle = 'rgba(5,2,13,.55)'; ctx.fillRect(-12, 0, 13, 6); // крыло
    ctx.restore();
    ctx.shadowBlur = 0;
    ctx.font = '22px VT323, "Courier New", monospace';
    ctx.fillStyle = 'rgba(255,43,214,.85)';
    ctx.fillText('AUTOPILOT  SCORE ' + s.score, 16, 20);
  }

  var last = 0;
  function frame(t) {
    var dt = last ? (t - last) / 1000 : 0.016; last = t;
    step(state, dt); draw(state);
    requestAnimationFrame(frame);
  }

  resize(true);
  window.addEventListener('resize', function () { resize(false); });
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(state); }
  else { requestAnimationFrame(frame); }
})();
