/* ==========================================================================
   KUIBIERT QUIZ — Modules avancés (intégration complète)
   Live Pro 9:16 & 16:9 & QR · Salon · Révision espacée · Import CSV · Parcours Islam &
   Dioula · Boutique · Ligues & communes · Concours · Kit animateur · Roue ·
   Tableau de bord · Serveur cloud configurable · Simulateur d'examen · PWA
   ========================================================================== */
window.KQFeatures = (() => {
  const S = window.KQState, A = window.KQAudio, FX = window.KQEffects;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const E = () => window.KQApp;
  const shuffle = a => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  const VIEWS = ['live','live16','salon','parcours','boutique','ligues','concours','kit','roue','revisions','dashboard','cloud','apprendre','compte','duel-online'];
  const LIVE_ROUTE = { live:'9:16', live16:'16:9' };

  let F = {
    live: { code:'', role:'controller', format:'9:16', list:[], idx:0, revealed:false, result:'',
      seconds:10, clean:false, chroma:false, tip:true, cat:'', recording:null, camStream:null, chunks:[], drawRaf:null, videoUrl:'' },
    salon: { code:'', role:'', name:'', idx:0, score:0, correct:0, scores:{}, qs:[] },
    otp: { step:0, phone:'' },
    duel: {},
    bcLive: null, bcSalon: null, examTicker: null, installEvt: null, dioRec: null
  };

  const ACTIONS = new Set([
    'go-feat','install-app','report-question','home-review',
    'live-new','live-open-screen','live-qr','live-reveal','live-ok','live-bad','live-next','live-prev',
    'live-random','live-clean','live-chroma','live-tip','live-full','live-record','live-cat','live-timer','live-share','live16-format',
    'salon-create','salon-join','salon-play','salon-answer','salon-reset','salon-share',
    'course-open','course-quiz','prayer-refresh','dioula-record','dioula-play','dioula-cert',
    'shop-buy','shop-equip','commune-save','commune-challenge',
    'contest-create','contest-add','contest-start','contest-score','contest-csv',
    'kit-print','kit-cat','wheel-spin','wheel-add','wheel-csv',
    'review-start','review-all','review-clear',
    'dash-resolve','dash-csv','animator-add','animator-del','cloud-save','cloud-test','cloud-sync',
    'learn-quiz','learn-read','exam-mark','exam-finish','revision-sheet','host-import','host-import-file','cloud-auto','import-offline',
    'auth-google','auth-otp-start','auth-otp-verify','auth-logout','duel-find','duel-answer','duel-reset','score-scope'
  ]);
  const hasView = r => VIEWS.includes(r);
  const hasAction = a => ACTIONS.has(a);

  /* ========================================================================
     Initialisation : PWA install, URL ?live=CODE, écouteurs BroadcastChannel
     ======================================================================== */
  function init() {
    const sc = S.get();
    if (location.hostname.includes('vercel.app') || location.hostname === 'kuibiert21.vercel.app') {
      sc.cloud = sc.cloud || {};
      if (!sc.cloud.url || sc.cloud.url === location.origin) {
        sc.cloud.url = location.origin; sc.cloud.enabled = true; S.save();
      }
    }
    const sp = new URLSearchParams(location.search);
    if (sp.get('kq_session')) {
      sc.cloud.session = sp.get('kq_session'); S.save();
      history.replaceState({}, '', location.pathname + location.hash);
      S.cloudGet('/api/auth?a=me').then(r => { if (r && r.user) { sc.cloud.user = r.user;
        if (r.user.name) sc.account.name = r.user.name; S.save(); E().render();
        KQToast('✅ Connecté avec Google : ' + r.user.name); } }).catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); F.installEvt = e; });
    const params = new URLSearchParams(location.search);
    const liveParam = params.get('live');
    if (liveParam && window.KQ_QR && KQ_QR[liveParam]) {
      const sc = S.get();
      if (!sc.cloud || !sc.cloud.enabled) { sc.cloud = { url: location.origin, enabled: true, lastSync: '' }; S.save(); }
      F.live.code = liveParam; F.live.role = 'display';
      connectLive(liveParam);
      S.cloudGet('/api/live/state?code=' + encodeURIComponent(liveParam)).then(r => {
        if (r && r.data) { Object.assign(F.live, r.data); F.live.role = 'display'; F.live.ts = r.ts; E().render(); }
      }).catch(() => {});
      const wantWide = params.get('format') === '16:9' || params.get('live16');
      F.live.format = wantWide ? '16:9' : '9:16';
      E().go(wantWide ? 'live16' : 'live');
      KQToast('📺 Écran Live synchronisé : ' + liveParam);
    }
    const salonParam = params.get('salon');
    if (salonParam && /^\d{6}$/.test(salonParam)) {
      const sc = S.get();
      if (!sc.cloud || !sc.cloud.enabled) { sc.cloud = { url: location.origin, enabled: true, lastSync: '' }; S.save(); }
      F.salon.code = salonParam; F.salon.role = 'guest';
      connectSalon(salonParam);
      E().go('salon');
    }
  }

  function channel(name, onMsg) {
    try {
      const ch = new BroadcastChannel(name);
      ch.onmessage = e => onMsg(e.data);
      return ch;
    } catch (_) { return { postMessage: () => {}, close: () => {} }; }
  }
  function connectLive(code) {
    if (F.bcLive) F.bcLive.close();
    F.bcLive = channel('kuibiert-live-' + code, msg => {
      if (!msg || msg.t !== 'state') return;
      Object.assign(F.live, msg.data);
      if (F.live.role === 'display') {
        F.live.role = 'display';
        if (E && E().render) E().render();
      }
    });
  }
  function pollSalon() {
    const code = F.salon.code, cloud = S.get().cloud;
    if (!code || !cloud || !cloud.enabled) return;
    S.cloudGet('/api/salon?code=' + encodeURIComponent(code)).then(r => {
      if (r && r.scores) {
        const s = S.get(); s.salon = s.salon || {};
        const old = JSON.stringify(s.salon.scores || {}), nw = JSON.stringify(r.scores);
        if (old !== nw) { s.salon.scores = r.scores; S.save(); E().render(); }
      }
    }).catch(() => {});
  }
  setInterval(pollSalon, 1500);
  function connectSalon(code) {
    if (F.bcSalon) F.bcSalon.close();
    F.bcSalon = channel('kuibiert-salon-' + code, msg => {
      if (!msg) return;
      if (msg.t === 'score') {
        const s = S.get(); s.salon = s.salon || {}; s.salon.scores = s.salon.scores || {};
        s.salon.scores[msg.name] = { score: msg.score, correct: msg.correct, total: msg.total };
        S.save();
        if (F.salon.role === 'host') E().render();
      } else if (msg.t === 'sync' && F.salon.role === 'host') {
        E().render();
      }
    });
  }
  function syncLive() {
    if (!F.live.code) return;
    const { list, timer, ticker, recording, camStream, camVideo, chunks, drawRaf, videoUrl, qrImgs, ...data } = F.live;
    data.current = (list && list[F.live.idx]) || null;
    if (F.bcLive) F.bcLive.postMessage({ t:'state', data });
    if (F.live.role === 'display') return;
    const cloud = S.get().cloud;
    if (cloud && cloud.enabled) {
      S.cloudPost('/api/live/state', { code: F.live.code, data }).catch(() => {});
    }
    if (F.live.recording) drawRecordFrame();
  }
  function pollLive() {
    const code = F.live.code, cloud = S.get().cloud;
    if (!code || F.live.role !== 'display' || !cloud || !cloud.enabled) return;
    S.cloudGet('/api/live/state?code=' + encodeURIComponent(code)).then(r => {
      if (r && r.data && r.ts > (F.live.ts || 0)) {
        F.live.ts = r.ts; const role = F.live.role;
        Object.assign(F.live, r.data); F.live.role = role;
        if (E && E().render) E().render();
      }
    }).catch(() => {});
  }
  setInterval(pollLive, 700);

  function authHeaders() {
    const t = (S.get().cloud && S.get().cloud.session) || '';
    return t ? { Authorization: 'Bearer ' + t } : {};
  }
  async function apiPost(path, data) {
    const base = (S.get().cloud.url || '').replace(/\/+$/, '');
    try {
      const r = await fetch(base + path, { method:'POST', headers: Object.assign({'Content-Type':'application/json'}, authHeaders()),
        body: JSON.stringify(data) });
      return await r.json();
    } catch (_) { return null; }
  }

  function authHeaders() {
    const t = (S.get().cloud && S.get().cloud.session) || '';
    return t ? { Authorization: 'Bearer ' + t } : {};
  }
  async function apiPost(path, data) {
    const base = (S.get().cloud.url || '').replace(/\/+$/, '');
    try {
      const r = await fetch(base + path, { method:'POST', headers: Object.assign({'Content-Type':'application/json'}, authHeaders()),
        body: JSON.stringify(data) });
      return await r.json();
    } catch (_) { return null; }
  }

  /* ========================================================================
     Hooks depuis le moteur Quiz
     ======================================================================== */
  function onAnswer(q, ok) {
    if (ok) S.reviewSuccess(q); else S.addMissed(q);
    const st = S.get().stats;
    st.questionStats = st.questionStats || {};
    const k = (q.q || '').slice(0, 130);
    const r = st.questionStats[k] || { ok: 0, fail: 0, domain: q.d, q: q.q };
    ok ? r.ok++ : r.fail++;
    st.questionStats[k] = r;
    // garder les 300 questions les plus travaillées
    const keys = Object.keys(st.questionStats);
    if (keys.length > 300) keys.sort((a,b) => (st.questionStats[b].ok + st.questionStats[b].fail) - (st.questionStats[a].ok + st.questionStats[a].fail))
      .slice(300).forEach(x => delete st.questionStats[x]);
    S.save();
  }
  function onFinish(g) {
    const s = S.get();
    // Paiement cloud asynchrone si configuré
    if (s.cloud && s.cloud.enabled) {
      S.cloudPost('/api/scores', { name: s.account.name, points: g.points, correct: g.correct,
        total: g.total, mode: g.cfg.mode, domain: g.cfg.domain, date: new Date().toISOString() })
        .then(() => { s.cloud.lastSync = new Date().toISOString(); S.save(); }).catch(() => {});
    }
    // Concours actif
    const contest = (s.contests || []).find(c => c.active);
    if (contest && g.cfg.contestName) {
      contest.scores = contest.scores || {};
      contest.scores[g.cfg.contestName] = Math.max(contest.scores[g.cfg.contestName] || 0, g.correct);
      S.save();
    }
    // Défi de commune
    if (s.commune && s.communePoints) {
      s.communePoints[s.commune] = (s.communePoints[s.commune] || 0) + g.correct;
      S.save();
    }
    if (F.examTicker) { clearInterval(F.examTicker); F.examTicker = null; }
  }

  /* ========================================================================
     Barre d'examen (navigateur de questions + marquage + rendu copie)
     ======================================================================== */
  function examBar(g) {
    if (g.cfg.mode !== 'examen' && g.cfg.mode !== 'revision') return '';
    g.marks = g.marks || [];
    return `<div class="card inner mb">
      <div class="between"><span class="eyebrow">📝 ${g.cfg.mode === 'revision' ? 'Révision de mes erreurs' : 'Simulateur d’examen'}</span>
        <span class="pill" id="exam-clock">⏱️ ${Math.floor((g.cfg.examDuration || 90) * 60 / 60)} min</span></div>
      <div class="marks mt">${g.qs.map((_, i) => `<button class="mark-chip ${g.marks[i] ? 'marked' : ''} ${i === g.idx ? 'current' : ''}"
        data-act="exam-mark" data-id="${i}">${i + 1}${g.choices && g.choices[i] != null ? (g.detail[i] && g.detail[i].ok ? ' ✓' : ' ✗') : ''}</button>`).join('')}</div>
      <div class="btn-row mt">
        <button class="btn btn-sm" data-act="exam-mark" data-id="cur">🚩 Marquer cette question</button>
        <button class="btn btn-sm btn-primary" data-act="exam-finish">✅ Terminer la copie</button>
      </div>
    </div>`;
  }
  function startExamTimer(g) {
    if (F.examTicker) clearInterval(F.examTicker);
    if (!S.get().settings.examTimer) { const b = document.getElementById('exam-clock'); if (b) b.textContent = '⏱️ Libre'; return; }
    let left = (g.cfg.examDuration || 90) * 60;
    const set = () => { const b = document.getElementById('exam-clock'); if (b) b.textContent = '⏱️ ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); };
    set();
    F.examTicker = setInterval(() => {
      if (!E().getGame() || E().getGame().finished) { clearInterval(F.examTicker); return; }
      left--; set();
      if (left <= 0) { clearInterval(F.examTicker); KQToast('⏰ Temps de l’examen écoulé !'); E().finishGame(); }
    }, 1000);
  }

  /* ========================================================================
     VUE : MODE LIVE PRO 9:16 & 16:9 (téléprompteur, QR pilotage, vidéo, chroma)
     ======================================================================== */
  function isWideLive() {
    const route = (location.hash || '').replace('#', '') || 'accueil';
    return LIVE_ROUTE[route] === '16:9';
  }
  function liveStage(wide = isWideLive()) {
    const L = F.live, q = (L.list && L.list[L.idx]) || L.current;
    const qlen = q ? String(q.q).length : 0;
    const qSize = wide ? (qlen > 130 ? ' q-xl' : qlen > 80 ? ' q-lg' : '') : '';
    return `<div class="live-stage ${wide ? 'wide' : ''} ${L.chroma ? 'chroma' : ''} ${L.clean ? 'clean' : ''}" id="live-stage">
      <div class="live-brand">
        <div class="row"><img src="assets/logo.webp" alt=""><div><b>Kuibiert Quiz</b><small>KUIBIERT 21 · LIVE</small></div></div>
        <span class="pill">${L.role === 'display' ? esc(L.code || 'RÉCEPTION') : (wide ? '16:9' : '9:16')}</span>
      </div>
      <div class="live-body">
        ${!q ? `<div class="live-kicker">Prêt pour le live</div><div class="live-q">Tire une question pour commencer</div>`
        : `<div class="live-kicker">${esc(E().category(q.d).name)} · ${esc(E().gameType(q.t).name)} · ${esc(q.diff)}</div>
          <div class="live-q${qSize}">${esc(q.q)}</div>
          ${L.revealed ? `<div class="live-answer">✓ ${esc(q.a)}</div>` : `<div class="small" style="opacity:.7">Réponse cachée — appuie sur « Voir la réponse »</div>`}
          ${L.tip && q.tip ? `<div class="live-hint">💡 <b>Animateur :</b> ${esc(q.tip)}</div>` : ''}`}
      </div>
      ${L.result ? `<div class="live-stamp ${L.result === 'ok' ? 'ok' : 'bad'}">${L.result === 'ok' ? '✓ RÉUSSI' : '✗ RATÉ'}</div>` : ''}
      <div class="live-foot"><span>${q ? (L.idx + 1) + ' / ' + L.list.length : '—'}</span>
        <span class="live-timer ${L.seconds <= 4 ? 'urgent' : ''}" id="live-timer">${L.seconds}s</span>
        <span>kuibiert21.vercel.app</span></div>
    </div>`;
  }
  function viewLive(wide = false) {
    const L = F.live, display = L.role === 'display', wc = wide ? ' wide' : '';
    if (display) return `<div class="live-wrap${wc}">${liveStage(wide)}
      <div class="small muted center no-print">Écran piloté par le téléphone de l'animateur · Code ${esc(L.code || '')}</div></div>`;
    const qr = L.code && window.KQ_QR ? KQ_QR[L.code] : '';
    const fmt = wide ? '16:9' : '9:16';
    const other = wide ? 'live' : 'live16', otherLabel = wide ? '📱 Live Pro 9:16' : '🖥️ Live Pro 16:9';
    return `<div class="section">
      <div class="section-head"><h2>📺 Live Pro ${fmt}</h2><button class="link" data-nav="accueil">← Accueil</button></div>
      <div class="chips no-print">
        <button class="chip ${!wide ? 'active' : ''}" data-act="live16-format" data-id="9:16">📱 Live Pro 9:16</button>
        <button class="chip ${wide ? 'active' : ''}" data-act="live16-format" data-id="16:9">🖥️ Live Pro 16:9</button>
      </div>
      <div class="card inner card-gold">
        <div class="between wrap"><div><span class="eyebrow">Pilotage & diffusion · ${fmt}</span>
          <div class="small muted">Gros texte, chrono, tampon ✓/✗, fond vert chroma, QR et export vidéo ${fmt}.</div></div>
          <button class="btn btn-sm btn-primary" data-act="live-new">${L.code ? '🔄 Nouvelle session' : '✨ Démarrer une session'}</button></div>
        ${L.code ? `<div class="divider"></div><div class="row wrap" style="align-items:flex-start;gap:16px">
          <div class="qr-box"><img src="${qr}" alt="QR code pilotage Live"></div>
          <div style="flex:1;min-width:180px">
            <div class="eyebrow">Code de session</div><div class="code-display">${esc(L.code)}</div>
            <p class="tiny muted">Scanne ce QR ou ouvre l'écran de diffusion ${fmt} sur un second onglet/écran du même navigateur pour le piloter en direct. Le pilotage multi-appareils sera actif avec le serveur Live.</p>
            <button class="btn btn-sm btn-turq btn-block" data-act="live-open-screen">🖥️ Ouvrir l'écran de diffusion ${fmt}</button>
            <button class="btn btn-sm btn-block" data-act="live-qr">📤 Partager le QR</button>
            <button class="btn btn-sm btn-block" data-act="go-feat" data-id="${other}">${otherLabel} →</button>
          </div></div>` : ''}
      </div>
      <div class="chips no-print">
        <button class="chip ${!L.cat ? 'active' : ''}" data-act="live-cat" data-id="">Toutes catégories</button>
        ${E().allMicro().reduce((a,q) => a.includes(q.d) ? a : a.concat(q.d), []).map(id => {
          const c = E().category(id); return `<button class="chip ${L.cat === id ? 'active' : ''}" data-act="live-cat" data-id="${esc(id)}">${c.icon} ${esc(c.name)}</button>`;
        }).join('')}
      </div>
      <div class="live-wrap${wc}">${liveStage(wide)}
        <div class="live-controls no-print${wc}">
          <button class="btn btn-primary" data-act="live-reveal">👁️ Révéler</button>
          <button class="btn btn-green" data-act="live-ok">✓ Réussi</button>
          <button class="btn btn-red" data-act="live-bad">✗ Raté</button>
          <button class="btn" data-act="live-next">Suivante →</button>
          <button class="btn btn-sm" data-act="live-random">🎲 Tirer</button>
          <button class="btn btn-sm" data-act="live-prev">← Préc.</button>
          <button class="btn btn-sm ${L.chroma ? 'btn-green' : ''}" data-act="live-chroma">🟩 Chroma</button>
          <button class="btn btn-sm ${L.clean ? 'btn-primary' : ''}" data-act="live-clean">✨ Mode propre</button>
          <button class="btn btn-sm ${L.tip ? 'btn-turq' : ''}" data-act="live-tip">💡 Astuce</button>
          <button class="btn btn-sm" data-act="live-full">⛶ Plein écran</button>
          <button class="btn btn-sm ${F.live.recording ? 'btn-red' : ''}" data-act="live-record">${F.live.recording ? '⏹ Arrêter vidéo' : '🎥 Enregistrer'}</button>
          <button class="btn btn-sm" data-act="live-timer" data-id="">⏱️ ${L.seconds}s</button>
        </div>
        <div class="chips no-print" style="justify-content:center">${[10,15,20,30].map(n => `<button class="chip ${L.seconds === n ? 'active' : ''}" data-act="live-timer" data-id="${n}">${n}s</button>`).join('')}</div>
        ${wide ? `<p class="tiny muted center no-print">Sur téléphone portrait, l’aperçu s’adapte pour afficher la question en entier · la vidéo exportée reste en 16:9 (1280×720).</p>` : ''}
        <p class="tiny muted center no-print">Raccourcis clavier : Espace = révéler · ←/→ = question · 1 = ✓ · 2 = ✗ · C = fond vert</p>
      </div>
    </div>`;
  }
  function viewLive16() { return viewLive(true); }
  function livePlaybackModal(url, filename) {
    const safe = esc(url);
    E().modal('🎬 Ma vidéo Live', `<video class="live-video-preview" id="live-video-play" controls autoplay playsinline src="${safe}"></video>
      <div class="live-video-actions">
        <button class="btn btn-sm btn-primary" data-act="live-video-replay">↺ Rejouer</button>
        <button class="btn btn-sm btn-turq" data-act="live-video-download" data-id="${safe}">⬇️ Télécharger</button>
      </div>
      <p class="tiny muted center mt">Fichier : ${esc(filename)} · La vidéo reste disponible ici pendant cette session.</p>`);
  }
  function liveList() {
    let list = E().allMicro();
    if (F.live.cat) list = list.filter(q => q.d === F.live.cat);
    return list.length ? list : E().allMicro();
  }
  function newLiveSession() {
    const codes = Object.keys(window.KQ_QR || {});
    F.live.code = codes[Math.floor(Math.random() * codes.length)] || 'KQ-0001';
    F.live.role = 'controller'; F.live.format = isWideLive() ? '16:9' : '9:16';
    F.live.list = shuffle(liveList()); F.live.idx = 0;
    F.live.revealed = false; F.live.result = ''; F.live.seconds = S.get().settings.liveTimer || 10;
    connectLive(F.live.code); syncLive(); E().render();
    KQToast('📺 Session Live ' + F.live.code + ' prête');
  }
  function liveNext(step = 1) {
    F.live.idx = (F.live.idx + step + F.live.list.length) % Math.max(1, F.live.list.length);
    F.live.revealed = false; F.live.result = ''; F.live.seconds = S.get().settings.liveTimer || 10;
    syncLive(); E().render();
  }
  function liveReveal() {
    F.live.revealed = !F.live.revealed;
    if (F.live.revealed) A.flip();
    syncLive(); E().render();
  }
  function liveStamp(res) {
    F.live.result = res; F.live.revealed = true;
    res === 'ok' ? A.correct() : A.wrong();
    const q = F.live.list[F.live.idx];
    if (q) S.recordMicro({ ok: res === 'ok', id: (q.d + '|' + q.q).slice(0, 120) });
    if (res === 'ok') FX.burst(50);
    syncLive(); E().render();
  }
  function startLiveCountdown() {
    if (F.live.ticker) clearInterval(F.live.ticker);
    F.live.ticker = setInterval(() => {
      if (F.live.role === 'display') return;
      if (F.live.seconds > 0) { F.live.seconds--; syncLive(); const t = document.getElementById('live-timer');
        if (t) { t.textContent = F.live.seconds + 's'; t.classList.toggle('urgent', F.live.seconds <= 4); } }
    }, 1000);
  }

  /* Enregistrement vidéo 9:16 & 16:9 avec incrustation texte + caméra optionnelle */
  function drawRecordQr(x, code, px, py, size) {
    x.fillStyle = '#fff'; roundRect(x, px, py, size, size, 8); x.fill();
    const src = window.KQ_QR && KQ_QR[code]; if (!src) return;
    if (!F.live.qrImgs) F.live.qrImgs = {};
    let img = F.live.qrImgs[code];
    if (!img) { img = new Image(); img.onload = () => { F.live.qrImgs[code] = img; drawRecordFrame(); }; img.src = src; F.live.qrImgs[code] = img; return; }
    if (img.complete && img.naturalWidth) x.drawImage(img, px + 4, py + 4, size - 8, size - 8);
  }
  function drawRecordFrame() {
    const L = F.live, q = (L.list && L.list[L.idx]) || L.current;
    const c = document.getElementById('live-rec-canvas'); if (!c) return;
    const x = c.getContext('2d'), W = c.width, H = c.height, wide = W > H;
    if (L.chroma) { x.fillStyle = '#00b140'; x.fillRect(0,0,W,H); }
    else { const g = x.createLinearGradient(0,0,W,H); g.addColorStop(0,'#191a4c'); g.addColorStop(.55,'#101638'); g.addColorStop(1,'#0b3040'); x.fillStyle=g; x.fillRect(0,0,W,H); }
    // Caméra en médaillon si disponible (masquée en mode propre)
    const hasCam = !L.clean && F.live.camStream && F.live.camVideo && F.live.camVideo.readyState >= 2;
    if (hasCam) {
      const v = F.live.camVideo, size = wide ? 150 : 210, cx = W - size - 40, cy = wide ? 130 : 150;
      x.save(); x.beginPath(); x.arc(cx + size/2, cy + size/2, size/2, 0, Math.PI*2); x.clip();
      x.drawImage(v, cx, cy, size, size); x.restore();
      x.strokeStyle = '#e5b53d'; x.lineWidth = wide ? 4 : 6; x.beginPath(); x.arc(cx + size/2, cy + size/2, size/2, 0, Math.PI*2); x.stroke();
    }
    // Bandeau de marque + QR/code de session
    const bandH = wide ? 90 : 112;
    x.fillStyle = 'rgba(0,0,0,.34)'; x.fillRect(30, 26, W-60, bandH);
    x.fillStyle = '#f7d778'; x.font = `900 ${wide ? 36 : 42}px Segoe UI, sans-serif`; x.fillText('KUIBIERT QUIZ', 60, wide ? 72 : 88);
    x.fillStyle = '#38e8cf'; x.font = `700 ${wide ? 18 : 22}px Segoe UI, sans-serif`; x.fillText('KUIBIERT 21 · LIVE ' + (wide ? '16:9' : '9:16'), 60, 26 + bandH - 16);
    if (!L.clean && L.code) {
      const qs = wide ? 56 : 64; drawRecordQr(x, L.code, W - 34 - qs, 34, qs);
      x.fillStyle = '#ffffff'; x.font = `800 ${wide ? 16 : 20}px Segoe UI, sans-serif`; x.textAlign = 'right';
      x.fillText(L.code, W - 44 - qs, 26 + bandH - 16); x.textAlign = 'left';
    }
    if (q) {
      const kicker = E().category(q.d).name.toUpperCase() + ' · ' + E().gameType(q.t).name.toUpperCase() + ' · ' + q.diff.toUpperCase();
      x.fillStyle = '#f7d778'; x.font = `800 ${wide ? 20 : 23}px Segoe UI, sans-serif`;
      wrapCanvas(x, kicker, 55, wide ? 148 : 225, W - 110, wide ? 24 : 30, wide ? 2 : 1);
      const qlen = String(q.q || '').length;
      const qFont = wide ? (qlen > 140 ? 25 : qlen > 80 ? 30 : 36)
                         : (qlen > 140 ? 38 : qlen > 80 ? 44 : 52);
      const qLh = wide ? Math.round(qFont * 1.24) : Math.round(qFont * 1.27);
      const qTop = wide ? 198 : 310;
      const qMax = wide ? 5 : 8;
      x.fillStyle = '#ffffff'; x.font = `900 ${qFont}px Segoe UI, sans-serif`;
      wrapCanvas(x, q.q, 55, qTop, hasCam && wide ? W - 360 : W - 110, qLh, qMax);
      if (L.revealed) {
        const ay = wide ? 425 : 835, bh = wide ? 105 : 205;
        x.fillStyle = 'rgba(16,185,129,.24)'; roundRect(x, 45, ay, W-90, bh, 22); x.fill();
        x.fillStyle = '#b9ffdb'; x.font = `900 ${wide ? 34 : 44}px Segoe UI, sans-serif`;
        wrapCanvas(x, '✓ ' + q.a, 70, ay + (wide ? 48 : 62), W-140, wide ? 40 : 56, wide ? 2 : 3);
      }
      if (!L.clean && L.tip && q.tip) {
        const ty = wide ? 545 : 1065;
        x.fillStyle = 'rgba(124,92,255,.28)'; roundRect(x, 45, ty, W-90, wide ? 58 : 110, 14); x.fill();
        x.fillStyle = '#dbe3ff'; x.font = `700 ${wide ? 17 : 22}px Segoe UI, sans-serif`;
        wrapCanvas(x, '💡 Animateur : ' + q.tip, 62, ty + (wide ? 24 : 34), W-124, wide ? 22 : 28, wide ? 2 : 3);
      }
      if (L.result) {
        x.save(); x.translate(W/2, wide ? 335 : 650); x.rotate(-0.18);
        const sc = wide ? .75 : 1;
        x.strokeStyle = L.result === 'ok' ? '#22e08a' : '#ff5c7a';
        x.fillStyle = 'rgba(5,8,24,.6)'; x.lineWidth = 8;
        roundRect(x, -250*sc, -60*sc, 500*sc, 120*sc, 20); x.fill(); x.stroke();
        x.fillStyle = L.result === 'ok' ? '#22e08a' : '#ff5c7a';
        x.font = `950 ${Math.round(72*sc)}px Segoe UI, sans-serif`; x.textAlign = 'center';
        x.fillText(L.result === 'ok' ? '✓ RÉUSSI' : '✗ RATÉ', 0, 26*sc); x.restore();
      }
    }
    const fh = wide ? 66 : 70;
    x.fillStyle = 'rgba(0,0,0,.32)'; x.fillRect(30, H-20-fh, W-60, fh);
    x.fillStyle = '#f7d778'; x.font = `900 ${wide ? 38 : 44}px Segoe UI, sans-serif`; x.fillText(L.seconds + 's', 60, H - 20 - fh/2 + 14);
    x.fillStyle = '#fff'; x.font = `700 ${wide ? 19 : 22}px Segoe UI, sans-serif`; x.textAlign = 'right';
    x.fillText(L.idx + 1 + ' / ' + Math.max(1, L.list.length) + ' · kuibiert-quiz-ten.vercel.app', W-60, H - 20 - fh/2 + 12); x.textAlign = 'left';
  }
  function wrapCanvas(x, text, left, top, maxW, lh, maxLines) {
    const words = String(text).split(' '); let line = '', y = top, n = 0;
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (x.measureText(t).width > maxW && line) { x.fillText(line, left, y); line = w; y += lh; n++; if (n >= maxLines) return; }
      else line = t;
    }
    if (line && n < maxLines) x.fillText(line, left, y);
  }
  function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a+r,b); x.arcTo(a+w,b,a+w,b+h,r); x.arcTo(a+w,b+h,a,b+h,r); x.arcTo(a,b+h,a,b,r); x.arcTo(a,b,a+w,b,r); x.closePath(); }
  function closeLiveVideo() {
    if (F.live.videoUrl) { URL.revokeObjectURL(F.live.videoUrl); F.live.videoUrl = ''; }
    const v = document.getElementById('live-video-play'); if (v) { try { v.pause(); } catch (_) {} }
  }
  async function toggleLiveRecord() {
    if (F.live.recording) {
      F.live.recording.stop();
      if (F.live.drawRaf) { clearInterval(F.live.drawRaf); F.live.drawRaf = null; }
      if (F.live.camStream) F.live.camStream.getTracks().forEach(t => t.stop());
      F.live.camStream = null; F.live.camVideo = null;
      F.live.recording = null;
      E().render(); return;
    }
    closeLiveVideo();
    const wide = isWideLive();
    const c = document.createElement('canvas'); c.id = 'live-rec-canvas';
    c.width = wide ? 1280 : 720; c.height = wide ? 720 : 1280;
    // Doit rester dans le DOM pour que drawRecordFrame() et captureStream() produisent des images
    c.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    document.body.appendChild(c);
    drawRecordFrame();
    if (!c.captureStream || !window.MediaRecorder) { KQToast('L’enregistrement vidéo n’est pas pris en charge ici.'); return; }
    let stream = c.captureStream(20);
    // Caméra demandée séparément du micro : un refus du micro ne bloque pas la caméra
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const cam = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:'user', width:640 } });
        F.live.camStream = cam;
        const v = document.createElement('video'); v.srcObject = cam; v.muted = true; v.play().catch(()=>{});
        F.live.camVideo = v;
      } catch (err) {
        const n = err && err.name;
        if (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError')
          KQToast('Caméra non autorisée : autorise l’accès à la caméra dans les paramètres du téléphone ou du navigateur. Enregistrement avec texte seul.', 6000);
        else if (n === 'NotFoundError' || n === 'DevicesNotFoundError')
          KQToast('Aucune caméra détectée sur cet appareil. Enregistrement avec texte seul.', 6000);
        else
          KQToast('Caméra indisponible (' + (n || 'erreur') + ') : enregistrement avec texte seul.', 5000);
      }
      try {
        const mic = await navigator.mediaDevices.getUserMedia({ audio:true });
        mic.getAudioTracks().forEach(t => stream.addTrack(t));
      } catch (_) {}
    } else {
      KQToast('Caméra et micro indisponibles sur ce navigateur : enregistrement avec texte seul.');
    }
    const mime = ['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(m => MediaRecorder.isTypeSupported(m));
    try {
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : {});
      F.live.chunks = [];
      rec.ondataavailable = e => { if (e.data && e.data.size) F.live.chunks.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(F.live.chunks, { type: mime || 'video/webm' });
        F.live.chunks = [];
        const url = URL.createObjectURL(blob);
        const filename = 'kuibiert-live-' + (wide ? '16x9' : '9x16') + '-' + Date.now() + '.webm';
        closeLiveVideo();
        F.live.videoUrl = url;
        const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
        try { stream.getTracks().forEach(t => { if (t.kind === 'audio') t.stop(); }); } catch (_) {}
        const cv = document.getElementById('live-rec-canvas'); if (cv) cv.remove();
        KQToast('🎥 Vidéo Live prête : lecture dans l’application + téléchargement !');
        E().render();
        setTimeout(() => { if (F.live.videoUrl === url) livePlaybackModal(url, filename); }, 120);
      };
      rec.start(); F.live.recording = rec;
      F.live.drawRaf = setInterval(drawRecordFrame, 100);
      E().render(); KQToast('🎥 Enregistrement en cours… appuie sur « Arrêter vidéo »');
    } catch (_) {
      const cv = document.getElementById('live-rec-canvas'); if (cv) cv.remove();
      KQToast('Enregistrement indisponible sur ce navigateur.');
    }
  }

  /* ========================================================================
     VUE : SALON LIVE À CODE 6 CHIFFRES (public participe)
     ======================================================================== */
  function viewSalon() {
    const s = S.get(), L = F.salon;
    const scores = Object.entries((s.salon && s.salon.scores) || {}).sort((a,b) => b[1].score - a[1].score);
    return `<div class="section">
      <div class="section-head"><h2>🟢 Salon Live · Code à 6 chiffres</h2><button class="link" data-nav="accueil">← Accueil</button></div>
      <div class="card inner">
        <span class="eyebrow">Pour animer un live</span>
        <p class="small muted">Affiche le code dans ta vidéo : le public rejoint et répond en même temps. Synchronisation en direct entre onglets du même navigateur ; multi-appareils dès le serveur Kuibiert 21.</p>
        <button class="btn btn-primary btn-block" data-act="salon-create">🎲 Créer un salon</button>
        ${L.code ? `<div class="code-display mt">${esc(L.code)}</div>
          <div class="btn-row mt"><button class="btn btn-sm btn-turq" data-act="salon-share">📤 Partager le code</button>
          <button class="btn btn-sm" data-act="salon-reset">Fermer</button></div>` : ''}
      </div>
      <div class="card inner">
        <span class="eyebrow">Pour rejoindre un salon</span>
        <div class="field"><label>Code à 6 chiffres</label><input id="salon-input" maxlength="6" inputmode="numeric" placeholder="Ex. 482913"></div>
        <div class="field"><label>Ton prénom / pseudo</label><input id="salon-name" maxlength="24" placeholder="Ton nom"></div>
        <button class="btn btn-turq btn-block" data-act="salon-join">Rejoindre & jouer</button>
      </div>
      ${L.role === 'guest' && L.qs.length ? `<div class="card inner card-gold">
        <div class="between"><span class="eyebrow">Question ${L.idx + 1}/${L.qs.length}</span><span class="pill">${L.score} pts</span></div>
        <div class="question-text mt">${esc(L.qs[L.idx].q)}</div>
        <div class="answers mt">${L.qs[L.idx].a.map((a,i) => `<button class="answer" data-act="salon-answer" data-id="${i}"><span class="letter">${'ABCD'[i]}</span><span>${esc(a)}</span><span class="mark"></span></button>`).join('')}</div>
      </div>` : ''}
      <div class="card inner">
        <span class="eyebrow">🏆 Classement du salon (local)</span>
        ${scores.length ? `<div class="list mt">${scores.map(([n,v],i) => `<div class="list-row"><span class="rank ${i<3?'top':''}">${i+1}</span>
          <div class="grow"><b>${esc(n)}</b><small>${v.correct}/${v.total} bonnes réponses</small></div><b style="color:var(--gold-2)">${v.score} pts</b></div>`).join('')}</div>`
          : '<p class="small muted mt">Aucun participant pour le moment.</p>'}
      </div>
    </div>`;
  }

  /* ========================================================================
     VUE : PARCOURS ISLAM, HORAIRES ABIDJAN, DIOULA AUDIO NATIF
     ======================================================================== */
  const ISLAM_LESSONS = [
    ['Coran','Le Coran contient 114 sourates. Al-Fatiha l’ouvre (7 versets), Al-Baqara est la plus longue (286), Al-Kawthar la plus courte (3). La révélation s’est étalée sur environ 23 ans ; Laylat al-Qadr est « meilleure que mille mois » (Coran 97:3).'],
    ['Prophète Muhammad ﷺ','Né à La Mecque vers 570, il reçoit la première révélation vers 40 ans (mont Hira, Coran 96:1), émigre à Médine en 622 (Hégire), conquiert La Mecque en 630 et s’éteint en 632. Sa première épouse fut Khadija ﴿رضي الله عنها﴾.'],
    ['Hadiths','Un hadith se compose d’un isnad (chaîne de transmetteurs) et d’un matn (texte). « Les actes ne valent que par les intentions » (Bukhari 1, Muslim 1907). Ne jamais attribuer un hadith sans vérifier sa source.'],
    ['Piliers & Iman','Cinq piliers : Shahada, Salat, Zakat, Sawm, Hajj (Bukhari 8, Muslim 16). Six articles de foi (hadith de Jibril, Muslim 8) : Allah, Ses anges, Ses Livres, Ses Messagers, le Jour dernier, Al-Qadar.'],
    ['Prière (Salat)','Cinq prières quotidiennes : Fajr (2), Dhuhr (4), Asr (4), Maghrib (3), Isha (4). Le vendredi : Salat al-Jumu’ah (2 rak’at) précédée du khutba (Coran 62:9). Ablutions mineures = Al-Wudu (Coran 5:6).'],
    ['Ramadan, Zakat & Hajj','Ramadan = 9e mois lunaire, jeûne de l’aube au coucher du soleil (Coran 2:183), rupture = Iftar. Zakat = 2,5 % sur l’épargne après un an lunaire au-dessus du nisab. Hajj = une fois dans la vie pour qui en a la capacité (Coran 3:97).'],
    ['Prophètes','25 prophètes cités nommément dans le Coran : Adam, Nuh (Arche), Ibrahim (Khalil Allah), Yusuf, Musa, Harun, Dawud, Sulayman, Isa, Yahya, Muhammad ﷺ et d’autres.'],
    ['Histoire de l’Islam','Quatre califes bien guidés : Abu Bakr, Umar (Al-Faruq), Uthman, Ali. Âge d’or : Al-Khwarizmi (algèbre), Ibn Sina, Ibn Battuta (Rihla), Ibn Khaldun (Muqaddima).'],
    ['Morale & Douas','« Bismillah » (au nom d’Allah), « Alhamdulillah » (louange à Allah), « SubhanAllah » (gloire à Allah), « Astaghfirullah » (je demande pardon). La Taqwa est la piété (Coran 49:13).'],
    ['Fêtes musulmanes','Aïd el-Fitr : 1er Shawwal (fin du Ramadan). Aïd el-Adha : 10 Dhu al-Hijjah. Achoura : 10 Muharram. Mawlid : naissance du Prophète ﷺ (12 Rabi’ al-Awwal selon la tradition).'],
    ['Islam en Afrique et en Côte d’Ivoire','L’Islam s’implante vers le XIIIe siècle par les routes commerciales dioula/mandingue. Qadiriyya et Tijaniyya sont les deux grandes confréries. Cheikh Tidjani Ba (1932-2001) fut le premier mufti de Côte d’Ivoire ; la mosquée Mohammed VI d’Abidjan a été inaugurée en avril 2024.'],
    ['Vocabulaire arabe','Kitab = livre, Sadaqa = charité volontaire, Tafsir = exégèse, Fiqh = jurisprudence, Ummah = communauté, Ihsan = adorer Allah comme si on Le voyait (hadith de Jibril).']
  ];
  const DIOULA = [
    ['I ni ce','Salut / merci'],['I ni sɔgɔma','Bonjour (le matin)'],['I ka kɛnɛ wa ?','Comment vas-tu ?'],
    ['Tɔɔrɔ si tɛ','Ça va, pas de souci'],["K'an bɛn",'Au revoir / à bientôt'],["N b'i fɛ",'Je t’aime'],
    ['Sabali',"S'il vous plaît / patience"],['Hakɛ to','Pardon'],['Awɔ','Oui'],['Ayi','Non'],
    ['Nba','Réponse d’un homme à un salut'],['Nse','Réponse d’une femme à un salut'],
    ['kelen','1 (un)'],['fila','2 (deux)'],['saba','3 (trois)'],['naani','4 (quatre)'],
    ['loolu','5 (cinq)'],['wooro','6 (six)'],['tan','10 (dix)'],['Akwaba','Bienvenue (baoulé)']
  ];
  const DIOULA_PHON = {
    'I ni ce':'i-ni-tché','I ni sɔgɔma':'i-ni-so-go-ma',"I ka kɛnɛ wa ?":'i-ka-kè-nè-wa',
    'Tɔɔrɔ si tɛ':'to-ro-si-tè',"K'an bɛn":"kan-bèn","N b'i fɛ":'n-bi-fè',
    'Sabali':'sa-ba-li','Hakɛ to':'ha-kè-to','Awɔ':'a-wɔ','Ayi':'a-yi'
  };
  function qiblaBearing() {
    const toRad = d => d * Math.PI / 180, toDeg = r => r * 180 / Math.PI;
    const lat1=toRad(5.3599), lon1=toRad(-4.0083), lat2=toRad(21.4225), lon2=toRad(39.8262);
    const dLon=lon2-lon1;
    const y=Math.sin(dLon)*Math.cos(lat2);
    const x=Math.cos(lat1)*Math.sin(lat2)-Math.sin(lat1)*Math.cos(lat2)*Math.cos(dLon);
    return (toDeg(Math.atan2(y,x))+360)%360;
  }
  function prayerTimesIndicatives(date = new Date()) {
    // Calcul solaire simplifié pour Abidjan (5.36°N, -4.01°E, UTC+0)
    const lat=5.3599, lon=-4.0083, tz=0;
    const start=new Date(date.getFullYear(),0,0), doy=Math.floor((date-start)/86400000);
    const g=(360/365)*(doy-1), eot=229.18*(0.000075+0.001868*Math.cos(g)-0.032077*Math.sin(g)-0.014615*Math.cos(2*g)-0.040849*Math.sin(2*g));
    const decl=0.006918-0.399912*Math.cos(g)+0.070257*Math.sin(g)-0.006758*Math.cos(2*g)+0.000907*Math.sin(2*g)-0.002697*Math.cos(3*g)+0.00148*Math.sin(3*g);
    const hourAngle = alt => {
      const c=(Math.sin(alt)-Math.sin(lat)*Math.sin(decl))/(Math.cos(lat)*Math.cos(decl));
      return Math.abs(c)>1 ? null : Math.acos(c)*180/Math.PI;
    };
    const fmt = minutes => { if (minutes==null||!isFinite(minutes)) return '--:--';
      const m=Math.round((minutes+720-eot-4*lon+60*tz)%(24*60)); const mm=(m+24*60)%(24*60);
      return String(Math.floor(mm/60)).padStart(2,'0')+':'+String(mm%60).padStart(2,'0'); };
    const fajr=hourAngle(-18), sunrise=hourAngle(-0.833), maghrib=hourAngle(0.833), isha=hourAngle(-17);
    const asrAngle=Math.atan(1/(1+Math.tan(Math.abs(lat-decl))))*180/Math.PI;
    const asr=hourAngle(-asrAngle);
    const h=(x)=> x==null?null:720-x;
    return { Fajr:fmt(h(fajr)), Dhuhr:'12:'+String(Math.round(60-eot-4*lon+60*tz)).padStart(2,'0'),
      Asr:fmt(h(asr)), Maghrib:fmt(h(-maghrib)), 'Isha':fmt(h(-isha)) };
  }
  function viewParcours() {
    const s = S.get(), course = s.course || {}, qibla = qiblaBearing(), times = prayerTimesIndicatives();
    const words = [
      ['I ni ce','Salut / merci'],['I ni sɔgɔma','Bonjour (matin)'],['I ka kɛnɛ wa ?','Comment vas-tu ?'],
      ['Tɔɔrɔ si tɛ','Ça va bien'],["K'an bɛn",'Au revoir'],["N b'i fɛ",'Je t’aime'],
      ['Sabali',"S'il vous plaît / patience"],['Hakɛ to','Pardon'],['kelen · fila · saba','1 · 2 · 3'],['loolu · wooro · tan','5 · 6 · 10']
    ];
    return `<div class="section">
      <div class="section-head"><h2>📚 Parcours Islam & Langues</h2><button class="link" data-nav="accueil">← Accueil</button></div>
      <div class="card inner card-gold"><span class="eyebrow">☪️ Les 12 modules Islam</span>
        <p class="small muted">Fiche vérifiée avec sources, lecture audio, puis quiz du sous-domaine. Réviser plusieurs fois pour valider le module.</p></div>
      ${ISLAM_LESSONS.map(([sub, text], i) => `<div class="card inner lesson">
        <div class="between"><b>☪️ ${i+1}. ${esc(sub)}</b>${course[sub] ? `<span class="pill">${course[sub]} lecture(s)</span>` : ''}</div>
        <ul><li>${esc(text)}</li></ul>
        <div class="btn-row mt"><button class="btn btn-sm" data-act="learn-read" data-id="${esc(sub)}">🔊 Écouter la fiche</button>
          <button class="btn btn-sm btn-primary" data-act="course-quiz" data-id="${esc(sub)}">🎯 Quiz « ${esc(sub)} »</button></div>
      </div>`).join('')}
      <div class="card inner"><span class="eyebrow">🧭 Qibla & horaires indicatifs d'Abidjan</span>
        <div class="qibla-compass"><div class="qibla-needle" style="transform:rotate(${Math.round(qibla)}deg)"></div><b style="position:absolute;top:6px;font-size:.7rem">N</b></div>
        <div class="center small">Direction de la Ka'ba depuis Abidjan : <b>${Math.round(qibla)}° au nord-est</b></div>
        <div class="prayer-grid mt">${Object.entries(times).map(([k,v]) => `<div class="prayer-item"><b>${v}</b><small>${k}</small></div>`).join('')}</div>
        <p class="tiny muted mt">Horaires astronomiques indicatifs (méthode 18°/17°, fuseau UTC+0). Confirme toujours les horaires et la visée avec ta mosquée.</p>
      </div>
      <div class="card inner"><span class="eyebrow">🗣️ Dioula : voix native & cartes</span>
        <p class="small muted">Kuibiert 21 peut enregistrer sa propre prononciation directement depuis cet écran (microphone) pour une écoute authentique et hors ligne.</p>
        <div class="word-grid mt">${words.map(([w,f]) => `<div class="word-card">
          <div class="dioula">${esc(w)}</div><div class="fr">${esc(f)}</div>
          <div class="tiny dim">${DIOULA_PHON[w] ? 'Prononciation : ' + esc(DIOULA_PHON[w]) : ''}</div>
          <div class="btn-row mt"><button class="btn btn-sm" data-act="dioula-play" data-id="${esc(w)}">🔊</button>
            <button class="btn btn-sm btn-turq" data-act="dioula-record" data-id="${esc(w)}">🎙️</button></div>
        </div>`).join('')}</div>
        <button class="btn btn-primary btn-block mt" data-act="dioula-cert">🏅 Générer mon certificat « Niveau Dioula 1 »</button>
      </div>
    </div>`;
  }

  /* ========================================================================
     VUE : BOUTIQUE VIRTUELLE, LIGUES & DÉFI COMMUNES
     ======================================================================== */
  const FRAMES = [
    { id:'classic', name:'Classique', cost:0, icon:'⬜' },
    { id:'gold', name:'Cadre Or', cost:80, icon:'🟨' },
    { id:'turq', name:'Cadre Turquoise', cost:80, icon:'🟩' },
    { id:'champion', name:'Cadre Champion', cost:200, icon:'👑' },
    { id:'elephant', name:'Cadre Éléphant', cost:150, icon:'🐘' }
  ];
  function leagueOf(points) {
    return points >= 8000 ? ['👑 Champion', 5] : points >= 3500 ? ['💎 Platine', 4]
      : points >= 1500 ? ['🥇 Or', 3] : points >= 500 ? ['🥈 Argent', 2] : ['🥉 Bronze', 1];
  }
  function viewBoutique() {
    const s = S.get();
    return `<div class="section">
      <div class="section-head"><h2>🎁 Boutique virtuelle</h2><button class="link" data-nav="profil">← Profil</button></div>
      <div class="card inner card-gold center"><span class="eyebrow">Mes pièces</span><div class="result-score" style="font-size:2.2rem">🪙 ${s.coins}</div>
        <p class="tiny muted">Uniquement des avantages virtuels (cadres, thèmes). Aucun argent réel, aucune pub, aucun paiement.</p></div>
      <div class="grid">${FRAMES.map(f => `<div class="tile ${s.equippedFrame === f.id ? 'selected' : ''}">
        <span class="tile-icon">${f.icon}</span><span class="tile-name">${f.name}</span>
        <span class="tile-meta">${s.frames.includes(f.id) ? 'Possédé' : f.cost + ' pièces'}</span>
        <button class="btn btn-sm ${s.equippedFrame === f.id ? 'btn-turq' : 'btn-primary'}" data-act="${s.frames.includes(f.id) ? 'shop-equip' : 'shop-buy'}" data-id="${f.id}">
          ${s.equippedFrame === f.id ? '✓ Équipé' : s.frames.includes(f.id) ? 'Équiper' : 'Acheter'}</button>
      </div>`).join('')}</div>
    </div>`;
  }
  const COMMUNES = ['Abobo','Adjamé','Anyama','Bingerville','Cocody','Koumassi','Marcory','Plateau','Port-Bouët','Treichville','Yopougon','Bouaké','Yamoussoukro','San-Pédro','Daloa','Korhogo'];
  function viewLigues() {
    const s = S.get(), [name, lvl] = leagueOf(s.points);
    const pts = s.communePoints || {};
    const board = COMMUNES.map(c => ({ c, p: pts[c] || 0 })).sort((a,b) => b.p - a.p);
    return `<div class="section">
      <div class="section-head"><h2>🏅 Ligues & Défis de quartier</h2><button class="link" data-nav="accueil">← Accueil</button></div>
      <div class="card inner card-gold center"><span class="eyebrow">Saison 2026 · Ligue actuelle</span>
        <div class="league-badge mt">${name} · Niveau ${lvl}/5</div>
        <div class="xp-bar"><i style="width:${Math.min(100, (s.points % 1500) / 15)}%"></i></div>
        <p class="small muted mt">${s.points} points · Prochaine ligue à ${lvl === 5 ? '— (sommet)' : [500,1500,3500,8000][lvl-1] + ' pts'}</p>
      </div>
      <div class="card inner">
        <span class="eyebrow">🏘️ Défi des communes & villes</span>
        <p class="small muted">Choisis ta commune : chaque bonne réponse rapporte des points à ton quartier/ville dans ce classement local.</p>
        <div class="field"><label>Ma commune / ville</label><select id="commune-sel">
          <option value="">— Choisir —</option>${COMMUNES.map(c => `<option value="${c}" ${s.commune === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select></div>
        <button class="btn btn-primary btn-block" data-act="commune-save">📌 Valider ma commune & jouer</button>
        <div class="list mt">${board.slice(0, 10).map((r,i) => `<div class="list-row" ${r.c === s.commune ? 'style="border-color:var(--line-gold)"' : ''}>
          <span class="rank ${i<3?'top':''}">${i+1}</span><div class="grow"><b>${r.c}</b></div><b style="color:var(--gold-2)">${r.p} pts</b>
        </div>`).join('')}</div>
        <p class="tiny muted mt">Classement enregistré sur cet appareil. Le classement inter-joueurs sera alimenté par le serveur Kuibiert 21.</p>
      </div>
      <div class="card inner"><span class="eyebrow">🎫 Passeport des badges</span>
        <p class="small muted">${s.badges.length} / ${S.BADGES.length} badges débloqués · ${s.streak} jour(s) de série</p>
        <button class="btn btn-sm btn-turq mt" data-act="go-feat" data-id="boutique">Personnaliser mon avatar →</button>
      </div>
    </div>`;
  }

  /* ========================================================================
     VUE : CONCOURS SCOLAIRES / COMMUNAUTAIRES
     ======================================================================== */
  function viewConcours() {
    const s = S.get(), act = (s.contests || []).find(c => c.active);
    return `<div class="section">
      <div class="section-head"><h2>🏫 Concours scolaires & communautaires</h2><button class="link" data-nav="host">← Animateur</button></div>
      <div class="card inner">
        <span class="eyebrow">Créer un concours</span>
        <div class="field"><label>Nom du concours / établissement</label><input id="ct-name" placeholder="Ex. Concours BEPC · Collège d'Abobo"></div>
        <button class="btn btn-primary btn-block" data-act="contest-create">✨ Créer & activer</button>
      </div>
      ${act ? `<div class="card inner card-gold">
        <div class="between"><div><span class="eyebrow">Concours actif</span><h3 style="margin:4px 0">${esc(act.name)}</h3></div><span class="live-badge">Ouvert</span></div>
        <div class="field"><label>Ajouter un participant (nom · établissement)</label><input id="ct-part" placeholder="Ex. Awa Traoré · Lycée classique d'Abidjan"></div>
        <button class="btn btn-sm btn-turq btn-block" data-act="contest-add">➕ Ajouter</button>
        <p class="small muted mt">Clique sur « Jouer » pour qu'un participant réponde à un quiz de 10 questions ; son score est enregistré automatiquement.</p>
        <div class="list mt">${(act.participants || []).map((p,i) => `<div class="list-row">
          <span class="rank">${i+1}</span><div class="grow"><b>${esc(p.name)}</b><small>${esc(p.group || '')}</small></div>
          <b style="color:var(--gold-2)">${(act.scores || {})[p.name] != null ? (act.scores[p.name] + '/10') : '—'}</b>
          <button class="btn btn-sm btn-primary" data-act="contest-start" data-id="${esc(p.name)}">Jouer</button>
        </div>`).join('')}</div>
        <button class="btn btn-sm btn-block mt" data-act="contest-csv">📄 Exporter les résultats (CSV)</button>
      </div>` : '<div class="card inner muted small">Aucun concours actif.</div>'}
      ${(s.contests || []).filter(c => !c.active).length ? `<div class="card inner"><span class="eyebrow">Concours archivés</span>
        <div class="list mt">${s.contests.filter(c => !c.active).map(c => `<div class="list-row"><div class="grow"><b>${esc(c.name)}</b>
          <small>${(c.participants||[]).length} participant(s)</small></div>
          <button class="btn btn-sm" data-act="contest-start" data-id="__activate__${esc(c.id)}">Réactiver</button></div>`).join('')}</div></div>` : ''}
    </div>`;
  }

  /* ========================================================================
     VUE : KIT ANIMATEUR IMPRIMABLE / PDF
     ======================================================================== */
  function viewKit() {
    const favs = E().allMicro().filter(q => S.isFavorite((q.d + '|' + q.q).slice(0,120)));
    const list = favs.length ? favs : E().allMicro().slice(0, 20);
    return `<div class="section">
      <div class="section-head"><h2>🖨️ Kit animateur (PDF / imprimable)</h2><button class="link" data-nav="micro">← Micro-trottoir</button></div>
      <div class="card inner no-print">
        <p class="small muted">${favs.length ? favs.length + ' questions de ta session du jour (favoris ⭐)' : 'Aucun favori : aperçu des 20 premières questions. Marque des ⭐ pour préparer ta session.'}</p>
        <button class="btn btn-primary btn-block" data-act="kit-print">📄 Imprimer / Enregistrer en PDF</button>
      </div>
      <div class="kit-print" id="kit-print">
        <div style="display:flex;align-items:center;gap:12px;border-bottom:3px solid #008f6a;padding-bottom:8px">
          <img src="assets/logo.webp" alt="" style="width:54px;height:54px;object-fit:contain">
          <div><h2 style="margin:0">Kuibiert Quiz — Fiche Micro-trottoir</h2>
          <small>Inza COULIBALY · Kuibiert 21 · ${new Date().toLocaleDateString('fr-FR')} · ${list.length} questions</small></div>
        </div>
        <div class="kit-script"><b>Script d'introduction :</b> « Bonjour ! Aujourd'hui on joue avec Kuibiert Quiz, questions en rue et bonnes réponses à la clé. Prêt(e) ? Chrono de 10 secondes, c'est parti ! »</div>
        ${list.map((q,i) => `<div class="kit-q"><b>${i+1}. ${esc(q.q)}</b>
          <small>${esc(E().category(q.d).name)} · ${esc(E().gameType(q.t).name)} · ${esc(q.diff)}</small><br>
          <span class="kit-box"></span>✓ Réussi &nbsp;&nbsp; <span class="kit-box"></span>✗ Raté<br>
          <small><b>Réponse :</b> ${esc(q.a)}</small><br>
          <small><b>Explication :</b> ${esc(q.exp || q.tip || 'C’est la bonne réponse.')}</small></div>`).join('')}
      </div>
    </div>`;
  }

  /* ========================================================================
     VUE : ROUE DES RÉCOMPENSES (tirages live, validés par le propriétaire)
     ======================================================================== */
  function viewRoue() {
    const s = S.get(), prizes = (s.wheel && s.wheel.prizes) || [];
    const total = prizes.reduce((a,p) => a + (Number(p.weight)||1), 0) || 1;
    let acc = 0;
    const stops = prizes.map(p => { const from = acc / total * 360; acc += Number(p.weight)||1; return from; });
    const grad = `conic-gradient(${prizes.map((p,i) => `${p.color} ${stops[i]}deg ${((stops[i+1] != null ? stops[i+1] : 360))}deg`).join(',')})`;
    return `<div class="section">
      <div class="section-head"><h2>🎡 Roue des récompenses</h2><button class="link" data-nav="rewards">← Récompenses</button></div>
      <div class="card inner card-gold center">
        <p class="small muted">Tirages pendant les lives de Kuibiert 21. <b>Aucun paiement automatique</b> : les lots sont validés et remis uniquement par Inza COULIBALY.</p>
        <div class="wheel-box"><div class="wheel-pointer">▼</div>
          <div class="wheel" id="wheel-disc" style="background:${grad}"></div>
          <div class="wheel-center">KQ</div></div>
        <div class="wheel-prize" id="wheel-prize">${F.wheelPrize ? '🎉 ' + esc(F.wheelPrize) : 'Tourne la roue !'}</div>
        <button class="btn btn-primary btn-block mt" data-act="wheel-spin">🎲 Lancer le tirage</button>
      </div>
      <div class="card inner">
        <span class="eyebrow">Historique des tirages</span>
        <div class="list mt">${((s.wheel && s.wheel.history) || []).slice(0,15).map(h => `<div class="list-row">
          <span>🎁</span><div class="grow"><b>${esc(h.prize)}</b><small>${new Date(h.date).toLocaleString('fr-FR')}</small></div>
          <span class="tiny muted">${esc(h.winner || 'Live')}</span></div>`).join('') || '<p class="small muted">Aucun tirage enregistré.</p>'}</div>
        <button class="btn btn-sm btn-block mt" data-act="wheel-csv">📄 Exporter l'historique (CSV)</button>
      </div>
    </div>`;
  }
  function spinWheel() {
    const s = S.get(), prizes = (s.wheel && s.wheel.prizes) || [];
    if (!prizes.length) return;
    const total = prizes.reduce((a,p) => a + (Number(p.weight)||1), 0);
    let r = Math.random() * total, chosen = prizes[prizes.length - 1];
    for (const p of prizes) { r -= Number(p.weight)||1; if (r <= 0) { chosen = p; break; } }
    const idx = prizes.indexOf(chosen);
    const totalW = prizes.reduce((a,p) => a + (Number(p.weight)||1), 0);
    let before = 0; for (let i=0;i<idx;i++) before += Number(prizes[i].weight)||1;
    const mid = (before + (Number(chosen.weight)||1)/2) / totalW * 360;
    const target = 360 * 6 + (360 - mid);
    const disc = document.getElementById('wheel-disc');
    if (disc) { disc.style.transition = 'none'; disc.style.transform = 'rotate(0deg)';
      void disc.offsetWidth; disc.style.transition = 'transform 4.2s cubic-bezier(.12,.72,.15,1)';
      disc.style.transform = `rotate(${target}deg)`; }
    A.victory(); FX.burst(120);
    setTimeout(() => {
      F.wheelPrize = chosen.name;
      s.wheel.history.unshift({ prize: chosen.name, date: new Date().toISOString(), winner: s.account.name });
      S.save(); E().render(); KQToast('🎉 Résultat : ' + chosen.name + ' — à valider par le propriétaire');
    }, 4250);
  }

  /* ========================================================================
     VUE : RÉVISION ESPACÉE DES ERREURS
     ======================================================================== */
  function viewRevisions() {
    const due = S.dueReviews(), all = S.allReviews();
    return `<div class="section">
      <div class="section-head"><h2>🧠 Réviser mes erreurs</h2><button class="link" data-nav="accueil">← Accueil</button></div>
      <div class="card inner card-gold center">
        <div class="result-score">${due.length}</div><div class="eyebrow">question(s) à revoir aujourd'hui</div>
        <p class="small muted">Répétition espacée : une question ratée revient à J+1, puis J+3, J+7, J+15 et J+30 si tu la réussis.</p>
        <div class="btn-row mt"><button class="btn btn-primary" data-act="review-start">▶️ Révision du jour</button>
          <button class="btn" data-act="review-all">Toutes mes erreurs (${all.length})</button></div>
      </div>
      <div class="card inner"><span class="eyebrow">Prochaines révisions</span>
        <div class="list mt">${all.slice(0,20).map(r => `<div class="list-row"><span>${r.due <= S.today() ? '🔴' : '🟡'}</span>
          <div class="grow"><b>${esc(String(r.q.q).slice(0,110))}</b><small>${esc(E().domain(r.q.d).name)} · ${r.ok} ✓ / ${r.fail} ✗ · à revoir le ${r.due}</small></div></div>`).join('')
          || '<p class="small muted">Aucune erreur enregistrée : continue comme ça !</p>'}</div>
        ${all.length ? '<button class="btn btn-sm btn-red btn-block mt" data-act="review-clear">Effacer mes révisions</button>' : ''}
      </div>
    </div>`;
  }
  function startReview(onlyDue = true) {
    const list = onlyDue ? S.dueReviews().map(r => r.q) : S.allReviews().map(r => r.q);
    if (!list.length) { KQToast('Aucune question à réviser pour le moment !'); return; }
    E().startQuiz({ domain:'mixte', level:2, count: list.length, mode:'revision', title:'🧠 Révision de mes erreurs' });
    E().setGameQs(shuffle(list).slice(0, 20));
    E().render();
    startExamTimer(E().getGame());
  }

  /* ========================================================================
     VUE : TABLEAU DE BORD PROPRIÉTAIRE & SERVEUR CLOUD
     ======================================================================== */
  function viewDashboard() {
    const s = S.get(), stats = s.stats, qs = Object.values(stats.questionStats || {})
      .sort((a,b) => (b.fail/(b.ok+b.fail)) - (a.fail/(a.ok+a.fail)) || (b.ok+b.fail)-(a.ok+a.fail));
    const days = [...new Set((s.history || []).map(h => h.date.slice(0,10)))].sort();
    const retention = days.length >= 2 ? Math.round(days.filter(d => days.includes(new Date(new Date(d).getTime()-86400000).toISOString().slice(0,10))).length / days.length * 100) : 100;
    const reports = (s.reports || []).filter(r => !r.resolved);
    const percent = x => Math.round(x.fail / Math.max(1, x.ok + x.fail) * 100);
    return `<div class="section">
      <div class="section-head"><h2>📊 Tableau de bord propriétaire</h2><button class="link" data-nav="host">← Espace animateur</button></div>
      <div class="stats-grid">
        <div class="stat"><b>${stats.games}</b><small>Parties</small></div>
        <div class="stat"><b>${stats.totalAnswered}</b><small>Réponses</small></div>
        <div class="stat"><b>${retention}%</b><small>Rétention J+1</small></div>
      </div>
      <div class="card inner"><span class="eyebrow">Questions les plus ratées</span>
        <div class="list mt">${qs.filter(q => q.fail > 0).slice(0,12).map(q => `<div class="list-row">
          <span class="rank top" style="font-size:.7rem">${percent(q)}%</span><div class="grow"><b>${esc(String(q.q).slice(0,110))}</b>
          <small>${esc(E().domain(q.domain).name)} · ${q.ok} ✓ / ${q.fail} ✗</small></div></div>`).join('') || '<p class="small muted">Aucune donnée.</p>'}</div>
      </div>
      <div class="card inner"><span class="eyebrow">⚠️ Signalements des joueurs (${reports.length})</span>
        <div class="list mt">${reports.slice(0,20).map(r => `<div class="report-item">
          <b class="small">${esc(r.q)}</b><div class="tiny muted">${esc(r.reason)} · ${new Date(r.date).toLocaleDateString('fr-FR')} · ${esc(r.kind)}</div>
          <button class="btn btn-sm btn-green mt" data-act="dash-resolve" data-id="${r.id}">✓ Marquer traité</button></div>`).join('') || '<p class="small muted">Aucun signalement en attente.</p>'}</div>
      </div>
      <div class="card inner"><span class="eyebrow">👥 Animateurs invités</span>
        <p class="small muted">PIN distinct du code propriétaire, pour préparer des sessions sans partager ton code secret.</p>
        <div class="field"><label>Nom</label><input id="an-name" placeholder="Prénom de l'animateur"></div>
        <div class="field"><label>PIN (4 chiffres)</label><input id="an-pin" maxlength="4" inputmode="numeric" placeholder="1234"></div>
        <button class="btn btn-sm btn-primary" data-act="animator-add">➕ Ajouter un animateur</button>
        <div class="list mt">${(s.animators || []).map(a => `<div class="list-row"><div class="grow"><b>${esc(a.name)}</b><small>PIN ·••</small></div>
          <button class="btn btn-sm btn-red" data-act="animator-del" data-id="${esc(a.id)}">🗑</button></div>`).join('')}</div>
      </div>
      <div class="btn-row"><button class="btn btn-sm" data-act="dash-csv">📄 Exporter les statistiques (CSV)</button>
        <button class="btn btn-sm btn-turq" data-act="go-feat" data-id="cloud">☁️ Configurer le serveur</button></div>
      ${window.KQEnhance ? KQEnhance.dashboardExtra() : ''}
    </div>`;
  }
  function viewCloud() {
    const c = S.get().cloud || {};
    return `<div class="section">
      <div class="section-head"><h2>☁️ Serveur Kuibiert 21</h2><button class="link" data-nav="dashboard">← Tableau de bord</button></div>
      <div class="card inner card-gold">
        <span class="eyebrow">Synchronisation & multijoueur en ligne</span>
        <p class="small muted">Brancher l'API Kuibiert 21 pour activer : compte téléphone/Google, scores multi-appareils, classement Côte d'Ivoire & monde en direct et duel temps réel.</p>
        <div class="field"><label>URL de base de l'API (ex. https://api.kuibiert21.vercel.app)</label>
          <input id="cloud-url" value="${esc(c.url || '')}" placeholder="https://…"></div>
        <button class="btn btn-primary btn-block" data-act="cloud-save">💾 Enregistrer</button>
        ${location.port === '8001' ? '<button class="btn btn-sm btn-turq btn-block mt" data-act="cloud-auto">⚡ Activer le serveur intégré</button>' : ''}
        <div class="btn-row mt"><button class="btn btn-sm btn-turq" data-act="cloud-test">🔌 Tester /api/health</button>
          <button class="btn btn-sm" data-act="cloud-sync">🔄 Synchroniser mes scores</button></div>
        <p class="tiny muted mt">Dernière synchronisation : ${c.lastSync ? new Date(c.lastSync).toLocaleString('fr-FR') : 'jamais'}.</p>
        <div class="divider"></div>
        <span class="eyebrow">📦 Télécharger un domaine complet hors ligne</span>
        <p class="small muted">Importe un fichier JSON ou CSV d'un domaine pour le jouer sans réseau (avec le bouton ci-dessous). Les questions de la banque sont déjà mises en cache par le Service Worker.</p>
        <label class="btn btn-sm btn-turq" style="cursor:pointer">📂 Charger un fichier de domaine<input id="off-file" type="file" accept=".csv,.json" style="display:none" data-act="import-offline"></label>
        <div class="divider"></div>
        <b class="small">Contrat API attendu</b>
        <ul class="tiny muted" style="padding-left:18px;line-height:1.7">
          <li><code>GET /api/health</code> → <code>{"ok":true}</code></li>
          <li><code>GET /api/leaderboard?period=week&amp;domain=…</code> → <code>{"entries":[{"name","points","country"}]}</code></li>
          <li><code>POST /api/scores</code> → enregistre score, mode, domaine, date</li>
          <li><code>GET /api/auth/google</code>, <code>POST /api/auth/otp/start|verify</code>, <code>GET /api/auth/me</code> → comptes</li>
          <li><code>POST /api/duel/match|answer</code>, <code>GET /api/duel/state</code> → duel temps réel vérifié côté serveur</li>
          <li><code>GET|POST /api/live/state</code>, <code>GET /api/salon</code>, <code>POST /api/salon/score</code> → Live & salon</li>
          <li><code>UPSTASH_REDIS_REST_URL</code> + <code>UPSTASH_REDIS_REST_TOKEN</code> → persistance durable</li>
        </ul>
      </div>
    </div>`;
  }

  /* ========================================================================
     VUE : MODE APPRENDRE (fiches rapides par domaine)
     ======================================================================== */
  const LESSONS = {
    'cote-divoire':'Indépendance : 7 août 1960 · Félix Houphouët-Boigny, premier président · Capitale politique : Yamoussoukro ; capitale économique : Abidjan (« Perle des lagunes », lagune Ébrié) · Devise : franc CFA (XOF) · 1er producteur mondial de cacao · Équipe nationale : « Les Éléphants », 3 titres CAN (1992, 2015, 2024).',
    'islam':'5 piliers : Shahada, Salat, Zakat, Sawm, Hajj · Coran : 114 sourates, Al-Fatiha (7 versets), Al-Baqara (286), Al-Ikhlas (4) · 5 prières par jour · Ramadan = 9e mois lunaire · Sources vérifiées : Coran, Sahih al-Bukhari, Sahih Muslim.',
    'geographie':'6 continents · Plus grand océan : Pacifique · Plus long fleuve : Nil · Plus haut sommet : Everest (8 848,86 m) · Plus haut d’Afrique : Kilimandjaro (5 895 m) · Plus petit État : Cité du Vatican.',
    'sciences':'Eau = H₂O · 8 planètes · Planète rouge = Mars · Plus grande = Jupiter · ADN support de l’information génétique · Vitesse de la lumière ≈ 300 000 km/s · Photosynthèse : CO₂ + eau → sucres + O₂.',
    'mathematiques':'Aire rectangle = L × l · Aire triangle = (base × hauteur)/2 · Somme angles d’un triangle = 180° · Suite de Fibonacci : 1,1,2,3,5,8,13… · Pythagore : a² + b² = c².',
    'histoire':'Indépendance CI : 1960 · Tour Eiffel : 1889 · Pyramides de Gizeh : Égypte antique · Première Guerre mondiale : 1914 · Empire du Mali : Soundiata Keïta (vers 1235), Mansa Moussa (XIVe).',
    'football':'11 joueurs · But : 7,32 m × 2,44 m · Les Éléphants : CAN 1992, 2015, 2023 (2024) · Drogba (finale 2015), Emerse Faé (sacre 2024) · Coupe du monde 2022 : Argentine.',
    'francais':'« Chevaux » (pluriel de cheval) · « Il habite » (un seul t) · Comparaison = avec « comme / tel » · Plus-que-parfait = action antérieure dans le passé · « Dont » = pronom relatif.'
  };
  function viewApprendre() {
    return `<div class="section">
      <div class="section-head"><h2>📖 Mode Apprendre</h2><button class="link" data-nav="accueil">← Accueil</button></div>
      <p class="small muted">Une fiche « À retenir » avant de jouer, sans chronomètre, avec explications détaillées après chaque réponse.</p>
      <div class="grid">${E().allQuiz().reduce((a,q) => a.includes(q.d) ? a : a.concat(q.d), [])
        .filter(d => LESSONS[d]).map(d => `<div class="tile special">
          <span class="tile-icon">${E().domain(d).icon}</span><span class="tile-name">${esc(E().domain(d).name)}</span>
          <div class="tiny muted" style="margin:4px 0">${esc(LESSONS[d].slice(0, 90))}…</div>
          <button class="btn btn-sm btn-turq" data-act="learn-quiz" data-id="${d}">📖 Fiche & quiz</button>
        </div>`).join('')}</div>
    </div>`;
  }

  /* ========================================================================
     ACTIONS
     ======================================================================== */
  async function action(act, id, el, e) {
    const s = S.get();
    switch (act) {
      case 'go-feat': E().go(id); break;
      case 'install-app': {
        if (F.installEvt) { F.installEvt.prompt(); F.installEvt = null; }
        else KQToast('Sur Android : menu ⋮ → « Installer l’application ». Sur iPhone : Partager → « Sur l’écran d’accueil ».');
        break;
      }
      case 'report-question': {
        const q = E().getGame() && E().getGame().qs && E().getGame().qs[E().getGame().idx];
        const txt = id || (q ? q.q : 'Question');
        S.addReport(id && id.includes('|') ? 'micro' : 'quiz', txt, 'Erreur signalée par un joueur');
        KQToast('⚠️ Signalement transmis à l’animateur'); break;
      }
      case 'home-review': E().go('revisions'); break;

      /* COMPTE CLOUD & DUEL EN LIGNE */
      case 'auth-google': {
        const base = (s.cloud && s.cloud.url || '').replace(/\/+$/, '');
        if (!base) { KQToast('Configure d’abord le serveur dans ☁️ Serveur'); break; }
        location.href = base + '/api?p=auth&a=google'; break;
      }
      case 'auth-otp-start': {
        const phone = (document.getElementById('otp-phone').value || '').trim();
        const r = await apiPost('/api/auth?a=otp-start', { phone });
        if (!r || !r.ok) { KQToast((r && r.error) || 'Envoi SMS indisponible : utilise la connexion Google'); break; }
        F.otp = { step: 1, phone };
        E().render(); KQToast('📱 Code envoyé au ' + phone); break;
      }
      case 'auth-otp-verify': {
        const code = (document.getElementById('otp-code').value || '').trim();
        const r = await apiPost('/api/auth?a=otp-verify', { phone: F.otp.phone, code, name: s.account.name });
        if (!r || !r.ok) { KQToast((r && r.error) || 'Vérification impossible'); break; }
        s.cloud.session = r.token; s.cloud.user = r.user;
        s.account.name = r.user.name; s.account.phone = r.user.phone || s.account.phone;
        S.save(); F.otp = { step:0, phone:'' };
        E().render(); KQToast('✅ Connecté : ' + r.user.name); break;
      }
      case 'auth-logout': {
        s.cloud.session = ''; s.cloud.user = null; S.save(); F.otp = { step:0, phone:'' };
        E().render(); KQToast('Déconnecté'); break;
      }
      case 'duel-find': {
        const dom = document.getElementById('duel-dom').value;
        const lvl = Number(document.getElementById('duel-lvl').value) || 2;
        if (!s.cloud || !s.cloud.enabled) { KQToast('Active d’abord le serveur Kuibiert 21 dans ☁️ Serveur'); break; }
        F.duel.searching = true; F.duel.uid = s.cloud.user ? s.cloud.user.uid : 'g_' + Math.random().toString(36).slice(2, 12);
        E().render();
        const r = await apiPost('/api/duel/match', { uid: F.duel.uid, name: s.account.name, domain: dom, level: lvl, token: s.cloud.session });
        if (!r) { F.duel.searching = false; E().render(); KQToast('Serveur duel injoignable'); break; }
        if (r.waiting) {
          KQToast('🔎 En attente d’un adversaire… (' + r.queueSize + ' dans la file)');
          setTimeout(async () => {
            const r2 = await apiPost('/api/duel/match', { uid: F.duel.uid, name: s.account.name, domain: dom, level: lvl, token: s.cloud.session });
            if (r2 && !r2.waiting) startOnlineDuel(r2, s);
            else { F.duel.searching = false; E().render(); KQToast('Personne pour le moment : réessaie dans un instant !'); }
          }, 6000);
        } else startOnlineDuel(r, s);
        break;
      }
      case 'duel-answer': {
        const d = F.duel, i = Number(id);
        if (d.answers[d.idx] != null) break;
        const r = await apiPost('/api/duel/answer', { duelId: d.id, uid: d.uid, idx: d.idx, choice: i, token: s.cloud.session });
        if (!r || r.error) { KQToast((r && r.error) || 'Réponse non envoyée'); break; }
        const ok = i === r.correct;
        ok ? A.correct() : A.wrong();
        d.answers[d.idx] = { choice: i, ok };
        d.scores = r.state.scores; d.finished = r.state.finished;
        E().render(); break;
      }
      case 'duel-reset': {
        if (F.duelTicker) { clearInterval(F.duelTicker); F.duelTicker = null; }
        F.duel = { id:'', seat:-1, uid:'', qs:[], idx:0, scores:[0,0], opponent:'', answers:{}, finished:false, searching:false };
        E().render(); break;
      }
      case 'score-scope': G_SCOPE = id; E().render(); break;

      /* LIVE */
      case 'live-new': newLiveSession(); break;
      case 'live16-format': {
        const wide = id ? id === '16:9' : !isWideLive();
        if (F.live.recording) { KQToast('⏹ Arrête d’abord l’enregistrement en cours.'); break; }
        F.live.format = wide ? '16:9' : '9:16';
        E().go(wide ? 'live16' : 'live'); break;
      }
      case 'live-open-screen': {
        if (!F.live.code) newLiveSession();
        const fmt = isWideLive() ? '&format=16%3A9' : '';
        const url = location.href.split('?')[0] + '?live=' + encodeURIComponent(F.live.code) + fmt;
        window.open(url, '_blank'); KQToast('🖥️ Écran ' + (isWideLive() ? '16:9' : '9:16') + ' ouvert : pose-le face à la caméra'); break;
      }
      case 'live-qr': {
        if (!F.live.code) newLiveSession();
        const fmt = isWideLive() ? '&format=16%3A9' : '';
        const url = location.origin + '/?live=' + F.live.code + fmt;
        shareCard('📺 Live Kuibiert Quiz', 'Session ' + F.live.code, 'Scanne pour rejoindre l’écran Live de Kuibiert 21 !' + ' — ' + url);
        break;
      }
      case 'live-video-replay': {
        const v = document.getElementById('live-video-play');
        if (v) { v.currentTime = 0; v.play().catch(() => {}); }
        break;
      }
      case 'live-video-download': {
        if (id) { const a = document.createElement('a'); a.href = id; a.download = 'kuibiert-live-' + Date.now() + '.webm'; a.click(); }
        break;
      }
      case 'live-cat': F.live.cat = id; F.live.list = shuffle(liveList()); F.live.idx = 0; F.live.revealed = false; F.live.result = ''; syncLive(); E().render(); break;
      case 'live-reveal': liveReveal(); break;
      case 'live-ok': liveStamp('ok'); break;
      case 'live-bad': liveStamp('bad'); break;
      case 'live-next': liveNext(1); break;
      case 'live-prev': liveNext(-1); break;
      case 'live-random': F.live.list = shuffle(liveList()); liveNext(0); break;
      case 'live-clean': F.live.clean = !F.live.clean; syncLive(); E().render(); break;
      case 'live-chroma': F.live.chroma = !F.live.chroma; s.settings.chroma = F.live.chroma; S.save(); syncLive(); E().render(); break;
      case 'live-tip': F.live.tip = !F.live.tip; syncLive(); E().render(); break;
      case 'live-full': {
        const st = document.getElementById('live-stage');
        if (st) { if (document.fullscreenElement) document.exitFullscreen().catch(()=>{}); else st.requestFullscreen && st.requestFullscreen().catch(()=>{}); }
        break;
      }
      case 'live-timer': {
        if (id) { F.live.seconds = Number(id); s.settings.liveTimer = F.live.seconds; S.save(); }
        else F.live.seconds = F.live.seconds === 10 ? 15 : F.live.seconds === 15 ? 20 : F.live.seconds === 20 ? 30 : 10;
        syncLive(); E().render(); break;
      }
      case 'live-record': toggleLiveRecord(); break;
      case 'live-share': KQToast('Partage le code ' + F.live.code + ' ou le QR affiché.'); break;

      /* SALON */
      case 'salon-create': {
        F.salon.code = String(Math.floor(100000 + Math.random() * 900000));
        F.salon.role = 'host'; F.salon.scores = {};
        s.salon = { code: F.salon.code, host: true, scores: {} }; S.save();
        connectSalon(F.salon.code); E().render(); KQToast('🟢 Salon ' + F.salon.code + ' créé'); break;
      }
      case 'salon-join': {
        const code = (document.getElementById('salon-input').value || '').trim();
        const name = (document.getElementById('salon-name').value || 'Joueur').trim().slice(0,24);
        if (!/^\d{6}$/.test(code)) { KQToast('Entre un code à 6 chiffres.'); break; }
        F.salon.code = code; F.salon.role = 'guest'; F.salon.name = name; F.salon.idx = 0; F.salon.score = 0; F.salon.correct = 0;
        F.salon.qs = shuffle(E().allQuiz().filter(q => q.l <= 4)).slice(0, 8);
        connectSalon(code);
        F.bcSalon.postMessage({ t:'score', name, score:0, correct:0, total:F.salon.qs.length });
        E().render(); KQToast('✅ Tu as rejoint le salon ' + code); break;
      }
      case 'salon-answer': {
        const q = F.salon.qs[F.salon.idx], i = Number(id);
        const btns = document.querySelectorAll('[data-act="salon-answer"]');
        btns.forEach((b,k) => { b.disabled = true; if (k === q.c) { b.classList.add('correct'); b.querySelector('.mark').innerHTML = window.KQIcons ? window.KQIcons.svg('check') : '✓'; } else if (k === i) { b.classList.add('wrong'); b.querySelector('.mark').innerHTML = window.KQIcons ? window.KQIcons.svg('cross') : '✗'; } });
        if (i === q.c) { F.salon.correct++; F.salon.score += 10; A.correct(); FX.burst(30); } else A.wrong();
        F.bcSalon.postMessage({ t:'score', name: F.salon.name, score: F.salon.score, correct: F.salon.correct, total: F.salon.qs.length });
        S.cloudPost('/api/salon/score', { code: F.salon.code, name: F.salon.name, score: F.salon.score, correct: F.salon.correct, total: F.salon.qs.length }).catch(() => {});
        setTimeout(() => { F.salon.idx++; if (F.salon.idx >= F.salon.qs.length) { KQToast('🏁 Salon terminé : ' + F.salon.correct + '/' + F.salon.qs.length + ' !'); F.salon.qs = []; } E().render(); }, 900);
        break;
      }
      case 'salon-share': shareCard('🟢 Salon Live Kuibiert Quiz', 'Code : ' + F.salon.code, 'Rejoins le salon et joue en même temps que tout le monde !'); break;
      case 'salon-reset': F.salon = { code:'', role:'', name:'', idx:0, score:0, correct:0, scores:{}, qs:[] }; E().render(); break;

      /* PARCOURS / DIOULA */
      case 'course-quiz': {
        const subs = ISLAM_LESSONS.map(x => x[0]);
        const qs = E().allQuiz().filter(q => q.d === 'islam' && q.sub === id);
        if (!qs.length) { KQToast('Aucune question dans ce sous-domaine.'); break; }
        s.course = s.course || {}; s.course[id] = (s.course[id] || 0) + 1; S.save();
        E().startQuiz({ domain:'islam', level:2, count: Math.min(8, qs.length), mode:'classique', title:'☪️ ' + id });
        E().setGameQs(shuffle(qs).slice(0, 8)); E().render();
        break;
      }
      case 'learn-read': {
        const item = ISLAM_LESSONS.find(x => x[0] === id);
        if (item) A.speak(item[1], s.settings.speechRate);
        break;
      }
      case 'dioula-play': {
        const url = s.audioNotes && s.audioNotes[id];
        if (url) { const a = new Audio(url); a.play().catch(()=>{}); }
        else A.speak(id + (DIOULA_PHON[id] ? ', prononciation : ' + DIOULA_PHON[id] : ''), 0.85);
        break;
      }
      case 'dioula-record': {
        if (F.dioRec && F.dioRec.word === id) {
          F.dioRec.rec.stop(); F.dioRec.stream.getTracks().forEach(t => t.stop());
          F.dioRec = null; return;
        }
        if (F.dioRec) { F.dioRec.rec.stop(); F.dioRec.stream.getTracks().forEach(t => t.stop()); F.dioRec = null; }
        if (!navigator.mediaDevices || !window.MediaRecorder) { KQToast('Microphone indisponible sur ce navigateur.'); break; }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio:true });
          const rec = new MediaRecorder(stream), chunks = [];
          rec.ondataavailable = ev => chunks.push(ev.data);
          rec.onstop = () => {
            const reader = new FileReader();
            reader.onload = () => { s.audioNotes = s.audioNotes || {}; s.audioNotes[id] = reader.result; S.save();
              KQToast('🎙️ Prononciation native enregistrée pour « ' + id + ' »'); E().render(); };
            reader.readAsDataURL(new Blob(chunks, { type: 'audio/webm' }));
          };
          rec.start(); F.dioRec = { word:id, rec, stream };
          KQToast('🎙️ Parle maintenant… ré-appuie sur 🎙️ pour arrêter');
          E().render();
        } catch (_) { KQToast('Accès au microphone refusé.'); }
        break;
      }
      case 'dioula-cert': {
        const w = shuffle(DIOULA).slice(0, 5);
        shareCard('🗣️ Niveau Dioula 1', 'Kuibiert Quiz', 'Je apprends le dioula avec Kuibiert 21 : ' + w.map(x => x[0]).join(', ') + ' !');
        break;
      }

      /* BOUTIQUE / LIGUES */
      case 'shop-buy': {
        const item = FRAMES.find(f => f.id === id); if (!item) break;
        if (s.coins < item.cost) { A.wrong(); KQToast('Pas assez de pièces : joue pour en gagner !'); break; }
        s.coins -= item.cost; s.frames.push(id); s.equippedFrame = id; S.save();
        A.unlock(); FX.burst(60); KQToast('🎉 ' + item.name + ' débloqué et équipé !'); E().render(); break;
      }
      case 'shop-equip': s.equippedFrame = id; S.save(); E().render(); break;
      case 'commune-save': {
        const val = document.getElementById('commune-sel').value;
        if (!val) { KQToast('Choisis ta commune.'); break; }
        s.commune = val; s.communePoints = s.communePoints || {}; S.save();
        KQToast('📌 ' + val + ' sélectionnée : tes réponses comptent pour ta commune !');
        E().startQuiz({ domain:'mixte', level:2, count:10, mode:'classique', title:'🏘️ Défi ' + val });
        break;
      }
      case 'commune-challenge': E().startQuiz({ domain:'cote-divoire', level:2, count:10, mode:'classique', title:'🇨🇮 Spécial communes' }); break;

      /* CONCOURS */
      case 'contest-create': {
        const name = (document.getElementById('ct-name').value || '').trim();
        if (!name) { KQToast('Donne un nom au concours.'); break; }
        s.contests.unshift({ id:'ct_'+Date.now().toString(36), name, active:true, participants:[], scores:{} });
        S.save(); KQToast('🏫 Concours créé'); E().render(); break;
      }
      case 'contest-add': {
        const act = (s.contests || []).find(c => c.active);
        const raw = (document.getElementById('ct-part').value || '').trim();
        if (!act || !raw) break;
        const [n, g] = raw.split('·').map(x => x.trim());
        act.participants.push({ name: n || raw, group: g || '' });
        S.save(); E().render(); break;
      }
      case 'contest-start': {
        if (String(id).startsWith('__activate__')) {
          const cid = id.replace('__activate__', '');
          s.contests.forEach(c => { c.active = c.id === cid; }); S.save(); E().render(); break;
        }
        E().startQuiz({ domain:'examens', level:3, count:10, mode:'examen', title:'🏫 Concours · ' + id, contestName: id });
        startExamTimer(E().getGame());
        break;
      }
      case 'contest-csv': {
        const act = (s.contests || []).find(c => c.active); if (!act) break;
        const csv = 'Participant;Etablissement;Score (/10)\n' + (act.participants || []).map(p =>
          [p.name, p.group || '', (act.scores || {})[p.name] ?? ''].join(';')).join('\n');
        downloadText('kuibiert-concours.csv', csv); break;
      }

      /* KIT */
      case 'kit-print': E().printSheet(); break;
      case 'kit-cat': E().go('kit'); break;

      /* ROUE */
      case 'wheel-spin': spinWheel(); break;
      case 'wheel-csv': {
        const csv = 'Date;Lot;Gagnant;Statut\n' + ((s.wheel && s.wheel.history) || []).map(h =>
          [h.date, h.prize, h.winner || '', 'À valider par Inza COULIBALY'].join(';')).join('\n');
        downloadText('kuibiert-tirages.csv', csv); break;
      }

      /* RÉVISIONS */
      case 'review-start': startReview(true); break;
      case 'review-all': startReview(false); break;
      case 'review-clear': s.reviews = {}; S.save(); E().render(); KQToast('Révisions effacées'); break;

      /* DASHBOARD / CLOUD */
      case 'dash-resolve': S.resolveReport(id); E().render(); break;
      case 'dash-csv': {
        const csv = 'Question;Domaine;Bonnes;Erreurs;Taux echec\n' +
          Object.values(s.stats.questionStats || {}).map(q => `"${String(q.q).replace(/"/g,'""')}";${q.domain};${q.ok};${q.fail};${Math.round(q.fail/Math.max(1,q.ok+q.fail)*100)}%`).join('\n');
        downloadText('kuibiert-statistiques.csv', csv); break;
      }
      case 'animator-add': {
        const n = (document.getElementById('an-name').value || '').trim(), p = (document.getElementById('an-pin').value || '').trim();
        if (!n || !/^\d{4}$/.test(p)) { KQToast('Nom + PIN à 4 chiffres requis.'); break; }
        s.animators.push({ id:'an_'+Date.now().toString(36), name:n, pin:p }); S.save(); E().render(); break;
      }
      case 'animator-del': s.animators = s.animators.filter(a => a.id !== id); S.save(); E().render(); break;
      case 'host-import': {
        const txt = (document.getElementById('imp-csv').value || '').trim();
        if (!txt) { KQToast('Colle des lignes CSV à importer.'); break; }
        const res = importBatch(txt, s);
        KQToast('✅ ' + res.quiz + ' quiz + ' + res.micro + ' micro importée(s) · ' + res.errors + ' erreur(s)');
        E().render(); break;
      }
      case 'host-import-file': {
        const f = document.getElementById('imp-file').files && document.getElementById('imp-file').files[0];
        if (!f) { KQToast('Choisis un fichier .csv ou .json'); break; }
        const reader = new FileReader();
        reader.onload = () => {
          if (f.name.toLowerCase().endsWith('.json')) {
            try {
              const obj = JSON.parse(reader.result);
              const arr = Array.isArray(obj) ? obj : (obj.questions || []);
              let n = 0;
              arr.forEach(q => { if (q && q.q && q.a && q.d) {
                S.addCustom(q.t ? 'micro' : 'quiz', Object.assign({ verified:false }, q)); n++;
              }});
              KQToast('✅ ' + n + ' question(s) importée(s) depuis JSON'); E().render();
            } catch (_) { KQToast('❌ JSON invalide'); }
          } else {
            document.getElementById('imp-csv').value = reader.result;
            const res = importBatch(reader.result, s);
            KQToast('✅ ' + res.quiz + ' quiz + ' + res.micro + ' micro importée(s) · ' + res.errors + ' erreur(s)');
            E().render();
          }
        };
        reader.readAsText(f); break;
      }
      case 'import-offline': {
        const f = document.getElementById('off-file').files && document.getElementById('off-file').files[0];
        if (!f) { KQToast('Choisis un fichier .csv ou .json'); break; }
        const reader = new FileReader();
        reader.onload = () => {
          if (f.name.toLowerCase().endsWith('.json')) {
            try { const arr = JSON.parse(reader.result); const list = Array.isArray(arr) ? arr : (arr.questions || []);
              let n = 0; list.forEach(q => { if (q && q.q) { S.addCustom(q.a ? 'quiz' : 'micro', Object.assign({ verified:false }, q)); n++; } });
              KQToast('📥 ' + n + ' question(s) chargée(s) hors ligne'); E().render();
            } catch (_) { KQToast('❌ JSON invalide'); }
          } else {
            const s2 = S.get(); const res = importBatch(reader.result, s2);
            KQToast('📥 ' + (res.quiz + res.micro) + ' question(s) chargée(s) hors ligne'); E().render();
          }
        };
        reader.readAsText(f); break;
      }
      case 'cloud-auto': {
        const url = location.origin;
        s.cloud = s.cloud || {}; s.cloud.url = url; s.cloud.enabled = true; S.save();
        KQToast('✅ Serveur Kuibiert 21 local activé'); E().render(); break;
      }
      case 'cloud-save': {
        s.cloud = s.cloud || {}; s.cloud.url = (document.getElementById('cloud-url').value || '').trim();
        s.cloud.enabled = !!s.cloud.url; S.save(); KQToast(s.cloud.enabled ? '☁️ Serveur configuré' : 'Configuration effacée'); E().render(); break;
      }
      case 'cloud-test': {
        const res = await S.cloudGet('/api/health');
        KQToast(res && res.ok ? '✅ Serveur Kuibiert 21 joignable !' : '❌ Serveur non joignable (vérifie URL / CORS)');
        break;
      }
      case 'cloud-sync': {
        const res = await S.cloudPost('/api/scores', { name: s.account.name, points: s.points,
          correct: s.stats.totalCorrect, total: s.stats.totalAnswered, date: new Date().toISOString() });
        KQToast(res ? '✅ Scores synchronisés' : 'Mode local actif : aucun serveur configuré'); break;
      }

      /* APPRENDRE / EXAMEN */
      case 'learn-quiz': {
        const text = LESSONS[id];
        if (text) A.speak(text, s.settings.speechRate);
        E().startQuiz({ domain:id, level:2, count:8, mode:'classique', title:'📖 Apprendre · ' + E().domain(id).name });
        break;
      }
      case 'exam-mark': {
        const g = E().getGame(); if (!g) break;
        g.marks = g.marks || [];
        const i = id === 'cur' ? g.idx : Number(id);
        if (id === 'cur') { g.marks[g.idx] = !g.marks[g.idx]; E().render(); }
        else { g.idx = i; g.answered = !!g.choices[i]; E().render(); if (!g.answered && s.settings.timer && g.cfg.mode !== 'examen') {} }
        break;
      }
      case 'exam-finish': E().finishGame(); break;
      case 'revision-sheet': {
        const g = E().getGame(); if (!g) break;
        const html = `<div class="kit-print"><h2>📄 Fiche de révision — Kuibiert Quiz</h2>
          <p>Inza COULIBALY · Kuibiert 21 · ${new Date().toLocaleDateString('fr-FR')} · Score ${g.correct}/${g.total}</p>
          ${g.qs.map((q,i) => `<div class="kit-q"><b>${i+1}. ${esc(q.q)}</b>
            <div style="color:#0a7a4b"><b>✓ ${esc(q.a[q.c])}</b></div>
            ${g.choices[i] != null && g.choices[i] !== q.c ? `<div style="color:#c62828">✗ Ta réponse : ${esc(q.a[g.choices[i]])}</div>` : ''}
            <small>${esc(q.e)}${q.src ? ' · Source : ' + esc(q.src) : ''}</small></div>`).join('')}
        </div>`;
        E().modal('📄 Ma fiche de révision', html + '<button class="btn btn-primary btn-block mt no-print" onclick="window.KQApp.printSheet()">🖨️ Imprimer / PDF</button>');
        break;
      }
    }
  }


  /* ========================================================================
     VUE : COMPTE CLOUD (Google / Téléphone OTP) & DUEL EN LIGNE
     ======================================================================== */
  function viewCompte() {
    const c = S.get().cloud || {}, u = c.user;
    return `<div class="section">
      <div class="section-head"><h2>☁️ Mon compte Kuibiert 21</h2><button class="link" data-nav="profil">← Profil</button></div>
      <div class="card inner card-gold center">
        <div style="font-size:2.3rem">${u ? (u.provider === 'google' ? '🌐' : '📱') : '👤'}</div>
        <h3 style="margin:6px 0">${u ? esc(u.name) : 'Profil local'}</h3>
        <p class="small muted">${u ? esc(u.email || u.phone || '') + ' · ' + (u.provider === 'google' ? 'Google' : 'Téléphone') + ' · ' + esc(u.country || 'CI')
          : 'Connecte-toi pour synchroniser ta progression et apparaître dans le classement public.'}</p>
        ${u ? `<button class="btn btn-sm btn-block" data-act="auth-logout">Se déconnecter</button>` : ''}
      </div>
      <div class="card inner">
        <span class="eyebrow">🌐 Connexion avec Google</span>
        <p class="small muted mt">Un clic, sans mot de passe. Nécessite les clés OAuth Google configurées sur le serveur Kuibiert 21.</p>
        <button class="btn btn-primary btn-block mt" data-act="auth-google">Continuer avec Google →</button>
      </div>
      <div class="card inner">
        <span class="eyebrow">📱 Connexion par numéro de téléphone</span>
        <p class="small muted mt">Code à 6 chiffres valable 5 minutes, envoyé par SMS. Disponible dès la configuration d’un fournisseur SMS sur le serveur ; sans SMS, utilise la connexion Google.</p>
        ${F.otp.step === 0 ? `<div class="field"><label>Numéro (+225 pour la Côte d'Ivoire)</label>
          <input id="otp-phone" inputmode="tel" placeholder="+225 07 00 00 00 00"></div>
          <button class="btn btn-turq btn-block" data-act="auth-otp-start">Recevoir le code</button>`
        : `<div class="field"><label>Code reçu au ${esc(F.otp.phone)}</label><input id="otp-code" maxlength="6" inputmode="numeric" placeholder="123456"></div>
          <div class="btn-row"><button class="btn btn-primary" data-act="auth-otp-verify">✓ Valider</button>
          <button class="btn btn-sm" data-act="auth-logout">Annuler</button></div>`}
      </div>
      <div class="card inner">
        <span class="eyebrow">🔗 Serveur actif</span>
        <p class="small muted mt">${esc(c.url || 'Aucun serveur configuré')} · ${c.enabled ? 'Synchronisation active' : 'Mode local'}</p>
        <button class="btn btn-sm btn-block mt" data-act="go-feat" data-id="cloud">Paramètres du serveur →</button>
      </div>
    </div>`;
  }
  function viewDuelOnline() {
    const d = F.duel || {};
    if (d && d.id) {
      const q = d.qs[d.idx], myScore = d.scores[d.seat], oppScore = d.scores[1 - d.seat];
      return `<div class="section">
        <div class="section-head"><h2>⚔️ Duel en ligne</h2><button class="link" data-act="duel-reset">Quitter</button></div>
        <div class="card inner card-gold">
          <div class="between"><span class="eyebrow">Contre ${esc(d.opponent)}</span><span class="pill">${d.idx + 1}/${d.qs.length}</span></div>
          <div class="result-grid mt"><div class="stat"><b>${myScore}</b><small>Toi</small></div>
            <div class="stat"><b>${oppScore}</b><small>${esc(d.opponent)}</small></div></div>
          ${d.finished ? `<div class="center mt"><h3>${myScore > oppScore ? '🏆 Tu as gagné !' : myScore < oppScore ? '💪 Adversaire vainqueur' : '🤝 Match nul !'}</h3>
            <button class="btn btn-primary btn-block mt" data-act="duel-reset">⚔️ Nouveau duel</button></div>`
          : q ? `<div class="question-text mt">${esc(q.q)}</div>
            <div class="answers mt">${q.a.map((a,i) => `<button class="answer" data-act="duel-answer" data-id="${i}"
              ${d.answers[d.idx] ? 'disabled' : ''}><span class="letter">${'ABCD'[i]}</span><span>${esc(a)}</span></button>`).join('')}</div>
            <p class="tiny muted mt center">En attente de la réponse de ton adversaire…</p>` : ''}
        </div>
      </div>`;
    }
    return `<div class="section">
      <div class="section-head"><h2>⚔️ Duel en ligne · adversaires réels</h2><button class="link" data-nav="scores">← Scores</button></div>
      <div class="card inner card-gold">
        <span class="eyebrow">Matchmaking instantané</span>
        <p class="small muted mt">Un autre joueur de Kuibiert 21 est mis en relation avec toi. Mêmes questions, même ordre, score en direct et vérification côté serveur.</p>
        <div class="field"><label>Domaine</label><select id="duel-dom">
          <option value="mixte">🌈 Tous les domaines</option>${E().allQuiz().reduce((a,q) => a.includes(q.d)?a:a.concat(q.d),[])
            .map(d => `<option value="${esc(d)}">${esc(E().domain(d).icon + ' ' + E().domain(d).name)}</option>`).join('')}
        </select></div>
        <div class="field"><label>Niveau</label><select id="duel-lvl">${[1,2,3,4,5,6].map((n,i) => `<option value="${n}" ${n===2?'selected':''}>${n} · ${E().LEVELS[i]}</option>`).join('')}</select></div>
        <button class="btn btn-primary btn-block" data-act="duel-find">${d.searching ? '🔎 Recherche en cours…' : '🔎 Trouver un adversaire'}</button>
      </div>
      <div class="card inner"><span class="eyebrow">🏅 Classement public · Côte d'Ivoire & Monde</span>
        <div class="chips mt">${[['world','🌍 Monde'],['ci','🇨🇮 Côte d’Ivoire']].map(([v,l]) =>
          `<button class="chip ${G_SCOPE === v ? 'active' : ''}" data-act="score-scope" data-id="${v}">${l}</button>`).join('')}</div>
        <div id="cloud-board" class="list mt"><div class="small muted">Chargement…</div></div>
      </div>
    </div>`;
  }

  /* Import par lots CSV (séparateur ;) : quiz ou micro selon les colonnes */
  function importBatch(txt, s) {
    const lines = txt.split(/\r?\n/).filter(l => l.trim());
    let quiz = 0, micro = 0, errors = 0;
    lines.forEach(line => {
      const c = line.split(';').map(x => x.trim());
      if (c.length >= 9 && c[0] !== 'domaine') {
        // domaine;niveau;question;A;B;C;D;bonne(0..3);explication;source(optional)
        if (c[0] && c[2] && c[3] && c[4] && c[5] && c[6] && /^[0-3]$/.test(c[7])) {
          S.addCustom('quiz', { d:c[0], l:Math.max(1,Math.min(6,Number(c[1])||1)), q:c[2],
            a:[c[3],c[4],c[5],c[6]], c:Number(c[7]), e:c[8] || 'Question importée par l’animateur.',
            src:c[9] || 'Kuibiert 21', tag:'À vérifier', sub:'', verified:false });
          quiz++; return;
        }
      }
      if (c.length >= 5 && c[0] !== 'categorie') {
        // categorie;type;difficulte;question;reponse;astuce
        if (c[0] && c[3] && c[4]) {
          S.addCustom('micro', { d:c[0], t:c[1] || 'classique', diff:c[2] || 'moyen', q:c[3], a:c[4],
            tip:c[5] || 'Question importée par l’animateur.', verified:false });
          micro++; return;
        }
      }
      errors++;
    });
    return { quiz, micro, errors };
  }

  let G_SCOPE = 'world';
  function startOnlineDuel(r, s) {
    Object.assign(F.duel, { id: r.duelId, seat: r.seat, uid: s.cloud.user ? s.cloud.user.uid : F.duel.uid,
      qs: r.qs, idx: 0, scores: [0, 0], opponent: r.opponent, answers: {}, finished: false, searching: false });
    A.flip(); KQToast('⚔️ Adversaire trouvé : ' + r.opponent);
    if (F.duelTicker) clearInterval(F.duelTicker);
    F.duelTicker = setInterval(async () => {
      const d = F.duel; if (!d.id) { clearInterval(F.duelTicker); return; }
      const base = (s.cloud.url || '').replace(/\/+$/, '');
      try {
        const res = await fetch(base + '/api?p=duel/state&duelId=' + encodeURIComponent(d.id) + '&uid=' + encodeURIComponent(d.uid)
          + (s.cloud.session ? '&token=' + encodeURIComponent(s.cloud.session) : ''));
        const st = await res.json();
        if (!st || st.error) return;
        d.scores = st.scores; d.opponents = st.opponents; d.finished = st.finished;
        while (d.idx < d.qs.length && d.answers[d.idx] != null) d.idx++;
        if (d.finished && !d.celebrated) { d.celebrated = true;
          d.scores[d.seat] > d.scores[1 - d.seat] ? A.victory() : A.flip(); FX.burst(100); }
        E().render();
      } catch (_) {}
    }, 1800);
    E().render();
  }

  async function loadCloudBoard() {
    const period = (window.KQApp && KQApp.getPeriod) ? KQApp.getPeriod() : 'week';
    const box = document.getElementById('cloud-board'); if (!box) return;
    const mode = window.KQEnhance ? window.KQEnhance.loadBoardParams() : '';
    const r = await S.cloudGet('/api/leaderboard?period=' + encodeURIComponent(period) + '&scope=' + encodeURIComponent(G_SCOPE) + mode);
    const el = document.getElementById('cloud-board'); if (!el) return;
    if (!r || !r.entries || !r.entries.length) {
      el.innerHTML = '<div class="small muted">Aucun score enregistré sur le serveur pour le moment. Termine une partie pour apparaître ici !</div>';
      return;
    }
    const me = (S.get().account.name || '').toLowerCase();
    el.innerHTML = r.entries.map((x, i) => `<div class="list-row" ${String(x.name).toLowerCase() === me ? 'style="border-color:var(--line-gold);background:rgba(229,181,61,.12)"' : ''}>
      <span class="rank ${i<3?'top':''}">${i+1}</span><div class="grow"><b>${esc(x.name)}</b><small>${esc(x.country || 'CI')} · serveur Kuibiert 21</small></div>
      <b style="color:var(--gold-2)">${Number(x.points||0).toLocaleString('fr-FR')} pts</b></div>`).join('');
  }

  /* Partage & utilitaires */
  function shareCard(title, big, sub) {
    FX.shareCanvas({ title, big, sub }).then(url => {
      E().modal('📤 Partager', `<img src="${url}" style="width:100%;max-width:260px;margin:0 auto 12px;border-radius:14px">
        <div class="btn-row"><button class="btn btn-green" onclick="window.open('https://wa.me/?text='+encodeURIComponent('${esc(title)} '+encodeURIComponent('${esc(big)}')+' https://kuibiert-quiz-ten.vercel.app'),'_blank','noopener')">💬 WhatsApp</button>
        <button class="btn btn-turq" onclick="navigator.clipboard && navigator.clipboard.writeText('${esc(big)} — Kuibiert Quiz : https://kuibiert-quiz-ten.vercel.app');alert('Texte copié !')">📋 Copier</button></div>`);
    });
  }
  function downloadText(name, text) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type:'text/csv;charset=utf-8' }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); KQToast('📄 ' + name + ' téléchargé');
  }

  /* Vue générique */
  function view(route) {
    switch (route) {
      case 'live': return viewLive(false);
      case 'live16': return viewLive16();
      case 'salon': return viewSalon();
      case 'parcours': return viewParcours();
      case 'boutique': return viewBoutique();
      case 'ligues': return viewLigues();
      case 'concours': return viewConcours();
      case 'kit': return viewKit();
      case 'roue': return viewRoue();
      case 'revisions': return viewRevisions();
      case 'dashboard': return viewDashboard();
      case 'cloud': return viewCloud();
      case 'apprendre': return viewApprendre();
      case 'compte': return viewCompte();
      case 'duel-online': return viewDuelOnline();
      default: return '';
    }
  }
  /* Timer Live au démarrage du module */
  startLiveCountdown();

  return { hasView, hasAction, view, action, init, examBar, onAnswer, onFinish, startExamTimer, loadCloudBoard };
})();
