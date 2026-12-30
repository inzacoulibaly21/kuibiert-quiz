/* Kuibiert Quiz — API autonome (1 fonction Vercel, Upstash Redis REST durable) */
/* Kuibiert Quiz — stockage serveur (Upstash Redis REST si configuré, sinon /tmp + mémoire) */
const fs = require('fs');
const G = global.__KQ_STORE || (global.__KQ_STORE = { mem: {} });
const UP_URL = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const UP_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const FILE = '/tmp/kuibiert-quiz-db.json';

function local(name, fallback) {
  if (!G.mem[name]) {
    try {
      const all = JSON.parse(fs.readFileSync(FILE, 'utf8'));
      G.mem[name] = all[name] !== undefined ? all[name] : fallback;
    } catch (_) { G.mem[name] = fallback; }
  }
  return G.mem[name];
}
function flush() {
  try { fs.writeFileSync(FILE, JSON.stringify(G.mem)); } catch (_) {}
}
async function read(name, fallback) {
  if (UP_URL && UP_TOKEN) {
    try {
      const r = await fetch(UP_URL + '/get/kq:' + name, { headers: { Authorization: 'Bearer ' + UP_TOKEN } });
      const j = await r.json();
      return j.result ? JSON.parse(j.result) : fallback;
    } catch (_) {}
  }
  return local(name, fallback);
}
async function write(name, value) {
  G.mem[name] = value; flush();
  if (UP_URL && UP_TOKEN) {
    try {
      await fetch(UP_URL + '/pipeline', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + UP_TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify([['SET', 'kq:' + name, JSON.stringify(value)]])
      });
    } catch (_) {}
  }
  return value;
}
function secret() { return process.env.KQ_SECRET || 'kuibiert21-inza-coulibaly-abidjan'; }
function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return body + '.' + sig;
}
function verify(token) {
  if (!token || typeof token !== 'string') return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const exp = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  if (sig.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(exp))) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); return p.exp > Date.now() ? p : null; }
  catch (_) { return null; }
}
function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
}
function send(res, obj, code = 200) {
  cors(res); res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
async function body(req, max = 200000) {
  let raw = '';
  for await (const c of req) { raw += c; if (raw.length > max) break; }
  try { return JSON.parse(raw || '{}'); } catch (_) { return {}; }
}
function param(req, key) {
  try { return new URL(req.url, 'http://localhost').searchParams.get(key) || ''; } catch (_) { return ''; }
}
function tokenFrom(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : param(req, 'token');
}
function hashPhone(p) { return crypto.createHash('sha256').update(String(p).replace(/\D/g, '')).digest('hex').slice(0, 16); }


/* Charge la banque vérifiée dans l'environnement Node des fonctions */
const path = require('path');
let cached = null;
const S = { read, write, sign, verify, cors, send, body, param, tokenFrom, hashPhone, get UP_URL(){ return UP_URL; } };
function bank() {
  if (cached) return cached;
  global.window = global.window || {};
  const cands = [path.join(__dirname, '..', 'data', 'bank.js'),
    path.join(__dirname, '..', 'public', 'data', 'bank.js'),
    '/var/task/public/data/bank.js', '/var/task/data/bank.js'];
  const file = cands.find(f => fs.existsSync(f));
  if (file) { require(file); cached = global.window.KQ_BANK; return cached; }
  // Lambda Vercel : la banque statique est servie par l'alias public
  const base = (process.env.KQ_ORIGIN || 'https://kuibiert-quiz-ten.vercel.app').replace(/\/+$/, '');
  fetch(base + '/data/bank.js').then(r => r.text()).then(t => {
    global.window = global.window || {};
    new Function('window', t)(global.window);
    cached = global.window.KQ_BANK;
  }).catch(() => {});
  return null;
};

const crypto = require('crypto');

const hHealth = async (req, res) => S.send(res, {
  ok: true, service: 'Kuibiert Quiz API', creator: 'Inza COULIBALY · Kuibiert 21',
  storage: S.UP_URL ? 'upstash-redis' : 'ephemeral',
  auth: { google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
          otpSms: !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM) },
  time: new Date().toISOString()
});


