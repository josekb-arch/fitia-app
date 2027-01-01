
(function(){
'use strict';
const C=window.FitIAMenu.core;
const key=s=>norm(s).trim();
function prefs(){
 if(!S.strengthPrefs||typeof S.strengthPrefs!=='object')S.strengthPrefs={auto:true};
 if(typeof S.strengthPrefs.auto!=='boolean')S.strengthPrefs.auto=true;
 return S.strengthPrefs;
}
function range(target,fallback=10){
 const s=String(target??'');
 const m=s.match(/(\d+(?:\.\d+)?)\s*(?:-|–|a)\s*(\d+(?:\.\d+)?)/);
 if(m){const a=+m[1],b=+m[2];return [Math.min(a,b),Math.max(a,b)];}
 const one=s.match(/\d+(?:\.\d+)?/);
 if(one&&+one[0]>0){const n=+one[0];return [Math.max(1,Math.min(n,8)),Math.max(n,Math.min(n+2,12))];}
 const n=num(fallback,10)||10;
 return [Math.max(1,Math.min(n,8)),Math.max(n,10)];
}
function sessions(name){
 const k=key(name),out=[];
 (S.workouts||[]).forEach((w,wi)=>{
   const sets=[],targets=[];
   (w.exercises||[]).forEach(e=>{
     if(!e||key(e.name)!==k)return;
     if(e.type&&e.type!=='reps')return;
     (e.sets||[]).forEach(s=>{if(s&&s.done&&num(s.reps)>0)sets.push({kg:num(s.kg),reps:num(s.reps),rpe:num(s.rpe)});});
     if(e.target)targets.push(e.target);
   });
   if(sets.length)out.push({deload:(w.exercises||[]).some(e=>e&&key(e.name)===k&&e.deload),id:w.id,d:w.d,t:w.t||'',wi,sets,target:targets[0]||'',
     max:Math.max(...sets.map(s=>s.kg)),
     volume:sets.reduce((a,s)=>a+s.kg*s.reps,0),
     reps:sets.reduce((a,s)=>a+s.reps,0),
     e1rm:Math.max(...sets.map(s=>s.kg>0?s.kg*(s.reps===1?1:1+Math.min(s.reps,15)/30):0))});
 });
 return out.sort((a,b)=>(a.d+a.t).localeCompare(b.d+b.t)||a.wi-b.wi);
}
function exerciseNames(){
 const map=new Map();
 (S.workouts||[]).slice().sort((a,b)=>String(b.d||'').localeCompare(String(a.d||''))||String(b.t||'').localeCompare(String(a.t||''))).forEach(w=>(w.exercises||[]).forEach(e=>{
   if(e&&e.name&&(!e.type||e.type==='reps')&&(e.sets||[]).some(s=>s.done&&num(s.reps)>0)&&!map.has(key(e.name)))map.set(key(e.name),e.name);
 }));
 return [...map.values()];
}
function increment(name,kg){
 const info=typeof exByName==='function'?exByName(name):null;
 const eq=norm((info&&info.e||'')+' '+name);
 if(/mancuerna|dumbbell|kettlebell|pesa rusa/.test(eq))return kg<10?1:2;
 if(/maquina|polea/.test(eq))return 2.5;
 const lower=/sentadilla|peso muerto|prensa|zancada|hip thrust/.test(norm(name));
 if(lower&&kg>=40)return 5;
 return kg<10?1:2.5;
}
function recommend(name,target){
 const all=sessions(name);if(!all.length)return null;
 const normal=all.filter(x=>!x.deload);
 const h=normal.length?normal:all;
 const last=h[h.length-1];
 const [lo,hi]=range(target||last.target,last.sets[0].reps);
 const kg=last.max;
 const work=last.sets.filter(s=>s.kg===kg);
 const minRep=Math.min(...work.map(s=>s.reps));
 const hard=work.some(s=>s.rpe>=9.5);
 const allDone=work.every(s=>s.reps>=hi);
 let out;
 if(kg<=0){
   if(minRep<lo){
     out={kg:0,reps:Math.max(1,minRep),action:'hold',text:'Mantén el peso corporal y concentra cada serie en lograr buena técnica.'};
   }else if(minRep>=20){
     out={kg:0,reps:minRep,action:'hold',text:'Ya haces 20 repeticiones o más. Mantén estas repeticiones o elige una variante más difícil.'};
   }else if(hard){
     out={kg:0,reps:minRep,action:'hold',text:'La última sesión fue muy exigente. Repite las mismas repeticiones.'};
   }else{
     out={kg:0,reps:Math.min(20,minRep+1),action:'reps',text:'Peso corporal: intenta una repetición más por serie.'};
   }
 }else if(allDone&&!hard){
   const inc=increment(name,kg);
   out={kg:r1(kg+inc),reps:lo,action:'weight',text:'Completaste todas las series con '+hi+' repeticiones o más. Sube '+r1(inc)+' kg y vuelve a '+lo+' repeticiones.'};
 }else if(minRep<lo){
   const prev=h[h.length-2];
   const prevWork=prev?prev.sets.filter(s=>s.kg===prev.max):[];
   const twice=prev&&prev.max===kg&&prevWork.length&&prevWork.some(s=>s.reps<lo);
   if(twice){
     const reduced=Math.max(.5,Math.round(kg*.9*2)/2);
     out={kg:reduced<kg?reduced:kg,reps:lo,action:'deload',text:'Dos sesiones por debajo del rango. Reduce ligeramente la carga para recuperar la técnica.'};
   }else out={kg,reps:lo,action:'hold',text:'Mantén '+r1(kg)+' kg hasta completar al menos '+lo+' repeticiones en cada serie.'};
 }else if(hard){
   out={kg,reps:clamp(minRep,lo,hi),action:'hold',text:'La última sesión fue muy exigente. Mantén el peso y las repeticiones.'};
 }else{
   out={kg,reps:Math.min(hi,minRep+1),action:'reps',text:'Mantén '+r1(kg)+' kg e intenta '+Math.min(hi,minRep+1)+' repeticiones por serie.'};
 }
 out.range=[lo,hi];out.last=last;
 return out;
}
function prepare(e,src){
 if(!e||e.type!=='reps')return e;
 e.targetReps=String(src&&src.reps||'');
 if(/calentamiento|warmup/.test(norm((src&&src.block)||'')))return e;
 const rec=recommend(e.name,e.targetReps);
 if(!rec)return e;
 if(prefs().auto){
   e.sets.forEach(s=>{s.kg=rec.kg;s.reps=rec.reps;});
 }else{
   e.sets.forEach((s,i)=>{const p=rec.last.sets[Math.min(i,rec.last.sets.length-1)];s.kg=p.kg;});
 }
 e._strengthApplied=true;
 return e;
}
function trainHtml(e){
 if(!e||e.type!=='reps')return '';
 if(e.deload)return '<div class="note fs-train"><div class="between"><b>🔋 Semana de descarga</b><button type="button" class="btn sm ghost" data-fs="open" data-name="'+esc(e.name)+'">Ver gráfica</button></div><div style="margin-top:5px">Entrena ligero y termina cada serie con varias repeticiones de reserva.</div></div>';
 const rec=recommend(e.name,e.targetReps||e.target);
 return '<div class="note fs-train"><div class="between"><b>'+(rec&&prefs().auto?'📈 Progresión automática':'🏋️ Progreso del ejercicio')+'</b><button type="button" class="btn sm ghost" data-fs="open" data-name="'+esc(e.name)+'">Ver gráfica</button></div>'+
 (rec?'<div style="margin-top:5px">Última vez ('+esc(fmtShort(rec.last.d))+'): '+rec.last.sets.map(s=>r1(s.kg)+' kg × '+r1(s.reps)).join(' · ')+'</div>'+
 (prefs().auto?'<div style="margin-top:4px"><b>'+ (rec.kg?r1(rec.kg)+' kg × ':'')+rec.reps+' reps</b> · '+esc(rec.text)+'</div>':'')+
 '<button type="button" class="btn sm" data-fs="apply" style="margin-top:8px">Aplicar a series pendientes</button>':
 '<div style="margin-top:5px">Registra el peso y las repeticiones de cada serie. La próxima vez te sugeriré cómo avanzar.</div>')+'</div>';
}
function apply(e){
 const rec=recommend(e.name,e.targetReps||e.target);if(!rec)return;
 if(WORK&&WORK.ex===e){toast('Termina primero la serie en curso');return;}
 e.sets.forEach(s=>{if(!s.done){s.kg=rec.kg;s.reps=rec.reps;}});
 drawTrain();
}
function summaryText(s){return s.sets.map(x=>(x.kg?r1(x.kg)+' kg':'0 kg')+' × '+r1(x.reps)+(x.rpe?' @ RPE '+r1(x.rpe):'')).join(' · ');}

let selected='',metric='max';
function open(name){
 if(name)selected=name;
 if(!selected)selected=exerciseNames()[0]||'';
 const sh=openSheet('🏋️ Peso por serie y progresión','<div id="fsBody"></div>');
 const body=$('#fsBody',sh.el);
 function draw(){
   const names=exerciseNames();
   if(selected&&!names.some(n=>key(n)===key(selected)))names.unshift(selected);
   const h=selected?sessions(selected):[];
   const rec=selected?recommend(selected):null;
   const allNames=new Set(names);
   if(typeof EXERCISES!=='undefined'&&Array.isArray(EXERCISES))EXERCISES.slice(0,500).forEach(x=>x&&x.n&&allNames.add(x.n));
   const units={max:'kg',volume:'kg',e1rm:'kg',reps:'reps'};
   const labels={max:'Peso máximo',volume:'Volumen total',e1rm:'1RM estimado',reps:'Repeticiones totales'};
   const first=h[0],last=h[h.length-1];
   const diff=first&&last?r1(last[metric]-first[metric]):0;
   body.innerHTML='<label class="fm-check"><input type="checkbox" id="fsAuto" '+(prefs().auto?'checked':'')+'><span><b>Progresión automática</b><br><span class="small muted">Prepara las series del siguiente entrenamiento según tu último registro.</span></span></label>'+
   '<label class="f" for="fsSelect">Ejercicio</label><select class="inp" id="fsSelect"><option value="">— Elegir ejercicio —</option>'+names.map(n=>'<option '+(key(n)===key(selected)?'selected':'')+' value="'+esc(n)+'">'+esc(n)+'</option>').join('')+'</select>'+
   '<details class="fs-new" style="margin:10px 0" '+(!selected?'open':'')+'><summary>Otro ejercicio</summary><input class="inp" id="fsOther" list="fsList" placeholder="Escribe o elige un ejercicio" value="'+esc(selected)+'" style="margin-top:8px"><datalist id="fsList">'+[...allNames].map(n=>'<option value="'+esc(n)+'"></option>').join('')+'</datalist><button class="btn sm" id="fsChoose" style="margin-top:6px">Usar este ejercicio</button></details>'+
   (selected?'<div class="card tight" style="margin-top:12px"><div class="between"><h3>'+esc(selected)+'</h3><select class="inp" id="fsMetric" aria-label="Métrica" style="width:auto;padding:7px;font-size:13px">'+Object.entries(labels).map(([k,l])=>'<option value="'+k+'" '+(k===metric?'selected':'')+'>'+l+'</option>').join('')+'</select></div>'+
   (h.length?'<div class="grid3" style="margin:10px 0"><div class="stat"><b>'+r1(last[metric])+'</b><span>'+units[metric]+' último</span></div><div class="stat"><b>'+r1(Math.max(...h.map(x=>x[metric])))+'</b><span>mejor registro</span></div><div class="stat"><b>'+(diff>0?'+':'')+diff+'</b><span>cambio</span></div></div>'+lineChart(h.slice(-30).map(x=>({v:r1(x[metric]),l:fmtShort(x.d)}))):'<p class="empty">Aún no hay series registradas de este ejercicio.</p>')+'</div>':'')+
   (rec?'<div class="card tight"><h3>📈 Próximo entrenamiento</h3><p style="font-size:20px;font-weight:800;margin:8px 0">'+ (rec.kg?r1(rec.kg)+' kg × ':'')+rec.reps+' repeticiones</p><p class="small muted">'+esc(rec.text)+'</p></div>':'')+
   (selected?'<details class="card tight" id="fsManual" '+(!h.length?'open':'')+'><summary><b>＋ Registrar series</b></summary><label class="f">Fecha</label><input class="inp" id="fsDate" type="date" max="'+dkey()+'" value="'+dkey()+'"><label class="f">Rango objetivo de repeticiones</label><input class="inp" id="fsRange" value="8-12" placeholder="8-12"><div id="fsRows" style="margin-top:10px"></div><div class="fm-actions"><button class="btn sm" id="fsAddRow">＋ Serie</button><button class="btn sm primary" id="fsSave">Guardar series</button></div><p class="small muted">Usa 0 kg para ejercicios con peso corporal.</p></details>':'')+
   (h.length?'<div class="card tight"><h3>Historial</h3>'+h.slice().reverse().slice(0,20).map(x=>'<div class="fm-taste"><div class="small"><b>'+esc(fmtShort(x.d))+'</b><div class="muted" style="margin-top:3px;line-height:1.5">'+esc(summaryText(x))+'</div></div>'+((S.workouts.find(w=>w.id===x.id)||{}).strengthManual?'<button class="btn sm ghost" data-fs-del="'+esc(x.id)+'" aria-label="Eliminar registro">🗑️</button>':'')+'</div>').join('')+'</div>':'');

   $('#fsAuto',body).onchange=e=>{prefs().auto=e.target.checked;save();if($('#trainScreen'))drawTrain();};
   $('#fsSelect',body).onchange=e=>{selected=e.target.value;draw();};
   $('#fsChoose',body).onclick=()=>{const v=$('#fsOther',body).value.trim();if(!v){toast('Escribe un ejercicio');return;}selected=v.slice(0,120);draw();};
   if($('#fsMetric',body))$('#fsMetric',body).onchange=e=>{metric=e.target.value;draw();};
   const rows=$('#fsRows',body);
   const addRow=()=>{
     const i=rows.children.length,prev=rows.lastElementChild;
     const kg=prev?prev.querySelector('[data-kg]').value:rec?rec.kg:'';
     const reps=prev?prev.querySelector('[data-reps]').value:rec?rec.reps:10;
     const d=document.createElement('div');d.className='fs-row';
     d.innerHTML='<b>'+(i+1)+'</b><label>kg<input class="inp" data-kg type="number" inputmode="decimal" min="0" max="1000" step="0.25" value="'+esc(kg)+'"></label><label>Repeticiones<input class="inp" data-reps type="number" inputmode="numeric" min="1" max="200" step="1" value="'+esc(reps)+'"></label><label>RPE<input class="inp" data-rpe type="number" inputmode="decimal" min="1" max="10" step="0.5" placeholder="—"></label><button type="button" class="icon-btn" aria-label="Quitar serie">✕</button>';
     d.querySelector('button').onclick=()=>{if(rows.children.length>1){d.remove();[...rows.children].forEach((x,j)=>x.querySelector('b').textContent=j+1);}};
     rows.appendChild(d);
   };
   if(rows){
     addRow();
     $('#fsAddRow',body).onclick=()=>{if(rows.children.length<20)addRow();};
     $('#fsSave',body).onclick=()=>{
       const date=$('#fsDate',body).value,target=$('#fsRange',body).value.trim();
       if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>dkey()){toast('Elige una fecha válida, de hoy o anterior');return;}
       if(!/^\d{1,3}(\s*-\s*\d{1,3})?$/.test(target)){toast('Escribe un rango como 8-12');return;}
       const sets=[];
       for(const row of rows.children){
         const kv=row.querySelector('[data-kg]').value,rv=row.querySelector('[data-reps]').value,pv=row.querySelector('[data-rpe]').value;
         const kg=Number(kv),reps=Number(rv),rpe=pv===''?'':Number(pv);
         if(kv===''||rv===''||!Number.isFinite(kg)||kg<0||kg>1000||!Number.isInteger(reps)||reps<1||reps>200||(rpe!==''&&(!Number.isFinite(rpe)||rpe<1||rpe>10))){
           toast('Revisa el peso, las repeticiones y el RPE de cada serie');return;
         }
         sets.push({kg,reps,rpe,done:true,notes:''});
       }
       S.workouts.push({id:uid(),d:date,t:new Date().toTimeString().slice(0,5),name:'Registro de fuerza',minutes:0,kcal:0,strengthManual:true,exercises:[{name:selected,type:'reps',target,sets}]});
       save();draw();if($('#trainScreen'))drawTrain();toast('Series guardadas');
     };
   }
   $$('[data-fs-del]',body).forEach(b=>b.onclick=async()=>{
     if(!await confirmBox('¿Eliminar este registro de series?','Eliminar'))return;
     S.workouts=S.workouts.filter(w=>!(w.id===b.dataset.fsDel&&w.strengthManual));save();draw();
   });
 }
 draw();
}

let bodyMetric='cintura';
function bodyOpen(){
 const sh=openSheet('📏 Medidas corporales','<div id="fbBody"></div>');
 const body=$('#fbBody',sh.el);
 let date=dkey();
 function draw(){
   const ms=(S.measures||[]).slice().sort((a,b)=>a.d.localeCompare(b.d));
   const current=ms.find(m=>m.d===date)||{};
   const pts=ms.filter(m=>num(m[bodyMetric])>0);
   const label=(MEASURES.find(x=>x[0]===bodyMetric)||MEASURES[0])[1];
   body.innerHTML='<div class="card tight"><label class="f" style="margin-top:0" for="fbDate">Fecha</label><input class="inp" id="fbDate" type="date" max="'+dkey()+'" value="'+esc(date)+'"><div class="grid2">'+
   MEASURES.map(([k,l])=>'<div><label class="f" for="fb-'+k+'">'+l+' (cm)</label><input class="inp" id="fb-'+k+'" data-fb="'+k+'" type="number" inputmode="decimal" min="5" max="250" step="0.1" value="'+esc(current[k]||'')+'"></div>').join('')+
   '</div><button class="btn primary block" id="fbSave" style="margin-top:12px">Guardar medidas</button></div>'+
   '<div class="card tight"><h3>Evolución</h3><div class="chips" style="margin:10px 0">'+MEASURES.map(([k,l])=>'<button class="chip '+(k===bodyMetric?'on':'')+'" data-fb-metric="'+k+'">'+l+'</button>').join('')+'</div>'+
   lineChart(pts.slice(-60).map(m=>({v:num(m[bodyMetric]),l:fmtShort(m.d)})),{color:'var(--blue)'})+
   (pts.length?'<p class="small muted">'+esc(label)+': '+r1(num(pts[pts.length-1][bodyMetric]))+' cm'+(pts.length>1?' · '+(num(pts[pts.length-1][bodyMetric])-num(pts[0][bodyMetric])>0?'+':'')+r1(num(pts[pts.length-1][bodyMetric])-num(pts[0][bodyMetric]))+' cm desde el primer registro':'')+'</p>':'')+'</div>'+
   '<div class="card tight"><h3>Últimas medidas</h3><table class="fm-table"><thead><tr><th style="text-align:left">Medida</th><th>Última</th><th>Cambio</th></tr></thead><tbody>'+
   MEASURES.map(([k,l])=>{const a=ms.filter(m=>num(m[k])>0);const f=a[0],z=a[a.length-1],d=f&&z?r1(num(z[k])-num(f[k])):0;return '<tr><td>'+l+'</td><td>'+(z?r1(num(z[k]))+' cm':'—')+'</td><td>'+(a.length>1?(d>0?'+':'')+d+' cm':'—')+'</td></tr>';}).join('')+
   '</tbody></table></div>'+
   (ms.length?'<div class="card tight"><h3>Historial</h3>'+ms.slice().reverse().map(m=>'<div class="between fm-taste"><div class="small"><b>'+esc(m.d)+'</b><div class="muted">'+MEASURES.filter(([k])=>num(m[k])>0).map(([k,l])=>l+' '+r1(num(m[k]))+' cm').join(' · ')+'</div></div><button class="btn sm ghost" data-fb-del="'+esc(m.d)+'" aria-label="Eliminar medidas">🗑️</button></div>').join('')+'</div>':'')+
   '<p class="small muted">Para comparar, mídete siempre en el mismo punto y a una hora similar. Durante la adolescencia es normal que el cuerpo cambie.</p>';
   $('#fbDate',body).onchange=e=>{const v=e.target.value;if(!v||v>dkey()){toast('Elige una fecha válida, de hoy o anterior');e.target.value=date;return;}date=v;draw();};
   $('#fbSave',body).onclick=()=>{
     const o={...(S.measures.find(m=>m.d===date)||{d:date}),d:date};
     for(const el of $$('[data-fb]',body)){
       const k=el.dataset.fb;
       if(el.value===''){delete o[k];continue;}
       const v=Number(el.value);
       if(!Number.isFinite(v)||v<5||v>250){toast('Escribe medidas entre 5 y 250 cm');el.focus();return;}
       o[k]=r1(v);
     }
     if(!MEASURES.some(([k])=>num(o[k])>0)){toast('Escribe al menos una medida');return;}
     S.measures=S.measures.filter(m=>m.d!==date);S.measures.push(o);
     save();checkBadges();draw();toast('Medidas guardadas');
     if(TAB==='progreso'||TAB==='hoy')render();
   };
   $$('[data-fb-metric]',body).forEach(b=>b.onclick=()=>{bodyMetric=b.dataset.fbMetric;draw();});
   $$('[data-fb-del]',body).forEach(b=>b.onclick=async()=>{
     if(!await confirmBox('¿Eliminar las medidas de este día?','Eliminar'))return;
     S.measures=S.measures.filter(m=>m.d!==b.dataset.fbDel);save();draw();
   });
 }
 draw();
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-fs]');if(!b)return;
 if(b.dataset.fs==='open')open(b.dataset.name);
 else if(b.dataset.fs==='apply'&&TRAIN)apply(TRAIN.ex[TRAIN.idx]);
});
C.hubItems.unshift(
 ['strength','🏋️','Peso por serie','Historial, gráficas y progresión automática'],
 ['body','📏','Medidas corporales','Registra y compara la evolución de tu cuerpo']
);
Object.assign(C.actions,{strength:()=>{selected='';open();},body:bodyOpen});
window.FitIAStrength={open,body:bodyOpen,sessions,recommend,prepare,trainHtml};
})();
