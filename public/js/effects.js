/* ==========================================================================
   KUIBIERT QUIZ — Effets 3D : inclination des cartes, confettis, toasts,
   génération de cartes de partage aux couleurs de Kuibiert Quiz
   ========================================================================== */
window.KQToast = (msg, ms = 2600, key = "") => {
  const root = document.getElementById('toast-root'); if (!root) return;
  const safe = String(msg).replace(/[&<>"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
  const html = window.KQIcons ? window.KQIcons.replace(safe) : safe;
  // Un seul toast par message : évite l'empilement « Sons activés / Sons coupés »
  if (key) {
    [...root.children].filter(e => e.dataset.key === key).forEach(e => e.remove());
  } else {
    const dup = [...root.children].find(e => e.innerHTML === html);
    if (dup) { dup.style.opacity = '1'; dup.style.transform = ''; return; }
  }
  while (root.children.length >= 2) root.firstElementChild.remove();
  const el = document.createElement('div'); el.className = 'toast'; if (key) el.dataset.key = key; el.innerHTML = html;
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(-8px)'; el.style.transition = '.3s';
    setTimeout(() => el.remove(), 320); }, ms);
};

window.KQEffects = (() => {
  /* --- Inclinaison 3D au survol / toucher --- */
  function initTilt() {
    document.addEventListener('pointermove', e => {
      const el = e.target.closest && e.target.closest('[data-tilt]');
      if (!el || e.pointerType === 'touch') return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      el.style.transform = `perspective(900px) rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 10).toFixed(2)}deg) translateZ(6px)`;
    }, { passive: true });
    document.addEventListener('pointerout', e => {
      const el = e.target.closest && e.target.closest('[data-tilt]');
      if (el) el.style.transform = '';
    }, { passive: true });
  }

  /* --- Confettis de victoire --- */
  const cv = () => document.getElementById('confetti');
  let parts = [], raf = null;
  const COLORS = ['#e5b53d','#f7d778','#14c8b0','#38e8cf','#008f6a','#7c5cff','#ff6ec7','#ffffff'];
  function burst(n = 110) {
    const c = cv(); if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = window.innerWidth * dpr; c.height = window.innerHeight * dpr;
    c.style.width = window.innerWidth + 'px'; c.style.height = window.innerHeight + 'px';
    const ctx = c.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0);
    for (let i = 0; i < n; i++) {
      parts.push({
        x: window.innerWidth * (.2 + Math.random() * .6),
        y: window.innerHeight * (.22 + Math.random() * .18),
        vx: (Math.random() - .5) * 13, vy: -5 - Math.random() * 9,
        w: 6 + Math.random() * 8, h: 4 + Math.random() * 6,
        color: COLORS[i % COLORS.length], rot: Math.random() * 6.28, vr: (Math.random() - .5) * .3,
        life: 0, max: 90 + Math.random() * 65, z: .5 + Math.random()
      });
    }
    if (!raf) raf = requestAnimationFrame(draw);
  }
  function draw() {
    const c = cv(), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    parts = parts.filter(p => p.life < p.max && p.y < window.innerHeight + 60);
    parts.forEach(p => {
      p.life++; p.vy += .34; p.vx *= .992;
      p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2 * p.z, -p.h / 2 * p.z, p.w * p.z, p.h * p.z);
      ctx.restore();
    });
    if (parts.length) raf = requestAnimationFrame(draw);
    else { raf = null; ctx.clearRect(0, 0, window.innerWidth, window.innerHeight); }
  }

  /* --- Carte de partage illustrée (PNG) --- */
  function shareCanvas({ title = 'Kuibiert Quiz', big = 'Score', sub = '', badge = 'Kuibiert 21' } = {}) {
    return new Promise(resolve => {
      const W = 900, H = 1200, c = document.createElement('canvas');
      c.width = W; c.height = H; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#131742'); g.addColorStop(.5, '#22184c'); g.addColorStop(1, '#0b3043');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      // Halos
      [[180,180,'rgba(229,181,61,.24)'],[760,1020,'rgba(20,200,176,.24)']].forEach(([cx,cy,col])=>{
        const r=x.createRadialGradient(cx,cy,10,cx,cy,420);r.addColorStop(0,col);r.addColorStop(1,'transparent');
        x.fillStyle=r;x.fillRect(0,0,W,H);
      });
      // Cadre doré 3D
      x.strokeStyle = 'rgba(229,181,61,.65)'; x.lineWidth = 5;
      x.strokeRect(28,28,W-56,H-56);
      x.strokeStyle = 'rgba(20,200,176,.35)'; x.lineWidth = 2;
      x.strokeRect(42,42,W-84,H-84);
      // Logo
      const img = new Image();
      const drawAll = () => {
        if (img.complete && img.naturalWidth) {
          x.fillStyle = '#ffffff';
          x.beginPath(); x.roundRect ? x.roundRect(W/2-135,105,270,270,46) : x.rect(W/2-135,105,270,270);
          x.fill();
          x.drawImage(img, W/2-122, 118, 244, 244);
        } else {
          x.fillStyle = '#008f6a'; x.font = 'bold 190px sans-serif'; x.textAlign = 'center';
          x.fillText('KQ', W/2, 310);
        }
        x.textAlign = 'center';
        x.fillStyle = '#f7d778'; x.font = '800 54px Segoe UI, sans-serif';
        x.fillText(title, W/2, 455);
        x.fillStyle = '#ffffff'; x.font = '900 96px Segoe UI, sans-serif';
        x.fillText(big, W/2, 590);
        x.fillStyle = '#38e8cf'; x.font = '700 36px Segoe UI, sans-serif';
        wrapText(x, sub, W/2, 665, W-140, 52);
        x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '600 28px Segoe UI, sans-serif';
        x.fillText('Inza COULIBALY · ' + badge, W/2, H-105);
        x.fillStyle = '#e5b53d'; x.font = '800 30px Segoe UI, sans-serif';
        x.fillText('kuibiert21.vercel.app', W/2, H-62);
        resolve(c.toDataURL('image/png'));
      };
      img.onload = drawAll; img.onerror = drawAll;
      img.src = 'assets/logo.webp';
      setTimeout(() => { if (!img.complete) drawAll(); }, 900);
    });
  }
  function wrapText(x, text, cx, y, maxW, lh) {
    const words = String(text || '').split(' '); let line = '', yy = y;
    words.forEach(w => {
      const t = line ? line + ' ' + w : w;
      if (x.measureText(t).width > maxW && line) { x.fillText(line, cx, yy); line = w; yy += lh; }
      else line = t;
    });
    if (line) x.fillText(line, cx, yy);
  }

  return { initTilt, burst, shareCanvas };
})();
