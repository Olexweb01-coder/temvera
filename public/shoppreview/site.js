/* TEMVÉRA shared behaviour: page curtain, menu, bag, reveals, footer */
(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const store=k=>({get(){try{return localStorage.getItem(k)}catch(e){return null}},set(v){try{localStorage.setItem(k,v)}catch(e){}}});
const P=window.TV_P||{},naira=window.TV_NAIRA||(n=>'₦'+n);
const TV=window.TV={reduce};
const home=document.body.dataset.page==='home';

/* curtain: covers on the way out, lifts on the way in */
const cur=document.createElement('div');cur.className='curtain';cur.setAttribute('aria-hidden','true');cur.innerHTML='<img src="img/icon.webp" alt="">';document.body.appendChild(cur);
const root=document.documentElement;
if(root.classList.contains('arrive')){requestAnimationFrame(()=>{cur.classList.add('lift');root.classList.remove('arrive');setTimeout(()=>cur.classList.remove('lift'),800);});}
addEventListener('pageshow',e=>{if(e.persisted){cur.classList.remove('cover');}});
document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a||reduce||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||a.target==='_blank')return;
  const href=a.getAttribute('href');if(!/^[\w-]+\.html(#.*)?$/.test(href))return;
  const url=new URL(href,location.href);if(url.pathname===location.pathname){return;}
  e.preventDefault();try{sessionStorage.setItem('tv_nav','1')}catch(_){};cur.classList.add('cover');setTimeout(()=>{location.href=url.href;},560);});

/* the menu, rebuilt richer: links with a picture for each, rooms, search */
const MN=[['index.html','Home','The ring','necklace','Where it all turns.'],['shop.html','Shop',(window.TV_PRODUCTS||[]).length+' pieces','tote','Six rooms, every piece.'],['story.html','Our Story','Why we exist','boutique','Why we keep only what lasts.'],['talk.html','Talk to Us','WhatsApp or email','collar','A real person, every time.'],['journal.html','The Journal','Short reads','mirror','Notes for real days.']];
const menuEl=$('#menu');
if(menuEl){const here=(location.pathname.split('/').pop()||'index.html');
  menuEl.innerHTML=`<button class="close" id="mClose"><span class="x" aria-hidden="true"></span>Close</button><div class="mn"><div class="mn-l"><nav class="mn-links">${MN.map(m=>`<a href="${m[0]}" data-pv="${m[3]}"${m[0]===here?' aria-current="page"':''}><span class="t">${m[1]}</span><small>${m[2]}</small></a>`).join('')}</nav>
  <div class="mn-rooms">${(window.TV_ROOMS||[]).map(r=>`<a href="shop.html#${r[0]}">${r[1]}</a>`).join('')}</div>
  <form class="mn-srch" id="mnS" role="search"><label class="sr" for="mnQ">Search the store</label><input id="mnQ" placeholder="Search the store" autocomplete="off"><button>Search</button></form>
  <div class="mn-foot"><span>Doors open 9 January 2027, 12 noon (WAT)</span><a href="talk.html">Need help? Talk to us</a></div></div>
  <div class="mn-r" aria-hidden="true">${MN.map(m=>`<div class="pv${m[0]===here?' on':''}" data-pv="${m[3]}"><img src="img/${m[3]}-s.jpg" alt="" loading="lazy"><p class="cap">${m[4]}</p></div>`).join('')}</div></div>`;
  if(!menuEl.querySelector('.pv.on'))menuEl.querySelector('.pv').classList.add('on');
  const pv=k=>menuEl.querySelectorAll('.pv').forEach(x=>x.classList.toggle('on',x.dataset.pv===k));
  menuEl.querySelectorAll('.mn-links a').forEach(a=>{a.addEventListener('pointerenter',()=>pv(a.dataset.pv));a.addEventListener('focus',()=>pv(a.dataset.pv));});
  $('#mnS').addEventListener('submit',e=>{e.preventDefault();const q=$('#mnQ').value.trim();location.href='shop.html#q='+encodeURIComponent(q);if(location.pathname.endsWith('shop.html'))location.reload();});}
const mo=$('#mOpen');if(mo){mo.classList.add('mbtn');mo.innerHTML='<span class="ln" aria-hidden="true"></span>Menu';}
const bn=$('#bagN');if(bn){bn.classList.add('bagb');bn.innerHTML='Bag <span class="ct z">0</span>';bn.setAttribute('aria-label','Bag, 0 items');}

/* menu */
const menu=$('#menu'),mOpen=$('#mOpen');
const file=(location.pathname.split('/').pop()||'index.html');
if(menu){$$('#menu a').forEach(a=>{if(a.getAttribute('href').split('#')[0]===file)a.setAttribute('aria-current','page');});
  const openM=on=>{menu.classList.toggle('on',on);document.body.classList.toggle('lock',on);menu.setAttribute('aria-hidden',String(!on));mOpen&&mOpen.setAttribute('aria-expanded',String(on));if(on)$('#mClose').focus();else mOpen&&mOpen.focus();};
  mOpen&&(mOpen.onclick=()=>openM(true));$('#mClose').onclick=()=>openM(false);
  addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('on'))openM(false);});}

/* bar: solid on inner pages, tucks away while you read and comes back when you scroll up */
const bar=$('#bar');
if(bar&&!home){let ly=scrollY;addEventListener('scroll',()=>{const y=scrollY;bar.classList.toggle('hide',y>ly&&y>200&&!document.body.classList.contains('lock'));ly=y;},{passive:true});}

/* bag */
const bs=store('tv_items');let items={};try{items=JSON.parse(bs.get()||'{}')||{}}catch(e){items={}}
const bagN=$('#bagN');
const count=()=>Object.values(items).reduce((a,b)=>a+b,0);
const save=()=>{bs.set(JSON.stringify(items));if(bagN){const c=count(),ct=bagN.querySelector('.ct');if(ct){const was=ct.textContent;ct.textContent=c;ct.classList.toggle('z',!c);if(was!==String(c)&&!reduce){ct.classList.remove('pop');void ct.offsetWidth;ct.classList.add('pop');}}bagN.setAttribute('aria-label',`Bag, ${c} item${c===1?'':'s'}`);}render();};
document.body.insertAdjacentHTML('beforeend',`<div class="scrim" id="scrim"></div><aside class="drawer" id="drawer" aria-hidden="true" aria-label="Your bag"><div class="dr-h"><h2>Your bag</h2><button id="drClose">Close</button></div><ul class="dr-list" id="drList"></ul><div class="dr-f" id="drF"><div class="dr-t"><span>Subtotal</span><b id="drSum"></b></div><button class="btn" id="drGo">Checkout</button><p class="dr-n">Delivery is worked out at checkout.</p></div></aside><div class="toast" id="toast" role="status"></div>`);
const drawer=$('#drawer'),scrim=$('#scrim'),list=$('#drList');
const openD=on=>{drawer.classList.toggle('on',on);scrim.classList.toggle('on',on);drawer.setAttribute('aria-hidden',String(!on));document.body.classList.toggle('lock',on);if(on)$('#drClose').focus();};
function render(){const keys=Object.keys(items).filter(k=>P[k.split('|')[0]]);
  if(!keys.length){list.innerHTML=`<li class="dr-empty" style="display:block;border:0"><p>Nothing here yet.</p><a class="btn" href="shop.html">Browse the shelves</a></li>`;$('#drF').style.display='none';return;}
  $('#drF').style.display='';let sum=0;
  list.innerHTML=keys.map(k=>{const [id,size]=k.split('|'),p=P[id],q=items[k];sum+=p.price*q;
    return `<li><img src="img/${id}-s.jpg" alt=""><div><b>${p.name}</b><small>${size?'Size '+size+', ':''}${naira(p.price)}</small><div class="qty"><button data-k="${k}" data-d="-1" aria-label="One less">−</button><span aria-label="Quantity">${q}</span><button data-k="${k}" data-d="1" aria-label="One more">+</button></div></div><button class="rm" data-rm="${k}">Remove</button></li>`;}).join('');
  $('#drSum').textContent=naira(sum);}
