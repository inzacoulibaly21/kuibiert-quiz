/* ==========================================================================
   KUIBIERT QUIZ — Application principale
   Deux grandes parties bien séparées : QUIZ & MICRO-TROTTOIR
   Par Inza COULIBALY (Kuibiert 21) · Abidjan, Côte d'Ivoire
   ========================================================================== */
(() => {
  'use strict';
  const B = window.KQ_BANK, S = window.KQState, A = window.KQAudio, FX = window.KQEffects;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const shuffle = a => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  function seededShuffle(a, seed){
    const r = a.slice(); let x = (Number(seed) || 12345) >>> 0;
    for (let i = r.length - 1; i > 0; i--) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
      const j = x % (i + 1); [r[i], r[j]] = [r[j], r[i]]; }
    return r;
  }
  const domain = id => B.domains.find(d => d.id === id) || { name: id || 'Tous les domaines', icon: '🎲', color: '#e5b53d' };
  const quizExplain = q => q.e || ('La bonne réponse est « ' + ((Array.isArray(q.a) && q.a[q.c]) || '') + ' » : c’est l’information exacte à retenir sur ce sujet.');
  const microExplain = q => q.exp || (q.tip ? 'La bonne réponse est « ' + (q.a || '') + ' » : ' + q.tip : ('La bonne réponse est « ' + (q.a || '') + ' » : c’est l’information exacte à retenir sur ce sujet.'));
  const category = id => B.microCategories.find(c => c.id === id) || { name: id, icon: '❓' };
  const gameType = id => B.microGameTypes.find(t => t.id === id) || { name: id, icon: '🎮' };
  const LEVELS = ['Débutant','Facile','Moyen','Difficile','Expert','Champion'];

  const KIDS_DOMAINS = ['culture-generale','sciences','geographie','mathematiques','animaux','cuisine',
    'sport','football','musique','proverbes','logique','langues','education','cote-divoire'];
  const KIDS_MICRO = ['enfants','culture-facile','devinettes','drôles','proverbes'];
  const ADULT_CATS = ['action-verite-adultes', 'action-verite-copains', 'action-verite-maries'];
  const kidsOn = () => !!S.get().settings.kids;
  const isAdult = q => !!(q && (q.adultOnly || ADULT_CATS.includes(q.d)));

  let G = { route: 'accueil', arg: null, game: null, micro: null, timer: null,
    quizDomain: null, quizLevel: 3, quizCount: 10, quizOptions: false, islamSub: '', examSub: '',
    microCat: '', microType: '', microLive: false, microBrowse: false, hostAuth: false, modal: null, hostFormKind: 'quiz', autoNextTimer: null };

  /* ---------- Banque (données vérifiées + questions de l'animateur) ---------- */
  function allQuiz() {
    const custom = S.custom('quiz').map(q => Object.assign({ custom: true, sub: '', tag: 'À relire', src: '' }, q));
    return B.quiz.concat(custom);
  }
  function allMicro() {
    const custom = S.custom('micro').map(q => Object.assign({ custom: true, diff: 'moyen', tip: 'Question personnalisée de l’animateur (à relire).' },
      q, { exp: q.exp || ('La bonne réponse est « ' + (q.a || '') + ' »' + (q.tip ? ' : ' + q.tip : ' : c’est la réponse indiquée par l’animateur.')) }));
    return B.micro.concat(custom);
  }
  function mid(q) { return q.id || (q.d + '|' + q.q).slice(0, 120); }

  /* ---------- Recherche globale : domaines, catégories et questions uniques ---------- */
  let SEARCH_IDX = null, SEARCH_LIMIT = 30;
  const normTxt = s => String(s == null ? '' : s).normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function searchIndex() {
    if (SEARCH_IDX) return SEARCH_IDX;
    const qz = allQuiz().map((q, i) => {
      const d = domain(q.d);
      const ans = (q.a || [])[q.c] || '';
      return { kind: 'quiz', i, q: q.q, ans, extra: q.e || '', d: q.d, adult: isAdult(q),
        label: d.icon + ' ' + d.name, hay: normTxt(q.q + ' ' + (q.a || []).join(' ') + ' ' + (q.e || '') + ' ' + d.name) };
    });
    const mc = allMicro().map((q, i) => {
      const c = category(q.d);
      return { kind: 'micro', i, q: q.q, ans: q.a || '', extra: q.exp || q.tip || '', d: q.d, adult: isAdult(q),
        label: (B.microCategories.some(x => x.id === q.d) ? c.icon + ' ' + c.name : '💡 Devinettes / Énigmes'),
        hay: normTxt(q.q + ' ' + (q.a || '') + ' ' + (q.exp || '') + ' ' + (q.tip || '') + ' ' + c.name) };
    });
    SEARCH_IDX = qz.concat(mc);
    return SEARCH_IDX;
  }
  function searchScore(hay, terms) {
    let sc = 0;
    for (const t of terms) {
      const p = hay.indexOf(t);
      if (p < 0) return 0;
      sc += (p === 0 ? 8 : 2) + t.length;
    }
    return sc;
  }
  function doSearch(raw, limit) {
    const terms = normTxt(raw).trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return { domains: [], cats: [], items: [], total: 0 };
    const kids = kidsOn();
    const domains = B.domains.filter(d => (!kids || KIDS_DOMAINS.includes(d.id)) && searchScore(
      normTxt(d.name + ' ' + d.id + ' ' + (d.subdomains || []).join(' ')), terms) > 0).slice(0, 10);
    const cats = B.microCategories.filter(c => (!kids || (KIDS_MICRO.includes(c.id) && !ADULT_CATS.includes(c.id))) && searchScore(
      normTxt(c.name + ' ' + c.id), terms) > 0).slice(0, 10);
    const hits = [];
    for (const it of searchIndex()) {
      if (kids && (it.adult || (it.kind === 'quiz' ? !KIDS_DOMAINS.includes(it.d) : !KIDS_MICRO.includes(it.d)))) continue;
      const sc = searchScore(it.hay, terms);
      if (sc) hits.push([sc, it]);
    }
    hits.sort((a, b) => b[0] - a[0]);
    return { domains, cats, items: hits.slice(0, limit).map(h => h[1]), total: hits.length };
  }
  function renderSearchResults(raw, limit = SEARCH_LIMIT) {
    const box = $('kq-search-results'); if (!box) return;
    const txt = String(raw || '').trim();
    if (normTxt(txt).length < 2) {
      box.innerHTML = `<p class="small muted center">Tape au moins 2 lettres : un domaine, un thème ou une question.<br>
        <span class="tiny">Ex. : « Côte d'Ivoire », « éléphant », « capitales », « devinettes »</span></p>`;
      return;
    }
    const r = doSearch(txt, limit);
    const total = r.total + r.domains.length + r.cats.length;
    if (!total) { box.innerHTML = `<p class="small muted center">Aucun résultat pour « ${esc(txt)} ».</p>`; return; }
    let html = `<div class="search-sum small muted">${total} résultat${total > 1 ? 's' : ''} · ${r.total} question${r.total > 1 ? 's' : ''}</div>`;
    if (r.domains.length || r.cats.length) {
      html += `<div class="search-group"><div class="eyebrow">Domaines & catégories · accès direct</div><div class="chips">` +
        r.domains.map(d => `<button class="chip" data-act="search-go-domain" data-id="${esc(d.id)}">${d.icon} ${esc(d.name)}</button>`).join('') +
        r.cats.map(c => `<button class="chip" data-act="search-go-cat" data-id="${esc(c.id)}">${c.icon} ${esc(c.name)}</button>`).join('') +
        `</div></div>`;
    }
    if (r.items.length) {
      html += `<div class="search-group"><div class="eyebrow">Questions (${r.total})</div><div class="search-list">` +
        r.items.map(it => `<button class="search-item" data-act="search-item" data-k="${it.kind}" data-i="${it.i}">
          <span class="pill">${it.kind === 'quiz' ? 'QUIZ' : 'MICRO'}</span>
          <span class="grow"><b>${esc(it.q)}</b><small>${esc(it.label)}</small></span><span>›</span>
        </button>`).join('') + `</div>`;
      if (r.total > limit) html += `<button class="btn btn-sm btn-block mt" data-act="search-more">Afficher plus de résultats</button>`;
      html += `</div>`;
    }
    box.innerHTML = html;
  }
  function openSearchModal(initial = '') {
    SEARCH_LIMIT = 30;
    modal('🔍 Rechercher', `
      <div class="search-round"><span class="search-round-ico">🔍</span>
        <input id="kq-search-input" type="search" placeholder="Question, domaine, mot-clé…" value="${esc(initial)}" autocomplete="off" aria-label="Rechercher"></div>
      <div id="kq-search-results" class="search-results"></div>`);
    const inp = $('kq-search-input');
    let timer = null;
    inp.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => renderSearchResults(inp.value), 90);
    });
    inp.focus();
    renderSearchResults(initial);
  }
  function showSearchItem(kind, i) {
    const q = kind === 'quiz' ? allQuiz()[i] : allMicro()[i];
    if (!q) return;
    if (kind === 'micro') {
      const c = category(q.d);
      const cname = B.microCategories.some(x => x.id === q.d) ? c.icon + ' ' + c.name : '💡 Devinettes / Énigmes';
      modal('🔎 Résultat · Micro-trottoir', `
        <p class="small muted">${esc(cname)} · ${esc(gameType(q.t).name)}</p>
        <div class="card inner"><b>${esc(q.q)}</b><p class="mt">✅ ${esc(q.a)}</p>
          <p class="small mt" style="color:var(--ok)"><b>Explication :</b> ${esc(microExplain(q))}</p>
          ${q.tip && q.exp ? `<p class="small muted mt">💡 ${esc(q.tip)}</p>` : ''}</div>
        <div class="btn-row mt"><button class="btn btn-primary" data-act="search-play-item" data-k="micro" data-i="${i}">▶️ Poser cette question</button>
          <button class="btn" data-act="search-go-cat" data-id="${esc(q.d)}">Ouvrir la catégorie</button></div>`);
    } else {
      modal('🔎 Résultat · Quiz', `
        <p class="small muted">${esc(domain(q.d).icon + ' ' + domain(q.d).name)} · Niveau ${q.l}</p>
        <div class="card inner"><b>${esc(q.q)}</b>
          <ul class="search-choices">${q.a.map((x, j) => `<li class="${j === q.c ? 'ok' : ''}">${j === q.c ? '✅' : '•'} ${esc(x)}</li>`).join('')}</ul>
          <p class="small mt" style="color:var(--ok)"><b>Explication :</b> ${esc(quizExplain(q))}</p></div>
        <div class="btn-row mt"><button class="btn btn-primary" data-act="search-play-item" data-k="quiz" data-i="${i}">▶️ Jouer cette question</button>
          <button class="btn" data-act="search-go-domain" data-id="${esc(q.d)}">Ouvrir le domaine</button></div>`);
    }
  }

  /* ---------- Réponse vocale (micro + transcription FR) ---------- */
  const normVoice = s => String(s == null ? '' : s).normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(le|la|les|un|une|des|de|du|l|et|est|sont|se|ce|ca|son|sa|ses|mon|ma|mes)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();
  function lev(a, b) {
    const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i].concat(Array(n).fill(0)));
    for (let j = 0; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  function voiceMatch(alts, options) {
    let bestI = -1, bestScore = 0;
    const saidList = alts.map(normVoice).filter(Boolean);
    options.forEach((opt, i) => {
      const o = normVoice(opt), ow = o.split(' ').filter(Boolean);
      if (!o) return;
      for (const t of saidList) {
        let sc = 0;
        if (t === o) sc = 1;
        else if (o.includes(t) || t.includes(o)) sc = .9;
        else {
          const tw = t.split(' ').filter(Boolean);
          const hits = ow.reduce((acc, w) => acc + (tw.includes(w) ? 1 : (tw.some(x => Math.abs(x.length - w.length) <= 1 && lev(x, w) <= 1) ? .6 : 0)), 0);
          sc = (2 * hits) / (ow.length + tw.length);
        }
        if (sc > bestScore) { bestScore = sc; bestI = i; }
      }
    });
    return bestScore >= .55 ? bestI : -1;
  }
  let VOICE_STREAM = null, VOICE_REC = null, VOICE_MODE = '', VOICE_CHUNKS = [], VOICE_TIMER = null;
  let VOICE = null, voiceListening = false;
  function setVoiceUI(listening, msg, mode) {
    const b = $('btn-voice-answer'), ai = $('btn-ai-mic'), st = $('voice-status');
    const icon = listening ? 'micLive' : 'mic';
    if (b) {
      b.classList.toggle('listening', !!listening && (!mode || mode === 'answer'));
      b.innerHTML = window.KQIcons ? window.KQIcons.svg(icon) : '';
    }
    if (ai) {
      ai.classList.toggle('listening', !!listening && mode === 'ai');
      ai.innerHTML = window.KQIcons ? window.KQIcons.svg(icon) : '';
      ai.title = listening && mode === 'ai' ? 'Arrêter l’écoute' : 'Parler à KQ IA';
    }
    if (st && msg) st.textContent = msg;
  }
  function releaseVoiceStream() {
    try { if (VOICE_STREAM) VOICE_STREAM.getTracks().forEach(t => t.stop()); } catch (_) {}
    VOICE_STREAM = null;
  }
  function stopVoice() {
    if (VOICE_TIMER) { clearTimeout(VOICE_TIMER); VOICE_TIMER = null; }
    try { if (VOICE && VOICE.stop) VOICE.stop(); } catch (_) {}
    try { if (VOICE_REC && VOICE_REC.state !== 'inactive') VOICE_REC.stop(); } catch (_) {}
    VOICE = null; VOICE_REC = null; VOICE_CHUNKS = []; VOICE_MODE = '';
    releaseVoiceStream(); voiceListening = false; setVoiceUI(false);
  }
  async function voiceTranscribe(blob) {
    const b64 = await new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || '').split(',')[1] || '');
      fr.onerror = () => reject(new Error('Lecture audio impossible'));
      fr.readAsDataURL(blob);
    });
    const r = await fetch(S.apiUrl('/api/transcribe'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audio: b64, mime: blob.type || 'audio/webm' })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || 'Transcription impossible');
    return String(j.text || '').trim();
  }
  function handleVoiceText(mode, said) {
    if (!said) { KQToast('Aucune voix reconnue, réessaie.'); return; }
    if (mode === 'ai') {
      if (window.KQAI && KQAI.ask) { KQAI.show(); KQAI.ask(said); }
      return;
    }
    if (G.route === 'quiz/play' && G.game && !G.game.answered) {
      const idx = voiceMatch([said], G.game.qs[G.game.idx].a);
      if (idx >= 0) {
        setVoiceUI(false, '✓ ' + said);
        KQToast('Réponse entendue : ' + G.game.qs[G.game.idx].a[idx]);
        answerQuestion(idx);
      } else {
        setVoiceUI(false, '« ' + said + ' » pas reconnu');
        KQToast('Je n’ai pas reconnu « ' + said + ' ». Réessaie ou touche une réponse.');
      }
    } else if (G.route === 'micro/play' && G.micro) {
      G.micro.voiceAnswer = said;
      render();
      KQToast('Tu as dit : « ' + said + ' » — compare avec la réponse !');
    }
  }
  function startVoiceFallback(mode) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { KQToast('Micro vocal indisponible ici : utilise Chrome, Safari ou l’application installée.'); return; }
    stopVoice();
    let rec;
    try { rec = new SR(); } catch (_) { releaseVoiceStream(); KQToast('Micro indisponible.'); return; }
    VOICE = rec; voiceListening = true;
    rec.lang = 'fr-FR'; rec.interimResults = false; rec.maxAlternatives = 6; rec.continuous = false;
    setVoiceUI(true, mode === 'ai' ? 'Je t’écoute… parle à KQ IA' : 'Je t’écoute… dis ta réponse à voix haute', mode);
    rec.onresult = e => {
      const alts = [];
      for (let k = 0; k < (e.results[0] || []).length; k++) alts.push(e.results[0][k].transcript);
      releaseVoiceStream();
      if (mode === 'ai') handleVoiceText('ai', alts[0] || '');
      else {
        const idx = voiceMatch(alts, G.game && G.game.qs[G.game.idx].a || []);
        if (idx >= 0) { setVoiceUI(false, '✓ ' + alts[0]); KQToast('Réponse entendue : ' + G.game.qs[G.game.idx].a[idx]); answerQuestion(idx); }
        else if (G.route === 'micro/play' && G.micro) { G.micro.voiceAnswer = alts[0] || ''; render(); KQToast('Tu as dit : « ' + alts[0] + ' »'); }
        else { setVoiceUI(false, '« ' + alts[0] + ' » pas reconnu'); KQToast('Je n’ai pas reconnu « ' + alts[0] + ' ». Réessaie.'); }
      }
    };
    rec.onerror = ev => {
      releaseVoiceStream();
      const msg = ev.error === 'not-allowed' || ev.error === 'service-not-allowed'
        ? 'Autorise l’accès au micro dans ton téléphone ou navigateur'
        : ev.error === 'no-speech' ? 'Aucune voix entendue, réessaie' : 'Micro momentanément indisponible';
      setVoiceUI(false, msg, mode); KQToast(msg);
    };
    rec.onend = () => { releaseVoiceStream(); voiceListening = false; setVoiceUI(false); };
    try { rec.start(); } catch (_) { releaseVoiceStream(); voiceListening = false; setVoiceUI(false); KQToast('Impossible de démarrer le micro.'); }
  }
  async function startVoiceCapture(mode = 'answer') {
    if (voiceListening && VOICE_MODE === mode) { stopVoice(); return; }
    stopVoice();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { startVoiceFallback(mode); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (err) {
      const n = err && err.name;
      if (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError') {
        const msg = 'Autorise l’accès au micro dans les paramètres du téléphone ou du navigateur';
        setVoiceUI(false, msg, mode); KQToast(msg, 6000); return;
      }
      startVoiceFallback(mode); return;
    }
    VOICE_STREAM = stream;
    const MR = window.MediaRecorder;
    if (MR) {
      const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
      const mime = types.find(t => MR.isTypeSupported && MR.isTypeSupported(t)) || '';
      let rec;
      try { rec = mime ? new MR(stream, { mimeType: mime }) : new MR(stream); } catch (_) { rec = null; }
      if (rec) {
        VOICE_REC = rec; VOICE_MODE = mode; VOICE_CHUNKS = []; voiceListening = true;
        setVoiceUI(true, mode === 'ai' ? 'Je t’écoute… parle à KQ IA' : 'Je t’écoute… dis ta réponse à voix haute', mode);
        rec.ondataavailable = e => { if (e.data && e.data.size) VOICE_CHUNKS.push(e.data); };
        rec.onerror = () => { stopVoice(); startVoiceFallback(mode); };
        rec.onstop = async () => {
          const chunks = VOICE_CHUNKS; VOICE_CHUNKS = [];
          const blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' });
          releaseVoiceStream(); voiceListening = false; VOICE_REC = null; VOICE_MODE = '';
          if (!blob.size) { setVoiceUI(false); KQToast('Aucun son capté, réessaie.'); return; }
          setVoiceUI(false, 'Transcription en cours…', mode);
          try { const said = await voiceTranscribe(blob); handleVoiceText(mode, said); }
          catch (_) { setVoiceUI(false, 'Transcription indisponible', mode); KQToast('Transcription indisponible, vérifie ta connexion.'); }
          setTimeout(() => setVoiceUI(false), 2500);
        };
        try { rec.start(); } catch (_) { stopVoice(); startVoiceFallback(mode); return; }
        VOICE_TIMER = setTimeout(() => { if (VOICE_REC === rec) stopVoice(); }, 8000);
        return;
      }
    }
    startVoiceFallback(mode);
  }
  function startVoiceAnswer() { return startVoiceCapture('answer'); }
  function startVoiceAI() { return startVoiceCapture('ai'); }

  /* ---------- Navigation ---------- */
  function go(route, arg = null) {
    A.stopSpeech();
    stopVoice();
    if (G.timer) { clearInterval(G.timer); G.timer = null; }
    clearAutoNext();
    if (route === 'quiz' && arg === undefined) arg = G.quizDomain;
    G.route = route; G.arg = arg;
    location.hash = '#' + route;
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  window.addEventListener('hashchange', () => {
    G.route = location.hash.replace('#', '') || 'accueil';
    render();
  });

  function render() {
    const v = $('view'); if (!v) return;
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.nav === G.route.split('/')[0]));
    const r = G.route;
    if (r === 'accueil') v.innerHTML = viewHome();
    else if (r === 'quiz') v.innerHTML = viewQuizPicker();
    else if (r === 'quiz/play') v.innerHTML = viewQuizPlay();
    else if (r === 'quiz/result') v.innerHTML = viewQuizResult();
    else if (r === 'micro') v.innerHTML = viewMicroPicker();
    else if (r === 'micro/play') v.innerHTML = viewMicroPlay();
    else if (r === 'scores') v.innerHTML = viewScores();
    else if (r === 'profil') v.innerHTML = viewProfile();
    else if (r === 'dioula') v.innerHTML = viewDioula();
    else if (r === 'rewards') v.innerHTML = viewRewards();
    else if (r === 'about') v.innerHTML = viewAbout();
    else if (window.KQDice && KQDice.hasView(r)) v.innerHTML = KQDice.view(r);
    else if (window.KQBanque && KQBanque.hasView(r)) v.innerHTML = KQBanque.view(r);
    else if (window.KQEnhance && KQEnhance.hasView(r)) v.innerHTML = KQEnhance.view(r);
    else if (r === 'host') v.innerHTML = viewHost();
    else if (window.KQFeatures && KQFeatures.hasView(r)) v.innerHTML = KQFeatures.view(r);
    else v.innerHTML = viewHome();
    bindView();
    if (r === 'accueil') window.KQScene3D && KQScene3D.refreshHero();
    if (r === 'scores' && window.KQFeatures && KQFeatures.loadCloudBoard) KQFeatures.loadCloudBoard();
  }

  /* ---------- Sélection déterministe du jour ---------- */
  function dailyPick(arr, dateStr, n) {
    const seed = S.daySeed(dateStr);
    const start = seed % Math.max(1, arr.length);
    const out = [];
    for (let i = 0; i < Math.min(n, arr.length); i++) out.push(arr[(start + i * 7 + Math.floor(i / 3)) % arr.length]);
    return [...new Set(out)];
  }
  function questionOfDay() {
    const safe = allQuiz().filter(q => q.l <= 3);
    return dailyPick(safe, S.today(), 1)[0];
  }
  function islamQuestionOfDay() {
    const list = allQuiz().filter(q => q.d === 'islam');
    return dailyPick(list, S.today(), 1)[0];
  }

  /* ---------- ACCUEIL ---------- */
  function viewHome() {
    const s = S.get(), qd = questionOfDay(), iq = islamQuestionOfDay();
    const gLevel = Math.max(...B.domains.filter(d => d.id !== 'examens').map(d => S.unlockedLevel(d.id)), 1);
    const overall = Math.round(Math.min(6, 1 + (s.stats.totalCorrect / 40)));
    const kids = s.settings.kids;
    return `<div class="section">
      <div class="hero tilt-card" data-tilt>
        <div class="hero-text">
          <span class="hero-badge">✦ 3D · ${kids ? 'VERSION ENFANTS' : 'ÉDITION KUIBIERT 21'}</span>
          <h1>Kuibiert <span>Quiz</span></h1>
          <p>${kids ? 'Des questions simples et rigolotes pour apprendre en jouant !' : 'Quiz de tous les domaines & micro-trottoir pour vos lives.'}</p>
        </div>
        <div class="hero-3d">
          <div class="hero-emblem"><img src="assets/logo.webp" alt="Logo Kuibiert Quiz"></div>
          <canvas id="hero3d" class="hero-canvas"></canvas>
        </div>
      </div>

      <div class="duo-grid">
        <div class="mode-card tilt-card" data-tilt>
          <div class="mode-head"><span class="mode-icon">🎯</span><h3>QUIZ</h3></div>
          <p>Tous les domaines · Débutant → Champion</p>
          <button class="mode-btn" data-act="go-quiz">Jouer →</button>
        </div>
        <div class="mode-card micro tilt-card" data-tilt>
          <div class="mode-head"><span class="mode-icon">🎤</span><h3>MICRO-TROTTOIR</h3></div>
          <p>Questions de rue · Prêt pour le live</p>
          <button class="mode-btn" data-act="go-micro">Poser des questions →</button>
        </div>
      </div>

      <div class="kq-dice-home-row">
        <button class="tile special" data-nav="de"><span class="tile-icon">🎲</span><span class="grow"><span class="tile-name">Jeu du Dé</span><span class="tile-meta">Quiz · défis 1 à 6</span></span></button>
        <button class="tile special" data-nav="de-libre"><span class="tile-icon">🎲</span><span class="grow"><span class="tile-name">Dé libre</span><span class="tile-meta">Autonome</span></span></button>
        <button class="tile special" data-nav="de-double"><span class="tile-icon">🎨</span><span class="grow"><span class="tile-name">Double Dé</span><span class="tile-meta">2 couleurs</span></span></button>
      </div>
      ${kids ? '' : `<div class="card inner card-gold">
        <div class="between wrap">
          <div><span class="eyebrow">Actions & Vérité · Couples</span>
            <div class="small muted">200 scénarios distincts et sains · le droit de passer s'applique toujours</div></div>
          <div class="btn-row">
            <button class="btn btn-sm btn-primary" data-act="couples-play" data-id="action-verite-copains">💞 Copain & Copine · 100</button>
            <button class="btn btn-sm btn-turq" data-act="couples-play" data-id="action-verite-maries">💑 Mari & Femme · 100</button>
          </div>
        </div>
      </div>`}
      <div class="card inner card-gold">
        <div class="between"><span class="eyebrow">Ta progression</span><span class="pill">Niveau global ${overall}/6</span></div>
        <div class="stats-grid mt">
          <div class="stat"><b>${s.points.toLocaleString('fr-FR')}</b><small>Points</small></div>
          <div class="stat"><b>${s.stars}</b><small>Étoiles</small></div>
          <div class="stat"><b>🔥 ${s.streak}</b><small>Jours</small></div>
        </div>
        <div class="xp-bar"><i style="width:${Math.min(100, (s.points % 500) / 5)}%"></i></div>
        <div class="between small muted mt"><span>${s.account.avatar} ${esc(s.account.name)}</span><span>${s.coins} pièces 🪙</span></div>
      </div>
      <button class="tile special row" data-nav="banque" style="width:100%;margin:10px 0">
        <span class="tile-icon">📖</span>
        <span class="grow" style="text-align:left"><span class="tile-name" style="display:block">Banque complète · questions & réponses</span><span class="tile-meta">${(B.quiz.length + B.micro.length).toLocaleString('fr-FR')} questions uniques · recherche, filtres et export CSV</span></span>
        <span class="tile-arrow">›</span>
      </button>
      ${window.KQEnhance ? KQEnhance.homeCard() : ''}

      <div class="grid-3">
        <button class="tile" data-act="go-feat" data-id="revisions"><span class="tile-icon">🧠</span><span class="tile-name">Revoir mes erreurs</span><span class="tile-meta">J+1 · J+3 · J+7</span></button>
        <button class="tile" data-act="go-feat" data-id="live"><span class="tile-icon">📺</span><span class="tile-name">Live Pro 9:16</span><span class="tile-meta">QR · Chroma · Vidéo</span></button>
        <button class="tile" data-act="go-feat" data-id="live16"><span class="tile-icon">🖥️</span><span class="tile-name">Live Pro 16:9</span><span class="tile-meta">QR · Chroma · Vidéo</span></button>
        <button class="tile" data-act="go-feat" data-id="parcours"><span class="tile-icon">📚</span><span class="tile-name">Parcours Islam & Dioula</span><span class="tile-meta">Fiches · Qibla · Voix</span></button>
        <button class="tile" data-act="go-feat" data-id="ligues"><span class="tile-icon">🏅</span><span class="tile-name">Ligues & Quartiers</span><span class="tile-meta">Bronze → Champion</span></button>
        <button class="tile" data-act="go-feat" data-id="roue"><span class="tile-icon">🎡</span><span class="tile-name">Roue des récompenses</span><span class="tile-meta">Tirages live</span></button>
        <button class="tile" data-act="go-feat" data-id="salon"><span class="tile-icon">🟢</span><span class="tile-name">Salon Live</span><span class="tile-meta">Code à 6 chiffres</span></button>
        <button class="tile" data-act="go-feat" data-id="apprendre"><span class="tile-icon">📖</span><span class="tile-name">Mode Apprendre</span><span class="tile-meta">Fiche avant quiz</span></button>
        <button class="tile" data-act="go-feat" data-id="kit"><span class="tile-icon">🖨️</span><span class="tile-name">Kit animateur</span><span class="tile-meta">PDF imprimable</span></button>
        <button class="tile" data-act="go-feat" data-id="boutique"><span class="tile-icon">🎁</span><span class="tile-name">Boutique virtuelle</span><span class="tile-meta">Cadres & thèmes</span></button>
        <button class="tile special" data-act="go-feat" data-id="duel-online"><span class="tile-icon">⚔️</span><span class="tile-name">Duel en ligne</span><span class="tile-meta">Adversaires réels</span></button>
        <button class="tile special" data-act="go-feat" data-id="compte"><span class="tile-icon">☁️</span><span class="tile-name">Compte Kuibiert 21</span><span class="tile-meta">Google · Téléphone</span></button>
        <button class="tile" data-act="go-feat" data-id="concours"><span class="tile-icon">🏫</span><span class="tile-name">Concours</span><span class="tile-meta">Écoles & communautés</span></button>
      </div>

      <div class="card inner daily">
        <div class="between"><span class="eyebrow">⭐ Question du jour</span><span class="tiny muted">${new Date().toLocaleDateString('fr-FR', {day:'numeric',month:'long'})}</span></div>
        <div class="daily-q">${esc(qd.q)}</div>
        <div class="btn-row">
          <button class="btn btn-primary btn-sm" data-act="defi-jour">⚡ Défi du jour</button>
          <button class="btn btn-sm" data-act="go-quiz">Voir la réponse en jouant</button>
        </div>
      </div>

      <div class="section-head"><h2>🎁 Modes bonus</h2></div>
      <div class="grid-3">
        <button class="tile special" data-act="auto-quiz"><span class="tile-icon">⚡</span><span class="tile-name">Mode Automatique</span><span class="tile-meta">Passage auto après le chrono</span></button>
        <button class="tile" data-act="chrono"><span class="tile-icon">⏱️</span><span class="tile-name">Mode Chrono</span><span class="tile-meta">60 secondes</span></button>
        <button class="tile" data-act="duel"><span class="tile-icon">🤝</span><span class="tile-name">Duel local</span><span class="tile-meta">2 joueurs</span></button>
        <button class="tile" data-act="live-quiz"><span class="tile-icon">📺</span><span class="tile-name">Mode Live</span><span class="tile-meta">Grand écran</span></button>
        <button class="tile" data-act="ramadan"><span class="tile-icon">☪️</span><span class="tile-name">Quiz Ramadan</span><span class="tile-meta">Islam</span></button>
        <button class="tile" data-act="examens"><span class="tile-icon">📝</span><span class="tile-name">Examens</span><span class="tile-meta">BEPC · BAC · Concours</span></button>
        <button class="tile" data-act="dioula"><span class="tile-icon">🗣️</span><span class="tile-name">Dioula</span><span class="tile-meta">Jouer & écouter</span></button>
      </div>

      <div class="card inner" style="background:linear-gradient(135deg,rgba(229,181,61,.16),var(--surface))">
        <div class="between wrap">
          <div><span class="eyebrow">☪️ Question islamique du jour</span>
            <div class="daily-q">${esc(iq.q)}</div>
            <div class="tiny muted">Étiquette : ${esc(iq.tag)} · ${esc(iq.src || '')}</div></div>
          <button class="btn btn-sm btn-turq" data-act="islam-jour">Répondre →</button>
        </div>
      </div>
    </div>`;
  }

  /* ---------- SÉLECTEUR QUIZ ---------- */
  function viewQuizPicker() {
    const s = S.get(), kids = s.settings.kids;
    const domainsList = B.domains.filter(d => !kids || KIDS_DOMAINS.includes(d.id));
    const sel = G.quizDomain && domainsList.some(d => d.id === G.quizDomain) ? G.quizDomain : null;
    const maxL = S.unlockedLevel(sel || 'culture-generale');
    const subList = sel ? domain(sel).subdomains || [] : [];
    return `<div class="section">
      <div class="section-head"><h2>🎯 Quiz — Choisis ton domaine</h2><div class="row" style="display:flex;gap:12px;align-items:center"><button class="link" data-act="quiz-options">⚙️ Options</button><button class="link" data-nav="accueil">← Accueil</button></div></div>
      <p class="small muted">Touche un domaine pour lancer directement ses questions. « ⚙️ Options » permet de choisir le niveau et le nombre de questions.</p>
      <div class="chips mb"><button class="chip" data-act="pick-domain" data-id="logique">🧩 Logique / Énigmes</button><button class="chip" data-act="micro-go" data-id="devinettes">💡 Devinettes / Énigmes</button></div>
      ${sel === 'examens' ? `<div class="card inner card-gold mb">
        <span class="eyebrow">📝 Simulateur d'examen complet</span>
        <p class="small muted mt">Durée officielle, brouillon, marquage des questions et fiche de révision personnelle à la fin.</p>
        <button class="btn btn-primary btn-block mt" data-act="exam-sim">▶️ Lancer le simulateur (90 min)</button>
      </div>` : ''}
      <button class="tile special btn-block" data-act="pick-domain" data-id="mixte" style="width:100%;flex-direction:row;align-items:center;gap:12px">
        <span class="tile-icon">🌈</span><span class="grow"><span class="tile-name" style="font-size:1rem">Tous les domaines mélangés</span>
        <span class="tile-meta">${allQuiz().length} questions vérifiées</span></span><span class="pill">Tout</span>
      </button>
      <div class="grid">
        ${domainsList.map(d => `<button class="tile ${sel === d.id ? 'selected' : ''}" data-act="pick-domain" data-id="${d.id}">
          <span class="tile-icon">${d.icon}</span><span class="tile-name">${esc(d.name)}</span>
          <span class="tile-meta">Niv. ${S.unlockedLevel(d.id)}/6 débloqué</span>
          ${window.KQEnhance ? KQEnhance.domainBadge(d.id) : ''}
        </button>`).join('')}
      </div>
      ${G.quizOptions && sel ? `<div class="card inner card-gold" id="quiz-config">
        <div class="between"><div><span class="eyebrow">${domain(sel).icon} ${esc(domain(sel).name)}</span>
          <div class="small muted">${allQuiz().filter(q => q.d === sel).length} questions disponibles</div></div>
          <span class="pill">${S.unlockedLevel(sel) >= 6 ? '👑 Champion' : 'Progression'}</span></div>
        ${sel === 'islam' ? `<div class="field"><label>Sous-domaine Islam</label><select id="islam-sub">
          <option value="">Tous les sous-domaines</option>
          ${subList.map(x => `<option value="${esc(x)}" ${G.quizSub === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}
        </select></div><button class="btn btn-sm btn-turq btn-block" data-act="ramadan">☪️ Mode spécial : Quiz Ramadan</button>` : ''}
        ${sel === 'examens' ? `<div class="field"><label>Type d'examen</label><select id="exam-sub">
          <option value="">Tous (BEPC, BAC, Concours)</option>
          ${subList.map(x => `<option value="${esc(x)}" ${G.quizSub === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}
        </select></div>` : (sel && sel !== 'islam' && subList.length ? `<div class="field"><label>Sous-partie</label><select id="quiz-sub">
          <option value="">Toutes les sous-parties</option>
          ${subList.map(x => `<option value="${esc(x)}" ${G.quizSub === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}
        </select></div>` : '')}
        <div class="field"><label>Niveau (débloqué jusqu'au ${maxL} · 7 bonnes réponses / 10 pour monter)</label>
          <div class="chips">${LEVELS.map((n, i) => `<button class="chip ${G.quizLevel === i + 1 ? 'active' : ''}"
            ${i + 1 > maxL ? 'disabled style="opacity:.4"' : ''} data-act="pick-level" data-id="${i + 1}">${i + 1}. ${n}${i + 1 > maxL ? ' 🔒' : ''}</button>`).join('')}</div>
        </div>
        <div class="field"><label>Nombre de questions</label>
          <div class="chips">${[5,10,20].map(n => `<button class="chip ${G.quizCount === n ? 'active' : ''}" data-act="pick-count" data-id="${n}">${n} questions</button>`).join('')}</div>
        </div>
        <button class="btn btn-primary btn-block" data-act="start-quiz">🚀 Commencer la partie</button>
      </div>` : `<div class="card inner center muted small">Sélectionne un domaine pour choisir ton niveau et lancer la partie.</div>`}
    </div>`;
  }

  /* ---------- MOTEUR DE PARTIE QUIZ ---------- */
  function sampleQuestions({ domain: dom = 'mixte', level = 1, count = 10, sub = '', mode = 'classique', seed = 0 }) {
    const sh = seed ? a => seededShuffle(a, seed) : shuffle;
    let pool = allQuiz();
    if (S.get().settings.kids) {
      pool = pool.filter(q => KIDS_DOMAINS.includes(q.d));
    }
    if (dom === 'mixte') { /* garde tout */ }
    else pool = pool.filter(q => q.d === dom);
    if (sub) pool = pool.filter(q => q.sub === sub);
    if (!pool.length) pool = allQuiz();
    if (mode === 'defi') {
      const chosen = dailyPick(pool.filter(q => q.l <= 4), S.today(), count);
      return shuffle(chosen.length >= count ? chosen : dailyPick(pool, S.today(), count));
    }
    // Priorité au niveau choisi, puis niveaux inférieurs, puis les autres
    const exact = sh(pool.filter(q => q.l === level));
    const lower = sh(pool.filter(q => q.l < level));
    const higher = sh(pool.filter(q => q.l > level));
    const out = [];
    const add = arr => arr.forEach(q => { if (out.length < count && !out.some(x => x.q === q.q)) out.push(q); });
    add(exact); add(lower); add(higher); add(sh(pool));
    return sh(out).slice(0, count);
  }

  function startQuiz(opts) {
    closeModal();
    clearAutoNext();
    const cfg = Object.assign({ domain: 'mixte', level: 3, count: 10, mode: 'classique', sub: '', title: '' }, opts);
    const qs = cfg.list ? cfg.list : sampleQuestions(cfg);
    if (!qs.length) { KQToast('Aucune question disponible pour ce choix.'); return; }
    const prepared = window.KQEnhance ? KQEnhance.prepareQs(qs) : qs;
    G.game = {
      cfg, qs: prepared, idx: 0, correct: 0, points: 0, answered: false, chosen: -1,
      start: Date.now(), elapsed: 0, detail: [], streak: 0, attempted: 0,
      timeLeft: S.get().settings.timer ? S.get().settings.timerSec : 0,
      player: 1, duelScores: [0, 0], duelTurn: 0, finished: false, choices: []
    };
    if (window.KQEnhance) KQEnhance.initGame(G.game);
    go('quiz/play');
    if (cfg.mode === 'chrono') startChronoTimer();
    else startQuestionTimer();
  }

  function clearAutoNext() {
    if (G.autoNextTimer) { clearTimeout(G.autoNextTimer); G.autoNextTimer = null; }
  }
  function autoNextAllowed(g) {
    return !!(S.get().settings.autoNext && S.get().settings.timer && g
      && !['chrono','live','examen','revision','duel'].includes(g.cfg.mode));
  }
  function scheduleAutoNext() {
    clearAutoNext();
    const g = G.game;
    if (!autoNextAllowed(g) || !g || !g.answered || g.finished) return;
    G.autoNextTimer = setTimeout(() => {
      G.autoNextTimer = null;
      if (G.game === g && g.answered && !g.finished) nextQuestion();
    }, 1500);
  }

  function startQuestionTimer() {
    if (G.timer) clearInterval(G.timer);
    const st = S.get().settings;
    if (!st.timer || !G.game || ['chrono','live','examen','revision'].includes(G.game.cfg.mode)) return;
    G.game.timeLeft = st.timerSec;
    const badge = $('timer-badge'); if (badge) { badge.textContent = G.game.timeLeft + 's'; badge.classList.remove('urgent'); }
    G.timer = setInterval(() => {
      const g = G.game; if (!g || g.answered) { clearInterval(G.timer); return; }
      g.timeLeft--;
      const b = $('timer-badge');
      if (b) { b.textContent = g.timeLeft + 's'; b.classList.toggle('urgent', g.timeLeft <= 5); }
      if (g.timeLeft <= 0) { clearInterval(G.timer); answerQuestion(-1, true); }
    }, 1000);
  }
  function startChronoTimer() {
    if (G.timer) clearInterval(G.timer);
    G.game.timeLeft = 60;
    const b = $('timer-badge'); if (b) b.textContent = '60s';
    G.timer = setInterval(() => {
      const g = G.game; if (!g || g.finished) { clearInterval(G.timer); return; }
      g.timeLeft--;
      if (b) { b.textContent = g.timeLeft + 's'; b.classList.toggle('urgent', g.timeLeft <= 10); }
      if (g.timeLeft <= 0) { clearInterval(G.timer); finishGame(); }
    }, 1000);
  }

  function viewQuizPlay() {
    const g = G.game; if (!g) return viewHome();
    const q = g.qs[g.idx], dom = domain(q.d);
    const live = g.cfg.mode === 'live', chrono = g.cfg.mode === 'chrono', duel = g.cfg.mode === 'duel';
    const title = g.cfg.title || (g.cfg.domain === 'mixte' ? 'Tous les domaines' : dom.name);
    const progress = chrono ? 100 : Math.round((g.idx / g.qs.length) * 100);
    return `<div class="section">
      <div class="game-top">
        <button class="icon-btn" data-act="quit-game" title="Quitter">←</button>
        <div class="progress-line"><i style="width:${progress}%"></i></div>
        <div class="timer-badge" id="timer-badge">${S.get().settings.timer || chrono ? g.timeLeft + 's' : '∞'}</div>
        <div class="score-live">${duel ? 'P' + g.player + ':' + g.duelScores[g.player - 1] : g.correct + ' ✓'}</div>
      </div>
      <div class="between small muted">
        <span>${live ? '<span class="live-badge">Mode Live</span>' : esc(title)}${g.cfg.level ? ' · Niv. ' + g.cfg.level : ''}${g.cfg.mode === 'defi' ? ' · ⚡ Défi du jour' : ''}${g.cfg.mode === 'ramadan' ? ' · ☪️ Ramadan' : ''}</span>
        <span style="display:flex;gap:8px;align-items:center">
          <span>${chrono ? '⏱️ Chrono' : 'Question ' + (g.idx + 1) + '/' + g.qs.length}</span>
          ${!live && !chrono && !duel ? `<button class="chip ${S.get().settings.autoNext ? 'active' : ''}" data-act="auto-next-toggle" style="padding:3px 10px;font-size:.68rem" title="Mode Automatique : passage auto à la fin du chrono">${window.KQIcons ? KQIcons.svg('bolt') : '⚡'} Auto</button>` : ''}
        </span>
      </div>
      ${duel ? `<div class="card inner" style="border-color:var(--line-gold)"><div class="between">
        <b style="color:${g.player === 1 ? 'var(--gold-2)' : 'var(--muted)'}">👤 Joueur 1 : ${g.duelScores[0]}</b>
        <span class="pill">Tour du Joueur ${g.player}</span>
        <b style="color:${g.player === 2 ? 'var(--turq-2)' : 'var(--muted)'}">👤 Joueur 2 : ${g.duelScores[1]}</b></div></div>` : ''}
      <div class="card question-card tilt-card ${live ? 'live' : ''}" data-tilt>
        <div class="question-meta">
          <span class="tag turq">${dom.icon} ${esc(dom.name)}</span>
          <span class="tag gold">Niveau ${q.l} · ${esc(LEVELS[q.l - 1])}</span>
          ${q.sub ? `<span class="tag">${esc(q.sub)}</span>` : ''}
          ${q.tag && q.d === 'islam' ? `<span class="tag gold">${esc(q.tag)}</span>` : ''}
        </div>
        <div class="question-text ${live ? 'micro-question' : ''}">${esc(q.q)}</div>
        <div style="display:flex;gap:8px;align-items:center;margin-top:12px">
          <button class="btn btn-sm btn-ghost" data-act="speak-question">🔊 Écouter la question</button>
          <button class="icon-btn" style="width:36px;height:36px;flex:none" data-act="dl-question" title="Télécharger la question en image" aria-label="Télécharger la question en image">${window.KQIcons ? KQIcons.svg('download') : '⬇️'}</button>
        </div>
      </div>
      <div class="voice-row">
        <button class="voice-btn" id="btn-voice-answer" data-act="voice-answer" aria-label="Répondre à voix haute">${window.KQIcons ? KQIcons.svg('mic') : ''}</button>
        <span id="voice-status" class="small muted">Répondre à voix haute</span>
      </div>
      <div class="answers" id="answers">
        ${q.a.map((a, i) => `<button class="answer" data-act="answer" data-id="${i}">
          <span class="letter">${'ABCD'[i]}</span><span>${esc(a)}</span><span class="mark"></span>
        </button>`).join('')}
      </div>
      ${window.KQEnhance ? KQEnhance.jokerBar(g) : ''}
      ${live || chrono || duel ? '' : (window.KQFeatures && KQFeatures.examBar ? KQFeatures.examBar(g) : '')}
      <div id="feedback"></div>
    </div>`;
  }

  function answerQuestion(idx, timeout = false) {
    const g = G.game; if (!g || g.answered) return;
    stopVoice();
    g.answered = true;
    if (G.timer) { clearInterval(G.timer); G.timer = null; }
    const q = g.qs[g.idx], ok = !timeout && idx === q.c;
    g.chosen = idx; g.attempted++; g.choices[g.idx] = idx;
    const btns = document.querySelectorAll('#answers .answer');
    btns.forEach((b, i) => {
      b.disabled = true;
      if (i === q.c) { b.classList.add('correct'); b.querySelector('.mark').innerHTML = window.KQIcons ? window.KQIcons.svg('check') : '✓'; }
      else if (i === idx) { b.classList.add('wrong'); b.querySelector('.mark').innerHTML = window.KQIcons ? window.KQIcons.svg('cross') : '✗'; }
      else b.classList.add('dimmed');
    });
    if (ok) {
      g.correct++; g.streak++;
      const pts = S.get().settings.timer ? 10 + Math.max(0, Math.round(g.timeLeft / 4)) : 12;
      g.points += pts;
      if (g.cfg.mode === 'duel') g.duelScores[g.player - 1] += pts;
      A.correct();
      if (g.streak >= 3) FX.burst(45);
    } else {
      g.streak = 0; A.wrong();
      if (g.cfg.mode === 'chrono') { g.timeLeft = Math.max(0, g.timeLeft - 5); }
    }
    g.detail.push({ domain: q.d, q: q.q, ok, tag: q.tag || '' });
    if (S.get().settings.autoRead) A.speak((ok ? 'Bonne réponse. ' : 'Mauvaise réponse. ') + quizExplain(q), S.get().settings.speechRate);
    if (window.KQFeatures && KQFeatures.onAnswer) KQFeatures.onAnswer(q, ok);
    if (window.KQEnhance && KQEnhance.onAnswer) KQEnhance.onAnswer(q, ok, g);
    const fb = $('feedback');
    if (fb) fb.innerHTML = `<div class="explain mt">
      <b>${ok ? '✓ Bonne réponse !' : timeout ? '✗ Temps écoulé !' : '✗ Mauvaise réponse'}</b> — <b>Explication :</b> ${esc(quizExplain(q))}
      ${q.src ? `<span class="src">Source : ${esc(q.src)}</span>` : ''}
      ${q.tag ? `<span class="src">Étiquette : ${esc(q.tag)}</span>` : ''}
      <div class="btn-row mt">
        <button class="btn ${ok ? 'btn-green' : 'btn-primary'} btn-block" data-act="next-question">
          ${g.idx + 1 >= g.qs.length ? 'Voir mon résultat →' : 'Question suivante →'}
        </button>
      </div>
      ${window.KQEnhance ? KQEnhance.deepDive(q, g) : ''}
    </div>`;
    if (autoNextAllowed(g)) {
      const note = document.createElement('div');
      note.className = 'tiny muted mt center auto-next-note';
      note.textContent = 'Passage automatique à la question suivante dans 1,5 s…';
      if (fb) fb.appendChild(note);
      scheduleAutoNext();
    }
    // En mode duel, on passe au joueur 2 après la question (toutes les 2 questions)
    if (g.cfg.mode === 'duel' && !timeout) {
      const nextBtn = fb && fb.querySelector('[data-act="next-question"]');
      if (nextBtn) nextBtn.dataset.duelSwitch = '1';
    }
  }

  function nextQuestion() {
    clearAutoNext();
    const g = G.game; if (!g) return;
    if (g.cfg.mode === 'duel' && g.duelSwitchPending) {
      g.duelSwitchPending = false;
      g.player = g.player === 1 ? 2 : 1;
      g.answered = false;
      g.idx++;
      if (g.idx >= g.qs.length) return finishGame();
      render(); startQuestionTimer(); return;
    }
    g.idx++;
    if (g.cfg.mode === 'chrono') {
      g.answered = false;
      if (g.idx >= g.qs.length) g.idx = 0;
      render(); return;
    }
    if (g.idx >= g.qs.length) return finishGame();
    g.answered = false;
    render(); startQuestionTimer();
  }

  function finishGame() {
    clearAutoNext();
    const g = G.game; if (!g || g.finished) return;
    g.finished = true;
    g.elapsed = Math.round((Date.now() - g.start) / 1000);
    if (G.timer) { clearInterval(G.timer); G.timer = null; }
    const total = g.cfg.mode === 'chrono' ? Math.max(1, g.attempted) : g.qs.length;
    const ratio = total ? g.correct / total : 0;
    g.stars = ratio >= .9 ? 3 : ratio >= .7 ? 2 : ratio >= .5 ? 1 : 0;
    g.total = total;
    g.points += g.stars * 15;
    const dom = g.cfg.domain === 'mixte' ? 'mixte' : g.cfg.domain;
    S.recordGame({ mode: g.cfg.mode, domain: dom, level: g.cfg.level, correct: g.correct,
      total, points: g.points, stars: g.stars, seconds: g.elapsed, detail: g.detail });
    if (g.cfg.mode === 'defi' && g.correct >= 8) S.award('daily');
    if (g.cfg.mode === 'ramadan') S.award('ramadan');
    if (g.cfg.mode === 'duel') S.award('duel');
    if (S.get().settings.kids && g.correct >= 10) S.award('kids');
    if (ratio >= .7) { FX.burst(150); A.victory(); } else A.flip();
    if (window.KQFeatures && KQFeatures.onFinish) KQFeatures.onFinish(g);
    if (window.KQEnhance && KQEnhance.onFinish) KQEnhance.onFinish(g);
    go('quiz/result');
  }

  function viewQuizResult() {
    const g = G.game; if (!g) return viewHome();
    const ratio = g.total ? g.correct / g.total : 0;
    const nextUnlocked = g.cfg.domain !== 'mixte' && g.cfg.level && S.unlockedLevel(g.cfg.domain) > g.cfg.level;
    const msg = ratio >= .9 ? '🏆 Excellent ! Tu es un champion Kuibiert !'
      : ratio >= .7 ? '👏 Bravo ! Niveau validé, tu peux monter !'
      : ratio >= .5 ? '💪 Bon début ! Encore un effort pour débloquer le niveau suivant.'
      : '🌱 Chaque partie fait progresser : réessaie, tu vas y arriver !';
    const ch = g.cfg.challengeTarget;
    const chMsg = ch == null ? '' : `<div class="card inner mt" style="border-color:var(--turq)">
      <b>${g.correct > ch ? '🎉 Tu as battu le défi (' + ch + ') !' : g.correct === ch ? '🤝 Égalité avec le défi !' : '💪 Le défi était à ' + ch + ' : réessaie !'}</b></div>`;
    const correction = `<details class="card inner mt"><summary style="font-weight:800;cursor:pointer">📝 Correction détaillée (${g.qs.length} questions)</summary>
      <div class="list mt">${g.qs.map((q,i) => `<div class="list-row" style="align-items:flex-start">
        <span class="rank ${g.detail[i] && g.detail[i].ok ? 'top' : ''}">${g.detail[i] && g.detail[i].ok ? '✓' : '✗'}</span>
        <div class="grow"><b>${i+1}. ${esc(q.q)}</b>
          <div class="small" style="color:var(--ok);margin-top:4px">✓ ${'ABCD'[q.c]}. ${esc(q.a[q.c])}</div>
          ${g.choices[i] != null && g.choices[i] !== q.c ? `<div class="small" style="color:var(--bad)">✗ Ta réponse : ${'ABCD'[g.choices[i]]}. ${esc(q.a[g.choices[i]])}</div>` : ''}
          <div class="tiny muted mt">${esc(quizExplain(q))}${q.src ? ' · Source : ' + esc(q.src) : ''}</div></div>
      </div>`).join('')}</div></details>`;
    return `<div class="section center">
      ${chMsg}
      <div class="card result-hero card-gold">
        <div class="stars">${'⭐'.repeat(g.stars)}${'☆'.repeat(3 - g.stars)}</div>
        <div class="eyebrow mt">${esc(g.cfg.title || (g.cfg.domain === 'mixte' ? 'Tous les domaines' : domain(g.cfg.domain).name))}</div>
        <div class="result-score">${g.correct}<span style="font-size:1.4rem;opacity:.7">/${g.total}</span></div>
        <p class="muted">${msg}</p>
        ${g.cfg.mode === 'duel' ? `<div class="card inner mt"><b>Duel : Joueur 1 = ${g.duelScores[0]} · Joueur 2 = ${g.duelScores[1]}</b>
          <div class="small muted mt">${g.duelScores[0] === g.duelScores[1] ? 'Match nul !' : 'Vainqueur : Joueur ' + (g.duelScores[0] > g.duelScores[1] ? '1 🎉' : '2 🎉')}</div></div>` : ''}
        <div class="result-grid">
          <div class="stat"><b>+${g.points}</b><small>Points</small></div>
          <div class="stat"><b>${Math.floor(g.elapsed / 60)}:${String(g.elapsed % 60).padStart(2,'0')}</b><small>Temps</small></div>
          <div class="stat"><b>${Math.round(ratio * 100)}%</b><small>Réussite</small></div>
        </div>
        <div class="btn-row">
          <button class="btn btn-primary" data-act="replay">🔁 Rejouer</button>
          ${nextUnlocked ? `<button class="btn btn-turq" data-act="next-level">⬆️ Niveau suivant</button>` : ''}
        </div>
        <div class="btn-row mt">
          <button class="btn btn-sm" data-act="share-score">📤 Partager mon score</button>
          <button class="btn btn-sm btn-turq" data-act="challenge-create">🤝 Défier un ami</button>
        </div>
        <div class="btn-row mt">
          <button class="btn btn-sm" data-act="go-quiz">Retour aux domaines</button>
          <button class="btn btn-sm" data-act="home-review">🧠 Revoir mes erreurs</button>
          <button class="btn btn-sm" data-act="revision-sheet">📄 Fiche de révision</button>
          <button class="btn btn-sm" data-act="report-question">⚠️ Signaler une erreur</button>
        </div>
      </div>
      ${correction}
      ${window.KQEnhance ? KQEnhance.weakPoints(g) : ''}
    </div>`;
  }

  /* ---------- MICRO-TROTTOIR ---------- */
  function microList(cat = G.microCat, type = G.microType) {
    let list = allMicro();
    if (kidsOn()) list = list.filter(q => !isAdult(q) && KIDS_MICRO.includes(q.d));
    if (cat) list = list.filter(q => q.d === cat);
    if (type) list = list.filter(q => q.t === type);
    return list;
  }

  function viewMicroPicker() {
    const s = S.get(), sess = s.microSession;
    return `<div class="section">
      <div class="section-head"><h2>🎤 Micro-trottoir</h2><button class="link" data-nav="accueil">← Accueil</button></div>
      <div class="card inner card-gold">
        <div class="between wrap">
          <div><span class="eyebrow">Session du jour · ${sess.date === S.today() ? S.today() : 'nouvelle session'}</span>
            <div class="small muted">Prêt à poser des questions dans la rue ou en live ?</div></div>
          <button class="btn btn-sm btn-primary" data-act="micro-random">🎲 Tirer au hasard</button>
        </div>
        <div class="session-bar mt">
          <div class="stat"><b>${sess.asked}</b><small>Interrogés</small></div>
          <div class="stat"><b style="color:var(--ok)">${sess.ok}</b><small>Réussites ✓</small></div>
          <div class="stat"><b style="color:var(--bad)">${sess.fail}</b><small>Échecs ✗</small></div>
        </div>
        <div class="btn-row mt">
          <button class="btn btn-sm btn-turq" data-act="micro-live">📺 Mode Live / Vidéo</button>
          <button class="btn btn-sm" data-act="micro-favs">⭐ Session du jour (${s.favorites.length})</button>
          <button class="btn btn-sm" data-act="micro-add">➕ Ajouter une question</button>
        </div>
      </div>
      ${kidsOn() ? '' : `<div class="btn-row">
        <button class="btn btn-sm btn-primary" data-act="couples-play" data-id="action-verite-copains">💞 Actions & Vérité · Copain & Copine</button>
        <button class="btn btn-sm btn-turq" data-act="couples-play" data-id="action-verite-maries">💑 Actions & Vérité · Mari & Femme</button>
      </div>`}
      <div class="section-head"><h3 class="small">Type de jeu</h3></div>
      <div class="chips">
        <button class="chip ${!G.microType ? 'active' : ''}" data-act="micro-type" data-id="">Tous les jeux</button>
        ${B.microGameTypes.filter(t => !kidsOn() || t.id !== 'action-ou-verite').map(t => `<button class="chip ${G.microType === t.id ? 'active' : ''}" data-act="micro-type" data-id="${t.id}">${t.icon} ${esc(t.name)}</button>`).join('')}
      </div>
      <div class="section-head"><h3 class="small">Catégories (${kidsOn() ? B.microCategories.filter(c => KIDS_MICRO.includes(c.id)).length : B.microCategories.length})</h3></div>
      <div class="chips">
        <button class="chip ${!G.microCat ? 'active' : ''}" data-act="micro-cat" data-id="">Toutes</button>
        ${B.microCategories.filter(c => !kidsOn() || KIDS_MICRO.includes(c.id)).map(c => `<button class="chip ${G.microCat === c.id ? 'active' : ''}" data-act="micro-cat" data-id="${c.id}">${c.icon} ${esc(c.name)}</button>`).join('')}
      </div>
      <div class="between">
        <span class="small muted">${microList().length} questions disponibles</span>
        <button class="btn btn-sm" data-act="micro-browse">${G.microBrowse ? '🎲 Mode tirage' : '📋 Parcourir la liste'}</button>
      </div>
      ${window.KQEnhance ? KQEnhance.tourCard() : ''}
      ${window.KQEnhance ? KQEnhance.mechanicsMenu() : ''}
      ${window.KQEnhance ? KQEnhance.microFooter() : ''}
      ${G.microBrowse ? `<div class="list">${microList().slice(0,80).map(q => `<div class="list-row">
        <span>${category(q.d).icon}</span><div class="grow"><b>${esc(q.q)}</b>
        <small>${esc(category(q.d).name)} · ${esc(gameType(q.t).name)} · ${esc(q.diff)}</small></div>
        <button class="btn btn-sm" data-act="micro-open" data-id="${esc(mid(q))}">Poser</button>
      </div>`).join('')}</div>` : ''}
    </div>`;
  }

  function openMicro(opts = {}) {
    closeModal();
    let list = opts.list || microList();
    if (!list.length) list = allMicro();
    const idx = opts.id ? Math.max(0, list.findIndex(q => mid(q) === opts.id))
      : opts.idx != null ? Math.max(0, Math.min(list.length - 1, opts.idx))
      : Math.floor(Math.random() * list.length);
    G.micro = { list, idx, revealed: false, live: !!opts.live, answersShown: false };
    go('micro/play');
  }

  function viewMicroPlay() {
    const m = G.micro; if (!m) return viewMicroPicker();
    const q = m.list[m.idx], sess = S.get().microSession;
    const fav = S.isFavorite(mid(q));
    return `<div class="section">
      <div class="game-top">
        <button class="icon-btn" data-act="micro-back">←</button>
        <div class="progress-line"><i style="width:${Math.round(((m.idx + 1) / m.list.length) * 100)}%"></i></div>
        <span class="tiny muted">${m.idx + 1}/${m.list.length}</span>
      </div>
      <div class="between wrap">
        <span><span class="tag gold">${category(q.d).icon} ${esc(category(q.d).name)}</span>
          <span class="tag turq">${gameType(q.t).icon} ${esc(gameType(q.t).name)}</span></span>
        <span class="pill">${esc(q.diff)}</span>
      </div>
      ${m.live ? '<div class="center"><span class="live-badge">Mode présentation Live / Vidéo</span></div>' : ''}
      ${window.KQEnhance && m.film ? window.KQEnhance.filmCard(q, m) : `<div class="micro-stage">
        <div class="flip-card ${m.revealed ? 'flipped' : ''} ${m.live ? 'live' : ''}" id="flip-card">
          <div class="flip-face front">
            <div class="eyebrow mb">Question à poser</div>
            <div class="micro-question">${esc(q.q)}</div>
            ${m.revealed ? '' : `<button class="btn btn-primary mt" data-act="micro-reveal">👁️ Voir la réponse</button>`}
          </div>
          <div class="flip-face back" id="flip-back">
            ${m.revealed ? `<div class="eyebrow mb">Réponse correcte</div>
              <div class="micro-answer">${esc(q.a)}</div>
              <div class="explain mt"><b>Explication :</b> ${esc(microExplain(q))}</div>
              ${q.t !== 'debat' && q.tip ? `<div class="host-tip mt">💡 <b>Astuce animateur :</b> ${esc(q.tip)}</div>` : ''}` : ''}
          </div>
        </div>
      </div>`}
      <div class="voice-row">
        <button class="voice-btn" id="btn-voice-answer" data-act="voice-answer" aria-label="Répondre à voix haute">${window.KQIcons ? KQIcons.svg('mic') : ''}</button>
        <span id="voice-status" class="small muted">${m.voiceAnswer ? 'Tu as dit : « ' + esc(m.voiceAnswer) + ' »' : 'Répondre à voix haute'}</span>
      </div>
      ${window.KQEnhance ? KQEnhance.microMechanics(q, m) : ''}
      <div class="btn-row">
        <button class="btn btn-green" data-act="micro-result" data-id="ok">✓ Réussi</button>
        <button class="btn btn-red" data-act="micro-result" data-id="fail">✗ Raté</button>
      </div>
      <div class="btn-row">
        <button class="btn btn-sm" data-act="micro-fav-toggle">${fav ? '⭐ Retirer des favoris' : '☆ Ajouter à la session'}</button>
        <button class="btn btn-sm" data-act="dl-micro">${window.KQIcons ? KQIcons.svg('download') : '⬇️'} Image</button>
        <button class="btn btn-sm" data-act="speak-micro">🔊 Lire</button>
        <button class="btn btn-sm" data-act="share-micro">📤 Partager</button>
      </div>
      ${window.KQEnhance ? KQEnhance.microActions(q, m) : ''}
      ${m.live || m.film ? (window.KQEnhance ? KQEnhance.pollBox(q, m) : '') : ''}
      <div class="session-bar card inner">
        <div class="stat"><b>${sess.asked}</b><small>Personnes</small></div>
        <div class="stat"><b style="color:var(--ok)">${sess.ok}</b><small>Réussites</small></div>
        <div class="stat"><b style="color:var(--bad)">${sess.fail}</b><small>Échecs</small></div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary btn-block" data-act="micro-next">Question suivante →</button>
        <button class="btn btn-turq btn-block" data-act="micro-random">🎲 Tirer au hasard</button>
      </div>
    </div>`;
  }

  /* ---------- SCORES & STATISTIQUES ---------- */
  function viewScores() {
    const s = S.get();
    const board = [{ n: s.account.name + ' (toi)', v:'Profil local', p: s.points, a: s.account.avatar, me: true }];
    const cloudOn = s.cloud && s.cloud.enabled && s.cloud.url;
    const topDomains = Object.entries(s.stats.byDomain).sort((a, b) => b[1].answered - a[1].answered).slice(0, 6);
    return `<div class="section">
      <div class="section-head"><h2>🏆 Scores & Classement</h2></div>
      <div class="btn-row"><button class="btn btn-turq" data-act="challenge-accept">🤝 Recevoir un défi (code)</button>
        <button class="btn btn-primary" data-act="go-feat" data-id="duel-online">⚔️ Duel en ligne</button></div>
      <div class="btn-row mt"><button class="btn btn-sm" data-act="go-feat" data-id="compte">☁️ Compte Google / Téléphone</button>
        <button class="btn btn-sm" data-act="go-feat" data-id="ligues">🏅 Ligues & communes</button></div>
      <div class="card inner">
        <div class="between"><span class="eyebrow">Classement général · Semaine / Mois</span><span class="pill">Local</span></div>
        ${cloudOn ? `<div class="chips mt" id="cloud-period">
          ${[['week','Semaine'],['month','Mois'],['all','Tout']].map(([p,l]) => `<button class="chip ${(G.scorePeriod||'week') === p ? 'active' : ''}" data-act="score-period" data-id="${p}">${l}</button>`).join('')}
          <button class="chip" data-act="go-feat" data-id="duel-online">🌍 CI / Monde</button>
        </div><div id="cloud-board" class="list mt"><div class="small muted">Chargement du classement Kuibiert 21…</div></div>`
        : `<p class="tiny muted mt">Classement local enregistré sur cet appareil. Active le serveur Kuibiert 21 pour rejoindre le classement réel Côte d’Ivoire & Monde.</p>`}
        ${cloudOn ? '' : `<div class="list mt">${board.map((r, i) => `<div class="list-row" ${r.me ? 'style="border-color:var(--line-gold);background:rgba(229,181,61,.12)"' : ''}>
          <span class="rank ${i < 3 ? 'top' : ''}">${i + 1}</span><span style="font-size:1.3rem">${r.a}</span>
          <div class="grow"><b>${esc(r.n)}</b><small>${esc(r.v)}</small></div>
          <b style="color:var(--gold-2)">${r.p.toLocaleString('fr-FR')} pts</b>
        </div>`).join('')}</div>`}
      </div>
      ${window.KQEnhance ? KQEnhance.scoreModeBar() : ''}
      <div class="card inner">
        <span class="eyebrow">Mes statistiques</span>
        <div class="stats-grid mt">
          <div class="stat"><b>${s.stats.games}</b><small>Parties</small></div>
          <div class="stat"><b>${s.stats.totalCorrect}</b><small>Bonnes réponses</small></div>
          <div class="stat"><b>${s.stats.totalAnswered ? Math.round(s.stats.totalCorrect / s.stats.totalAnswered * 100) : 0}%</b><small>Précision</small></div>
        </div>
        <div class="divider"></div>
        <span class="eyebrow">Domaines joués</span>
        ${topDomains.length ? `<div class="list mt">${topDomains.map(([id, d]) => `<div class="list-row">
          <span>${domain(id).icon}</span><div class="grow"><b>${esc(domain(id).name)}</b>
          <div class="xp-bar" style="margin-top:5px"><i style="width:${Math.round(d.correct / Math.max(1, d.answered) * 100)}%"></i></div></div>
          <span class="small muted">${d.correct}/${d.answered}</span>
        </div>`).join('')}</div>` : `<p class="small muted mt">Joue ta première partie pour voir tes points forts !</p>`}
      </div>
      <div class="card inner">
        <span class="eyebrow">Historique des parties</span>
        ${s.history.length ? `<div class="list mt">${s.history.slice(0, 12).map(h => `<div class="list-row">
          <span class="rank">${'⭐'.repeat(h.stars)}</span><div class="grow"><b>${esc(h.mode)} · ${esc(h.domain === 'mixte' ? 'Tous domaines' : domain(h.domain).name)}</b>
          <small>${new Date(h.date).toLocaleDateString('fr-FR')} · ${h.seconds}s</small></div>
          <b style="color:var(--turq-2)">${h.correct}/${h.total}</b>
        </div>`).join('')}</div>` : `<p class="small muted mt">Aucune partie pour le moment.</p>`}
      </div>
    </div>`;
  }

  /* ---------- PROFIL ---------- */
  function viewProfile() {
    const s = S.get(), av = ['🦁','🐘','🦅','🌟','🎤','⚽','🧠','👑','🐊','🎧'];
    return `<div class="section">
      <div class="card profile-head card-gold">
        <div class="avatar">${s.account.photo ? `<img src="${esc(s.account.photo)}" alt="">` : s.account.avatar}</div>
        <div class="grow"><span class="eyebrow">${s.badges.length} badge(s)</span>
          <h2>${esc(s.account.name)}</h2>
          <div class="small muted">${s.account.phone ? esc(s.account.phone) + ' · ' : ''}${s.streak} jour(s) de suite 🔥</div></div>
      </div>
      <div class="card inner">
        <span class="eyebrow">Mon compte</span>
        <div class="field"><label>Nom / pseudo</label><input id="acc-name" value="${esc(s.account.name)}" maxlength="30" placeholder="Ton prénom ou pseudo"></div>
        <div class="field"><label>Téléphone (optionnel)</label><input id="acc-phone" value="${esc(s.account.phone)}" maxlength="25" placeholder="+225 …"></div>
        <div class="field"><label>Photo de profil (URL ou image locale)</label><input id="acc-photo" value="${esc(s.account.photo || '')}" placeholder="Lien de ta photo"></div>
        <div class="field"><label>Choisir un avatar</label><div class="avatar-picker">
          ${av.map(a => `<button class="avatar-opt ${s.account.avatar === a ? 'active' : ''}" data-act="avatar" data-id="${a}">${a}</button>`).join('')}
        </div></div>
        <button class="btn btn-primary btn-block" data-act="save-account">💾 Enregistrer mon profil</button>
        <p class="tiny muted mt">Profil enregistré localement et transportable d'un téléphone à l'autre avec un code de sauvegarde (voir ci-dessous). La connexion Google et la synchronisation multi-appareils s'activent dès qu'un serveur Kuibiert 21 est branché dans ☁️ Serveur.</p>
      </div>
      <div class="card inner">
        <span class="eyebrow">🏅 Mes badges</span>
        <div class="badges mt">${S.BADGES.map(b => `<button class="badge-item ${s.badges.includes(b.id) ? 'earned' : 'locked'}" ${s.badges.includes(b.id) ? 'data-act="share-badge" data-id="' + b.id + '"' : 'disabled'}>
          <div class="bi">${b.icon}</div><b>${esc(b.name)}</b><div class="tiny muted">${esc(b.desc)}</div>
        </button>`).join('')}</div>
      </div>
      <div class="card inner">
        <span class="eyebrow">☁️ Sauvegarde & changement de téléphone</span>
        <div class="btn-row mt">
          <button class="btn btn-sm btn-turq" data-act="export-account">📋 Copier mon code</button>
          <button class="btn btn-sm" data-act="import-account">📥 Restaurer un code</button>
        </div>
      </div>
      <div class="grid-3">
        <button class="tile" data-act="dioula"><span class="tile-icon">🗣️</span><span class="tile-name">Dioula</span></button>
        <button class="tile" data-act="rewards"><span class="tile-icon">🎁</span><span class="tile-name">Récompenses</span></button>
        <button class="tile" data-act="settings"><span class="tile-icon">⚙️</span><span class="tile-name">Paramètres</span></button>
        <button class="tile special" data-act="go-feat" data-id="compte"><span class="tile-icon">☁️</span><span class="tile-name">Compte cloud</span><span class="tile-meta">Google · Téléphone</span></button>
        <button class="tile" data-act="go-feat" data-id="duel-online"><span class="tile-icon">⚔️</span><span class="tile-name">Duel en ligne</span></button>
        <button class="tile" data-act="host"><span class="tile-icon">🔐</span><span class="tile-name">Espace animateur</span></button>
        <button class="tile" data-act="about"><span class="tile-icon">ℹ️</span><span class="tile-name">À propos</span></button>
        <button class="tile ${s.settings.kids ? 'special' : ''}" data-act="kids-toggle"><span class="tile-icon">🧸</span><span class="tile-name">Mode enfants</span><span class="tile-meta">${s.settings.kids ? 'Activé' : 'Désactivé'}</span></button>
      </div>
    </div>`;
  }

  /* ---------- DIOULA & LANGUES ---------- */
  const DIOULA = [
    ['I ni ce','Salut / merci'],['I ni sɔgɔma','Bonjour (le matin)'],['I ka kɛnɛ wa ?','Comment vas-tu ?'],
    ['Tɔɔrɔ si tɛ','Ça va, pas de souci'],["K'an bɛn",'Au revoir / à bientôt'],["N b'i fɛ",'Je t’aime'],
    ['Sabali',"S'il vous plaît / patience"],['Hakɛ to','Pardon'],['Awɔ','Oui'],['Ayi','Non'],
    ['Nba','Réponse d’un homme à un salut'],['Nse','Réponse d’une femme à un salut'],
    ['kelen','1 (un)'],['fila','2 (deux)'],['saba','3 (trois)'],['naani','4 (quatre)'],
    ['loolu','5 (cinq)'],['wooro','6 (six)'],['tan','10 (dix)'],['Akwaba','Bienvenue (baoulé)']
  ];
  function viewDioula() {
    return `<div class="section">
      <div class="section-head"><h2>🗣️ Dioula & langues locales</h2><button class="link" data-nav="profil">← Profil</button></div>
      <div class="card inner">
        <span class="eyebrow">Apprends en jouant</span>
        <p class="small muted">Écoute les mots et expressions en dioula / bambara et en baoulé, puis teste-toi avec le mini-quiz.</p>
        <button class="btn btn-turq btn-block" data-act="dioula-quiz">🎯 Lancer le mini-quiz dioula</button>
      </div>
      <div class="word-grid">${DIOULA.map(([w, f]) => `<button class="word-card" data-act="speak-word" data-id="${esc(w)}">
        <div class="dioula">${esc(w)}</div><div class="fr">${esc(f)}</div><div class="tiny muted mt">🔊 Écouter</div>
      </button>`).join('')}</div>
    </div>`;
  }
  function dioulaQuiz() {
    const picks = shuffle(DIOULA).slice(0, 6);
    const qs = picks.map(([w, f]) => {
      const others = shuffle(DIOULA.filter(x => x[1] !== f)).slice(0, 3).map(x => x[1]);
      const a = shuffle([f].concat(others));
      return { d: 'langues', l: 3, q: 'Que signifie le mot dioula « ' + w + ' » ?',
        a, c: a.indexOf(f), e: 'La bonne réponse est « ' + f + ' » : en dioula, « ' + w + ' » signifie « ' + f + ' ».', tag: 'Dioula', src: 'Lexique dioula/bambara' };
    });
    startQuiz({ domain: 'langues', level: 3, count: 6, mode: 'classique', title: 'Mini-quiz Dioula' });
    G.game.qs = qs; G.game.idx = 0; G.game.correct = 0; G.game.points = 0; G.game.detail = [];
    render(); startQuestionTimer();
  }

  /* ---------- RÉCOMPENSES ---------- */
  function viewRewards() {
    const s = S.get();
    return `<div class="section">
      <div class="section-head"><h2>🎁 Récompenses & lives</h2><button class="link" data-nav="profil">← Profil</button></div>
      <div class="card inner card-gold center">
        <div class="eyebrow">Ton porte-monnaie Kuibiert</div>
        <div class="result-score" style="font-size:2.3rem">🪙 ${s.coins}</div>
        <div class="small muted">${s.stars} étoiles · ${s.points} points</div>
      </div>
      <div class="card inner">
        <span class="eyebrow">Règles claires</span>
        <ul class="small muted" style="padding-left:18px;line-height:1.7">
          <li>Les pièces s'obtiennent en jouant (bonnes réponses, défi du jour, micro-trottoir).</li>
          <li>Les cadeaux et tirages (ex. 1 000 FCFA Wave pendant les lives) sont <b>uniquement validés et remis par le propriétaire Inza COULIBALY — Kuibiert 21</b>.</li>
          <li>Aucun paiement n'est effectué automatiquement par l'application ; aucun achat n'est requis pour jouer.</li>
        </ul>
        <button class="btn btn-primary btn-block" data-act="share-score">📤 Partager mon score en live</button>
      </div>
      <div class="card inner">
        <span class="eyebrow">Tirages & défis spéciaux</span>
        <div class="list mt">
          ${(s.host.rewards.length ? s.host.rewards : [{ name:'Défi du jour — 1 000 FCFA Wave', rule:'Réussir 8/10 au Défi du jour pendant un live Kuibiert 21. Tirage validé par l’animateur.' }]).map(r => `<div class="list-row">
            <span style="font-size:1.4rem">🎁</span><div class="grow"><b>${esc(r.name)}</b><small>${esc(r.rule)}</small></div>
          </div>`).join('')}
        </div>
      </div>
    </div>`;
  }

  /* ---------- À PROPOS ---------- */
  function viewAbout() {
    return `<div class="section">
      <div class="card inner center card-gold" style="padding:26px 18px">
        <img src="assets/logo.webp" alt="Kuibiert Quiz" style="width:130px;margin:0 auto 14px;border-radius:24px;background:#fff;padding:8px">
        <h2 style="margin:0">Kuibiert Quiz</h2>
        <div class="eyebrow mt">Inza COULIBALY · Kuibiert 21</div>
        <p class="small muted">Créateur de contenu ivoirien basé à Abidjan, Côte d'Ivoire. Une application pour apprendre, rire et animer des lives et micro-trottoirs partout dans le monde francophone.</p>
      </div>
      <div class="card inner">
        <span class="eyebrow">Liens officiels</span>
        <div class="list mt">
          <a class="list-row" style="text-decoration:none;color:inherit" href="https://kuibiert21.vercel.app" target="_blank" rel="noopener"><span>🌐</span><div class="grow"><b>Site officiel</b><small>kuibiert21.vercel.app</small></div><span>↗</span></a>
          <a class="list-row" style="text-decoration:none;color:inherit" href="https://www.tiktok.com/@kuibiert21" target="_blank" rel="noopener"><span>🎵</span><div class="grow"><b>TikTok</b><small>@kuibiert21</small></div><span>↗</span></a>
          <a class="list-row" style="text-decoration:none;color:inherit" href="https://www.facebook.com/search/top?q=kuibiert%2021" target="_blank" rel="noopener"><span>📘</span><div class="grow"><b>Facebook</b><small>Kuibiert 21</small></div><span>↗</span></a>
        </div>
        <div class="btn-row mt no-print">
          <button class="btn btn-sm btn-turq" data-act="install-app">📲 Installer Kuibiert Quiz</button>
        </div>
      </div>
      <div class="card inner small muted">
        <b>Version 61 · Application web installable (PWA) · Fonctionne hors ligne pour les questions chargées.</b><br>
        Banque de ${allQuiz().length} questions de quiz et ${allMicro().length} questions micro-trottoir, vérifiées et classées par domaine, niveau, catégorie et type de jeu.
      </div>
    </div>`;
  }

  /* ---------- ESPACE ANIMATEUR PROTÉGÉ ---------- */
  const DEFAULT_HOST_CODE = 'KUIBIERT21';
  function viewHost() {
    const s = S.get();
    if (!G.hostAuth) {
      return `<div class="section"><div class="card inner center card-gold" style="padding:28px 18px">
        <div style="font-size:2.5rem">🔐</div><h2>Espace animateur</h2>
        <p class="small muted">Réservé à Inza COULIBALY — Kuibiert 21 pour gérer les questions, les sessions et les récompenses.</p>
        <div class="field"><label>Code secret</label><input id="host-code" type="password" placeholder="Entrez le code secret" autocomplete="off"></div>
        <button class="btn btn-primary btn-block" data-act="host-login">Déverrouiller</button>
      </div></div>`;
    }
    const cq = S.custom('quiz'), cm = S.custom('micro');
    const missed = Object.entries(s.stats.byDomain).flatMap(([d, v]) => (v.missed || []).map(q => [d, q])).slice(0, 8);
    return `<div class="section">
      <div class="section-head"><h2>🔐 Espace animateur</h2><button class="link" data-act="host-logout">Verrouiller</button></div>
      <div class="card inner">
        <span class="eyebrow">📊 Statistiques du propriétaire</span>
        <div class="stats-grid mt">
          <div class="stat"><b>${s.stats.games}</b><small>Parties</small></div>
          <div class="stat"><b>${s.stats.totalAnswered}</b><small>Réponses</small></div>
          <div class="stat"><b>${s.favorites.length}</b><small>Favoris</small></div>
        </div>
        <div class="divider"></div>
        <b class="small">Domaines les plus joués</b>
        <div class="chips mt">${Object.entries(s.stats.byDomain).sort((a,b)=>b[1].answered-a[1].answered).slice(0,8)
          .map(([d,v]) => `<span class="pill">${domain(d).icon} ${esc(domain(d).name)} : ${v.answered}</span>`).join('') || '<span class="small muted">Aucune donnée</span>'}</div>
        <div class="divider"></div>
        <b class="small">Questions les plus ratées</b>
        ${missed.length ? `<div class="list mt">${missed.map(([d,q]) => `<div class="list-row"><span>✗</span><div class="grow"><b>${esc(q)}</b><small>${esc(domain(d).name)}</small></div></div>`).join('')}</div>` : '<p class="small muted">Aucune erreur enregistrée.</p>'}
      </div>
      <div class="card inner">
        <span class="eyebrow">➕ Ajouter une question</span>
        <div class="chips mt">
          <button class="chip ${G.hostFormKind === 'quiz' ? 'active' : ''}" data-act="host-add-form" data-id="quiz">Quiz (4 choix)</button>
          <button class="chip ${G.hostFormKind === 'micro' ? 'active' : ''}" data-act="host-add-form" data-id="micro">Micro-trottoir</button>
        </div>
        <div id="host-form">${hostFormHTML(G.hostFormKind)}</div>
      </div>
      <div class="card inner">
        <span class="eyebrow">✏️ Mes questions ajoutées</span>
        <div class="list mt">
          ${cq.concat(cm).length ? cq.map(q => `<div class="list-row"><span>🎯</span><div class="grow"><b>${esc(q.q)}</b><small>${esc(domain(q.d).name)} · Niv. ${q.l} · <b style="color:var(--gold-2)">À relire</b></small></div><button class="btn btn-sm btn-red" data-act="host-del" data-kind="quiz" data-id="${q.id}">🗑</button></div>`)
            .concat(cm.map(q => `<div class="list-row"><span>🎤</span><div class="grow"><b>${esc(q.q)}</b><small>${esc(category(q.d).name)} · <b style="color:var(--gold-2)">À relire</b></small></div><button class="btn btn-sm btn-red" data-act="host-del" data-kind="micro" data-id="${q.id}">🗑</button></div>`)).join('')
            : '<p class="small muted">Aucune question personnalisée pour le moment.</p>'}
        </div>
      </div>
      <div class="card inner">
        <span class="eyebrow">🔑 Changer le code secret animateur</span>
        <div class="field"><label>Nouveau code (4 caractères minimum)</label><input id="host-newcode" type="password" placeholder="Nouveau code secret"></div>
        <button class="btn btn-sm btn-primary" data-act="host-code">Mettre à jour le code</button>
      </div>
      <div class="card inner">
        <span class="eyebrow">⭐ Préparer une session micro-trottoir</span>
        <p class="small muted">Les questions marquées ⭐ dans le micro-trottoir apparaissent ici.</p>
        <div class="btn-row"><button class="btn btn-sm btn-turq" data-act="micro-favs">Voir ma session (${s.favorites.length})</button>
          <button class="btn btn-sm" data-act="host-reward-form">🎁 Définir une récompense</button></div>
        <div id="host-reward"></div>
      </div>
      <div class="card inner">
        <span class="eyebrow">📥 Import CSV / JSON par lots</span>
        <p class="small muted">Toutes les questions importées sont marquées « À relire » et ne remplacent pas la banque vérifiée.</p>
        <div class="field"><label>CSV : <code>domaine;niveau;question;A;B;C;D;bonne(0-3);explication;source</code> ou <code>categorie;type;difficulte;question;reponse;astuce</code></label>
          <textarea id="imp-csv" rows="4" placeholder="Colle tes lignes ici…"></textarea></div>
        <div class="btn-row"><button class="btn btn-sm btn-primary" data-act="host-import">✅ Importer le texte</button>
          <label class="btn btn-sm btn-turq" style="cursor:pointer">📂 Fichier .csv / .json<input id="imp-file" type="file" accept=".csv,.json" style="display:none" data-act="host-import-file"></label></div>
      </div>
      <div class="card inner">
        <span class="eyebrow">🚀 Modules avancés</span>
        <div class="chips mt">
          <button class="chip" data-act="go-feat" data-id="live">📺 Live Pro 9:16</button>
          <button class="chip" data-act="go-feat" data-id="live16">🖥️ Live Pro 16:9</button>
          <button class="chip" data-act="go-feat" data-id="salon">🟢 Salon</button>
          <button class="chip" data-act="go-feat" data-id="concours">🏫 Concours</button>
          <button class="chip" data-act="go-feat" data-id="kit">🖨️ Kit PDF</button>
          <button class="chip" data-act="go-feat" data-id="roue">🎡 Roue</button>
          <button class="chip" data-act="go-feat" data-id="dashboard">📊 Dashboard</button>
          <button class="chip" data-act="go-feat" data-id="cloud">☁️ Serveur</button>
          <button class="chip" data-act="dash-csv">📄 Export CSV</button>
        </div>
      </div>
    </div>`;
  }
  function hostFormHTML(kind) {
    if (kind === 'micro') return `<div class="field"><label>Question</label><input id="hq-q" placeholder="Question à poser dans la rue"></div>
      <div class="field"><label>Réponse correcte</label><textarea id="hq-a" rows="2" placeholder="Réponse à révéler"></textarea></div>
      <div class="field"><label>Catégorie</label><select id="hq-cat">${B.microCategories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Type de jeu</label><select id="hq-type">${B.microGameTypes.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Astuce pour l'animateur</label><input id="hq-tip" placeholder="Comment relancer la personne ?"></div>
      <button class="btn btn-green btn-block" data-act="host-save-micro">Enregistrer la question micro</button>`;
    return `<div class="field"><label>Énoncé</label><input id="hq-q" placeholder="Question du quiz"></div>
      ${['A','B','C','D'].map((l,i) => `<div class="field"><label>Proposition ${l}</label><input id="hq-a${i}" placeholder="Réponse ${l}"></div>`).join('')}
      <div class="field"><label>Bonne réponse</label><select id="hq-c"><option value="0">A</option><option value="1">B</option><option value="2">C</option><option value="3">D</option></select></div>
      <div class="field"><label>Domaine</label><select id="hq-dom">${B.domains.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Niveau</label><select id="hq-l">${LEVELS.map((n,i) => `<option value="${i+1}">${i+1} · ${n}</option>`).join('')}</select></div>
      <div class="field"><label>Explication / source</label><textarea id="hq-e" rows="2" placeholder="Courte explication et source si besoin"></textarea></div>
      <button class="btn btn-primary btn-block" data-act="host-save-quiz">Enregistrer la question quiz</button>`;
  }

  /* ---------- MODALES ---------- */
  function openModal(html) {
    closeModal();
    document.body.classList.add('modal-open');
    const root = $('modal-root');
    root.innerHTML = `<div class="modal-backdrop" data-act="close-modal-bg"><div class="modal" role="dialog" aria-modal="true">
      <div class="modal-head"><h3 id="modal-title"></h3><button class="icon-btn" data-act="close-modal">✕</button></div>
      <div id="modal-body">${html}</div>
    </div></div>`;
  }
  function closeModal() { const r = $('modal-root'); if (r) r.innerHTML = ''; document.body.classList.remove('modal-open'); G.modal = null; G.shareCancelled = true; }
  function modal(title, html, extra = {}) {
    G.modal = extra; openModal(html);
    setTimeout(() => { const t = $('modal-title'); if (t) t.textContent = title; }, 0);
  }
  // Impression PDF : si une modale (fiche de révision) est ouverte, n'imprimer qu'elle
  function printSheet() {
    const inModal = !!document.querySelector('#modal-root .modal');
    document.body.classList.toggle('print-modal', inModal);
    const done = () => document.body.classList.remove('print-modal');
    window.addEventListener('afterprint', done, { once: true });
    try { window.print(); } catch (_) {}
    setTimeout(done, 5000);
  }

  function dlBase() {
    return (typeof location !== 'undefined' && location.protocol === 'file:')
      ? (S.get().cloud && S.get().cloud.url || 'https://kuibiert-quiz-ten.vercel.app').replace(/\/+$/, '') : '';
  }
  function installIOSModal() {
    const base = dlBase();
    modal('🍎 Installer sur iPhone / iPad', `
      <p class="small muted">Sur iPhone, l’installation se fait depuis <b>Safari</b> en 3 gestes (PWA officielle, identique à l’application Android) :</p>
      <ol class="small" style="padding-left:20px;line-height:1.75">
        <li>Ouvre <b>https://kuibiert-quiz-ten.vercel.app</b> dans <b>Safari</b>.</li>
        <li>Touche <b>Partager ⬆️</b> en bas de l’écran.</li>
        <li>Choisis <b>« Sur l’écran d’accueil »</b> → <b>Ajouter</b>.</li>
      </ol>
      <div class="btn-row mt"><a class="btn btn-primary" href="${base}/" target="_blank" rel="noopener">🌐 Ouvrir dans Safari</a>
        <a class="btn btn-turq" href="${base}/downloads/KuibiertQuiz-iOS.zip" download>⬇️ Pack iPhone + projet iOS</a></div>
      <p class="tiny muted mt">Le pack contient l’application complète et le projet Capacitor prêt à compiler en .ipa sur Mac/Xcode (Apple impose un Mac pour signer une application iOS).</p>`);
  }

  function voiceSelectHTML() {
    const s = S.get().settings, voices = A.systemVoices();
    return ['<option value="">Automatique (selon Homme / Femme)</option>']
      .concat(voices.map(v => {
        const key = v.voiceURI || v.name;
        return `<option value="${esc(key)}" ${(s.voiceURI || '') === key ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})${/^fr/i.test(v.lang) ? ' · Français' : ''}</option>`;
      })).join('');
  }

  function settingsModal() {
    const s = S.get().settings;
    modal('⚙️ Paramètres', `
      <div class="switch-row"><div><b>Sons ✓ / ✗</b><small>Validation, erreur, clic, victoire</small></div>
        <button class="switch ${s.sound ? 'on' : ''}" data-act="set-toggle" data-id="sound"></button></div>
      <div class="switch-row"><div><b>Son du dé 🎲</b><small>Bruit du roulis dans les 3 modes de dé</small></div>
        <button class="switch ${s.diceSound !== false ? 'on' : ''}" data-act="set-toggle" data-id="diceSound"></button></div>
      <div class="switch-row"><div><b>Mode vibreur 📳</b><small>Vibre sur une mauvaise réponse</small></div>
        <button class="switch ${s.vibrate ? 'on' : ''}" data-act="set-toggle" data-id="vibrate"></button></div>
      <div class="field"><label>Volume : <span id="vol-label">${Math.round(s.volume * 100)}%</span></label>
        <input class="range" id="set-volume" type="range" min="0" max="100" value="${Math.round(s.volume * 100)}"></div>
      <div class="field"><label>Voix off — choisis ta voix (modifiable à tout moment)</label>
        <div class="voice-pick">
          <button class="voice-opt ${(s.voice || 'homme') === 'homme' ? 'active' : ''}" data-act="pick-voice" data-id="homme"><b>Voix d’homme</b><small>${(s.voice || 'homme') === 'homme' ? '✓ Voix active' : 'Choisir'}</small></button>
          <button class="btn btn-sm btn-turq" data-act="test-voice" data-id="homme">Écouter</button>
        </div>
        <div class="voice-pick">
          <button class="voice-opt ${s.voice === 'femme' ? 'active' : ''}" data-act="pick-voice" data-id="femme"><b>Voix de femme</b><small>${s.voice === 'femme' ? '✓ Voix active' : 'Choisir'}</small></button>
          <button class="btn btn-sm btn-turq" data-act="test-voice" data-id="femme">Écouter</button>
        </div>
      </div>
      <div class="field"><label>Voix de lecture installées sur ton appareil</label>
        <select id="set-voice-sys">${voiceSelectHTML()}</select>
        <small class="muted">Choisis directement la voix utilisée pour lire les questions. Si la liste est vide, installe ou active une voix française dans : Paramètres du téléphone → Langues et saisie → Synthèse vocale.</small>
        <button class="btn btn-sm btn-turq" data-act="test-tts">${window.KQIcons ? KQIcons.svg('sound') : '🔊'} Tester la lecture</button>
      </div>
      <div class="switch-row"><div><b>Chronomètre par question</b><small>Désactivable pour jouer à son rythme</small></div>
        <button class="switch ${s.timer ? 'on' : ''}" data-act="set-toggle" data-id="timer"></button></div>
      <div class="switch-row"><div><b>Mode Automatique</b><small>Passe tout seul à la question suivante dès la fin des secondes données</small></div>
        <button class="switch ${s.autoNext ? 'on' : ''}" data-act="set-toggle" data-id="autoNext"></button></div>
      <div class="field"><label>Durée du chronomètre</label><div class="chips">
        ${[10,15,20,30,45,55,60].map(n => `<button class="chip ${s.timerSec === n ? 'active' : ''}" data-act="set-timer" data-id="${n}">${n} s</button>`).join('')}
      </div></div>
      <div class="field"><label>Thème</label><div class="chips">
        <button class="chip ${s.theme === 'dark' ? 'active' : ''}" data-act="set-theme" data-id="dark">🌙 Sombre</button>
        <button class="chip ${s.theme === 'light' ? 'active' : ''}" data-act="set-theme" data-id="light">☀️ Clair</button>
      </div></div>
      <div class="field"><label>Taille du texte</label><div class="chips">
        ${[['normal','Normal'],['grand','Grand'],['tres-grand','Très grand']].map(([v,l]) => `<button class="chip ${s.textSize === v ? 'active' : ''}" data-act="set-size" data-id="${v}">${l}</button>`).join('')}
      </div></div>
      <div class="field"><label>Vitesse de lecture audio : <span id="rate-label">${s.speechRate.toFixed(1)}×</span></label>
        <input class="range" id="set-rate" type="range" min="6" max="16" value="${Math.round(s.speechRate * 10)}"></div>
      <div class="switch-row"><div><b>Notifications</b><small>Défi du jour, question islamique, niveaux</small></div>
        <button class="switch ${s.notifications ? 'on' : ''}" data-act="set-toggle" data-id="notifications"></button></div>
      <div class="switch-row"><div><b>Version enfants 🧸</b><small>Questions simples, gros boutons, contenu adapté</small></div>
        <button class="switch ${s.kids ? 'on' : ''}" data-act="set-toggle" data-id="kids"></button></div>
      <div class="switch-row"><div><b>Lecture auto des corrections</b><small>Lire la bonne réponse et l'explication à voix haute</small></div>
        <button class="switch ${s.autoRead ? 'on' : ''}" data-act="set-toggle" data-id="autoRead"></button></div>
      <div class="switch-row"><div><b>Chrono aux examens</b><small>Désactiver pour s'entraîner sans limite</small></div>
        <button class="switch ${s.examTimer ? 'on' : ''}" data-act="set-toggle" data-id="examTimer"></button></div>
      <div class="field"><label>📲 Télécharger l'application</label>
        <div class="install-grid">
          <a class="btn btn-sm btn-primary" href="${dlBase()}/downloads/KuibiertQuiz.apk" download>🤖 Android · APK</a>
          <a class="btn btn-sm btn-turq" href="${dlBase()}/downloads/KuibiertQuiz-Setup.exe" download>🪟 Windows · Setup</a>
          <button class="btn btn-sm btn-gold" data-act="install-ios">🍎 iPhone · iOS</button>
        </div>
        <small class="muted">Versions installables complètes · ${(B.quiz.length + B.micro.length).toLocaleString('fr-FR')} questions uniques et ${B.micro.filter(x => x.d === 'devinettes').length.toLocaleString('fr-FR')} devinettes incluses</small>
      </div>
      <div class="divider"></div>
      <button class="btn btn-red btn-block btn-sm" data-act="reset-progress">🗑️ Réinitialiser toute la progression</button>
    `);
  }

  /* Mise à jour en place des réglages : ne recrée PAS la fenêtre, donc aucun
     rejeu de l'animation d'entrée (zoom/dezoom) ni perte de position de défilement */
  function syncSettingsUI() {
    const body = $('modal-body');
    if (!body || !body.querySelector('[data-act="set-toggle"]')) { settingsModal(); return; }
    const s = S.get().settings;
    body.querySelectorAll('[data-act="set-toggle"]').forEach(b => {
      b.classList.toggle('on', !!s[b.dataset.id]);
    });
    const chips = { 'set-timer': 'timerSec', 'set-theme': 'theme', 'set-size': 'textSize' };
    Object.keys(chips).forEach(act => {
      const cur = String(s[chips[act]]);
      body.querySelectorAll('[data-act="' + act + '"]').forEach(b => {
        b.classList.toggle('active', b.dataset.id === cur);
      });
    });
    body.querySelectorAll('[data-act="pick-voice"]').forEach(b => {
      const on = (s.voice || 'homme') === b.dataset.id;
      b.classList.toggle('active', on);
      const small = b.querySelector('small');
      if (small) small.textContent = on ? '✓ Voix active' : 'Choisir';
    });
    const vol = $('vol-label'), volIn = $('set-volume');
    if (vol && document.activeElement !== volIn) vol.textContent = Math.round(s.volume * 100) + '%';
    if (volIn && document.activeElement !== volIn) volIn.value = Math.round(s.volume * 100);
    const rate = $('rate-label'), rateIn = $('set-rate');
    if (rate && document.activeElement !== rateIn) rate.textContent = Number(s.speechRate).toFixed(1) + '×';
    if (rateIn && document.activeElement !== rateIn) rateIn.value = Math.round(s.speechRate * 10);
    const vs = $('set-voice-sys');
    if (vs && document.activeElement !== vs) vs.value = s.voiceURI || '';
  }

  async function shareModal({ title, big, sub }) {
    G.shareCancelled = false;
    const url = await FX.shareCanvas({ title, big, sub });
    if (G.shareCancelled) return;
    modal('📤 Partager', `
      <img src="${url}" alt="Carte de partage Kuibiert Quiz" style="width:100%;max-width:280px;margin:0 auto 14px;border-radius:16px;box-shadow:var(--shadow)">
      <div class="btn-row"><button class="btn btn-green" data-act="share-wa">💬 WhatsApp</button>
        <button class="btn" data-act="share-fb">📘 Facebook</button></div>
      <div class="btn-row mt"><button class="btn btn-turq" data-act="share-copy">📋 Copier le texte</button>
        <button class="btn btn-sm" data-act="share-tiktok">🎵 TikTok</button>
        <button class="btn btn-sm" data-act="share-download">⬇️ Télécharger l'image</button></div>
      <p class="tiny muted mt">Partage aussi tes vidéos et lives sur TikTok · @kuibiert21</p>
    `, { share: { title, big, sub, url } });
  }
  const shareText = sh => `🎯 Kuibiert Quiz — ${sh.big} ! ${sh.sub} | Inza COULIBALY · Kuibiert 21 → https://kuibiert21.vercel.app`;

  /* ---------- ÉVÉNEMENTS DE LA VUE ---------- */
  function bindView() {
    document.querySelectorAll('[data-tilt]').forEach(() => {});
  }

  /* Délégation globale des clics */
  async function handleAction(e) {
    const nav = e.target.closest('[data-nav]');
    if (nav) { A.click(); go(nav.dataset.nav); return; }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act, id = el.dataset.id;
    if (window.KQDice && KQDice.hasAction(act)) {
      if (!['dice-free-roll','dice-duo-one','dice-duo-roll'].includes(act)) A.click();
      KQDice.action(act, id, el, e); return;
    }
    if (window.KQBanque && KQBanque.hasAction(act)) { A.click(); KQBanque.action(act, id, el, e); return; }
    if (window.KQEnhance && KQEnhance.hasAction(act)) { A.click(); KQEnhance.action(act, id, el, e); return; }
    if (window.KQFeatures && KQFeatures.hasAction(act)) { A.click(); KQFeatures.action(act, id, el, e); return; }
    A.click();
    return dispatch(act, id, el, e);
  }

  async function dispatch(act, id, el, e) {
    switch (act) {
      case 'install-ios': installIOSModal(); break;
      case 'voice-answer': startVoiceAnswer(); break;
      case 'ai-mic': startVoiceAI(); break;
      case 'open-search': openSearchModal(); break;
      case 'search-more': {
        SEARCH_LIMIT += 30;
        const inp = $('kq-search-input');
        renderSearchResults(inp ? inp.value : '', SEARCH_LIMIT);
        break;
      }
      case 'search-item': showSearchItem(el.dataset.k, Number(el.dataset.i)); break;
      case 'search-go-domain': {
        const d = domain(id);
        G.quizDomain = id;
        startQuiz({ domain: id, level: S.unlockedLevel(id), count: G.quizCount || 10,
          title: d.icon + ' ' + d.name });
        break;
      }
      case 'search-go-cat': {
        G.microCat = id;
        openMicro({ list: allMicro().filter(q => q.d === id) });
        break;
      }
      case 'search-play-item': {
        const k = el.dataset.k, i = Number(el.dataset.i);
        const q = k === 'quiz' ? allQuiz()[i] : allMicro()[i];
        if (!q) break;
        if (k === 'micro') openMicro({ list: [q], idx: 0 });
        else startQuiz({ domain: q.d, level: q.l, count: 1, list: [q], title: '🔍 Question recherchée' });
        break;
      }
      case 'score-period': G.scorePeriod = id; render(); break;
      case 'go-quiz': go('quiz'); break;
      case 'go-micro': G.microLive = false; go('micro'); break;
      case 'defi-jour': startQuiz({ domain: 'mixte', level: 3, count: 10, mode: 'defi', title: '⚡ Défi du jour' }); break;
      case 'islam-jour': startQuiz({ domain: 'islam', level: 3, count: 5, mode: 'classique', title: '☪️ Question islamique du jour' }); break;
      case 'auto-next-toggle': {
        const s = S.get().settings; s.autoNext = !s.autoNext;
        if (s.autoNext && !s.timer) s.timer = true;
        S.save(); render();
        if (G.game && !G.game.finished) {
          if (G.game.answered) scheduleAutoNext(); else startQuestionTimer();
        }
        KQToast(s.autoNext ? 'Mode Automatique activé : passage auto après ' + s.timerSec + ' s' : 'Mode Automatique désactivé');
        break;
      }
      case 'auto-quiz': {
        const s = S.get().settings; s.autoNext = true; s.timer = true; S.save();
        startQuiz({ title: '⚡ Mode Automatique' });
        break;
      }
      case 'chrono': startQuiz({ domain: 'mixte', level: 3, count: 60, mode: 'chrono', title: '⏱️ Mode Chrono' }); break;
      case 'duel': startQuiz({ domain: 'mixte', level: 3, count: 10, mode: 'duel', title: '🤝 Duel à deux' }); break;
      case 'live-quiz': startQuiz({ domain: 'mixte', level: 3, count: 10, mode: 'live', title: '📺 Mode Live' }); break;
      case 'ramadan': G.quizDomain = 'islam'; G.quizLevel = 3; startQuiz({ domain: 'islam', level: 3, count: 10, mode: 'ramadan', title: '☪️ Quiz Ramadan' }); break;
      case 'examens': G.quizDomain = 'examens'; G.quizLevel = 3; go('quiz'); break;
      case 'exam-sim':
        startQuiz({ domain:'examens', level:3, count:Math.min(35, allQuiz().filter(q => q.d === 'examens').length),
          mode:'examen', title:'📝 Simulateur d’examen', examDuration:90 });
        if (window.KQFeatures) KQFeatures.startExamTimer(G.game);
        break;
      case 'dioula': go('dioula'); break;
      case 'rewards': go('rewards'); break;
      case 'about': go('about'); break;
      case 'host': go('host'); break;

      /* Sélecteur quiz */
      case 'quiz-options': G.quizDomain = G.quizDomain || 'culture-generale'; G.quizOptions = !G.quizOptions; go('quiz'); break;
      case 'pick-domain': {
        if (G.quizOptions && id !== 'mixte') {
          G.quizDomain = id; G.quizSub = ''; go('quiz'); break;
        }
        G.quizDomain = id; G.quizOptions = false;
        const sub = id === 'islam' ? G.islamSub : (id === 'examens' ? G.examSub : '');
        startQuiz({ domain: id, level: Math.max(3, G.quizLevel || 3), count: G.quizCount || 10,
          sub, mode: id === 'examens' ? 'examen' : 'classique' });
        break;
      }
      case 'pick-level': G.quizLevel = Number(id); go('quiz'); break;
      case 'pick-count': G.quizCount = Number(id); go('quiz'); break;
      case 'start-quiz': {
        G.quizOptions = false;
        const sub = ($('islam-sub') && $('islam-sub').value) || ($('exam-sub') && $('exam-sub').value) || ($('quiz-sub') && $('quiz-sub').value) || '';
        G.quizSub = sub;
        const dom = G.quizDomain || 'mixte';
        startQuiz({ domain: dom, level: Math.max(3, G.quizLevel || 3), count: G.quizCount || 10,
          sub, mode: dom === 'examens' ? 'examen' : 'classique' });
        break;
      }
      case 'answer': answerQuestion(Number(id)); break;
      case 'next-question':
        if (el.dataset.duelSwitch === '1' && G.game) G.game.duelSwitchPending = true;
        nextQuestion(); break;
      case 'quit-game': go('quiz'); break;
      case 'replay': { const c = Object.assign({}, G.game.cfg); startQuiz(c); break; }
      case 'next-level': { const c = Object.assign({}, G.game.cfg, { level: G.game.cfg.level + 1 }); startQuiz(c); break; }
      case 'dl-question': {
        if (G.game && G.game.qs[G.game.idx] && window.KQImg) KQImg.fromQuiz(G.game.qs[G.game.idx], domain(G.game.qs[G.game.idx].d));
        break;
      }
      case 'dl-micro': {
        if (G.micro && G.micro.list[G.micro.idx] && window.KQImg) KQImg.fromMicro(G.micro.list[G.micro.idx]);
        break;
      }
      case 'speak-question': {
        const q = G.game && G.game.qs[G.game.idx];
        if (q) A.speak(q.q + '. ' + q.a.map((x,i) => 'Réponse ' + 'ABCD'[i] + ' : ' + x).join('. '), S.get().settings.speechRate);
        break;
      }
      case 'share-score': shareModal({ title: 'Kuibiert Quiz', big: G.game ? G.game.correct + '/' + G.game.total : S.get().points + ' pts',
        sub: 'Score validé sur Kuibiert Quiz — Quiz & Micro-trottoir !' }); break;

      /* Micro-trottoir */
      case 'micro-go': G.microCat = id; G.microType = ''; go('micro'); openMicro({ list: microList(id, '') }); break;
      case 'micro-type': G.microType = id; go('micro'); break;
      case 'micro-cat': G.microCat = id; go('micro'); break;
      case 'micro-browse': G.microBrowse = !G.microBrowse; go('micro'); break;
      case 'micro-random': openMicro({ list: microList() }); break;
      case 'micro-live': openMicro({ list: microList(), live: true }); break;
      case 'micro-open': openMicro({ list: microList(), id }); break;
      case 'micro-favs': {
        const favs = allMicro().filter(q => S.isFavorite(mid(q)));
        if (!favs.length) { KQToast('Aucun favori : clique sur ⭐ pendant une question.'); break; }
        openMicro({ list: favs, live: G.microLive });
        break;
      }
      case 'micro-add': go('host'); KQToast('🔐 Déverrouille l’espace animateur avec le code secret pour ajouter une question.'); break;
      case 'micro-back': go('micro'); break;
      case 'micro-reveal': {
        const m = G.micro, q = m && m.list[m.idx]; if (!m || !q) break;
        m.revealed = true; A.flip();
        const card = $('flip-card'), back = $('flip-back');
        if (card) card.classList.add('flipped');
        if (back) back.innerHTML = `<div class="eyebrow mb">Réponse correcte</div>
          <div class="micro-answer">${esc(q.a)}</div>
          <div class="explain mt"><b>Explication :</b> ${esc(microExplain(q))}</div>
          ${q.t !== 'debat' && q.tip ? `<div class="host-tip mt">💡 <b>Astuce animateur :</b> ${esc(q.tip)}</div>` : ''}`;
        break;
      }
      case 'micro-result': {
        const m = G.micro; if (!m) break;
        const ok = id === 'ok';
        ok ? A.correct() : A.wrong();
        S.recordMicro({ ok, id: mid(m.list[m.idx]) });
        KQToast(ok ? '✓ Réussi ! +5 points' : '✗ Raté — on continue !');
        if (ok && S.get().microSession.ok % 5 === 0) FX.burst(45);
        m.lastResult = id;
        render();
        if (window.KQEnhance && KQEnhance.afterMicroResult) KQEnhance.afterMicroResult();
        break;
      }
      case 'micro-fav-toggle': {
        const m = G.micro; if (!m) break;
        const on = S.toggleFavorite(mid(m.list[m.idx]));
        KQToast(on ? '⭐ Ajoutée à la session du jour' : 'Retirée des favoris');
        render(); break;
      }
      case 'speak-micro': {
        const m = G.micro, q = m && m.list[m.idx];
        if (q) A.speak(q.q + (m.revealed ? '. Réponse : ' + q.a + '. Explication : ' + microExplain(q) : ''), S.get().settings.speechRate);
        break;
      }
      case 'share-micro': {
        const q = G.micro && G.micro.list[G.micro.idx];
        if (q) shareModal({ title: 'Micro-trottoir · Kuibiert Quiz', big: q.q.slice(0, 60), sub: 'Une question à poser dans la rue par Kuibiert 21 !' });
        break;
      }
      case 'micro-next': {
        const m = G.micro; if (!m) break;
        m.revealed = false;
        m.idx = (m.idx + 1) % m.list.length;
        render(); break;
      }

      /* Profil */
      case 'avatar': {
        const s = S.get(); s.account.avatar = id; delete s.account.photo; S.save(); render(); break;
      }
      case 'save-account': {
        const s = S.get();
        s.account.name = ($('acc-name').value || 'Joueur Kuibiert').trim().slice(0, 30);
        s.account.phone = ($('acc-phone').value || '').trim().slice(0, 25);
        s.account.photo = ($('acc-photo').value || '').trim().slice(0, 400);
        S.save(); KQToast('✅ Profil enregistré'); render(); break;
      }
      case 'export-account': {
        const code = S.exportCode();
        try { await navigator.clipboard.writeText(code); KQToast('📋 Code de sauvegarde copié !'); }
        catch (_) { modal('📋 Code de sauvegarde', `<textarea rows="5" style="width:100%" readonly>${esc(code)}</textarea><p class="tiny muted">Copie ce code pour restaurer ton profil sur un autre téléphone.</p>`); }
        break;
      }
      case 'import-account': modal('📥 Restaurer un compte', `
        <div class="field"><label>Colle ton code de sauvegarde</label><textarea id="imp-code" rows="5" placeholder="Code…”"></textarea></div>
        <button class="btn btn-primary btn-block" data-act="import-do">Restaurer</button>`); break;
      case 'import-do': {
        const ok = S.importCode($('imp-code').value);
        closeModal(); KQToast(ok ? '✅ Profil et progression restaurés !' : '❌ Code invalide');
        applySettings(); render(); break;
      }
      case 'kids-toggle': {
        const s = S.get(); s.settings.kids = !s.settings.kids; S.save(); applySettings(); render();
        KQToast(s.settings.kids ? '🧸 Mode enfants activé' : 'Mode enfants désactivé'); break;
      }
      case 'dioula-quiz': dioulaQuiz(); break;
      case 'speak-word': A.speak(id, S.get().settings.speechRate); break;

      /* Paramètres */
      case 'couples-play': {
        const list = allMicro().filter(q => id === 'all'
          ? (q.d === 'action-verite-copains' || q.d === 'action-verite-maries')
          : q.d === id);
        openMicro({ list }); break;
      }
      case 'settings': settingsModal(); break;
      case 'set-toggle': {
        const key = id, s = S.get().settings; s[key] = !s[key];
        A.setEnabled(s.sound); A.setVibrate(s.vibrate); A.setVolume(s.volume); A.setVoice(s.voice || 'homme'); A.setVoiceURI(s.voiceURI || '');
        if (key === 'diceSound' && window.KQDice && KQDice.setSound) KQDice.setSound(s.diceSound);
        if (key === 'diceSound') KQToast(s.diceSound ? '🔊 Son du dé activé' : '🔇 Son du dé coupé', 2200);
        if (key === 'autoNext' && s.autoNext && !s.timer) s.timer = true;
        if (key === 'timer' && !s.timer && s.autoNext) { s.autoNext = false; clearAutoNext(); }
        if (key === 'notifications' && s.notifications && 'Notification' in window) {
          try { const p = await Notification.requestPermission(); if (p !== 'granted') { s.notifications = false; KQToast('Autorisation de notification refusée'); } } catch (_) {}
        }
        S.save(); syncSettingsUI();
        if (key === 'kids') { applySettings(); render(); }
        if (key === 'autoNext') {
          if (G.game && !G.game.answered && !G.game.finished && !G.game.cfg.mode.match(/chrono|live|examen|revision/)) startQuestionTimer();
          else if (G.game && G.game.answered) scheduleAutoNext();
          KQToast(s.autoNext ? 'Mode Automatique activé : ' + s.timerSec + ' s par question' : 'Mode Automatique désactivé');
        }
        break;
      }
      case 'set-timer': {
        S.get().settings.timerSec = Number(id); S.save(); syncSettingsUI();
        if (G.game && !G.game.answered && !G.game.finished && autoNextAllowed(G.game)) startQuestionTimer();
        break;
      }
      case 'set-theme': S.get().settings.theme = id; S.save(); applySettings(); syncSettingsUI(); break;
      case 'pick-voice': S.get().settings.voice = id === 'femme' ? 'femme' : 'homme'; S.save(); applySettings(); syncSettingsUI(); KQToast('Voix off : ' + (id === 'femme' ? 'femme' : 'homme')); break;
      case 'test-voice': A.playSample(id); break;
      case 'test-tts': A.sampleSpeak(S.get().settings.speechRate); break;
      case 'set-size': S.get().settings.textSize = id; S.save(); applySettings(); syncSettingsUI(); break;
      case 'reset-progress': modal('⚠️ Confirmation', `<p class="small muted">Cette action efface définitivement points, niveaux, badges, historique et questions personnalisées sur cet appareil.</p>
        <div class="btn-row"><button class="btn btn-red" data-act="reset-confirm">Oui, tout effacer</button>
        <button class="btn" data-act="close-modal">Annuler</button></div>`); break;
      case 'reset-confirm': S.reset(); applySettings(); closeModal(); go('accueil'); KQToast('Progression réinitialisée'); break;

      /* Partage */
      case 'close-modal': closeModal(); break;
      case 'close-modal-bg': if (e.target === el) closeModal(); break;
      case 'share-wa': {
        const sh = G.modal && G.modal.share;
        if (sh) window.open('https://wa.me/?text=' + encodeURIComponent(shareText(sh)), '_blank', 'noopener');
        break;
      }
      case 'share-fb': {
        const sh = G.modal && G.modal.share;
        if (sh) window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent('https://kuibiert21.vercel.app') + '&quote=' + encodeURIComponent(shareText(sh)), '_blank', 'noopener');
        break;
      }
      case 'share-copy': {
        const sh = G.modal && G.modal.share;
        if (sh) { try { await navigator.clipboard.writeText(shareText(sh)); KQToast('📋 Texte copié !'); } catch (_) { KQToast(shareText(sh), 5000); } }
        break;
      }
      case 'share-tiktok': {
        const sh = G.modal && G.modal.share;
        if (sh) { try { await navigator.clipboard.writeText(shareText(sh)); } catch (_) {}
          window.open('https://www.tiktok.com/@kuibiert21', '_blank', 'noopener');
          KQToast('🎵 Texte copié : colle-le dans ta vidéo TikTok !'); }
        break;
      }
      case 'share-download': {
        const sh = G.modal && G.modal.share;
        if (sh) { const a = document.createElement('a'); a.href = sh.url; a.download = 'kuibiert-quiz-score.png'; a.click(); }
        break;
      }

      /* Espace animateur */
      case 'host-login': {
        const code = ($('host-code').value || '').trim().toUpperCase();
        const expected = (S.get().host && S.get().host.code) || DEFAULT_HOST_CODE;
        if (code === expected) { G.hostAuth = true; A.unlock(); render(); KQToast('🔓 Espace animateur ouvert'); }
        else { A.wrong(); KQToast('❌ Code secret incorrect'); }
        break;
      }
      case 'share-badge': {
        const bd = S.BADGES.find(x => x.id === id);
        if (bd) shareModal({ title: 'Badge Kuibiert Quiz', big: bd.icon + ' ' + bd.name, sub: 'J’ai débloqué le badge « ' + bd.name + ' » sur Kuibiert Quiz !' });
        break;
      }
      case 'challenge-create-async': { const g = E().getGame(); if (g) KQToast('Défi asynchrone prêt'); break; }
      case 'challenge-create': {
        const g = G.game; if (!g) break;
        const seed = (Date.now() % 1000000) + Math.floor(Math.random() * 999);
        const payload = { d: g.cfg.domain, l: g.cfg.level || 1, c: g.correct, n: g.qs.length, s: seed, t: S.get().account.name };
        const code = 'KQ1-' + btoa(unescape(encodeURIComponent(JSON.stringify(payload)))).replace(/=+$/, '');
        const s = S.get();
        const link = location.origin + location.pathname + '?challenge=' + encodeURIComponent(code);
        S.cloudPost('/api/challenge', { action: 'create', code, owner: s.account.name, target: g.correct,
          count: g.qs.length, domain: g.cfg.domain, level: g.cfg.level || 3, seed, title: g.cfg.title || 'Défi Kuibiert Quiz' }).catch(() => {});
        s.challenges = s.challenges || [];
        s.challenges.unshift({ code, owner: s.account.name, target: g.correct, count: g.qs.length,
          domain: g.cfg.domain, level: g.cfg.level || 3, seed, attempts: [], date: new Date().toISOString() });
        S.save();
        modal('🤝 Défier un ami', `<p class="small muted">Envoie ce code à un ami : il jouera <b>les mêmes questions</b> et devra battre ton score de <b>${g.correct}/${g.qs.length}</b> !</p>
          <div class="field"><label>Code du défi</label><input id="ch-code" readonly value="${esc(code)}"></div>
          <div class="field"><label>Lien direct</label><input id="ch-link" readonly value="${esc(link)}"></div>
          <div class="btn-row"><button class="btn btn-primary btn-sm" data-act="challenge-copy">📋 Copier le code</button>
          <button class="btn btn-sm btn-turq" data-act="challenge-status" data-id="${esc(code)}">Voir le comparatif</button></div>`);
        break;
      }
      case 'challenge-copy': {
        const code = $('ch-code').value;
        try { await navigator.clipboard.writeText(code); KQToast('📋 Code copié !'); }
        catch (_) { KQToast(code, 7000); }
        break;
      }
      case 'challenge-accept': modal('🤝 Recevoir un défi', `
        <div class="field"><label>Code reçu de ton ami</label><input id="ch-input" placeholder="KQ1-…"></div>
        <button class="btn btn-turq btn-block" data-act="challenge-play">Relever le défi →</button>`); break;
      case 'challenge-play': {
        try {
          const raw = $('ch-input').value.trim().replace(/^KQ1-/, '');
          const p = JSON.parse(decodeURIComponent(escape(atob(raw))));
          const target = Number(p.c), count = Math.min(20, Math.max(5, Number(p.n) || 10));
          startQuiz({ domain: p.d || 'mixte', level: Math.max(3, Number(p.l) || 3), count, seed: Number(p.s) || 7,
            title: '🤝 Défi de ' + (p.t || 'un ami'), challengeTarget: target });
          KQToast('🎯 Objectif : battre ' + target + ' bonnes réponses !');
        } catch (_) { A.wrong(); KQToast('❌ Code de défi invalide'); }
        break;
      }
      case 'host-code': {
        const nc = ($('host-newcode').value || '').trim();
        if (nc.length < 4) { KQToast('Le code doit contenir au moins 4 caractères.'); break; }
        const st = S.get(); st.host.code = nc.toUpperCase(); S.save();
        $('host-newcode').value = ''; KQToast('🔑 Code secret mis à jour'); break;
      }
      case 'host-logout': G.hostAuth = false; go('accueil'); break;
      case 'host-add-form': G.hostFormKind = id; $('host-form').innerHTML = hostFormHTML(id); render(); break;
      case 'host-save-quiz': {
        const q = ($('hq-q').value || '').trim();
        const a = [0,1,2,3].map(i => ($('hq-a' + i).value || '').trim());
        if (!q || a.some(x => !x)) { KQToast('Remplis la question et les 4 propositions.'); break; }
        S.addCustom('quiz', { d: $('hq-dom').value, l: Number($('hq-l').value), q, a,
          c: Number($('hq-c').value), e: ($('hq-e').value || 'Question ajoutée par l’animateur Kuibiert 21.').trim(),
          sub: '', tag: 'Question de l’animateur', src: 'Kuibiert 21' });
        KQToast('✅ Question quiz ajoutée !'); render(); break;
      }
      case 'host-save-micro': {
        const q = ($('hq-q').value || '').trim(), ans = ($('hq-a').value || '').trim();
        if (!q || !ans) { KQToast('Remplis la question et la réponse.'); break; }
        S.addCustom('micro', { d: $('hq-cat').value, t: $('hq-type').value, diff: 'moyen', q, a: ans,
          tip: ($('hq-tip').value || 'Relance la personne avec le sourire.').trim() });
        KQToast('✅ Question micro-trottoir ajoutée !'); render(); break;
      }
      case 'host-del': S.removeCustom(el.dataset.kind, id); KQToast('Question supprimée'); render(); break;
      case 'host-reward-form': {
        $('host-reward').innerHTML = `<div class="field mt"><label>Nom du cadeau / défi</label><input id="hr-name" placeholder="Ex. 1 000 FCFA Wave — Live du dimanche"></div>
          <div class="field"><label>Règle affichée au public</label><input id="hr-rule" placeholder="Conditions de participation"></div>
          <button class="btn btn-sm btn-primary" data-act="host-save-reward">Enregistrer la récompense</button>`;
        break;
      }
      case 'host-save-reward': {
        const name = ($('hr-name').value || '').trim(), rule = ($('hr-rule').value || '').trim();
        if (!name) break;
        const s = S.get(); s.host.rewards.unshift({ name, rule: rule || 'Validation par Inza COULIBALY — Kuibiert 21' });
        S.save(); KQToast('🎁 Récompense enregistrée'); break;
      }
    }
  }
  document.addEventListener('click', handleAction);

  /* Volume & vitesse en direct */
  document.addEventListener('input', e => {
    if (e.target.id === 'set-volume') {
      const v = Number(e.target.value) / 100; S.get().settings.volume = v; A.setVolume(v);
      const l = $('vol-label'); if (l) l.textContent = e.target.value + '%'; S.save();
    } else if (e.target.id === 'set-rate') {
      const v = Number(e.target.value) / 10; S.get().settings.speechRate = v;
      const l = $('rate-label'); if (l) l.textContent = v.toFixed(1) + '×'; S.save();
    } else if (e.target.id === 'kq-zoom-range' && window.KQDice && KQDice.setZoom) {
      KQDice.setZoom(Number(e.target.value) / 100);
    }
  });
  document.addEventListener('change', e => {
    if (e.target && (e.target.id === 'quiz-sub' || e.target.id === 'islam-sub' || e.target.id === 'exam-sub')) {
      G.quizSub = e.target.value;
      return;
    }
    if (e.target.id !== 'set-voice-sys') return;
    const v = e.target.value || '';
    S.get().settings.voiceURI = v; A.setVoiceURI(v); S.save();
    const label = e.target.selectedOptions && e.target.selectedOptions[0] ? e.target.selectedOptions[0].textContent : 'Automatique';
    KQToast('Voix de lecture : ' + label);
  });
  window.addEventListener('kq:voiceschanged', () => {
    const sel = $('set-voice-sys');
    if (sel) sel.innerHTML = voiceSelectHTML();
  });

  /* Boutons de la barre supérieure */
  let lastSoundToggle = 0;
  $('btn-sound').addEventListener('click', () => {
    const now = Date.now();
    if (now - lastSoundToggle < 350) return; // ignore les doubles clics tactiles
    lastSoundToggle = now;
    const s = S.get().settings; s.sound = !s.sound; A.setEnabled(s.sound); S.save(); applySettings();
    KQToast(s.sound ? '🔊 Sons activés' : '🔇 Sons coupés', 2600, 'sound');
  });
  $('btn-theme').addEventListener('click', () => {
    const s = S.get().settings; s.theme = s.theme === 'dark' ? 'light' : 'dark'; S.save(); applySettings();
  });
  $('btn-settings').addEventListener('click', settingsModal);
  $('btn-search').addEventListener('click', () => openSearchModal());

  function applySettings() {
    const s = S.get().settings;
    document.documentElement.dataset.theme = s.theme;
    document.documentElement.dataset.textSize = s.textSize;
    document.documentElement.dataset.kids = String(!!s.kids);
    document.body.classList.toggle('kids-on', !!s.kids);
    A.setEnabled(s.sound); A.setVibrate(s.vibrate); A.setVolume(s.volume); A.setVoice(s.voice || 'homme'); A.setVoiceURI(s.voiceURI || '');
    $('btn-sound').classList.toggle('off', !s.sound);
    if (window.KQIcons) {
      $('btn-sound').innerHTML = window.KQIcons.svg(s.sound ? 'sound' : 'mute');
      $('btn-theme').innerHTML = window.KQIcons.svg(s.theme === 'dark' ? 'moon' : 'sun');
      $('btn-search').innerHTML = window.KQIcons.svg('search');
    } else {
      $('btn-sound').textContent = s.sound ? '🔊' : '🔇';
      $('btn-theme').textContent = s.theme === 'dark' ? '🌙' : '☀️';
      $('btn-search').textContent = '🔍';
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = s.theme === 'dark' ? '#0a0d22' : '#f2f5fb';
  }

  /* Rappels de notifications (local, désactivables) */
  let notifiedDay = '';
  function checkNotifications() {
    const s = S.get();
    if (!s.settings.notifications || !('Notification' in window) || Notification.permission !== 'granted') return;
    const d = S.today(), now = new Date();
    if (notifiedDay === d || now.getHours() < 9) return;
    notifiedDay = d;
    try { new Notification('Kuibiert Quiz ⭐', { body: 'Ton Défi du jour et ta question islamique du jour t’attendent !' }); } catch (_) {}
  }

  /* ---------- Démarrage ---------- */
  function boot() {
    applySettings();
    const bi = $('btn-install'); if (bi) bi.addEventListener('click', () => KQFeatures.action('install-app', '', bi));
    window.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault(); openSearchModal(); return;
      }
      if (!KQFeatures || !['#live','#live16'].includes(location.hash.split('?')[0])) return;
      if (e.target && ['INPUT','TEXTAREA'].includes(e.target.tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); KQFeatures.action('live-reveal'); }
      else if (e.code === 'ArrowRight') KQFeatures.action('live-next');
      else if (e.code === 'ArrowLeft') KQFeatures.action('live-prev');
      else if (e.key === '1') KQFeatures.action('live-ok');
      else if (e.key === '2') KQFeatures.action('live-bad');
      else if (e.key.toLowerCase() === 'c') KQFeatures.action('live-chroma');
    });
    window.KQDice && KQDice.init();
    window.KQFeatures && KQFeatures.init();
    window.KQAI && KQAI.init();
    window.KQScene3D && KQScene3D.init();
    FX.initTilt();
    const hash = location.hash.replace('#', '');
    G.route = hash || 'accueil';
    render();
    setTimeout(() => { const sp = $('splash'); if (sp) sp.classList.add('done'); }, 1150);
    setInterval(checkNotifications, 60000); checkNotifications();
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }
  window.KQApp = { go, startQuiz, openMicro, startVoiceAI, stopVoice, shareModal, render, modal, closeModal, openModal,
    allQuiz, allMicro, applySettings, LEVELS, domain, category, gameType, esc, printSheet,
    getGame: () => G.game, getMicro: () => G.micro, action: dispatch, getPeriod: () => G.scorePeriod || 'week', finishGame, setGameQs: qs => { if (G.game) { G.game.qs = qs; G.game.idx = 0; G.game.correct = 0; G.game.points = 0; G.game.attempted = 0; G.game.detail = []; G.game.choices = []; G.game.answered = false; G.game.finished = false; } } };

  // Hauteur réelle de la barre basse (varie selon la largeur et les libellés sur 2 lignes)
  // -> sert à décaler le bouton IA au-dessus de la barre et à dégager la fin des pages.
  function syncNavHeight() {
    const nav = document.querySelector('.bottom-nav-inner');
    if (!nav) return;
    const h = Math.ceil(nav.getBoundingClientRect().height) + 8;
    document.documentElement.style.setProperty('--nav-h', h + 'px');
  }
  window.addEventListener('resize', syncNavHeight);
  window.addEventListener('orientationchange', syncNavHeight);
  document.addEventListener('DOMContentLoaded', () => {
    syncNavHeight();
    if (window.ResizeObserver) { const ro = new ResizeObserver(syncNavHeight); const n = document.querySelector('.bottom-nav-inner'); if (n) ro.observe(n); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
