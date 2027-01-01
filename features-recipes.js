/* FitIA v2.0.3 · Biblioteca de recetas fit por partes */
(function(){
'use strict';
let manifest=null,index=[],byId=new Map(),loading=null;
const shardLoads=new Map(),details=new Map();
const icons={'Desayuno':'🍳','Comida':'🍲','Cena':'🥗','Snacks':'🍎','Postres fit':'🍓','Smoothies y licuados':'🥤','Pre/post entreno':'🍌'};
const colors=[['#234f3d','#173326'],['#6b4b22','#382b1d'],['#31536a','#1b3043'],['#6a3c51','#392232'],['#554d20','#302e18']];

function ensureState(){
 ffEnsure();
 if(!Array.isArray(S.recipeFavorites))S.recipeFavorites=[];
 if(!S.recipeSnapshots||typeof S.recipeSnapshots!=='object'||Array.isArray(S.recipeSnapshots))S.recipeSnapshots={};
 if(!S.mealPlanner||typeof S.mealPlanner!=='object')S.mealPlanner={};
 if(!S.mealPlannerServings||typeof S.mealPlannerServings!=='object')S.mealPlannerServings={};
}
function fetchJSON(path){
 return fetch('recetas/'+path).then(r=>{if(!r.ok)throw new Error('No se pudieron cargar las recetas');return r.json();});
}
function load(){
 if(!loading)loading=fetchJSON('manifest.json').then(m=>fetchJSON(m.index).then(rows=>{
   manifest=m;
   index=rows.map(x=>{
     const r={id:x[0],name:x[1],en:x[2],cat:m.cats[x[3]],min:x[4],k:x[5],p:x[6],c:x[7],f:x[8],az:x[9],na:x[10],
       shard:x[11],ing:x[12],tags:x[13].map(i=>m.tags[i]),photo:m.photoKeys[x[14]]||'',servings:x[15]};
     r.search=norm([r.name,r.en,r.cat,...r.tags,...r.ing.map(i=>m.foods[i].n+' '+m.foods[i].es+' '+m.foods[i].en)].join(' '));
     return r;
   });
   byId=new Map(index.map(r=>[r.id,r]));
   return index;
 })).catch(e=>{loading=null;throw e;});
 return loading;
}
function detail(id){
 if(details.has(id))return Promise.resolve(details.get(id));
 return load().then(()=>{
   const base=byId.get(id);if(!base)throw new Error('Receta no encontrada');
   const si=base.shard;
   if(!shardLoads.has(si))shardLoads.set(si,fetchJSON(manifest.shards[si]).then(rows=>{
     rows.forEach(x=>{
       const b=byId.get(x[0]);if(!b)return;
       const n=x[3];
       const r={id:b.id,name:b.name,en:b.en,cat:b.cat,min:b.min,difficulty:x[1],servings:b.servings,g:x[2],
        k:n[0],p:n[1],c:n[2],f:n[3],fi:n[4],az:n[5],na:n[6],
        ings:x[4].map(([i,g])=>({n:manifest.foods[i].n,g,label:displayFood(manifest.foods[i])})),
        steps:x[5],allergens:x[6],cost:x[7],tags:b.tags,photo:b.photo,photoCredit:manifest.photos[b.photo]||null};
       details.set(r.id,r);
     });
   }).catch(e=>{shardLoads.delete(si);throw e;}));
   return shardLoads.get(si).then(()=>details.get(id));
 }).catch(e=>{
   ensureState();
   if(S.recipeSnapshots[id])return S.recipeSnapshots[id];
   throw e;
 });
}
function recipeCost(r){
 if(window.FitIAMenuCore&&Array.isArray(r.ings))return FitIAMenuCore.costOf(r.ings);
 return typeof r.cost==='number'?r.cost:null;
}
function displayFood(f){
 const n=f.n;
 const fix={'Cocoa en polvo, sin preparar':'Cacao en polvo','Especias, canela, molidas':'Canela molida','Cilantro, crudo':'Cilantro','Ajo, crudo':'Ajo','Nixtamal, cocido':'Nixtamal cocido (maíz para pozole)','Col / repollo':'Col'};
 return fix[n]||n;
}
function cap(s){return s.charAt(0).toUpperCase()+s.slice(1);}
function fmt(n){return String(r1(Number(n)||0));}
function grams(n){if(n>=1000)return fmt(n/1000)+' kg';return fmt(n)+' g';}
function servingText(n){return fmt(n)+(Number(n)===1?' porción':' porciones');}

function card(cat,large=false){
 let h=0;for(const c of cat)h=(h*31+c.charCodeAt(0))>>>0;
 const c=colors[h%colors.length];
 return '<span class="rx-card '+(large?'rx-large':'')+'" style="background:linear-gradient(135deg,'+c[0]+','+c[1]+')"><span aria-hidden="true">'+(icons[cat]||'🥗')+'</span>'+(large?'<small>FitIA · '+esc(cat)+'</small>':'')+'</span>';
}
function visual(r,large=false){
 const ph=r.photoCredit||(manifest&&manifest.photos[r.photo]);
 if(ph)return '<img class="rx-photo '+(large?'rx-large':'')+'" src="'+esc(ph.src)+'" alt="'+esc(r.name)+'" loading="lazy" decoding="async" data-rx-cat="'+esc(r.cat)+'">';
 return card(r.cat,large);
}
document.addEventListener('error',e=>{
 const im=e.target;
 if(im&&im.matches&&im.matches('img.rx-photo')){
   const t=document.createElement('template');t.innerHTML=card(im.dataset.rxCat||'',im.classList.contains('rx-large'));
   im.replaceWith(t.content.firstChild);
 }
},true);

function remaining(){
 const c=calc(),l=typeof limValues==='function'?limValues():{kcal:c.target,f:c.fat,az:50,na:2300};
 const t=dayTotals(dkey());
 return {kcal:Math.min(c.target,l.kcal)-t.kcal,p:c.prot-t.p,c:c.carbs-t.c,f:Math.min(c.fat,l.f)-t.f,az:l.az-t.az,na:l.na-t.na};
}
function fits(r,rem=remaining(),mult=1){
 return r.k*mult<=rem.kcal+.01&&r.c*mult<=rem.c+.01&&r.f*mult<=rem.f+.01&&r.az*mult<=rem.az+.01&&r.na*mult<=rem.na+.01;
}
function isFav(id){return (S.recipeFavorites||[]).includes(id);}
function cleanupSnapshots(){
 const keep=new Set(S.recipeFavorites||[]);
 Object.values(S.mealPlanner||{}).forEach(d=>Object.values(d||{}).forEach(id=>{if(id)keep.add(id);}));
 Object.keys(S.recipeSnapshots||{}).forEach(id=>{if(!keep.has(id))delete S.recipeSnapshots[id];});
}
async function toggleFav(id){
 ensureState();
 if(isFav(id))S.recipeFavorites=S.recipeFavorites.filter(x=>x!==id);
 else{
   try{const r=await detail(id);S.recipeSnapshots[id]=r;S.recipeFavorites.push(id);}
   catch(_){toast('No se pudo guardar la receta. Inténtalo de nuevo.');return;}
 }
 cleanupSnapshots();save();
}

const state={q:'',cat:'',tags:[],maxK:'',minP:'',time:'',have:[],haveMode:'any',fav:false,fit:false,limit:24};

function open(){
 ensureState();
 const sh=openSheet('🥑 Recetas fit','<div id="rxRoot"><div class="empty">Cargando recetas…</div></div>');
 const root=$('#rxRoot',sh.el);

 function shell(){
   sh.el.querySelector('header h2').textContent='🥑 Recetas fit ('+index.length.toLocaleString('es-MX')+')';
   root.innerHTML=
    '<button type="button" class="btn primary block" id="rxFridge" style="margin-bottom:12px">🧊 Escáner de refri</button>'+
    '<input class="inp" id="rxQ" type="search" placeholder="Buscar receta, ingrediente o nombre en inglés" aria-label="Buscar recetas" value="'+esc(state.q)+'">'+
    '<div class="rx-actions" style="margin:10px 0"><button class="chip '+(state.fit?'on':'')+'" id="rxFit" aria-pressed="'+state.fit+'">🎯 Cabe en lo que me queda hoy</button><button class="chip '+(state.fav?'on':'')+'" id="rxFav" aria-pressed="'+state.fav+'">♥ Favoritos</button></div>'+
    '<div id="rxRemaining"></div>'+
    '<div class="chips rx-cats" id="rxCats"></div>'+
    '<details class="rx-filters" id="rxFilterBox" '+((state.tags.length||state.maxK||state.minP||state.time||state.have.length)?'open':'')+'><summary>Filtros</summary>'+
      '<label class="f">Etiquetas</label><div class="chips" id="rxTags">'+manifest.tags.map(t=>'<button type="button" class="chip '+(state.tags.includes(t)?'on':'')+'" data-rx-tag="'+esc(t)+'" aria-pressed="'+state.tags.includes(t)+'">'+esc(t)+'</button>').join('')+'</div>'+
      '<div class="rx-filter-grid">'+
       '<label>Máximo de kcal<select class="inp" data-rx-f="maxK">'+options([['','Cualquiera'],['200','200 kcal'],['300','300 kcal'],['400','400 kcal'],['500','500 kcal'],['600','600 kcal']],state.maxK)+'</select></label>'+
       '<label>Proteína mínima<select class="inp" data-rx-f="minP">'+options([['','Cualquiera'],['10','10 g'],['20','20 g'],['30','30 g'],['40','40 g'],['50','50 g']],state.minP)+'</select></label>'+
       '<label>Tiempo máximo<select class="inp" data-rx-f="time">'+options([['','Cualquiera'],['5','5 min'],['10','10 min'],['14','Menos de 15 min'],['15','15 min'],['30','30 min']],state.time)+'</select></label>'+
      '</div>'+
      '<label class="f" for="rxHaveInput">Ingredientes que tengo</label><div class="row" style="gap:6px"><input class="inp" id="rxHaveInput" list="rxFoodList" placeholder="Ej. pollo, avena, jitomate"><button type="button" class="btn sm" id="rxHaveAdd">Añadir</button></div>'+
      '<datalist id="rxFoodList">'+[...new Set(manifest.foods.filter(f=>f.n!=='Agua natural').map(f=>cap(f.es)))].sort((a,b)=>a.localeCompare(b,'es')).map(n=>'<option value="'+esc(n)+'">').join('')+'</datalist>'+
      '<div class="chips" id="rxHave" style="margin:8px 0"></div>'+
      '<select class="inp" id="rxHaveMode" aria-label="Cómo usar mis ingredientes">'+options([['any','Priorizar las que usen más de mis ingredientes'],['all','Solo las que contienen todos mis ingredientes'],['only','Solo las que puedo preparar con mis ingredientes']],state.haveMode)+'</select>'+
      '<button type="button" class="btn sm block" id="rxReset" style="margin-top:10px">Quitar filtros</button>'+
    '</details>'+
    '<div class="between" style="margin:12px 0 8px"><span id="rxCount" class="small muted" aria-live="polite"></span><div class="row" style="gap:4px"><button class="btn sm" id="rxPlanner">🗓️ Plan semanal</button><button class="btn sm" id="rxShopping" aria-label="Lista del súper">🛒</button></div></div>'+
    '<div id="rxList" class="rx-list"></div>';
   cats();havelist();results();
 }
 function options(a,v){return a.map(([k,l])=>'<option value="'+esc(k)+'" '+(String(v)===String(k)?'selected':'')+'>'+esc(l)+'</option>').join('');}
 function cats(){ $('#rxCats',root).innerHTML=['',...manifest.cats].map(c=>'<button type="button" class="chip '+(state.cat===c?'on':'')+'" data-rx-catbtn="'+esc(c)+'" aria-pressed="'+(state.cat===c)+'">'+esc(c||'Todas')+'</button>').join('');}
 function havelist(){$('#rxHave',root).innerHTML=state.have.map((h,i)=>'<button type="button" class="chip on" data-rx-remove="'+i+'" aria-label="Quitar '+esc(h)+'">'+esc(h)+' ×</button>').join('');}
 function foodMatches(i,h){
   const f=manifest.foods[i],s=norm(f.n+' '+f.es+' '+f.en);
   const aliases={'pollo':'pollo','huevos':'huevo','tomate':'jitomate'};
   let q=norm(h).trim();q=aliases[q]||q;
   if(s.includes(q))return true;
   const singular=q.replace(/es$/,'').replace(/s$/,'');
   return singular.length>=3&&s.includes(singular);
 }
 function filtered(){
   const words=norm(state.q).split(/\s+/).filter(Boolean);
   const rem=state.fit?remaining():null;
   const have=state.have.map(h=>new Set(manifest.foods.map((_,i)=>i).filter(i=>foodMatches(i,h))));
   const out=[];
   for(const r of index){
     if(state.cat&&r.cat!==state.cat)continue;
     if(state.fav&&!isFav(r.id))continue;
     if(state.tags.length&&!state.tags.every(t=>r.tags.includes(t)))continue;
     if(state.maxK&&r.k>Number(state.maxK))continue;
     if(state.minP&&r.p<Number(state.minP))continue;
     if(state.time&&r.min>Number(state.time))continue;
     if(words.length&&!words.every(w=>r.search.includes(w)))continue;
     if(rem&&!fits(r,rem))continue;
     let score=0;
     if(have.length){
       const matched=have.filter(h=>r.ing.some(i=>h.has(i))).length;
       if(!matched)continue;
       if(state.haveMode==='all'&&matched<have.length)continue;
       const useful=r.ing.filter(i=>manifest.foods[i].n!=='Agua natural');
       const available=useful.filter(i=>have.some(h=>h.has(i))).length;
       if(state.haveMode==='only'&&available<useful.length)continue;
       score=matched*10+available/Math.max(1,useful.length);
     }
     if(rem)score+=Math.max(0,1-Math.abs(r.k-Math.min(rem.kcal,Math.max(200,rem.kcal/2)))/Math.max(200,rem.kcal))+(rem.p>0?Math.min(r.p,rem.p)/50:0);
     out.push({r,score});
   }
   if(have.length||rem)out.sort((a,b)=>b.score-a.score);
   return out.map(x=>x.r);
 }
 function results(){
   if(!root.isConnected)return;
   const list=filtered();
   const rem=remaining();
   $('#rxRemaining',root).innerHTML=state.fit?'<div class="note" style="margin-bottom:10px"><b>Hoy te quedan:</b> '+Math.max(0,Math.round(rem.kcal))+' kcal · '+fmt(Math.max(0,rem.p))+' g proteína · '+fmt(Math.max(0,rem.c))+' g carbohidratos · '+fmt(Math.max(0,rem.f))+' g grasa.<br>Azúcar: '+fmt(Math.max(0,rem.az))+' g · Sodio: '+Math.max(0,Math.round(rem.na))+' mg.<br><span class="small">Se muestran recetas cuya porción completa cabe en tus calorías, carbohidratos y límites diarios, dando prioridad a la proteína pendiente.</span></div>':'';
   $('#rxFit',root).classList.toggle('on',state.fit);$('#rxFit',root).setAttribute('aria-pressed',String(state.fit));
   $('#rxFav',root).classList.toggle('on',state.fav);$('#rxFav',root).setAttribute('aria-pressed',String(state.fav));
   $('#rxCount',root).textContent=list.length.toLocaleString('es-MX')+(list.length===1?' receta':' recetas');
   $('#rxList',root).innerHTML=list.length?list.slice(0,state.limit).map(r=>
     '<article class="rx-item"><button type="button" class="rx-open" data-rx-open="'+esc(r.id)+'">'+visual(r)+
       '<span class="rx-info"><b>'+esc(r.name)+'</b><small lang="en">'+esc(r.en)+'</small><span>'+esc(r.cat)+' · '+r.min+' min</span><span><strong>'+r.k+' kcal</strong> · '+fmt(r.p)+' g proteína</span></span></button>'+
       '<button type="button" class="rx-heart '+(isFav(r.id)?'on':'')+'" data-rx-fav="'+esc(r.id)+'" aria-label="'+(isFav(r.id)?'Quitar de favoritos':'Guardar en favoritos')+'" aria-pressed="'+isFav(r.id)+'">'+(isFav(r.id)?'♥':'♡')+'</button></article>'
   ).join('')+(list.length>state.limit?'<button type="button" class="btn block" id="rxMore">Ver más recetas</button>':'')
   :'<div class="empty">'+(state.fit?'No hay recetas de una porción que quepan en lo que te queda hoy con estos filtros.':'No se encontraron recetas con estos filtros.')+'</div>';
 }
 function addHave(){
   const input=$('#rxHaveInput',root);
   const vals=input.value.split(',').map(x=>x.trim()).filter(Boolean);
   vals.forEach(v=>{if(!state.have.some(h=>norm(h)===norm(v)))state.have.push(v);});
   input.value='';state.limit=24;havelist();results();
 }
 root.oninput=e=>{if(e.target.id==='rxQ'){state.q=e.target.value;state.limit=24;results();}};
 root.onchange=e=>{
   if(e.target.matches('[data-rx-f]')){state[e.target.dataset.rxF]=e.target.value;state.limit=24;results();}
   if(e.target.id==='rxHaveMode'){state.haveMode=e.target.value;state.limit=24;results();}
   if(e.target.id==='rxHaveInput'&&e.inputType==null&&e.target.dataset.picked==='1')addHave();
 };
 root.onkeydown=e=>{if(e.target.id==='rxHaveInput'&&e.key==='Enter'){e.preventDefault();addHave();}};
 root.onclick=async e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.matches('[data-rx-catbtn]')){state.cat=b.dataset.rxCatbtn;state.limit=24;cats();results();}
   else if(b.matches('[data-rx-tag]')){const t=b.dataset.rxTag;state.tags=state.tags.includes(t)?state.tags.filter(x=>x!==t):state.tags.concat(t);b.classList.toggle('on',state.tags.includes(t));b.setAttribute('aria-pressed',String(state.tags.includes(t)));state.limit=24;results();}
   else if(b.matches('[data-rx-remove]')){state.have.splice(Number(b.dataset.rxRemove),1);state.limit=24;havelist();results();}
   else if(b.id==='rxHaveAdd')addHave();
   else if(b.id==='rxFridge'){if(window.FitIAFridge)FitIAFridge.open();}
   else if(b.id==='rxFit'){state.fit=!state.fit;state.limit=24;results();}
   else if(b.id==='rxFav'){state.fav=!state.fav;state.limit=24;results();}
   else if(b.id==='rxMore'){state.limit+=24;results();}
   else if(b.id==='rxReset'){Object.assign(state,{q:'',cat:'',tags:[],maxK:'',minP:'',time:'',have:[],haveMode:'any',fav:false,fit:false,limit:24});shell();}
   else if(b.matches('[data-rx-open]'))openDetail(b.dataset.rxOpen,()=>{if(root.isConnected)results();});
   else if(b.matches('[data-rx-fav]')){await toggleFav(b.dataset.rxFav);results();}
   else if(b.id==='rxPlanner')openMealPlanner();
   else if(b.id==='rxShopping')openShoppingList();
 };
 function init(){
   load().then(()=>{if(root.isConnected)shell();}).catch(()=>{
     if(!root.isConnected)return;
     root.innerHTML='<div class="empty"><p>No se pudieron cargar las recetas. Conéctate a internet e inténtalo de nuevo.</p><button class="btn primary" id="rxRetry">Reintentar</button></div>';
     $('#rxRetry',root).onclick=init;
   });
 }
 init();
 return sh;
}

