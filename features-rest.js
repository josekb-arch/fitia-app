
(function(){
'use strict';
const C=window.FitIAMenu.core;
const originalTitle=document.title;
let ctx=null,scheduled=[],scheduledEnd=0,scheduledMode='',wake=null,wakePending=false,lastSecond=null,titleChanged=false;
function prefs(){
 const d={sound:true,tone:'double',countdown:true,vibration:true,notify:false,awake:true};
 return Object.assign(d,(S.settings&&S.settings.restTimer)||{});
}
function audio(){
 try{
   if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(A)ctx=new A();}
   if(ctx&&ctx.state==='suspended')ctx.resume().catch(()=>{});
 }catch(_){}
 return ctx;
}
function cancelAudio(){
 scheduled.forEach(o=>{try{o.onended=null;o.stop();o.disconnect();}catch(_){}});
 scheduled=[];scheduledEnd=0;
}
function sound(when=0,short=false,type=prefs().tone){
 const c=audio();if(!c)return [];
 const start=Math.max(c.currentTime+.01,when||c.currentTime+.01);
 const seq=short?[[660,0,.1]]:type==='bell'?[[880,0,.9],[1320,0,.6],[1760,.02,.35]]:type==='single'?[[990,0,.5]]:[[880,0,.18],[880,.25,.18],[1175,.5,.45]];
 return seq.map(([f,off,dur])=>{
   const o=c.createOscillator(),g=c.createGain(),t=start+off;
   o.type='sine';o.frequency.value=f;
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(type==='bell'&&!short?.13:.23,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
   o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+dur+.03);
   return o;
 });
}
const isRest=()=>T.mode==='rest'||(T.mode==='train'&&T.phase==='DESCANSO');
async function keepAwake(on){
 if(on&&!wake&&!wakePending&&navigator.wakeLock&&!document.hidden){
   wakePending=true;
   try{
     const w=await navigator.wakeLock.request('screen');
     if(T.running&&isRest()&&prefs().awake){wake=w;w.addEventListener('release',()=>{if(wake===w)wake=null;});}
     else await w.release();
   }catch(_){}
   wakePending=false;
 }else if(!on&&wake){const w=wake;wake=null;w.release().catch(()=>{});}
}
function clear(){
 cancelAudio();lastSecond=null;
 if(titleChanged){document.title=originalTitle;titleChanged=false;}
 keepAwake(false);
}
function update(end){
 if(!isRest())return;
 const p=prefs(),left=T.left;
 document.title='⏱️ '+fmtT(Math.max(0,left))+' · Descanso · FitIA';titleChanged=true;
 keepAwake(p.awake);
 const enabled=p.sound&&S.settings.sound;
 const mode=enabled?p.tone:'off';
 if(Math.abs(end-scheduledEnd)>300||mode!==scheduledMode){
   cancelAudio();scheduledEnd=end;scheduledMode=mode;
   if(enabled){
     const c=audio();
     if(c&&c.state==='running'){
       scheduled=sound(c.currentTime+Math.max(0,(end-500-Date.now())/1000),false,p.tone);
     }else scheduledEnd=0;
   }
 }
 if(left!==lastSecond){
   lastSecond=left;
   if(p.countdown&&enabled&&left<=3&&left>0)sound(0,true);
 }
}
function complete(){
 const p=prefs();
 const played=scheduled.length>0&&ctx&&ctx.state==='running'&&Date.now()>=scheduledEnd-750;
 // Leave a just-started scheduled alarm running; otherwise cancel and play immediately.
 if(played){scheduled=[];scheduledEnd=0;}else cancelAudio();
 if(p.sound&&S.settings.sound&&!played)sound(0,false,p.tone);
 if(p.vibration)vibrate([250,120,250,120,250]);
 if(p.notify&&document.hidden)notify('⏱️ Descanso terminado','Es hora de tu siguiente serie.');
 if(titleChanged){document.title=originalTitle;titleChanged=false;}
 keepAwake(false);lastSecond=null;
 speak('Descanso terminado');
 // The completion handler clears the active timer immediately after returning.
 finished=true;
}
let finished=false;
function stopped(){
 if(finished){finished=false;return;}
 clear();
}
// Unlock audio from a user gesture before a rest timer starts.
document.addEventListener('click',e=>{
 const b=e.target.closest&&e.target.closest('#trainScreen,#timerScreen,#rtBody');
 if(b&&S&&S.settings&&S.settings.sound&&prefs().sound)audio();
},{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&T.running&&isRest())keepAwake(prefs().awake);});

