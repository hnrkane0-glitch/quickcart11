import json, sys, time, urllib.request, os
from playwright.sync_api import sync_playwright
PORT = int(os.environ.get('PORT', '4181')); BASE = f'http://localhost:{PORT}'; ROOT = os.environ.get('QC_ROOT', '/home/claude/qc')
FB = 'https://sneakerai-c96f0-default-rtdb.firebaseio.com'
CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*'}
res = []; 
def t(name, ok, extra=''):
    res.append(ok); print(('PASS ' if ok else 'FAIL ') + name + ((' → ' + str(extra)) if (extra and not ok) else ''), flush=True)
def http(path, body=None, method=None):
    req = urllib.request.Request(BASE + path, data=(json.dumps(body).encode() if body is not None else None), method=method or ('POST' if body is not None else 'GET'))
    return urllib.request.urlopen(req).read().decode()
def seed():
    # build seed with node (uses the real hashPw), add orders + payment config
    import subprocess
    js = f"""const seed=require('/home/claude/harness/seed.js');const q=require('{ROOT}/api/_qc.js');const d=seed('{ROOT}');
const now=Date.now(),iso=(ms)=>new Date(ms).toISOString();
d.users.demo.terminal_vault={{online_monnify:q.seal({{apiKey:'MK_x',secretKey:'sk',contractCode:'123'}})}};
d.users.demo.settings.online_pay={{monnify:{{ready:true,env:'sandbox'}}}};
const mk=(ref,status,total,extra)=>Object.assign({{ref,status,total,method:'monnify',customer:{{name:'Ada Obi',email:'a@b.co',phone:'08011112222'}},items:[{{id:'p1',name:'Rice 5kg',price:total,qty:1,q:1}}],createdAt:iso(now-3600e3)}},extra||{{}});
d.users.demo.orders={{
 ['QC_'+(now-5000)+'_PAIDORDER1']:mk('QC_'+(now-5000)+'_PAIDORDER1','paid',10000),
 ['QC_'+(now-4000)+'_CANCELLED1']:mk('QC_'+(now-4000)+'_CANCELLED1','cancelled',99999),
 ['QC_'+(now-3000)+'_PENDING001']:mk('QC_'+(now-3000)+'_PENDING001','pending',20000,{{method:'transfer'}}),
 ['QC_'+(now-2000)+'_STUCKCARD1']:mk('QC_'+(now-2000)+'_STUCKCARD1','awaiting_payment',50000,{{payProvider:'monnify',payStartedAt:iso(now-20*60e3)}}),
}};
console.log(JSON.stringify(d));"""
    out = subprocess.check_output(['node', '-e', js]).decode()
    http('/__reset', json.loads(out)); 
    return json.loads(out)
STUCK = None
def mkctx(p, mobile=False, query=""):
    kw = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent='Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36') if mobile else dict(viewport={'width': 1280, 'height': 800})
    ctx = B.new_context(**kw)
    def fb(route, request):
        if request.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
        r = route.fetch(url=request.url.replace(FB, BASE + '/__fb')); h = dict(r.headers); h.update(CORS); route.fulfill(response=r, headers=h)
    ctx.route(FB + '/**', fb)
    ctx.route(lambda u: not (u.startswith(BASE) or u.startswith(FB)), lambda r: r.abort())
    return ctx
def attach(page, errs):
    page.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:200]))
    page.on('console', lambda m: errs.append('console: ' + m.text[:200]) if m.type == 'error' and 'EventSource' not in m.text and 'Failed to load resource' not in m.text and 'net::ERR' not in m.text else None)
def ui_login(page, user='demo', pw='Passw0rd!'):
    page.goto(BASE + '/login'); fr = page.frame_locator('#app')
    page.wait_for_function("() => document.getElementById('loader').classList.contains('fade')", polling=150, timeout=15000); page.wait_for_timeout(700)
    fr.locator('#login-user').wait_for(timeout=15000)
    fr.locator('#login-user').fill(user); fr.locator('#login-pass').fill(pw); fr.locator('#rpane-login .reg-cta').click()
    page.wait_for_function("() => location.pathname==='/dashboard'", polling=150, timeout=20000)

