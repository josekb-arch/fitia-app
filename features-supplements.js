
(function(){
'use strict';
const C=window.FitIAMenu.core;
const DAYS=[[1,'L'],[2,'M'],[3,'X'],[4,'J'],[5,'V'],[6,'S'],[0,'D']];
function list(){if(!Array.isArray(S.supplements))S.supplements=[];return S.supplements;}
function logs(){if(!S.supplementLog||typeof S.supplementLog!=='object')S.supplementLog={};return S.supplementLog;}
function taken(id,d){return (logs()[d]||{})[id]||null;}
function due(s,d){return d>=(s.created||d)&&(s.days||[]).includes(parseD(d).getDay());}
function toggle(id,d=dkey()){
 const s=list().find(x=>x.id===id);if(!s||d>dkey())return;
 const L=logs();L[d]=L[d]||{};
 if(L[d][id]){
   if(L[d][id].usedStock&&s.stock!=null)s.stock=r1(num(s.stock)+1);
   delete L[d][id];
 }else{
   let usedStock=false;
   if(s.stock!=null&&s.stock>0){s.stock=Math.max(0,r1(s.stock-1));usedStock=true;}
   L[d][id]={time:new Date().toTimeString().slice(0,5),dose:s.dose||'',usedStock};
 }
 save();
}
function edit(id=null,preset='',after=()=>{}){
 const old=id?list().find(s=>s.id===id):null;
 const s=old||{name:preset,dose:'',time:'',days:[0,1,2,3,4,5,6],stock:null};
 const sh=openSheet(old?'Editar suplemento':'Agregar suplemento','<div id="spEdit">'+
 '<label class="f" for="spName">Nombre</label><input class="inp" id="spName" maxlength="80" value="'+esc(s.name)+'" placeholder="Ej. Creatina monohidratada">'+
 '<label class="f" for="spDose">Cantidad por toma (opcional)</label><input class="inp" id="spDose" maxlength="60" value="'+esc(s.dose)+'" placeholder="La cantidad que te indicaron">'+
 '<label class="f" for="spTime">Hora del recordatorio (opcional)</label><input class="inp" type="time" id="spTime" value="'+esc(s.time)+'">'+
 '<label class="f">Días</label><div class="chips" id="spDays">'+DAYS.map(([d,l])=>'<label class="fm-check" style="margin:4px 8px"><input type="checkbox" data-spday="'+d+'" '+(s.days.includes(d)?'checked':'')+' aria-label="'+DAYS_ES[d]+'"><span>'+l+'</span></label>').join('')+'</div>'+
 '<label class="f" for="spStock">Porciones disponibles (opcional)</label><input class="inp" type="number" inputmode="numeric" min="0" max="10000" step="1" id="spStock" value="'+(s.stock==null?'':s.stock)+'" placeholder="Sin control de inventario">'+
 '<p class="small muted">Los recordatorios usan los ajustes generales de Recordatorios. Si eres menor de edad, consulta con tus padres y un médico antes de tomar suplementos.</p>'+
 '<button class="btn primary block" id="spSave">Guardar</button>'+
 (old?'<button class="btn danger block" style="margin-top:8px" id="spDelete">Eliminar suplemento</button>':'')+'</div>');
 const root=$('#spEdit',sh.el);
 $('#spSave',root).onclick=()=>{
   const name=$('#spName',root).value.trim(),dose=$('#spDose',root).value.trim(),time=$('#spTime',root).value;
   const days=$$('[data-spday]',root).filter(x=>x.checked).map(x=>+x.dataset.spday);
   const raw=$('#spStock',root).value,stock=raw===''?null:Number(raw);
   if(!name){toast('Escribe el nombre del suplemento');return;}
   if(!days.length){toast('Elige al menos un día');return;}
   if(stock!=null&&(!Number.isInteger(stock)||stock<0||stock>10000)){toast('Escribe un número válido de porciones');return;}
   const v={name,dose,time,days,stock};
   if(old)Object.assign(old,v);else list().push({id:uid(),created:dkey(),...v});
   save();sh.close();after();toast('Suplemento guardado');
 };
 if(old)$('#spDelete',root).onclick=async()=>{
   if(!await confirmBox('¿Eliminar '+esc(old.name)+' y sus registros?','Eliminar'))return;
   S.supplements=list().filter(x=>x.id!==old.id);
   Object.values(logs()).forEach(day=>delete day[old.id]);
   save();sh.close();after();
 };
}
function open(){
 let date=dkey();
 const sh=openSheet('💊 Suplementos','<div id="spBody"></div>');
 const body=$('#spBody',sh.el);
 function draw(){
   if(!body.isConnected)return;
   const all=list(),days=weekDays(dkey());
   let scheduled=0,done=0;
   days.forEach(d=>all.forEach(s=>{if(due(s,d)){scheduled++;if(taken(s.id,d))done++;}}));
   const remindersNeeded=all.some(s=>s.time);
   body.innerHTML='<div class="note" style="margin-bottom:12px">Registra solo lo que ya tomas. Los suplementos son opcionales: prioriza una alimentación variada.'+(num(S.profile.age,15)<18?' Antes de tomar creatina u otro suplemento, consulta a tus padres y a un médico.':'')+'</div>'+
   '<div class="grid2"><button class="btn primary" id="spAdd">＋ Agregar</button><button class="btn" id="spCreatine">＋ Creatina</button></div>'+
   '<label class="f" for="spDate">Fecha</label><input class="inp" type="date" id="spDate" max="'+dkey()+'" value="'+date+'">'+
   '<div style="margin-top:12px">'+(all.length?all.map(s=>{
     const t=taken(s.id,date),isDue=due(s,date),low=s.stock!=null&&s.stock<=5;
     return '<div class="card tight"><div class="between" style="align-items:flex-start;gap:10px"><div class="grow" style="min-width:0;overflow-wrap:anywhere"><h3 style="margin:0 0 5px">'+esc(s.name)+'</h3><div class="small muted">'+esc([s.dose,s.time,s.days.length===7?'Todos los días':DAYS.filter(([d])=>s.days.includes(d)).map(([,l])=>l).join(' ')].filter(Boolean).join(' · '))+'</div>'+
     (!isDue&&!t?'<div class="small muted">No programado para este día</div>':'')+
     (s.stock!=null?'<div class="small" style="margin-top:5px;'+(low?'color:var(--orange);font-weight:700':'')+'">'+(low?'⚠️ ':'')+'Quedan '+s.stock+' porciones'+(low?' · considera reponer':'')+'</div>':'')+
     '</div><button class="btn sm '+(t?'':'primary')+'" data-sptake="'+esc(s.id)+'" aria-pressed="'+(!!t)+'">'+(t?'✓ Tomado':'Marcar tomado')+'</button></div>'+
     '<div style="display:flex;justify-content:space-between;gap:4px;margin:12px 0">'+days.map(d=>'<div style="text-align:center;flex:1" class="small"><div class="muted">'+DAYS.find(x=>x[0]===parseD(d).getDay())[1]+'</div><div style="margin-top:4px;color:'+(taken(s.id,d)?'var(--acc)':'var(--muted)')+'">'+(taken(s.id,d)?'✓':due(s,d)?'○':'–')+'</div></div>').join('')+'</div>'+
     '<div class="row"><button class="btn sm ghost" data-spedit="'+esc(s.id)+'">Editar</button>'+(s.stock!=null?'<button class="btn sm ghost" data-sprefill="'+esc(s.id)+'">Reponer</button>':'')+'</div></div>';
   }).join(''):'<div class="empty">Todavía no agregas suplementos.</div>')+'</div>'+
   (all.length?'<p class="small muted">Últimos 7 días: '+done+' de '+scheduled+' tomas programadas registradas.</p>':'')+
   (remindersNeeded?'<div class="card tight"><p class="small">'+(S.settings.reminders.on?'Los recordatorios están activos.':'Activa los recordatorios generales para recibir avisos de tus suplementos.')+'</p><button class="btn sm" id="spReminders">Configurar recordatorios</button></div>':'');
   $('#spAdd',body).onclick=()=>edit(null,'',draw);
   $('#spCreatine',body).onclick=()=>edit(null,'Creatina monohidratada',draw);
   $('#spDate',body).onchange=e=>{if(!e.target.value||e.target.value>dkey()){toast('Elige hoy o un día anterior');e.target.value=date;return;}date=e.target.value;draw();};
   $$('[data-sptake]',body).forEach(b=>b.onclick=()=>{toggle(b.dataset.sptake,date);draw();});
   $$('[data-spedit]',body).forEach(b=>b.onclick=()=>edit(b.dataset.spedit,'',draw));
   const rem=$('#spReminders',body);if(rem)rem.onclick=()=>FitIAReminders.open();
   $$('[data-sprefill]',body).forEach(b=>b.onclick=()=>{
     const s=list().find(x=>x.id===b.dataset.sprefill);if(!s)return;
     const p=openSheet('Reponer '+esc(s.name),'<label class="f" for="spRefill">Porciones que agregas</label><input class="inp" id="spRefill" type="number" inputmode="numeric" min="1" max="10000" step="1"><button class="btn primary block" id="spRefillSave" style="margin-top:12px">Agregar porciones</button>');
     $('#spRefillSave',p.el).onclick=()=>{
       const n=Number($('#spRefill',p.el).value);
       if(!Number.isInteger(n)||n<1||num(s.stock)+n>10000){toast('Escribe una cantidad válida');return;}
       s.stock=num(s.stock)+n;save();p.close();draw();
     };
   });
 }
 draw();
}
C.hubItems.push(['supplements','💊','Suplementos','Registro diario, recordatorios e inventario']);
C.actions.supplements=open;
window.FitIASupplements={open,toggle,taken,due};
})();
