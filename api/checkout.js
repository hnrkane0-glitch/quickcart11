require('./_fbauth');
// QuickCart — online card checkout via Moniepoint (Monnify) and OPay (Vercel serverless function).
//
// POST /api/checkout  { action, owner, ... }
//   config  → which online providers this store has set up (never returns secrets)
//   save    → store a provider's credentials (password-protected, secrets encrypted)
//   init    → create a hosted payment page for an order and return its URL
//   verify  → ask the provider if the order was really paid, then mark it paid + deduct stock
//
// Providers (the owner needs a merchant account with each):
//   monnify → Moniepoint's online gateway   (API Key, Secret Key, Contract Code)
//   opay    → OPay Cashier / Checkout       (Merchant ID, Public Key, Secret Key)
//
// Env: QC_ENC_KEY (required, encrypts the owner's keys). QC_ADMIN_PASSWORD (optional, lets the
// platform "admin" account save its own keys).
const { MAIN, baseFor, fbGet, fbPut, getSecrets, putSecrets, jbody, crypto, enc, verifyTok, tokenOf, checkPw, timingSafe, throttle, throttleClear, pwFp, clientIp } = require('./_qc');

const PROVIDERS = ['monnify', 'opay'];
const bad = (res, code, msg, extra) => res.status(code).json(Object.assign({ ok: false, error: msg }, extra || {}));
const kobo = (n) => Math.round(Number(n) * 100);
const jfetch = async (url, opt) => {
  const r = await fetch(url, opt); const t = await r.text(); let j = null;
  try { j = JSON.parse(t); } catch (e) { j = { raw: t.slice(0, 300) }; }
  return { ok: r.ok, status: r.status, json: j };
};
const vault = (p) => 'online_' + p;
const cfgPath = (base, p) => `${base}/settings/online_pay/${p}`;

// Required secret fields per provider (merchantId / contractCode live in the vault too)
const FIELDS = {
  monnify: ['apiKey', 'secretKey', 'contractCode'],
  opay: ['merchantId', 'publicKey', 'secretKey'],
};

/* ── who is allowed to change payment keys ──
   The caller must be signed in as that store's OWNER (session token) AND re-type the account password.
   (Before: the password was compared with the old base64 format, which no account uses any more, so saving
   Moniepoint/OPay keys always answered "Wrong password"; it also downloaded every store's data to do it.) */
function sessionOf(req) { const t = verifyTok(tokenOf(req)); return t || null; }
async function ownerPasswordOk(req, owner, password) {
  owner = String(owner || '').toLowerCase(); password = String(password || '');
  const tok = sessionOf(req);
  if (!tok || !owner || !password) return { ok: false, why: 'login' };
  const th = await throttle('ck-save', String(tok.k || owner), 8, 15 * 60000); if (!th.ok) return { ok: false, why: 'rate', min: th.retryMin };
  let good = false;
  if (owner === 'admin') good = tok.r === 'admin' && !!process.env.QC_ADMIN_PASSWORD && timingSafe(password, process.env.QC_ADMIN_PASSWORD);
  else if (tok.r === 'owner' && String(tok.u || '').toLowerCase() === owner) {
    const u = await fbGet(`${MAIN}/users/${enc(tok.k)}`);
    good = !!u && !u.isStaff && String(u.username || '').toLowerCase() === owner && checkPw(password, u.password) && (!tok.pv || pwFp(u.password) === tok.pv);
  }
  if (good) await throttleClear(th.id);
  return { ok: good, why: good ? '' : 'password' };
}
/* may this session look after this store's payments (owner of the store, one of its staff, or the platform admin)? */
const sessionForStore = (tok, owner) => !!tok && (tok.r === 'admin' || (tok.r === 'owner' && String(tok.u || '').toLowerCase() === owner) || (tok.r === 'staff' && String(tok.o || '').toLowerCase() === owner));