with sync_playwright() as p:
    b = p.chromium.launch(); B = b
    print('== DESKTOP')
    seed(); ctx = mkctx(p); page = ctx.new_page(); errs = []; attach(page, errs)
    t0 = time.time(); page.goto(BASE + '/'); page.wait_for_function(polling=150, expression="() => document.getElementById('loader') && (document.getElementById('loader').classList.contains('fade') || getComputedStyle(document.getElementById('loader')).display==='none')", timeout=15000)
    load_s = time.time() - t0; print(f'   (info) landing visible after {load_s:.2f}s'); t('landing loads, loader dismissed', True)
    t('landing: no JS errors', not errs, errs[:3])
    errs.clear(); ui_login(page); t('owner logs in through the real UI and reaches /dashboard', '/dashboard' in page.url)
    fr = page.frame_locator('#app'); fr.locator('#s-rev').wait_for(timeout=20000); page.wait_for_timeout(2500)
    rev = fr.locator('#s-rev').inner_text(); print('   (info) desktop revenue tile shows:', rev)
    digits = int(''.join(c for c in rev if c.isdigit()) or 0)
    t('revenue = paid sales + the swept card payment (10,000 + 50,000), NOT cancelled/pending', digits == 60000, rev)
    state = json.loads(http('/__dump')); t('stuck "awaiting payment" card order auto-confirmed by the dashboard sweep', any(o.get('status') == 'paid' and o.get('total') == 50000 for o in state['users']['demo']['orders'].values()))
    t('dashboard: no JS errors', not [e for e in errs if 'pageerror' in e], errs[:3])
    page.screenshot(path='/home/claude/shots/desktop-dashboard.png')
    print('== ORDER TRACKING PAGE')
    ref = [k for k, o in state['users']['demo']['orders'].items() if o['status'] == 'paid' and o['total'] == 10000][0]
    pg2 = ctx.new_page(); e2 = []; attach(pg2, e2); pg2.goto(f'{BASE}/track?store=demo&ref={ref}'); f2 = pg2.frame_locator('#app'); f2.locator('#p4').wait_for(timeout=15000)
    t('/track route opens the tracking page (not the shop)', f2.locator('#go').count() == 1)
    t('reference pre-filled from the link', f2.locator('#ref').input_value() == ref)
    f2.locator('#p4').fill('9999'); f2.locator('#go').click(); pg2.wait_for_timeout(800); t('wrong phone digits → generic "not found" (no leak)', 'could not find' in f2.locator('#err').inner_text().lower())
    f2.locator('#p4').fill('2222'); f2.locator('#go').click(); f2.locator('ol.steps').wait_for(timeout=8000)
    body = f2.locator('#res').inner_text(); t('correct digits → shows status timeline + items + total', 'Payment confirmed' in body and 'Rice 5kg' in body and '10,000' in body, body[:120])
    t('tracking: no JS errors', not [e for e in e2 if 'pageerror' in e], e2[:3]); pg2.screenshot(path='/home/claude/shots/desktop-track.png')
    # stuck order, customer self-service recheck
    state = json.loads(http('/__dump')); 
    print('== IDLE LOCK')
    pg3 = ctx.new_page(); attach(pg3, []); pg3.goto(BASE + '/dashboard'); f3 = pg3.frame_locator('#app'); f3.locator('#s-rev').wait_for(timeout=20000)
    # set a 1-minute... use API to force the lock now, then try wrong / right password
    f3.locator('body').evaluate("() => window.QCIdle && true"); 
    pg3.evaluate("() => { const w=document.getElementById('app').contentWindow; w.QCIdle.lockNow(); }"); f3.locator('#qc-idle-pw').wait_for(timeout=5000); t('lock screen appears over the dashboard', True)
    f3.locator('#qc-idle-pw').fill('wrongwrong'); f3.locator('#qc-idle-pw').press('Enter'); pg3.wait_for_timeout(800); t('wrong password keeps it locked', f3.locator('#qc-idle-pw').count() == 1)
    f3.locator('#qc-idle-pw').fill('Passw0rd!'); f3.locator('#qc-idle-pw').press('Enter'); pg3.wait_for_timeout(1000); t('right password unlocks', f3.locator('#qc-idle-pw').count() == 0)
    pg3.close()
    print('== SESSION ENDED ELSEWHERE')
    # change password through the API (as another device) → this browser's token must be rejected & user returned to login with a notice
    tok = page.evaluate("() => localStorage.getItem('qc_token')")
    L = json.loads(http('/api/auth', {'action': 'login', 'user': 'demo', 'pass': 'Passw0rd!'})); 
    req = urllib.request.Request(BASE + '/api/auth', data=json.dumps({'action': 'change-password', 'oldPass': 'Passw0rd!', 'newPass': 'NewPassw0rd!2'}).encode(), headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + L['token']}); urllib.request.urlopen(req).read()
    pg4 = ctx.new_page(); pg4.goto(BASE + '/dashboard'); pg4.wait_for_timeout(3000)
    f4 = pg4.frame_locator('#app')
    try: f4.locator('#s-rev').wait_for(timeout=8000)
    except Exception: pass
    # trigger a signed-in call from the page
    pg4.evaluate("() => document.getElementById('app').contentWindow.QCDB.auth.call('me')"); pg4.wait_for_timeout(2500)
    t('stale session is signed out and sent to the login page', '/login' in pg4.url or pg4.evaluate("() => !localStorage.getItem('qc_token')"), pg4.url)
    ctx.close()

    print('== MOBILE APP LAYER (390x844, ?applogin=1)')
    seed(); ctx = mkctx(p, mobile=True); page = ctx.new_page(); errs = []; attach(page, errs)
    page.goto(BASE + '/login?applogin=1'); fr = page.frame_locator('#app')
    t_s = time.time()
    try:
        fr.locator('input[type=password], #login-pass, #pw').first.wait_for(timeout=15000); t('app login screen renders', True)
    except Exception as e: t('app login screen renders', False, str(e)[:100])
    page.screenshot(path='/home/claude/shots/mobile-login.png')
    ids = fr.locator('input').evaluate_all("els => els.map(e => e.id + ':' + e.type)"); print('   (info) inputs:', ids)
    ctx.close(); b.close()
print(f'\n{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
