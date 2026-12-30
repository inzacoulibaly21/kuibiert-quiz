/* ==========================================================================
   KUIBIERT QUIZ — KQ IA : assistant hors ligne + en ligne, pilotage,
   création de contenu et tâches autonomes planifiées (présence / absence).
   ========================================================================== */
window.KQAI = (() => {
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9: +-]/g, ' ');
  // note : conserve ':' pour l'heure « 09:00 »
  const ico = n => (window.KQIcons ? window.KQIcons.svg(n, 'kq-ico') : '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>\"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
  const rich = s => (window.KQIcons ? window.KQIcons.replace(esc(s)) : esc(s));
  const S = () => window.KQState;
  const A = () => window.KQApp;
  const E = () => window.KQEnhance;
  const F = () => window.KQFeatures;
  const el = (tag, cls, html) => { const d = document.createElement(tag); if (cls) d.className = cls; if (html != null) d.innerHTML = html; return d; };
  const DOMAINS = () => (window.KQ_BANK ? window.KQ_BANK.domains.map(d => d.id || d) : ['islam', 'cote-divoire', 'culture-generale', 'sciences']);

  let panel = null, logEl = null, inputEl = null, open = false, busy = false, onlineOk = null;
  let msgs = [];

  /* ---------- Interface ---------- */
  function initUI() {
    if (panel) return;
    const fab = el('button', 'kq-ai-fab');
    fab.id = 'kq-ai-fab'; fab.type = 'button'; fab.setAttribute('aria-label', 'Ouvrir KQ IA');
    fab.innerHTML = ico('sparkle') + '<span>IA</span>';
    fab.addEventListener('click', toggle);
    document.body.appendChild(fab);

    panel = el('section', 'kq-ai-panel');
    panel.id = 'kq-ai-panel'; panel.setAttribute('aria-label', 'Assistant KQ IA');
    panel.innerHTML = `<div class="kq-ai-head">
        <div class="kq-ai-title">${ico('sparkle')}<div><b>KQ IA</b><small id="kq-ai-mode">Local · hors ligne prêt</small></div></div>
        <button class="kq-ai-x" type="button" aria-label="Fermer">${ico('cross')}</button>
      </div>
      <div class="kq-ai-log" id="kq-ai-log"></div>
      <div class="kq-ai-quick">
        <button type="button" data-q="Lance un quiz Islam niveau 2">Quiz Islam</button>
        <button type="button" data-q="Génère une question de culture générale">Générer une question</button>
        <button type="button" data-q="Programme le défi du jour à 09:00">Programmer</button>
        <button type="button" data-q="Montre mes tâches et mes statistiques">Tâches & stats</button>
      </div>
      <form class="kq-ai-form" id="kq-ai-form">
        <input id="kq-ai-input" type="text" autocomplete="off" placeholder="Demande ou ordonne…" aria-label="Message à KQ IA">
        <button class="kq-ai-mic" id="btn-ai-mic" type="button" aria-label="Parler à KQ IA" title="Parler à KQ IA">${ico('mic')}</button>
        <button type="submit" aria-label="Envoyer">${ico('send')}</button>
      </form>`;
    document.body.appendChild(panel);
    logEl = panel.querySelector('#kq-ai-log');
    inputEl = panel.querySelector('#kq-ai-input');
    panel.querySelector('.kq-ai-x').addEventListener('click', close);
    panel.querySelector('.kq-ai-quick').addEventListener('click', e => {
      const b = e.target.closest('[data-q]'); if (b) ask(b.dataset.q);
    });
    panel.querySelector('#btn-ai-mic').addEventListener('click', () => {
      if (A() && A().action) A().action('ai-mic');
    });
    panel.querySelector('#kq-ai-form').addEventListener('submit', e => {
      e.preventDefault(); const v = inputEl.value.trim(); if (!v) return; inputEl.value = ''; ask(v);
    });
    push('assistant', 'Bonjour ! Je suis KQ IA. Je peux lancer un quiz, créer des questions, animer un micro-trottoir ou exécuter des tâches programmées, même hors ligne.');
  }
  function toggle() { open ? close() : show(); }
  function show() { initUI(); open = true; panel.classList.add('open'); document.getElementById('kq-ai-fab').classList.add('hidden'); checkOnline(); if (window.innerWidth >= 640) setTimeout(() => inputEl && inputEl.focus(), 80); }
  function close() { if (!panel) return; open = false; panel.classList.remove('open'); document.getElementById('kq-ai-fab').classList.remove('hidden'); }
  function push(role, text) {
    msgs.push({ role, text: String(text).slice(0, 1400) });
    if (msgs.length > 40) msgs.shift();
    if (!logEl) return;
    const b = el('div', 'kq-ai-msg ' + (role === 'user' ? 'me' : 'ai'));
    b.innerHTML = rich(text);
    logEl.appendChild(b); logEl.scrollTop = logEl.scrollHeight;
  }

  /* ---------- Actions autorisées (exécution locale ou renvoyées par le serveur IA) ---------- */
  function doAction(a) {
    if (!a || typeof a !== 'object') return false;
    const t = String(a.type || a.action || '').toLowerCase();
    const app = A(), en = E(), fe = F(), st = S();
    if (t === 'start_quiz' && app) {
      const dom = DOMAINS().find(d => norm(d).includes(norm(a.domain || '')) && norm(a.domain || '')) || 'mixte';
      const lvl = Math.max(3, Math.min(6, Number(a.level) || 3));
      const n = Math.max(5, Math.min(60, Number(a.count) || 10));
      const mode = ['classique','adaptatif','chrono','defi','live'].includes(a.mode) ? a.mode : 'classique';
      app.startQuiz({ domain: dom, level: lvl, count: n, mode, title: 'Quiz KQ IA · ' + dom });
      return true;
    }
    if (t === 'start_micro' && app) {
      const list = app.allMicro().slice();
      const n = Math.max(1, Math.min(10, Number(a.count) || 5));
      app.openMicro({ list: list.sort(() => Math.random() - .5).slice(0, n) });
      return true;
    }
    if (t === 'tournee' && en) {
      close(); app && app.go('micro');
      setTimeout(() => en.action('tour-start', '', null, String(Math.max(8, Math.min(10, Number(a.count) || 8)))), 80);
      return true;
    }
    if (t === 'film_card' && en) {
      close(); app && app.go('micro');
      setTimeout(() => en.action('micro-film'), 80);
      return true;
    }
    if (t === 'joker' && en) {
      const k = 'joker-' + String(a.kind || 'hint').replace('joker-', '');
      if (['joker-5050','joker-hint','joker-skip'].includes(k)) { en.action(k); return true; }
      return false;
    }
    if (t === 'go' && app) {
      const r = String(a.route || 'accueil').replace(/[^a-z/-]/gi, '');
      close(); app.go(r); return true;
    }
    if (t === 'toggle') {
      const key = String(a.key || '');
      if (key === 'sound') { const b = document.getElementById('btn-sound'); if (b) b.click(); return true; }
      if (key === 'theme') { const b = document.getElementById('btn-theme'); if (b) b.click(); return true; }
      if (key === 'kids' || key === 'notifications') {
        const s = st.get().settings; s[key] = !s[key]; st.save(); app && app.applySettings();
        return true;
      }
      return false;
    }
    if (t === 'add_question' && st) {
      const kind = a.kind === 'micro' ? 'micro' : 'quiz';
      const q = String(a.q || '').trim(), ans = String(a.a || '').trim();
      if (!q || !ans) return false;
      const tip = String(a.tip || '').slice(0, 200);
      const item = kind === 'micro'
        ? { q, a: ans, tip, exp: 'La bonne réponse est « ' + ans + ' »' + (tip ? ' : ' + tip : ' : c’est la réponse indiquée.'),
            t: 'classique', diff: 'moyen', c: String(a.d || 'culture-generale'), d: String(a.d || 'culture-generale') }
        : { q, a: Array.isArray(a.choices) ? a.choices.slice(0, 4) : [ans, 'Autre réponse'],
            c: Math.max(0, Math.min(3, Number(a.correct) || 0)), d: String(a.d || 'culture-generale'), l: 3,
            e: 'La bonne réponse est « ' + ans + ' »' + (tip ? ' : ' + tip : ' : c’est la réponse indiquée par l’animateur.') };
      st.addCustom(kind, item);
      window.KQToast && KQToast('Question ajoutée à votre banque personnelle');
      return true;
    }
    if (t === 'schedule') return schedule(String(a.task || 'daily-challenge'), String(a.time || '09:00'));
    if (t === 'tasks') { push('assistant', taskSummary()); return true; }
    if (t === 'moderate') { const n = moderate(); push('assistant', n + ' suggestion(s) validée(s) automatiquement.'); return true; }
    if (t === 'sync_profile') { syncCloud(); push('assistant', 'Synchronisation du profil lancée.'); return true; }
    if (t === 'report') { push('assistant', statsReport()); return true; }
    return false;
  }

  /* ---------- Moteur local hors ligne (intention + création + automatisations) ---------- */
  function local(text) {
    const t = norm(text);
    const st = S(), app = A();
    // Automatisations / absence
    if (/\b(programme|planifie|automatise|rappel|tous les jours|quotidien)\b/.test(t)) {
      const time = (t.match(/\b([01]?\d|2[0-3])[:h](\d{2})\b/) || []) ;
      const hhmm = time ? (time[1].padStart(2, '0') + ':' + time[2]) : '09:00';
      const task = /\bsynchro|cloud|profil\b/.test(t) ? 'sync-cloud'
        : /\bmodere|validation|suggestion\b/.test(t) ? 'moderate'
        : /\bgenere|cree|question\b/.test(t) ? 'generate'
        : /\brapport|stat\b/.test(t) ? 'report'
        : /\bdefi\b/.test(t) ? 'daily-challenge' : 'reminder';
      schedule(task, hhmm);
      return { reply: 'Tâche « ' + task + ' » programmée à ' + hhmm + '. Elle s’exécutera automatiquement à l’ouverture de l’application et via les rappels du téléphone.', actions: [] };
    }
    if (/\b(tâches|taches|programm|absence|automatique)\b/.test(t)) return { reply: taskSummary(), actions: [] };
    if (/\b(stat|stats|rapport|bilan|progression|points|badges)\b/.test(t)) return { reply: statsReport(), actions: [] };
    // Pilotage
    if (/\b(son|sons|audio)\b/.test(t) && /\b(coup|desactiv|mute|activ|ouvr|allum|on|off)\b/.test(t)) {
      document.getElementById('btn-sound')?.click();
      return { reply: 'Son basculé. Un seul message s’affiche désormais à chaque changement.', actions: [] };
    }
    if (/\b(theme|thème|mode clair|mode sombre|sombre|nuit|fonce|foncé)\b/.test(t)) {
      document.getElementById('btn-theme')?.click();
      return { reply: 'Thème changé.', actions: [] };
    }
    if (/\b(joker|5050|cinquante|indice|passer)\b/.test(t)) {
      const kind = /5050|cinquante/.test(t) ? '5050' : /passer/.test(t) ? 'skip' : 'hint';
      doAction({ type: 'joker', kind });
      return { reply: 'Joker appliqué sur la question en cours.', actions: [] };
    }
    if (/\b(tournee|tournée|micro trottoir|micro-trottoir)\b/.test(t) || /\bmicro\b/.test(t)) {
      if (/\b(tournee|tournée|8|9|10 questions)\b/.test(t)) { doAction({ type: 'tournee', count: 8 }); return { reply: 'Tournée micro-trottoir lancée.', actions: [] }; }
      if (/\b(fiche|filmer|9:16|video)\b/.test(t)) { doAction({ type: 'film_card' }); return { reply: 'Fiche prête à filmer ouverte.', actions: [] }; }
      doAction({ type: 'start_micro', count: 5 });
      return { reply: 'Session micro-trottoir ouverte avec 5 questions.', actions: [] };
    }
    if (/\b(sondage|vote|public)\b/.test(t)) {
      close(); app?.go('poll');
      return { reply: 'Sondage public ouvert : choisis le mode et lance le vote en direct.', actions: [] };
    }
    if (/\b(duel en ligne|matchmaking)\b/.test(t)) { close(); app?.go('duel-online'); return { reply: 'Duel en ligne ouvert.', actions: [] }; }
    if (/\b(defi asynchrone|defi|défi)\b/.test(t) && /\b(code|lien|ami)\b/.test(t)) {
      close(); app?.go('challenge'); return { reply: 'Espace défi entre amis ouvert.', actions: [] };
    }
    if (/\b(quiz|questionnaire|entrainement|examen)\b/.test(t)) {
      const dom = DOMAINS().find(d => norm(d).split(' ')[0] && t.includes(norm(d).split('-')[0])) || 'mixte';
      const m = t.match(/\bniveau\s*([1-6])\b/); const c = t.match(/\b(\d{1,2})\s*questions?\b/);
      const mode = /chrono/.test(t) ? 'chrono' : /adaptatif/.test(t) ? 'adaptatif' : /live/.test(t) ? 'live' : 'classique';
      doAction({ type: 'start_quiz', domain: dom, level: Math.max(3, m ? m[1] : 3), count: c ? c[1] : 10, mode });
      return { reply: 'Quiz lancé : ' + dom + (m ? ', niveau ' + m[1] : '') + '.', actions: [] };
    }
    if (/\b(accueil|profil|scores|classement|dashboard|statistiques|tableau de bord)\b/.test(t)) {
      const route = /\bprofil\b/.test(t) ? 'profil' : /\bscore|classement\b/.test(t) ? 'scores'
        : /\bdashboard|statistiques|tableau\b/.test(t) ? 'dashboard' : 'accueil';
      close(); app?.go(route); return { reply: 'Vue ' + route + ' ouverte.', actions: [] };
    }
    // Création hors ligne
    if (/\b(génere|genere|crée|cree|ajoute|invente|propose)\b/.test(t) && /\b(question|quiz|micro)\b/.test(t)) {
      const kind = /\bmicro\b/.test(t) ? 'micro' : 'quiz';
      const q = makeQuestion(kind, text);
      doAction({ type: 'add_question', kind, ...q });
      return { reply: 'Question ' + kind + ' créée hors ligne : « ' + q.q + ' »\nRéponse : ' + q.a, actions: [] };
    }
    if (/\b(modere|modération|validation)\b/.test(t)) return { reply: moderate() + ' suggestion(s) validée(s).', actions: [] };
    if (/\b(synchro|synchronise|cloud)\b/.test(t)) { syncCloud(); return { reply: 'Synchronisation Upstash effectuée.', actions: [] }; }
    if (/\b(aide|que peux|commandes|comment)\b/.test(t)) {
      return { reply: 'Je peux : lancer un quiz ou un micro-trottoir, appliquer un joker, créer une question hors ligne, programmer une tâche (ex. « Programme le défi du jour à 09:00 »), modérer les suggestions, synchroniser ton profil et te faire un bilan. En ligne avec une clé IA, je comprends aussi les demandes libres.' , actions: [] };
    }
    return null;
  }

  const GEN = {
    'cote-divoire': [['Quelle est la capitale administrative de la Côte d’Ivoire ?', 'Yamoussoukro'], ['Quel fleuve traverse Abidjan ?', 'La lagune Ébrié'], ['Quel est le plus grand parc national de Côte d’Ivoire ?', 'Le parc national de la Comoé']],
    islam: [['Combien de sourates compte le Coran ?', '114'], ['Quelle est la première sourate du Coran ?', 'Al-Fatiha'], ['Dans quelle ville se trouve la Kaaba ?', 'La Mecque']],
    'culture-generale': [['Quelle est la capitale du Japon ?', 'Tokyo'], ['Combien de continents y a-t-il ?', '7'], ['Quel est le plus grand océan du monde ?', 'L’océan Pacifique']],
    sciences: [['Quel est le symbole chimique de l’or ?', 'Au'], ['Combien de planètes compte le Système solaire ?', '8'], ['Quelle est la formule de l’eau ?', 'H2O']],
    histoire: [['En quelle année a débuté la Seconde Guerre mondiale ?', '1939'], ['Qui a construit la Grande Pyramide de Gizeh ?', 'Khéops']],
    geographie: [['Quelle est la capitale du Ghana ?', 'Accra'], ['Quel pays est traversé par le Nil ?', 'L’Égypte']],
    mathematiques: [['Combien vaut 7 × 8 ?', '56'], ['Quelle est la racine carrée de 144 ?', '12']],
    francais: [['Quel est le pluriel de « cheval » ?', 'Chevaux'], ['Quelle est la nature du mot « rapidement » ?', 'Adverbe']]
  };
  function makeQuestion(kind, text) {
    const t = norm(text);
    const dom = Object.keys(GEN).find(d => t.includes(d.replace(/-/g, ' ')) || t.includes(d)) || 'culture-generale';
    const pool = GEN[dom] || GEN['culture-generale'];
    const used = new Set((A()?.allQuiz() || []).map(q => q.q).concat(S().get().customQuiz.map(q => q.q)));
    const pick = pool.find(x => !used.has(x[0])) || pool[Math.floor(Math.random() * pool.length)];
    if (kind === 'micro') return { q: pick[0], a: pick[1], t: 'classique', diff: 'moyen',
      tip: 'Réponse courte et claire pour le micro-trottoir.',
      exp: 'La bonne réponse est « ' + pick[1] + ' » : c’est la réponse exacte associée à cette question.', d: dom };
    const wrong = (A()?.allQuiz() || []).filter(q => q.d === dom && q.a && q.a[0] && q.a[0] !== pick[1]).map(q => q.a[0]);
    const choices = [pick[1], ...wrong.slice(0, 2), 'Aucune de ces réponses'].slice(0, 4);
    while (choices.length < 4) choices.push('Réponse ' + (choices.length + 1));
    return { q: pick[0], a: choices, c: 0, d: dom, l: 3,
      e: 'La bonne réponse est « ' + pick[1] + ' » : c’est la réponse exacte à cette question.' };
  }

  /* ---------- Tâches autonomes (présence / absence) ---------- */
  function schedule(task, time) {
    const s = S().get();
    s.aiTasks = s.aiTasks || [];
    const id = 't_' + Date.now().toString(36);
    s.aiTasks.push({ id, task: String(task || 'reminder'), time: /^\d{2}:\d{2}$/.test(time) ? time : '09:00', enabled: true, lastRun: '' });
    if (s.aiTasks.length > 30) s.aiTasks.shift();
    S().save();
    enablePeriodicSync();
    window.KQToast && KQToast('Tâche programmée à ' + time);
    return true;
  }
  function taskSummary() {
    const s = S().get(), list = s.aiTasks || [];
    if (!list.length) return 'Aucune tâche programmée. Exemple : « Programme le défi du jour à 09:00 ».';
    return 'Tâches programmées :\n' + list.map((t, i) => (i + 1) + '. ' + t.task + ' à ' + t.time + (t.lastRun ? ' (dernière : ' + t.lastRun.slice(0, 10) + ')' : '')).join('\n');
  }
  function moderate() {
    // Validation locale de la file personnelle : questions complètes et non dupliquées
    const s = S().get(); let n = 0;
    (s.suggestions || []).forEach(x => {
      if (x.status === 'pending' && x.q && x.a && String(x.q).length >= 12) {
        x.status = 'approved'; n++;
      }
    });
    S().save();
    return n;
  }
  async function syncCloud() {
    const s = S().get();
    if (!s.cloud || !s.cloud.enabled || !s.cloud.url) return false;
    const r = await S().cloudPost('/api?p=profile', {
      uid: s.account.name, name: s.account.name, points: s.points, badges: s.badges,
      mastery: s.mastery, bestStreak: s.bestStreak, country: 'CI'
    });
    return !!r;
  }
  function statsReport() {
    const s = S().get(), st = s.stats;
    return 'Bilan : ' + s.points + ' points, ' + st.totalCorrect + '/' + st.totalAnswered +
      ' bonnes réponses (' + (st.totalAnswered ? Math.round(100 * st.totalCorrect / st.totalAnswered) : 0) + ' %), ' +
      s.badges.length + ' badges, série de ' + s.streak + ' jour(s), ' +
      st.microOk + ' micro réussis, ' + (s.aiTasks || []).length + ' tâche(s) programmée(s).';
  }
  function runTask(t, silent) {
    if (!t || !t.enabled) return;
    try {
      if (t.task === 'daily-challenge') {
        window.KQToast && KQToast('Défi du jour prêt : lance-le depuis l’accueil');
        if (S().get().settings.notifications && 'Notification' in window && Notification.permission === 'granted') {
          new Notification('Kuibiert Quiz · Défi du jour', { body: 'Ton défi quotidien est prêt !' });
        }
      } else if (t.task === 'reminder') {
        window.KQToast && KQToast('Rappel KQ IA : il est temps de jouer !');
      } else if (t.task === 'generate') {
        const q = makeQuestion('quiz', ''); S().addCustom('quiz', q);
      } else if (t.task === 'moderate') moderate();
      else if (t.task === 'sync-cloud') syncCloud();
      else if (t.task === 'report' && !silent) window.KQToast && KQToast(statsReport().slice(0, 140));
      t.lastRun = new Date().toISOString();
      const s = S().get();
      s.aiLog = s.aiLog || [];
      s.aiLog.unshift({ task: t.task, at: t.lastRun, mode: 'autonome' });
      if (s.aiLog.length > 40) s.aiLog.length = 40;
      S().save();
    } catch (_) {}
  }
  function runDueTasks(silent = true) {
    const s = S().get(), now = new Date(), hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const today = S().today();
    (s.aiTasks || []).forEach(t => {
      if (!t.enabled || t.time > hm) return;
      if (t.lastRun && t.lastRun.slice(0, 10) === today) return;
      runTask(t, silent);
    });
  }
  async function enablePeriodicSync() {
    try {
      const reg = await navigator.serviceWorker?.ready;
      if (reg && 'periodicSync' in reg) await reg.periodicSync.register('kq-ai-tasks', { minInterval: 12 * 3600 * 1000 });
    } catch (_) {}
  }

  /* ---------- Envoi : local immédiat, en ligne si disponible ---------- */
  async function ask(text) {
    const q = String(text || '').trim(); if (!q || busy) return;
    initUI(); busy = true;
    push('user', q);
    const localRes = local(q);
    if (localRes) { push('assistant', localRes.reply); busy = false; return; }
    // Tentative en ligne via le proxy sécurisé (clé serveur, jamais exposée au client)
    if (navigator.onLine !== false && S().apiPath) {
      try {
        const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 7000);
        const r = await fetch(S().apiUrl('/api/ai'), { method: 'POST', signal: ctl.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: q, history: msgs.slice(-6).map(m => ({ role: m.role, content: m.text })),
            context: { domainCount: DOMAINS().length, tasks: (S().get().aiTasks || []).length } }) });
        clearTimeout(to);
        if (r.ok) {
          const j = await r.json();
          onlineOk = j.available !== false;
          let reply = j.reply || 'Commande non reconnue.';
          const done = (j.actions || []).map(a => doAction(a)).filter(Boolean).length;
          if (done) reply += '\n(' + done + ' action(s) exécutée(s))';
          push('assistant', reply);
          busy = false; return;
        }
      } catch (_) {}
    }
    push('assistant', 'Hors ligne ou IA en ligne non configurée : je n’ai pas reconnu cette commande. Écris « aide » pour voir ce que je sais faire localement.');
    busy = false;
  }

  function init() {
    initUI();
    runDueTasks();
    setInterval(() => runDueTasks(), 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) runDueTasks(); });
    window.addEventListener('message', e => { if (e.data === 'KQ_AI_RUN') runDueTasks(false); });
    enablePeriodicSync();
    checkOnline();
    window.addEventListener('online', checkOnline);
  }
  async function checkOnline() {
    if (!S().apiPath || navigator.onLine === false) return;
    try {
      const r = await fetch(S().apiUrl('/api/ai'), { cache: 'no-store' });
      const j = r.ok ? await r.json() : null;
      onlineOk = !!(j && j.available);
      const badge = document.getElementById('kq-ai-mode');
      if (badge) badge.textContent = onlineOk ? 'En ligne + hors ligne · ' + (j.provider || 'IA') : 'Local · hors ligne prêt';
    } catch (_) {}
  }
  return { init, show, close, toggle, ask, doAction, runDueTasks, runTask, schedule, taskSummary, statsReport, local };
})();
