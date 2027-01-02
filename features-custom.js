'use strict';
/* ===================== FitIA v1.9.4 · Retos personalizados y retos con IA ===================== */
const CC_EMOJIS = ['🎯','💪','🦵','🥊','🚶','🏃','👟','💧','😴','🥗','🧘','🔥','📖','⭐'];
const CC_ACTS = [
  ['lagartijas','Lagartijas','💪','reps',10],
  ['sentadillas','Sentadillas','🦵','reps',15],
  ['abdominales','Abdominales','🔥','reps',12],
  ['plancha','Plancha','🧘','min',0.5],
  ['caminar','Caminar','🚶','min',20],
  ['correr','Correr','🏃','min',10],
  ['pasos','Pasos','👟','pasos',6000],
  ['costal','Costal / rounds sin contacto','🥊','rounds',3],
  ['agua','Tomar agua','💧','vasos',8],
  ['refresco','Sin refresco','⭐','bool',1],
  ['dormir','Dormir 8 h','😴','bool',1],
  ['custom','Personalizado','🎯','reps',10]
];
const CC_UNITS = [['reps','reps'],['min','min'],['km','km'],['pasos','pasos'],['rounds','rounds'],['vasos','vasos'],['bool','sí/no (hábito)'],['custom','personalizada']];
const CC_AREAS = [
  ['box','🥊 Box'],['caminar','🚶 Caminar'],['cardio','❤️ Cardio'],['fuerza','💪 Fuerza'],
  ['abdominales','🔥 Abdominales'],['movilidad','🧘 Movilidad'],['pasos','👟 Pasos'],
  ['agua','💧 Agua'],['habitos','🥗 Comer mejor / hábitos']
];
if(window.FitIAParts){
 const bodyParts=FitIAParts.legacy.concat(...FitIAParts.groups.slice(0,4).map(([,a])=>a));
 const seenParts=new Set();
 bodyParts.forEach(([k,l])=>{
   if(seenParts.has(k))return;seenParts.add(k);
   CC_AREAS.push(['part:'+k,l]);
   CC_ACTS.push(['part:'+k,'Ejercicios de '+String(l).toLowerCase(),'💪','reps',12]);
 });
}
const ccBodyPart=k=>typeof k==='string'&&k.startsWith('part:')?k.slice(5):'';
const CC_MONTHS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
let ccMain = null;
let ccHistoryOpen = false;
let ccRecs = null;

function ccList() {
  return Array.isArray(S.customChallenges) ? S.customChallenges.filter(c => c && c.id && c.start) : [];
}
function ccGet(id) { return ccList().find(c => c.id === id); }
function ccValidDate(k) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(k || ''))) return false;
  const d = parseD(k);
  return !isNaN(d.getTime()) && dkey(d) === k;
}
function ccNextMonth() {
  const d = new Date(); return dkey(new Date(d.getFullYear(), d.getMonth() + 1, 1));
}
function ccMonthDays(start) {
  const d = parseD(start);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1;
}
function ccDuration(choice, start, custom) {
  return choice === 'month' ? ccMonthDays(start) : Number(choice === 'custom' ? custom : choice);
}
function ccDiff(a, b) {
  const x = parseD(a), y = parseD(b);
  return Math.round((Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()) - Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())) / 86400000);
}
function ccFmt(n) { return Number(n || 0).toLocaleString('es-MX', { maximumFractionDigits: 2 }); }
function ccUnit(t) { return t.unit === 'custom' ? (t.customUnit || 'veces') : t.unit; }
function ccTargetText(t, target = t.target) {
  return t.unit === 'bool' ? 'Sí / no' : ccFmt(target) + ' ' + ccUnit(t);
}
function ccUnsafe(text) {
  const s = norm(text);
  return /ayun|ayun[ao]|fasting|inanic|inanit|\bsin comer\b|\bno comer\b|dejar de comer|\bsin comida\b|\bno (desayunar|cenar|almorzar|beber|tomar agua|dormir|descansar)|\bsin (desayuno|desayunar|cena|cenar|almuerzo|agua|dormir|descansar|descanso)|\b(saltar|saltarme|saltarse|omitir|saltare)\b.{0,18}\b(desayuno|comidas?|cena|almuerzo)|skip.{0,12}(meal|food|breakfast|lunch|dinner)|dejar de (beber|tomar agua|dormir|descansar)|vomit|laxant|diuretic|quemador.{0,8}grasa|fat.?burn|dieta extrema|deficit extremo|cero (calorias|kcal)|\b(sin|0) (calorias|kcal)|solo.{0,10}(una comida|1 comida)|\bomad\b|sparring|contacto completo|\bpelear\b|hasta (el )?fallo|comer (menos|poco)|reducir (las )?(calorias|comida|agua)|bajar.{0,10}\d+.{0,4}(kg|kilos)|\b(calorias|kcal)\b/.test(s);
}
const CC_UNSAFE_MSG = 'Este reto no es adecuado para tu edad. Mejor elige ejercicio moderado, dormir bien, tomar agua o comer balanceado. FitIA no permite ayunos, restricciones de comida ni box con contacto.';

function ccRange(t) {
  const a = norm((t.activity || t.name || '') + ' ' + (t.label || ''));
  let u = t.unit;
  if (u === 'bool') return [1, 1];
  if (u === 'custom') {
    const cu = norm(t.customUnit).trim();
    if (/^(min|mins|minuto|minutos)$/.test(cu)) u = 'min';
    else if (/^(seg|segundos|s)$/.test(cu)) u = 'seg';
    else if (/^(h|hr|hrs|hora|horas)$/.test(cu)) u = 'h';
    else if (/^(l|litro|litros)$/.test(cu)) u = 'l';
    else if (/^(ml|mililitros)$/.test(cu)) u = 'ml';
    else if (/^(rep|reps|repeticion|repeticiones)$/.test(cu)) u = 'reps';
    else if (/^(km|kilometros)$/.test(cu)) u = 'km';
    else if (/^pasos$/.test(cu)) u = 'pasos';
    else if (/^(rounds|rondas|asaltos)$/.test(cu)) u = 'rounds';
    else if (/^vasos$/.test(cu)) u = 'vasos';
  }
  const caps = { reps:200, min:90, km:15, pasos:20000, rounds:12, vasos:12, custom:100, seg:1800, h:2, l:3, ml:3000 };
  let max = caps[u] || 100, min = (u === 'km' || u === 'min' || u === 'custom' || u === 'h' || u === 'l') ? 0.1 : 1;
  if (/plancha|plank/.test(a)) {
    if (u === 'min') max = 3;
    if (u === 'seg') max = 180;
    if (u === 'h') { min = .01; max = .05; }
  }
  if (/dormir|sueno/.test(a) && !/antes de dormir/.test(a)) {
    if (u === 'h') { min = 8; max = 10; }
    else if (u === 'min') { min = 480; max = 600; }
    else if (u === 'reps' || u === 'custom') { min = 8; max = 10; }
  }
  if (/correr|trotar|running/.test(a)) {
    if (u === 'km') max = 10;
    if (u === 'min') max = 60;
  }
  if (/camin/.test(a) && u === 'min') max = 120;
  if (/(^|\s)(agua|hidrat)/.test(a) && !/botella/.test(a)) {
    if (u === 'vasos') { min = 4; max = 12; }
    if (u === 'l') { min = 1; max = 3; }
    if (u === 'ml') { min = 1000; max = 3000; }
  }
  if (/sin agua|menos agua/.test(a)) max = Math.min(max, 1);
  return [min, max];
}
function ccCleanNum(v, t) {
  const u = t.unit === 'custom' ? norm(t.customUnit) : t.unit;
  if (['reps','pasos','rounds'].includes(u)) return Math.round(v);
  return Math.round(v * 100) / 100;
}
function ccSkipped(c) {
  const set = new Set(c.skipped || []);
  if (c.status === 'paused' && c.pauseSince) {
    const today = dkey();
    let d = c.pauseSince < c.start ? c.start : c.pauseSince;
    // Limita el cálculo; el tiempo en pausa también se guarda al reanudar.
    for (let n = 0; d < today && n < 3700; n++, d = addDays(d, 1)) set.add(d);
  }
  return set;
}
function ccDates(c) {
  const skip = ccSkipped(c), out = [];
  let d = c.start;
  for (let guard = 0; out.length < c.duration && guard < c.duration + skip.size + 2; guard++, d = addDays(d, 1)) {
    if (!skip.has(d)) out.push(d);
  }
  return out;
}
function ccRestRule(rest, i, date) {
  if (!rest || rest.mode === 'none') return false;
  if (rest.mode === 'every') return (i + 1) % Math.max(2, Number(rest.n) || 5) === 0;
  if (rest.mode === 'weekdays') return (rest.days || []).includes(parseD(date).getDay());
  return false;
}
function ccIsRest(c, i, date) {
  if (c.plan) return !!(c.plan[i] && c.plan[i].rest);
  return ccRestRule(c.rest, i, date);
}
function ccTargets(c, i) {
  if (c.plan) return (c.plan[i] && !c.plan[i].rest) ? c.plan[i].tasks.map(t => ({ ...t, goal:t.target })) : [];
  const step = c.mode === 'progressive' ? (c.every === 'week' ? Math.floor(i / 7) : i) : 0;
  let goal = c.unit === 'bool' ? 1 : Number(c.target) + (c.mode === 'progressive' ? Number(c.inc || 0) * step : 0);
  const [mn, mx] = ccRange(c);
  goal = ccCleanNum(clamp(goal, mn, mx), c);
  return [{ name:c.activity, unit:c.unit, customUnit:c.customUnit, target:goal, goal }];
}
function ccValues(c, date) {
  const v = c.logs && c.logs[date];
  if (v === undefined || v === null) return null;
  return Array.isArray(v) ? v : [v];
}
function ccDone(c, i, date) {
  if (ccIsRest(c, i, date)) return false;
  const v = ccValues(c, date), ts = ccTargets(c, i);
  return !!v && ts.length > 0 && ts.every((t, j) => Number(v[j]) >= t.goal);
}
function ccStats(c) {
  const dates = ccDates(c), today = dkey();
  let total = 0, done = 0, sum = 0, best = 0, run = 0;
  const states = dates.map((date, i) => {
    const rest = ccIsRest(c, i, date), ok = ccDone(c, i, date);
    if (!rest) {
      total++;
      if (ok) { done++; run++; best = Math.max(best, run); }
      else run = 0;
      const vals = ccValues(c, date);
      if (vals) sum += vals.reduce((a, b) => a + num(b), 0);
    }
    return { date, i, rest, ok };
  });
  let streak = 0;
  for (let i = states.length - 1; i >= 0; i--) {
    const s = states[i];
    if (s.date > today || s.rest) continue;
    if (c.status === 'finished' && c.endedAt && s.date > c.endedAt) continue;
    if (s.ok) streak++;
    else if (s.date === today || (c.status === 'paused' && s.date >= (c.pauseSince || today))) continue;
    else break;
  }
  const idx = dates.indexOf(today);
  return { dates, total, done, sum, best, streak, idx, pct:total ? Math.round(done / total * 100) : 0, end:dates[dates.length - 1] || c.start };
}
function ccBadge(kind) {
  if (!S.customChallengeBadges || typeof S.customChallengeBadges !== 'object') S.customChallengeBadges = {};
  S.customChallengeBadges[kind] = true;
}
function ccFinish(c, result) {
  if (c.status === 'paused') ccCommitPause(c);
  c.status = 'finished';
  c.result = result;
  c.endedAt = dkey();
  if (result === 'completed') ccBadge('completed');
}
function ccCelebrate(c) {
  if (c.celebrated) return;
  c.celebrated = true;
  save();
  const s = ccStats(c);
  showCelebration('🎉', '¡Reto propio completado!', c.name + ' · ' + s.done + '/' + s.total + ' días cumplidos. ¡Muy bien! 🏆');
}
function ccSync() {
  let changed = false;
  const today = dkey();
  ccList().forEach(c => {
    if (c.status !== 'active') return;
    const s = ccStats(c);
    if (today > s.end) {
      ccFinish(c, s.total > 0 && s.done === s.total ? 'completed' : 'expired');
      c.endedAt = s.end;
      changed = true;
    }
  });
  if (changed) save();
}
function ccCommitPause(c) {
  if (c.pauseSince) c.skipped = [...ccSkipped(c)];
  delete c.pauseSince;
}
function ccRefresh() {
  const scroll = ccMain && ccMain.el.isConnected && $('.body', ccMain.el) ? $('.body', ccMain.el).scrollTop : 0;
  if (ccMain && ccMain.el.isConnected) {
    ccMain.draw();
    $('.body', ccMain.el).scrollTop = scroll;
  }
  const y = window.scrollY;
  render();
  window.scrollTo({ top:y });
}
function ccOpenList() {
  closeAllSheets();
  openChallenges30();
}
function ccOption(v, label, current) {
  return '<option value="' + esc(v) + '"' + (String(v) === String(current) ? ' selected' : '') + '>' + esc(label) + '</option>';
}
function ccDurationOptions(current, custom = false) {
  let h = [7,14,21,30,60,90].map(n => ccOption(n, n + ' días', current)).join('');
  h += ccOption('month', 'Este mes (hasta fin de mes)', current);
  if (custom) h += ccOption('custom', 'Personalizada', current);
  if (custom && !['7','14','21','30','60','90','month','custom'].includes(String(current))) h = [7,14,21,30,60,90].map(n => ccOption(n, n + ' días', current)).join('') + ccOption('month','Este mes (hasta fin de mes)',current) + ccOption('custom','Personalizada','custom');
  return h;
}
function ccRestHtml(rest = { mode:'none', n:5, days:[] }, prefix = 'cc') {
  rest = rest || { mode:'none', n:5, days:[] };
  return '<label class="f" for="' + prefix + 'Rest">Días de descanso</label><select class="inp" id="' + prefix + 'Rest" data-rest-mode>' +
    ccOption('none','Sin días de descanso',rest.mode) + ccOption('every','Cada ciertos días',rest.mode) + ccOption('weekdays','Días de la semana elegidos',rest.mode) + '</select>' +
    '<div data-rest-every class="' + (rest.mode === 'every' ? '' : 'hidden') + '"><label class="f">Descansar cada… (días)</label><input class="inp" type="number" min="2" max="30" step="1" value="' + esc(rest.n || 5) + '" data-rest-n></div>' +
    '<div data-rest-week class="cc-wrap ' + (rest.mode === 'weekdays' ? '' : 'hidden') + '">' + [1,2,3,4,5,6,0].map(d =>
      '<button type="button" class="chip ' + ((rest.days || []).includes(d) ? 'on' : '') + '" data-weekday="' + d + '" aria-pressed="' + ((rest.days || []).includes(d)) + '">' + DAYS_ES[d].slice(0,3) + '</button>').join('') + '</div>';
}
function ccBindRest(root) {
  const mode = $('[data-rest-mode]', root);
  const sync = () => {
    $('[data-rest-every]', root).classList.toggle('hidden', mode.value !== 'every');
    $('[data-rest-week]', root).classList.toggle('hidden', mode.value !== 'weekdays');
  };
  mode.addEventListener('change', sync);
  $$('[data-weekday]', root).forEach(b => b.onclick = () => {
    b.classList.toggle('on'); b.setAttribute('aria-pressed', String(b.classList.contains('on')));
  });
  sync();
  return () => {
    const r = { mode:mode.value, n:Number($('[data-rest-n]', root).value), days:$$('[data-weekday].on', root).map(b => +b.dataset.weekday) };
    if (r.mode === 'every' && (!Number.isInteger(r.n) || r.n < 2 || r.n > 30)) throw new Error('El descanso debe ser cada 2 a 30 días.');
    if (r.mode === 'weekdays' && !r.days.length) throw new Error('Elige al menos un día de descanso o selecciona "Sin días de descanso".');
    if (r.mode === 'weekdays' && r.days.length === 7) throw new Error('Deja al menos un día para hacer tu reto.');
    if (!Number.isFinite(r.n) || r.n < 2) r.n = 5;
    return r;
  };
}
function ccRestText(r) {
  if (!r || r.mode === 'none') return 'Sin descanso fijo';
  if (r.mode === 'every') return 'Descanso cada ' + r.n + ' días';
  return 'Descanso: ' + (r.days || []).map(d => DAYS_ES[d].slice(0,3)).join(', ');
}

