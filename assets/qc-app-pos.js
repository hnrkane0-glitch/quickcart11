/* QuickCart — POS app layer (pos.html).
 * Phones / tablets in portrait: catalogue fills the screen, the sale lives in a floating bar that
 * opens a slide-up sheet, and the crowded toolbar folds into a "⋯" menu. Every menu entry simply
 * triggers the original button, so no POS function changes. Tablet landscape keeps the split view.
 */
(function () {
  'use strict';
  var Q = window.QCApp; if (!Q) return;
  var bar, bd, menu, open = false, cc, ctot;
  function $(s) { return document.querySelector(s); }

  function build() {
    var panel = $('.cart-panel'), tbr = $('.tb-r'); if (!panel || !tbr || $('#qa-cartbar')) return;
    document.body.classList.add('qa-pos');
    cc = $('#cc'); ctot = $('#ctot');

    bar = Q.el('<button id="qa-cartbar" class="qa-cartbar" type="button" data-qa-no hidden aria-label="View current sale">' +
      '<span class="qa-cb-ic">' + Q.ICON.cart + '<b id="qa-cb-n">0</b></span>' +
      '<span class="qa-cb-t"><small>Current sale</small><strong id="qa-cb-tot">₦0</strong></span>' +
      '<span class="qa-cb-go">View sale ' + Q.ICON.chevron + '</span></button>');
    bd = Q.el('<div id="qa-cart-bd" data-qa-no></div>');
    document.body.appendChild(bd); document.body.appendChild(bar);
    bar.addEventListener('click', function () { Q.haptic(8); setCart(true); });
    bd.addEventListener('click', function () { setCart(false); });

    /* close button inside the sheet header */
    var hd = panel.querySelector('.cart-hd');
    if (hd && !hd.querySelector('.qa-cart-x')) {
      var x = document.createElement('button'); x.type = 'button'; x.className = 'qa-cart-x'; x.setAttribute('aria-label', 'Close sale'); x.innerHTML = Q.ICON.close;
      x.addEventListener('click', function () { setCart(false); }); hd.appendChild(x);
      dragToClose(hd, panel);
    }

    /* "⋯" menu button */
    var mb = document.createElement('button'); mb.type = 'button'; mb.className = 'tb-btn qa-more-btn'; mb.setAttribute('aria-label', 'More options'); mb.innerHTML = Q.ICON.dots;
    mb.addEventListener('click', function () { Q.haptic(6); openMenu(); }); tbr.appendChild(mb);
    menu = Q.el('<div id="qa-pos-menu" data-qa-no><div class="qa-pm-sh"><h4>POS menu</h4><div id="qa-pm-list"></div></div></div>');
    document.body.appendChild(menu);
    menu.addEventListener('click', function (e) {
      if (e.target === menu) { closeMenu(); return; }
      var r = e.target.closest('[data-pm]'); if (!r) return; Q.haptic(8);
      var act = r.getAttribute('data-pm'); closeMenu();
      setTimeout(function () { run(act); }, 180);
    });

    /* keep the bar in step with the sale */
    var mo = new MutationObserver(sync);
    [cc, ctot].forEach(function (n) { if (n) mo.observe(n, { childList: true, characterData: true, subtree: true }); });
    window.addEventListener('popstate', function (e) {
      if (open && !(e.state && e.state.qa === 'cart')) setCart(false, true);
    });
    Q.onMode(function (on) { if (!on || Q.isWide()) { document.body.classList.remove('qa-cart-open'); open = false; } });
    sync();
    catToggle();
    try { Q.theme('#ffffff'); } catch (e) {}
  }

  /* categories: wrap onto rows (no sideways scrolling); long lists collapse behind "Show all" */
  function catToggle() {
    var pills = $('.cat-pills'); if (!pills || $('#qa-cp-toggle')) return;
    var t = document.createElement('button'); t.type = 'button'; t.id = 'qa-cp-toggle'; t.className = 'qa-cp-toggle'; t.hidden = true;
    pills.parentNode.insertBefore(t, pills.nextSibling);
    function label() { t.textContent = pills.classList.contains('open') ? 'Show fewer categories' : 'Show all categories'; }
    function check() {
      if (!Q.isApp() || Q.isWide()) { t.hidden = true; return; }
      var open = pills.classList.contains('open'); pills.classList.remove('open');
      var over = pills.scrollHeight > pills.clientHeight + 4;
      if (open) pills.classList.add('open');
      t.hidden = !(over || open); label();
    }
    t.addEventListener('click', function () { pills.classList.toggle('open'); label(); });
    new MutationObserver(function () { setTimeout(check, 30); }).observe(pills, { childList: true });
    Q.onMode(check); setTimeout(check, 300); setTimeout(check, 1500);
  }

  function count() { var n = parseInt((cc && cc.textContent) || '0', 10); return isNaN(n) ? 0 : n; }
  var lastN = 0;
  function sync() {
    if (!bar) return; var n = count();
    $('#qa-cb-n').textContent = n; $('#qa-cb-tot').textContent = (ctot && ctot.textContent.trim()) || '₦0';
    bar.hidden = n === 0;
    if (n > lastN) { bar.classList.remove('pop'); void bar.offsetWidth; bar.classList.add('pop'); Q.haptic(10); }
    lastN = n;
    if (n === 0 && open) setCart(false);
  }

  function setCart(on, fromPop) {
    if (on === open) return; open = on;
    document.body.classList.toggle('qa-cart-open', on);
    if (on) { try { history.pushState({ qa: 'cart' }, ''); } catch (e) {} }
    else if (!fromPop && history.state && history.state.qa === 'cart') { try { history.back(); } catch (e) {} }
  }

  /* swipe the sheet header down to dismiss */
  function dragToClose(hd, panel) {
    var y0 = 0, dy = 0, on = false;
    hd.addEventListener('touchstart', function (e) { if (!open || e.target.closest('button')) return; on = true; y0 = e.touches[0].clientY; dy = 0; panel.style.transition = 'none'; }, { passive: true });
    hd.addEventListener('touchmove', function (e) { if (!on) return; dy = Math.max(0, e.touches[0].clientY - y0); panel.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
    hd.addEventListener('touchend', function () { if (!on) return; on = false; panel.style.transition = ''; panel.style.transform = ''; if (dy > 90) setCart(false); }, { passive: true });
  }

  /* ───────── ⋯ menu ───────── */
  function entries() {
    var out = [], cust = $('#qf-cust'), cp = $('.tb-btn[onclick*="applyCoupon"]'), set = $('#pos-settings-btn'), adm = $('.tb-btn.accent'), cn = $('#cnm');
    if (cust) out.push(['cust', 'Attach customer', 'Loyalty points & history', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>']);
    if (cp) out.push(['coupon', 'Coupon code', 'Apply a discount code', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.3"/></svg>']);
    if (cn) out.push(['outlet', 'Cashier / outlet', 'Currently: ' + (cn.textContent || '').trim(), Q.ICON.store]);
    if (set) out.push(['settings', 'POS settings', 'Terminals, receipts, accounts', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>']);
    if (adm) out.push(['admin', 'Back to dashboard', 'Orders, stock, reports', Q.ICON.home]);
    var ci = false; try { ci = qcInstall.available(); } catch (e) {}
    if (ci) out.push(['install', 'Install QuickCart app', 'Add to your home screen', Q.ICON.install]);
    return out;
  }
  function openMenu() {
    $('#qa-pm-list').innerHTML = '<div class="qa-list" style="border:0">' + entries().map(function (e) {
      return '<button type="button" class="qa-row" data-pm="' + e[0] + '"><i>' + e[3] + '</i><span>' + e[1] + '<small>' + e[2] + '</small></span>' + Q.ICON.chevron + '</button>';
    }).join('') + '</div>';
    menu.classList.add('on');
  }
  function closeMenu() { menu.classList.remove('on'); }
  function run(act) {
    var m = { cust: '#qf-cust', coupon: '.tb-btn[onclick*="applyCoupon"]', outlet: '#cnm', settings: '#pos-settings-btn', admin: '.tb-btn.accent' };
    if (act === 'install') { try { qcInstall.prompt(); } catch (e) {} return; }
    var el = m[act] && $(m[act]); if (el) el.click();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
  window.addEventListener('load', function () { setTimeout(build, 300); });
})();
