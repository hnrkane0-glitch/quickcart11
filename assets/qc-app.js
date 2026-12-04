/* QuickCart — app layer (core).
 *
 * Turns QuickCart into a real mobile app on phones and tablets WITHOUT touching the desktop site.
 * It only adds the class  html.qc-app  on touch devices / narrow screens; every rule in qc-app.css
 * is scoped under that class, and every behaviour below checks it first.
 *
 *   html.qc-app      phone or tablet (app layout is on)
 *   html.qc-phone    width < 700   (bottom tabs, one column)
 *   html.qc-tab      700 – 899     (bottom tabs, roomier grids)
 *   html.qc-wide     >= 900        (tablet landscape: side navigation stays, touch polish only)
 *
 * Preview on a laptop:  add  ?qcapp=1  to the address (and ?qcapp=0 to turn it off again).
 */
(function () {
  'use strict';
  if (window.QCApp) return;
  var root = document.documentElement;
  var Q = window.QCApp = { subs: [], ICON: {} };

  /* ───────── mode detection ───────── */
  var MQ = window.matchMedia('(max-width:900px), (pointer:coarse) and (max-width:1400px)');
  function readForce() {
    var v = null;
    try {
      var srcs = [location.search]; try { if (window.top !== window) srcs.push(window.top.location.search); } catch (e) {}
      for (var i = 0; i < srcs.length; i++) {
        var p = new URLSearchParams(srcs[i]).get('qcapp');
        if (p === '1' || p === '0') { sessionStorage.setItem('qc_app_force', p); break; }
        if (p === 'reset') { sessionStorage.removeItem('qc_app_force'); break; }
      }
      v = sessionStorage.getItem('qc_app_force');
    } catch (e) {}
    return v;
  }
  Q.isApp = function () { return root.classList.contains('qc-app'); };
  Q.isWide = function () { return root.classList.contains('qc-wide'); };
  Q.isStandalone = function () { try { return (window.qcInstall && qcInstall.standalone()) || false; } catch (e) { return false; } };

  function apply() {
    var f = readForce();
    var on = f === '1' ? true : f === '0' ? false : MQ.matches;
    var w = window.innerWidth || 0, was = Q.isApp();
    root.classList.toggle('qc-app', on);
    root.classList.toggle('qc-phone', on && w < 700);
    root.classList.toggle('qc-tab', on && w >= 700 && w < 900);
    root.classList.toggle('qc-wide', on && w >= 900);
    root.classList.toggle('qc-standalone', Q.isStandalone());
    safe();
    Q.subs.forEach(function (fn) { try { fn(on, was); } catch (e) {} });
  }
  Q.onMode = function (fn) { Q.subs.push(fn); };

  /* ───────── safe areas (notch / home indicator) ───────── */
  function ownSafe() {
    var o = { t: 0, r: 0, b: 0, l: 0 };
    try {
      var p = document.createElement('div');
      p.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
      (document.body || root).appendChild(p);
      var cs = getComputedStyle(p);
      o.t = parseFloat(cs.paddingTop) || 0; o.r = parseFloat(cs.paddingRight) || 0; o.b = parseFloat(cs.paddingBottom) || 0; o.l = parseFloat(cs.paddingLeft) || 0;
      p.parentNode.removeChild(p);
    } catch (e) {}
    return o;
  }
  function safe() {
    if (!document.body) return;
    var o = ownSafe(), p = { t: 0, r: 0, b: 0, l: 0 };
    try { if (window.top !== window && window.top.__qcSafe) p = window.top.__qcSafe; } catch (e) {}
    root.style.setProperty('--qa-st', Math.max(o.t, p.t) + 'px');
    root.style.setProperty('--qa-sb', Math.max(o.b, p.b) + 'px');
    root.style.setProperty('--qa-sl', Math.max(o.l, p.l) + 'px');
    root.style.setProperty('--qa-sr', Math.max(o.r, p.r) + 'px');
  }

  /* ───────── helpers ───────── */
  Q.haptic = function (ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) {} };
  Q.el = function (html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
  Q.theme = function (color) {
    var m = document.querySelector('meta[name="theme-color"]');
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
    if (m.getAttribute('content') !== color) m.setAttribute('content', color);
    try { if (window.top !== window) { var t = window.top.document.querySelector('meta[name="theme-color"]'); if (t) t.setAttribute('content', color); } } catch (e) {}
  };

  /* stroke icons (Geist-style, 24px grid) */
  function svg(d, extra) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + d + '</svg>'; }
  Q.ICON = {
    home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>'),
    orders: svg('<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>'),
    pos: svg('<rect x="3" y="3.5" width="18" height="13" rx="2.5"/><path d="M8 20.5h8M12 16.5v4"/><path d="M7.5 8h5M7.5 11.5h9"/>'),
    products: svg('<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.3"/>'),
    more: svg('<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>'),
    close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    install: svg('<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M12 7.5v6m0 0-2.4-2.4M12 13.5l2.4-2.4"/><path d="M10.5 18h3"/>'),
    share: svg('<path d="M12 15V3"/><path d="m8 7 4-4 4 4"/><path d="M6 11H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1"/>'),
    copy: svg('<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>'),
    ext: svg('<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
    logout: svg('<path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3"/><path d="m16 8 4 4-4 4"/><path d="M20 12H9"/>'),
    store: svg('<path d="M4 9 5.5 4h13L20 9"/><path d="M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9"/>'),
    cart: svg('<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h3l2.2 11.2a1 1 0 0 0 1 .8h8.6a1 1 0 0 0 1-.8l1.5-7.7H6.2"/>'),
    chevron: svg('<path d="m9 6 6 6-6 6"/>'),
    camera: svg('<path d="M4 8a2 2 0 0 1 2-2h1.5l1.3-2h6.4l1.3 2H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>'),
    dots: svg('<circle cx="12" cy="5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="19" r="1.2" fill="currentColor"/>'),
    bell: svg('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8.5 3 8.5H3S6 15 6 8"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
    headset: svg('<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.8"/><rect x="17" y="14" width="4" height="6" rx="1.8"/><path d="M21 19a3 3 0 0 1-3 3h-3"/>'),
    eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    eyeoff: svg('<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4"/><path d="M6.6 6.7C3.9 8.5 2 12 2 12s3.6 7 10 7a10 10 0 0 0 4-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    trend: svg('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
    link: svg('<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>'),
    check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
    refresh: svg('<path d="M20 11a8 8 0 0 0-14.5-4.2L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M4 13a8 8 0 0 0 14.5 4.2L20 15.5"/><path d="M20 20v-4.5h-4.5"/>')
  };

  /* ───────── install icon (a small phone-with-arrow button; hidden once installed) ───────── */
  Q.installBtn = function (extraClass) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'qa-ibtn ' + (extraClass || ''); b.setAttribute('aria-label', 'Install QuickCart app'); b.title = 'Install app';
    b.innerHTML = Q.ICON.install; b.hidden = true;
    b.addEventListener('click', function () { Q.haptic(); [].forEach.call(document.querySelectorAll('.qa-hint'), function (h) { h.remove(); }); try { qcInstall.prompt(); } catch (e) {} });
    var shown = false;
    function upd(a) {
      b.hidden = !a;
      if (a && !shown && Q.isApp() && !/qa-ibtn-bar/.test(b.className)) { shown = true; setTimeout(function () { Q.hint(b); }, 1800); }
    }
    try { qcInstall.onChange(upd); } catch (e) {}
    return b;
  };
  /* one-time speech bubble that points at the install icon */
  Q.hint = function (btn) {
    try {
      if (localStorage.getItem('qc_install_hint') === '1' || !btn.offsetParent) return;
      localStorage.setItem('qc_install_hint', '1');
      var r = btn.getBoundingClientRect();
      var h = document.createElement('div'); h.className = 'qa-hint';
      h.textContent = 'Install the app on your phone';
      h.style.top = (r.bottom + 10) + 'px';
      h.style.right = Math.max(10, (window.innerWidth - r.right) - 6) + 'px';
      h.style.setProperty('--ax', Math.max(14, r.width / 2 + 6) + 'px');
      document.body.appendChild(h);
      requestAnimationFrame(function () { h.classList.add('on'); });
      function bye() { h.classList.remove('on'); setTimeout(function () { h.remove(); }, 300); }
      h.addEventListener('click', function () { bye(); try { qcInstall.prompt(); } catch (e) {} });
      setTimeout(bye, 6500);
    } catch (e) {}
  };

  /* marketing pages: put the install icon in the header, next to the menu button */
  function marketingInstall() {
    var inn = document.querySelector('.gh-nav .in'); if (!inn || inn.querySelector('.qa-ibtn')) return;
    var b = Q.installBtn('qa-ibtn-nav'), burger = inn.querySelector('.gh-burger');
    if (burger) inn.insertBefore(b, burger); else inn.appendChild(b);
  }

  /* ───────── tables → tap-friendly cards (wide tables scroll sideways inside a wrapper) ───────── */
  var tableRoots = [], tq = new Set(), tRaf = 0;
  /* label for each column, using the last header row (colspans expanded) */
  function columnLabels(t) {
    var row = null;
    if (t.tHead && t.tHead.rows.length) row = t.tHead.rows[t.tHead.rows.length - 1];
    else { var r0 = t.rows[0]; if (r0 && r0.cells.length && [].every.call(r0.cells, function (c) { return c.tagName === 'TH'; })) row = r0; }
    var out = [];
    if (row) [].forEach.call(row.cells, function (c) {
      var txt = (c.textContent || '').replace(/\s+/g, ' ').trim(), n = c.colSpan || 1;
      for (var k = 0; k < n; k++) out.push(k === 0 ? txt : '');
    });
    return out;
  }
  function processTable(t) {
    if (t.closest('.qa-nocards,.rec-inner,.rec-box,[data-qa-sheet-keep]') || t.parentElement.closest('table')) return;
    var labels = columnLabels(t);
    t.classList.add('qa-cards');
    [].forEach.call(t.querySelectorAll('tbody tr, tfoot tr'), function (tr) {
      if (tr.getAttribute('data-qa-l') === '1') return;
      var cells = tr.cells;
      if (cells.length === 1 && (cells[0].colSpan || 1) > 1) { tr.classList.add('qa-span'); tr.setAttribute('data-qa-l', '1'); return; }
      var col = 0;
      for (var i = 0; i < cells.length; i++) {
        var c = cells[i], lab = labels[col] || ''; col += (c.colSpan || 1);
        var txt = (c.textContent || '').replace(/\s+/g, ' ').trim(), ctl = c.querySelector('button,a.btn,.btn,select,input,a');
        c.setAttribute('data-label', lab);
        c.classList.toggle('qa-act', !!ctl && (!txt || txt.length < 3 || /^(actions?|manage|options?|edit|)$/i.test(lab)));
        c.classList.toggle('qa-chk', !!c.querySelector('input[type=checkbox]') && !txt);
        c.classList.toggle('qa-none', !txt && !c.querySelector('button,select,input,img,svg,canvas,a'));   /* empty cells take no room */
        c.classList.toggle('qa-wide', txt.length > 26);
      }
      tr.setAttribute('data-qa-l', '1');
    });
  }
  function flushTables() {
    tRaf = 0; if (!Q.isApp()) { tq.clear(); return; }
    var list = Array.from(tq); tq.clear();
    list.forEach(function (t) { try { if (t.isConnected) processTable(t); } catch (e) {} });
  }
  function queueTable(t) { tq.add(t); if (!tRaf) tRaf = requestAnimationFrame(flushTables); }
  Q.watchTables = function (selector) {
    var el = document.querySelector(selector); if (!el || tableRoots.indexOf(el) > -1) return; tableRoots.push(el);
    function scan() { [].forEach.call(el.querySelectorAll('table'), queueTable); }
    new MutationObserver(function (muts) {
      if (!Q.isApp()) return;
      muts.forEach(function (m) {
        var tg = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        var t = tg && tg.closest && tg.closest('table'); if (t) { queueTable(t); return; }
        [].forEach.call(m.addedNodes || [], function (n) {
          if (n.nodeType !== 1) return;
          if (n.tagName === 'TABLE') queueTable(n); else if (n.querySelectorAll) [].forEach.call(n.querySelectorAll('table'), queueTable);
        });
      });
    }).observe(el, { childList: true, subtree: true });
    Q.onMode(function (on) { if (on) scan(); });
    scan();
  };

  /* ───────── pop-ups become bottom sheets ───────── */
  var SKIP = /^(gate-overlay|pw-setup-modal|loader|err-state)$/;
  var HINT = /(modal|overlay|(^|[-_ ])ov($|[-_ ])|backdrop|dialog|(^|[-_ ])bg($|[-_ ])|mbg|popup|qc-dlg|qcd)/i;
  var sheetQ = new Set(), sRaf = 0;
  function sheetCheck(el) {
    if (!el || el.nodeType !== 1 || el.hasAttribute('data-qa-ov') || el.hasAttribute('data-qa-no')) return;
    if (SKIP.test(el.id || '') || /(^|\s)(qa-|qin-|qcm-scrim|qc-pl-ov)/.test(String(el.getAttribute('class') || ''))) return;
    var cs = getComputedStyle(el);
    if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') return;
    var r = el.getBoundingClientRect();
    if (r.width < innerWidth * 0.85 || r.height < innerHeight * 0.85) return;
    var kids = [].filter.call(el.children, function (k) { var s = getComputedStyle(k); return s.display !== 'none' && k.tagName !== 'SCRIPT' && k.tagName !== 'STYLE'; });
    if (kids.length !== 1) return;
    el.setAttribute('data-qa-ov', '1'); kids[0].setAttribute('data-qa-sheet', '1');
  }
  function flushSheets() { sRaf = 0; if (!Q.isApp()) { sheetQ.clear(); return; } var l = Array.from(sheetQ); sheetQ.clear(); l.forEach(sheetCheck); }
  function queueSheet(el) { sheetQ.add(el); if (!sRaf) sRaf = requestAnimationFrame(flushSheets); }
  function watchSheets() {
    new MutationObserver(function (muts) {
      if (!Q.isApp()) return;
      muts.forEach(function (m) {
        if (m.type === 'attributes') {
          var t = m.target; if (t.nodeType !== 1) return;
          var st = (t.getAttribute('style') || '') + ' ' + (t.getAttribute('class') || '') + ' ' + (t.id || '');
          if (/fixed|inset/.test(st) || HINT.test(st)) queueSheet(t);
          return;
        }
        [].forEach.call(m.addedNodes || [], function (n) {
          if (n.nodeType !== 1) return;
          var st = (n.getAttribute('style') || '') + ' ' + (n.getAttribute('class') || '') + ' ' + (n.id || '');
          if (/fixed|inset/.test(st) || HINT.test(st)) queueSheet(n);
        });
      });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
  }

  /* ───────── keyboard: hide floating bars while typing ───────── */
  function watchKeyboard() {
    var t;
    function isField(e) { var n = e.target; return n && n.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName) && !/^(checkbox|radio|button|submit|range|file)$/i.test(n.type || ''); }
    document.addEventListener('focusin', function (e) { if (isField(e)) { clearTimeout(t); root.classList.add('qa-kb'); } });
    document.addEventListener('focusout', function (e) { if (isField(e)) { t = setTimeout(function () { var a = document.activeElement; if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) root.classList.remove('qa-kb'); }, 180); } });
  }

  /* ───────── pull down to refresh ───────── */
  Q.ptr = function (onRefresh) {
    var ind = Q.el('<div class="qa-ptr" aria-hidden="true">' + Q.ICON.refresh + '</div>'); document.body.appendChild(ind);
    var y0 = 0, pull = 0, on = false, busy = false;
    function top() { return window.scrollY || root.scrollTop || 0; }
    function reset() { ind.style.transition = 'transform .25s,opacity .25s'; ind.style.transform = 'translate(-50%,-60px)'; ind.style.opacity = '0'; ind.classList.remove('spin'); }
    document.addEventListener('touchstart', function (e) {
      if (!Q.isApp() || busy || top() > 0 || e.touches.length !== 1) return;
      if (e.target.closest && e.target.closest('[data-qa-sheet],#qa-more,input,textarea,select,.qa-tscroll,.qa-nopull,#qa-cart-sheet,.cart-items')) return;
      y0 = e.touches[0].clientY; on = true; pull = 0; ind.style.transition = 'none';
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!on) return; var dy = e.touches[0].clientY - y0;
      if (dy <= 0 || top() > 0) { on = false; reset(); return; }
      pull = Math.min(dy * 0.55, 96);
      ind.style.transform = 'translate(-50%,' + (pull - 52) + 'px) rotate(' + (pull * 3.6) + 'deg)'; ind.style.opacity = String(Math.min(1, pull / 56));
    }, { passive: true });
    document.addEventListener('touchend', function () {
      if (!on) return; on = false;
      if (pull >= 64 && !busy) {
        busy = true; Q.haptic(12); ind.style.transition = 'transform .2s'; ind.style.transform = 'translate(-50%,16px)'; ind.classList.add('spin');
        var done = function () { setTimeout(function () { busy = false; reset(); }, 450); };
        try { var r = onRefresh(); if (r && r.then) r.then(done, done); else done(); } catch (e) { done(); }
      } else reset();
    }, { passive: true });
  };

  /* ───────── boot ───────── */
  function boot() {
    apply(); safe();
    MQ.addEventListener ? MQ.addEventListener('change', apply) : MQ.addListener(apply);
    window.addEventListener('resize', apply);
    window.addEventListener('orientationchange', function () { setTimeout(apply, 250); });
    marketingInstall();
    watchSheets(); watchKeyboard();
    document.documentElement.setAttribute('data-qa', '1');
  }
  /* class goes on immediately (before first paint) so there is no desktop flash on phones */
  apply();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