const hScores = async (req, res) => {
  if (req.method === 'OPTIONS') { S.cors(res); res.statusCode = 204; return res.end(); }
  if (req.method === 'GET') {
    const scores = await S.read('scores', []);
    return S.send(res, { entries: scores.slice(-500).reverse() });
  }
  if (req.method !== 'POST') return S.send(res, { error: 'Méthode non autorisée' }, 405);
  const b = await S.body(req);
  const sess = S.verify(S.tokenFrom(req) || b.token);
  const name = String(sess && sess.name || b.name || 'Joueur Kuibiert').slice(0, 40);
  const entry = {
    uid: sess ? sess.uid : (b.uid || 'guest'),
    name, points: Math.max(0, Math.min(9999999, Number(b.points) || 0)),
    correct: Math.max(0, Number(b.correct) || 0), total: Math.max(0, Number(b.total) || 0),
    mode: String(b.mode || 'classique').slice(0, 24),
    domain: String(b.domain || 'mixte').slice(0, 40),
    country: String(sess && sess.country || b.country || 'CI').toUpperCase().slice(0, 4),
    date: b.date || new Date().toISOString()
  };
  const scores = await S.read('scores', []);
  scores.push(entry);
  if (scores.length > 5000) scores.splice(0, scores.length - 5000);
  await S.write('scores', scores);
  S.send(res, { ok: true, entry });
};


const hLeaderboard = async (req, res) => {
  const period = S.param(req, 'period') || 'week';
  const domain = S.param(req, 'domain') || '';
  const scope = S.param(req, 'scope') || 'world';
  const limit = Math.min(100, Math.max(1, Number(S.param(req, 'limit')) || 50));
  const mode = S.param(req, 'mode') || '';
  const scores = await S.read('scores', []);
  const now = Date.now();
  const span = period === 'week' ? 7 * 86400000 : period === 'month' ? 30 * 86400000 : 0;
  const rows = scores.filter(x => !span || (now - new Date(x.date || now).getTime()) <= span)
    .filter(x => !domain || x.domain === domain)
    .filter(x => !mode || x.mode === mode)
    .filter(x => scope !== 'ci' || x.country === 'CI');
  const agg = new Map();
  for (const r of rows) {
    const cur = agg.get(r.name) || { name: r.name, points: 0, correct: 0, total: 0, country: r.country || 'CI', games: 0, level: 0 };
    cur.points += r.points; cur.correct += r.correct; cur.total += r.total; cur.games++;
    cur.level = Math.max(cur.level, Math.min(6, 1 + Math.floor(cur.points / 900)));
    agg.set(r.name, cur);
  }
  const entries = [...agg.values()].sort((a, b) => b.points - a.points)
    .map((e, i) => Object.assign({ rank: i + 1 }, e)).slice(0, limit);
  S.send(res, { period, domain: domain || 'tous', scope, mode: mode || 'tous', entries });
};


const hLive = async (req, res) => {
  if (req.method === 'OPTIONS') { S.cors(res); res.statusCode = 204; return res.end(); }
  if (req.method === 'GET') {
    const code = S.param(req, 'code');
    const all = await S.read('live', {});
    return S.send(res, all[code] || { data: null, ts: 0 });
  }
  if (req.method === 'POST') {
    const b = await S.body(req);
    const code = String(b.code || '');
    if (!/^KQ-\d{4}$/.test(code)) return S.send(res, { error: 'Code Live invalide' }, 400);
    const all = await S.read('live', {});
    const data = Object.assign({}, b.data || {});
    delete data.role; delete data.ts; delete data.ticker; delete data.list; delete data.timer;
    all[code] = { data, ts: Date.now(), ttl: Date.now() + 6 * 3600000 };
    for (const k of Object.keys(all)) if (all[k].ttl < Date.now()) delete all[k];
    await S.write('live', all);
    return S.send(res, { ok: true, ts: all[code].ts });
  }
  S.send(res, { error: 'Méthode non autorisée' }, 405);
};


const hSalonGet = async (req, res) => {
  const code = S.param(req, 'code');
  const all = await S.read('salon', {});
  S.send(res, all[code] || { idx: 0, scores: {} });
};


const hSalonScore = async (req, res) => {
  if (req.method === 'OPTIONS') { S.cors(res); res.statusCode = 204; return res.end(); }
  const b = await S.body(req);
  const code = String(b.code || '').slice(0, 12);
  const name = String(b.name || 'Joueur').slice(0, 24);
  const all = await S.read('salon', {});
  const room = all[code] || (all[code] = { idx: 0, scores: {}, ts: Date.now() });
  room.scores[name] = { score: Math.max(0, Number(b.score) || 0),
    correct: Math.max(0, Number(b.correct) || 0), total: Math.max(0, Number(b.total) || 0) };
  room.ts = Date.now();
  await S.write('salon', all);
  S.send(res, { ok: true, scores: room.scores });
};

