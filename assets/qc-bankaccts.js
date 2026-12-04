/* qc-bankaccts.js — owner-defined transfer accounts ("Other accounts").
   Any local bank or wallet can be added: name it, add the account number + account name, switch it on.
   Stored at <owner>/settings/local_providers as { <id>: {label, account, name, enabled} }.
   Older saves keyed opay / kuda / moniepoint / palmpay keep working and are shown as ordinary rows. */
(function () {
  'use strict';
  var LEGACY = { opay: 'OPay', kuda: 'Kuda', moniepoint: 'Moniepoint', palmpay: 'PalmPay' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var IN = 'width:100%;box-sizing:border-box;background:transparent;color:inherit;border:1px solid rgba(127,127,127,.4);padding:8px 10px;font-size:12px;border-radius:8px;outline:none;';
  var LB = 'display:block;font-size:9px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;opacity:.65;margin-bottom:4px;';
  function newId() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function rowHtml(k, d) {
    d = d || {}; var en = d.enabled !== false && (d.enabled || !d.hasOwnProperty('enabled'));
    var label = d.label || LEGACY[k] || '';
    return '<div data-qba-row="' + esc(k) + '" style="border:1px solid rgba(127,127,127,.3);border-radius:12px;padding:12px;margin-bottom:8px;">'
      + '<div style="display:flex;gap:8px;align-items:flex-end;margin-bottom:8px;">'
      + '<div style="flex:1"><label style="' + LB + '">Bank / wallet name</label><input data-f="label" type="text" value="' + esc(label) + '" placeholder="e.g. GTBank, Access, Zenith, UBA, any local bank" style="' + IN + '"></div>'
      + '<label style="display:flex;align-items:center;gap:5px;font-size:12px;font-weight:700;white-space:nowrap;padding-bottom:8px;cursor:pointer;"><input data-f="enabled" type="checkbox"' + (d.enabled ? ' checked' : '') + '> Show</label>'
      + '<button type="button" data-qba-del style="background:none;border:1px solid #d6336c;color:#d6336c;border-radius:8px;padding:7px 10px;font-size:11px;cursor:pointer;margin-bottom:1px;">✕</button></div>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">'
      + '<div><label style="' + LB + '">Account number</label><input data-f="account" type="text" inputmode="numeric" value="' + esc(d.account || '') + '" placeholder="0123456789" style="' + IN + 'font-family:monospace;"></div>'
      + '<div><label style="' + LB + '">Account name</label><input data-f="name" type="text" value="' + esc(d.name || '') + '" placeholder="Your business name" style="' + IN + '"></div></div></div>';
  }
  function mount(host, data) {
    if (!host) return; data = data && typeof data === 'object' ? data : {};
    host.__qba = true;
    var keys = Object.keys(data).filter(function (k) { var d = data[k]; return d && (d.account || d.label || d.enabled || d.name); });
    host.innerHTML = '<div data-qba-list>' + keys.map(function (k) { return rowHtml(k, data[k]); }).join('') + '</div>'
      + '<div data-qba-empty style="font-size:12px;opacity:.7;margin:4px 0 8px;' + (keys.length ? 'display:none' : '') + '">No accounts added yet.</div>'
      + '<button type="button" data-qba-add style="border:1px dashed rgba(127,127,127,.6);background:none;color:inherit;border-radius:10px;padding:9px 14px;font-size:12px;font-weight:700;cursor:pointer;">➕ Add a bank or wallet account</button>';
    var list = host.querySelector('[data-qba-list]'), empty = host.querySelector('[data-qba-empty]');
    function sync() { empty.style.display = list.children.length ? 'none' : ''; }
    host.querySelector('[data-qba-add]').onclick = function () {
      list.insertAdjacentHTML('beforeend', rowHtml(newId(), { enabled: true })); sync();
      var last = list.lastElementChild.querySelector('[data-f=label]'); if (last) last.focus();
    };
    host.onclick = function (e) { var b = e.target.closest && e.target.closest('[data-qba-del]'); if (b) { b.closest('[data-qba-row]').remove(); sync(); } };
  }
  /* returns {ok, data, error}. A row needs a name AND an account number. */
  function read(host) {
    var out = {}, bad = '';
    if (!host) return { ok: true, data: out };
    [].forEach.call(host.querySelectorAll('[data-qba-row]'), function (row) {
      var g = function (f) { var el = row.querySelector('[data-f=' + f + ']'); return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; };
      var label = g('label'), account = g('account'), name = g('name');
      if (!label && !account && !name) return;
      if (!label || !account) { bad = 'Each account needs a bank/wallet name and an account number'; return; }
      out[row.getAttribute('data-qba-row')] = { label: label, account: account, name: name, enabled: !!g('enabled') };
    });
    return bad ? { ok: false, error: bad } : { ok: true, data: out };
  }
  function labelOf(k, d) { return (d && d.label) || LEGACY[k] || 'Bank transfer'; }
  window.QCBankAccts = { mount: mount, read: read, label: labelOf, LEGACY: LEGACY };
})();