function open(){
 const old=document.getElementById('timerScreen');
 const sh=openSheet('⏱️ Ajustes del descanso','<div id="rtBody"></div>');
 $('#sheetRoot').querySelectorAll('.sheet-bg').forEach(el=>{if(el.nextElementSibling===sh.el)el.style.zIndex='70';});
 sh.el.style.zIndex='71';
 const body=$('#rtBody',sh.el);
 function draw(){
   const p=prefs();
   const toggle=(k,label,desc='')=>'<label class="fm-check"><input type="checkbox" data-rt="'+k+'" '+(p[k]?'checked':'')+'><span><b>'+label+'</b>'+(desc?'<small style="display:block;color:var(--muted)">'+desc+'</small>':'')+'</span></label>';
   body.innerHTML='<div class="card tight">'+
   toggle('sound','Sonido al terminar',S.settings.sound?'':'El sonido general de FitIA está desactivado en Ajustes.')+
   '<label class="f" for="rtTone">Tipo de sonido</label><select class="inp" id="rtTone">'+[['double','Tres tonos'],['bell','Campana'],['single','Un tono']].map(([k,l])=>'<option value="'+k+'" '+(p.tone===k?'selected':'')+'>'+l+'</option>').join('')+'</select>'+
   toggle('countdown','Sonidos en los últimos 3 segundos')+
   toggle('vibration','Vibración',navigator.vibrate?'':'Este dispositivo o navegador no permite vibración web; en iPhone usa el sonido.')+
   toggle('notify','Notificación si la app está en segundo plano')+
   toggle('awake','Mantener la pantalla encendida durante el descanso',navigator.wakeLock?'':'Este navegador no permite mantener la pantalla encendida.')+
   '</div><div class="grid2"><button class="btn" id="rtTest">Probar aviso</button><button class="btn primary" id="rtOpen">Abrir temporizador</button></div>'+
   '<p class="small muted">Durante el descanso, el título de la página muestra la cuenta regresiva. Los navegadores pueden suspender FitIA cuando bloqueas el teléfono, por lo que no se garantiza el aviso con la pantalla bloqueada.</p>'+
   (T.running&&isRest()?'<div class="card tight" id="rtCurrent"><b>Descanso en curso</b><div id="rtLeft" style="font-size:48px;font-weight:800"></div><small>Termina a las '+new Date(scheduledEnd||Date.now()+T.left*1000).toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit',second:'2-digit'})+'</small></div>':'')+
   '<label class="f" for="rtDuration">Descanso rápido (segundos)</label><div class="row"><input class="inp" type="number" inputmode="numeric" id="rtDuration" min="5" max="1200" value="'+(T.restPreset||60)+'"><button class="btn primary" id="rtStart" style="white-space:nowrap">Iniciar</button></div>';
   const put=(k,v)=>{S.settings.restTimer={...prefs(),[k]:v};save();scheduledMode='changed';};
   $$('[data-rt]',body).forEach(el=>el.onchange=async()=>{
     const k=el.dataset.rt;let v=el.checked;
     if(k==='notify'&&v){
       try{v=('Notification' in window)&&await Notification.requestPermission()==='granted';}catch(_){v=false;}
       if(!v){el.checked=false;toast('No se pudo activar la notificación');}
     }
     put(k,v);
     if(k==='awake'&&!v)keepAwake(false);
   });
   $('#rtTone',body).onchange=e=>put('tone',e.target.value);
   $('#rtTest',body).onclick=()=>{
     audio();const p=prefs();
     if(p.sound&&S.settings.sound)sound();
     if(p.vibration)vibrate([250,120,250,120,250]);
   };
   $('#rtOpen',body).onclick=()=>{closeAllSheets();openRestTimer(T.mode==='rest'&&T.running);};
   $('#rtStart',body).onclick=()=>{
     const n=Number($('#rtDuration',body).value);
     if(!Number.isInteger(n)||n<5||n>1200){toast('Elige entre 5 y 1200 segundos');return;}
     if(T.running&&(T.mode==='box'||!isRest())){toast('Hay otro temporizador en curso. Termínalo antes de iniciar un descanso.');return;}
     T.restPreset=n;
     if(typeof TRAIN!=='undefined'&&TRAIN&&$('#trainScreen')){closeAllSheets();startRestInTrain(n);drawTrain();return;}
     closeAllSheets();openRestTimer(false);$('#tToggle',document.querySelector('#timerScreen:last-of-type')||document).click();
   };
 }
 draw();
}
setInterval(()=>{
 const el=document.getElementById('rtLeft');
 if(el)el.textContent=T.running&&isRest()?fmtT(Math.max(0,T.left)):'¡Listo!';
},250);
C.hubItems.push(['rest','⏱️','Descansos y avisos','Sonido, vibración y temporizador']);
C.actions.rest=open;
window.FitIARest={update,complete,stopped,open,isRest};
})();
