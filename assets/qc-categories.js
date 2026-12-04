/* qc-categories.js — owner-created categories & product sources (no presets).
   Categories live in  <owner>/settings/store_design/categories  — the SAME list the Store Builder, Page Editor,
   storefront tiles/filters use. Creating one here makes it appear there, and the other way round.
   Sources (where a product comes from: "My Store" + anything the owner adds) live in <owner>/settings/product_sources. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var NS = function () { return getUserNS(); };
  var H = { 'Content-Type': 'application/json' };
  var CATS = [];      // [{name, emoji, image?, subs?, hidden?}]  (owner-created)
  var SOURCES = [];   // ['Amazon', 'My supplier', ...]
  var loaded = false;
  var DEFAULT_SOURCE = 'My Store';

  function msg(t) { if (typeof toast === 'function') toast(t); }
  function prodCats() { var s = {}; try { Object.keys(prods || {}).forEach(function (k) { var c = prods[k] && prods[k].category; if (c) s[c] = 1; }); } catch (e) { } return Object.keys(s); }
  function prodSources() { var s = {}; try { Object.keys(prods || {}).forEach(function (k) { var c = prods[k] && prods[k].store; if (c && c !== DEFAULT_SOURCE && c !== 'Other') s[c] = 1; }); } catch (e) { } return Object.keys(s); }
  function affSources() { try { var c = JSON.parse(localStorage.getItem(window.QCSess ? QCSess.key('qc_aff_links') : 'qc_aff_links') || '{}') || {}; return (c.stores || []).map(function (x) { return x && x.name; }).filter(Boolean); } catch (e) { return []; } }
  function has(list, n) { return list.some(function (x) { return String(x.name != null ? x.name : x).toLowerCase() === String(n).toLowerCase(); }); }

  /* ───────── data ───────── */
  async function loadCats() {
    try { var r = await fetch(NS() + '/settings/store_design/categories.json'); var d = await r.json(); CATS = Array.isArray(d) ? d.filter(function (c) { return c && c.name; }) : (d && typeof d === 'object' ? Object.keys(d).map(function (k) { return d[k]; }).filter(function (c) { return c && c.name; }) : []); } catch (e) { CATS = CATS || []; }
    try { var r2 = await fetch(NS() + '/settings/product_sources.json'); var d2 = await r2.json(); SOURCES = Array.isArray(d2) ? d2.filter(Boolean) : []; } catch (e) { }
    loaded = true;
  }
  async function saveCats() {
    var r = await fetch(NS() + '/settings/store_design/categories.json', { method: 'PUT', headers: H, body: JSON.stringify(CATS) });
    if (!r.ok) throw new Error('Database refused the save (' + r.status + ')');
  }
  async function saveSources() {
    var r = await fetch(NS() + '/settings/product_sources.json', { method: 'PUT', headers: H, body: JSON.stringify(SOURCES) });
    if (!r.ok) throw new Error('Database refused the save (' + r.status + ')');
  }
  function allCatNames() { var out = CATS.map(function (c) { return c.name; }); prodCats().forEach(function (n) { if (!has(out, n)) out.push(n); }); return out.sort(function (a, b) { return a.localeCompare(b); }); }
  function allSources() { var out = []; SOURCES.concat(affSources(), prodSources()).forEach(function (n) { if (n && !has(out, n)) out.push(n); }); return out; }

  /* ───────── dropdowns ───────── */
  function fillCatSelect(sel, opts) {
    if (!sel) return; var cur = sel.value, names = allCatNames();
    opts = opts || {};
    sel.innerHTML = '<option value="">' + (opts.first || 'Select Category') + '</option>' + names.map(function (n) { return '<option value="' + esc(n) + '">' + esc(emojiOf(n) + ' ' + n) + '</option>'; }).join('') + (opts.noAdd ? '' : '<option value="__new">➕ Add new category…</option>');
    if (cur && cur !== '__new') { if (names.indexOf(cur) < 0) sel.add(new Option(cur, cur), sel.options.length - (opts.noAdd ? 0 : 1)); sel.value = cur; }
  }
  function emojiOf(n) { var c = CATS.filter(function (x) { return x.name === n; })[0]; return c ? (c.emoji || '🗂') : '🗂'; }
  function refreshCats() {
    fillCatSelect($('f-cat'));
    var inv = $('inv-filter-cat'); if (inv) { var cur = inv.value; inv.innerHTML = '<option value="">All Categories</option>' + allCatNames().map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '</option>'; }).join(''); inv.value = cur; }
    var bot = $('bot-cats'); if (bot) { var sel = [].filter.call(bot.options, function (o) { return o.selected; }).map(function (o) { return o.value; }); bot.innerHTML = allCatNames().map(function (n) { return '<option value="' + esc(n) + '"' + (sel.indexOf(n) >= 0 ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join(''); }
    ['sc-scope', 'sc-cat'].forEach(function (id) { var el = $(id); if (!el) return; var cur = el.value; el.innerHTML = '<option value="">All categories</option>' + allCatNames().map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '</option>'; }).join(''); el.value = cur; });
    pushSubs();
  }
  function pushSubs() { var m = {}; CATS.forEach(function (c) { if (Array.isArray(c.subs)) m[c.name] = c.subs.filter(Boolean); }); if (window.qcSetSubs) window.qcSetSubs(m); }
  function fillSourceSelect() {
    var sel = $('f-store'); if (!sel) return; var cur = sel.value || DEFAULT_SOURCE;
    sel.innerHTML = '<option value="' + DEFAULT_SOURCE + '">🏪 My Store</option>' + allSources().map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '</option>'; }).join('') + '<option value="Other">Other</option><option value="__newsrc">➕ Add another source…</option>';
    if ([].some.call(sel.options, function (o) { return o.value === cur; })) sel.value = cur; else { sel.add(new Option(cur, cur), sel.options.length - 1); sel.value = cur; }
  }

  /* ───────── create category (used by the dropdown AND the manager) ───────── */
  async function createCategory(name, emoji) {
    name = String(name || '').trim(); if (!name) return null;
    if (!loaded) await loadCats();
    var ex = allCatNames().filter(function (n) { return n.toLowerCase() === name.toLowerCase(); })[0];
    if (ex) { if (!has(CATS, ex)) { CATS.push({ name: ex, emoji: emoji || '🛍️' }); await saveCats(); } return ex; }
    CATS.push({ name: name, emoji: emoji || '🛍️' });
    await saveCats(); refreshCats(); return name;
  }
  async function addCategoryFlow(sel) {
    var n = await QC.prompt('Category name', { title: 'New category', ok: 'Add category', required: true, placeholder: 'e.g. Beverages, Shoes, Haircut' });
    n = (n || '').trim();
    if (!n) { sel.value = ''; return; }
    try { var made = await createCategory(n); fillCatSelect(sel); sel.value = made; if (window.qcFillSubs) window.qcFillSubs(made, ''); msg('✅ Category “' + made + '” created — it also shows in your store'); }
    catch (e) { sel.value = ''; msg('❌ ' + (e.message || 'Could not save the category')); }
  }
  async function addSourceFlow(sel) {
    var n = await QC.prompt('Name of the shop or website', { title: 'New source', ok: 'Add source', required: true, placeholder: 'e.g. My supplier, Amazon, Balogun Market' });
    n = (n || '').trim();
    if (!n) { sel.value = DEFAULT_SOURCE; return; }
    if (!has(allSources(), n) && n.toLowerCase() !== 'my store') { SOURCES.push(n); try { await saveSources(); } catch (e) { msg('❌ ' + e.message); } }
    fillSourceSelect(); sel.value = n.toLowerCase() === 'my store' ? DEFAULT_SOURCE : (allSources().filter(function (x) { return x.toLowerCase() === n.toLowerCase(); })[0] || n);
  }

  /* ───────── manager dialog ───────── */
  var CSS = '#qcm-bg{position:fixed;inset:0;background:rgba(20,18,26,.55);z-index:9500;display:none;align-items:center;justify-content:center;padding:14px}#qcm-bg.on{display:flex}'
    + '#qcm{background:#fff;color:#111;border-radius:18px;width:620px;max-width:100%;max-height:92vh;overflow:auto;box-shadow:0 30px 80px rgba(20,18,26,.3)}'
    + '.qcm-h{padding:16px 20px;border-bottom:1px solid #e5e5e5;display:flex;justify-content:space-between;align-items:center}.qcm-h h3{margin:0;font-size:17px}.qcm-b{padding:16px 20px}'
    + '.qcm-add{display:flex;gap:8px;margin-bottom:6px}.qcm-add input{padding:9px 11px;border:1px solid #d4d4d4;border-radius:10px;font-size:13px}.qcm-add .e{width:56px;text-align:center;font-size:18px}.qcm-add .n{flex:1}'
    + '.qcm-row{display:flex;gap:8px;align-items:center;padding:8px;border:1px solid #e5e5e5;border-radius:12px;margin-bottom:6px;flex-wrap:wrap}.qcm-row input{padding:6px 8px;border:1px solid #e0e0e0;border-radius:8px;font-size:12px}.qcm-row .e{width:46px;text-align:center;font-size:16px}.qcm-row .n{flex:1;min-width:120px}.qcm-row .s{flex:1.4;min-width:140px}'
    + '.qcm-row small{color:#777;font-size:11px}.qcm-note{font-size:12px;color:#666;line-height:1.6;margin:0 0 12px}';
  function ensureUI() {
    if ($('qcm-bg')) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var d = document.createElement('div'); d.id = 'qcm-bg';
    d.innerHTML = '<div id="qcm" role="dialog" aria-label="Manage categories"><div class="qcm-h"><h3>🗂 Manage categories</h3><button class="btn btn-grey btn-sm" id="qcm-x" type="button">✕ Close</button></div><div class="qcm-b"><p class="qcm-note">Create the categories your shop needs. They appear on the product form, in the POS and inventory filters, and as category buttons/tiles in your online store. Subcategories are optional (separate with commas).</p><div class="qcm-add"><input class="e" id="qcm-e" value="🛍️" maxlength="4" title="Emoji"><input class="n" id="qcm-n" placeholder="New category name"><button class="btn btn-orange btn-sm" id="qcm-a" type="button">Add</button></div><div id="qcm-list"></div></div></div>';
    document.body.appendChild(d);
    d.addEventListener('click', function (e) { if (e.target === d) closeMgr(); });
    $('qcm-x').onclick = closeMgr;
    $('qcm-a').onclick = async function () {
      var n = $('qcm-n').value.trim(); if (!n) { $('qcm-n').focus(); return; }
      try { await createCategory(n, $('qcm-e').value.trim() || '🛍️'); $('qcm-n').value = ''; renderMgr(); msg('✅ Category added'); } catch (e) { msg('❌ ' + e.message); }
    };
    $('qcm-n').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('qcm-a').click(); });
  }
  function closeMgr() { var d = $('qcm-bg'); if (d) d.classList.remove('on'); }
  function countOf(n) { var c = 0; try { Object.keys(prods || {}).forEach(function (k) { if (prods[k] && prods[k].category === n) c++; }); } catch (e) { } return c; }
  function renderMgr() {
    var box = $('qcm-list'); if (!box) return;
    var unlisted = prodCats().filter(function (n) { return !has(CATS, n); });
    if (!CATS.length && !unlisted.length) { box.innerHTML = '<p class="qcm-note">No categories yet — add your first one above.</p>'; return; }
    box.innerHTML = CATS.map(function (c, i) {
      return '<div class="qcm-row" data-i="' + i + '"><input class="e" data-f="emoji" value="' + esc(c.emoji || '🗂') + '" maxlength="4">'
        + '<input class="n" data-f="name" value="' + esc(c.name) + '" placeholder="Category name">'
        + '<input class="s" data-f="subs" value="' + esc((c.subs || []).join(', ')) + '" placeholder="Subcategories (optional)">'
        + '<small>' + countOf(c.name) + ' product(s)</small>'
        + '<button class="btn btn-grey btn-sm" data-act="save" type="button">Save</button>'
        + '<button class="btn btn-sm" data-act="del" type="button" style="border:1px solid #d6336c;color:#d6336c;background:none">Delete</button></div>';
    }).join('') + (unlisted.length ? '<p class="qcm-note" style="margin-top:12px">Used by your products but not in your list yet:</p>' + unlisted.map(function (n) { return '<div class="qcm-row"><span style="flex:1">' + esc(n) + ' <small>' + countOf(n) + ' product(s)</small></span><button class="btn btn-grey btn-sm" data-act="adopt" data-n="' + esc(n) + '" type="button">Add to my list</button></div>'; }).join('') : '');
    [].forEach.call(box.querySelectorAll('[data-act]'), function (b) {
      b.onclick = async function () {
        var act = b.getAttribute('data-act'), row = b.closest('.qcm-row'), i = row.getAttribute('data-i');
        try {
          if (act === 'adopt') { await createCategory(b.getAttribute('data-n')); }
          else if (act === 'save') {
            var c = CATS[+i], oldName = c.name, nn = row.querySelector('[data-f=name]').value.trim();
            if (!nn) return msg('⚠️ Category name cannot be empty');
            if (nn.toLowerCase() !== oldName.toLowerCase() && has(allCatNames(), nn)) return msg('⚠️ You already have a category called “' + nn + '”');
            c.emoji = row.querySelector('[data-f=emoji]').value.trim() || '🗂'; c.name = nn;
            c.subs = row.querySelector('[data-f=subs]').value.split(',').map(function (x) { return x.trim(); }).filter(Boolean); if (!c.subs.length) delete c.subs;
            await saveCats();
            if (nn !== oldName) await renameInProducts(oldName, nn);
            msg('✅ Saved');
          } else if (act === 'del') {
            var cc = CATS[+i], n = countOf(cc.name);
            if (!await QC.confirm('Delete category “' + cc.name + '”?' + (n ? ' Its ' + n + ' product(s) are kept and stay under this name until you change them.' : ''), { title: 'Delete category', ok: 'Delete', danger: true })) return;
            CATS.splice(+i, 1); await saveCats(); msg('🗑 Category removed');
          }
          refreshCats(); renderMgr();
        } catch (e) { msg('❌ ' + (e.message || 'Save failed')); }
      };
    });
  }
  async function renameInProducts(oldN, newN) {
    var ids = Object.keys(prods || {}).filter(function (k) { return prods[k] && prods[k].category === oldN; });
    for (var i = 0; i < ids.length; i++) {
      var r = await fetch(DB + '/' + ids[i] + '/category.json', { method: 'PUT', headers: H, body: JSON.stringify(newN) });
      if (r.ok) prods[ids[i]].category = newN;
    }
    try { if (typeof renderProds === 'function') renderProds(); else if (typeof loadProds === 'function') loadProds(); } catch (e) { }
  }
  async function openMgr() { ensureUI(); if (!loaded) await loadCats(); renderMgr(); $('qcm-bg').classList.add('on'); }

  /* ───────── wire-up ───────── */
  function bind() {
    var cat = $('f-cat');
    if (cat && !cat.__qc) { cat.__qc = 1; cat.addEventListener('change', function () { if (cat.value === '__new') addCategoryFlow(cat); }); }
    var st = $('f-store');
    if (st && !st.__qc) { st.__qc = 1; st.addEventListener('change', function () { if (st.value === '__newsrc') addSourceFlow(st); }); }
    // a "Manage categories" button next to the product list header, so categories can be managed without opening the form
    var pn = $('p-deals');
    if (pn && !$('qcm-open')) {
      var acts = pn.querySelector('.acts'); var b = document.createElement('button');
      b.id = 'qcm-open'; b.type = 'button'; b.className = 'btn btn-grey'; b.textContent = '🗂 Manage categories'; b.onclick = openMgr;
      if (acts) acts.appendChild(b); else pn.insertBefore(b, pn.firstChild);
    }
  }
  async function init() {
    bind(); await loadCats(); refreshCats(); fillSourceSelect(); bind();
  }
  function refreshAll() { refreshCats(); fillSourceSelect(); }

  window.qcCatManager = openMgr;
  window.QCCats = {
    list: function () { return allCatNames(); },
    emoji: function (n) { return n ? (CATS.filter(function (x) { return x.name === n; })[0] || {}).emoji : ''; },
    create: createCategory, reload: async function () { await loadCats(); refreshAll(); },
    refresh: refreshAll, refreshSources: function () { fillSourceSelect(); }, pushSubs: pushSubs, open: openMgr
  };
  // products finish loading after init — keep dropdowns in sync with whatever categories products already use
  var _lp = window.loadProds;
  if (typeof _lp === 'function') window.loadProds = async function () { var r = await _lp.apply(this, arguments); try { refreshAll(); } catch (e) { } return r; };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 300); }); else setTimeout(init, 300);
  window.addEventListener('load', function () { setTimeout(function () { bind(); refreshAll(); }, 1200); });
})();