/* Kuibiert Quiz — Authentification (Google OAuth + OTP téléphone) en une seule fonction */

const ORIGIN = () => process.env.KQ_ORIGIN || (process.env.VERCEL_URL ? 'https://' + process.env.VERCEL_URL : 'https://kuibiert-quiz-ten.vercel.app');
const hAuth = async (req, res) => {
  if (req.method === 'OPTIONS') { S.cors(res); res.statusCode = 204; return res.end(); }
  const a = S.param(req, 'a') || 'me';
  if (a === 'me') {
    const sess = S.verify(S.tokenFrom(req));
    return S.send(res, { authenticated: !!sess,
      user: sess ? { uid: sess.uid, name: sess.name, phone: sess.phone, email: sess.email,
        provider: sess.provider, country: sess.country } : null,
      configured: { google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
        otpSms: !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM) } });
  }
  if (a === 'google') {
    const cid = process.env.GOOGLE_CLIENT_ID;
    if (!cid) return S.send(res, { error: 'Connexion Google non configurée : ajoute GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET dans Vercel.' }, 503);
    const state = S.sign({ nonce: crypto.randomBytes(8).toString('hex'), exp: Date.now() + 600000 });
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('client_id', cid);
    url.searchParams.set('redirect_uri', ORIGIN() + '/api?p=auth&a=google-callback');
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('state', state);
    res.statusCode = 302; S.cors(res); res.setHeader('Location', url.toString()); return res.end();
  }
  if (a === 'google-callback') {
    const code = S.param(req, 'code'), state = S.param(req, 'state');
    if (!S.verify(state)) return S.send(res, { error: 'Session OAuth invalide' }, 400);
    if (!code || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET)
      return S.send(res, { error: 'OAuth Google incomplet' }, 503);
    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID,
          client_secret: process.env.GOOGLE_CLIENT_SECRET,
          redirect_uri: ORIGIN() + '/api?p=auth&a=google-callback', grant_type: 'authorization_code' }) });
      const tok = await tokenRes.json();
      const p = await (await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: 'Bearer ' + tok.access_token } })).json();
      const uid = 'g_' + crypto.createHash('sha256').update(String(p.sub || p.email)).digest('hex').slice(0, 16);
      const users = await S.read('users', {});
      const user = Object.assign(users[uid] || { uid, country: 'CI', createdAt: new Date().toISOString() },
        { name: (p.name || p.given_name || 'Joueur Kuibiert').slice(0, 40), email: p.email || '',
          avatar: p.picture || '', provider: 'google', lastLogin: new Date().toISOString() });
      users[uid] = user; await S.write('users', users);
      const session = S.sign({ uid, name: user.name, email: user.email, country: user.country,
        provider: 'google', exp: Date.now() + 90 * 86400000 });
      res.statusCode = 302; res.setHeader('Location', ORIGIN() + '/?kq_session=' + encodeURIComponent(session)); return res.end();
    } catch (e) { return S.send(res, { error: 'Échec connexion Google', detail: String(e) }, 502); }
  }
  if (a === 'otp-start') {
    const b = await S.body(req), phone = String(b.phone || '').replace(/[^\d+]/g, ''), digits = phone.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) return S.send(res, { error: 'Numéro invalide (8 à 15 chiffres)' }, 400);
    const code = String(crypto.randomInt(100000, 999999)), key = S.hashPhone(phone);
    const otp = await S.read('otp', {}); otp[key] = { code, expires: Date.now() + 5 * 60000, attempts: 0 }; await S.write('otp', otp);
    if (!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM)) {
      return S.send(res, { error: 'Envoi SMS non configuré : ajoute TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN et TWILIO_FROM dans Vercel, ou utilise la connexion Google.' }, 503);
    }
    let delivered = 'sms';
    {
      try {
        const auth = Buffer.from(process.env.TWILIO_ACCOUNT_SID + ':' + process.env.TWILIO_AUTH_TOKEN).toString('base64');
        await fetch('https://api.twilio.com/2010-04-01/Accounts/' + process.env.TWILIO_ACCOUNT_SID + '/Messages.json', {
          method: 'POST', headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ To: phone.startsWith('+') ? phone : '+' + digits, From: process.env.TWILIO_FROM,
            Body: 'Kuibiert Quiz : votre code de connexion est ' + code + ' (valable 5 min).' }) });
        delivered = 'sms';
      } catch (_) { return S.send(res, { error: 'Échec de l’envoi SMS (fournisseur)' }, 502); }
    }
    return S.send(res, { ok: true, delivered: 'sms', expiresIn: 300 });
  }
  if (a === 'otp-verify') {
    const b = await S.body(req), phone = String(b.phone || '').replace(/[^\d+]/g, ''), key = S.hashPhone(phone);
    const otp = await S.read('otp', {}), rec = otp[key];
    if (!rec || rec.expires < Date.now() || rec.attempts >= 5 || String(b.code || '').trim() !== rec.code) {
      if (rec) { rec.attempts++; await S.write('otp', otp); }
      return S.send(res, { error: 'Code incorrect ou expiré' }, 401);
    }
    delete otp[key]; await S.write('otp', otp);
    const uid = 'kq_' + key, users = await S.read('users', {});
    const digits = phone.replace(/\D/g, '');
    const user = users[uid] || { uid, name: b.name || 'Joueur Kuibiert', phone: digits,
      country: digits.startsWith('225') ? 'CI' : 'MF', provider: 'phone', createdAt: new Date().toISOString() };
    user.lastLogin = new Date().toISOString(); users[uid] = user; await S.write('users', users);
    const token = S.sign({ uid, name: user.name, phone: user.phone, country: user.country,
      provider: 'phone', exp: Date.now() + 90 * 86400000 });
    return S.send(res, { ok: true, token, user });
  }
  S.send(res, { error: 'Action inconnue' }, 404);
};

