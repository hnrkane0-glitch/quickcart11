import json, sys
exec(open('/home/claude/harness/t_e2e.py').read().split("with sync_playwright() as p:")[0])
r3=[]
def k(name, ok, extra=''):
    r3.append(ok); print(('PASS ' if ok else 'FAIL ')+name+((' → '+str(extra)) if (extra and not ok) else ''), flush=True)
def wait_loader(page): page.wait_for_function("() => document.getElementById('loader').classList.contains('fade')", polling=150, timeout=15000); page.wait_for_timeout(900)
with sync_playwright() as p:
    B=p.chromium.launch()
    for mobile in (True, False):
        print('==', 'MOBILE' if mobile else 'DESKTOP', 'STOREFRONT CHECKOUT'); seed(); http('/__fb/users/demo/orders.json', None, 'DELETE')
        http('/__fb/users/demo/settings/checkout_options.json', {'monnify': True, 'transfer': False, 'whatsapp': False, 'cod': True}, 'PUT')
        ctx=mkctx(p, mobile=mobile); page=ctx.new_page(); errs=[]; attach(page,errs)
        page.goto(BASE+'/store?store=demo'); wait_loader(page); f=page.frame_locator('#app'); f.locator('button.add').first.wait_for(timeout=15000)
        k('storefront lists products from the server catalog', f.locator('.card').count()>=2)
        k('cost price is NOT in the page', 'cost' not in page.frames[-1].evaluate("() => document.body.innerHTML.toLowerCase().includes('3800') ? 'cost' : ''"))
        f.locator('button.add').first.click(); f.locator('.cart-btn').click(); f.locator('button.add.big', has_text='Checkout').click()
        ins=f.locator('.ov input, .ov textarea'); ins.first.wait_for(timeout=8000); vals=['Ada Obi','08011112222','ada@example.com','12 Ring Road, Ibadan']
        for i,v in enumerate(vals): ins.nth(i).fill(v)
        print('   (info) modal buttons:', f.locator('.ov button').all_inner_texts())
        # choose pay on delivery then place
        f.locator('.ov button', has_text='Pay on delivery').click()
        f.locator('.ov button.add.big, .ov button.add').last.click(); page.wait_for_timeout(2500)
        st=json.loads(http('/__dump')); orders=st['users']['demo']['orders']
        k('order was created through the server', len(orders)==1, list(orders.keys()))
        if orders:
            o=list(orders.values())[0]
            k('order has server-priced total ₦5,000 and status pending', o['total']==5000 and o['status']=='pending' and o['customer']['name']=='Ada Obi', (o['total'], o['status']))
            k('order reference is long and random (QC_<time>_<8 chars>)', len(o['ref'].split('_')[-1])==8, o['ref'])
            k('stock reduced 10 → 9 on the server', st['users']['demo']['products']['p1']['quantity']==9, st['users']['demo']['products']['p1'])
        body=f.locator('.ov').last.inner_text(); k('confirmation screen shown with a "Track this order" link', f.locator('a:has-text("Track this order")').count()==1, body[:160])
        # follow the tracking link
        href=f.locator('a:has-text("Track this order")').get_attribute('href'); k('tracking link carries store and reference', 'track?store=demo&ref=QC_' in href, href)
        page.screenshot(path=f'/home/claude/shots/{"m" if mobile else "d"}-store-confirm.png')
        k('storefront: no JS errors', not [e for e in errs if 'pageerror' in e], errs[:3]); ctx.close()
    # out-of-stock message surfaces to the shopper
    print('== SOLD-OUT MESSAGE'); seed(); http('/__fb/users/demo/orders.json', None, 'DELETE'); http('/__fb/users/demo/settings/checkout_options.json', {'cod': True}, 'PUT')
    ctx=mkctx(p, mobile=True); page=ctx.new_page(); page.goto(BASE+'/store?store=demo'); wait_loader(page); f=page.frame_locator('#app'); f.locator('button.add').nth(1).wait_for(timeout=15000)
    f.locator('button.add').nth(1).click(); f.locator('.cart-btn').click()
    http('/__fb/users/demo/products/p2/quantity.json', 0, 'PUT')      # someone else buys the last ones while this shopper is deciding
    f.locator('button.add.big', has_text='Checkout').click(); ins=f.locator('.ov input, .ov textarea'); ins.first.wait_for(timeout=8000)
    for i,v in enumerate(['Ada Obi','08011112222','ada@example.com','12 Ring Road']): ins.nth(i).fill(v)
    f.locator('.ov button.add.big, .ov button.add').last.click(); page.wait_for_timeout(2500)
    txt=f.locator('.ov').last.inner_text(); k('shopper is told the item sold out (no silent failure / oversell)', 'sold out' in txt.lower() or 'left' in txt.lower(), txt[:200])
    k('no order was created for the sold-out item', len(json.loads(http('/__dump'))['users']['demo'].get('orders',{}))==0)
    B.close()
print(f'\n{sum(r3)}/{len(r3)} passed'); sys.exit(0 if all(r3) else 1)
