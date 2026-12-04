/* ════════════════════════════════════════════════════════════════════════════
   QUICKCART — ENTITLEMENTS  (what each customer is allowed to see)
   The platform admin switches modules on/off per customer in the Backend Console. This file makes the dashboard & POS obey.
   Rules:  owner sees only modules switched on for THEIR account ·  staff see only (modules ON) ∩ (roles the owner ticked for them)
   Account with no `modules` field yet (older customers) = everything stays on until you set it in the console.
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var C = window.QC_CATALOG; if (!C) return; var L = localStorage;
  var QCE = window.QCE = {};
  function read(k) { try { return JSON.parse(L.getItem(k)); } catch (e) { return null; } }
  /* Entitlements are cached in this browser, and a browser holds ONE login at a time. Every cached copy is stamped with the account it
     belongs to (qc_ent_for); a copy that belongs to anyone else is IGNORED, so one owner's modules can never show up on another owner. */
  /* "who is signed in": an owner = their username · a staff member = owner/username (two companies can both have a "cashier") */
  function acctOf(u) { u = u || {}; var n = String(u.username || '').toLowerCase(); return u.isStaff && u.owner ? String(u.owner).toLowerCase() + '/' + n : n; }
  QCE.me = function () { var n = String(L.getItem('qc_logged_user') || '').toLowerCase(); return L.getItem('qc_is_staff') === '1' && L.getItem('qc_owner') ? String(L.getItem('qc_owner')).toLowerCase() + '/' + n : n; };
  QCE.stale = function () { var tag = L.getItem('qc_ent_for'); return !!QCE.me() && tag !== QCE.me(); };
  var STALE_MODS = ['core'];      /* until this account's own list arrives (under a second) show only the basics — never someone else's */
  QCE.mods = function () {
    if (QCE.stale()) { if (!QCE._asked) { QCE._asked = 1; setTimeout(function () { QCE._asked = 0; QCE.refresh(); }, 50); } return STALE_MODS; }
    var m = read('qc_ent'); return Array.isArray(m) ? m : null;
  };       /* null → legacy account: all on */
  QCE.config = function () { return QCE.stale() ? {} : (read('qc_config') || {}); };
  QCE.isPlatformAdmin = function () { return L.getItem('qc_logged_user') === 'admin' && L.getItem('qc_is_staff') !== '1'; };
  QCE.has = function (id) { if (!id) return true; if (QCE.isPlatformAdmin()) return true; var m = QCE.mods(); return m === null ? true : m.indexOf(id) > -1; };
  /* ── features: an owner can own a module but only SOME of its features (config.features = { module: [on feature ids] }; none listed = all on) ── */
  QCE.featureOn = function (modId, featId) { if (QCE.isPlatformAdmin()) return true; if (!QCE.has(modId)) return false; if (QCE.stale()) return false; return C.featureOn((QCE.config() || {}).features, modId, featId); };
  QCE.hasFeature = function (key) { if (!key) return true; var a = String(key).split('.'); return QCE.featureOn(a[0], a[1]); };       /* QCE.hasFeature('core.pos') */
  QCE.hasPanel = function (p) {
    var mod = C.moduleOfPanel(p); if (!mod) return true;                    /* dashboard, settings, help … come with every account */
    if (!QCE.has(mod)) return false; var f = C.featureOfPanel(p); return f ? QCE.hasFeature(f) : true;
  };
  QCE.hasTab = function (modId, tabId) { var f = C.featureOfTab(modId, tabId); return f ? QCE.hasFeature(f) : true; };
  QCE.hasRole = function (name) { var id = C.moduleOfRole(name); if (!id) return true; if (!QCE.has(id)) return false; var f = C.featureOfRole(name); return f ? QCE.hasFeature(f) : true; };
  QCE.limit = function (k, dflt) { var c = QCE.config(); return c.limits && c.limits[k] != null ? c.limits[k] : dflt; };
  QCE.flag = function (k, dflt) { var c = QCE.config(); return c.flags && c.flags[k] != null ? c.flags[k] : dflt; };

  /* learn modules/config from any /api/auth response (login, staff-login, me) — no edits to the login code needed */
  var _f = window.fetch;
  window.fetch = function (u, o) {
    var p = _f.apply(this, arguments);
    try {
      var act = ''; try { act = JSON.parse((o && o.body) || '{}').action || ''; } catch (e) { }
      if (typeof u === 'string' && /\/api\/auth/.test(u) && (act === 'login' || act === 'staff-login' || act === 'me')) p.then(function (r) { r.clone().json().then(function (j) {
        if (!j || (!j.ok && !j.expired)) return;
        if (act === 'staff-login') { if (j.rec && j.owner) save({ entitled: j.owner.entitled, config: j.owner.config, status: j.owner.status }, acctOf(j.rec)); }
        else if (j.user && j.user.username) save(j.user, acctOf(j.user));
      }).catch(function () { }); }).catch(function () { });
    } catch (e) { }
    return p;
  };
  function save(src, acct) {
    var arr = src.entitled || src.ownerEntitled, list = null;
    if (Array.isArray(arr)) list = arr; else if (arr && typeof arr === 'object') list = Object.keys(arr).filter(function (k) { return arr[k]; });
    L.setItem('qc_ent', JSON.stringify(list));                 /* null = older account with no list yet → everything on */
    L.setItem('qc_config', JSON.stringify(src.config || {}));
    L.setItem('qc_ent_for', acct || QCE.me());
    if (src.status) L.setItem('qc_acct_status', src.status);
    QCE.apply(); QCE.leaveIfOff();
  }
  /* if the screen the owner is looking at was just switched off, send them to the dashboard */
  QCE.leaveIfOff = function () { try { var on = document.querySelector('.panel.on, .pg.on, [id^="p-"].on'); var id = on && (on.id || '').replace(/^(p-|pg-)/, ''); if (id && typeof window.go === 'function' && !QCE.hasPanel(id)) window.go('dashboard'); } catch (e) { } };
  /* refresh from the server (so a switch you flip in the console takes effect without re-login) */
  QCE.refresh = function () {
    var t = L.getItem('qc_token') || L.getItem('qc_tok'); if (!t || !L.getItem('qc_logged_user')) return;
    _f('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ action: 'me', token: t }) }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok && j.user) { if (acctOf(j.user) !== QCE.me()) return; save(j.user, acctOf(j.user)); if (j.user.status === 'revoked' || j.user.status === 'suspended') { L.setItem('qc_acct_status', j.user.status); } } }).catch(function () { });
  };

  /* hide sidebar entries & section headings the account doesn't own */
  QCE.apply = function () {
    var aside = document.querySelector('aside.sidebar'); if (!aside) return;
    [].forEach.call(aside.querySelectorAll('.sb'), function (el) {
      var oc0 = el.getAttribute('onclick') || '', m = oc0.match(/go\('(\w+)'/), pid = m && m[1];
      if (!pid && el.getAttribute('data-mod') === 'POS') { var offP = !QCE.hasFeature('core.pos'); el.style.display = offP ? 'none' : (el.getAttribute('data-qce') ? '' : el.style.display); if (offP) el.setAttribute('data-qce', '1'); else el.removeAttribute('data-qce'); return; }
      if (!pid) return; var mod = C.moduleOfPanel(pid); if (!mod) return;
      var off = !QCE.hasPanel(pid); if (off) { el.style.display = 'none'; el.setAttribute('data-qce', '1'); } else if (el.getAttribute('data-qce')) { el.style.display = ''; el.removeAttribute('data-qce'); }
    });
    var hdr = null, cnt = 0; function flush() { if (hdr) hdr.style.display = cnt ? '' : 'none'; }
    [].forEach.call(aside.children, function (k) { if (k.classList.contains('sbsub')) return; if (k.classList.contains('sb')) { if (k.style.display !== 'none') cnt++; } else { flush(); hdr = k; cnt = 0; } }); flush();
    document.documentElement.setAttribute('data-modules', (QCE.mods() || ['all']).join(','));
    QCE.hideForStaff();
  };
  /* staff only see the sections their account allows (never navigates; safe to call repeatedly) */
  QCE.hideForStaff = function () {
    try {
      if (!(window.QCDB && QCDB.isStaff && QCDB.isStaff())) return; var aside = document.querySelector('aside.sidebar'), SM = window.SB_MODULE || {}; if (!aside) return;
      [].forEach.call(aside.querySelectorAll('.sb'), function (el) {
        var oc = el.getAttribute('onclick') || '', mod = el.getAttribute('data-mod'); if (!mod) { var m = oc.match(/go\('(\w+)'/); mod = m && SM[m[1]]; }
        if (/pageeditor|openPageEditor/.test(oc) || !mod || !QCDB.can(mod)) { el.style.display = 'none'; el.setAttribute('data-staffhide', '1'); }
      });
      var hdr = null, cnt = 0; function flush() { if (hdr) hdr.style.display = cnt ? '' : 'none'; }
      [].forEach.call(aside.children, function (k) { if (k.classList.contains('sbsub')) return; if (k.classList.contains('sb')) { if (k.style.display !== 'none') cnt++; } else { flush(); hdr = k; cnt = 0; } }); flush();
    } catch (e) { }
  };
  /* gate navigation + staff permission checks */
  function install() {
    if (typeof window.canGo === 'function' && !window.canGo.__qce) { var og = window.canGo; window.canGo = function (n) { if (!QCE.hasPanel(n)) return false; return og.apply(this, arguments); }; window.canGo.__qce = 1; }
    if (typeof window.go === 'function' && !window.go.__qce) { var o = window.go; window.go = function (n) { if (!QCE.hasPanel(n)) { var fk = C.featureOfPanel(n), mod = C.byId[C.moduleOfPanel(n)]; QCE.locked(fk && mod && QCE.has(mod.id) ? { name: ((C.featuresOf(mod).filter(function (x) { return mod.id + '.' + x.id === fk; })[0]) || {}).name || mod.name } : mod); return; } return o.apply(this, arguments); }; window.go.__qce = 1; }
    /* core 'Daily sales reports & CSV export' switches off the orders / products / inventory exports */
    ['exportOrdersCSV', 'exportProductsCSV', 'exportInventoryCSV'].forEach(function (fn) { var f = window[fn]; if (typeof f === 'function' && !f.__qce) { window[fn] = function () { if (!QCE.hasFeature('core.reports')) { QCE.locked({ name: 'Sales reports & CSV export' }); return; } return f.apply(this, arguments); }; window[fn].__qce = 1; } });
    if (window.QCDB && QCDB.can && !QCDB.can.__qce) { var oc = QCDB.can; QCDB.can = function (name) { if (!QCE.hasRole(name)) return false; return oc.apply(this, arguments); }; QCDB.can.__qce = 1; }
    if (typeof window.applyStaffAccess === 'function' && !window.applyStaffAccess.__qce) { var oa = window.applyStaffAccess; window.applyStaffAccess = function () { var r = oa.apply(this, arguments); QCE.apply(); return r; }; window.applyStaffAccess.__qce = 1; }
  }
  QCE.locked = function (mod) {
    var m = mod || { name: 'This feature' }, msg = '🔒 ' + m.name + ' is not on your plan. Contact your QuickCart account manager to add it.';
    try { window.toast(msg); } catch (e) { alert(msg); }
  };
  /* roles screen: only show permission checkboxes for modules the account owns */
  QCE.filterRoleChecks = function () { [].forEach.call(document.querySelectorAll('[data-role-mod],[data-mod-name]'), function (e) { var n = e.getAttribute('data-role-mod') || e.getAttribute('data-mod-name'); if (!QCE.hasRole(n)) e.style.display = 'none'; }); };
  var BOOT_ME = QCE.me();
  window.addEventListener('storage', function (e) {
    if (e.key !== 'qc_logged_user' && e.key !== 'qc_token') return;
    var now = QCE.me(); if (now !== BOOT_ME) { try { L.removeItem('qc_ent_for'); } catch (x) { } location.reload(); }
  });
  window.addEventListener('load', function () { setTimeout(function () { install(); QCE.apply(); QCE.refresh(); }, 400); setInterval(function () { install(); QCE.apply(); }, 3000); setInterval(QCE.refresh, 20000); document.addEventListener('visibilitychange', function () { if (!document.hidden) QCE.refresh(); }); window.addEventListener('focus', QCE.refresh); });
})();
