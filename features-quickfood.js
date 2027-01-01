
(function(){
'use strict';
const C=window.FitIAMenu.core;
let lastAdded=null;
function clean(e){
 const x=copyData(e);delete x.id;delete x.menuId;delete x.planId;return x;
}
function scale(e,factor,meal){
 const x=clean(e);x.meal=meal;
 if(factor!==1){
   NKEYS.forEach(k=>{if(x[k]!=null)x[k]=(k==='kcal'||k==='na')?Math.round(num(x[k])*factor):r1(num(x[k])*factor);});
   if(x.grams)x.grams=Math.round(num(x.grams)*factor);
   if(x.qty)x.qty=r1(num(x.qty)*factor);
   x.portion=r1(factor)+' × '+(e.portion||(e.grams?e.grams+' g':'porción'));
 }
 return x;
}
function totals(items){return {kcal:Math.round(items.reduce((a,x)=>a+num(x.kcal),0)),p:r1(items.reduce((a,x)=>a+num(x.p),0))};}
function frequent(meal){
 const map=new Map(),today=dkey(),from=addDays(today,-59);
 Object.keys(S.foods||{}).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=from&&d<=today).sort().forEach(d=>{
   dayFoods(d).forEach(e=>{
     if(!e||!e.name)return;
     const k=norm(e.name).trim();
     const v=map.get(k)||{item:e,count:0,same:0,last:d};
     v.item=e;v.count++;v.last=d;if(e.meal===meal)v.same++;
     map.set(k,v);
   });
 });
 return [...map.values()].sort((a,b)=>(b.count+b.same)-(a.count+a.same)||b.last.localeCompare(a.last));
}
let adding=false;
async function add(items,date,meal,factor=1){
 if(!items.length||adding)return false;
 adding=true;
 try{
   const entries=items.map(e=>scale(e,factor,meal));
   const existing=dayFoods(date).filter(e=>e.meal===meal);
   if(entries.every(e=>existing.some(x=>norm(x.name)===norm(e.name)))){
     if(!await confirmBox('Estos alimentos ya están registrados en '+esc(mealName(meal))+' de '+esc(fmtShort(date))+'. ¿Agregarlos otra vez?','Agregar otra vez'))return false;
   }
   const ch=limCheck(entries,date);
   if(ch.over.length){
     if(!await confirmBox(ch.over.map(x=>esc(limLine(x))).join('<br>')+'<br><br>Puedes elegir una porción más pequeña. Si ya lo comiste, puedes registrarlo.','Registrar igual'))return false;
   }
   const allergens=C.list(C.st().cfg.allergies).filter(Boolean);
   const hits=allergens.filter(a=>entries.some(e=>norm(e.name).includes(norm(a))));
   if(hits.length&&!await confirmBox('El nombre de esta comida coincide con una alergia que registraste: '+esc(hits.join(', '))+'. ¿Quieres registrarla?','Registrar'))return false;
   const ids=[];
   entries.forEach(e=>{addFoodEntry(date,e);ids.push(e.id);});
   lastAdded={date,ids};save();render();
   toast('Agregado a '+mealName(meal));
   return true;
 }finally{adding=false;}
}
function undo(){
 if(!lastAdded)return;
 const {date,ids}=lastAdded;
 S.foods[date]=dayFoods(date).filter(e=>!ids.includes(e.id));
 lastAdded=null;save();render();toast('Registro deshecho');
}
function diary(d,k){
 if(d>dkey())return '';
 const prev=dayFoods(addDays(d,-1)).filter(x=>x.meal===k);
 return '<button type="button" class="btn sm ghost block" style="margin-top:6px" data-qf="open" data-meal="'+k+'" data-date="'+d+'">'+(prev.length?'↻ Repetir de ayer o agregar frecuentes':'↻ Agregar de frecuentes o guardadas')+'</button>';
}
function open(opts={}){
 let date=opts.date||(TAB==='comida'?SEL_DATE:dkey());
 let meal=MEALS.some(m=>m[0]===opts.meal)?opts.meal:defaultMeal();
 let tab='ayer',query='',factor=1;
 const sh=openSheet('↻ Agregar comida rápida','<div id="qfBody"></div>');
 const body=$('#qfBody',sh.el);
 const yesterday=()=>addDays(date,-1);
 function row(text,sub,attrs,button='Agregar'){
   return '<div class="item" style="gap:8px"><div class="grow" style="min-width:0;overflow-wrap:anywhere"><b>'+esc(text)+'</b><span>'+esc(sub)+'</span></div><button class="btn sm primary" '+attrs+'>'+button+'</button></div>';
 }
 function desc(e){return [e.portion||(e.grams?e.grams+' g':''),Math.round(num(e.kcal)*factor)+' kcal','P '+r1(num(e.p)*factor)+' g'].filter(Boolean).join(' · ');}
 function draw(){
   if(!body.isConnected)return;
   const prev=dayFoods(yesterday()),same=prev.filter(x=>x.meal===meal);
   let content='';
   let freq=[],other=[];
   if(tab==='ayer'){
     if(same.length){
       const t=totals(same.map(e=>scale(e,factor,meal)));
       content='<div class="card tight"><h3>'+esc(mealName(meal))+' de '+esc(fmtShort(yesterday()))+'</h3>'+same.map(e=>'<div class="small" style="padding:5px 0">'+esc(e.name)+' <span class="muted">· '+esc(desc(e))+'</span></div>').join('')+
       '<p class="small muted">Total: '+t.kcal+' kcal · P '+t.p+' g</p><button class="btn primary block" id="qfRepeat">↻ Repetir esta comida</button></div>'+
       '<details style="margin-bottom:12px"><summary>Agregar solo un alimento</summary><div class="list">'+same.map((e,i)=>row(e.name,desc(e),'data-qfsame="'+i+'"')).join('')+'</div></details>';
     }else content='<div class="empty">No hay '+esc(mealName(meal).toLowerCase())+' registrado el '+esc(fmtShort(yesterday()))+'.</div>';
     other=MEALS.filter(m=>m[0]!==meal&&prev.some(e=>e.meal===m[0]));
     if(other.length)content+='<div class="section-title"><h2>Otras comidas del día anterior</h2></div><div class="list">'+other.map(([k,l])=>{
       const xs=prev.filter(e=>e.meal===k),t=totals(xs);
       return row(l,xs.map(e=>e.name).join(', ')+' · '+Math.round(t.kcal*factor)+' kcal','data-qfother="'+k+'"');
     }).join('')+'</div>';
   }else if(tab==='frecuentes'){
     freq=frequent(meal).filter(x=>!query||norm(x.item.name).includes(norm(query))).slice(0,30);
     content='<input class="inp" id="qfSearch" type="search" placeholder="Buscar en tus alimentos frecuentes" aria-label="Buscar alimentos frecuentes" value="'+esc(query)+'"><div class="list" id="qfFreq" style="margin-top:10px"></div>';
   }else{
     const saved=S.savedMeals||[];
     content=saved.length?'<div class="list">'+saved.map(s=>{
       const t=totals(s.items);
       return '<div style="border-bottom:1px solid var(--line)">'+row(s.name,s.items.map(e=>e.name).join(', ')+' · '+Math.round(t.kcal*factor)+' kcal · P '+r1(t.p*factor)+' g','data-qfsaved="'+esc(s.id)+'"')+'<button class="link small" style="margin-bottom:8px" data-qfdel="'+esc(s.id)+'">Eliminar comida guardada</button></div>';
     }).join('')+'</div>':'<div class="empty">Guarda una comida completa para volver a registrarla cualquier día.</div>';
     const sources=[];
     MEALS.forEach(([k,l])=>{
       const today=dkey();
       const ds=[date,today,addDays(today,-1),yesterday()].filter((v,i,a)=>a.indexOf(v)===i);
       ds.forEach(d=>{const xs=dayFoods(d).filter(e=>e.meal===k);if(xs.length)sources.push({d,k,l,xs});});
     });
     if(sources.length)content+='<div class="card tight" style="margin-top:12px"><h3>Guardar una comida del diario</h3><label class="f" for="qfSource">Comida</label><select class="inp" id="qfSource">'+sources.map((s,i)=>'<option value="'+i+'" '+(s.k===meal&&s.d===date?'selected':'')+'>'+esc(s.l+' · '+fmtShort(s.d)+' · '+s.xs.map(e=>e.name).join(', ').slice(0,65))+'</option>').join('')+'</select>'+
     '<label class="f" for="qfName">Nombre</label><input class="inp" id="qfName" maxlength="80" placeholder="Ej. Mi desayuno de siempre"><button class="btn primary block" id="qfSave" style="margin-top:10px">Guardar comida</button></div>';
     else content+='<p class="small muted">Registra una comida hoy o ayer para poder guardarla.</p>';
     body._sources=sources;
   }
   body.innerHTML='<div class="grid2"><div><label class="f" for="qfDate">Agregar al día</label><input class="inp" id="qfDate" type="date" value="'+date+'" max="'+dkey()+'"></div><div><label class="f" for="qfPortion">Porción</label><select class="inp" id="qfPortion">'+[[.5,'Media'],[1,'Normal'],[1.5,'1.5 porciones'],[2,'Doble']].map(([v,l])=>'<option value="'+v+'" '+(factor===v?'selected':'')+'>'+l+'</option>').join('')+'</select></div></div>'+
   '<div class="chips" style="margin:12px 0">'+MEALS.map(([k,l,e])=>'<button class="chip '+(meal===k?'on':'')+'" data-qfmeal="'+k+'">'+e+' '+l+'</button>').join('')+'</div>'+
   '<div class="chips" style="margin-bottom:12px">'+[['ayer','Día anterior'],['frecuentes','Frecuentes'],['guardadas','Comidas guardadas']].map(([k,l])=>'<button class="chip '+(tab===k?'on':'')+'" data-qftab="'+k+'" style="'+(tab===k?'border-color:var(--acc);color:var(--acc)':'')+'">'+l+'</button>').join('')+'</div>'+
   (lastAdded&&lastAdded.ids.some(id=>dayFoods(lastAdded.date).some(e=>e.id===id))?'<div class="note between" style="margin-bottom:12px;gap:8px"><span>Último registro agregado: '+lastAdded.ids.length+' '+(lastAdded.ids.length===1?'alimento':'alimentos')+'</span><button class="btn sm" id="qfUndo">Deshacer</button></div>':'')+content;
   const commit=async xs=>{if(await add(xs,date,meal,factor))draw();};
   $('#qfDate',body).onchange=e=>{const v=e.target.value;if(!v||v>dkey()){toast('Elige hoy o un día anterior');e.target.value=date;return;}date=v;draw();};
   $('#qfPortion',body).onchange=e=>{factor=Number(e.target.value);draw();};
   $$('[data-qfmeal]',body).forEach(b=>b.onclick=()=>{meal=b.dataset.qfmeal;b.classList.add('on');draw();});
   $$('[data-qftab]',body).forEach(b=>b.onclick=()=>{tab=b.dataset.qftab;draw();});
   if($('#qfUndo',body))$('#qfUndo',body).onclick=()=>{undo();draw();};
   if($('#qfRepeat',body))$('#qfRepeat',body).onclick=()=>commit(same);
   $$('[data-qfsame]',body).forEach(b=>b.onclick=()=>commit([same[+b.dataset.qfsame]]));
   $$('[data-qfother]',body).forEach(b=>b.onclick=()=>commit(prev.filter(e=>e.meal===b.dataset.qfother)));
   const search=$('#qfSearch',body);
   if(search){
     const list=()=>{
       freq=frequent(meal).filter(x=>!query||norm(x.item.name).includes(norm(query))).slice(0,30);
       $('#qfFreq',body).innerHTML=freq.length?freq.map((x,i)=>row(x.item.name,desc(x.item)+' · '+x.count+(x.count===1?' vez':' veces'),'data-qffreq="'+i+'"')).join(''):'<div class="empty">No se encontraron alimentos.</div>';
       $$('[data-qffreq]',body).forEach(b=>b.onclick=()=>commit([freq[+b.dataset.qffreq].item]));
     };
     search.oninput=()=>{query=search.value;list();};list();
   }
   $$('[data-qfsaved]',body).forEach(b=>b.onclick=()=>{const s=(S.savedMeals||[]).find(x=>x.id===b.dataset.qfsaved);if(s)commit(s.items);});
   $$('[data-qfdel]',body).forEach(b=>b.onclick=async()=>{
     if(!await confirmBox('¿Eliminar esta comida guardada? Los registros del diario se conservan.','Eliminar'))return;
     S.savedMeals=(S.savedMeals||[]).filter(s=>s.id!==b.dataset.qfdel);save();draw();
   });
   if($('#qfSave',body))$('#qfSave',body).onclick=()=>{
     const source=body._sources[Number($('#qfSource',body).value)];if(!source)return;
     const name=$('#qfName',body).value.trim();
     if(!name){toast('Escribe un nombre para la comida');$('#qfName',body).focus();return;}
     S.savedMeals=S.savedMeals||[];
     S.savedMeals.unshift({id:uid(),name,items:source.xs.map(clean)});
     save();draw();toast('Comida guardada');
   };
 }
 draw();
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-qf="open"]');if(b)open({meal:b.dataset.meal,date:b.dataset.date});
});
C.hubItems.push(['quickfood','↻','Comidas rápidas','Repite comidas y guarda tus combinaciones']);
C.actions.quickfood=()=>open();
window.FitIAQuickFood={open,diary,frequent,scale};
})();
