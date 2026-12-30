// API Kuibiert Quiz — charge le module autonome local (1 fonction Vercel, sans auto-requête réseau)
let handler = null, pending = null;
async function load() {
  if (handler) return handler;
  if (!pending) pending = (async () => {
    try {
      handler = require('./standalone.js');
      return handler;
    } catch (e) {
      const ORIGIN = (process.env.KQ_ORIGIN || 'https://kuibiert-quiz-ten.vercel.app').replace(/\/+$/, '');
      const r = await fetch(ORIGIN + '/api/standalone.js', { cache: 'no-store' });
      const src = await r.text();
      if (!src.includes('hAuth') || !src.includes('hAI')) throw new Error('Source API invalide');
      const m = { exports: {} };
      new Function('module', 'exports', 'require', '__filename', '__dirname', src)(m, m.exports, require, '/var/task/api/standalone.js', '/var/task/api');
      handler = m.exports; return handler;
    }
  })();
  return pending;
}
module.exports = async (req, res) => {
  try { return await (await load())(req, res); }
  catch (e) { res.statusCode = 502; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify({ error: 'API indisponible', detail: String(e) })); }
};
