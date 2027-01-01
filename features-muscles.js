
(function(){
'use strict';
const C=window.FitIAMenu.core;
const G=[
 ['pecho','Pecho',[['Lagartijas inclinadas','2','8'],['Press de banca con mancuernas','2','10']]],
 ['espalda','Espalda',[['Remo invertido','2','8'],['Remo con mancuerna a una mano','2','10']]],
 ['piernas','Piernas y glúteos',[['Sentadilla libre','2','10'],['Puente de glúteo','2','12']]],
 ['hombro','Hombros',[['Elevaciones laterales','2','12'],['Press de hombros con mancuernas','2','10']]],
 ['brazos','Brazos',[['Curl de bíceps con mancuernas','2','10'],['Extensión de tríceps con mancuerna','2','8']]],
 ['abdomen','Abdomen y core',[['Dead bug','2','10'],['Plancha','2','20 s']]]
];
const P=window.FitIAParts;
const map={};
G.forEach(([k])=>P.expand[k].forEach(p=>{(map[p]=map[p]||[]).push(k);}));
map.bp_neck=['hombro'];
function classify(e){
 if(!e)return [];
 if(e.type==='rounds'||/costal|shadow|sombra.*box|boxeo|saltar la cuerda/.test(norm(e.name)))return ['cardio'];
 const info=exByName(e.name);
 let tags;
 if(info)tags=P.tags(info);
 else{
   const known=P.tags({n:e.name});
   if(known.length===1&&known[0]==='bp_full'&&!/full|cuerpo completo|burpee/.test(norm(e.name))){
     const g=norm(e.group||'');
     const found=G.find(([k,l])=>g===k||g===norm(l));
     return found?[found[0]]:['otros'];
   }
   tags=known;
 }
 const out=new Set();
 tags.forEach(t=>{
   if(t==='bp_full'||t==='full'){G.forEach(([k])=>out.add(k));return;}
   (map[t]||[]).forEach(k=>out.add(k));
 });
 if(out.size)return [...out];
 if(tags.some(t=>['cardio','box','caminar','hiit'].includes(t)))return ['cardio'];
 return ['otros'];
}
function completed(e){
 return (e.sets||[]).filter(s=>s&&s.done&&!s.warmup&&(num(s.reps)>0||num(s.time)>0||num(s.dist)>0||num(s.rounds)>0));
}
function analyze(offset=0){
 const end=addDays(dkey(),-7*offset),start=addDays(end,-6),prevStart=addDays(start,-7);
 const groups=Object.fromEntries(G.map(([k,l])=>[k,{key:k,label:l,sets:0,previous:0,days:new Set(),exercises:new Map(),last:null}]));
 const other={cardio:0,otros:0};
 (S.workouts||[]).forEach(w=>{
   if(!w.d||w.d>end)return;
   (w.exercises||[]).forEach(e=>{
     const ss=completed(e);if(!ss.length)return;
     const ks=classify(e),weight=1/Math.max(1,ks.length);
     ks.forEach(k=>{
       if(!groups[k]){if(w.d>=start)other[k]=(other[k]||0)+ss.length*weight;return;}
       const g=groups[k];
       if(!g.last||w.d>g.last)g.last=w.d;
       if(w.d>=start){
         g.sets+=ss.length*weight;g.days.add(w.d);
         g.exercises.set(e.name,(g.exercises.get(e.name)||0)+ss.length*weight);
       }else if(w.d>=prevStart)g.previous+=ss.length*weight;
     });
   });
 });
 return {start,end,groups:Object.values(groups),other};
}
function daysBetween(a,b){return Math.round((parseD(b)-parseD(a))/86400000);}
function open(){
 let offset=0,mode='home';
 const sh=openSheet('💪 Equilibrio muscular','<div id="muBody"></div>');
 const body=$('#muBody',sh.el);
 function draw(){
   const a=analyze(offset),max=Math.max(1,...a.groups.map(g=>g.sets));
   const total=a.groups.reduce((s,g)=>s+g.sets,0);
   const low=a.groups.slice().sort((x,y)=>x.sets-y.sets).slice(0,3);
   const candidates=low.filter(g=>!g.last||daysBetween(g.last,dkey())>=2);
   const recent=low.filter(g=>g.last&&daysBetween(g.last,dkey())<2);
   body.innerHTML='<div class="between" style="margin-bottom:12px"><button class="btn sm" id="muPrev" aria-label="Periodo anterior">‹</button><b>'+esc(fmtShort(a.start)+' – '+fmtShort(a.end))+'</b><button class="btn sm" id="muNext" aria-label="Periodo siguiente" '+(offset?'':'disabled')+'>›</button></div>'+
   '<p class="small muted">Series completadas por zona principal. El cardio se cuenta aparte. Los ejercicios de cuerpo completo reparten sus series entre las zonas.</p>'+
   '<div class="card tight">'+a.groups.map(g=>'<details class="mu-group" style="padding:10px 0;border-bottom:1px solid var(--line)"><summary style="cursor:pointer"><div class="between" style="display:inline-flex;width:calc(100% - 22px);vertical-align:middle"><b>'+g.label+'</b><span>'+r1(g.sets)+(g.sets===1?' serie':' series')+'</span></div></summary>'+
   '<p class="small muted">Periodo anterior: '+r1(g.previous)+' series · '+g.days.size+' días entrenados en este periodo<br>'+(g.last?'Último entrenamiento registrado hasta '+esc(fmtShort(a.end))+': '+esc(fmtShort(g.last)):'Sin entrenamientos registrados hasta esta fecha')+'</p>'+
   [...g.exercises].map(([n,v])=>'<div class="between small" style="padding:4px 0;gap:8px"><span>'+esc(n)+'</span><b>'+r1(v)+'</b></div>').join('')+'<div hidden></div></details><div class="bar" style="margin-top:-8px;margin-bottom:12px"><i style="width:'+(g.sets/max*100)+'%;background:var(--acc)"></i></div>').join('')+'</div>'+
   '<p class="small muted">Cardio y box: '+r1(a.other.cardio)+'.'+(a.other.otros?' Sin clasificar: '+r1(a.other.otros)+' series.':'')+'</p>'+
   (!offset?'<div class="card tight"><h3>Para tu próximo entrenamiento</h3>'+
   '<p class="small">'+(total?'Las zonas con menos series registradas son ':'Todavía no hay entrenamientos de fuerza en este periodo. Puedes empezar con ')+esc(low.map(g=>g.label.toLowerCase()).join(', '))+'.</p>'+
   (recent.length?'<p class="small muted">'+esc(recent.map(g=>g.label).join(', '))+': entrenado hoy o ayer. Deja tiempo para recuperarte antes de repetir.</p>':'')+
   '<label class="f" for="muMode">Equipo</label><select class="inp" id="muMode"><option value="home" '+(mode==='home'?'selected':'')+'>Principalmente peso corporal</option><option value="gym" '+(mode==='gym'?'selected':'')+'>Con mancuernas</option></select>'+
   (candidates.length?'<div class="list" style="margin:10px 0">'+candidates.map(g=>{const e=G.find(x=>x[0]===g.key)[2][mode==='home'?0:1];return '<label class="fm-check"><input type="checkbox" data-mu="'+g.key+'" checked><span><b>'+esc(e[0])+'</b><small style="display:block;color:var(--muted)">'+g.label+' · '+e[1]+' series × '+e[2]+'</small></span></label>';}).join('')+'</div><button class="btn primary block" id="muSave">Guardar como rutina</button><p class="small muted">Ajusta las repeticiones a tu nivel, calienta antes y usa una variante que domines.</p>':'<p class="small muted">Estas zonas se entrenaron recientemente. Descansa o haz movilidad suave.</p>')+'</div>':'');
   $('#muPrev',body).onclick=()=>{offset++;draw();};
   $('#muNext',body).onclick=()=>{if(offset){offset--;draw();}};
   if($('#muMode',body))$('#muMode',body).onchange=e=>{mode=e.target.value;draw();};
   if($('#muSave',body))$('#muSave',body).onclick=()=>{
     const selected=$$('[data-mu]',body).filter(x=>x.checked).map(x=>G.find(g=>g[0]===x.dataset.mu)[2][mode==='home'?0:1]);
     if(!selected.length){toast('Elige al menos un ejercicio');return;}
     const r={id:uid(),name:'Equilibrio muscular',tag:'Equilibrio',exercises:selected.map(e=>rx(e[0],Number(e[1]),e[2],60))};
     S.routines.push(r);save();sh.close();R_TAB='mias';go('rutinas');toast('Rutina guardada en tus rutinas');
   };
 }
 draw();
}
C.hubItems.push(['muscles','💪','Equilibrio muscular','Series por zona y músculos que falta entrenar']);
C.actions.muscles=open;
window.FitIAMuscles={open,analyze,classify};
})();
