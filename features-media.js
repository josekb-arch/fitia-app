/* FitIA v1.9.9 · Imágenes de ejercicios y sincronización de pasos */
(function () {
'use strict';

/* ---------- imágenes ---------- */
const map = window.FITIA_IMAGE_MAP || { ids: [], original: {}, base: {}, exact: {}, rules: [] };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
const cache = new Map();
let rules = null;

function imageId(name) {
  const e0 = name && typeof name === 'object' ? name : exByName(name);
  return resolveImage(name) || backupImage(e0, e0 ? e0.n : String(name || ''));
}
function resolveImage(name) {
  const e = name && typeof name === 'object' ? name : exByName(name);
  if (e && e.img) return e.img;
  const n = e ? e.n : String(name || '');
  let i;
  if (e && e.xl) {
    if (own(map.base, e.base)) i = map.base[e.base];
    if (own(map.exact, n)) i = map.exact[n];
  } else {
    if (own(map.original, n)) i = map.original[n];
    else if (own(map.exact, n)) i = map.exact[n];
    else if (!e && own(map.base, n)) i = map.base[n];
  }
  if (i != null) return map.ids[i];
  if (e) {
    // Las marchas adicionales en caminadora comparten la misma imagen.
    if (e.t === 'caminar' && /caminadora/i.test(n) && map.ids.includes('w1615')) return 'w1615';
    return '';
  }
  // Rutina guardada antes de que cargue la biblioteca ampliada.
  const key = norm(n);
  if (cache.has(key)) return cache.get(key);
  if (!rules) rules = (map.rules || []).map(([p, a, vs]) => [new RegExp(p), a, vs.map(([b, c]) => [new RegExp(b), c])]);
  const clean = n.replace(/\s*\([^)]*\)\s*$/, '').trim();
  let found = '';
  if (own(map.base, clean)) found = map.ids[map.base[clean]];
  else {
    const q = norm(clean);
    for (const [p, a, vs] of rules) {
      if (!p.test(q)) continue;
      found = a;
      for (const [b, c] of vs) if (b.test(q)) found = c;
      break;
    }
    if (!map.ids.includes(found)) found = '';
  }
  cache.set(key, found);
  return found;
}


/* ---------- composición única por ejercicio ---------- */
const EQ_INFO = {
 mancuernas:['Mancuernas','M7 7v10M17 7v10M4 9v6M20 9v6M7 12h10'],
 barra:['Barra','M2 12h20M5 6v12M8 8v8M19 6v12M16 8v8'],
 kettlebell:['Kettlebell','M9 10V7a3 3 0 0 1 6 0v3M8 11a6 6 0 1 0 8 0H8z'],
 banda:['Banda','M4 8c4-7 5 15 9 7s5-9 7-3M4 13c4-7 5 15 9 7s5-9 7-3'],
 banca:['Banco','M3 10h18v4H3zM6 14v6M18 14v6M6 10V6'],
 maquina:['Máquina','M5 3h14v18H5zM8 8h8M8 12h8M8 16h8M12 3v18'],
 polea:['Polea','M5 21V3h13M12 3v3M12 6a3 3 0 1 0 .1 0M12 12v6M8 18h8'],
 trx:['TRX','M12 3L6 15M12 3l6 12M6 15a3 3 0 1 0 .1 0M18 15a3 3 0 1 0 .1 0'],
 balon:['Balón','M12 3a9 9 0 1 0 .1 0M4 8c5 2 11 2 16 0M4 16c5-2 11-2 16 0'],
 disco:['Disco','M12 3a9 9 0 1 0 .1 0M12 10a2 2 0 1 0 .1 0'],
 step:['Step','M3 15l4-6h14v11H3zM7 9v11M3 15h4'],
 dominadas:['Dominadas','M3 5h18M5 3v18M19 3v18'],
 rodillo:['Rodillo','M9 4h6v16H9zM2 12h7M15 12h7'],
 foam:['Foam roller','M6 7h12a3 5 0 0 1 0 10H6a3 5 0 0 1 0-10M18 7a3 5 0 0 0 0 10'],
 costal:['Costal','M12 2v4M8 6h8v15H8zM8 10h8M8 17h8'],
 guantes:['Guantes','M7 15C3 12 4 4 10 3h4c5 0 6 4 5 8-1 3-3 4-3 4v5H8v-5zM8 11h7'],
 manoplas:['Manoplas','M7 3c-5 0-5 18 0 18h2c5 0 5-18-2-18H7zM15 3c-4 0-4 18 0 18h2c5 0 5-18-2-18h-2z'],
 cuerda:['Cuerda','M5 20V15C5 1 19 1 19 15v5M3 16h4v5H3zM17 16h4v5h-4z'],
 caminadora:['Caminadora','M3 19h17M18 19l2-14h-6M5 15l4-3 3 2'],
 bici:['Bicicleta','M5 12a4 4 0 1 0 .1 0M19 12a4 4 0 1 0 .1 0M5 16l4-9 5 9H5M9 7h7l3 9M7 6h4'],
 eliptica:['Elíptica','M4 20h16M7 20l3-13M16 20l-3-13M8 4l2 3 5-3M6 15h13'],
 remo:['Máquina de remo','M2 18h20M5 18l3-8a4 4 0 1 0 3 8M10 14h8M14 11v4'],
 escaladora:['Escaladora','M3 20h5v-5h5v-5h5V5h3M3 21h18'],
 alberca:['Agua','M2 10c3-3 5 3 8 0s5 3 8 0 3 0 4-1M2 17c3-3 5 3 8 0s5 3 8 0 3 0 4-1'],
 cuerpo:['Peso corporal','M12 3a2 2 0 1 0 .1 0M12 8v7M5 9l7 2 7-4M8 21l4-6 4 6']
};
const EQ_DETECT = [
 ['caminadora',/caminadora|cinta de correr/],['mancuernas',/mancuerna/],['kettlebell',/kettlebell|pesa rusa/],
 ['trx',/\btrx\b|suspension|anillas/],['banda',/\bbandas?\b|liga/],['polea',/polea|cable/],
 ['costal',/costal|saco de boxeo/],['manoplas',/manopla/],['guantes',/guante/],
 ['foam',/foam|rodillo de espuma/],['rodillo',/rueda abdominal|rodillo de abdomen/],
 ['balon',/balon|fitball/],['disco',/\bdisco\b|placa/],['cuerda',/cuerda|comba/],
 ['bici',/bicicleta|ciclismo|spinning|\bbici\b/],['eliptica',/eliptica/],
 ['escaladora',/escaladora/],['maquina',/maquina|smith|multipower|prensa/],
 ['dominadas',/dominadas|colgad/],['barra',/\bbarra\b|landmine/],
 ['step',/\bstep\b|cajon/],['banca',/banco|banca/],['alberca',/alberca|natacion|nadar|aqua/]
];
const MUSCLES_SVG = {
 'Pecho':[[12,15,7.5,6],[20.5,15,7.5,6]],
 'Espalda':[[12,15,16,16]],
 'Hombros':[[9,14,5.5,6],[25.5,14,5.5,6]],
 'Piernas':[[12,39,7,16],[21,39,7,16]],
 'Glúteos':[[13,33,14,7]],
 'Brazos':[[6,21,6,12],[28,21,6,12]],
 'Core':[[15,22,10,12]],
 'Boxeo':[[6,14,8,18],[26,14,8,18],[15,22,10,12]],
 'Cardio':[[12,35,7,27],[21,35,7,27],[15,17,10,9]],
 'Calistenia':[[11,15,18,20],[6,20,6,12],[28,20,6,12]],
 'Movilidad':[[5,14,30,48]],
 'Aire libre y deportes':[[5,14,30,48]]
};
let clipSeq=0;
const bodyCache=new Map();
function bodySVG(m){
 if(bodyCache.has(m))return bodyCache.get(m);
 const zones=MUSCLES_SVG[m]||MUSCLES_SVG['Calistenia'];
 // La silueta se dibuja por partes, sin identificadores que puedan repetirse.
 const part=(muscle,shape)=>'<g fill="'+(muscle===m?'#ffb020':'#e8eeeb')+'">'+shape+'</g>';
 const pair=(muscle)=>m===muscle||(['Calistenia'].includes(m)&&['Pecho','Brazos','Hombros','Core'].includes(muscle))||(m==='Boxeo'&&['Brazos','Hombros','Core'].includes(muscle))||(m==='Cardio'&&muscle==='Piernas')||['Movilidad','Aire libre y deportes'].includes(m);
 const f=muscle=>pair(muscle)?'#ffb020':'#e8eeeb';
 const upper=m==='Espalda'?'#ffb020':f('Pecho');
 const out='<svg class="fi-body" viewBox="0 0 40 72" aria-hidden="true">'+
 '<circle cx="20" cy="7" r="5" fill="#e8eeeb"/>'+
 '<path d="M10 14Q4 15 4 23L2 37l5 1 4-15zM30 14q6 1 6 9l2 14-5 1-4-15z" fill="'+f('Brazos')+'"/>'+
 '<path d="M10 14h6v7H9zM24 14h6l1 7h-7z" fill="'+f('Hombros')+'"/>'+
 '<path d="M15 13h10l1 9H14z" fill="'+upper+'"/>'+
 '<path d="M11 21h8v0h2h8l-2 13H13z" fill="'+f('Core')+'"/>'+
 '<path d="M13 35h14l-1 6h-5l-1-3-1 3h-5z" fill="'+f('Glúteos')+'"/>'+
 '<path d="M13 42h6l-1 28h-5zM21 42h6l0 28h-5z" fill="'+f('Piernas')+'"/>'+
 '</svg>';
 void zones;void part;void clipSeq;
 bodyCache.set(m,out);return out;
}
// Expandir la zona superior para que pecho y espalda se distingan claramente.
function muscleSVG(m){
 const base=bodySVG(m);
 if(m!=='Pecho'&&m!=='Espalda'&&m!=='Calistenia')return base;
 return base.replace('</svg>','<path d="M14 14h5.5v6H12zM20.5 14H26l2 6h-7.5z" fill="#ffb020"/>'+(m==='Espalda'?'<path d="M12 21h16l-3 9H15z" fill="#ffb020"/>':'')+'</svg>');
}

const FEATURES=[
 [/agarre prono|prono/,'Agarre prono'],[/agarre supino|supino/,'Agarre supino'],[/agarre neutro/,'Agarre neutro'],
 [/agarre cerrado|cerrad[oa]s|diamante/,'Agarre cerrado'],[/agarre (abierto|amplio|ancho)/,'Agarre amplio'],[/agarre invertido/,'Agarre invertido'],
 [/sumo/,'Postura sumo'],[/pies (juntos|cerrados)/,'Pies juntos'],[/pies (separados|abiertos)|postura amplia/,'Postura amplia'],
 [/a una mano|a un brazo|un brazo|una mano/,'Un brazo'],[/a una pierna|una pierna|unilateral/,'Una pierna'],
 [/altern/,'Alterno'],[/descanso.pausa/,'Descanso-pausa'],[/pausa|isometric|sostenid/,'Pausa'],
 [/4 segundos/,'Bajada 4 s'],[/3 segundos/,'Bajada 3 s'],[/lent[oa]/,'Ritmo lento'],[/explosi|plio/,'Explosivo'],
 [/inclin/,'Inclinado'],[/declin/,'Declinado'],[/sentad[oa]s?\b.*sentad[oa]s?\b|(en posicion |con posicion )?sentad[oa]s?\b/,'Sentado'],
 [/tumbad|acostad|boca arriba|boca abajo/,'Acostado'],[/\bde pie\b/,'De pie'],[/rodillas apoyadas|de rodillas|arrodill/,'De rodillas']
];
function shortText(s,max){
 s=String(s||'').trim();
 if(s.length<=max)return s;
 const cut=s.slice(0,max-1);const sp=cut.lastIndexOf(' ');
 return (sp>max*.55?cut.slice(0,sp):cut).replace(/[\s,;:(-]+$/,'')+'…';
}
const serial=new Map();let serialCount=0;
function serialOf(e,n){
 const canonical=e||exByName(n);
 if(serialCount>EXERCISES.length){serial.clear();serialCount=0;}
 while(serialCount<EXERCISES.length){
   const x=EXERCISES[serialCount++];
   if(x&&!serial.has(x.n))serial.set(x.n,serial.size+1);
 }
 if(canonical&&serial.has(canonical.n))return String(serial.get(canonical.n));
 let h=2166136261;for(let i=0;i<n.length;i++){h^=n.charCodeAt(i);h=Math.imul(h,16777619);}
 return 'P'+(h>>>0).toString(36).toUpperCase();
}
function overlay(e,label,size){
 const q=norm(label), eqText=norm(e&&e.e||'');
 let key='';
 if(e&&Array.isArray(e.eq)&&e.eq.length){
   const detected=EQ_DETECT.find(([k,re])=>e.eq.includes(k)&&re.test(q));
   key=detected?detected[0]:e.eq[0];
 }else{
   const d=EQ_DETECT.find(([,re])=>re.test(eqText))||EQ_DETECT.find(([,re])=>re.test(q));
   key=d?d[0]:'cuerpo';
 }
 if(!EQ_INFO[key])key='cuerpo';
 const equip=EQ_INFO[key];
 const muscle=e&&e.m||(/camin|marcha|correr|carrera/.test(q)?'Cardio':/jab|boxeo|costal/.test(q)?'Boxeo':'Calistenia');
 const muscleLabel=e&&window.FitIAParts&&e.bp?FitIAParts.tags(e).map(FitIAParts.label).join(', '):(e&&window.FitIAParts&&FitIAParts.isDetail(FitIAParts.tags(e)[0])&&FitIAParts.tags(e)[0]!=='bp_mobility'?FitIAParts.label(FitIAParts.tags(e)[0]):muscle);
 let level=e&&e.lvl;
 if(!level)level=/pistol|muscle.up|plancha frontal|avanzad/.test(q)?'avanzado':'principiante';
 const levelName={principiante:'Principiante',intermedio:'Intermedio',avanzado:'Avanzado'}[norm(level)]||String(level);
 const levelKey=['principiante','intermedio','avanzado'].includes(norm(level))?norm(level):'principiante';

 let rest=label;
 if(e&&e.base&&norm(label).startsWith(norm(e.base)))rest=label.slice(e.base.length);
 rest=rest.replace(/[()]/g,' ').replace(/\s+/g,' ').trim().replace(/^(con|en|de|y|,)\s+/i,'').trim();
 const features=[];
 for(const [re,t] of FEATURES){
   if(re.test(q)&&!features.includes(t))features.push(t);
   if(t==='Descanso-pausa'&&features.includes(t))break;
 }
 // Conservar la descripción original de la variante; combina también los rasgos reconocidos.
 const featureList=[];
 for(const [re,t] of FEATURES){
  if(!re.test(q)||featureList.includes(t))continue;
  if(t==='Pausa'&&featureList.includes('Descanso-pausa'))continue;
  if(t==='Sentado'&&!/\bsentad[oa]s\b/.test(q))continue;
  if(t==='Inclinado'&&/declin/.test(q)&&!/\binclin/.test(q))continue;
  featureList.push(t);
 }
 let variant=rest&&e&&e.base?rest:(featureList.length?featureList.slice(0,3).join(' · '):label);
 if(!variant)variant=label;
 variant=variant.charAt(0).toUpperCase()+variant.slice(1);
 const code=serialOf(e,label);
 const description=equip[0]+' · '+variant+' · '+levelName+' · '+muscleLabel;
 const max=size==='sm'?48:150;
 return '<span class="fi-overlay fi-level-'+levelKey+'" data-fi-code="'+esc(code)+'">'+
 '<span class="fi-eq"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+equip[1]+'"/></svg><span class="fi-eq-name">'+esc(equip[0])+'</span></span>'+
 '<span class="fi-muscle">'+muscleSVG(muscle)+'<span class="fi-muscle-name">'+esc(muscleLabel)+'</span></span>'+
 '<span class="fi-variant">'+esc(shortText(variant,max))+'</span>'+
 '<span class="fi-meta"><span class="fi-level">'+esc(levelName)+'</span><span class="fi-number">#'+esc(code)+'</span></span>'+
 '<span class="fi-sr">'+esc(description)+'</span></span>';
}
function backupImage(e,label){
 const q=norm(label),m=e&&e.m||'';
 if(!rules)rules=(map.rules||[]).map(([p,a,vs])=>[new RegExp(p),a,vs.map(([b,c])=>[new RegExp(b),c])]);
 for(const [p,a,vs] of rules){
  if(!p.test(q))continue;
  let found=a;for(const [b,c] of vs)if(b.test(q))found=c;
  if(map.ids.includes(found))return found;
  break;
 }
 const byMuscle={'Pecho':'w1551','Espalda':'w1198','Hombros':'w348','Piernas':'t-squat','Glúteos':'w265','Brazos':'w92','Core':'t-plank','Boxeo':'c-shadow','Cardio':'c-run','Calistenia':'w1551','Movilidad':'t-dog','Aire libre y deportes':'c-walk'};
 const candidates=[
  /caminadora/.test(q)?'t-treadmill':'',
  /camin|marcha|paseo/.test(q)?'c-walk':'',
  /salto/.test(q)?'c-jump':'',
  e&&(e.t==='estiramiento'||e.t==='movilidad')?'t-dog':'',
  byMuscle[m], 't-plank','w1551',...map.ids
 ];
 return candidates.find(x=>x&&map.ids.includes(x))||'c-walk';
}
function html(name, size = 'sm') {
  const e = name && typeof name === 'object' ? name : exByName(name);
  const id = imageId(e || name);
  const label = e ? e.n : String(name || '');
  const alt = size === 'sm' ? '' : 'Imagen de referencia: ' + label;
  return '<span class="fi-img fi-' + size + '" data-fi="' + esc(id) + '"><img src="./img/ejercicios/' + encodeURIComponent(id) + '.webp" alt="' + esc(alt) + '" loading="lazy" decoding="async">' + overlay(e,label,size) + '</span>';
}
document.addEventListener('error', ev => {
  const img = ev.target;
  if (img && img.tagName === 'IMG' && img.parentElement && img.parentElement.classList.contains('fi-img')) {
    const backup = map.ids.includes('t-plank') ? 't-plank' : map.ids[0];
    const url = './img/ejercicios/' + encodeURIComponent(backup) + '.webp';
    if (!img.dataset.fiRetry && backup) {
      img.dataset.fiRetry='1';
      img.src=url;
    }
  }
}, true);
window.FitIAImages = { html, id: imageId };

const previousDetail = exDetailSheet;
exDetailSheet = function (name) {
  const before = new Set(document.querySelectorAll('#sheetRoot .sheet'));
  const out = previousDetail.apply(this, arguments);
  const added = [...document.querySelectorAll('#sheetRoot .sheet')].filter(x => !before.has(x));
  const sh = added[added.length - 1];
  if (sh) {
    const body = sh.querySelector('.body') || sh;
    body.insertAdjacentHTML('afterbegin', '<figure class="fi-detail">' + html(name, 'lg') +
      '<figcaption class="small muted">Imagen de referencia del movimiento con los datos de esta variante.</figcaption>' + '</figure>');
  }
  return out;
};

/* ---------- importar pasos ---------- */
const BASE = 'https://josekb-arch.github.io/fitia-app/';
function parseSteps(raw) {
  let v = String(raw ?? '').trim();
  if (/^\d{1,3}([,\s\u00a0\u202f])\d{3}$/.test(v) || /^\d{1,3}([,.\s\u00a0\u202f])\d{3}(?:\1\d{3})$/.test(v)) {
    v = v.replace(/[,.\s\u00a0\u202f]/g, '');
  } else if (/^\d+[.,]\d{1,2}$/.test(v)) {
    v = String(Math.round(Number(v.replace(',', '.'))));
  }
  if (!/^\d{1,6}$/.test(v)) return null;
  const n = Number(v);
  return n >= 0 && n <= 200000 ? n : null;
}
function validDate(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const [y, m, day] = d.split('-').map(Number);
  const dt = new Date(y, m - 1, day, 12);
  return y >= 2000 && dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === day && d <= dkey();
}
function importSteps(raw, date) {
  const d = date == null || date === '' ? dkey() : String(date).trim();
  const n = parseSteps(raw);
  if (n == null) return { ok:false, message:'No se guardaron los pasos: escribe un número entre 0 y 200,000.' };
  if (!validDate(d)) return { ok:false, message:'No se guardaron los pasos: la fecha debe ser válida (AAAA-MM-DD) y no puede ser futura.' };
  if (!S.steps || typeof S.steps !== 'object') S.steps = {};
  pendingMotion = 0;
  const same = own(S.steps, d) && Number(S.steps[d]) === n;
  S.steps[d] = n; // Reemplaza el total del día; nunca lo suma otra vez.
  S.stepImports = S.stepImports || {};
  S.stepImports[d] = { steps:n, at:Date.now() };
  save(); render();
  return { ok:true, steps:n, date:d, message:(same ? '👟 Ya estaban guardados ' : '👟 Guardados ') + n.toLocaleString('es-MX') + ' pasos para el ' + d + '.' };
}

function showImport(result) {
  toast(result.message);
  if (result.ok) showProgress(result);
  else openSheet('👟 No se pudieron importar los pasos', '<p class="note warn">' + esc(result.message) + '</p><button class="btn block" id="fiBad">Ver cómo sincronizar</button>', {});
  const bad = document.getElementById('fiBad'); if (bad) bad.onclick = syncSheet;
}
function showProgress(result) {
  const goal = num(S.stepGoal, 8000), n = num(S.steps[result.date]);
  const pct = Math.round(n / goal * 100);
  const sh = openSheet('👟 Pasos sincronizados', '<div class="card" style="text-align:center"><div class="small muted">' + esc(result.date === dkey() ? 'Hoy' : result.date) + '</div><div id="fiImported" style="font-size:42px;font-weight:900;color:var(--acc)">' + n.toLocaleString('es-MX') + '</div><div class="small muted">de ' + goal.toLocaleString('es-MX') + ' pasos (' + pct + '%)</div><div class="bar" style="margin:12px 0"><i style="width:' + clamp(pct,0,100) + '%;background:var(--acc)"></i></div><p class="small muted">Este número reemplaza el total de ese día. Si vuelves a importar los mismos pasos, no se duplican.</p></div><button class="btn primary block" id="fiDone" style="margin-top:12px">Listo</button>');
  sh.el.querySelector('#fiDone').onclick = sh.close;
}

const initial = new URLSearchParams(location.search);
let initialImport = null;
if (initial.has('pasos')) {
  initialImport = { pasos:initial.get('pasos'), fecha:initial.has('fecha') ? initial.get('fecha') : null };
}
async function processInitial() {
  if (!initialImport) return;
  const x = initialImport; initialImport = null;
  // Espera a que termine la recuperación inicial de datos si el almacenamiento estaba vacío.
  for (let i = 0; i < 30; i++) {
    if (typeof mirrorReady === 'undefined' || mirrorReady) break;
    await new Promise(r => setTimeout(r, 100));
  }
  const result = importSteps(x.pasos, x.fecha === '' ? null : x.fecha);
  try {
    const u = new URL(location.href);
    u.searchParams.delete('pasos'); u.searchParams.delete('fecha');
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  } catch (_) {}
  if (S.onboarded) showImport(result); else toast(result.message);
}

/* ---------- contador por movimiento ---------- */
let motionOn = false, lastStep = 0, smooth = 0, armed = true, sessionSteps = 0, pendingMotion = 0, motionSheet = null, wakeLock = null;
function flushMotion() {
  if (!pendingMotion) return;
  pendingMotion = 0;
  save(); render();
}
function onMotion(ev) {
  if (!motionOn || document.visibilityState === 'hidden') return;
  const a = ev.acceleration;
  const g = ev.accelerationIncludingGravity;
  let v;
  if (a && a.x != null && a.y != null && a.z != null) v = Math.hypot(a.x, a.y, a.z);
  else if (g && g.x != null && g.y != null && g.z != null) v = Math.abs(Math.hypot(g.x, g.y, g.z) - 9.81);
  else return;
  smooth = smooth * .55 + v * .45;
  const now = Date.now();
  if (smooth < 1.7) armed = true;
  if (armed && smooth >= 2.4 && now - lastStep >= 280) {
    armed = false; lastStep = now;
    const d = dkey();
    S.steps = S.steps || {};
    S.steps[d] = num(S.steps[d]) + 1;
    sessionSteps++; pendingMotion++;
    if (pendingMotion >= 10) { pendingMotion = 0; save(); }
    updateMotionUI();
  }
}
function updateMotionUI() {
  if (!motionSheet || !motionSheet.isConnected) return;
  const set = (id, text) => { const el = motionSheet.querySelector('#' + id); if (el) el.textContent = text; };
  set('fiMotionState', motionOn ? 'Contando mientras FitIA está abierta' : 'Contador detenido');
  set('fiMotionToday', num((S.steps || {})[dkey()]).toLocaleString('es-MX'));
  set('fiMotionSession', sessionSteps.toLocaleString('es-MX'));
  const b = motionSheet.querySelector('#fiMotion');
  if (b) b.textContent = motionOn ? '⏹ Detener contador' : '▶️ Iniciar contador';
}
async function keepAwake() {
  try {
    if (motionOn && navigator.wakeLock && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen');
  } catch (_) {}
}
function motionStatus(text) {
  const el = motionSheet && motionSheet.querySelector('#fiMotionMsg');
  if (el) el.textContent = text;
}
async function startMotion() {
  if (motionOn) return;
  if (!('DeviceMotionEvent' in window)) { motionStatus('Este dispositivo o navegador no ofrece sensor de movimiento.'); return; }
  try {
    // En iPhone, el permiso se solicita directamente al tocar el botón.
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      const p = await DeviceMotionEvent.requestPermission();
      if (p !== 'granted') { motionStatus('No se concedió el permiso de movimiento. Puedes volver a intentarlo o importar tus pasos.'); return; }
    }
    motionOn = true; sessionSteps = 0; smooth = 0; armed = true; lastStep = 0;
    window.addEventListener('devicemotion', onMotion);
    motionStatus('Lleva el teléfono contigo y mantén FitIA visible.');
    updateMotionUI();
    keepAwake();
  } catch (_) {
    motionStatus('No se pudo activar el sensor. Revisa el permiso de movimiento del navegador.');
  }
}
function stopMotion() {
  if (!motionOn) return;
  motionOn = false;
  window.removeEventListener('devicemotion', onMotion);
  flushMotion(); save();
  try { if (wakeLock) wakeLock.release(); } catch (_) {}
  wakeLock = null;
  motionStatus('Los pasos contados quedaron guardados.');
  updateMotionUI();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { if (pendingMotion) { pendingMotion = 0; save(); } }
  else if (motionOn) { smooth = 0; armed = true; keepAwake(); }
});
window.addEventListener('pagehide', () => { if (pendingMotion) { pendingMotion = 0; save(); } });

/* ---------- instrucciones ---------- */
function syncSheet() {
  const d = dkey(), cur = num((S.steps || {})[d]), goal = num(S.stepGoal, 8000);
  const code = s => '<code class="fi-code">' + esc(s) + '</code>';
  const sh = openSheet('🍎 Sincronizar pasos con Apple Salud', '<div id="fiSync">' +
    '<div class="card" style="text-align:center"><b style="font-size:30px;color:var(--acc)">' + cur.toLocaleString('es-MX') + '</b><div class="small muted">pasos hoy · meta ' + goal.toLocaleString('es-MX') + '</div><div class="bar" style="margin-top:8px"><i style="width:' + clamp(Math.round(cur / goal * 100),0,100) + '%;background:var(--acc)"></i></div></div>' +
    '<p class="small muted">Safari no puede leer Apple Salud directamente. Un atajo del iPhone puede leer tus pasos y enviárselos a FitIA. Los nombres de algunas opciones pueden variar un poco según tu versión de iOS.</p>' +
    '<div class="card"><h3>1. Crea el atajo (solo una vez)</h3><ol class="fi-list">' +
    '<li>Abre la app <b>Atajos</b> del iPhone, entra en <b>Atajos</b> y toca <b>+</b>. Ponle el nombre <b>Pasos a FitIA</b>.</li>' +
    '<li>Toca <b>Agregar acción</b>, busca <b>Buscar muestras de salud</b> y agrégala. Configura los filtros: <b>Tipo</b> es <b>Pasos</b> y <b>Fecha de inicio</b> es <b>hoy</b>. Si aparece <b>Limitar</b>, déjalo desactivado para incluir todas las muestras del día.</li>' +
    '<li>Agrega la acción <b>Calcular estadísticas</b>. Elige <b>Suma</b> y comprueba que use las muestras de salud de la acción anterior.</li>' +
    '<li>Agrega <b>Fecha actual</b> y después <b>Formatear fecha</b>. En Formatear fecha, usa la fecha actual, elige formato <b>Personalizado</b> y escribe ' + code('yyyy-MM-dd') + '.</li>' +
    '<li>Agrega la acción <b>Texto</b> y escribe ' + code(BASE + '?pasos=') + ' <br>Justo después del signo =, inserta la variable <b>Estadísticas</b> (la suma). A continuación escribe ' + code('&fecha=') + ' e inserta la variable <b>Fecha formateada</b>. Debe quedar así, sin espacios ni corchetes:' + code(BASE + '?pasos=[Suma]&fecha=[Fecha formateada]') + '</li>' +
    '<li>Agrega la acción <b>Abrir URL</b> y selecciona como URL el <b>Texto</b> anterior.</li>' +
    '<li>Toca <b>▶</b> para probarlo. Permite el acceso a Salud cuando el iPhone lo pida. FitIA se abrirá y guardará los pasos.</li>' +
    '</ol><button class="btn block" id="fiCopy">📋 Copiar inicio del enlace</button><p class="small muted" style="margin-top:8px">Cada sincronización reemplaza el total de esa fecha con el total del día. Puedes ejecutar el atajo varias veces sin duplicar pasos.</p></div>' +
    '<div class="card" style="margin-top:10px"><h3>2. Haz que se ejecute todos los días</h3><ol class="fi-list">' +
    '<li>En <b>Atajos</b>, abre la pestaña <b>Automatización</b> y toca <b>+</b> o <b>Nueva automatización</b>. Si te pide el tipo, elige <b>Crear automatización personal</b>.</li>' +
    '<li>Elige <b>Hora del día</b>, pon las <b>9:00 p. m. (21:00)</b> y marca <b>Diariamente</b>.</li>' +
    '<li>Selecciona <b>Ejecutar inmediatamente</b> (o desactiva <b>Preguntar antes de ejecutar</b>) y continúa.</li>' +
    '<li>Elige el atajo <b>Pasos a FitIA</b> que acabas de crear y guarda la automatización.</li>' +
    '</ol><p class="small muted">La primera vez puede pedirte permisos. Si el iPhone está bloqueado, es posible que tengas que desbloquearlo para que se abran Salud o FitIA.</p></div>' +
    '<div class="card" style="margin-top:10px"><h3>Si usas FitIA desde la pantalla de inicio</h3><p class="small muted">En iPhone, la app agregada a la pantalla de inicio puede guardar sus datos por separado de Safari. Si el atajo abre FitIA y los pasos no aparecen en tu app instalada, usa la misma versión siempre. También puedes copiar el enlace que abrió el atajo, o escribir aquí los pasos de la app Salud.</p>' +
    '<label class="f">Enlace copiado o número de pasos</label><input class="inp" id="fiManual" inputmode="text" placeholder="8532 o enlace de FitIA" autocomplete="off">' +
    '<label class="f">Fecha (si escribes solo un número)</label><input class="inp" id="fiDate" type="date" value="' + d + '" max="' + d + '">' +
    '<button class="btn primary block" id="fiSave" style="margin-top:10px">Guardar pasos</button><div class="small" id="fiMsg" role="status" style="margin-top:8px"></div></div>' +
    '<div class="card" style="margin-top:10px"><h3>📱 Contador con el sensor del teléfono</h3><p class="small muted">Es un conteo aproximado. Solo cuenta después de iniciarlo y mientras FitIA está visible; se pausa si bloqueas la pantalla o cambias de app.</p>' +
    '<div class="grid2" style="text-align:center;margin:10px 0"><div><b id="fiMotionSession" style="font-size:26px">' + sessionSteps + '</b><div class="small muted">En esta sesión</div></div><div><b id="fiMotionToday" style="font-size:26px">' + cur.toLocaleString('es-MX') + '</b><div class="small muted">Total de hoy</div></div></div>' +
    '<p class="small" id="fiMotionState">' + (motionOn ? 'Contando mientras FitIA está abierta' : 'Contador detenido') + '</p><button class="btn block" id="fiMotion">' + (motionOn ? '⏹ Detener contador' : '▶️ Iniciar contador') + '</button><p class="small muted" id="fiMotionMsg" role="status" style="margin-top:8px"></p></div></div>');
  const root = sh.el; motionSheet = root;
  root.querySelector('#fiMotion').onclick = () => { if (motionOn) stopMotion(); else startMotion(); };
  root.querySelector('#fiCopy').onclick = async () => {
    const text = BASE + '?pasos=';
    try { await navigator.clipboard.writeText(text); toast('Enlace copiado'); }
    catch (_) { window.prompt('Copia este enlace:', text); }
  };
  root.querySelector('#fiSave').onclick = () => {
    const raw = root.querySelector('#fiManual').value.trim();
    let result;
    if (/[?&]pasos=/.test(raw) || raw.startsWith('pasos=')) {
      try {
        const q = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : raw;
        const p = new URLSearchParams(q.split('#')[0]);
        result = importSteps(p.get('pasos'), p.get('fecha'));
      } catch (_) { result = { ok:false, message:'El enlace no es válido.' }; }
    } else result = importSteps(raw, root.querySelector('#fiDate').value || null);
    root.querySelector('#fiMsg').textContent = result.message;
    if (result.ok) { sh.close(); showImport(result); }
  };
  return sh;
}
window.FitIASteps = { open:syncSheet, importSteps, startMotion, stopMotion, active:() => motionOn };

/* ---------- créditos y accesos ---------- */
async function credits() {
  const sh = openSheet('Acerca de · Imágenes de ejercicios', '<p class="small muted">FitIA usa fotografías e ilustraciones de <a href="https://wger.de/" target="_blank" rel="noopener">wger</a> y <a href="https://commons.wikimedia.org/" target="_blank" rel="noopener">Wikimedia Commons</a>. Las imágenes se redujeron y convirtieron a WebP; cada variante conserva la licencia de su imagen original. Cada tarjeta añade sobre la imagen los datos de su variante.</p><div id="fiCredits" class="small">Cargando créditos…</div>');
  try {
    const r = await fetch('./img/ejercicios/credits.json');
    if (!r.ok) throw new Error('credits');
    const list = await r.json();
    sh.el.querySelector('#fiCredits').innerHTML = '<div class="list">' + list.map(c =>
      '<div class="item"><div class="grow"><b>' + esc(c.name) + '</b><span>' + esc(c.author) + ' · ' +
      (c.licenseUrl ? '<a href="' + esc(c.licenseUrl) + '" target="_blank" rel="noopener">' + esc(c.license) + '</a>' : esc(c.license)) +
      ' · <a href="' + esc(c.source) + '" target="_blank" rel="noopener">Fuente</a></span></div></div>').join('') + '</div>';
  } catch (_) {
    sh.el.querySelector('#fiCredits').textContent = 'No se pudieron cargar los créditos. Conéctate a internet e inténtalo de nuevo.';
  }
}
const previousSettings = openSettings;
openSettings = function () {
  const before = new Set(document.querySelectorAll('#sheetRoot .sheet'));
  const out = previousSettings.apply(this, arguments);
  const sh = [...document.querySelectorAll('#sheetRoot .sheet')].filter(x => !before.has(x)).pop();
  if (sh) {
    const body = sh.querySelector('.body') || sh;
    body.insertAdjacentHTML('beforeend', '<hr class="sep"><h3>👟 Pasos</h3><button class="btn block" id="fiSettingsSteps" style="margin-top:8px">🍎 Sincronizar pasos con Apple Salud</button><hr class="sep"><h3>Acerca de</h3><p class="small muted">Imágenes de ejercicios: wger y Wikimedia Commons, con licencias Creative Commons y de dominio público.</p><button class="btn block" id="fiSettingsCredits">Ver créditos de imágenes</button>');
    body.querySelector('#fiSettingsSteps').onclick = syncSheet;
    body.querySelector('#fiSettingsCredits').onclick = credits;
  }
  return out;
};
document.addEventListener('click', ev => {
  if (ev.target.closest('[data-fi-steps]')) syncSheet();
});

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', processInitial);
else processInitial();
})();
