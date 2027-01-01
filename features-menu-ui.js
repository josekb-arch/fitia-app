
(function(){
'use strict';
const C=window.FitIAMenuCore;
const {clone,zero,add,mul,sum,st,SLOTS,isSnack,list,money}=C;
let settingsOpen=null;
const POS=['data-p','data-d','data-i'];

function entry(m){
 const slot=SLOTS[m.slot]||SLOTS.col2;
 const mods=m.kind==='restaurante'?C.modLabel(m):'';
 const e={id:uid(),name:m.name+(m.kind==='restaurante'?' · '+m.chain:''),meal:slot.meal,
 portion:(m.kind==='restaurante'?(m.serving||'1 porción'):r1(m.q)+' porción')+' ('+r0(m.g)+' g)'+(mods?' · '+mods:''),
 grams:r0(m.g),src:'menu'};
 C.K.forEach(k=>e[k]=(k==='kcal'||k==='na')?r0(m.n[k]):r1(m.n[k]));
 return e;
}
function diaryEntry(d,m){
 if(!m.logged)return null;
 return dayFoods(m.logged.date||d.date).find(x=>x.id===m.logged.id)||null;
}
function syncDiary(d,m){
 const e=diaryEntry(d,m);
 if(e){const id=e.id;Object.assign(e,entry(m),{id});}
}
function logMeal(d,m){
 if(diaryEntry(d,m))return false;
 const e=entry(m);
 addFoodEntry(d.date,e);
 m.logged={date:d.date,id:e.id};
 m.skipped=false;
 return true;
}
function removeLogged(d,m){
 if(!m.logged)return;
 const date=m.logged.date||d.date;
 S.foods[date]=dayFoods(date).filter(x=>x.id!==m.logged.id);
 m.logged=null;
}
function replace(p,di,mi,m,learn=true){
 const d=p.days[di],old=d.meals[mi];
 if(!old)return;
 if(d.meals.some((x,j)=>j!==mi&&x.fam===m.fam)){toast('Ese platillo ya está en este día');return false;}
 if(learn)C.learn(old,-1,'swap');
 m.id=old.id;m.slot=old.slot;m.manual=true;m.eaten=false;m.skipped=false;m.logged=null;m.liked=false;
 if(old.logged){
   // Preserve the recorded meal only if the user already ate it; otherwise update the linked entry.
   m.logged=old.logged;m.eaten=old.eaten;
   syncDiary(d,m);
 }
 d.meals[mi]=m;
 save();refresh();
 return true;
}

function option(value,label,cur){return '<option value="'+esc(value)+'" '+(String(value)===String(cur)?'selected':'')+'>'+esc(label)+'</option>';}
function field(key,label,html){return '<div><label class="f" for="fm-'+key+'">'+esc(label)+'</label>'+html+'</div>';}
function select(key,label,opts){const c=st().cfg;return field(key,label,'<select class="inp" id="fm-'+key+'" data-fm-cfg="'+key+'">'+opts.map(o=>option(o[0],o[1],c[key])).join('')+'</select>');}
function input(key,label,placeholder,type='text'){const c=st().cfg;return field(key,label,'<input class="inp" id="fm-'+key+'" type="'+type+'" data-fm-cfg="'+key+'" value="'+esc(type==='number'&&!c[key]?'':c[key])+'" placeholder="'+esc(placeholder)+'" '+(type==='number'?'min="0" step="50" inputmode="decimal"':'maxlength="300"')+'>');}
function check(key,label){return '<label class="fm-check"><input type="checkbox" data-fm-cfg="'+key+'" '+(st().cfg[key]?'checked':'')+'><span>'+label+'</span></label>';}
function attrs(p,di,mi){return ' data-p="'+esc(p.id)+'" data-d="'+di+'"'+(mi!=null?' data-i="'+mi+'"':'');}
function btn(label,a,p,di=0,mi=null,cls='btn sm',extra=''){return '<button type="button" class="'+cls+'" data-fm="'+a+'" '+(p?attrs(p,di,mi):'')+' '+extra+'>'+label+'</button>';}
function dayName(date){const d=parseD(date);return DAYS_ES[d.getDay()].charAt(0).toUpperCase()+DAYS_ES[d.getDay()].slice(1)+' '+fmtShort(date);}

function render(){
 const s=st(),p=C.current(),c=s.cfg;
 const open=settingsOpen==null?!p:settingsOpen;
 const fr=window.FitIAFridge&&FitIAFridge.items?FitIAFridge.items():[];
 let h='<div class="fm-root"><div class="card"><div class="seg" style="margin-bottom:12px">'+
 btn('Menú del día','view',null,0,null,s.view==='dia'?'on':'','data-v="dia"')+
 btn('Menú semanal','view',null,0,null,s.view==='semana'?'on':'','data-v="semana"')+'</div>'+
 '<h3>'+(s.view==='semana'?'Tu menú semanal':'Tu menú del día')+'</h3><p class="small muted" style="margin:5px 0 10px">Recetas fit y alimentos de la base, ajustados a tus calorías, macros y límites.</p>'+
 '<details class="fm-settings" id="fmSettings" '+(open?'open':'')+'><summary>Preferencias y ajustes del menú</summary>'+
 '<div class="grid2">'+
 select('count','Número de comidas',[[3,'3 comidas'],[4,'4 comidas'],[5,'5 comidas'],[6,'6 comidas']])+
 select('diet','Preferencia',[['todo','Sin preferencia'],['mexicana','Prefiero comida mexicana'],['vegetariana','Vegetariana'],['vegana','Vegana']])+
 '</div>'+
 input('likes','Alimentos que te gustan','Ej. pollo, fresas, avena')+
 input('allergies','Alergias','Ej. cacahuate, lácteos, gluten')+
 input('avoid','Alimentos que no te gustan','Ej. brócoli, atún')+
 '<div class="grid2">'+
 select('budget','Presupuesto',[['barato','Barato'],['normal','Normal']])+
 input('weekly','Presupuesto semanal (MXN)','Sin límite','number')+
 select('time','Tiempo de cocina',[[0,'Sin límite'],[10,'Hasta 10 min'],[15,'Hasta 15 min'],[20,'Hasta 20 min'],[30,'Hasta 30 min'],[45,'Hasta 45 min']])+
 select('pantryMode','Usar lo que tengo',[['off','No'],['refri','Escáner de refri'],['despensa','Mi despensa'],['ambos','Refri y despensa']])+
 '</div>'+
 input('pantry','Mi despensa','Ej. arroz, frijoles, huevo, avena')+
 '<div class="row" style="margin:8px 0;flex-wrap:wrap;gap:6px"><button type="button" class="btn sm" data-fm="fridge">🧊 Abrir escáner de refri</button><span class="small muted">'+fr.length+' ingrediente(s) del refri</span></div>'+
 check('strictPantry','Usar solamente los ingredientes disponibles')+
 check('prep','Meal prep: cocinar solo 2 días por semana')+
 check('auto','Ajustar suavemente si un día me paso')+
 check('training','Adaptar carbohidratos a mis entrenamientos')+
 '<p class="small muted">En meal prep se repiten los platillos de cada tanda; nunca dentro del mismo día. Los alérgenos se filtran por ingredientes; revisa siempre las etiquetas.</p>'+
 '</details>'+
 '<div class="grid2" style="margin-top:12px">'+
 btn('✨ Generar con IA','generate',null,0,null,'btn primary block','data-fm-gen data-mode="ai"')+
 btn('Generar sin conexión','generate',null,0,null,'btn block','data-fm-gen data-mode="offline"')+'</div>'+
 '<div class="fm-busy note '+(C.isBusy()?'':'hidden')+'" role="status" style="margin-top:10px"><span class="spinner"></span> Preparando y ajustando tu menú…</div><div id="menuOut" class="fm-error"></div></div>';

 if(p){
   if(p.kind==='semana'&&s.weeks.length>1)h+='<label class="f" for="fmWeek">Semana</label><select class="inp" id="fmWeek" style="margin-bottom:12px">'+s.weeks.map(w=>option(w.id,fmtShort(w.days[0].date)+' – '+fmtShort(w.days[w.days.length-1].date),p.id)).join('')+'</select>';
   const di=clamp(num(p.selected),0,p.days.length-1),d=p.days[di];
   if(p.kind==='semana')h+='<div class="chips fm-days" role="tablist">'+p.days.map((x,i)=>btn(esc(DAYS_ES[parseD(x.date).getDay()].slice(0,3))+'<br><small>'+parseD(x.date).getDate()+'</small>','day',p,i,null,'chip '+(i===di?'on':''),'role="tab" aria-selected="'+(i===di)+'"')).join('')+'</div>';
   if(p.warning)h+='<div class="note warn" style="margin-bottom:10px">'+esc(p.warning)+'</div>';
   const t=sum(d.meals),T=d.target,cost=C.costDay(d),totalCost=C.costPlan(p);
   const rows=[['kcal','Calorías',T.kcal,'kcal',false],['p','Proteína',T.p,'g',false],['c','Carbohidratos',T.c,'g',false],['f','Grasa (límite)',T.lim.f,'g',true],['az','Azúcar (límite)',T.lim.az,'g',true],['na','Sodio (límite)',T.lim.na,'mg',true]];
   h+='<div class="card fm-summary"><div class="between"><h3>'+esc(dayName(d.date))+'</h3><span class="small muted">'+(d.source==='ai'?'✨ Con IA':'Sin conexión')+'</span></div>'+
   '<table class="fm-table"><thead><tr><th></th><th>Menú</th><th>Meta</th></tr></thead><tbody>'+rows.map(([k,l,goal,u,limit])=>{
     const over=limit?t[k]>goal+.1:Math.abs(t[k]-goal)>goal*.15;
     return '<tr><td>'+l+'</td><td class="'+(over?'fm-over':'')+'"><b>'+r0(t[k])+'</b> '+u+'</td><td>'+r0(goal)+' '+u+'</td></tr>';
   }).join('')+'</tbody></table>'+
   (T.notes||[]).map(n=>'<div class="small muted" style="margin-top:5px">• '+esc(n)+'</div>').join('')+
   (d.prepFrom?'<div class="small muted" style="margin-top:5px">• Meal prep: cocinado el '+esc(dayName(d.prepFrom))+'</div>':p.cfg.prep&&p.kind==='semana'?'<div class="small muted" style="margin-top:5px">• Meal prep: hoy cocinas para los siguientes días</div>':'')+
   (!C.fits(t,T)?'<div class="note warn" style="margin-top:8px">Este día se aleja de alguna meta. Cambia un platillo o regenera el día.</div>':'')+
   '<div class="fm-cost">Costo estimado: <b>'+money(cost)+' MXN</b> hoy'+(p.kind==='semana'?' · <b>'+money(totalCost)+' MXN</b> en la semana':'')+
   (num(p.cfg.weekly)>0?' · presupuesto '+money(num(p.cfg.weekly)/7*p.days.length)+' MXN':'')+'</div>'+
   '<div class="fm-legend small"><span class="fm-light green"><i></i>Encaja bien</span><span class="fm-light yellow"><i></i>Parcialmente</span><span class="fm-light red"><i></i>Se aleja</span></div>'+
   '<div class="fm-actions">'+btn(d.meals.every(m=>diaryEntry(d,m))?'✓ Día en el diario':'＋ Agregar día al diario','logday',p,di,null,'btn sm primary',d.meals.every(m=>diaryEntry(d,m))?'disabled':'')+
   btn('↻ Regenerar día','regenday',p,di,null,'btn sm','data-fm-gen')+'</div></div>';

   d.meals.forEach((m,mi)=>{
     const slot=SLOTS[m.slot]||{label:'Extra',icon:'🍽️'};
     const logged=!!diaryEntry(d,m);
     h+='<section class="card tight fm-meal '+(m.eaten?'eaten ':'')+(m.skipped?'skipped ':'')+'" data-meal="'+mi+'">'+
     '<div class="between"><span class="small muted">'+slot.icon+' '+esc(slot.label)+'</span>'+C.badge(C.mealLight(d,m,p.cfg))+'</div>'+
     '<h3 style="margin:7px 0 5px">'+esc(m.name)+'</h3><div class="small">'+C.macro(m.n)+'</div>'+
     '<div class="small muted" style="margin-top:4px">'+(m.kind==='restaurante'?esc(m.chain)+' · '+esc(m.serving||'1 porción')+(m.estimated?' · valores estimados':''):(r1(m.q)+' porción · '+r0(m.g)+' g'+(m.min?' · '+m.min+' min':'')+' · ~'+money(m.cost)+' MXN'))+'</div>'+
     (m.kind==='restaurante'?'<div class="fm-mods">'+C.MODS.map(([k,l])=>'<label><input type="checkbox" data-fm-mod="'+k+'" '+attrs(p,di,mi)+' '+(m.mods&&m.mods[k]?'checked':'')+'> '+l+'</label>').join('')+'</div><div class="small muted">Modificaciones aproximadas.</div>':'')+
     '<div class="fm-actions">'+
     btn('↻ Cambiar platillo','swap',p,di,mi)+
     btn('🍴 Comer fuera','out',p,di,mi)+
     btn(logged?'✓ En el diario':'＋ Agregar al diario','log',p,di,mi,'btn sm',logged?'disabled':'')+
     btn(m.eaten?'✓ Comido':'Marcar como comido','eaten',p,di,mi,'btn sm '+(m.eaten?'primary':''),'aria-pressed="'+!!m.eaten+'"')+
     '</div><details class="fm-more"><summary>Ingredientes y más opciones</summary>'+
     (m.kind!=='restaurante'?'<ul>'+m.baseIngs.map(([n,g])=>'<li>'+esc(n)+': '+r0(g*m.q)+' g</li>').join('')+'</ul>':'')+
     '<div class="fm-actions">'+(m.kind!=='restaurante'?btn('Ver preparación','steps',p,di,mi):'')+
     btn(m.liked?'♥ Me gusta':'♡ Me gusta','like',p,di,mi,'btn sm','aria-pressed="'+!!m.liked+'"')+
     btn(m.skipped?'Omitido · deshacer':'Omitir platillo','skip',p,di,mi,'btn sm')+'</div></details></section>';
   });
   const week=p.kind==='semana';
   h+='<div class="card"><h3>'+(week?'Tu semana':'Organiza tus comidas')+'</h3><div class="fm-actions">'+
   btn(week?'🛒 Lista de compras de la semana':'🛒 Lista de compras','shop',p,di)+
   btn('🍱 Preparar tuppers','prep',p,di)+
   btn(week?'↻ Regenerar semana':'↻ Regenerar menú','regen',p,di,null,'btn sm','data-fm-gen')+
   btn(week?'📋 Copiar a la próxima semana':'📋 Copiar al día siguiente','copy',p,di)+
   '</div></div>';
 }else{
   h+='<div class="empty">Genera tu '+(s.view==='semana'?'semana':'día')+' para ver aquí tus comidas.</div>';
 }
 h+='<div class="card"><div class="fm-actions" style="margin-top:0">'+btn('😋 Tengo antojo de…','craving')+(s.view==='semana'?btn('✏️ Planificador manual','manual'):'')+btn('📍 ¿Qué pido aquí?','pick')+btn('🛒 Ver lista del súper','shopall')+'</div></div>';

 if(!p&&S.mealPlan&&Array.isArray(S.mealPlan.dias)){
   h+='<details class="card"><summary>Menú anterior: '+esc(S.mealPlan.titulo||'Tu menú')+'</summary>'+S.mealPlan.dias.map(d=>'<h3 style="margin-top:10px">'+esc(d.dia||'Día')+'</h3>'+(d.comidas||[]).map(c=>'<p class="small">'+esc(c.tipo)+': '+esc(c.nombre)+' · '+r0(num(c.kcal))+' kcal</p>').join('')).join('')+'</details>';
 }
 const tastes=Object.entries(s.taste);
 if(tastes.length)h+='<details class="card fm-learn"><summary>Mis gustos aprendidos ('+tastes.length+')</summary>'+tastes.sort((a,b)=>b[1].score-a[1].score).map(([k,t])=>'<div class="between fm-taste"><span class="small">'+esc(t.name)+' · <span class="muted">'+(t.score<=-2?'No volver a sugerir':t.score<0?'Sugerir menos':t.score>0?'Te gusta':'Neutral')+'</span></span><button class="btn sm ghost" data-fm="forget" data-v="'+esc(k)+'">Quitar</button></div>').join('')+'</details>';
 h+='<p class="small muted">Las cantidades y los costos son aproximados. Si eres menor de edad, revisa tu alimentación con un médico o nutriólogo.</p></div>';
 return h;
}

function refresh(){
 const y=window.scrollY,root=$('.fm-root');
 if(root)root.outerHTML=render();else window.render();
 window.scrollTo({top:y});
}
function aisle(name){
 const n=norm(name);
 if(/^agua/.test(n))return 'Despensa y aceites';
 if(/leche de|crema de (cacahuate|almendra)|coco rallado|atun|sardina|hummus/.test(n))return 'Despensa y aceites';
 if(/huevo|clara de|leche|yogur|queso|panela|cottage|requeson|kefir|tofu|mantequilla|crema acida/.test(n))return 'Lácteos, huevo y refrigerados';
 if(/tortilla de nopal|tortilla|cebada|mijo|tostada|pan |pan$|pan integral|pan arabe|panecillo|bolillo|fideos|bulgur|arroz|avena|pasta|quinoa|cuscus|galleta|granola|tortitas|nixtamal|frijol|lenteja|garbanzo|alubia/.test(n))return 'Granos, leguminosas y panadería';
 if(/pollo|pechuga|bistec|\bres\b|pavo|salmon|camaron|pescado|carne|cerdo|lomo|jamon/.test(n))return 'Carnes y pescados';
 if(/aguacate|jitomate|tomate|cebolla|espinaca|nopal|calabac|brocoli|pepino|lechuga|platano|manzana|fresa|mango|papaya|limon|chile|camote|\bpapa\b|zanahoria|cilantro|pimiento|pera|naranja|mandarina|pina|sandia|melon|frambuesa|moras|arandano|uva|kiwi|durazno|ciruela|guayaba|tuna|jicama|berenjena|perejil|jengibre|albahaca|tamarindo|acelga|champinon|\bcol\b|repollo|apio|ajo|chayote|ejote|coliflor|elote|chicharo|datil/.test(n))return 'Frutas y verduras';
 if(/tahini|miso|aceituna|harina|aceite|cacahuate|almendra|nuez|nueces|canela|\bsal\b|salsa|miel|cafe|cacao|cocoa|chia|semillas|linaza|pepitas|palomitas|chocolate|proteina|edamame/.test(n))return 'Despensa y aceites';
 return typeof guessAisle==='function'?guessAisle(name):'Otros';
}
function shopping(p){
 const map=new Map();
 p.days.forEach(d=>d.meals.forEach(m=>{
   if(m.kind==='restaurante'||m.skipped)return;
   if(p.shoppingSkipEaten&&m.eaten)return;
   (m.baseIngs||[]).forEach(([name,g])=>{
     if(/^agua( natural)?$/i.test(norm(name).trim()))return;
     const key=norm(name).trim();
     if(!map.has(key))map.set(key,{key,name,grams:0,aisle:aisle(name)});
     map.get(key).grams+=num(g)*num(m.q,1);
   });
 }));
 return [...map.values()].map(x=>{
   const needed=r1(x.grams);
   const available=Math.max(0,num((p.shoppingHome||{})[x.key]));
   const grams=r1(Math.max(0,needed-available));
   return {...x,needed,available,grams,cost:C.priceKg(x.name)*grams/1000};
 }).sort((a,b)=>a.aisle.localeCompare(b.aisle,'es')||a.name.localeCompare(b.name,'es'));
}
function shopAmount(g){return g>=1000?r1(g/1000)+' kg':r0(g)+' g';}
function fridgeAmount(name){
 const items=window.FitIAExpiry?FitIAExpiry.list():[];
 return items.filter(x=>{
   if(x.date&&x.left<0)return false;
   const a=norm(x.name).trim(),b=norm(name).trim();
   return a===b||C.hasIng(name,[x.name]);
 }).map(x=>{
   const m=String(x.quantity||'').trim().match(/^(\d+(?:[.,]\d+)?)\s*(kg|kilos?|g|gr|gramos?|ml|l|litros?)\.?$/i);
   let grams=null;
   if(m){grams=Number(m[1].replace(',','.'));if(/^(kg|kilos?|l|litros?)$/i.test(m[2]))grams*=1000;}
   return {...x,grams};
 });
}
function openShop(p){
 const sh=openSheet('🛒 Lista de compras','<div id="fmShop"></div>');
 const body=$('#fmShop',sh.el);
 let showHome=false;
 function draw(){
   const items=shopping(p),groups=new Map(),done=p.shoppingDone||(p.shoppingDone={});
   const home=p.shoppingHome||{},extras=Array.isArray(p.shoppingExtras)?p.shoppingExtras:[];
   const visible=items.filter(x=>x.grams>0);
   visible.forEach(x=>{if(!groups.has(x.aisle))groups.set(x.aisle,[]);groups.get(x.aisle).push(x);});
   const remaining=visible.filter(x=>!done[x.key]);
   const fridge=items.filter(x=>fridgeAmount(x.name).some(f=>f.grams!=null&&f.grams>0));
   body.innerHTML='<p class="small muted">'+fmtShort(p.days[0].date)+(p.days.length>1?' – '+fmtShort(p.days[p.days.length-1].date):'')+' · '+visible.length+' ingredientes · ~'+money(visible.reduce((a,x)=>a+x.cost,0))+' MXN. No incluye comidas fuera.</p>'+
   '<div class="card tight"><label class="fm-check"><input type="checkbox" id="fmSkipEaten" '+(p.shoppingSkipEaten?'checked':'')+'><span>Excluir comidas que ya comí</span></label>'+
   '<p class="small muted">Total pendiente: ~'+money(remaining.reduce((a,x)=>a+x.cost,0))+' MXN · '+remaining.length+' ingredientes por comprar.</p>'+
   '<button type="button" class="btn sm" id="fmHomeToggle">'+(showHome?'Ocultar cantidades en casa':'Restar lo que ya tengo en casa')+'</button></div>'+
   (showHome?'<div class="card tight"><h3>Cantidades que ya tienes</h3><p class="small muted">Escribe los gramos disponibles. Solo se descuentan de esta lista.</p>'+
   (fridge.length?'<button type="button" class="btn sm block" id="fmUseFridge">Usar cantidades registradas en el refri</button>':'')+
   items.map(x=>{const f=fridgeAmount(x.name);return '<div class="fm-shop" style="margin-top:10px;gap:8px"><span style="flex:1">'+esc(x.name)+'<small style="display:block;color:var(--muted)">Necesitas '+shopAmount(x.needed)+(f.length?' · En casa: '+esc(f.map(y=>y.name+(y.quantity?' ('+y.quantity+')':'')).join(', ')):'')+'</small></span><div class="row" style="width:125px;flex:none;gap:6px"><input class="inp" style="min-width:0" type="number" inputmode="decimal" min="0" max="100000" step="any" aria-label="Gramos en casa de '+esc(x.name)+'" data-shome="'+esc(x.key)+'" value="'+(home[x.key]?home[x.key]:'')+'" placeholder="0"><small>g</small></div></div>';}).join('')+
   (Object.keys(home).length?'<button type="button" class="btn sm ghost block" id="fmClearHome" style="margin-top:10px">Quitar todos los descuentos</button>':'')+'</div>':'')+
   (visible.length?[...groups].map(([a,xs])=>'<div class="section-title"><h2>'+esc(a)+'</h2></div><div class="card tight">'+xs.map(x=>'<label class="fm-shop"><input type="checkbox" data-shop="'+esc(x.key)+'" '+(done[x.key]?'checked':'')+'><span class="'+(done[x.key]?'done':'')+'">'+esc(x.name)+(x.available?'<small style="display:block;color:var(--muted)">Descontados '+shopAmount(Math.min(x.available,x.needed))+' que tienes</small>':'')+'</span><b>'+shopAmount(x.grams)+'</b></label>').join('')+'</div>').join(''):'<p class="empty">No hay ingredientes que comprar.</p>')+
   (items.some(x=>x.grams===0)?'<p class="small muted">Ya tienes suficiente de: '+esc(items.filter(x=>x.grams===0).map(x=>x.name).join(', '))+'.</p>':'')+
   '<div class="section-title"><h2>Otros productos</h2></div><div class="card tight">'+
   extras.map(x=>'<div class="row" style="gap:8px"><label class="fm-shop" style="flex:1"><input type="checkbox" data-sextra="'+esc(x.id)+'" '+(x.done?'checked':'')+'><span class="'+(x.done?'done':'')+'">'+esc(x.name)+'</span></label><button type="button" class="btn sm ghost" data-sremove="'+esc(x.id)+'" aria-label="Quitar '+esc(x.name)+'">✕</button></div>').join('')+
   '<div class="row" style="gap:6px;margin-top:8px"><input class="inp" id="fmExtra" maxlength="100" placeholder="Ej. servilletas, leche…" aria-label="Agregar otro producto"><button type="button" class="btn sm" id="fmExtraAdd">Agregar</button></div></div>'+
   '<div class="grid2" style="margin-top:12px"><button type="button" class="btn" id="fmCopyShop">Copiar pendientes</button><button type="button" class="btn primary" id="fmShareShop" '+(navigator.share?'':'hidden')+'>Compartir lista</button></div>';
   const redraw=()=>{const sc=body.closest('.body');const y=sc?sc.scrollTop:0;draw();if(sc)sc.scrollTop=y;};
   $$('[data-shop]',body).forEach(el=>el.onchange=()=>{done[el.dataset.shop]=el.checked;save();redraw();});
   $('#fmSkipEaten',body).onchange=e=>{p.shoppingSkipEaten=e.target.checked;save();redraw();};
   $('#fmHomeToggle',body).onclick=()=>{showHome=!showHome;redraw();};
   $$('[data-shome]',body).forEach(el=>el.onchange=()=>{
     const v=el.value===''?0:Number(el.value);
     if(!Number.isFinite(v)||v<0||v>100000){toast('Escribe una cantidad válida en gramos');redraw();return;}
     p.shoppingHome=p.shoppingHome||{};
     if(v)p.shoppingHome[el.dataset.shome]=v;else delete p.shoppingHome[el.dataset.shome];
     save();redraw();
   });
   if($('#fmUseFridge',body))$('#fmUseFridge',body).onclick=()=>{
     p.shoppingHome=p.shoppingHome||{};
     fridge.forEach(x=>p.shoppingHome[x.key]=fridgeAmount(x.name).reduce((a,f)=>a+(f.grams||0),0));
     save();redraw();toast('Cantidades del refri aplicadas');
   };
   if($('#fmClearHome',body))$('#fmClearHome',body).onclick=()=>{p.shoppingHome={};save();redraw();};
   const addExtra=()=>{
     const v=$('#fmExtra',body).value.trim();if(!v){toast('Escribe el producto que quieres agregar');return;}
     p.shoppingExtras=Array.isArray(p.shoppingExtras)?p.shoppingExtras:[];
     if(p.shoppingExtras.length>=100){toast('La lista alcanzó el máximo de productos');return;}
     p.shoppingExtras.push({id:uid(),name:v,done:false});save();redraw();
   };
   $('#fmExtraAdd',body).onclick=addExtra;
   $('#fmExtra',body).onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addExtra();}};
   $$('[data-sextra]',body).forEach(el=>el.onchange=()=>{const x=p.shoppingExtras.find(x=>x.id===el.dataset.sextra);if(x)x.done=el.checked;save();redraw();});
   $$('[data-sremove]',body).forEach(el=>el.onclick=()=>{p.shoppingExtras=p.shoppingExtras.filter(x=>x.id!==el.dataset.sremove);save();redraw();});
   const pendingText=()=>{
     const lines=['Lista de compras · FitIA'];
     groups.forEach((xs,a)=>{const left=xs.filter(x=>!done[x.key]);if(left.length)lines.push('',' '+a,...left.map(x=>'- '+x.name+': '+shopAmount(x.grams)));});
     const ex=(p.shoppingExtras||[]).filter(x=>!x.done);
     if(ex.length)lines.push('',' Otros productos',...ex.map(x=>'- '+x.name));
     return lines.length===1?'':lines.map(l=>l.startsWith(' ')&&!l.startsWith(' - ')?l.trim():l).join('\n');
   };
   $('#fmCopyShop',body).onclick=async()=>{
     const text=pendingText();if(!text){toast('No quedan productos pendientes');return;}
     try{await navigator.clipboard.writeText(text);toast('Lista copiada');}
     catch(_){
       const copy=openSheet('Copiar lista','<textarea class="inp" rows="12" readonly aria-label="Lista de compras">'+esc(text)+'</textarea>');
       const ta=$('textarea',copy.el);ta.focus();ta.select();
     }
   };
   $('#fmShareShop',body).onclick=async()=>{
     const text=pendingText();if(!text){toast('No quedan productos pendientes');return;}
     try{await navigator.share({title:'Lista de compras',text});}
     catch(e){if(e.name!=='AbortError')toast('No se pudo compartir. Usa Copiar pendientes.');}
   };
 }
 draw();
}
function similarity(a,b){
 return 2*Math.pow((a.kcal-b.kcal)/Math.max(80,b.kcal),2)+
 1.5*Math.pow((a.p-b.p)/Math.max(8,b.p),2)+
 Math.pow((a.c-b.c)/Math.max(10,b.c),2)+
 Math.pow((a.f-b.f)/Math.max(5,b.f),2);
}
async function swap(p,di,mi){
 try{await C.load();}catch(e){toast('No se pudieron cargar las recetas');return;}
 const d=p.days[di],old=d.meals[mi],cfg=p.cfg;
 const currentCfg=Object.assign({},cfg,{allergies:[cfg.allergies,st().cfg.allergies].filter(Boolean).join(', '),avoid:[cfg.avoid,st().cfg.avoid].filter(Boolean).join(', ')});
 const counts=new Map();
 p.days.forEach((x,j)=>{if(j!==di)x.meals.forEach(m=>counts.set(m.fam,(counts.get(m.fam)||0)+1));});
 const sameDay=new Set(d.meals.map(m=>m.fam));
 const pool=C.allowed(currentCfg).filter(it=>{
   const ok=old.slot==='extra'?true:C.slotOK(it,old.slot);
   return ok&&!sameDay.has(it.fam);
 });
 const before=C.costPlan(p),budget=num(cfg.weekly)>0?num(cfg.weekly)/7*p.days.length:0;
 const rest=sum(d.meals.filter((_,j)=>j!==mi));
 let opts=pool.map(it=>{
   const q=C.initialQ(it,old.n.kcal),m=C.meal(it,old.slot,q);
   const total=add(clone(rest),m.n);
   let score=similarity(m.n,old.n)+Math.max(0,C.dayLoss(total,d.target)-C.dayLoss(sum(d.meals),d.target))*.8;
   if(counts.has(it.fam))score+=counts.get(it.fam)>=2?100:3;
   if(budget&&before-num(old.cost)+m.cost>budget+.5)score+=100;
   score-=Math.min(5,C.taste(it).score||0)*.08;
   return {m,score};
 }).filter(x=>x.score<100).sort((a,b)=>a.score-b.score);
 // Prefer unused dishes across the week.
 const stop=new Set(['con','de','del','la','el','y','en','a','al','los','las','fit']);
 const nameTokens=n=>new Set(norm(n).replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w&&!stop.has(w)));
 const oldTokens=nameTokens(old.name);
 opts.forEach(x=>{
   const nt=nameTokens(x.m.name);
   const inter=[...nt].filter(w=>oldTokens.has(w)).length;
   const union=new Set([...nt,...oldTokens]).size||1;
   const sim=inter/union;
   if(sim>=.5)x.score+=.8+sim;
 });
 opts.sort((a,b)=>a.score-b.score);
 const unused=opts.filter(x=>!counts.has(x.m.fam));
 if(unused.length)opts=unused;
 if(!opts.length){toast('No hay otro platillo compatible con tus restricciones y presupuesto');return;}
 const best=opts.slice(0,8);
 // Direct swap: choose among the closest matches.
 const chosen=best[Math.floor(Math.random()*Math.min(3,best.length))].m;
 if(replace(p,di,mi,chosen,true)){
   toast('Platillo cambiado: '+chosen.name);
 }
}
async function run(kind,mode,opts={}){
 if(C.isBusy())return;
 try{
   const p=await C.generate(kind,mode,opts);
   if(p){settingsOpen=false;refresh();toast(p.warning||'Menú listo ✅');}
 }catch(e){
   console.error(e);
   refresh();
   const out=$('#menuOut');if(out)out.innerHTML='<div class="note warn" style="margin-top:10px">'+esc(e.message||'No se pudo crear el menú')+'</div>';
 }
}
function saveCfg(el){
 const c=st().cfg,k=el.dataset.fmCfg;
 if(el.type==='checkbox')c[k]=el.checked;
 else if(el.type==='number'||['count','time'].includes(k))c[k]=Math.max(0,num(el.value));
 else c[k]=el.value;
 if(k==='count'&&!COUNTS[c[k]])c[k]=5;
 save();
}
async function copy(p,di){
 const s=st();
 if(p.kind==='semana'){
   const cp=clone(p),n=7;
   const start=addDays(p.days[0].date,n);
   if(s.weeks.some(w=>w.days[0].date===start)){
     if(!await confirmBox('Ya existe un menú para la próxima semana. ¿Reemplazarlo con esta copia?','Reemplazar'))return;
   }
   cp.id=uid();cp.start=start;cp.created=Date.now();cp.selected=0;cp.shoppingDone={};cp.prepDone=[];cp.shoppingHome={};cp.warning='';
   cp.days.forEach(d=>{
     d.date=addDays(d.date,n);if(d.prepFrom)d.prepFrom=addDays(d.prepFrom,n);
     d.meals.forEach(m=>{m.id=uid();m.eaten=false;m.skipped=false;m.logged=null;});
     d.target=C.targets(d.date,cp.cfg);
   });
   s.weeks=s.weeks.filter(w=>w.days[0].date!==start);
   s.weeks.push(cp);
   while(s.weeks.length>6)s.weeks.shift();
   s.weekId=cp.id;s.view='semana';save();
   await C.sync();refresh();toast('Menú copiado a la próxima semana');
 }else{
   const cp=clone(p);cp.id=uid();cp.start=addDays(p.days[0].date,1);cp.shoppingDone={};cp.prepDone=[];cp.shoppingHome={};
   cp.days.forEach(d=>{d.date=cp.start;d.meals.forEach(m=>{m.id=uid();m.eaten=false;m.skipped=false;m.logged=null;});d.target=C.targets(d.date,cp.cfg);});
   s.plans.dia=cp;save();await C.sync();refresh();toast('Menú copiado al día siguiente');
 }
}

