
(function(){
'use strict';
const KEY='fitia_active_training';
let pending=null,owned=false,last='',lastWrite=0,warned=false;
try{
 const raw=localStorage.getItem(KEY);
 if(raw){
   const v=JSON.parse(raw);
   if(v&&v.train&&Array.isArray(v.train.ex)&&Number.isFinite(v.train.start)&&Number.isFinite(v.savedAt))pending=v;
 }
}catch(_){}
function removeStored(){try{localStorage.removeItem(KEY);}catch(_){}}
function persist(force=false){
 if(TRAIN){
   // Starting a new workout replaces an older interrupted one only if the user started it.
   if(pending&&!owned)pending=null;
   owned=true;
   try{
     const copy={...TRAIN};
     if(copy.cx){copy.cx={...copy.cx};delete copy.cx.guide;}
     const serialized=JSON.stringify(copy);
     const rest=T.running&&T.mode==='train'&&T.phase==='DESCANSO'?{end:Date.now()+Math.max(0,T.left)*1000}:null;
     const signature=serialized+JSON.stringify(rest?Math.round(rest.end/1000):null);
     if(!force&&signature===last&&Date.now()-lastWrite<30000)return;
     localStorage.setItem(KEY,JSON.stringify({train:copy,savedAt:Date.now(),rest}));
     last=signature;lastWrite=Date.now();
   }catch(_){
     if(!warned){warned=true;toast('No se pudo guardar automáticamente el entrenamiento en curso');}
   }
 }else if(owned){
   owned=false;last='';removeStored();
 }
}
function available(){return pending&&!TRAIN&&S&&S.onboarded?pending:null;}
function home(){
 const p=available();if(!p)return '';
 const sets=p.train.ex.reduce((a,e)=>a+(e.sets||[]).length,0);
 const done=p.train.ex.reduce((a,e)=>a+(e.sets||[]).filter(s=>s.done).length,0);
 const mins=Math.max(1,Math.round((p.savedAt-p.train.start)/60000));
 return '<div class="card" style="border-color:var(--acc)"><h3>↩️ Entrenamiento sin terminar</h3><p><b>'+esc(p.train.name)+'</b></p><p class="small muted">'+done+' de '+sets+' series completadas · '+mins+' min registrados. Se guardó automáticamente cuando se interrumpió FitIA.</p><div class="grid2"><button type="button" class="btn primary" data-ftrecover="resume">Continuar</button><button type="button" class="btn ghost" data-ftrecover="discard">Descartar</button></div></div>';
}
function resume(){
 const p=available();if(!p)return;
 if(T.running){toast('Detén el temporizador actual antes de continuar el entrenamiento');return;}
 const t=p.train;
 t.idx=Math.max(0,Math.min(Number(t.idx)||0,Math.max(0,t.ex.length-1)));
 // Do not count the time during which FitIA was closed as training time.
 t.start+=Math.max(0,Date.now()-p.savedAt);
 TRAIN=t;pending=null;owned=true;
 T.mode='train';
 showTrain();
 if(p.rest&&p.rest.end>Date.now()+1000){
   startRestInTrain(Math.ceil((p.rest.end-Date.now())/1000));drawTrain();
 }
 persist(true);render();toast('Entrenamiento recuperado');
}
async function discard(){
 if(!available())return;
 if(!await confirmBox('¿Descartar el entrenamiento sin terminar? Se perderán sus series registradas.','Descartar'))return;
 pending=null;removeStored();render();toast('Entrenamiento descartado');
}
function reset(){pending=null;owned=false;last='';removeStored();}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-ftrecover]');if(!b)return;
 if(b.dataset.ftrecover==='resume')resume();else discard();
});
let timer=null;
function schedule(){clearTimeout(timer);timer=setTimeout(()=>persist(),50);}
['input','change','click'].forEach(type=>document.addEventListener(type,e=>{
 if(e.target.closest&&e.target.closest('#trainScreen,#cxGuide'))schedule();
}));
setInterval(()=>persist(),1000);
window.addEventListener('pagehide',()=>persist(true));
document.addEventListener('visibilitychange',()=>{if(document.hidden)persist(true);});
window.addEventListener('load',()=>{if(available()&&TAB==='hoy')render();});
window.FitIARecoverTrain={home,persist,resume,discard,reset,available};
})();
