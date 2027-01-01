
(function(){
'use strict';
const C=window.FitIAMenuCore;
const {clone,zero,add,mul,sum,st,SLOTS,isSnack}=C;
let restPromise=null,items=[],chains=[];
async function restaurants(){
 if(restPromise)return restPromise;
 restPromise=(async()=>{
   const fm=await C.cachedJSON('foods/manifest.json');
   const rows=await C.cachedJSON('foods/restaurantes.json');
   chains=(fm.chains||[]).map(c=>({id:c.id,name:c.name}));
   const by=new Map(chains.map(c=>[c.id,c]));
   items=[];
   rows.forEach((r,i)=>{
     const original=(fm.chains||[])[r[12]];const c=original?by.get(original.id):by.get(r[12]);if(!c)return;
     const name=String(r[0]).replace(c.name+' · ','');
     const per={kcal:num(r[4]),p:num(r[5]),c:num(r[6]),f:num(r[7]),fi:num(r[8]),az:num(r[9]),na:num(r[10])};
     const g=num(r[3])||100;
     const base=mul(per,g/100);
     if(base.kcal<=0)return;
     items.push({id:'rest'+i,name,fam:C.family(name),kind:'restaurante',chain:c.name,chainId:c.id,base,g,ings:[],cost:0,
       slots:['desayuno','comida','cena','col'],min:0,serving:r[2]||'1 porción',liquid:!!(r[13]&2),en:r[11]||'',estimated:false});
   });
   (window.FitIAExtraChains||[]).forEach(c=>{
     let ch=by.get(c.id);
     if(!ch){ch={id:c.id,name:c.name};chains.push(ch);by.set(c.id,ch);}
     // Keep published data as the primary source for chains that already have it.
     if(items.some(x=>x.chainId===c.id&&!x.estimated))return;
     c.items.forEach((x,i)=>{
       items.push({id:'mx-'+c.id+'-'+i,name:x[0],fam:C.family(x[0]),kind:'restaurante',chain:c.name,chainId:c.id,
         base:{kcal:x[1],p:x[2],c:x[3],f:x[4],fi:x[5],az:x[6],na:x[7]},g:x[8]||300,ings:[],cost:x[9]||0,
         slots:['desayuno','comida','cena','col'],min:0,serving:'1 porción',estimated:true});
     });
   });
   chains.sort((a,b)=>a.name.localeCompare(b.name,'es'));
   return items;
 })().catch(e=>{restPromise=null;throw e;});
 return restPromise;
}

const MODS=[['bread','Sin pan / tortilla'],['dressing','Sin aderezo'],['protein','Doble proteína']];
function applyMods(m){
 const mods=m.mods||{},n=mul(m.base,m.q),g=num(m.baseG)||300;
 let grams=g*m.q;
 const remove=(fraction,max,per)=>{
   const amount=Math.min(max,g*fraction)*m.q;
   Ksub(per,amount/100);grams-=amount;
 };
 function Ksub(per,factor){C.K.forEach(k=>n[k]=Math.max(0,n[k]-per[k]*factor));}
 if(mods.bread)remove(.22,85,{kcal:265,p:9,c:49,f:3.2,fi:2.7,az:5,na:490});
 if(mods.dressing)remove(.10,30,{kcal:450,p:1.2,c:7,f:45,fi:0,az:5,na:800});
 if(mods.protein){
   const p=Math.min(130,Math.max(70,num(m.base.p)/31*100));
   add(n,{kcal:165,p:31,c:0,f:3.6,fi:0,az:0,na:74},p/100*m.q);grams+=p*m.q;
 }
 m.n=n;m.g=Math.max(0,Math.round(grams));
}
C.setMods(applyMods);

function remainingToday(){
 const date=dkey(),T=C.targets(date,st().cfg),t=dayTotals(date);
 return {T,n:{kcal:T.kcal-t.kcal,p:T.p-t.p,c:T.c-t.c,f:T.lim.f-t.f,az:T.lim.az-t.az,na:T.lim.na-t.na}};
}
function restaurantRemaining(){
 const {T,n}=remainingToday();
 const share=defaultMeal()==='snacks'?.25:.28;
 const cap={kcal:T.kcal*share,p:T.p*share,c:T.c*share,f:T.lim.f*share,az:T.lim.az*share,na:T.lim.na*share};
 return Object.fromEntries(Object.keys(cap).map(k=>[k,Math.min(n[k],cap[k])]));
}
function targetForMeal(d,i){
 const T=C.targets(d.date);
 const others=d.meals.filter((_,j)=>j!==i&&!j&&false);
 const rest=sum(d.meals.filter((m,j)=>j!==i));
 const out={kcal:T.kcal-rest.kcal,p:T.p-rest.p,c:T.c-rest.c,f:T.lim.f-rest.f,az:T.lim.az-rest.az,na:T.lim.na-rest.na};
 return out;
}
function light(n,t){
 if(!n||!t)return 'yellow';
 if(t.kcal<=0)return n.kcal>150?'red':'yellow';
 const kr=n.kcal/Math.max(1,t.kcal);
 const fr=n.f/Math.max(5,t.f);
 const ar=t.az!=null?num(n.az)/Math.max(5,t.az):0;
 const nr=t.na!=null?num(n.na)/Math.max(200,t.na):0;
 const pr=t.p>0?n.p/Math.max(1,t.p):1;
 // Individual dishes can differ; judge mainly against a reasonable meal size.
 if(kr>1.55||fr>1.9||ar>2.5||nr>2)return 'red';
 if(kr>1.2||kr<.55||fr>1.3||ar>1.5||nr>1.4||pr<.5)return 'yellow';
 return 'green';
}
const LIGHT={green:'Encaja bien',yellow:'Encaja parcialmente',red:'Se aleja de tu meta'};
function badge(color,title=''){return '<span class="fm-light '+color+'" title="'+esc(title||LIGHT[color])+'"><i></i>'+LIGHT[color]+'</span>';}
function mealLight(d,m,cfg){
 const T=d.target||C.targets(d.date,cfg);
 const slots=C.slotList((cfg&&cfg.count)||d.meals.length);
 const share=(slots.find(x=>x[0]===m.slot)||[m.slot,1/Math.max(1,d.meals.length)])[1];
 const t=C.slotTarget(T,m.slot==='extra'?.15:share);
 if(m.kind==='restaurante'){
   // Restaurant portions are fixed, so compare against what remained for that meal.
   const rest=sum(d.meals.filter(x=>x!==m));
   const rem={kcal:T.kcal-rest.kcal,p:T.p-rest.p,c:T.c-rest.c,f:T.lim.f-rest.f,az:T.lim.az-rest.az,na:T.lim.na-rest.na};
   if(rem.kcal>0)return light(m.n,rem);
 }
 let color=light(m.n,t);
 const day=sum(d.meals);
 if(color!=='green'&&C.fits(day,T)){
   // If the whole day fits, smaller deviations between meals are acceptable.
   const extreme=m.n.kcal>t.kcal*1.8||m.n.f>T.lim.f*.65||m.n.az>T.lim.az*.65||m.n.na>T.lim.na*.65;
   if(!extreme){
     const kr=m.n.kcal/Math.max(1,t.kcal);
     color=(kr>=.65&&kr<=1.45)?'green':'yellow';
   }
 }
 return color;
}
const drink=it=>it.liquid||/frappuccino|latte|refresco|coca.cola|bebida|soda|caf[eé]|americano|cappuccino|capuchino|jugo|limonada|té |smoothie|malteada|milkshake|agua |cerveza|mocha grande|iced|espresso|té verde/i.test(it.name);
const condiment=/^(salsa|aderezo|dip|ketchup|mostaza|mayonesa|topping|extra )|sirup|jarabe|porción de queso|paquete de/i.test(itName(arguments));
function itName(){return '';}

function restScore(n,t){
 const k=Math.max(80,t.kcal);
 const color=light(n,t);
 let s=(n.kcal<t.kcal?1.5:4)*Math.pow((n.kcal-Math.max(50,t.kcal))/k,2);
 s+=color==='red'?3:color==='yellow'?.6:0;
 if(t.p>0&&n.p<t.p)s+=.5*(t.p-n.p)/t.p;
 s+=(n.p>t.p?.35:1.5)*Math.pow((n.p-Math.max(0,t.p))/Math.max(10,t.p),2);
 s+=.7*Math.pow((n.c-Math.max(0,t.c))/Math.max(15,t.c),2);
 s+=1.2*Math.pow((n.f-Math.max(0,t.f))/Math.max(6,t.f),2);
 if(n.kcal>t.kcal)s+=3*(n.kcal-t.kcal)/k;
 if(n.f>Math.max(0,t.f))s+=1.5*(n.f-Math.max(0,t.f))/Math.max(6,t.f);
 if(n.az>Math.max(0,t.az))s+=1.5*(n.az-Math.max(0,t.az))/Math.max(5,t.az);
 if(n.na>Math.max(0,t.na))s+=Math.min(1.5,.6*(n.na-Math.max(0,t.na))/Math.max(200,t.na));
 return s;
}
function rankRest(chainId,t,snack=false,day=null,index=-1){
 const cfg=st().cfg;
 let pool=items.filter(it=>(!chainId||it.chainId===chainId));
 pool=pool.filter(it=>{
   const text=it.name+' '+it.en;
   if(C.excluded(text,cfg)||!C.dietOK(text,[],cfg)||C.blocked(it))return false;
   if(day&&day.meals.some((m,j)=>j!==index&&(m.fam===it.fam||m.key===it.id)))return false;
   return true;
 });
 const solid=pool.filter(it=>!drink(it)&&it.base.kcal>=(snack?80:150)&&!/^(salsa|aderezo|dip|ketchup|mostaza|mayonesa)\b/i.test(it.name));
 // Prefer real meals; use other items only when a chain has no suitable solid food.
 if(solid.length)pool=solid;
 const pref=new Map();
 const order={green:0,yellow:1,red:2};
 return pool.map(it=>({it,s:restScore(it.base,t)-(C.taste(it).score||0)*.08,color:order[light(it.base,t)]})).sort((a,b)=>a.color-b.color||a.s-b.s).map(x=>x.it);
}
function distinct(list,n){
 const out=[],seen=new Set();
 for(const it of list){
   if(seen.has(it.fam))continue;
   seen.add(it.fam);out.push(it);if(out.length>=n)break;
 }
 return out;
}
function restMeal(it,slot){
 const m=C.meal(it,slot,1);m.serving=it.serving;m.mods={};return m;
}
function modLabel(m){return MODS.filter(([k])=>m.mods&&m.mods[k]).map(x=>x[1].toLowerCase()).join(', ');}
const macro=n=>'<b>'+r0(n.kcal)+' kcal</b> · P '+r0(n.p)+' g · C '+r0(n.c)+' g · G '+r0(n.f)+' g';

async function restaurantSheet(ctx={}){
 // ctx: {plan, day, index} for replacement; empty for standalone "¿Qué pido aquí?"
 let sh=openSheet(ctx.plan?'🍴 Comer fuera':'📍 ¿Qué pido aquí?','<div class="empty"><span class="spinner"></span> Cargando restaurantes…</div>');
 try{await Promise.all([restaurants(),C.load()]);}catch(e){sh.el.querySelector('.body').innerHTML='<p class="note warn">No se pudieron cargar los restaurantes. Conéctate e inténtalo de nuevo.</p>';return;}
 if(!sh.el.isConnected)return;
 const body=sh.el.querySelector('.body');
 const d=ctx.plan&&ctx.plan.days[ctx.day];
 let chain=ctx.chain||st().lastChain||'';
 if(!chains.some(c=>c.id===chain))chain=(chains.find(c=>c.id==='subway')||chains[0]).id;
 let choices=[],working=[],picked=-1,message='',workingBusy=false,seq=0;
 const t=d?targetForMeal(d,ctx.index):restaurantRemaining();
 const snack=d?isSnack(d.meals[ctx.index].slot):defaultMeal()==='snacks';
 function initial(){
   choices=distinct(rankRest(chain,t,snack,d,ctx.index),6);
   working=choices.map(it=>restMeal(it,d?d.meals[ctx.index].slot:(defaultMeal()==='snacks'?'col2':defaultMeal())));
   picked=-1;
 }
 function draw(){
   const top=working.slice(0,3);
   body.innerHTML='<label class="f" for="fmChain">Restaurante</label><select class="inp" id="fmChain">'+chains.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===chain?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select>'+
   '<p class="note" style="margin:10px 0">'+(d?'Te queda para esta comida según tu menú: ':'Para esta comida, según lo que te queda hoy: ')+macro({kcal:Math.max(0,t.kcal),p:Math.max(0,t.p),c:Math.max(0,t.c),f:Math.max(0,t.f)})+'</p>'+
   (t.kcal<100?'<p class="note warn">Ya estás cerca de tu meta. Considera una porción pequeña o espera a tu siguiente comida; no dejes de comer si tienes hambre.</p>':'')+
   '<div class="row" style="margin:10px 0;gap:8px;flex-wrap:wrap"><button class="btn sm primary" id="fmRestAI" '+(workingBusy?'disabled':'')+'>'+(workingBusy?'Buscando…':'✨ Elegir con IA lo mejor')+'</button></div>'+
   (message?'<p class="small muted">'+esc(message)+'</p>':'')+
   (top.length?top.map((m,i)=>'<div class="card tight fm-rest" data-rest="'+i+'"><div class="between"><b>'+(i+1)+'. '+esc(m.name)+'</b>'+badge(light(m.n,t))+'</div><div class="small muted" style="margin:5px 0">'+esc(m.chain)+' · '+esc(m.serving||'1 porción')+(m.estimated?' · <b>Valores estimados</b>':'')+'</div><div class="small">'+macro(m.n)+'</div><div class="small muted">Azúcar '+r1(m.n.az)+' g · Sodio '+r0(m.n.na)+' mg</div>'+
     '<div class="fm-mods">'+MODS.map(([k,l])=>'<label><input type="checkbox" data-rmod="'+k+'" data-i="'+i+'" '+(m.mods&&m.mods[k]?'checked':'')+'> '+l+'</label>').join('')+'</div>'+
     '<div class="fm-actions"><button class="btn sm primary" data-rpick="'+i+'">'+(d?'Usar en mi menú':'＋ Agregar al diario')+'</button>'+
     (!d&&C.current()?'<button class="btn sm" data-rmenu="'+i+'">Cambiar comida del menú</button>':'')+'</div></div>').join(''):'<p class="note warn">No hay opciones compatibles en este restaurante. Prueba con otra cadena.</p>')+
   '<p class="small muted">Las modificaciones son aproximadas. Los platillos marcados como estimados son opciones típicas de ese tipo de restaurante; confirma su disponibilidad y los alérgenos con el restaurante.</p>';
   $('#fmChain',body).onchange=e=>{seq++;chain=e.target.value;st().lastChain=chain;save();message='';workingBusy=false;initial();draw();};
   $$('[data-rmod]',body).forEach(el=>el.onchange=()=>{const m=working[+el.dataset.i];m.mods=m.mods||{};m.mods[el.dataset.rmod]=el.checked;C.setQ(m,1);draw();});
   const apply=(m)=>{
     ctxStateReplace(ctx,clone(m));sh.close();
   };
   $$('[data-rpick]',body).forEach(el=>el.onclick=()=>{
     const m=working[+el.dataset.rpick];
     if(d)apply(m);
     else{addFoodEntry(dkey(),C.entry(m));toast('Agregado al diario');sh.close();render();}
   });
   $$('[data-rmenu]',body).forEach(el=>el.onclick=()=>{
     const m=clone(working[+el.dataset.rmenu]),p=C.current();
     let di=p.days.findIndex(x=>x.date===dkey());
     if(di<0){toast('Tu menú actual no incluye el día de hoy');return;}
     const day=p.days[di];
     let mi=day.meals.findIndex(x=>SLOTS[x.slot]&&SLOTS[x.slot].meal===defaultMeal()&&!x.eaten);
     if(mi<0)mi=day.meals.findIndex(x=>!x.eaten);
     if(mi<0){toast('Ya marcaste todas las comidas de hoy');return;}
     const chooser=openSheet('¿Qué comida reemplazas?',day.meals.map((x,j)=>'<button class="btn block fm-choice" data-choice="'+j+'">'+esc((SLOTS[x.slot]||{label:'Extra'}).label)+' · '+esc(x.name)+'</button>').join(''));
     $$('[data-choice]',chooser.el).forEach(b=>b.onclick=()=>{
       const j=+b.dataset.choice;
       if(day.meals.some((x,k)=>k!==j&&x.fam===m.fam)){toast('Ese platillo ya está en este día');return;}
       ctxStateReplace({plan:p,day:di,index:j},m);chooser.close();sh.close();
     });
   });
   $('#fmRestAI',body).onclick=async()=>{
     const my=++seq;workingBusy=true;draw();
     try{
       const candidates=distinct(rankRest(chain,t,snack,d,ctx.index),35);
       if(!getOpenAIKey()||!isOnline())throw new Error('offline');
       const data=await C.ask('Elige los 3 mejores platillos de restaurante para lo que le queda al usuario. Usa SOLO ids de la lista. Responde SOLO JSON: {"opciones":["id","id","id"]}.',
         {restaurante:chains.find(c=>c.id===chain).name,restante:Object.fromEntries(Object.entries(t).map(([k,v])=>[k,r0(v)])),opciones:candidates.map(x=>[x.id,x.name,r0(x.base.kcal),r0(x.base.p),r0(x.base.c),r0(x.base.f),r0(x.base.az),r0(x.base.na)].join('|')),formato:'id|nombre|kcal|proteína|carbohidratos|grasa|azúcar|sodio'});
       if(my!==seq)return;
       const arr=Array.isArray(data.opciones)?data.opciones:[];
       const selected=[];
       arr.forEach(v=>{
         const id=v&&typeof v==='object'?(v.id||v.nombre):v;
         const it=candidates.find(x=>x.id===id||norm(x.name)===norm(id));
         if(it&&!selected.some(x=>x.fam===it.fam)){
           // Discard clearly unsuitable AI choices when better options exist.
           if(restScore(it.base,t)<=restScore(candidates[0].base,t)+2.5)selected.push(it);
         }
       });
       for(const it of candidates){if(selected.length>=3)break;if(!selected.some(x=>x.fam===it.fam))selected.push(it);}
       choices=selected.slice(0,3);
       working=choices.map(it=>restMeal(it,d?d.meals[ctx.index].slot:(defaultMeal()==='snacks'?'col2':defaultMeal())));
       message='✨ Opciones elegidas con IA y revisadas con tus metas.';
     }catch(e){
       if(my!==seq)return;
       initial();message=getOpenAIKey()&&isOnline()?'La IA no respondió; se muestran las mejores opciones calculadas en tu teléfono.':'Opciones calculadas sin conexión.';
     }
     if(my===seq&&sh.el.isConnected){workingBusy=false;draw();}
   };
 }
 initial();draw();
}
function ctxStateReplace(ctx,m){C.replace(ctx.plan,ctx.day,ctx.index,m,false);}
Object.assign(C,{restaurants,restaurantSheet,remainingToday,restaurantRemaining,targetForMeal,light,badge,mealLight,macro,MODS,modLabel,rankRest,distinct,chains:()=>chains,restItems:()=>items,restMeal});
})();
