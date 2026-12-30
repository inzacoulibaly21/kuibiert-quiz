/* ==========================================================================
   KUIBIERT QUIZ — État, progression, badges et sauvegarde locale
   Tout est conservé dans localStorage (fonctionne hors ligne)
   ========================================================================== */
window.KQState = (() => {
  const KEY = 'kuibiert_quiz_v1';
  const today = () => new Date().toISOString().slice(0, 10);
  const clone = o => JSON.parse(JSON.stringify(o));

  const DEFAULT = {
    version: 2,
    account: { name: 'Joueur Kuibiert', avatar: '🦁', phone: '', createdAt: new Date().toISOString() },
    points: 0, coins: 50, stars: 0, streak: 0, lastPlayDay: '',
    levelDone: {},           // "domaine:niveau" -> meilleur taux (0..1)
    stats: { totalAnswered: 0, totalCorrect: 0, games: 0, byDomain: {}, byCategory: {}, microOk: 0, microFail: 0 },
    badges: [],
    history: [],             // 60 dernières parties
    favorites: [],           // identifiants de questions micro favorites
    customQuiz: [],          // questions ajoutées par l'animateur
    customMicro: [],
    microSession: { date: today(), asked: 0, ok: 0, fail: 0, ids: [] },
    settings: { sound: true, diceSound: true, vibrate: true, volume: .7, timer: true, timerSec: 20, theme: 'dark',
      textSize: 'normal', notifications: false, speechRate: 1, kids: false, voice: 'homme', voiceURI: '',
      lowData: false, autoRead: false, chroma: false, liveTimer: 10, examTimer: true, autoNext: false },
    host: { rewards: [], draws: [] },
    course: {},             // progression des parcours d'apprentissage
    reviews: {},            // répétition espacée : clé question -> {interval, due, ok, fail}
    reports: [],            // signalements d'erreurs par les joueurs
    cloud: { url: '', enabled: false, lastSync: '', session: '', user: null },
    animators: [],          // animateurs invités (PIN distinct du code propriétaire)
    wheel: { prizes: [
      { name: '1 000 FCFA Wave', weight: 1, color: '#e5b53d' },
      { name: '500 FCFA Orange', weight: 2, color: '#14c8b0' },
      { name: 'Badge Live ⭐', weight: 3, color: '#7c5cff' },
      { name: 'Rejouer !', weight: 3, color: '#008f6a' },
      { name: '1 000 FCFA Wave', weight: 1, color: '#f7d778' },
      { name: '50 pièces 🪙', weight: 4, color: '#ec4899' }
    ], history: [] },
    contests: [],           // concours scolaires / communautaires
    commune: '',            // commune pour le défi local
    frames: ['classic'],    // cadres d'avatar virtuels débloqués
    equippedFrame: 'classic',
    audioNotes: {},         // enregistrements vocaux natifs (dioula / prononciation)
    salon: { code: '', host: true },
    quizDone: {},           // clé question -> dernier resultat (adaptatif / équilibrage)
    bestStreak: 0,          // meilleure série de bonnes réponses en une partie
    mastery: {},            // domaine -> { answered, correct, level, updated }
    pollCount: 0,           // nombre de sondages animés
    tourCount: 0,           // nombre de tournées terminées
    suggestions: [],        // suggestions de questions micro (modération)
    microStats: { sessions: [], byTheme: {}, misses: {}, interviews: [] },
    aiTasks: [],            // tâches autonomes planifiées (assistant KQ IA)
    aiLog: []               // journal des exécutions en absence / en ligne
  };

  let s = load();
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return clone(DEFAULT);
      const parsed = JSON.parse(raw);
      return Object.assign(clone(DEFAULT), parsed, {
        account: Object.assign(clone(DEFAULT.account), parsed.account || {}),
        stats: Object.assign(clone(DEFAULT.stats), parsed.stats || {}),
        settings: Object.assign(clone(DEFAULT.settings), parsed.settings || {}),
        host: Object.assign(clone(DEFAULT.host), parsed.host || {}),
        microSession: Object.assign(clone(DEFAULT.microSession), parsed.microSession || {}),
        microStats: Object.assign(clone(DEFAULT.microStats), parsed.microStats || {}),
        quizDone: parsed.quizDone || {}, mastery: parsed.mastery || {},
        aiTasks: parsed.aiTasks || [], aiLog: parsed.aiLog || []
      });
    } catch (_) { return clone(DEFAULT); }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) {}
  }
  function get() { return s; }

  /* --- Date / série quotidienne --- */
  function daySeed(str = today()) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  }
  function markActivity() {
    const d = today();
    if (s.lastPlayDay === d) return;
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yd = y.toISOString().slice(0, 10);
    s.streak = (s.lastPlayDay === yd) ? s.streak + 1 : 1;
    s.lastPlayDay = d;
    checkBadges(); save();
  }

  /* --- Niveaux : déblocage à partir de 7 bonnes réponses sur 10 (≥ 70 %) --- */
  function unlockedLevel(domainId) {
    let lvl = 1;
    for (let l = 1; l <= 5; l++) {
      if ((s.levelDone[domainId + ':' + l] || 0) >= .7) lvl = l + 1;
      else break;
    }
    return lvl;
  }
  function recordLevel(domainId, level, correct, total) {
    const k = domainId + ':' + level, ratio = total ? correct / total : 0;
    const before = unlockedLevel(domainId);
    if (ratio > (s.levelDone[k] || 0)) s.levelDone[k] = ratio;
    const after = unlockedLevel(domainId);
    if (after > before) { window.KQAudio && KQAudio.unlock(); window.KQToast && KQToast('🔓 Nouveau niveau débloqué : Niveau ' + after + ' !'); }
    return after > before;
  }

  /* --- Enregistrement d'une partie --- */
  function recordGame({ mode, domain, level, correct, total, points, stars, seconds, detail = [] }) {
    markActivity();
    s.stats.games++;
    s.stats.totalAnswered += total;
    s.stats.totalCorrect += correct;
    s.points += points;
    s.coins += Math.max(2, Math.round(points / 12));
    s.stars += stars || 0;
    if (domain && domain !== 'mixte') {
      const d = s.stats.byDomain[domain] || { answered: 0, correct: 0, games: 0 };
      d.answered += total; d.correct += correct; d.games++;
      s.stats.byDomain[domain] = d;
      if (level) recordLevel(domain, level, correct, total);
    }
    detail.forEach(x => {
      const k = x.domain || domain || 'mixte';
      const d = s.stats.byDomain[k] || { answered: 0, correct: 0, games: 0, missed: [] };
      d.answered++; if (x.ok) d.correct++;
      else { d.missed = d.missed || []; d.missed.push(x.q); if (d.missed.length > 8) d.missed.shift(); }
      s.stats.byDomain[k] = d;
    });
    s.history.unshift({ date: new Date().toISOString(), mode, domain, level, correct, total,
      points, stars, seconds });
    if (s.history.length > 60) s.history.length = 60;
    checkBadges(); save();
  }

  function recordMicro({ ok, id }) {
    markActivity();
    const sess = s.microSession;
    if (sess.date !== today()) { s.microSession = { date: today(), asked: 0, ok: 0, fail: 0, ids: [] }; }
    const t = s.microSession;
    t.asked++;
    if (ok) { t.ok++; s.stats.microOk++; s.coins += 2; s.points += 5; }
    else { t.fail++; s.stats.microFail++; }
    if (id && !t.ids.includes(id)) t.ids.push(id);
    checkBadges(); save();
  }

  /* --- Badges --- */
  const BADGES = [
    { id:'first', icon:'🎯', name:'Premier quiz', desc:'Terminer une première partie' },
    { id:'c10', icon:'⭐', name:'10 bonnes réponses', desc:'Cumuler 10 bonnes réponses' },
    { id:'c100', icon:'🌟', name:'100 bonnes réponses', desc:'Cumuler 100 bonnes réponses' },
    { id:'c500', icon:'💎', name:'Maître du savoir', desc:'Cumuler 500 bonnes réponses' },
    { id:'streak3', icon:'🔥', name:'Série de 3 jours', desc:'Jouer 3 jours de suite' },
    { id:'daily', icon:'🏅', name:'Champion du jour', desc:'Réussir le Défi du jour (≥ 8/10)' },
    { id:'expert', icon:'👑', name:'Expert d’un domaine', desc:'Valider le niveau 6 d’un domaine' },
    { id:'micro20', icon:'🎤', name:'Voix de la rue', desc:'20 réussites en micro-trottoir' },
    { id:'ramadan', icon:'☪️', name:'Savant du Ramadan', desc:'Terminer un Quiz Ramadan' },
    { id:'duel', icon:'🤝', name:'Esprit de duel', desc:'Terminer un duel à deux' },
    { id:'kids', icon:'🧸', name:'Petit génie', desc:'10 bonnes réponses en mode enfants' },
    { id:'collector', icon:'💫', name:'Collectionneur', desc:'Ajouter 5 favoris micro-trottoir' },
    { id:'streak10', icon:'🔥', name:'Série de 10', desc:'Enchaîner 10 bonnes réponses d’affilée' },
    { id:'perfect', icon:'💎', name:'Sans faute', desc:'Réussir 10/10 sans erreur' },
    { id:'islam100', icon:'☪️', name:'Savant du Coran', desc:'Cumuler 100 bonnes réponses Islam' },
    { id:'street10', icon:'🎤', name:'Tournée réussie', desc:'Terminer une tournée avec ≥ 8/10' },
    { id:'pollstar', icon:'🗳️', name:'Voix du public', desc:'Animer 5 sondages en direct' }
  ];
  function checkBadges() {
    const award = id => { if (!s.badges.includes(id)) { s.badges.push(id); window.KQToast && KQToast('🏆 Badge débloqué : ' + (BADGES.find(b => b.id === id) || {}).name); } };
    const c = s.stats.totalCorrect;
    if (s.stats.games >= 1) award('first');
    if (c >= 10) award('c10');
    if (c >= 100) award('c100');
    if (c >= 500) award('c500');
    if (s.streak >= 3) award('streak3');
    if (s.stats.microOk >= 20) award('micro20');
    if (s.favorites.length >= 5) award('collector');
    if (Object.keys(s.levelDone).some(k => k.endsWith(':6') && s.levelDone[k] >= .7)) award('expert');
    if ((s.bestStreak || 0) >= 10) award('streak10');
    if (s.history.some(h => h.total >= 10 && h.correct === h.total)) award('perfect');
    if (((s.stats.byDomain || {}).islam || {}).correct >= 100) award('islam100');
    if ((s.tourCount || 0) >= 1) award('street10');
    if ((s.pollCount || 0) >= 5) award('pollstar');
  }
  function award(id) { if (!s.badges.includes(id)) { s.badges.push(id); save(); } }

  /* --- Favoris (session du jour) --- */
  function toggleFavorite(id) {
    const i = s.favorites.indexOf(id);
    if (i >= 0) s.favorites.splice(i, 1); else s.favorites.push(id);
    checkBadges(); save();
    return i < 0;
  }
  function isFavorite(id) { return s.favorites.includes(id); }

  /* --- Questions personnalisées (espace animateur) --- */
  function addCustom(kind, q) {
    const id = 'custom_' + Date.now().toString(36);
    const item = Object.assign({ id }, q);
    (kind === 'micro' ? s.customMicro : s.customQuiz).push(item);
    save(); return id;
  }
  function removeCustom(kind, id) {
    const arr = kind === 'micro' ? s.customMicro : s.customQuiz;
    const i = arr.findIndex(x => x.id === id);
    if (i >= 0) arr.splice(i, 1);
    save();
  }
  function custom(kind) { return kind === 'micro' ? s.customMicro : s.customQuiz; }

  /* --- Export / import du compte (changement de téléphone) --- */
  function exportCode() {
    const payload = { account: s.account, points: s.points, coins: s.coins, stars: s.stars,
      streak: s.streak, levelDone: s.levelDone, stats: s.stats, badges: s.badges,
      favorites: s.favorites, customQuiz: s.customQuiz, customMicro: s.customMicro };
    return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  }
  function importCode(code) {
    try {
      const obj = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
      s.account = Object.assign(s.account, obj.account || {});
      s.points = obj.points || 0; s.coins = obj.coins || 50; s.stars = obj.stars || 0;
      s.streak = obj.streak || 0; s.levelDone = obj.levelDone || {};
      s.stats = Object.assign(clone(DEFAULT.stats), obj.stats || {});
      s.badges = obj.badges || []; s.favorites = obj.favorites || [];
      s.customQuiz = obj.customQuiz || []; s.customMicro = obj.customMicro || [];
      s.mastery = obj.mastery || {}; s.bestStreak = obj.bestStreak || 0; s.quizDone = obj.quizDone || {};
      s.microStats = Object.assign(clone(DEFAULT.microStats), obj.microStats || {});
      s.suggestions = obj.suggestions || [];
      save(); return true;
    } catch (_) { return false; }
  }
  function reset() { s = clone(DEFAULT); save(); }

  /* --- Répétition espacée des erreurs (J+1, J+3, J+7, J+15, J+30) --- */
  const STEPS = [1, 3, 7, 15, 30];
  function qKey(q) { return (q.d || '') + '|' + (q.q || '').slice(0, 110); }
  function addMissed(q) {
    const k = qKey(q), cur = s.reviews[k] || { interval: 0, due: '', ok: 0, fail: 0, q: q };
    cur.fail++; cur.interval = 0;
    const d = new Date(); d.setDate(d.getDate() + 1); cur.due = d.toISOString().slice(0,10);
    cur.q = q; s.reviews[k] = cur; save();
  }
  function reviewSuccess(q) {
    const k = qKey(q), cur = s.reviews[k] || { interval: 0, due: '', ok: 0, fail: 0, q: q };
    cur.ok++;
    const step = Math.min(STEPS.length - 1, cur.interval);
    cur.interval = step + 1;
    const d = new Date(); d.setDate(d.getDate() + STEPS[step]); cur.due = d.toISOString().slice(0,10);
    s.reviews[k] = cur; save();
  }
  function dueReviews() {
    const t = today();
    return Object.values(s.reviews).filter(r => r.q && (!r.due || r.due <= t));
  }
  function allReviews() { return Object.values(s.reviews).filter(r => r && r.q); }

  /* --- Signalement d'erreur sur une question --- */
  function addReport(kind, q, reason) {
    s.reports.unshift({ id: 'rep_' + Date.now().toString(36), kind, q: String(q).slice(0, 300),
      reason: String(reason || 'Contenu à vérifier').slice(0, 300), date: new Date().toISOString(), resolved: false });
    if (s.reports.length > 200) s.reports.length = 200;
    save();
  }
  function resolveReport(id) { const r = s.reports.find(x => x.id === id); if (r) { r.resolved = true; save(); } }

  /* --- Serveur Kuibiert 21 (optionnel, branchable à tout moment) --- */
  const API_ORIGIN = 'https://kuibiert-quiz-ten.vercel.app';
  function apiPath(path) {
    const [rawPath, qs] = String(path || '/api').split('?');
    let p = rawPath.replace(/^\/api\/?/, '').replace(/\/+$/, '');
    if (!p) p = 'health';
    if (p === 'auth' || p === 'auth/me') p = 'auth';
    return '/api?p=' + encodeURIComponent(p) + (qs ? '&' + qs : '');
  }
  /* En app installée (APK file://, Electron file://, Capacitor capacitor://), /api n'existe pas : on vise l'API publique en CORS */
  function apiUrl(path) {
    const p = apiPath(path);
    const proto = typeof location !== 'undefined' ? location.protocol : '';
    return (proto !== 'http:' && proto !== 'https:') ? API_ORIGIN + p : p;
  }
  async function cloudGet(path) {
    const base = (s.cloud.url || API_ORIGIN).replace(/\/+$/, '');
    if (!s.cloud.enabled || !base) return null;
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 9000);
      const res = await fetch(base + apiPath(path), { signal: ctl.signal });
      clearTimeout(to);
      if (!res.ok) return null;
      return await res.json();
    } catch (_) { return null; }
  }
  async function cloudPost(path, body) {
    const base = (s.cloud.url || '').replace(/\/+$/, '');
    if (!s.cloud.enabled || !base) return null;
    try {
      const res = await fetch(base + apiPath(path), { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body) });
      return res.ok ? await res.json() : null;
    } catch (_) { return null; }
  }

  return { API_ORIGIN, apiUrl, get, save, today, daySeed, markActivity, unlockedLevel, recordLevel, recordGame,
    recordMicro, BADGES, award, toggleFavorite, isFavorite, addCustom, removeCustom, custom,
    apiPath, exportCode, importCode, reset, addMissed, reviewSuccess, dueReviews, allReviews,
    addReport, resolveReport, cloudGet, cloudPost, qKey };
})();