/* Tengo antojo de… */
function findDB(name){
 if(typeof name!=='string')return null;
 if(C.db.has(name))return C.db.get(name);
 const n=norm(name).trim();
 for(const f of C.db.values())if(norm(f.n)===n)return f;
 const tk=C.tokens(name);
 if(!tk.length)return null;
 let best=null,bs=Infinity;
 for(const f of C.db.values()){
   const ft=C.tokens(f.n);
   if(tk.every(w=>ft.includes(w))){
     const score=ft.length-tk.length+f.n.length/1000;
     if(score<bs){bs=score;best=f;}
   }
 }
 return best;
}
function cravingMeal(name,parts,steps){
 const n=zero(),ings=[];let g=0;
 for(const [f,gr] of parts){add(n,f.nut,gr/100);ings.push({n:f.n,g:gr});g+=gr;}
 if(!ings.length||n.kcal<=0)return null;
 const it=C.makeItem({id:'craving-'+uid(),name,kind:'antojo',slots:['col'],min:15,base:n,g,ings,tags:[],steps:steps||[]});
 const meal=C.meal(it,'extra',1);meal.craving=true;meal.steps=(steps||[]).slice(0,8).map(x=>String(x).slice(0,300));
 return meal;
}
function fitCraving(m,rem){
 const T=rem.T,t=rem.n;
 if(!m)return null;
 let max=3;
 if(t.kcal>0){
   // Keep the craving to a reasonable meal and within what remains.
   const desired=Math.min(t.kcal,Math.max(180,Math.min(650,T.kcal*.3)));
   let q=clamp(m.q||1,.1,3);
   if(m.n.kcal>desired)q*=desired/m.n.kcal;
   if(t.f>0&&m.base.f*q>t.f)q=t.f/m.base.f;
   if(t.az>0&&m.base.az*q>t.az)q=t.az/m.base.az;
   if(t.na>0&&m.base.na*q>t.na)q=t.na/m.base.na;
   max=Math.max(0,max);
   C.setQ(m,Math.max(.05,Math.floor(Math.min(q,max)*100)/100));
 }else{
   C.setQ(m,Math.min(m.q,150/Math.max(1,m.base.kcal)));
 }
 return m;
}
async function makeCraving(text){
 await C.load();
 const cfg=st().cfg,rem=C.remainingToday();
 let result=null,source='offline',note='';
 const allowed=C.allowed(Object.assign({},cfg,{time:0,budget:'normal',strictPantry:false,pantryMode:'off'}));
 const tk=C.tokens(text).filter(w=>!['tengo','antojo','de','algo','quiero','comer','unos','unas','un','una'].includes(w));
 const synonyms={taco:['tortilla'],tacos:['tortilla'],pizza:['pizza','pita','pan'],hamburguesa:['hamburguesa','carne'],burger:['hamburguesa','carne'],dulce:['chocolate','platano','datiles'],chocolate:['cocoa','cacao','chocolate'],helado:['helado','yogurt','yogur'],pasta:['pasta'],papas:['papa'],sushi:['arroz','salmon','pescado'],hotdog:['salchicha'],antojito:['tortilla','tostada'],sandwich:['torta','sandwich'],sanduche:['torta'],japones:['japonesa'],asiatico:['asiatica'],italiano:['italiana'],mediterraneo:['mediterranea'],malteada:['licuado'],airfryer:['air'],freidora:['air']};
 const expanded=[...tk];tk.forEach(w=>{if(synonyms[w])expanded.push(...synonyms[w]);});
 const ranked=allowed.map(it=>{
   let score=0;
   const nm=it._craveName||(it._craveName=' '+norm(it.name).replace(/[^a-z0-9]+/g,' ')+' ');
   const tg=it._craveTags||(it._craveTags=norm((it.tags||[]).join(' ')));
   expanded.forEach(w=>{
     if(nm.includes(' '+w))score+=5;
     else if(nm.includes(w))score+=3;
     else if(tg.includes(w))score+=3;
     else if(it.search.includes(w))score+=1;
   });
   if(score>0&&it.kind==='receta')score+=.6;
   return {it,score:score+(C.taste(it).score||0)*.1+Math.random()*.2};
 }).sort((a,b)=>b.score-a.score);
 if(getOpenAIKey()&&isOnline()){
   try{
     // Provide a compact, relevant ingredient database.
     const manifest=await C.cachedJSON('recetas/manifest.json');
     const names=new Set(manifest.foods.map(f=>f.n));
     FOODS.filter(f=>['Tortillas y panes','Cereales y granos','Leguminosas','Carnes y aves','Pescados y mariscos','Huevos y lácteos','Frutas','Verduras','Frutos secos'].includes(f.c)).forEach(f=>names.add(f.n));
     const ingredients=[...names].map(n=>C.db.get(n)).filter(f=>f&&!C.excluded(f.n,cfg)&&C.dietOK(f.n,[],cfg));
     const data=await C.ask('Crea una versión fit de un antojo para una persona. Usa únicamente alimentos exactos de la lista ingrediente. No calcules macros inventados: devuelve ingredientes y gramos. Responde SOLO JSON: {"nombre":"...","ingredientes":[{"alimento":"nombre exacto","gramos":100}],"pasos":["..."]}.',
       {antojo:text.slice(0,200),restanteHoy:Object.fromEntries(Object.entries(rem.n).map(([k,v])=>[k,r0(Math.max(0,v))])),dieta:cfg.diet,evitar:[...list(cfg.allergies),...list(cfg.avoid)],ingredientes:ingredients.map(f=>f.n),ideasRelacionadas:ranked.slice(0,6).map(x=>x.it.name)});
     const parts=[];let invalid=false;
     if(!Array.isArray(data.ingredientes)||!data.ingredientes.length||data.ingredientes.length>12)invalid=true;
     else data.ingredientes.forEach(x=>{
       const f=x&&findDB(String(x.alimento||x.nombre||x.n||''));
       const g=num(x&&(x.gramos??x.g));
       if(!f||g<=0||g>600||C.excluded(f.n,cfg)||!C.dietOK(f.n,[],cfg))invalid=true;
       else parts.push([f,g]);
     });
     if(invalid)throw new Error('invalid');
     result=cravingMeal(String(data.nombre||('Versión fit: '+text)).slice(0,100),parts,Array.isArray(data.pasos)?data.pasos:[]);
     if(!result)throw new Error('invalid');
     source='ai';
   }catch(e){note='No se pudo validar una respuesta de IA; se muestra una opción de la biblioteca.';}
 }else note='Opción de la biblioteca, creada sin conexión.';
 if(!result){
   const pick=ranked[0]&&ranked[0].it;
   if(!pick)throw new Error('No hay opciones compatibles con tus restricciones.');
   result=C.meal(pick,'extra',1);result.craving=true;result.steps=pick.steps||[];
 }
 fitCraving(result,rem);
 return {m:result,source,note,rem};
}
function cravingSheet(){
 const sh=openSheet('😋 Tengo antojo de…','<div id="fmCrave"></div>');
 const body=$('#fmCrave',sh.el);
 let text='',res=null,working=false,error='',used=false;
 function draw(){
   body.innerHTML='<label class="f" for="fmCraveText">¿Qué se te antoja?</label><input class="inp" id="fmCraveText" maxlength="200" placeholder="Ej. tacos al pastor, pizza, algo de chocolate" value="'+esc(text)+'">'+
   '<button class="btn primary block" id="fmCraveGo" style="margin-top:10px" '+(working?'disabled':'')+'>'+(working?'Preparando…':'Crear versión fit')+'</button>'+
   (error?'<p class="note warn">'+esc(error)+'</p>':'');
   if(res){
     const m=res.m,t=res.rem.n;
     body.insertAdjacentHTML('beforeend','<div class="card tight" style="margin-top:12px"><div class="between"><h3>'+esc(m.name)+'</h3>'+C.badge(C.light(m.n,{kcal:Math.min(Math.max(t.kcal,0),Math.max(m.n.kcal,180)),p:Math.max(0,Math.min(t.p,Math.max(m.n.p,12))),c:Math.max(0,Math.min(t.c,Math.max(m.n.c,20))),f:Math.max(0,t.f),az:Math.max(0,t.az),na:Math.max(0,t.na)}))+'</div>'+
     '<p class="small">'+C.macro(m.n)+'</p><p class="small muted">'+esc(res.note||'✨ Creado con IA; macros calculados con la base de alimentos.')+' ~'+money(m.cost)+' MXN</p>'+
     (t.kcal<=0?'<p class="note warn">Ya alcanzaste tu meta de hoy. Si tienes hambre, puedes reemplazar una comida pendiente del menú.</p>':'')+
     '<ul class="small">'+m.baseIngs.map(([n,g])=>'<li>'+esc(n)+': '+r0(g*m.q)+' g</li>').join('')+'</ul>'+
     (m.steps&&m.steps.length?'<ol class="small">'+m.steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>':'')+
     '<div class="fm-actions"><button class="btn sm" id="fmCraveMenu" '+(used?'disabled':'')+'>＋ Agregar al menú</button><button class="btn sm primary" id="fmCraveDiary" '+(used?'disabled':'')+'>＋ Agregar al diario</button></div></div>');
   }
   const inp=$('#fmCraveText',body);inp.oninput=()=>{text=inp.value;};
   const go=async()=>{
     text=inp.value.trim();if(!text){toast('Escribe qué se te antoja');return;}
     working=true;error='';res=null;used=false;draw();
     try{res=await makeCraving(text);}catch(e){error=e.message;}
     working=false;if(sh.el.isConnected)draw();
   };
   $('#fmCraveGo',body).onclick=go;
   inp.onkeydown=e=>{if(e.key==='Enter')go();};
   if(res){
     $('#fmCraveDiary',body).onclick=()=>{
       const m=clone(res.m);m.slot=defaultMeal()==='snacks'?'col2':defaultMeal();
       addFoodEntry(dkey(),entry(m));used=true;sh.close();toast('Antojo agregado al diario');window.render();
     };
     $('#fmCraveMenu',body).onclick=()=>{
       let p=C.current();
       let targets=C.allPlans().flatMap(pl=>pl.days.map((d,di)=>({pl,d,di}))).filter(x=>x.d.date===dkey());
       if(p)targets.sort((a,b)=>(a.pl===p?-1:0)-(b.pl===p?-1:0));
       if(!targets.length){toast('Primero genera un menú para hoy');return;}
       const target=targets[0],d=target.d;
       const choose=openSheet('Agregar antojo al menú','<p class="small muted">Elige una comida para reemplazar o agrégalo como extra.</p>'+
         d.meals.map((m,i)=>'<button class="btn block fm-choice" data-cm="'+i+'" '+(m.eaten?'disabled':'')+'>'+esc((SLOTS[m.slot]||{label:'Extra'}).label)+' · '+esc(m.name)+'</button>').join('')+
         '<button class="btn primary block fm-choice" data-cm="extra">＋ Agregar como extra</button>');
       $$('[data-cm]',choose.el).forEach(b=>b.onclick=()=>{
         const m=clone(res.m);m.id=uid();m.manual=true;
         if(d.meals.some((x,j)=>x.fam===m.fam&&String(j)!==b.dataset.cm)){toast('Ese platillo ya está en este día');return;}
         if(b.dataset.cm==='extra'){m.slot='extra';d.meals.push(m);save();refresh();}
         else replace(target.pl,target.di,+b.dataset.cm,m,true);
         used=true;choose.close();sh.close();openMenu(target.pl.kind);target.pl.selected=target.di;
         if(target.pl.kind==='semana')st().weekId=target.pl.id;
         refresh();toast('Antojo agregado al menú');
       });
     };
   }
 }
 draw();
}
function openMenu(kind='semana'){
 closeAllSheets();st().view=kind==='dia'?'dia':'semana';save();IA_TAB='menu';go('ia');
}
function hub(){
 const items=[['craving','😋','Tengo antojo de…','Versión fit de lo que quieras comer'],['pick','🍴','¿Qué pido aquí?','Las 3 mejores opciones de un restaurante'],['week','🗓️','Mi menú semanal','Planea tus comidas y lista de compras'],...(C.hubItems||[])];
 const groups=[['Entrenamiento y progreso',['chat','strength','boxing','body','rest','report','muscles','gymcalc']],['Alimentación',['prep','expiry','water','quickfood','week','craving','pick','nearby']],['Recuperación',['sleep','deload']],['Organización',['reminders','supplements','export']]];
 const fav=Array.isArray(S.coachFavorites)?S.coachFavorites:[];
 const item=([a,e,t,d],group)=>'<div class="fm-hub-wrap" data-hub-item="'+esc(a)+'" style="position:relative;min-width:0"><button type="button" class="card fm-hub-item" data-fm="'+a+'" style="width:100%;height:100%"><span aria-hidden="true">'+e+'</span><b>'+esc(t)+'</b><small>'+esc(d)+'</small></button>'+
 '<button type="button" data-hub-fav="'+a+'" aria-label="'+(fav.includes(a)?'Quitar de favoritos: ':'Agregar a favoritos: ')+esc(t)+'" aria-pressed="'+fav.includes(a)+'" style="position:absolute;right:5px;top:5px;width:36px;height:36px;border:0;border-radius:50%;background:transparent;color:var(--acc);font-size:22px;cursor:pointer">'+ (fav.includes(a)?'★':'☆')+'</button></div>';
 const section=(title,xs)=>xs.length?'<section data-hub-section><h2 class="fm-hub-title">'+title+'</h2><div class="fm-hub">'+xs.map(x=>item(x,title)).join('')+'</div></section>':'';
 const result='<h1>Coach 🧠</h1><p class="sub">Tus herramientas para comer, entrenar y mejorar.</p><div id="coachHub"><input id="coachHubSearch" class="inp" type="search" placeholder="Buscar una herramienta…" aria-label="Buscar herramientas de Coach" value="'+esc(hubQuery)+'">'+
 section('⭐ Mis favoritos',fav.map(k=>items.find(x=>x[0]===k)).filter(Boolean))+
 groups.map(([title,keys])=>section(title,keys.map(k=>items.find(x=>x[0]===k)).filter(Boolean))).join('')+
 '<p class="empty hidden" id="coachHubEmpty">No hay herramientas que coincidan con tu búsqueda.</p></div>';
 queueMicrotask(filterHub);return result;
}
let hubQuery='';
function filterHub(){
 const root=document.getElementById('coachHub');if(!root)return;
 const q=norm(hubQuery).trim();let count=0;
 root.querySelectorAll('[data-hub-section]').forEach(sec=>{
   let visible=0;
   sec.querySelectorAll('[data-hub-item]').forEach(el=>{
     const title=sec.querySelector('h2').textContent;
     const show=!q||q.split(/\s+/).every(w=>norm(el.textContent+' '+title).includes(w));
     el.hidden=!show;if(show)visible++;
   });
   sec.hidden=!visible;count+=visible;
 });
 const empty=document.getElementById('coachHubEmpty');if(empty)empty.hidden=!!count;
}
document.addEventListener('input',e=>{if(e.target.id==='coachHubSearch'){hubQuery=e.target.value;filterHub();}});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-hub-fav]');if(!b)return;
 const k=b.dataset.hubFav,fav=Array.isArray(S.coachFavorites)?S.coachFavorites.slice():[];
 S.coachFavorites=fav.includes(k)?fav.filter(x=>x!==k):[...fav,k];
 save();const y=window.scrollY;window.render();filterHub();window.scrollTo({top:y});
});

