// Runs the REAL QuickCart api/*.js handlers + static files (with vercel.json rewrites) against the mock Firebase.
const http = require('http'), fs = require('fs'), path = require('path'), url = require('url');
const mockdb = require('./mockdb');
const ROOT = process.env.QC_ROOT || '/home/claude/qc';
const PORT = +process.env.PORT || 4173;
const MAIN_HOST = 'sneakerai-c96f0-default-rtdb.firebaseio.com';
process.env.QC_ENC_KEY = process.env.QC_ENC_KEY || 'test-enc-key-0123456789abcdef-xyz';
process.env.QC_ADMIN_PASSWORD = process.env.QC_ADMIN_PASSWORD || 'AdminPass-123';
if (process.env.QC_NO_APP_URL) delete process.env.APP_URL; else process.env.APP_URL = process.env.APP_URL || `http://localhost:${PORT}`;
process.env.VERCEL_API_TOKEN = 'vt'; process.env.VERCEL_PROJECT_ID = 'prj_1';
if (!process.env.QC_NO_MAIL) { process.env.RESEND_API_KEY = 're_test'; process.env.MAIL_FROM = 'QuickCart <no-reply@test.dev>'; }

/* external-API stubs (Monnify etc.) — tests can set global.__ext handlers */
global.__ext = global.__ext || {};
global.__extLog = [];

/* provider stubs */
global.__paid = new Set(); global.__mails = []; global.__dblog = [];
global.__ext['api.monnify.com'] = global.__ext['sandbox.monnify.com'] = async (U, opt) => {
  if (U.pathname === '/api/v1/auth/login') return { json: { requestSuccessful: true, responseBody: { accessToken: 'tok' } } };
  if (U.pathname === '/api/v1/merchant/transactions/init-transaction') { const b = JSON.parse(opt.body); return { json: { requestSuccessful: true, responseBody: { checkoutUrl: 'https://pay.test/' + b.paymentReference, transactionReference: 'MNFY|' + b.paymentReference, amount: b.amount } } }; }
  let ref = decodeURIComponent(U.pathname.split('/').pop()); if (U.searchParams.get('paymentReference')) ref = U.searchParams.get('paymentReference'); ref = ref.replace('MNFY|', '');
  const paid = global.__paid.has(ref); const amt = (global.__paidAmt && global.__paidAmt[ref]);
  return { json: { requestSuccessful: true, responseBody: { paymentStatus: paid ? 'PAID' : 'PENDING', amountPaid: paid ? (amt != null ? amt : 999999) : 0 } } };
};
global.__ext['api.resend.com'] = async (U, opt) => { global.__mails.push(JSON.parse(opt.body)); return { json: { id: 'm1' } }; };
global.__ext['api.vercel.com'] = async (U, opt) => ({ json: { verified: true, verification: [] } });

const realFetch = global.fetch;
global.fetch = async function (u, opt) {
  const U = new URL(typeof u === 'string' ? u : u.url); opt = opt || {};
  if (U.hostname === MAIN_HOST) {
    await new Promise((r) => setTimeout(r, 2 + Math.floor(Math.random() * 6)));   // network latency, so concurrent requests really interleave
    const hdrs = {}; Object.entries(opt.headers || {}).forEach(([k, v]) => hdrs[k.toLowerCase()] = v);
    const q = Object.fromEntries(U.searchParams.entries());
    global.__dblog.push((opt.method || 'GET') + ' ' + U.pathname + (U.search || ''));
    const r = mockdb.handle((opt.method || 'GET').toUpperCase(), U.pathname.replace(/\.json$/, ''), q, opt.body, hdrs);
    const text = JSON.stringify(r.json === undefined ? null : r.json);
    return new Response(text, { status: r.status, headers: Object.assign({ 'content-type': 'application/json' }, r.headers || {}) });
  }
  const fn = global.__ext[U.hostname];
  if (fn) { global.__extLog.push({ host: U.hostname, path: U.pathname, method: opt.method || 'GET', body: opt.body }); const r = await fn(U, opt); return new Response(JSON.stringify(r.json), { status: r.status || 200, headers: { 'content-type': 'application/json' } }); }
  throw new Error('network disabled in test harness: ' + U.hostname);
};

