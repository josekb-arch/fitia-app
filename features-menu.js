/* FitIA · Menú del día y menú semanal */
(function(){
'use strict';
const K=['kcal','p','c','f','fi','az','na'];
const clone=x=>JSON.parse(JSON.stringify(x));
const zero=()=>({kcal:0,p:0,c:0,f:0,fi:0,az:0,na:0});
const add=(a,b,m=1)=>{K.forEach(k=>a[k]+=num(b&&b[k])*m);return a;};
const mul=(a,m)=>add(zero(),a,m);
const sum=ms=>(ms||[]).reduce((a,m)=>add(a,m&&m.n?m.n:zero()),zero());
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const fromArr=a=>({kcal:num(a[0]),p:num(a[1]),c:num(a[2]),f:num(a[3]),fi:num(a[4]),az:num(a[5]),na:num(a[6])});
const foodN=f=>({kcal:num(f.k),p:num(f.p),c:num(f.cb??f.c),f:num(f.f),fi:num(f.fi),az:num(f.az),na:num(f.na)});
const words=s=>' '+norm(s).replace(/[^a-z0-9ñ]+/g,' ').trim()+' ';
const money=n=>'$'+Math.round(n).toLocaleString('es-MX');
const list=s=>String(s||'').split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean);
async function json(path){const r=await fetch(path);if(!r.ok)throw new Error('No se pudo cargar '+path);return r.json();}

const SLOTS={
 desayuno:{label:'Desayuno',meal:'desayuno',icon:'🌅'},
 col1:{label:'Colación de la mañana',meal:'snacks',icon:'🍎'},
 comida:{label:'Comida',meal:'comida',icon:'🍲'},
 col2:{label:'Colación de la tarde',meal:'snacks',icon:'🍌'},
 cena:{label:'Cena',meal:'cena',icon:'🌙'},
 col3:{label:'Colación extra',meal:'snacks',icon:'🥜'}
};
const COUNTS={
 3:[['desayuno',.3],['comida',.4],['cena',.3]],
 4:[['desayuno',.27],['comida',.34],['col2',.12],['cena',.27]],
 5:[['desayuno',.24],['col1',.11],['comida',.31],['col2',.11],['cena',.23]],
 6:[['desayuno',.22],['col1',.1],['comida',.28],['col2',.1],['cena',.21],['col3',.09]]
};
const isSnack=s=>s.startsWith('col');
function st(){
 if(!S.menus||typeof S.menus!=='object'||Array.isArray(S.menus))S.menus={};
 const s=S.menus;
 s.cfg=Object.assign({count:5,diet:'todo',likes:'',allergies:'',avoid:'',budget:'normal',weekly:0,time:0,prep:false,auto:true,training:true,pantryMode:'off',pantry:'',strictPantry:false},s.cfg||{});
 if(!s.plans||typeof s.plans!=='object')s.plans={};
 if(!Array.isArray(s.weeks))s.weeks=[];
 if(!Array.isArray(s.history))s.history=[];
 if(!s.taste||typeof s.taste!=='object')s.taste={};
 if(!s.view)s.view='dia';
 return s;
}
function current(){const s=st();return s.view==='semana'?(s.weeks.find(w=>w.id===s.weekId)||s.weeks[s.weeks.length-1]||null):(s.plans.dia||null);}
function allPlans(){const s=st();return [s.plans.dia,...s.weeks].filter(Boolean);}

let catalog=[],byId=new Map(),db=new Map(),recipesReady=null,restaurantsReady=null,chains=[],restaurantItems=[],loadPromise=null;
const fetched=new Map();
function cachedJSON(p){if(!fetched.has(p))fetched.set(p,json(p).catch(e=>{fetched.delete(p);throw e;}));return fetched.get(p);}

const PRICES=[
  [/bolillo|panecillo/,75],[/bulgur/,35],[/fideos.*soba|soba/,65],[/tahini/,350],[/miso/,300],
  [/jicama|berenjena/,40],[/albahaca|perejil/,150],[/jengibre/,120],[/aceituna/,160],[/harina de maiz/,35],
 [/^agua/,0],[/salmon/,380],[/camaron|langost/,260],[/proteina (en polvo|vegetal)|whey/,500],
 [/almendr|nueces|nuez |pistache|maranon|pinon/,320],[/arandano|frambuesa|moras/,180],
 [/\bres\b|bistec|arrachera|carne/,220],[/cerdo|lomo/,130],[/pollo|pavo/,120],[/pescado|tilapia|atun|sardina/,140],
 [/tofu|edamame/,100],[/queso|panela|cottage|requeson/,140],[/yogur/,75],[/leche/,30],
 [/huevo|clara/,65],[/aguacate/,80],[/coco|chia|linaza|semillas|pepitas/,160],[/cacahuate/,100],
 [/arroz/,0],[/frijol|lenteja|garbanzo|alubia|haba/,0],[/avena/,55],[/quinoa/,160],[/pasta|cuscus/,60],
 [/tortilla|tostada/,35],[/pan |pan$|bagel/,100],[/aceite/,150],[/miel/,150],[/cacao|cocoa|chocolate/,250],
 [/fruta|fresa|platano|manzana|pera|mango|papaya|pina|naranja|kiwi|uva|sandia|melon|durazno|guayaba/,50],
 [/limon|tomate|jitomate|cebolla|chile|ajo|cilantro/,40],[/papa|camote/,35],[/especia|canela/,500]
];
function priceKg(name){
 const n=norm(name);
 if(/arroz/.test(n))return /cocid/.test(n)?16:32;
 if(/frijol|lenteja|garbanzo|alubia|haba/.test(n))return /cocid|olla/.test(n)?22:42;
 for(const [re,p] of PRICES)if(p>0||re.source==='^agua')if(re.test(n))return p;
 if(/cocid/.test(n)&&/pasta|quinoa|cuscus/.test(n))return 35;
 if(/espinaca|brocoli|calabac|lechuga|pepino|nopal|acelga|zanahoria|col |repollo|apio|chayote|ejote|coliflor|pimiento|verdura/.test(n))return 40;
 return 70;
}
const costOf=ings=>(ings||[]).reduce((a,i)=>a+priceKg(i.n)*num(i.g)/1000,0);

function family(name){
 return norm(name).replace(/\(.*?\)/g,' ').replace(/\b(fit|saludable|casero|casera|ligero|ligera)\b/g,' ').replace(/[^a-z0-9]+/g,' ').trim();
}
function makeItem(o){
 o.fam=family(o.name);
 o.search=words([o.name,o.en||'',...(o.ings||[]).map(i=>i.n+' '+(i.alt||'')),...(o.allergens||[])].join(' '));
 o.cost=o.kind==='restaurante'?num(o.cost):costOf(o.ings);
 return o;
}
function addDB(f){
 if(!f||!f.n||db.has(f.n))return;
 const n=foodN(f);
 db.set(f.n,{n:f.n,c:f.c||'Otros',nut:n,g:num(f.g)||100,en:f.en||'',u:f.u||''});
}
function ingredientsItem(id,name,parts,slots,min=10,kind='alimento'){
 const ings=[],n=zero();let g=0;
 for(const [food,gr] of parts){
   const f=db.get(food);if(!f||!f.nut.kcal&&!/agua/i.test(food))return null;
   ings.push({n:f.n,g:gr,alt:f.en});add(n,f.nut,gr/100);g+=gr;
 }
 if(n.kcal<60)return null;
 return makeItem({id,name,kind,slots,min,base:n,g,ings,allergens:[],tags:[],steps:['Prepara los ingredientes y sírvelos juntos en las cantidades indicadas.']});
}
function shortName(n){return n.replace(/ a la plancha| cocido| cocida| cocidos| cocidas| entero| entero$/gi,'').replace(/, crudo/gi,'').trim();}

async function load(){
 if(loadPromise)return loadPromise;
 loadPromise=(async()=>{
   const m=await cachedJSON('recetas/manifest.json');
   const [idx,...shards]=await Promise.all([cachedJSON('recetas/'+m.index),...m.shards.map(s=>cachedJSON('recetas/'+s))]);
   const details=new Map();shards.forEach(rows=>rows.forEach(x=>details.set(x[0],x)));
   FOODS.forEach(addDB);(S.customFoods||[]).forEach(addDB);
   let fm=null;
   try{
     fm=await cachedJSON('foods/manifest.json');
     const generic=(fm.shards||[]).filter(s=>/^db-\d+\.json$/.test(s)||s==='mexicanos-1.json');
     const rows=await Promise.all(generic.map(s=>cachedJSON('foods/'+s).catch(()=>[])));
     rows.flat().forEach(r=>addDB({n:r[0],c:fm.cats[r[1]],u:r[2],g:r[3],k:r[4],p:r[5],cb:r[6],f:r[7],fi:r[8],az:r[9],na:r[10],en:r[11]}));
   }catch(_){}
   m.foods.forEach(f=>{if(!db.has(f.n))db.set(f.n,{n:f.n,c:'Ingredientes',nut:fromArr(f.nut),g:100,en:f.en||'',u:''});});
   const out=[];
   idx.forEach(x=>{
     const d=details.get(x[0]);if(!d)return;
     const cat=m.cats[x[3]];
     const slots=cat==='Desayuno'?['desayuno']:cat==='Comida'?['comida']:cat==='Cena'?['cena']:['col'];
     out.push(makeItem({id:x[0],name:x[1],en:x[2],kind:'receta',slots,min:num(x[4]),base:fromArr(d[3]),g:num(d[2]),
       ings:d[4].map(([i,g])=>({n:m.foods[i].n,g,alt:m.foods[i].es+' '+m.foods[i].en})),allergens:d[6]||[],tags:x[13].map(i=>m.tags[i]),steps:d[5]||[]}));
   });
   let fi=0;
   const push=(name,parts,slots,min)=>{const it=ingredientsItem('f'+(++fi),name,parts,slots,min);if(it)out.push(it);};
   const proteins=['Pechuga de pollo a la plancha','Bistec de res a la plancha','Pavo (pechuga)','Lomo de cerdo','Filete de pescado a la plancha','Salmón a la plancha','Atún en agua (lata)','Tofu','Frijol negro cocido','Lentejas cocidas','Garbanzos cocidos','Camarón','Huevos revueltos','Alubias cocidas','Edamames','Carne molida de res 90/10 cocida'];
   const carbs=[['Arroz blanco cocido',160],['Arroz integral cocido',160],['Quinoa cocida',150],['Papa cocida',180],['Camote cocido',160],['Tortilla de maíz',80],['Pasta integral cocida',150],['Cuscús cocido',150],['Arroz, cocido',160],['Mijo',150],['Cebada',150]];
   const veg=[['Brócoli cocido',100],['Nopales',100],['Calabacita',100],['Jitomate',100],['Espinaca',70],['Coliflor',100],['Ejotes',90],['Zanahoria',90],['Champiñones',90],['Pimiento morrón',90]];
   let ci=0;
   proteins.forEach((p,pi)=>{
     if(!db.has(p))return;
     for(let j=0;j<3;j++,ci++){
       const cb=carbs[(pi*3+j)%carbs.length],v=veg[(pi*2+j*3)%veg.length];
       const pg=/salmón|bistec|carne|camaron|camarón/i.test(p)?110:/frijol|lenteja|garbanzo|alubia|edamame|tofu/i.test(p)?160:120;
       push(shortName(p)+' con '+shortName(cb[0]).toLowerCase()+' y '+shortName(v[0]).toLowerCase(),[[p,pg],cb,v],['comida','cena'],20);
     }
   });
   const fruits=['Plátano','Manzana','Pera','Naranja','Mandarina','Mango','Papaya','Piña','Sandía','Melón','Fresas','Frambuesas','Moras','Arándanos','Uvas','Kiwi','Durazno','Ciruela','Guayaba','Tuna'];
   const dairy=['Yogur griego natural','Yogur griego sin grasa','Yogur natural','Queso cottage','Requesón','Leche descremada','Leche de soya','Kéfir','Queso panela'];
   dairy.forEach((d,di)=>fruits.forEach((f,k)=>{
     if((di+k)%3!==0)return;
     const parts=[[d,/leche|kéfir/i.test(d)?200:120],[f,130]];
     const breakfast=k%4===0;
     if(breakfast)parts.push(['Avena en hojuelas',35]);
     push(shortName(d)+' con '+shortName(f).toLowerCase()+(breakfast?' y avena':''),parts,breakfast?['desayuno']:['col'],5);
   }));
   const nuts=['Almendras','Nueces','Cacahuates','Pepitas de calabaza','Semillas de girasol','Crema de cacahuate','Pistaches'];
   nuts.forEach((nn,ni)=>[0,1,2].forEach(j=>{
     const f=fruits[(ni*3+j)%fruits.length];
     push(shortName(f)+' con '+shortName(nn).toLowerCase(),[[f,140],[nn,20]],['col'],3);
   }));
   ['Huevo cocido','Queso panela','Pechuga de pavo, rebanada, preempacado','Requesón','Hummus','Atún en agua (lata)'].forEach((p,i)=>{
     const opts=[['Tortitas de arroz',20],['Pan integral de caja',50],['Tortilla de maíz',60],['Pepino',120],['Zanahoria',100]];
     opts.slice(0,3).forEach((o,j)=>push(shortName(p).replace(/,.*$/,'')+' con '+shortName(o[0]).toLowerCase(),[[p,p==='Hummus'||/atún/i.test(p)?60:80],o],j===1?['desayuno','col']:['col'],5));
   });
   catalog=out;byId.clear();out.forEach(x=>byId.set(x.id,x));
   return catalog;
 })().catch(e=>{loadPromise=null;throw e;});
 return loadPromise;
}

/* Restricciones */
const ALLERGENS=[
 ['Huevo',/^(huevos?|claras?|egg|eggs)$/,/ (huevos?|claras? de huevo|omelette|mayonesa|egg|eggs) /],
 ['Lácteos',/^(lacteos?|lactosa|leche|dairy|derivados lacteos)$/,/ (leche|yogur|yogurt|queso|quesos|panela|cottage|requeson|oaxaca|whey|mantequilla|crema acida|mozzarella|cheddar|kefir|helado|lacteos?) /],
 ['Gluten',/^(gluten|trigo|celiaco|celiaca)$/,/ (gluten|trigo|bolillo|bulgur|soba|fideos|pan|panes|pasta|harina|espagueti|cuscus|galletas|galletita|wrap|pita|bagel|hamburguesa|burger|pizza|sandwich|tortilla de harina|avena|cebada|centeno|couscous|bun|tacos? dorados?) /],
 ['Cacahuate',/^(cacahuates?|mani|peanut|peanuts)$/,/ (cacahuates?|mani|peanuts?) /],
 ['Frutos secos',/^(frutos secos|nueces|nuez|almendras?)$/,/ (almendras?|nueces|nuez|pistaches?|maranon|avellanas?|pecanas?|pinones?) /],
 ['Pescado',/^(pescados?|fish)$/,/ (pescados?|atun|salmon|sardinas?|tilapia|mojarra|trucha|bacalao|anchoas?|surimi|lobina) /],
 ['Mariscos',/^(mariscos?|camarones?|camaron)$/,/ (mariscos?|camaron|camarones|pulpo|calamar|cangrejo|langosta|almejas?|mejillon|mejillones|ostiones?|surimi) /],
 ['Soya',/^(soya|soja|soy)$/,/ (soya|soja|soy|tofu|edamame|edamames|tempeh|teriyaki) /],
 ['Ajonjolí',/^(ajonjoli|sesamo)$/,/ (ajonjoli|sesamo|tahini|hummus) /]
];
function avoided(cfg=st().cfg){return [...list(cfg.allergies),...list(cfg.avoid),...(Array.isArray(S.profile.allergies)?S.profile.allergies:list(S.profile.allergies))];}
function singular(w){if(w.length>4&&/es$/.test(w)&&/(ones|res|les|nes)$/.test(w))return w.slice(0,-2);if(w.length>4&&/s$/.test(w))return w.slice(0,-1);return w;}
function excluded(text,cfg=st().cfg){
 let t=words(text);
 // Plant-based milks are not dairy.
 const dairyText=t.replace(/ (leche|yogur) de (soya|almendra|almendras|avena|coco|arroz) /g,' vegetal ');
 for(const raw of avoided(cfg)){
   const a=norm(raw).replace(/^(alergia|alergico|alergica|intolerancia)\s+(a|al|a la|a los|a las)\s+/,'').replace(/^(el|la|los|las)\s+/,'').trim();
   if(!a)continue;
   const group=ALLERGENS.find(g=>g[1].test(a));
   if(group){
     // A specific allergy (e.g. almonds) should not unnecessarily exclude every nut.
     const specific=/^(almendra|almendras|nuez|nueces|camaron|camarones)$/.test(a);
     if(!specific){
       const src=group[0]==='Lácteos'?dairyText:group[0]==='Gluten'?t.replace(/ panela /g,' '):t;
       if(group[2].test(src)||src.includes(' '+norm(group[0])+' '))return true;
       continue;
     }
   }
   const syn={tomate:['jitomate','tomate'],jitomate:['jitomate','tomate'],banana:['platano','banana'],carne:['carne','res','bistec','cerdo','pollo','pavo','ternera','chuleta','barbacoa'],res:['res','bistec','arrachera','carne molida'],yogur:['yogur','yogurt'],yogurt:['yogur','yogurt']};
   const terms=syn[a]||[a];
   for(const term of terms){
     const w=words(term).trim(),sw=singular(w);
     if(t.includes(' '+w+' ')||t.includes(' '+sw+' ')||t.includes(' '+w+'s ')||t.includes(' '+w+'es '))return true;
   }
 }
 return false;
}
const MEAT=/ (pollo|pavo|res|bistec|carne|cerdo|lomo|jamon|tocino|chorizo|salchicha|pescado|atun|salmon|sardina|camaron|camarones|marisco|mariscos|tilapia|barbacoa|birria|cochinita|cabra) /;
const ANIMAL=/ (huevo|huevos|clara de huevo|leche|yogur|yogurt|queso|panela|cottage|requeson|mantequilla|miel|whey|gelatina|kefir) /;
function dietOK(text,tags=[],cfg=st().cfg){
 const t=words(text);
 if(cfg.diet==='vegetariana'||cfg.diet==='vegana'){
   if(tags.includes('Vegana'))return true;
   if(MEAT.test(t.replace(/ sin carne /g,' ')))return false;
 }
 if(cfg.diet==='vegana'){
   const clean=t.replace(/ (leche|yogur) de (soya|almendra|avena|coco|arroz) /g,' vegetal ').replace(/ mantequilla de cacahuate /g,' cacahuate ');
   if(ANIMAL.test(clean))return false;
 }
 return true;
}

const SYN={tomate:'jitomate',tomates:'jitomate',huevos:'huevo',yogurt:'yogur',banana:'platano',tortillas:'tortilla',frijoles:'frijol',fresas:'fresa',limon:'limon',limones:'limon',zanahorias:'zanahoria',cebollas:'cebolla',champinones:'champinon',hongos:'champinon',repollo:'col',pechuga:'',carne:'res',bistec:'res',manzanas:'manzana',camotes:'camote',papas:'papa',nueces:'nuez'};
function tokens(s){return norm(s).replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w&&!['de','del','la','el','los','las','en','con','y','a','al','sin','natural','crudo','cruda','cocido','cocida','cocidos','cocidas','plancha','entero'].includes(w)).map(w=>SYN[w]!==undefined?SYN[w]:singular(w)).filter(Boolean);}
function fridgeItems(){return window.FitIAFridge&&FitIAFridge.items?FitIAFridge.items():(Array.isArray(S.fridgeItems)?S.fridgeItems:[]);}
function pantry(cfg=st().cfg){
 const a=[];
 if(cfg.pantryMode==='refri'||cfg.pantryMode==='ambos')a.push(...fridgeItems());
 if(cfg.pantryMode==='despensa'||cfg.pantryMode==='ambos')a.push(...list(cfg.pantry));
 return [...new Set(a.map(x=>String(x).trim()).filter(Boolean))];
}
function hasIng(name,have){
 const nt=tokens(name);
 return have.some(h=>{const ht=tokens(typeof h==='string'?h:h);return ht.length>0&&ht.every(w=>nt.includes(w));});
}
function coverage(it,have){
 if(!have||!have.length)return 0;
 const ings=(it.ings||[]).filter(i=>!/^agua/i.test(i.n));
 if(!ings.length)return 0;
 return ings.filter(i=>hasIng(i.n+' '+(i.alt||''),have)).length/ings.length;
}
function taste(it){return st().taste[it.fam||family(it.name)]||{};}
function blocked(it){const t=taste(it);return (t.score||0)<=-2;}
function learn(m,delta,type){
 if(!m)return;
 const s=st(),k=m.fam||family(m.name);
 const t=s.taste[k]||(s.taste[k]={name:m.name,score:0});
 if(type==='swap'){t.score=Math.min(t.score,0)-1;t.swaps=(t.swaps||0)+1;if(t.swaps>=2)t.score=Math.min(t.score,-2);}
 else if(type==='skip'){t.score=Math.min(t.score,-2);t.skips=(t.skips||0)+1;}
 else if(type==='like'){t.score=Math.max(0,t.score)+delta;t.likes=(t.likes||0)+1;}
 else t.score=Math.max(-5,Math.min(5,t.score+delta));
}
function slotOK(it,slot){return it.slots.includes(isSnack(slot)?'col':slot);}
function allowed(cfg=st().cfg){
 const have=pantry(cfg);
 return catalog.filter(it=>{
   if(blocked(it)||it.base.kcal<=0)return false;
   if(excluded(it.search,cfg)||!dietOK(it.ings.map(i=>i.n).join(' ')+' '+it.name,it.tags,cfg))return false;
   if(cfg.time>0&&it.min>cfg.time)return false;
   if(cfg.budget==='barato'){
     if(/salm[oó]n|camar[oó]n|almond|ar[aá]ndano|frambuesa/i.test(it.ings.map(i=>i.n).join(' ')))return false;
     if(it.cost/Math.max(1,it.base.kcal)*1000>125)return false;
   }
   if(cfg.strictPantry&&have.length&&cfg.pantryMode!=='off'&&coverage(it,have)<.999)return false;
   return true;
 });
}
function pools(items){
 const p={desayuno:[],col:[],comida:[],cena:[]};
 items.forEach(it=>it.slots.forEach(s=>{if(p[s])p[s].push(it);}));
 // Allow flexible main meals only if a diet leaves a category empty.
 return new Proxy(p,{get(o,k){return o[isSnack(String(k))?'col':k];}});
}

