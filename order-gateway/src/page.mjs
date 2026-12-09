// Public ordering page. One static HTML document; all text escaped via textContent.
export const PAGE = `<!doctype html>
<html lang="en" dir="ltr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Order online</title>
<style>
:root{--g:#0f766e;--bg:#f8fafc;--tx:#0f172a;--mu:#64748b}
*{box-sizing:border-box}body{margin:0;font:16px system-ui,-apple-system,Segoe UI,Tahoma,sans-serif;background:var(--bg);color:var(--tx)}
header{background:var(--g);color:#fff;padding:14px 16px;display:flex;justify-content:space-between;align-items:center}
header h1{font-size:18px;margin:0}button,input,textarea,select{font:inherit}
.lang{background:#fff2;border:1px solid #fff6;color:#fff;border-radius:8px;padding:6px 10px;cursor:pointer}
main{max-width:720px;margin:0 auto;padding:12px 16px 120px}
h2{font-size:15px;color:var(--mu);margin:20px 0 8px;text-transform:uppercase;letter-spacing:.04em}
.item{display:flex;justify-content:space-between;align-items:center;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px;margin-bottom:8px;gap:10px}
.item.off{opacity:.5}.price{color:var(--mu);font-size:14px}
.qty{display:flex;align-items:center;gap:8px}.qty button{width:34px;height:34px;border-radius:50%;border:1px solid var(--g);background:#fff;color:var(--g);font-size:18px;cursor:pointer}
.bar{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid #e2e8f0;padding:10px 16px}
.bar button{width:100%;max-width:720px;display:block;margin:0 auto;background:var(--g);color:#fff;border:0;border-radius:12px;padding:14px;font-weight:600;cursor:pointer}
.bar button:disabled{background:#94a3b8}
form{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px;display:none}
label{display:block;margin:10px 0 4px;font-size:14px;color:var(--mu)}
input,textarea,select{width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;background:#fff}
.msg{padding:12px;border-radius:10px;margin:10px 0}.err{background:#fee2e2;color:#7f1d1d}.ok{background:#dcfce7;color:#14532d}
.note{color:var(--mu);font-size:13px;margin-top:8px}footer{text-align:center;color:var(--mu);font-size:12px;padding:20px}
</style></head><body>
<header><h1 id="title">Order online</h1><button class="lang" id="lang">العربية</button></header>
<main><div id="status"></div><div id="menu"></div>
<h2 id="h-your">Your details</h2>
<form id="form"></form></main>
<div class="bar"><button id="go" disabled>Review order</button></div>
<footer>Powered by GULF POS</footer>
<script>
(function(){
var STORE=location.pathname.split('/').filter(Boolean)[1]||'';
var API=location.origin+'/v1/shop/'+encodeURIComponent(STORE);
var T={en:{title:'Order online',review:'Review order',place:'Place order',name:'Your name',phone:'Phone number',addr:'Delivery address',note:'Note (optional)',mode:'Order type',pickup:'Pickup',delivery:'Delivery',cash:'Payment: cash on delivery or pickup. No online payment.',empty:'Add items to continue.',subtotal:'Subtotal',tax:'Tax',total:'Total',your:'Your details',closed:'Online ordering is closed right now.',done:'Order received. Your reference is',keep:'Keep this reference. The restaurant will confirm by phone if needed.',add:'Add',na:'Unavailable',fee:'Delivery fee',bad:'Something went wrong. Please try again.'},
ar:{title:'اطلب أونلاين',review:'مراجعة الطلب',place:'تأكيد الطلب',name:'الاسم',phone:'رقم الهاتف',addr:'عنوان التوصيل',note:'ملاحظة (اختياري)',mode:'نوع الطلب',pickup:'استلام من المطعم',delivery:'توصيل',cash:'الدفع: نقداً عند الاستلام أو التوصيل. لا يوجد دفع إلكتروني.',empty:'أضف أصنافاً للمتابعة.',subtotal:'المجموع الفرعي',tax:'الضريبة',total:'الإجمالي',your:'بياناتك',closed:'الطلب أونلاين متوقف حالياً.',done:'تم استلام طلبك. رقم الطلب',keep:'احتفظ برقم الطلب. سيتصل بك المطعم عند الحاجة.',add:'إضافة',na:'غير متوفر',fee:'رسوم التوصيل',bad:'حدث خطأ، حاول مرة أخرى.'}};
var lang=(navigator.language||'').indexOf('ar')===0?'ar':'en',menu=null,cart={},stage=0;
var $=function(i){return document.getElementById(i)};
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function nm(o){return lang==='ar'?(o.name_ar||o.name_en||''):(o.name_en||o.name_ar||'')}
function money(n){return (n/1000).toFixed(3)+' KWD'}
function lines(){var out=[];(menu.categories||[]).forEach(function(c){(c.items||[]).forEach(function(i){if(cart[i.id])out.push({it:i,q:cart[i.id]})})});return out}
function sub(){return lines().reduce(function(a,l){return a+Math.round(l.it.price*1000)*l.q},0)}
function taxFils(s){var r=Number(menu&&menu.tax_rate);return r>0&&r<=30?Math.round(s*r/100):0}
function feeFils(){var d=(menu&&menu.delivery)||{};var m=$('mode');return m&&m.value==='delivery'&&d.enabled?Math.round(Number(d.fee||0)*1000):0}
function grand(){var s=sub();return s+taxFils(s)+feeFils()}
function uptot(){var t=$('tot');if(!t)return;var s=sub(),x=taxFils(s),f2=feeFils();t.textContent='';
 t.appendChild(el('div','',T[lang].subtotal+': '+money(s)));
 if(x>0)t.appendChild(el('div','',T[lang].tax+': '+money(x)));
 if(f2>0)t.appendChild(el('div','',T[lang].fee+': '+money(f2)));
 t.appendChild(el('div','',T[lang].total+': '+money(s+x+f2)))}
function msg(k,cls){var s=$('status');s.textContent='';if(k){var d=el('div','msg '+cls,T[lang][k]||k);s.appendChild(d)}}
function render(){
 document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
 $('lang').textContent=lang==='ar'?'English':'العربية';$('title').textContent=(menu&&menu.restaurant)||T[lang].title;
 $('h-your').textContent=T[lang].your;$('h-your').style.display=stage?'block':'none';
 var m=$('menu');m.textContent='';if(!menu)return;
 if(menu.accepting_orders===false)msg('closed','err');
 (menu.categories||[]).forEach(function(c){m.appendChild(el('h2','',nm(c)));
  (c.items||[]).forEach(function(i){var off=i.available===false||menu.accepting_orders===false;var r=el('div','item'+(off?' off':''));
   var l=el('div');l.appendChild(el('div','',nm(i)));l.appendChild(el('div','price',money(Math.round(i.price*1000))));r.appendChild(l);
   var q=el('div','qty');if(off){q.appendChild(el('span','price',T[lang].na))}else{
    var mi=el('button','','-');mi.onclick=function(){cart[i.id]=Math.max(0,(cart[i.id]||0)-1);if(!cart[i.id])delete cart[i.id];render()};
    var pl=el('button','','+');pl.onclick=function(){cart[i.id]=Math.min(50,(cart[i.id]||0)+1);render()};
    q.appendChild(mi);q.appendChild(el('span','',String(cart[i.id]||0)));q.appendChild(pl)}
   r.appendChild(q);m.appendChild(r)})});
 var n=lines().length,go=$('go');go.disabled=!n||menu.accepting_orders===false;
 var f=$('form');f.style.display=stage?'block':'none';if(stage&&!f.dataset.built){build();f.dataset.built=1}
 go.textContent=n?(stage?T[lang].place:T[lang].review)+' · '+money(stage?grand():sub()):T[lang].empty;
 if(stage)uptot()
}
function field(id,label,tag,type){var w=el('div');w.appendChild(el('label','',label));var i=document.createElement(tag||'input');i.id=id;if(type)i.type=type;w.appendChild(i);return w}
function build(){var f=$('form');f.textContent='';
 var d=menu.delivery||{};var sel=document.createElement('select');sel.id='mode';
 var o1=el('option','',T[lang].pickup);o1.value='pickup';sel.appendChild(o1);
 if(d.enabled){var o2=el('option','',T[lang].delivery);o2.value='delivery';sel.appendChild(o2)}
 var w=el('div');w.appendChild(el('label','',T[lang].mode));w.appendChild(sel);f.appendChild(w);
 f.appendChild(field('nm',T[lang].name));f.appendChild(field('ph',T[lang].phone,'input','tel'));
 var a=field('ad',T[lang].addr,'textarea');a.id='adw';f.appendChild(a);f.appendChild(field('nt',T[lang].note,'textarea'));
 f.appendChild(el('div','note',T[lang].cash));
 var tot=el('div','note');tot.id='tot';f.appendChild(tot);
 var upd=function(){$('adw').style.display=sel.value==='delivery'?'block':'none';uptot()};sel.onchange=upd;upd()}
$('lang').onclick=function(){lang=lang==='ar'?'en':'ar';$('form').dataset.built='';render()};
$('go').onclick=function(){
 if(!stage){stage=1;render();$('form').scrollIntoView();return}
 var body={mode:$('mode').value,name:$('nm').value,phone:$('ph').value,address:$('ad').value,note:$('nt').value,items:lines().map(function(l){return{id:l.it.id,qty:l.q}})};
 $('go').disabled=true;
 fetch(API+'/orders',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})}).then(function(x){
  if(x.ok){cart={};stage=0;$('form').dataset.built='';$('status').textContent='';var d=el('div','msg ok',T[lang].done+' '+x.j.ref+'. '+(x.j.total!=null?T[lang].total+': '+Number(x.j.total).toFixed(3)+' KWD. ':'')+T[lang].keep);$('status').appendChild(d);render();window.scrollTo(0,0)}
  else{$('status').textContent='';$('status').appendChild(el('div','msg err',x.j.error||T[lang].bad));$('go').disabled=false;window.scrollTo(0,0)}
 }).catch(function(){msg('bad','err');$('go').disabled=false});
};
fetch(API+'/menu').then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){menu=j;render()}).catch(function(){msg('closed','err')});
})();
</script></body></html>`;
