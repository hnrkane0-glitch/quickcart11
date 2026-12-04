/* QuickCart — dashboard app shell (admin.html).
 * App bar + bottom tab bar + "More" screen. The More screen is generated from the live sidebar,
 * so every feature (including Hotel / Hospital / Lounge / Services and anything added later) is
 * reachable on a phone, and plan / role restrictions are honoured automatically.
 * Nothing here runs on desktop: the elements are display:none unless html.qc-app is set.
 */
(function () {
  'use strict';
  var Q = window.QCApp; if (!Q) return;
  var LOGO = '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#000"/><path d="M22.6 11.2A8.4 8.4 0 1 0 22.6 20.8" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><path d="M17.4 17.4 24.6 24.6" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/></svg>';
  var aside, main, bar, tabs, more, titleEl, backEl, moreOpen = false, last = '', popping = false, tabDefs;

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clean(t) { return String(t || '').replace(/[↗▼▾›»]/g, '').replace(/\s+/g, ' ').trim(); }
  function sbItems() { return [].filter.call(aside.querySelectorAll('.sb'), function (x) { return !x.closest('.sbsub'); }); }
  function panelOf(el) { var m = (el.getAttribute('onclick') || '').match(/go\('(\w+)'/); return m && m[1]; }
  function sbFor(name) { return sbItems().filter(function (x) { return panelOf(x) === name; })[0] || null; }
  function hidden(el) { return !el || el.style.display === 'none' || el.hasAttribute('hidden'); }
  function current() { var p = main && main.querySelector('.panel.on'); return p ? p.id.replace(/^p-/, '') : 'dashboard'; }
  function isStaff() { try { return !!(window.QCDB && QCDB.isStaff && QCDB.isStaff()); } catch (e) { return false; } }
  function allowed(name) { try { return typeof window.canGo !== 'function' || window.canGo(name); } catch (e) { return true; } }

  function titleFor(name) {
    if (name === 'dashboard') return 'Dashboard';
    var sb = sbFor(name); if (sb) { var t = clean(sb.textContent); if (t) return t; }
    var pt = $('#p-' + name + ' .ptitle'); if (pt) return clean(pt.textContent);
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  function openPanel(name) { var sb = sbFor(name); if (typeof window.go === 'function') window.go(name, sb); }

  /* ───────── build ───────── */
  function build() {
    aside = $('aside.sidebar'); main = $('main'); if (!aside || !main || $('#qa-bar')) return;
    document.body.classList.add('qa-admin');

    bar = Q.el(
      '<div id="qa-bar" class="qa-bar" role="banner" data-qa-no>' +
      '<button class="qa-bb" id="qa-back" type="button" aria-label="Back" hidden>' + Q.ICON.back + '</button>' +
      '<button class="qa-greet" id="qa-greet" type="button" aria-label="Account and all features"><span class="qa-av2" id="qa-av2">Q</span><span class="qa-greet-t"><small id="qa-hi">Hello</small><b id="qa-biz">QuickCart</b></span></button>' +
      '<div class="qa-title" id="qa-title">Dashboard</div>' +
      '<div class="qa-acts" id="qa-acts">' +
      '<button class="qa-bb qa-h-only" id="qa-help" type="button" aria-label="Help and support">' + Q.ICON.headset + '</button>' +
      '<button class="qa-bb qa-h-only qa-bell" id="qa-bell" type="button" aria-label="Orders needing attention">' + Q.ICON.bell + '<i class="qa-dot" id="qa-dot" hidden></i></button>' +
      '<button class="qa-bb qa-n-only" id="qa-search" type="button" aria-label="Find a feature">' + Q.ICON.search + '</button></div>' +
      '</div>');
    tabDefs = [
      { id: 'dashboard', label: 'Home', icon: 'home', tab: 'home' },
      { id: 'orders', label: 'Orders', icon: 'orders', tab: 'orders' },
      { id: 'pos', label: 'POS', icon: 'pos', tab: 'pos', center: true },
      { id: 'deals', label: 'Products', icon: 'products', tab: 'products' },
      { id: 'more', label: 'More', icon: 'more', tab: 'more' }
    ];
    tabs = Q.el('<div id="qa-tabs" class="qa-tabs" role="navigation" data-qa-no aria-label="Main">' + tabDefs.map(function (t) {
      return '<button type="button" class="qa-tab' + (t.center ? ' qa-tab-c' : '') + '" data-t="' + t.id + '"><i>' + Q.ICON[t.icon] + '</i><span>' + t.label + '</span></button>';
    }).join('') + '</div>');
    more = Q.el('<section id="qa-more" class="qa-more" data-qa-no aria-label="All features"></section>');
    document.body.appendChild(bar); document.body.appendChild(more); document.body.appendChild(tabs);
    titleEl = $('#qa-title'); backEl = $('#qa-back');

    /* install icon (phones) — sits left of the search icon */
    var ib = Q.installBtn('qa-ibtn-bar'); $('#qa-acts').insertBefore(ib, $('#qa-help'));
    /* tablets in landscape keep the original top bar, so give it an install icon too */
    var navRight = $('nav .nav-in > div:last-of-type'); if (navRight) navRight.insertBefore(Q.installBtn('qa-ibtn-nav'), navRight.firstChild);

    tabs.addEventListener('click', function (e) {
      var b = e.target.closest('.qa-tab'); if (!b) return; Q.haptic(8);
      var id = b.getAttribute('data-t');
      if (id === 'more') { moreOpen ? closeMore() : openMore(); return; }
      if (id === 'pos') { closeMore(true); if (typeof window.openPOS === 'function') window.openPOS(); return; }
      if (!allowed(id)) { if (typeof window.toast === 'function') window.toast('🔒 Your role doesn\'t include this feature'); return; }
      closeMore(true); openPanel(id);
    });
    $('#qa-search').addEventListener('click', function () { Q.haptic(6); openMore(true); });
    $('#qa-greet').addEventListener('click', function () { Q.haptic(6); openMore(); });
    $('#qa-help').addEventListener('click', function () { Q.haptic(6); if (sbFor('help')) openPanel('help'); else openMore(true); });
    $('#qa-bell').addEventListener('click', function () { Q.haptic(6); openPanel('orders'); });
    mountHome();
    backEl.addEventListener('click', function () {
      if (moreOpen) { closeMore(); return; }
      if (history.state && history.state.qa) history.back(); else openPanel('dashboard');
    });
    more.addEventListener('click', onMoreClick);
    more.addEventListener('input', function (e) { if (e.target.id === 'qa-q') filter(e.target.value); });

    /* keep titles / tabs / panel history in step with whatever panel is showing */
    var mo = new MutationObserver(function () { schedule(); });
    mo.observe(main, { subtree: true, attributes: true, attributeFilter: ['class'] });
    var mo2 = new MutationObserver(function () { syncTabs(); });
    mo2.observe(aside, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] });
    window.addEventListener('popstate', onPop);
    Q.onMode(function () { sync(); });
    window.addEventListener('storage', function (e) { if (/qc_logged_user|qc_sub_plan|qc_biz_name/.test(e.key || '')) { syncTabs(); if (moreOpen) renderMore(); } });
    [400, 1500, 3500].forEach(function (ms) { setTimeout(function () { syncTabs(); sync(); }, ms); });
    sync();

    /* pull down to refresh the screen you're on */
    Q.ptr(function () {
      if (moreOpen) return;
      var n = current(); try { window.go(n, sbFor(n)); } catch (e) {}
      return new Promise(function (r) { setTimeout(r, 800); });
    });
  }

  var pending = 0;
  function schedule() { if (pending) return; pending = setTimeout(function () { pending = 0; sync(); }, 20); }


  /* ═════════ HOME — OPay-style: greeting, hero balance, icon grid, recent activity ═════════ */
  var PAL = [['#12a150', '#e6f6ec'], ['#2563eb', '#e8f0fe'], ['#ea7a0c', '#fff1e0'], ['#7c3aed', '#f0eafe'], ['#0f9aa0', '#e2f6f6'], ['#db2777', '#fde8f1'], ['#4f46e5', '#ebebfe'], ['#64748b', '#eef1f5']];
  function pal(label) {
    var l = String(label || '').toLowerCase();
    if (/pos|sale|cash|pay|bank/.test(l)) return PAL[0];
    if (/order|deliver|ship|pending/.test(l)) return PAL[1];
    if (/product|price|deal|coupon|flash|catalog/.test(l)) return PAL[2];
    if (/invent|stock|produc|import/.test(l)) return PAL[3];
    if (/account|invoice|book|report|advis|digest/.test(l)) return PAL[4];
    if (/custom|loyal|referr|affil|news|subscr|leader/.test(l)) return PAL[5];
    if (/hr|human|role|staff|access|setting|domain/.test(l)) return PAL[6];
    var h = 0; for (var i = 0; i < l.length; i++) h = (h * 31 + l.charCodeAt(i)) >>> 0; return PAL[h % PAL.length];
  }
  var QUICK = [
    { label: 'New sale', ico: 'cart', act: 'pos' }, { label: 'Orders', ico: 'package', panel: 'orders' }, { label: 'Products', ico: 'tag', panel: 'deals' },
    { label: 'Inventory', ico: 'archive', panel: 'inventory' }, { label: 'Accounting', ico: 'book', panel: 'accounting' }, { label: 'Customers', ico: 'users', panel: 'customers' },
    { label: 'Invoices', ico: 'receipt', panel: 'invoices' }, { label: 'Stock count', ico: 'clipboard', panel: 'stockcount' }, { label: 'Coupons', ico: 'gift', panel: 'coupons' },
    { label: 'Price levels', ico: 'dollar', panel: 'pricelevel' }, { label: 'Staff', ico: 'briefcase', panel: 'hr' }, { label: 'Loyalty', ico: 'heart', panel: 'loyalty' }
  ];
  var INDUSTRY = /hotel|hosp|lounge|service|clinic|restaur|salon|pharm|school|gym|spa|bar\b|kitchen|room|patient/i;
  var hideBal = false; try { hideBal = localStorage.getItem('qc_hide_bal') === '1'; } catch (e) {}
  var homeEl;

  function money(n) { return '₦' + Math.round(n || 0).toLocaleString('en-NG'); }
  function shown(txt) { return hideBal ? '••••' : txt; }
  function ts(o) { var t = new Date(o.createdAt || o.date || 0).getTime(); return isNaN(t) ? 0 : t; }
  function live(o) { return !/cancel|declin|refund|fail|reject/.test(String(o.status || 'paid').toLowerCase()); }
  function pendingO(o) { return /pending|awaiting/.test(String(o.status || '').toLowerCase()); }
  function dayStart(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); }
  function when(t) {
    if (!t) return '';
    var d = new Date(t), diff = Math.round((dayStart(new Date()) - dayStart(d)) / 864e5);
    var tm = d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' });
    return (diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })) + ', ' + tm;
  }
  function visibleQuick() {
    var out = [];
    QUICK.forEach(function (q) {
      if (out.length >= 7) return;
      if (q.act === 'pos') { var p = sbItems().filter(function (x) { return x.getAttribute('data-mod') === 'POS'; })[0]; if (p && hidden(p)) return; out.push(q); return; }
      var sb = sbFor(q.panel); if (!sb || hidden(sb) || !allowed(q.panel)) return; out.push(q);
    });
    return out;
  }
  function industryItems() {
    return sbItems().filter(function (x) { var n = panelOf(x); return n && !hidden(x) && INDUSTRY.test(n + ' ' + labelOf(x)) && !/^(deals|orders|dashboard)$/.test(n); }).slice(0, 8);
  }
  function tile(ico, label, attrs, hueKey, ext) {
    var pc = pal(hueKey || label);
    return '<button type="button" class="qa-q" ' + attrs + ' style="--c:' + pc[0] + ';--bg:' + pc[1] + '"><i class="qa-ic">' + ico + '</i><span>' + esc(label) + '</span>' + (ext ? '<em>' + Q.ICON.ext + '</em>' : '') + '</button>';
  }

  function homeData() {
    var D = window.QC_DASH, rows = [];
    if (D) Object.keys(D.orders || {}).forEach(function (k) { var o = D.orders[k]; if (o && typeof o === 'object') rows.push({ k: k, o: o, t: ts(o) }); });
    var now = new Date(), t0 = dayStart(now), w0 = t0 - 6 * 864e5, r = { loaded: !!D, prods: D ? Object.keys(D.prods || {}).length : 0, n: rows.length, today: 0, todayN: 0, week: 0, all: 0, pending: 0, days: [], recent: [] };
    for (var i = 0; i < 7; i++) { var d = new Date(w0 + i * 864e5); r.days.push({ l: d.toLocaleDateString('en-NG', { weekday: 'short' }), v: 0 }); }
    rows.forEach(function (x) {
      var tot = Number(x.o.total) || 0;
      if (pendingO(x.o)) r.pending++;
      if (!live(x.o)) return;
      if (x.t >= t0) r.todayN++;
      if (pendingO(x.o)) return;   /* unpaid orders are not sales yet (matches the desktop dashboard) */
      r.all += tot;
      if (x.t >= t0) r.today += tot;
      if (x.t >= w0) { r.week += tot; var idx = Math.min(6, Math.floor((dayStart(x.t) - w0) / 864e5)); if (idx >= 0) r.days[idx].v += tot; }
    });
    rows.sort(function (a, b) { return b.t - a.t; }); r.recent = rows.slice(0, 5);
    return r;
  }

  function statusPill(o) {
    var st = String(o.status || 'paid').toLowerCase(), cls = 'ok', label = st.charAt(0).toUpperCase() + st.slice(1);
    if (/pending|awaiting/.test(st)) cls = 'warn'; else if (/cancel|declin|refund|fail|reject/.test(st)) cls = 'bad'; else if (/ship|process/.test(st)) cls = 'info';
    return '<em class="qa-pill ' + cls + '">' + esc(label) + '</em>';
  }

  function renderHome() {
    if (!homeEl || !Q.isApp()) return;
    var d = homeData(), L = {}; try { L = (typeof window.getStoreLinks === 'function' && window.getStoreLinks()) || {}; } catch (e) {}
    var staff = isStaff(), h = '';

    /* hero */
    h += '<section class="qa-hero"><div class="qa-hero-q" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M22.6 11.2A8.4 8.4 0 1 0 22.6 20.8" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M17.4 17.4 24.6 24.6" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg></div>' +
      '<div class="qa-hero-top"><span>Today’s sales</span><button type="button" class="qa-eye" data-act="eye" aria-label="Show or hide amounts">' + (hideBal ? Q.ICON.eyeoff : Q.ICON.eye) + '</button>' +
      '<button type="button" class="qa-hero-link" data-go="accounting">Reports ' + Q.ICON.chevron + '</button></div>' +
      '<div class="qa-hero-amt' + (d.loaded ? '' : ' sk') + '">' + (d.loaded ? shown(money(d.today)) : '₦——') + '</div>' +
      '<div class="qa-hero-sub"><div><small>Orders today</small><b>' + (d.loaded ? shown(String(d.todayN)) : '—') + '</b></div><div><small>Last 7 days</small><b>' + (d.loaded ? shown(money(d.week)) : '—') + '</b></div><div><small>All time</small><b>' + (d.loaded ? shown(money(d.all)) : '—') + '</b></div></div>' +
      '<div class="qa-hero-btns"><button type="button" class="qa-hb pri" data-act="pos">' + Q.ICON.plus + 'New sale</button>' + (staff ? '' : '<button type="button" class="qa-hb" data-act="share">' + Q.ICON.share + 'Share store</button>') + '</div></section>';

    /* quick actions */
    var q = visibleQuick();
    h += '<section class="qa-pnl qa-quick"><div class="qa-qgrid">' + q.map(function (x) {
      return tile('<i data-ico="' + x.ico + '"></i>', x.label, x.act ? 'data-act="' + x.act + '"' : 'data-go="' + x.panel + '"', x.label);
    }).join('') + tile(Q.ICON.more, 'More', 'data-act="more"', 'more slate') + '</div></section>';

    /* smart banner */
    var bn;
    if (d.loaded && !d.prods) bn = ['tag', 'Add your first product', 'Your store goes live the moment you add one.', 'deals', 'Add'];
    else if (d.loaded && !d.n) bn = ['megaphone', 'Share your store link', 'Send it on WhatsApp to get your first order.', 'share', 'Share'];
    else if (d.pending) bn = ['bell', d.pending + (d.pending > 1 ? ' orders need' : ' order needs') + ' attention', 'Review, approve or ship them now.', 'orders', 'View'];
    else if (d.loaded) bn = ['trend', 'You’re doing great', d.n + ' order' + (d.n > 1 ? 's' : '') + ' so far. See how your money is moving.', 'accounting', 'Reports'];
    if (bn && !(staff && bn[3] === 'share')) h += '<button type="button" class="qa-banner" ' + (bn[3] === 'share' ? 'data-act="share"' : 'data-go="' + bn[3] + '"') + '><i class="qa-bn-ic"><i data-ico="' + bn[0] + '"></i></i><span class="qa-bn-t"><b>' + esc(bn[1]) + '</b><small>' + esc(bn[2]) + '</small></span><span class="qa-bn-go">' + bn[4] + Q.ICON.chevron + '</span></button>';
    var canInstall = false; try { canInstall = qcInstall.available() && !qcInstall.wasInstalled(); } catch (e) {}
    if (canInstall) h += '<button type="button" class="qa-banner alt" data-act="install"><i class="qa-bn-ic"><i data-ico="phone"></i></i><span class="qa-bn-t"><b>Install QuickCart</b><small>Add it to your home screen, opens like any app.</small></span><span class="qa-bn-go">Install' + Q.ICON.chevron + '</span></button>';

    /* industry tools */
    var ind = industryItems();
    if (ind.length) h += '<section class="qa-pnl"><div class="qa-ph"><h3>Your industry tools</h3></div><div class="qa-qgrid">' + ind.map(function (sb) {
      return tile(iconOf(sb), labelOf(sb), 'data-i="' + sbItems().indexOf(sb) + '"', labelOf(sb));
    }).join('') + '</div></section>';

    /* recent activity */
    h += '<section class="qa-pnl"><div class="qa-ph"><h3>Recent orders</h3><button type="button" class="qa-see" data-go="orders">See all ' + Q.ICON.chevron + '</button></div>';
    if (!d.loaded) h += '<div class="qa-sk-list"><i></i><i></i><i></i></div>';
    else if (!d.recent.length) h += '<div class="qa-empty-h"><i class="qa-bn-ic"><i data-ico="bag"></i></i><b>No orders yet</b><small>Orders from your store and POS show up here.</small></div>';
    else h += '<div class="qa-acts-list">' + d.recent.map(function (x) {
      var o = x.o, c = o.customer || {}, nm = o.customerName || c.name || (o.source === 'pos' ? 'POS sale' : 'Customer'), n = Array.isArray(o.items) ? o.items.length : 0;
      return '<button type="button" class="qa-ar" data-go="orders"><i class="qa-ic sm" style="--c:#2563eb;--bg:#e8f0fe"><i data-ico="bag"></i></i><span class="qa-act-t"><b>' + esc(nm) + '</b><small>' + esc(when(x.t)) + (n ? ' · ' + n + ' item' + (n > 1 ? 's' : '') : '') + '</small></span><span class="qa-act-r"><b>' + shown(money(o.total)) + '</b>' + statusPill(o) + '</span></button>';
    }).join('') + '</div>';
    h += '</section>';

    /* week chart */
    if (d.loaded && d.n) {
      var mx = Math.max.apply(null, d.days.map(function (x) { return x.v; }).concat([1]));
      h += '<section class="qa-pnl"><div class="qa-ph"><h3>Sales this week</h3><span class="qa-sum">' + shown(money(d.week)) + '</span></div><div class="qa-bars">' + d.days.map(function (x, i) {
        return '<div class="qa-bar-c' + (i === 6 ? ' now' : '') + '"><div class="qa-bar-t"><i style="height:' + Math.max(4, Math.round(x.v / mx * 100)) + '%"></i></div><small>' + esc(x.l) + '</small></div>';
      }).join('') + '</div></section>';
    }

    homeEl.innerHTML = h;
    var dot = $('#qa-dot'); if (dot) dot.hidden = !d.pending;
  }

  function onHomeClick(e) {
    var b = e.target.closest('[data-go],[data-act],[data-i]'); if (!b) return; Q.haptic(8);
    var go = b.getAttribute('data-go'), act = b.getAttribute('data-act'), idx = b.getAttribute('data-i');
    if (idx !== null && !go && !act) { var sb = sbItems()[+idx]; if (sb) sb.click(); return; }
    if (go) { openPanel(go); return; }
    if (act === 'pos') { if (typeof window.openPOS === 'function') window.openPOS(); }
    else if (act === 'more') openMore();
    else if (act === 'install') { try { qcInstall.prompt(); } catch (er) {} }
    else if (act === 'eye') { hideBal = !hideBal; try { localStorage.setItem('qc_hide_bal', hideBal ? '1' : '0'); } catch (er) {} renderHome(); }
    else if (act === 'share') {
      var L = {}; try { L = window.getStoreLinks() || {}; } catch (er) {}
      if (!L.primary) { openMore(); return; }
      var txt = 'Shop with us: ' + L.primary;
      if (navigator.share) navigator.share({ title: localStorage.getItem('qc_biz_name') || 'My store', text: 'Shop with us', url: L.primary }).catch(function () {});
      else window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank');
    }
  }

  function mountHome() {
    var panel = $('#p-dashboard'); if (!panel || $('#qa-home')) return;
    homeEl = document.createElement('div'); homeEl.id = 'qa-home'; homeEl.className = 'qa-home'; homeEl.setAttribute('data-qa-no', '');
    panel.insertBefore(homeEl, panel.firstChild);
    homeEl.addEventListener('click', onHomeClick);
    window.addEventListener('qc:dash', renderHome);
    window.addEventListener('qc:links', renderHome);
    window.addEventListener('storage', function () { renderHome(); });
    Q.onMode(function (on) { if (on) { renderHome(); if (!window.QC_DASH && typeof window.loadDash === 'function') window.loadDash(); } });
    renderHome(); [600, 2000, 5000].forEach(function (ms) { setTimeout(renderHome, ms); });
  }

  function greet() {
    var hr = new Date().getHours(), hi = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    var biz = ''; try { biz = localStorage.getItem('qc_biz_name') || localStorage.getItem('qc_logged_user') || 'My business'; } catch (e) {}
    var a = $('#qa-hi'), b = $('#qa-biz'), v = $('#qa-av2');
    if (a) a.textContent = hi + ' 👋'; if (b) b.textContent = biz; if (v) v.textContent = biz.charAt(0).toUpperCase();
  }

  /* ───────── state sync ───────── */
  function tabHidden(t) {
    if (t.id === 'dashboard' || t.id === 'more') return false;
    if (t.id === 'pos') { var p = sbItems().filter(function (x) { return x.getAttribute('data-mod') === 'POS'; })[0]; return hidden(p); }
    var sb = sbFor(t.id); return (sb && hidden(sb)) || !allowed(t.id);
  }
  function syncTabs() {
    if (!tabs) return;
    [].forEach.call(tabs.querySelectorAll('.qa-tab'), function (b) {
      var d = tabDefs.filter(function (x) { return x.id === b.getAttribute('data-t'); })[0];
      b.style.display = tabHidden(d) ? 'none' : '';
    });
  }
  function activeTab() {
    if (moreOpen) return 'more';
    var c = current();
    return c === 'dashboard' ? 'dashboard' : c === 'orders' ? 'orders' : c === 'deals' ? 'deals' : 'more';
  }
  function sync() {
    if (!bar) return;
    var c = current();
    var home = c === 'dashboard' && !moreOpen;
    titleEl.textContent = moreOpen ? 'All features' : titleFor(c);
    backEl.hidden = home;
    greet();
    var a = activeTab();
    [].forEach.call(tabs.querySelectorAll('.qa-tab'), function (b) { b.classList.toggle('on', b.getAttribute('data-t') === a); });
    document.documentElement.classList.toggle('qa-more-open', moreOpen);
    document.documentElement.setAttribute('data-qa-panel', c);
    try { Q.theme(Q.isApp() ? '#ffffff' : '#000000'); } catch (e) {}
    if (c !== last) { var from = last; last = c; if (from) panelChanged(c); if (c === 'dashboard') renderHome(); }
  }

  /* ───────── history (so the phone's Back button walks through screens instead of leaving) ───────── */
  function panelChanged(name) {
    if (!Q.isApp()) return;
    if (popping) { popping = false; return; }
    try {
      var st = history.state;
      if (st && st.qa === 'more') history.replaceState({ qa: 'p:' + name }, '');
      else if (!(st && st.qa === 'p:' + name)) history.pushState({ qa: 'p:' + name }, '');
    } catch (e) {}
  }
  function onPop(e) {
    if (!Q.isApp()) return;
    var st = e.state && e.state.qa;
    if (st === 'more') { openMore(false, true); return; }
    if (moreOpen) closeMore(true, true);
    var target = st && /^p:/.test(st) ? st.slice(2) : 'dashboard';
    if (target !== current()) { popping = true; openPanel(target); setTimeout(function () { popping = false; }, 400); }
  }

  /* ───────── More screen ───────── */
  function iconOf(sb) {
    var s = sb.querySelector('svg'); if (s) return '<svg viewBox="' + (s.getAttribute('viewBox') || '0 0 24 24') + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + s.innerHTML + '</svg>';
    var m = (sb.textContent || '').trim().match(/^[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF][\uFE0F]?/u);
    return m ? '<span class="qa-emo">' + m[0] + '</span>' : '<span class="qa-emo">' + esc(clean(sb.textContent).charAt(0)) + '</span>';
  }
  function labelOf(sb) { return clean((sb.textContent || '').replace(/^[\u{1F000}-\u{1FFFF}\u2600-\u27BF\u2B00-\u2BFF][\uFE0F]?/u, '')); }

  function renderMore() {
    var biz = localStorage.getItem('qc_biz_name') || '', user = localStorage.getItem('qc_logged_user') || '', plan = localStorage.getItem('qc_sub_plan') || '', email = localStorage.getItem('qc_sub_email') || '';
    var staff = isStaff(), name = biz || user || 'My business';
    var h = '<div class="qa-more-in">';
    h += '<div class="qa-acct"><div class="qa-av">' + esc(name.charAt(0).toUpperCase()) + '</div><div class="qa-acct-t"><b>' + esc(name) + '</b><small>' + esc(staff ? 'Staff account' : (plan ? plan.charAt(0).toUpperCase() + plan.slice(1) + ' plan' : 'Owner')) + (email && !staff ? ' · ' + esc(email) : '') + '</small></div></div>';

    /* store link (owners) */
    if (!staff && typeof window.getStoreLinks === 'function') {
      var L = {}; try { L = window.getStoreLinks() || {}; } catch (e) {}
      if (L.primary) h += '<div class="qa-link"><div class="qa-link-t">' + Q.ICON.store + '<span>Your store link</span></div><div class="qa-link-u">' + esc(String(L.primary).replace(/^https?:\/\//, '')) + '</div>' +
        '<div class="qa-link-b"><button type="button" data-act="copy">' + Q.ICON.copy + 'Copy</button><button type="button" data-act="open">' + Q.ICON.ext + 'Open</button><button type="button" data-act="wa">' + Q.ICON.share + 'Share</button></div></div>';
    }
    h += '<label class="qa-search">' + Q.ICON.search + '<input id="qa-q" type="search" placeholder="Find a feature…" autocomplete="off" autocapitalize="off" enterkeyhint="search"></label>';
    h += '<div id="qa-secs">';

    /* sections from the live sidebar */
    var secs = [], curS = { title: 'Main', items: [], hdr: null };
    secs.push(curS);
    [].forEach.call(aside.children, function (k) {
      if (k.classList.contains('sb-sheet-hd') || k.classList.contains('sbsub')) return;
      if (k.classList.contains('sb')) { if (!hidden(k)) curS.items.push(k); }
      else { curS = { title: clean(k.textContent), items: [], hdr: k }; if (!hidden(k)) secs.push(curS); }
    });
    var seenStore = false;
    secs.forEach(function (s) {
      var items = s.items.filter(function (x) { return !hidden(x); }); if (!items.length) return;
      h += '<section class="qa-sec qa-pnl" data-sec><h3>' + esc(s.title) + '</h3><div class="qa-grid">';
      items.forEach(function (sb) {
        var oc = sb.getAttribute('onclick') || '', ext = /↗/.test(sb.textContent) || /openPOS|openPageEditor/.test(oc);
        if (/store-builder|Store Builder/i.test(sb.textContent)) seenStore = true;
        var pc = pal(labelOf(sb));
        h += '<button type="button" class="qa-tile' + (sb.classList.contains('on') ? ' on' : '') + '" style="--c:' + pc[0] + ';--bg:' + pc[1] + '" data-i="' + sbItems().indexOf(sb) + '" data-l="' + esc(labelOf(sb).toLowerCase()) + '"><i class="qa-ic">' + iconOf(sb) + '</i><span>' + esc(labelOf(sb)) + '</span>' + (ext ? '<em>' + Q.ICON.ext + '</em>' : '') + '</button>';
      });
      h += '</div></section>';
    });
    h += '</div><div class="qa-empty" id="qa-none" hidden>No feature matches that. Try another word.</div>';

    /* account actions */
    h += '<section class="qa-sec qa-pnl"><h3>Account &amp; app</h3><div class="qa-list">';
    if (!staff && !seenStore) h += '<button type="button" class="qa-row" data-act="builder"><i>' + Q.ICON.store + '</i><span>Store Builder</span>' + Q.ICON.chevron + '</button>';
    if (!staff) h += '<button type="button" class="qa-row" data-act="viewstore"><i>' + Q.ICON.ext + '</i><span>View my store</span>' + Q.ICON.chevron + '</button>';
    var canInstall = false; try { canInstall = qcInstall.available(); } catch (e) {}
    if (canInstall) h += '<button type="button" class="qa-row qa-row-hi" data-act="install"><i>' + Q.ICON.install + '</i><span>Install QuickCart app<small>Add to your home screen</small></span>' + Q.ICON.chevron + '</button>';
    h += '<button type="button" class="qa-row" data-act="home"><i>' + Q.ICON.home + '</i><span>QuickCart home page</span>' + Q.ICON.chevron + '</button>';
    h += '<button type="button" class="qa-row qa-row-out" data-act="logout"><i>' + Q.ICON.logout + '</i><span>Log out</span></button>';
    h += '</div></section></div>';
    more.innerHTML = h;
  }

  function filter(q) {
    q = String(q || '').trim().toLowerCase(); var any = false;
    [].forEach.call(more.querySelectorAll('#qa-secs [data-sec]'), function (sec) {
      var vis = 0;
      [].forEach.call(sec.querySelectorAll('.qa-tile'), function (t) { var ok = !q || (t.getAttribute('data-l') || '').indexOf(q) > -1; t.style.display = ok ? '' : 'none'; if (ok) vis++; });
      sec.style.display = vis ? '' : 'none'; if (vis) any = true;
    });
    $('#qa-none').hidden = any || !q;
  }

  function onMoreClick(e) {
    var tile = e.target.closest('.qa-tile');
    if (tile) { Q.haptic(8); var sb = sbItems()[+tile.getAttribute('data-i')]; closeMore(true); if (sb) sb.click(); return; }
    var b = e.target.closest('[data-act]'); if (!b) return; Q.haptic(8);
    var act = b.getAttribute('data-act'), L = {};
    try { L = (typeof window.getStoreLinks === 'function' && window.getStoreLinks()) || {}; } catch (er) {}
    if (act === 'copy' && L.primary) {
      var done = function () { if (typeof window.toast === 'function') window.toast('📋 Store link copied'); };
      if (navigator.clipboard) navigator.clipboard.writeText(L.primary).then(done, done); else done();
    } else if (act === 'open' || act === 'viewstore') { if (L.primary) window.open(L.primary, '_blank'); }
    else if (act === 'wa' && L.primary) window.open('https://wa.me/?text=' + encodeURIComponent('Shop with us: ' + L.primary), '_blank');
    else if (act === 'install') { try { qcInstall.prompt(); } catch (er) {} }
    else if (act === 'builder') { closeMore(true); if (typeof window.qcGo === 'function') window.qcGo('/store-builder'); }
    else if (act === 'home') { if (typeof window.qcGo === 'function') window.qcGo('/'); }
    else if (act === 'logout') { closeMore(true); if (typeof window.logoutAdmin === 'function') window.logoutAdmin(); }
  }

  function openMore(focus, fromPop) {
    if (moreOpen && !focus) return;
    if (!moreOpen) {
      renderMore(); moreOpen = true; more.classList.add('on');
      if (!fromPop) { try { history.pushState({ qa: 'more' }, ''); } catch (e) {} }
      more.scrollTop = 0; sync();
    }
    if (focus) setTimeout(function () { var i = $('#qa-q'); if (i) i.focus(); }, 260);
  }
  function closeMore(silent, fromPop) {
    if (!moreOpen) return; moreOpen = false; more.classList.remove('on');
    var i = $('#qa-q'); if (i) i.blur();
    if (!silent && !fromPop && history.state && history.state.qa === 'more') { try { history.back(); } catch (e) {} }
    sync();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
  /* tables → cards for every data screen in the dashboard */
  function watch() { Q.watchTables('main'); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})();
