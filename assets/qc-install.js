/* QuickCart — "install as app" controller.
 *
 * Android / Chrome / Edge : captures beforeinstallprompt and installs with one tap.
 * iPhone / iPad (Safari)  : shows a short "Share → Add to Home Screen" guide (iOS has no install API).
 * In-app browsers         : tells the person to open the link in their real browser first.
 *
 * beforeinstallprompt only ever fires in the TOP window. QuickCart loads every page inside an
 * iframe (index.html), so the controller lives in the top window and child pages reuse it.
 * Safe to include in any page, any number of times.
 */
(function () {
  'use strict';
  var W = window;
  try { if (W.top !== W && W.top.qcInstall) { W.qcInstall = W.top.qcInstall; return; } } catch (e) {}
  if (W.qcInstall) return;

  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isIPad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);
  var inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Twitter|TikTok|BytedanceWebview|Snapchat|LinkedInApp|; wv\)/i.test(ua);
  var isIOSSafari = isIOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua) && !inApp;

  var deferred = null, listeners = [], sheet = null;

  function standalone() {
    try {
      return (W.matchMedia && (W.matchMedia('(display-mode: standalone)').matches || W.matchMedia('(display-mode: fullscreen)').matches || W.matchMedia('(display-mode: minimal-ui)').matches)) ||
        W.navigator.standalone === true;
    } catch (e) { return false; }
  }
  function flagged() { try { return localStorage.getItem('qc_pwa_installed') === '1'; } catch (e) { return false; } }
  function mobileish() { return isIOS || isAndroid || (W.matchMedia && W.matchMedia('(pointer:coarse)').matches); }

  /* Is there anything to offer? (hidden once installed / already running as the app) */
  function available() {
    /* The icon is permanent: it only hides while running INSIDE the installed app.
       (A stored "installed" flag can't know about an uninstall, so it must never hide the icon.) */
    if (standalone()) return false;
    return !!deferred || mobileish();
  }
  function notify() {
    listeners = listeners.filter(function (fn) { try { fn(available()); return true; } catch (e) { return false; } });
  }
  function onChange(fn) { listeners.push(fn); try { fn(available()); } catch (e) {} return function () { listeners = listeners.filter(function (x) { return x !== fn; }); }; }

  W.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; try { localStorage.removeItem('qc_pwa_installed'); } catch (er) {} notify(); });
  W.addEventListener('appinstalled', function () {
    deferred = null; try { localStorage.setItem('qc_pwa_installed', '1'); } catch (e) {}
    closeSheet(); toast('QuickCart installed. Open it from your home screen.'); notify();
  });
  try { var mq = W.matchMedia('(display-mode: standalone)'); (mq.addEventListener || mq.addListener).call(mq, 'change', notify); } catch (e) {}

  /* ───────── safe-area measurement (children can't always read env() inside an iframe) ───────── */
  function measureSafe() {
    var out = { t: 0, r: 0, b: 0, l: 0 };
    try {
      var p = document.createElement('div');
      p.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
        'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
      (document.body || document.documentElement).appendChild(p);
      var cs = getComputedStyle(p);
      out.t = parseFloat(cs.paddingTop) || 0; out.r = parseFloat(cs.paddingRight) || 0;
      out.b = parseFloat(cs.paddingBottom) || 0; out.l = parseFloat(cs.paddingLeft) || 0;
      p.parentNode.removeChild(p);
    } catch (e) {}
    W.__qcSafe = out; return out;
  }
  function initSafe() { measureSafe(); W.addEventListener('resize', measureSafe); W.addEventListener('orientationchange', function () { setTimeout(measureSafe, 250); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initSafe); else initSafe();

  /* ───────── UI ───────── */
  var CSS = '' +
    '.qin-bd{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.5);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .22s;font-family:"Geist",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}' +
    '.qin-bd.on{opacity:1}' +
    '.qin-sh{width:100%;max-width:520px;background:#fff;color:#111;border-radius:22px 22px 0 0;padding:10px 20px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -12px 50px rgba(0,0,0,.25);transform:translateY(100%);transition:transform .32s cubic-bezier(.2,.9,.25,1);max-height:92vh;overflow:auto}' +
    '.qin-bd.on .qin-sh{transform:none}' +
    '@media(min-width:700px){.qin-bd{align-items:center}.qin-sh{border-radius:22px;padding-bottom:22px}}' +
    '.qin-grab{width:38px;height:4px;border-radius:4px;background:#d4d4d8;margin:0 auto 14px}' +
    '.qin-hd{display:flex;align-items:center;gap:14px;margin-bottom:6px}' +
    '.qin-app{width:58px;height:58px;border-radius:14px;flex:none;box-shadow:0 2px 10px rgba(0,0,0,.18)}' +
    '.qin-hd h2{font-size:19px;font-weight:700;letter-spacing:-.02em;margin:0 0 2px}' +
    '.qin-hd p{font-size:13px;color:#666;margin:0;line-height:1.4}' +
    '.qin-x{margin-left:auto;align-self:flex-start;width:34px;height:34px;border-radius:50%;border:0;background:#f4f4f5;color:#111;font-size:18px;line-height:1;cursor:pointer}' +
    '.qin-perks{display:flex;flex-wrap:wrap;gap:7px;margin:14px 0 16px}' +
    '.qin-perks span{font-size:12px;font-weight:600;color:#3f3f46;background:#f4f4f5;border-radius:99px;padding:6px 11px}' +
    '.qin-steps{list-style:none;margin:0 0 16px;padding:0;display:grid;gap:10px}' +
    '.qin-steps li{display:flex;gap:12px;align-items:center;background:#fafafa;border:1px solid #ececec;border-radius:14px;padding:12px 13px;font-size:14px;line-height:1.4}' +
    '.qin-n{flex:none;width:26px;height:26px;border-radius:50%;background:#111;color:#fff;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center}' +
    '.qin-ic{flex:none;display:inline-flex;vertical-align:middle;width:22px;height:22px;color:#0a6cff}' +
    '.qin-ic svg{width:22px;height:22px}' +
    '.qin-warn{background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:14px;padding:12px 14px;font-size:13.5px;line-height:1.5;margin-bottom:14px}' +
    '.qin-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;border-radius:14px;border:0;background:#111;color:#fff;font:600 15px "Geist",-apple-system,sans-serif;cursor:pointer}' +
    '.qin-btn.alt{background:#f4f4f5;color:#111;margin-top:8px}' +
    '.qin-arrow{display:block;text-align:center;font-size:12px;color:#888;margin-top:12px}' +
    '.qin-toast{position:fixed;left:50%;bottom:calc(86px + env(safe-area-inset-bottom,0px));transform:translate(-50%,14px);background:#111;color:#fff;font:500 13.5px "Geist",-apple-system,sans-serif;padding:11px 16px;border-radius:12px;z-index:2147483001;opacity:0;transition:.25s;max-width:88vw;text-align:center;pointer-events:none}' +
    '.qin-toast.on{opacity:1;transform:translate(-50%,0)}';

  var SHARE_IOS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1"/></svg>';
  var PLUS_SQ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  var DOTS = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/></svg>';

  function addCss(doc) {
    if (doc.getElementById('qin-css')) return;
    var s = doc.createElement('style'); s.id = 'qin-css'; s.textContent = CSS; doc.head.appendChild(s);
  }
  function toast(msg) {
    addCss(document);
    var t = document.createElement('div'); t.className = 'qin-toast'; t.textContent = msg; document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('on'); });
    setTimeout(function () { t.classList.remove('on'); setTimeout(function () { t.remove(); }, 300); }, 3600);
  }
  function closeSheet() {
    if (!sheet) return; var s = sheet; sheet = null; s.classList.remove('on'); setTimeout(function () { s.remove(); }, 300);
    document.removeEventListener('keydown', onKey);
  }
  function onKey(e) { if (e.key === 'Escape') closeSheet(); }

  function stepsHTML() {
    if (inApp) return { warn: 'This link is open inside another app\'s browser (Facebook, Instagram, WhatsApp, etc.), which can\'t install apps. Tap the <b>⋯ / ⋮</b> menu at the top or bottom and choose <b>Open in ' + (isIOS ? 'Safari' : 'Chrome') + '</b>, then tap the install icon again.', steps: [] };
    if (isIOS) {
      var where = isIPad ? 'in the toolbar at the top of Safari' : 'at the bottom of Safari (in the middle of the toolbar)';
      var note = isIOSSafari ? '' : 'For the smoothest install, open this page in <b>Safari</b>. ';
      return {
        warn: note ? note : '',
        steps: [
          'Tap the <b>Share</b> button <span class="qin-ic">' + SHARE_IOS + '</span> ' + where + '.',
          'Scroll down and tap <b>Add to Home Screen</b> <span class="qin-ic">' + PLUS_SQ + '</span>.',
          'Tap <b>Add</b>. QuickCart now opens full-screen from your home screen, like any other app.'
        ]
      };
    }
    return {
      warn: '',
      steps: [
        'Tap the browser menu <span class="qin-ic">' + DOTS + '</span> (top-right corner).',
        'Choose <b>Install app</b> or <b>Add to Home screen</b>.',
        'Tap <b>Install</b>. QuickCart now opens full-screen from your home screen.'
      ]
    };
  }

  function showHelp() {
    if (sheet) return;
    addCss(document);
    var d = stepsHTML();
    var bd = document.createElement('div'); bd.className = 'qin-bd'; bd.setAttribute('role', 'dialog'); bd.setAttribute('aria-modal', 'true'); bd.setAttribute('aria-label', 'Install QuickCart');
    bd.innerHTML =
      '<div class="qin-sh"><div class="qin-grab"></div>' +
      '<div class="qin-hd"><img class="qin-app" src="/icon-192.png" alt=""><div><h2>Install QuickCart</h2><p>Add it to your home screen and use it like a real app.</p></div><button class="qin-x" aria-label="Close">×</button></div>' +
      '<div class="qin-perks"><span>Full-screen, no browser bar</span><span>Opens in one tap</span><span>Keeps selling offline</span></div>' +
      (flagged() ? '<div class="qin-warn" style="background:#eff6ff;border-color:#bfdbfe;color:#1e40af">You installed QuickCart on this device before. If it is still there, open it from your home screen. If you removed it, follow the steps below to add it again.</div>' : '') +
      (d.warn ? '<div class="qin-warn">' + d.warn + '</div>' : '') +
      (d.steps.length ? '<ol class="qin-steps">' + d.steps.map(function (s, i) { return '<li><span class="qin-n">' + (i + 1) + '</span><span>' + s + '</span></li>'; }).join('') + '</ol>' : '') +
      '<button class="qin-btn" data-x>Got it</button></div>';
    document.body.appendChild(bd); sheet = bd;
    bd.addEventListener('click', function (e) { if (e.target === bd || e.target.closest('[data-x]') || e.target.closest('.qin-x')) closeSheet(); });
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(function () { bd.classList.add('on'); });
  }

  /* One tap: native prompt where the browser allows it, otherwise the guide. */
  function prompt() {
    if (deferred) {
      var d = deferred; deferred = null;
      try {
        d.prompt();
        return d.userChoice.then(function (c) {
          if (c && c.outcome === 'accepted') { try { localStorage.setItem('qc_pwa_installed', '1'); } catch (e) {} }
          notify(); return c;
        }).catch(function () { notify(); });
      } catch (e) { notify(); showHelp(); return Promise.resolve(); }
    }
    showHelp(); return Promise.resolve();
  }

  W.qcInstall = { available: available, wasInstalled: flagged, standalone: standalone, onChange: onChange, prompt: prompt, showHelp: showHelp, isIOS: isIOS, isAndroid: isAndroid, canPrompt: function () { return !!deferred; } };
})();