list.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.rm){delete items[b.dataset.rm];save();return;}
  if(b.dataset.k){items[b.dataset.k]=(items[b.dataset.k]||0)+(+b.dataset.d);if(items[b.dataset.k]<=0)delete items[b.dataset.k];save();}});
$('#drClose').onclick=()=>openD(false);scrim.onclick=()=>openD(false);
addEventListener('keydown',e=>{if(e.key==='Escape'&&drawer.classList.contains('on'))openD(false);});
if(bagN)bagN.addEventListener('click',e=>{e.preventDefault();openD(true);});
$('#drGo').onclick=()=>TV.toast('Checkout opens with the store on Saturday 9 January.');
let tt;TV.toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2600);};
TV.fly=img=>{if(reduce||!img||!bagN)return;const a=img.getBoundingClientRect(),b=bagN.getBoundingClientRect();const f=document.createElement('img');f.className='fly';f.src=img.currentSrc||img.src;f.alt='';
  f.style.left=(a.left+a.width/2-28)+'px';f.style.top=(a.top+a.height/2-36)+'px';document.body.appendChild(f);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{f.style.transform=`translate(${b.left+b.width/2-(a.left+a.width/2)}px,${b.top+b.height/2-(a.top+a.height/2)}px) scale(.3) rotate(12deg)`;f.style.opacity='.2';}));
  setTimeout(()=>{f.remove();},800);};
