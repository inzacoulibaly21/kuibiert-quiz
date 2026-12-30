/* ==========================================================================
   KUIBIERT QUIZ — Extension « nouvelle génération »
   Quiz adaptatif, jokers, maîtrise par domaine, défi asynchrone, débrief,
   tournées Micro, fiche prête à filmer, sondage public, interview,
   suggestions modérées, statistiques et nouvelles mécaniques de jeu.
   ========================================================================== */
window.KQEnhance = (() => {
  'use strict';
  const S = window.KQState, A = window.KQAudio, FX = window.KQEffects;
  const E = () => window.KQApp;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const ico = name => window.KQIcons ? window.KQIcons.svg(name) : '';
  const shuffle = a => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  const qKey = q => S.qKey ? S.qKey(q) : ((q.d || '') + '|' + (q.q || '').slice(0, 110));
  const VIEWS = ['micro-stats','poll','tour-result','micro/tour-result'];

  const ACTIONS = new Set([
    'adaptive-start','joker-5050','joker-hint','joker-skip','deep-dive','weak-start',
    'score-mode','challenge-status','challenge-refresh',
    'tour-theme','tour-start','tour-share','micro-film','film-reveal','film-again',
    'micro-stats','micro-csv','interview-open','interview-save',
    'poll-open','poll-close','poll-vote','poll-open-room','poll-refresh',
    'micro-suggest','suggest-save','suggest-approve','suggest-reject','suggest-sync',
    'micro-mechanics','vf-answer','calc-check','cite-count','proverbe-word','audio-clue','clue-step'
  ]);
  const hasView = r => VIEWS.includes(r);
  const hasAction = a => ACTIONS.has(a);

  const H = { scoreMode: '', pollTimer: null, filmTimer: null, filmLeft: 0, poll: null, pollCode: '', pollChoice: '', pollId: '' };

  function init() {
    const q = new URLSearchParams(location.search);
    if (q.get('challenge')) setTimeout(() => challengeStatus(q.get('challenge')), 400);
    if (q.get('poll')) { H.pollCode = q.get('poll'); if (E().getGame) E().go('poll'); }
    syncProfile();
  }
  const scoreMode = () => H.scoreMode;
  function loadBoardParams() { return H.scoreMode ? '&mode=' + encodeURIComponent(H.scoreMode) : ''; }

  /* ---------- Profil cloud (badges, maîtrise, points) ---------- */
  function syncProfile() {
    const s = S.get();
    if (!s.cloud || !s.cloud.enabled) return;
    S.cloudPost('/api/profile', {
      uid: (s.cloud.user && s.cloud.user.uid) || s.account.phone || s.account.name,
      name: s.account.name, points: s.points, badges: s.badges, mastery: s.mastery || {},
      bestStreak: s.bestStreak || 0, country: (s.cloud.user && s.cloud.user.country) || 'CI'
    }).catch(() => {});
  }

  /* ========================================================================
     QUIZ — 1. À revoir aujourd'hui + mode adaptatif
     ======================================================================== */
  function pendingCount() {
    const s = S.get();
    const due = S.dueReviews().length;
    const unseen = (E() ? E().allQuiz() : []).filter(q => !(s.quizDone || {})[qKey(q)]).length;
    return { due, unseen };
  }
  function homeCard() {
    const p = pendingCount();
    return `<div class="card inner kq-boost" style="border-color:var(--turq);background:linear-gradient(135deg,rgba(20,200,176,.14),var(--surface))">
      <div class="between wrap"><div><span class="eyebrow">${ico('brain')} Entraînement intelligent</span>
        <div class="small muted mt"><b>${p.due}</b> à revoir aujourd'hui · <b>${p.unseen}</b> questions jamais vues</div></div>
        <button class="btn btn-turq btn-sm" data-act="adaptive-start">${ico('bolt')} S'entraîner</button></div>
    </div>`;
  }
  function buildAdaptiveQs() {
    const s = S.get(), due = S.dueReviews().map(r => r.q).filter(q => q && q.a && q.c != null);
    const unseen = (E() ? E().allQuiz() : []).filter(q => !(s.quizDone || {})[qKey(q)] && !due.some(x => x.q === q.q));
    const weak = Object.entries((s.stats && s.stats.questionStats) || {})
      .filter(([, v]) => v.fail > v.ok).sort((a, b) => b[1].fail - a[1].fail).slice(0, 10)
      .map(([k]) => (E() ? E().allQuiz() : []).find(q => (q.q || '').slice(0, 130) === k)).filter(Boolean);
    const out = [];
    const add = arr => arr.forEach(q => { if (out.length < 12 && !out.some(x => x.q === q.q)) out.push(q); });
    add(shuffle(due)); add(shuffle(weak)); add(shuffle(unseen));
    return out.length ? out.slice(0, 10) : shuffle((E() ? E().allQuiz() : [])).slice(0, 10);
  }

  /* ---------- 2. Progrès / maîtrise par domaine ---------- */
  function masteryOf(id) {
    const s = S.get(), d = (s.stats && s.stats.byDomain && s.stats.byDomain[id]) || {};
    const lv = s.levelDone && s.levelDone[id + ':6'];
    const ratio = d.answered ? d.correct / d.answered : (lv || 0);
    const pct = Math.round(Math.min(1, ratio) * 100);
    const label = pct >= 85 ? 'Maître' : pct >= 60 ? 'Confirmé' : pct >= 30 ? 'Intermédiaire' : 'Débutant';
    return { pct, label };
  }
  function domainBadge(id) {
    const m = masteryOf(id);
    return `<span class="kq-mastery" title="Maîtrise ${m.pct}% · ${m.label}">
      <i style="background:conic-gradient(var(--turq) ${m.pct}%,rgba(255,255,255,.12) 0)"></i>
      <small>${m.pct}% · ${m.label}</small></span>`;
  }

  /* ---------- 3. Jokers + 4. Sélection équilibrée ---------- */
  function initGame(g) {
    g.jokers = { half: 1, hint: 1, skip: 1 };
    g.bestStreak = 0;
    g.usedJokers = 0;
  }
  function prepareQs(qs) {
    const s = S.get(), done = s.quizDone || {};
    const fresh = qs.filter(q => !done[qKey(q)]);
    const seen = qs.filter(q => done[qKey(q)]);
    const ordered = fresh.concat(seen);
    // éviter deux sous-domaines identiques d'affilée
    const out = [];
    for (const q of ordered) {
      const k = q.sub || q.d;
      const last = out.length ? (out[out.length - 1].sub || out[out.length - 1].d) : null;
      const swap = out.findIndex((x, i) => i < out.length - 1 && (x.sub || x.d) === k && (out[i + 1].sub || out[i + 1].d) !== last);
      if (k === last && swap >= 0) { const t = out[swap]; out[swap] = q; out.push(t); }
      else out.push(q);
    }
    return out;
  }
  function jokerBar(g) {
    if (!g || ['chrono','examen','duel','revision'].includes(g.cfg.mode)) return '';
    const j = g.jokers || {};
    return `<div class="kq-jokers" id="kq-jokers">
      <button class="btn btn-sm" data-act="joker-5050" ${j.half ? '' : 'disabled'}>${ico('sparkle')} 50/50 (${j.half || 0})</button>
      <button class="btn btn-sm" data-act="joker-hint" ${j.hint ? '' : 'disabled'}>${ico('bulb')} Indice (${j.hint || 0})</button>
      <button class="btn btn-sm" data-act="joker-skip" ${j.skip ? '' : 'disabled'}>${ico('refresh')} Passer (${j.skip || 0})</button>
    </div>`;
  }
  function doJoker(act) {
    const g = E() && E().getGame(); if (!g || !g.jokers || g.answered) return;
    const q = g.qs[g.idx], btns = [...document.querySelectorAll('#answers .answer')];
    if (act === 'joker-5050' && g.jokers.half > 0) {
      const wrong = btns.map((b, i) => i).filter(i => i !== q.c);
      const hide = shuffle(wrong).slice(0, 2);
      hide.forEach(i => { btns[i].disabled = true; btns[i].classList.add('joker-hidden'); });
      g.jokers.half--; g.usedJokers++;
      KQToast('50/50 : deux mauvaises réponses éliminées !');
    } else if (act === 'joker-hint' && g.jokers.hint > 0) {
      const letter = String(q.a[q.c] || '').trim().charAt(0) || '?';
      const box = document.getElementById('kq-joker-hint') || document.createElement('div');
      box.id = 'kq-joker-hint'; box.className = 'card inner kq-hint mt';
      box.innerHTML = `<b>${ico('bulb')} Indice</b> — La bonne réponse commence par « <b>${esc(letter)}…</b> » · Domaine : ${esc(q.d)}${q.sub ? ' · ' + esc(q.sub) : ''}`;
      if (!box.parentNode) { const jb = document.getElementById('kq-jokers'); if (jb) jb.after(box); }
      g.jokers.hint--; g.usedJokers++; A.flip();
    } else if (act === 'joker-skip' && g.jokers.skip > 0) {
      g.jokers.skip--; g.usedJokers++;
      g.choices[g.idx] = -2; // passée sans pénalité
      g.idx++;
      if (g.idx >= g.qs.length) E().finishGame();
      else { g.answered = false; E().render(); }
      KQToast('Question passée sans pénalité');
      return;
    }
    const bar = document.getElementById('kq-jokers');
    if (bar) bar.innerHTML = jokerBar(g);
  }
  function onAnswer(q, ok, g) {
    const s = S.get();
    s.quizDone = s.quizDone || {}; s.quizDone[qKey(q)] = ok ? 'ok' : 'fail';
    if (ok) { g.bestStreak = Math.max(g.bestStreak || 0, g.streak || 0); s.bestStreak = Math.max(s.bestStreak || 0, g.bestStreak); }
    const m = s.mastery = s.mastery || {};
    const cur = m[q.d] || { answered: 0, correct: 0 };
    cur.answered++; if (ok) cur.correct++; cur.updated = new Date().toISOString();
    m[q.d] = cur;
    S.save();
  }

  /* ---------- 7. Débrief enrichi + points faibles ---------- */
  function deepDive(q, g) {
    const tag = q.tag ? esc(q.tag) : '';
    return `<div class="kq-deep">${ico('book')} <button class="link" data-act="deep-dive">Approfondir cette question</button>
      ${tag ? `<span class="tiny muted"> · ${tag}</span>` : ''}</div>`;
  }
  function weakPoints(g) {
    const misses = (g.detail || []).map((d, i) => Object.assign({}, d, { q: g.qs[i] })).filter(d => !d.ok);
    if (!misses.length) return `<div class="card inner mt kq-weak">${ico('star')} <b>Aucune erreur : maîtrise parfaite !</b></div>`;
    const top = misses.slice(0, 3);
    return `<div class="card inner mt kq-weak">
      <span class="eyebrow">${ico('brain')} Mes 3 points faibles de cette partie</span>
      <div class="list mt">${top.map((m, i) => `<div class="list-row"><span class="rank">${i + 1}</span>
        <div class="grow"><b>${esc(m.q.q)}</b><small>${esc((m.q.e || '').slice(0, 110))}</small></div></div>`).join('')}</div>
      <button class="btn btn-turq btn-block mt" data-act="weak-start">${ico('refresh')} Revoir uniquement ces questions</button>
    </div>`;
  }

  /* ---------- 5. Classement par mode + 6. Défi asynchrone + 8. Badges ---------- */
  function scoreModeBar() {
    const modes = [['','Tous'],['classique','Classique'],['chrono','Chrono'],['defi','Défi du jour'],['adaptatif','Adaptatif'],['examen','Examen']];
    return `<div class="chips mt" id="enhance-score-mode">${modes.map(([v, l]) =>
      `<button class="chip ${H.scoreMode === v ? 'active' : ''}" data-act="score-mode" data-id="${v}">${l}</button>`).join('')}
      <button class="chip" data-act="challenge-status">🤝 Comparer un défi</button></div>`;
  }
  async function challengeStatus(code) {
    const input = code;
    let c = input;
    if (!c) {
      if (!E() || !E().modal) return;
      E().modal('🤝 Défi asynchrone', `<div class="field"><label>Code du défi reçu</label><input id="ch-look" placeholder="KQ1-…"></div>
        <button class="btn btn-primary btn-block" data-act="challenge-refresh">Voir le comparatif →</button>`);
      return;
    }
    const r = await S.cloudGet('/api/challenge?code=' + encodeURIComponent(c));
    const local = (S.get().challenges || []).find(x => x.code === c);
    const data = r && r.challenge ? r.challenge : local;
    if (!data) { KQToast('Code de défi introuvable'); return; }
    const attempts = (r && r.attempts) || data.attempts || [];
    const lines = [{ name: data.owner, correct: data.target, total: data.count, owner: true }].concat(attempts)
      .sort((a, b) => b.correct - a.correct);
    if (E() && E().modal) E().modal('🤝 Comparatif du défi', `
      <p class="small muted">${esc(data.title || 'Défi Kuibiert Quiz')} · Objectif : <b>${data.target}/${data.count}</b></p>
      <div class="list mt">${lines.map((x, i) => `<div class="list-row">
        <span class="rank ${i === 0 ? 'top' : ''}">${i + 1}</span>
        <div class="grow"><b>${esc(x.name)}${x.owner ? ' (créateur)' : ''}</b><small>${x.date ? new Date(x.date).toLocaleDateString('fr-FR') : ''}</small></div>
        <b style="color:var(--gold-2)">${x.correct}/${x.total}</b></div>`).join('')}</div>
      <button class="btn btn-sm btn-turq btn-block mt" data-act="challenge-play-code" data-id="${esc(c)}">Relever ce défi →</button>`);
  }
  function onFinish(g) {
    const s = S.get();
    s.bestStreak = Math.max(s.bestStreak || 0, g.bestStreak || 0);
    S.save();
    syncProfile();
    // Défi asynchrone : enregistrer la tentative si le défi est lié à la partie
    if (g.cfg.challengeCode) {
      S.cloudPost('/api/challenge', { action: 'attempt', code: g.cfg.challengeCode,
        name: s.account.name, correct: g.correct, total: g.qs.length }).catch(() => {});
    }
  }

  /* ========================================================================
     MICRO-TROTTOIR — 1. Tournée thématique
     ======================================================================== */
  const TOUR_THEMES = [
    ['cote-divoire', '🇨🇮 Abidjan & Côte d’Ivoire'], ['culture-facile', '💡 Culture générale'],
    ['islam', '☪️ Islam & Ramadan'], ['proverbes', '💬 Proverbes'],
    ['devinettes', '🧩 Devinettes'], ['sport-football', '⚽ Sport & foot'],
    ['vrai-faux', '✅ Vrai ou faux'], ['enfants', '🧸 Enfants']
  ];
  function tourCard() {
    const s = S.get();
    return `<div class="card inner card-gold kq-tour">
      <div class="between wrap"><div><span class="eyebrow">${ico('map')} Mode Tournée</span>
        <div class="small muted mt">Enchaîne 8 à 10 questions sur un même thème, puis partage ton score « X/10 à ${esc(s.commune || 'Abidjan')} ».</div></div>
        <span class="pill">${s.tourCount || 0} tournée(s)</span></div>
      <div class="field"><label>Thème de la tournée</label><select id="tour-theme">
        ${TOUR_THEMES.map(([id, l]) => `<option value="${id}">${l}</option>`).join('')}</select></div>
      <div class="btn-row"><button class="btn btn-primary btn-sm" data-act="tour-start" data-id="8">8 questions</button>
        <button class="btn btn-turq btn-sm" data-act="tour-start" data-id="10">10 questions</button></div>
    </div>`;
  }
  function startTour(theme, count) {
    const list = shuffle((E() ? E().allMicro() : []).filter(q => q.d === theme));
    const pool = list.length >= count ? list : shuffle((E() ? E().allMicro() : []));
    const qs = pool.slice(0, count);
    if (!qs.length) { KQToast('Aucune question pour ce thème'); return; }
    const s = S.get();
    s.microStats = s.microStats || {};
    E().openMicro({ list: qs, live: false, idx: 0 });
    const m = E().getMicro && E().getMicro();
    if (m) { m.tour = true; m.tourTheme = theme; m.tourResults = []; }
    KQToast('Tournée lancée : ' + count + ' questions !');
  }

  /* ---------- 2. Fiche animateur prête à filmer (9:16 + compte à rebours) ---------- */
  function filmCard(q, m) {
    const revealed = m.revealed;
    return `<div class="kq-film" id="kq-film">
      <div class="kq-film-top"><span class="live-badge">${ico('video')} PRÊT À FILMER · 9:16</span>
        <span class="tiny muted">${m.idx + 1}/${m.list.length}</span></div>
      <div class="kq-film-question">${esc(q.q)}</div>
      ${revealed ? `<div class="kq-film-answer"><span class="eyebrow">RÉPONSE</span>
          <div>${esc(q.a)}</div></div>
        ${q.t !== 'debat' ? `<div class="kq-film-tip">${ico('bulb')} <b>Astuce animateur :</b> ${esc(q.tip || '')}</div>` : ''}
        <div class="btn-row mt"><button class="btn btn-sm" data-act="film-again">↺ Rejouer la carte</button>
          <button class="btn btn-sm btn-turq" data-act="micro-next">Suivante →</button></div>`
      : `<div class="kq-film-countdown" id="film-countdown">${H.filmLeft ? H.filmLeft + ' s avant révélation' : 'Appuie pour lancer le compte à rebours (5 s)'}</div>
        <button class="btn btn-primary btn-block" data-act="film-reveal">${ico('eye')} Révéler dans 5 s</button>`}
    </div>`;
  }
  function startFilmReveal() {
    const m = E() && E().getMicro && E().getMicro(); if (!m) return;
    if (H.filmTimer) clearInterval(H.filmTimer);
    H.filmLeft = 5;
    const paint = () => { const el = document.getElementById('film-countdown'); if (el) el.textContent = H.filmLeft + ' s avant révélation'; };
    paint();
    H.filmTimer = setInterval(() => {
      H.filmLeft--;
      if (H.filmLeft <= 0) {
        clearInterval(H.filmTimer); H.filmTimer = null; H.filmLeft = 0;
        m.revealed = true; A.flip(); E().render();
      } else paint();
    }, 1000);
  }

  /* ---------- 3. Statistiques de session ---------- */
  function afterMicroResult() {
    const m = E() && E().getMicro && E().getMicro(); if (!m || !m.lastResult) return;
    const ok = m.lastResult === 'ok', q = m.list[m.idx], s = S.get();
    const ms = s.microStats = s.microStats || { sessions: [], byTheme: {}, misses: {}, interviews: [] };
    const th = ms.byTheme[q.d] || { asked: 0, ok: 0, fail: 0 };
    th.asked++; ok ? th.ok++ : th.fail++;
    ms.byTheme[q.d] = th;
    if (!ok) { ms.misses[q.q] = (ms.misses[q.q] || 0) + 1; }
    const d = S.today();
    let day = ms.sessions.find(x => x.date === d);
    if (!day) { day = { date: d, asked: 0, ok: 0, fail: 0, themes: {} }; ms.sessions.unshift(day); }
    day.asked++; ok ? day.ok++ : day.fail++;
    day.themes[q.d] = (day.themes[q.d] || 0) + 1;
    if (ms.sessions.length > 90) ms.sessions.length = 90;
    if (m.tour) {
      m.tourResults = m.tourResults || [];
      m.tourResults.push({ q: q.q, ok });
      if (m.idx >= m.list.length - 1) { s.tourCount = (s.tourCount || 0) + 1; S.save(); setTimeout(() => E().go('micro/tour-result'), 250); return; }
    }
    S.save();
  }
  function viewMicroStats() {
    const ms = (S.get().microStats) || { sessions: [], byTheme: {}, misses: {} };
    const themes = Object.entries(ms.byTheme || {}).sort((a, b) => b[1].asked - a[1].asked).slice(0, 10);
    const worst = Object.entries(ms.misses || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const totalQ = themes.reduce((a, [, v]) => a + v.asked, 0);
    const totalOk = themes.reduce((a, [, v]) => a + v.ok, 0);
    return `<div class="section">
      <div class="section-head"><h2>${ico('chart')} Statistiques Micro-trottoir</h2><button class="link" data-nav="micro">← Micro</button></div>
      <div class="card inner card-gold"><div class="stats-grid">
        <div class="stat"><b>${ms.sessions.length}</b><small>Jours</small></div>
        <div class="stat"><b>${totalQ}</b><small>Questions posées</small></div>
        <div class="stat"><b>${totalQ ? Math.round(totalOk / totalQ * 100) : 0}%</b><small>Réussite</small></div>
      </div></div>
      <div class="card inner"><span class="eyebrow">Réussite par thème</span>
        ${themes.length ? `<div class="list mt">${themes.map(([id, v]) => `<div class="list-row">
          <div class="grow"><b>${esc(E().category(id).name)}</b>
            <div class="xp-bar" style="margin-top:5px"><i style="width:${Math.round(v.ok / Math.max(1, v.asked) * 100)}%"></i></div></div>
          <span class="small muted">${v.ok}/${v.asked}</span></div>`).join('')}</div>` : '<p class="small muted mt">Pose tes premières questions pour voir les statistiques.</p>'}
      </div>
      ${worst.length ? `<div class="card inner"><span class="eyebrow">Questions les plus ratées</span>
        <div class="list mt">${worst.map(([q, n], i) => `<div class="list-row"><span class="rank">${i + 1}</span>
          <div class="grow"><b>${esc(q)}</b></div><span class="pill">${n}×</span></div>`).join('')}</div></div>` : ''}
      <div class="card inner"><span class="eyebrow">Historique par date</span>
        ${ms.sessions.length ? `<div class="list mt">${ms.sessions.slice(0, 15).map(d => `<div class="list-row">
          <span class="rank">${d.ok}/${d.asked}</span><div class="grow"><b>${esc(d.date)}</b></div>
          <span class="small muted">${Math.round(d.ok / Math.max(1, d.asked) * 100)}%</span></div>`).join('')}</div>` : '<p class="small muted mt">Aucune session enregistrée.</p>'}
        <button class="btn btn-sm btn-turq btn-block mt" data-act="micro-csv">${ico('download')} Exporter les statistiques (CSV)</button>
      </div>
    </div>`;
  }
  function exportMicroCsv() {
    const ms = S.get().microStats || {};
    const rows = [['date','interrogés','réussites','échecs']]
      .concat((ms.sessions || []).map(d => [d.date, d.asked, d.ok, d.fail]))
      .concat([[], ['thème','posées','réussites','échecs']])
      .concat(Object.entries(ms.byTheme || {}).map(([k, v]) => [k, v.asked, v.ok, v.fail]));
    const csv = '\uFEFF' + rows.map(r => r.map(x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'kuibiert-micro-stats.csv'; a.click();
    KQToast('Statistiques Micro exportées en CSV');
  }

  /* ---------- 4. Sondage public en direct (Salon / Upstash) ---------- */
  function pollBox(q, m) {
    const host = !m.tour || true;
    const code = H.pollCode || (window.KQFeatures && window.KQFeatures.getSalonCode && window.KQFeatures.getSalonCode()) || '';
    return `<div class="card inner kq-poll" style="border-color:var(--gold)">
      <div class="between wrap"><span class="eyebrow">${ico('chart')} Sondage du public</span>
        <span class="pill">${code ? 'Salon ' + esc(code) : 'Code à générer'}</span></div>
      <div class="small muted mt">Fais voter ton public avant de révéler la réponse. Les résultats s'affichent en direct.</div>
      <div class="btn-row mt">
        ${H.pollId === qKey(q) && H.pollCode ? `<button class="btn btn-sm btn-turq" data-act="poll-open-room">Ouvrir la salle de vote →</button>
          <button class="btn btn-sm" data-act="poll-close">Fermer</button>` : `<button class="btn btn-sm btn-primary" data-act="poll-open">${ico('bolt')} Lancer le sondage</button>`}
      </div>
      ${H.poll && H.poll.id === qKey(q) ? pollCountsHTML(H.poll) : ''}
    </div>`;
  }
  function pollCountsHTML(p) {
    const c = p.counts || {}, ok = c.ok || 0, fail = c.fail || 0, t = ok + fail;
    return `<div class="kq-poll-results mt"><div class="between small"><b>Réussi : ${ok}</b><b>Raté : ${fail}</b></div>
      <div class="xp-bar"><i style="width:${t ? Math.round(ok / t * 100) : 0}%"></i></div>
      <div class="tiny muted mt">${t} vote(s) · ${t ? Math.round(ok / t * 100) : 0}% du public a trouvé</div></div>`;
  }
  async function pollStart(q) {
    const s = S.get(), code = H.pollCode || String(100000 + Math.floor(Math.random() * 900000));
    H.pollCode = code; H.pollId = qKey(q);
    const payload = { code, id: H.pollId, question: q.q, counts: { ok: 0, fail: 0 }, voters: {} };
    await S.cloudPost('/api/poll', payload).catch(() => {});
    H.poll = payload;
    const url = location.origin + location.pathname + '?poll=' + encodeURIComponent(code);
    if (E() && E().modal) E().modal('🗳️ Sondage du public ouvert', `
      <p class="small muted">Code : <b>${esc(code)}</b> · Les spectateurs votent en direct depuis leur téléphone.</p>
      <div class="field"><label>Lien à partager</label><input id="poll-link" readonly value="${esc(url)}"></div>
      <div class="btn-row"><button class="btn btn-sm btn-primary" data-act="poll-copy">📋 Copier le lien</button>
      <button class="btn btn-sm btn-turq" data-act="poll-open-room">Ouvrir la salle →</button></div>`);
    KQToast('Sondage lancé : code ' + code);
  }
  async function pollRefresh() {
    if (!H.pollCode) return;
    const r = await S.cloudGet('/api/poll?code=' + encodeURIComponent(H.pollCode) + '&id=' + encodeURIComponent(H.pollId));
    if (r && r.poll) { H.poll = r.poll; if (E()) E().render(); }
  }
  function viewPoll() {
    const code = H.pollCode, p = H.poll;
    return `<div class="section">
      <div class="section-head"><h2>${ico('chart')} Sondage en direct · ${esc(code || '')}</h2><button class="link" data-nav="micro">← Micro</button></div>
      ${p ? `<div class="card inner card-gold"><span class="eyebrow">Question posée</span>
          <div class="question-text mt">${esc(p.question)}</div>
          ${pollCountsHTML(p)}
          <div class="btn-row mt">
            <button class="btn btn-green btn-block" data-act="poll-vote" data-id="ok" ${H.pollChoice ? 'disabled' : ''}>✓ Réussi</button>
            <button class="btn btn-red btn-block" data-act="poll-vote" data-id="fail" ${H.pollChoice ? 'disabled' : ''}>✗ Raté</button>
          </div>${H.pollChoice ? '<p class="tiny muted center mt">Merci pour ton vote ! Résultats en direct ci-dessus.</p>' : ''}</div>`
        : '<div class="card inner"><p class="small muted">En attente du sondage de l’animateur…</p><button class="btn btn-sm btn-turq" data-act="poll-refresh">Actualiser</button></div>'}
    </div>`;
  }

  /* ---------- 5. Fiche interview ---------- */
  function interviewOpen() {
    const s = S.get(), q = (E().getMicro && E().getMicro() || {}).list;
    const cur = q && q[(E().getMicro()).idx];
    E().modal('🎤 Fiche interview', `
      <div class="field"><label>Prénom de la personne</label><input id="iv-name" placeholder="Ex. Awa"></div>
      <div class="field"><label>Quartier / commune</label><input id="iv-place" value="${esc(s.commune || 'Abobo')}" placeholder="Ex. Abobo"></div>
      <div class="field"><label>Âge approximatif</label><input id="iv-age" inputmode="numeric" placeholder="Ex. 24"></div>
      <div class="field"><label>Réponse entendue (avant révélation)</label><textarea id="iv-answer" rows="2" placeholder="Ce que la personne a répondu…"></textarea></div>
      ${cur ? `<p class="tiny muted">Question : ${esc(cur.q)}</p>` : ''}
      <button class="btn btn-primary btn-block" data-act="interview-save">💾 Enregistrer l’interview</button>`);
  }
  function interviewSave() {
    const s = S.get(), m = E().getMicro && E().getMicro();
    const iv = { date: new Date().toISOString(), name: ($('iv-name').value || 'Passant').trim().slice(0, 40),
      place: ($('iv-place').value || 'Abidjan').trim().slice(0, 40), age: ($('iv-age').value || '').trim().slice(0, 4),
      heard: ($('iv-answer').value || '').trim().slice(0, 300),
      question: m && m.list[m.idx] ? m.list[m.idx].q : '', answer: m && m.list[m.idx] ? m.list[m.idx].a : '' };
    s.microStats = s.microStats || {};
    s.microStats.interviews = s.microStats.interviews || [];
    s.microStats.interviews.unshift(iv);
    if (s.microStats.interviews.length > 200) s.microStats.interviews.length = 200;
    S.save(); E().closeModal();
    KQToast('Interview enregistrée pour ' + iv.name);
    E().shareModal({ title: 'Micro-trottoir · Kuibiert 21', big: iv.question.slice(0, 60),
      sub: iv.name + ' à ' + iv.place + ' a répondu : ' + (iv.heard || iv.answer).slice(0, 90) });
  }

  /* ---------- 6. Suggestions de questions (sans code secret) ---------- */
  function suggestOpen() {
    E().modal('✨ Proposer une question Micro', `
      <p class="small muted">Ta proposition sera vérifiée par l’animateur avant d’être ajoutée à la banque.</p>
      <div class="field"><label>Question</label><input id="sg-q" maxlength="220" placeholder="Ta question…"></div>
      <div class="field"><label>Réponse</label><input id="sg-a" maxlength="220" placeholder="La bonne réponse…"></div>
      <div class="field"><label>Astuce animateur (optionnel)</label><input id="sg-tip" maxlength="220" placeholder="Relance ou conseil…"></div>
      <button class="btn btn-primary btn-block" data-act="suggest-save">Envoyer ma proposition</button>`);
  }
  function suggestSave() {
    const q = ($('sg-q').value || '').trim(), a = ($('sg-a').value || '').trim();
    if (!q || !a) { KQToast('Remplis la question et la réponse.'); return; }
    const s = S.get();
    const item = { id: 'sg_' + Date.now().toString(36), q, a, tip: ($('sg-tip').value || '').trim() || 'Question proposée par un joueur.',
      d: 'culture-facile', t: 'classique', diff: 'moyen', by: s.account.name, date: new Date().toISOString(), status: 'pending' };
    s.suggestions = s.suggestions || [];
    s.suggestions.unshift(item); S.save();
    S.cloudPost('/api/suggest', item).catch(() => {});
    E().closeModal(); KQToast('Proposition envoyée à l’animateur !');
  }
  function dashboardExtra() {
    const s = S.get(), list = (s.suggestions || []).filter(x => x.status === 'pending');
    const iv = ((s.microStats || {}).interviews || []).slice(0, 5);
    return `<div class="card inner mt">
      <span class="eyebrow">✨ Suggestions de questions (${list.length})</span>
      ${list.length ? `<div class="list mt">${list.map(x => `<div class="list-row" style="align-items:flex-start">
        <div class="grow"><b>${esc(x.q)}</b><small>${esc(x.a)} · par ${esc(x.by || 'un joueur')}</small></div>
        <button class="btn btn-sm btn-green" data-act="suggest-approve" data-id="${esc(x.id)}">✓</button>
        <button class="btn btn-sm btn-red" data-act="suggest-reject" data-id="${esc(x.id)}">✗</button>
      </div>`).join('')}</div>` : '<p class="small muted mt">Aucune suggestion en attente.</p>'}
    </div>
    ${iv.length ? `<div class="card inner mt"><span class="eyebrow">🎤 Dernières interviews</span>
      <div class="list mt">${iv.map(x => `<div class="list-row"><div class="grow"><b>${esc(x.name)} · ${esc(x.place)}</b>
        <small>${esc(x.heard || x.answer || '').slice(0, 90)}</small></div></div>`).join('')}</div></div>` : ''}`;
  }

  /* ---------- 7. Nouvelles mécaniques Micro ---------- */
  function microMechanics(q, m) {
    const t = q.t;
    if (t === 'vrai-faux') {
      return `<div class="kq-mechanic" id="kq-mechanic">
        <div class="between"><span class="eyebrow">${ico('bolt')} Vrai / Faux chronométré</span><span class="pill" id="vf-clock">10 s</span></div>
        <div class="btn-row mt"><button class="btn btn-green btn-block" data-act="vf-answer" data-id="vrai">✓ Vrai</button>
          <button class="btn btn-red btn-block" data-act="vf-answer" data-id="faux">✗ Faux</button></div></div>`;
    }
    if (t === 'calcul' || t === 'cite5') {
      const sec = t === 'calcul' ? 15 : 10;
      return `<div class="kq-mechanic" id="kq-mechanic">
        <div class="between"><span class="eyebrow">${ico('bolt')} ${t === 'calcul' ? 'Calcul chronométré' : 'Cite 5 en 10 s'}</span><span class="pill" id="vf-clock">${sec} s</span></div>
        ${t === 'calcul' ? `<div class="btn-row mt"><input id="calc-input" inputmode="numeric" placeholder="Ta réponse (chiffre)…">
          <button class="btn btn-sm btn-primary" data-act="calc-check">Vérifier</button></div>`
          : `<div class="btn-row mt"><button class="btn btn-sm btn-turq" data-act="cite-count">+1 point cité</button>
             <span class="pill" id="cite-n">0 / 5</span></div>`}</div>`;
    }
    if (t === 'proverbe') {
      const clean = t => String(t || '').replace(/[«»"….,!?;:]/g, '').trim().split(/\s+/).filter(w => w.length >= 2);
      let words = shuffle(clean(q.a));
      if (words.length < 2) words = shuffle(clean(q.q));
      words = words.slice(0, 6);
      return `<div class="kq-mechanic" id="kq-mechanic"><span class="eyebrow">${ico('puzzle')} Complète le proverbe</span>
        <div class="chips mt" id="proverbe-chips">${words.map(w => `<button class="chip" data-act="proverbe-word" data-id="${esc(w)}">${esc(w)}</button>`).join('')}</div>
        <div class="small muted mt" id="proverbe-built">Mot(s) choisi(s) : …</div></div>`;
    }
    if (['qui-suis-je','prononce','devinette-audio'].includes(t)) {
      return `<div class="kq-mechanic" id="kq-mechanic"><span class="eyebrow">${ico('headphones')} Devinette audio & indices</span>
        <div class="btn-row mt"><button class="btn btn-sm btn-turq" data-act="audio-clue">${ico('sound')} Écouter la question</button>
          <button class="btn btn-sm" data-act="clue-step">${ico('bulb')} Indice suivant</button></div>
        <div class="small muted mt" id="clue-box">3 indices disponibles avant révélation.</div></div>`;
    }
    return '';
  }
  function mechanicsMenu() {
    const types = ['vrai-faux','calcul','cite5','proverbe','qui-suis-je','prononce'];
    return `<div class="card inner mt"><span class="eyebrow">${ico('gamepad')} Nouvelles mécaniques de jeu</span>
      <p class="small muted mt">Vrai/Faux chronométré, calcul minute, cite 5 en 10 s, mots à assembler, devinettes audio à 3 indices : ils s’activent automatiquement selon le type de question.</p>
      <div class="chips mt">${types.map(t => {
        const info = E().gameType(t);
        return `<button class="chip" data-act="micro-type" data-id="${t}">${info.icon} ${esc(info.name)}</button>`;
      }).join('')}</div></div>`;
  }
  let vfTick = null, citeN = 0, clueN = 0;
  function startMechanic(q) {
    if (vfTick) { clearInterval(vfTick); vfTick = null; }
    citeN = 0; clueN = 0;
    if (!q || !['vrai-faux','calcul','cite5'].includes(q.t)) return;
    let left = q.t === 'calcul' ? 15 : 10;
    const paint = () => { const el = document.getElementById('vf-clock'); if (el) el.textContent = left + ' s'; };
    paint();
    vfTick = setInterval(() => {
      left--;
      if (left <= 0) { clearInterval(vfTick); vfTick = null; if (E() && E().render) E().render(); return; }
      paint();
    }, 1000);
  }
  function vfAnswer(choice) {
    const m = E() && E().getMicro && E().getMicro(); if (!m) return;
    const q = m.list[m.idx], ans = String(q.a || '').toLowerCase();
    const expected = ans.startsWith('faux') ? 'faux' : ans.startsWith('vrai') ? 'vrai' : null;
    if (!expected) { KQToast('Révèle la réponse avec le bouton Voir la réponse'); return; }
    if (vfTick) { clearInterval(vfTick); vfTick = null; }
    m.revealed = true;
    E().render();
    setTimeout(() => E().action ? E().action('micro-result', choice === expected ? 'ok' : 'fail') : null, 120);
    KQToast(choice === expected ? '✓ Bonne réponse !' : '✗ Raté — ' + q.a.slice(0, 80));
  }
  function calcCheck() {
    const m = E() && E().getMicro && E().getMicro(); if (!m) return;
    const q = m.list[m.idx];
    const digits = String(q.a || '').replace(/\s/g, '').match(/\d+/);
    const val = Number(($('calc-input').value || '').replace(/\D/g, ''));
    if (!digits) { KQToast('Révèle la réponse'); return; }
    if (vfTick) { clearInterval(vfTick); vfTick = null; }
    m.revealed = true; E().render();
    const ok = val && Number(digits[0]) === val;
    setTimeout(() => E().action ? E().action('micro-result', ok ? 'ok' : 'fail') : null, 120);
    KQToast(ok ? '✓ Calcul juste !' : '✗ La réponse était : ' + q.a.slice(0, 80));
  }

  /* ========================================================================
     DISPATCH DES VUES & ACTIONS
     ======================================================================== */
  function view(route) {
    if (route === 'micro-stats') return viewMicroStats();
    if (route === 'poll') return viewPoll();
    if (route === 'tour-result' || route === 'micro/tour-result') return viewTourResult();
    return '';
  }
  function viewTourResult() {
    const m = E() && E().getMicro && E().getMicro();
    const s = S.get(), res = (m && m.tourResults) || [];
    const ok = res.filter(x => x.ok).length, total = res.length || (m ? m.list.length : 8);
    const place = ((s.microStats || {}).interviews || [])[0] || {};
    const who = place.name ? place.name + ' à ' + place.place : (s.commune || 'Abidjan');
    return `<div class="section center">
      <div class="card result-hero card-gold">
        <div class="stars">${'⭐'.repeat(ok >= 8 ? 3 : ok >= 5 ? 2 : 1)}</div>
        <span class="eyebrow mt">Tournée Micro · ${esc(E().category((m && m.tourTheme) || 'cote-divoire').name)}</span>
        <div class="result-score">${ok}<span style="font-size:1.4rem;opacity:.7">/${total}</span></div>
        <p class="muted">${esc(who)} · ${ok >= 8 ? 'Tournée réussie !' : 'Encore une tournée pour battre ton record !'}</p>
        <div class="btn-row mt"><button class="btn btn-primary" data-act="tour-share">📤 Partager ma tournée</button>
          <button class="btn btn-turq" data-act="go-micro">Nouvelle tournée</button></div>
      </div>
      <div class="card inner mt"><span class="eyebrow">Détail de la tournée</span>
        <div class="list mt">${res.map((r, i) => `<div class="list-row"><span class="rank ${r.ok ? 'top' : ''}">${r.ok ? '✓' : '✗'}</span>
          <div class="grow"><b>${i + 1}. ${esc(r.q)}</b></div></div>`).join('')}</div></div>
    </div>`;
  }
  async function action(act, id, el, e) {
    const s = S.get();
    switch (act) {
      case 'adaptive-start': {
        const qs = buildAdaptiveQs();
        if (!qs.length) { KQToast('Aucune question disponible'); return; }
        E().startQuiz({ domain: 'mixte', level: 2, count: qs.length, mode: 'adaptatif', title: '🧠 Entraînement intelligent' });
        if (E().getGame()) E().getGame().qs = qs;
        E().render();
        break;
      }
      case 'joker-5050': doJoker('joker-5050'); break;
      case 'joker-hint': doJoker('joker-hint'); break;
      case 'joker-skip': doJoker('joker-skip'); break;
      case 'deep-dive': {
        const g = E().getGame(), q = g && g.qs[g.idx]; if (!q) break;
        E().modal('📖 Approfondir', `<div class="question-text">${esc(q.q)}</div>
          <p class="small mt" style="color:var(--ok)">${esc(q.e)}</p>
          ${q.src ? `<p class="tiny muted">Source : ${esc(q.src)}</p>` : ''}
          ${q.tag ? `<p class="tiny muted">Étiquette : ${esc(q.tag)}</p>` : ''}
          <div class="btn-row mt"><button class="btn btn-sm btn-turq" data-act="speak-question">${ico('sound')} Écouter</button>
          <button class="btn btn-sm" data-act="close-modal">Fermer</button></div>`);
        break;
      }
      case 'weak-start': {
        const g = E().getGame(); if (!g) break;
        const qs = (g.detail || []).map((d, i) => ({ d, q: g.qs[i] })).filter(x => !x.d.ok).map(x => x.q);
        if (!qs.length) break;
        E().startQuiz({ domain: 'mixte', level: 2, count: qs.length, mode: 'adaptatif', title: '🧠 Mes points faibles' });
        if (E().getGame()) E().getGame().qs = qs;
        E().render();
        break;
      }
      case 'score-mode': H.scoreMode = id || ''; E().render(); break;
      case 'challenge-status': challengeStatus(id || ($('ch-look') && $('ch-look').value.trim())); break;
      case 'challenge-refresh': challengeStatus(($('ch-look') && $('ch-look').value.trim()) || ''); break;
      case 'challenge-play-code': {
        const r = await S.cloudGet('/api/challenge?code=' + encodeURIComponent(id));
        const data = r && r.challenge;
        if (!data) { KQToast('Défi introuvable'); break; }
        E().closeModal();
        E().startQuiz({ domain: data.domain || 'mixte', level: data.level || 2, count: data.count || 10,
          seed: data.seed || 7, title: '🤝 Défi de ' + (data.owner || 'un ami'), challengeTarget: data.target, challengeCode: data.code });
        break;
      }

      /* Micro */
      case 'tour-start': startTour($('tour-theme') ? $('tour-theme').value : 'cote-divoire', Number(id) || 8); break;
      case 'tour-share': {
        const m = E().getMicro && E().getMicro(), res = (m && m.tourResults) || [];
        const ok = res.filter(x => x.ok).length, who = s.commune || 'Abidjan';
        E().shareModal({ title: 'Tournée Micro · Kuibiert 21', big: ok + '/' + (res.length || 8) + ' à ' + who,
          sub: 'Micro-trottoir Kuibiert Quiz — Inza COULIBALY · Kuibiert 21 !' });
        break;
      }
      case 'micro-film': {
        const m = E().getMicro && E().getMicro(); if (!m) break;
        m.film = !m.film; m.revealed = false; H.filmLeft = 0;
        if (H.filmTimer) { clearInterval(H.filmTimer); H.filmTimer = null; }
        E().render();
        break;
      }
      case 'film-reveal': startFilmReveal(); break;
      case 'film-again': {
        const m = E().getMicro && E().getMicro(); if (m) { m.revealed = false; H.filmLeft = 0; }
        if (H.filmTimer) { clearInterval(H.filmTimer); H.filmTimer = null; }
        E().render(); break;
      }
      case 'micro-stats': E().go('micro-stats'); break;
      case 'micro-csv': exportMicroCsv(); break;
      case 'micro-mechanics': {
        const box = document.getElementById('kq-mechanics');
        if (box) box.classList.toggle('hidden');
        break;
      }
      case 'interview-open': interviewOpen(); break;
      case 'interview-save': interviewSave(); break;

      /* Sondage */
      case 'poll-open': {
        const m = E().getMicro && E().getMicro(), q = m && m.list[m.idx];
        if (q) pollStart(q);
        break;
      }
      case 'poll-close': H.pollCode = ''; H.pollId = ''; H.poll = null; KQToast('Sondage fermé'); E().render(); break;
      case 'poll-copy': {
        const link = $('poll-link') && $('poll-link').value;
        if (link) { try { await navigator.clipboard.writeText(link); KQToast('Lien copié !'); } catch (_) { KQToast(link, 7000); } }
        break;
      }
      case 'poll-open-room': if (E().closeModal) E().closeModal(); E().go('poll'); break;
      case 'poll-refresh': pollRefresh(); break;
      case 'poll-vote': {
        if (H.pollChoice) break;
        H.pollChoice = id;
        const r = await S.cloudPost('/api/poll', { code: H.pollCode, id: H.pollId, choice: id, voter: s.account.name + '_' + Math.random().toString(36).slice(2, 7) });
        if (r && r.poll) H.poll = r.poll;
        KQToast('Vote enregistré !'); E().render();
        break;
      }

      /* Suggestions */
      case 'micro-suggest': suggestOpen(); break;
      case 'suggest-save': suggestSave(); break;
      case 'suggest-approve': {
        const item = (s.suggestions || []).find(x => x.id === id); if (!item) break;
        item.status = 'approved';
        S.addCustom('micro', { d: item.d || 'culture-facile', t: item.t || 'classique', diff: 'moyen',
          q: item.q, a: item.a, tip: item.tip || 'Question proposée par un joueur.',
          exp: 'La bonne réponse est « ' + item.a + ' »' + (item.tip ? ' : ' + item.tip : ' : c’est la réponse proposée.') });
        S.save(); S.cloudPost('/api/suggest', { action: 'resolve', id, status: 'approved' }).catch(() => {});
        KQToast('Question ajoutée à la banque Micro !'); E().render(); break;
      }
      case 'suggest-reject': {
        const item = (s.suggestions || []).find(x => x.id === id); if (!item) break;
        item.status = 'rejected'; S.save();
        S.cloudPost('/api/suggest', { action: 'resolve', id, status: 'rejected' }).catch(() => {});
        KQToast('Proposition refusée'); E().render(); break;
      }
      case 'suggest-sync': {
        const r = await S.cloudGet('/api/suggest');
        if (r && r.pending) {
          s.suggestions = s.suggestions || [];
          r.pending.forEach(x => { if (!s.suggestions.some(y => y.id === x.id)) s.suggestions.unshift(x); });
          S.save(); E().render(); KQToast(r.pending.length + ' suggestion(s) synchronisée(s)');
        }
        break;
      }

      /* Mécaniques */
      case 'vf-answer': vfAnswer(id); break;
      case 'calc-check': calcCheck(); break;
      case 'cite-count': {
        citeN = Math.min(5, citeN + 1);
        const el2 = document.getElementById('cite-n'); if (el2) el2.textContent = citeN + ' / 5';
        A.click(); break;
      }
      case 'proverbe-word': {
        const box = document.getElementById('proverbe-built'); if (!box) break;
        box.textContent = (box.textContent.replace(/^Mot\(s\) choisi\(s\) : /, '') + ' ' + id).trim();
        el.disabled = true; A.click(); break;
      }
      case 'audio-clue': {
        const m = E().getMicro && E().getMicro(), q = m && m.list[m.idx];
        if (q) A.speak(q.q, s.settings.speechRate);
        break;
      }
      case 'clue-step': {
        const m = E().getMicro && E().getMicro(), q = m && m.list[m.idx], box = document.getElementById('clue-box');
        if (!q || !box) break;
        clueN = Math.min(3, clueN + 1);
        const clues = [
          'Indice 1 · Catégorie : ' + E().category(q.d).name,
          'Indice 2 · La réponse commence par « ' + String(q.a || '').trim().charAt(0) + '… »',
          'Indice 3 · ' + String(q.exp || q.tip || '').slice(0, 140)
        ];
        box.innerHTML = clues.slice(0, clueN).map(c => '<div>' + esc(c) + '</div>').join('');
        break;
      }
    }
  }

  return { hasView, hasAction, view, action, init, scoreMode, loadBoardParams,
    homeCard, domainBadge, initGame, prepareQs, onAnswer, onFinish, jokerBar,
    deepDive, weakPoints, scoreModeBar, tourCard, filmCard, microMechanics,
    mechanicsMenu, pollBox, afterMicroResult, startMechanic, dashboardExtra,
    microActions: (q, m) => `<div class="btn-row mt">
        <button class="btn btn-sm" data-act="micro-film">${ico('video')} ${m.film ? 'Mode normal' : 'Prêt à filmer 9:16'}</button>
        <button class="btn btn-sm" data-act="interview-open">${ico('message')} Interview</button>
        ${m.live || m.film ? `<button class="btn btn-sm btn-turq" data-act="poll-open">${ico('chart')} Sondage</button>` : ''}
      </div>`,
    microFooter: () => `<div class="card inner mt"><div class="btn-row">
        <button class="btn btn-sm" data-act="micro-stats">${ico('chart')} Statistiques Micro</button>
        <button class="btn btn-sm" data-act="micro-suggest">${ico('sparkle')} Proposer une question</button>
        <button class="btn btn-sm" data-act="suggest-sync">${ico('refresh')} Sync suggestions</button>
      </div></div>` };
})();