const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.md': 'text/plain' };
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*', 'Access-Control-Expose-Headers': 'ETag' };

function wrap(req, res, query, bodyBuf, cfg) {
  req.query = query; const ct = String(req.headers['content-type'] || '');
  if (cfg && cfg.api && cfg.api.bodyParser === false) { req.body = bodyBuf; } else { const s = bodyBuf.toString('utf8'); try { req.body = /json/.test(ct) ? JSON.parse(s || '{}') : s; } catch (e) { req.body = s; } }
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (o) => { if (!res.getHeader('content-type')) res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); return res; };
  res.send = (s) => { res.end(s); return res; };
}
const server = http.createServer((req, res) => {
  const chunks = []; req.on('data', (c) => chunks.push(c));
  req.on('end', async () => {
    const bodyBuf = Buffer.concat(chunks), u = url.parse(req.url, true); let p = decodeURIComponent(u.pathname);
    try {
      if (p === '/__reset') { mockdb.reset(JSON.parse(bodyBuf.toString() || 'null')); res.end('ok'); return; }
      if (p === '/__dump') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(mockdb.dump())); return; }
      if (p === '/__mails') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(global.__mails)); return; }
      if (p === '/__dblog') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(global.__dblog.splice(0))); return; }
      if (p === '/__paid') { global.__paid.add(u.query.ref); global.__paidAmt = global.__paidAmt || {}; if (u.query.amt) global.__paidAmt[u.query.ref] = +u.query.amt; res.end('ok'); return; }
      if (p === '/__extlog') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(global.__extLog)); return; }
      if (p.startsWith('/__fb')) {   // browser-side Firebase calls are routed here by the test browser
        Object.entries(cors).forEach(([k, v]) => res.setHeader(k, v));
        if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }
        const hdrs = {}; Object.entries(req.headers).forEach(([k, v]) => hdrs[k.toLowerCase()] = v);
        const r = mockdb.handle(req.method, p.slice(5).replace(/\.json$/, ''), u.query, bodyBuf.toString(), hdrs);
        Object.entries(r.headers || {}).forEach(([k, v]) => res.setHeader(k, v));
        res.statusCode = r.status; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(r.json === undefined ? null : r.json)); return;
      }
      let dest = p, q = Object.assign({}, u.query);
      for (const rw of vercel.rewrites) {
        if (rw.source === p) { const d = url.parse(rw.destination, true); dest = d.pathname; Object.assign(q, d.query); break; }
      }
      if (dest === p && p.startsWith('/api/') === false) {
        const f = path.join(ROOT, p);
        if (!(fs.existsSync(f) && fs.statSync(f).isFile())) dest = '/index.html';
      }
      if (dest.startsWith('/api/')) {
        const name = dest.replace(/^\/api\//, '').replace(/\.js$/, '');
        const file = path.join(ROOT, 'api', name + '.js');
        if (!fs.existsSync(file)) { res.statusCode = 404; res.end('no such api'); return; }
        if (!global.__qcMods) global.__qcMods = {};
        const mod = require(file);
        let handler = mod;
        if (name === 'misc' && mod && typeof mod !== 'function') handler = mod.default || mod;
        wrap(req, res, q, bodyBuf, mod && mod.config);
        await handler(req, res); return;
      }
      const f = path.join(ROOT, dest === '/' ? '/index.html' : dest);
      const data = fs.readFileSync(f); res.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream');
      res.setHeader('cache-control', 'no-store'); res.end(data);
    } catch (e) { res.statusCode = 500; res.end('harness error: ' + (e && e.stack || e)); }
  });
});
server.listen(PORT, () => console.log('harness on ' + PORT + ' root=' + ROOT));
