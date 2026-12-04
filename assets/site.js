/* QuickCart marketing pages: shared nav, footer, reveal-on-scroll, router-safe navigation. */
(function(){
  'use strict';
  var PAGES=[['Features','/features'],['See it live','/demo'],['How it works','/how-it-works'],['Pricing','/pricing'],['FAQ','/faq'],['Contact','/contact']];
  window.qcGo=function(path){
    if(window.parent&&window.parent!==window&&window.parent.qcNavigate){window.parent.qcNavigate(path);return;}
    window.location.href=path;   // pretty paths (/features, /login …) are served by vercel.json / the app router
  };
  function go(p){return function(e){e.preventDefault();window.qcGo(p);};}
  var page=document.body.getAttribute('data-page')||'';
  function el(tag,cls,html){var n=document.createElement(tag);if(cls)n.className=cls;if(html!=null)n.innerHTML=html;return n;}
  var SUP={email:'hnrkane@gmail.com',phone:'',whatsapp:''};
  window.QC_SUPPORT=SUP;
  function nav(){
    var host=document.getElementById('site-nav');if(!host)return;
    var h=el('header','gh-nav'),inn=el('div','in');
    var logo=el('a','gh-brand','<i></i>QuickCart');logo.href='/';logo.onclick=go('/');
    var links=el('nav','gh-links');
    PAGES.forEach(function(p){var a=el('a',p[1]==='/'+page?'on':'',p[0]);a.href=p[1];a.onclick=function(e){links.classList.remove('open');go(p[1])(e);};links.appendChild(a);});
    var lg=el('a','btn btn-sm gh-d','Log in');lg.href='/login';lg.onclick=go('/login');
    var st=el('a','btn btn-orange btn-sm','Get started');st.href='/signup';st.onclick=go('/signup');
    var bg=el('button','gh-burger','<i></i><i></i><i></i>');bg.setAttribute('aria-label','Menu');bg.onclick=function(){links.classList.toggle('open');};
    inn.appendChild(logo);inn.appendChild(links);inn.appendChild(lg);inn.appendChild(st);inn.appendChild(bg);h.appendChild(inn);host.appendChild(h);
  }
  function foot(){
    var host=document.getElementById('site-foot');if(!host)return;
    function a(p,t){return '<li><a href="'+p+'" data-go="'+p+'">'+t+'</a></li>';}
    host.innerHTML='<footer class="gh-foot"><div class="gh-wrap"><div class="cols"><div><a class="gh-brand" href="/" data-go="/"><i></i>QuickCart</a><p style="margin-top:12px;max-width:280px">One platform for point of sale, stock, books and people — for every kind of business.</p></div>'+
    '<div><h5>Product</h5><ul>'+a('/features','Features')+a('/pricing','Pricing')+a('/demo','See it live')+a('/how-it-works','How it works')+'</ul></div>'+
    '<div><h5>Support</h5><ul>'+a('/faq','FAQ')+a('/contact','Contact us')+a('/login','Log in')+a('/signup','Request your account')+'</ul></div>'+
    '<div><h5>Company</h5><ul>'+a('/terms','Terms of Service')+a('/privacy','Privacy Policy')+'<li><a href="mailto:'+SUP.email+'" data-sup="email">'+SUP.email+'</a></li><li><a href="tel:" data-sup="phone" style="display:none"></a></li></ul></div></div>'+
    '<div style="margin-top:32px;padding-top:20px;border-top:1px solid var(--line)">© '+new Date().getFullYear()+' QuickCart Nigeria. All rights reserved.</div></div></footer>';
    host.querySelectorAll('[data-go]').forEach(function(x){x.onclick=go(x.getAttribute('data-go'));});
  }

  function supply(){
    fetch('/api/misc?qcfn=support-info').then(function(r){return r.json()}).then(function(d){
      if(!d||!d.ok)return; SUP.email=d.email||SUP.email; SUP.phone=d.phone||''; SUP.whatsapp=d.whatsapp||''; window.QC_SUPPORT=SUP;
      document.querySelectorAll('[data-sup="email"]').forEach(function(a){a.textContent=SUP.email;a.href='mailto:'+SUP.email;});
      document.querySelectorAll('[data-sup="phone"]').forEach(function(a){if(!SUP.phone)return;a.textContent=SUP.phone;a.href='tel:'+SUP.phone.replace(/[^\d+]/g,'');a.style.display='';});
      document.querySelectorAll('[data-sup-card="phone"]').forEach(function(x){if(SUP.phone)x.style.display='';});
      document.querySelectorAll('[data-sup="hours"]').forEach(function(x){if(d.hours)x.textContent=d.hours;});
      if(SUP.whatsapp)document.querySelectorAll('[data-sup="whatsapp"]').forEach(function(a){a.href='https://wa.me/'+SUP.whatsapp.replace(/\D/g,'');a.parentNode.style.display='';});
    }).catch(function(){});
  }
  /* any element with data-go="/path" navigates inside the app */
  document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-go]');if(t&&!t.closest('#site-foot')){e.preventDefault();window.qcGo(t.getAttribute('data-go'));}});
  function reveal(){
    var els=[].slice.call(document.querySelectorAll('.sx-rv'));
    if(!('IntersectionObserver' in window)){els.forEach(function(x){x.classList.add('in');});return;}
    var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target);}});},{threshold:.12});
    els.forEach(function(x){io.observe(x);});
  }
  function init(){nav();foot();supply();reveal();try{window.parent.postMessage({title:document.title.replace(/ — QuickCart$/,'')},'*');}catch(e){}}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
