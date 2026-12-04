// Minimal Firebase Realtime Database REST emulator (enough for QuickCart): GET/PUT/PATCH/POST/DELETE,
// shallow, orderBy/equalTo, orderBy="$key" startAt/endAt, ETag + if-match, server-value increment/timestamp.
const crypto = require('crypto');
let root = null;
const reset = (seed) => { root = seed ? JSON.parse(JSON.stringify(seed)) : null; };
const seg = (p) => p.split('/').filter(Boolean).map(decodeURIComponent);
function get(path) { let n = root; for (const k of seg(path)) { if (n == null || typeof n !== 'object') return null; n = n[k]; } return n === undefined ? null : n; }
function prune(v) { if (v && typeof v === 'object') { for (const k of Object.keys(v)) { v[k] = prune(v[k]); if (v[k] === null || v[k] === undefined) delete v[k]; } if (!Object.keys(v).length) return null; } return v; }
function resolveSV(val, old) {
  if (val && typeof val === 'object') {
    if ('.sv' in val) { const s = val['.sv']; if (s === 'timestamp') return Date.now(); if (s && s.increment != null) return (typeof old === 'number' ? old : 0) + s.increment; }
    const o = Array.isArray(val) ? [] : {}; for (const k of Object.keys(val)) o[k] = resolveSV(val[k], old && typeof old === 'object' ? old[k] : undefined); return o;
  } return val;
}
function set(path, val) {
  const ks = seg(path);
  if (!ks.length) { root = prune(resolveSV(val, root)); return; }
  if (root == null || typeof root !== 'object') root = {};
  let n = root; for (let i = 0; i < ks.length - 1; i++) { if (n[ks[i]] == null || typeof n[ks[i]] !== 'object') n[ks[i]] = {}; n = n[ks[i]]; }
  const last = ks[ks.length - 1]; n[last] = resolveSV(val, n[last]); root = prune(root) || null;
}
const etagOf = (v) => crypto.createHash('md5').update(JSON.stringify(v === undefined ? null : v)).digest('hex').slice(0, 12);
function handle(method, path, query, bodyText, headers) {
  headers = headers || {}; query = query || {};
  let body; try { body = bodyText ? JSON.parse(bodyText) : null; } catch (e) { return { status: 400, json: { error: 'bad json' } }; }
  const H = {};
  if (method === 'GET') {
    let v = get(path);
    if (query.shallow === 'true' && v && typeof v === 'object') { const o = {}; Object.keys(v).forEach((k) => o[k] = true); v = o; }
    else if (query.orderBy && v && typeof v === 'object') {
      const ob = JSON.parse(query.orderBy), out = {}, eq = query.equalTo != null ? JSON.parse(query.equalTo) : undefined;
      const sa = query.startAt != null ? JSON.parse(query.startAt) : undefined, ea = query.endAt != null ? JSON.parse(query.endAt) : undefined;
      for (const k of Object.keys(v)) {
        const x = ob === '$key' ? k : (v[k] && typeof v[k] === 'object' ? v[k][ob] : undefined);
        if (x === undefined) continue;
        if (eq !== undefined && x !== eq) continue; if (sa !== undefined && x < sa) continue; if (ea !== undefined && x > ea) continue;
        out[k] = v[k];
      }
      v = out;
    }
    const sortKeys = (x) => (x && typeof x === 'object' && !Array.isArray(x)) ? Object.keys(x).sort().reduce((o, k) => (o[k] = sortKeys(x[k]), o), {}) : (Array.isArray(x) ? x.map(sortKeys) : x);   // real Firebase returns children in key order
    if (headers['x-firebase-etag'] === 'true') H.ETag = etagOf(get(path));
    return { status: 200, json: sortKeys(v), headers: H };
  }
  if (method === 'PUT' || method === 'PATCH' || method === 'POST' || method === 'DELETE') {
    if (headers['if-match'] !== undefined && !(headers['if-match'] === 'null_etag' ? get(path) === null : headers['if-match'] === etagOf(get(path)))) return { status: 412, json: { error: 'Precondition Failed' }, headers: { ETag: etagOf(get(path)) } };
    if (method === 'PUT') { set(path, body); return { status: 200, json: body }; }
    if (method === 'DELETE') { set(path, null); return { status: 200, json: null }; }
    if (method === 'PATCH') { for (const k of Object.keys(body || {})) set(path.replace(/\/+$/, '') + '/' + encodeURIComponent(k), body[k]); return { status: 200, json: body }; }
    const id = '-N' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); set(path.replace(/\/+$/, '') + '/' + id, body); return { status: 200, json: { name: id } };
  }
  return { status: 405, json: { error: 'method' } };
}
module.exports = { handle, reset, get, set, dump: () => JSON.parse(JSON.stringify(root)) };
