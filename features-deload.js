
(function(){
'use strict';
const C=window.FitIAMenu.core;
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function active(){const d=S.deloadWeek;return d&&!d.cancelled&&d.start<=dkey()&&dkey()<=d.end?d:null;}
function analyze(){
 const today=dkey(),from=addDays(today,-6);
 const prev=S.deloadWeek&&!S.deloadWeek.cancelled&&S.deloadWeek.end<today?S.deloadWeek.end:
   S.deloadWeek&&S.deloadWeek.cancelled?S.deloadWeek.cancelled:'';
 const cutoff=prev>from?prev:from;
 const inPeriod=d=>d<=today&&(prev?d>=cutoff&&d>prev:d>=cutoff);
 const fatigue=Object.entries(S.fatigue||{}).filter(([d])=>d>=addDays(today,-2)&&inPeriod(d)).map(([,v])=>v);
 const ws=(S.workouts||[]).filter(w=>w.d&&inPeriod(w.d));
 const rpes=[];let volume=0,previousVolume=0;
 ws.forEach(w=>(w.exercises||[]).forEach(e=>{
   if(e.type&&e.type!=='reps')return;
   (e.sets||[]).forEach(s=>{if(s.done&&num(s.reps)>0&&!s.warmup){volume+=num(s.kg)*num(s.reps);const r=num(s.rpe)||num(e.rpe);if(r>0)rpes.push(r);}});
 }));
 (S.workouts||[]).filter(w=>w.d>=addDays(today,-13)&&w.d<from).forEach(w=>(w.exercises||[]).forEach(e=>{
   if(!e.type||e.type==='reps')(e.sets||[]).forEach(s=>{if(s.done&&num(s.reps)>0&&!s.warmup)previousVolume+=num(s.kg)*num(s.reps);});
 }));
 let score=0;const reasons=[];
 const f=avg(fatigue.map(x=>num(x.fatigue))),sore=avg(fatigue.map(x=>num(x.sore))),rpe=avg(rpes);
 if(f!=null&&f>=4){score+=2;reasons.push('Tu fatiga reciente es alta ('+r1(f)+' de 5).');}
 if(sore!=null&&sore>=4){score+=1;reasons.push('Has sentido bastante dolor muscular ('+r1(sore)+' de 5).');}
 if(rpes.length>=3&&rpe>=8.5){score+=2;reasons.push('El esfuerzo promedio de '+rpes.length+' series fue alto: RPE '+r1(rpe)+'.');}
 else if(rpes.length>=3&&rpe>=8){score+=1;reasons.push('El esfuerzo promedio de tus series es elevado: RPE '+r1(rpe)+'.');}
 const sleep=window.FitIASleep?FitIASleep.summary():null;
 const shortSleep=sleep?sleep.days.filter(x=>inPeriod(x.d)&&x.h>0&&x.h<sleep.lo).length:0;
 if(shortSleep>=2){score+=1;reasons.push('Dormiste menos de lo recomendado '+shortSleep+' noches.');}
 const trainDays=new Set((S.workouts||[]).filter(w=>inPeriod(w.d)).map(w=>w.d));
 let streak=0,start=trainDays.has(today)?0:1;
 for(let i=start;i<7;i++){if(trainDays.has(addDays(today,-i)))streak++;else break;}
 if(streak>=5){score+=1;reasons.push('Llevas '+streak+' días seguidos entrenando.');}
 if(volume>=100&&previousVolume>0&&volume>=previousVolume*1.4&&score>0){score+=1;reasons.push('Tu volumen de entrenamiento subió al menos 40% respecto a la semana anterior.');}
 const pain=fatigue.some(x=>x.pain);
 return {score,suggested:score>=3&&!pain,pain,reasons,rpe:rpe==null?null:r1(rpe),enough:!!(fatigue.length||rpes.length)};
}
function adjust(e,src){
 if(!e||e.type!=='reps'||!active()||e._deloadOriginal)return e;
 if(src&&/calentamiento|warmup/.test(norm(src.block||'')))return e;
 const pending=e.sets.filter(s=>!s.done&&!s.warmup);
 if(!pending.length)return e;
 e._deloadOriginal=JSON.parse(JSON.stringify(e.sets));
 const h=window.FitIAStrength?FitIAStrength.sessions(e.name):[];
 const normal=h.filter(x=>!x.deload);
 const last=normal[normal.length-1]||h[h.length-1];
 const keep=Math.max(1,Math.ceil(pending.length/2));
 let idx=0;
 e.sets=e.sets.filter(s=>{
   if(s.done||s.warmup)return true;
   return idx++<keep;
 }).map(s=>{
   if(s.done||s.warmup)return s;
   const copy={...s};
   const base=last&&last.max>0?last.max:num(s.kg);
   if(base>0)copy.kg=Math.max(.5,Math.floor(base*.9*2)/2);
   else{
     copy.kg=0;
     const reps=num(s.reps)||(last&&last.sets[0]&&last.sets[0].reps)||10;
     copy.reps=Math.max(1,Math.floor(reps*.75));
   }
   copy.rpe='';
   return copy;
 });
 e.deload=true;
 return e;
}
function restore(e){
 if(!e||!e._deloadOriginal)return;
 if(e.sets.some(s=>s.done))return;
 if(typeof WORK!=='undefined'&&WORK&&WORK.ex===e)return;
 e.sets=e._deloadOriginal;delete e._deloadOriginal;delete e.deload;
}
function select(id,label,value,options){
 return '<label class="f" for="'+id+'">'+label+'</label><select class="inp" id="'+id+'">'+options.map((l,i)=>'<option value="'+(i+1)+'" '+(value===i+1?'selected':'')+'>'+(i+1)+' · '+l+'</option>').join('')+'</select>';
}
function open(){
 const sh=openSheet('🔋 Fatiga y descarga','<div id="fdBody"></div>');
 const body=$('#fdBody',sh.el);
 function draw(){
   if(!body.isConnected)return;
   const a=analyze(),on=active(),today=(S.fatigue||{})[dkey()]||{};
   const pending=TRAIN?TRAIN.ex.filter(e=>e.type==='reps'&&e.sets.some(s=>!s.done)&&!e._deloadOriginal):[];
   body.innerHTML='<div class="card tight"><h3>¿Cómo te sientes hoy?</h3>'+
   select('fdFatigue','Cansancio',today.fatigue,['Muy poca','Poca','Moderada','Alta','Muy alta'])+
   select('fdSore','Molestia muscular',today.sore,['Ninguna','Poca','Moderada','Alta','Muy alta'])+
   '<label class="fm-check"><input type="checkbox" id="fdPain" '+(today.pain?'checked':'')+'><span>Tengo un dolor agudo o una posible lesión</span></label>'+
   '<button class="btn primary block" id="fdSave">Guardar cómo me siento</button></div>'+
   '<div class="card tight"><h3>'+(on?'Semana de descarga activa':a.pain?'Descansa y revisa el dolor':a.suggested?'Te conviene una semana de descarga':a.enough?'Por ahora no hace falta una descarga':'Registra cómo te sientes')+'</h3>'+
   (on?'<p>Del '+esc(fmtShort(on.start))+' al '+esc(fmtShort(on.end))+'. Los nuevos entrenamientos de fuerza usarán menos series y aproximadamente 10% menos peso.</p>':
   a.pain?'<p>Detén los ejercicios que causen dolor y avisa a un adulto o consulta a un médico. Una semana de carga ligera no sustituye revisar una lesión.</p>':
   a.suggested?'<p>Hay varias señales de cansancio acumulado. Durante 7 días puedes entrenar más ligero para recuperarte.</p>':
   a.enough?'<p>Continúa con tu progresión y descansa entre sesiones. Vuelve a revisar si aumenta el cansancio.</p>':'<p>También se toma en cuenta el esfuerzo (RPE) de tus series y tu registro de sueño.</p>')+
   (a.reasons.length?'<ul style="padding-left:20px;line-height:1.5">'+a.reasons.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+
   '<p class="small muted">En descarga: haz aproximadamente la mitad de las series, termina con energía y no llegues al fallo. Mantén tus comidas normales. Al terminar la semana vuelve automáticamente la progresión anterior.</p>'+
   (on?'<button class="btn block" id="fdEnd">Terminar semana de descarga</button>':!a.pain?'<button class="btn '+(a.suggested?'primary':'')+' block" id="fdStart">Activar 7 días de descarga</button>':'')+
   (on&&pending.length?'<button class="btn primary block" id="fdApply" style="margin-top:8px">Aplicar al entrenamiento en curso</button>':'')+
   '</div><div class="card tight"><h3>Tus últimos registros</h3>'+
   (Object.keys(S.fatigue||{}).length?Object.keys(S.fatigue).sort().reverse().slice(0,7).map(d=>'<div class="between small" style="padding:6px 0"><span>'+esc(fmtShort(d))+'</span><span>Fatiga '+esc(S.fatigue[d].fatigue)+'/5 · Músculos '+esc(S.fatigue[d].sore)+'/5</span></div>').join(''):'<p class="small muted">Aún no hay registros.</p>')+'</div>';
   $('#fdSave',body).onclick=()=>{
     S.fatigue=S.fatigue||{};
     S.fatigue[dkey()]={fatigue:Number($('#fdFatigue',body).value),sore:Number($('#fdSore',body).value),pain:$('#fdPain',body).checked};
     Object.keys(S.fatigue).sort().slice(0,Math.max(0,Object.keys(S.fatigue).length-90)).forEach(d=>delete S.fatigue[d]);
     save();draw();toast('Registro guardado');
   };
   const apply=()=>{
     if(!TRAIN)return;
     if(WORK){toast('Termina primero la serie en curso');return false;}
     TRAIN.ex.forEach(e=>adjust(e));drawTrain();return true;
   };
   const st=$('#fdStart',body);
   if(st)st.onclick=()=>{S.deloadWeek={start:dkey(),end:addDays(dkey(),6)};save();draw();toast('Semana de descarga activada');};
   const ap=$('#fdApply',body);if(ap)ap.onclick=()=>{if(apply()!==false)draw();};
   const end=$('#fdEnd',body);
   if(end)end.onclick=()=>{
     if(WORK&&TRAIN&&TRAIN.ex.some(e=>e._deloadOriginal)){toast('Termina primero la serie en curso');return;}
     S.deloadWeek.cancelled=dkey();
     if(TRAIN){TRAIN.ex.forEach(restore);if($('#trainScreen'))drawTrain();}
     save();draw();toast('Volviste a tu entrenamiento normal');
   };
 }
 draw();
}
C.hubItems.push(['deload','🔋','Fatiga y semana de descarga','Detecta cansancio y baja la carga unos días']);
C.actions.deload=open;
window.FitIADeload={open,analyze,active,adjust};
})();