TV.add=(id,o={})=>{const k=o.size?id+'|'+o.size:id;items[k]=(items[k]||0)+(o.qty||1);TV.fly(o.img);setTimeout(save,reduce?0:650);if(o.toast!==false)TV.toast(`Added to your bag: ${P[id]?P[id].name:''}`);};
TV.openBag=()=>openD(true);
/* ---- Checkout: the order goes to TEMVÉRA on WhatsApp ---- */
(()=>{const S=window.TV_SETTINGS||{},D=S.delivery||{},now=()=>Date.now();
 const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
 const codeOK=c=>{c=(c||'').trim().toUpperCase();return (S.codes||[]).find(x=>x.on&&x.code.toUpperCase()===c&&now()>=Date.parse(x.from)&&now()<Date.parse(x.until))||null;};
 const auto=(S.codes||[]).find(x=>x.on&&now()>=Date.parse(x.from)&&now()<Date.parse(x.until));
 const me=(()=>{try{return JSON.parse(localStorage.getItem('tv_me')||'{}')}catch(e){return {}}})();
 drawer.insertAdjacentHTML('beforeend',`<form class="dr-co" id="drCo" hidden novalidate>
  <button type="button" class="lnk co-back" id="coBack">&lsaquo; Back to your bag</button>
  <h3>Delivery details</h3>
  <label>Full name<input name="name" autocomplete="name" required></label>
  <label>Phone number<input name="phone" type="tel" autocomplete="tel" inputmode="tel" required></label>
  <label>Email for order updates <span class="co-opt">(optional)</span><input name="email" type="email" autocomplete="email" inputmode="email"></label>
  <label class="co-chk co-news" hidden><input type="checkbox" name="news"> Also send me news, new pieces and offers (now and then, never too often)</label>
  <label>State<select name="state" required><option value="">Choose your state</option>${Object.keys(D).map(k=>`<option>${esc(k)}</option>`).join('')}</select></label>
  <label>Delivery address<textarea name="addr" rows="2" autocomplete="street-address" required></textarea></label>
  <label class="co-chk"><input type="checkbox" name="wrap"> Gift wrap with a handwritten note${S.giftWrapFee?` (${naira(S.giftWrapFee)})`:''}</label>
  <label id="coNoteL" hidden>Your note<textarea name="note" rows="2" maxlength="300"></textarea></label>
  <label>Discount code<input name="code" autocapitalize="characters" spellcheck="false"></label><p class="co-msg" id="coCodeMsg"></p>
  <label>Anything else? (optional)<textarea name="extra" rows="2"></textarea></label>
  <div class="co-sum" id="coSum"></div>
  <button class="btn" type="submit" id="coSend">Send order on WhatsApp</button>
  <p class="co-fine">WhatsApp opens with your order written out. Send it, and we confirm the delivery date and how to pay.</p>
 </form>`);
 const f=$('#drCo'),F=n=>f.elements[n];
 ['name','phone','email','state','addr'].forEach(k=>{if(me[k])F(k).value=me[k];});
 if(auto)F('code').value=auto.code;
 {const nw=f.querySelector('.co-news'),sh=()=>{nw.hidden=!/@/.test(F('email').value);};F('email').addEventListener('input',sh);sh();}
 const calc=()=>{let sub=0;const lines=[];for(const k of Object.keys(items)){const [id,size]=k.split('|'),p=P[id];if(!p)continue;const q=items[k];sub+=p.price*q;lines.push({p,size,q});}
  const c=F('code').value.trim()?codeOK(F('code').value):null,disc=c?Math.round(sub*c.percent/100):0;
  const st=F('state').value,fee=st?D[st]:undefined,wrap=F('wrap').checked?(+S.giftWrapFee||0):0;
  return {lines,sub,c,disc,st,fee,wrap,total:sub-disc+(typeof fee==='number'?fee:0)+wrap};};
 const show=()=>{const o=calc(),m=$('#coCodeMsg'),cv=F('code').value.trim();
  m.textContent=!cv?'':o.c?`${o.c.code}: ${o.c.percent}% off applied.`:'That code is not active.';m.classList.toggle('bad',!!cv&&!o.c);
  $('#coNoteL').hidden=!F('wrap').checked;
  $('#coSum').innerHTML=`<div><span>Subtotal</span><b>${naira(o.sub)}</b></div>${o.disc?`<div><span>${esc(o.c.code)} (${o.c.percent}% off)</span><b>&minus;${naira(o.disc)}</b></div>`:''}
   <div><span>Delivery${o.st?' to '+esc(o.st):''}</span><b>${!o.st?'Choose your state':typeof o.fee==='number'?(o.fee?naira(o.fee):'Free'):'We confirm on WhatsApp'}</b></div>
   ${o.wrap?`<div><span>Gift wrap</span><b>${naira(o.wrap)}</b></div>`:''}<div class="tot"><span>Total</span><b>${naira(o.total)}${o.st&&typeof o.fee!=='number'?' + delivery':''}</b></div>`;};
 f.addEventListener('input',show);f.addEventListener('change',show);
 const view=co=>{f.hidden=!co;list.hidden=co;$('#drF').hidden=co;if(co){show();(F('name').value?F('state'):F('name')).focus();}};
 $('#drGo').onclick=()=>view(true);$('#coBack').onclick=()=>view(false);
 const oldOpen=openD;
 f.addEventListener('submit',e=>{e.preventDefault();
  const need=['name','phone','state','addr'].find(k=>!F(k).value.trim());
  if(need){F(need).focus();F(need).classList.add('bad');TV.toast('Please fill in '+({name:'your name',phone:'your phone number',state:'your state',addr:'your delivery address'})[need]+'.');return;}
  if(F('phone').value.replace(/\D/g,'').length<10){F('phone').focus();TV.toast('Please check your phone number.');return;}
  if(F('email').value.trim()&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(F('email').value.trim())){F('email').focus();TV.toast('Please check your email, or leave it empty.');return;}
  const o=calc();if(!o.lines.length){view(false);return;}
  const d=new Date(),id='TV-'+String(d.getFullYear()).slice(2)+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')+'-'+Math.random().toString(36).slice(2,6).toUpperCase();
  const N=n=>'\u20a6'+n.toLocaleString('en-NG'),test=/^\/shoppreview/.test(location.pathname)&&Date.now()<Date.parse(S.launchAt);
  const msg=[(test?'(TEST ORDER from the preview site)\n':'')+`Hello TEMVÉRA, I'd like to place an order from your website (temvera.shop).`,`Order ${id}`,'',
   ...o.lines.map(l=>`• ${l.q} × ${l.p.name}${l.size?` (size ${l.size})`:''}: ${N(l.p.price*l.q)}`),'',`Subtotal: ${N(o.sub)}`,
   ...(o.disc?[`Code ${o.c.code} (${o.c.percent}% off): -${N(o.disc)}`]:[]),
   `Delivery to ${o.st}: ${typeof o.fee==='number'?(o.fee?N(o.fee):'free'):'please confirm'}`,
   ...(F('wrap').checked?[`Gift wrap: yes${o.wrap?` (${N(o.wrap)})`:''}${F('note').value.trim()?`. Note: "${F('note').value.trim()}"`:''}`]:[]),
   `Total: ${N(o.total)}${typeof o.fee==='number'?'':' + delivery'}`,'',
   `Name: ${F('name').value.trim()}`,`Phone: ${F('phone').value.trim()}`,...(F('email').value.trim()?[`Email: ${F('email').value.trim()}`]:[]),`Address: ${F('addr').value.trim()}, ${o.st}`,
   ...(F('extra').value.trim()?[`Notes: ${F('extra').value.trim()}`]:[])].join('\n');
  try{if(F('news').checked&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(F('email').value.trim())){try{localStorage.setItem('tv_joined','1')}catch(_){}}if(F('news').checked&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(F('email').value.trim()))fetch('/api/subscribe',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({email:F('email').value.trim(),name:F('name').value.trim().split(' ')[0],source:'Checkout'})}).catch(()=>{});}catch(_){}
  try{fetch('/api/order',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({id,test:test?1:0,name:F('name').value.trim(),phone:F('phone').value.trim(),email:F('email').value.trim(),state:o.st,address:F('addr').value.trim(),code:o.c?o.c.code:'',wrap:F('wrap').checked?1:0,note:F('note')?F('note').value.trim():'',extra:F('extra').value.trim(),items:o.lines.map(l=>({id:l.p.id,size:l.size||'',q:l.q}))})}).catch(()=>{});}catch(_){}
  try{localStorage.setItem('tv_me',JSON.stringify({name:F('name').value.trim(),phone:F('phone').value.trim(),email:F('email').value.trim(),state:o.st,addr:F('addr').value.trim()}));}catch(_){}
  const a=document.createElement('a');a.href='https://wa.me/'+(S.whatsapp||'2347057947137')+'?text='+encodeURIComponent(msg);a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();
  f.innerHTML=`<h3>Order ${id} is ready</h3><p>WhatsApp has opened with your order. Press send there, and we reply to confirm delivery and payment.</p><p>Didn't open? <a class="lnk" href="${a.href}" target="_blank" rel="noopener">Open WhatsApp again</a>.</p><button type="button" class="btn" id="coDone">Done, empty my bag</button><button type="button" class="lnk co-back" id="coKeep">Keep my bag for now</button>`;
  $('#coDone').onclick=()=>{for(const k of Object.keys(items))delete items[k];save();location.reload();};
  $('#coKeep').onclick=()=>location.reload();
 });
})();
save();

/* reveals */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){(e.target._rv||[e.target]).forEach(x=>x.classList.add('in'));io.unobserve(e.target);}}),{threshold:.12,rootMargin:'0px 0px -6% 0px'});
TV.split=el=>{if(el.dataset.done)return;el.dataset.done=1;const walk=n=>{[...n.childNodes].forEach(c=>{if(c.nodeType===3){const f=document.createDocumentFragment();c.textContent.split(/(\s+)/).forEach(w=>{if(!w)return;if(/^\s+$/.test(w)){f.appendChild(document.createTextNode(w));return;}const o=document.createElement('span');o.className='wd';o.innerHTML='<span></span>';o.firstChild.textContent=w;f.appendChild(o);});c.replaceWith(f);}else if(c.nodeType===1)walk(c);});};walk(el);
  [...el.querySelectorAll('.wd>span')].forEach((s,i)=>s.style.transitionDelay=(i*.06).toFixed(2)+'s');};
TV.watch=root=>{(root||document).querySelectorAll('.split,.unveil,.rise').forEach(el=>{if(el.classList.contains('split'))TV.split(el);if(reduce){el.classList.add('in');return;}
  /* a clipped picture has no visible area yet, so watch the thing around it */
  if(el.classList.contains('unveil')){const h=el.parentElement;(h._rv=h._rv||[]).push(el);io.observe(h);}else io.observe(el);});};
TV.watch();

