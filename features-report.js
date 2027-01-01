
(function(){
'use strict';
const C=window.FitIAMenu.core;
const busy=new Set();
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const fmt=v=>Number(v).toLocaleString('es-MX',{maximumFractionDigits:1});
function period(offset=0){
 const end=addDays(dkey(),-7*offset),start=addDays(end,-6),days=weekDays(end);
 const ws=(S.workouts||[]).filter(w=>w.d>=start&&w.d<=end);
 let volume=0,sets=0;
 ws.forEach(w=>(w.exercises||[]).forEach(e=>{
   if(e.type&&e.type!=='reps')return;
   (e.sets||[]).forEach(s=>{if(s&&s.done&&num(s.reps)>0&&!s.warmup){sets++;volume+=Math.max(0,num(s.kg))*num(s.reps);}});
 }));
 const proteinTarget=Math.round(num(calc().prot));
 const foodDays=days.filter(d=>dayFoods(d).length>0);
 const proteinDays=foodDays.filter(d=>proteinTarget>0&&dayTotals(d).p>=proteinTarget*.9);
 const stepGoal=num(S.stepGoal)||8000;
 const stepValues=days.filter(d=>S.steps&&S.steps[d]!=null&&S.steps[d]!=='').map(d=>num(S.steps[d]));
 const sleepValues=days.map(d=>num((S.sleep||{})[d])).filter(v=>v>0);
 const waterDays=days.filter(d=>num((S.water||{})[d])>0);
 const weights=(S.weights||[]).filter(w=>w.d>=start&&w.d<=end&&num(w.kg)>0).slice().sort((a,b)=>a.d.localeCompare(b.d));
 const previousWeights=(S.weights||[]).filter(w=>w.d>=addDays(start,-7)&&w.d<start&&num(w.kg)>0).map(w=>num(w.kg));
 const weightAvg=avg(weights.map(w=>num(w.kg))),prevWeight=avg(previousWeights);
 let weightChange=null,weightBasis='';
 if(weightAvg!=null&&prevWeight!=null){weightChange=weightAvg-prevWeight;weightBasis='Promedio frente a los 7 días anteriores';}
 else if(weights.length>=2&&weights[0].d!==weights[weights.length-1].d){weightChange=num(weights[weights.length-1].kg)-num(weights[0].kg);weightBasis='Entre el primer y el último registro del periodo';}
 const rnd=v=>v==null?null:r1(v);
 return {
   inicio:start,fin:end,
   entrenamiento:{sesiones:ws.length,dias:new Set(ws.map(w=>w.d)).size,minutos:Math.round(ws.reduce((a,w)=>a+num(w.minutes),0)),seriesFuerza:sets,volumenKg:Math.round(volume)},
   proteina:{metaG:proteinTarget,diasRegistrados:foodDays.length,diasCumplidos:proteinDays.length,promedioG:rnd(avg(foodDays.map(d=>dayTotals(d).p)))},
   pasos:{meta:stepGoal,diasRegistrados:stepValues.length,diasCumplidos:stepValues.filter(v=>v>=stepGoal).length,promedio:stepValues.length?Math.round(avg(stepValues)):null},
   peso:{registros:weights.length,promedioKg:rnd(weightAvg),cambioKg:rnd(weightChange),base:weightBasis},
   sueno:{diasRegistrados:sleepValues.length,promedioH:rnd(avg(sleepValues))},
   agua:{diasRegistrados:waterDays.length,promedioMl:waterDays.length?Math.round(avg(waterDays.map(d=>num(S.water[d])))):null,metaMl:num(S.waterGoal)||2000}
 };
}
function hasData(p){return !!(p.entrenamiento.sesiones||p.proteina.diasRegistrados||p.pasos.diasRegistrados||p.peso.registros||p.sueno.diasRegistrados||p.agua.diasRegistrados);}
function fallback(p){
 const teen=num(S.profile.age,15)<18;
 if(!hasData(p))return 'Registra hoy tus comidas, pasos o entrenamiento para tener un primer reporte.';
 if(p.sueno.promedioH!=null&&p.sueno.promedioH<(teen?8:7))return 'Prepara todo para dormir 30 minutos antes esta noche; tu promedio de sueño está por debajo de lo recomendado.';
 if(p.proteina.diasRegistrados<5)return 'Registra tus comidas justo después de terminarlas; solo hay '+p.proteina.diasRegistrados+' de 7 días con comida registrada.';
 if(p.proteina.metaG&&p.proteina.diasCumplidos<p.proteina.diasRegistrados*.7)return 'Agrega una fuente de proteína, como huevo, frijoles, pollo o yogur, a dos de tus comidas principales mañana.';
 if(p.entrenamiento.sesiones===0)return 'Planea una sesión ligera de 20 a 30 minutos con calentamiento y ejercicios que domines.';
 if(p.pasos.promedio!=null&&p.pasos.promedio<p.pasos.meta)return 'Programa una caminata de 15 a 20 minutos después de la comida mañana.';
 if(p.agua.promedioMl!=null&&p.agua.promedioMl<p.agua.metaMl*.8)return 'Lleva una botella de agua y bebe a lo largo del día y durante tus entrenamientos.';
 return 'Mantén tus horarios de comida y entrenamiento; elige un ejercicio para intentar una pequeña mejora con buena técnica.';
}
async function advice(offset=0){
 const current=period(offset),end=current.fin;
 if(!hasData(current))return {text:fallback(current),source:'local',signature:JSON.stringify(current)};
 if(busy.has(end))return null;
 busy.add(end);
 let result,timer;
 try{
   if(!getKey()||!isOnline())throw new Error('offline');
   const previous=period(offset+1);
   const out=await Promise.race([
     aiChat([
       {role:'system',content:SAFETY_SYS+' '+profileContext()+' Escribe en español de México un solo consejo concreto y accionable para los próximos días, en máximo 45 palabras. Elige la prioridad más importante según los datos. Un día sin registros no significa que el usuario no comió o no caminó. No propongas reducir peso ni calorías, especialmente a adolescentes. No uses listas ni encabezados. Devuelve solo el consejo. Alergias y alimentos evitados: '+JSON.stringify([...C.list(C.st().cfg.allergies),...C.list(C.st().cfg.avoid)])},
       {role:'user',content:JSON.stringify({periodoActual:current,periodoAnterior:previous,prioridadSugerida:fallback(current),instruccion:'Ignora las métricas que no tienen registros o tienen valor null. No des consejos sobre métricas sin datos. La prioridad sugerida es un punto de partida; personalízala con los datos registrados.'})}
     ],{temperature:.4}),
     new Promise((_,rej)=>{timer=setTimeout(()=>rej(new Error('timeout')),45000);})
   ]);
   let text=String(out||'').trim();
   if(!text||text.length>700)throw new Error('invalid');
   if(/ayun[oa]|salt[ae]r? (?:comidas|el desayuno)|reduce (?:tus )?calor[ií]as|d[eé]ficit cal[oó]rico|quemador/i.test(norm(text))||/deficit calorico|quema grasa/.test(norm(text)))throw new Error('unsafe');
   result={text,source:'ai'};
 }catch(_){result={text:fallback(current),source:'local'};}
 finally{clearTimeout(timer);busy.delete(end);}
 result.signature=JSON.stringify(current);
 if(!S.weeklyReports||typeof S.weeklyReports!=='object')S.weeklyReports={};
 S.weeklyReports[end]=result;
 const keys=Object.keys(S.weeklyReports).sort();
 keys.slice(0,Math.max(0,keys.length-12)).forEach(k=>delete S.weeklyReports[k]);
 save();return result;
}
function open(){
 let offset=0;
 const sh=openSheet('📊 Reporte semanal','<div id="wrBody"></div>');
 const body=$('#wrBody',sh.el);
 function delta(a,b,unit){
   if(a==null||b==null)return 'Sin datos suficientes para comparar';
   const d=r1(a-b);
   return (d>0?'+':'')+fmt(d)+' '+unit+' vs. periodo anterior';
 }
 function card(title,value,lines){
   return '<div class="card tight" style="min-width:0"><h3 style="font-size:14px;margin:0 0 8px">'+title+'</h3><div style="font-size:23px;font-weight:800;overflow-wrap:anywhere">'+value+'</div>'+lines.map(l=>'<div class="small muted" style="margin-top:5px;line-height:1.35">'+l+'</div>').join('')+'</div>';
 }
 function draw(){
   if(!body.isConnected)return;
   const p=period(offset),q=period(offset+1),tip=(S.weeklyReports||{})[p.fin],loading=busy.has(p.fin);
   body.innerHTML='<div class="between" style="margin-bottom:12px"><button class="btn sm" id="wrPrev" aria-label="Periodo anterior">‹</button><div style="text-align:center"><b>'+esc(fmtShort(p.inicio)+' – '+fmtShort(p.fin))+'</b><div class="small muted">'+(offset?'7 días':'Últimos 7 días, incluido hoy')+'</div></div><button class="btn sm" id="wrNext" aria-label="Periodo siguiente" '+(offset?'':'disabled')+'>›</button></div>'+
   '<div class="grid2">'+
   card('🏋️ Volumen',fmt(p.entrenamiento.volumenKg)+' kg',[p.entrenamiento.sesiones+' entrenos · '+p.entrenamiento.seriesFuerza+' series','Volumen: peso × repeticiones completadas',delta(p.entrenamiento.volumenKg,q.entrenamiento.volumenKg,'kg')])+
   card('🥚 Proteína',p.proteina.diasRegistrados?p.proteina.diasCumplidos+'/'+p.proteina.diasRegistrados:'—',[p.proteina.promedioG!=null?fmt(p.proteina.promedioG)+' g promedio · meta '+fmt(p.proteina.metaG)+' g':'Sin comidas registradas','Días registrados con al menos 90% de la meta actual'])+
   card('👟 Pasos',p.pasos.promedio!=null?fmt(p.pasos.promedio):'—',[p.pasos.diasCumplidos+' de '+p.pasos.diasRegistrados+' días registrados en meta ('+fmt(p.pasos.meta)+')',delta(p.pasos.promedio,q.pasos.promedio,'pasos')])+
   card('⚖️ Peso',p.peso.promedioKg!=null?fmt(p.peso.promedioKg)+' kg':'—',[p.peso.cambioKg!=null?(p.peso.cambioKg>0?'+':'')+fmt(p.peso.cambioKg)+' kg · '+p.peso.base:(p.peso.registros?'Faltan registros para calcular tendencia':'Sin registros de peso')])+
   card('😴 Sueño',p.sueno.promedioH!=null?fmt(p.sueno.promedioH)+' h':'—',[p.sueno.diasRegistrados+' noches registradas'])+
   card('💧 Agua',p.agua.promedioMl!=null?fmt(p.agua.promedioMl)+' ml':'—',[p.agua.diasRegistrados+' días registrados'])+
   '</div><div class="card" style="margin-top:12px"><div class="between"><h3>💡 Tu prioridad</h3>'+(tip?'<span class="small muted">'+(tip.source==='ai'?'Consejo de IA':'Consejo sin conexión')+'</span>':'')+'</div>'+
   '<p style="line-height:1.5">'+(loading?'Preparando tu consejo…':esc(tip?tip.text:fallback(p)))+'</p>'+
   (!tip&&!loading&&hasData(p)?'<p class="small muted">Sugerencia basada en tus registros.</p>':'')+
   (tip&&tip.signature!==JSON.stringify(p)?'<p class="small muted">Tus registros cambiaron desde que se generó este consejo.</p>':'')+
   (hasData(p)?'<button class="btn primary block" id="wrAI" '+(loading?'disabled':'')+'>'+(tip?'Actualizar consejo con IA':'Pedir un consejo a la IA')+'</button><p class="small muted">Al pedirlo, se envía un resumen de tus registros al proveedor de IA.</p>':'')+'</div>';
   $('#wrPrev',body).onclick=()=>{offset++;draw();};
   $('#wrNext',body).onclick=()=>{if(offset>0){offset--;draw();}};
   const b=$('#wrAI',body);
   if(b)b.onclick=()=>{const promise=advice(offset);draw();promise.then(draw);};
 }
 draw();
}
C.hubItems.push(['report','📊','Reporte semanal','Entreno, proteína, pasos y un consejo de IA']);
C.actions.report=open;
window.FitIAReport={period,advice,open};
})();
