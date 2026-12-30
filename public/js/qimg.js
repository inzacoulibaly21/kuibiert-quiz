/* ==========================================================================
   KUIBIERT QUIZ — Export d'une question sous forme d'image PNG (100 % hors ligne)
   Carte propre, lisible, prête à partager ou à imprimer. Aucune bibliothèque externe.
   ========================================================================== */
window.KQImg = (() => {
  const W = 900, PAD = 56;

  function roundRect(x, a, b, w, h, r) {
    x.beginPath(); x.moveTo(a + r, b);
    x.arcTo(a + w, b, a + w, b + h, r);
    x.arcTo(a + w, b + h, a, b + h, r);
    x.arcTo(a, b + h, a, b, r);
    x.arcTo(a, b, a + w, b, r);
    x.closePath();
  }
  function wrap(x, text, left, y, maxW, lineH, maxLines = 20) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    let line = '', n = 0;
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (x.measureText(t).width > maxW && line) {
        x.fillText(line, left, y);
        y += lineH; line = w; n++;
        if (n >= maxLines) return y;
      } else line = t;
    }
    if (line) { x.fillText(line, left, y); y += lineH; }
    return y;
  }
  function pill(x, label, left, top, color, bg) {
    x.font = '800 24px "Segoe UI", Roboto, Arial, sans-serif';
    const w = Math.min(W - PAD * 2, x.measureText(label).width + 44);
    roundRect(x, left, top, w, 48, 24);
    x.fillStyle = bg; x.fill();
    x.strokeStyle = color; x.lineWidth = 2; x.stroke();
    x.fillStyle = color; x.fillText(label, left + 22, top + 32);
    return left + w + 14;
  }

  /* Carte : {kind:'quiz'|'micro', label, lvl, text, answer, opts, explain} */
  function drawCard(data) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    const x = canvas.getContext('2d');

    // Fond clair élégant + bandeau doré
    const bg = x.createLinearGradient(0, 0, W, 1400);
    bg.addColorStop(0, '#fffdf6'); bg.addColorStop(.55, '#f7f9ff'); bg.addColorStop(1, '#eef6f7');
    x.fillStyle = bg; x.fillRect(0, 0, W, 1400);
    x.fillStyle = '#e5b53d'; x.fillRect(0, 0, W, 12);

    x.fillStyle = '#0e1633'; x.font = '900 38px "Segoe UI", Roboto, Arial, sans-serif';
    x.fillText('KUIBIERT QUIZ', PAD, 86);
    x.fillStyle = '#5b6480'; x.font = '700 19px "Segoe UI", Roboto, Arial, sans-serif';
    x.fillText('KUIBIERT 21 · CÔTE D’IVOIRE', PAD, 118);
    x.textAlign = 'right';
    x.fillStyle = '#b8892a'; x.font = '800 20px "Segoe UI", Roboto, Arial, sans-serif';
    x.fillText(data.kind === 'quiz' ? 'QUIZ' : 'MICRO-TROTTOIR', W - PAD, 104);
    x.textAlign = 'left';
    x.strokeStyle = '#e5e8f2'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(PAD, 146); x.lineTo(W - PAD, 146); x.stroke();

    // Étiquettes
    let px = PAD, py = 182;
    const label = String(data.label || '').slice(0, 28);
    if (x.measureText(label).width > 200) {
      px = pill(x, label, PAD, py, '#0e8f86', '#dff8f4'); px = PAD; py += 62;
    } else px = pill(x, label, PAD, py, '#0e8f86', '#dff8f4');
    const lvl = String(data.lvl || '');
    if (lvl) px = pill(x, lvl, px, py - (py > 182 ? 62 : 0), '#b8892a', '#fff3d6');

    // Question
    let y = py + 100;
    x.fillStyle = '#0e1633'; x.font = '900 46px "Segoe UI", Roboto, Arial, sans-serif';
    y = wrap(x, data.text, PAD, y, W - PAD * 2, 62, 10);

    // Options du quiz
    if (data.opts && data.opts.length && data.answer) {
      y += 24;
      const good = data.opts.indexOf(data.answer);
      data.opts.forEach((o, i) => {
        const h = 76;
        roundRect(x, PAD, y, W - PAD * 2, h, 18);
        x.fillStyle = i === good ? '#e6f9ef' : '#ffffff'; x.fill();
        x.strokeStyle = i === good ? '#16a34a' : '#dfe3ee'; x.lineWidth = 2; x.stroke();
        roundRect(x, PAD + 16, y + 16, 44, 44, 12);
        x.fillStyle = i === good ? '#16a34a' : '#e9edf6'; x.fill();
        x.fillStyle = i === good ? '#ffffff' : '#3b4563';
        x.font = '900 22px "Segoe UI", Roboto, Arial, sans-serif';
        x.fillText('ABCD'[i] || String(i + 1), PAD + 29, y + 45);
        x.fillStyle = '#0e1633'; x.font = '700 25px "Segoe UI", Roboto, Arial, sans-serif';
        wrap(x, o, PAD + 76, y + 48, W - PAD * 2 - 96, 30, 2);
        y += h + 14;
      });
    }

    // Réponse
    y += 28;
    roundRect(x, PAD, y, W - PAD * 2, 126, 22);
    x.fillStyle = '#eaf9f1'; x.fill();
    x.strokeStyle = '#93dfb4'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#0d7a48'; x.font = '900 22px "Segoe UI", Roboto, Arial, sans-serif';
    x.fillText('RÉPONSE', PAD + 26, y + 38);
    x.fillStyle = '#0e1633'; x.font = '800 28px "Segoe UI", Roboto, Arial, sans-serif';
    wrap(x, data.answer || '', PAD + 26, y + 80, W - PAD * 2 - 52, 34, 2);
    y += 148;

    // Explication / astuce
    if (data.explain) {
      x.fillStyle = '#5b6480'; x.font = '600 22px "Segoe UI", Roboto, Arial, sans-serif';
      y = wrap(x, data.explain, PAD, y + 10, W - PAD * 2, 32, 6);
    }

    // Pied de page
    const H = Math.max(1000, Math.min(1900, y + 90));
    canvas.height = H;
    // Le gradient doit être redessiné après avoir fixé la hauteur
    const bg2 = x.createLinearGradient(0, 0, W, H);
    bg2.addColorStop(0, '#fffdf6'); bg2.addColorStop(.55, '#f7f9ff'); bg2.addColorStop(1, '#eef6f7');
    // On redessine tout sur un canvas à la bonne hauteur
    return renderAtHeight(data, H);
  }

  function renderAtHeight(data, H) {
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const x = canvas.getContext('2d');
    const bg = x.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#fffdf6'); bg.addColorStop(.55, '#f7f9ff'); bg.addColorStop(1, '#eef6f7');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.fillStyle = '#e5b53d'; x.fillRect(0, 0, W, 12);
    x.fillStyle = '#0e1633'; x.font = '900 38px "Segoe UI", Roboto, Arial, sans-serif';
    x.fillText('KUIBIERT QUIZ', PAD, 86);
    x.fillStyle = '#5b6480'; x.font = '700 19px "Segoe UI", Roboto, Arial, sans-serif';
    x.fillText('KUIBIERT 21 · CÔTE D’IVOIRE', PAD, 118);
    x.textAlign = 'right'; x.fillStyle = '#b8892a'; x.font = '800 20px "Segoe UI", Roboto, Arial, sans-serif';
    x.fillText(data.kind === 'quiz' ? 'QUIZ' : 'MICRO-TROTTOIR', W - PAD, 104);
    x.textAlign = 'left';
    x.strokeStyle = '#e5e8f2'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(PAD, 146); x.lineTo(W - PAD, 146); x.stroke();

    let px = PAD, py = 182;
    px = pill(x, String(data.label || '').slice(0, 30), PAD, py, '#0e8f86', '#dff8f4');
    if (data.lvl) pill(x, String(data.lvl), px, py, '#b8892a', '#fff3d6');

    let y = py + 108;
    x.fillStyle = '#0e1633'; x.font = '900 46px "Segoe UI", Roboto, Arial, sans-serif';
    y = wrap(x, data.text, PAD, y, W - PAD * 2, 62, 10);

    if (data.opts && data.opts.length && data.answer) {
      y += 22;
      const good = data.opts.indexOf(data.answer);
      data.opts.forEach((o, i) => {
        const h = 76;
        roundRect(x, PAD, y, W - PAD * 2, h, 18);
        x.fillStyle = i === good ? '#e6f9ef' : '#ffffff'; x.fill();
        x.strokeStyle = i === good ? '#16a34a' : '#dfe3ee'; x.lineWidth = 2; x.stroke();
        roundRect(x, PAD + 16, y + 16, 44, 44, 12);
        x.fillStyle = i === good ? '#16a34a' : '#e9edf6'; x.fill();
        x.fillStyle = i === good ? '#ffffff' : '#3b4563';
        x.font = '900 22px "Segoe UI", Roboto, Arial, sans-serif';
        x.fillText('ABCD'[i] || String(i + 1), PAD + 29, y + 45);
        x.fillStyle = '#0e1633'; x.font = '700 25px "Segoe UI", Roboto, Arial, sans-serif';
        wrap(x, o, PAD + 76, y + 48, W - PAD * 2 - 96, 30, 2);
        y += h + 14;
      });
    }

    y += 26;
    roundRect(x, PAD, y, W - PAD * 2, 126, 22);
    x.fillStyle = '#eaf9f1'; x.fill();
    x.strokeStyle = '#93dfb4'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#0d7a48'; x.font = '900 22px "Segoe UI", Roboto, Arial, sans-serif';
    x.fillText('RÉPONSE', PAD + 26, y + 38);
    x.fillStyle = '#0e1633'; x.font = '800 28px "Segoe UI", Roboto, Arial, sans-serif';
    wrap(x, data.answer || '', PAD + 26, y + 80, W - PAD * 2 - 52, 34, 2);
    y += 152;

    if (data.explain) {
      x.fillStyle = '#5b6480'; x.font = '600 22px "Segoe UI", Roboto, Arial, sans-serif';
      y = wrap(x, data.explain, PAD, y + 8, W - PAD * 2, 32, 6);
    }

    x.strokeStyle = '#e5e8f2'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(PAD, H - 84); x.lineTo(W - PAD, H - 84); x.stroke();
    x.fillStyle = '#7a839c'; x.font = '700 18px "Segoe UI", Roboto, Arial, sans-serif';
    x.fillText('Inza COULIBALY · Kuibiert 21 · Abidjan, Côte d’Ivoire', PAD, H - 46);
    return canvas;
  }

  function save(data) {
    const canvas = drawCard(data);
    const slug = String(data.text || 'question').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48).toLowerCase() || 'question';
    const name = 'kuibiert-' + slug + '.png';
    const done = url => {
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 8000);
      window.KQToast && window.KQToast('Image téléchargée : ' + name);
    };
    if (canvas.toBlob) canvas.toBlob(b => { if (b) done(URL.createObjectURL(b)); }, 'image/png');
    else done(canvas.toDataURL('image/png'));
  }

  function fromQuiz(q, dom) {
    const d = dom || (window.KQ_BANK.domains.find(z => z.id === q.d) || { name: q.d });
    save({ kind: 'quiz', label: d.name,
      lvl: 'Niveau ' + q.l + ' · ' + (['Débutant','Facile','Moyen','Difficile','Expert','Champion'][q.l - 1] || ''),
      text: q.q, opts: q.a, answer: (q.a || [])[q.c], explain: q.e });
  }
  function fromMicro(q) {
    const c = window.KQ_BANK.microCategories.find(z => z.id === q.d);
    save({ kind: 'micro', label: c ? c.name : q.d,
      lvl: ({ facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile' })[q.diff] || q.diff,
      text: q.q, answer: q.a, explain: q.exp || q.tip || '' });
  }
  function fromEntry(entry) {
    if (!entry) return;
    save({ kind: entry.kind, label: entry.label, lvl: entry.lvl,
      text: entry.text, opts: entry.opts, answer: entry.answer, explain: entry.explain });
  }
  return { save, fromQuiz, fromMicro, fromEntry };
})();
