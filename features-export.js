
(function(){
'use strict';
const C=window.FitIAMenu.core;
const TYPES={
 comida:['🍽️ Comidas','Cada alimento registrado con sus nutrientes'],
 entrenos:['🏋️ Entrenamientos','Cada serie con peso, repeticiones y esfuerzo'],
 diario:['📅 Resumen diario','Nutrición, agua, pasos y sueño por día'],
 cuerpo:['📏 Peso y medidas','Historial de peso corporal y medidas'],
 suplementos:['💊 Suplementos','Tomas registradas y cantidades']
};
const val=v=>v==null||v===''?'':v;
function cell(v){
 if(v==null)return '';
 let s=String(v);
 // Prevent spreadsheet formulas when exporting user-entered text.
 if(typeof v==='string'&&/^[\s]*[=+\-@]/.test(s))s="'"+s;
 if(typeof v==='string'&&/^[\t\r\n]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}
function csv(rows){return '\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';}
function build(type,start,end){
 if(!TYPES[type])throw new Error('Tipo de exportación desconocido');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start||'')||!/^\d{4}-\d{2}-\d{2}$/.test(end||'')||start>end)throw new Error('Elige un rango de fechas válido');
 const inside=d=>typeof d==='string'&&d>=start&&d<=end;
 let header=[],rows=[];
 if(type==='comida'){
   header=['Fecha','Comida','Alimento','Porción','Gramos','Calorías (kcal)','Proteína (g)','Carbohidratos (g)','Grasa (g)','Fibra (g)','Azúcar (g)','Sodio (mg)'];
   Object.keys(S.foods||{}).filter(inside).sort().forEach(d=>dayFoods(d).forEach(e=>rows.push([d,mealName(e.meal),e.name,...[e.portion,e.grams].map(val),...['kcal','p','c','f','fi','az','na'].map(k=>val(e[k]))])));
 }else if(type==='entrenos'){
   header=['Fecha','Hora','Entrenamiento','Duración (min)','Ejercicio','Serie','Repeticiones','Peso (kg)','Tiempo (s)','Distancia','Unidad de distancia','Rounds','RPE','Semana de descarga','Notas'];
   (S.workouts||[]).filter(w=>inside(w.d)).slice().sort((a,b)=>(a.d+(a.t||'')).localeCompare(b.d+(b.t||''))).forEach(w=>{
     let count=0;
     (w.exercises||[]).forEach(e=>(e.sets||[]).forEach((s,i)=>{
       if(!s||!s.done)return;count++;
       rows.push([w.d,val(w.t),w.name,val(w.minutes),e.name,i+1,val(s.reps),val(s.kg),val(s.time),val(s.dist),val(s.distUnit||e.distUnit),val(s.rounds),val(s.rpe||e.rpe),e.deload?'Sí':'No',[e.notes,s.notes,w.notes].filter(Boolean).join(' · ')]);
     }));
     if(!count)rows.push([w.d,val(w.t),w.name,val(w.minutes),'','','','','','','','','','',val(w.notes)]);
   });
 }else if(type==='diario'){
   header=['Fecha','Alimentos registrados','Calorías (kcal)','Proteína (g)','Carbohidratos (g)','Grasa (g)','Fibra (g)','Azúcar (g)','Sodio (mg)','Agua (ml)','Pasos','Sueño (h)','Entrenamientos','Minutos de entrenamiento'];
   const dates=new Set([...Object.keys(S.foods||{}),...Object.keys(S.water||{}),...Object.keys(S.steps||{}),...Object.keys(S.sleep||{}),...(S.workouts||[]).map(w=>w.d)]);
   [...dates].filter(inside).sort().forEach(d=>{
     const food=dayFoods(d),t=dayTotals(d),ws=(S.workouts||[]).filter(w=>w.d===d);
     if(!food.length&&!ws.length&&!(S.water||{})[d]&&(S.steps||{})[d]==null&&!(S.sleep||{})[d])return;
     rows.push([d,food.length,...(food.length?['kcal','p','c','f','fi','az','na'].map(k=>r1(t[k])):Array(7).fill('')),val((S.water||{})[d]),val((S.steps||{})[d]),val((S.sleep||{})[d]),ws.length,ws.reduce((a,w)=>a+num(w.minutes),0)]);
   });
 }else if(type==='cuerpo'){
   header=['Fecha','Peso (kg)','Cintura (cm)','Pecho (cm)','Brazo (cm)','Cadera (cm)','Muslo (cm)','Cuello (cm)'];
   const dates=new Set([...(S.weights||[]).map(x=>x.d),...(S.measures||[]).map(x=>x.d)]);
   [...dates].filter(inside).sort().forEach(d=>{
     const w=(S.weights||[]).filter(x=>x.d===d).pop()||{},m=(S.measures||[]).filter(x=>x.d===d).pop()||{};
     rows.push([d,val(w.kg),...['cintura','pecho','brazo','cadera','muslo','cuello'].map(k=>val(m[k]))]);
   });
 }else if(type==='suplementos'){
   header=['Fecha','Hora','Suplemento','Cantidad'];
   Object.keys(S.supplementLog||{}).filter(inside).sort().forEach(d=>{
     Object.entries(S.supplementLog[d]||{}).forEach(([id,x])=>{
       const s=(S.supplements||[]).find(s=>s.id===id);
       rows.push([d,val(x.time),s?s.name:'Suplemento eliminado',val(x.dose)]);
     });
   });
 }
 return {rows:[header,...rows],count:rows.length,text:csv([header,...rows]),name:'FitIA-'+type+'-'+start+'_'+end+'.csv'};
}
function allStart(){
 const ds=[...Object.keys(S.foods||{}),...Object.keys(S.water||{}),...Object.keys(S.steps||{}),...Object.keys(S.sleep||{}),...Object.keys(S.supplementLog||{}),...(S.workouts||[]).map(w=>w.d),...(S.weights||[]).map(w=>w.d),...(S.measures||[]).map(w=>w.d)].filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')).sort();
 return ds[0]||dkey();
}
function open(){
 let type='comida',start=addDays(dkey(),-29),end=dkey(),preset='30';
 const sh=openSheet('📤 Exportar datos a Excel','<div id="expBody"></div>');
 const body=$('#expBody',sh.el);
 function draw(){
   let data=null,error='';
   try{data=build(type,start,end);}catch(e){error=e.message;}
   let file=null;
   if(data&&data.count)file=new File([data.text],data.name,{type:'text/csv;charset=utf-8'});
   let canShare=false;
   try{canShare=!!(file&&navigator.share&&navigator.canShare&&navigator.canShare({files:[file]}));}catch(_){}
   body.innerHTML='<p class="small muted">Descarga tus registros en un archivo CSV, compatible con Excel, Numbers y Google Sheets. El archivo se crea en tu teléfono y no incluye contraseñas ni claves de IA.</p>'+
   '<label class="f" for="expType">Datos</label><select class="inp" id="expType">'+Object.entries(TYPES).map(([k,v])=>'<option value="'+k+'" '+(type===k?'selected':'')+'>'+v[0]+'</option>').join('')+'</select><p class="small muted">'+TYPES[type][1]+'</p>'+
   '<label class="f" for="expPreset">Periodo</label><select class="inp" id="expPreset">'+[['7','Últimos 7 días'],['30','Últimos 30 días'],['90','Últimos 90 días'],['all','Todo el historial'],['custom','Elegir fechas']].map(([k,l])=>'<option value="'+k+'" '+(preset===k?'selected':'')+'>'+l+'</option>').join('')+'</select>'+
   '<div class="grid2"><div><label class="f" for="expStart">Desde</label><input class="inp" type="date" id="expStart" value="'+esc(start)+'" max="'+dkey()+'"></div><div><label class="f" for="expEnd">Hasta</label><input class="inp" type="date" id="expEnd" value="'+esc(end)+'" max="'+dkey()+'"></div></div>'+
   '<div class="card tight" style="margin:12px 0">'+(error?'<div class="note">'+esc(error)+'</div>':'<b>'+data.count+(data.count===1?' registro':' registros')+' para exportar</b>'+
   (data.count?'<div class="list" style="margin-top:8px">'+data.rows.slice(1,4).map(r=>'<div class="small" style="padding:6px 0;overflow-wrap:anywhere"><b>'+esc(r[0])+'</b> · '+esc(r.slice(1,type==='entrenos'?6:3).filter(x=>x!==''&&x!=null).join(' · '))+'</div>').join('')+'</div>':'<p class="small muted">No hay datos de este tipo en el periodo elegido.</p>'))+'</div>'+
   '<button class="btn primary block" id="expDown" '+(file?'':'disabled')+'>⬇️ Descargar CSV</button>'+
   (canShare?'<button class="btn block" id="expShare" style="margin-top:8px">Compartir archivo</button>':'')+
   '<button class="btn ghost block" id="expPdf" style="margin-top:8px">Ver reporte semanal para imprimir</button>';
   $('#expType',body).onchange=e=>{type=e.target.value;draw();};
   $('#expPreset',body).onchange=e=>{
     preset=e.target.value;
     if(preset!=='custom'){end=dkey();start=preset==='all'?allStart():addDays(end,1-Number(preset));}
     draw();
   };
   ['expStart','expEnd'].forEach(id=>$('#'+id,body).onchange=()=>{start=$('#expStart',body).value;end=$('#expEnd',body).value;preset='custom';draw();});
   $('#expDown',body).onclick=()=>{if(!file)return;downloadBlob(file,file.name);toast('Archivo descargado');};
   if($('#expShare',body))$('#expShare',body).onclick=async()=>{try{await navigator.share({files:[file],title:'Datos de FitIA'});}catch(e){if(e.name!=='AbortError')toast('No se pudo compartir. Puedes descargar el archivo.');}};
   $('#expPdf',body).onclick=()=>openPdfExport();
 }
 draw();
}
C.hubItems.push(['export','📤','Exportar datos a Excel','Comidas, entrenamientos y progreso por fechas']);
C.actions.export=open;
window.FitIAExport={open,build};
})();