const hDuelMatch = async (req, res) => {
  if (req.method === 'OPTIONS') { S.cors(res); res.statusCode = 204; return res.end(); }
  const b = await S.body(req);
  const sess = S.verify(S.tokenFrom(req) || b.token);
  const uid = sess ? sess.uid : String(b.uid || 'g_' + crypto.randomBytes(6).toString('hex')).slice(0, 40);
  const name = String(sess && sess.name || b.name || 'Joueur').slice(0, 24);
  const domain = String(b.domain || 'mixte').slice(0, 40);
  const level = Math.max(1, Math.min(6, Number(b.level) || 2));
  const count = Math.max(5, Math.min(15, Number(b.count) || 8));
  const store = await S.read('duels', { queue: {}, games: {} });
  const now = Date.now();
  for (const k of Object.keys(store.games)) if (store.games[k].ts < now - 3600000) delete store.games[k];
  const key = domain + '|' + level + '|' + count;
  const q = (store.queue[key] || []).filter(x => x.uid !== uid && now - x.ts < 120000);
  store.queue[key] = q;
  let duel, seat;
  if (q.length) {
    const opp = q.shift();
    const seed = crypto.randomInt(1, 999999);
    let B = bank();
    if (!B) {
      const base = (process.env.KQ_ORIGIN || 'https://kuibiert-quiz-ten.vercel.app').replace(/\/+$/, '');
      try { const t = await (await fetch(base + '/data/bank.js')).text(); global.window = global.window || {}; new Function('window', t)(global.window); B = global.window.KQ_BANK; } catch (_) {}
    }
    const quiz = B ? B.quiz : [];
    let list = quiz.filter(x => domain === 'mixte' ? x.l <= level + 1 : (x.d === domain && x.l <= Math.min(6, level + 1)));
    if (list.length < count) list = quiz;
    // sélection déterministe par graine
    let x = seed >>> 0; const picked = list.slice();
    for (let i = picked.length - 1; i > 0; i--) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
      const j = x % (i + 1); [picked[i], picked[j]] = [picked[j], picked[i]]; }
    const qs = picked.slice(0, count).map(({ d, l, q, a, c, e, sub, tag, src }) => ({ d, l, q, a, c, e, sub, tag, src }));
    duel = { id: 'D' + crypto.randomBytes(4).toString('hex').toUpperCase(), seed, domain, level,
      players: [opp, { uid, name }], answers: [{}, {}], qs, createdAt: now, ts: now };
    store.games[duel.id] = duel; seat = 1;
  } else {
    q.push({ uid, name, ts: now }); store.queue[key] = q;
    await S.write('duels', store);
    return S.send(res, { waiting: true, queueSize: q.length, key });
  }
  await S.write('duels', store);
  S.send(res, { waiting: false, duelId: duel.id, seat, seed: duel.seed,
    opponent: duel.players[1 - seat].name, qs: duel.qs });
};

