/* ==========================================================================
   KUIBIERT QUIZ — Dé 3D
   1) Jeu du Dé (lié à la banque et à la progression)
   2) Dé libre (autonome, aucun lien avec l'application)
   3) Double Dé : deux dés de couleurs différentes (autonome)
   ========================================================================== */
window.KQDice = (() => {
  'use strict';
  const E = () => window.KQApp;
  const S = window.KQState, A = window.KQAudio;
  const esc = s => String(s == null ? '' : s).replace(/[&<>\"']/g, c =>
    ({ '&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;' }[c]));

  const PIPS = {
    1: [[2,2]],
    2: [[1,1],[3,3]],
    3: [[1,1],[2,2],[3,3]],
    4: [[1,1],[1,3],[3,1],[3,3]],
    5: [[1,1],[1,3],[2,2],[3,1],[3,3]],
    6: [[1,1],[1,3],[2,1],[2,3],[3,1],[3,3]]
  };
  // Orientation finale de chaque face vers le spectateur + inclinaison 3D (3 faces visibles)
  // Ordre des faces sur le cube : 1=+Z, 2=+X, 3=-X, 4=+Y, 5=-Y, 6=-Z
  const ROT = { 1:[0,0], 2:[0,-90], 3:[0,90], 4:[90,0], 5:[-90,0], 6:[0,-180] };
  const TILT = [-22, 30];
  // Pose initiale : 1 rouge en haut, 5 à gauche, 3 à droite (identique au modèle photo)
  const REST = 'rotateX(68deg) rotateY(0deg) rotateZ(-115deg)';
  const transformOf = (t, face) => {
    const r = ROT[face] || [0,0];
    return `rotateX(${t.tx * 360 + TILT[0] + r[0]}deg) rotateY(${t.ty * 360 + TILT[1] + r[1]}deg) rotateZ(${t.tz * 360}deg)`;
  };
  const FACES = [
    { n:1, icon:'🎯', name:'Culture & Quiz', short:'Quiz', desc:'Choisis la bonne réponse' },
    { n:2, icon:'🔍', name:'Devinette', short:'Devinette', desc:'Qui suis-je ?' },
    { n:3, icon:'✅', name:'Vrai ou Faux', short:'Vrai / Faux', desc:'Vérifie l’affirmation' },
    { n:4, icon:'🧮', name:'Calcul minute', short:'Calcul', desc:'Compte vite et juste' },
    { n:5, icon:'🎤', name:'Micro-trottoir', short:'Micro', desc:'Question à poser au public' },
    { n:6, icon:'🔥', name:'Débat / Action', short:'Débat', desc:'Argumente ou joue le jeu' }
  ];
  const KIDS_DOMAINS = ['culture-generale','sciences','geographie','mathematiques','animaux','cuisine',
    'sport','football','musique','proverbes','logique','langues','education','cote-divoire'];
  const KIDS_CATS = ['enfants','culture-facile','devinettes','proverbes'];
  const ADULT_CATS = ['action-verite-adultes','action-verite-copains','action-verite-maries'];

  /* ---------- Son du dé : bruit de dés qui roulent (synthèse WebAudio hors ligne) ---------- */
  const SFX = (() => {
    let ctx = null, buf = null, bus = null, on = true, nodes = [];
    try {
      const legacy = localStorage.getItem('kq_dice_sound');
      if (legacy !== null) on = legacy !== '0';
      else if (S && S.get().settings && typeof S.get().settings.diceSound === 'boolean') on = S.get().settings.diceSound;
    } catch (_) {}
    function ac() {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      if (!ctx) {
        ctx = new C();
        // Bus de sortie amplifié + compresseur : roulis nettement audible sans saturation
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4;
        comp.attack.value = .003; comp.release.value = .12;
        const gain = ctx.createGain(); gain.gain.value = 2.4;
        comp.connect(gain); gain.connect(ctx.destination);
        bus = comp;
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    function noise(c) {
      if (buf && buf.sampleRate === c.sampleRate) return buf;
      const b = c.createBuffer(1, Math.floor(c.sampleRate * .12), c.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      buf = b; return b;
    }
    function stop() {
      nodes.forEach(n => { try { n.stop(); } catch (_) {} });
      nodes = [];
    }
    function clack(c, t, gain, freq, dur) {
      const src = c.createBufferSource(); src.buffer = noise(c);
      const bp = c.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq, t); bp.Q.value = 2.1;
      const g = c.createGain();
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(.0002, gain), t + .004);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      src.connect(bp); bp.connect(g); g.connect(bus || c.destination);
      src.start(t); src.stop(t + dur + .01); nodes.push(src);
      // Petite résonance du dé qui heurte la table
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(Math.max(120, freq * .24), t);
      o.frequency.exponentialRampToValueAtTime(Math.max(70, freq * .12), t + dur);
      og.gain.setValueAtTime(Math.max(.0002, gain * .55), t);
      og.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(og); og.connect(bus || c.destination);
      o.start(t); o.stop(t + dur + .01); nodes.push(o);
    }
    function roll(dur = 1.0) {
      if (!on) return;
      const c = ac(); if (!c) return;
      stop();
      const t0 = c.currentTime + .02, span = dur * .88;
      let t = t0;
      while (t < t0 + span) {
        const p = (t - t0) / span;
        clack(c, t, (.22 + .26 * (1 - p)) * (.75 + Math.random() * .5),
          1050 + Math.random() * 1750, .028 + Math.random() * .032);
        t += (.032 + p * .085) * (.72 + Math.random() * .65);
      }
      clack(c, t0 + dur * .94, .48, 680, .095);
    }
    function set(v) {
      on = !!v;
      try { localStorage.setItem('kq_dice_sound', on ? '1' : '0'); } catch (_) {}
      try { if (S && S.get().settings) { S.get().settings.diceSound = on; S.save(); } } catch (_) {}
      if (!on) stop();
    }
    return { roll, stop, set, get: () => on };
  })();

  const ACTIONS = new Set(['dice-roll','dice-opt','dice-reveal','dice-score','dice-reset',
    'dice-mode','dice-zoom','dice-sound','dice-free-roll','dice-duo-one','dice-duo-roll']);
  const ROUTES = new Set(['de','jeu-du-de','de-libre','de-seul','de-double','de-2des']);
  const hasView = r => ROUTES.has(r);
  const hasAction = a => ACTIONS.has(a);
  const modeOf = r => (r === 'de-libre' || r === 'de-seul') ? 'libre'
    : (r === 'de-double' || r === 'de-2des') ? 'double' : 'jeu';

  const die = (el, tx = 0, ty = 0, tz = 0) =>
    ({ el, rolling:false, face:0, tx, ty, tz, transform:null, next:null, timer:null });
  const H = {
    // Jeu du Dé (lié à la banque / progression)
    game: die('kq-dice-cube'), q:null, kind:'', choice:-1, revealed:false,
    scored:false, rolls:0, ok:0, fail:0, recent:[],
    // Zoom partagé par les 3 modes
    zoom:1,
    // Dé libre (autonome)
    fr: die('kq-dice-free'), frRolls:0, frHist:[],
    // Double Dé (autonome)
    dA: die('kq-dice-a'), dB: die('kq-dice-b'), duoRolls:0, duoHist:[]
  };
  H.game.transform = REST;
  H.fr.transform = REST;
  H.dA.transform = REST;
  H.dB.transform = REST;

  const kidsOn = () => !!(S && S.get().settings.kids);
  const pick = arr => arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
  const seen = q => q.id || ((q.d || '') + '|' + (q.q || '').slice(0, 110));
  const fresh = arr => {
    const pool = arr.filter(q => !H.recent.includes(seen(q)));
    return pick(pool.length ? pool : arr);
  };

  function pools() {
    const B = window.KQ_BANK, kids = kidsOn();
    const quiz = B.quiz.filter(q => (!kids || KIDS_DOMAINS.includes(q.d)) && q.l >= 3 && q.l <= (kids ? 4 : 6));
    const safeMicro = B.micro.filter(q => !q.adultOnly && (kids ? KIDS_CATS.includes(q.d) && !ADULT_CATS.includes(q.d) : true));
    return { quiz,
      2: safeMicro.filter(q => q.t === 'qui-suis-je'),
      3: safeMicro.filter(q => q.t === 'vrai-faux'),
      4: safeMicro.filter(q => q.t === 'calcul'),
      5: safeMicro.filter(q => ['classique','piege','cite5','proverbe','prononce','mime','chante','choisis'].includes(q.t)),
      6: safeMicro.filter(q => kids ? q.t === 'debat' : ['debat','action-ou-verite'].includes(q.t)) };
  }

  function dieFace(n) {
    const p = PIPS[n] || PIPS[1];
    return `<span class="kq-core f${n}"></span><span class="kq-face f${n}">${p.map(([r, c]) =>
      `<i class="kq-pip" style="grid-row:${r};grid-column:${c}"></i>`).join('')}</span>`;
  }
  function dieCube(d, cls = '') {
    return `<span class="kq-die ${cls}" id="${d.el}" style="transform:${d.transform}">${[1,2,3,4,5,6].map(dieFace).join('')}</span>`;
  }
  function zoomBar() {
    const pct = Math.round(H.zoom * 100);
    return `<div class="kq-zoom-bar">
      <div class="kq-zoom-label">🔎 Taille du dé : <span data-zoom-val>${pct}%</span></div>
      <div class="kq-zoom-slider">
        <span class="kq-zoom-end" aria-hidden="true">−</span>
        <input class="kq-zoom-range" id="kq-zoom-range" type="range" min="60" max="160" step="5" value="${pct}"
          aria-label="Faire avancer ou reculer la taille du dé">
        <span class="kq-zoom-end" aria-hidden="true">+</span>
      </div>
    </div>`;
  }
  function modeBar(active) {
    return `<div class="kq-dice-modes">
      <button class="chip ${active === 'jeu' ? 'active' : ''}" data-act="dice-mode" data-v="de">🎯 Jeu du Dé</button>
      <button class="chip ${active === 'libre' ? 'active' : ''}" data-act="dice-mode" data-v="de-libre">🎲 Dé libre</button>
      <button class="chip ${active === 'double' ? 'active' : ''}" data-act="dice-mode" data-v="de-double">🎨 Double Dé</button>
    </div>`;
  }

  function view(r) {
    const m = modeOf(r || (location.hash.replace('#', '') || 'de'));
    if (m === 'libre') return freeView();
    if (m === 'double') return doubleView();
    return gameView(m);
  }

  /* ---------- 1) Jeu du Dé (bank + progression) ---------- */
  function gameView(m) {
    const face = FACES.find(f => f.n === H.game.face);
    return `<div class="section">
      <div class="card inner center">
        ${modeBar(m)}
        <span class="eyebrow">🎲 Jeu du Dé · Kuibiert 21</span>
        <h2 style="margin:6px 0 2px">Tape le dé pour jouer !</h2>
        <p class="small muted">Chaque face lance un défi different dans la banque de ${window.KQ_BANK.quiz.length + window.KQ_BANK.micro.length} questions.</p>
        <div class="kq-dice-zone" id="kq-dice-zone" style="--zoom:${H.zoom}">
          <div class="kq-dice-wrap" data-rolling="${H.game.rolling ? 1 : 0}">
            <button class="kq-die-btn" data-act="dice-roll" ${H.game.rolling ? 'disabled' : ''} aria-label="Lancer le dé">
              <span class="kq-die-stage">
                ${dieCube(H.game)}
                <span class="kq-die-shadow"></span>
              </span>
              <span class="kq-die-hint">${H.game.rolling ? '🎲 Le dé tourne…' : (H.game.face ? '👆 Retape pour relancer' : '👆 Tape sur le dé')}</span>
            </button>
            ${zoomBar()}
          </div>
        </div>
        <div class="kq-dice-score">
          <span class="pill">🎲 ${H.rolls} lancé${H.rolls > 1 ? 's' : ''}</span>
          <span class="pill" style="border-color:var(--ok)">✅ ${H.ok}</span>
          <span class="pill" style="border-color:var(--bad)">❌ ${H.fail}</span>
        </div>
      </div>

      <div class="card inner">
        <span class="eyebrow">Les 6 faces</span>
        <div class="kq-dice-faces">
          ${FACES.map(f => `<div class="kq-dice-face ${H.game.face === f.n ? 'is-active' : ''}">
            <b>${f.icon}${f.n}</b><span>${esc(f.short)}</span><small>${esc(f.desc)}</small>
          </div>`).join('')}
        </div>
      </div>

      ${H.q ? challengeCard(face) : `<div class="card inner center small muted">
        Tape le dé ci-dessus : le numéro obtenu détermine ton défi, puis valide « Réussi » ou « Raté » pour faire avancer ton score.
      </div>`}
    </div>`;
  }

  function challengeCard(face) {
    const q = H.q, isQuiz = H.kind === 'quiz';
    const ans = isQuiz ? q.a[q.c] : String(q.a || '');
    const cat = E().category ? E().category(q.d) : { name:q.d, icon:'❓' };
    const done = (isQuiz && H.choice >= 0) || (!isQuiz && H.revealed);
    return `<div class="card inner kq-dice-challenge">
      <div class="kq-dice-head">
        <span class="kq-face-badge">${face ? face.n : '🎲'}</span>
        <div class="grow"><span class="eyebrow">${face ? face.icon + ' ' + esc(face.name) : 'Défi'}</span>
          <div class="tiny muted">${esc(isQuiz ? (E().domain ? E().domain(q.d).name : q.d) + ' · niveau ' + q.l : cat.name + ' · ' + q.t)}</div>
        </div>
      </div>
      <div class="kq-dice-q q-lg">${esc(q.q)}</div>
      ${isQuiz ? `<div class="kq-dice-opts">${q.a.map((o, i) => {
        let cls = '';
        if (H.choice >= 0) cls = i === q.c ? 'good' : (i === H.choice ? 'bad' : '');
        return `<button class="kq-dice-opt ${cls}" data-act="dice-opt" data-i="${i}" ${H.choice >= 0 ? 'disabled' : ''}>
          <span class="kq-letter">${'ABCD'[i] || (i + 1)}</span><span>${esc(o)}</span>
        </button>`;
      }).join('')}</div>` : `<div class="btn-row mt">${H.revealed ? '' :
        `<button class="btn btn-turq" data-act="dice-reveal">👁️ Voir la réponse</button>`}
        <button class="btn btn-sm" data-act="dice-roll">🎲 Relancer le dé</button>
      </div>`}
      ${done ? `<div class="kq-dice-answer">
        <div class="kq-a">${isQuiz && H.choice >= 0 && H.choice !== q.c ? '❌ ' : '✅ '}Réponse : ${esc(ans)}</div>
        <div class="kq-e">${esc(isQuiz ? (q.e || '') : (q.exp || q.tip || ''))}</div>
        ${!isQuiz && q.tip && q.exp && q.tip !== q.exp ? `<div class="kq-e mt">💡 ${esc(q.tip)}</div>` : ''}
      </div>
      <div class="btn-row mt">
        ${H.scored ? `<span class="pill">${H.lastScore === 'ok' ? '✅ Compté comme réussi' : '❌ Compté comme raté'}</span>` :
          `<button class="btn btn-sm" data-act="dice-score" data-v="ok">✅ Réussi</button>
           <button class="btn btn-sm" data-act="dice-score" data-v="no">❌ Raté</button>`}
        <button class="btn btn-sm btn-turq" data-act="dice-roll">🎲 Relancer le dé</button>
      </div>` : ''}
    </div>`;
  }

  /* ---------- 2) Dé libre (autonome, aucun lien avec l'app) ---------- */
  function freeView() {
    return `<div class="section">
      <div class="card inner center">
        ${modeBar('libre')}
        <span class="eyebrow">🎲 Dé libre · autonome</span>
        <h2 style="margin:6px 0 2px">Juste un dé à taper</h2>
        <p class="small muted">Aucun lien avec le quiz, la banque ou tes points : on lance le dé pour le plaisir.</p>
        <div class="kq-dice-zone" id="kq-dice-zone" style="--zoom:${H.zoom}">
          <div class="kq-dice-wrap" data-rolling="${H.fr.rolling ? 1 : 0}">
            <button class="kq-die-btn" data-act="dice-free-roll" ${H.fr.rolling ? 'disabled' : ''} aria-label="Lancer le dé libre">
              <span class="kq-die-stage">
                ${dieCube(H.fr)}
                <span class="kq-die-shadow"></span>
              </span>
              <span class="kq-die-hint">${H.fr.rolling ? '🎲 Le dé tourne…' : (H.fr.face ? '👆 Retape pour relancer' : '👆 Tape sur le dé')}</span>
            </button>
            ${zoomBar()}
            <div class="kq-dice-free-val">${H.fr.face ? 'Face ' + H.fr.face + ' !' : ''}</div>
            <div class="kq-dice-hist">${H.frHist.map(n => `<span class="pill">${n}</span>`).join('')}</div>
          </div>
        </div>
        <p class="tiny muted">${H.frRolls} lancé${H.frRolls > 1 ? 's' : ''} · session uniquement, rien n’est enregistré.</p>
      </div>
    </div>`;
  }

  /* ---------- 3) Double Dé : deux couleurs (autonome) ---------- */
  function doubleView() {
    const a = H.dA.face, b = H.dB.face;
    const total = a && b ? a + b : 0;
    return `<div class="section">
      <div class="card inner center">
        ${modeBar('double')}
        <span class="eyebrow">🎲🎲 Double Dé · autonome</span>
        <h2 style="margin:6px 0 2px">Deux dés, deux couleurs</h2>
        <p class="small muted">Ivoire et rose : tape sur l’un des deux ou lance les deux ensemble. Aucun lien avec l’application, aucun score sauvegardé.</p>
        <div class="kq-dice-zone kq-dice-duo" id="kq-dice-zone" style="--zoom:${H.zoom}">
          <div class="kq-dice-wrap" data-rolling="${H.dA.rolling || H.dB.rolling ? 1 : 0}">
            <div class="kq-dice-duo">
              <button class="kq-die-btn" data-act="dice-duo-one" data-v="a" ${H.dA.rolling ? 'disabled' : ''} aria-label="Lancer le dé ivoire">
                <span class="kq-die-stage">${dieCube(H.dA, 'kq-die--blanc')}<span class="kq-die-shadow"></span></span>
                <span class="kq-die-hint">${H.dA.rolling ? 'tourne…' : '⚪ Tape l’ivoire'}</span>
              </button>
              <button class="kq-die-btn" data-act="dice-duo-one" data-v="b" ${H.dB.rolling ? 'disabled' : ''} aria-label="Lancer le dé rose">
                <span class="kq-die-stage">${dieCube(H.dB, 'kq-die--rose')}<span class="kq-die-shadow"></span></span>
                <span class="kq-die-hint">${H.dB.rolling ? 'tourne…' : '🌸 Tape le rose'}</span>
              </button>
            </div>
            <div class="btn-row mt">
              <button class="btn btn-turq" data-act="dice-duo-roll" data-v="both" ${(H.dA.rolling || H.dB.rolling) ? 'disabled' : ''}>🎲🎲 Lancer les deux</button>
            </div>
            ${zoomBar()}
            <div class="kq-dice-duo-res">
              ${a ? `<span class="pill">⚪ Ivoire : ${a}</span>` : ''}
              ${b ? `<span class="pill" style="border-color:var(--bad)">🌸 Rose : ${b}</span>` : ''}
              ${total ? `<span class="pill" style="border-color:var(--gold)">Total : ${total}</span>` : ''}
              ${a && b && a === b ? `<span class="pill" style="border-color:var(--ok)">✨ Doublé !</span>` : ''}
            </div>
            <div class="kq-dice-hist">${H.duoHist.map(n => `<span class="pill">${n}</span>`).join('')}</div>
          </div>
        </div>
        <p class="tiny muted">${H.duoRolls} lancé${H.duoRolls > 1 ? 's' : ''} · session uniquement, rien n’est enregistré.</p>
      </div>
    </div>`;
  }

  /* ---------- Roulis multiaxes (X, Y, Z) ---------- */
  function rollDie(d, done) {
    if (d.rolling) return false;
    d.rolling = true;
    SFX.roll();
    const dir = () => (Math.random() < .5 ? -1 : 1);
    d.tx += dir() * (2 + Math.floor(Math.random() * 3));
    d.ty += dir() * (2 + Math.floor(Math.random() * 3));
    d.tz += dir() * (1 + Math.floor(Math.random() * 3));
    const n = 1 + Math.floor(Math.random() * 6);
    d.next = transformOf(d, n);
    setTimeout(() => {
      const cube = document.getElementById(d.el);
      if (cube) cube.style.transform = d.next;
    }, 30);
    clearTimeout(d.timer);
    d.timer = setTimeout(() => {
      d.rolling = false;
      d.face = n;
      d.transform = d.next;
      if (done) done(n);
    }, 1080);
    return true;
  }

  function rollGame() {
    if (!rollDie(H.game, n => {
      const p = pools();
      H.q = n === 1 ? fresh(p.quiz) : fresh(p[n] || p.quiz);
      H.kind = n === 1 ? 'quiz' : 'micro';
      H.game.face = n;
      if (H.q) { H.recent.push(seen(H.q)); if (H.recent.length > 25) H.recent.shift(); }
      H.rolls += 1;
      if (A && A.vibrate) A.vibrate(15);
      E().render();
    })) return;
    H.scored = false; H.choice = -1; H.revealed = false;
    if (A && A.flip) A.flip();
    if (A && A.vibrate) A.vibrate(25);
    E().render();
  }

  function rollFree() {
    if (!rollDie(H.fr, n => {
      H.frRolls += 1;
      H.frHist.unshift(n); H.frHist = H.frHist.slice(0, 8);
      E().render();
    })) return;
    E().render();
  }

  function rollDuo(which) {
    const dice = which === 'a' ? [H.dA] : which === 'b' ? [H.dB] : [H.dA, H.dB];
    if (dice.some(d => d.rolling)) return;
    if (which === 'both') E().render();
    let left = dice.length;
    dice.forEach(d => rollDie(d, () => {
      left -= 1;
      if (left === 0) {
        H.duoRolls += 1;
        H.duoHist.unshift(H.dA.face + H.dB.face); H.duoHist = H.duoHist.slice(0, 8);
        E().render();
      }
    }));
  }

  function zoom(v) {
    const step = .15;
    if (typeof v === 'number') H.zoom = Math.max(.6, Math.min(1.6, Math.round(v * 100) / 100));
    else if (v === 'cycle' || !v) {
      H.zoom = Math.max(.6, Math.min(1.6, Math.round((H.zoom + step > 1.6 ? .6 : H.zoom + step) * 100) / 100));
    } else {
      H.zoom = v === 'reset' ? 1 : Math.max(.6, Math.min(1.6,
        Math.round((H.zoom + (v === 'in' ? step : -step)) * 100) / 100));
    }
    const z = document.getElementById('kq-dice-zone');
    if (z) z.style.setProperty('--zoom', String(H.zoom));
    document.querySelectorAll('[data-zoom-val]').forEach(el => el.textContent = Math.round(H.zoom * 100) + '%');
    const rng = document.getElementById('kq-zoom-range');
    if (rng) rng.value = String(Math.round(H.zoom * 100));
  }

  function score(v) {
    if (!H.q || H.scored) return;
    H.scored = true;
    H.lastScore = v;
    const ok = v === 'ok';
    if (ok) { H.ok += 1; if (A && A.correct) A.correct(); }
    else { H.fail += 1; if (A && A.wrong) A.wrong(); }
    if (S) {
      const s = S.get();
      s.stats.totalAnswered = (s.stats.totalAnswered || 0) + 1;
      if (ok) {
        s.stats.totalCorrect = (s.stats.totalCorrect || 0) + 1;
        s.points = (s.points || 0) + (H.kind === 'quiz' ? H.game.face * 10 : 5);
      }
      try { S.save(); } catch (_) {}
    }
    E().render();
  }

  function action(act, id, el) {
    if (act === 'dice-mode') { SFX.stop(); E().go(el.dataset.v || id); return; }
    if (act === 'dice-zoom') { zoom(el.dataset.v || id); return; }
    if (act === 'dice-sound') {
      SFX.set(!SFX.get());
      document.querySelectorAll('[data-act="dice-sound"]').forEach(b => {
        b.classList.toggle('off', !SFX.get());
        b.setAttribute('aria-pressed', String(SFX.get()));
        b.textContent = SFX.get() ? '🔊 Son du dé : activé' : '🔇 Son du dé : coupé';
      });
      return;
    }
    if (act === 'dice-free-roll') { rollFree(); return; }
    if (act === 'dice-duo-one') { rollDuo(el.dataset.v || id); return; }
    if (act === 'dice-duo-roll') { rollDuo('both'); return; }
    if (act === 'dice-roll') rollGame();
    else if (act === 'dice-opt') {
      if (!H.q || H.kind !== 'quiz' || H.choice >= 0) return;
      H.choice = Number(el.dataset.i);
      if (A) { const good = H.choice === H.q.c; if (good && A.correct) A.correct(); else if (A.wrong) A.wrong(); }
      E().render();
    } else if (act === 'dice-reveal') {
      if (!H.q || H.revealed) return;
      H.revealed = true;
      if (A && A.flip) A.flip();
      E().render();
    } else if (act === 'dice-score') score(el.dataset.v || id);
    else if (act === 'dice-reset') {
      SFX.stop();
      H.game.face = 0; H.q = null; H.choice = -1; H.revealed = false; H.scored = false;
      H.game.tx = H.game.ty = H.game.tz = 0; H.game.transform = REST; H.game.next = null;
      E().render();
    }
  }

  function init() {
    // Reprend le choix v55 mémorisé dans localStorage s'il existe
    try { if (localStorage.getItem('kq_dice_sound') !== null) SFX.set(SFX.get()); } catch (_) {}
  }
  return { hasView, hasAction, view, action, init, state: H,
    setSound: v => SFX.set(v), soundOn: () => SFX.get(), setZoom: v => zoom(Number(v)) };
})();