/* joining the TEMVÉRA family: used by the footer box and sign-up popups */
TV.join=async(f,source,m)=>{const em=f.email?f.email.value.trim():'',ph=f.phone?f.phone.value.trim():'',btn=f.querySelector('button');
  if(f.email&&(em||f.email.required)&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){m.textContent='Please check your email.';f.email.focus();return null;}
  if(f.phone&&(ph||f.phone.required)&&ph.replace(/\D/g,'').length<10){m.textContent='Please check your WhatsApp number, or leave it empty.';f.phone.focus();return null;}
  btn.disabled=true;m.textContent='';
  try{const r=await fetch('/api/subscribe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:em,phone:ph,source,website:f.website?f.website.value:''})});const j=await r.json().catch(()=>({}));
    if(r.ok||r.status===404){try{localStorage.setItem('tv_joined','1')}catch(_){}}if(r.status===404)return {ok:true};if(!r.ok){m.textContent=j.error||'That did not go through. Please try again.';btn.disabled=false;return null;}return j;}
  catch(_){m.textContent='That did not go through. Please try again.';btn.disabled=false;return null;}};
{const fw=document.querySelector('.foot .wrap');if(fw&&!document.querySelector('.fam')&&!document.getElementById('letter')){
  fw.insertAdjacentHTML('afterbegin',`<div class="fam-w"><section class="fam rise" aria-labelledby="famH"><div class="fam-l"><p class="fam-k">The TEMVÉRA family</p><h2 id="famH">New pieces and the days that matter, in your inbox.</h2><p>Now and then, never too often. Leave any time.</p></div>
  <form class="fam-f" novalidate><div class="fam-in"><input name="email" type="email" inputmode="email" autocomplete="email" placeholder="Your email" required aria-label="Your email"><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="WhatsApp number (optional)" aria-label="WhatsApp number, optional"><input name="website" class="pp-hp" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn fam-b" type="submit"><span>Join</span></button></div><p class="fam-m" role="status"></p></form>
  <div class="fam-done" hidden><p class="fam-tick" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></p><p><b>You are in.</b> Welcome to the TEMVÉRA family. A welcome email from us is on its way.</p></div></section></div>`);
  const ff=fw.querySelector('.fam-f'),box=fw.querySelector('.fam');TV.watch(fw.querySelector('.fam-w'));
  ff.onsubmit=async e=>{e.preventDefault();const r=await TV.join(ff,'Footer',ff.querySelector('.fam-m'));if(!r)return;ff.hidden=true;const d=box.querySelector('.fam-done');if(r.again)d.querySelector('p:last-child').innerHTML='<b>You are already in the family.</b> Thank you for staying with us.';else if(!r.welcome)d.querySelector('p:last-child').innerHTML='<b>You are in.</b> Thank you for joining the TEMVÉRA family.';d.hidden=false;box.classList.add('ok');};}}

/* footer: the name draws itself in */
const bigw=$('#bigw');
if(bigw){if(reduce)bigw.classList.add('in');else new IntersectionObserver((es,o)=>es.forEach(e=>{if(e.isIntersecting){bigw.classList.add('in');o.disconnect();}}),{threshold:.3}).observe(bigw.parentElement);}
})();
/* smooth re-ordering for filters (shop, journal) */
window.TV.flip=(els,mutate)=>{if(window.TV.reduce){mutate();return;}const first=new Map();els.forEach(e=>{if(e.offsetParent)first.set(e,e.getBoundingClientRect());});mutate();
  els.forEach(e=>{if(!e.offsetParent)return;const l=e.getBoundingClientRect(),f=first.get(e);
    if(f){const dx=f.left-l.left,dy=f.top-l.top;if(Math.abs(dx)>1||Math.abs(dy)>1)e.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:650,easing:'cubic-bezier(.2,.8,.2,1)'});}
    else e.animate([{opacity:0,transform:'scale(.92) translateY(24px)'},{opacity:1,transform:'none'}],{duration:650,delay:90,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'});});};
(()=>{const b=document.getElementById('bar');if(!b)return;const s=()=>document.documentElement.style.setProperty('--bh',b.offsetHeight+'px');s();addEventListener('resize',s);})();

/* reading line on inner pages */
(()=>{if(document.body.dataset.page==='home'||window.TV.reduce)return;const l=document.createElement('div');l.className='readline';l.setAttribute('aria-hidden','true');document.body.appendChild(l);
  const f=()=>{const h=document.documentElement.scrollHeight-innerHeight;l.style.transform=`scaleX(${h>0?(scrollY/h).toFixed(4):0})`;};addEventListener('scroll',f,{passive:true});f();})();

/* Ask TEMVÉRA: a small concierge that searches the shelves */
(()=>{const $=s=>document.querySelector(s),TV=window.TV,P=window.TV_PRODUCTS||[],N=window.TV_NAIRA;
document.body.insertAdjacentHTML('beforeend',`<button class="ask" id="ask" aria-controls="askp" aria-expanded="false"><span class="tag">Ask us anything</span><span class="orb"><img src="img/icon.webp" alt=""></span><span class="sr">Ask TEMVÉRA. You can drag this button to move it.</span></button>
<section class="askp" id="askp" role="dialog" aria-label="Ask TEMVÉRA" aria-hidden="true"><div class="ap-h"><img src="img/icon.webp" alt=""><b>Ask TEMVÉRA</b><button id="apX">Close</button></div><div class="ap-log" id="apLog" aria-live="polite"></div>
<div class="ap-sug" id="apSug"><button>A gift under ₦20,000</button><button>Something for a wedding</button><button>What is new?</button><button>Delivery and returns</button><button>Talk to a person</button></div>
<form class="ap-f" id="apF"><label class="sr" for="apQ">Your question</label><input id="apQ" placeholder="Ask about a piece, a gift, delivery…" autocomplete="off"><button aria-label="Send"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 10h13M11 5l5 5-5 5"/></svg></button></form></section>`);
const ask=$('#ask'),pan=$('#askp'),log=$('#apLog');let started=false;
try{if(sessionStorage.getItem('tv_ask'))ask.classList.add('tuck');else setTimeout(()=>{ask.classList.add('tuck');try{sessionStorage.setItem('tv_ask','1')}catch(e){}},5000);}catch(e){}
const say=(t,who='us',html)=>{const m=document.createElement('div');m.className='msg '+who;if(html)m.innerHTML=t;else m.textContent=t;log.appendChild(m);log.scrollTop=log.scrollHeight;return m;};
const cards=list=>{const d=document.createElement('div');d.className='ap-cards';d.innerHTML=list.slice(0,3).map(p=>`<a href="shop.html#p-${p.id}"><img src="img/${p.id}-s.jpg" alt=""><b>${p.name}</b><span>${N(p.price)}</span></a>`).join('');log.appendChild(d);log.scrollTop=log.scrollHeight;};
const open=on=>{pan.classList.toggle('on',on);pan.setAttribute('aria-hidden',String(!on));ask.setAttribute('aria-expanded',String(on));ask.classList.add('tuck');
  if(on&&!started){started=true;const h=new Date().getHours();say(`${h<12?'Good morning':h<17?'Good afternoon':'Good evening'}. I can help you find a piece, a gift or a quick answer. What are you looking for?`);}
  if(on)setTimeout(()=>$('#apQ').focus(),300);};
/* drag it anywhere; it settles on the nearest side and stays there next time */
const POS='tv_askpos';let pos=null;try{pos=JSON.parse(localStorage.getItem(POS))}catch(e){}
const place=()=>{if(!pos)return;const w=ask.offsetWidth,h=ask.offsetHeight,y=Math.max(70,Math.min(innerHeight-h-12,pos.y*innerHeight));
  ask.style.top=y+'px';ask.style.bottom='auto';ask.style.left=(pos.side==='l'?14:innerWidth-w-14)+'px';ask.style.right='auto';ask.classList.toggle('left',pos.side==='l');
  if(innerWidth<=560){pan.style.left=pan.style.right=pan.style.bottom=pan.style.transformOrigin='';return;}
  pan.style.left=pos.side==='l'?'14px':'';pan.style.right=pos.side==='l'?'auto':'';pan.style.top='';pan.style.bottom=Math.min(innerHeight-120,Math.max(88,innerHeight-y+10))+'px';
  pan.style.transformOrigin=pos.side==='l'?'29px 100%':'';};
place();addEventListener('resize',place);
let dn=null;
ask.addEventListener('pointerdown',e=>{const r=ask.getBoundingClientRect();dn={x:e.clientX,y:e.clientY,ox:e.clientX-r.left,oy:e.clientY-r.top,moved:false};ask.setPointerCapture(e.pointerId);});
ask.addEventListener('pointermove',e=>{if(!dn)return;if(!dn.moved&&Math.hypot(e.clientX-dn.x,e.clientY-dn.y)<8)return;
  if(!dn.moved){dn.moved=true;ask.classList.add('drag','tuck');ask.classList.remove('snap');}
  ask.style.left=(e.clientX-dn.ox)+'px';ask.style.top=(e.clientY-dn.oy)+'px';ask.style.right='auto';ask.style.bottom='auto';});
const up=e=>{if(!dn)return;const d=dn;dn=null;ask.classList.remove('drag');
  if(!d.moved){open(!pan.classList.contains('on'));return;}
  const r=ask.getBoundingClientRect();pos={side:(r.left+r.width/2)<innerWidth/2?'l':'r',y:r.top/innerHeight};
  try{localStorage.setItem(POS,JSON.stringify(pos))}catch(_){}
  ask.classList.add('snap');place();setTimeout(()=>ask.classList.remove('snap'),500);};
ask.addEventListener('pointerup',up);ask.addEventListener('pointercancel',()=>{dn=null;ask.classList.remove('drag');});
ask.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(!pan.classList.contains('on'));}});$('#apX').onclick=()=>{open(false);ask.focus();};
addEventListener('keydown',e=>{if(e.key==='Escape'&&pan.classList.contains('on'))open(false);});
const ROOMW={fragrance:/perfume|fragrance|scent|smell|spray/,wear:/wear|cloth|dress|jacket|cardigan|outfit|top/,jewellery:/jewel|earring|necklace|gold|hoop|pendant|chain|cowrie|ring/,'bags-shoes':/bag|tote|satchel|shoe|sandal|heel/,skin:/skin|cream|lotion|hand|body|harmattan|dry/,living:/home|house|candle|mirror|board|tray|living|flat/};
const answer=q=>{const t=q.toLowerCase();
  if(/deliver|shipping|ship|arrive/.test(t))return say('We deliver anywhere in Nigeria. You will see the cost and the expected date at checkout, before you pay. Most orders arrive within 1 to 5 working days.');
  if(/return|refund|exchange/.test(t))return say('If a piece is unused and still in its packaging, tell us within 7 days of delivery and we will sort it out with you.');
  if(/pay|card|transfer|ussd/.test(t))return say('You can pay by card, bank transfer or USSD at checkout.');
  if(/wrap/.test(t))return say('Yes, choose gift wrapping at checkout and add your message. We write the note by hand.');
  if(/person|human|whatsapp|call|talk|someone/.test(t))return say('Of course. <a class="lnk" href="https://wa.me/2347057947137?text='+encodeURIComponent("Hello TEMVÉRA, I'm messaging from your website (temvera.shop). ")+'" target="_blank" rel="noopener">Chat on WhatsApp</a>, call <a class="lnk" href="tel:+2347057947137">+234 705 794 7137</a>, or email <a class="lnk" href="mailto:info@temvera.shop">info@temvera.shop</a>.','us',true);
  let list=P.slice(),why='';
  const m=t.match(/(?:under|below|less than|max|budget)\s*₦?\s*([\d,.]+)\s*(k)?/);let max=m?parseFloat(m[1].replace(/,/g,''))*(m[2]?1000:1):0;if(max&&max<1000)max*=1000;
  const room=Object.keys(ROOMW).find(r=>ROOMW[r].test(t));
  if(/wedding|owambe|party/.test(t)){list=['necklace','heels','spray','goldneck'].map(i=>window.TV_P[i]);why='For the party: something to catch the light, heels for the dance floor, and one spray before you leave.';}
  else if(/office|work|meeting/.test(t)){list=['satchel','fabric','cream2'].map(i=>window.TV_P[i]);why='For the working week:';}
  else if(/new|latest|just in/.test(t)){list=P.filter(p=>p.isNew);why='New on the shelf:';}
  else if(/gift|present|her|him|mum|mother|aunty|wife|sister|friend/.test(t)&&!room){list=P.filter(p=>['candle','rings','goldneck','spray','cream1','tray'].includes(p.id));why='Gifts people actually use:';}
  if(room){list=list.filter(p=>p.room===room);why=why||`From ${window.TV_ROOM[room]}:`;}
  if(max){list=list.filter(p=>p.price<=max);why=(why?why.replace(/:$/,''):'Pieces')+` under ${N(max)}:`;}
  if(!why){const w=t.split(/\W+/).filter(x=>x.length>2);list=P.filter(p=>w.some(x=>(p.name+' '+p.line).toLowerCase().includes(x)));why=list.length?'This might be what you mean:':'';}
  if(!list.length)return say('I could not find that on the shelves yet. A person can help: <a class="lnk" href="talk.html">talk to us</a>.','us',true);
  list.sort((a,b)=>a.price-b.price);say(why);cards(list);
  if(list.length>3)say(`<a class="lnk" href="shop.html${room?'#'+room:''}">See all ${list.length}</a>`,'us',true);};
const send=q=>{q=q.trim();if(!q)return;say(q,'me');const ty=say('<i></i><i></i><i></i>','us typing',true);setTimeout(()=>{ty.remove();answer(q);},TV.reduce?0:700);};
$('#apF').addEventListener('submit',e=>{e.preventDefault();send($('#apQ').value);$('#apQ').value='';});
$('#apSug').addEventListener('click',e=>{const b=e.target.closest('button');if(b)send(b.textContent);});
/* step aside when something else is open, and on the homepage until you leave the ring */
const home=document.body.dataset.page==='home',stage=document.getElementById('stage');
const upd=()=>{const busy=document.body.classList.contains('lock')&&!pan.classList.contains('on');ask.classList.toggle('away',busy||(home&&stage&&scrollY<stage.offsetHeight*.55&&!pan.classList.contains('on')));};
new MutationObserver(upd).observe(document.body,{attributes:true,attributeFilter:['class']});addEventListener('scroll',upd,{passive:true});upd();})();