const hDuelAnswer = async (req, res) => {
  if (req.method === 'OPTIONS') { S.cors(res); res.statusCode = 204; return res.end(); }
  const b = await S.body(req);
  const store = await S.read('duels', { queue: {}, games: {} });
  const g = store.games[String(b.duelId || '')];
  if (!g) return S.send(res, { error: 'Duel introuvable ou expiré' }, 404);
  const seat = g.players.findIndex(p => p.uid === (S.verify(S.tokenFrom(req) || b.token) || {}).uid || p.uid === b.uid);
  if (seat < 0) return S.send(res, { error: 'Joueur non participant' }, 403);
  const idx = Number(b.idx), choice = Number(b.choice);
  if (idx < 0 || idx >= g.qs.length || choice < 0 || choice > 3) return S.send(res, { error: 'Réponse invalide' }, 400);
  if (g.answers[seat][idx] == null) {
    const ok = choice === g.qs[idx].c;
    g.answers[seat][idx] = { choice, ok, points: ok ? 10 : 0 };
    g.ts = Date.now();
    await S.write('duels', store);
  }
  S.send(res, { ok: true, correct: g.qs[idx].c, state: stateOf(g) });
};
function stateOf(g) {
  const score = s => Object.values(s).reduce((a, x) => a + (x.points || 0), 0);
  return { id: g.id, scores: [score(g.answers[0]), score(g.answers[1])],
    progress: [Object.keys(g.answers[0]).length, Object.keys(g.answers[1]).length],
    total: g.qs.length, finished: Object.keys(g.answers[0]).length >= g.qs.length && Object.keys(g.answers[1]).length >= g.qs.length };
}

const hDuelState = async (req, res) => {
  const store = await S.read('duels', { queue: {}, games: {} });
  const g = store.games[S.param(req, 'duelId')];
  if (!g) return S.send(res, { error: 'Duel introuvable' }, 404);
  const uid = (S.verify(S.tokenFrom(req) || S.param(req, 'token')) || {}).uid || S.param(req, 'uid');
  const seat = g.players.findIndex(p => p.uid === uid);
  const score = s => Object.values(s).reduce((a, x) => a + (x.points || 0), 0);
  S.send(res, { id: g.id, seat, opponents: g.players.map(p => p.name),
    answers: seat >= 0 ? g.answers[1 - seat] : {},
    scores: [score(g.answers[0]), score(g.answers[1])],
    progress: [Object.keys(g.answers[0]).length, Object.keys(g.answers[1]).length],
    total: g.qs.length,
    finished: Object.keys(g.answers[0]).length >= g.qs.length && Object.keys(g.answers[1]).length >= g.qs.length });
};


/* Défi asynchrone entre amis (mêmes questions, comparatif des scores) */
const hChallenge = async (req, res) => {
  if (req.method === 'OPTIONS') { S.cors(res); res.statusCode = 204; return res.end(); }
  const all = await S.read('challenges', {});
  const code = String(S.param(req, 'code') || '').slice(0, 120);
  if (req.method === 'GET') {
    if (!code) return S.send(res, { challenges: Object.values(all).slice(-50).reverse() });
    const c = all[code];
    if (!c) return S.send(res, { error: 'Défi introuvable' }, 404);
    return S.send(res, { challenge: c, attempts: c.attempts || [] });
  }
  if (req.method !== 'POST') return S.send(res, { error: 'Méthode non autorisée' }, 405);
  const b = await S.body(req);
  const key = String(b.code || code || '').slice(0, 120);
  if (!key) return S.send(res, { error: 'Code requis' }, 400);
  const cur = all[key] || { code: key, attempts: [] };
  if (b.action === 'attempt') {
    cur.attempts = cur.attempts || [];
    cur.attempts.push({ name: String(b.name || 'Ami').slice(0, 40), correct: Math.max(0, Number(b.correct) || 0),
      total: Math.max(1, Number(b.total) || 10), date: new Date().toISOString() });
    if (cur.attempts.length > 50) cur.attempts.shift();
  } else {
    cur.owner = String(b.owner || 'Joueur Kuibiert').slice(0, 40);
    cur.target = Math.max(0, Number(b.target) || 0);
    cur.count = Math.max(1, Number(b.count) || 10);
    cur.domain = String(b.domain || 'mixte').slice(0, 40);
    cur.level = Math.max(1, Math.min(6, Number(b.level) || 1));
    cur.seed = Number(b.seed) || 7;
    cur.title = String(b.title || 'Défi Kuibiert Quiz').slice(0, 80);
    cur.date = new Date().toISOString();
    cur.attempts = cur.attempts || [];
  }
  all[key] = cur;
  await S.write('challenges', all);
  S.send(res, { ok: true, challenge: cur, attempts: cur.attempts });
};

