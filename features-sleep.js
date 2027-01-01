
(function(){
'use strict';
const C=window.FitIAMenu.core;
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function goal(){const a=num(S.profile.age,15);return a<=12?[9,12]:a<18?[8,10]:[7,9];}
function details(d){
 const x=(S.sleepDetails||{})[d];
 // The original sleep logger can overwrite hours; ignore stale details in that case.
 return x&&Math.abs(num(x.hours)-num((S.sleep||{})[d]))<.06?x:null;
}
function toMin(t){if(!/^\d{2}:\d{2}$/.test(t||''))return null;const [h,m]=t.split(':').map(Number);return h<24&&m<60?h*60+m:null;}
function duration(bed,wake,awake=0){
 const a=toMin(bed),b=toMin(wake);
 if(a==null||b==null||a===b||!Number.isFinite(awake)||awake<0)return null;
 const total=(b-a+1440)%1440;
 if(awake>=total)return null;
 return r1((total-awake)/60);
}
function summary(){
 const today=dkey(),[lo,hi]=goal();
 const days=weekDays(today).map(d=>({d,h:num((S.sleep||{})[d]),detail:details(d)}));
 const logged=days.filter(x=>x.h>0),average=avg(logged.map(x=>x.h));
 const short=logged.filter(x=>x.h<lo).length;
 const debt=logged.reduce((a,x)=>a+Math.max(0,lo-x.h),0);
 const last=days[days.length-1];
 const tips=[];
 if(!logged.length)tips.push('Registra cuánto dormiste para recibir consejos de recuperación.');
 else{
   if(last.h>0&&last.h<6)tips.push('Hoy prioriza la recuperación: camina, haz movilidad suave o reduce la intensidad de tu entrenamiento. Evita esfuerzos máximos.');
   else if(last.h>0&&last.h<lo)tips.push('Anoche dormiste menos de lo recomendado. Mantén el entrenamiento ligero o moderado y termina las series con varias repeticiones de reserva.');
   else if(last.detail&&num(last.detail.quality)<=2&&num(last.detail.quality)>0)tips.push('Aunque registraste suficientes horas, dormiste mal. Calienta bien hoy y ajusta la intensidad según tu energía.');
   else if(last.h>hi)tips.push('Dormiste más de lo habitual. Si suele ocurrir y aun así te sientes cansado, coméntalo con un adulto o un médico.');
   else if(last.h>0)tips.push('Tu sueño de anoche estuvo dentro del rango recomendado. Si te sientes bien, puedes hacer tu entrenamiento normal.');
   if(short>=3)tips.push('Registraste menos horas de las recomendadas en '+short+' noches. Adelanta tu hora de dormir 15 a 30 minutos durante varios días y mantén una hora fija para levantarte.');
   if(short>0)tips.push('Esta noche deja el teléfono fuera de alcance 30 minutos antes de dormir y evita bebidas con cafeína por la tarde y noche.');
   tips.push('Come de forma regular y toma agua durante el día para recuperarte. No uses ayunos ni entrenamientos extra para compensar.');
 }
 if(!S.sleep[today])tips.unshift('Todavía no registras el sueño de anoche.');
 return {days,average:average==null?null:r1(average),short,debt:r1(debt),logged:logged.length,tips,lo,hi};
}
function open(){
 let date=dkey(),mode='time';
 const sh=openSheet('😴 Sueño y recuperación','<div id="fsleep"></div>');
 const body=$('#fsleep',sh.el);
 function field(id,label,val,attrs=''){return '<div><label class="f" for="'+id+'">'+label+'</label><input class="inp" id="'+id+'" '+attrs+' value="'+esc(val??'')+'"></div>';}
 function draw(){
   const x=details(date),h=num(S.sleep[date]),s=summary();
   const wakeDefault=x&&x.wake||'07:00',bedDefault=x&&x.bed||'22:30';
   body.innerHTML=field('slDate','Día en que despertaste',date,'type="date" max="'+dkey()+'"')+
   '<div class="chips" style="margin:12px 0"><button class="chip '+(mode==='time'?'on':'')+'" data-slmode="time">Con horario</button><button class="chip '+(mode==='hours'?'on':'')+'" data-slmode="hours">Solo horas</button></div>'+
   (mode==='time'?'<div class="grid2">'+field('slBed','Me dormí',bedDefault,'type="time"')+field('slWake','Desperté',wakeDefault,'type="time"')+'</div>'+field('slAwake','Minutos despierto durante la noche (opcional)',x&&x.awake||0,'type="number" inputmode="numeric" min="0" max="600" step="1"')+'<p class="small" id="slCalc"></p>':field('slHours','Horas dormidas',h||'','type="number" inputmode="decimal" min="0.5" max="16" step="0.1"'))+
   '<label class="f" for="slQuality">Calidad del sueño</label><select class="inp" id="slQuality">'+[[1,'Muy mala'],[2,'Mala'],[3,'Regular'],[4,'Buena'],[5,'Muy buena']].map(([v,l])=>'<option value="'+v+'" '+((x&&x.quality||3)==v?'selected':'')+'>'+l+'</option>').join('')+'</select>'+
   '<button class="btn primary block" id="slSave" style="margin:12px 0">Guardar sueño</button>'+
   '<div class="card tight"><h3>Últimos 7 días</h3><p class="small muted">'+(s.logged?s.average+' h en promedio · '+s.logged+' noches registradas':'Sin registros')+' · Recomendado: '+s.lo+'–'+s.hi+' h</p>'+
   s.days.slice().reverse().map(v=>'<div class="between" style="padding:7px 0;border-bottom:1px solid var(--line);gap:8px"><button class="link" data-slday="'+v.d+'">'+esc(fmtShort(v.d))+'</button><div style="flex:1" class="bar"><i style="width:'+Math.min(100,v.h/s.hi*100)+'%;background:var(--'+(v.h>=s.lo?'acc':'orange')+')"></i></div><span class="small" style="min-width:48px;text-align:right">'+(v.h?v.h+' h':'—')+'</span>'+(v.h?'<button class="btn sm ghost" data-sldel="'+v.d+'" aria-label="Eliminar sueño del '+esc(fmtShort(v.d))+'">✕</button>':'')+'</div>').join('')+
   (s.logged?'<p class="small muted">Faltante acumulado en las noches registradas: '+s.debt+' h. Las noches sin registro no se cuentan.</p>':'')+'</div>'+
   '<div class="card tight"><h3>Recuperación</h3><ul style="padding-left:20px;line-height:1.5;font-size:14px">'+s.tips.map(t=>'<li style="margin:6px 0">'+esc(t)+'</li>').join('')+'</ul>'+
   field('slTomorrow','¿A qué hora necesitas despertar mañana?',wakeDefault,'type="time"')+'<p class="small" id="slBedtime"></p></div>';
   function calcTime(){
     const el=$('#slCalc',body);if(el){
       const v=duration($('#slBed',body).value,$('#slWake',body).value,Number($('#slAwake',body).value||0));
       el.textContent=v==null?'Revisa los horarios.':'Tiempo dormido: '+v+' h';
     }
     const w=toMin($('#slTomorrow',body).value);
     const clock=m=>{m=((m%1440)+1440)%1440;return pad(Math.floor(m/60))+':'+pad(m%60);};
     $('#slBedtime',body).textContent=w==null?'Elige una hora.':'Para dormir entre '+s.lo+' y '+s.hi+' horas, conviene quedarte dormido entre las '+clock(w-s.hi*60)+' y las '+clock(w-s.lo*60)+'. Acuéstate unos minutos antes.';
   }
   calcTime();
   body.querySelectorAll('#slBed,#slWake,#slAwake,#slTomorrow').forEach(e=>e.oninput=calcTime);
   $('#slDate',body).onchange=e=>{const v=e.target.value;if(!v||v>dkey()){toast('Elige hoy o un día anterior');e.target.value=date;return;}date=v;draw();};
   $$('[data-slmode]',body).forEach(b=>b.onclick=()=>{mode=b.dataset.slmode;draw();});
   $$('[data-slday]',body).forEach(b=>b.onclick=()=>{date=b.dataset.slday;mode=details(date)||!S.sleep[date]?'time':'hours';draw();body.scrollIntoView({block:'start'});});
   $$('[data-sldel]',body).forEach(b=>b.onclick=async()=>{
     const d=b.dataset.sldel;
     if(!await confirmBox('¿Eliminar el registro de sueño de '+fmtShort(d)+'?','Eliminar'))return;
     delete S.sleep[d];if(S.sleepDetails)delete S.sleepDetails[d];save();draw();refresh();
   });
   $('#slSave',body).onclick=()=>{
     let hours,info={quality:Number($('#slQuality',body).value)};
     if(mode==='time'){
       info.bed=$('#slBed',body).value;info.wake=$('#slWake',body).value;info.awake=Number($('#slAwake',body).value||0);
       hours=duration(info.bed,info.wake,info.awake);
     }else hours=Number($('#slHours',body).value);
     if(hours==null||!Number.isFinite(hours)||hours<.5||hours>16){toast('Registra entre 0.5 y 16 horas de sueño');return;}
     hours=r1(hours);info.hours=hours;
     S.sleep[date]=hours;S.sleepDetails=S.sleepDetails||{};S.sleepDetails[date]=info;
     save();checkBadges();draw();refresh();toast('Sueño guardado');
   };
 }
 function refresh(){if(TAB==='hoy'||TAB==='progreso')render();}
 draw();
}
C.hubItems.push(['sleep','😴','Sueño y recuperación','Horarios, calidad y consejos para descansar']);
C.actions.sleep=open;
window.FitIASleep={open,summary,duration,details};
})();
