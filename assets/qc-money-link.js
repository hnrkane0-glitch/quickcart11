/* Adds "Money Hub" to the dashboard menu (desktop sidebar and the phone's Menu sheet use the same list). Safe to run repeatedly. */
(function () {
  'use strict';
  function add() {
    var side = document.querySelector('aside.sidebar'); if (!side || side.querySelector('[data-qc-money]')) return;
    var anchor = null; side.querySelectorAll('.sb').forEach(function (n) { if (/^\s*Invoices\s*$/.test(n.textContent)) anchor = n; });
    if (!anchor) { var all = side.querySelectorAll('.sb'); anchor = all[all.length - 1]; }
    if (!anchor) return;
    var d = document.createElement('div'); d.className = 'sb'; d.setAttribute('data-qc-money', '1'); d.setAttribute('role', 'link'); d.tabIndex = 0;
    d.innerHTML = '<svg viewBox="0 0 24 24" class="qci" aria-hidden="true"><path d="M3 7h18v12H3zM3 11h18M7 15h3"></path></svg> Money Hub <span style="margin-left:6px;font-size:9px;font-weight:800;background:#0a7d33;color:#fff;border-radius:99px;padding:1px 6px;vertical-align:middle">NEW</span>';
    var go = function () { try { (window.qcGo || function (p) { location.href = p; })('/money'); } catch (e) { location.href = '/money'; } };
    d.addEventListener('click', go); d.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    anchor.parentNode.insertBefore(d, anchor.nextSibling);
  }
  add(); setInterval(add, 1500);
})();