/* Sondage public en direct (Salon / Micro-trottoir) */
const hPoll = async (req, res) => {
  if (req.method === 'OPTIONS') { S.cors(res); res.statusCode = 204; return res.end(); }
  const all = await S.read('polls', {});
  const code = String(S.param(req, 'code') || '').slice(0, 24);
  const id = String(S.param(req, 'id') || '').slice(0, 140);
  if (req.method === 'GET') {
    const p = all[code];
    if (!p || (id && p.id && p.id !== id)) return S.send(res, { poll: null });
    return S.send(res, { poll: p });
  }
  if (req.method !== 'POST') return S.send(res, { error: 'Méthode non autorisée' }, 405);
  const b = await S.body(req);
  const key = String(b.code || code || '').slice(0, 24);
  if (!key) return S.send(res, { error: 'Code requis' }, 400);
  const cur = all[key] || { code: key, counts: { ok: 0, fail: 0 }, voters: {} };
  if (b.choice != null) {
    const choice = b.choice === 'ok' || b.choice === 'fail' ? b.choice : null;
    const voter = String(b.voter || '').slice(0, 60);
    if (!choice) return S.send(res, { error: 'Choix invalide' }, 400);
    cur.counts = cur.counts || { ok: 0, fail: 0 };
    cur.voters = cur.voters || {};
    if (voter && !cur.voters[voter]) { cur.voters[voter] = choice; cur.counts[choice] = (cur.counts[choice] || 0) + 1; }
  } else {
    cur.id = String(b.id || '').slice(0, 140);
    cur.question = String(b.question || '').slice(0, 300);
    cur.counts = { ok: 0, fail: 0 }; cur.voters = {};
    cur.ts = Date.now();
  }
  all[key] = cur;
  await S.write('polls', all);
  S.send(res, { ok: true, poll: cur });
};

/* Suggestions de questions Micro (modération) */
const hSuggest = async (req, res) => {
  if (req.method === 'OPTIONS') { S.cors(res); res.statusCode = 204; return res.end(); }
  const list = await S.read('suggestions', []);
  if (req.method === 'GET') return S.send(res, { pending: list.filter(x => x.status === 'pending').slice(-100).reverse() });
  if (req.method !== 'POST') return S.send(res, { error: 'Méthode non autorisée' }, 405);
  const b = await S.body(req);
  if (b.action === 'resolve') {
    const item = list.find(x => x.id === b.id);
    if (item) { item.status = b.status === 'approved' ? 'approved' : 'rejected'; await S.write('suggestions', list); }
    return S.send(res, { ok: true, item: item || null });
  }
  const q = String(b.q || '').trim().slice(0, 220), a = String(b.a || '').trim().slice(0, 220);
  if (!q || !a) return S.send(res, { error: 'Question et réponse requises' }, 400);
  const item = { id: b.id || ('sg_' + Date.now().toString(36)), q, a,
    tip: String(b.tip || '').slice(0, 220), d: String(b.d || 'culture-facile').slice(0, 40),
    by: String(b.by || 'Joueur Kuibiert').slice(0, 40), date: new Date().toISOString(), status: 'pending' };
  list.push(item);
  if (list.length > 1000) list.splice(0, list.length - 1000);
  await S.write('suggestions', list);
  S.send(res, { ok: true, item });
};