/* Metas diarias, entrenamiento y compensación */
function training(date,cfg=st().cfg){
 if(!cfg.training)return {level:'normal',label:''};
 const logged=(S.workouts||[]).filter(w=>w&&(w.d||w.date)===date);
 const plan=S.coachPlan;
 let planned=[];
 if(plan&&Array.isArray(plan.days))planned=plan.days.filter(d=>d.date===date&&d.routine);
 let sessions=[];
 if(logged.length)sessions=logged.map(w=>({name:w.name||'Entrenamiento',minutes:num(w.minutes),ex:(w.exercises||[]).map(e=>e.name||e.nombre||'').join(' ')}));
 else if(planned.length)sessions=planned.map(d=>({name:(d.label||'')+' '+(d.routine.name||''),minutes:num(d.minutes)||num(d.routine.estMin)||num(d.routine.targetMin),ex:(d.routine.exercises||[]).map(e=>e.name||e.nombre||'').join(' ')}));
 if(sessions.length){
   const text=norm(sessions.map(s=>s.name+' '+s.ex).join(' '));
   const label=norm(sessions.map(s=>s.name).join(' '));
   const minutes=sessions.reduce((a,s)=>a+s.minutes,0);
   const high=/box|boxeo|costal|sparring/.test(text)||/pierna|tren inferior|gluteo|cuadricep|isquio|legs|femoral/.test(label)||minutes>=60||(!logged.length&&/sentadilla/.test(text)&&/zancada|peso muerto rumano|prensa/.test(text));
   const light=!high&&minutes<=30&&/camin|movilidad|estir|recuper/.test(label);
   return {level:high?'alto':light?'ligero':'normal',label:(logged.length?'Entrenamiento registrado: ':'Entrenamiento planeado: ')+sessions.map(s=>s.name.trim()).join(', ')};
 }
 if(plan&&Array.isArray(plan.days)){
   const dates=[...plan.days,...(plan.rest||[])].map(d=>d.date).filter(Boolean).sort();
   const start=plan.start||dates[0],end=plan.end||dates[dates.length-1];
   if(start&&end&&date>=start&&date<=end)return {level:'descanso',label:'Día de descanso'};
 }
 return {level:'normal',label:''};
}
function targets(date,cfg=st().cfg){
 const c=calc(),lim=typeof limValues==='function'?limValues():{f:c.fat,az:50,na:2300,kcal:c.target};
 const base=Math.min(c.target,num(lim.kcal,c.target)||c.target);
 const floor=Math.min(base,Math.ceil(c.floor));
 const tr=training(date,cfg);
 let carbs=c.carbs,fat=c.fat;
 const notes=[];
 if(tr.level==='alto'){
   // Shift some energy from fat to carbohydrates while keeping calories stable.
   const shift=Math.min(c.carbs*.12,Math.max(0,fat-Math.max(40,c.w*.65))*9/4);
   carbs+=shift;fat-=shift*4/9;
   notes.push(tr.label+' · más carbohidratos');
 }else if(tr.level==='descanso'||tr.level==='ligero'){
   notes.push(tr.label+' · menos carbohidratos');
 }
 let kcal=base,adjust=0;
 if(cfg.auto&&!c.manual){
   // Compensate only half of recent excess, spread over the following three days.
   for(let back=1;back<=3;back++){
     const prev=addDays(date,-back);
     if(prev>dkey())continue;
     const eaten=dayTotals(prev).kcal;
     if(eaten>base+20)adjust+=Math.max(0,eaten-base)*.5/3;
   }
   adjust=Math.min(adjust,base*.08);
   kcal=Math.max(floor,base-adjust);
   adjust=base-kcal;
   if(adjust>=1)notes.push('Ajuste suave de −'+Math.round(adjust)+' kcal por el exceso de días anteriores');
 }
 if(!c.manual&&(tr.level==='descanso'||tr.level==='ligero')){
   const extra=Math.max(0,Math.min(c.carbs*.08*4,base*.05,kcal-floor));
   kcal-=extra;carbs-=extra/4;
 }
 const T={kcal:Math.round(kcal),p:Math.round(c.prot),c:Math.max(0,Math.round(carbs-adjust/4)),f:Math.round(fat),floor,level:tr.level,training:tr.label,adjust:Math.round(adjust),notes};
 T.lim={f:num(lim.f,c.fat),az:num(lim.az,50),na:num(lim.na,2300)};
 if(!T.f)T.f=c.fat;
 return T;
}
function meal(it,slot,q=1){
 const m={id:uid(),key:it.id,name:it.name,fam:it.fam||family(it.name),kind:it.kind,slot,min:it.min||0,base:clone(it.base),baseG:it.g||0,
 baseIngs:(it.ings||[]).map(i=>i.alt?[i.n,i.g]:[i.n,i.g]),q:1,eaten:false,skipped:false,logged:null};
 if(it.chain){m.chain=it.chain;m.chainId=it.chainId;m.estimated=!!it.estimated;m.baseCost=it.cost||0;}
 setQ(m,q);return m;
}
function setQ(m,q){
 m.q=Math.round(q*100)/100;
 m.n=mul(m.base,m.q);
 m.g=Math.round((m.baseG||0)*m.q);
 m.cost=m.kind==='restaurante'?num(m.baseCost):costOf(m.baseIngs.map(([n,g])=>({n,g:g*m.q})));
 if(m.kind==='restaurante'&&m.mods)applyMods(m);
 return m;
}
function dayLoss(t,T){
 const sq=x=>x*x;
 let s=100*sq((t.kcal-T.kcal)/Math.max(1,T.kcal));
 s+=16*sq((t.p-T.p)/Math.max(1,T.p));
 s+=20*sq((t.c-T.c)/Math.max(1,T.c));
 s+=14*sq((t.f-T.f)/Math.max(1,T.f));
 for(const k of ['f','az','na'])if(t[k]>T.lim[k]+.01)s+=40+300*sq((t[k]-T.lim[k])/Math.max(1,T.lim[k]))+20*(t[k]-T.lim[k])/Math.max(1,T.lim[k]);
 if(t.kcal<T.floor)s+=40+300*sq((T.floor-t.kcal)/Math.max(1,T.kcal));
 if(t.kcal>T.kcal*1.04)s+=20+100*sq((t.kcal-T.kcal)/T.kcal);
 return s;
}
function fits(t,T){
 return Math.abs(t.kcal-T.kcal)<=Math.max(T.kcal*.06,30)&&t.kcal>=T.floor-.5&&
 t.f<=T.lim.f+.05&&t.az<=T.lim.az+.05&&t.na<=T.lim.na+.05&&
 t.p>=T.p*.78&&t.p<=T.p*1.35&&t.c>=T.c*.75&&t.c<=T.c*1.25;
}
function slotTarget(T,share){return {kcal:T.kcal*share,p:T.p*share,c:T.c*share,f:T.f*share,az:T.lim.az*share,na:T.lim.na*share};}
function localLoss(n,t){
 return 3*Math.pow((n.kcal-t.kcal)/Math.max(1,t.kcal),2)+2*Math.pow((n.p-t.p)/Math.max(5,t.p),2)+
 1.5*Math.pow((n.c-t.c)/Math.max(8,t.c),2)+1.5*Math.pow((n.f-t.f)/Math.max(5,t.f),2)+
 Math.max(0,(n.az-t.az)/Math.max(3,t.az))*1.5+Math.max(0,(n.na-t.na)/Math.max(100,t.na));
}
function initialQ(it,kcal){return clamp(kcal/Math.max(1,it.base.kcal),.35,3.2);}
function locked(m){return !!(m&&(m.eaten||m.logged||m.skipped));}
function tune(day,T,rounds=3){
 let total=sum(day.meals),best=dayLoss(total,T);
 for(let r=0;r<rounds;r++){
   let improved=false;
   for(let i=0;i<day.meals.length;i++){
     const m=day.meals[i];
     if(m.kind==='restaurante'||locked(m)||m.manual)continue;
     const orig=m.q,on=m.n;
     const rest=add(clone(total),on,-1);
     let bq=orig,bn=on;
     const step=r===0?.2:r===1?.1:.05;
     const tries=[orig-step*2,orig-step,orig+step,orig+step*2];
     for(const raw of tries){
       const q=Math.round(clamp(raw,.35,3.5)*100)/100;
       if(q===orig)continue;
       const n=mul(m.base,q),l=dayLoss(add(clone(rest),n),T);
       if(l<best-1e-7){best=l;bq=q;bn=n;}
     }
     if(bq!==orig){setQ(m,bq);add(total,on,-1);add(total,m.n);improved=true;}
   }
   if(!improved)break;
 }
 day.total=undefined;
 return day;
}

window.FitIAMenuCore={K,clone,zero,add,mul,sum,shuffle,fromArr,foodN,words,list,money,json,cachedJSON,SLOTS,COUNTS,isSnack,st,current,allPlans,
 load,catalog:()=>catalog,byId,db,priceKg,costOf,family,makeItem,excluded,dietOK,tokens,hasIng,pantry,coverage,taste,blocked,learn,slotOK,allowed,pools,
 training,targets,meal,setQ,dayLoss,fits,slotTarget,localLoss,initialQ,locked,tune};
let applyMods=()=>{};
window.FitIAMenuCore.setMods=f=>{applyMods=f;};
})();
