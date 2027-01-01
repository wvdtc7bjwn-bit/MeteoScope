export function showNewYearFireworks() {
  if (document.querySelector(".new-year-fireworks")) return;
  const canvas = document.createElement("canvas");
  canvas.className = "new-year-fireworks";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:10000";
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  document.body.append(canvas);
  const width = window.innerWidth, height = window.innerHeight;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  ctx.scale(scale, scale);
  const particles = [];
  const colors = ["#ffd582", "#ff7892", "#83cfff", "#c8a2ff", "#ffffff"];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const burst = () => {
    const x = width * (.1 + Math.random() * .8);
    const y = height * (.12 + Math.random() * .65);
    const color = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < 75; i++) {
      const angle = Math.PI * 2 * i / 75;
      const speed = 1.2 + Math.random() * 3.8;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: 1, color });
    }
  };
  burst();
  if (reduced) {
    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x + p.vx * 14, p.y + p.vy * 14, 2, 2);
    }
    window.setTimeout(() => canvas.remove(), 900);
    return;
  }
  let start, lastBurst = 0;
  const frame = now => {
    start ??= now;
    const elapsed = now - start;
    ctx.clearRect(0, 0, width, height);
    if (elapsed < 2500 && elapsed - lastBurst > 330) {
      burst();
      lastBurst = elapsed;
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy;
      p.vx *= .985; p.vy = p.vy * .985 + .025;
      p.life -= .012;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = p.life;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 3, p.y - p.vy * 3);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (elapsed < 4500 && particles.length) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}