document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-fm]');if(!b||b.disabled)return;
 const a=b.dataset.fm,s=st(),p=b.dataset.p?C.allPlans().find(x=>x.id===b.dataset.p):C.current();
 const di=num(b.dataset.d),mi=b.dataset.i!=null?num(b.dataset.i):null;
 const d=p&&p.days[di],m=d&&mi!=null?d.meals[mi]:null;
 try{
   if(C.actions&&C.actions[a]){await C.actions[a](b);return;}
   switch(a){
     case 'view':s.view=b.dataset.v==='semana'?'semana':'dia';save();refresh();break;
     case 'day':if(p){p.selected=di;save();refresh();}break;
     case 'generate':{
       const kind=s.view,mode=b.dataset.mode;
       await run(kind,mode);
       break;
     }
     case 'regen':if(p)await run(p.kind,p.mode||'offline',{planId:p.id,regenerate:true});break;
     case 'regenday':if(p)await run(p.kind,p.mode||'offline',{planId:p.id,day:di,regenerate:true});break;
     case 'swap':if(m)await swap(p,di,mi);break;
     case 'out':if(m)await C.restaurantSheet({plan:p,day:di,index:mi});break;
     case 'log':if(m){if(logMeal(d,m)){save();toast('Agregado al diario');}refresh();}break;
     case 'logday':if(d){let n=0;d.meals.forEach(x=>{if(!x.skipped&&logMeal(d,x))n++;});save();toast(n+' platillo(s) agregado(s) al diario');refresh();}break;
     case 'eaten':if(m){
       if(m.eaten){m.eaten=false;}
       else{m.eaten=true;m.skipped=false;logMeal(d,m);}
       save();refresh();break;
     }break;
     case 'like':if(m){
       if(m.liked){m.liked=false;C.learn(m,-2,'other');}
       else{m.liked=true;C.learn(m,2,'like');}
       save();refresh();toast(m.liked?'Te sugeriré más este platillo':'Listo');
     }break;
     case 'skip':if(m){
       if(m.skipped)m.skipped=false;
       else{
         if(m.logged&&!await confirmBox('Este platillo está en tu diario. ¿Quitarlo del diario y marcarlo como omitido?','Quitar'))return;
         removeLogged(d,m);m.skipped=true;m.eaten=false;C.learn(m,-2,'skip');
       }
       save();refresh();
     }break;
     case 'steps':if(m){
       let steps=m.steps||[];
       if(!steps.length){await C.load();const it=C.byId.get(m.key);steps=it&&it.steps||[];}
       openSheet(esc(m.name),steps.length?'<ol class="fm-steps">'+steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>':'<p>Prepara los ingredientes indicados.</p>');
     }break;
     case 'shop':if(p)openShop(p);break;
     case 'shopall':if(p)openShop(p);else if(typeof openShoppingList==='function')openShoppingList();break;
     case 'copy':if(p)await copy(p,di);break;
     case 'craving':cravingSheet();break;
     case 'pick':await C.restaurantSheet();break;
     case 'week':openMenu('semana');break;
     case 'fridge':if(window.FitIAFridge)FitIAFridge.open();break;
     case 'forget':delete s.taste[b.dataset.v];save();refresh();break;
   }
 }catch(e){console.error(e);toast('No se pudo completar la acción');}
});
document.addEventListener('change',ev=>{
 const el=ev.target;
 if(el.matches('[data-fm-cfg]')){saveCfg(el);return;}
 if(el.id==='fmWeek'){st().weekId=el.value;save();refresh();return;}
 if(el.matches('[data-fm-mod]')){
   const p=C.allPlans().find(x=>x.id===el.dataset.p),d=p&&p.days[num(el.dataset.d)],m=d&&d.meals[num(el.dataset.i)];
   if(m){m.mods=m.mods||{};m.mods[el.dataset.fmMod]=el.checked;C.setQ(m,m.q);syncDiary(d,m);save();refresh();}
 }
});
document.addEventListener('toggle',ev=>{if(ev.target&&ev.target.id==='fmSettings')settingsOpen=ev.target.open;},true);

