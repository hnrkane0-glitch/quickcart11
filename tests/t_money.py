import json, time, sys
exec(open('/home/claude/harness/t_e2e.py').read().split("with sync_playwright() as p:")[0])
import subprocess
def seed2():
    js = f"""const seed=require('/home/claude/harness/seed.js');const q=require('{ROOT}/api/_qc.js');const d=seed('{ROOT}');const now=Date.now();let k=0;const o={{}};
for(let day=120;day>=0;day--){{const n=day%4===0?0:1+(day%3);for(let i=0;i<n;i++){{const ref='QC_'+(now-day*864e5-i*36e5)+'_M'+(k++);o[ref]={{ref,status:'paid',total:3000+i*800+(day%5)*400,method:i%2?'transfer':'cod',createdAt:new Date(now-day*864e5-i*36e5).toISOString(),customer:{{phone:'0801000'+(1000+k%9)}},items:[{{k:'p2',id:'p2',name:'Beans 1kg',price:1500,q:2,qty:2}}]}};}}}}
d.users.demo.orders=o;d.users.demo.products.p2.quantity=6;console.log(JSON.stringify(d));"""
    out=subprocess.check_output(['node','-e',js]).decode(); http('/__reset', json.loads(out))
res2=[]
def tt(name, ok, extra=''):
    res2.append(ok); print(('PASS ' if ok else 'FAIL ')+name+((' → '+str(extra)) if (extra and not ok) else ''), flush=True)
with sync_playwright() as p:
    B=p.chromium.launch(); 
    for mobile in (False, True):
        label='MOBILE 390px' if mobile else 'DESKTOP'; print('==', label); seed2(); ctx=mkctx(p, mobile=mobile); page=ctx.new_page(); errs=[]; attach(page, errs)
        if mobile: page.goto(BASE+'/login'); 
        ui_login(page); page.wait_for_timeout(2500)
        # menu entry (on mobile the sidebar is a sheet; click via script on the element)
        fr=page.frames[-1]; has=fr.evaluate("() => !!document.querySelector('[data-qc-money]')"); tt('Money Hub entry appears in the dashboard menu', has)
        fr.evaluate("() => document.querySelector('[data-qc-money]').click()"); page.wait_for_function("() => location.pathname==='/money'", polling=150, timeout=15000)
        page.wait_for_function("() => document.getElementById('loader').classList.contains('fade')", polling=150, timeout=15000); page.wait_for_timeout(1500); m=page.frames[-1]
        m.locator('#pl-body').wait_for(state='visible', timeout=15000); tt('/money opens and the Pulse loads', True)
        txt=m.locator('#pl-body').inner_text(); tt('Pulse shows today / 7-day / 30-day / forecast', all(k in txt.lower() for k in ['today','last 7 days','last 30 days','next 30 days']), txt[:120])
        tt('stock runway warns about Beans (6 left, selling ~2/day)', 'Beans 1kg' in txt and 'left' in txt, txt[-200:])
        page.screenshot(path=f'/home/claude/shots/{"m" if mobile else "d"}-money-pulse.png')
        # ledger
        m.locator('#t-lg').click(); m.locator('#d-name').fill('Mrs Bola'); m.locator('#d-phone').fill('0803 111 2222'); m.locator('#d-amt').fill('25000'); m.locator('#d-note').fill('2 bags of rice')
        past=time.strftime('%Y-%m-%d', time.localtime(time.time()-3*86400)); m.locator('#d-due').fill(past); m.locator('#lg-form button[type=submit]').click(); m.locator('#lg-list b', has_text='Mrs Bola').wait_for(timeout=8000)
        lt=m.locator('#lg').inner_text(); tt('debt saved; total owed ₦25,000 and flagged OVERDUE', '25,000' in lt and 'OVERDUE' in lt, lt[:200])
        href=m.locator('#lg-list a', has_text='WhatsApp').get_attribute('href'); tt('WhatsApp reminder link uses +234 number and the amount', href.startswith('https://wa.me/2348031112222') and '25%2C000' in href or '25000' in href or '25%2C000' in href, href)
        m.locator('#lg-list input').fill('10000'); m.locator('#lg-list button', has_text='Record payment').click(); page.wait_for_timeout(900)
        tt('part-payment recorded: ₦15,000 left', '15,000' in m.locator('#lg').inner_text(), m.locator('#lg').inner_text()[:160])
        st=json.loads(http('/__dump')); d=list(st['users']['demo']['debts'].values())[0]; tt('stored in the shop\'s own database path', d['paid']==10000 and d['amount']==25000)
        page.screenshot(path=f'/home/claude/shots/{"m" if mobile else "d"}-money-ledger.png')
        # passport
        m.locator('#t-pp').click(); m.locator('#pp-make').click(); m.locator('#pp-out .code').wait_for(timeout=15000)
        code=m.locator('#pp-out .code').inner_text(); tt('Credit Passport generated with a code', code.startswith('QCP-'), code)
        pt=m.locator('#pp-out').inner_text(); ptl=pt.lower(); tt('passport shows score band, sales, steadiness, digital share, months', all(k in ptl for k in ['trading record','steadiness','paid digitally','monthly sales']), pt[:200])
        page.screenshot(path=f'/home/claude/shots/{"m" if mobile else "d"}-money-passport.png', full_page=True)
        # public verification in a fresh, logged-out context
        c2=mkctx(p, mobile=mobile); pg=c2.new_page(); e2=[]; attach(pg,e2); pg.goto(f'{BASE}/verify?code={code}'); f2=pg.frame_locator('#app'); f2.locator('.ok').wait_for(timeout=15000); pg.wait_for_function("() => document.getElementById('loader').classList.contains('fade')", polling=150, timeout=15000); pg.wait_for_timeout(800)
        vt=f2.locator('#out').inner_text(); tt('anyone (logged out) can verify the statement from its link', 'Genuine statement' in vt and 'Demo Shop' in vt, vt[:120])
        pg.screenshot(path=f'/home/claude/shots/{"m" if mobile else "d"}-verify.png')
        f2.locator('#c').fill(code[:-1]+('A' if code[-1]!='A' else 'B')); f2.locator('#go').click(); pg.wait_for_timeout(2500); print('   (debug) out =', repr(f2.locator('#out').inner_text()[:120]), '| input =', f2.locator('#c').input_value()); tt('a one-character change is rejected', 'not verified' in f2.locator('#out').inner_text().lower())
        tt('no JS errors on dashboard/money/verify', not [e for e in errs+e2 if 'pageerror' in e], (errs+e2)[:3])
        c2.close(); ctx.close()
    B.close()
print(f'\n{sum(res2)}/{len(res2)} passed'); sys.exit(0 if all(res2) else 1)