/* ---------- Crear / editar ---------- */
function ccValidate(raw, existing = null) {
  const c = JSON.parse(JSON.stringify(raw));
  const notes = [];
  c.name = String(c.name || '').trim().slice(0,60);
  c.activity = String(c.activity || '').trim().slice(0,80);
  c.customUnit = String(c.customUnit || '').trim().slice(0,20);
  if (!c.name) throw new Error('Ponle un nombre a tu reto.');
  if (!c.activity) throw new Error('Escribe qué actividad vas a hacer.');
  if (!CC_UNITS.some(u => u[0] === c.unit)) throw new Error('Elige una unidad.');
  if (c.unit === 'custom' && !c.customUnit) throw new Error('Escribe tu unidad personalizada.');
  if (!CC_EMOJIS.includes(c.emoji)) c.emoji = '🎯';
  if (ccUnsafe([c.name,c.activity,c.customUnit].join(' . '))) throw new Error(CC_UNSAFE_MSG);
  if (!ccValidDate(c.start)) throw new Error('Elige una fecha de inicio válida.');
  if (c.start < dkey() && (!existing || c.start !== existing.start)) throw new Error('El reto puede empezar hoy o en una fecha futura.');
  if (ccDiff(dkey(), c.start) > 730) throw new Error('Elige una fecha dentro de los próximos dos años.');
  c.duration = Number(c.duration);
  if (!Number.isInteger(c.duration) || c.duration < 1) throw new Error('La duración debe ser de al menos 1 día.');
  if (c.duration > 365) { c.duration = 365; notes.push('La duración máxima es de 365 días. Puedes crear otro reto al terminar.'); }
  if (c.unit === 'bool') { c.target = 1; c.mode = 'fixed'; c.inc = 0; }
  else {
    if (c.target === '' || c.target === null || !Number.isFinite(Number(c.target)) || Number(c.target) <= 0) throw new Error('Escribe una meta diaria mayor que cero.');
    c.target = Number(c.target);
    const [mn,mx] = ccRange(c);
    if (c.target < mn || c.target > mx) {
      c.target = clamp(c.target,mn,mx);
      notes.push('Ajustamos la meta a ' + ccFmt(c.target) + ' ' + ccUnit(c) + ' para cuidar tu salud. El rango recomendado es de ' + ccFmt(mn) + ' a ' + ccFmt(mx) + ' ' + ccUnit(c) + '.');
    }
    c.target = clamp(ccCleanNum(c.target,c),mn,mx);
    c.mode = c.mode === 'progressive' ? 'progressive' : 'fixed';
    if (c.mode === 'progressive') {
      if (c.inc === '' || !Number.isFinite(Number(c.inc)) || Number(c.inc) <= 0) throw new Error('Escribe cuánto quieres aumentar tu meta.');
      c.every = c.every === 'week' ? 'week' : 'day';
      c.inc = Number(c.inc);
      const maxInc = Math.max(c.unit === 'pasos' ? 100 : (['reps','rounds','vasos'].includes(c.unit) ? 1 : .1), c.target * (c.every === 'week' ? .5 : .25));
      const roundedMax = c.unit === 'km' || c.unit === 'min' || c.unit === 'custom' ? Math.ceil(maxInc * 100) / 100 : Math.ceil(maxInc);
      if (c.inc > roundedMax) {
        c.inc = roundedMax;
        notes.push('Sube poco a poco: ajustamos el aumento a ' + ccFmt(c.inc) + ' ' + ccUnit(c) + ' por ' + (c.every === 'week' ? 'semana' : 'día') + '.');
      }
      if (/dormir/.test(norm(c.activity)) && c.unit !== 'bool') { /* el rango limita el sueño */ }
    } else c.inc = 0;
  }
  c.rest = c.rest || { mode:'none', n:5, days:[] };
  return { c, notes };
}