/* ═════════════ MONNIFY (Moniepoint) ═════════════ */
const monBase = (cfg) => (cfg.env === 'sandbox' ? 'https://sandbox.monnify.com' : 'https://api.monnify.com');
async function monToken(cfg, sec) {
  const basic = Buffer.from(`${sec.apiKey}:${sec.secretKey}`).toString('base64');
  const r = await jfetch(monBase(cfg) + '/api/v1/auth/login', { method: 'POST', headers: { Authorization: 'Basic ' + basic } });
  const t = r.json && r.json.responseBody && r.json.responseBody.accessToken;
  if (!r.ok || !t) throw new Error((r.json && r.json.responseMessage) || 'Monnify rejected the API Key / Secret Key');
  return t;
}
const monnify = {
  async init(ctx) {
    const token = await monToken(ctx.cfg, ctx.sec);
    const r = await jfetch(monBase(ctx.cfg) + '/api/v1/merchant/transactions/init-transaction', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: Number(ctx.total), customerName: ctx.name, customerEmail: ctx.email,
        paymentReference: ctx.reference, paymentDescription: ('Order ' + ctx.reference).slice(0, 100),
        currencyCode: 'NGN', contractCode: ctx.sec.contractCode, redirectUrl: ctx.returnUrl,
        paymentMethods: ['CARD', 'ACCOUNT_TRANSFER'],
      }),
    });
    const d = r.json && r.json.responseBody;
    if (!r.ok || !d || !d.checkoutUrl) return { ok: false, error: (r.json && r.json.responseMessage) || ('Monnify error ' + r.status) };
    return { ok: true, url: d.checkoutUrl, payRef: d.transactionReference };
  },
  async verify(ctx) {
    const token = await monToken(ctx.cfg, ctx.sec);
    let r = null;
    if (ctx.order.payRef) r = await jfetch(`${monBase(ctx.cfg)}/api/v2/transactions/${encodeURIComponent(ctx.order.payRef)}`, { headers: { Authorization: 'Bearer ' + token } });
    if (!r || !r.ok) {
      const basic = Buffer.from(`${ctx.sec.apiKey}:${ctx.sec.secretKey}`).toString('base64');
      r = await jfetch(`${monBase(ctx.cfg)}/api/v2/merchant/transactions/query?paymentReference=${encodeURIComponent(ctx.reference)}`, { headers: { Authorization: 'Basic ' + basic } });
    }
    const d = r.json && r.json.responseBody;
    if (!r.ok || !d) return { ok: false, error: (r.json && r.json.responseMessage) || ('Monnify error ' + r.status) };
    const st = String(d.paymentStatus || '').toUpperCase(), got = Number(d.amountPaid);
    const paid = (st === 'PAID' || st === 'OVERPAID') && got + 0.01 >= ctx.total;
    return { ok: true, paid, pending: st === 'PENDING', status: st, amount: got };
  },
};

