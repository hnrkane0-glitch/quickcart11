// Merged: former t_api2.js and t_api3.js (file-count limit). Run:  node t_api_extra.js t_api2   |   node t_api_extra.js t_api3
const suites = {
  t_api2() {
const seed = require('./seed.js'); const BASE = process.env.BASE, ROOT = process.env.QC_ROOT;
const call = async (p, b, tok) => { const r = await fetch(BASE + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, tok ? { Authorization: 'Bearer ' + tok } : {}), body: JSON.stringify(b) }); let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j }; };
const dump = async () => (await fetch(BASE + '/__dump')).json();
const reset = async (fn) => { const d = seed(ROOT); const q = require(ROOT + '/api/_qc.js'); d.users.demo.terminal_vault = { online_monnify: q.seal({ apiKey: 'MK_x', secretKey: 'sk', contractCode: '123' }) }; d.users.demo.settings.online_pay = { monnify: { ready: true, env: 'sandbox' } }; if (fn) fn(d); await fetch(BASE + '/__reset', { method: 'POST', body: JSON.stringify(d) }); };
let fails = 0, n = 0; const t = (name, ok, extra) => { n++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (!ok && extra ? '  → ' + extra : '')); if (!ok) fails++; };
const cust = { name: 'Ada Obi', email: 'a@b.co', phone: '08011112222', address: '12 Ring Rd, Ibadan' };
const ord = (ref, items, method) => ({ action: 'place', owner: 'demo', order: { ref, customer: cust, items, method: method || 'transfer', total: 1 } });
const R = (c) => 'QC_' + Date.now() + '_' + c + Math.random().toString(36).slice(2, 7).toUpperCase();
(async () => {
  console.log('== PLACE ORDER (server-side)');
  await reset();
  let r = await call('/api/checkout', ord(R('A'), [{ id: 'p1', q: 2, price: 1, name: 'hacked' }]));
  t('order placed', r.j.ok === true, JSON.stringify(r.j));
  t('shopper-supplied price/total are ignored (server prices: 2 × ₦5,000)', r.j.order && r.j.order.total === 10000 && r.j.order.items[0].price === 5000 && r.j.order.items[0].name === 'Rice 5kg', JSON.stringify(r.j.order && [r.j.order.total, r.j.order.items[0]]));
  t('status can only be pending (never "paid") for offline methods', r.j.order.status === 'pending');
  let D = await dump(); t('stock reserved on the server (10 → 8)', D.users.demo.products.p1.quantity === 8, D.users.demo.products.p1.quantity);
  const ref1 = R('B'); await call('/api/checkout', ord(ref1, [{ id: 'p2', q: 1 }])); r = await call('/api/checkout', ord(ref1, [{ id: 'p2', q: 1 }])); t('same reference cannot be used twice', r.s === 409, r.s);
  r = await call('/api/checkout', ord(R('C'), [{ id: 'nope', q: 1 }])); t('unknown product is refused', r.s === 409);
  r = await call('/api/checkout', ord(R('D'), [{ id: 'p2', q: 999 }])); t('asking for more than the stock → "Only N left"', r.s === 409 && r.j.code === 'STOCK' && /Only 2 left/.test(r.j.error), JSON.stringify(r.j));
  D = await dump(); t('failed order leaves no trace (no order, stock unchanged)', D.users.demo.products.p2.quantity === 2 && Object.keys(D.users.demo.orders).length === 2, JSON.stringify(D.users.demo.products.p2));
  r = await call('/api/checkout', { action: 'place', owner: 'demo', order: { ref: R('E'), customer: { name: 'x', phone: '12' }, items: [{ id: 'p1', q: 1 }], method: 'cod' } }); t('bad customer details refused', r.s === 400);
  r = await call('/api/checkout', ord(R('F'), [{ id: 'p1', q: 1 }], 'paid')); t('unknown payment method refused', r.s === 400);
  console.log('== OVERSELL RACE');
  await reset(d => { d.users.demo.products.p2.quantity = 3; });
  const rs = await Promise.all(Array.from({ length: 10 }, (_, i) => call('/api/checkout', ord(R('G' + i), [{ id: 'p2', q: 1 }]))));
  const okc = rs.filter(x => x.j && x.j.ok).length; D = await dump();
  t('10 buyers race for 3 units → exactly 3 succeed', okc === 3, 'succeeded=' + okc);
  t('stock ends at exactly 0 (never negative)', D.users.demo.products.p2.quantity === 0, D.users.demo.products.p2.quantity);
  t('the 7 losers were told it sold out', rs.filter(x => x.j && x.j.code === 'STOCK').length === 7);
  console.log('== CARD ORDER + WEBHOOK');
  await reset(); const cref = R('H'); r = await call('/api/checkout', ord(cref, [{ id: 'p1', q: 2 }], 'monnify'));
  t('card order is created as awaiting_payment, stock NOT taken yet', r.j.ok && r.j.order.status === 'awaiting_payment' && (await dump()).users.demo.products.p1.quantity === 10);
  await call('/api/checkout', { action: 'init', owner: 'demo', provider: 'monnify', reference: cref, returnUrl: 'http://localhost/store?store=demo' });
  let h = await call('/api/checkout?action=webhook&o=demo', { eventType: 'SUCCESSFUL_TRANSACTION', eventData: { paymentReference: cref } });
  t('webhook answers 200', h.s === 200); t('FORGED webhook (nothing actually paid) changes nothing', (await dump()).users.demo.orders[cref].status === 'awaiting_payment');
  await fetch(BASE + '/__paid?ref=' + cref);
  await Promise.all([1, 2, 3].map(() => call('/api/checkout?action=webhook&o=demo', { eventType: 'SUCCESSFUL_TRANSACTION', eventData: { paymentReference: cref } })));
  D = await dump(); t('real payment + webhook (no customer return needed) → order paid', D.users.demo.orders[cref].status === 'paid');
  t('stock deducted once even with 3 simultaneous webhooks (10 → 8)', D.users.demo.products.p1.quantity === 8, D.users.demo.products.p1.quantity);
  console.log('== CATALOG');
  const c = await (await fetch(BASE + '/api/checkout?action=catalog&o=demo')).json();
  t('catalog returns products with price/stock/name', c && c.p1 && c.p1.price === 5000 && c.p1.quantity === 8);
  t('catalog hides cost price', c && !('cost' in c.p1) && !('cost' in c.p2), JSON.stringify(c.p1));
  console.log('\n' + (fails ? fails + ' of ' + n + ' FAILED' : 'ALL ' + n + ' PASSED')); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('ERR', e); process.exit(2); });

  },
  t_api3() {
const seed = require('./seed.js'); const BASE = process.env.BASE, ROOT = process.env.QC_ROOT;
const call = async (p, b, tok) => { const r = await fetch(BASE + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, tok ? { Authorization: 'Bearer ' + tok } : {}), body: JSON.stringify(b) }); let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j }; };
const reset = async (fn) => { const d = seed(ROOT); if (fn) fn(d); await fetch(BASE + '/__reset', { method: 'POST', body: JSON.stringify(d) }); };
let fails = 0, n = 0; const t = (name, ok, extra) => { n++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (!ok && extra ? '  → ' + extra : '')); if (!ok) fails++; };
const login = async (u, p) => (await call('/api/auth', { action: 'login', user: u, pass: p || 'Passw0rd!' })).j;
(async () => {
  console.log('== CREDIT PASSPORT');
  const now = Date.now(); let k = 0;
  await reset(d => { const o = {}; for (let day = 150; day >= 1; day--) { const n2 = day % 3 === 0 ? 0 : 2 + (day % 4); for (let i = 0; i < n2; i++) { const ref = 'QC_' + (now - day * 864e5 - i * 3e6) + '_X' + (k++); o[ref] = { ref, status: i % 9 === 0 ? 'cancelled' : 'paid', total: 4000 + (i * 700) + day * 5, method: i % 2 ? 'transfer' : 'cod', createdAt: new Date(now - day * 864e5 - i * 3e6).toISOString(), customer: { phone: '0801000' + String(1000 + (k % 12)) } }; } } o.BIG_CANCELLED = { status: 'cancelled', total: 9e6, createdAt: new Date().toISOString() }; o.BIG_PENDING = { status: 'awaiting_payment', total: 7e6, createdAt: new Date().toISOString() }; d.users.demo.orders = o; });
  const OL = await login('demo'); let r = await call('/api/passport', { action: 'issue' });
  t('issuing requires a signed-in owner', r.s === 401);
  const other = await login('other', 'OtherPass1!'); r = await call('/api/passport', { action: 'issue' }, other.token);
  t('another shop gets ITS OWN (empty) record, never demo\'s', r.j.ok && r.j.passport.sales === 0, JSON.stringify(r.j.passport && r.j.passport.sales));
  r = await call('/api/passport', { action: 'issue', revenue: 999999999, score: 100 }, OL.token); const P = r.j.passport, code = r.j.code;
  t('statement issued with a QCP- code', r.j.ok && /^QCP-[A-Z0-9]+-[A-F0-9]{10}$/.test(code), JSON.stringify(r.j).slice(0, 120));
  t('figures are computed by the server — client-supplied "revenue/score" ignored', P.revenue < 5e6 && P.score < 100, 'revenue=' + P.revenue);
  t('cancelled and unpaid orders are NOT counted (₦16m of fake orders ignored)', P.revenue < 5e6 && P.sales > 100, 'sales=' + P.sales + ' revenue=' + P.revenue);
  t('6 months of history returned', P.months.length === 6 && P.months.some(m => m.revenue > 0));
  t('score is sensible for a steady shop (40–100) with a band', P.score >= 40 && P.score <= 100 && !!P.band, P.score + ' ' + P.band);
  console.log('   (info) score', P.score, P.band, '| sales', P.sales, '| revenue', P.revenue, '| steadiness', P.steadiness + '%', '| repeat', P.repeatPct + '%', '| digital', P.digitalPct + '%', '| growth', P.growthPct);
  let v = await call('/api/passport', { action: 'verify', code }); t('anyone can verify the code (no login)', v.j.valid === true && v.j.passport.business === 'Demo Shop', JSON.stringify(v.j).slice(0, 100));
  v = await (await fetch(BASE + '/api/passport?action=verify&code=' + code)).json(); t('verification also works via a plain link (GET)', v.valid === true);
  v = await call('/api/passport', { action: 'verify', code: code.slice(0, -1) + (code.endsWith('A') ? 'B' : 'A') }); t('altered code is rejected', v.j.valid === false);
  v = await call('/api/passport', { action: 'verify', code: 'QCP-ABCDEFGH-0123456789' }); t('invented code is rejected', v.j.valid === false);
  // tamper with the stored snapshot (someone edits the database to inflate revenue)
  const dump = await (await fetch(BASE + '/__dump')).json(); const key = code;
  await fetch(BASE + '/__fb/passports/' + key + '/data/revenue.json', { method: 'PUT', body: '99999999' });
  v = await call('/api/passport', { action: 'verify', code }); t('a snapshot edited after issue FAILS verification (tamper-evident)', v.j.valid === false);
  await reset(d => { d.users.demo.orders = { a: { status: 'paid', total: 5000, createdAt: new Date().toISOString() } }; });
  const OL2 = await login('demo'); r = await call('/api/passport', { action: 'issue' }, OL2.token); t('brand-new shop: score is capped and explained', r.j.passport.score <= 35 && /history|recorded/i.test(r.j.passport.note), JSON.stringify(r.j.passport && [r.j.passport.score, r.j.passport.note]));
  console.log('\n' + (fails ? fails + ' of ' + n + ' FAILED' : 'ALL ' + n + ' PASSED')); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('ERR', e); process.exit(2); });

  },
};
const which = process.argv[2] || 't_api2';
if (!suites[which]) { console.error('usage: node t_api_extra.js t_api2|t_api3'); process.exit(2); }
suites[which]();