function entry(r,mult,meal){
 return {id:uid(),name:r.name,meal,portion:servingText(mult)+' ('+Math.round(r.g*mult)+' g)',grams:Math.round(r.g*mult),
   kcal:Math.round(r.k*mult),p:r1(r.p*mult),c:r1(r.c*mult),f:r1(r.f*mult),fi:r1(r.fi*mult),az:r1(r.az*mult),na:Math.round(r.na*mult)};
}
async function log(r,mult,meal,day=dkey()){
 const e=entry(r,mult,meal);
 if(typeof limCheck==='function'){
   const ch=limCheck([e],day);
   if(ch.over&&ch.over.length){
     const ok=await confirmBox(esc(ch.over.map(limLine).join(' · '))+'. ¿Registrar de todos modos?','Registrar');
     if(!ok)return false;
   }
 }
 addFoodEntry(day,e);
 if(typeof window.fitiaAddXP==='function')window.fitiaAddXP('food',{count:1});
 try{render();}catch(_){}
 toast('Receta agregada al diario');
 return true;
}
function shop(r,mult){
 ensureState();
 r.ings.filter(i=>i.n!=='Agua natural').forEach(i=>{
   const label=i.label||i.n;
   const existing=S.shopping.find(x=>!x.done&&norm(x.name)===norm(label));
   if(existing)existing.grams=r1(num(existing.grams)+i.g*mult);
   else S.shopping.push({id:uid(),name:label,grams:r1(i.g*mult),aisle:guessAisle(i.n),done:false});
 });
 save();
}
function defaultSlot(r){
 return ({'Desayuno':'desayuno','Comida':'comida','Cena':'cena'})[r.cat]||'snacks';
}