/* ---- Launch film: on 9 January the premiere plays first, with no skipping.
   For three months after, the home page offers it as a choice. ---- */
(()=>{const S=window.TV_SETTINGS||{},p=location.pathname;
 if(!/(^\/$|\/index\.html$|\/home\.html$|^\/home$|\/shoppreview\/?$)/.test(p))return;
 const T=(()=>{const q=new URLSearchParams(location.search).get('tvnow');return q?Date.parse(q):Date.now();})();
 const pre=/^\/shoppreview/.test(p)?'/shoppreview/':'/',film=pre+'premiere.html',seen=(()=>{try{return localStorage.getItem('tv_premiere_seen')}catch(e){return '1'}})();
 const on=Date.parse(S.launchAt),dayEnd=Date.parse(S.premiereDayEnd),btnEnd=Date.parse(S.filmButtonUntil);
 if(T>=on&&T<dayEnd&&!seen){location.replace(film+'?live=1');return;}
 if(T>=on&&T<btnEnd){let gone=false;try{gone=sessionStorage.getItem('tv_film_x')==='1'}catch(e){}
  if(gone)return;
  document.body.insertAdjacentHTML('beforeend',`<div class="film-pill" id="filmPill"><a href="${film}"><span class="dot" aria-hidden="true">&#9654;</span> Watch the launch film</a><button type="button" aria-label="Hide">&times;</button></div>`);
  document.querySelector('#filmPill button').onclick=()=>{document.getElementById('filmPill').remove();try{sessionStorage.setItem('tv_film_x','1')}catch(e){}};}
})();

