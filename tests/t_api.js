const seed = require('./seed.js');
const BASE = process.env.BASE, ROOT = process.env.QC_ROOT, NEW = process.env.NEW === '1';
const call = async (p, b, tok, extraHdr) => { const r = await fetch(BASE + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, tok ? { Authorization: 'Bearer ' + tok } : {}, extraHdr || {}), body: JSON.stringify(b) }); let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j }; };
const get = async (p) => (await fetch(BASE + p)).json();
const reset = (extra) => { const d = seed(ROOT); if (extra) extra(d); return fetch(BASE + '/__reset', { method: 'POST', body: JSON.stringify(d) }); };
const dump = () => get('/__dump');
let fails = 0, n = 0; const t = (name, ok, extra) => { n++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (!ok && extra ? '  → ' + extra : '')); if (!ok) fails++; };
const login = async (u, p) => (await call('/api/auth', { action: 'login', user: u, pass: p || 'Passw0rd!' })).j;
(async () => {
  console.log('== AUTH');
  await reset(); let L = await login('demo'); t('owner login', L.ok, L.error); let tok = L.token;
  let r = await call('/api/auth', { action: 'change-password', newPass: 'Hacked-pass-9', force: true }, tok);
  t('change-password cannot skip the old password (no "force")', r.j.ok !== true);
  r = await call('/api/auth', { action: 'change-password', oldPass: 'Passw0rd!', newPass: 'Brand-new-pass-1' }, tok);
  t('change-password with correct old password works', r.j.ok === true, r.j.error);
  if (NEW) {
    const stale = await call('/api/auth', { action: 'me' }, tok);
    t('old session token stops working after a password change', stale.s === 401 && stale.j.code === 'NO_SESSION', JSON.stringify(stale.j).slice(0, 120));
    const fresh = await call('/api/auth', { action: 'me' }, r.j.token); t('device that changed it gets a fresh working token', fresh.j.ok === true, JSON.stringify(fresh.j).slice(0, 100));
    const again = await login('demo', 'Brand-new-pass-1'); t('can log in with new password', again.ok === true);
  }
  await reset(); L = await login('demo'); const rr = await call('/api/auth', { action: 'verify-password', pass: 'Passw0rd!' }, L.token); t('verify-password accepts the right password', rr.j.ok === true);
  { const O = await login('other', 'OtherPass1!'); let blocked = false;
    for (let i = 0; i < 30; i++) { const v = await call('/api/auth', { action: 'verify-password', pass: 'wrong' + i }, O.token); if (v.s === 429) { blocked = true; break; } }
    t('verify-password is rate limited (no free password-guessing)', blocked); }
  // staff
  await reset(); const SL = await call('/api/auth', { action: 'staff-login', company: 'demo@shop.com', user: 'sam', pass: 'samsam1' }); t('staff login by owner e-mail (case-insensitive)', SL.j.ok === true, SL.j.error);
  const OL = await login('demo'); await call('/api/auth', { action: 'staff-status', key: 'staff-sam-1', status: 'suspended' }, OL.token);
  const me = await call('/api/auth', { action: 'me' }, SL.j.token); t('suspended staff session is rejected', me.j.ok !== true);
  const dbt = await call('/api/auth', { action: 'dbtoken' }, SL.j.token); t('suspended staff cannot get a database token', dbt.j.ok !== true);
  await call('/api/auth', { action: 'staff-status', key: 'staff-sam-1', status: 'active' }, OL.token);
  // staff usernames per company
  await reset(d => { d.users['user_b_1'] = { username: 'bcorp', email: 'b@corp.com', password: require(ROOT + '/api/_qc.js').hashPw('Passw0rd!'), plan: 'pro', status: 'active', subExpires: new Date(Date.now() + 864e6).toISOString() }; });
  const BL = await login('bcorp'); const dup = await call('/api/auth', { action: 'staff-save', username: 'sam', password: 'secret1', role: 'cashier', modules: ['pos'] }, BL.token);
  t('another company can reuse a staff username ("sam")', dup.j.ok === true, dup.j.error);
  const dup2 = await call('/api/auth', { action: 'staff-save', username: 'bcorp', password: 'secret1' }, BL.token); t('...but cannot take an owner\'s username', dup2.s === 409);
  const sl2 = await call('/api/auth', { action: 'staff-login', company: 'b@corp.com', user: 'sam', pass: 'secret1' }); t('each company\'s "sam" logs into their own company', sl2.j.ok === true && sl2.j.rec && sl2.j.rec.owner === 'bcorp', sl2.j.error);
  const sl3 = await call('/api/auth', { action: 'staff-login', company: 'demo@shop.com', user: 'sam', pass: 'samsam1' }); t('...and the original "sam" still works', sl3.j.ok === true);
  // scale: login with an unknown e-mail
  await reset(); await get('/__dblog'); await call('/api/auth', { action: 'login', user: 'demo@shop.com', pass: 'Passw0rd!' }); const log1 = await get('/__dblog');
  const fullReads = (l) => l.filter(x => /^GET \/users\.json$/.test(x)).length;
  console.log('   (info) full /users downloads for 1 login using the lower-case form of a mixed-case stored e-mail: ' + fullReads(log1));
  await call('/api/auth', { action: 'login', user: 'demo@shop.com', pass: 'Passw0rd!' }); const log2 = await get('/__dblog');
  if (NEW) t('repeat unknown-case logins do not re-download the whole users tree', fullReads(log2) === 0, 'reads=' + fullReads(log2));
  console.log('== CHECKOUT / ONLINE CARD');
  await reset(); L = await login('demo'); tok = L.token;
  const sec = { apiKey: 'MK_x', secretKey: 'sk', contractCode: '123' };
  let sv = await call('/api/checkout', { action: 'save', owner: 'demo', provider: 'monnify', password: 'Passw0rd!', secrets: sec }, tok);
  t('owner can save Monnify keys (correct password + session)', sv.j.ok === true && sv.j.ready === true, sv.j.error);
  if (NEW) {
    sv = await call('/api/checkout', { action: 'save', owner: 'demo', provider: 'monnify', password: 'nope', secrets: sec }, tok); t('wrong password is refused', sv.s === 403);
    sv = await call('/api/checkout', { action: 'save', owner: 'demo', provider: 'monnify', password: 'Passw0rd!', secrets: sec }); t('no session → refused (can\'t brute-force passwords anonymously)', sv.s === 401);
    const OT = await login('other', 'OtherPass1!'); sv = await call('/api/checkout', { action: 'save', owner: 'demo', provider: 'monnify', password: 'Passw0rd!', secrets: sec }, OT.token); t('another store\'s owner cannot change demo\'s keys', sv.j.ok !== true);
    const ST = await call('/api/auth', { action: 'staff-login', company: 'demo@shop.com', user: 'sam', pass: 'samsam1' }); sv = await call('/api/checkout', { action: 'save', owner: 'demo', provider: 'monnify', password: 'samsam1', secrets: sec }, ST.j.token); t('staff cannot change payment keys', sv.j.ok !== true);
    { await reset(d => { d.users.user_c_1 = { username: 'cust', email: 'c@c.com', password: require(ROOT + '/api/_qc.js').hashPw('Passw0rd!'), plan: 'pro', status: 'active', subExpires: new Date(Date.now() + 864e6).toISOString() }; });
      const C = await login('cust'); let hit429 = false; for (let i = 0; i < 12; i++) { const x = await call('/api/checkout', { action: 'save', owner: 'cust', provider: 'monnify', password: 'guess' + i, secrets: sec }, C.token); if (x.s === 429) { hit429 = true; break; } }
      t('key-save password guessing is rate limited', hit429); }
  }
  // fresh state for the order flow: enable Monnify directly, bypassing the throttle of the previous block
  await reset(); L = await login('demo'); tok = L.token;
  sv = await call('/api/checkout', { action: 'save', owner: 'demo', provider: 'monnify', password: 'Passw0rd!', secrets: sec }, tok);
  if (!NEW) { // original code can never save, so seed the encrypted vault directly with the original helper
    const q = require(ROOT + '/api/_qc.js'); const d = seed(ROOT); d.users.demo.terminal_vault = { online_monnify: q.seal(sec) }; d.users.demo.settings.online_pay = { monnify: { ready: true, env: 'sandbox' } }; await fetch(BASE + '/__reset', { method: 'POST', body: JSON.stringify(d) });
  }
  const mkOrder = (ref, qty, when) => fetch(BASE + '/__fb/users/demo/orders/' + ref + '.json', { method: 'PUT', body: JSON.stringify({ ref, status: 'awaiting_payment', method: 'monnify', customer: { name: 'Ada', email: 'a@b.co', phone: '08011112222' }, items: [{ k: 'p1', id: 'p1', name: 'Rice 5kg', price: 5000, q: qty, qty }], total: 5000 * qty, createdAt: new Date().toISOString() }) });
  const REF = 'QC_' + Date.now() + '_AAAAAA';
  await mkOrder(REF, 2);
  let ini = await call('/api/checkout', { action: 'init', owner: 'demo', provider: 'monnify', reference: REF, returnUrl: 'http://localhost/store?store=demo' }); t('init creates a hosted payment page', ini.j.ok && /pay\.test/.test(ini.j.url), ini.j.error);
  let ver = await call('/api/checkout', { action: 'verify', owner: 'demo', reference: REF }); t('verify before payment → pending, not paid', ver.j.ok && ver.j.paid === false, JSON.stringify(ver.j));
  await fetch(BASE + '/__paid?ref=' + REF);
  const vs = await Promise.all([1, 2, 3, 4, 5].map(() => call('/api/checkout', { action: 'verify', owner: 'demo', reference: REF })));
  t('5 simultaneous verify calls all report paid', vs.every(x => x.j.ok && x.j.paid === true), JSON.stringify(vs.map(x => x.j.error || x.j.paid)));
  const D = await dump(); const q = D.users.demo.products.p1.quantity;
  t('stock deducted exactly ONCE (10 − 2 = 8)', q === 8, 'quantity is ' + q);
  t('order marked paid', D.users.demo.orders[REF].status === 'paid');
  if (NEW) {
    console.log('== SWEEP (customer paid then closed the tab)');
    const R2 = 'QC_' + Date.now() + '_BBBBBB', R3 = 'QC_' + Date.now() + '_CCCCCC';
    await mkOrder(R2, 1); await mkOrder(R3, 1);
    for (const R of [R2, R3]) { await call('/api/checkout', { action: 'init', owner: 'demo', provider: 'monnify', reference: R, returnUrl: 'http://localhost/store?store=demo' }); const o = (await dump()).users.demo.orders[R]; o.payStartedAt = new Date(Date.now() - 10 * 60000).toISOString(); await fetch(BASE + '/__fb/users/demo/orders/' + R + '.json', { method: 'PUT', body: JSON.stringify(o) }); }
    await fetch(BASE + '/__paid?ref=' + R2);   // R2 was paid at the bank, R3 was not
    let sw = await call('/api/checkout', { action: 'sweep', owner: 'demo' }); t('sweep needs a session', sw.s === 401);
    sw = await call('/api/checkout', { action: 'sweep', owner: 'demo' }, tok); t('sweep confirms the paid order, leaves the unpaid one', sw.j.ok && sw.j.confirmed === 1 && sw.j.pending === 1, JSON.stringify(sw.j));
    const D2 = await dump(); t('swept order is paid and stock reduced (8 − 1 = 7)', D2.users.demo.orders[R2].status === 'paid' && D2.users.demo.products.p1.quantity === 7, 'q=' + D2.users.demo.products.p1.quantity);
    t('unpaid order is untouched', D2.users.demo.orders[R3].status === 'awaiting_payment');
    sw = await call('/api/checkout', { action: 'sweep', owner: 'demo' }, tok); t('running sweep again does not double-deduct', (await dump()).users.demo.products.p1.quantity === 7);
    const OT2 = await login('other', 'OtherPass1!'); sw = await call('/api/checkout', { action: 'sweep', owner: 'demo' }, OT2.token); t('another store\'s owner cannot sweep demo\'s orders', sw.s === 401);
  }
  console.log('== DOMAIN / RESET');
  let dm = await call('/api/domain', { action: 'remove', domain: 'victim-shop.com', owner: 'demo' }); t('domain endpoint refuses anonymous callers', dm.s === 401, 'status ' + dm.s);
  dm = await call('/api/domain', { action: 'add', domain: 'demo-shop.com', owner: 'demo' }, tok); t('domain endpoint works for the signed-in owner', dm.s === 200 && dm.j.ok === true, JSON.stringify(dm.j).slice(0, 100));
  dm = await call('/api/domain', { action: 'add', domain: 'x-shop.com', owner: 'other' }, tok); t('...but not on behalf of another store', dm.s === 401);
  await reset(); await get('/__mails'); await get('/__dblog');
  let fp = await call('/api/forgot-password', { email: 'demo@shop.com' }); t('forgot-password finds an account stored with a mixed-case e-mail', fp.s === 200 && fp.j.ok === true, JSON.stringify(fp.j));
  const mails = await get('/__mails'); t('reset e-mail was sent', mails.length === 1);
  const link = mails[0] && (/href="([^"]+)"/.exec(mails[0].html) || [])[1]; t('reset link points at our own site', !!link && /^https?:\/\/(localhost|quickcart)/.test(link), link);
  fp = await call('/api/forgot-password', { email: 'nobody@nowhere.com' }); t('unknown e-mail gets the same answer (no account probing)', fp.s === 200 && fp.j.ok === true);
  fp = await call('/api/forgot-password', { email: 'demo@shop.com' }, null, { 'x-forwarded-host': 'evil.example' });
  console.log('\n' + (fails ? fails + ' of ' + n + ' FAILED' : 'ALL ' + n + ' PASSED'));
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e); process.exit(2); });