async function openDetail(id,changed){
 const sh=openSheet('🍳 Receta','<div id="rxDetail"><div class="empty">Cargando receta…</div></div>');
 const box=$('#rxDetail',sh.el);
 let r;
 try{r=await detail(id);}catch(_){
   box.innerHTML='<div class="empty">No se pudo cargar esta receta. Inténtalo de nuevo cuando tengas conexión.</div>';return;
 }
 if(!box.isConnected)return;
 sh.el.querySelector('header h2').textContent='🍳 '+r.name;
 let servings=r.servings||1;
 const today=MP_DAYS[(new Date().getDay()+6)%7];
 const ph=r.photoCredit;
 box.innerHTML=
   '<div class="rx-hero">'+visual(r,true)+'</div>'+
   '<h3 class="rx-title">'+esc(r.name)+'</h3><div class="muted rx-en" lang="en">'+esc(r.en)+'</div>'+
   '<div class="rx-actions" style="margin:10px 0"><span class="tag">'+esc(r.cat)+'</span><span class="tag">⏱ '+r.min+' min</span><span class="tag">'+esc(r.difficulty)+'</span>'+(recipeCost(r)!=null?'<span class="tag">≈ $'+Math.round(recipeCost(r))+' MXN por porción</span>':'')+'<button type="button" class="btn sm" id="rxDFav"></button></div>'+
   '<div class="rx-actions" style="margin-bottom:12px">'+r.tags.map(t=>'<span class="tag">'+esc(t)+'</span>').join('')+'</div>'+
   '<div class="card tight"><b>Información nutricional por porción</b><div class="rx-nutri">'+[['k','kcal',''],['p','Proteína','g'],['c','Carbohidratos','g'],['f','Grasa','g'],['fi','Fibra','g'],['az','Azúcar','g'],['na','Sodio','mg']].map(([k,l,u])=>'<div><b>'+fmt(r[k])+u+'</b><span>'+l+'</span></div>').join('')+'</div></div>'+
   '<div class="card tight" style="margin-top:10px"><b>Alérgenos</b><p class="small" style="margin:5px 0 0">'+(r.allergens.length?esc(r.allergens.join(', ')):'No se identificaron alérgenos comunes en estos ingredientes.')+' Revisa las etiquetas de los productos, especialmente avena, proteínas en polvo y alimentos empacados.</p></div>'+
   '<div class="section-title"><h2>Ingredientes</h2></div>'+
   '<div class="rx-scale"><label for="rxServings">Porciones para preparar</label><div class="row" style="gap:6px"><button type="button" class="btn sm" id="rxMinus" aria-label="Menos porciones">−</button><input id="rxServings" class="inp" type="number" min="0.5" max="50" step="0.5" inputmode="decimal" value="'+servings+'"><button type="button" class="btn sm" id="rxPlus" aria-label="Más porciones">＋</button></div></div>'+
   '<div class="list" id="rxIngredients"></div><p class="small muted" id="rxTotal"></p>'+
   '<button type="button" class="btn block" id="rxShop">🛒 Agregar ingredientes al súper</button>'+
   '<div class="section-title" style="margin-top:16px"><h2>Preparación</h2></div><ol class="rx-steps">'+r.steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol>'+
   '<div class="card tight" style="margin-top:14px"><b>Agregar al diario de hoy</b><div class="rx-filter-grid"><label>Porciones<input class="inp" id="rxLogServings" type="number" min="0.25" max="20" step="0.25" inputmode="decimal" value="1"></label><label>Comida<select class="inp" id="rxLogMeal">'+MEALS.map(([k,l,e])=>'<option value="'+k+'" '+(k===defaultSlot(r)?'selected':'')+'>'+e+' '+esc(l)+'</option>').join('')+'</select></label></div><button type="button" class="btn primary block" id="rxLog">✅ Agregar al diario</button></div>'+
   '<div class="card tight" style="margin-top:10px"><b>Planificador semanal</b><div class="rx-filter-grid"><label>Día<select class="inp" id="rxPlanDay">'+MP_DAYS.map(d=>'<option '+(d===today?'selected':'')+'>'+d+'</option>').join('')+'</select></label><label>Comida<select class="inp" id="rxPlanMeal">'+MEALS.map(([k,l,e])=>'<option value="'+k+'" '+(k===defaultSlot(r)?'selected':'')+'>'+e+' '+esc(l)+'</option>').join('')+'</select></label><label>Porciones<input class="inp" id="rxPlanServings" type="number" min="0.25" max="20" step="0.25" inputmode="decimal" value="1"></label></div><button type="button" class="btn block" id="rxPlan">🗓️ Agregar al plan semanal</button></div>'+
   (ph?'<p class="small muted rx-credit">Foto ilustrativa: <a href="'+esc(ph.source)+'" target="_blank" rel="noopener noreferrer">'+esc(ph.title)+'</a> · '+esc(ph.author)+' · '+(ph.licenseUrl?'<a href="'+esc(ph.licenseUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(ph.license)+'</a>':esc(ph.license))+'. Imagen redimensionada y convertida a WebP.</p>':'');

 function fav(){const b=$('#rxDFav',box);b.textContent=isFav(r.id)?'♥ En favoritos':'♡ Favorito';b.setAttribute('aria-pressed',String(isFav(r.id)));}
 function scale(){
   $('#rxIngredients',box).innerHTML=r.ings.map(i=>'<div class="item"><div class="grow"><b>'+esc(i.label||i.n)+'</b></div><div class="small muted">'+grams(i.g*servings)+'</div></div>').join('');
   $('#rxTotal',box).textContent='Total para '+servingText(servings)+': '+Math.round(r.k*servings)+' kcal · '+fmt(r.p*servings)+' g proteína · '+fmt(r.c*servings)+' g carbohidratos · '+fmt(r.f*servings)+' g grasa'+(recipeCost(r)!=null?' · ≈ $'+Math.round(recipeCost(r)*servings)+' MXN':'');
 }
 const si=$('#rxServings',box);
 si.onchange=()=>{const v=Number(si.value);if(!Number.isFinite(v)||v<.5||v>50){toast('Elige entre 0.5 y 50 porciones');si.value=servings;return;}servings=v;scale();};
 $('#rxMinus',box).onclick=()=>{servings=Math.max(.5,servings-.5);si.value=servings;scale();};
 $('#rxPlus',box).onclick=()=>{servings=Math.min(50,servings+.5);si.value=servings;scale();};
 $('#rxDFav',box).onclick=async()=>{await toggleFav(r.id);fav();if(changed)changed();};
 $('#rxShop',box).onclick=()=>{si.dispatchEvent(new Event('change'));shop(r,servings);toast('Ingredientes agregados a tu lista del súper 🛒');};
 $('#rxLog',box).onclick=async()=>{
   const m=Number($('#rxLogServings',box).value);
   if(!Number.isFinite(m)||m<.25||m>20){toast('Elige entre 0.25 y 20 porciones');return;}
   const b=$('#rxLog',box);b.disabled=true;
   try{if(await log(r,m,$('#rxLogMeal',box).value)&&changed)changed();}finally{b.disabled=false;}
 };
 $('#rxPlan',box).onclick=async()=>{
   ensureState();
   const d=$('#rxPlanDay',box).value,k=$('#rxPlanMeal',box).value,m=Number($('#rxPlanServings',box).value);
   if(!Number.isFinite(m)||m<.25||m>20){toast('Elige entre 0.25 y 20 porciones');return;}
   const cur=S.mealPlanner[d]&&S.mealPlanner[d][k];
   if(cur&&cur!==r.id&&!await confirmBox('Ya tienes una receta en '+esc(d.toLowerCase())+' para esa comida. ¿Reemplazarla?','Reemplazar'))return;
   if(!S.mealPlanner[d])S.mealPlanner[d]={};
   S.mealPlanner[d][k]=r.id;
   if(!S.mealPlannerServings[d])S.mealPlannerServings[d]={};
   S.mealPlannerServings[d][k]=m;
   S.recipeSnapshots[r.id]=r;save();
   toast('Receta agregada al plan del '+d.toLowerCase());
 };
 fav();scale();
}

window.FitIARecipes={open,load,detail,plannerRecipes(){
 ensureState();
 return Object.values(S.recipeSnapshots).filter(r=>Object.values(S.mealPlanner).some(d=>d&&Object.values(d).includes(r.id)));
},servings(day,slot){return num(S.mealPlannerServings&&S.mealPlannerServings[day]&&S.mealPlannerServings[day][slot],1)||1;},
clearServings(day,slot){if(day&&slot){if(S.mealPlannerServings&&S.mealPlannerServings[day])delete S.mealPlannerServings[day][slot];}else S.mealPlannerServings={};ensureState();cleanupSnapshots();},
log};
window.FitIARecipes.fridgeData=()=>({manifest,index,remaining,fits,visual,openDetail,defaultSlot,apply(items){Object.assign(state,{q:'',cat:'',tags:[],maxK:'',minP:'',time:'',have:items.slice(),haveMode:'any',fav:false,fit:false,limit:24});open();}});
window.openFitRecipes=open;
})();