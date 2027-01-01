
(function(){
'use strict';
const C=window.FitIAMenu.core;
let root=null,X=null,timer=null,ctx=null,musicTimer=null,audio=null,tracks=[],track=0,wake=null;
let musicError='';
function context(){
 if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(A)ctx=new A();}
 if(ctx&&ctx.state==='suspended')ctx.resume().catch(()=>{});
 return ctx;
}
function tone(freq,dur,vol=.15,type='sine',end=0){
 if(!ctx||ctx.state!=='running')return;
 const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();
 o.type=type;o.frequency.setValueAtTime(freq,t);if(end)o.frequency.exponentialRampToValueAtTime(end,t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.03);
}
function bell(){if(S.settings.sound)tone(X&&X.phase==='rest'?740:1040,.65,.2);if(typeof vibrate==='function')vibrate([200,80,200]);}
function stopMusic(){clearInterval(musicTimer);musicTimer=null;if(audio)audio.pause();}
function music(){
 if(!X||!X.running||X.finished||X.cfg.music==='none'||!(X.phase==='work'||X.phase==='rest'&&X.cfg.restMusic)){stopMusic();return;}
 if(X.cfg.music==='files'){
   if(!audio){
     audio=new Audio();
     audio.onended=()=>{if(tracks.length){track=(track+1)%tracks.length;audio.src=tracks[track].url;music();}};
     audio.onerror=()=>{musicError='No se pudo reproducir esta canción.';update();};
   }
   if(!tracks.length)return;
   if(audio.src!==tracks[track].url)audio.src=tracks[track].url;
   audio.volume=X.cfg.volume;
   if(audio.paused){const p=audio.play();if(p)p.catch(e=>{if(e.name!=='AbortError'){musicError='No se pudo iniciar la música.';update();}});}
 }else if(!musicTimer){
   let step=0;
   const play=()=>{
     if(!X)return;
     const v=X.cfg.volume,s=step++%8;
     if(s===0||s===4)tone(120,.15,.45*v,'sine',45);
     if(s===2||s===6)tone(180,.08,.15*v,'triangle',90);
     if(s===0||s===3||s===5)tone([55,55,65.4,73.4][Math.floor(step/8)%4],.2,.25*v,'triangle');
     const notes=[220,0,261.6,0,329.6,0,293.7,261.6];
     if(notes[s])tone(notes[s],.14,.1*v);
   };
   play();musicTimer=setInterval(play,240);
 }
}
async function lock(){try{if(navigator.wakeLock&&!wake){wake=await navigator.wakeLock.request('screen');wake.addEventListener('release',()=>wake=null);}}catch(_){}}
function unlock(){if(wake){wake.release().catch(()=>{});wake=null;}}
const round=()=>X&&X.rounds[X.rounds.length-1];
function setPhase(name,sec,start=Date.now()){X.phase=name;X.duration=sec;X.end=start+sec*1000;X.remaining=sec*1000;}
function startRound(start=Date.now()){X.rounds.push({seconds:0,punches:0,complete:false});setPhase('work',X.cfg.work,start);}
function remaining(){return X.running?Math.max(0,X.end-Date.now()):X.remaining;}
function pause(){
 if(!X||!X.running)return;
 X.remaining=Math.max(0,X.end-Date.now());X.running=false;stopMusic();unlock();
}
function resume(){if(!X||X.finished)return;X.end=Date.now()+X.remaining;X.running=true;context();lock();music();}
function tick(){
 if(!X||!X.running||X.finished)return;
 let changed=false;
 while(X.running&&Date.now()>=X.end){
   const end=X.end;changed=true;
   if(X.phase==='prep'||X.phase==='rest')startRound(end);
   else{
     const r=round();r.seconds=X.cfg.work;r.complete=true;
     if(X.rounds.length>=X.cfg.rounds){finish();bell();return;}
     if(X.cfg.rest>0)setPhase('rest',X.cfg.rest,end);else startRound(end);
   }
 }
 if(changed){bell();music();draw();}else update();
}
function open(){
 if(root)return;
 if(typeof TRAIN!=='undefined'&&TRAIN&&$('#trainScreen')){toast('Termina o sal del entrenamiento actual primero');return;}
 closeAllSheets();
 root=document.createElement('div');root.id='bxScreen';root.className='fullscreen';document.body.appendChild(root);
 X=null;setup();
}
function header(){return '<div class="between"><h2>🥊 Rounds de box</h2><button class="x" id="bxClose" aria-label="Cerrar">✕</button></div>';}
function setup(){
 const p=Object.assign({rounds:6,work:120,rest:60,prep:10,music:'beat',restMusic:false,volume:.5},S.boxingPrefs||{});
 let selected=p.music;
 root.innerHTML='<div class="inner">'+header()+
 '<div class="card" style="margin-top:16px"><div class="grid2">'+
 [['rounds','Rounds',1,30],['work','Round (segundos)',10,900],['rest','Descanso (segundos)',0,600],['prep','Preparación (segundos)',0,60]].map(([k,l,a,b])=>'<div><label class="f" for="bx-'+k+'">'+l+'</label><input class="inp" type="number" inputmode="numeric" id="bx-'+k+'" min="'+a+'" max="'+b+'" value="'+p[k]+'"></div>').join('')+
 '</div></div><div class="card"><h3>🎵 Música</h3><div class="seg" style="margin:10px 0">'+
 [['none','Sin música'],['beat','Ritmo FitIA'],['files','Mi música']].map(([k,l])=>'<button type="button" data-bx-music="'+k+'">'+l+'</button>').join('')+'</div>'+
 '<div id="bxFileBox"><label class="btn block">Elegir canciones del teléfono<input id="bxFile" type="file" accept="audio/*" multiple hidden></label><p class="small muted" id="bxTracks"></p></div>'+
 '<label class="f" for="bxVolume">Volumen</label><input type="range" id="bxVolume" min="0" max="1" step=".05" value="'+p.volume+'" style="width:100%">'+
 '<label class="fm-check"><input type="checkbox" id="bxRestMusic" '+(p.restMusic?'checked':'')+'><span>Mantener música durante el descanso</span></label>'+
 '<p class="small muted">También puedes elegir «Sin música» y escuchar Spotify u otra app.</p></div>'+
 '<button class="btn primary block" id="bxStart">▶️ Iniciar</button><button class="btn block" id="bxLegacy" style="margin-top:8px">Temporizador de box anterior</button>'+
 ((S.boxingSessions||[]).length?'<div class="card" style="margin-top:16px"><h3>Sesiones recientes</h3>'+S.boxingSessions.slice(-8).reverse().map(s=>'<div class="fm-taste"><div class="small"><b>'+esc(fmtShort(s.d))+'</b> · '+s.rounds.length+' rounds · '+s.rounds.reduce((a,r)=>a+r.punches,0)+' golpes<div class="muted">'+s.rounds.map((r,i)=>'R'+(i+1)+': '+r.punches).join(' · ')+'</div></div></div>').join('')+'</div>':'')+
 '</div>';
 const show=()=>{
   $$('[data-bx-music]',root).forEach(b=>b.classList.toggle('on',b.dataset.bxMusic===selected));
   $('#bxFileBox',root).classList.toggle('hidden',selected!=='files');
   $('#bxTracks',root).textContent=tracks.map(t=>t.name).join(' · ');
 };
 $$('[data-bx-music]',root).forEach(b=>b.onclick=()=>{selected=b.dataset.bxMusic;show();});
 $('#bxFile',root).onchange=e=>{
   const fs=[...e.target.files];if(!fs.length)return;
   clearTracks();tracks=fs.map(f=>({name:f.name,url:URL.createObjectURL(f)}));track=0;show();
 };
 show();
 $('#bxClose',root).onclick=close;
 $('#bxLegacy',root).onclick=()=>{close();openBoxTimer();};
 $('#bxStart',root).onclick=()=>{
   const c={music:selected,volume:num($('#bxVolume',root).value,.5),restMusic:$('#bxRestMusic',root).checked};
   for(const [k,a,b] of [['rounds',1,30],['work',10,900],['rest',0,600],['prep',0,60]]){
     const el=$('#bx-'+k,root),v=Number(el.value);
     if(el.value===''||!Number.isInteger(v)||v<a||v>b){toast('Revisa la configuración de los rounds');el.focus();return;}
     c[k]=v;
   }
   if(selected==='files'&&!tracks.length){toast('Elige al menos una canción');return;}
   S.boxingPrefs=c;save();context();musicError='';
   X={cfg:{...c},rounds:[],running:true,finished:false,saved:false,date:dkey()};
   if(c.prep)setPhase('prep',c.prep);else startRound();
   clearInterval(timer);timer=setInterval(tick,200);draw();music();lock();
 };
}
function valid(v){return v!==''&&Number.isInteger(Number(v))&&Number(v)>=0&&Number(v)<=2000;}
function draw(){
 if(!root||!X)return;
 if(X.finished){summary();return;}
 const r=round();
 root.innerHTML='<div class="inner">'+header()+
 '<div style="text-align:center;margin:24px 0 18px"><div class="phase" id="bxPhase"></div><div class="bigtime" id="bxTime"></div><div class="small muted">Round '+Math.max(1,X.rounds.length)+' de '+X.cfg.rounds+'</div></div>'+
 '<button class="bx-punch" id="bxPunch"><span id="bxCount"></span><small>🥊 Toca para contar un golpe</small></button>'+
 '<div class="grid2" style="margin-top:10px"><button class="btn" id="bxMinus">−1 golpe</button><button class="btn" id="bxPause"></button></div>'+
 (X.phase==='rest'?'<div class="card tight between" style="margin-top:12px;gap:12px"><label for="bxRestCount">Golpes del round '+X.rounds.length+'</label><input class="inp" id="bxRestCount" type="number" inputmode="numeric" min="0" max="2000" step="1" value="'+r.punches+'" style="width:110px;text-align:center"></div>':'')+
 (X.cfg.music!=='none'?'<div class="card tight" style="margin-top:12px"><div class="between"><span class="small">🎵 '+esc(X.cfg.music==='files'?(tracks[track]||{}).name: 'Ritmo FitIA')+'</span>'+(X.cfg.music==='files'?'<button class="btn sm" id="bxNext">Siguiente ›</button>':'')+'</div><input type="range" aria-label="Volumen de música" id="bxLiveVolume" min="0" max="1" step=".05" value="'+X.cfg.volume+'" style="width:100%;margin-top:10px"><div class="small muted" id="bxMusicMsg"></div></div>':'')+
 '<div class="card tight" style="margin-top:12px"><h3>Golpes por round</h3><div class="bx-list" id="bxList"></div></div>'+
 '<button class="btn block" id="bxFinish">Finalizar sesión</button></div>';
 $('#bxClose',root).onclick=requestClose;
 $('#bxPunch',root).onclick=()=>{tick();if(X&&!X.finished&&X.running&&X.phase==='work'){round().punches++;update();}};
 $('#bxMinus',root).onclick=()=>{if(X.phase==='work'&&round()){round().punches=Math.max(0,round().punches-1);update();}};
 $('#bxPause',root).onclick=()=>{tick();if(!X||X.finished)return;if(X.running)pause();else resume();update();};
 if($('#bxRestCount',root))$('#bxRestCount',root).onchange=e=>{if(valid(e.target.value)){r.punches=Number(e.target.value);update();}else{e.target.value=r.punches;toast('Escribe un número válido');}};
 if($('#bxLiveVolume',root))$('#bxLiveVolume',root).oninput=e=>{X.cfg.volume=Number(e.target.value);if(audio)audio.volume=X.cfg.volume;};
 if($('#bxNext',root))$('#bxNext',root).onclick=()=>{track=(track+1)%tracks.length;musicError='';if(audio){audio.src=tracks[track].url;}music();draw();};
 $('#bxFinish',root).onclick=async()=>{
   const session=X,was=X.running;pause();update();
   if(await confirmBox('¿Finalizar la sesión y revisar tus rounds?','Finalizar')){if(X===session)finish();}
   else if(X===session&&was){resume();update();}
 };
 update();
}
function update(){
 if(!root||!X||X.finished||!$('#bxTime',root))return;
 $('#bxPhase',root).textContent=(X.running?'':'PAUSA · ')+{prep:'PREPÁRATE',work:'ROUND',rest:'DESCANSO'}[X.phase];
 $('#bxTime',root).textContent=fmtT(Math.ceil(remaining()/1000));
 $('#bxCount',root).textContent=round()?round().punches:0;
 $('#bxPunch',root).disabled=!(X.running&&X.phase==='work');
 $('#bxMinus',root).disabled=!(X.phase==='work'&&round()&&round().punches);
 $('#bxPause',root).textContent=X.running?'⏸ Pausar':'▶️ Continuar';
 const list=X.rounds.map((r,i)=>'<span>R'+(i+1)+'<b>'+r.punches+'</b></span>').join('');
 if($('#bxList',root).innerHTML!==list)$('#bxList',root).innerHTML=list;
 if($('#bxMusicMsg',root))$('#bxMusicMsg',root).textContent=musicError;
}
function finish(){
 if(!X||X.finished)return;
 if(X.phase==='work'){
   const r=round(),sec=Math.min(X.cfg.work,Math.round((X.duration*1000-remaining())/1000));
   r.seconds=Math.max(0,sec);
   if(!r.seconds&&!r.punches)X.rounds.pop();
 }
 X.finished=true;X.running=false;clearInterval(timer);timer=null;stopMusic();unlock();draw();
}
function summary(){
 root.innerHTML='<div class="inner">'+header()+'<h3 style="margin:18px 0 6px">Resumen</h3><p class="small muted">Corrige los golpes si contaste sin tocar la pantalla.</p><div class="card tight">'+
 (X.rounds.length?X.rounds.map((r,i)=>'<div class="between bx-sum"><span><b>Round '+(i+1)+'</b><br><span class="small muted">'+fmtT(r.seconds)+(r.complete?'':' · parcial')+'</span></span><label>Golpes <input class="inp" data-bx-count="'+i+'" type="number" inputmode="numeric" min="0" max="2000" step="1" value="'+r.punches+'"></label></div>').join(''):'<p class="empty">No realizaste ningún round.</p>')+
 '</div><div class="grid2" style="margin:12px 0"><div class="card tight stat"><b id="bxTotal"></b><span>golpes totales</span></div><div class="card tight stat"><b>'+fmtT(X.rounds.reduce((a,r)=>a+r.seconds,0))+'</b><span>tiempo de trabajo</span></div></div>'+
 (X.rounds.length?'<button class="btn primary block" id="bxSave">Guardar sesión</button>':'')+'<button class="btn block" id="bxDiscard" style="margin-top:8px">'+(X.rounds.length?'Descartar':'Volver')+'</button></div>';
 const total=()=>$('#bxTotal',root).textContent=X.rounds.reduce((a,r)=>a+r.punches,0);
 $$('[data-bx-count]',root).forEach(el=>el.oninput=()=>{if(valid(el.value)){X.rounds[+el.dataset.bxCount].punches=Number(el.value);total();}});
 total();
 $('#bxClose',root).onclick=requestClose;$('#bxDiscard',root).onclick=requestClose;
 if($('#bxSave',root))$('#bxSave',root).onclick=()=>{
   if($$('[data-bx-count]',root).some(el=>!valid(el.value))){toast('Revisa el número de golpes');return;}
   if(!X.saved){
     const id=uid(),t=new Date().toTimeString().slice(0,5),minutes=Math.max(1,Math.round(X.rounds.reduce((a,r)=>a+r.seconds,0)/60)),punches=X.rounds.reduce((a,r)=>a+r.punches,0);
     if(!Array.isArray(S.boxingSessions))S.boxingSessions=[];
     S.boxingSessions.push({id,d:X.date,t,rounds:X.rounds.map(r=>({...r}))});
     S.workouts.push({id,d:X.date,t,name:'Rounds de box',minutes,kcal:r0(estimateKcal(9,minutes,S.profile.weight)),exercises:[{name:'Costal por rounds',type:'rounds',punches,notes:punches+' golpes en total',sets:X.rounds.map((r,i)=>({rounds:1,time:r.seconds,reps:0,kg:0,done:true,notes:'Round '+(i+1)+': '+r.punches+' golpes'}))}]});
     X.saved=true;save();checkBadges();
   }
   close();render();toast('Sesión de box guardada');
 };
}
async function requestClose(){
 if(!X||X.saved||X.finished&&!X.rounds.length){close();return;}
 const session=X,was=X.running;
 if(was){pause();update();}
 if(await confirmBox('¿Salir sin guardar esta sesión de box?','Salir')){if(X===session)close();}
 else if(X===session&&was){resume();update();}
}
function clearTracks(){if(audio){audio.pause();audio.removeAttribute('src');audio.load();}tracks.forEach(t=>URL.revokeObjectURL(t.url));tracks=[];track=0;}
function close(){clearInterval(timer);timer=null;stopMusic();unlock();clearTracks();root?.remove();root=null;X=null;}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&X){tick();if(X&&X.running)lock();}});
C.hubItems.push(['boxing','🥊','Rounds de box','Temporizador, música y golpes por round']);
C.actions.boxing=open;
})();
