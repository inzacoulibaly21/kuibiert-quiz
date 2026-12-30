/* ==========================================================================
   KUIBIERT QUIZ — Banque complète : toutes les questions & réponses
   Consultation intégrale, recherche, filtres et export CSV (hors ligne).
   ========================================================================== */
(() => {
  'use strict';
  const B = window.KQ_BANK, S = window.KQState;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fold = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const num = n => Number(n || 0).toLocaleString('fr-FR');
  const KIDS_DOMAINS = ['culture-generale','sciences','geographie','mathematiques','animaux','cuisine','corps-humain','histoire','francais','logique','astronomie','sport','musique','education'];

  const ST = { kind: 'all', cat: '', lvl: '', query: '', page: 0, show: true, limit: 25 };
  let cache = null, cacheKids = null, lastList = null;

  function allEntries() {
    const kids = !!(S && S.get().settings && S.get().settings.kids);
    if (cache && cacheKids === kids) return cache;
    const domName = Object.fromEntries(B.domains.map(d => [d.id, d.name]));
    const catName = Object.fromEntries(B.microCategories.map(c => [c.id, c.name]));
    const out = [];
    B.quiz.forEach(q => {
      if (kids && !KIDS_DOMAINS.includes(q.d)) return;
      const ans = Array.isArray(q.a) ? q.a[q.c] : q.a;
      out.push({ kind: 'quiz', d: q.d, label: domName[q.d] || q.d, lvl: String(q.l),
        text: q.q, answer: ans, opts: q.a, explain: q.e, adult: false,
        hay: fold(q.q + ' ' + (Array.isArray(q.a) ? q.a.join(' ') : q.a) + ' ' + (q.e || '')) });
    });
    B.micro.forEach(q => {
      if (kids && q.adultOnly) return;
      out.push({ kind: 'micro', d: q.d, label: catName[q.d] || q.d, lvl: q.diff,
        text: q.q, answer: q.a, opts: null, explain: q.exp || q.tip || '', adult: !!q.adultOnly,
        hay: fold(q.q + ' ' + q.a + ' ' + (q.exp || '') + ' ' + (q.tip || '')) });
    });
    cache = out; cacheKids = kids;
    return out;
  }

  function filtered() {
    const all = allEntries();
    const tokens = fold(ST.query.trim()).split(/\s+/).filter(Boolean);
    const list = all.filter(x => {
      if (ST.kind !== 'all' && x.kind !== ST.kind) return false;
      if (ST.cat && ST.cat !== x.kind + ':' + x.d) return false;
      if (ST.lvl) {
        if (ST.lvl.startsWith('q')) { if (x.kind !== 'quiz' || x.lvl !== ST.lvl.slice(1)) return false; }
        else if (x.lvl !== ST.lvl) return false;
      }
      for (let i = 0; i < tokens.length; i++) if (!x.hay.includes(tokens[i])) return false;
      return true;
    });
    lastList = list;
    return list;
  }

  function lvlLabel(x) {
    if (x.kind === 'quiz') return 'Niveau ' + x.lvl + '/6';
    return ({ facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile' })[x.lvl] || x.lvl;
  }

  function view() {
    const all = allEntries();
    const list = filtered();
    const nQuiz = all.filter(x => x.kind === 'quiz').length;
    const nMicro = all.length - nQuiz;
    const pages = Math.max(1, Math.ceil(list.length / ST.limit));
    if (ST.page >= pages) ST.page = pages - 1;
    const start = ST.page * ST.limit;
    const slice = list.slice(start, start + ST.limit);

    // Liste des domaines / catégories présents, avec leur effectif
    const counts = new Map();
    all.forEach(x => { const k = x.kind + ':' + x.d; counts.set(k, (counts.get(k) || 0) + 1); });
    const domOpts = B.domains.filter(d => counts.has('quiz:' + d.id))
      .map(d => `<option value="quiz:${esc(d.id)}" ${ST.cat === 'quiz:' + d.id ? 'selected' : ''}>${esc(d.name)} (${counts.get('quiz:' + d.id)})</option>`).join('');
    const catOpts = B.microCategories.filter(c => counts.has('micro:' + c.id))
      .map(c => `<option value="micro:${esc(c.id)}" ${ST.cat === 'micro:' + c.id ? 'selected' : ''}>${esc(c.name)} (${counts.get('micro:' + c.id)})</option>`).join('');
    const lvlOpts = ['<option value="">Tous les niveaux</option>']
      .concat([3,4,5,6].map(l => `<option value="q${l}" ${ST.lvl === 'q' + l ? 'selected' : ''}>Quiz · Niveau ${l}</option>`))
      .concat([['moyen','Moyen'],['difficile','Difficile']].map(([v, lab]) => `<option value="${v}" ${ST.lvl === v ? 'selected' : ''}>Micro · ${lab}</option>`)).join('');

    const rows = slice.map((x, i) => {
      const idx = start + i + 1;
      const opts = x.opts && x.opts.length ? `<div class="tiny muted mt">Options : ${x.opts.map((o, j) => esc(o) + (j === x.opts.indexOf(x.answer) ? ' ✓' : '')).join(' · ')}</div>` : '';
      return `<div class="card inner bq-item">
        <div class="between wrap"><span class="pill">${idx}. ${x.kind === 'quiz' ? 'Quiz' : 'Micro'} · ${esc(x.label)}${x.adult ? ' · Adultes' : ''}</span>
          <span style="display:flex;gap:8px;align-items:center"><span class="tiny muted">${lvlLabel(x)}</span>
          <button class="icon-btn" style="width:32px;height:32px;flex:none" data-act="bq-img" data-id="${start + i}" title="Télécharger en image" aria-label="Télécharger en image">${window.KQIcons ? KQIcons.svg('download') : '⬇️'}</button></span></div>
        <div class="bq-q">${esc(x.text)}</div>
        ${ST.show ? `<div class="bq-a"><b>Réponse :</b> ${esc(x.answer)}</div>${opts}${x.explain ? `<div class="tiny muted mt">${esc(x.explain)}</div>` : ''}` : ''}
      </div>`;
    }).join('');

    return `<div class="section">
      <div class="section-head"><h2>📖 Banque complète</h2><button class="link" data-nav="accueil">← Accueil</button></div>
      <div class="card inner">
        <p class="small muted">Toutes les questions et réponses de l’application, sans doublon : <b>${num(all.length)}</b> questions uniques accessibles hors ligne.</p>
        <div class="chips">
          <button class="chip ${ST.kind === 'all' ? 'active' : ''}" data-act="bq-kind" data-id="all">Toutes (${num(all.length)})</button>
          <button class="chip ${ST.kind === 'quiz' ? 'active' : ''}" data-act="bq-kind" data-id="quiz">Quiz (${num(nQuiz)})</button>
          <button class="chip ${ST.kind === 'micro' ? 'active' : ''}" data-act="bq-kind" data-id="micro">Micro (${num(nMicro)})</button>
        </div>
        <div class="field"><label>Rechercher dans les questions, réponses et explications</label>
          <input id="bq-search" value="${esc(ST.query)}" placeholder="Ex. capitale, vitamine, Abidjan, proverbe…"></div>
        <div class="field"><label>Domaine ou catégorie</label><select id="bq-cat"><option value="">Tous les domaines & catégories</option><optgroup label="Domaines Quiz">${domOpts}</optgroup><optgroup label="Catégories Micro">${catOpts}</optgroup></select></div>
        <div class="field"><label>Niveau / difficulté</label><select id="bq-level">${lvlOpts}</select></div>
        <div class="btn-row mt">
          <button class="btn btn-sm btn-primary" data-act="bq-filter">🔍 Filtrer</button>
          <button class="btn btn-sm" data-act="bq-answers">${ST.show ? 'Masquer' : 'Afficher'} les réponses</button>
          <button class="btn btn-sm btn-turq" data-act="bq-export">⬇️ Exporter CSV</button>
          <button class="btn btn-sm" data-act="bq-reset">Réinitialiser</button>
        </div>
      </div>
      <div class="between wrap mt"><span class="small muted"><b>${num(list.length)}</b> résultat(s) · page ${ST.page + 1} / ${pages}</span><span class="pill">0 doublon</span></div>
      <div class="bq-list mt">${rows || '<div class="card inner small muted">Aucune question ne correspond à ce filtre.</div>'}</div>
      <div class="btn-row mt">
        <button class="btn btn-sm" data-act="bq-page" data-id="-1" ${ST.page <= 0 ? 'disabled' : ''}>← Précédent</button>
        <button class="btn btn-sm" data-act="bq-page" data-id="1" ${ST.page >= pages - 1 ? 'disabled' : ''}>Suivant →</button>
      </div>
    </div>`;
  }

  function applyInputs() {
    const s = $('bq-search'), c = $('bq-cat'), l = $('bq-level');
    if (s) ST.query = s.value;
    if (c) ST.cat = c.value;
    if (l) ST.lvl = l.value;
    ST.page = 0;
    window.KQApp.render();
  }

  function exportCSV() {
    const list = lastList || filtered();
    const cell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = ['Type;Domaine/Niveau;Question;Reponse;Explication'];
    list.forEach(x => lines.push([x.kind === 'quiz' ? 'Quiz' : 'Micro', x.label, x.text, x.answer, x.explain || ''].map(cell).join(';')));
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'kuibiert-banque-' + list.length + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    if (window.KQToast) window.KQToast('Banque exportée : ' + num(list.length) + ' questions');
  }

  const ACTIONS = new Set(['bq-kind','bq-filter','bq-answers','bq-export','bq-reset','bq-page','bq-img']);
  function action(act, id) {
    switch (act) {
      case 'bq-kind': ST.kind = id || 'all'; ST.cat = ''; ST.page = 0; break;
      case 'bq-filter': applyInputs(); return;
      case 'bq-answers': ST.show = !ST.show; break;
      case 'bq-page': ST.page = Math.max(0, ST.page + Number(id)); break;
      case 'bq-reset': ST.kind = 'all'; ST.cat = ''; ST.lvl = ''; ST.query = ''; ST.page = 0; break;
      case 'bq-export': exportCSV(); return;
      case 'bq-img': if (window.KQImg) KQImg.fromEntry((lastList || [])[Number(id)]); return;
    }
    window.KQApp.render();
  }

  document.addEventListener('change', e => {
    if (e.target.id === 'bq-cat' || e.target.id === 'bq-level') applyInputs();
  });
  document.addEventListener('keydown', e => {
    if (e.target.id === 'bq-search' && e.key === 'Enter') { e.preventDefault(); applyInputs(); }
  });

  window.KQBanque = { hasView: r => r === 'banque', view, hasAction: a => ACTIONS.has(a), action };
})();
