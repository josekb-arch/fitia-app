/* FitIA v2.0.0 · Partes del cuerpo compartidas por generadores y biblioteca */
(function () {
'use strict';
const groups = [
 ['Agrupaciones',[
  ['bp_upper','Tren superior'],['bp_lower','Tren inferior'],['bp_full','Cuerpo completo'],
  ['bp_push','Empuje'],['bp_pull','Jalón'],['bp_legs','Pierna']]],
 ['Tren superior',[
  ['bp_chest_up','Pecho superior'],['bp_chest_mid','Pecho medio'],['bp_chest_low','Pecho inferior'],
  ['bp_upper_back','Espalda alta'],['bp_lats','Dorsales'],['bp_lower_back','Espalda baja / lumbar'],
  ['bp_traps','Trapecio'],['bp_delt_front','Hombro frontal'],['bp_delt_side','Hombro lateral'],
  ['bp_delt_rear','Hombro posterior'],['bp_biceps','Bíceps'],['bp_triceps','Tríceps'],
  ['bp_forearm','Antebrazos / agarre'],['bp_neck','Cuello']]],
 ['Core',[
  ['bp_abs','Abdomen'],['bp_obliques','Oblicuos'],['bp_deep','Core profundo']]],
 ['Tren inferior',[
  ['bp_glutes','Glúteos'],['bp_glute_med','Glúteo medio'],['bp_quads','Cuádriceps'],
  ['bp_hams','Femorales / isquios'],['bp_adductors','Aductores'],['bp_abductors','Abductores'],
  ['bp_calves','Pantorrillas'],['bp_tibialis','Tibiales'],['bp_hips','Cadera / flexores']]],
 ['Cardio, movilidad y otros',[
  ['cardio','Cardio'],['bp_mobility','Movilidad / postura'],['caminar','🚶 Caminar'],['box','🥊 Box'],
  ['hiit','HIIT'],['calistenia','Calistenia'],['aire','🌳 Aire libre'],['airelibre','🌳 Cardio / aire libre'],['deportes','⚽ Deportes']]]
];
const chest=['bp_chest_up','bp_chest_mid','bp_chest_low'];
const upper=groups[1][1].map(x=>x[0]);
const core=groups[2][1].map(x=>x[0]);
const lower=groups[3][1].map(x=>x[0]);
const expand={
 bp_upper:[...chest,'bp_upper_back','bp_lats','bp_delt_front','bp_delt_side','bp_delt_rear','bp_biceps','bp_triceps'],
 bp_lower:['bp_quads','bp_glutes','bp_hams','bp_glute_med','bp_adductors','bp_abductors','bp_calves','bp_tibialis','bp_hips'],
 bp_full:['bp_chest_mid','bp_quads','bp_upper_back','bp_delt_side','bp_glutes','bp_hams','bp_biceps','bp_triceps','bp_abs','bp_chest_up','bp_lats','bp_calves','bp_chest_low','bp_delt_front','bp_traps','bp_obliques','bp_glute_med','bp_adductors','bp_forearm','bp_lower_back','bp_deep','bp_abductors','bp_delt_rear','bp_hips','bp_tibialis','bp_neck'],
 bp_push:['bp_chest_mid','bp_delt_front','bp_triceps','bp_chest_up','bp_delt_side','bp_chest_low'],
 bp_pull:['bp_lats','bp_biceps','bp_upper_back','bp_traps','bp_lower_back','bp_forearm'],
 bp_legs:['bp_quads','bp_glutes','bp_hams','bp_calves','bp_glute_med','bp_adductors','bp_abductors','bp_tibialis','bp_hips'],
 pecho:chest,
 espalda:['bp_upper_back','bp_lats','bp_lower_back'],
 piernas:lower,
 brazos:['bp_biceps','bp_triceps','bp_forearm'],
 hombro:['bp_delt_front','bp_delt_side','bp_delt_rear'],
 abdomen:core
};
expand.bp_upper=['bp_chest_mid','bp_lats','bp_delt_side','bp_biceps','bp_triceps','bp_chest_up','bp_upper_back','bp_delt_front','bp_delt_rear','bp_chest_low','bp_traps','bp_lower_back','bp_forearm','bp_neck'];
expand.piernas=['bp_quads','bp_glutes','bp_hams','bp_calves','bp_glute_med','bp_adductors','bp_abductors','bp_tibialis','bp_hips'];
expand.full=expand.bp_full;
const presets={
 pecho:{label:'Pecho completo',focus:['bp_chest_up','bp_chest_mid','bp_chest_low']},
 trenSuperior:{label:'Tren superior',focus:['bp_upper']},
 completo:{label:'Cuerpo completo',focus:['bp_full']},
 trenInferior:{label:'Tren inferior',focus:['bp_lower']},
 brazos:{label:'Brazos',focus:['bp_biceps','bp_triceps','bp_forearm']},
 pierna:{label:'Pierna completa',focus:['bp_quads','bp_hams','bp_glutes','bp_glute_med','bp_calves']},
 ppl:{label:'Push / Pull / Legs',focus:['bp_push','bp_pull','bp_legs']},
 superior:{label:'Superior / inferior',focus:['bp_upper','bp_lower']},
 espalda:{label:'Espalda completa',focus:['bp_upper_back','bp_lats','bp_lower_back','bp_traps']},
 hombros:{label:'Hombros completos',focus:['bp_delt_front','bp_delt_side','bp_delt_rear']},
 core:{label:'Core completo',focus:core},
 cadera:{label:'Glúteos y cadera',focus:['bp_glutes','bp_glute_med','bp_abductors','bp_adductors','bp_hips']},
 postura:{label:'Postura',focus:['bp_mobility','bp_upper_back','bp_delt_rear','bp_traps','bp_deep']}
};
const labels=Object.fromEntries(groups.flatMap(([,a])=>a));
const legacy=[['pecho','Pecho'],['espalda','Espalda (general)'],['piernas','Piernas (general)'],['brazos','Brazos (general)'],['hombro','Hombros (general)'],['abdomen','Core (general)'],['full','Full body']];
const legacyLabels=Object.fromEntries(legacy);
const label=k=>labels[k]||legacyLabels[k]||k;
const isDetail=k=>typeof k==='string'&&k.startsWith('bp_')&&Object.prototype.hasOwnProperty.call(labels,k);
const partsOf=k=>expand[k]||[k];

const rules=[
 ['bp_neck',/cuello|cervical|retraccion de menton|menton hacia atras|neck/],
 ['bp_tibialis',/tibial|dorsiflexion|elevacion de (las )?puntas|puntas de los pies|caminata.*talon/],
 ['bp_forearm',/curl.*muneca|extension.*muneca|muneca|antebrazo|agarre|paseo del granjero|farmer|carg(a|ar).*maleta|pellizco|rodillo.*cuerda/],
 ['bp_traps',/encogimiento|trapecio|remo al menton/],
 ['bp_adductors',/(^|[^b])aduccion|aductor|^aduc|copenhague|butterfly.*aduc/],
 ['bp_glute_med',/clamshell|gluteo medio|monster walk|caminata lateral|fire hydrant|hidrante|sentadilla.*a una pierna.*lateral/],
 ['bp_abductors',/abduccion|abductor|separacion de piernas/],
 ['bp_calves',/talones|gemelo|pantorrilla/],
 ['bp_hips',/flexor(es)? de cadera|elevacion de rodillas de pie|rodilla al pecho|marcha de cadera|flexion de cadera|apertura de cadera|circulos de cadera/],
 ['bp_obliques',/oblic|giro ruso| russian|russian twist|lenador|pallof|plancha lateral|flexion lateral|lateral de tronco|torsion|torsiones|rotacion.*tronco|bicicleta abdominal|abdominales bicicleta|crunch bicicleta|windmill|molino/],
 ['bp_lower_back',/hiperextension|superman|lumbar|espalda baja|buenos dias/],
 ['bp_deep',/dead bug|bird dog|hollow|vacio abdominal|plancha|respiracion diafragmatica|estabilidad/],
 ['bp_abs',/crunch|abdominal|sit.?up|v.?ups|elevacion de (piernas|rodillas)|rueda abdominal|ab wheel|toques de talon/],
 ['bp_delt_rear',/pajaros|face pull|hombro posterior|deltoides posterior|aperturas inversas|rotacion externa|\by raise|elevacion.* y\b|elevacion.* w\b/],
 ['bp_delt_side',/elevacion(es)? lateral/],
 ['bp_delt_front',/elevacion(es)? frontal|press (de )?hombros|press.*militar|press arnold|pike|press landmine/],
 ['bp_triceps',/triceps|press frances|skull|fondos|lagartijas.*(cerrad|diamante)/],
 ['bp_biceps',/curl.*biceps|curl martillo|curl inverso|curl concentrado|curl predicador|^curl|^chin|dominadas supinas/],
 ['bp_chest_up',/inclin.*(press)|press.*inclin|pecho superior|cruce.*bajo a alto|aperturas.*inclin|lagartijas declinadas|pies elevados.*lagartija/],
 ['bp_chest_low',/declin.*(press)|press.*declin|pecho inferior|cruce.*alto a bajo|lagartijas.*manos elevadas|lagartijas inclinadas/],
 ['bp_lats',/jalon|dominadas|pullover|dorsal/],
 ['bp_upper_back',/^remo|espalda alta|retraccion escapular|separacion escapular|escapar/],
 ['bp_hams',/curl femoral|isquio|femoral|peso muerto|flexion nordica|buenos dias/],
 ['bp_glutes',/hip thrust|puente de gluteo|gluteo|frog pump|swing|pull.through|empuje de cadera/],
 ['bp_quads',/sentadilla|zancada|step.?up|subida al|prensa de piernas|extension de (piernas|cuadriceps)|cuadriceps/],
 ['bp_chest_mid',/press|lagartija|flexiones|aperturas|cruce|pec deck|pecho/]
];
// La detección de aductores debe excluir explícitamente abductores.
const compiled=rules.map(([k,r])=>[k,r]);
const cache=new WeakMap();
function tags(e){
 if(!e)return [];
 if(cache.has(e))return cache.get(e);
 let out=[];
 if(Array.isArray(e.bp)&&e.bp.length)out=e.bp.slice();
 else{
  const n=norm(e.n||''),b=norm(e.base||e.n||'');
  const q=b;
  const match=text=>{
   for(const [k,r] of compiled){
    if(k==='bp_adductors'){if(/(^|[^a-z])(aduccion|aductor)/.test(text)||/copenhague/.test(text))return k;continue;}
    if(k==='bp_calves'&&/toques de talon/.test(text))continue;
    if(k==='bp_biceps'&&/curl femoral|curl de piernas/.test(text))continue;
    if(k==='bp_chest_up'&&/^\s*(remo|curl)/.test(text))continue;
    if(r.test(text))return k;
   }
   return '';
  };
  if(e.m==='Movilidad'||e.t==='movilidad'||e.t==='estiramiento'){
   out=['bp_mobility'];
  }else if(e.m==='Cardio'||e.t==='cardio'||e.t==='caminar'||e.m==='Aire libre y deportes'){
   out=['cardio'];
  }else if(e.m==='Boxeo'||e.t==='box'){
   out=['box'];
  }else{
   let k=match(q)||match(n);
   // Una variante puede cambiar el ángulo del pecho.
   if(['bp_chest_mid','bp_chest_up','bp_chest_low'].includes(k)||e.m==='Pecho'){
    if(e.m==='Pecho'||!k){
     if(/declin/.test(n)&&/lagartija/.test(n))k='bp_chest_up';
     else if(/declin/.test(n)&&!/plancha/.test(n))k='bp_chest_low';
     else if(/inclin/.test(n)&&/lagartija/.test(n))k='bp_chest_low';
     else if(/inclin/.test(n)||/bajo.*alto|poleas bajas/.test(n))k='bp_chest_up';
     else if(/alto.*bajo|poleas altas/.test(n))k='bp_chest_low';
    }
   }
   if(e.m==='Core'&&/oblic|lateral|torsion/.test(n)&&/crunch|abdominal/.test(n))k='bp_obliques';
   if(!k){
    k={Pecho:'bp_chest_mid',Espalda:'bp_upper_back',Hombros:'bp_delt_front',Piernas:'bp_quads',Glúteos:'bp_glutes',Brazos:'bp_biceps',Core:'bp_abs',Calistenia:'bp_deep'}[e.m]||'bp_full';
   }
   out=[k];
   if(e.m==='Pecho'&&!chest.includes(k)){
    const baseName=b||n;
    const ck=/declin/.test(baseName)?(/lagartija/.test(baseName)?'bp_chest_up':'bp_chest_low'):/inclin/.test(baseName)?(/lagartija/.test(baseName)?'bp_chest_low':'bp_chest_up'):'bp_chest_mid';
    out.unshift(ck);
   }
  }
 }
 cache.set(e,out);return out;
}
function matches(e,k){
 const t=tags(e);
 if(k==='full'||k==='bp_full')return t.some(x=>upper.includes(x)||lower.includes(x)||core.includes(x));
 const p=partsOf(k);
 return t.some(x=>p.includes(x));
}
function targets(focus){
 const lists=(focus||[]).map(f=>partsOf(f).filter(x=>x!=='full')).filter(x=>x.length);
 // Alterna entre las selecciones para que cada una reciba espacio.
 const out=[];
 for(let i=0;lists.some(l=>i<l.length);i++)for(const l of lists)if(l[i]&&!out.includes(l[i]))out.push(l[i]);
 return out;
}
function html(selected,extra=true){
 selected=selected||[];
 const same=a=>a.length===selected.length&&a.every(x=>selected.includes(x));
 const chip=(k,l)=>'<button type="button" class="chip '+(selected.includes(k)?'on':'')+'" data-focus="'+esc(k)+'" aria-pressed="'+selected.includes(k)+'">'+esc(l)+'</button>';
 let h='<div class="bp-picker"><div class="small muted" style="margin:6px 0">Combinaciones rápidas</div><div class="chips qr-chips">'+
 Object.entries(presets).map(([k,p])=>'<button type="button" class="chip bp-preset '+(same(p.focus)?'on':'')+'" data-bp-preset="'+k+'">'+esc(p.label)+'</button>').join('')+
 '</div><div class="bp-selected"><span class="small"><b>'+selected.length+' seleccionada'+(selected.length===1?'':'s')+'</b>'+(selected.length?': '+esc(selected.map(k=>String(label(k)).replace(/^[^A-Za-zÁÉÍÓÚáéíóú]+/,'')).join(', ')):'')+'</span>'+
 (selected.length?'<button type="button" class="chip" data-bp-clear="1">Limpiar</button>':'')+'</div>';
 h+='<div class="bp-general" style="margin-top:10px"><div class="small muted" style="margin-bottom:6px">Zonas generales</div><div class="chips qr-chips">'+legacy.filter(([k])=>k!=='full').map(([k,l])=>chip(k,l)).join('')+'</div></div>';
 for(const [title,list] of groups){
  const visible=list.filter(([k])=>extra||!['caminar','airelibre'].includes(k));
  const count=visible.filter(([k])=>selected.includes(k)).length;
  h+='<details class="bp-group" data-bp-group="'+esc(title)+'" '+((title==='Agrupaciones'||title==='Tren superior'||count)?'open':'')+'><summary>'+esc(title)+(count?' <span class="muted">('+count+')</span>':'')+'</summary><div class="chips qr-chips">'+visible.map(([k,l])=>chip(k,l)).join('')+'</div></details>';
 }
 const old=selected.filter(k=>k==='full');
 if(old.length)h+='<div class="chips qr-chips" style="margin-top:8px">'+old.map(k=>chip(k,legacyLabels[k])).join('')+'</div>';
 return h+'</div>';
}
function bind(root,cfg,redraw){
 const picker=root&&root.querySelector('.bp-picker');
 if(!picker)return;
 const apply=f=>{
  const opened=[...picker.querySelectorAll('details')].map(d=>[d.dataset.bpGroup,d.open]);
  cfg.focus=[...new Set(f)];
  const sc=picker.closest('.sheet,.body');
  const top=sc?sc.scrollTop:0;
  redraw();
  const next=root.querySelector('.bp-picker');
  if(next)next.querySelectorAll('details').forEach(d=>{const x=opened.find(o=>o[0]===d.dataset.bpGroup);if(x)d.open=x[1];});
  if(sc)sc.scrollTop=top;
 };
 picker.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>{
  const f=b.dataset.focus,cur=cfg.focus||[];
  apply(cur.includes(f)?cur.filter(x=>x!==f):[...cur,f]);
 });
 picker.querySelectorAll('[data-bp-preset]').forEach(b=>b.onclick=()=>apply(presets[b.dataset.bpPreset].focus.slice()));
 const clear=picker.querySelector('[data-bp-clear]');
 if(clear)clear.onclick=()=>apply([]);
}
function filterOptions(){
 return '<optgroup label="Zonas generales">'+legacy.map(([k,l])=>'<option value="'+k+'">'+esc(l)+'</option>').join('')+'</optgroup>'+
 groups.map(([t,a])=>'<optgroup label="'+esc(t)+'">'+a.map(([k,l])=>'<option value="'+k+'">'+esc(l)+'</option>').join('')+'</optgroup>').join('');
}
const general=['pecho','espalda','piernas','brazos','hombro','abdomen','full'];
function active(cfg){return !!cfg&&Array.isArray(cfg.focus)&&cfg.focus.some(k=>isDetail(k)||(general.includes(k)&&cfg.goal!=='movilidad'));}
window.FitIAParts={groups,labels,label,isDetail,expand,partsOf,tags,matches,targets,html,bind,filterOptions,presets,active,legacy};
})();
