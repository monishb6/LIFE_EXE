// Enhanced canvas: stars + nebulae + shooting stars + dot grid
(function () {
  const cv = document.getElementById('canvas-bg');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  let W, H, frame = 0;
  const stars = [], nebulae = [], shooters = [];

  function resize() {
    W = cv.width = window.innerWidth;
    H = cv.height = window.innerHeight;
    initNebulae();
  }

  function initNebulae() {
    nebulae.length = 0;
    const colors = ['rgba(0,212,255,', 'rgba(124,58,237,', 'rgba(0,212,255,'];
    for (let i = 0; i < 5; i++) nebulae.push({
      x: Math.random() * W, y: Math.random() * H,
      r: 150 + Math.random() * 250,
      color: colors[i % colors.length],
      o: 0.018 + Math.random() * 0.025,
      s: 0.0008 + Math.random() * 0.0005,
      p: Math.random() * Math.PI * 2
    });
    stars.length = 0;
    for (let i = 0; i < 140; i++) stars.push({
      x: Math.random() * W, y: Math.random() * H,
      r: Math.random() * 0.9 + 0.1, s: 0.04 + Math.random() * 0.12,
      o: 0.15 + Math.random() * 0.55, p: Math.random() * Math.PI * 2
    });
  }

  function maybeShooter() {
    if (Math.random() < 0.002) shooters.push({
      x: Math.random() * W * 0.7, y: Math.random() * H * 0.4,
      len: 80 + Math.random() * 120, speed: 8 + Math.random() * 6,
      life: 0, maxLife: 30 + Math.random() * 20,
      angle: 0.3 + Math.random() * 0.4
    });
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    frame++;

    // dot grid
    ctx.fillStyle = 'rgba(100,130,180,0.018)';
    const gx = 60, gy = 60;
    for (let x = gx / 2; x < W; x += gx) for (let y = gy / 2; y < H; y += gy) {
      ctx.beginPath(); ctx.arc(x, y, 0.8, 0, Math.PI * 2); ctx.fill();
    }

    // nebulae
    nebulae.forEach(n => {
      const o = n.o * (0.6 + 0.4 * Math.sin(frame * n.s + n.p));
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.color + o + ')');
      g.addColorStop(1, n.color + '0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
    });

    // stars
    stars.forEach(s => {
      const o = s.o * (0.6 + 0.4 * Math.sin(frame * s.s + s.p));
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(180,210,255,${o})`; ctx.fill();
    });

    // shooting stars
    maybeShooter();
    for (let i = shooters.length - 1; i >= 0; i--) {
      const sh = shooters[i];
      sh.life++;
      const p = sh.life / sh.maxLife;
      const o = (p < 0.3 ? p / 0.3 : 1 - ((p - 0.3) / 0.7));
      const x2 = sh.x + Math.cos(sh.angle) * sh.len;
      const y2 = sh.y + Math.sin(sh.angle) * sh.len;
      const grd = ctx.createLinearGradient(sh.x, sh.y, x2, y2);
      grd.addColorStop(0, 'rgba(0,212,255,0)');
      grd.addColorStop(1, `rgba(0,212,255,${o * 0.8})`);
      ctx.strokeStyle = grd; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(x2, y2); ctx.stroke();
      sh.x += Math.cos(sh.angle) * sh.speed;
      sh.y += Math.sin(sh.angle) * sh.speed;
      if (sh.life >= sh.maxLife) shooters.splice(i, 1);
    }
    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  resize();
  draw();
})();