/* ==== Motion layer, shared by every page ====
   page transitions, scroll progress, cursor, magnetic buttons, hero collages, tickers and card motion.
   Everything here is skipped for people who ask their device for reduced motion. */
(()=>{
 const RM=matchMedia('(prefers-reduced-motion: reduce)').matches,FINE=matchMedia('(pointer:fine)').matches;
 const p=location.pathname,isHome=!!document.getElementById('stage');
 const page=/shop(\.html)?$/.test(p)?'shop':/journal(\.html)?$/.test(p)?'journal':/talk(\.html)?$/.test(p)?'talk':/story(\.html)?$/.test(p)?'story':isHome?'home':'other';
 const H=document.documentElement;H.classList.add('mo','pg-'+page);
 const mk=(tag,cls,html)=>{const e=document.createElement(tag);e.className=cls;if(html)e.innerHTML=html;return e;};

 /* scroll progress line */
 const pb=mk('div','mo-prog');document.body.appendChild(pb);
 const prog=()=>{const h=H.scrollHeight-innerHeight;pb.style.transform=`scaleX(${h>0?Math.min(1,scrollY/h):0})`;};
 addEventListener('scroll',prog,{passive:true});addEventListener('resize',prog);prog();
 if(RM)return;

 /* page transitions: a gold curtain closes before leaving and opens on arrival */
 const cur=mk('div','mo-cur','<span class="mo-cur-w">TEMVÉRA</span>');document.body.appendChild(cur);
 let came=false;try{came=sessionStorage.getItem('tv_pt')==='1';sessionStorage.removeItem('tv_pt');}catch(e){}
 if(came){cur.classList.add('in');requestAnimationFrame(()=>requestAnimationFrame(()=>cur.classList.add('leave')));}
 addEventListener('pageshow',e=>{if(e.persisted)cur.className='mo-cur';});
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]');if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target||a.hasAttribute('download'))return;
  let u;try{u=new URL(a.href,location.href);}catch(_){return;}
  if(u.origin!==location.origin||(u.pathname===location.pathname&&u.search===location.search))return;
  if(/\.[a-z0-9]+$/i.test(u.pathname)&&!/\.html$/i.test(u.pathname))return;
  e.preventDefault();try{sessionStorage.setItem('tv_pt','1');}catch(_){}
  cur.className='mo-cur go';setTimeout(()=>location.href=u.href,540);
 });

 /* one animation loop for the cursor and the collages */
 const jobs=new Set();let raf=0;const loop=()=>{raf=0;jobs.forEach(f=>f());if(jobs.size)raf=requestAnimationFrame(loop);};
 const run=f=>{jobs.add(f);if(!raf)raf=requestAnimationFrame(loop);};
 let mx=innerWidth/2,my=innerHeight/2;addEventListener('pointermove',e=>{mx=e.clientX;my=e.clientY;},{passive:true});

 /* cursor ring (mouse and trackpad only; the normal cursor stays) */
 if(FINE){
  const ring=mk('div','mo-ring','<span></span>');document.body.appendChild(ring);let rx=mx,ry=my,shown=false;
  run(()=>{rx+=(mx-rx)*.2;ry+=(my-ry)*.2;ring.style.transform=`translate3d(${rx}px,${ry}px,0)`;});
  document.addEventListener('pointerover',e=>{if(!shown){shown=true;ring.classList.add('on');}
   const v=e.target.closest('.pd .im,.ji,.jc a,.fr'),l=e.target.closest('a,button,select,input,label,[role=button]');
   ring.classList.toggle('view',!!v);ring.classList.toggle('hov',!v&&!!l);
   ring.firstChild.textContent=v?(v.closest('.jc')||v.classList.contains('ji')?'Read':'View'):'';});
  document.addEventListener('pointerleave',()=>ring.classList.remove('on'));document.addEventListener('pointerenter',()=>ring.classList.add('on'));
  /* buttons lean toward the pointer */
  document.addEventListener('pointermove',e=>{const b=e.target.closest('.btn,.add,.way,.views button,.tab');document.querySelectorAll('.mo-mag').forEach(x=>{if(x!==b){x.style.translate='';x.classList.remove('mo-mag');}});
   if(!b)return;const r=b.getBoundingClientRect(),k=b.classList.contains('tab')?.12:.22;b.classList.add('mo-mag');b.style.translate=`${((e.clientX-r.left)/r.width-.5)*r.width*k}px ${((e.clientY-r.top)/r.height-.5)*r.height*k}px`;},{passive:true});
 }

 /* hero collage: pieces float in the empty side of the page hero and move with the mouse and the scroll */
 const hero=document.querySelector('.phero');
 const collage=srcs=>{if(!hero||!srcs.length)return;const c=mk('div','mo-col');c.setAttribute('aria-hidden','true');
  c.innerHTML=srcs.slice(0,5).map((s,i)=>`<figure class="c c${i+1}"><span><img src="${s}" alt="" loading="eager"></span></figure>`).join('');
  hero.classList.add('mo-hero','mo-hcol');hero.appendChild(c);requestAnimationFrame(()=>requestAnimationFrame(()=>c.classList.add('on')));
  const figs=[...c.children],D=[18,30,12,24,36];let px=0,py=0;
  run(()=>{const r=hero.getBoundingClientRect();if(r.bottom<0)return;const tx=FINE?(mx/innerWidth-.5):0,ty=FINE?(my/innerHeight-.5):0;px+=(tx-px)*.06;py+=(ty-py)*.06;
   figs.forEach((f,i)=>{f.style.translate=`${(-px*D[i]).toFixed(1)}px ${(-py*D[i]+Math.min(0,r.top-0)*(.08+i*.05)).toFixed(1)}px`;});});};

 /* ticker of rooms or topics under the hero */
 const ticker=words=>{if(!hero)return;const t=words.map(w=>`<span>${w}</span><i>&#10022;</i>`).join('');const m=mk('div','mo-mq',`<div class="mo-mq-in">${t}${t}${t}${t}</div>`);m.setAttribute('aria-hidden','true');hero.after(m);};

 /* cards: tilt, light sweep, and a wave as each row reveals */
 const cards=sel=>{const list=[...document.querySelectorAll(sel)];
  list.forEach((c,i)=>{const im=c.querySelector('.im,.ji');if(im){im.style.transitionDelay=((i%4)*90)+'ms';setTimeout(()=>{im.style.transitionDelay='';},2600+(i%4)*90);}
   if(!FINE)return;c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;c.style.transform=`perspective(900px) rotateX(${(-y*5).toFixed(2)}deg) rotateY(${(x*6).toFixed(2)}deg) translateY(-4px)`;c.style.setProperty('--gx',((x+.5)*100).toFixed(1)+'%');});
   c.addEventListener('pointerleave',()=>{c.style.transform='';});});};

 if(page==='shop'){
  const P=(window.TV_PRODUCTS||[]).filter(x=>x.stock!==0);const pick=P.filter(x=>x.isNew).concat(P.filter(x=>!x.isNew));
  collage(pick.slice(0,5).map(x=>window.TV_IMG?TV_IMG(x,x.photos?1:0):'img/'+x.id+'-s.jpg'));
  ticker((window.TV_ROOMS||[]).map(r=>r[1]));
  const grid=document.getElementById('grid');
  if(grid){cards('#grid .pd');
   /* filtering, sorting and searching: cards glide to their new places, new ones rise in */
   let first=null;const vis=c=>!c.hidden&&c.offsetParent!==null;
   const snap=()=>{first=new Map([...grid.children].filter(vis).map(c=>[c,c.getBoundingClientRect()]));};
   const play=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!first)return;const f0=first;first=null;let k=0;
    [...grid.children].forEach(c=>{if(!vis(c))return;const r=c.getBoundingClientRect(),f=f0.get(c);
     if(f){const dx=f.left-r.left,dy=f.top-r.top;if(Math.abs(dx)+Math.abs(dy)>1)c.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:650,easing:'cubic-bezier(.2,.8,.2,1)'});}
     else if(r.top<innerHeight)c.animate([{opacity:0,transform:'translateY(28px) scale(.96)'},{opacity:1,transform:'none'}],{duration:600,delay:(k++)*45,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'});});}));
   ['#tabs','#vGrid','#vClose'].forEach(s=>{const el=document.querySelector(s);if(el){el.addEventListener('pointerdown',snap,true);el.addEventListener('keydown',snap,true);el.addEventListener('click',play);}});
   const so=document.getElementById('sort');if(so){so.addEventListener('pointerdown',snap,true);so.addEventListener('keydown',snap,true);so.addEventListener('change',()=>{if(!first)snap();play();});}
   const q=document.getElementById('q');if(q){q.addEventListener('beforeinput',snap);q.addEventListener('input',play);}
  }
 }
 if(page==='journal'){
  collage([...document.querySelectorAll('.ji img')].map(i=>i.getAttribute('src')).filter(Boolean).slice(0,5));
  ticker(['Scent','Style','Gifting','Skin','The home']);cards('.jc');
 }
 if(page==='talk'&&hero){
  /* a conversation plays itself out, like a real WhatsApp chat */
  const box=mk('div','mo-chat');box.setAttribute('aria-hidden','true');hero.classList.add('mo-hero');hero.appendChild(box);
  const M=[['t','Hi! Is the gold cuff available in size M?'],['u','Yes, it is. Would you like it gift wrapped?'],['t','Please, with a note for my sister.'],['u','Of course. We write every note by hand.'],['t','Perfect, thank you!']];
  let i=0;const step=()=>{if(i>=M.length){box.classList.add('fade');setTimeout(()=>{box.innerHTML='';box.classList.remove('fade');i=0;step();},1200);return;}
   const [w,txt]=M[i++],typ=mk('div','b '+w+' typing','<i></i><i></i><i></i>');box.appendChild(typ);
   setTimeout(()=>{typ.classList.remove('typing');typ.textContent=txt;typ.insertAdjacentHTML('beforeend','<small>'+(w==='u'?'TEMVÉRA':'You')+'</small>');setTimeout(step,1500);},900+txt.length*14);};
  setTimeout(step,700);
  document.querySelectorAll('.way').forEach(w=>w.classList.add('mo-lift'));
 }
 if(page==='story')document.querySelectorAll('.tests .tgrid > *').forEach(c=>c.classList.add('mo-lift'));
})();

