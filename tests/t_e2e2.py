import json, sys, time
exec(open('/home/claude/harness/t_e2e.py').read().split("with sync_playwright() as p:")[0])
R=[]
def k(name, ok, extra=''):
    R.append(ok); print(('PASS ' if ok else 'FAIL ')+name+((' → '+str(extra)) if (extra and not ok) else ''), flush=True)
def wl(page): page.wait_for_function("() => document.getElementById('loader').classList.contains('fade')", polling=150, timeout=15000); page.wait_for_timeout(900)
def tile(fr, label):
    return fr.evaluate("(l) => { const t=[...document.querySelectorAll('.qh-stats > *')].find(e=>e.innerText.toLowerCase().startsWith(l)); return t?t.innerText.replace(/\\n+/g,' | '):'' }", label)
with sync_playwright() as p:
    B=p.chromium.launch()
    print('== DESKTOP DASHBOARD'); st=seed(); stuck=[r for r,o in st['users']['demo']['orders'].items() if o['status']=='awaiting_payment'][0]; http('/__paid?ref='+stuck)
    ctx=mkctx(p); page=ctx.new_page(); errs=[]; attach(page,errs); ui_login(page); k('login reaches /dashboard', '/dashboard' in page.url)
    page.frames[-1].locator('.qh-stats').wait_for(timeout=20000); page.wait_for_timeout(5500); fr=page.frames[-1]
    rv=tile(fr,'revenue'); k('Revenue = paid ₦10,000 + auto-confirmed card order re-priced by the server to ₦5,000 = ₦15,000 (not cancelled ₦99,999 / pending ₦20,000)', '15,000' in rv, rv)
    dump=json.loads(http('/__dump')); k('stuck card order was confirmed by the sweep with no customer action', dump['users']['demo']['orders'][stuck]['status']=='paid')
    k('week chart total matches', '15,000' in fr.evaluate("() => document.querySelector('.qh-card-h span').innerText"))
    k('dashboard: no JS errors', not [e for e in errs if 'pageerror' in e], errs[:3]); page.screenshot(path='/home/claude/shots/d-dashboard-fixed.png')
    print('== TRACKING PAGE')
    ref=[r for r,o in dump['users']['demo']['orders'].items() if o['status']=='paid' and o['total']==10000][0]
    pg=ctx.new_page(); e2=[]; attach(pg,e2); pg.goto(f'{BASE}/track?store=demo&ref={ref}'); wl(pg); f2=pg.frame_locator('#app'); f2.locator('#p4').wait_for(timeout=15000)
    k('/track opens the tracking page', f2.locator('#go').count()==1); k('reference pre-filled', f2.locator('#ref').input_value()==ref)
    f2.locator('#p4').fill('9999'); f2.locator('#go').click(); pg.wait_for_timeout(900); k('wrong digits → generic not-found', 'could not find' in f2.locator('#err').inner_text().lower())
    f2.locator('#p4').fill('2222'); f2.locator('#go').click(); f2.locator('ol.steps').wait_for(timeout=8000); b=f2.locator('#res').inner_text()
    k('right digits → timeline, items, total', 'Payment confirmed' in b and 'Rice 5kg' in b and '10,000' in b, b[:100]); k('tracking: no JS errors', not [e for e in e2 if 'pageerror' in e], e2[:3]); pg.screenshot(path='/home/claude/shots/d-track.png'); pg.close()
    print('== IDLE LOCK'); pg3=ctx.new_page(); pg3.goto(BASE+'/dashboard'); wl(pg3); f3=pg3.frame_locator('#app'); f3.locator('.qh-stats').wait_for(timeout=20000)
    pg3.evaluate("() => document.getElementById('app').contentWindow.QCIdle.lockNow()"); f3.locator('#qc-idle-pw').wait_for(timeout=5000); k('lock screen appears', True)
    f3.locator('#qc-idle-pw').fill('wrongwrong'); f3.locator('#qc-idle-pw').press('Enter'); pg3.wait_for_timeout(900); k('wrong password stays locked', f3.locator('#qc-idle-pw').count()==1)
    f3.locator('#qc-idle-pw').fill('Passw0rd!'); f3.locator('#qc-idle-pw').press('Enter'); pg3.wait_for_timeout(1200); k('right password unlocks', f3.locator('#qc-idle-pw').count()==0)
    pg3.evaluate("() => { const w=document.getElementById('app').contentWindow; w.QCIdle.set(1); }"); k('idle minutes setting is stored', pg3.evaluate("() => document.getElementById('app').contentWindow.QCIdle.minutes()")==1); pg3.close()
    print('== SESSION ENDED ELSEWHERE')
    L=json.loads(http('/api/auth', {'action':'login','user':'demo','pass':'Passw0rd!'}))
    import urllib.request
    urllib.request.urlopen(urllib.request.Request(BASE+'/api/auth', data=json.dumps({'action':'change-password','oldPass':'Passw0rd!','newPass':'NewPassw0rd!2'}).encode(), headers={'Content-Type':'application/json','Authorization':'Bearer '+L['token']})).read()
    pg4=ctx.new_page(); pg4.goto(BASE+'/dashboard'); wl(pg4); pg4.wait_for_timeout(1500)
    pg4.evaluate("() => document.getElementById('app').contentWindow.QCDB.auth.call('me')"); pg4.wait_for_function("() => location.pathname==='/login'", polling=150, timeout=10000)
    k('stale session (password changed on another device) → sent to /login', '/login' in pg4.url); pg4.wait_for_timeout(1500)
    k('user is told why', 'password was changed' in pg4.evaluate("() => document.body.innerText").lower(), pg4.evaluate("() => document.body.innerText")[:150]); ctx.close()
    print('== CARD CUSTOMER SELF-SERVICE'); seed2=seed(); st2=[r for r,o in seed2['users']['demo']['orders'].items() if o['status']=='awaiting_payment'][0]
    c3=mkctx(p); pg=c3.new_page(); pg.goto(f'{BASE}/track?store=demo&ref={st2}'); wl(pg); f2=pg.frame_locator('#app'); f2.locator('#p4').fill('2222'); f2.locator('#go').click(); f2.locator('button:has-text("I have paid")').wait_for(timeout=8000)
    k('awaiting-payment order shows "I have paid — check payment"', True); f2.locator('button:has-text("I have paid")').click(); pg.wait_for_timeout(1800); k('not paid yet → told to wait, order unchanged', 'not confirmed yet' in f2.locator('#res').inner_text().lower() and json.loads(http('/__dump'))['users']['demo']['orders'][st2]['status']=='awaiting_payment')
    http('/__paid?ref='+st2); f2.locator('button:has-text("I have paid")').click(); pg.wait_for_timeout(2500); k('after the bank confirms, tapping again marks it paid', json.loads(http('/__dump'))['users']['demo']['orders'][st2]['status']=='paid'); pg.close(); c3.close()
    print('== MOBILE APP LAYER (390px, ?applogin=1)'); seed(); http('/__paid?ref='+stuck)
    ctx=mkctx(p, mobile=True); page=ctx.new_page(); errs=[]; attach(page,errs); ui_login(page); page.wait_for_timeout(1500)
    page.goto(BASE+'/dashboard?applogin=1'); wl(page); page.wait_for_timeout(5500); fr=page.frames[-1]
    ht=fr.evaluate("() => document.body.innerText"); print('   (info) mobile home text:', ht[:260].replace('\n',' | '))
    k('mobile app home renders (Home / sales visible)', fr.evaluate("() => !!document.querySelector('[class*=qa-]')"), ht[:100])
    k('mobile home sales exclude cancelled/pending (₦60,000 not ₦179,999)', '179,999' not in ht and '₦10,000' in ht, ht[:200])
    page.screenshot(path='/home/claude/shots/m-app-home.png'); k('mobile: no JS errors', not [e for e in errs if 'pageerror' in e], errs[:3]); ctx.close(); B.close()
print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