let syncTimer=null;
function scheduleSync(){
 clearTimeout(syncTimer);
 syncTimer=setTimeout(async()=>{
   if(!S.onboarded||!S.menus)return;
   const changed=await C.sync();
   if(changed&&$('.fm-root'))refresh();
 },350);
}
Object.assign(C,{entry,replace});
C.hubItems=[];C.actions={'open-day':()=>openMenu('dia'),manual:()=>{closeAllSheets();openMealPlanner(true);}};
window.FitIAMenu={photoLight(o,meal){
 const rem=C.remainingToday(),T=rem.T,share=meal==='snacks'?.15:.32;
 const base={kcal:T.kcal*share,p:T.p*share,c:T.c*share,f:T.lim.f*share,az:T.lim.az*share,na:T.lim.na*share};
 const t={};
 Object.keys(base).forEach(k=>t[k]=Math.min(base[k],rem.n[k]));
 const cfg=st().cfg;
 if(C.excluded(String(o.nombre||''),cfg))return 'red';
 const n={kcal:num(o.kcal),p:num(o.p),c:num(o.c),f:num(o.f),az:o.az==null?null:num(o.az),na:o.na==null?null:num(o.na)};
 if(n.az==null){n.az=0;}
 if(n.na==null){n.na=0;}
 return C.light(n,t);
},render,hub,open:openMenu,swap,generate:C.generate,shopping,sync:C.sync,scheduleSync,craving:cravingSheet,makeCraving,restaurant:C.restaurantSheet,light:C.light,badge:C.badge,remainingToday:C.remainingToday,logMeal,core:C};
})();