/* ==== Popups and the announcement bar, managed in the admin (Popups) ==== */
(()=>{const S=window.TV_SETTINGS||{},list=(S.popups||[]).filter(p=>p.on);if(!list.length)return;
 const T=Date.now(),path=location.pathname,page=/shop(\.html)?$/.test(path)?'shop':/journal/.test(path)?'journal':/talk/.test(path)?'talk':/story/.test(path)?'story':document.getElementById('stage')?'home':'other';
 const esc=t=>String(t||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
 const store=(()=>{try{return localStorage}catch(e){return null}})();
 const due=p=>{if(!store)return true;const k='tv_pop_'+p.id,v=+store.getItem(k)||0;if(p.freq==='once')return !v;if(p.freq==='daily')return T-v>864e5;if(p.freq==='session'){try{return !sessionStorage.getItem(k)}catch(e){return true}}return true;};
 const mark=p=>{try{store&&store.setItem('tv_pop_'+p.id,String(Date.now()));sessionStorage.setItem('tv_pop_'+p.id,'1');}catch(e){}};
 const joined=(()=>{try{return !!localStorage.getItem('tv_joined')}catch(e){return false}})();
 const live=list.filter(p=>!(p.type==='signup'&&joined)&&T>=Date.parse(p.from)&&T<Date.parse(p.until)&&(!p.pages||!p.pages.length||p.pages.includes('all')||p.pages.includes(page))&&due(p));
 if(!live.length)return;
 const btn=p=>p.btn?`<a class="pp-btn" href="${esc(p.link||'shop.html')}">${esc(p.btn)}</a>`:'';
 const codeChip=p=>p.code?`<button type="button" class="pp-code" data-code="${esc(p.code)}" aria-label="Copy code ${esc(p.code)}"><span>${esc(p.code)}</span><small>Tap to copy</small></button>`:'';
 const wire=(el,p)=>{el.querySelectorAll('.pp-code').forEach(b=>b.onclick=()=>{try{navigator.clipboard.writeText(b.dataset.code);}catch(e){}b.querySelector('small').textContent='Copied';});};
 /* top announcement bar, with an optional countdown */
 const bar=live.find(p=>p.type==='bar');
 if(bar){const el=document.createElement('div');el.className='pp-bar t-'+(bar.theme||'gold');el.setAttribute('role','region');el.setAttribute('aria-label','Announcement');
  el.innerHTML=`<div class="pp-bar-in"><span class="pp-bar-t">${esc(bar.title)}${bar.text?` <span class="pp-bar-s">${esc(bar.text)}</span>`:''}</span>${bar.countTo?'<span class="pp-cd" aria-live="off"></span>':''}${bar.code?`<b class="pp-bar-code">${esc(bar.code)}</b>`:''}${bar.btn?`<a href="${esc(bar.link||'shop.html')}">${esc(bar.btn)} &rsaquo;</a>`:''}</div><button type="button" class="pp-x" aria-label="Close announcement">&times;</button>`;
  document.body.prepend(el);document.documentElement.classList.add('has-ppbar');
  const h=()=>document.documentElement.style.setProperty('--ppbar',el.offsetHeight+'px');h();addEventListener('resize',h);
  requestAnimationFrame(()=>el.classList.add('on'));
  if(bar.countTo){const cd=el.querySelector('.pp-cd'),end=Date.parse(bar.countTo),tick=()=>{let s=Math.max(0,Math.floor((end-Date.now())/1000));const d=Math.floor(s/86400);s%=86400;const hh=Math.floor(s/3600);s%=3600;const mm=Math.floor(s/60);s%=60;cd.textContent=(d?d+'d ':'')+String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0')+':'+String(s).padStart(2,'0');};tick();setInterval(tick,1000);}
  el.querySelector('.pp-x').onclick=()=>{mark(bar);el.classList.remove('on');setTimeout(()=>{el.remove();document.documentElement.classList.remove('has-ppbar');document.documentElement.style.removeProperty('--ppbar');},400);};
 }
 /* centre popup or sign-up (one at a time), and a corner card */
 const modal=live.find(p=>p.type==='center'||(p.type==='signup'&&p.trigger!=='exit')),leave=live.find(p=>p.type==='signup'&&p.trigger==='exit'),corner=live.find(p=>p.type==='corner');
 const openModal=p=>{const w=document.createElement('div');w.className='pp-wrap t-'+(p.theme||'dark');w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.setAttribute('aria-label',p.title||'Announcement');
  w.innerHTML=`<div class="pp-back"></div><div class="pp-card${p.img?' has-img':''}">${p.img?`<div class="pp-img"><img src="${esc(p.img)}" alt=""></div>`:''}<div class="pp-body"><button type="button" class="pp-x" aria-label="Close">&times;</button>${p.kicker?`<p class="pp-k">${esc(p.kicker)}</p>`:''}<h2>${esc(p.title)}</h2>${p.text?`<p class="pp-t">${esc(p.text)}</p>`:''}
   ${p.type==='signup'?`<form class="pp-form" novalidate>${p.ask==='phone'?'<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="Your WhatsApp number" required aria-label="Your WhatsApp number">':`<input name="email" type="email" inputmode="email" autocomplete="email" placeholder="Your email" required aria-label="Your email">${p.ask==='email'?'':'<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="WhatsApp number (optional)" aria-label="WhatsApp number, optional">'}`}<input name="website" class="pp-hp" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="pp-btn" type="submit">${esc(p.btn||'Sign up')}</button><p class="pp-msg" role="status"></p></form><div class="pp-done" hidden><p class="pp-t">${esc(p.thanks||'You are on the list. Thank you.')}</p>${codeChip(p)}</div>`:`${codeChip(p)}${btn(p)}`}</div></div>`;
  document.body.appendChild(w);document.documentElement.classList.add('pp-lock');requestAnimationFrame(()=>requestAnimationFrame(()=>w.classList.add('on')));
  const prev=document.activeElement,close=()=>{mark(p);w.classList.remove('on');document.documentElement.classList.remove('pp-lock');setTimeout(()=>w.remove(),450);removeEventListener('keydown',key);prev&&prev.focus&&prev.focus();};
  const key=e=>{if(e.key==='Escape')close();};addEventListener('keydown',key);
  w.querySelector('.pp-x').onclick=close;w.querySelector('.pp-back').onclick=close;w.querySelectorAll('.pp-btn[href]').forEach(a=>a.addEventListener('click',()=>mark(p)));
  wire(w,p);setTimeout(()=>w.querySelector('.pp-x').focus(),60);
  const f=w.querySelector('.pp-form');if(f)f.onsubmit=async e=>{e.preventDefault();const m=f.querySelector('.pp-msg');
   const r=await TV.join(f,p.title||p.id,m);if(!r)return;
   mark(p);f.hidden=true;const dn=w.querySelector('.pp-done');if(r.again)dn.querySelector('.pp-t').textContent='You are already in the family. Thank you for staying with us.';else if(r.welcome)dn.querySelector('.pp-t').insertAdjacentHTML('beforeend',' A welcome email from us is on its way.');dn.hidden=false;};
 };
 if(modal)setTimeout(()=>{if(!document.querySelector('.pp-wrap'))openModal(modal);},Math.max(0,+modal.delay||4)*1000);
 /* "before you go": armed once they have scrolled and browsed for a few seconds, shown when they head for the exit */
 if(leave&&leave!==modal){let armed=false,done=false,lastY=scrollY,lastT=performance.now(),maxY=scrollY;
  const wait=Math.max(3,+leave.delay||8)*1000,arm=()=>{removeEventListener('scroll',first);setTimeout(()=>{armed=true;},wait);},first=()=>arm();
  addEventListener('scroll',first,{passive:true,once:true});setTimeout(()=>{if(!armed&&document.documentElement.scrollHeight<=innerHeight+40)armed=true;},wait);
  const busy=()=>document.querySelector('.pp-wrap,dialog[open],[aria-modal="true"],.open[role="dialog"]')||/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||'')||document.fullscreenElement;
  const go=()=>{if(!armed||done||busy())return;done=true;openModal(leave);};
  document.addEventListener('mouseout',e=>{if(!e.relatedTarget&&e.clientY<=8)go();});
  addEventListener('scroll',()=>{const y=scrollY,t=performance.now();maxY=Math.max(maxY,y);if(lastY-y>140&&t-lastT<320&&maxY>innerHeight*.8)go();if(t-lastT>120){lastY=y;lastT=t;}},{passive:true});}
 if(corner)setTimeout(()=>{const c=document.createElement('div');c.className='pp-corner t-'+(corner.theme||'light');c.setAttribute('role','complementary');c.setAttribute('aria-label',corner.title||'Announcement');
  c.innerHTML=`${corner.img?`<img src="${esc(corner.img)}" alt="">`:''}<div><button type="button" class="pp-x" aria-label="Close">&times;</button><b>${esc(corner.title)}</b>${corner.text?`<p>${esc(corner.text)}</p>`:''}${codeChip(corner)}${btn(corner)}</div>`;
  if(document.getElementById('filmPill'))c.classList.add('lift');document.body.appendChild(c);requestAnimationFrame(()=>requestAnimationFrame(()=>c.classList.add('on')));wire(c,corner);
  c.querySelector('.pp-x').onclick=()=>{mark(corner);c.classList.remove('on');setTimeout(()=>c.remove(),450);};c.querySelectorAll('.pp-btn').forEach(a=>a.addEventListener('click',()=>mark(corner)));},Math.max(0,+corner.delay||8)*1000);
})();
