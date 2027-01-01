
(function(){
'use strict';
const C=window.FitIAMenu.core;
const DAYS=[[1,'Lun'],[2,'Mar'],[3,'Mié'],[4,'Jue'],[5,'Vie'],[6,'Sáb'],[0,'Dom']];
function cfg(){
 const rm=S.settings.reminders;
 if(!Array.isArray(rm.comida))rm.comida=['08:30','14:30','20:30'];
 if(!Array.isArray(rm.comidaOn))rm.comidaOn=[true,true,true];
 if(!Array.isArray(rm.dias))rm.dias=[0,1,2,3,4,5,6];
 if(!Array.isArray(rm.trainDays))rm.trainDays=[0,1,2,3,4,5,6];
 if(typeof rm.skipDone!=='boolean')rm.skipDone=true;
 if(!rm.aguaDesde)rm.aguaDesde='09:00';
 if(!rm.aguaHasta)rm.aguaHasta='21:00';
 return rm;
}
const minutes=t=>{const m=String(t||'').match(/^(\d{2}):(\d{2})$/);return m?(+m[1])*60+(+m[2]):-1;};
const hhmm=n=>pad(Math.floor(n/60))+':'+pad(n%60);
function planned(date){
 const p=S.coachPlan;
 if(!p||!Array.isArray(p.days))return null;
 const d=p.days.find(x=>x.date===date&&x.routine);
 if(d)return {rest:false,label:d.label||d.routine.name||'Entrenamiento'};
 const dates=[...p.days,...(p.rest||[])].map(x=>x.date).filter(Boolean).sort();
 const start=p.start||dates[0],end=p.end||dates[dates.length-1];
 if(start&&end&&date>=start&&date<=end)return {rest:true,label:'Descanso'};
 return null;
}
function schedule(date){
 const rm=cfg(),wd=parseD(date).getDay(),out=[];
 if(!rm.dias.includes(wd))return out;
 const meals=[['desayuno','Desayuno','desayunar'],['comida','Comida','comer'],['cena','Cena','cenar']];
 meals.forEach(([meal,label,verb],i)=>{
   if(rm.comidaOn[i]!==false&&minutes(rm.comida[i])>=0){
     const plans=C.allPlans().slice().reverse();
     const p=plans.find(p=>p.days.some(d=>d.date===date));
     const dish=p&&p.days.find(d=>d.date===date).meals.find(m=>m.slot===(i===0?'desayuno':i===1?'comida':'cena'));
     out.push({id:'comida'+i,type:'meal',meal,time:rm.comida[i],title:'🍽️ Hora de '+verb,body:dish?'Tu menú: '+dish.name:'Registra tu '+label.toLowerCase()+' en FitIA'});
   }
 });
 if(rm.snackOn&&minutes(rm.snack||'17:30')>=0)out.push({id:'snack',type:'meal',meal:'snacks',time:rm.snack||'17:30',title:'🍎 Hora de tu colación',body:'Registra tu colación en FitIA'});
 if(rm.agua){
   const a=minutes(rm.aguaDesde),b=minutes(rm.aguaHasta),every=clamp(num(rm.aguaCada,2)||2,1,6)*60;
   if(a>=0&&b>=a)for(let t=a,i=0;t<=b&&i<24;t+=every,i++){
     // Preserve identifiers used by the previous reminder implementation.
     const id=rm.aguaDesde.endsWith(':00')?'agua'+Math.floor(t/60):'agua'+hhmm(t);
     out.push({id,type:'water',time:hhmm(t),title:'💧 Toma agua',body:'Llevas '+num(S.water[date])+' ml de '+S.waterGoal+' ml'});
   }
 }
 if(rm.entrenarOn&&minutes(rm.entrenar)>=0&&rm.trainDays.includes(wd)){
   const p=planned(date);
   if(!(rm.skipRest!==false&&p&&p.rest))out.push({id:'train',type:'train',time:rm.entrenar,title:'🏋️ Hora de entrenar',body:p&&!p.rest?'Hoy tienes planeado: '+p.label:'¡Vamos! Abre FitIA y empieza tu rutina'});
 }
 (S.supplements||[]).forEach(s=>{
    if(s.time&&minutes(s.time)>=0&&(s.days||[]).includes(wd)&&date>=(s.created||date))
      out.push({id:'supp-'+s.id,type:'supplement',supplement:s.id,time:s.time,title:'💊 '+s.name,body:(s.dose?s.dose+' · ':'')+'Registra tu suplemento en FitIA.'});
  });
  return out.sort((a,b)=>a.time.localeCompare(b.time));
}
function completed(r,date){
 if(r.type==='meal'){
   if(dayFoods(date).some(x=>x.meal===r.meal))return true;
   return C.allPlans().some(p=>p.days.some(d=>d.date===date&&d.meals.some(m=>m.eaten&&C.SLOTS[m.slot]&&C.SLOTS[m.slot].meal===r.meal)));
 }
 if(r.type==='supplement')return !((S.supplements||[]).some(s=>s.id===r.supplement))||!!((S.supplementLog||{})[date]||{})[r.supplement];
  if(r.type==='water')return num(S.water[date])>=num(S.waterGoal)&&num(S.waterGoal)>0;
 if(r.type==='train')return S.workouts.some(w=>w.d===date);
 return false;
}
let checking=false;
function check(now=new Date()){
 if(checking||!S||!S.onboarded)return [];
 const rm=cfg();if(!rm.on)return [];
 checking=true;
 const fired=[];
 try{
   const date=dkey(now),cur=now.getHours()*60+now.getMinutes();
   if(!S.lastRemind||typeof S.lastRemind!=='object')S.lastRemind={};
   if(typeof isVacationDay==='function'&&isVacationDay(date))return [];
   for(const r of schedule(date)){
     const diff=cur-minutes(r.time);
     // Catch reminders delayed briefly by a suspended browser tab.
     if(diff<0||diff>10)continue;
     const k=date+' '+r.id;
     if(S.lastRemind[k])continue;
     S.lastRemind[k]=1;
     if(rm.skipDone&&completed(r,date))continue;
     fired.push(r);
   }
   if(Array.isArray(S.reminderSnooze)){
     const pending=[];
     S.reminderSnooze.forEach(x=>{
       if(x.at>now.getTime()){pending.push(x);return;}
       if(x.date===date&&now.getTime()-x.at<=30*60000&&!(rm.skipDone&&completed(x.r,date)))fired.push(x.r);
     });
     if(pending.length!==S.reminderSnooze.length)S.reminderSnooze=pending;
   }
   let changed=fired.length>0;
   for(const k of Object.keys(S.lastRemind))if(k.slice(0,10)<addDays(date,-3)){delete S.lastRemind[k];changed=true;}
   // Persist deduplication even when the reminder was skipped.
   const serialized=JSON.stringify(S.lastRemind);
   if(changed||serialized!==lastSaved){save();lastSaved=serialized;}
   fired.forEach(deliver);
   return fired;
 }finally{checking=false;}
}
let lastSaved='';
const queue=[];
function deliver(r){
 notify(r.title,r.body);
 queue.push(r);
 if(!$('#frBanner'))showNext();
}
function showNext(){
 $('#frBanner')?.remove();
 const r=queue.shift();if(!r)return;
 const el=document.createElement('div');el.id='frBanner';el.setAttribute('role','status');
 el.innerHTML='<b>'+esc(r.title)+'</b><div class="small" style="margin:4px 0 8px">'+esc(r.body)+'</div><div class="fm-actions" style="margin:0"><button class="btn sm primary" data-fr="go">'+(r.type==='supplement'?'Ver suplementos':r.type==='water'?'＋ 250 ml':r.type==='train'?'Ir a rutinas':'Ir a comida')+'</button><button class="btn sm" data-fr="later">En 10 min</button><button class="btn sm ghost" data-fr="close">Cerrar</button></div>';
 document.body.appendChild(el);
 let timer=setTimeout(()=>{el.remove();showNext();},20000);
 el.onclick=ev=>{
   const b=ev.target.closest('[data-fr]');if(!b)return;
   clearTimeout(timer);el.remove();
   if(b.dataset.fr==='later'){
     if(!Array.isArray(S.reminderSnooze))S.reminderSnooze=[];
     S.reminderSnooze.push({at:Date.now()+10*60000,date:dkey(),r});save();toast('Te lo recordaré en 10 minutos');
   }else if(b.dataset.fr==='go'){
     if(r.type==='water'){S.water[dkey()]=num(S.water[dkey()])+250;save();render();toast('＋250 ml de agua');}
     else if(r.type==='supplement'){closeAllSheets();if(window.FitIASupplements)FitIASupplements.open();}
     else{closeAllSheets();go(r.type==='train'?'rutinas':'comida');}
   }
   showNext();
 };
}

/* Calendar export: recurring events with alarms, useful when FitIA is closed on iPhone. */
function icsEscape(s){return String(s).replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');}
function fold(line){
 const enc=new TextEncoder();let out='',part='',bytes=0;
 for(const ch of line){const n=enc.encode(ch).length;if(bytes+n>73){out+=part+'\r\n ';part=ch;bytes=n+1;}else{part+=ch;bytes+=n;}}
 return out+part;
}
function calendar(){
 const rm=cfg(),by=['SU','MO','TU','WE','TH','FR','SA'];
 const events=new Map();
 const today=dkey();
 for(let i=0;i<7;i++){
   const date=addDays(today,i),wd=parseD(date).getDay();
   for(const r of schedule(date)){
     // Calendar events are recurring, so combine weekly occurrences.
     let days=rm.dias.slice();
     if(r.type==='train')days=days.filter(d=>rm.trainDays.includes(d));
     if(r.type==='supplement'){const s=(S.supplements||[]).find(x=>x.id===r.supplement);days=s?days.filter(d=>s.days.includes(d)):[];}
     if(r.type==='train'&&rm.skipRest!==false&&planned(today)){
       // Use the selected weekly training days; planned rest may change in future weeks.
       days=days.filter(d=>rm.trainDays.includes(d));
     }
     const k=r.type+'|'+r.id+'|'+r.time;
     if(!events.has(k))events.set(k,{...r,days});
   }
 }
 const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FitIA//Recordatorios//ES','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
 for(const r of events.values()){
   if(!r.days.length)continue;
   let date=today;
   for(let i=0;i<8;i++){
     date=addDays(today,i);
     const now=new Date();
     if(r.days.includes(parseD(date).getDay())&&(i>0||minutes(r.time)>now.getHours()*60+now.getMinutes()))break;
   }
   const title=r.title.replace(/^[^\p{L}\p{N}]+/u,'');
   lines.push('BEGIN:VEVENT','UID:fitia-'+encodeURIComponent(r.id)+'-'+r.time.replace(':','')+'-'+date+'-'+stamp+'@fitia.local','DTSTAMP:'+stamp,
    'DTSTART:'+date.replace(/-/g,'')+'T'+r.time.replace(':','')+'00','DURATION:PT10M',
    'RRULE:FREQ=WEEKLY;BYDAY='+r.days.map(d=>by[d]).join(','),
    'SUMMARY:'+icsEscape('FitIA · '+title),
    'DESCRIPTION:'+icsEscape(r.type==='water'?'Toma un vaso de agua.':r.type==='train'?'Hora de entrenar con FitIA.':r.type==='supplement'?'Registra tu suplemento en FitIA.':'Registra tu comida en FitIA.'),
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+icsEscape(title),'TRIGGER:PT0M','END:VALARM','END:VEVENT');
 }
 lines.push('END:VCALENDAR');
 return {text:lines.map(fold).join('\r\n')+'\r\n',count:events.size};
}
async function exportCalendar(){
 const c=calendar();
 if(!c.count){toast('Activa al menos un recordatorio');return;}
 const file=new File([c.text],'FitIA-recordatorios.ics',{type:'text/calendar'});
 try{
   if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'Recordatorios FitIA'});return;}
 }catch(e){if(e.name==='AbortError')return;}
 const url=URL.createObjectURL(file),a=document.createElement('a');
 a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 toast('Importa el archivo en tu calendario');
}
function open(){
 const sh=openSheet('🔔 Recordatorios','<div id="frBody"></div>');
 const body=$('#frBody',sh.el);
 function time(id,label,value,toggle,on){
   return '<div class="fr-row"><label class="fm-check"><input type="checkbox" id="'+id+'On" '+(on?'checked':'')+' data-toggle="'+toggle+'"><span>'+label+'</span></label><input class="inp" type="time" id="'+id+'" value="'+esc(value||'')+'" aria-label="Hora: '+esc(label.replace(/<[^>]*>/g,''))+'"></div>';
 }
 function draw(){
   const rm=cfg();
   const permission=('Notification' in window)?Notification.permission:'unsupported';
   const next=schedule(dkey()).filter(r=>minutes(r.time)>=new Date().getHours()*60+new Date().getMinutes()&&!(rm.skipDone&&completed(r,dkey()))).slice(0,5);
   body.innerHTML='<div class="card tight"><label class="fm-check" style="margin:0"><input type="checkbox" id="frOn" '+(rm.on?'checked':'')+'><span><b>Activar recordatorios</b></span></label>'+
   '<p class="small muted" style="margin-bottom:0">'+(permission==='granted'?'Notificaciones permitidas.':permission==='denied'?'Las notificaciones están bloqueadas; verás los avisos dentro de FitIA.':'Si no activas las notificaciones, verás los avisos dentro de FitIA.')+' Los avisos con hora funcionan mientras FitIA está abierta.</p>'+
   (permission==='default'?'<button class="btn sm" id="frPerm" style="margin-top:8px">Permitir notificaciones</button>':'')+'</div>'+
   '<div class="card tight"><h3>Comidas</h3>'+
   time('frM0','🌅 Desayuno',rm.comida[0],'m0',rm.comidaOn[0])+
   time('frM1','🍲 Comida',rm.comida[1],'m1',rm.comidaOn[1])+
   time('frSnack','🍎 Colación',rm.snack||'17:30','snack',!!rm.snackOn)+
   time('frM2','🌙 Cena',rm.comida[2],'m2',rm.comidaOn[2])+'</div>'+
   '<div class="card tight"><label class="fm-check" style="margin-top:0"><input type="checkbox" id="frWater" '+(rm.agua?'checked':'')+'><span><b>💧 Agua</b></span></label><div class="grid3">'+
   '<div><label class="f">Cada</label><select class="inp" id="frEvery">'+[1,2,3,4].map(n=>'<option value="'+n+'" '+(+rm.aguaCada===n?'selected':'')+'>'+n+' h</option>').join('')+'</select></div>'+
   '<div><label class="f">Desde</label><input class="inp" type="time" id="frFrom" value="'+esc(rm.aguaDesde)+'"></div><div><label class="f">Hasta</label><input class="inp" type="time" id="frTo" value="'+esc(rm.aguaHasta)+'"></div></div></div>'+
   '<div class="card tight"><h3>Entrenamiento</h3>'+time('frTrain','🏋️ Entrenar',rm.entrenar,'train',!!rm.entrenarOn)+
   '<div class="fr-days">'+DAYS.map(([d,l])=>'<label><input type="checkbox" data-fr-trainday="'+d+'" '+(rm.trainDays.includes(d)?'checked':'')+'><span>'+l+'</span></label>').join('')+'</div>'+
   '<label class="fm-check"><input type="checkbox" id="frRest" '+(rm.skipRest!==false?'checked':'')+'><span>No avisar en días de descanso de mi plan</span></label></div>'+
   '<div class="card tight"><h3>Días activos</h3><div class="fr-days" style="margin-top:10px">'+DAYS.map(([d,l])=>'<label><input type="checkbox" data-fr-day="'+d+'" '+(rm.dias.includes(d)?'checked':'')+'><span>'+l+'</span></label>').join('')+'</div>'+
   '<label class="fm-check" style="margin-bottom:0"><input type="checkbox" id="frSkip" '+(rm.skipDone?'checked':'')+'><span>No avisar si ya registré la comida, alcancé mi meta de agua o entrené</span></label></div>'+
   '<button class="btn primary block" id="frSave">Guardar recordatorios</button><div class="fm-actions"><button class="btn sm" id="frTest">Probar aviso</button><button class="btn sm" id="frCal">📅 Exportar al calendario</button><button class="btn sm" id="frPush">Notificaciones push</button></div>'+
   '<p class="small muted">Exportar al calendario crea avisos semanales aunque FitIA esté cerrada. Si después cambias los horarios, elimina del calendario los eventos anteriores antes de volver a exportar.</p>'+
   '<div class="card tight" style="margin-top:12px"><h3>Próximos avisos de hoy</h3>'+(next.length?next.map(r=>'<div class="between fm-taste small"><span>'+esc(r.title)+'</span><b>'+r.time+'</b></div>').join(''):'<p class="small muted">No quedan avisos para hoy.</p>')+'</div>';

   if($('#frPerm',body))$('#frPerm',body).onclick=async()=>{try{await Notification.requestPermission();}catch(_){}saveForm(false);draw();};
   function saveForm(close){
     const val=id=>$('#'+id,body).value,chk=id=>$('#'+id,body).checked;
     const times=['frM0','frM1','frSnack','frM2','frFrom','frTo','frTrain'];
     if(times.some(id=>minutes(val(id))<0)){toast('Completa todos los horarios');return false;}
     if(minutes(val('frFrom'))>minutes(val('frTo'))){toast('El horario del agua debe terminar después de empezar');return false;}
     rm.on=chk('frOn');
     rm.comida=[val('frM0'),val('frM1'),val('frM2')];
     rm.comidaOn=[chk('frM0On'),chk('frM1On'),chk('frM2On')];
     rm.snackOn=chk('frSnackOn');rm.snack=val('frSnack');
     rm.agua=chk('frWater');rm.aguaCada=num(val('frEvery'),2);rm.aguaDesde=val('frFrom');rm.aguaHasta=val('frTo');
     rm.entrenarOn=chk('frTrainOn');rm.entrenar=val('frTrain');
     rm.trainDays=$$('[data-fr-trainday]',body).filter(x=>x.checked).map(x=>+x.dataset.frTrainday);
     rm.dias=$$('[data-fr-day]',body).filter(x=>x.checked).map(x=>+x.dataset.frDay);
     rm.skipRest=chk('frRest');rm.skipDone=chk('frSkip');
     save();if(close){toast('Recordatorios guardados');draw();}return true;
   }
   $('#frSave',body).onclick=()=>{
     if(!saveForm(true))return;
     if(cfg().on&&'Notification' in window&&Notification.permission==='default'){
       try{Promise.resolve(Notification.requestPermission()).then(()=>{if(sh.el.isConnected)draw();}).catch(()=>{});}catch(_){}
     }
   };
   $('#frTest',body).onclick=()=>deliver({id:'test',type:'water',time:'',title:'💧 Prueba de recordatorio',body:'Así se verán tus avisos en FitIA.'});
   $('#frCal',body).onclick=()=>{if(saveForm(false))exportCalendar();};
   $('#frPush',body).onclick=()=>{if(typeof openPushSettings==='function')openPushSettings();};
 }
 draw();
}
C.hubItems.push(['reminders','🔔','Recordatorios','Comidas, agua y entrenamientos']);
C.actions.reminders=open;
window.FitIAReminders={open,check,schedule,calendar};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check();});
})();
