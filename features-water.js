
(function(){
'use strict';
const C=window.FitIAMenu.core;
let undoItem=null;
function bottles(){
 if(!Array.isArray(S.waterBottles)||!S.waterBottles.length)S.waterBottles=[{id:'glass',name:'Vaso',ml:250},{id:'bottle',name:'Mi botella',ml:750}];
 return S.waterBottles;
}
function total(){return num((S.water||{})[dkey()]);}
function add(ml,name='Agua'){
 ml=Number(ml);
 if(!Number.isInteger(ml)||ml<1||ml>3000){toast('Escribe entre 1 y 3000 ml');return false;}
 const d=dkey(),id=uid();
 S.water[d]=num(S.water[d])+ml;
 S.waterLog=S.waterLog||{};
 S.waterLog[d]=S.waterLog[d]||[];
 S.waterLog[d].push({id,ml,name,time:new Date().toTimeString().slice(0,5)});
 Object.keys(S.waterLog).forEach(k=>{if(k<addDays(d,-30))delete S.waterLog[k];});
 undoItem={d,id,ml};
 save();checkBadges();update(true);toast('＋'+ml+' ml de agua');
 return true;
}
function undo(){
 if(!undoItem)return;
 const {d,id,ml}=undoItem;
 S.water[d]=Math.max(0,num(S.water[d])-ml);
 if(S.waterLog&&S.waterLog[d])S.waterLog[d]=S.waterLog[d].filter(x=>x.id!==id);
 undoItem=null;save();update(true);toast('Registro de agua deshecho');
}
function widget(kind){
 const ml=total(),goal=num(S.waterGoal)||2000;
 return '<div class="card tight" data-fw="'+kind+'"><div class="between"><h3 style="margin:0">💧 Agua de hoy</h3><b class="small">'+ml+' / '+goal+' ml</b></div>'+
 '<div class="bar" style="margin:10px 0"><i style="width:'+clamp(ml/goal*100,0,100)+'%;background:var(--blue)"></i></div>'+
 '<div class="row" style="flex-wrap:wrap;gap:6px">'+bottles().map(b=>'<button type="button" class="btn sm" style="max-width:100%;overflow-wrap:anywhere" data-fwadd="'+esc(b.id)+'">＋'+b.ml+' ml · '+esc(b.name)+'</button>').join('')+
 (undoItem&&undoItem.d===dkey()?'<button type="button" class="btn sm ghost" data-fwundo>Deshacer</button>':'')+
 (kind!=='sheet'?'<button type="button" class="btn sm ghost" data-fwopen>Personalizar</button>':'')+'</div></div>';
}
function update(refreshMain=false){
 const y=window.scrollY;
 document.querySelectorAll('[data-fw]').forEach(el=>{if(el.dataset.fw!=='sheet')el.outerHTML=widget(el.dataset.fw);});
 drawSheet();
 if(refreshMain&&(TAB==='hoy'||TAB==='progreso')){
   // Training may contain unsaved inputs; render only when no training screen is open.
   if(!document.getElementById('trainScreen')){render();window.scrollTo({top:y});}
 }
}
let sheetBody=null,sheet=null;
function drawSheet(){
 if(!sheetBody||!sheetBody.isConnected)return;
 const d=dkey(),ml=total(),goal=num(S.waterGoal)||2000;
 const log=(S.waterLog||{})[d]||[];
 sheetBody.innerHTML=widget('sheet')+
 '<p class="small muted">'+(ml>=goal?'Alcanzaste tu meta de agua de hoy.':'Te faltan '+(goal-ml)+' ml para tu meta de hoy. Bebe a lo largo del día, sin tomar grandes cantidades de golpe.')+'</p>'+
 '<div class="card tight"><h3>Otra cantidad</h3><div class="row"><input class="inp" id="fwCustom" type="number" inputmode="numeric" min="1" max="3000" step="1" placeholder="ml" aria-label="Otra cantidad de agua en ml" value="'+customValue+'"><button class="btn primary" id="fwCustomAdd">Agregar</button></div></div>'+
 '<div class="card tight"><h3>Mis vasos y botellas</h3>'+bottles().map(b=>'<div class="between" style="padding:7px 0;gap:8px"><span style="overflow-wrap:anywhere">'+esc(b.name)+' · '+b.ml+' ml</span><button class="btn sm ghost" data-fwdel="'+esc(b.id)+'">Quitar</button></div>').join('')+
 (bottles().length<5?'<div class="grid2" style="margin-top:10px"><input class="inp" id="fwName" maxlength="24" placeholder="Nombre" aria-label="Nombre de la botella"><input class="inp" id="fwMl" type="number" inputmode="numeric" min="1" max="3000" step="1" placeholder="Capacidad en ml" aria-label="Capacidad en ml"></div><button class="btn block" id="fwSave" style="margin-top:8px">Guardar botella</button>':'<p class="small muted">Puedes guardar hasta 5 botellas.</p>')+'</div>'+
 '<div class="card tight"><h3>Registros rápidos de hoy</h3>'+(log.length?log.slice().reverse().map(x=>'<div class="between small" style="padding:6px 0"><span>'+esc(x.time)+' · '+esc(x.name)+'</span><b>'+x.ml+' ml</b></div>').join(''):'<p class="small muted">Aquí aparecerán los registros que hagas desde este panel o durante un entrenamiento.</p>')+'</div>'+
 '<div class="card tight"><h3>Últimos 7 días</h3>'+weekDays(d).reverse().map(k=>'<div class="between small" style="padding:6px 0"><span>'+esc(fmtShort(k))+'</span><b>'+(num(S.water[k])?num(S.water[k])+' ml'+(num(S.water[k])>=goal?' ✓':''):'Sin registro')+'</b></div>').join('')+'</div>'+
 '<button class="btn block ghost" id="fwSmart">🌡️ Ajustar meta por clima y ejercicio</button>';
 const custom=$('#fwCustom',sheetBody);
 custom.oninput=()=>customValue=custom.value;
 $('#fwCustomAdd',sheetBody).onclick=()=>{const v=Number(custom.value);customValue='';if(!add(v,'Otra cantidad'))customValue=String(v||'');};
 const sv=$('#fwSave',sheetBody);
 if(sv)sv.onclick=()=>{
   const name=$('#fwName',sheetBody).value.trim(),ml=Number($('#fwMl',sheetBody).value);
   if(!name||!Number.isInteger(ml)||ml<1||ml>3000){toast('Escribe un nombre y una capacidad entre 1 y 3000 ml');return;}
   bottles().push({id:uid(),name,ml});save();update();toast('Botella guardada');
 };
 $$('[data-fwdel]',sheetBody).forEach(b=>b.onclick=()=>{
   if(bottles().length===1){toast('Conserva al menos una botella o vaso');return;}
   S.waterBottles=bottles().filter(x=>x.id!==b.dataset.fwdel);save();update();
 });
 $('#fwSmart',sheetBody).onclick=()=>openSmartWater();
}
let customValue='';
function open(){
 customValue='';
 sheet=openSheet('💧 Agua rápida','<div id="fwBody"></div>');
 sheetBody=$('#fwBody',sheet.el);
 if(document.getElementById('trainScreen')){
   sheet.el.style.zIndex='71';
   document.querySelectorAll('#sheetRoot .sheet-bg').forEach(el=>{if(el.nextElementSibling===sheet.el)el.style.zIndex='70';});
 }
 drawSheet();
}
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-fwadd],[data-fwundo],[data-fwopen]');if(!a)return;
 e.stopPropagation();
 if(a.hasAttribute('data-fwadd')){const b=bottles().find(x=>x.id===a.dataset.fwadd);if(b)add(b.ml,b.name);}
 else if(a.hasAttribute('data-fwundo'))undo();
 else open();
});
window.addEventListener('load',()=>{
 try{
   const u=new URL(location.href),q=u.searchParams.get('atajo');
   if(!q||!S.onboarded)return;
   u.searchParams.delete('atajo');history.replaceState(null,'',u.pathname+u.search+u.hash);
   if(q==='agua')open();
   else if(q==='comida'&&window.FitIAQuickFood){go('comida');FitIAQuickFood.open({date:dkey()});}
   else if(q==='entrenar')go('rutinas');
 }catch(_){}
});
C.hubItems.push(['water','💧','Agua rápida','Tus botellas y registro durante el entrenamiento']);
C.actions.water=open;
window.FitIAWater={open,add,undo,widget};
})();