function ccEdit(id = null, preset = null, onSaved = null) {
  const old = id ? ccGet(id) : null;
  if (old && old.plan) { ccEditPlan(old); return; }
  const c = old ? JSON.parse(JSON.stringify(old)) : Object.assign({
    name:'', emoji:'💪', activity:'Lagartijas', activityKey:'lagartijas', unit:'reps', customUnit:'',
    mode:'fixed', target:10, inc:1, every:'day', duration:30, durationKey:'30', start:dkey(),
    rest:{mode:'none',n:5,days:[]}
  }, preset ? JSON.parse(JSON.stringify(preset)) : {});
  let emoji = c.emoji || '🎯';
  let actKey = c.activityKey || (CC_ACTS.find(a => a[1] === c.activity) || CC_ACTS[CC_ACTS.length-1])[0];
  let durationKey = String(c.durationKey || c.duration);
  if (!['7','14','21','30','60','90','month','custom'].includes(durationKey)) durationKey = 'custom';
  const minStart = old && old.start < dkey() ? old.start : dkey();
  const sh = openSheet(old ? '✏️ Editar mi reto' : '➕ Crear mi reto',
    '<form id="ccForm" novalidate>' +
    '<label class="f" for="ccName">Nombre del reto</label><input class="inp" id="ccName" maxlength="60" placeholder="Ej. Mi reto de este mes" value="' + esc(c.name) + '">' +
    '<label class="f">Emoji</label><div class="cc-wrap cc-emojis">' + CC_EMOJIS.map(e => '<button type="button" class="chip ' + (e === emoji ? 'on' : '') + '" data-emoji="' + e + '" aria-label="' + e + '">' + e + '</button>').join('') + '</div>' +
    '<div class="cc-fields"><div><label class="f" for="ccActivity">Tipo de reto</label><select class="inp" id="ccActivity">' + CC_ACTS.map(a => ccOption(a[0],a[1],actKey)).join('') + '</select></div>' +
    '<div><label class="f" for="ccUnit">Unidad</label><select class="inp" id="ccUnit">' + CC_UNITS.map(u => ccOption(u[0],u[1],c.unit)).join('') + '</select></div></div>' +
    '<div id="ccActivityWrap" class="' + (actKey === 'custom' ? '' : 'hidden') + '"><label class="f" for="ccActivityCustom">Actividad personalizada</label><input class="inp" id="ccActivityCustom" maxlength="80" placeholder="Ej. Leer, estirarme…" value="' + esc(actKey === 'custom' ? c.activity : '') + '"></div>' +
    (window.FitIALib ? '<details id="ccLibDetails" style="margin:10px 0"><summary class="small">📚 Elegir un ejercicio de la biblioteca</summary>' +
      '<details style="margin:8px 0"><summary class="small">Mis materiales</summary>' + FitIALib.selector('ccManualEquip',ccCurrentEquip()) + '</details>' +
      '<input class="inp" id="ccLibSearch" type="search" placeholder="Buscar ejercicio…" aria-label="Buscar ejercicio para el reto"><div id="ccLibResults"></div></details>' : '') +
    '<div id="ccUnitWrap" class="' + (c.unit === 'custom' ? '' : 'hidden') + '"><label class="f" for="ccUnitCustom">Unidad personalizada</label><input class="inp" id="ccUnitCustom" maxlength="20" placeholder="Ej. páginas" value="' + esc(c.customUnit || '') + '"></div>' +
    '<div id="ccNumberFields"><label class="f" for="ccMode">Meta diaria</label><select class="inp" id="ccMode">' + ccOption('fixed','Fija: la misma todos los días',c.mode) + ccOption('progressive','Progresiva: va subiendo',c.mode) + '</select>' +
    '<div class="cc-fields"><div><label class="f" for="ccTarget" id="ccTargetLabel">Cantidad por día</label><input class="inp" id="ccTarget" type="number" inputmode="decimal" min="0" step="any" value="' + esc(c.target) + '"></div>' +
    '<div id="ccIncWrap"><label class="f" for="ccInc">Aumentar en</label><input class="inp" id="ccInc" type="number" inputmode="decimal" min="0" step="any" value="' + esc(c.inc || 1) + '"></div></div>' +
    '<div id="ccEveryWrap"><label class="f" for="ccEvery">¿Cada cuánto sube?</label><select class="inp" id="ccEvery">' + ccOption('day','Cada día',c.every) + ccOption('week','Cada semana',c.every) + '</select></div></div>' +
    '<div class="cc-fields"><div><label class="f" for="ccDuration">Duración</label><select class="inp" id="ccDuration">' + ccDurationOptions(durationKey,true) + '</select></div>' +
    '<div><label class="f" for="ccStart">Fecha de inicio</label><input class="inp" type="date" id="ccStart" min="' + minStart + '" value="' + esc(c.start) + '"></div></div>' +
    '<div class="cc-wrap"><button type="button" class="chip" id="ccToday">Hoy</button><button type="button" class="chip" id="ccNext">1 del próximo mes</button></div>' +
    '<div id="ccCustomDurationWrap"><label class="f" for="ccCustomDuration">Número de días</label><input class="inp" id="ccCustomDuration" type="number" min="1" step="1" value="' + esc(c.duration || 30) + '"></div>' +
    '<div class="small muted" id="ccDateInfo" style="margin-top:6px"></div>' +
    ccRestHtml(c.rest) +
    '<div id="ccFormMsg" class="cc-msg hidden" role="alert"></div>' +
    '<div class="cc-sticky"><button class="btn primary block" type="submit" id="ccSave">' + (old ? 'Guardar cambios' : 'Crear reto') + '</button></div></form>');
  const el = sh.el, f = s => $('#' + s, el);
  const getRest = ccBindRest(el);
  let pendingAdjustment = false;
  const msg = (text) => { f('ccFormMsg').textContent = text; f('ccFormMsg').classList.toggle('hidden', !text); };
  const sync = () => {
    const unit = f('ccUnit').value;
    f('ccActivityWrap').classList.toggle('hidden', f('ccActivity').value !== 'custom');
    f('ccUnitWrap').classList.toggle('hidden', unit !== 'custom');
    f('ccNumberFields').classList.toggle('hidden', unit === 'bool');
    const prog = f('ccMode').value === 'progressive';
    f('ccIncWrap').classList.toggle('hidden', !prog);
    f('ccEveryWrap').classList.toggle('hidden', !prog);
    f('ccTargetLabel').textContent = prog ? 'Meta inicial' : 'Cantidad por día';
    f('ccCustomDurationWrap').classList.toggle('hidden', f('ccDuration').value !== 'custom');
    const start = f('ccStart').value;
    let dur = ccValidDate(start) ? ccDuration(f('ccDuration').value,start,f('ccCustomDuration').value) : 0;
    if (old && f('ccDuration').value === 'month' && old.durationKey === 'month' && start === old.start) dur = old.duration;
    f('ccDateInfo').textContent = ccValidDate(start) && dur >= 1 && dur <= 365 ?
      dur + (dur === 1 ? ' día' : ' días') + ' · del ' + fmtShort(start) + ' al ' + fmtShort(addDays(start,dur-1)) + (old && (old.skipped || []).length ? ' (sin contar pausas)' : '') : '';
  };
  $$('[data-emoji]',el).forEach(b => b.onclick = () => { emoji = b.dataset.emoji; $$('[data-emoji]',el).forEach(x => x.classList.toggle('on',x === b)); });
  f('ccActivity').addEventListener('change', () => {
    const a = CC_ACTS.find(x => x[0] === f('ccActivity').value);
    emoji = a[2];
    $$('[data-emoji]',el).forEach(x => x.classList.toggle('on',x.dataset.emoji === emoji));
    f('ccUnit').value = a[3];
    f('ccTarget').value = a[4];
    f('ccInc').value = a[3] === 'pasos' ? 250 : a[3] === 'km' || a[0] === 'plancha' ? .1 : 1;
    if (!f('ccName').value.trim() && a[0] !== 'custom') f('ccName').value = a[1];
  });
  if (window.FitIALib && f('ccLibDetails')) {
    const drawLib = async () => {
      const box=f('ccLibResults');
      if(!FitIALib.loaded){box.innerHTML='<p class="small muted">Cargando ejercicios…</p>';await FitIALib.ensure();}
      const words=norm(f('ccLibSearch').value).split(/\s+/).filter(Boolean);
      const cfg={equip:ccCurrentEquip(),level:S.profile.level||'principiante'};
      const found=[];
      for(const e of EXERCISES){
        if(e.n.length>80||e.m==='Aire libre y deportes'||!FitIALib.safeFor(e,cfg)||ccUnsafe(e.n))continue;
        const hay=norm(e.n+' '+(e.en||'')+' '+e.e);
        if(words.every(w=>hay.includes(w))){found.push(e);if(found.length>=30)break;}
      }
      box.innerHTML=found.length?found.map(e=>'<button type="button" class="opt" data-cclib="'+esc(e.n)+'"><span class="e">'+e.i+'</span><div>'+esc(e.n)+'<small>'+esc(e.m)+' · '+esc(e.e)+'</small></div></button>').join(''):'<p class="small muted">Sin resultados con tus materiales.</p>';
    };
    FitIALib.bindSelector(f('ccManualEquip'),()=>drawLib());
    f('ccLibDetails').addEventListener('toggle',()=>{if(f('ccLibDetails').open)drawLib();});
    f('ccLibSearch').addEventListener('input',()=>drawLib());
    f('ccLibResults').addEventListener('click',ev=>{
      const b=ev.target.closest('[data-cclib]');if(!b)return;
      const e=exByName(b.dataset.cclib);if(!e)return;
      let unit='reps',target=10;
      if(e.t==='caminar'||e.t==='cardio'||e.m==='Cardio'){unit='min';target=20;}
      else if(e.m==='Boxeo'){unit='rounds';target=3;}
      else if(e.m==='Movilidad'){unit='min';target=5;}
      else if(/^(Plancha|Hollow hold|Sentadilla en pared)/.test(e.n)){unit='min';target=.5;}
      f('ccActivity').value='custom';f('ccActivityCustom').value=e.n;
      f('ccUnit').value=unit;f('ccTarget').value=target;
      f('ccInc').value=unit==='reps'?1:.5;
      if(!f('ccName').value.trim())f('ccName').value=e.n.length<=60?e.n:e.n.replace(/\s*\(.*$/,'').slice(0,60);
      f('ccLibDetails').open=false;sync();
    });
  }
  f('ccToday').onclick = () => { f('ccStart').value = dkey(); sync(); };
  f('ccNext').onclick = () => { f('ccStart').value = ccNextMonth(); sync(); };
  el.addEventListener('input',sync);
  el.addEventListener('change',sync);
  sync();

  f('ccForm').onsubmit = ev => {
    ev.preventDefault();
    try {
      const a = CC_ACTS.find(x => x[0] === f('ccActivity').value);
      const start = f('ccStart').value, dk = f('ccDuration').value;
      let duration = ccValidDate(start) ? ccDuration(dk,start,f('ccCustomDuration').value) : 0;
      if (old && dk === 'month' && old.durationKey === 'month' && start === old.start) duration = old.duration;
      const raw = {
        name:f('ccName').value, emoji, activityKey:a[0],
        activity:a[0] === 'custom' ? f('ccActivityCustom').value : a[1],
        unit:f('ccUnit').value, customUnit:f('ccUnit').value === 'custom' ? f('ccUnitCustom').value : '',
        mode:f('ccMode').value, target:f('ccUnit').value === 'bool' ? 1 : (f('ccTarget').value === '' ? '' : Number(f('ccTarget').value)),
        inc:f('ccInc').value === '' ? '' : Number(f('ccInc').value), every:f('ccEvery').value,
        duration, durationKey:dk, start, rest:getRest()
      };
      const {c:clean,notes} = ccValidate(raw,old);
      if (notes.length) {
        f('ccTarget').value = clean.target;
        if (clean.mode === 'progressive') f('ccInc').value = clean.inc;
        if (dk === 'custom') f('ccCustomDuration').value = clean.duration;
        msg(notes.join(' ') + ' Revisa los datos y vuelve a tocar "' + (old ? 'Guardar cambios' : 'Crear reto') + '".');
        pendingAdjustment = true;
        sync();
        return;
      }
      let saved;
      if (old) {
        saved = Object.assign(JSON.parse(JSON.stringify(old)),clean);
      } else {
        saved = Object.assign(clean,{id:uid(),status:'active',logs:{},awarded:[],skipped:[],createdAt:Date.now()});
      }
      if (old && saved.start !== old.start) {
        const before = ccDates(old);
        saved.skipped = [];
        if (old.status === 'paused') saved.pauseSince = dkey();
        const after = ccDates(saved), logs = {}, awarded = [];
        before.forEach((d,i) => {
          if (after[i] !== undefined) {
            if (old.logs && old.logs[d] !== undefined) logs[after[i]] = old.logs[d];
            if ((old.awarded || []).includes(d)) awarded.push(after[i]);
          }
        });
        // Conserva el registro de XP para no repetirlo.
        saved.logs = logs; saved.awarded = awarded;
        saved.xpCount = Math.max(Number(old.xpCount || 0),(old.awarded || []).length);
      }
      const s = ccStats(saved);
      if (!s.total) throw new Error('Todos los días quedarían como descanso. Elige menos días de descanso.');
      let lost = 0;
      if (old) lost = Object.keys(old.logs || {}).filter(d => saved.logs[d] === undefined).length;
      const commit = () => {
        if (!Array.isArray(S.customChallenges)) S.customChallenges = [];
        const first = !S.customChallengeBadges || !S.customChallengeBadges.created;
        if (old) S.customChallenges[S.customChallenges.findIndex(x => x.id === old.id)] = saved;
        else S.customChallenges.push(saved);
        ccBadge('created');
        const st = ccStats(saved);
        let completed = false;
        if (st.total && st.done === st.total) { ccFinish(saved,'completed'); completed = true; }
        else if (saved.status === 'active' && dkey() > st.end) { ccFinish(saved,'expired'); saved.endedAt = st.end; }
        save();
        if (onSaved) onSaved(saved);
        ccOpenList();
        if (completed) ccCelebrate(saved);
        else {
          const finalSteps = saved.mode === 'progressive' ? (saved.every === 'week' ? Math.floor((saved.duration-1)/7) : saved.duration-1) : 0;
          const reachesCap = saved.mode === 'progressive' && saved.target + saved.inc * finalSteps > ccRange(saved)[1];
          toast(first ? '🏅 ¡Nueva insignia: Creador de retos!' : reachesCap ? 'Reto guardado. Subirá hasta un máximo seguro de ' + ccTargetText(saved,ccRange(saved)[1]) + '.' : old ? 'Cambios guardados ✅' : '¡Tu reto está listo! 🎯');
        }
      };
      let lostAny = lost > 0;
      if (old) lostAny = lostAny || Object.keys(saved.logs || {}).some(d => !s.dates.includes(d));
      if (lostAny) {
        confirmBox('Al cambiar las fechas, algunos registros quedarán fuera de este reto. ¿Guardar los cambios?','Guardar').then(ok => { if (ok) commit(); });
      } else commit();
    } catch (e) { msg(e.message || 'Revisa los datos del reto.'); }
  };
  return sh;
}

/* ---------- Registro de días ---------- */
function ccTargetHtml(c,i) {
  if (c.plan) {
    const day = c.plan[i];
    if (!day) return '';
    return day.rest ? '🌿 Descanso' : ccTargets(c,i).map(t => esc(t.name) + ': <b>' + esc(ccTargetText(t,t.goal)) + '</b>').join('<br>');
  }
  const t = ccTargets(c,i)[0];
  return c.unit === 'bool' ? '<b>' + esc(c.activity) + '</b>' : '<b>' + esc(ccTargetText(t,t.goal)) + '</b> · ' + esc(c.activity);
}
function ccCheckHtml(c,i,date) {
  if (c.status === 'paused') return '<div class="small muted">⏸️ Reto en pausa</div>';
  if (date > dkey()) return '<div class="small muted">Este día todavía no llega.</div>';
  if (ccIsRest(c,i,date)) return '<div class="small muted">🌿 Día de descanso. Tu racha está protegida.</div>';
  const ts = ccTargets(c,i), vals = ccValues(c,date) || [], done = ccDone(c,i,date);
  if (ts.length === 1 && ts[0].unit === 'bool') {
    return '<button type="button" class="btn sm block ' + (done ? '' : 'primary') + '" data-cc="bool" data-id="' + esc(c.id) + '" data-date="' + date + '">' + (done ? '✅ Cumplido · deshacer' : '✅ Marcar como cumplido (+15 XP)') + '</button>';
  }
  return '<div class="cc-check" data-cc-check>' + ts.map((t,j) =>
    '<div class="cc-check-line">' + (c.plan ? '<label class="small">' + esc(t.name) + ' <span class="muted">(' + esc(ccTargetText(t,t.goal)) + ')</span></label>' : '') +
    '<div class="cc-inputrow">' + (t.unit === 'bool' ?
      '<select class="inp" aria-label="' + esc(t.name) + '" data-cc-val="' + j + '">' + ccOption('1','Sí, lo hice',vals.length ? String(vals[j] ? 1 : 0) : '1') + ccOption('0','Todavía no',vals.length ? String(vals[j] ? 1 : 0) : '1') + '</select>' :
      '<input class="inp" type="number" inputmode="decimal" min="0" step="any" aria-label="' + esc(t.name + ' en ' + ccUnit(t)) + '" data-cc-val="' + j + '" value="' + esc(vals[j] !== undefined ? vals[j] : t.goal) + '"><span class="small muted cc-unitlabel">' + esc(ccUnit(t)) + '</span>') +
    '</div></div>').join('') +
    '<button type="button" class="btn sm block ' + (done ? '' : 'primary') + '" data-cc="log" data-id="' + esc(c.id) + '" data-date="' + date + '">' + (done ? '✅ Cumplido · actualizar' : 'Registrar' + ((c.awarded || []).includes(date) ? '' : ' (+15 XP)')) + '</button></div>';
}
let ccDaySheet = null;
function ccLog(c,date,values) {
  if (!c) return;
  const dates = ccDates(c), i = dates.indexOf(date);
  if (i < 0 || date > dkey() || c.status === 'paused' || ccIsRest(c,i,date)) { toast('Este día no está disponible para registrar.'); return; }
  if (c.status === 'finished' && c.result !== 'expired') { toast('Este reto ya terminó.'); return; }
  const ts = ccTargets(c,i);
  let capped = false;
  const clean = [];
  for (let j=0;j<ts.length;j++) {
    const t=ts[j], v=Number(values[j]);
    if (values[j] === '' || values[j] === null || !Number.isFinite(v) || v < 0) { toast('Escribe una cantidad válida.'); return; }
    const max = t.unit === 'bool' ? 1 : ccRange(t)[1];
    if (v > max) capped = true;
    clean.push(Math.min(v,max));
  }
  if (!c.logs) c.logs = {};
  if (!Array.isArray(c.awarded)) c.awarded = [];
  c.logs[date] = c.plan ? clean : clean[0];
  const ok = ccDone(c,i,date);
  if (ok && !c.awarded.includes(date)) {
    c.awarded.push(date);
    if (Number(c.xpCount || 0) < c.awarded.length || c.xpCount === undefined) {
      c.xpCount = Math.max(Number(c.xpCount || 0),c.awarded.length);
      fitiaAddXP('challenge',{id:c.id,day:i+1,d:date});
    }
  }
  const s=ccStats(c);
  const complete=s.total>0 && s.done===s.total;
  if(complete) ccFinish(c,'completed');
  save();
  if(ccDaySheet){ const d=ccDaySheet; ccDaySheet=null; d.close(); }
  ccRefresh();
  if(complete) ccCelebrate(c);
  else toast(capped ? 'Registramos hasta el máximo recomendado para cuidarte.' : ok ? '¡Día cumplido! 💪' : 'Registramos tu avance. Puedes completarlo más tarde.');
}
function ccOpenDay(c,date) {
  const i=ccDates(c).indexOf(date);
  if(i<0) return;
  const editable = c.status==='active' || (c.status==='finished' && c.result==='expired');
  const vals=ccValues(c,date);
  const sh=openSheet(c.emoji+' Día '+(i+1)+' · '+fmtShort(date),
    '<div class="card"><div class="small" style="margin-bottom:12px;line-height:1.7">'+ccTargetHtml(c,i)+'</div>'+
    (c.plan && c.plan[i] && c.plan[i].note ? '<p class="small muted">'+esc(c.plan[i].note)+'</p>' : '')+
    (editable ? ccCheckHtml(c,i,date) : '<div class="small muted">'+(c.status==='paused'?'Reanuda el reto para registrar.':'Este reto ya terminó.')+'</div>')+
    (editable && vals ? '<button class="btn sm ghost block" style="margin-top:8px" data-cc="unlog" data-id="'+esc(c.id)+'" data-date="'+date+'">Quitar registro</button>' : '')+
    '</div>');
  ccDaySheet=sh;
}
function ccGrid(c,s=ccStats(c)) {
  const today=dkey();
  return '<div class="c30-grid cc-grid">'+s.dates.map((date,i)=>{
    const rest=ccIsRest(c,i,date), ok=ccDone(c,i,date), partial=!ok&&!rest&&ccValues(c,date);
    const deload=c.plan&&c.plan[i]&&c.plan[i].deload;
    const label='Día '+(i+1)+', '+fmtShort(date)+': '+(rest?'descanso':ok?'cumplido':date>today?'próximo':'pendiente');
    return '<button type="button" class="c30-day '+(ok?'on ':'')+(rest?'rest ':'')+(partial?'partial ':'')+(deload&&!rest?'deload ':'')+(date===today?'today':'')+'" data-cc="day" data-id="'+esc(c.id)+'" data-date="'+date+'" title="'+esc(label)+'" aria-label="'+esc(label)+'" '+(date>today?'disabled':'')+'><b>'+(ok?'✓':rest?'🌿':String(i+1))+'</b><small>'+parseD(date).getDate()+' '+MON_ES[parseD(date).getMonth()]+'</small></button>';
  }).join('')+'</div><div class="small muted cc-legend">✓ Cumplido · 🌿 Descanso'+(c.plan?' · ◌ Día ligero':'')+' · Toca un día anterior para registrarlo</div>';
}
function ccCard(c) {
  const s=ccStats(c), today=dkey(), i=s.idx;
  let current;
  if(c.status==='paused') current='<div class="small muted">⏸️ En pausa. Al reanudarlo se moverá la fecha final.</div>';
  else if(today<c.start) current='<div class="small" style="margin-bottom:8px">Empieza '+esc(fmtDate(c.start))+' · Día 1</div><div class="small" style="margin-bottom:8px">'+ccTargetHtml(c,0)+'</div>';
  else if(i>=0) current='<div class="small cc-today"><span class="muted">Hoy · Día '+(i+1)+' de '+c.duration+(c.plan&&c.plan[i].deload?' · Día ligero':'')+'</span><div>'+ccTargetHtml(c,i)+'</div></div>'+ccCheckHtml(c,i,today);
  else current='';
  return '<div class="card cc-card" data-cc-card="'+esc(c.id)+'"><div class="between"><h3>'+esc(c.emoji+' '+c.name)+'</h3><span class="acc" style="font-weight:800;white-space:nowrap">'+s.done+'/'+s.total+'</span></div>'+
    '<div class="small muted" style="margin:5px 0 8px">'+esc(fmtShort(c.start))+' – '+esc(fmtShort(s.end))+' · '+(c.plan?'✨ Plan con IA':c.mode==='progressive'?'Meta progresiva':'Meta fija')+'</div>'+
    '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+s.pct+'"><i style="width:'+s.pct+'%;background:var(--acc)"></i></div>'+
    '<div class="between small muted" style="margin:6px 0 10px"><span>'+s.pct+'% completado</span><span>🔥 Racha: '+s.streak+' '+(s.streak===1?'día':'días')+'</span></div>'+
    current+ccGrid(c,s)+
    '<div class="cc-actions"><button class="btn sm" data-cc="edit" data-id="'+esc(c.id)+'">✏️ Editar</button><button class="btn sm" data-cc="pause" data-id="'+esc(c.id)+'">'+(c.status==='paused'?'▶️ Reanudar':'⏸️ Pausar')+'</button><button class="btn sm" data-cc="end" data-id="'+esc(c.id)+'">Terminar</button><button class="btn sm danger" data-cc="delete" data-id="'+esc(c.id)+'">Eliminar</button></div></div>';
}
function ccHistoryCard(c) {
  const s=ccStats(c);
  const label=c.result==='completed'?'🏆 Completado':c.result==='ended'?'Terminado antes':'Periodo terminado';
  return '<div class="card tight cc-card" data-cc-card="'+esc(c.id)+'"><div class="between"><h3>'+esc(c.emoji+' '+c.name)+'</h3><span class="small">'+label+'</span></div>'+
    '<div class="small muted" style="margin-top:6px;line-height:1.6">'+esc(fmtShort(c.start))+' – '+esc(fmtShort(c.endedAt||s.end))+'<br>'+s.done+'/'+s.total+' días ('+s.pct+'%) · Mejor racha: '+s.best+(c.plan||c.unit==='bool'?'':' · Total: '+esc(ccFmt(s.sum)+' '+ccUnit(c)))+' · +'+(c.xpCount ?? (c.awarded||[]).length)*15+' XP</div>'+
    '<details style="margin-top:8px"><summary class="small">Ver calendario</summary>'+ccGrid(c,s)+'</details>'+
    '<div class="cc-actions"><button class="btn sm" data-cc="repeat" data-id="'+esc(c.id)+'">🔁 Crear otro igual</button><button class="btn sm danger" data-cc="delete" data-id="'+esc(c.id)+'">Eliminar</button></div></div>';
}
function ccMount(root) {
  const draw=()=>{
    ccSync();
    const all=ccList(), active=all.filter(c=>c.status!=='finished'), hist=all.filter(c=>c.status==='finished').reverse();
    const was=root.querySelector('#ccHistory');
    if(was) ccHistoryOpen=was.open;
    root.innerHTML='<div class="cc-create"><button class="btn primary block" data-cc="new">➕ Crear mi reto</button><button class="btn block" data-cc="ai">✨ Reto con IA</button></div>'+
      '<button class="btn block" style="margin:8px 0 14px" data-cc="recs">✨ Retos recomendados con IA</button>'+
      (active.length?'<div class="cc-title">Mis retos</div>'+active.map(ccCard).join(''):'<p class="small muted" style="margin:0 0 14px">Crea un reto para este mes o empieza uno cuando quieras. Puedes llevar varios al mismo tiempo.</p>')+
      '<details id="ccHistory" class="cc-history" '+(ccHistoryOpen?'open':'')+'><summary>🏆 Completados ('+hist.length+')</summary>'+(hist.length?hist.map(ccHistoryCard).join(''):'<p class="small muted">Aquí aparecerán tus retos terminados con sus resultados.</p>')+'</details>';
  };
  ccMain={el:root.closest('.sheet'),draw};
  draw();
}
function ccHomeHtml() {
  ccSync();
  const today=dkey();
  const active=ccList().filter(c=>c.status==='active').map(c=>({c,dates:ccDates(c)})).filter(x=>x.dates.includes(today));
  if(!active.length) return '';
  return '<div class="card tight" id="ccHome"><div class="between"><h3>🎯 Mis retos de hoy</h3><button class="link" data-act="open-challenges30">Ver todos</button></div>'+
    active.map(({c,dates})=>{
      const i=dates.indexOf(today), rest=ccIsRest(c,i,today);
      return '<div class="cc-home-item"><div class="small"><b>'+esc(c.emoji+' '+c.name)+'</b><div class="muted" style="margin:3px 0 7px">'+(rest?'🌿 Descanso':ccTargetHtml(c,i))+'</div></div>'+(rest?'':ccCheckHtml(c,i,today))+'</div>';
    }).join('')+'</div>';
}

/* ---------- Recomendaciones con IA ---------- */
function ccContext() {
  const today=dkey(), days=Array.from({length:14},(_,i)=>addDays(today,-i));
  const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
  const steps=days.map(d=>num((S.steps||{})[d])).filter(v=>v>0);
  const waters=days.map(d=>num((S.water||{})[d])).filter(v=>v>0);
  const sleeps=days.map(d=>num((S.sleep||{})[d])).filter(v=>v>0);
  const workouts=(S.workouts||[]).filter(w=>days.includes(w.d));
  const foodDays=days.filter(d=>dayFoods(d).length);
  const ranges=limRanges(), foodAvg={};
  NKEYS.forEach(k=>foodAvg[k]=foodDays.length?Math.round(avg(foodDays.map(d=>num(dayTotals(d)[k])))):null);
  const over={};
  LIM_DEFS.forEach(l=>{over[l.name]=foodDays.filter(d=>num(dayTotals(d)[l.k])>ranges[l.k][1]).length;});
  const drinks=foodDays.filter(d=>dayFoods(d).some(e=>/refresco|coca.?cola|pepsi|soda/i.test(e.name||''))).length;
  const c=calc();
  return {
    fecha:today, mes:CC_MONTHS[new Date().getMonth()], diasRestantesMes:ccMonthDays(today),
    edad:c.age, objetivo:goalLabel(S.goal.type), nivel:S.profile.level||'principiante',
    pesoActual:c.w, calorias:{metodo:'Mifflin-St Jeor',TMB:r0(c.bmr),TDEE:r0(c.tdee),meta:c.target,modo:c.mode,proteina:c.prot,fechaEstimada:c.eta||null,aviso:c.note||null},
    intereses:'box sin contacto, caminar y actividad diaria',
    entrenamientosRecientes:workouts.slice(-14).map(w=>({fecha:w.d,nombre:String(w.name||'').slice(0,60),minutos:num(w.minutes)})),
    pasosPromedio:steps.length?Math.round(avg(steps)):null, metaPasos:num(S.stepGoal,8000),
    aguaPromedioMl:waters.length?Math.round(avg(waters)):null,
    suenoPromedio:sleeps.length?r1(avg(sleeps)):null,
    diasConComidaRegistrada:foodDays.length, promedioAlimentos:foodAvg, limites:{...ranges},
    diasSobreLimites:over, diasConRefresco:drinks, rachaActual:streak(),
    retosActuales:ccList().filter(c=>c.status!=='finished').map(c=>c.name).slice(0,10),
    retosIncorporados:Object.fromEntries(Object.entries(S.challenges30||{}).map(([k,v])=>[k,Array.isArray(v)?v.length:0]))
  };
}
async function ccAI(system,user,timeoutMs=45000) {
  let timer;
  try {
    return parseJSON(await Promise.race([
      aiChat([{role:'system',content:SAFETY_SYS+' '+system},{role:'user',content:JSON.stringify(user)}],{json:true,temperature:.5}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(aiFail('timeout')),timeoutMs);})
    ]));
  } finally {clearTimeout(timer);}
}
function ccFallbackReason(e) {
  if(e&&e.code==='nokey') return 'Sin clave de IA: te preparé opciones seguras sin conexión.';
  if(e&&e.code==='quota') return 'La IA no tiene saldo o llegó a su límite: usamos opciones sin conexión.';
  return 'La IA no está disponible en este momento: usamos opciones sin conexión.';
}
function ccLevelFactor(level) {
  const l=norm(level);
  return /avanz/.test(l)?1.4:/inter/.test(l)?1.2:1;
}
function ccOfflineRecs() {
  const x=ccContext(), f=ccLevelFactor(x.nivel), out=[];
  const month=x.mes;
  const add=(key,name,target,mode,inc,reason,duration='14',rest={mode:'every',n:4,days:[]})=>{
    const a=CC_ACTS.find(a=>a[0]===key)||CC_ACTS.find(a=>a[0]==='custom');
    const c={name,emoji:a[2],activity:a[0]==='custom'?name:a[1],activityKey:a[0],unit:a[3],customUnit:'',
      mode,target,inc,every:'week',duration:duration==='month'?x.diasRestantesMes:Number(duration),durationKey:duration,start:dkey(),rest};
    try {const v=ccValidate(c).c;v.reason=reason;out.push(v);}catch(_){}
  };
  const walk=Math.round(20*f);
  add('caminar','Caminatas de '+month,walk,'progressive',5,
    x.objetivo==='Bajar de peso'?'Moverte a diario ayuda a tu objetivo sin dejar de comer bien.':x.pasosPromedio?'Tus últimos registros promedian '+ccFmt(x.pasosPromedio)+' pasos; empezamos con caminatas cómodas.':'Una caminata diaria es una buena forma de tomar ritmo en '+month+'.',
    x.diasRestantesMes>=7?'month':'7');
  add('costal','Técnica de box sin contacto',Math.round(3*f),'progressive',1,
    workoutsRecently()?'Practica jab, defensa y desplazamientos entre tus entrenamientos recientes.':'Empieza con pocos rounds de técnica, sin sparring ni contacto.',
    '14',{mode:'weekdays',n:5,days:[0,3]});
  const st=x.pasosPromedio?clamp(Math.round((x.pasosPromedio+500)/500)*500,4000,12000):6000;
  add('pasos','Más pasos cada semana',st,'progressive',500,
    x.pasosPromedio?'Sube poco a poco a partir de tus '+ccFmt(x.pasosPromedio)+' pasos promedio.':'Registra tus pasos y aumenta la meta de forma gradual.',
    '21',{mode:'every',n:7,days:[]});
  const highFood=Object.entries(x.diasSobreLimites).find(([,n])=>n>0);
  if(x.diasConRefresco||highFood||x.objetivo==='Bajar de peso') {
    add(x.diasConRefresco||x.objetivo==='Bajar de peso'?'refresco':'agua',
      x.diasConRefresco||x.objetivo==='Bajar de peso'?'Días sin refresco':'Hidratación diaria',
      x.diasConRefresco||x.objetivo==='Bajar de peso'?1:8,'fixed',0,
      x.diasConRefresco?'Registraste refresco en '+x.diasConRefresco+' de los últimos 14 días; cambia algunos por agua.':highFood?'Este hábito te ayuda a mantener tus límites de '+highFood[0]+' sin saltarte comidas.':'Elige agua con tus comidas y mantén una alimentación completa.',
      '7',{mode:'none',n:5,days:[]});
  } else add('dormir','Dormir para recuperarme',1,'fixed',0,x.suenoPromedio?'Tu promedio reciente es de '+ccFmt(x.suenoPromedio)+' horas; busca dormir 8.':'Dormir 8 horas ayuda a recuperarte y entrenar con energía.','7',{mode:'none',n:5,days:[]});
  if(x.aguaPromedioMl!==null&&x.aguaPromedioMl<1500) add('agua','Toma agua durante el día',7,'fixed',0,'En tus registros recientes promedias '+ccFmt(x.aguaPromedioMl)+' ml de agua.','7',{mode:'none',n:5,days:[]});
  else if(x.rachaActual>0) add('sentadillas','Constancia y fuerza',Math.round(12*f),'progressive',3,'Aprovecha tu racha actual de '+x.rachaActual+' '+(x.rachaActual===1?'día':'días')+' con una rutina corta de fuerza.','14',{mode:'weekdays',n:5,days:[0,3,6]});
  if(window.FitIALib&&FitIALib.loaded){
    const cfgLib={equip:ccCurrentEquip(),level:x.nivel,injuries:''};
    const pool=ccLibPool(cfgLib.equip.includes('costal')?'box':'caminar',cfgLib);
    const extra=ccLibPool('fuerza',cfgLib);
    const choices=[pool,extra].filter(p=>p.length).map(p=>p[Math.floor(Math.random()*p.length)]);
    choices.forEach((e,i)=>{
      const unit=e.t==='box'?'rounds':e.t==='caminar'?'min':/^(Plancha|Hollow hold|Sentadilla en pared)/.test(e.n)?'min':'reps';
      const target=unit==='rounds'?3:unit==='min'?(e.t==='caminar'?20:1):10;
      try{
        const c={name:(e.n.length<=60?e.n:e.n.replace(/\s*\(.*$/,'').slice(0,60)),emoji:e.t==='caminar'?'🚶':e.t==='box'?'🥊':'💪',activity:e.n,activityKey:'custom',unit,customUnit:'',mode:'fixed',target,inc:0,every:'week',duration:14,durationKey:'14',start:dkey(),rest:{mode:'every',n:4,days:[]}};
        const v=ccValidate(c).c;v.reason='Ejercicio de la biblioteca que puedes hacer con tus materiales.';
        out.splice(Math.min(out.length,1+i*2),0,v);
      }catch(_){}
    });
  }
  return out.slice(0,5);
  function workoutsRecently(){return x.entrenamientosRecientes.length>0;}
}
function ccNormalizeRec(r) {
  if(!r||typeof r!=='object') throw new Error('bad');
  let a=CC_ACTS.find(a=>a[0]===r.activityKey)||CC_ACTS.find(a=>norm(a[1])===norm(r.activity));
  const durationKey=String(r.duration??'14');
  if(!['7','14','21','30','60','90','month'].includes(durationKey)) throw new Error('duration');
  const start=dkey();
  let rest=r.rest&&typeof r.rest==='object'?r.rest:{mode:'weekdays',n:5,days:[0]};
  rest=ccNormalizeRest(rest);
  const raw={
    name:r.name,emoji:r.emoji,activity:r.activity||(a&&a[1]),activityKey:a?a[0]:'custom',
    unit:r.unit,customUnit:r.customUnit||'',mode:r.mode==='progressive'?'progressive':'fixed',
    target:r.unit==='bool'?1:r.target,inc:r.mode==='progressive'?r.inc:0,every:r.every==='day'?'day':'week',
    duration:ccDuration(durationKey,start),durationKey,start,rest
  };
  const reason=String(r.reason||'').trim().slice(0,200);
  if(ccUnsafe(reason)) throw new Error('unsafe');
  const v=ccValidate(raw);
  const c=v.c;
  c.id=uid();c.status='active';c.logs={};c.awarded=[];c.skipped=[];c.createdAt=Date.now();
  if(!ccStats(c).total) throw new Error('rest');
  c.reason=reason||'Sugerencia adaptada a tu objetivo y actividad reciente.';
  delete c.id;delete c.status;delete c.logs;delete c.awarded;delete c.skipped;delete c.createdAt;
  return c;
}
function ccNormalizeRest(r) {
  if(!r||!['none','every','weekdays'].includes(r.mode)) return {mode:'every',n:4,days:[]};
  if(r.mode==='every') return {mode:'every',n:clamp(Math.round(num(r.n,4)),2,30),days:[]};
  if(r.mode==='weekdays') {
    const days=[...new Set((Array.isArray(r.days)?r.days:[]).map(Number).filter(d=>Number.isInteger(d)&&d>=0&&d<=6))];
    return days.length&&days.length<7?{mode:'weekdays',n:5,days}: {mode:'none',n:5,days:[]};
  }
  return {mode:'none',n:5,days:[]};
}
function ccAddChallenge(c) {
  if(!Array.isArray(S.customChallenges)) S.customChallenges=[];
  const saved=Object.assign({},JSON.parse(JSON.stringify(c)),{id:uid(),status:'active',logs:{},awarded:[],skipped:[],createdAt:Date.now()});
  const first=!S.customChallengeBadges||!S.customChallengeBadges.created;
  S.customChallenges.push(saved);ccBadge('created');save();
  toast(first?'🏅 ¡Nueva insignia: Creador de retos!':'¡Tu reto está listo! 🎯');
  return saved;
}
function ccOpenRecs() {
  const sh=openSheet('✨ Retos recomendados con IA','<div id="ccRecBody"></div>');
  let items=[], source='', busy=false, accepted=new Set();
  const body=$('#ccRecBody',sh.el);
  const draw=()=>{
    if(!sh.el.isConnected)return;
    if(busy){body.innerHTML='<div class="card small">✨ Preparando retos según tu perfil y tu actividad reciente…</div>';return;}
    body.innerHTML='<p class="small muted">'+esc(source)+'</p>'+items.map((c,i)=>
      '<div class="card cc-card" data-rec="'+i+'"><h3>'+esc(c.emoji+' '+c.name)+'</h3><p class="small" style="line-height:1.5">'+esc(c.reason)+'</p>'+
      '<div class="small muted" style="line-height:1.6">'+(c.unit==='bool'?'Hábito diario de sí / no':esc(ccTargetText(c,c.target))+(c.mode==='progressive'?' · +'+esc(ccFmt(c.inc))+' cada '+(c.every==='week'?'semana':'día'):' · meta fija'))+
      '<br>'+c.duration+' '+(c.duration===1?'día':'días')+' · '+esc(ccRestText(c.rest))+'</div>'+
      (accepted.has(i)?'<div class="small acc" style="margin-top:10px">✅ Reto agregado</div>':
      '<div class="cc-fields" style="margin-top:10px"><button class="btn primary" data-rec-accept="'+i+'">Aceptar</button><button class="btn" data-rec-edit="'+i+'">✏️ Editar primero</button></div>')+'</div>').join('')+
      '<button class="btn block" id="ccRecAgain">🔄 Regenerar</button><button class="btn ghost block" id="ccRecBack" style="margin-top:8px">Ver mis retos</button>';
    $$('[data-rec-accept]',body).forEach(b=>b.onclick=()=>{
      const i=+b.dataset.recAccept;if(accepted.has(i))return;
      const c=items[i];
      // Si cambió el día mientras estaba abierta la vista, empieza hoy.
      const fresh=JSON.parse(JSON.stringify(c));
      if(fresh.start<dkey()){fresh.start=dkey();if(fresh.durationKey==='month')fresh.duration=ccMonthDays(fresh.start);}
      ccAddChallenge(fresh);accepted.add(i);ccRefresh();draw();
    });
    $$('[data-rec-edit]',body).forEach(b=>b.onclick=()=>{
      const i=+b.dataset.recEdit,c=JSON.parse(JSON.stringify(items[i]));
      if(c.start<dkey())c.start=dkey();
      ccEdit(null,c,()=>accepted.add(i));
    });
    $('#ccRecAgain',body).onclick=generate;
    $('#ccRecBack',body).onclick=ccOpenList;
  };
  async function generate(){
    if(busy)return;
    busy=true;draw();
    if(window.FitIALib)await FitIALib.ensure();
    try{
      const data=await ccAI(
        'Genera de 3 a 5 retos personalizados en español de México para un adolescente. Usa perfil, historial reciente y mes actual. Prioriza box sin contacto, caminar y hábitos saludables. Respeta estrictamente los materiales disponibles y, cuando propongas un ejercicio específico, elige uno de ejerciciosPermitidos. Nunca propongas ayunos, restricción de alimentos, déficit calórico ni obsesión con el peso. Incluye descansos en ejercicio. Progresión gradual. Responde SOLO JSON: {"retos":[{"name":"...","emoji":"🚶","activityKey":"caminar","activity":"Caminar","unit":"min","customUnit":"","mode":"progressive","target":20,"inc":5,"every":"week","duration":"14","rest":{"mode":"weekdays","n":5,"days":[0]},"reason":"una sola línea"}]}. activityKey debe ser lagartijas, sentadillas, abdominales, plancha, caminar, correr, pasos, costal, agua, refresco, dormir o custom. unit: reps, min, km, pasos, rounds, vasos, bool o custom. mode: fixed o progressive. every: day o week. duration: 7,14,21,30,60,90 o month. rest.mode: none, every o weekdays; days usa 0=domingo a 6=sábado; para every, n es cada cuántos días descansa. Emojis permitidos: '+CC_EMOJIS.join(' ')+'. Máximos: 200 reps, 90 min, 10 km corriendo, 20000 pasos, 12 rounds, 12 vasos; plancha máximo 3 min. Usa metas moderadas muy por debajo de esos máximos. Para dormir y sin refresco usa bool.',
        window.FitIALib?{...ccContext(),materiales:FitIALib.labels(ccCurrentEquip()),ejerciciosPermitidos:ccLibrarySample(['caminar','box','fuerza','abdominales','cardio','movilidad'],{equip:ccCurrentEquip(),level:S.profile.level||'principiante',injuries:''},80)}:ccContext());
      const arr=Array.isArray(data)?data:(data.retos||data.challenges||[]);
      items=[];const seen=new Set();
      (Array.isArray(arr)?arr:[]).forEach(r=>{
        try{const c=ccNormalizeRec(r);const k=norm(c.name);if(!seen.has(k)&&items.length<5){seen.add(k);items.push(c);}}catch(_){}
      });
      if(items.length<3) throw aiFail('badjson');
      source='✨ Recomendaciones de IA basadas en tu perfil y actividad de '+CC_MONTHS[new Date().getMonth()]+'.';
    }catch(e){items=ccOfflineRecs();source=ccFallbackReason(e);}
    busy=false;accepted=new Set();ccRecs=items;draw();
  }
  generate();
  return sh;
}

/* ---------- Plan completo día por día ---------- */
function ccInjuryInfo(text) {
  const s=norm(text).trim();
  const info={
    any:!!s&&!/^(ninguna|ninguno|no|nada|sin lesiones)$/.test(s),
    knee:/rodilla|pierna|menisco|cadera|ligamento|femoral/.test(s),
    ankle:/tobillo|pie\b|pies|aquiles|talon/.test(s),
    back:/espalda|lumbar|columna|cuello|cervical/.test(s),
    shoulder:/hombro|brazo|codo|manguito|bicep|tricep/.test(s),
    wrist:/muneca|mano|dedo|pulgar/.test(s),
    unknown:false
  };
  info.unknown=info.any&&!(info.knee||info.ankle||info.back||info.shoulder||info.wrist);
  return info;
}
function ccTaskMinutes(t) {
  if(t.unit==='min')return Number(t.target)||0;
  if(t.unit==='rounds')return (Number(t.target)||0)*2;
  if(t.unit==='km')return (Number(t.target)||0)*(/corr|trot/.test(norm(t.name))?7:12);
  if(t.unit==='reps')return Math.max(1,(Number(t.target)||0)/8);
  if(t.unit==='pasos')return (Number(t.target)||0)/150;
  if(t.unit==='custom'&&/seg/.test(norm(t.customUnit)))return (Number(t.target)||0)/60;
  if(t.category==='agua'||t.category==='habitos')return 0;
  if(t.unit==='bool')return 0;
  return 2;
}
const CC_LIB_CACHE = new Map();
function ccCurrentEquip() {
  if (!window.FitIALib) return ['costal'];
  const saved=FitIALib.savedEquip();
  if(saved)return saved;
  return FitIALib.expandEquip(['costal']);
}
function ccLibPool(category,cfg) {
  const L=window.FitIALib;
  if(!L||!L.loaded)return [];
  const eq=L.expandEquip(cfg.equip||[]);
  const level=cfg.level||S.profile.level||'principiante';
  const key=category+'|'+eq.join(',')+'|'+level;
  if(!CC_LIB_CACHE.has(key)){
    const pool=L.list.filter(e=>{
      if(e.n.length>80||!L.safeFor(e,{equip:eq,level})||ccUnsafe(e.n))return false;
      if(level==='principiante'&&e.lvl!=='principiante')return false;
      if(/nocturna|matutina|chaleco|hacia atrás|descanso-pausa|series de 4/.test(e.n))return false;
      if(ccBodyPart(category))return window.FitIAParts&&['fuerza','calistenia'].includes(e.t)&&FitIAParts.matches(e,ccBodyPart(category));
      switch(category){
        case 'box':return e.t==='box';
        case 'caminar':case 'pasos':return e.t==='caminar'&&!/intervalos|escalones/.test(e.n);
        case 'cardio':return (e.t==='cardio'||e.t==='caminar')&&!/sprint|intenso|doble/.test(e.n);
        case 'fuerza':return ['fuerza','calistenia'].includes(e.t)&&e.m!=='Core'&&!/isométric/.test(e.n);
        case 'abdominales':return ['fuerza','calistenia'].includes(e.t)&&e.m==='Core'&&!/Rueda|colgado/.test(e.n);
        case 'movilidad':return e.t==='movilidad'||e.t==='estiramiento';
        default:return false;
      }
    });
    if(CC_LIB_CACHE.size>100)CC_LIB_CACHE.clear();
    CC_LIB_CACHE.set(key,pool);
  }
  const pool=CC_LIB_CACHE.get(key);
  return ccInjuryInfo(cfg.injuries||'').any?pool.filter(e=>!ccInjuryConflict({name:e.n,unit:'min',category},cfg)):pool;
}
function ccChallengeExercise(category,inj,cfg,variant) {
  const fallback=ccExercise(category,inj,cfg.equip,variant);
  if(ccBodyPart(category)){
    let pool=ccLibPool(category,cfg);
    if(!pool.length&&window.FitIAParts){
      const eq=window.FitIALib?FitIALib.expandEquip(cfg.equip||[]):cfg.equip||[];
      pool=EXERCISES.filter(e=>!e.xl&&['Pecho','Espalda','Piernas','Glúteos','Hombros','Brazos','Core','Calistenia'].includes(e.m)&&FitIAParts.matches(e,ccBodyPart(category))&&(!window.FitIALib||FitIALib.safeFor(e,{...cfg,equip:eq}))&&!ccInjuryConflict({name:e.n,unit:'reps',category},cfg));
    }
    if(pool.length){
      let part=ccBodyPart(category);
      if(['full','bp_full','bp_upper','bp_lower','bp_push','bp_pull','bp_legs','pecho','espalda','piernas','brazos','hombro','abdomen'].includes(part)){
        const subs=FitIAParts.partsOf(part);
        const major=part==='full'||part==='bp_full'?subs.slice(0,9):subs;
        for(let j=0;j<major.length;j++){
          const k=major[(Math.abs(variant)+j)%major.length];
          // El grupo ya está filtrado; toma el primer subgrupo disponible.
          const sub=pool.length>3000?null:pool.filter(e=>FitIAParts.tags(e).includes(k));
          if(sub){
            if(sub.length){pool=sub;break;}
          }else{
            const cached=ccBodySubpools(category,cfg,pool);
            if(cached.has(k)){pool=cached.get(k);break;}
          }
        }
      }
      const e=pool[(Math.abs(variant)*37+Math.floor(pool.length/3))%pool.length];
      const timed=window.FitIABlocks&&FitIABlocks.isReps?!FitIABlocks.isReps({name:e.n,mbType:'a'}):/plancha|isométr/i.test(e.n);
      return {name:e.n,unit:timed?'min':'reps',category};
    }
    return {name:'Movilidad suave de '+String((CC_AREAS.find(a=>a[0]===category)||[0,'la zona elegida'])[1]).toLowerCase(),unit:'min',category,gentle:true};
  }
  if(inj.any)return fallback;
  const pool=ccLibPool(category,cfg);
  if(!pool.length||category==='pasos'||variant%4===3)return fallback;
  const equipped=pool.filter(e=>e.eq.length);
  const list=equipped.length&&variant%2===0?equipped:pool;
  const e=list[(Math.abs(variant)*37+Math.floor(list.length/3))%list.length];
  let unit='min';
  if(category==='box')unit='rounds';
  else if(category==='fuerza'||category==='abdominales')unit=/^(Plancha|Hollow hold|Sentadilla en pared)/.test(e.n)?'min':'reps';
  return {name:e.n,unit,category};
}

const CC_SUBPOOLS=new WeakMap();
function ccBodySubpools(category,cfg,pool){
 let m=CC_SUBPOOLS.get(pool);
 if(!m){m=new Map();pool.forEach(e=>FitIAParts.tags(e).forEach(k=>{if(!m.has(k))m.set(k,[]);m.get(k).push(e);}));CC_SUBPOOLS.set(pool,m);}
 return m;
}
function ccExercise(category,inj,eq,variant) {
  const lower=inj.knee||inj.ankle;
  const upper=inj.shoulder||inj.wrist;
  const weights=eq.includes('mancuernas')||eq.includes('gym');
  if(inj.unknown) {
    if(category==='agua')return {name:'Tomar agua durante el día',unit:'vasos',category};
    if(category==='habitos')return {name:'Incluir fruta o verdura en una comida',unit:'bool',category};
    return {name:'Movilidad suave y respiración sin dolor',unit:'min',category,gentle:true};
  }
  switch(category){
    case 'box':
      if(upper)return {name:'Trabajo suave de desplazamientos de box',unit:'min',category};
      if(eq.includes('costal')&&!lower&&variant%2===0)return {name:'Costal: técnica suave sin contacto',unit:'rounds',category};
      return {name:variant%2?'Sombra de box: jab y defensa':'Sombra de box: técnica sin contacto',unit:'rounds',category};
    case 'caminar':
      return {name:lower?'Marcha sentado a ritmo cómodo':'Caminata a ritmo cómodo',unit:'min',category};
    case 'pasos':
      return lower?{name:'Marcha sentado a ritmo cómodo',unit:'min',category}:{name:'Caminar y acumular pasos',unit:'pasos',category};
    case 'cardio':
      return {name:lower?'Cardio suave sentado':eq.includes('cuerda')&&variant%2===0?'Cuerda suave con pausas':'Cardio de bajo impacto: marcha y baile',unit:'min',category};
    case 'fuerza':
      if(lower)return upper?{name:'Abdominales suaves y respiración',unit:'reps',category}:{name:'Movilidad de brazos en posición cómoda',unit:'min',category};
      if(inj.back)return {name:'Sentarse y levantarse de una silla con control',unit:'reps',category};
      if(upper)return {name:'Sentadillas controladas',unit:'reps',category};
      return {name:weights?(variant%2?'Remo ligero con mancuernas o polea':'Sentadilla goblet ligera'):(variant%2?'Lagartijas inclinadas en la pared':'Sentadillas controladas'),unit:'reps',category};
    case 'abdominales':
      if(inj.back)return {name:'Respiración y activación suave del abdomen',unit:'min',category};
      return variant%2&&!upper&&!inj.knee?{name:'Plancha con rodillas apoyadas',unit:'min',category}:{name:'Dead bug controlado',unit:'reps',category};
    case 'movilidad':
      return {name:upper?'Movilidad suave de cadera y piernas':lower?'Movilidad suave de parte superior':'Movilidad y estiramientos suaves',unit:'min',category};
    case 'agua':return {name:'Tomar agua durante el día',unit:'vasos',category};
    case 'habitos':return {name:variant%2?'Incluir verduras en la comida':'Comer una fruta durante el día',unit:'bool',category};
    default:return {name:'Caminata a ritmo cómodo',unit:'min',category:'caminar'};
  }
}
function ccFillTask(t,minutes,f,variant) {
  const m=Math.max(1,minutes);
  if(t.unit==='min'){
    t.target=/plancha/.test(norm(t.name))?Math.min(3,Math.round(.5*f*10)/10):Math.max(1,Math.floor(m));
  }else if(t.unit==='rounds'){
    t.target=Math.max(1,Math.min(12,Math.floor(m/2)));
    if(m<2){t.unit='min';t.target=1;}
  }else if(t.unit==='pasos'){
    t.target=clamp(Math.floor(m*150/100)*100,100,20000);
  }else if(t.unit==='reps'){
    t.target=Math.max(3,Math.min(60,Math.floor(Math.min(m,8)*4*f)));
  }else if(t.unit==='vasos')t.target=8;
  else if(t.unit==='bool')t.target=1;
  return t;
}
function ccIsDeload(i,duration) {
  if(duration<7)return false;
  const p=(i+1)%14;
  if(duration<14)return i===4;
  // Hace más ligero el final de cada segunda semana, y una semana ligera al final de cada bloque de 4.
  return p===13||p===12||((i%28)>=24&&(i%28)<=26);
}
function ccLocalPlan(cfg,variant=0) {
  const inj=ccInjuryInfo(cfg.injuries);
  const exercise=cfg.areas.filter(a=>a!=='agua'&&a!=='habitos');
  const habits=cfg.areas.filter(a=>a==='agua'||a==='habitos');
  const plan=[];
  for(let i=0;i<cfg.duration;i++){
    const date=addDays(cfg.start,i);
    const rest=ccRestRule(cfg.rest,i,date);
    if(rest){plan.push({rest:true,deload:false,note:'Descansa, come bien y duerme tus horas.',tasks:[]});continue;}
    const deload=ccIsDeload(i,cfg.duration);
    const week=Math.floor(i/7);
    const progress=Math.min(1,.75+week*.05);
    const factor=deload?progress*.7:progress;
    const tasks=[];
    if(exercise.length){
      const count=Math.min(exercise.length,cfg.minutes>=15?2:1);
      const chosen=Array.from({length:count},(_,j)=>exercise[(i+variant+j)%exercise.length]);
      const usable=cfg.minutes>=10?cfg.minutes-Math.max(1,Math.floor(cfg.minutes*.15)):cfg.minutes;
      chosen.forEach((a,j)=>{
        const t=ccChallengeExercise(a,inj,cfg,i+variant+j);
        const share=(usable*factor*ccLevelFactor(cfg.level)/1.4)/count;
        // Asigna tiempo creciente sin superar los minutos disponibles.
        const allocated=Math.max(1,Math.floor(usable*factor/count));
        ccFillTask(t,allocated,ccLevelFactor(cfg.level)*factor,i+variant);
        tasks.push(t);
      });
    }
    habits.forEach((a,j)=>tasks.push(ccFillTask(ccExercise(a,inj,cfg.equip,i+variant+j),1,1,i+variant)));
    plan.push({rest:false,deload,note:exercise.length?(deload?'Día ligero: baja la intensidad y cuida la técnica. ':'')+'Incluye calentamiento y enfriamiento dentro de tus '+cfg.minutes+' min. Detente si sientes dolor.':'Mantén este hábito de forma constante.',tasks});
  }
  if(plan.length&&plan.every(d=>d.rest)){
    const copy=Object.assign({},cfg,{rest:{mode:'none',n:5,days:[]}});
    const p=ccLocalPlan(copy,variant);
    return p;
  }
  return plan;
}
function ccInjuryConflict(t,cfg) {
  const inj=ccInjuryInfo(cfg.injuries),s=norm(t.name);
  if(!inj.any)return false;
  if(inj.unknown&&t.unit!=='bool'&&t.category!=='agua'&&t.unit!=='vasos')return !/suave|respir|movilidad/.test(s);
  if((inj.knee||inj.ankle)&&/corr|trot|salt|cuerda|burpee|sentad|zancad|estocad|mountain|sprint/.test(s))return true;
  if((inj.shoulder||inj.wrist)&&/lagart|flexione|costal|plancha|press|burpee|shadowbox.*|sombra de box/.test(s))return true;
  if(inj.back&&/peso muerto|crunch|abdominal completo|burpee|giro ruso|russian/.test(s))return true;
  return false;
}
function ccSanitizeTask(raw,notes,cfg=null) {
  if(!raw||typeof raw!=='object')throw new Error('Actividad inválida.');
  const t={name:String(raw.name||'').trim().slice(0,100),unit:String(raw.unit||''),customUnit:String(raw.customUnit||'').trim().slice(0,20),target:Number(raw.target)};
  if(CC_AREAS.some(a=>a[0]===raw.category))t.category=raw.category;
  if(!t.name||!CC_UNITS.some(u=>u[0]===t.unit))throw new Error('Cada actividad necesita un nombre y una unidad.');
  if(t.unit==='custom'&&!t.customUnit)throw new Error('Escribe la unidad personalizada.');
  if(ccUnsafe(t.name+' . '+t.customUnit))throw new Error(CC_UNSAFE_MSG);
  if(t.unit==='bool'){t.target=1;return t;}
  if(raw.target===''||!Number.isFinite(t.target)||t.target<=0)throw new Error('Escribe una meta mayor que cero.');
  const [mn,mx]=ccRange(t);
  if(t.target<mn||t.target>mx){t.target=clamp(t.target,mn,mx);notes.push('Ajustamos algunas metas a rangos seguros.');}
  t.target=clamp(ccCleanNum(t.target,t),mn,mx);
  if(cfg&&ccInjuryConflict(t,cfg))throw new Error('Esta actividad puede afectar la zona que quieres cuidar. Elige una alternativa.');
  if(cfg&&/costal/.test(norm(t.name))&&!cfg.equip.includes('costal'))throw new Error('No tienes costal seleccionado.');
  if(cfg&&/cuerda/.test(norm(t.name))&&!cfg.equip.includes('cuerda'))throw new Error('No tienes cuerda seleccionada.');
  if(cfg&&/mancuern|goblet/.test(norm(t.name))&&!cfg.equip.includes('mancuernas')&&!cfg.equip.includes('gym'))throw new Error('No tienes pesas seleccionadas.');
  if(cfg&&window.FitIALib){
    const lib=exByName(t.name);
    if(lib&&(!FitIALib.equipOk(lib,{equip:cfg.equip})||!FitIALib.levelOk(lib,cfg)))throw new Error('Este ejercicio no corresponde a tus materiales o a tu nivel.');
    if(lib&&lib.n!==t.name)t.name=lib.n;
  }
  return t;
}
function ccPlanTime(day) {
  return (day.tasks||[]).reduce((sum,t)=>sum+((t.category==='pasos')?ccTaskMinutes(t):ccTaskMinutes(t)),0);
}
function ccNormalizePlan(data,cfg,local) {
  const arr=data&&(data.dias||data.days);
  if(!Array.isArray(arr)||!arr.length)throw aiFail('badjson');
  const notes=[];let valid=0;
  const cfgSafe=cfg;
  const plan=local.map((fallback,i)=>{
    const raw=arr.find(d=>d&&Number(d.dia||d.day)===i+1);
    if(!raw)return JSON.parse(JSON.stringify(fallback));
    const date=addDays(cfg.start,i);
    if(ccRestRule(cfg.rest,i,date)&&local.some(d=>!d.rest)&&!ccAllRest(cfg))return {rest:true,deload:false,note:'Descansa, come bien y duerme tus horas.',tasks:[]};
    if(raw.rest===true){
      // Respeta la elección del usuario de no tener descansos fijos.
      if(cfg.rest.mode==='none')return JSON.parse(JSON.stringify(fallback));
      valid++;return {rest:true,deload:false,note:'Descansa, come bien y duerme tus horas.',tasks:[]};
    }
    try{
      if(!Array.isArray(raw.tasks)||!raw.tasks.length||raw.tasks.length>5)throw new Error('tasks');
      if(ccUnsafe(raw.note||''))throw new Error('unsafe');
      const day={rest:false,deload:!!raw.deload||!!fallback.deload,note:String(raw.note||fallback.note||'').slice(0,180),
        tasks:raw.tasks.map(t=>ccSanitizeTask(t,notes,cfgSafe))};
      if(ccPlanTime(day)>cfg.minutes+1)throw new Error('time');
      valid++;return day;
    }catch(_){notes.push('Ajustamos algunos días para respetar tu tiempo y tu seguridad.');return JSON.parse(JSON.stringify(fallback));}
  });
  if(valid<Math.max(1,Math.ceil(local.length*.5)))throw aiFail('badjson');
  if(plan.every(d=>d.rest))throw aiFail('badjson');

  // Asegura que los días ligeros reduzcan la carga respecto a días anteriores.
  plan.forEach((d,i)=>{
    if(!d.deload||d.rest)return;
    const previous=plan.slice(0,i).reverse().find(p=>!p.rest&&!p.deload);
    if(!previous)return;
    d.tasks.forEach(t=>{
      if(t.unit==='bool'||t.category==='agua'||t.category==='habitos')return;
      const same=previous.tasks.find(p=>p.unit===t.unit&&(p.category&&t.category?p.category===t.category:norm(p.name)===norm(t.name)));
      if(same){
        const [mn]=ccRange(t);
        const reduced=clamp(ccCleanNum(same.target*.75,t),mn,ccRange(t)[1]);
        if(t.target>reduced)t.target=reduced;
      }
    });
  });
  return {plan,notes:[...new Set(notes)]};
}
function ccAllRest(cfg) {
  for(let i=0;i<cfg.duration;i++)if(!ccRestRule(cfg.rest,i,addDays(cfg.start,i)))return false;
  return true;
}

function ccOpenAI() {
  const level=norm(S.profile.level||'principiante');
  const sh=openSheet('✨ Reto con IA','<form id="ccaForm" novalidate>'+
    '<p class="small muted">Elige tus opciones y arma un plan día por día. Podrás revisar y editar cada día antes de empezar.</p>'+
    '<div class="cc-fields"><div><label class="f" for="ccaDuration">Duración</label><select class="inp" id="ccaDuration">'+ccDurationOptions('14')+'</select></div>'+
    '<div><label class="f" for="ccaStart">Fecha de inicio</label><input class="inp" type="date" id="ccaStart" min="'+dkey()+'" value="'+dkey()+'"></div></div>'+
    '<label class="f">¿En qué quieres trabajar?</label><div class="cc-wrap" id="ccaAreas">'+CC_AREAS.filter(([k])=>!ccBodyPart(k)||['pecho','espalda','piernas','brazos','hombro','abdomen','bp_full'].includes(ccBodyPart(k))).map(([k,l])=>'<button type="button" class="chip '+(['box','caminar'].includes(k)?'on':'')+'" data-area="'+k+'" aria-pressed="'+(['box','caminar'].includes(k))+'">'+esc(l)+'</button>').join('')+'</div>'+
    '<details style="margin:8px 0"><summary>Todas las partes del cuerpo y agrupaciones</summary><div class="cc-wrap">'+CC_AREAS.filter(([k])=>ccBodyPart(k)&&!['pecho','espalda','piernas','brazos','hombro','abdomen','bp_full'].includes(ccBodyPart(k))).map(([k,l])=>'<button type="button" class="chip" data-area="'+k+'" aria-pressed="false">'+esc(l)+'</button>').join('')+'</div></details>'+
    '<div class="cc-fields"><div><label class="f" for="ccaLevel">Nivel</label><select class="inp" id="ccaLevel">'+['principiante','intermedio','avanzado'].map(l=>ccOption(l,l[0].toUpperCase()+l.slice(1),level)).join('')+'</select></div>'+
    '<div><label class="f" for="ccaMinutes">Minutos disponibles al día</label><input class="inp" id="ccaMinutes" type="number" min="5" step="1" value="20"></div></div>'+
    (window.FitIALib?'<label class="f">Materiales disponibles</label>'+FitIALib.selector('ccaEquip',ccCurrentEquip()):('<label class="f">Equipo</label><div class="cc-wrap" id="ccaEquip">'+EQUIPS.map(([k,l])=>'<button type="button" class="chip '+(k==='costal'?'on':'')+'" data-equip="'+k+'" aria-pressed="'+(k==='costal')+'">'+esc(l)+'</button>').join('')+'</div>'))+
    '<label class="f">Lesiones o zonas que quieres cuidar</label><div class="cc-wrap" id="ccaInjuries">'+[['rodillas','Rodillas'],['espalda','Espalda'],['hombros','Hombros'],['muñecas','Muñecas'],['tobillos','Tobillos'],['cadera','Cadera']].map(([k,l])=>'<button type="button" class="chip" data-injury="'+k+'" aria-pressed="false">'+l+'</button>').join('')+'</div>'+
    '<input class="inp" id="ccaInjuryText" maxlength="160" placeholder="Otra lesión o detalle (opcional)" style="margin-top:6px" aria-label="Otra lesión o detalle">'+
    ccRestHtml({mode:'weekdays',n:5,days:[0,3]},'cca')+
    '<div id="ccaMsg" class="cc-msg hidden" role="alert"></div>'+
    '<div class="cc-sticky"><button class="btn primary block" type="submit" id="ccaGenerate">✨ Generar reto con IA</button></div></form>');
  const el=sh.el;
  $$('[data-area],[data-equip],[data-injury]',el).forEach(b=>b.onclick=()=>{
    const on=!b.classList.contains('on');
    if(b.dataset.equip==='nada'&&on)$$('[data-equip]',el).forEach(x=>{x.classList.remove('on');x.setAttribute('aria-pressed','false');});
    if(b.dataset.equip&&b.dataset.equip!=='nada'&&on){const n=$('[data-equip="nada"]',el);n.classList.remove('on');n.setAttribute('aria-pressed','false');}
    b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
  });
  if(window.FitIALib){FitIALib.bindSelector($('#ccaEquip',el));FitIALib.ensure();}
  const getRest=ccBindRest(el);
  $('#ccaForm',el).onsubmit=async ev=>{
    ev.preventDefault();
    const msg=$('#ccaMsg',el);
    const fail=t=>{msg.textContent=t;msg.classList.remove('hidden');};
    try{
      const start=$('#ccaStart',el).value;
      if(!ccValidDate(start)||start<dkey()||ccDiff(dkey(),start)>730)throw new Error('Elige hoy o una fecha futura válida.');
      const areas=$$('[data-area].on',el).map(b=>b.dataset.area);
      if(!areas.length)throw new Error('Elige al menos un área para trabajar.');
      let minutes=Number($('#ccaMinutes',el).value);
      if(!Number.isFinite(minutes)||minutes<5)throw new Error('Indica al menos 5 minutos al día.');
      const notes=[];
      if(minutes>90){minutes=90;$('#ccaMinutes',el).value=90;notes.push('Limitamos la sesión a 90 minutos para cuidar tu energía.');}
      let equip=window.FitIALib?FitIALib.selected($('#ccaEquip',el)):$$('[data-equip].on',el).map(b=>b.dataset.equip);
      if(!equip.length)equip=['nada'];
      const injuries=$$('[data-injury].on',el).map(b=>b.dataset.injury).concat($('#ccaInjuryText',el).value.trim()).filter(Boolean).join(', ');
      const durationKey=$('#ccaDuration',el).value;
      const cfg={start,durationKey,duration:ccDuration(durationKey,start),areas,level:$('#ccaLevel',el).value,minutes,equip,injuries,rest:getRest()};
      if(ccAllRest(cfg))notes.push('Los días disponibles coincidían con tus descansos; dejamos actividad suave para que el reto tenga contenido.');
      const btn=$('#ccaGenerate',el);
      if(btn.disabled)return;
      btn.disabled=true;btn.textContent='Creando tu reto…';
      try{
        const result=await ccGeneratePlan(cfg,0);
        if(!el.isConnected)return;
        result.notes=[...notes,...result.notes];
        ccPreview(result,cfg);
      }finally{btn.disabled=false;btn.textContent='✨ Generar reto con IA';}
    }catch(e){fail(e.message||'Revisa las opciones.');}
  };
}
function ccLibrarySample(areas,cfg,limit=120) {
  const out=[],seen=new Set();
  const groups=areas.map(a=>{
    const p=ccLibPool(a,cfg).slice();
    for(let i=p.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[p[i],p[j]]=[p[j],p[i]];}
    return p;
  }).filter(p=>p.length);
  for(let i=0;out.length<limit&&groups.some(g=>g.length>i);i++){
    for(const g of groups){
      const e=g[i];if(!e)continue;
      const fam=FitIALib.family(e.n);
      if(!seen.has(fam)){seen.add(fam);out.push({nombre:e.n,tipo:e.t});if(out.length>=limit)break;}
    }
  }
  return out;
}
async function ccGeneratePlan(cfg,variant=0) {
  if(window.FitIALib)await FitIALib.ensure();
  const local=ccLocalPlan(cfg,variant);
  try{
    const data=await ccAI(
      'Respeta todas las partes del cuerpo elegidas en opciones.areas: las categorías part: corresponden a esas partes y cada una debe entrenarse con ejercicios de esa zona. No omitas pecho. La fuerza se hace por repeticiones; usa tiempo solo para isométricos, cardio y movilidad. Crea un reto completo día por día en español de México para un adolescente. Combina las áreas elegidas, alternando actividades. Incluye progresión gradual y días ligeros de descarga. Respeta estrictamente descansos, minutos disponibles, equipo y lesiones. Solo box sin contacto ni sparring. Para los ejercicios físicos usa preferentemente nombres exactos de ejerciciosPermitidos; esos ejercicios respetan los materiales disponibles. Varía los ejercicios entre días. Nunca ayunos, restricciones alimentarias, metas de calorías ni ejercicios al fallo. Si config.rest.mode es none no pongas días de descanso, usa días ligeros. ' +
      'Responde SOLO JSON compacto: {"titulo":"...","emoji":"🥊","dias":[{"dia":1,"rest":false,"deload":false,"note":"...","tasks":[{"name":"...","category":"box","unit":"rounds","customUnit":"","target":3}]}]}. ' +
      'Incluye TODOS los días numerados desde 1. category: '+CC_AREAS.map(a=>a[0]).join(', ')+'. unit: reps,min,km,pasos,rounds,vasos,bool. Usa notas muy breves. Cada round cuenta 2 minutos incluyendo pausa; cada rep aprox. 1/8 minuto; pasos 150 por minuto. Emojis permitidos: '+CC_EMOJIS.join(' ')+'. Máximo 3 minutos de plancha, 12 rounds, 90 min por sesión, 8 a 10 vasos de agua.',
      {perfil:ccContext(),opciones:cfg,materiales:window.FitIALib?FitIALib.labels(cfg.equip):cfg.equip,ejerciciosPermitidos:window.FitIALib?ccLibrarySample(cfg.areas,cfg):[],variacion:variant+1,diasDescanso:Array.from({length:cfg.duration},(_,i)=>ccRestRule(cfg.rest,i,addDays(cfg.start,i))?i+1:0).filter(Boolean)},
      cfg.duration>=60?90000:60000);
    const n=ccNormalizePlan(data,cfg,local);
    if(window.FitIAParts&&cfg.areas.some(ccBodyPart)){
      n.plan=n.plan.map((day,i)=>{
        if(day.rest||!local[i]||local[i].rest)return day;
        const expected=local[i].tasks.filter(t=>ccBodyPart(t.category));
        if(!expected.length)return day;
        const matches=t=>{
          const lib=exByName(t.name);
          return cfg.areas.some(a=>{
            const p=ccBodyPart(a);
            return p?!!lib&&FitIAParts.matches(lib,p):t.category===a;
          });
        };
        const ok=day.tasks.every(matches)&&expected.every(t=>day.tasks.some(x=>{
          const lib=exByName(x.name);return lib&&FitIAParts.matches(lib,ccBodyPart(t.category));
        }));
        if(ok)return day;
        return JSON.parse(JSON.stringify(local[i]));
      });
    }
    let name=String(data.titulo||'Mi reto con IA').trim().slice(0,60);
    if(ccUnsafe(name))name='Mi reto con IA';
    return {name:name||'Mi reto con IA',emoji:CC_EMOJIS.includes(data.emoji)?data.emoji:'🎯',plan:n.plan,source:'ai',notes:n.notes};
  }catch(e){
    const labels=cfg.areas.slice(0,2).map(a=>CC_AREAS.find(x=>x[0]===a)[1].replace(/^\S+\s/,''));
    return {name:'Reto de '+labels.join(' y ').toLowerCase(),emoji:cfg.areas.includes('box')?'🥊':'🎯',plan:local,source:'offline',notes:[ccFallbackReason(e)]};
  }
}
function ccPlanGrid(plan,dates,selected,attr='data-plan-day') {
  return '<div class="c30-grid cc-grid">'+plan.map((d,i)=>'<button type="button" class="c30-day '+(d.rest?'rest ':'')+(d.deload&&!d.rest?'deload ':'')+(selected===i?'selected':'')+'" '+attr+'="'+i+'" aria-label="Día '+(i+1)+(d.rest?', descanso':'')+'"><b>'+(d.rest?'🌿':i+1)+'</b><small>'+parseD(dates[i]).getDate()+' '+MON_ES[parseD(dates[i]).getMonth()]+'</small></button>').join('')+'</div><div class="small muted cc-legend">🌿 Descanso · Día ligero marcado en azul · Toca un día para editarlo</div>';
}
function ccDayEditor(day,date,index,cfg,onSave) {
  let draft=JSON.parse(JSON.stringify(day));
  const sh=openSheet('✏️ Día '+(index+1)+' · '+fmtShort(date),'<div id="ccDayEditor"></div>');
  const body=$('#ccDayEditor',sh.el);
  let message='';
  const collect=()=>{
    draft.rest=$('#cceRest',body).checked;
    draft.deload=$('#cceDeload',body).checked;
    draft.note=$('#cceNote',body).value;
    draft.tasks=$$('[data-task]',body).map((row,j)=>({
      ...(draft.tasks[j]&&draft.tasks[j].category?{category:draft.tasks[j].category}:{}),
      name:$('[data-t="name"]',row).value,unit:$('[data-t="unit"]',row).value,
      customUnit:$('[data-t="custom"]',row)?$('[data-t="custom"]',row).value:'',
      target:$('[data-t="target"]',row).value
    }));
  };
  const draw=()=>{
    body.innerHTML='<div class="cc-wrap"><label><input type="checkbox" id="cceRest" '+(draft.rest?'checked':'')+'> Descanso</label><label><input type="checkbox" id="cceDeload" '+(draft.deload?'checked':'')+'> Día ligero</label></div>'+
      '<div class="'+(draft.rest?'hidden':'')+'">'+draft.tasks.map((t,j)=>'<div class="card tight" data-task="'+j+'" style="margin-top:10px">'+
      '<label class="f" style="margin-top:0">Actividad</label><input class="inp" data-t="name" maxlength="100" value="'+esc(t.name)+'">'+
      '<div class="cc-fields"><div><label class="f">Cantidad</label><input class="inp" data-t="target" type="number" min="0" step="any" value="'+esc(t.target)+'" '+(t.unit==='bool'?'disabled':'')+'></div>'+
      '<div><label class="f">Unidad</label><select class="inp" data-t="unit">'+CC_UNITS.map(u=>ccOption(u[0],u[1],t.unit)).join('')+'</select></div></div>'+
      '<input class="inp '+(t.unit==='custom'?'':'hidden')+'" style="margin-top:8px" data-t="custom" maxlength="20" placeholder="Unidad personalizada" value="'+esc(t.customUnit||'')+'">'+
      '<button type="button" class="link" style="margin-top:10px" data-remove="'+j+'">Quitar actividad</button></div>').join('')+
      (draft.tasks.length<5?'<button type="button" class="btn sm block" id="cceAdd">➕ Agregar actividad</button>':'')+'</div>'+
      '<label class="f" for="cceNote">Indicaciones</label><textarea class="inp" id="cceNote" maxlength="180">'+esc(draft.note||'')+'</textarea>'+
      '<div id="cceMsg" class="cc-msg '+(message?'':'hidden')+'" role="alert">'+esc(message)+'</div>'+
      '<button type="button" class="btn primary block" id="cceSave" style="margin-top:12px">Guardar día</button>';
    $('#cceRest',body).onchange=()=>{collect();draw();};
    $('#cceDeload',body).onchange=()=>{collect();};
    $$('[data-t="unit"]',body).forEach(sel=>sel.onchange=()=>{
      collect();
      const j=+sel.closest('[data-task]').dataset.task;
      if(draft.tasks[j].unit==='bool')draft.tasks[j].target=1;
      draw();
    });
    $$('[data-remove]',body).forEach(b=>b.onclick=()=>{collect();draft.tasks.splice(+b.dataset.remove,1);draw();});
    if($('#cceAdd',body))$('#cceAdd',body).onclick=()=>{collect();draft.tasks.push({name:'',unit:'min',customUnit:'',target:5});draw();};
    $('#cceSave',body).onclick=()=>{
      try{
        collect();
        const notes=[];
        if(ccUnsafe(draft.note))throw new Error(CC_UNSAFE_MSG);
        if(draft.rest){draft.tasks=[];draft.deload=false;}
        else{
          if(!draft.tasks.length)throw new Error('Agrega una actividad o marca este día como descanso.');
          draft.tasks=draft.tasks.map(t=>ccSanitizeTask(t,notes,cfg));
        }
        if(notes.length){message=[...new Set(notes)].join(' ')+' Revisa y guarda de nuevo.';draw();return;}
        const err=onSave(draft);
        if(err)throw new Error(err);
        sh.close();
      }catch(e){message=e.message;const m=$('#cceMsg',body);m.textContent=message;m.classList.remove('hidden');}
    };
  };
  draw();
}
function ccPlanDayDetails(day) {
  if(!day)return '';
  return day.rest?'🌿 Descanso':day.tasks.map(t=>esc(t.name)+': <b>'+esc(ccTargetText(t,t.target))+'</b>').join('<br>');
}
function ccPreview(result,cfg,editing=null) {
  let draft=result, selected=0, variant=0, busy=false;
  const sh=openSheet(editing?'✏️ Editar plan con IA':'👀 Vista previa de tu reto','<div id="ccPreview"></div>');
  const body=$('#ccPreview',sh.el);
  const dates=()=>editing&&cfg.start===editing.start?ccDates(editing):Array.from({length:cfg.duration},(_,i)=>addDays(cfg.start,i));
  const draw=()=>{
    if(!sh.el.isConnected)return;
    const ds=dates();
    body.innerHTML='<div class="card"><label class="f" style="margin-top:0" for="ccpName">Nombre del reto</label><input class="inp" id="ccpName" maxlength="60" value="'+esc(draft.name)+'">'+
      '<div class="cc-wrap cc-emojis" style="margin-top:10px">'+CC_EMOJIS.map(e=>'<button type="button" class="chip '+(e===draft.emoji?'on':'')+'" data-pemoji="'+e+'" aria-label="'+e+'">'+e+'</button>').join('')+'</div>'+
      (editing?'<label class="f" for="ccpStart">Fecha de inicio</label><input class="inp" type="date" id="ccpStart" min="'+(editing.start<dkey()?editing.start:dkey())+'" value="'+esc(cfg.start)+'">':'')+
      '<div class="small muted" style="margin-top:8px">'+cfg.duration+' '+(cfg.duration===1?'día':'días')+' · '+esc(fmtShort(ds[0]))+' – '+esc(fmtShort(ds[ds.length-1]))+' · '+(draft.source==='ai'?'✨ Creado con IA':draft.source==='offline'?'Creado sin conexión':'Plan personalizado')+'</div>'+
      (cfg.injuries?'<div class="small muted" style="margin-top:4px">Zonas a cuidar: '+esc(cfg.injuries)+'. Si algo duele, detente.</div>':'')+'</div>'+
      (draft.notes&&draft.notes.length?'<div class="cc-msg" style="margin-bottom:12px">'+draft.notes.map(esc).join('<br>')+'</div>':'')+
      '<div class="card">'+ccPlanGrid(draft.plan,ds,selected)+'</div>'+
      '<div class="card" id="ccpDay"><div class="between"><h3>Día '+(selected+1)+' · '+esc(fmtDate(ds[selected]))+'</h3><button class="btn sm" id="ccpEdit">✏️ Editar día</button></div>'+
      '<div class="small" style="line-height:1.7;margin-top:8px">'+ccPlanDayDetails(draft.plan[selected])+'</div>'+
      '<div class="small muted" style="margin-top:6px">'+esc(draft.plan[selected].note||'')+'</div></div>'+
      '<div id="ccpMsg" class="cc-msg hidden" role="alert"></div>'+
      '<button class="btn primary block" id="ccpAccept" '+(busy?'disabled':'')+'>'+(editing?'Guardar cambios':'Aceptar y empezar')+'</button>'+
      (!editing?'<button class="btn block" id="ccpRegen" style="margin-top:8px" '+(busy?'disabled':'')+'>'+(busy?'Creando otro reto…':'🔄 Regenerar')+'</button><button class="btn ghost block" id="ccpBack" style="margin-top:8px">Cambiar opciones</button>':'')+
      '<div class="cc-title" style="margin-top:18px">Todos los días</div>'+
      draft.plan.map((d,i)=>'<button type="button" class="cc-plan-row" data-plan-edit="'+i+'"><b>Día '+(i+1)+' · '+esc(fmtShort(ds[i]))+(d.deload&&!d.rest?' · Ligero':'')+'</b><span>'+ccPlanDayDetails(d)+'</span></button>').join('');
    $('#ccpName',body).oninput=e=>draft.name=e.target.value;
    $$('[data-pemoji]',body).forEach(b=>b.onclick=()=>{draft.emoji=b.dataset.pemoji;$$('[data-pemoji]',body).forEach(x=>x.classList.toggle('on',x===b));});
    if($('#ccpStart',body))$('#ccpStart',body).onchange=e=>{
      const v=e.target.value;
      if(!ccValidDate(v)||(v<dkey()&&v!==editing.start)){showError('Elige una fecha de inicio válida.');e.target.value=cfg.start;return;}
      cfg.start=v;draw();
    };
    const editDay=i=>{
      if(busy)return;
      selected=i;
      ccDayEditor(draft.plan[i],ds[i],i,cfg,d=>{
        if(d.rest&&draft.plan.every((p,j)=>j===i||p.rest))return 'El reto necesita al menos un día activo.';
        draft.plan[i]=d;draw();
      });
    };
    $$('[data-plan-day]',body).forEach(b=>b.onclick=()=>editDay(+b.dataset.planDay));
    $$('[data-plan-edit]',body).forEach(b=>b.onclick=()=>editDay(+b.dataset.planEdit));
    $('#ccpEdit',body).onclick=()=>editDay(selected);
    if($('#ccpBack',body))$('#ccpBack',body).onclick=()=>sh.close();
    if($('#ccpRegen',body))$('#ccpRegen',body).onclick=async()=>{
      if(busy)return;
      busy=true;variant++;draw();
      try{draft=await ccGeneratePlan(cfg,variant);selected=0;}
      catch(e){draft.notes=['No se pudo regenerar. Conservamos tu plan anterior.'];}
      busy=false;draw();
    };
    $('#ccpAccept',body).onclick=()=>{
      if(busy)return;
      try{
        draft.name=$('#ccpName',body).value.trim().slice(0,60);
        if(!draft.name)throw new Error('Ponle un nombre a tu reto.');
        if(ccUnsafe(draft.name))throw new Error(CC_UNSAFE_MSG);
        if(!editing&&cfg.start<dkey())throw new Error('La fecha de inicio ya pasó. Vuelve a las opciones para elegir otra.');
        if(!editing){
          ccAddChallenge({name:draft.name,emoji:draft.emoji,activity:'Plan con IA',activityKey:'custom',unit:'custom',customUnit:'actividades',
            target:1,mode:'fixed',inc:0,every:'day',start:cfg.start,duration:cfg.duration,durationKey:cfg.durationKey,
            rest:cfg.rest,plan:draft.plan,planConfig:JSON.parse(JSON.stringify(cfg)),source:draft.source});
        }else{
          const current=ccGet(editing.id);if(!current)throw new Error('Este reto ya no existe.');
          const next=JSON.parse(JSON.stringify(current));
          const before=ccDates(current);
          next.name=draft.name;next.emoji=draft.emoji;next.start=cfg.start;next.plan=draft.plan;
          if(cfg.start!==current.start){
            next.skipped=[];if(next.status==='paused')next.pauseSince=dkey();
            const after=ccDates(next);
            next.logs={};next.awarded=[];
            before.forEach((d,i)=>{
              if(current.logs&&current.logs[d]!==undefined)next.logs[after[i]]=current.logs[d];
              if((current.awarded||[]).includes(d))next.awarded.push(after[i]);
            });
          }
          next.planConfig=JSON.parse(JSON.stringify(cfg));
          S.customChallenges[S.customChallenges.findIndex(c=>c.id===current.id)]=next;
          const s=ccStats(next);
          if(s.total&&s.done===s.total)ccFinish(next,'completed');
          else if(next.status==='active'&&dkey()>s.end){ccFinish(next,'expired');next.endedAt=s.end;}
          save();
          if(next.result==='completed'){ccOpenList();ccCelebrate(next);ccRefresh();return;}
          toast('Cambios guardados ✅');
        }
        ccOpenList();ccRefresh();
      }catch(e){showError(e.message);}
    };
  };
  function showError(t){const m=$('#ccpMsg',body);m.textContent=t;m.classList.remove('hidden');}
  draw();
}
function ccEditPlan(c) {
  const cfg=JSON.parse(JSON.stringify(c.planConfig||{start:c.start,duration:c.duration,durationKey:c.durationKey,rest:c.rest,areas:[],equip:[],injuries:'',minutes:90}));
  cfg.start=c.start;
  ccPreview({name:c.name,emoji:c.emoji,plan:JSON.parse(JSON.stringify(c.plan)),source:c.source||'ai',notes:[]},cfg,c);
}

/* ---------- Eventos ---------- */
document.addEventListener('click',async ev=>{
  const b=ev.target.closest('[data-cc]');
  if(!b)return;
  const act=b.dataset.cc,c=b.dataset.id?ccGet(b.dataset.id):null,date=b.dataset.date;
  if(act==='new'){ccEdit();return;}
  if(act==='ai'){ccOpenAI();return;}
  if(act==='recs'){ccOpenRecs();return;}
  if(!c)return;
  if(act==='day'){ccOpenDay(c,date);return;}
  if(act==='edit'){ccEdit(c.id);return;}
  if(act==='log'){
    const box=b.closest('[data-cc-check]');
    ccLog(c,date,$$('[data-cc-val]',box).map(x=>x.value));return;
  }
  if(act==='bool'){
    const i=ccDates(c).indexOf(date);
    if(ccDone(c,i,date)){
      delete c.logs[date];save();
      if(ccDaySheet){const d=ccDaySheet;ccDaySheet=null;d.close();}
      ccRefresh();
    }else ccLog(c,date,[1]);
    return;
  }
  if(act==='unlog'){
    delete c.logs[date];save();
    if(ccDaySheet){const d=ccDaySheet;ccDaySheet=null;d.close();}
    ccRefresh();return;
  }
  if(act==='pause'){
    if(c.status==='paused'){ccCommitPause(c);c.status='active';toast('Reto reanudado ▶️');}
    else if(c.status==='active'){
      c.status='paused';
      const today=dkey(),i=ccDates(c).indexOf(today);
      c.pauseSince=i>=0&&ccDone(c,i,today)?addDays(today,1):today;
      toast('Reto en pausa ⏸️');
    }
    save();ccRefresh();return;
  }
  if(act==='end'){
    if(await confirmBox('¿Terminar el reto <b>'+esc(c.name)+'</b>? Guardaremos tus resultados en Completados.','Terminar')){
      ccFinish(c,'ended');save();ccRefresh();
    }
    return;
  }
  if(act==='delete'){
    if(await confirmBox('¿Eliminar el reto <b>'+esc(c.name)+'</b> y todos sus registros? No se puede deshacer.','Eliminar')){
      S.customChallenges=S.customChallenges.filter(x=>x.id!==c.id);save();ccRefresh();
    }
    return;
  }
  if(act==='repeat'){
    const copy=JSON.parse(JSON.stringify(c));
    copy.start=dkey();
    if(copy.durationKey==='month')copy.duration=ccMonthDays(copy.start);
    if(c.plan){
      copy.id=uid();copy.status='active';copy.logs={};copy.awarded=[];copy.skipped=[];
      delete copy.xpCount;delete copy.result;delete copy.endedAt;delete copy.celebrated;delete copy.pauseSince;
      // Abre la vista previa del plan repetido antes de guardarlo.
      const cfg=JSON.parse(JSON.stringify(c.planConfig||{areas:[],equip:[],injuries:''}));
      cfg.start=copy.start;cfg.duration=copy.duration;
      let plan=copy.plan;
      if(plan.length<cfg.duration||plan.length>cfg.duration){
        const base=plan.slice();
        plan=Array.from({length:cfg.duration},(_,i)=>JSON.parse(JSON.stringify(base[i%base.length])));
      }
      if(plan.every(d=>d.rest))plan[0]=JSON.parse(JSON.stringify(baseSafe()));
      ccPreview({name:copy.name,emoji:copy.emoji,plan,source:copy.source||'ai',notes:[]},cfg);
      return;
    }
    ['id','status','logs','awarded','skipped','xpCount','result','endedAt','celebrated','pauseSince','createdAt'].forEach(k=>delete copy[k]);
    ccEdit(null,copy);
  }
  function baseSafe(){return {rest:false,deload:false,note:'',tasks:[{name:'Movilidad suave',unit:'min',target:5,category:'movilidad'}]};}
});

if(Array.isArray(EXTRA_BADGES)){
  EXTRA_BADGES.push(
    {id:'eb_cc_create',e:'🛠️',n:'Creador de retos',d:'Crea tu primer reto personalizado',ok:()=>!!(S.customChallengeBadges&&S.customChallengeBadges.created)||ccList().length>0},
    {id:'eb_cc_done',e:'🏆',n:'Reto propio completado',d:'Completa un reto que tú creaste',ok:()=>!!(S.customChallengeBadges&&S.customChallengeBadges.completed)||ccList().some(c=>c.result==='completed')}
  );
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){ccSync();}});
if(ccList().length)render();
