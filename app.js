(function(){
'use strict';
var DB = window.DB, D = DB.d, IM = DB.i, N = D.length;
var $ = function(id){ return document.getElementById(id); };

function norm(s){
  return (s||'').toLowerCase()
    .replace(/[\u064B-\u0652\u0640\u0670]/g,'')
    .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
    .replace(/[^\u0600-\u06FF0-9a-z ]/g,' ')
    .replace(/\s+/g,' ').trim();
}
function key(s){
  return norm(s).replace(/[اويهء]/g,'').replace(/ /g,'');
}
function ingAr(ings){
  var out=[];
  for (var i=0;i<ings.length;i++){ out.push(IM[ings[i]] || ings[i]); }
  return out;
}
function baseName(en){
  return en.replace(/\s+\d+(?:\.\d+)?\s*(?:MG|GM|G|MCG|IU|ML|%)\b.*$/i,'')
           .replace(/\s+\d+\s*(?:F\.C\.?\s*)?(?:TABS?|TABLETS?|CAPS?|CAPSULES?|SACHETS?|SUPP|VIALS?|AMPS?)\b.*$/i,'')
           .replace(/\s*\((?:N\/A|CANCELLED)\)\s*$/i,'')
           .replace(/\s+/g,' ').trim();
}

/* ---- search index ---- */
var kAr = new Array(N), kEn = new Array(N), kIngA = new Array(N), kIngE = new Array(N);
for (var i=0;i<N;i++){
  var r = D[i], parts = r[2].split('+'), ks = [];
  for (var p=0;p<parts.length;p++) ks.push(key(IM[parts[p]] || parts[p]));
  kAr[i] = key(r[1] || r[0]);
  kEn[i] = norm(r[0]).toUpperCase();
  kIngA[i] = ks;
  kIngE[i] = r[2];
}

/* ---- alternative groups: same ingredient set + form + strength ---- */
var groups = Object.create(null), byIng = Object.create(null);
for (var j=0;j<N;j++){
  var d = D[j], ing = d[2];
  if (d[4]){ var gk = ing+'|'+d[3]+'|'+d[4]; (groups[gk] = groups[gk] || []).push(j); }
  (byIng[ing] = byIng[ing] || []).push(j);
}
function dedupe(list){
  var seen = Object.create(null), out = [];
  for (var i=0;i<list.length;i++){
    var b = baseName(D[list[i]][0]);
    if (seen[b]) continue;
    seen[b] = 1; out.push(list[i]);
  }
  return out;
}

/* ---- rendering ---- */
var CHIPS = ['باراسيتامول','بروفين','أوجمنتين','أوميبرازول','جلوكوفاج','زيرتك','فولتارين','أموكسيل','أنتينال','فلاجيل'];
$('total').textContent = N.toLocaleString('ar-EG');
$('upd').textContent = 'آخر تحديث: ' + DB.u;
$('upd2').textContent = DB.u;
var chipsEl = $('chips');
CHIPS.forEach(function(c){
  var b = document.createElement('button');
  b.className='chip'; b.type='button'; b.textContent=c;
  b.addEventListener('click', function(){ $('q').value=c; search(c); });
  chipsEl.appendChild(b);
});

var qEl = $('q'), resEl = $('results'), moreEl = $('more'), emptyEl = $('empty'), hintEl = $('hint');

function cardHtml(idx){
  var d = D[idx], ia = ingAr(d[2].split('+'));
  return '<li class="card" data-i="'+idx+'">'
    + '<div class="nm">'+(d[1] || d[0])+'</div>'
    + '<div class="en">'+d[0]+'</div>'
    + '<div class="row"><span class="tag ing">'+ia.join(' + ')+'</span>'
    + (d[3] && d[3] !== '—' ? '<span class="tag">'+d[3]+'</span>' : '')
    + (d[4] ? '<span class="tag">'+d[4]+'</span>' : '')
    + '</div></li>';
}

var lastResults = [];
function search(raw){
  var q = (raw||'').trim();
  $('clear').hidden = !q;
  if (!q){ resEl.innerHTML=''; moreEl.hidden=true; emptyEl.hidden=true; hintEl.hidden=false; return; }
  hintEl.hidden = true;
  var kq = key(q), eq = norm(q).toUpperCase(), nq = norm(q);
  var scored = [], ingMode = false;
  for (var i=0;i<N;i++){
    var s = 0;
    if (kAr[i] === kq) s = 120;
    else if (kAr[i].indexOf(kq) === 0) s = 100;
    else if (kEn[i].indexOf(eq) === 0) s = 96;
    else {
      var ks = kIngA[i], hit = 0, pre = 0;
      for (var p=0;p<ks.length;p++){
        if (ks[p] === kq){ hit = 1; break; }
        if (kq.length >= 4 && ks[p].indexOf(kq) === 0) pre = 1;
      }
      if (hit || kIngE[i] === eq) s = 90;
      else if (kAr[i].indexOf(kq) > -1) s = 85;
      else if (kEn[i].indexOf(eq) > -1) s = 75;
      else if (pre) s = 70;
      else if (nq.length >= 4 && norm(D[i][6]).indexOf(nq) > -1) s = 20;
    }
    if (s) scored.push([s, D[i][7], i]);
  }
  scored.sort(function(a,b){ return b[0]-a[0] || a[1]-b[1] || a[2]-b[2]; });
  lastResults = scored.map(function(x){ return x[2]; });
  var LIMIT = 40, show = lastResults.slice(0, LIMIT);
  resEl.innerHTML = show.map(cardHtml).join('');
  emptyEl.hidden = show.length > 0;
  moreEl.hidden = lastResults.length <= LIMIT;
  if (lastResults.length > LIMIT) moreEl.textContent = 'فيه ' + lastResults.length.toLocaleString('ar-EG') + ' نتيجة، بنعرض أول ' + LIMIT + '. زوّد حرفين يضيّقوا البحث.';
  window.scrollTo({top:0, behavior:'instant'});
}

function altHtml(idx){
  var d = D[idx], ia = ingAr(d[2].split('+'));
  return '<div class="alt"><div class="a1">'+(d[1]||d[0])+'</div><div class="a2">'+d[0]+'</div>'
    + '<div class="row" style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">'
    + '<span class="tag ing">'+ia.join(' + ')+'</span>'
    + (d[4] ? '<span class="tag">'+d[4]+'</span>' : '')
    + (d[5] ? '<span class="tag">'+d[5]+'</span>' : '')
    + '</div></div>';
}

function detail(idx){
  var d = D[idx], ia = ingAr(d[2].split('+')), html = '';
  html += '<div class="detail-h"><button class="back" id="backBtn">→ رجوع</button></div>';
  html += '<div class="dcard"><h2>'+(d[1]||d[0])+'</h2><div class="en2">'+d[0]+'</div>'
    + '<ul class="kv">'
    + '<li><span>المادة الفعالة</span><span>'+ia.join(' + ')+'</span></li>'
    + '<li><span>الشكل</span><span>'+(d[3]||'—')+'</span></li>'
    + '<li><span>الجرعة</span><span>'+(d[4]||'مش مسجلة')+'</span></li>'
    + (d[5] ? '<li><span>الشركة</span><span>'+d[5]+'</span></li>' : '')
    + (d[6] && d[6] !== '.' ? '<li><span>التصنيف</span><span>'+d[6]+'</span></li>' : '')
    + '</ul></div>';

  var same = [];
  if (d[4]) same = dedupe((groups[d[2]+'|'+d[3]+'|'+d[4]] || []).filter(function(x){ return x!==idx; }));
  if (same.length){
    html += '<h3 class="sec">بدايل بنفس المادة والجرعة ('+same.length+')</h3>' + same.slice(0,15).map(altHtml).join('');
    if (same.length > 15) html += '<p class="muted">وفيه كمان '+(same.length-15)+' بديل بنفس الجرعة.</p>';
  } else {
    html += '<div class="none" style="margin-top:16px">مفيش في الدليل بديل مسجّل بنفس المادة <b>ونفس الجرعة</b> بالظبط. اسأل الصيدلي يطلعلك بديل مكافئ.</div>';
  }

  var others = dedupe((byIng[d[2]] || []).filter(function(x){
    return x!==idx && !(same.indexOf(x)>-1) && D[x][3]===d[3] && D[x][4] && D[x][4]!==d[4];
  }));
  if (others.length){
    html += '<h3 class="sec">نفس المادة بس جرعة مختلفة — مش بديل مباشر</h3>' + others.slice(0,10).map(altHtml).join('');
    if (others.length > 10) html += '<p class="muted">وفيه '+(others.length-10)+' غيرهم بجرعات مختلفة.</p>';
  }
  html += '<div class="warnbox">⚠️ اسأل الصيدلي قبل ما تاخد أي حاجة. الجرعة والبديل لازم يتحددوا مع صيدلي أو دكتور، خصوصًا لو معاك ضغط أو سكر أو حامل أو بتاخد دوا تاني.</div>';
  $('home').hidden = true; $('detail').hidden = false;
  $('detail').innerHTML = html;
  $('backBtn').addEventListener('click', back);
  window.scrollTo(0,0);
}
function back(){ location.hash=''; }

function route(){
  var m = /^#d\/(\d+)$/.exec(location.hash);
  if (m){ detail(parseInt(m[1],10)); }
  else { $('detail').hidden = true; $('home').hidden = false; window.scrollTo(0,0); }
}
window.addEventListener('hashchange', route);

resEl.addEventListener('click', function(e){
  var li = e.target.closest('.card'); if (!li) return;
  location.hash = 'd/' + li.getAttribute('data-i');
});
var t=null;
qEl.addEventListener('input', function(){ clearTimeout(t); t=setTimeout(function(){ search(qEl.value); }, 60); });
$('clear').addEventListener('click', function(){ qEl.value=''; search(''); qEl.focus(); });
$('srcLink').addEventListener('click', function(e){ e.preventDefault(); $('srcModal').hidden=false; });
$('closeModal').addEventListener('click', function(){ $('srcModal').hidden=true; });
$('srcModal').addEventListener('click', function(e){ if(e.target===$('srcModal')) $('srcModal').hidden=true; });

if ('serviceWorker' in navigator){
  window.addEventListener('load', function(){ navigator.serviceWorker.register('sw.js').catch(function(){}); });
}
route();
})();