/* Profil synchronisé (points, badges, maîtrise par domaine) */
const hProfile = async (req, res) => {
  if (req.method === 'OPTIONS') { S.cors(res); res.statusCode = 204; return res.end(); }
  const all = await S.read('profiles', {});
  const uid = String(S.param(req, 'uid') || '').slice(0, 80);
  if (req.method === 'GET') return S.send(res, uid && all[uid] ? { profile: all[uid] } : { profiles: Object.values(all).slice(-50) });
  if (req.method !== 'POST') return S.send(res, { error: 'Méthode non autorisée' }, 405);
  const b = await S.body(req);
  const key = uid || String(b.uid || b.name || 'guest').slice(0, 80);
  const p = Object.assign({}, all[key] || {}, {
    uid: key, name: String(b.name || 'Joueur Kuibiert').slice(0, 40),
    points: Math.max(0, Number(b.points) || 0), badges: Array.isArray(b.badges) ? b.badges.slice(0, 100) : [],
    mastery: b.mastery && typeof b.mastery === 'object' ? b.mastery : {},
    bestStreak: Math.max(0, Number(b.bestStreak) || 0),
    country: String(b.country || 'CI').toUpperCase().slice(0, 4), updated: new Date().toISOString()
  });
  all[key] = p;
  await S.write('profiles', all);
  S.send(res, { ok: true, profile: p });
};


/* Assistant IA KQ IA — proxy sécurisé (clé côté serveur uniquement, hors ligne = repli local) */
const AI_SYS = `Tu es KQ IA, l'assistant intelligent de Kuibiert Quiz (Inza COULIBALY · Kuibiert 21, Abidjan).
Tu parles français, tu es concis, chaleureux et tu exécutes des actions dans l'application.
Réponds UNIQUEMENT en JSON valide : {"reply":"texte affiché à l'utilisateur","actions":[{...}]}.
Actions autorisées (champ "type") :
- start_quiz {domain, level:1..6, count:5..60, mode:"classique|adaptatif|chrono|defi|live"}
- start_micro {count:1..10}
- tournee {count:8..10}
- film_card {}
- joker {kind:"5050|hint|skip"}
- go {route:"accueil|quiz|micro|scores|profil|dashboard|micro-stats|duel-online|compte|live"}
- toggle {key:"sound|theme|kids|notifications"}
- add_question {kind:"quiz|micro", q, a, choices?, correct?, tip?, d?}
- schedule {task:"daily-challenge|reminder|sync-cloud|moderate|generate|report", time:"HH:MM"}
- tasks {}, moderate {}, sync_profile {}, report {}
Si aucune action n'est nécessaire, "actions": []. Ne fabrique jamais de clé ni d'URL externe.`;