/* ═════════════ OPAY (Cashier / Checkout) ═════════════ */
const opBase = (cfg) => (cfg.env === 'sandbox' ? 'https://testapi.opaycheckout.com' : 'https://liveapi.opaycheckout.com');
const opay = {
  async init(ctx) {
    const body = {
      country: 'NG', reference: ctx.reference,
      amount: { total: kobo(ctx.total), currency: 'NGN' },
      returnUrl: ctx.returnUrl, cancelUrl: ctx.returnUrl, expireAt: 30,
      userInfo: { userEmail: ctx.email, userId: ctx.email, userMobile: ctx.phone, userName: ctx.name },
      product: { name: ('Order ' + ctx.reference).slice(0, 60), description: 'Online order' },
    };
    const r = await jfetch(opBase(ctx.cfg) + '/api/v1/international/cashier/create', {
      method: 'POST', headers: { Authorization: 'Bearer ' + ctx.sec.publicKey, MerchantId: ctx.sec.merchantId, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const j = r.json || {}, d = j.data || {};
    if (j.code !== '00000' || !d.cashierUrl) return { ok: false, error: j.message || ('OPay error ' + r.status) };
    return { ok: true, url: d.cashierUrl, payRef: d.orderNo };
  },
  async verify(ctx) {
    const raw = JSON.stringify({ country: 'NG', reference: ctx.reference });
    const sig = crypto.createHmac('sha512', ctx.sec.secretKey).update(raw).digest('hex');
    const r = await jfetch(opBase(ctx.cfg) + '/api/v1/international/cashier/status', {
      method: 'POST', headers: { Authorization: 'Bearer ' + sig, MerchantId: ctx.sec.merchantId, 'Content-Type': 'application/json' }, body: raw,
    });
    const j = r.json || {}, d = j.data || {};
    if (j.code !== '00000') return { ok: false, error: j.message || ('OPay error ' + r.status) };
    const st = String(d.status || '').toUpperCase();
    const tot = d.amount && d.amount.total != null ? Number(d.amount.total) : null;
    const paid = st === 'SUCCESS' && (tot == null || tot >= kobo(ctx.total));
    return { ok: true, paid, pending: st === 'INITIAL' || st === 'PENDING', status: st };
  },
};
const ADAPTERS = { monnify, opay };

/* ── helpers on orders ── */
// Price the order from the owner's own product list so a customer can never change the amount.
async function priceOrder(base, order) {
  const items = Array.isArray(order.items) ? order.items : [];
  if (!items.length) throw new Error('This order has no items.');
  let total = 0;
  for (const it of items) {
    const id = it.k || it.id, qty = Math.max(1, Math.floor(Number(it.q || it.qty) || 0));
    const p = id ? await fbGet(`${base}/products/${enc(id)}`) : null;
    if (!p || !Number(p.price)) throw new Error('A product in this order is no longer available.');
    total += Number(p.price) * qty;
  }
  return Math.round(total * 100) / 100;
}
async function deductStock(base, order) {
  for (const it of order.items || []) {
    const id = it.k || it.id, qty = Math.max(1, Math.floor(Number(it.q || it.qty) || 0));
    if (!id) continue;
    const p = await fbGet(`${base}/products/${enc(id)}`);
    if (!p || typeof p.quantity !== 'number') continue; // stock not tracked
    await fetch(`${base}/products/${enc(id)}/quantity.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ '.sv': { increment: -qty } }) }).catch(() => {});
  }
}
/* Mark an order paid exactly once. Two requests can arrive together (customer returns + auto-check + refresh):
   the conditional write (If-Match with the ETag we read) lets only one of them win, so stock is never deducted twice. */
async function markPaid(base, reference, build) {
  const url = `${base}/orders/${enc(reference)}.json`;
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url, { headers: { 'X-Firebase-ETag': 'true' } });
    const etag = r.headers.get('etag'), cur = r.ok ? await r.json() : null;
    if (!cur) return { claimed: false, order: null };
    if (cur.status === 'paid') return { claimed: false, order: cur };
    const next = build(cur);
    const w = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'if-match': etag }, body: JSON.stringify(next) });
    if (w.status === 412) continue;   // somebody changed the order meanwhile – read it again
    if (!w.ok) throw new Error('Database write failed (' + w.status + ')');
    return { claimed: true, order: next };
  }
  const last = await fbGet(`${base}/orders/${enc(reference)}`); return { claimed: false, order: last };
}
/* Ask the provider about one order; if it is really paid, confirm it (once) and deduct stock. */
async function confirmOrder(base, prov, order, reference) {
  const cfg = (await fbGet(cfgPath(base, prov))) || {}, sec = await getSecrets(base, vault(prov));
  if (!cfg.ready || !FIELDS[prov].every((f) => sec[f])) return { ok: false, error: 'This store has not finished setting up ' + (prov === 'monnify' ? 'Moniepoint' : 'OPay') + ' payments.' };
  const total = await priceOrder(base, order);
  const r = await ADAPTERS[prov].verify({ cfg, sec, order, reference, total });
  if (!r.ok) return { ok: false, error: r.error, status: 502 };
  if (!r.paid) return { ok: true, paid: false, pending: !!r.pending, status: r.status || '' };
  const m = await markPaid(base, reference, (cur) => Object.assign({}, cur, { status: 'paid', paidAt: new Date().toISOString(), method: prov, total }));
  if (m.claimed) await deductStock(base, order);
  return { ok: true, paid: true, order: m.order || order, claimed: m.claimed };
}

/* ── placing an order on the SERVER ─────────────────────────────────────────────────────────
   Before, the shopper's browser wrote the order (with its own prices and total) straight into the database and
   subtracted stock itself, so anyone could set a ₦1 total or zero a shop's stock, and two buyers of the last item
   both succeeded (stock went negative). Now the server prices every line from the product list, and takes stock with a
   conditional write (ETag): if two people race for the last unit, only one wins and the other gets "only N left". */
class StockError extends Error { constructor(m) { super(m); this.code = 'STOCK'; } }
async function takeStock(base, id, qty) {   // returns true if stock was taken, false if the item is not stock-tracked
  const url = `${base}/products/${enc(id)}/quantity.json`;
  for (let i = 0; i < 6; i++) {
    const r = await fetch(url, { headers: { 'X-Firebase-ETag': 'true' } });
    const etag = r.headers.get('etag'), cur = r.ok ? await r.json() : null;
    if (typeof cur !== 'number') return false;
    if (cur < qty) throw new StockError(cur <= 0 ? 'Sorry, this item just sold out.' : `Only ${cur} left in stock.`);
    const w = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'if-match': etag }, body: JSON.stringify(cur - qty) });
    if (w.status === 412) continue;
    if (!w.ok) throw new Error('Database write failed (' + w.status + ')');
    return true;
  }
  throw new Error('This item is very busy right now. Please try again.');
}
async function giveBackStock(base, taken) { for (const t of taken) await fetch(`${base}/products/${enc(t.id)}/quantity.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ '.sv': { increment: t.qty } }) }).catch(() => {}); }
const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
async function placeOrder(base, o) {
  const ref = String(o.ref || ''); if (!safeRef(ref)) return { code: 400, error: 'Bad order reference' };
  const c = o.customer || {}, customer = { name: clip(c.name, 120), email: clip(c.email, 160), phone: clip(c.phone, 30), address: clip(c.address, 300) };
  if (!customer.name) return { code: 400, error: 'Please enter your full name' };
  if (customer.phone.replace(/\D/g, '').length < 10) return { code: 400, error: 'Please enter a valid phone number' };
  const method = String(o.method || ''); if (!['monnify', 'opay', 'transfer', 'whatsapp', 'cod'].includes(method)) return { code: 400, error: 'Unknown payment method' };
  const raw = Array.isArray(o.items) ? o.items.slice(0, 60) : []; if (!raw.length) return { code: 400, error: 'Your cart is empty' };
  const lines = new Map();   // same product + size twice in a cart = one line
  for (const it of raw) {
    const id = clip(it.k || it.id, 120), qty = Math.floor(Number(it.q || it.qty)); if (!id || !(qty >= 1 && qty <= 999)) return { code: 400, error: 'Bad item quantity' };
    const key = id + '|' + clip(it.size, 40), cur = lines.get(key); if (cur) cur.qty += qty; else lines.set(key, { id, qty, size: clip(it.size, 40) });
  }
  const items = []; let total = 0;
  for (const l of lines.values()) {
    const p = await fbGet(`${base}/products/${enc(l.id)}`);
    if (!p || !(Number(p.price) > 0)) return { code: 409, error: 'An item in your cart is no longer available.' };
    const img = typeof p.image === 'string' && p.image.length < 400 && !p.image.startsWith('data:') ? p.image : '';
    items.push({ k: l.id, id: l.id, name: clip(p.name, 160), price: Number(p.price), q: l.qty, qty: l.qty, size: l.size, image: img, stockTracked: typeof p.quantity === 'number' });
    total += Number(p.price) * l.qty;
  }
  total = Math.round(total * 100) / 100;
  const online = method === 'monnify' || method === 'opay';
  const order = { ref, customer, customerName: customer.name, phone: customer.phone, address: customer.address, items, total, method, source: 'online', createdAt: new Date().toISOString(), status: online ? 'awaiting_payment' : 'pending' };
  // claim the reference first (a reference can only ever be used once), then take stock, and undo the claim if stock runs out
  const url = `${base}/orders/${enc(ref)}.json`;
  const w = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'if-match': 'null_etag' }, body: JSON.stringify(order) });
  if (w.status === 412) return { code: 409, error: 'That order reference was already used. Please try again.' };
  if (!w.ok) throw new Error('Database write failed (' + w.status + ')');
  if (!online) {   // card orders take stock when the payment is confirmed (existing flow); everything else reserves it now
    const taken = [];
    try { for (const it of items) { if (it.stockTracked && await takeStock(base, it.id, it.qty)) taken.push({ id: it.id, qty: it.qty }); } }
    catch (e) { await giveBackStock(base, taken); await fetch(url, { method: 'DELETE' }).catch(() => {}); if (e instanceof StockError) return { code: 409, error: e.message, stock: true }; throw e; }
  }
  return { code: 200, order };
}
const publicOrder = (o) => ({ ref: o.ref, status: o.status, method: o.method, total: o.total, customer: { name: (o.customer && o.customer.name) || o.customerName || '', phone: (o.customer && o.customer.phone) || o.phone || '' } });
const safeRef = (r) => /^[A-Za-z0-9_-]{6,80}$/.test(String(r || ''));

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const q0 = req.query || {};
  if (req.method === 'GET' && q0.action === 'catalog') {   // the storefront's product list: everything a shopper needs, none of what a competitor would love (cost, supplier, margin)
    try {
      const base = await baseFor(q0.o), all = (await fbGet(`${base}/products`)) || null;
      if (all) Object.keys(all).forEach((k) => { const p = all[k]; if (p && typeof p === 'object') Object.keys(p).forEach((f) => { if (/^(cost|buy|purchase|supplier|margin|profit|wholesale|internal|note)/i.test(f)) delete p[f]; }); });
      res.setHeader('Cache-Control', 'public, s-maxage=10, stale-while-revalidate=60');
      return res.status(200).json(all);
    } catch (e) { return bad(res, 500, 'Could not load products'); }
  }
  if (req.method !== 'POST') return bad(res, 405, 'POST only');
  const q = req.query || {};
  const b = jbody(req), action = b.action || q.action, provider = b.provider;
  try {
    const base = await baseFor(b.owner || q.o);

    if (action === 'place') {
      const th = await throttle('ck-place', clientIp(req), 40, 10 * 60000); if (!th.ok) return bad(res, 429, 'Too many orders from this connection. Please wait a few minutes.');
      const r = await placeOrder(base, b.order || {});
      if (r.code !== 200) return bad(res, r.code, r.error, r.stock ? { code: 'STOCK' } : undefined);
      return res.status(200).json({ ok: true, order: r.order });
    }

    /* webhook: set  https://YOUR-DOMAIN/api/checkout?action=webhook&o=<your username>  as the notification URL in Moniepoint/OPay.
       A webhook is only a nudge: we NEVER trust its content. We find the order it names and ask the provider directly,
       so a forged call cannot mark anything paid. (This closes the "paid but order not confirmed" gap without the customer returning.) */
    if (action === 'webhook') {
      const th = await throttle('ck-hook', clientIp(req), 120, 10 * 60000); if (!th.ok) return res.status(200).json({ ok: true });
      const d = (b.eventData && typeof b.eventData === 'object' ? b.eventData : (b.payload && typeof b.payload === 'object' ? b.payload : b)) || {};
      const ref = [d.paymentReference, d.reference, d.merchantReference, b.paymentReference, b.reference].find((x) => safeRef(x));
      if (!ref) return res.status(200).json({ ok: true });
      const order = await fbGet(`${base}/orders/${enc(ref)}`);
      if (order && order.status === 'awaiting_payment' && PROVIDERS.includes(order.payProvider)) { try { await confirmOrder(base, order.payProvider, order, ref); } catch (e) { /* the sweep will retry */ } }
      return res.status(200).json({ ok: true });
    }

    if (action === 'config') {
      const out = {};
      for (const p of PROVIDERS) {
        const cfg = (await fbGet(cfgPath(base, p))) || {};
        out[p] = { ready: !!cfg.ready, env: cfg.env || 'live', updatedAt: cfg.updatedAt || null };
      }
      return res.status(200).json({ ok: true, providers: out });
    }

    if (action === 'save') {
      if (!PROVIDERS.includes(provider)) return bad(res, 400, 'Unknown provider');
      const pw = await ownerPasswordOk(req, b.owner, b.password);
      if (!pw.ok) return pw.why === 'rate' ? bad(res, 429, 'Too many attempts. Please wait ' + pw.min + ' minute(s) and try again.')
        : pw.why === 'login' ? bad(res, 401, 'Please log in again, then save your payment keys.', { code: 'NO_SESSION' })
        : bad(res, 403, 'Wrong password. Enter the password you log in with.');
      const incoming = b.secrets || {};
      const keep = await getSecrets(base, vault(provider)).catch((e) => { if (e.code === 'NO_ENC_KEY') throw e; return {}; });
      FIELDS[provider].forEach((f) => { const v = incoming[f]; if (typeof v === 'string' && v.trim()) keep[f] = v.trim().slice(0, 400); });
      const ready = FIELDS[provider].every((f) => !!keep[f]);
      await putSecrets(base, vault(provider), keep);
      await fbPut(cfgPath(base, provider), { ready, env: b.env === 'sandbox' ? 'sandbox' : 'live', updatedAt: new Date().toISOString() });
      return res.status(200).json({ ok: true, ready });
    }

    if (action === 'init' || action === 'verify') {
      if (action === 'init' && !PROVIDERS.includes(provider)) return bad(res, 400, 'Unknown provider');
      const reference = String(b.reference || '');
      if (!safeRef(reference)) return bad(res, 400, 'Bad order reference');
      const order = await fbGet(`${base}/orders/${enc(reference)}`);
      if (!order) return bad(res, 404, 'Order not found');
      const prov = action === 'init' ? provider : order.payProvider;
      if (!PROVIDERS.includes(prov)) return bad(res, 400, 'This order was not started with an online payment.');
      const cfg = (await fbGet(cfgPath(base, prov))) || {};
      const sec = await getSecrets(base, vault(prov));
      if (!cfg.ready || !FIELDS[prov].every((f) => sec[f])) return bad(res, 400, 'This store has not finished setting up ' + (prov === 'monnify' ? 'Moniepoint' : 'OPay') + ' payments.');

      if (action === 'init') {
        if (order.status !== 'awaiting_payment') return bad(res, 400, 'This order can no longer be paid.');
        let returnUrl = String(b.returnUrl || '');
        try { const u = new URL(returnUrl); if (!/^https?:$/.test(u.protocol)) throw new Error('x'); returnUrl = u.toString(); } catch (e) { return bad(res, 400, 'Bad return URL'); }
        const total = await priceOrder(base, order);
        const c = order.customer || {};
        const r = await ADAPTERS[prov].init({ cfg, sec, total, reference, returnUrl, name: c.name || order.customerName || 'Customer', email: c.email || 'customer@example.com', phone: c.phone || order.phone || '' });
        if (!r.ok) return bad(res, 400, r.error);
        await fbPut(`${base}/orders/${enc(reference)}`, Object.assign({}, order, { payProvider: prov, payRef: r.payRef || '', total, payStartedAt: new Date().toISOString() }));
        return res.status(200).json({ ok: true, url: r.url });
      }

      // verify
      if (order.status === 'paid') return res.status(200).json({ ok: true, paid: true, order: publicOrder(order) });
      const c = await confirmOrder(base, prov, order, reference);
      if (!c.ok) return bad(res, c.status || 400, c.error);
      if (!c.paid) return res.status(200).json({ ok: true, paid: false, pending: !!c.pending, status: c.status || '' });
      return res.status(200).json({ ok: true, paid: true, order: publicOrder(c.order) });
    }

    /* sweep: re-check recent card payments that were started but never confirmed (customer paid, then closed the tab / lost signal).
       Run from the dashboard by a signed-in owner or staff member; it only ever marks an order paid when the provider itself says so. */
    if (action === 'sweep') {
      const tok = sessionOf(req), owner = String(b.owner || 'admin').toLowerCase();
      if (!sessionForStore(tok, owner)) return bad(res, 401, 'Please log in again.', { code: 'NO_SESSION' });
      const th = await throttle('ck-sweep', owner, 20, 10 * 60000); if (!th.ok) return res.status(200).json({ ok: true, checked: 0, confirmed: 0, pending: 0, throttled: true });
      const since = 'QC_' + (Date.now() - 3 * 86400000);   // order refs are QC_<timestamp>_<random>, so a key range = "last 3 days" without any index
      let recent = null;
      try { const rq = await fetch(`${base}/orders.json?orderBy="$key"&startAt=${enc(JSON.stringify(since))}`); if (rq.ok) recent = (await rq.json()) || {}; } catch (e) { }
      if (recent === null) return res.status(200).json({ ok: true, checked: 0, confirmed: 0, pending: 0, unavailable: true });
      const due = Object.keys(recent).map((k) => ({ ref: k, o: recent[k] }))
        .filter((x) => x.o && x.o.status === 'awaiting_payment' && PROVIDERS.includes(x.o.payProvider) && safeRef(x.ref) && Date.now() - Date.parse(x.o.payStartedAt || 0) > 90 * 1000)
        .slice(0, 15);
      let confirmed = 0, pending = 0; const done = [];
      for (const x of due) {
        try { const c = await confirmOrder(base, x.o.payProvider, x.o, x.ref); if (c.ok && c.paid) { if (c.claimed) { confirmed++; done.push(x.ref); } } else pending++; } catch (e) { pending++; }
      }
      return res.status(200).json({ ok: true, checked: due.length, confirmed, pending, refs: done });
    }

    return bad(res, 400, 'Unknown action');
  } catch (e) {
    if (e.code === 'NO_ENC_KEY') return bad(res, 500, e.message, { code: 'NO_ENC_KEY' });
    return bad(res, 500, 'Payment server error: ' + (e.message || e));
  }
};
