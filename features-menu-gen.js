
(function(){
'use strict';
const C=window.FitIAMenuCore;
const {clone,zero,add,mul,sum,shuffle,list,SLOTS,COUNTS,isSnack,st,meal,setQ,tune,targets,dayLoss,fits,slotTarget,localLoss,initialQ}=C;
let busy=false;

async function ask(system,user,timeout=60000){
 const key=getOpenAIKey();
 if(!key||!isOnline())throw Object.assign(new Error('offline'),{code:'offline'});
 let timer;
 try{
   const txt=await Promise.race([
     openaiChat([{role:'system',content:SAFETY_SYS+' '+system},{role:'user',content:typeof user==='string'?user:JSON.stringify(user)}],{json:true,temperature:.5},key),
     new Promise((_,rej)=>{timer=setTimeout(()=>rej(new Error('timeout')),timeout);})
   ]);
   const d=parseJSON(txt);
   if(!d||typeof d!=='object'||Array.isArray(d))throw new Error('badjson');
   return d;
 }finally{clearTimeout(timer);}
}
function prefScore(it,cfg,ctx){
 let s=0;
 const t=C.taste(it);
 s-=Math.min(5,t.score||0)*.22;
 if(ctx.likes.length&&ctx.likes.some(l=>it.search.includes(' '+norm(l))||C.hasIng(it.search,[l])))s-=.45;
 if(cfg.diet==='mexicana'&&(it.tags||[]).includes('Mexicana'))s-=.3;
 if(cfg.prep&&(it.tags||[]).includes('Meal prep'))s-=.15;
 if(ctx.have.length)s-=C.coverage(it,ctx.have)*2.2;
 if(ctx.budgetDay)s+=Math.max(0,it.cost/Math.max(1,it.base.kcal)*1000/ (ctx.budgetDay/Math.max(1,ctx.kcal)*1000)-1)*.35;
 if(cfg.budget==='barato')s+=Math.min(1,it.cost/Math.max(1,it.base.kcal)*4);
 if(it.kind==='alimento')s-=.08;
 return s;
}
function context(cfg,budgetDay,kcal){
 return {likes:list(cfg.likes),have:C.pantry(cfg),budgetDay:budgetDay||0,kcal:kcal||2000};
}
function resolve(v){
 if(v&&typeof v==='object')v=v.id||v.key||v.nombre||v.name;
 if(typeof v!=='string')return null;
 if(C.byId.has(v))return C.byId.get(v);
 const n=norm(v).trim();
 return C.catalog().find(x=>norm(x.name)===n)||null;
}
function slotList(count){return COUNTS[count]||COUNTS[5];}

function buildDay(date,cfg,P,ctx,opts={}){
 const T=C.targets(date,cfg),slots=slotList(cfg.count);
 const used=opts.used||new Map();
 const previous=opts.previous||new Set();
 const recent=opts.recent||new Set();
 const day={date,meals:[],target:T,source:'offline'};
 const count=f=>(used.get(f)||0);
 const cap=cfg._strict?1:2;

 function candidateCost(it,slot,t){
   const q=initialQ(it,t.kcal);
   let s=localLoss(mul(it.base,q),t)+prefScore(it,cfg,ctx);
   if(previous.has(it.fam))s+=4;
   else if(recent.has(it.fam))s+=1.2;
   if(count(it.fam))s+=5;
   if(ctx.budgetDay){
     const share=slots.find(x=>x[0]===slot)[1];
     const cost=it.cost*q,allow=ctx.budgetDay*share;
     if(cost>allow)s+=(cost-allow)/Math.max(1,allow)*1.8;
   }
   return s;
 }
 // Preserve existing consumed meals on regeneration.
 const old=opts.preserve&&opts.preserve.meals||[];
 for(let i=0;i<slots.length;i++){
   const [slot,share]=slots[i],t=slotTarget(T,share);
   const keep=old.find(m=>m.slot===slot&&C.locked(m));
   if(keep){day.meals.push(clone(keep));continue;}
   const dayFams=new Set(day.meals.map(m=>m.fam));
   const pool=(P[slot]||[]).filter(it=>!dayFams.has(it.fam));
   if(!pool.length)throw new Error('No hay suficientes platillos con esas restricciones. Aumenta el tiempo de cocina o quita alguna restricción.');
   const ai=opts.ai&&resolve(opts.ai[i]);
   if(ai&&pool.some(x=>x.id===ai.id)&&count(ai.fam)<cap&&!previous.has(ai.fam)){
     const m=meal(ai,slot,initialQ(ai,t.kcal));m.ai=true;day.meals.push(m);continue;
   }
   let best=null,bs=Infinity;
   const sample=pool.length>110?shuffle(pool).slice(0,110):pool;
   for(const it of sample){
     const s=candidateCost(it,slot,t)+Math.random()*.45;
     if(s<bs){bs=s;best=it;}
   }
   day.meals.push(meal(best,slot,initialQ(best,t.kcal)));
 }

 function totalLoss(ms){
   let l=dayLoss(sum(ms),T);
   if(ctx.budgetDay){
     const cost=ms.reduce((a,m)=>a+num(m.cost),0);
     if(cost>ctx.budgetDay)l+=8+(cost-ctx.budgetDay)/ctx.budgetDay*30;
   }
   return l;
 }
 let best=totalLoss(day.meals);
 const iterations=opts.ai?3:3;
 for(let round=0;round<iterations;round++){
   tune(day,T,2);
   best=totalLoss(day.meals);
   for(let i=0;i<day.meals.length;i++){
     const orig=day.meals[i];
     if(C.locked(orig)||orig.kind==='restaurante'||orig.manual)continue;
     const [slot,share]=slots[i]||[orig.slot,1/day.meals.length];
     const t=slotTarget(T,share);
     const pool=P[orig.slot]||[];
     const others=day.meals.filter((_,j)=>j!==i),rest=sum(others);
     const restCost=others.reduce((a,m)=>a+num(m.cost),0);
     const fams=new Set(others.map(m=>m.fam));
     const origItem=C.byId.get(orig.key);
     const penalty=it=>prefScore(it,cfg,ctx)*.15+(previous.has(it.fam)?1.5:0)+(recent.has(it.fam)?.35:0)+(count(it.fam)?1.5:0);
     let bestItem=null,bestQ=0;
     let bestScore=best+(origItem?penalty(origItem):0)-(orig.ai?.04:0);
     const sample=pool.length>(round===0?24:18)?Array.from({length:round===0?24:18},()=>pool[Math.floor(Math.random()*pool.length)]):pool;
     for(const it of sample){
       if(fams.has(it.fam)||it.id===orig.key)continue;
       if(count(it.fam)>=cap)continue;
       const q0=initialQ(it,t.kcal);
       for(const factor of [.85,1,1.15]){
         const q=Math.round(clamp(q0*factor,.35,3.2)*100)/100;
         const n=add(clone(rest),it.base,q);
         let l=dayLoss(n,T);
         if(ctx.budgetDay){
           const cost=restCost+it.cost*q;
           if(cost>ctx.budgetDay)l+=8+(cost-ctx.budgetDay)/ctx.budgetDay*30;
         }
         l+=penalty(it);
         if(l<bestScore-.00001){bestScore=l;bestItem=it;bestQ=q;}
       }
     }
     if(bestItem){day.meals[i]=meal(bestItem,orig.slot,bestQ);best=totalLoss(day.meals);}
   }
   tune(day,T,3);
   best=totalLoss(day.meals);
   if(fits(sum(day.meals),T)&&(!ctx.budgetDay||costDay(day)<=ctx.budgetDay)&&round>=1)break;
 }
 tune(day,T,4);
 delete day.total;
 return day;
}
const costDay=d=>d.meals.reduce((a,m)=>a+num(m.cost),0);
const costPlan=p=>p.days.reduce((a,d)=>a+costDay(d),0);

function remember(plan){
 const s=st();
 plan.days.forEach(d=>d.meals.forEach(m=>{if(m.kind!=='restaurante')s.history.push({fam:m.fam,date:d.date,at:Date.now()});}));
 if(s.history.length>350)s.history=s.history.slice(-350);
}
function recentSet(){
 const cutoff=Date.now()-3*86400000;
 return new Set(st().history.filter(h=>h.at>=cutoff).slice(-70).map(h=>h.fam));
}
function aiCandidates(P,cfg,ctx,T,nDays){
 const chosen=new Map(),groups={desayuno:[],col:[],comida:[],cena:[]};
 for(const g of Object.keys(groups)){
   if(g==='col'&&!slotList(cfg.count).some(x=>isSnack(x[0])))continue;
   const pool=P[g]||[];
   const share=(slotList(cfg.count).find(x=>(isSnack(x[0])?'col':x[0])===g)||[g,.2])[1];
   const t=slotTarget(T,share);
   // Draw across recipes and food-based meals, favoring preferences.
   const sample=shuffle(pool).slice(0,220).map(it=>({it,s:localLoss(mul(it.base,initialQ(it,t.kcal)),t)+prefScore(it,cfg,ctx)+Math.random()*.5})).sort((a,b)=>a.s-b.s);
   const want=nDays===1?(g==='col'?16:14):(g==='col'?36:24);
   const foods=sample.filter(x=>x.it.kind==='alimento').slice(0,Math.ceil(want*.3));
   const rec=sample.filter(x=>x.it.kind==='receta').slice(0,want-foods.length);
   let selected=[...rec,...foods];
   if(selected.length<want){const ids=new Set(selected.map(x=>x.it.id));selected.push(...sample.filter(x=>!ids.has(x.it.id)).slice(0,want-selected.length));}
   selected.forEach(({it})=>{chosen.set(it.id,it);groups[g].push(it.id);});
 }
 return {chosen,groups};
}
function aiDays(data){
 if(!data)return [];
 const arr=Array.isArray(data.dias)?data.dias:[];
 return arr.map(d=>{
   if(Array.isArray(d))return d;
   if(d&&Array.isArray(d.comidas))return d.comidas.map(x=>x&&typeof x==='object'?(x.id||x.nombre||x.name):x);
   if(d&&Array.isArray(d.ids))return d.ids;
   return [];
 });
}

async function generate(kind,mode='offline',opts={}){
 if(busy){toast('Espera a que termine el menú actual');return null;}
 busy=true;
 const s=st();
 try{
   drawBusy(true);
   await C.load();
   let oldPlan=opts.planId?C.allPlans().find(p=>p.id===opts.planId):null;
   const cfg=clone(oldPlan&&opts.usePlanCfg?oldPlan.cfg:s.cfg);
   if(oldPlan&&!opts.usePlanCfg){Object.assign(cfg,clone(s.cfg));}
   const single=opts.day!=null;
   const n=single?1:kind==='semana'?7:1;
   const start=oldPlan&&single?oldPlan.days[0].date:(opts.start||dkey());
   const dates=single?[oldPlan.days[opts.day].date]:Array.from({length:n},(_,i)=>addDays(start,i));
   const items=C.allowed(cfg);
   const P=C.pools(items);
   for(const [slot] of slotList(cfg.count)){
     if(!(P[slot]||[]).length)throw new Error('No hay platillos compatibles para '+(isSnack(slot)?'las colaciones':SLOTS[slot].label.toLowerCase())+'. Revisa alergias, tiempo, presupuesto y alimentos disponibles.');
   }
   const T0=C.targets(dates[0],cfg);
   const weekly=num(cfg.weekly);
   let budgetDay=weekly>0?weekly/7:0;
   if(single&&weekly>0&&oldPlan){
     const others=oldPlan.days.reduce((a,d,i)=>a+(i===opts.day?0:costDay(d)),0);
     const remaining=weekly/7*oldPlan.days.length-others;
     budgetDay=Math.max(1,Math.min(weekly/7*1.25,remaining));
   }
   const ctx=context(cfg,budgetDay,T0.kcal);
   const previous=new Set();
   if(oldPlan){
     if(single)oldPlan.days[opts.day].meals.forEach(m=>previous.add(m.fam));
     else oldPlan.days.forEach(d=>d.meals.forEach(m=>previous.add(m.fam)));
   }else if(opts.regenerate){
     const p=kind==='semana'?s.weeks.find(w=>w.id===s.weekId):s.plans.dia;
     if(p)p.days.forEach(d=>d.meals.forEach(m=>previous.add(m.fam)));
   }
   const recent=recentSet();
   const used=new Map();
   if(single)oldPlan.days.forEach((d,i)=>{if(i!==opts.day)d.meals.forEach(m=>used.set(m.fam,(used.get(m.fam)||0)+1));});
   cfg._strict=!(cfg.prep&&kind==='semana');

   let ai=null,source='offline',warning='';
   if(mode==='ai'){
     if(!getOpenAIKey()||!isOnline())warning=!getOpenAIKey()?'Sin clave de IA: menú creado sin conexión.':'Sin internet: menú creado sin conexión.';
     else{
       try{
         const cand=aiCandidates(P,cfg,ctx,T0,n);
         const askDays=(cfg.prep&&kind==='semana'&&!single)?[dates[0],dates[Math.min(4,dates.length-1)]]:dates;
         const data=await ask(
           'Planea menús saludables y variados. Usa SOLO identificadores de la lista permitida y respeta el tipo de comida de cada horario. No repitas platillos. Elige combinaciones que sumen las metas y no superen los límites. Responde SOLO JSON: {"dias":[["id","id","id"]]}, con un arreglo por día y en el orden de los horarios.',
           {horarios:slotList(cfg.count).map(([slot,share])=>slot+':'+(isSnack(slot)?'col':slot)+' '+Math.round(share*100)+'%'),
            dias:askDays.map(date=>{const t=C.targets(date,cfg);return {fecha:date,kcal:t.kcal,proteina:t.p,carbohidratos:t.c,grasa:t.f,limites:t.lim,entrenamiento:t.training||undefined};}),
            preferencias:cfg.likes||undefined,dieta:cfg.diet,presupuesto:cfg.budget,presupuestoDiarioMXN:budgetDay?Math.round(budgetDay):undefined,
            ingredientesDisponibles:ctx.have.length?ctx.have:undefined,mealPrep:cfg.prep||undefined,
            leGustan:Object.values(s.taste).filter(t=>t.score>0).slice(-15).map(t=>t.name),
            evitar: [...previous].slice(-40),
            permitidos:cand.groups,
            catalogo:[...cand.chosen.values()].map(it=>[it.id,it.name,Math.round(it.base.kcal),Math.round(it.base.p),Math.round(it.base.c),Math.round(it.base.f),Math.round(it.cost)].join('|')),
            formato:'id|nombre|kcal|proteína|carbohidratos|grasa|costo MXN por porción'});
         ai=aiDays(data);
         if(!ai.length)throw new Error('badjson');
         source='ai';
       }catch(e){warning='La IA no respondió correctamente: se creó el menú sin conexión.';ai=null;}
     }
   }

   let days=[],attempts=0,bestDays=null,bestValue=Infinity;
   do{
     attempts++;
     days=[];
     const u=new Map(used);
     for(let i=0;i<dates.length;i++){
       const date=dates[i];
       if(cfg.prep&&kind==='semana'&&!single&&i!==0&&i!==4){
         const base=days[i<4?0:4];
         const T=C.targets(date,cfg);
         const prior=oldPlan&&oldPlan.days.find(d=>d.date===date);
         const d={date,target:T,source:base.source,prepFrom:base.date,meals:base.meals.map(m=>{
           const keep=prior&&prior.meals.find(x=>x.slot===m.slot&&C.locked(x));
           if(keep)return clone(keep);
           const cp=clone(m);cp.id=uid();cp.eaten=false;cp.skipped=false;cp.logged=null;return cp;
         })};
         tune(d,T,3);delete d.total;days.push(d);continue;
       }
       const aiIndex=(cfg.prep&&kind==='semana'&&!single)?(i===0?0:1):i;
       const prior=single?oldPlan.days[opts.day]:oldPlan&&oldPlan.days.find(d=>d.date===date);
       const d=buildDay(date,cfg,P,ctx,{used:u,previous,recent,ai:ai&&ai[aiIndex],preserve:single||opts.regenerate?prior:null});
       d.source=ai&&ai[aiIndex]&&d.meals.some(m=>m.ai)?'ai':(source==='ai'?'ai':'offline');
       days.push(d);
       d.meals.forEach(m=>u.set(m.fam,(u.get(m.fam)||0)+1));
     }
     // If the library is very restricted, permit at most two occurrences per week.
     const famCount=new Map();let duplicates=0;
     if(!(cfg.prep&&kind==='semana'))days.forEach(d=>d.meals.forEach(m=>{const v=(famCount.get(m.fam)||0)+1;famCount.set(m.fam,v);if(v>1)duplicates++;}));
     const value=days.reduce((a,d)=>a+(fits(sum(d.meals),d.target)?0:10)+dayLoss(sum(d.meals),d.target),0)+duplicates*2+
       (budgetDay&&!single?Math.max(0,days.reduce((a,d)=>a+costDay(d),0)-budgetDay*days.length):0);
     if(value<bestValue){bestValue=value;bestDays=days;}
     if(days.every(d=>fits(sum(d.meals),d.target))&&duplicates===0&&(!budgetDay||days.reduce((a,d)=>a+costDay(d),0)<=budgetDay*days.length+.5))break;
   }while(attempts<3);
   days=bestDays;
   delete cfg._strict;

   const budget=weekly>0?weekly/7*n:0;
   if(budget>0){
     let total=days.reduce((a,d)=>a+costDay(d),0);
     if(total>budget+.5){
       reduceCost(days,cfg,P,budget,single?oldPlan:null,single?opts.day:null);
       total=days.reduce((a,d)=>a+costDay(d),0);
     }
     if(total>budget+.5)throw new Error('No pude ajustar el menú a '+C.money(budget)+' MXN sin perder tus metas. El cálculo más cercano fue '+C.money(Math.ceil(total))+' MXN. Aumenta el presupuesto o usa ingredientes del refri y despensa.');
   }
   cfg.mode=mode;
   let plan;
   if(single){
     plan=oldPlan;
     plan.days[opts.day]=days[0];
     plan.warning=warning;
     remember({days});
   }else{
     plan={id:uid(),kind,start:dates[0],created:Date.now(),cfg,days,source,mode,warning,selected:0,shoppingDone:{}};
     if(kind==='semana'){
       if(opts.regenerate&&oldPlan){
         const idx=s.weeks.findIndex(w=>w.id===oldPlan.id);
         s.weeks.splice(idx,1,plan);
       }else s.weeks.push(plan);
       while(s.weeks.length>6)s.weeks.shift();
       s.weekId=plan.id;s.view='semana';
     }else{s.plans.dia=plan;s.view='dia';}
     remember(plan);
   }
   save();
   return plan;
 }finally{busy=false;drawBusy(false);}
}

function reduceCost(days,cfg,P,budget,plan,dayIndex){
 const total=()=>days.reduce((a,d)=>a+costDay(d),0);
 const prep=cfg.prep&&days.length===7;
 for(let pass=0;pass<4&&total()>budget;pass++){
   for(let di=0;di<days.length&&total()>budget;di++){
     const d=days[di];
     if(prep&&di!==0&&di!==4)continue;
     for(let mi=0;mi<d.meals.length&&total()>budget;mi++){
       const m=d.meals[mi];
       if(C.locked(m)||m.kind==='restaurante'||m.manual)continue;
       const group=prep?(di===0?days.slice(0,4):days.slice(4)):[d];
       const used=new Set();
       [...days,...(plan?plan.days.filter((_,i)=>i!==dayIndex):[])].forEach(x=>x.meals.forEach(y=>used.add(y.fam)));
       const t=slotTarget(d.target,(slotList(cfg.count).find(x=>x[0]===m.slot)||[m.slot,.2])[1]);
       let best=null,bs=Infinity;
       for(const it of (P[m.slot]||[])){
         if(it.fam!==m.fam&&(used.has(it.fam))&&!(cfg.prep||cfg._strict===false))continue;
         if(d.meals.some((x,j)=>j!==mi&&x.fam===it.fam))continue;
         const q=initialQ(it,m.n.kcal||t.kcal);
         if(it.cost*q>=m.cost*.97)continue;
         const trial=d.meals.map((x,j)=>j===mi?meal(it,m.slot,q):x);
         const nu=sum(trial),loss=dayLoss(nu,d.target);
         if(!fits(nu,d.target)&&loss>dayLoss(sum(d.meals),d.target)+.15)continue;
         const score=it.cost*q/Math.max(1,m.cost)+loss*.6;
         if(score<bs){bs=score;best=it;}
       }
       if(best){
         for(const gd of group){
           const old=gd.meals[mi];if(!old||C.locked(old))continue;
           gd.meals[mi]=meal(best,old.slot,initialQ(best,old.n.kcal));
           tune(gd,gd.target,2);delete gd.total;
         }
       }
     }
   }
 }
}

/* Ajuste automático cuando cambian el diario o los entrenamientos */
let syncing=false;
async function sync(){
 if(syncing||busy||!S||!S.menus)return false;
 const s=st(),changed=[];
 for(const p of C.allPlans()){
   for(const d of p.days){
     if(d.date<dkey())continue;
     const T=C.targets(d.date,p.cfg);
     const o=d.target||{};
     if(Math.abs(num(o.kcal)-T.kcal)>2||Math.abs(num(o.c)-T.c)>3||Math.abs(num(o.f)-T.f)>3||Math.abs(num(o.p)-T.p)>3||!o.lim||
       Math.abs(o.lim.f-T.lim.f)>1||Math.abs(o.lim.az-T.lim.az)>1||Math.abs(o.lim.na-T.lim.na)>1)changed.push({p,d,T});
   }
 }
 if(!changed.length)return false;
 syncing=true;
 try{
   await C.load();
   for(const {p,d,T} of changed){
     const cfg=p.cfg;
     d.target=T;
     // Rebalance portions without replacing manually chosen dishes unless necessary.
     const manual=d.meals.filter(m=>m.manual);
     d.meals.forEach(m=>{if(m.manual&&!C.locked(m))m._restore=true;});
     // Keep swapped dishes; only adjust their portions.
     d.meals.forEach(m=>{m.manual=false;});
     tune(d,T,4);
     if(!fits(sum(d.meals),T)){
       const P=C.pools(C.allowed(cfg));
       const used=new Set();
       p.days.forEach(x=>x.meals.forEach(m=>used.add(m.fam)));
       for(let i=0;i<d.meals.length&&!fits(sum(d.meals),T);i++){
         const m=d.meals[i];
         if(C.locked(m)||m.kind==='restaurante'||m._restore||m.craving)continue;
         let best=null,bl=dayLoss(sum(d.meals),T);
         const pool=shuffle(P[m.slot]||[]).slice(0,70);
         for(const it of pool){
           if(used.has(it.fam)&&!(cfg.prep&&p.kind==='semana'))continue;
           if(d.meals.some((x,j)=>j!==i&&x.fam===it.fam))continue;
           const trial=meal(it,m.slot,initialQ(it,m.n.kcal));
           const ns=d.meals.map((x,j)=>j===i?trial:x);
           const l=dayLoss(sum(ns),T);
           if(l<bl){bl=l;best=trial;}
         }
         if(best){used.delete(m.fam);used.add(best.fam);d.meals[i]=best;tune(d,T,3);}
       }
     }
     manual.forEach(m=>{m.manual=true;delete m._restore;});
     delete d.total;
   }
   save();return true;
 }catch(e){return false;}
 finally{syncing=false;}
}
function drawBusy(on){document.querySelectorAll('[data-fm-gen]').forEach(b=>b.disabled=on);document.querySelectorAll('.fm-busy').forEach(e=>e.classList.toggle('hidden',!on));}
Object.assign(C,{ask,generate,prefScore,context,costDay,costPlan,slotList,sync,resolve,isBusy:()=>busy});
})();