const hAI = async (req, res) => {
  const key = String(process.env.AI_API_KEY || '').trim();
  const provider = String(process.env.AI_PROVIDER || 'openai').toLowerCase();
  const groq = provider === 'groq';
  const model = String(process.env.AI_MODEL || (provider === 'gemini' ? 'gemini-2.0-flash' : groq ? 'openai/gpt-oss-20b' : 'gpt-4o-mini'));
  if (req.method === 'GET') return S.send(res, { available: !!key, provider, model, offlineFallback: true });
  if (req.method !== 'POST') return S.send(res, { error: 'Méthode non autorisée' }, 405);
  if (!key) return S.send(res, { available: false, offline: true, reply: 'Mode local actif : ajoute AI_API_KEY pour activer l’IA en ligne.' });
  const b = await S.body(req);
  const msg = String(b.message || '').slice(0, 1200);
  const history = Array.isArray(b.history) ? b.history.slice(-8)
    .map(x => ({ role: x.role === 'assistant' ? 'assistant' : 'user', content: String(x.content || '').slice(0, 600) })) : [];
  const ctx = b.context && typeof b.context === 'object' ? JSON.stringify(b.context).slice(0, 1200) : '';
  if (!msg) return S.send(res, { error: 'Message requis' }, 400);
  try {
    let text = '';
    if (provider === 'gemini') {
      const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) +
        ':generateContent?key=' + encodeURIComponent(key);
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: AI_SYS + (ctx ? '\nContexte: ' + ctx : '') }] },
          contents: [...history, { role: 'user', parts: [{ text: msg }] }] }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message || 'Gemini HTTP ' + r.status);
      text = (((j.candidates || [])[0] || {}).content || {}).parts?.map(x => x.text || '').join('') || '';
    } else {
      const base = String(process.env.AI_BASE_URL || (groq ? 'https://api.groq.com/openai/v1' : 'https://api.openai.com/v1')).replace(/\/+$/, '');
      const r = await fetch(base + '/chat/completions', { method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({ model, temperature: .3, max_tokens: 450,
          messages: [{ role: 'system', content: AI_SYS + (ctx ? '\nContexte: ' + ctx : '') }, ...history, { role: 'user', content: msg }] }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message || 'API HTTP ' + r.status);
      text = ((j.choices || [])[0] || {}).message?.content || '';
    }
    let parsed;
    try { parsed = JSON.parse(String(text).replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')); }
    catch (_) { parsed = { reply: String(text).slice(0, 1200), actions: [] }; }
    S.send(res, { available: true, reply: String(parsed.reply || '').slice(0, 1200),
      actions: Array.isArray(parsed.actions) ? parsed.actions.slice(0, 5) : [] });
  } catch (e) {
    S.send(res, { available: false, offline: true, error: 'IA en ligne indisponible', detail: String(e).slice(0, 200) }, 503);
  }
};

const hTranscribe = async (req, res) => {
  const key = String(process.env.AI_API_KEY || '').trim();
  if (req.method !== 'POST') return S.send(res, { error: 'POST requis' }, 405);
  if (!key) return S.send(res, { ok: false, error: 'Transcription vocale indisponible' }, 503);
  const b = await S.body(req, 4000000);
  const raw = String(b.audio || '');
  if (!raw) return S.send(res, { ok: false, error: 'Audio manquant' }, 400);
  const mime = String(b.mime || 'audio/webm').split(';')[0];
  const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'webm';
  const buf = Buffer.from(raw.replace(/^data:audio\/[^;]+;base64,/, ''), 'base64');
  if (!buf.length || buf.length > 3000000) return S.send(res, { ok: false, error: 'Audio invalide ou trop long' }, 400);
  const bound = '----KQVoice' + Math.random().toString(36).slice(2);
  let body = Buffer.from('--' + bound + '\r\nContent-Disposition: form-data; name="model"\r\n\r\nwhisper-large-v3-turbo\r\n');
  body = Buffer.concat([body, Buffer.from('--' + bound + '\r\nContent-Disposition: form-data; name="language"\r\n\r\nfr\r\n')]);
  body = Buffer.concat([body, Buffer.from('--' + bound + '\r\nContent-Disposition: form-data; name="response_format"\r\n\r\njson\r\n')]);
  body = Buffer.concat([body, Buffer.from('--' + bound + '\r\nContent-Disposition: form-data; name="file"; filename="voix.' + ext + '"\r\nContent-Type: ' + mime + '\r\n\r\n')]);
  body = Buffer.concat([body, buf, Buffer.from('\r\n--' + bound + '--\r\n')]);
  try {
    const base = String(process.env.AI_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');
    const r = await fetch(base + '/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'multipart/form-data; boundary=' + bound },
      body
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || 'HTTP ' + r.status);
    S.send(res, { ok: true, text: String(j.text || '').trim() });
  } catch (e) {
    S.send(res, { ok: false, error: 'Transcription indisponible', detail: String(e).slice(0, 200) }, 503);
  }
};

module.exports = async (req, res) => {
  let u; try { u = new URL(req.url, 'http://localhost'); } catch (_) { return S.send(res, {error:'URL invalide'}, 400); }
  const p = '/' + (u.searchParams.get('p') || u.pathname.replace(/^\/api/, '') || 'health').replace(/^\/+/, '').replace(/\/+$/, '');
  if (req.method === 'OPTIONS') { S.cors(res); res.statusCode = 204; return res.end(); }
  if (p === '/health') return hHealth(req, res);
  if (p === '/scores') return hScores(req, res);
  if (p === '/leaderboard') return hLeaderboard(req, res);
  if (p === '/live/state') return hLive(req, res);
  if (p === '/salon') return hSalonGet(req, res);
  if (p === '/salon/score') return hSalonScore(req, res);
  if (p === '/auth') return hAuth(req, res);
  if (p === '/duel/match') return hDuelMatch(req, res);
  if (p === '/duel/answer') return hDuelAnswer(req, res);
  if (p === '/duel/state') return hDuelState(req, res);
  if (p === '/challenge') return hChallenge(req, res);
  if (p === '/poll') return hPoll(req, res);
  if (p === '/suggest') return hSuggest(req, res);
  if (p === '/profile') return hProfile(req, res);
  if (p === '/ai') return hAI(req, res);
  if (p === '/transcribe') return hTranscribe(req, res);
  return S.send(res, {error:'Route inconnue', path:p}, 404);
};