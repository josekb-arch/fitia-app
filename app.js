'use strict';
/* ===================== FitIA · app ===================== */
const APP_VERSION = '2.0.31';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, d = 0) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r0 = (n) => Math.round(n);
const r1 = (n) => Math.round(n * 10) / 10;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = (n) => String(n).padStart(2, '0');
const dkey = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseD = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseD(k); d.setDate(d.getDate() + n); return dkey(d); };
const DAYS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MON_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function fmtDate(k) {
  const t = dkey();
  if (k === t) return 'Hoy';
  if (k === addDays(t, -1)) return 'Ayer';
  if (k === addDays(t, 1)) return 'Mañana';
  const d = parseD(k); return DAYS_ES[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + MON_ES[d.getMonth()];
}
const fmtShort = (k) => { const d = parseD(k); return d.getDate() + ' ' + MON_ES[d.getMonth()]; };
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const MEALS = [['desayuno', 'Desayuno', '🌅'], ['comida', 'Comida', '🍲'], ['cena', 'Cena', '🌙'], ['snacks', 'Snacks', '🍎']];
const mealName = (m) => (MEALS.find(x => x[0] === m) || MEALS[3])[1];
function defaultMeal() { const h = new Date().getHours(); return h < 11 ? 'desayuno' : h < 17 ? 'comida' : h < 21 ? 'cena' : 'snacks'; }

/* ---------- storage ---------- */
const LS_KEY = 'fitia_data_v1';
const LS_APIKEY = 'fitia_openai_key';
const DEFAULTS = () => ({
  v: 1, onboarded: false,
  profile: { name: '', age: '', sex: 'm', weight: '', height: '', activity: 1.55, level: 'principiante' },
  goal: { type: 'mantener', targetWeight: '' },
  foods: {},        // date -> [entry]
  water: {},        // date -> ml
  waterGoal: 2000,
  sleep: {}, steps: {},
  weights: [],      // [{d, kg}]
  measures: [],     // [{d, cintura, pecho, brazo, cadera, muslo, cuello}]
  routines: [], workouts: [],
  customFoods: [], recipes: [], favorites: [], recents: [],
  chat: [], mealPlan: null,
  settings: { theme: 'dark', sound: true, voice: true, reminders: { on: false, comida: ['08:30', '14:30', '20:30'], agua: true, aguaCada: 2, aguaDesde: '09:00', aguaHasta: '21:00', entrenar: '17:00', entrenarOn: true } },
  badgesSeen: [], lastRemind: {},
});
let S = load();
function load() {
  try { const raw = localStorage.getItem(LS_KEY); if (raw) return merge(DEFAULTS(), JSON.parse(raw)); } catch (e) { console.warn(e); }
  return DEFAULTS();
}
function merge(base, obj) {
  for (const k in obj) {
    if (obj[k] && typeof obj[k] === 'object' && !Array.isArray(obj[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], obj[k]);
    else base[k] = obj[k];
  }
  return base;
}
function save() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(S)); }
  catch (e) { toast('No se pudo guardar: almacenamiento lleno'); }
  if (typeof scheduleMirror === 'function') scheduleMirror();
  if (typeof cloudMarkChanged === 'function') { cloudMarkLocalTime(); cloudMarkChanged(); }
  if (window.FitIAMenu && S && S.menus) FitIAMenu.scheduleSync();
}

/* ---------- IndexedDB (fotos) ---------- */
const IDB = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const rq = indexedDB.open('fitia', 1);
      rq.onupgradeneeded = () => { rq.result.createObjectStore('photos', { keyPath: 'id' }); };
      rq.onsuccess = () => { this.db = rq.result; res(this.db); };
      rq.onerror = () => rej(rq.error);
    });
  },
  async all() { const db = await this.open(); return new Promise((res, rej) => { const r = db.transaction('photos').objectStore('photos').getAll(); r.onsuccess = () => res(r.result.sort((a, b) => a.d.localeCompare(b.d))); r.onerror = () => rej(r.error); }); },
  async put(p) { const db = await this.open(); return new Promise((res, rej) => { const r = db.transaction('photos', 'readwrite').objectStore('photos').put(p); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); },
  async del(id) { const db = await this.open(); return new Promise((res) => { const r = db.transaction('photos', 'readwrite').objectStore('photos').delete(id); r.onsuccess = () => res(); }); },
  async clear() { const db = await this.open(); return new Promise((res) => { const r = db.transaction('photos', 'readwrite').objectStore('photos').clear(); r.onsuccess = () => res(); }); },
};

/* ---------- UI helpers ---------- */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); }
let sheetStack = [];
function openSheet(title, bodyHtml, opts = {}) {
  const root = $('#sheetRoot');
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  const sh = document.createElement('div'); sh.className = 'sheet';
  sh.innerHTML = '<div class="handle"></div><header><h2>' + title + '</h2><button class="x" aria-label="Cerrar">✕</button></header><div class="body">' + bodyHtml + '</div>' + (opts.footer ? '<footer>' + opts.footer + '</footer>' : '');
  root.append(bg, sh);
  const close = () => { bg.remove(); sh.remove(); sheetStack = sheetStack.filter(x => x !== close); if (opts.onClose) opts.onClose(); };
  bg.onclick = close; $('.x', sh).onclick = close;
  sheetStack.push(close);
  if (opts.onOpen) opts.onOpen(sh);
  return { el: sh, close };
}
function closeAllSheets() { [...sheetStack].forEach(c => c()); }
function confirmBox(msg, okText = 'Sí') {
  return new Promise(res => {
    const root = $('#modalRoot');
    root.innerHTML = '<div class="modal-bg"><div class="modal"><p style="margin-top:0;line-height:1.5">' + msg + '</p><div class="row" style="justify-content:flex-end"><button class="btn" data-n>Cancelar</button><button class="btn primary" data-y>' + esc(okText) + '</button></div></div></div>';
    $('[data-n]', root).onclick = () => { root.innerHTML = ''; res(false); };
    $('[data-y]', root).onclick = () => { root.innerHTML = ''; res(true); };
  });
}
function beep(freq = 880, ms = 180) {
  if (!S.settings.sound) return;
  try {
    const ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
    if (ctx.state === 'suspended') ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq; o.type = 'sine'; o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.25, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + ms / 1000);
    o.start(); o.stop(ctx.currentTime + ms / 1000);
  } catch (e) { }
}
function vibrate(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } }
function speak(text, opts = {}) {
  if (!S.settings.voice || !('speechSynthesis' in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(String(text || ''));
    u.lang = 'es-MX';
    u.volume = clamp(typeof S.settings.voiceVolume === 'number' ? S.settings.voiceVolume : 0.9, 0.05, 1);
    u.rate = clamp(opts.rate || S.settings.voiceRate || 1.02, 0.7, 1.4);
    const vs = speechSynthesis.getVoices();
    const v = vs.find(v => /es[-_]MX/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang));
    if (v) u.voice = v;
    if (!opts.queue) speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch (e) { }
}
const canVoice = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);
function listen(onText, btn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Tu navegador no soporta dictado por voz'); return; }
  const r = new SR(); r.lang = 'es-MX'; r.interimResults = false; r.maxAlternatives = 1;
  if (btn) btn.classList.add('on');
  r.onresult = (e) => onText(e.results[0][0].transcript);
  r.onerror = (e) => toast(e.error === 'not-allowed' ? 'Permite el micrófono para dictar' : 'No se pudo escuchar, intenta otra vez');
  r.onend = () => { if (btn) btn.classList.remove('on'); };
  try { r.start(); toast('Te escucho…'); } catch (e) { }
}
const isOnline = () => navigator.onLine !== false;

/* ---------- cálculos ---------- */
const ACTS = [[1.2, 'Sedentario', 'Poco o nada de ejercicio'], [1.375, 'Ligero', 'Ejercicio 1-3 días/semana'], [1.55, 'Moderado', 'Ejercicio 3-5 días/semana'], [1.725, 'Activo', 'Ejercicio 6-7 días/semana'], [1.9, 'Muy activo', 'Entreno intenso diario o trabajo físico']];
function profileOk() { const p = S.profile; return num(p.age) > 0 && num(p.weight) > 0 && num(p.height) > 0; }
const PACES = [['suave', 'Suave', 0.25], ['normal', 'Normal', 0.4], ['rapido', 'Rápido', 0.5]];
// CDC, percentil 5 de IMC por edad (10 a 17 años) y sexo; adultos: OMS 18.5.
const BMI_MIN_TEEN = {"m":[14.219,14.56,14.977,15.459,15.991,16.555,17.132,17.703],"f":[14.035,14.403,14.833,15.307,15.808,16.31,16.788,17.212]};
function minHealthyBmi(age, sex) {
  if (age >= 18) return 18.5;
  return BMI_MIN_TEEN[sex === 'f' ? 'f' : 'm'][clamp(Math.floor(age), 10, 17) - 10];
}
function minHealthyWeight(age, sex, h) { return Math.ceil(minHealthyBmi(age, sex) * Math.pow(h / 100, 2) * 10 - 1e-7) / 10; }
function goalWeightError(value, age, sex, h) {
  if (value === '' || value == null) return '';
  const n = Number(String(value).replace(',', '.'));
  if (!isFinite(n) || n <= 0 || n > 300) return 'Escribe un peso meta válido entre 1 y 300 kg.';
  if (age > 0 && h > 0 && n < minHealthyWeight(age, sex, h) - 1e-7) {
    return 'Ese peso meta está por debajo de un IMC saludable para tu edad y sexo. El mínimo permitido es ' + r1(minHealthyWeight(age, sex, h)) + ' kg.';
  }
  return '';
}
function latestWeight(state = S) {
  const today = dkey(); let latest = null;
  (Array.isArray(state.weights) ? state.weights : []).forEach(x => {
    if (x && typeof x.d === 'string' && x.d <= today && num(x.kg) >= 25 && num(x.kg) <= 300 && (!latest || x.d >= latest.d)) latest = x;
  });
  return latest;
}
function setTodayWeight(kg) {
  S.weights = (Array.isArray(S.weights) ? S.weights : []).filter(x => x && x.d !== dkey());
  S.weights.push({ d: dkey(), kg });
  const last = latestWeight(); S.profile.weight = last ? num(last.kg) : kg;
  if (typeof syncGoalDirection === 'function') syncGoalDirection();
}
function migrateCalories(state) {
  if (!state || typeof state !== 'object') return state;
  if (!state.goal || typeof state.goal !== 'object' || Array.isArray(state.goal)) state.goal = { type: 'mantener', targetWeight: '' };
  const g = state.goal;
  if (!['bajar', 'musculo', 'mantener'].includes(g.type)) g.type = 'mantener';
  if (!PACES.some(x => x[0] === g.pace)) g.pace = 'normal';
  if (g.targetWeight == null) g.targetWeight = '';
  if (typeof g.manual !== 'boolean') g.manual = false;
  if (state.calorieSchema !== 1) {
    const last = latestWeight(state);
    if (last && state.profile) state.profile.weight = num(last.kg);
    state.calorieSchema = 1;
  }
  return state;
}
function trainingEnergy(w) {
  const today = dkey(), start = addDays(today, -6);
  let total = 0;
  const loggedDays = new Set();
  (Array.isArray(S.workouts) ? S.workouts : []).forEach(x => {
    if (!x) return;
    const d = x.d || x.date;
    if (!(d >= start && d <= today)) return;
    loggedDays.add(d);
    const k = num(x.kcal) > 0 ? num(x.kcal) * 0.85 : Math.max(0, num(x.minutes)) * 4 * 3.5 * w / 200;
    total += Math.max(0, k);
  });
  // Los entrenamientos planeados para los próximos días cuentan si todavía no hay registro.
  const plan = S.coachPlan;
  if (plan && Array.isArray(plan.days)) {
    const end = addDays(today, 7);
    let planned = 0, plannedCount = 0;
    plan.days.forEach(d => {
      if (!d || !d.routine || !(d.date >= today && d.date < end)) return;
      if (loggedDays.has(d.date)) return;
      const minutes = num(d.minutes) || num(d.routine.estMin) || num(d.routine.targetMin) || 45;
      planned += minutes * 4 * 3.5 * w / 200; plannedCount++;
    });
    if (plannedCount) {
      // Usa el mayor de los dos promedios para no sumar dos veces el mismo entrenamiento.
      total = Math.max(total, planned);
    }
  }
  return total / 7;
}
function calc() {
  const p = S.profile, g = S.goal || { type: 'mantener' };
  const last = latestWeight();
  const age = num(p.age, 15), w = last ? num(last.kg) : num(p.weight, 63), h = num(p.height, 170), sex = p.sex || 'm';
  const bmi = w / Math.pow(h / 100, 2);
  const bmr = Math.max(0, 10 * w + 6.25 * h - 5 * age + (sex === 'f' ? -161 : 5));
  const activity = clamp(num(p.activity, 1.55), 1.2, 1.9);
  const baseTdee = bmr * activity;
  const trainingDaily = trainingEnergy(w);
  // La actividad elegida ya incluye ejercicio habitual: solo se suma lo que la supere.
  const includedTraining = bmr * Math.max(0, activity - 1.2);
  const trainingExtra = Math.round(Math.min(bmr * 0.35, Math.max(0, trainingDaily - includedTraining)));
  const tdee = baseTdee + trainingExtra;
  const teen = age < 18;
  const floor = Math.max(bmr, teen ? (sex === 'f' ? 1600 : 1800) : (sex === 'f' ? 1400 : 1600));
  const paceKey = PACES.some(x => x[0] === g.pace) ? g.pace : 'normal';
  const selectedPace = (PACES.find(x => x[0] === paceKey) || PACES[1])[2];
  const pace = teen ? Math.min(selectedPace, 0.5) : selectedPace;
  const goalWeight = num(g.targetWeight);
  const minWeight = minHealthyWeight(age, sex, h);
  const notes = [];
  let mode = g.type === 'bajar' ? 'bajar' : g.type === 'musculo' ? 'musculo' : 'mantener';
  let reached = false, blocked = false;
  const manual = g.manual === true && g.manualKcal !== '' && g.manualKcal != null && isFinite(Number(g.manualKcal));
  const minKcal = Math.ceil(floor);
  const maxKcal = Math.max(minKcal, Math.floor(tdee + 800));
  const err = goalWeightError(g.targetWeight, age, sex, h);
  let manualWarning = '';
  if (err) {
    blocked = true; mode = 'mantener';
    notes.push(err + ' Corrige tu meta para calcular una fecha.');
  } else if (goalWeight > 0) {
    mode = goalWeight > w ? 'musculo' : goalWeight < w ? 'bajar' : 'mantener';
    if (mode === 'mantener') { reached = true; notes.push('Estás en tu peso meta. Tus calorías recomendadas son de mantenimiento.'); }
  }
  if (!manual && mode === 'bajar' && bmi < minHealthyBmi(age, sex)) {
    blocked = true; mode = 'mantener'; notes.push('Tu peso actual está por debajo del IMC saludable para tu edad. No se aplicará un déficit.');
  }
  let requested = 0, target = tdee;
  if (manual) {
    const n = Number(g.manualKcal);
    target = Math.round(n);
    let lower = minKcal;
    if (bmi < minHealthyBmi(age, sex)) lower = Math.max(lower, Math.min(maxKcal, Math.ceil(tdee)));
    if (target < lower) {
      target = lower;
      manualWarning = lower === minKcal ? 'Mínimo sano para tu edad: ' + minKcal + ' kcal.' : 'Tu peso está por debajo del rango saludable para tu edad. Mínimo: ' + lower + ' kcal.';
    } else if (target > maxKcal) {
      target = maxKcal;
      manualWarning = 'Máximo recomendado: ' + maxKcal + ' kcal (tu gasto total + 800).';
    }
    const diff = target - tdee;
    mode = Math.abs(diff) <= 5 ? 'mantener' : diff < 0 ? 'bajar' : 'musculo';
    requested = Math.abs(diff);
  } else if (mode === 'bajar') {
    requested = pace * 7700 / 7;
    target = tdee - requested;
    if (target < floor) {
      target = floor;
      notes.push('Mínimo sano para tu edad: ' + minKcal + ' kcal. Por eso puedes tardar más en llegar a tu meta.');
    }
  } else if (mode === 'musculo') {
    requested = (paceKey === 'suave' ? 0.25 : 0.5) * 7700 / 7;
    target = Math.min(maxKcal, tdee + requested);
  }
  if (!manual) {
    target = Math.round(target / 10) * 10;
    if (target < floor) {
      target = Math.ceil(floor / 10) * 10;
      if (!notes.some(n => n.includes('Mínimo sano'))) notes.push('Mínimo sano para tu edad: ' + minKcal + ' kcal.');
    }
  }
  const delta = Math.round(tdee - target); // positivo = déficit
  const effectivePace = mode === 'bajar' ? Math.max(0, (tdee - target) * 7 / 7700) : mode === 'musculo' ? Math.max(0, (target - tdee) * 7 / 7700) : 0;
  let eta = '', etaDays = 0;
  if (goalWeight > 0 && !blocked && effectivePace > 0.005 && ((mode === 'bajar' && w > goalWeight) || (mode === 'musculo' && w < goalWeight))) {
    etaDays = Math.ceil(Math.abs(w - goalWeight) / effectivePace * 7 - 1e-7);
    if (etaDays <= 3650) eta = addDays(dkey(), etaDays);
  }
  const forecastDate = addDays(dkey(), 28);
  const forecastWeight = Math.max(1, w + (mode === 'bajar' ? -effectivePace : mode === 'musculo' ? effectivePace : 0) * 4);
  // En personas con peso elevado, usa un peso de referencia para no elevar en exceso la proteína.
  const refBmi = teen ? 25 : 27;
  const refW = bmi > (teen ? 28 : 30) ? refBmi * Math.pow(h / 100, 2) + 0.25 * (w - refBmi * Math.pow(h / 100, 2)) : w;
  let prot = (mode === 'bajar' ? 1.8 : mode === 'musculo' ? 2.0 : 1.5) * refW;
  let fat = Math.max(0.8 * refW, target * 0.25 / 9);
  let carbs = (target - prot * 4 - fat * 9) / 4;
  if (carbs < target * 0.25 / 4) {
    fat = Math.max(Math.min(fat, 0.7 * refW), fat - (target * 0.25 / 4 - carbs) * 4 / 9);
    carbs = (target - prot * 4 - fat * 9) / 4;
  }
  if (carbs < 0) { fat = Math.max(0, (target - prot * 4) / 9); carbs = 0; }
  return { age, w, h, sex, teen, bmi, bmr, baseTdee, trainingDaily, trainingExtra, tdee, floor, target, prot: r0(prot), fat: r0(fat), carbs: r0(carbs), note: notes.join(' '), mode, pace, paceKey, requested, delta, effectivePace, goalWeight, minWeight, eta, etaDays, reached, blocked, manual, minKcal, maxKcal, manualWarning, forecastDate, forecastWeight };
}
function bmiLabel(b, teen) {
  if (teen) return 'En adolescentes el IMC se interpreta con tablas por edad y sexo; consúltalo con un profesional.';
  return b < 18.5 ? 'Bajo peso' : b < 25 ? 'Peso saludable' : b < 30 ? 'Sobrepeso' : 'Obesidad';
}
const goalLabel = (t) => t === 'bajar' ? 'Bajar de peso' : t === 'musculo' ? 'Ganar músculo' : 'Mantener';

/* food helpers */
const NKEYS = ['kcal', 'p', 'c', 'f', 'fi', 'az', 'na'];
function allFoods() { return FOODS.concat(S.customFoods, S.recipes); }
function foodByName(n) { return allFoods().find(f => f.n === n); }
function scaleFood(food, grams) {
  const k = grams / 100; const o = {};
  o.kcal = food.k * k; o.p = food.p * k; o.c = food.cb * k; o.f = food.f * k; o.fi = (food.fi || 0) * k; o.az = (food.az || 0) * k; o.na = (food.na || 0) * k;
  return o;
}
function dayFoods(d) { return S.foods[d] || []; }
function dayTotals(d) {
  const t = { kcal: 0, p: 0, c: 0, f: 0, fi: 0, az: 0, na: 0 };
  dayFoods(d).forEach(e => NKEYS.forEach(k => t[k] += num(e[k])));
  return t;
}
function dayBurned(d) { return S.workouts.filter(w => w.d === d).reduce((a, w) => a + num(w.kcal), 0); }
function addFoodEntry(d, entry) {
  if (!S.foods[d]) S.foods[d] = [];
  entry.id = uid(); S.foods[d].push(entry);
  if (entry.ref) { S.recents = [entry.ref, ...S.recents.filter(x => x !== entry.ref)].slice(0, 25); }
  save(); checkBadges();
}
function entryFromFood(food, grams, meal, label) {
  const m = scaleFood(food, grams);
  return { name: food.n, meal, grams: r0(grams), portion: label || '', ref: food.n, src: food.custom ? 'custom' : 'db', ...roundN(m) };
}
function roundN(m) { const o = {}; NKEYS.forEach(k => o[k] = k === 'kcal' || k === 'na' ? r0(m[k]) : r1(m[k])); return o; }

/* streaks */
function activeDay(d) { return (typeof isVacationDay === 'function' && isVacationDay(d)) || dayFoods(d).length > 0 || S.workouts.some(w => w.d === d) || (S.water[d] || 0) > 0 || S.weights.some(w => w.d === d); }
function streak() {
  let d = dkey(), n = 0;
  if (!activeDay(d)) d = addDays(d, -1);
  while (activeDay(d)) { n++; d = addDays(d, -1); }
  return n;
}

/* PRs */
function personalRecords() {
  const pr = {};
  const workouts = S.workouts.slice().sort((a, b) => (a.d + (a.t || '')).localeCompare(b.d + (b.t || '')));
  workouts.forEach(w => (w.exercises || []).forEach(ex => {
    let rounds = 0, totalTime = 0;
    (ex.sets || []).forEach(s => {
      if (!s.done) return;
      const kind = setMetric(ex, s), score = metricValue(kind, s);
      const kg = num(s.kg), reps = num(s.reps);
      rounds += num(s.rounds); totalTime += num(s.time);
      const old = pr[ex.name];
      if (!old || (old.kind === kind && score > old.score) || (old.kind === 'reps' && !old.score && kind !== 'reps')) {
        pr[ex.name] = { ...(old || {}), kind, score, kg, reps, time: num(s.time), dist: num(s.dist), rounds: num(s.rounds), d: w.d, e1rm: kind === 'reps' && kg > 0 ? r1(kg * (1 + reps / 30)) : 0 };
      }
      const cur = pr[ex.name];
      cur.maxTime = Math.max(cur.maxTime || 0, num(s.time));
      cur.maxDist = Math.max(cur.maxDist || 0, num(s.dist));
    });
    if (pr[ex.name]) {
      pr[ex.name].maxRounds = Math.max(pr[ex.name].maxRounds || 0, rounds);
      pr[ex.name].maxTotalTime = Math.max(pr[ex.name].maxTotalTime || 0, totalTime);
    }
  }));
  return pr;
}
function exerciseHistory(name) {
  const out = [];
  const rec = personalRecords()[name];
  S.workouts.slice().sort((a, b) => a.d.localeCompare(b.d)).forEach(w => (w.exercises || []).forEach(ex => {
    if (ex.name !== name) return;
    let best = 0;
    (ex.sets || []).forEach(s => {
      if (!s.done) return;
      const kind = setMetric(ex, s);
      if (rec && kind !== rec.kind) return;
      best = Math.max(best, metricValue(kind, s));
    });
    if (best > 0) out.push({ d: w.d, v: r1(best) });
  }));
  return out;
}

/* ---------- charts (SVG) ---------- */
function lineChart(points, opts = {}) {
  const W = 340, H = 170, pl = 34, pr = 10, pt = 12, pb = 24;
  if (!points.length) return '<div class="empty">Aún no hay registros</div>';
  let vals = points.map(p => p.v);
  let mn = Math.min(...vals), mx = Math.max(...vals);
  if (opts.goal) { mn = Math.min(mn, opts.goal); mx = Math.max(mx, opts.goal); }
  if (mx - mn < 1) { mn -= 1; mx += 1; }
  const padV = (mx - mn) * 0.15; mn -= padV; mx += padV;
  const x = (i) => pl + (points.length === 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (points.length - 1));
  const y = (v) => pt + (mx - v) * (H - pt - pb) / (mx - mn);
  const path = points.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(' ');
  const area = path + ' L' + x(points.length - 1).toFixed(1) + ' ' + (H - pb) + ' L' + x(0).toFixed(1) + ' ' + (H - pb) + ' Z';
  const color = opts.color || 'var(--acc)';
  let grid = '';
  for (let i = 0; i <= 3; i++) { const v = mn + (mx - mn) * i / 3; const yy = y(v); grid += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + yy + '" y2="' + yy + '" stroke="var(--line)" stroke-dasharray="3 4"/><text x="' + (pl - 5) + '" y="' + (yy + 3) + '" text-anchor="end" font-size="9" fill="var(--muted)">' + r1(v) + '</text>'; }
  const dots = points.map((p, i) => '<circle cx="' + x(i) + '" cy="' + y(p.v) + '" r="3.5" fill="' + color + '" stroke="var(--card)" stroke-width="1.5"/>').join('');
  const labIdx = points.length <= 5 ? points.map((_, i) => i) : [0, Math.floor((points.length - 1) / 2), points.length - 1];
  const labs = labIdx.map(i => '<text x="' + x(i) + '" y="' + (H - 7) + '" text-anchor="middle" font-size="9" fill="var(--muted)">' + esc(points[i].l || '') + '</text>').join('');
  const goal = opts.goal ? '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(opts.goal) + '" y2="' + y(opts.goal) + '" stroke="var(--orange)" stroke-dasharray="5 4"/><text x="' + (W - pr) + '" y="' + (y(opts.goal) - 4) + '" text-anchor="end" font-size="9" fill="var(--orange)">meta ' + opts.goal + '</text>' : '';
  return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '">' + grid + goal + '<path d="' + area + '" fill="' + color + '" opacity=".12"/>' + (points.length > 1 ? '<path d="' + path + '" fill="none" stroke="' + color + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' : '') + dots + labs + '</svg>';
}
function barChart(points, opts = {}) {
  const W = 340, H = 160, pl = 30, pb = 22, pt = 10;
  const mx = Math.max(opts.goal || 0, ...points.map(p => p.v), 1) * 1.1;
  const bw = (W - pl - 8) / points.length;
  const color = opts.color || 'var(--acc)';
  let s = '';
  points.forEach((p, i) => {
    const h = p.v / mx * (H - pt - pb);
    s += '<rect x="' + (pl + i * bw + bw * 0.18) + '" y="' + (H - pb - h) + '" width="' + (bw * 0.64) + '" height="' + h + '" rx="4" fill="' + (p.color || color) + '"/>';
    s += '<text x="' + (pl + i * bw + bw / 2) + '" y="' + (H - 7) + '" text-anchor="middle" font-size="9" fill="var(--muted)">' + esc(p.l) + '</text>';
  });
  if (opts.goal) { const yy = H - pb - opts.goal / mx * (H - pt - pb); s += '<line x1="' + pl + '" x2="' + (W - 4) + '" y1="' + yy + '" y2="' + yy + '" stroke="var(--orange)" stroke-dasharray="5 4"/>'; }
  return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '">' + s + '</svg>';
}
function ringSvg(pct, size = 150, stroke = 13, color = 'var(--acc)') {
  const R = (size - stroke) / 2, C = 2 * Math.PI * R;
  const p = clamp(pct, 0, 1);
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '"><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + R + '" fill="none" stroke="var(--card2)" stroke-width="' + stroke + '"/><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + R + '" fill="none" stroke="' + color + '" stroke-width="' + stroke + '" stroke-linecap="round" stroke-dasharray="' + (C * p).toFixed(1) + ' ' + C.toFixed(1) + '" style="transition:stroke-dasharray .6s' + (p <= 0 ? ';display:none' : '') + '"/></svg>';
}
function macroBar(label, val, target, color) {
  const pct = target ? val / target : 0;
  return '<div class="macro"><div class="between"><span>' + label + '</span><b>' + r0(val) + ' / ' + r0(target) + ' g</b></div><div class="bar"><i style="width:' + (clamp(pct, 0, 1) * 100) + '%;background:' + color + '"></i></div></div>';
}

/* ===================== navegación ===================== */
let TAB = 'hoy';
let SEL_DATE = dkey();
const view = () => $('#view');
function go(tab) { TAB = tab; render(); window.scrollTo({ top: 0 }); }
function render() {
  applyTheme();
  $$('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === TAB));
  if (typeof applyLanguage === 'function') applyLanguage();
  const fn = { hoy: viewHoy, comida: viewComida, rutinas: viewRutinas, ia: viewIA, progreso: viewProgreso, coach: () => (window.FitIACoachChat && FitIACoachChat.view()) || (window.FitIAMenu ? FitIAMenu.hub() : viewIA()) }[TAB] || viewHoy;
  view().innerHTML = '<div class="screen">' + fn() + '</div>';
  if (!S.onboarded) showOnboarding(); else $('#onb')?.remove();
  const xlTab = document.getElementById('xlLibTab'); if (xlTab && window.FitIALib) FitIALib.bindLibView(xlTab);
  if (window.FitIAParts && document.getElementById('plParts')) {
    const root=document.getElementById('plParts');
    const draw=()=>{root.innerHTML=FitIAParts.html(PLAN_CFG.focus||[],true);FitIAParts.bind(root,PLAN_CFG,draw);};
    draw();
  }
  if (window.FitIALib && document.getElementById('plEquip')) FitIALib.bindSelector('plEquip', sel => { PLAN_CFG.equip = sel; });
}
function applyTheme() {
  const t = S.settings.theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  $('meta[name=theme-color]').content = t === 'light' ? '#F3F5EF' : '#0B0F0C';
}
function dateBar(extra = '') {
  return '<div class="datebar"><button data-act="day-prev" aria-label="Día anterior">‹</button><div class="d">' + fmtDate(SEL_DATE) + ' <span class="muted small">' + fmtShort(SEL_DATE) + '</span></div><button data-act="day-next" aria-label="Día siguiente">›</button></div>' + extra;
}
function profileBanner() {
  if (profileOk()) return '';
  return '<div class="card" style="border-color:var(--acc)"><div class="between"><div><b>Completa tu perfil</b><div class="small muted">Para calcular tus calorías y macros</div></div><button class="btn primary sm" data-act="open-profile">Completar</button></div></div>';
}

/* ===================== HOY ===================== */
function summaryCard(d, compact) {
  const c = calc(), t = dayTotals(d), burned = dayBurned(d);
  const lim = typeof limValues === 'function' ? limValues() : { kcal: c.target, f: c.fat };
  const left = lim.kcal - t.kcal;
  const pct = lim.kcal ? t.kcal / lim.kcal : 0;
  return '<div class="card hero"><div class="rings"><div class="ring-wrap">' + ringSvg(pct, 150, 13, pct > 1.05 ? 'var(--orange)' : 'var(--acc)') +
    '<div class="ring-center"><b>' + r0(Math.abs(left)) + '</b><span>' + (left >= 0 ? 'kcal restantes' : 'kcal de más') + '</span></div></div>' +
    '<div class="macros">' + macroBar('Proteína', t.p, c.prot, 'var(--pink)') + macroBar('Carbs', t.c, c.carbs, 'var(--blue)') + macroBar('Grasa', t.f, lim.f, 'var(--orange)') +
    '<div class="small muted" style="margin-top:2px">' + r0(t.kcal) + ' consumidas · meta ' + lim.kcal + (burned ? ' · 🔥 ' + r0(burned) + ' quemadas' : '') + '</div></div></div>' +
    (!compact && profileOk() ? '<div class="small" style="margin-top:10px"><b>' + calorieDelta(c) + '</b> vs mantenimiento · <span class="muted">' + esc(goalDateText(c)) + '</span></div><details style="margin-top:10px"><summary class="small">Ver desglose de calorías</summary><div style="margin-top:8px">' + targetsHtml() + '</div><button type="button" class="btn sm ghost" data-act="open-profile" style="margin-top:8px">Cambiar peso meta y ritmo</button></details>' : '') + (compact ? '' : '<hr class="sep"><div class="grid3"><div class="stat"><b>' + r1(t.fi) + ' g</b><span>Fibra</span></div><div class="stat"><b>' + r1(t.az) + ' g</b><span>Azúcar</span></div><div class="stat"><b>' + r0(t.na) + ' mg</b><span>Sodio</span></div></div>') + (typeof limSummaryHtml === 'function' ? limSummaryHtml(d) : '') + '</div>';
}
function waterCard(d) {
  const ml = S.water[d] || 0, goal = S.waterGoal || 2000, cups = Math.round(goal / 250), done = Math.floor(ml / 250);
  let c = '';
  for (let i = 0; i < Math.max(cups, done); i++) c += '<button data-act="water-cup" data-i="' + (i + 1) + '" class="' + (i < done ? 'on' : '') + '">💧</button>';
  return '<div class="card"><div class="between"><h3>💧 Agua</h3><span class="small muted">' + ml + ' / ' + goal + ' ml</span></div><div class="bar" style="margin:8px 0 10px"><i style="width:' + clamp(ml / goal * 100, 0, 100) + '%;background:var(--blue)"></i></div><div class="water-cups">' + c + '</div><div class="row" style="margin-top:10px"><button class="btn sm" data-act="water-add" data-ml="250">+1 vaso (250 ml)</button><button class="btn sm" data-act="water-add" data-ml="500">+500 ml</button><button class="btn sm ghost" data-act="water-add" data-ml="-250">−</button><button class="btn sm ghost" data-act="open-smart-water" style="margin-left:auto">🌡️ Clima</button></div></div>';
}
function viewHoy() {
  const d = dkey(); const p = S.profile; const st = streak();
  const todayW = S.workouts.filter(w => w.d === d);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const nextRoutine = S.routines[0];
  let h = '<div class="between"><div><h1>' + greet + (p.name ? ', ' + esc(p.name) : '') + ' 👋</h1><p class="sub">' + DAYS_ES[new Date().getDay()] + ' ' + new Date().getDate() + ' de ' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][new Date().getMonth()] + ' · Objetivo: ' + goalLabel(S.goal.type) + '</p></div><div class="stat" style="min-width:64px"><b>🔥 ' + st + '</b><span>racha</span></div></div>';
  h += profileBanner();
  h += qrButton();
  h += backupReminderHtml();
  if (window.FitIARecoverTrain) h += FitIARecoverTrain.home();
  if (window.FitIAExpiry) h += FitIAExpiry.home();
  if (typeof isVacationDay === 'function' && isVacationDay(d)) h += '<div class="card tight" style="border-color:var(--cyan);margin-bottom:10px"><div class="between"><span>🌴 <b>Modo pausa activo</b> · racha protegida</span><button class="btn sm ghost" data-act="open-vacation">Ver</button></div></div>';
  if (typeof xpSummaryCard === 'function') h += xpSummaryCard();
  if (typeof ccHomeHtml === 'function') h += ccHomeHtml();
  if (typeof restDayBannerHtml === 'function') h += restDayBannerHtml();
  h += summaryCard(d);
  h += '<div class="quick"><button data-act="food-add" data-meal="' + defaultMeal() + '"><span class="e">🍽️</span>Comida</button><button data-act="train-pick"><span class="e">▶️</span>Entrenar</button><button data-act="open-timer"><span class="e">⏱️</span>Timer</button><button data-act="open-combos"><span class="e">🥊</span>Combos</button></div>';
  h += waterCard(d);
  if (window.FitIAWater) h += '<button type="button" class="btn sm ghost block" data-fm="water" style="margin-bottom:12px">💧 Mis botellas y otras cantidades</button>';
  h += '<div class="card"><div class="between"><h3>🏋️ Entrenamiento de hoy</h3><button class="link" data-act="tab" data-tab="rutinas">Ver rutinas</button></div>';
  if (todayW.length) h += '<div class="list">' + todayW.map(w => '<div class="item"><div class="ico">✅</div><div class="grow"><b>' + esc(w.name) + '</b><span>' + w.minutes + ' min · ' + (w.exercises || []).length + ' ejercicios</span></div><div class="kcal">' + r0(w.kcal) + '<small>kcal</small></div></div>').join('') + '</div>';
  else h += '<div class="empty">Todavía no registras entreno hoy.</div>' + (nextRoutine ? '<button class="btn primary block" data-act="train-start" data-id="' + nextRoutine.id + '">▶️ Entrenar ahora: ' + esc(nextRoutine.name) + '</button>' : '<button class="btn block" data-act="tab" data-tab="rutinas">Crear mi primera rutina</button>');
  h += '<button class="btn block" data-act="free-workout" style="margin-top:8px">📝 Registrar entreno libre</button>';
  h += '<button class="btn block" data-act="describe-workout" style="margin-top:8px">✍️ Describe tu entreno</button>';
  h += '</div>';
  h += '<div class="grid2"><div class="card tight"><div class="between"><h3>😴 Sueño</h3></div><div style="font-size:22px;font-weight:800;margin:6px 0">' + (S.sleep[d] ? S.sleep[d] + ' h' : '—') + '</div><button class="btn sm block" data-act="log-sleep">Registrar</button></div><div class="card tight"><div class="between"><h3>👟 Pasos</h3></div><div style="font-size:22px;font-weight:800;margin:6px 0">' + (S.steps[d] ? num(S.steps[d]).toLocaleString('es-MX') : '—') + '</div><div class="small muted" style="margin-bottom:6px">Meta: ' + num(S.stepGoal, 8000).toLocaleString('es-MX') + '</div><div class="row" style="gap:4px"><button class="btn sm block" data-act="log-steps">Registrar</button><button class="btn sm ghost" data-act="open-step-goal">🎯</button></div><button class="btn sm block" style="margin-top:6px" data-fi-steps>🍎 Sincronizar pasos</button></div></div>';
  h += '<div class="row" style="gap:6px;margin-bottom:10px;flex-wrap:wrap"><button class="btn sm" data-act="open-mood">🧠 Diario ánimo</button><button class="btn sm" data-act="open-challenges30">🎯 Retos</button><button class="btn sm" data-act="open-friends">🤝 Amigos</button><button class="btn sm" data-act="open-recipes">🥑 Recetas fit</button><button class="btn sm" data-act="open-shopping">🛒 Súper</button><button class="btn sm" data-act="open-time-favs">⭐ Por horario</button><button class="btn sm" data-act="open-meal-planner">🗓️ Plan semanal</button></div>';
  h += weeklySummaryCard();
  return h;
}
function weekDays(endK = dkey()) { const out = []; for (let i = 6; i >= 0; i--) out.push(addDays(endK, -i)); return out; }
function weeklyStats(endK = dkey()) {
  const ds = weekDays(endK);
  const withFood = ds.filter(d => dayFoods(d).length);
  const avg = withFood.length ? withFood.reduce((a, d) => a + dayTotals(d).kcal, 0) / withFood.length : 0;
  const avgP = withFood.length ? withFood.reduce((a, d) => a + dayTotals(d).p, 0) / withFood.length : 0;
  const ws = S.workouts.filter(w => ds.includes(w.d));
  const wts = S.weights.filter(w => ds.includes(w.d)).sort((a, b) => a.d.localeCompare(b.d));
  const before = S.weights.filter(w => w.d < ds[0]).sort((a, b) => a.d.localeCompare(b.d)).pop();
  const first = wts[0] || before, last = wts[wts.length - 1];
  const change = first && last && first !== last ? r1(last.kg - first.kg) : null;
  const water = ds.reduce((a, d) => a + (S.water[d] || 0), 0) / 7;
  return { ds, days: withFood.length, avg, avgP, workouts: ws.length, minutes: ws.reduce((a, w) => a + num(w.minutes), 0), burned: ws.reduce((a, w) => a + num(w.kcal), 0), change, water };
}
function weeklySummaryCard() {
  const w = weeklyStats();
  return '<div class="section-title"><h2>Resumen semanal</h2><button class="link" data-act="share-week">Compartir</button></div><div class="card"><div class="grid2"><div class="stat"><b>' + r0(w.avg) + '</b><span>kcal promedio/día</span></div><div class="stat"><b>' + w.workouts + '</b><span>entrenos · ' + w.minutes + ' min</span></div><div class="stat"><b>' + (w.change === null ? '—' : (w.change > 0 ? '+' : '') + w.change + ' kg') + '</b><span>cambio de peso</span></div><div class="stat"><b>' + r0(w.water) + ' ml</b><span>agua promedio</span></div></div></div>';
}

/* ===================== COMIDA ===================== */
let FOOD_TAB = 'todo';
function viewComida() {
  const d = SEL_DATE;
  const marks = limDayMarks(d);
  let h = '<h1>Comida</h1><p class="sub">Registra lo que comes con foto, código de barras, texto o búsqueda.</p>' + dateBar();
  h += summaryCard(d);
  h += '<div class="quick"><button data-act="food-photo"><span class="e">📸</span>Foto IA</button><button data-act="food-barcode"><span class="e">🏷️</span>Código</button><button data-act="food-text"><span class="e">✍️</span>Escribir</button><button data-act="food-search"><span class="e">🔎</span>Buscar</button></div>';
  h += '<div class="row" style="margin-bottom:12px;flex-wrap:wrap"><button class="btn sm" data-act="food-manual">＋ Manual</button><button class="btn sm" data-act="copy-meal">📋 Copiar comida/día</button><button class="btn sm" data-act="my-foods">⭐ Mis alimentos</button><button class="btn sm" data-act="day-analysis">✨ ¿Cómo comí?</button></div>';
  h += '<div class="row" style="margin-bottom:12px;flex-wrap:wrap;gap:6px"><button class="btn sm primary" data-act="food-describe-offline">✍️ Sin IA</button><button class="btn sm" data-act="open-recipes">🥑 Recetas fit</button><button class="btn sm" data-act="food-menu-photo">🍽️ Foto menú</button><button class="btn sm" data-act="food-label-photo">🏷️ Etiqueta</button><button class="btn sm" data-act="open-shopping">🛒 Súper</button></div>';
  if (window.FitIAMenu) h += '<div class="grid2" style="margin-bottom:12px"><button class="btn sm" data-fm="open-day">🍽️ Menú del día</button><button class="btn sm" data-fm="week">🗓️ Menú semanal</button></div>';
  MEALS.forEach(([k, name, e]) => {
    const items = dayFoods(d).filter(x => x.meal === k);
    const kc = items.reduce((a, x) => a + num(x.kcal), 0);
    h += '<div class="card"><div class="meal-head"><div class="t"><span>' + e + '</span>' + name + '</div><div class="row"><span class="small muted">' + r0(kc) + ' kcal</span><button class="icon-btn" style="width:32px;height:32px" data-act="food-add" data-meal="' + k + '">＋</button></div></div>';
    if (!items.length) h += '<div class="empty" style="padding:10px">Sin registros</div>';
    else h += '<div class="list">' + items.map(x => '<div class="item" data-act="food-edit" data-id="' + x.id + '"><div class="grow"><b>' + esc(x.name) + '</b><span>' + esc(x.portion || (x.grams ? x.grams + ' g' : '')) + ' · P ' + r1(x.p) + ' · C ' + r1(x.c) + ' · G ' + r1(x.f) + '</span>' + limMarkHtml(marks, x) + '</div><div class="kcal">' + r0(x.kcal) + '<small>kcal</small></div></div>').join('') + '</div>';
    if (window.FitIAQuickFood) h += FitIAQuickFood.diary(d, k);
    h += '</div>';
  });
  // history
  const days = Object.keys(S.foods).filter(k => S.foods[k].length).sort().reverse().slice(0, 14);
  h += '<div class="section-title"><h2>Historial</h2><button class="link" data-act="open-calendar">Calendario</button></div><div class="card list">';
  h += days.length ? days.map(k => { const t = dayTotals(k); return '<div class="item" data-act="goto-day" data-d="' + k + '"><div class="grow"><b>' + fmtDate(k) + ' <span class="muted small">' + fmtShort(k) + '</span></b><span>' + S.foods[k].length + ' alimentos · P ' + r0(t.p) + ' g</span></div><div class="kcal">' + r0(t.kcal) + '<small>kcal</small></div></div>'; }).join('') : '<div class="empty">Aún no hay días registrados</div>';
  h += '</div>';
  return h;
}

/* add menu */
function foodAddMenu(meal) {
  openSheet('Agregar a ' + mealName(meal), '<div class="opt" data-act="food-photo" data-meal="' + meal + '"><span class="e">📸</span><div>Foto con IA<small>Toma o sube una foto de tu plato</small></div></div>' +
    '<button class="opt" data-act="food-barcode" data-meal="' + meal + '"><span class="e">🏷️</span><div>Código de barras<small>Productos empacados (varias bases)</small></div></button>' +
    '<button class="opt" data-act="food-text" data-meal="' + meal + '"><span class="e">✍️</span><div>Escribir o dictar<small>Ej. "2 huevos y una tortilla" con IA</small></div></button>' +
    '<button class="opt" data-act="food-search" data-meal="' + meal + '"><span class="e">🔎</span><div>Buscar alimento<small>' + FOODS.length + ' alimentos sin conexión</small></div></button>' +
    '<button class="opt" data-act="food-manual" data-meal="' + meal + '"><span class="e">📝</span><div>Entrada manual<small>Escribe nombre y macros</small></div></button>');
  $$('#sheetRoot .opt').forEach(o => { if (o.tagName !== 'BUTTON') { o.onclick = null; } });
}
let CUR_MEAL = defaultMeal();

/* search database */
function foodSearchSheet(meal) {
  CUR_MEAL = meal || CUR_MEAL;
  const cats = ['Todos', ...new Set(FOODS.map(f => f.c))];
  const sh = openSheet('Buscar alimento', '<input class="inp" id="fq" placeholder="Busca: taco, plátano, pizza…" autocomplete="off"><div class="chips" id="fcats" style="margin-top:10px"><button class="chip on" data-ftab="rec">Recientes</button><button class="chip" data-ftab="fav">⭐ Favoritos</button><button class="chip" data-ftab="mine">Míos</button>' + cats.map(c => '<button class="chip" data-fcat="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div><div class="small muted" style="margin:4px 0">Agregar a: <select id="fmeal" class="inp" style="width:auto;display:inline-block;padding:6px 8px">' + MEALS.map(m => '<option value="' + m[0] + '"' + (m[0] === CUR_MEAL ? ' selected' : '') + '>' + m[1] + '</option>').join('') + '</select></div><div class="list" id="fres"></div>');
  let tab = 'rec', cat = null;
  const draw = () => {
    const q = norm($('#fq', sh.el).value.trim());
    let list;
    if (q) list = allFoods().filter(f => norm(f.n).includes(q) || norm(f.c).includes(q));
    else if (tab === 'rec') list = S.recents.map(foodByName).filter(Boolean);
    else if (tab === 'fav') list = S.favorites.map(foodByName).filter(Boolean);
    else if (tab === 'mine') list = S.customFoods.concat(S.recipes);
    else if (cat && cat !== 'Todos') list = FOODS.filter(f => f.c === cat);
    else list = FOODS;
    if (!q && tab === 'rec' && !list.length) list = FOODS.slice(0, 30);
    $('#fres', sh.el).innerHTML = list.length ? list.slice(0, 80).map(f => foodRow(f)).join('') : '<div class="empty">Sin resultados. Puedes crear un alimento propio en "Mis alimentos".</div>';
  };
  $('#fq', sh.el).oninput = draw;
  $('#fmeal', sh.el).onchange = (e) => CUR_MEAL = e.target.value;
  $$('.chip', sh.el).forEach(c => c.onclick = () => { $$('.chip', sh.el).forEach(x => x.classList.remove('on')); c.classList.add('on'); if (c.dataset.ftab) { tab = c.dataset.ftab; cat = null; } else { cat = c.dataset.fcat; tab = 'cat'; } $('#fq', sh.el).value = ''; draw(); });
  $('#fres', sh.el).onclick = (e) => { const row = e.target.closest('[data-food]'); if (!row) return; if (e.target.closest('[data-fav]')) { toggleFav(row.dataset.food); draw(); return; } const f = foodByName(row.dataset.food); if (f) portionSheet(f, CUR_MEAL); };
  draw();
  setTimeout(() => $('#fq', sh.el).focus(), 250);
}
function foodRow(f) {
  const m = scaleFood(f, f.g);
  const fav = S.favorites.includes(f.n);
  return '<div class="item" data-food="' + esc(f.n) + '"><div class="grow"><b' + (f.chain ? ' class="chain-food-name"' : '') + '>' + esc(f.n) + '</b><span>' + esc(f.chain && typeof chainServing === 'function' ? chainServing(f) : f.u + ' (' + f.g + ' g)') + ' · P ' + r1(m.p) + ' · C ' + r1(m.c) + ' · G ' + r1(m.f) + '</span></div><div class="kcal">' + r0(m.kcal) + '<small>kcal</small></div><button class="icon-btn" data-fav style="width:34px;height:34px">' + (fav ? '⭐' : '☆') + '</button></div>';
}
function toggleFav(n) { S.favorites = S.favorites.includes(n) ? S.favorites.filter(x => x !== n) : [n, ...S.favorites]; save(); }

/* portion */
function portionSheet(food, meal, editEntry, initial) {
  const units = food.chain && typeof chainServing === 'function'
    ? [['porcion', chainServing(food)]].concat(food.unknownWeight ? [] : [['g', food.liquid ? 'mililitros' : 'gramos']])
    : [['porcion', food.u + ' (' + food.g + ' g)'], ['g', 'gramos']];
  if (!food.chain && ((/^1(?:\/2)?\s+taza/.test(food.u) && !/^1\s+taza\s*$/.test(food.u)) || (editEntry && editEntry.unit === 'taza'))) units.push(['taza', 'tazas (' + food.g / (food.u.startsWith('1/2') ? 0.5 : 1) + ' g)']);
  const commonPortions = typeof foodCommonPortions === 'function' ? foodCommonPortions(food) : [];
  commonPortions.forEach((p, i) => units.push(['extra:' + i, p.label + ' (≈ ' + p.g + ' g)']));
  let qty = editEntry ? (editEntry.qty || 1) : 1, unit = editEntry ? (editEntry.unit || 'porcion') : 'porcion';
  if (editEntry && unit === 'g') qty = editEntry.grams;
  if (initial) { qty = initial.qty; unit = initial.unit; }
  const gramsOf = () => unit === 'g' ? qty : unit === 'taza' ? qty * (food.g / (food.u.startsWith('1/2') ? 0.5 : 1)) : String(unit).startsWith('extra:') && commonPortions[Number(String(unit).slice(6))] ? qty * commonPortions[Number(String(unit).slice(6))].g : qty * food.g;
  const sh = openSheet(esc(food.n), '<div class="grid2"><div><label class="f">Cantidad</label><input class="inp" id="pq" type="number" inputmode="decimal" step="0.25" min="0" value="' + qty + '"></div><div><label class="f">Unidad</label><select class="inp" id="pu">' + units.map(u => '<option value="' + u[0] + '"' + (u[0] === unit ? ' selected' : '') + '>' + esc(u[1]) + '</option>').join('') + '</select></div></div>' +
    '<label class="f">Comida</label><div class="seg" id="pm">' + MEALS.map(m => '<button data-m="' + m[0] + '" class="' + (m[0] === (editEntry ? editEntry.meal : meal) ? 'on' : '') + '">' + m[1] + '</button>').join('') + '</div>' +
    '<div class="card" style="margin-top:14px" id="pcalc"></div><div class="small muted">' + (food.chain
    ? 'Por porción: ' + r0(scaleFood(food, food.g).kcal) + ' kcal · P ' + r1(scaleFood(food, food.g).p) + ' · C ' + r1(scaleFood(food, food.g).c) + ' · G ' + r1(scaleFood(food, food.g).f) + '<br>' +
      (['oxxo','seveneleven'].includes(food.chain.id) ? 'Valores de la etiqueta del producto, según Open Food Facts.' : 'Valores según la información publicada por ' + esc(food.chain.name) + ' (' + esc(food.chain.country) + ').') + ' Pueden variar por país y sucursal.'
    : 'Valores aproximados por cada 100 g: ' + food.k + ' kcal · P ' + food.p + ' · C ' + food.cb + ' · G ' + food.f) + '</div>',
    { footer: (editEntry ? '<button class="btn danger" id="pdel">Eliminar</button>' : '') + '<button class="btn primary block" id="padd">' + (editEntry ? 'Guardar cambios' : 'Agregar') + '</button>' });
  let selMeal = initial && initial.meal ? initial.meal : editEntry ? editEntry.meal : meal;
  $$('#pm button', sh.el).forEach(b => b.classList.toggle('on', b.dataset.m === selMeal));
  let limCtl = null;
  const draw = () => {
    qty = num($('#pq', sh.el).value, 0); unit = $('#pu', sh.el).value;
    const g = gramsOf(), m = scaleFood(food, g);
    $('#pcalc', sh.el).innerHTML = '<div class="between"><b>' + (food.chain && food.unknownWeight ? r1(g / food.g) + (g / food.g === 1 ? ' porción' : ' porciones') : r0(g) + (food.chain && food.liquid ? ' ml' : ' g')) + '</b><b style="font-size:22px">' + r0(m.kcal) + ' kcal</b></div><div class="grid3" style="margin-top:10px"><div class="stat"><b>' + r1(m.p) + '</b><span>Proteína</span></div><div class="stat"><b>' + r1(m.c) + '</b><span>Carbs</span></div><div class="stat"><b>' + r1(m.f) + '</b><span>Grasa</span></div></div><div class="grid3" style="margin-top:8px"><div class="stat"><b>' + (food.chain && food.fi == null ? '—' : r1(m.fi)) + '</b><span>Fibra</span></div><div class="stat"><b>' + (food.chain && food.az == null ? '—' : r1(m.az)) + '</b><span>Azúcar</span></div><div class="stat"><b>' + (food.chain && food.na == null ? '—' : r0(m.na)) + '</b><span>Sodio mg</span></div></div>';
    if (limCtl) limCtl.update();
  };
  $('#pq', sh.el).oninput = draw; $('#pu', sh.el).onchange = draw;
  $$('#pm button', sh.el).forEach(b => b.onclick = () => { selMeal = b.dataset.m; $$('#pm button', sh.el).forEach(x => x.classList.toggle('on', x === b)); });
  $('#padd', sh.el).onclick = () => {
    const g = gramsOf(); if (g <= 0) { toast('Pon una cantidad'); return; }
    const label = unit === 'g' ? r0(g) + (food.chain && food.liquid ? ' ml' : ' g') : unit === 'taza' ? qty + ' taza(s)' : String(unit).startsWith('extra:') && commonPortions[Number(String(unit).slice(6))] ? qty + ' × ' + commonPortions[Number(String(unit).slice(6))].label : qty + ' × ' + food.u;
    if (editEntry) { Object.assign(editEntry, entryFromFood(food, g, selMeal, label), { qty, unit, id: editEntry.id }); save(); }
    else addFoodEntry(SEL_DATE, { ...entryFromFood(food, g, selMeal, label), qty, unit });
    save(); closeAllSheets(); render(); toast(editEntry ? 'Actualizado' : 'Agregado a ' + mealName(selMeal));
  };
  limCtl = limAttach({
    host: $('.body', sh.el), root: sh.el, after: $('#pcalc', sh.el), primary: $('#padd', sh.el), edit: editEntry,
    food: () => food,
    get: () => [entryFromFood(food, gramsOf(), selMeal, '')],
    smaller: (ratio, ch, apply) => {
      const unknown = food.chain && food.unknownWeight;
      let amount = unknown ? Math.floor(qty * ratio * 1000) / 1000 : Math.floor(gramsOf() * ratio);
      const toG = a => unknown ? a * food.g : a;
      let tries = 0;
      while (amount > 0 && tries++ < 100) {
        const check = limCheck([entryFromFood(food, toG(amount), selMeal, '')], SEL_DATE, editEntry);
        if (!check.over.length) break;
        amount = unknown ? Math.round((amount - .001) * 1000) / 1000 : amount - 1;
      }
      if (amount <= 0) return null;
      if (limCheck([entryFromFood(food, toG(amount), selMeal, '')], SEL_DATE, editEntry).over.length) return null;
      if (apply) {
        $('#pu', sh.el).value = unknown ? unit : 'g';
        $('#pq', sh.el).value = amount;
        draw();
      }
      return unknown ? amount + ' porción' : amount + (food.chain && food.liquid ? ' ml' : ' g');
    },
    swap: a => {
      sh.close();
      portionSheet(a.f, selMeal, editEntry, { qty: a.reduced ? a.grams : 1, unit: a.reduced ? 'g' : 'porcion', meal: selMeal });
    }
  });
  if (editEntry) $('#pdel', sh.el).onclick = () => { S.foods[SEL_DATE] = dayFoods(SEL_DATE).filter(x => x.id !== editEntry.id); save(); closeAllSheets(); render(); };
  draw();
}

/* manual */
function manualSheet(meal, entry, prefill) {
  const e = entry || prefill || { name: '', meal: meal || CUR_MEAL, kcal: '', p: '', c: '', f: '', fi: '', az: '', na: '', portion: '' };
  const sh = openSheet(entry ? 'Editar alimento' : 'Entrada manual', '<label class="f">Nombre</label><input class="inp" id="mn" value="' + esc(e.name) + '" placeholder="Ej. Sándwich de la cafetería">' +
    '<label class="f">Porción / descripción</label><input class="inp" id="mp" value="' + esc(e.portion || '') + '" placeholder="Ej. 1 pieza">' +
    '<div class="grid2"><div><label class="f">Calorías (kcal)</label><input class="inp" id="mk" type="number" inputmode="decimal" value="' + e.kcal + '"></div><div><label class="f">Proteína (g)</label><input class="inp" id="mpr" type="number" inputmode="decimal" value="' + e.p + '"></div><div><label class="f">Carbohidratos (g)</label><input class="inp" id="mc" type="number" inputmode="decimal" value="' + e.c + '"></div><div><label class="f">Grasa (g)</label><input class="inp" id="mf" type="number" inputmode="decimal" value="' + e.f + '"></div><div><label class="f">Fibra (g)</label><input class="inp" id="mfi" type="number" inputmode="decimal" value="' + (e.fi ?? '') + '"></div><div><label class="f">Azúcar (g)</label><input class="inp" id="maz" type="number" inputmode="decimal" value="' + (e.az ?? '') + '"></div><div><label class="f">Sodio (mg)</label><input class="inp" id="mna" type="number" inputmode="decimal" value="' + (e.na ?? '') + '"></div></div>' +
    '<label class="f">Comida</label><select class="inp" id="mm">' + MEALS.map(m => '<option value="' + m[0] + '"' + (m[0] === e.meal ? ' selected' : '') + '>' + m[1] + '</option>').join('') + '</select>' +
    (entry ? '' : '<label class="row" style="margin-top:12px"><input type="checkbox" id="msave"> Guardar también en "Mis alimentos"</label>'),
    { footer: (entry ? '<button class="btn danger" id="mdel">Eliminar</button>' : '') + '<button class="btn primary block" id="mok">Guardar</button>' });
  $('#mok', sh.el).onclick = () => {
    const name = $('#mn', sh.el).value.trim(); if (!name) { toast('Escribe un nombre'); return; }
    const o = { name, portion: $('#mp', sh.el).value.trim(), meal: $('#mm', sh.el).value, kcal: num($('#mk', sh.el).value), p: num($('#mpr', sh.el).value), c: num($('#mc', sh.el).value), f: num($('#mf', sh.el).value), fi: num($('#mfi', sh.el).value), az: num($('#maz', sh.el).value), na: num($('#mna', sh.el).value) };
    if (!o.kcal && (o.p || o.c || o.f)) o.kcal = r0(o.p * 4 + o.c * 4 + o.f * 9);
    if (entry) Object.assign(entry, o); else { addFoodEntry(SEL_DATE, { ...o, src: 'manual' }); if ($('#msave', sh.el).checked) saveCustomFromEntry(o); }
    save(); closeAllSheets(); render(); toast('Guardado');
  };
  const manualFields = { kcal: '#mk', p: '#mpr', c: '#mc', f: '#mf', fi: '#mfi', az: '#maz', na: '#mna' };
  const readManual = () => {
    const o = { name: $('#mn', sh.el).value.trim(), portion: $('#mp', sh.el).value.trim(), meal: $('#mm', sh.el).value };
    Object.entries(manualFields).forEach(([k, id]) => { o[k] = num($(id, sh.el).value); });
    if (!o.kcal && (o.p || o.c || o.f)) o.kcal = r0(o.p * 4 + o.c * 4 + o.f * 9);
    return o;
  };
  let manualCtl = null;
  const writeManual = o => {
    Object.entries(manualFields).forEach(([k, id]) => { $(id, sh.el).value = num(o[k]); });
    $('#mp', sh.el).value = o.portion || '';
    if (manualCtl) manualCtl.update();
  };
  manualCtl = limAttach({
    host: $('.body', sh.el), root: sh.el, primary: $('#mok', sh.el), edit: entry,
    get: () => [readManual()],
    smaller: (ratio, ch, apply) => {
      const sc = limScaled(readManual(), ratio);
      if (limCheck([sc], SEL_DATE, entry).over.length || NKEYS.every(k => !sc[k])) return null;
      if (apply) writeManual(sc);
      return Math.floor(ratio * 1000) / 10 + '% de la porción';
    },
    swap: a => {
      const alt = limEntryFromAlt(a, $('#mm', sh.el).value);
      $('#mn', sh.el).value = alt.name;
      writeManual(alt);
    }
  });
  if (entry) $('#mdel', sh.el).onclick = () => { S.foods[SEL_DATE] = dayFoods(SEL_DATE).filter(x => x.id !== entry.id); save(); closeAllSheets(); render(); };
}
function saveCustomFromEntry(o) {
  S.customFoods.push({ n: o.name, c: 'Míos', u: o.portion || '1 porción', g: 100, k: o.kcal, p: o.p, cb: o.c, f: o.f, fi: o.fi, az: o.az, na: o.na, custom: true, perPortion: true });
}

/* ===================== IA: adaptador Gemini / OpenAI ===================== */
const LS_GEMINI_KEY = 'fitia_gemini_key';
const LS_AI_PROVIDER = 'fitia_ai_provider';
// gemini-2.0-flash ya fue apagado por Google; estos modelos Flash tienen nivel gratuito (docs de dic 2026).
const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.1-flash-lite'];
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
const lsGet = (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const getOpenAIKey = () => lsGet(LS_APIKEY);
const getGeminiKey = () => lsGet(LS_GEMINI_KEY);
// Por defecto Gemini. Si alguien ya usaba su clave de OpenAI antes de esta versión, se respeta OpenAI.
function getProvider() { return 'openai'; }
const providerName = (p = getProvider()) => p === 'openai' ? 'OpenAI' : 'Gemini';
const getKey = () => getProvider() === 'openai' ? getOpenAIKey() : getGeminiKey();

function aiFail(code, status, message) { const err = new Error(message || code); err.code = code; if (status) err.status = status; return err; }

async function openaiChat(messages, opts, key) {
  const body = { model: 'gpt-4o-mini', messages, temperature: opts.temperature ?? 0.4 };
  if (opts.json) body.response_format = { type: 'json_object' };
  let res;
  try {
    res = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key }, body: JSON.stringify(body) });
  } catch (e) { throw aiFail('network'); }
  if (!res.ok) throw aiFail(res.status === 401 ? 'badkey' : res.status === 429 ? 'quota' : 'http', res.status);
  const j = await res.json();
  return j.choices?.[0]?.message?.content || '';
}

// Convierte los mensajes estilo OpenAI al formato de Gemini (contents + systemInstruction, imágenes como inline_data).
function toGeminiBody(messages, opts) {
  const sys = [], contents = [];
  for (const m of messages) {
    const parts = [];
    if (typeof m.content === 'string') parts.push({ text: m.content });
    else if (Array.isArray(m.content)) {
      for (const c of m.content) {
        if (c.type === 'text') parts.push({ text: c.text });
        else if (c.type === 'image_url') {
          const url = typeof c.image_url === 'string' ? c.image_url : c.image_url?.url || '';
          const mm = /^data:([^;,]+);base64,(.*)$/s.exec(url);
          if (mm) parts.push({ inline_data: { mime_type: mm[1], data: mm[2] } });
        }
      }
    }
    if (!parts.length) continue;
    if (m.role === 'system') { sys.push(...parts); continue; }
    const role = m.role === 'assistant' ? 'model' : 'user';
    const last = contents[contents.length - 1];
    if (last && last.role === role) last.parts.push(...parts); else contents.push({ role, parts });
  }
  if (!contents.length) contents.push({ role: 'user', parts: [{ text: 'Hola' }] });
  const body = { contents, generationConfig: { temperature: opts.temperature ?? 0.4 } };
  if (sys.length) body.systemInstruction = { parts: sys };
  if (opts.json) {
    body.generationConfig.responseMimeType = 'application/json';
    if (opts.schema) body.generationConfig.responseJsonSchema = opts.schema;
  }
  return body;
}

async function geminiChat(messages, opts, key) {
  const body = JSON.stringify(toGeminiBody(messages, opts));
  let lastErr = null;
  for (const model of GEMINI_MODELS) {
    let res;
    try {
      res = await fetch(GEMINI_BASE + model + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body });
    } catch (e) { throw aiFail('network'); }
    if (res.ok) {
      const j = await res.json();
      const cand = j.candidates?.[0];
      const txt = (cand?.content?.parts || []).filter(p => typeof p.text === 'string' && !p.thought).map(p => p.text).join('');
      if (!txt) throw aiFail(j.promptFeedback?.blockReason || cand?.finishReason === 'SAFETY' ? 'blocked' : 'empty');
      return txt;
    }
    let detail = '';
    try { const ej = await res.json(); detail = (ej.error?.status || '') + ' ' + (ej.error?.message || ''); } catch (e) { }
    if (res.status === 404) { lastErr = aiFail('model', 404); continue; } // prueba el siguiente modelo
    if (res.status === 429) throw aiFail('quota', 429);
    if (res.status === 401 || res.status === 403 || /API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(detail)) throw aiFail('badkey', res.status);
    if (res.status === 400 && /quota|RESOURCE_EXHAUSTED/i.test(detail)) throw aiFail('quota', 400);
    throw aiFail('http', res.status);
  }
  throw lastErr || aiFail('model', 404);
}

async function aiChat(messages, opts = {}) {
  const key = getKey();
  if (!key) throw aiFail('nokey');
  if (!isOnline()) throw aiFail('offline');
  return getProvider() === 'openai' ? openaiChat(messages, opts, key) : geminiChat(messages, opts, key);
}
function aiErrorMsg(e) {
  const p = providerName();
  if (e.code === 'nokey') return 'Para usar la IA agrega tu clave gratis de ' + p + ' en Ajustes ⚙️. Mientras tanto puedes registrar a mano o buscar en la base de alimentos.';
  if (e.code === 'offline') return 'Estás sin conexión. La IA necesita internet; puedes registrar a mano o buscar en la base de alimentos.';
  if (e.code === 'badkey') return 'La clave de ' + p + ' no es válida o no tiene permiso. Revísala en Ajustes ⚙️.';
  if (e.code === 'quota') return p === 'Gemini' ? 'Gemini llegó a su límite gratuito por ahora. Espera un minuto (o hasta mañana) e intenta de nuevo.' : 'OpenAI rechazó la solicitud por límite de uso o saldo. Revisa tu cuenta de OpenAI.';
  if (e.code === 'network') return 'No se pudo conectar con ' + p + '. Revisa tu internet e intenta de nuevo.';
  if (e.code === 'model') return 'El modelo de Gemini no está disponible ahora. Intenta más tarde o cambia de proveedor en Ajustes ⚙️.';
  if (e.code === 'blocked') return 'La IA no pudo analizar esto. Prueba con otra foto o descríbelo con palabras.';
  if (e.code === 'empty') return 'La IA no devolvió respuesta. Intenta de nuevo.';
  return 'La IA no respondió bien (' + (e.status || e.message) + '). Intenta de nuevo.';
}
function aiNotice() {
  if (!getKey()) return '<div class="note warn" style="margin-bottom:10px">Sin clave de IA: agrega tu clave gratis de ' + providerName() + ' en Ajustes ⚙️ para usar esta función. <button class="link" data-act="open-settings">Abrir Ajustes</button></div>';
  if (!isOnline()) return '<div class="note warn" style="margin-bottom:10px">Sin conexión: la IA necesita internet.</div>';
  return '';
}
function parseJSON(txt) {
  try { return JSON.parse(txt); } catch (e) { }
  const m = txt.match(/\{[\s\S]*\}/); if (m) { try { return JSON.parse(m[0]); } catch (e) { } }
  throw Object.assign(new Error('badjson'), { code: 'badjson' });
}
function profileContext() {
  const c = calc(); const p = S.profile;
  return 'Perfil: ' + (p.name || 'usuario') + ', ' + c.age + ' años, sexo ' + (c.sex === 'f' ? 'femenino' : 'masculino') + ', peso ' + c.w + ' kg, estatura ' + c.h + ' cm, nivel ' + (p.level || 'principiante') + '. Objetivo: ' + goalLabel(S.goal.type) + (S.goal.targetWeight ? ' (peso meta ' + S.goal.targetWeight + ' kg)' : '') + '. Meta diaria: ' + c.target + ' kcal, proteína ' + c.prot + ' g, carbohidratos ' + c.carbs + ' g, grasa ' + c.fat + ' g.' +
    ' Desglose: metabolismo basal ' + r0(c.bmr) + ' kcal, gasto total ' + r0(c.tdee) + ' kcal (incluye ' + r0(c.trainingExtra) + ' kcal adicionales por entrenamiento), ' +
    (c.mode === 'bajar' ? 'déficit ' + Math.max(0, r0(c.tdee) - c.target) : c.mode === 'musculo' ? 'superávit ' + Math.max(0, c.target - r0(c.tdee)) : 'mantenimiento, ajuste 0') + ' kcal.' +
    ' Diferencia respecto al mantenimiento: ' + calorieDelta(c) + (c.manual ? ' (calorías manuales)' : '') + '. Fecha estimada: ' + goalDateText(c) + '.' +
    (c.note ? ' Nota: ' + c.note : '') + ' Respeta esta meta y nunca recomiendes menos del mínimo seguro de ' + Math.ceil(c.floor) + ' kcal.' +
    (c.teen ? ' Es menor de edad: recomienda consultar a un nutriólogo.' : '');
}
const SAFETY_SYS = 'Eres un coach de fitness y nutrición amable que habla en español de México. El usuario puede ser adolescente: da recomendaciones seguras y moderadas, nunca dietas extremas, ayunos, restricciones severas, suplementos para bajar de peso ni lenguaje que promueva obsesión con el peso o el cuerpo. Prioriza comida real, descanso, hidratación y técnica. Si algo parece médico o riesgoso, recomienda consultar a un médico, nutriólogo o entrenador adulto. No inventes datos médicos.';

/* ---------- texto / foto con IA ---------- */
const FOOD_JSON_INSTR = 'Identifica cada alimento con su porción estimada y calcula calorías (kcal), proteína (p), carbohidratos (c), grasa (f), fibra (fi), azúcar (az) en gramos y sodio (na) en mg. Responde SOLO JSON con este formato: {"items":[{"nombre":"...","porcion":"ej. 2 piezas (100 g)","gramos":100,"kcal":0,"p":0,"c":0,"f":0,"fi":0,"az":0,"na":0}],"nota":"comentario breve opcional"}. Usa valores aproximados realistas.';
const FOOD_SCHEMA = { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { nombre: { type: 'string' }, porcion: { type: 'string' }, gramos: { type: 'number' }, kcal: { type: 'number' }, p: { type: 'number' }, c: { type: 'number' }, f: { type: 'number' }, fi: { type: 'number' }, az: { type: 'number' }, na: { type: 'number' } }, required: ['nombre', 'kcal'] } }, nota: { type: 'string' } }, required: ['items'] };
function foodTextSheet(meal) {
  CUR_MEAL = meal || CUR_MEAL;
  const sh = openSheet('Escribir comida', aiNotice() + '<label class="f">¿Qué comiste?</label><div class="chatbar"><textarea class="inp" id="tx" placeholder="Ej. 2 huevos revueltos, una tortilla y un vaso de leche"></textarea>' + (canVoice() ? '<button class="icon-btn" id="mic" aria-label="Dictar">🎙️</button>' : '') + '</div><label class="f">Comida</label><select class="inp" id="txm">' + MEALS.map(m => '<option value="' + m[0] + '"' + (m[0] === CUR_MEAL ? ' selected' : '') + '>' + m[1] + '</option>').join('') + '</select><div id="txout" style="margin-top:12px"></div>',
    { footer: '<button class="btn" id="txmanual">Manual</button><button class="btn primary block" id="txgo">✨ Analizar con IA</button>' });
  if ($('#mic', sh.el)) $('#mic', sh.el).onclick = (e) => listen(t => { $('#tx', sh.el).value = ($('#tx', sh.el).value + ' ' + t).trim(); }, e.currentTarget);
  $('#txmanual', sh.el).onclick = () => { const t = $('#tx', sh.el).value.trim(); sh.close(); manualSheet($('#txm', sh.el)?.value || CUR_MEAL, null, { name: t, meal: CUR_MEAL, kcal: '', p: '', c: '', f: '' }); };
  $('#txgo', sh.el).onclick = async () => {
    const text = $('#tx', sh.el).value.trim(); if (!text) { toast('Escribe qué comiste'); return; }
    const m = $('#txm', sh.el).value; const btn = $('#txgo', sh.el); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Analizando…';
    try {
      const out = await aiChat([{ role: 'system', content: 'Eres un nutriólogo que estima valores nutrimentales de comida, incluyendo comida mexicana. ' + FOOD_JSON_INSTR }, { role: 'user', content: text }], { json: true, temperature: 0.2, schema: FOOD_SCHEMA });
      reviewAIItems(parseJSON(out), m, sh);
    } catch (e) { $('#txout', sh.el).innerHTML = '<div class="note warn">' + esc(aiErrorMsg(e)) + '</div>'; }
    btn.disabled = false; btn.innerHTML = '✨ Analizar con IA';
  };
}
function foodPhotoSheet(meal) {
  CUR_MEAL = meal || CUR_MEAL;
  const sh = openSheet('Foto de tu comida', aiNotice() + '<div class="grid2"><label class="btn primary" style="position:relative;overflow:hidden">📷 Cámara<input type="file" accept="image/*" capture="environment" id="cam" hidden></label><label class="btn" style="position:relative;overflow:hidden">🖼️ Galería<input type="file" accept="image/*" id="gal" hidden></label></div><div id="phprev" style="margin-top:12px"></div><label class="f">Detalles opcionales</label><input class="inp" id="phnote" placeholder="Ej. el vaso es de 300 ml"><label class="f">Comida</label><select class="inp" id="phm">' + MEALS.map(m => '<option value="' + m[0] + '"' + (m[0] === CUR_MEAL ? ' selected' : '') + '>' + m[1] + '</option>').join('') + '</select><div id="phout" style="margin-top:12px"></div>',
    { footer: '<button class="btn primary block" id="phgo" disabled>✨ Analizar foto</button>' });
  let dataUrl = null;
  const onFile = async (e) => { const f = e.target.files[0]; if (!f) return; dataUrl = await resizeImage(f, 768, 0.8); $('#phprev', sh.el).innerHTML = '<img class="preview-img" src="' + dataUrl + '" alt="Foto">'; $('#phgo', sh.el).disabled = false; };
  $('#cam', sh.el).onchange = onFile; $('#gal', sh.el).onchange = onFile;
  $('#phgo', sh.el).onclick = async () => {
    if (!dataUrl) return; const btn = $('#phgo', sh.el); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Analizando…';
    try {
      const note = $('#phnote', sh.el).value.trim();
      const out = await aiChat([{ role: 'system', content: 'Eres un nutriólogo que estima porciones y valores nutrimentales a partir de fotos de comida, incluyendo comida mexicana. ' + FOOD_JSON_INSTR }, { role: 'user', content: [{ type: 'text', text: 'Analiza esta comida.' + (note ? ' Detalles: ' + note : '') }, { type: 'image_url', image_url: { url: dataUrl, detail: 'low' } }] }], { json: true, temperature: 0.2, schema: FOOD_SCHEMA });
      reviewAIItems(parseJSON(out), $('#phm', sh.el).value, sh);
    } catch (e) { $('#phout', sh.el).innerHTML = '<div class="note warn">' + esc(aiErrorMsg(e)) + '</div>'; }
    btn.disabled = false; btn.innerHTML = '✨ Analizar foto';
  };
}
function resizeImage(file, max = 768, q = 0.8) {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); res(cv.toDataURL('image/jpeg', q)); };
    img.onerror = rej; img.src = url;
  });
}
function reviewAIItems(data, meal, parentSheet) {
  const items = (data.items || []).map(i => ({ nombre: i.nombre || i.name || 'Alimento', porcion: i.porcion || '', gramos: num(i.gramos), kcal: num(i.kcal), p: num(i.p ?? i.proteina), c: num(i.c ?? i.carbs ?? i.carbohidratos), f: num(i.f ?? i.grasa), fi: num(i.fi ?? i.fibra), az: num(i.az ?? i.azucar), na: num(i.na ?? i.sodio), on: true }));
  if (!items.length) { toast('La IA no encontró alimentos'); return; }
  const out = parentSheet ? parentSheet.el.querySelector('[id$="out"]') : null;
  const html = '<div class="between"><h3>Revisa y ajusta antes de guardar</h3></div>' + (data.nota ? '<p class="small muted">' + esc(data.nota) + '</p>' : '') +
    '<div id="aiitems">' + items.map((it, i) => '<div class="card tight" data-i="' + i + '"><div class="row"><input type="checkbox" checked data-k="on"><input class="inp" data-k="nombre" value="' + esc(it.nombre) + '" style="padding:8px"></div><input class="inp small" data-k="porcion" value="' + esc(it.porcion) + '" style="padding:7px;margin-top:6px" placeholder="Porción"><div class="grid4" style="margin-top:6px">' + [['kcal', 'kcal'], ['p', 'Prot'], ['c', 'Carbs'], ['f', 'Grasa']].map(([k, l]) => '<div><label class="f" style="margin:2px 0">' + l + '</label><input class="inp" style="padding:7px" type="number" inputmode="decimal" data-k="' + k + '" value="' + r1(it[k]) + '"></div>').join('') + '</div><div class="grid3" style="margin-top:4px">' + [['fi', 'Fibra'], ['az', 'Azúcar'], ['na', 'Sodio mg']].map(([k, l]) => '<div><label class="f" style="margin:2px 0">' + l + '</label><input class="inp" style="padding:7px" type="number" inputmode="decimal" data-k="' + k + '" value="' + r1(it[k]) + '"></div>').join('') + '</div></div>').join('') + '</div>' +
    '<label class="f">Comida</label><select class="inp" id="aim">' + MEALS.map(m => '<option value="' + m[0] + '"' + (m[0] === meal ? ' selected' : '') + '>' + m[1] + '</option>').join('') + '</select><button class="btn primary block" id="aisave" style="margin-top:12px">Guardar en mi registro</button>';
  let host;
  if (out) { out.innerHTML = html; host = out; }
  else { host = openSheet('Resultado', html).el; }
  const aiRead = () => $$('#aiitems .card', host).filter(card => $('[data-k=on]', card).checked).map(card => {
    const get = k => $('[data-k=' + k + ']', card);
    const it = items[num(card.dataset.i)];
    return { name: get('nombre').value.trim() || it.nombre, portion: get('porcion').value.trim(), grams: it.gramos, meal: $('#aim', host).value, src: 'ia', kcal: r0(num(get('kcal').value)), p: num(get('p').value), c: num(get('c').value), f: num(get('f').value), fi: num(get('fi').value), az: num(get('az').value), na: num(get('na').value), _card: card, _it: it, ...(it._alt ? { ref: it._alt } : {}) };
  });
  const aiWrite = (e, value) => {
    const get = k => $('[data-k=' + k + ']', e._card);
    get('nombre').value = value.name;
    get('porcion').value = value.portion || '';
    NKEYS.forEach(k => { get(k).value = num(value[k]); });
    e._it.gramos = value.grams || 0;
    if (value.ref) e._it._alt = value.ref;
  };
  $('#aisave', host).onclick = () => {
    const list = aiRead();
    list.forEach(e => {
      const clean = { ...e }; delete clean._card; delete clean._it;
      addFoodEntry(SEL_DATE, clean);
    });
    closeAllSheets(); render(); toast(list.length + ' alimento(s) guardado(s)');
  };
  let aiCtl = null;
  aiCtl = limAttach({
    host: host.classList.contains('sheet') ? $('.body', host) : host,
    root: host, before: $('#aisave', host), primary: $('#aisave', host),
    get: aiRead, target: limMainTarget,
    smaller: (ratio, ch, apply) => {
      const list = aiRead(), scaled = list.map(e => limScaled(e, ratio));
      const check = limCheck(scaled, SEL_DATE);
      if (check.over.length || scaled.every(e => NKEYS.every(k => !e[k]))) return null;
      if (apply) { list.forEach((e, i) => aiWrite(e, scaled[i])); aiCtl && aiCtl.update(); }
      return Math.floor(ratio * 1000) / 10 + '% de ' + (list.length > 1 ? 'cada alimento seleccionado' : 'la porción');
    },
    swap: a => {
      const list = aiRead();
      const ti = limMainTarget({ entries: list, ch: limCheck(list, SEL_DATE) });
      if (!ti) return;
      aiWrite(ti.entry, limEntryFromAlt(a, $('#aim', host).value));
      aiCtl.update();
    }
  });
}

/* ---------- código de barras ---------- */
let scanStream = null, scanSession = 0, scanOwner = null, zxingPromise = null, nativeBCPromise = null;
const BC_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'];
function stopScan(owner) {
  if (owner && scanOwner && scanOwner !== owner) return;
  scanSession++;
  if (scanStream) { scanStream.getTracks().forEach(t => t.stop()); scanStream = null; }
  const prev = scanOwner; scanOwner = null;
  if (prev) prev();
}
function loadZXing() {
  if (window.ZXing) return Promise.resolve(window.ZXing);
  if (!zxingPromise) {
    zxingPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      const fail = () => { s.remove(); zxingPromise = null; reject(new Error('No se pudo cargar el lector de códigos')); };
      s.src = 'vendor/zxing-0.21.3.min.js';
      s.onload = () => window.ZXing ? resolve(window.ZXing) : fail();
      s.onerror = fail;
      document.head.appendChild(s);
    });
  }
  return zxingPromise;
}
function nativeBarcodeDetector() {
  if (!nativeBCPromise) nativeBCPromise = (async () => {
    try {
      if (!('BarcodeDetector' in window) || !window.BarcodeDetector) return null;
      let formats = BC_FORMATS;
      if (typeof window.BarcodeDetector.getSupportedFormats === 'function') {
        const supported = await window.BarcodeDetector.getSupportedFormats();
        formats = BC_FORMATS.filter(f => supported.includes(f));
      }
      // Si faltan formatos, el lector incluido puede leer todos.
      if (formats.length < BC_FORMATS.length) return null;
      return new window.BarcodeDetector({ formats });
    } catch (e) { return null; }
  })();
  return nativeBCPromise;
}
function expandUPCE(code) {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const n = code[0], d = code.slice(1, 7), last = d[5], c = code[7];
  if (last <= '2') return n + d.slice(0, 2) + last + '0000' + d.slice(2, 5) + c;
  if (last === '3') return n + d.slice(0, 3) + '00000' + d.slice(3, 5) + c;
  if (last === '4') return n + d.slice(0, 4) + '00000' + d[4] + c;
  return n + d.slice(0, 5) + '0000' + last + c;
}
function drawBarcodeCanvas(source, sw, sh, max, canvas = document.createElement('canvas'), crop = false) {
  let x = 0, y = 0, w = sw, h = sh;
  if (crop) { w = sw * .7; h = sh * .7; x = (sw - w) / 2; y = (sh - h) / 2; }
  const scale = crop ? Math.min(2, max / Math.max(w, h)) : Math.min(1, max / Math.max(w, h));
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, x, y, w, h, 0, 0, canvas.width, canvas.height);
  return canvas;
}
async function decodeBarcodeCanvas(canvas, opts = {}) {
  const native = await nativeBarcodeDetector();
  if (native) {
    try {
      const codes = await native.detect(canvas);
      const found = codes && codes.find(c => c.rawValue);
      if (found) return { code: String(found.rawValue), format: found.format };
    } catch (e) { nativeBCPromise = Promise.resolve(null); }
    // Si el lector nativo falla en la cámara, intenta con el incluido de vez en cuando.
    if (!opts.photo && opts.frame % 4 !== 0) return null;
  }
  const Z = await loadZXing();
  const reader = new Z.MultiFormatReader();
  const F = Z.BarcodeFormat, H = Z.DecodeHintType;
  const hints = new Map();
  hints.set(H.POSSIBLE_FORMATS, [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128]);
  if (opts.photo || opts.frame % 3 === 0) hints.set(H.TRY_HARDER, true);
  const w = canvas.width, h = canvas.height;
  const pixels = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; i < gray.length; i++, j += 4) gray[i] = (pixels[j] * 77 + pixels[j + 1] * 150 + pixels[j + 2] * 29) >> 8;
  const sources = [new Z.RGBLuminanceSource(gray, w, h)];
  if (opts.photo || opts.frame % 3 === 1) {
    const rotated = new Uint8ClampedArray(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rotated[(w - 1 - x) * h + y] = gray[y * w + x];
    sources.push(new Z.RGBLuminanceSource(rotated, h, w));
  }
  const binarizers = opts.photo ? [Z.HybridBinarizer, Z.GlobalHistogramBinarizer] : [Z.HybridBinarizer];
  for (const B of binarizers) {
    for (const source of sources) {
      try {
        const r = reader.decode(new Z.BinaryBitmap(new B(source)), hints);
        if (r && r.getText()) {
          const fmt = r.getBarcodeFormat();
          return { code: String(r.getText()), format: fmt === F.UPC_E ? 'upc_e' : fmt === F.UPC_A ? 'upc_a' : fmt === F.EAN_8 ? 'ean_8' : fmt === F.EAN_13 ? 'ean_13' : 'code_128' };
        }
      } catch (e) { /* No hay código en este intento. */ }
    }
  }
  return null;
}
function loadBarcodeImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('imagen')); };
    img.src = url;
  });
}
function cameraErrorMsg(e) {
  const n = e && e.name;
  if (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError') return 'No tenemos permiso para usar la cámara. Permite el acceso a la cámara en la configuración de tu navegador y vuelve a intentarlo, o usa una foto o escribe el número.';
  if (n === 'NotFoundError' || n === 'DevicesNotFoundError') return 'No encontramos ninguna cámara en este dispositivo. Puedes escanear desde una foto o escribir el número.';
  if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError') return 'No se pudo iniciar la cámara. Puede que otra aplicación la esté usando. Ciérrala e intenta de nuevo, o usa una foto.';
  if (n === 'OverconstrainedError') return 'La cámara no admite la configuración solicitada. Usa una foto o escribe el número.';
  return 'No se pudo abrir la cámara. Intenta de nuevo, escanea desde una foto o escribe el número.';
}
function barcodeSheet(meal) {
  CUR_MEAL = meal || CUR_MEAL;
  let closed = false, seq = 0, photoSeq = 0;
  const owner = () => {
    const view = $('#scanview', sh.el);
    if (view) view.hidden = true;
    const v = $('#scanvid', sh.el); if (v) v.srcObject = null;
    const t = $('#scantorch', sh.el); if (t) { t.hidden = true; t.onclick = null; }
    const start = $('#scanstart', sh.el); if (start) { start.hidden = false; start.disabled = false; start.textContent = '📷 Escanear con la cámara'; }
    const stop = $('#scanstop', sh.el); if (stop) stop.hidden = true;
  };
  const sh = openSheet('Código de barras', '<div id="scanbox"><div class="scan-view" id="scanview" hidden><video class="scan" id="scanvid" playsinline webkit-playsinline autoplay muted></video><div class="scan-frame" aria-hidden="true"></div><span class="scan-hint">Coloca el código de barras dentro del marco</span><button class="btn scan-torch" id="scantorch" aria-pressed="false" hidden>🔦 Linterna</button></div><div class="row scan-actions"><button class="btn primary block" id="scanstart">📷 Escanear con la cámara</button><button class="btn block" id="scanstop" hidden>Detener cámara</button></div></div>' +
    '<div id="scanmsg" role="status" aria-live="polite"></div>' +
    '<div class="grid2" style="margin-top:10px"><label class="btn scan-file">📷 Escanear desde foto<input type="file" accept="image/*" capture="environment" id="bphoto" hidden></label><label class="btn scan-file">🖼️ Desde fototeca<input type="file" accept="image/*" id="bphoto2" hidden></label></div><button class="btn scan-file block" id="bmanual" style="margin-top:8px">⌨️ Escribir número</button>' +
    '<label class="btn block scan-file" style="margin-top:8px">🖼️ Elegir imagen de la galería<input type="file" accept="image/*" id="bgallery" hidden></label>' +
    '<div id="bmanualbox"><label class="f">Escribir número</label><div class="row"><input class="inp" id="bcode" inputmode="numeric" autocomplete="off" aria-label="Escribir número del código de barras" placeholder="Ej. 7501055300075"><button class="btn primary" id="bgo">Buscar</button></div></div>' +
    '<p class="small muted">Primero buscamos entre los productos guardados en la app, incluso sin internet. Si no aparece, consultamos Open Food Facts y USDA.</p><div id="bres"></div>',
    { onClose: () => { closed = true; seq++; photoSeq++; stopScan(owner); } });

  const resEl = $('#bres', sh.el), msg = $('#scanmsg', sh.el);
  const status = (text, warn) => {
    if (closed) return;
    msg.innerHTML = text ? '<div class="' + (warn ? 'note warn' : 'small muted') + '" style="margin-top:8px">' + esc(text) + '</div>' : '';
  };
  const missing = (code, text, prefill) => {
    const p = prefill || {};
    const known = p.name || p.brand;
    resEl.innerHTML = '<div class="note warn">' + esc(text) + (known ? '<div style="margin-top:6px"><b>' + esc(bcDisplayName(p, code)) + '</b><div class="small">Fuente: ' + esc((p.sources || [p.source]).join(' + ')) + '</div></div>' : '') + '<div class="small" style="margin-top:4px">Código: ' + esc(code) + '</div></div>' +
      '<button class="btn primary block" id="bcreate" style="margin-top:8px">' + (known ? 'Completar con los datos de la etiqueta' : '＋ Crear alimento con este código') + '</button>' +
      '<button class="btn block" id="bretry" style="margin-top:8px">Volver a buscar</button>' + bcOffLink(code);
    $('#bcreate', sh.el).onclick = () => {
      customFoodSheet(food => { sh.close(); portionSheet(food, CUR_MEAL); }, code, prefill || null);
    };
    $('#bretry', sh.el).onclick = () => lookup(code);
  };
  const showLocal = local => {
    const mine = (S.customFoods || []).includes(local);
    const source = mine ? 'Guardado en Mis alimentos' : local.online || (S.onlineFoods || []).includes(local) ? 'Guardado en la app · ' + (local.source || 'búsqueda anterior') : 'Guardado en la app · disponible sin conexión';
    resEl.innerHTML = '<div class="card tight"><div class="row"><div class="grow"><b>' + esc(local.n) + '</b><div class="small muted">Por 100 ' + (/ml/.test(local.u || '') ? 'ml' : 'g') + ': ' + r0(local.k) + ' kcal · P ' + r1(local.p) + ' · C ' + r1(local.cb) + ' · G ' + r1(local.f) + '</div><div class="small muted" style="margin-top:4px">' + esc(source) + '</div></div></div><div class="row" style="margin-top:10px"><button class="btn primary block" id="badd">Elegir porción</button></div></div>';
    $('#badd', sh.el).onclick = () => portionSheet(local, CUR_MEAL);
  };
  const lookup = async (input, format) => {
    if (closed) return;
    let raw = String(input ?? '').trim().replace(/[\u200B-\u200D\uFEFF]/g, '');
    const gs1 = raw.match(/^(?:\(01\)|01)(\d{14})(?:\(.*\)|(?:10|11|13|15|17|21|30|37).*|$)/);
    if (gs1 && (raw.startsWith('(01)') || raw.length >= 18)) raw = gs1[1];
    let code = /^[\d\s-]+$/.test(raw) ? raw.replace(/\D/g, '') : raw;
    if (!code || (format !== 'code_128' && code.length < 6) || code.length > 100) { toast('Código no válido'); return; }
    stopScan(owner);
    const my = ++seq;
    photoSeq++;
    status('');
    const current = () => !closed && my === seq;
    $('#bcode', sh.el).value = code;
    resEl.innerHTML = '<div class="empty" role="status"><span class="spinner" style="border-top-color:var(--acc)"></span> Buscando en la app…</div>';
    const upcExpanded = format === 'upc_e' ? expandUPCE(code) : null;
    try {
      let local = await offlineBarcodeFood(code);
      if (!current()) return;
      if (!local && upcExpanded) {
        local = await offlineBarcodeFood(upcExpanded);
        if (!current()) return;
        if (local) code = upcExpanded;
      }
      if (!local && !format) {
        const manualExpanded = expandUPCE(code);
        if (manualExpanded) {
          local = await offlineBarcodeFood(manualExpanded);
          if (!current()) return;
          if (local) code = manualExpanded;
        }
      }
      if (local) { showLocal(local); return; }
      const onlineCode = upcExpanded || code;
      const knownLocal = await offlineBarcodeName(onlineCode);
      if (!current()) return;
      const localPartial = () => knownLocal ? mergeBarcodeResults([knownLocal]) : null;
      if (!isOnline()) {
        missing(onlineCode, knownLocal ? 'Sin conexión: encontramos el nombre guardado en la app, pero faltan los datos nutrimentales. Puedes completarlos con la etiqueta.' : 'Sin conexión: ese código no está guardado en la app. Puedes crear el alimento o volver a buscarlo cuando tengas internet.', localPartial());
        return;
      }
      resEl.innerHTML = '<div class="empty" role="status"><span class="spinner" style="border-top-color:var(--acc)"></span> Buscando en 3 bases…<div class="small muted" style="margin-top:6px">Open Food Facts, búsqueda de Open Food Facts y USDA FoodData Central</div></div>';
      const r = await onlineBarcodeLookup(onlineCode, 6000);
      if (!current()) return;
      let p = r.product;
      if (knownLocal) p = mergeBarcodeResults((p ? [{ ...p, priority: 0 }] : []).concat([knownLocal]));
      if (p && bcComplete(p)) { showBarcodeFood(p, onlineCode, sh); return; }
      if (p) {
        missing(onlineCode, 'Encontramos el producto, pero faltan datos nutrimentales. Solo escribe los valores de su etiqueta.', p);
        return;
      }
      if (!isOnline() || r.failures || r.timedOut) {
        missing(onlineCode, !isOnline() ? 'Se perdió la conexión. Puedes crear el alimento o volver a buscarlo cuando tengas internet.' : 'No encontramos el producto y alguna de las bases no respondió a tiempo. Intenta de nuevo o créalo con los datos de su etiqueta.');
      } else {
        missing(onlineCode, 'No encontramos ese producto en Open Food Facts ni en USDA. Puedes crear el alimento con los datos de su etiqueta.');
      }
    } catch (e) {
      if (current()) missing(code, 'No se pudieron consultar las bases de alimentos. Intenta de nuevo o crea el alimento manualmente.');
    }
  };

  const detected = (d) => {
    if (!d || closed) return;
    try { beep(1200, 100); } catch (e) { }
    vibrate(80);
    lookup(d.code, d.format);
  };
  $('#bgo', sh.el).onclick = () => { seq++; lookup($('#bcode', sh.el).value); };
  $('#bcode', sh.el).onkeydown = (e) => { if (e.key === 'Enter') lookup(e.target.value); };
  $('#bmanual', sh.el).onclick = () => {
    stopScan(owner); photoSeq++; status('');
    const input = $('#bcode', sh.el); input.focus(); input.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const onPhoto = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    e.target.value = '';
    stopScan(owner);
    const my = ++photoSeq;
    seq++;
    resEl.innerHTML = '';
    status('Leyendo el código de la foto…');
    let img;
    try { img = await loadBarcodeImage(file); }
    catch (err) { if (!closed && my === photoSeq) status('No se pudo abrir esa imagen. Prueba con otra foto o escribe el número.', true); return; }
    try {
      const w = img.naturalWidth, h = img.naturalHeight;
      let d = await decodeBarcodeCanvas(drawBarcodeCanvas(img, w, h, 1600), { photo: true });
      if (closed || my !== photoSeq) return;
      if (!d && Math.max(w, h) > 1600) d = await decodeBarcodeCanvas(drawBarcodeCanvas(img, w, h, 3200), { photo: true });
      if (closed || my !== photoSeq) return;
      if (!d && Math.max(w, h) > 900) d = await decodeBarcodeCanvas(drawBarcodeCanvas(img, w, h, 900), { photo: true });
      if (closed || my !== photoSeq) return;
      if (!d) d = await decodeBarcodeCanvas(drawBarcodeCanvas(img, w, h, 1600, undefined, true), { photo: true });
      if (closed || my !== photoSeq) return;
      if (d) { status(''); detected(d); }
      else status('No encontramos un código de barras en la foto. Acércate, busca buena luz y evita reflejos, o escribe el número.', true);
    } catch (err) {
      if (!closed && my === photoSeq) status('No se pudo cargar el lector de códigos. Conéctate a internet una vez para descargarlo, o escribe el número.', true);
    }
  };
  $('#bphoto', sh.el).onchange = onPhoto;
  $('#bphoto2', sh.el).onchange = onPhoto;
  $('#bgallery', sh.el).onchange = onPhoto;

  $('#scanstop', sh.el).onclick = () => { stopScan(owner); status(''); };
  $('#scanstart', sh.el).onclick = async () => {
    stopScan();
    photoSeq++;
    status('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      status(window.isSecureContext === false ? 'La cámara necesita una conexión segura (HTTPS). Puedes usar una foto o escribir el número.' : 'Este navegador o dispositivo no permite usar la cámara aquí. Puedes escanear desde una foto o escribir el número.', true);
      return;
    }
    const session = ++scanSession;
    scanOwner = owner;
    const active = () => !closed && session === scanSession;
    const start = $('#scanstart', sh.el);
    start.disabled = true; start.textContent = 'Abriendo cámara…';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (!active()) { stream.getTracks().forEach(t => t.stop()); return; }
      scanStream = stream;
      const v = $('#scanvid', sh.el);
      v.muted = true; v.playsInline = true;
      v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.setAttribute('muted', '');
      $('#scanview', sh.el).hidden = false;
      v.srcObject = stream;
      await v.play();
      if (!active()) return;
      const native = await nativeBarcodeDetector();
      if (!native) await loadZXing();
      if (!active()) return;
      start.hidden = true; $('#scanstop', sh.el).hidden = false;
      const track = stream.getVideoTracks()[0], torch = $('#scantorch', sh.el);
      let caps = {};
      try { caps = track && typeof track.getCapabilities === 'function' ? track.getCapabilities() || {} : {}; } catch (e) { }
      if (caps.torch && typeof track.applyConstraints === 'function') {
        let on = false;
        torch.hidden = false; torch.textContent = '🔦 Encender linterna'; torch.setAttribute('aria-pressed', 'false');
        torch.onclick = async () => {
          torch.disabled = true;
          try {
            await track.applyConstraints({ advanced: [{ torch: !on }] });
            if (active()) { on = !on; torch.textContent = on ? '🔦 Apagar linterna' : '🔦 Encender linterna'; torch.setAttribute('aria-pressed', String(on)); status(''); }
          } catch (e) { if (active()) status('No se pudo cambiar la linterna.', true); }
          finally { torch.disabled = false; }
        };
      }
      if (track) track.addEventListener('ended', () => { if (active()) { stopScan(owner); status('La cámara se desconectó. Vuelve a abrirla o usa una foto.', true); } });
      const canvas = document.createElement('canvas');
      let frame = 0;
      const tick = async () => {
        if (!active()) return;
        try {
          if (v.readyState >= 2 && v.videoWidth && v.videoHeight) {
            drawBarcodeCanvas(v, v.videoWidth, v.videoHeight, 1280, canvas);
            const d = await decodeBarcodeCanvas(canvas, { frame: frame++ });
            if (!active()) return;
            if (d) { stopScan(owner); detected(d); return; }
          }
        } catch (e) {
          if (active() && !window.ZXing) { stopScan(owner); status('No se pudo cargar el lector de códigos. Conéctate a internet una vez o escribe el número.', true); return; }
        }
        if (active()) setTimeout(tick, 200);
      };
      tick();
    } catch (e) {
      if (!active()) return;
      stopScan(owner);
      status(cameraErrorMsg(e), true);
    }
  };
  nativeBarcodeDetector().then(native => { if (!native && !closed) loadZXing().catch(() => {}); });
}
function showBarcodeFood(p, code, sh) {
  const name = bcDisplayName(p, code);
  const round = v => v == null ? 0 : Math.round(v * 10) / 10;
  const unit = p.liquid ? 'ml' : 'g';
  const g = p.g || 100;
  const food = {
    n: name, c: 'Código', u: p.g ? '1 porción (' + r1(g) + ' ' + unit + ')' : '100 ' + unit, g,
    k: round(p.k), p: round(p.p), cb: round(p.cb), f: round(p.f),
    fi: p.fi == null ? null : round(p.fi), az: p.az == null ? null : round(p.az), na: p.na == null ? null : round(p.na),
    custom: true, barcode: code, source: (p.sources || [p.source]).join(' + ')
  };
  if (p.brand) food.brand = p.brand;
  cacheBarcodeFood(food);
  $('#bres', sh.el).innerHTML = '<div class="card tight"><div class="row">' + (p.image ? '<img class="thumb" src="' + esc(p.image) + '" alt="">' : '') + '<div class="grow"><b>' + esc(name) + '</b><div class="small muted">Por 100 ' + unit + ': ' + r0(food.k) + ' kcal · P ' + r1(food.p) + ' · C ' + r1(food.cb) + ' · G ' + r1(food.f) + '</div><div class="small muted" style="margin-top:4px">Fuente: ' + esc(food.source) + '</div></div></div><div class="row" style="margin-top:10px"><button class="btn primary block" id="badd">Elegir porción</button><button class="btn" id="bsave">Guardar en Míos</button></div></div>';
  $('#badd', sh.el).onclick = () => portionSheet(food, CUR_MEAL);
  $('#bsave', sh.el).onclick = () => {
    const existing = S.customFoods.find(f => f.n === food.n);
    if (!existing) S.customFoods.push({ ...food });
    else if (!existing.barcode) existing.barcode = code;
    else if (barcodeKey(existing.barcode) !== barcodeKey(code)) {
      existing.barcodes = [...new Set((existing.barcodes || [existing.barcode]).concat(code))];
    }
    save(); toast('Guardado en Mis alimentos');
  };
}

/* ---------- mis alimentos / recetas ---------- */
function myFoodsSheet() {
  const sh = openSheet('Mis alimentos y recetas', '<div class="row"><button class="btn primary block" id="newfood">＋ Alimento propio</button><button class="btn block" id="newrecipe">＋ Receta</button></div><div class="section-title"><h2>⭐ Favoritos</h2></div><div class="list" id="favs"></div><div class="section-title"><h2>Propios y recetas</h2></div><div class="list" id="mine"></div>');
  const draw = () => {
    const favs = S.favorites.map(foodByName).filter(Boolean);
    $('#favs', sh.el).innerHTML = favs.length ? favs.map(foodRow).join('') : '<div class="empty">Marca ☆ en la búsqueda para guardar favoritos</div>';
    const mine = S.customFoods.concat(S.recipes);
    $('#mine', sh.el).innerHTML = mine.length ? mine.map(f => foodRow(f).replace('<button class="icon-btn" data-fav', '<button class="icon-btn" data-delfood')).map((s, i) => s.replace(/>(⭐|☆)<\/button>/, '>🗑️</button>')).join('') : '<div class="empty">Aún no tienes alimentos propios</div>';
  };
  const click = (e) => {
    const row = e.target.closest('[data-food]'); if (!row) return;
    const f = foodByName(row.dataset.food); if (!f) return;
    if (e.target.closest('[data-delfood]')) { S.customFoods = S.customFoods.filter(x => x !== f); S.recipes = S.recipes.filter(x => x !== f); save(); draw(); return; }
    if (e.target.closest('[data-fav]')) { toggleFav(row.dataset.food); draw(); return; }
    portionSheet(f, CUR_MEAL);
  };
  $('#favs', sh.el).onclick = click; $('#mine', sh.el).onclick = click;
  $('#newfood', sh.el).onclick = () => customFoodSheet(draw);
  $('#newrecipe', sh.el).onclick = () => recipeSheet(draw);
  draw();
}
function customFoodSheet(done, barcode, prefill) {
  const pf = prefill || {};
  const pg = pf.g > 0 ? r1(pf.g) : 100;
  const liquid = !!pf.liquid;
  const unit = liquid ? 'ml' : 'g';
  const val = field => prefill && pf[field] != null ? String(r1(pf[field] * pg / 100)) : '';
  const known = !!(pf.name || pf.brand);
  const portion = pf.g ? '1 porción (' + pg + ' ' + unit + ')' : prefill ? '100 ' + unit : '1 porción';
  const sh = openSheet('Alimento propio', '' + (barcode ? '<div class="note">Código de barras: <b>' + esc(barcode) + '</b>. La próxima vez que lo escanees, lo encontrarás aquí.</div>' : '') +
    '<label class="f">Nombre</label><input class="inp" id="cn" value="' + esc(pf.name || pf.brand || '') + '">' +
    '<label class="f">Marca (opcional)</label><input class="inp" id="cbrand" value="' + esc(pf.brand || '') + '">' +
    (!barcode ? '<label class="f">Código de barras (opcional)</label><input class="inp" id="cbarcode" inputmode="numeric" autocomplete="off">' : '') +
    '<div class="grid2"><div><label class="f">Porción</label><input class="inp" id="cu" value="' + esc(portion) + '"></div><div><label class="f">Gramos de la porción</label><input class="inp" id="cg" type="number" step="any" min="0" value="' + pg + '"></div></div>' +
    '<div class="grid2"><div><label class="f">Calorías</label><input class="inp" id="ck" type="number" step="any" min="0" value="' + val('k') + '"></div><div><label class="f">Proteína (g)</label><input class="inp" id="cp" type="number" step="any" min="0" value="' + val('p') + '"></div><div><label class="f">Carbs (g)</label><input class="inp" id="cc" type="number" step="any" min="0" value="' + val('cb') + '"></div><div><label class="f">Grasa (g)</label><input class="inp" id="cf" type="number" step="any" min="0" value="' + val('f') + '"></div><div><label class="f">Fibra (g)</label><input class="inp" id="cfi" type="number" step="any" min="0" value="' + val('fi') + '"></div><div><label class="f">Azúcar (g)</label><input class="inp" id="caz" type="number" step="any" min="0" value="' + val('az') + '"></div><div><label class="f">Sodio (mg)</label><input class="inp" id="cna" type="number" step="any" min="0" value="' + val('na') + '"></div></div>' +
    '<p class="small muted">Escribe los valores de UNA porción.</p>' + bcOffLink(barcode), { footer: '<button class="btn primary block" id="cok">Guardar</button>' });
  $('#cok', sh.el).onclick = () => {
    const baseName = $('#cn', sh.el).value.trim(); if (!baseName) { toast('Escribe un nombre'); return; }
    const brand = $('#cbrand', sh.el).value.trim();
    const n = brand && !norm(baseName).includes(norm(brand)) ? baseName + ' · ' + brand : baseName;
    let savedCode = barcode ? String(barcode) : $('#cbarcode', sh.el).value.trim();
    if (savedCode && /^[\d\s-]+$/.test(savedCode)) savedCode = savedCode.replace(/\D/g, '');
    if (savedCode && (!barcode) && !/^\d{6,14}$/.test(savedCode)) { toast('Código de barras no válido'); return; }
    const g = num($('#cg', sh.el).value, 100) || 100; const k = 100 / g;
    let kcal = num($('#ck', sh.el).value); const p = num($('#cp', sh.el).value), c = num($('#cc', sh.el).value), f = num($('#cf', sh.el).value);
    if (known && ['#ck', '#cp', '#cc', '#cf'].every(id => $(id, sh.el).value.trim() === '')) { toast('Escribe las calorías o los macronutrientes de la etiqueta'); return; }
    if (!kcal) kcal = p * 4 + c * 4 + f * 9;
    let u = $('#cu', sh.el).value.trim() || '1 porción';
    const food = { n, c: 'Míos', u, g, k: kcal * k, p: p * k, cb: c * k, f: f * k, fi: num($('#cfi', sh.el).value) * k, az: num($('#caz', sh.el).value) * k, na: num($('#cna', sh.el).value) * k, custom: true };
    if (savedCode) food.barcode = savedCode;
    if (brand) food.brand = brand;
    S.customFoods.push(food);
    save(); sh.close(); done && done(food); toast('Alimento guardado');
  };
}

function recipeSheet(done) {
  const ing = [];
  const sh = openSheet('Nueva receta', '<label class="f">Nombre de la receta</label><input class="inp" id="rn" placeholder="Ej. Licuado de proteína"><label class="f">Buscar ingrediente</label><input class="inp" id="rq" placeholder="Ej. plátano"><div class="list" id="rres"></div><div class="section-title"><h2>Ingredientes</h2></div><div class="list" id="ring"></div><div class="grid2"><div><label class="f">Porciones que rinde</label><input class="inp" id="rserv" type="number" value="1" min="1"></div></div><div class="card" id="rtot" style="margin-top:12px"></div>', { footer: '<button class="btn primary block" id="rok">Guardar receta</button>' });
  const draw = () => {
    $('#ring', sh.el).innerHTML = ing.length ? ing.map((x, i) => '<div class="item"><div class="grow"><b>' + esc(x.f.n) + '</b><span>' + (x.f.chain && x.f.unknownWeight ? r1(x.g / x.f.g) + ' porción(es)' : x.g + (x.f.chain && x.f.liquid ? ' ml' : ' g')) + '</span></div><div class="kcal">' + r0(scaleFood(x.f, x.g).kcal) + '<small>kcal</small></div><button class="icon-btn" data-rm="' + i + '" style="width:32px;height:32px">✕</button></div>').join('') : '<div class="empty">Agrega ingredientes</div>';
    const serv = Math.max(1, num($('#rserv', sh.el).value, 1));
    const tot = { kcal: 0, p: 0, c: 0, f: 0 }; let grams = 0;
    ing.forEach(x => { const m = scaleFood(x.f, x.g); tot.kcal += m.kcal; tot.p += m.p; tot.c += m.c; tot.f += m.f; grams += x.g; });
    $('#rtot', sh.el).innerHTML = '<b>Por porción:</b> ' + r0(tot.kcal / serv) + ' kcal · P ' + r1(tot.p / serv) + ' · C ' + r1(tot.c / serv) + ' · G ' + r1(tot.f / serv) + ' <span class="muted small">(' + r0(grams / serv) + ' g)</span>';
  };
  $('#rq', sh.el).oninput = () => { const q = norm($('#rq', sh.el).value.trim()); $('#rres', sh.el).innerHTML = q ? allFoods().filter(f => norm(f.n).includes(q)).slice(0, 6).map(f => '<div class="item" data-add="' + esc(f.n) + '"><div class="grow"><b>' + esc(f.n) + '</b><span>' + esc(f.chain ? chainServing(f) : f.u + ' · ' + f.g + ' g') + '</span></div><span>＋</span></div>').join('') : ''; };
  $('#rres', sh.el).onclick = (e) => { const r = e.target.closest('[data-add]'); if (!r) return; const f = foodByName(r.dataset.add); let g;
    if (f.chain && f.unknownWeight) { const portions = prompt('¿Cuántas porciones de ' + f.n + '?', 1); if (portions === null) return; g = num(portions, 1) * f.g; }
    else { const amount = prompt('¿Cuántos ' + (f.chain && f.liquid ? 'mililitros' : 'gramos') + ' de ' + f.n + '?', f.g); if (amount === null) return; g = num(amount, f.g); }
    ing.push({ f, g: num(g, f.g) }); $('#rq', sh.el).value = ''; $('#rres', sh.el).innerHTML = ''; draw(); };
  $('#ring', sh.el).onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b) { ing.splice(+b.dataset.rm, 1); draw(); } };
  $('#rserv', sh.el).oninput = draw;
  $('#rok', sh.el).onclick = () => {
    const n = $('#rn', sh.el).value.trim(); if (!n || !ing.length) { toast('Pon nombre e ingredientes'); return; }
    const serv = Math.max(1, num($('#rserv', sh.el).value, 1));
    const tot = { k: 0, p: 0, cb: 0, f: 0, fi: 0, az: 0, na: 0 }; let grams = 0;
    ing.forEach(x => { const m = scaleFood(x.f, x.g); tot.k += m.kcal; tot.p += m.p; tot.cb += m.c; tot.f += m.f; tot.fi += m.fi; tot.az += m.az; tot.na += m.na; grams += x.g; });
    const gp = grams / serv || 100;
    S.recipes.push({ n, c: 'Recetas', u: '1 porción', g: r0(gp), k: tot.k / serv / gp * 100, p: tot.p / serv / gp * 100, cb: tot.cb / serv / gp * 100, f: tot.f / serv / gp * 100, fi: tot.fi / serv / gp * 100, az: tot.az / serv / gp * 100, na: tot.na / serv / gp * 100, custom: true, recipe: ing.map(x => x.f.n + ' ' + x.g + ' g') });
    save(); sh.close(); done && done(); toast('Receta guardada');
  };
  draw();
}

/* ---------- copiar comida / día ---------- */
function copyMealSheet() {
  const prev = addDays(SEL_DATE, -1);
  const sh = openSheet('Copiar comida o día', '<label class="f">Copiar desde</label><input class="inp" type="date" id="cfrom" value="' + prev + '"><label class="f">Qué copiar</label><select class="inp" id="cwhat"><option value="all">Todo el día</option>' + MEALS.map(m => '<option value="' + m[0] + '">' + m[1] + '</option>').join('') + '</select><div id="cprev" class="list" style="margin-top:10px"></div>', { footer: '<button class="btn primary block" id="cok">Copiar a ' + fmtDate(SEL_DATE) + '</button>' });
  let adjusted = null, copyCtl = null;
  const items = () => { if (adjusted) return adjusted; const f = $('#cfrom', sh.el).value, w = $('#cwhat', sh.el).value; return dayFoods(f).filter(x => w === 'all' || x.meal === w); };
  const draw = () => { const it = items(); $('#cprev', sh.el).innerHTML = it.length ? it.map(x => '<div class="item"><div class="grow"><b>' + esc(x.name) + '</b><span>' + mealName(x.meal) + '</span></div><div class="kcal">' + r0(x.kcal) + '<small>kcal</small></div></div>').join('') : '<div class="empty">Ese día no tiene registros</div>'; };
  const reset = () => { adjusted = null; draw(); if (copyCtl) copyCtl.update(); };
  $('#cfrom', sh.el).onchange = reset; $('#cwhat', sh.el).onchange = reset;
  $('#cok', sh.el).onclick = () => { const it = items(); if (!it.length) { toast('Nada que copiar'); return; } it.forEach(x => addFoodEntry(SEL_DATE, { ...x, id: undefined })); closeAllSheets(); render(); toast('Copiado'); };
  copyCtl = limAttach({
    host: $('.body', sh.el), root: sh.el, after: $('#cprev', sh.el), primary: $('#cok', sh.el),
    get: items, target: limMainTarget,
    smaller: (ratio, ch, apply) => {
      const scaled = items().map(e => limScaled(e, ratio));
      if (limCheck(scaled, SEL_DATE).over.length || scaled.every(e => NKEYS.every(k => !e[k]))) return null;
      if (apply) { adjusted = scaled; draw(); copyCtl.update(); }
      return Math.floor(ratio * 1000) / 10 + '% de cada alimento';
    },
    swap: a => {
      const list = items(), ch = limCheck(list, SEL_DATE);
      const ti = limMainTarget({ entries: list, ch });
      if (!ti) return;
      adjusted = list.map((e, i) => i === ti.index ? limEntryFromAlt(a, e.meal) : { ...e });
      draw(); copyCtl.update();
    }
  });
  draw();
}

/* ---------- registro flexible de ejercicios ---------- */
const LOG_TYPES = [['reps', 'Repeticiones'], ['time', 'Tiempo'], ['rounds', 'Rounds'], ['distance', 'Distancia']];
const copyData = (x) => JSON.parse(JSON.stringify(x));
const positive = (v) => Math.max(0, num(v));
function parseTimeText(v) {
  const s = norm(v).trim();
  const clock = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (clock) return clock[3] !== undefined ? +clock[1] * 3600 + +clock[2] * 60 + +clock[3] : +clock[1] * 60 + +clock[2];
  const m = s.match(/^(\d+(?:[.,]\d+)?)\s*(?:(?:-|a)\s*\d+(?:[.,]\d+)?\s*)?(segundos?|segs?|s|minutos?|mins?|minut|horas?|h)\b(.*)$/);
  if (!m) return 0;
  const n = num(m[1]), u = m[2];
  let sec = u[0] === 'h' ? n * 3600 : u[0] === 'm' ? n * 60 : n;
  const extra = m[3].match(/^\s*(?:y\s*)?(\d+)\s*(?:segundos?|segs?|s)\b/);
  if (extra) sec += +extra[1];
  return Math.round(sec);
}
function parseLegacyTarget(v) {
  const time = parseTimeText(v); if (time) return { type: 'time', time };
  const s = norm(v).trim();
  let m = s.match(/^(\d+(?:[.,]\d+)?)\s*(km|kms|kilometros?|metros?|mts|m)\b/);
  if (m) return { type: 'distance', dist: num(m[1]) * (m[2].startsWith('k') ? 1000 : 1) };
  m = s.match(/^(\d+)\s*(rounds?|asaltos?|rondas?)\b/);
  if (m) return { type: 'rounds', rounds: +m[1] };
  return null;
}
function defaultLogType(name) {
  const n = norm(name);
  const libA = exByName(name);
  if (libA && libA.lt) return libA.lt;
  if (/costal|sombra de boxeo|sombra con desplazamientos|manoplas|saco pesado/.test(n)) return 'rounds';
  if (/^(carrera|trote|caminata rapida|natacion|bicicleta al aire libre)$/.test(n)) return 'distance';
  if (/^(plancha|plancha lateral|hollow hold)$/.test(n) || /saltar la cuerda|bicicleta estatica|eliptica|caminadora|escaladora|estiramiento/.test(n)) return 'time';
  const lib = exByName(name);
  if (lib && (lib.m === 'Movilidad')) return 'time';
  return 'reps';
}
function fmtDur(sec) {
  sec = Math.round(positive(sec));
  if (sec < 60) return sec + ' s';
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return [h ? h + ' h' : '', m ? m + ' min' : '', s ? s + ' s' : ''].filter(Boolean).join(' ');
}
const fmtDist = (m) => num(m) >= 1000 ? Math.round(num(m) / 10) / 100 + ' km' : r1(num(m)) + ' m';
function normalizePlan(e) {
  if (!e || typeof e !== 'object') return e;
  if (!e.type) {
    const p = parseLegacyTarget(e.reps);
    e.type = p ? p.type : 'reps';
    if (p) {
      if (p.type === 'time') { e.time = p.time; e.reps = ''; if (defaultLogType(e.name) === 'rounds') e.type = 'rounds'; }
      if (p.type === 'distance') { e.dist = p.dist; e.reps = ''; }
      if (p.type === 'rounds') { e.rounds = p.rounds; e.reps = ''; }
    }
  }
  return e;
}
function newExercise(name) {
  const type = defaultLogType(name);
  if (type === 'rounds') return { name, type, sets: 3, reps: '', kg: 0, rest: 60, time: 180, timeUnit: 'min' };
  if (type === 'time') {
    const short = /plancha|hollow|estir/.test(norm(name)) || exByName(name)?.m === 'Movilidad';
    return { name, type, sets: 3, reps: '', kg: 0, rest: 45, time: short ? 30 : 120, timeUnit: short ? 's' : 'min' };
  }
  if (type === 'distance') return { name, type, sets: 1, reps: '', kg: 0, rest: 60, dist: 1000, distUnit: 'km', timeUnit: 'min' };
  return { name, type, sets: 3, reps: '10', kg: 0, rest: 60 };
}
function planToSets(src, done = false) {
  const e = normalizePlan(copyData(src));
  const count = clamp(Math.round(num(e.sets, 1)) || 1, 1, 100);
  return Array.from({ length: count }, () => ({
    kg: positive(e.kg), reps: e.reps == null || e.reps === '' ? '' : positive(e.reps),
    time: positive(e.time), rounds: e.type === 'rounds' ? 1 : positive(e.rounds),
    dist: positive(e.dist), rest: e.rest === '' || e.rest == null ? 60 : positive(e.rest),
    rpe: positive(e.rpe) || '', notes: '', done
  }));
}
function migrateWorkouts(state) {
  if (!state || typeof state !== 'object') return state;
  let changed = false;
  if (!Array.isArray(state.routines)) state.routines = [];
  if (!Array.isArray(state.workouts)) state.workouts = [];
  state.routines.forEach(r => {
    (r.exercises || []).forEach(e => { if (e && !e.type) { normalizePlan(e); changed = true; } });
  });
  const legacyPlan = (w, name) => {
    const candidates = state.routines.filter(r => r.name === w.name).flatMap(r => r.exercises || []);
    TEMPLATES.filter(t => t.days.some(d => d.name === w.name)).forEach(t => t.days.filter(d => d.name === w.name).forEach(d => candidates.push(...d.ex)));
    return candidates.find(e => e.name === name);
  };
  state.workouts.forEach(w => (w.exercises || []).forEach(ex => {
    if (!ex || ex.type) return;
    changed = true;
    if (!Array.isArray(ex.sets)) ex.sets = [];
    const old = legacyPlan(w, ex.name);
    const oldTime = old ? (old.type === 'time' || old.type === 'rounds' ? positive(old.time) : parseTimeText(old.reps)) : 0;
    const inherent = /^(plancha|plancha lateral|hollow hold|saltar la cuerda|sombra de boxeo|sombra con desplazamientos|costal.*|manoplas)$/.test(norm(ex.name));
    const timed = old ? oldTime > 0 : inherent;
    ex.type = 'reps';
    ex.sets.forEach(s => {
      const p = parseLegacyTarget(s.reps);
      if (p && p.type === 'time') { s.time = p.time; s.reps = 0; ex.type = 'time'; }
      else if (timed && !num(s.time)) {
        const previous = num(s.reps);
        if (previous > 0) { s.legacyReps = s.reps; s.time = previous; }
        s.reps = 0;
        ex.type = 'time';
      } else if (!timed && num(s.time) > 0 && !num(s.reps)) ex.type = 'time';
    });
    if (timed) ex.type = defaultLogType(ex.name) === 'rounds' ? 'rounds' : 'time';
    if (ex.type === 'rounds') ex.sets.forEach(s => { if (!num(s.rounds)) s.rounds = 1; });
  }));
  if (changed) state.workoutSchema = 2;
  return migrateCalories(state);
}
function exerciseMet(name, fallback = 5) {
  const lib = exByName(name); if (lib && lib.met) return lib.met;
  const n = norm(name);
  const rules = [
    [/sprint|hiit/, 10], [/cuerda|saltar/, 10], [/costal|saco/, 9], [/box|sombra|manoplas/, 7],
    [/correr|carrera|trote/, 8], [/nadar|natacion/, 8], [/bici|cicl/, 7], [/camin/, 4],
    [/yoga|estir|movilidad|pilates/, 3], [/futbol/, 7], [/basquet/, 6.5], [/tenis/, 7], [/plancha/, 3]
  ];
  const hit = rules.find(([re]) => re.test(n));
  return hit ? hit[1] : fallback;
}
const MET_OPTIONS = [[5, 'Fuerza / mixto'], [9, 'Box con costal'], [7, 'Box de sombra'], [10, 'Saltar la cuerda'], [8, 'Correr'], [4, 'Caminar'], [7, 'Bicicleta'], [8, 'Natación'], [3, 'Movilidad / yoga']];
/* actividades al aire libre y deportes de la biblioteca, para la actividad general del entreno libre */
EXERCISES.filter(e => e.grp).forEach(e => MET_OPTIONS.push([e.met, e.n]));
function setSeconds(s, type) {
  if (num(s.time) > 0) return num(s.time);
  if (num(s.dist) > 0) return num(s.dist) / 1000 * 600;
  if (num(s.reps) > 0) return num(s.reps) * 3.5;
  if (num(s.rounds) > 0) return num(s.rounds) * 180;
  return type ? 45 : 0;
}
function setsToSeconds(wex) {
  let total = 0;
  wex.forEach(ex => (ex.sets || []).forEach((s, i) => {
    if (s.done === false) return;
    total += setSeconds(s, ex.type);
    if (i < ex.sets.length - 1) total += positive(s.rest ?? ex.rest);
  }));
  return total;
}
function weightedMet(exercises, fallback = 5) {
  let sum = 0, weight = 0;
  (exercises || []).forEach(ex => (ex.sets || []).forEach(s => {
    if (s.done === false) return;
    const sec = Math.max(1, setSeconds(s, ex.type));
    const rest = positive(s.rest ?? ex.rest);
    const met = num(ex.met) || exerciseMet(ex.name, fallback);
    sum += met * sec + Math.min(met, 3) * rest;
    weight += sec + rest;
  }));
  return weight ? sum / weight : fallback;
}
function setText(s) {
  const a = [];
  const kg = num(s.kg), reps = num(s.reps);
  if (reps) a.push((kg ? kg + ' kg × ' : '') + reps + ' reps');
  else if (kg) a.push(kg + ' kg');
  if (num(s.time)) a.push(fmtDur(s.time));
  if (num(s.rounds) > 1) a.push(num(s.rounds) + ' rounds');
  if (num(s.dist)) a.push(fmtDist(s.dist));
  if (num(s.rpe)) a.push('RPE ' + num(s.rpe));
  return a.length ? a.join(' · ') : 'Completada';
}
function setsHistory(ex, compact = false) {
  const done = (ex.sets || []).filter(s => s.done);
  if (compact) {
    const groups = [];
    done.forEach(s => {
      const t = setText(s), last = groups[groups.length - 1];
      if (last && last.t === t) last.n++; else groups.push({ t, n: 1 });
    });
    return esc((ex.type === 'rounds' && done.length ? done.reduce((a, s) => a + (num(s.rounds) || 1), 0) + ' rounds: ' : '') + groups.map(g => (g.n > 1 ? g.n + ' × ' : '') + g.t).join(' | '));
  }
  return done.map((s, i) => '<div class="hist-set"><b>' + (ex.type === 'rounds' ? 'Round ' : 'Serie ') + (i + 1) + '</b> ' + esc(setText(s)) +
    (s.rest !== undefined && s.rest !== '' && i < done.length - 1 ? ' · descanso ' + esc(fmtDur(s.rest)) : '') +
    (s.notes ? '<div>📝 ' + esc(s.notes) + '</div>' : '') + '</div>').join('') +
    (ex.notes ? '<div class="hist-set">📝 ' + esc(ex.notes) + '</div>' : '') || '';
}
const LOG_METRICS = {
  reps: 'Repeticiones', time: 'Tiempo', distance: 'Distancia', rounds: 'Rounds'
};
function setMetric(ex, s) {
  const type = ex.type || 'reps';
  if (type === 'time' && num(s.time) > 0) return 'time';
  if (type === 'distance' && num(s.dist) > 0) return 'distance';
  if (type === 'rounds' && (num(s.rounds) > 0 || num(s.time) > 0)) return num(s.time) > 0 ? 'time' : 'rounds';
  if (num(s.reps) > 0 || num(s.kg) > 0) return 'reps';
  if (num(s.time) > 0) return 'time';
  if (num(s.dist) > 0) return 'distance';
  if (num(s.rounds) > 0) return 'rounds';
  return 'reps';
}
function metricValue(kind, s) {
  if (kind === 'time') return num(s.time);
  if (kind === 'distance') return num(s.dist);
  if (kind === 'rounds') return num(s.rounds);
  const kg = num(s.kg), reps = num(s.reps);
  return kg > 0 ? kg * (1 + reps / 30) : reps;
}
function prMain(p) {
  if (!p) return '';
  if (p.kind === 'time') return fmtDur(p.time);
  if (p.kind === 'distance') return fmtDist(p.dist);
  if (p.kind === 'rounds') return p.rounds + ' rounds';
  return p.kg ? p.kg + ' kg' : p.reps + ' reps';
}
function prText(p) {
  if (!p) return '';
  if (p.kind === 'time' || p.kind === 'distance' || p.kind === 'rounds') return prMain(p) + (p.kg ? ' · ' + p.kg + ' kg' : '') + (p.kind === 'distance' && p.time ? ' · ' + fmtDur(p.time) : '');
  return p.kg ? p.kg + ' kg × ' + p.reps : p.reps + ' reps';
}
function recordExtras(p) {
  if (!p) return '';
  const a = [];
  if (p.maxTime && p.kind !== 'time') a.push('Máx. tiempo ' + fmtDur(p.maxTime));
  if (p.maxDist && p.kind !== 'distance') a.push('Máx. distancia ' + fmtDist(p.maxDist));
  if (p.maxRounds) a.push('Máx. ' + p.maxRounds + (p.maxRounds === 1 ? ' round' : ' rounds') + ' en un entreno');
  if (p.maxTotalTime && p.maxTotalTime !== p.maxTime) a.push('Máx. tiempo total ' + fmtDur(p.maxTotalTime));
  return a.join(' · ');
}

/* shared exercise fields */
function lf(label, field, value, type = 'number', attrs = '') {
  return '<label class="lf"><span>' + label + '</span><input class="inp" type="' + type + '" ' + (type === 'number' ? 'min="0" step="any" inputmode="decimal" ' : '') + 'data-f="' + field + '" value="' + esc(value ?? '') + '" ' + attrs + '></label>';
}
function typeSelect(type) {
  return '<select class="inp log-type" data-type aria-label="Tipo de ejercicio">' + LOG_TYPES.map(([k, l]) => '<option value="' + k + '"' + (k === (type || 'reps') ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>';
}
function timeUnitOf(o) { return o.timeUnit || (num(o.time) >= 60 && num(o.time) % 60 === 0 ? 'min' : 's'); }
function distUnitOf(o) { return o.distUnit || (num(o.dist) >= 1000 ? 'km' : 'm'); }
function displayField(o, f, units = o) {
  if (f === 'time') return o.time === '' || o.time == null || num(o.time) === 0 ? '' : Math.round(num(o.time) / (timeUnitOf(units) === 'min' ? 60 : 1) * 100) / 100;
  if (f === 'dist') return o.dist === '' || o.dist == null || num(o.dist) === 0 ? '' : Math.round(num(o.dist) / (distUnitOf(units) === 'km' ? 1000 : 1) * 1000) / 1000;
  if (f === 'rest') return o.rest ?? '';
  if (f === 'reps') return o.reps == null || o.reps === 0 ? '' : o.reps;
  return o[f] === 0 || o[f] == null ? '' : o[f];
}
function logMetricField(o, f, type, units = o) {
  if (f === 'time') {
    const u = timeUnitOf(units);
    return '<label class="lf"><span>' + (type === 'rounds' ? 'Tiempo por round' : 'Tiempo por serie') + '</span><span class="unit-in"><input class="inp" type="number" min="0" step="any" inputmode="decimal" data-f="time" value="' + esc(displayField(o, f, units)) + '" placeholder="0"><select class="inp" data-unit="time" aria-label="Unidad de tiempo"><option value="s"' + (u === 's' ? ' selected' : '') + '>s</option><option value="min"' + (u === 'min' ? ' selected' : '') + '>min</option></select></span></label>';
  }
  if (f === 'dist') {
    const u = distUnitOf(units);
    return '<label class="lf"><span>Distancia</span><span class="unit-in"><input class="inp" type="number" min="0" step="any" inputmode="decimal" data-f="dist" value="' + esc(displayField(o, f, units)) + '" placeholder="0"><select class="inp" data-unit="dist" aria-label="Unidad de distancia"><option value="m"' + (u === 'm' ? ' selected' : '') + '>m</option><option value="km"' + (u === 'km' ? ' selected' : '') + '>km</option></select></span></label>';
  }
  if (f === 'reps') return lf('Repeticiones', 'reps', displayField(o, 'reps', units), 'number', 'placeholder="—"');
  if (f === 'kg') return lf('Peso (kg)', 'kg', displayField(o, 'kg', units), 'number', 'placeholder="0"');
  if (f === 'rounds') return lf('Rounds por serie', 'rounds', displayField(o, 'rounds', units), 'number', 'placeholder="—"');
  if (f === 'rest') return lf('Descanso (s)', 'rest', displayField(o, 'rest', units), 'number', 'placeholder="0"');
  if (f === 'rpe') return '<label class="lf"><span>Intensidad (RPE)</span><select class="inp" data-f="rpe"><option value="">Sin indicar</option>' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => '<option value="' + n + '"' + (num(o.rpe) === n ? ' selected' : '') + '>' + n + (n <= 3 ? ' · muy suave' : n <= 5 ? ' · suave' : n <= 7 ? ' · moderada' : n <= 9 ? ' · alta' : ' · máxima') + '</option>').join('') + '</select></label>';
  return '';
}
function flexibleFields(o, type, opts = {}) {
  type = type || 'reps';
  const units = opts.units || o;
  const primary = type === 'time' || type === 'rounds' ? 'time' : type === 'distance' ? 'dist' : 'reps';
  const main = [];
  if (opts.count !== undefined) main.push(lf(type === 'rounds' ? 'Rounds' : 'Series', 'sets', opts.count, 'number', 'min="1" max="100" step="1"'));
  const repsField = () => opts.routine ? lf('Repeticiones', 'reps', o.reps == null || o.reps === 0 ? '' : o.reps, 'text', 'placeholder="Ej. 10 o 8-12"') : lf('Repeticiones', 'reps', displayField(o, 'reps'), 'number', 'placeholder="—"');
  const field = (f) => f === 'reps' ? repsField() : logMetricField(o, f, type, units);
  main.push(field(primary));
  if (type === 'distance') main.push(field('time'));
  main.push(field('kg'));
  if (!opts.perSet) main.push(field('rest'));
  if (opts.perSet) main.push(field('rpe'));
  const extras = ['reps', 'time', 'dist', 'rounds', 'rest', 'rpe'].filter(f => f !== primary && !(type === 'distance' && f === 'time') && !(type === 'rounds' && f === 'rounds') && (opts.perSet ? f !== 'rpe' : f !== 'rest'));
  const hasExtra = extras.some(f => f !== 'rest' && positive(o[f]) > 0) || !!o.notes && opts.perSet;
  const open = opts.open || false;
  return '<div class="log-grid">' + main.join('') + '</div><details class="log-more"' + (open ? ' open' : '') + '><summary>Más datos: ' + (hasExtra ? 'ver campos adicionales' : 'rounds, distancia, intensidad…') + '</summary><div class="log-grid">' +
    extras.map(field).join('') + '</div>' +
    (opts.perSet ? '<label class="lf" style="margin-top:8px"><span>Notas de la serie</span><input class="inp" data-f="notes" value="' + esc(o.notes || '') + '" placeholder="Opcional"></label>' : '') +
    '</details>';
}
function readLogField(target, units, routine = false) {
  const f = target.dataset.f, v = target.value;
  if (f === 'notes') return v;
  if (f === 'reps' && routine) return v;
  if (v === '') return '';
  let n = positive(v);
  if (f === 'time') n = Math.round(n * (timeUnitOf(units) === 'min' ? 60 : 1) * 100) / 100;
  if (f === 'dist') n = Math.round(n * (distUnitOf(units) === 'km' ? 1000 : 1) * 100) / 100;
  return n;
}
function freezeUnits(o, source = o) {
  o.timeUnit = timeUnitOf(Object.assign({}, source, { timeUnit: o.timeUnit || source.timeUnit }));
  o.distUnit = distUnitOf(Object.assign({}, source, { distUnit: o.distUnit || source.distUnit }));
}
function switchLogType(objects, from, to) {
  objects.forEach(o => {
    const primary = { reps: 'reps', time: 'time', rounds: 'time', distance: 'dist' };
    const a = primary[from || 'reps'], b = primary[to];
    if (a !== b) o[a] = '';
    if (to === 'rounds') o.rounds = 1;
    else if (from === 'rounds' && num(o.rounds) === 1) o.rounds = '';
    if (b === 'reps' && !o.reps) o.reps = '10';
    if (b === 'time' && !num(o.time)) o.time = to === 'rounds' ? 180 : 60;
    if (b === 'dist' && !num(o.dist)) o.dist = 1000;
    delete o.timeUnit; delete o.distUnit;
  });
}
function validateLog(root) {
  for (const el of $$('input,select', root)) {
    if (!el.checkValidity()) {
      const d = el.closest('details'); if (d) d.open = true;
      el.reportValidity(); return false;
    }
  }
  return true;
}
function cleanSet(s) {
  const out = { ...s };
  Object.keys(out).forEach(k => { if (k.startsWith('_')) delete out[k]; });
  out.kg = positive(s.kg); out.reps = positive(s.reps); out.done = !!s.done;
  ['time', 'rounds', 'dist'].forEach(k => { if (positive(s[k])) out[k] = positive(s[k]); else delete out[k]; });
  if (s.rest === '' || s.rest == null) delete out.rest; else out.rest = positive(s.rest);
  if (positive(s.rpe)) out.rpe = clamp(positive(s.rpe), 1, 10); else delete out.rpe;
  if (!out.notes) delete out.notes;
  delete out.timeUnit; delete out.distUnit;
  return out;
}

function planText(src) {
  const e = normalizePlan({ ...src });
  const a = [];
  if (e.type === 'reps') a.push(e.sets + ' × ' + (e.reps || '—') + (e.reps ? ' reps' : ''));
  else a.push(e.sets + (e.type === 'rounds' ? ' rounds' : ' series'));
  if (num(e.time)) a.push(fmtDur(e.time));
  if (e.type !== 'reps' && positive(e.reps)) a.push(e.reps + ' reps');
  if (num(e.dist)) a.push(fmtDist(e.dist));
  if (e.type !== 'rounds' && num(e.rounds)) a.push(e.rounds + ' rounds');
  if (num(e.kg)) a.push(e.kg + ' kg');
  return a.join(' · ');
}


/* ===================== RUTINAS ===================== */
let R_TAB = 'mias';
let EX_INDEX = new Map(), EX_INDEX_N = 0;
const exByName = (n) => {
  if (EX_INDEX_N > EXERCISES.length) { EX_INDEX = new Map(); EX_INDEX_N = 0; }
  while (EX_INDEX_N < EXERCISES.length) { const e = EXERCISES[EX_INDEX_N++]; if (e && !EX_INDEX.has(e.n)) EX_INDEX.set(e.n, e); }
  return EX_INDEX.get(n) || (window.FitIALib && FitIALib.aliases ? FitIALib.aliases.get(n) : undefined);
};
const MUSCLES = [...new Set(EXERCISES.map(e => e.m))];
function rx(name, sets, reps, rest = 60, extra = {}) { return { name, sets, reps, kg: 0, rest, ...extra }; }
const TEMPLATES = [
  { name: 'Full Body principiante', e: '🧍', desc: '3 días · cuerpo completo · sin experiencia', days: [
    { name: 'Full Body A', ex: [rx('Sentadilla goblet', 3, '10', 90), rx('Lagartijas inclinadas', 3, '10', 60), rx('Remo con mancuerna a una mano', 3, '10', 60), rx('Press de hombros con mancuernas', 3, '10', 60), rx('Puente de glúteo', 3, '12', 45), rx('Plancha', 3, '30 s', 45)] },
    { name: 'Full Body B', ex: [rx('Zancadas', 3, '10', 60), rx('Press de banca con mancuernas', 3, '10', 90), rx('Jalón al pecho', 3, '10', 60), rx('Peso muerto rumano', 3, '10', 90), rx('Elevaciones laterales', 3, '12', 45), rx('Dead bug', 3, '10', 45)] },
    { name: 'Full Body C', ex: [rx('Sentadilla libre', 3, '12', 60), rx('Lagartijas (flexiones)', 3, '8', 60), rx('Remo invertido', 3, '8', 60), rx('Step-ups', 3, '10', 60), rx('Curl de bíceps con mancuernas', 2, '12', 45), rx('Crunch abdominal', 3, '15', 45)] } ] },
  { name: 'Push / Pull / Legs', e: '💪', desc: '3-6 días · empuje, jalón y pierna', days: [
    { name: 'Push (pecho, hombro, tríceps)', ex: [rx('Press de banca con barra', 4, '8', 120), rx('Press inclinado con mancuernas', 3, '10', 90), rx('Press de hombros con mancuernas', 3, '10', 90), rx('Elevaciones laterales', 3, '15', 45), rx('Extensión de tríceps en polea', 3, '12', 60), rx('Fondos en banca', 2, '12', 60)] },
    { name: 'Pull (espalda, bíceps)', ex: [rx('Dominadas', 4, '6', 120), rx('Remo con barra', 4, '8', 90), rx('Jalón agarre cerrado', 3, '10', 60), rx('Face pull', 3, '15', 45), rx('Curl de bíceps con barra', 3, '10', 60), rx('Curl martillo', 2, '12', 45)] },
    { name: 'Legs (pierna)', ex: [rx('Sentadilla con barra', 4, '8', 150), rx('Peso muerto rumano', 3, '10', 120), rx('Prensa de piernas', 3, '12', 90), rx('Curl femoral acostado', 3, '12', 60), rx('Zancadas caminando', 3, '10', 60), rx('Elevación de talones de pie', 4, '15', 45)] } ] },
  { name: 'Upper / Lower', e: '🔁', desc: '4 días · tren superior e inferior', days: [
    { name: 'Upper A', ex: [rx('Press de banca con barra', 4, '8', 120), rx('Remo con barra', 4, '8', 90), rx('Press de hombros con mancuernas', 3, '10', 90), rx('Jalón al pecho', 3, '10', 60), rx('Curl de bíceps con mancuernas', 3, '12', 45), rx('Extensión de tríceps con cuerda', 3, '12', 45)] },
    { name: 'Lower A', ex: [rx('Sentadilla con barra', 4, '8', 150), rx('Peso muerto rumano', 3, '10', 120), rx('Extensión de piernas', 3, '12', 60), rx('Curl femoral sentado', 3, '12', 60), rx('Elevación de talones sentado', 3, '15', 45), rx('Plancha', 3, '40 s', 45)] },
    { name: 'Upper B', ex: [rx('Press inclinado con mancuernas', 4, '10', 90), rx('Remo en polea sentado', 4, '10', 90), rx('Press Arnold', 3, '10', 60), rx('Dominadas supinas', 3, '6', 90), rx('Elevaciones laterales', 3, '15', 45), rx('Press francés', 3, '10', 60)] },
    { name: 'Lower B', ex: [rx('Peso muerto convencional', 3, '6', 150), rx('Sentadilla búlgara', 3, '10', 90), rx('Hip thrust', 3, '10', 90), rx('Prensa de piernas', 3, '12', 90), rx('Elevación de talones de pie', 4, '12', 45), rx('Elevación de piernas', 3, '12', 45)] } ] },
  { name: 'Box + acondicionamiento', e: '🥊', desc: '3 días · costal, sombra, cuerda y fuerza', days: [
    { name: 'Box técnico', ex: [rx('Saltar la cuerda', 3, '3 min', 60), rx('Sombra de boxeo', 3, '3 min', 60), rx('Costal por rounds', 5, '3 min', 60), rx('Jab-recto (1-2)', 3, '2 min', 45), rx('Esquivas y slips', 3, '1 min', 30), rx('Abdominales de boxeador', 3, '15', 45)] },
    { name: 'Box + fuerza', ex: [rx('Saltar la cuerda', 3, '2 min', 45), rx('Costal (saco pesado)', 4, '3 min', 60), rx('Sentadilla goblet', 3, '12', 60), rx('Lagartijas (flexiones)', 3, '12', 60), rx('Remo invertido', 3, '10', 60), rx('Burpee de boxeador', 3, '10', 60), rx('Plancha', 3, '40 s', 45)] },
    { name: 'Acondicionamiento', ex: [rx('Sombra con desplazamientos', 3, '3 min', 60), rx('Footwork de boxeo', 3, '2 min', 45), rx('Mountain climbers', 3, '30 s', 30), rx('Sentadilla con salto', 3, '10', 45), rx('Zancadas', 3, '12', 45), rx('Russian twist', 3, '20', 30), rx('Saltar la cuerda', 3, '2 min', 45)] } ] },
  { name: 'Calistenia', e: '🤸', desc: '3 días · solo peso corporal', days: [
    { name: 'Calistenia A', ex: [rx('Lagartijas (flexiones)', 4, '10', 60), rx('Dominadas australianas', 4, '8', 60), rx('Sentadilla libre', 4, '15', 60), rx('Zancadas', 3, '12', 45), rx('Fondos en banca', 3, '10', 60), rx('Plancha', 3, '30 s', 45)] },
    { name: 'Calistenia B', ex: [rx('Pike push-up', 3, '8', 60), rx('Remo invertido', 4, '8', 60), rx('Sentadilla búlgara', 3, '10', 60), rx('Puente de glúteo', 3, '15', 45), rx('Lagartijas diamante', 3, '8', 60), rx('Hollow hold', 3, '20 s', 45)] },
    { name: 'Calistenia C', ex: [rx('Burpees', 3, '10', 60), rx('Dominadas', 3, '5', 90), rx('Jumping lunges', 3, '10', 60), rx('Bear crawl', 3, '30 s', 45), rx('Fondos entre bancos', 3, '10', 60), rx('Mountain climbers', 3, '30 s', 30)] } ] },
  { name: 'Cardio / HIIT', e: '🔥', desc: '3 días · intervalos de alta intensidad', days: [
    { name: 'HIIT 1', ex: [rx('Jumping jacks', 4, '40 s', 20), rx('Burpees', 4, '30 s', 30), rx('Mountain climbers', 4, '30 s', 20), rx('Sentadilla con salto', 4, '12', 30), rx('Rodillas arriba', 4, '40 s', 20)] },
    { name: 'Cardio continuo', ex: [rx('Saltar la cuerda', 5, '3 min', 60), rx('Trote', 1, '15 min', 0), rx('Escaladores', 3, '30 s', 30)] },
    { name: 'HIIT 2', ex: [rx('Sprints', 6, '20 s', 40), rx('Burpee de boxeador', 4, '10', 30), rx('Saltos de tijera laterales', 4, '40 s', 20), rx('Jumping lunges', 3, '12', 30), rx('Plancha', 3, '40 s', 30)] } ] },
  { name: 'Calentamiento', e: '🔥', desc: '5-8 min · antes de entrenar', days: [
    { name: 'Calentamiento general', ex: [rx('Calentamiento articular', 1, '2 min', 15), rx('Jumping jacks', 2, '40 s', 15), rx('Rotación de tronco', 1, '1 min', 15), rx('Balanceo de piernas', 1, '1 min', 15), rx('Sentadilla libre', 1, '10', 15), rx('Skipping', 1, '1 min', 15)] } ] },
  { name: 'Estiramiento', e: '🧘', desc: '8-10 min · después de entrenar', days: [
    { name: 'Estiramiento y vuelta a la calma', ex: [rx('Estiramiento de isquiotibiales', 1, '30 s', 10), rx('Estiramiento de cuádriceps', 1, '30 s', 10), rx('Estiramiento de cadera (zancada baja)', 1, '30 s', 10), rx('Estiramiento de pecho en puerta', 1, '30 s', 10), rx('Estiramiento de hombros cruzado', 1, '30 s', 10), rx('Postura del niño', 1, '40 s', 10), rx('Respiración y relajación', 1, '1 min', 0)] } ] },
];
function addTemplate(i) {
  const t = TEMPLATES[i];
  t.days.forEach(d => S.routines.push({ id: uid(), name: d.name, tag: t.name, exercises: d.ex.map(e => ({ ...e })) }));
  save(); toast('Programa agregado: ' + t.name);
}
function routineMinutes(r) { if (r.quick) return qrTotal(r); return Math.max(5, Math.round((r.exercises || []).reduce((a, src) => { const e = normalizePlan({ ...src }); const one = planToSets(e)[0]; const rest = e.rest === '' || e.rest == null ? 60 : positive(e.rest); return a + num(e.sets, 3) * ((e.type === 'reps' ? 45 : setSeconds(one, e.type)) + rest); }, 0) / 60 + 8)); }
function routineMet(r) {
  const ex = r.exercises || []; if (!ex.length) return 5;
  return ex.reduce((a, e) => a + exerciseMet(e.name), 0) / ex.length;
}
function estimateKcal(met, minutes, weight) { return met * 3.5 * num(weight, 63) / 200 * minutes; }

function viewRutinas() {
  let h = '<h1>Rutinas</h1><p class="sub">Crea tus rutinas, entrena guiado y lleva tus récords.</p>';
  h += qrButton();
  h += '<div class="seg" style="margin-bottom:12px">' + [['mias', 'Mis rutinas'], ['programas', 'Programas'], ['biblio', 'Ejercicios'], ['historial', 'Historial']].map(([k, l]) => '<button data-act="rtab" data-k="' + k + '" class="' + (R_TAB === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  h += '<button class="btn primary block" data-act="describe-workout" style="margin-bottom:8px">✍️ Describe tu entreno</button>';
  h += '<button class="btn block" data-act="free-workout" style="margin-bottom:12px">📝 Registrar entreno libre</button>';
  h += '<div class="quick"><button data-act="train-pick"><span class="e">▶️</span>Entrenar</button><button data-act="open-timer"><span class="e">⏱️</span>Timer</button><button data-act="open-combos"><span class="e">🥊</span>Combos</button><button data-act="open-calendar"><span class="e">📅</span>Calendario</button></div>';
  h += '<div class="quick"><button data-act="open-gps"><span class="e">📍</span>GPS</button><button data-act="open-hiit"><span class="e">⚡</span>HIIT</button><button data-act="open-punch"><span class="e">🥊</span>Golpes</button><button data-act="open-mobility"><span class="e">🧘</span>Movilidad</button></div>';
  h += '<div class="row" style="margin-bottom:12px;flex-wrap:wrap;gap:6px"><button class="btn sm" data-act="open-box-guide">📖 Técnica box</button><button class="btn sm" data-act="open-box-plan">🗓️ Plan box 4 sem</button><button class="btn sm" data-act="open-metronome">🎵 Metrónomo</button><button class="btn sm" data-act="open-workout-search">🔎 Notas / Historial</button></div>';
  if (R_TAB === 'mias') {
    h += '<button class="btn primary block" data-act="routine-new" style="margin-bottom:12px">＋ Nueva rutina</button>';
    if (!S.routines.length) h += '<div class="card empty">Aún no tienes rutinas. Crea una o agrega un programa.</div>';
    S.routines.forEach(r => {
      h += '<div class="card"><div class="between"><div><h3>' + esc(r.name) + '</h3><div class="small muted">' + (r.tag ? esc(r.tag) + ' · ' : '') + r.exercises.length + ' ejercicios · ~' + routineMinutes(r) + ' min</div></div><button class="icon-btn" data-act="routine-menu" data-id="' + r.id + '">⋯</button></div>' +
        '<div class="small muted" style="margin:8px 0 10px;line-height:1.5">' + r.exercises.slice(0, 5).map(e => (e.group ? '<span class="tag">' + esc(e.group) + '</span>' : '') + esc(e.name) + ' (' + esc(planText(e)) + ')').join(' · ') + (r.exercises.length > 5 ? ' …' : '') + '</div>' +
        (r.quick ? '<details style="margin-bottom:8px"><summary class="small">Calentamiento y vuelta a la calma</summary><div class="small muted" style="line-height:1.5"><b>🔥</b> ' + esc(r.warmup) + '<br><b>🧘</b> ' + esc(r.cooldown) + '</div></details>' : '') +
        '<div class="row"><button class="btn primary block" data-act="train-start" data-id="' + r.id + '">▶️ Entrenar ahora</button><button class="btn" data-act="routine-edit" data-id="' + r.id + '">Editar</button></div></div>';
    });
  } else if (R_TAB === 'programas') {
    TEMPLATES.forEach((t, i) => {
      h += '<div class="card"><div class="between"><div class="row"><span style="font-size:28px">' + t.e + '</span><div><h3>' + esc(t.name) + '</h3><div class="small muted">' + esc(t.desc) + '</div></div></div></div><details style="margin-top:8px"><summary class="small">Ver días</summary>' + t.days.map(d => '<div class="small" style="margin:6px 0"><b>' + esc(d.name) + '</b><div class="muted">' + d.ex.map(e => esc(e.name) + ' ' + esc(planText(e))).join(' · ') + '</div></div>').join('') + '</details><button class="btn block" data-act="template-add" data-i="' + i + '" style="margin-top:10px">＋ Agregar a mis rutinas</button></div>';
    });
  } else if (R_TAB === 'biblio') {
    h += window.FitIALib ? '<div id="xlLibTab">' + FitIALib.libViewHtml() + '</div>' : libraryHtml();
  } else {
    h += historyHtml();
  }
  return h;
}
let LIB_MUSCLE = 'Todos', LIB_Q = '';
function libraryHtml() {
  let h = '<input class="inp" id="libq" placeholder="Buscar ejercicio…" value="' + esc(LIB_Q) + '"><div class="chips" style="margin-top:8px">' + ['Todos', ...MUSCLES].map(m => '<button class="chip ' + (LIB_MUSCLE === m ? 'on' : '') + '" data-act="lib-muscle" data-m="' + m + '">' + m + '</button>').join('') + '</div><div class="small muted" style="margin-bottom:6px">' + EXERCISES.length + ' ejercicios</div><div class="card list" id="liblist">' + libList() + '</div>';
  return h;
}
function libList() {
  const q = norm(LIB_Q);
  const list = EXERCISES.filter(e => (LIB_MUSCLE === 'Todos' || e.m === LIB_MUSCLE) && (!q || norm(e.n).includes(q) || norm(e.e).includes(q)));
  return list.length ? list.map(e => '<div class="item" data-act="ex-detail" data-n="' + esc(e.n) + '">' + (window.FitIAImages ? FitIAImages.html(e, 'sm') : '<div class="ico">' + e.i + '</div>') + '<div class="grow"><b>' + esc(e.n) + '</b><span>' + e.m + ' · ' + e.e + '</span></div><span class="muted">›</span></div>').join('') : '<div class="empty">Sin resultados</div>';
}
function historyHtml() {
  const ws = S.workouts.slice().sort((a, b) => (b.d + (b.t || '')).localeCompare(a.d + (a.t || '')));
  let h = '<div class="card list">';
  h += ws.length ? ws.slice(0, 60).map(w => '<div class="item" data-act="workout-detail" data-id="' + w.id + '"><div class="ico">🏋️</div><div class="grow"><b>' + esc(w.name) + '</b><span>' + fmtDate(w.d) + ' ' + fmtShort(w.d) + ' · ' + w.minutes + ' min · ' + (w.exercises || []).length + ' ejercicios</span></div><div class="kcal">' + r0(w.kcal) + '<small>kcal</small></div></div>').join('') : '<div class="empty">Aún no hay entrenamientos completados</div>';
  h += '</div>';
  const pr = personalRecords(); const names = Object.keys(pr);
  h += '<div class="section-title"><h2>🏆 Récords personales</h2></div><div class="card list">';
  h += names.length ? names.map(n => '<div class="item" data-act="pr-detail" data-n="' + esc(n) + '"><div class="ico">🏆</div><div class="grow"><b>' + esc(n) + '</b><span>' + fmtShort(pr[n].d) + (pr[n].e1rm ? ' · 1RM est. ' + pr[n].e1rm + ' kg' : '') + (recordExtras(pr[n]) ? ' · ' + esc(recordExtras(pr[n])) : '') + '</span></div><div class="kcal">' + esc(prMain(pr[n])) + '<small>' + (pr[n].kind === 'reps' ? (pr[n].kg ? pr[n].reps + ' reps' : '') : (pr[n].kind === 'time' ? 'por serie' : pr[n].kind === 'distance' ? 'distancia' : '')) + '</small></div></div>').join('') : '<div class="empty">Registra tus entrenos para guardar récords</div>';
  return h + '</div>';
}

/* muscle map SVG */
const MUSCLE_REGIONS = { 'Pecho': ['pecho'], 'Espalda': ['espalda', 'lumbar'], 'Piernas': ['cuadriceps', 'isquios', 'pantorrilla'], 'Glúteos': ['gluteo'], 'Hombros': ['hombro'], 'Brazos': ['biceps', 'triceps', 'antebrazo'], 'Core': ['abdomen'], 'Boxeo': ['hombro', 'abdomen', 'cuadriceps'], 'Cardio': ['cuadriceps', 'pantorrilla'], 'Calistenia': ['pecho', 'espalda', 'abdomen'], 'Movilidad': [] };
function muscleMap(muscle) {
  const on = MUSCLE_REGIONS[muscle] || [];
  const f = (id) => on.includes(id) ? 'var(--acc)' : 'var(--line)';
  const front = '<svg viewBox="0 0 100 220"><circle cx="50" cy="16" r="11" fill="var(--line)"/><rect x="44" y="27" width="12" height="7" fill="var(--line)"/><path id="hombro" d="M27 36 Q20 40 21 52 L33 50 L35 36Z" fill="' + f('hombro') + '"/><path d="M73 36 Q80 40 79 52 L67 50 L65 36Z" fill="' + f('hombro') + '"/><path d="M35 35 L65 35 L67 60 L62 92 L38 92 L33 60Z" fill="var(--line)"/><path d="M36 38 L49 38 L49 54 Q42 56 36 50Z" fill="' + f('pecho') + '"/><path d="M64 38 L51 38 L51 54 Q58 56 64 50Z" fill="' + f('pecho') + '"/><rect x="40" y="57" width="20" height="32" rx="5" fill="' + f('abdomen') + '"/><path d="M21 53 L31 52 L29 76 L20 76Z" fill="' + f('biceps') + '"/><path d="M79 53 L69 52 L71 76 L80 76Z" fill="' + f('biceps') + '"/><path d="M20 78 L29 78 L27 104 L19 102Z" fill="' + f('antebrazo') + '"/><path d="M80 78 L71 78 L73 104 L81 102Z" fill="' + f('antebrazo') + '"/><path d="M38 94 L49 94 L48 150 L39 150Z" fill="' + f('cuadriceps') + '"/><path d="M62 94 L51 94 L52 150 L61 150Z" fill="' + f('cuadriceps') + '"/><path d="M39 154 L48 154 L47 200 L41 200Z" fill="' + f('pantorrilla') + '"/><path d="M61 154 L52 154 L53 200 L59 200Z" fill="' + f('pantorrilla') + '"/></svg>';
  const back = '<svg viewBox="0 0 100 220"><circle cx="50" cy="16" r="11" fill="var(--line)"/><rect x="44" y="27" width="12" height="7" fill="var(--line)"/><path d="M27 36 Q20 40 21 52 L33 50 L35 36Z" fill="' + f('hombro') + '"/><path d="M73 36 Q80 40 79 52 L67 50 L65 36Z" fill="' + f('hombro') + '"/><path d="M35 35 L65 35 L67 60 L62 92 L38 92 L33 60Z" fill="' + f('espalda') + '"/><rect x="41" y="72" width="18" height="18" rx="4" fill="' + f('lumbar') + '"/><path d="M21 53 L31 52 L29 76 L20 76Z" fill="' + f('triceps') + '"/><path d="M79 53 L69 52 L71 76 L80 76Z" fill="' + f('triceps') + '"/><path d="M20 78 L29 78 L27 104 L19 102Z" fill="' + f('antebrazo') + '"/><path d="M80 78 L71 78 L73 104 L81 102Z" fill="' + f('antebrazo') + '"/><path d="M38 93 L62 93 L62 112 L38 112Z" fill="' + f('gluteo') + '"/><path d="M38 114 L49 114 L48 150 L39 150Z" fill="' + f('isquios') + '"/><path d="M62 114 L51 114 L52 150 L61 150Z" fill="' + f('isquios') + '"/><path d="M39 154 L48 154 L47 200 L41 200Z" fill="' + f('pantorrilla') + '"/><path d="M61 154 L52 154 L53 200 L59 200Z" fill="' + f('pantorrilla') + '"/></svg>';
  return '<div class="musclemap">' + front + back + '</div><div class="small muted" style="text-align:center">Frente · Espalda</div>';
}
function exDetailSheet(name) {
  const lib = exByName(name);
  const hist = exerciseHistory(name);
  const pr = personalRecords()[name];
  if (!lib && !S.workouts.some(w => (w.exercises || []).some(x => x.name === name)) && !(S.customExercises || []).includes(name)) return;
  const e = lib || { n: name, i: '🏋️', m: 'Personalizado', e: 'Ejercicio propio', met: exerciseMet(name), s: [] };
  const entries = S.workouts.slice().sort((a, b) => (b.d + (b.t || '')).localeCompare(a.d + (a.t || ''))).flatMap(w => (w.exercises || []).filter(x => x.name === name).map(x => ({ w, x }))).slice(0, 10);
  const sh = openSheet(e.i + ' ' + esc(e.n), '<div><span class="tag">' + e.m + '</span><span class="tag g">' + e.e + '</span><span class="tag g">MET ' + e.met + '</span></div>' + (lib ? muscleMap(e.m) + '<h3 style="margin:12px 0 6px">Cómo hacerlo</h3><ol style="margin:0;padding-left:20px;line-height:1.6">' + e.s.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>' : '') +
    (pr ? '<div class="card tight" style="margin-top:12px">🏆 Récord: <b>' + esc(prText(pr)) + '</b>' + (recordExtras(pr) ? '<div class="small muted" style="margin-top:5px">' + esc(recordExtras(pr)) + '</div>' : '') + '</div>' : '') +
    (hist.length > 1 ? '<h3 style="margin:12px 0 6px">Progreso' + (pr && pr.kind === 'time' ? ' (segundos)' : pr && pr.kind === 'distance' ? ' (metros)' : '') + '</h3>' + lineChart(hist.map(p => ({ v: p.v, l: fmtShort(p.d) }))) : '') +
    (entries.length ? '<h3 style="margin:12px 0 6px">Últimos registros</h3><div class="card list log-history">' + entries.map(({ w, x }) => '<div class="item"><div class="grow"><b>' + fmtDate(w.d) + ' · ' + esc(w.name) + '</b><span>' + setsHistory(x, true) + '</span></div></div>').join('') + '</div>' : '') +
    '<button class="btn block" id="exlog" style="margin-top:12px">📝 Registrar este ejercicio</button>' +
    '<p class="note" style="margin-top:12px">Cuida la técnica antes de subir peso. Si algo duele, detente y pide ayuda a un entrenador.</p>');
  $('#exlog', sh.el).onclick = () => {
    sh.close();
    freeWorkoutSheet({ exercise: e.n });
  };
}

/* routine editor */
function routineEditSheet(id) {
  const orig = id ? S.routines.find(r => r.id === id) : null;
  if (orig && window.FitIABlocks && FitIABlocks.ensure && (orig.exercises || []).length && !orig.multi) {
    FitIABlocks.ensure(orig); FitIABlocks.persistExisting(orig);
  }
  const r = orig ? copyData(orig) : { id: uid(), name: '', exercises: [] };
  r.exercises.forEach(normalizePlan);
  const open = new Set();
  const sh = openSheet(orig ? 'Editar rutina' : 'Nueva rutina', '<label class="f">Nombre</label><input class="inp" id="rname" value="' + esc(r.name) + '" placeholder="Ej. Box + pierna"><p class="small muted">Llena solo los campos que apliquen a cada ejercicio.</p><div id="rex" style="margin-top:12px"></div><button class="btn block" id="raddex" style="margin-top:8px">＋ Agregar ejercicio</button><p class="small muted">Para superseries o circuitos, pon la misma etiqueta (ej. A) a ejercicios seguidos.</p>',
    { footer: (orig ? '<button class="btn danger" id="rdel">Eliminar</button>' : '') + '<button class="btn primary block" id="rsave">Guardar</button>' });
  const draw = () => {
    $('#rex', sh.el).innerHTML = r.exercises.length ? r.exercises.map((e, i) => {
      freezeUnits(e);
      const bs = r.multi && window.FitIABlocks ? FitIABlocks.blocks(r) : [];
      const bi = bs.findIndex(b => b.entries.some(x => x.e === e));
      let head = '';
      if (bi >= 0 && (i === 0 || r.exercises[i-1].mb !== e.mb)) head = '<h3 class="cx-block">' + esc((bi+1) + '. ' + bs[bi].title) + ' · ' + esc(bs[bi].sec % 60 === 0 ? (bs[bi].sec/60)+' min' : fmtDur(bs[bi].sec)) + '</h3>';
      if (i === 0) head = bs.filter(b => b.part === 'warm').map(b => '<h3 class="cx-block">' + esc(b.title) + ' · ' + esc(fmtDur(b.sec)) + '</h3><p class="small muted">' + esc(b.entries.map(x=>x.e.name).join(' · ')) + '</p>').join('') + head;
      const tail = i === r.exercises.length-1 ? bs.filter(b => b.part === 'cool' || b.part === 'final').map(b => '<h3 class="cx-block">' + esc(b.title) + ' · ' + esc(fmtDur(b.sec)) + '</h3><p class="small muted">' + esc(b.entries.map(x=>x.e.name).join(' · ')) + '</p>').join('') : '';
      return head + '<div class="card tight" data-i="' + i + '"><div class="between"><b class="fi-title">' + (window.FitIAImages ? FitIAImages.html(e.name,'sm') : '') + esc(e.name) + '</b><div class="row">' + (window.FitIABlocks ? '<button type="button" class="btn sm" data-rswap aria-label="Cambiar ejercicio">↻ Cambiar</button>' : '') + '<button class="icon-btn" data-up aria-label="Subir" style="width:30px;height:30px">↑</button><button class="icon-btn" data-rm aria-label="Quitar" style="width:30px;height:30px">✕</button></div></div>' +
        typeSelect(e.type) + flexibleFields(e, e.type, { count: e.sets ?? 1, routine: true, open: open.has(e) }) +
        '<label class="lf" style="margin-top:8px"><span>Notas</span><input class="inp" data-note value="' + esc(e.notes || '') + '" placeholder="Opcional"></label>' +
        '<div class="row" style="margin-top:8px"><label class="small muted">Grupo (superserie)</label><input class="inp" style="padding:6px;width:70px" data-group value="' + esc(e.group || '') + '" placeholder="—"></div>' + (window.FitIABlocks ? FitIABlocks.cuesHtml(e.name) : '') + '</div>' + tail;
    }).join('') : '<div class="empty">Agrega ejercicios</div>';
    $$('#rex details', sh.el).forEach(d => d.ontoggle = () => { const e = r.exercises[+d.closest('[data-i]').dataset.i]; if (e) { if (d.open) open.add(e); else open.delete(e); } });
  };
  const root = $('#rex', sh.el);
  root.oninput = (ev) => {
    const c = ev.target.closest('[data-i]'); if (!c) return;
    const e = r.exercises[+c.dataset.i], t = ev.target;
    if (t.hasAttribute('data-note')) e.notes = t.value;
    else if (t.hasAttribute('data-group')) e.group = t.value;
    else if (t.dataset.f && t.tagName !== 'SELECT') e[t.dataset.f] = readLogField(t, e, true);
  };
  root.onchange = (ev) => {
    const c = ev.target.closest('[data-i]'); if (!c) return;
    const e = r.exercises[+c.dataset.i], t = ev.target;
    if (t.hasAttribute('data-type')) {
      const from = e.type; switchLogType([e], from, t.value); e.type = t.value;
      if (e.type !== 'rounds') e.rounds = from === 'rounds' ? '' : e.rounds;
      if (e.rounds === 1 && e.type === 'rounds') delete e.rounds;
      draw();
    } else if (t.dataset.unit) {
      e[t.dataset.unit === 'time' ? 'timeUnit' : 'distUnit'] = t.value; draw();
    } else if (t.dataset.f === 'rpe') e.rpe = t.value ? num(t.value) : '';
  };
  root.onclick = (ev) => { const c = ev.target.closest('[data-i]'); if (!c) return; const i = +c.dataset.i;
    if (ev.target.closest('[data-rswap]') && window.FitIABlocks) {
      r.name = $('#rname', sh.el).value.trim() || r.name || 'Mi rutina';
      FitIABlocks.swapSheet(r, 'main', i, () => { if (orig) Object.assign(orig, copyData(r)); draw(); });
      return;
    } if (ev.target.closest('[data-rm]')) { r.exercises.splice(i, 1); draw(); } if (ev.target.closest('[data-up]') && i > 0) {
      const x=r.exercises[i],y=r.exercises[i-1];
      if(r.multi)for(const k of ['mb','mbName','mbType']){const v=x[k];x[k]=y[k];y[k]=v;}
      [r.exercises[i-1],r.exercises[i]]=[y,x];draw();
    } };
  $('#raddex', sh.el).onclick = () => pickExercise(name => { r.exercises.push(newExercise(name)); draw(); });
  $('#rsave', sh.el).onclick = () => {
    r.name = $('#rname', sh.el).value.trim() || 'Mi rutina';
    if (!r.exercises.length) { toast('Agrega al menos un ejercicio'); return; }
    if (!validateLog(sh.el)) return;
    for (const e of r.exercises) {
      if (e.sets === '' || num(e.sets) < 1) { toast('Indica cuántas series o rounds harás en ' + e.name); return; }
      if ((e.type === 'time' || e.type === 'rounds') && !positive(e.time)) { toast('Indica el tiempo de ' + e.name); return; }
    }
    r.exercises.forEach(e => { e.sets = clamp(Math.round(num(e.sets, 1)), 1, 100); });
    if (orig) Object.assign(orig, r); else S.routines.push(r);
    save(); closeAllSheets(); render(); toast('Rutina guardada');
  };
  if (orig) $('#rdel', sh.el).onclick = async () => { if (await confirmBox('¿Eliminar esta rutina?', 'Eliminar')) { S.routines = S.routines.filter(x => x.id !== orig.id); save(); closeAllSheets(); render(); } };
  draw();
}
function pickExercise(cb) {
  const customs = [...new Set([...(S.customExercises || []), ...S.routines.flatMap(r => (r.exercises || []).map(e => e.name)), ...S.workouts.flatMap(w => (w.exercises || []).map(e => e.name))])].filter(n => n && !exByName(n));
  const all = [...customs.map(n => ({ n, m: 'Personalizado', e: 'Ejercicio propio', i: '✏️' })), ...EXERCISES];
  const sh = openSheet('Elegir ejercicio', '<input class="inp" id="pq2" placeholder="Buscar ejercicio…"><div class="row" style="margin-top:8px"><input class="inp" id="pcustom" placeholder="O escribe uno propio"><button class="btn" id="pcustomok" aria-label="Agregar ejercicio propio">＋</button></div><div class="chips" id="pm2" style="margin-top:10px">' + ['Todos', ...MUSCLES, ...(customs.length ? ['Personalizado'] : [])].map(m => '<button class="chip ' + (m === 'Todos' ? 'on' : '') + '" data-m="' + m + '">' + m + '</button>').join('') + '</div><div class="list" id="plist"></div>');
  let mus = 'Todos';
  const draw = () => {
    const raw = $('#pq2', sh.el).value.trim(), q = norm(raw);
    const list = all.filter(e => (mus === 'Todos' || e.m === mus) && (!q || norm(e.n).includes(q)));
    $('#plist', sh.el).innerHTML = (raw && !all.some(e => norm(e.n) === q) ? '<button class="opt" id="pqcustom" style="margin:8px 0"><span class="e">✏️</span><div>Usar «' + esc(raw) + '»<small>Crear ejercicio personalizado</small></div></button>' : '') +
      list.map(e => '<div class="item" data-n="' + esc(e.n) + '"><div class="ico">' + e.i + '</div><div class="grow"><b>' + esc(e.n) + '</b><span>' + e.m + ' · ' + e.e + '</span></div></div>').join('');
    if ($('#pqcustom', sh.el)) $('#pqcustom', sh.el).onclick = () => choose(raw);
  };
  const choose = (v) => {
    const exact = all.find(e => norm(e.n) === norm(v)); const name = exact ? exact.n : v.trim();
    if (!name) return;
    if (!exByName(name)) { S.customExercises = S.customExercises || []; if (!S.customExercises.includes(name)) S.customExercises.push(name); save(); }
    sh.close(); cb(name);
  };
  $('#pq2', sh.el).oninput = draw;
  $$('#pm2 .chip', sh.el).forEach(c => c.onclick = () => { mus = c.dataset.m; $$('#pm2 .chip', sh.el).forEach(x => x.classList.toggle('on', x === c)); draw(); });
  $('#plist', sh.el).onclick = (e) => { const it = e.target.closest('[data-n]'); if (it) choose(it.dataset.n); };
  $('#pcustomok', sh.el).onclick = () => { const v = $('#pcustom', sh.el).value.trim(); if (v) choose(v); };
  $('#pcustom', sh.el).onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#pcustomok', sh.el).click(); } };
  draw();
}

function routineMenu(id) {
  const r = S.routines.find(x => x.id === id); if (!r) return;
  const sh = openSheet(esc(r.name), '<button class="opt" data-a="train"><span class="e">▶️</span>Entrenar ahora</button><button class="opt" data-a="edit"><span class="e">✏️</span>Editar</button><button class="opt" data-a="dup"><span class="e">📄</span>Duplicar</button><button class="opt" data-a="done"><span class="e">✅</span>Registrar como completada</button><button class="opt" data-a="del"><span class="e">🗑️</span>Eliminar</button>');
  sh.el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; sh.close();
    if (a === 'train') startTraining(id);
    if (a === 'edit') routineEditSheet(id);
    if (a === 'dup') { S.routines.push({ ...JSON.parse(JSON.stringify(r)), id: uid(), name: r.name + ' (copia)' }); save(); render(); }
    if (a === 'done') freeWorkoutSheet({ routine: r.id });
    if (a === 'del') { if (await confirmBox('¿Eliminar esta rutina?', 'Eliminar')) { S.routines = S.routines.filter(x => x.id !== id); save(); render(); } }
  };
}
function trainPick() {
  const sh = openSheet('¿Qué vas a entrenar?',
    (TRAIN ? '<button class="opt on" data-resume><span class="e">↩️</span><div>Continuar entrenamiento actual<small>' + esc(TRAIN.name) + '</small></div></button>' : '') +
    S.routines.map(r => '<button class="opt" data-id="' + esc(r.id) + '"><span class="e">▶️</span><div>' + esc(r.name) + '<small>' + r.exercises.length + ' ejercicios · ~' + routineMinutes(r) + ' min</small></div></button>').join('') +
    '<button class="opt" data-live><span class="e">▶️</span><div>Entrenar libre ahora<small>Agrega ejercicios mientras entrenas</small></div></button>' +
    '<button class="opt" data-describe><span class="e">✍️</span><div>Describe tu entreno<small>Escribe o dicta lo que hiciste y lo registramos</small></div></button>' +
    '<button class="opt" data-log><span class="e">📝</span><div>Registrar entreno libre<small>Anota un entrenamiento que ya hiciste</small></div></button>' +
    (!S.routines.length ? '<button class="opt" data-programs><span class="e">📋</span><div>Ver programas listos</div></button>' : ''));
  sh.el.onclick = async (e) => {
    if (e.target.closest('[data-resume]')) { sh.close(); showTrain(); return; }
    if (e.target.closest('[data-describe]')) { sh.close(); describeWorkoutSheet(); return; }
    if (e.target.closest('[data-log]')) { sh.close(); freeWorkoutSheet(); return; }
    if (e.target.closest('[data-programs]')) { sh.close(); R_TAB = 'programas'; go('rutinas'); return; }
    const b = e.target.closest('[data-id]'), live = e.target.closest('[data-live]');
    if (!b && !live) return;
    if (TRAIN && !(await confirmBox('Tienes un entrenamiento sin terminar. ¿Descartarlo y empezar otro?', 'Empezar otro'))) return;
    sh.close();
    if (TRAIN) { stopWork(); TRAIN = null; $('#trainScreen')?.remove(); }
    if (b) startTraining(b.dataset.id); else startFreeTraining();
  };
}
/* ===================== temporizadores ===================== */
const T = { mode: null, running: false, left: 0, total: 0, phase: '', round: 0, rounds: 0, iv: null, cfg: { rounds: 6, work: 180, rest: 60, prep: 10 }, restEnd: null, label: '', combos: false, comboEvery: 20, comboT: 0, combo: '' };
const fmtT = (s) => Math.floor(s / 60) + ':' + pad(Math.max(0, s) % 60);
function pill() {
  const p = $('#timerPill');
  if (typeof WORK !== 'undefined' && WORK) { p.classList.remove('hidden'); p.innerHTML = '⏱️ ' + fmtT(workRemaining()) + ' <span style="font-weight:600">' + esc(WORK.ex.name) + '</span>'; return; }
  if (T.mode && T.running) { p.classList.remove('hidden'); p.innerHTML = '⏱️ ' + fmtT(T.left) + ' <span style="font-weight:600">' + esc(T.phase) + '</span>'; }
  else p.classList.add('hidden');
}
$('#timerPill').onclick = () => { if (T.mode === 'train' && TRAIN) showTrain(); else if (T.mode === 'box') openBoxTimer(true); else openRestTimer(true); };
let naturalTimerEnd = false;
function stopTick() { clearInterval(T.iv); T.iv = null; if (window.FitIARest && !naturalTimerEnd) FitIARest.stopped(); }
function startTick(onEnd) {
  stopTick(); T.running = true; T.adjust = 0;
  const started = Date.now(); const startLeft = T.left;
  T.iv = setInterval(() => {
    T.left = startLeft + (T.adjust || 0) - Math.round((Date.now() - started) / 1000);
    if (T.combos && T.phase === 'ROUND') { T.comboT++; if (T.comboT >= T.comboEvery) { T.comboT = 0; nextCombo(); } }
    if (window.FitIARest && FitIARest.isRest()) FitIARest.update(started + (startLeft + (T.adjust || 0)) * 1000);
    else if (T.left <= 3 && T.left > 0 && T.lastBeep !== started + ':' + T.left) { T.lastBeep = started + ':' + T.left; beep(660, 90); }
    if (T.left <= 0) {
      T.running = false;
      naturalTimerEnd = true; stopTick(); naturalTimerEnd = false;
      onEnd();
    }
    updateTimerUI(); pill();
  }, 250);
  if (window.FitIARest) setTimeout(() => { if (T.running && T.iv) FitIARest.update(started + (startLeft + (T.adjust || 0)) * 1000); }, 0);
  pill();
}
function updateTimerUI() {
  const el = $('#tDisplay'); if (!el) return;
  el.textContent = fmtT(T.left);
  const ph = $('#tPhase'); if (ph) { ph.textContent = T.phase + (T.rounds && T.round ? ' · ' + T.round + '/' + T.rounds : ''); ph.style.color = T.phase === 'DESCANSO' ? 'var(--blue)' : T.phase === 'PREPÁRATE' ? 'var(--orange)' : 'var(--acc)'; }
  const cb = $('#tCombo'); if (cb) cb.textContent = T.combos && T.phase === 'ROUND' ? T.combo : '';
  const tg = $('#tToggle'); if (tg) tg.textContent = T.running ? '⏸ Pausar' : '▶️ Seguir';
}
/* descanso simple */
function openRestTimer(keep) {
  if (!keep) { stopTick(); T.mode = 'rest'; T.phase = 'DESCANSO'; T.rounds = 0; T.combos = false; T.total = T.left = T.restPreset || 60; T.running = false; }
  const m = document.createElement('div'); m.className = 'fullscreen'; m.id = 'timerScreen';
  m.innerHTML = '<div class="inner"><div class="between"><h2>⏱️ Descanso</h2><button class="x" id="tclose">✕</button></div><div style="margin-top:40px"><div class="phase" id="tPhase">DESCANSO</div><div class="bigtime" id="tDisplay">' + fmtT(T.left) + '</div></div>' +
    '<div class="chips" style="justify-content:center;margin-top:20px">' + [30, 45, 60, 90, 120, 180].map(s => '<button class="chip" data-s="' + s + '">' + s + ' s</button>').join('') + '</div>' +
    '<div class="row" style="margin-top:16px"><button class="btn" id="tm10">−10 s</button><button class="btn primary block" id="tToggle">▶️ Iniciar</button><button class="btn" id="tp10">+10 s</button></div>' +
    '<button class="btn block" type="button" data-fm="rest" style="margin-top:10px">🔔 Sonido, vibración y pantalla</button><button class="btn block" id="tBox" style="margin-top:10px">🥊 Cambiar a rounds de box</button></div>';
  $('#modalRoot').innerHTML = ''; document.body.appendChild(m);
  const done = () => { finishRestAlert(); T.phase = '¡LISTO!'; updateTimerUI(); pill(); };
  $('#tclose', m).onclick = () => { m.remove(); if (!T.running) T.mode = null; pill(); };
  $$('.chip', m).forEach(c => c.onclick = () => { stopTick(); T.running = false; T.left = T.restPreset = +c.dataset.s; T.phase = 'DESCANSO'; updateTimerUI(); });
  $('#tm10', m).onclick = () => { const next = Math.max(0, T.left - 10); if (T.running) T.adjust = (T.adjust || 0) + next - T.left; T.left = next; updateTimerUI(); };
  $('#tp10', m).onclick = () => { if (T.running) T.adjust = (T.adjust || 0) + 10; T.left += 10; updateTimerUI(); };
  $('#tToggle', m).onclick = () => { if (T.running) { stopTick(); T.running = false; updateTimerUI(); pill(); } else { if (T.left <= 0) T.left = T.restPreset || 60; T.phase = 'DESCANSO'; startTick(done); updateTimerUI(); } };
  $('#tBox', m).onclick = () => { m.remove(); openBoxTimer(); };
  updateTimerUI();
}
/* rounds de box */
function openBoxTimer(keep, combos) {
  if (!keep) { T.sequence = null; stopTick(); T.mode = 'box'; T.running = false; T.rounds = T.cfg.rounds; T.round = 0; T.phase = 'LISTO'; T.left = T.cfg.work; if (combos !== undefined) T.combos = combos; }
  const old = $('#timerScreen'); if (old) old.remove();
  const m = document.createElement('div'); m.className = 'fullscreen'; m.id = 'timerScreen';
  m.innerHTML = '<div class="inner"><div class="between"><h2>🥊 Rounds de box</h2><button class="x" id="tclose">✕</button></div>' +
    '<div style="margin-top:26px"><div class="phase" id="tPhase">' + T.phase + '</div><div class="bigtime" id="tDisplay">' + fmtT(T.left) + '</div><div class="combo" id="tCombo"></div></div>' +
    '<div class="row" style="margin-top:10px"><button class="btn primary block" id="tToggle">▶️ Iniciar</button><button class="btn" id="tReset">↺</button></div>' +
    '<div class="card" style="margin-top:18px"><div class="grid2"><div><label class="f">Rounds</label><input class="inp" type="number" id="cRounds" value="' + T.cfg.rounds + '" min="1" max="100"></div><div><label class="f">Preparación (s)</label><input class="inp" type="number" id="cPrep" value="' + T.cfg.prep + '"></div><div><label class="f">Round (s)</label><input class="inp" type="number" id="cWork" value="' + T.cfg.work + '"></div><div><label class="f">Descanso (s)</label><input class="inp" type="number" id="cRest" value="' + T.cfg.rest + '"></div></div>' +
    '<div class="between" style="margin-top:12px"><div><b>🥊 Combos por voz</b><div class="small muted">Canta combinaciones aleatorias durante el round</div></div><button class="switch ' + (T.combos ? 'on' : '') + '" id="cCombos"></button></div>' +
    '<label class="f">Nuevo combo cada (s)</label><input class="inp" type="number" id="cEvery" value="' + T.comboEvery + '"></div>' +
    '<button class="btn block" id="logBox" style="margin-top:4px">✅ Registrar sesión de box de hoy</button></div>';
  document.body.appendChild(m);
  const readCfg = () => { T.cfg.rounds = clamp(num($('#cRounds', m).value, 6), 1, 100); T.cfg.prep = clamp(num($('#cPrep', m).value, 10), 0, 60); T.cfg.work = clamp(num($('#cWork', m).value, 180), 10, 900); T.cfg.rest = clamp(num($('#cRest', m).value, 60), 0, 600); T.comboEvery = clamp(num($('#cEvery', m).value, 20), 5, 120); };
  $$(['cRounds','cWork','cRest'].map(id => '#' + id).join(','), m).forEach(el => el.addEventListener('input', () => { T.sequence = null; }));
  const roundSpec = (n) => {
    if (T.sequence && T.sequence[n - 1]) return T.sequence[n - 1];
    return { work: T.cfg.work, rest: T.cfg.rest };
  };
  const advance = () => {
    beep(1000, 500); vibrate([300, 100, 300]);
    if (T.phase === 'PREPÁRATE') { T.phase = 'ROUND'; T.round = 1; T.left = roundSpec(1).work; speak('Round 1'); if (T.combos) nextCombo(); startTick(advance); }
    else if (T.phase === 'ROUND') {
      if (T.round >= T.cfg.rounds) { T.phase = '¡FIN!'; T.left = 0; speak('Terminaste, buen trabajo'); updateTimerUI(); pill(); return; }
      const rest = roundSpec(T.round).rest;
      if (rest > 0) { T.phase = 'DESCANSO'; T.left = rest; speak('Descanso'); startTick(advance); }
      else { T.round++; T.phase = 'ROUND'; T.left = roundSpec(T.round).work; speak('Round ' + T.round); startTick(advance); }
    } else if (T.phase === 'DESCANSO') { T.round++; T.phase = 'ROUND'; T.left = roundSpec(T.round).work; T.comboT = 0; speak('Round ' + T.round); if (T.combos) nextCombo(); startTick(advance); }
    updateTimerUI();
  };
  $('#tclose', m).onclick = () => { m.remove(); pill(); };
  $('#tToggle', m).onclick = () => {
    if (T.running) { stopTick(); T.running = false; updateTimerUI(); pill(); return; }
    if (T.phase === 'LISTO' || T.phase === '¡FIN!') { readCfg(); T.rounds = T.cfg.rounds; T.round = 0; if (T.cfg.prep > 0) { T.phase = 'PREPÁRATE'; T.left = T.cfg.prep; } else { T.phase = 'ROUND'; T.round = 1; T.left = roundSpec(1).work; } beep(880, 150); }
    startTick(advance); updateTimerUI();
  };
  $('#tReset', m).onclick = () => { stopTick(); T.running = false; readCfg(); T.phase = 'LISTO'; T.round = 0; T.rounds = T.cfg.rounds; T.left = T.cfg.work; updateTimerUI(); pill(); };
  $('#cCombos', m).onclick = (e) => { T.combos = !T.combos; e.currentTarget.classList.toggle('on', T.combos); updateTimerUI(); };
  $('#logBox', m).onclick = () => { const min = Math.max(1, Math.round(T.cfg.rounds * (T.cfg.work + T.cfg.rest) / 60)); S.workouts.push({ id: uid(), d: dkey(), t: new Date().toTimeString().slice(0, 5), name: 'Rounds de box', minutes: min, kcal: r0(estimateKcal(9, min, S.profile.weight)), exercises: [{ name: 'Costal por rounds', sets: [{ reps: T.cfg.rounds, kg: 0, done: true }] }] }); save(); checkBadges(); toast('Sesión de box registrada'); };
  updateTimerUI();
}
const COMBO_MOVES = [['1', 'jab'], ['2', 'recto'], ['3', 'gancho izquierdo'], ['4', 'gancho derecho'], ['5', 'upper izquierdo'], ['6', 'upper derecho']];
function genCombo() {
  const n = 2 + Math.floor(Math.random() * 3); const seq = [];
  for (let i = 0; i < n; i++) seq.push(COMBO_MOVES[Math.floor(Math.random() * (i === 0 ? 2 : 6))][0]);
  const extras = ['', '', ', esquiva', ', slip a la izquierda', ', agáchate', ', salida lateral'];
  return seq.join('-') + extras[Math.floor(Math.random() * extras.length)];
}
function comboWords(c) { return c.replace(/[1-6]/g, d => COMBO_MOVES[+d - 1][1]); }
function nextCombo() { T.combo = genCombo(); speak(comboWords(T.combo)); const cb = $('#tCombo'); if (cb) cb.textContent = T.combo; const cc = $('#comboNow'); if (cc) cc.textContent = T.combo; }
function openCombos() {
  const sh = openSheet('🥊 Generador de combos', '<div class="card hero"><div class="combo" id="comboNow" style="font-size:44px">' + genCombo() + '</div><div class="small muted" id="comboWords" style="text-align:center"></div></div>' +
    '<div class="note">1 jab · 2 recto · 3 gancho izq. · 4 gancho der. · 5 upper izq. · 6 upper der.</div>' +
    '<div class="row" style="margin-top:12px"><button class="btn primary block" id="cnew">🎲 Nuevo combo</button><button class="btn" id="csay">🔊 Decir</button></div>' +
    '<button class="btn block" id="crounds" style="margin-top:10px">⏱️ Usar en rounds de box (voz automática)</button><p class="small muted">Practica frente al espejo o en sombra. Cuida la guardia y regresa a ella después de cada combinación.</p>');
  const upd = () => { $('#comboWords', sh.el).textContent = comboWords($('#comboNow', sh.el).textContent); };
  $('#cnew', sh.el).onclick = () => { $('#comboNow', sh.el).textContent = genCombo(); upd(); speak(comboWords($('#comboNow', sh.el).textContent)); };
  $('#csay', sh.el).onclick = () => { const t = comboWords($('#comboNow', sh.el).textContent); if (!S.settings.voice) toast('Activa la voz en Ajustes'); speak(t); };
  $('#crounds', sh.el).onclick = () => { sh.close(); openBoxTimer(false, true); };
  upd();
}

/* ===================== entrenar ahora ===================== */
let TRAIN = null;
let WORK = null;
function trainingExerciseBase(src) {
  const e = normalizePlan(copyData(src));
  return { name: e.name, type: e.type, rest: e.rest === '' || e.rest == null ? 60 : positive(e.rest), group: e.group || '', target: src.reps || '', notes: e.notes || '', timeUnit: timeUnitOf(e), distUnit: distUnitOf(e), sets: planToSets(e, false) };
}
function trainingExercise(src) { let e = trainingExerciseBase(src); if (window.FitIAStrength) e = FitIAStrength.prepare(e, src); return window.FitIADeload ? FitIADeload.adjust(e, src) : e; }
function startTraining(id, transient = null) {
  const r = transient || S.routines.find(x => x.id === id); if (!r) return;
  if (TRAIN && $('#trainScreen')) { toast('Termina o sal del entrenamiento actual'); showTrain(); return; }
  stopWork();
  TRAIN = { routineId: id, name: r.name, start: Date.now(), idx: 0, ex: r.exercises.map(trainingExercise), warmup: r.warmup || '', cooldown: r.cooldown || '', warmupMin: r.warmupMin || 0, cooldownMin: r.cooldownMin || 0 };
  stopTick(); T.running = false;
  T.mode = 'train';
  showTrain();
}
function startFreeTraining() {
  stopWork(); stopTick(); T.running = false;
  TRAIN = { routineId: null, name: 'Entrenamiento libre', start: Date.now(), idx: 0, ex: [] };
  T.mode = 'train'; showTrain();
  pickExercise(addTrainingExercise);
}
function addTrainingExercise(name) {
  if (!TRAIN) return;
  TRAIN.ex.push(trainingExercise(newExercise(name)));
  TRAIN.idx = TRAIN.ex.length - 1;
  showTrain();
}
function stopWork() { if (WORK) clearInterval(WORK.iv); WORK = null; }
function workRemaining() { return WORK ? (WORK.running ? Math.max(0, Math.ceil((WORK.end - Date.now()) / 1000)) : Math.max(0, WORK.left)) : 0; }
function updateWorkUI() {
  const el = $('#workDisplay');
  if (el && WORK) {
    const left = workRemaining();
    el.textContent = fmtT(left);
    const bar = $('#workBar'); if (bar) bar.style.width = (WORK.total ? (1 - left / WORK.total) * 100 : 0) + '%';
  }
  pill();
}
function startWork(e, s) {
  if (WORK && (WORK.s !== s)) { toast('Termina o cancela primero la serie que está en curso'); $('#workPanel')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (WORK && WORK.s === s) return;
  const total = Math.round(e.cxCoach && e.type === 'reps' ? cxTrainWork(e, s) : positive(s.time));
  if (!total) { toast('Indica el tiempo de esta serie'); return; }
  stopTick(); T.running = false; T.mode = 'train';
  beep(660, 100);
  WORK = { ex: e, s, total, left: total, end: Date.now() + total * 1000, running: true, iv: null };
  WORK.iv = setInterval(tickWork, 250);
  drawTrain();
  $('#workPanel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function tickWork() {
  if (!WORK || !WORK.running) return;
  const left = workRemaining();
  if (left !== WORK.left) {
    WORK.left = left;
    if (left <= 3 && left > 0) beep(660, 90);
  }
  if (left <= 0) { endWork(true); return; }
  updateWorkUI();
}
function endWork(natural) {
  if (!WORK) return;
  const { ex, s } = WORK;
  const left = workRemaining();
  const elapsed = natural ? WORK.total : Math.max(1, WORK.total - left);
  stopWork();
  if (!(ex.cxCoach && ex.type === 'reps')) s.time = elapsed;
  s.done = true;
  beep(990, 400); vibrate([200, 100, 200]);
  if (TRAIN) {
    const pending = TRAIN.ex.some(x => x.sets.some(y => !y.done));
    const rest = s.rest === '' || s.rest == null ? ex.rest : positive(s.rest);
    const guided = TRAIN.cx && ex.cxCoach ? cxTrainRest(ex, s) : null;
    if (guided) cxStartPause(guided);
    else if (pending && rest > 0) startRestInTrain(rest);
    else speak('Serie terminada');
    if ($('#trainScreen')) drawTrain();
  }
  pill();
}
function showTrain() {
  let m = $('#trainScreen'); if (!m) { m = document.createElement('div'); m.className = 'fullscreen'; m.id = 'trainScreen'; document.body.appendChild(m); }
  drawTrain();
}
function drawTrain() {
  const m = $('#trainScreen'); if (!m || !TRAIN) return;
  const scroll = m.scrollTop;
  const e = TRAIN.ex[TRAIN.idx];
  if (!e) {
    m.innerHTML = '<div class="inner"><div class="between"><h2>' + esc(TRAIN.name) + '</h2><button class="x" id="trclose">✕</button></div><div class="card empty" style="margin-top:20px">Agrega tu primer ejercicio.</div><button class="btn primary block" id="tradd">＋ Agregar ejercicio</button><button class="btn block" id="trdescribe" style="margin-top:8px">✍️ Describe tu entreno</button></div>';
    $('#trclose', m).onclick = () => { stopWork(); TRAIN = null; m.remove(); T.mode = null; pill(); };
    $('#tradd', m).onclick = () => pickExercise(addTrainingExercise);
    $('#trdescribe', m).onclick = () => describeDuringTraining();
    m.oninput = null; m.onchange = null; m.onclick = null;
    return;
  }
  const info = exByName(e.name);
  const totalSets = TRAIN.ex.reduce((a, x) => a + x.sets.length, 0), doneSets = TRAIN.ex.reduce((a, x) => a + x.sets.filter(s => s.done).length, 0);
  const elapsed = Math.round((Date.now() - TRAIN.start) / 60000);
  const pr = personalRecords()[e.name];
  const timed = e.type === 'time' || e.type === 'rounds';
  const workHtml = WORK ? '<div class="card work-timer" id="workPanel"><div class="phase">' + esc(WORK.ex.name) + ' · ' + (WORK.ex.type === 'rounds' ? 'Round ' : 'Serie ') + (WORK.ex.sets.indexOf(WORK.s) + 1) + '</div><div class="bigtime" id="workDisplay">' + fmtT(workRemaining()) + '</div><div class="bar"><i id="workBar" style="background:var(--acc);width:' + ((1 - workRemaining() / WORK.total) * 100) + '%"></i></div><div class="row wrap-row" style="justify-content:center;margin-top:12px"><button class="btn sm" id="workPause">' + (WORK.running ? '⏸ Pausar' : '▶ Continuar') + '</button><button class="btn sm primary" id="workEnd">✓ Terminar serie</button><button class="btn sm" id="workCancel">Cancelar</button></div></div>' : '';
  m.innerHTML = '<div class="inner"><div class="between"><div><h2>' + esc(TRAIN.name) + '</h2><div class="small muted">' + doneSets + '/' + totalSets + ' series · ' + elapsed + ' min</div></div><button class="x" id="trclose" aria-label="Cerrar">✕</button></div>' +
    '<div class="bar" style="margin:10px 0 14px"><i style="width:' + (doneSets / totalSets * 100) + '%;background:var(--acc)"></i></div>' +
    '<div class="chips">' + TRAIN.ex.map((x, i) => '<button class="chip ' + (i === TRAIN.idx ? 'on' : '') + '" data-go="' + i + '">' + (x.sets.every(s => s.done) ? '✓ ' : '') + (i + 1) + '. ' + esc(x.name) + '</button>').join('') + '<button class="chip" data-add-train>＋ Ejercicio</button><button class="chip" data-describe-train>✍️ Describe tu entreno</button></div>' +
    (TRAIN.idx === 0 && TRAIN.warmup ? '<details class="card tight"' + (TRAIN.cx ? ' open' : '') + '><summary>🔥 Calentamiento' + (TRAIN.warmupMin ? ' · ' + TRAIN.warmupMin + ' min' : '') + '</summary><div class="small muted" style="line-height:1.5">' + esc(TRAIN.warmup) + '</div>' + (TRAIN.warmupMin ? '<button class="btn sm" data-phase-kind="warm" data-phase-timer="' + (TRAIN.cx && TRAIN.cx.warm && TRAIN.cx.warm.length ? TRAIN.cx.warm.reduce((a, x) => a + cxExSec(x), 0) : TRAIN.warmupMin * 60) + '" style="margin-top:8px">⏱ Iniciar calentamiento</button>' : '') + '</details>' : '') +
    workHtml +
    '<div class="card"><div class="between"><div class="row"><span style="font-size:30px">' + (info ? info.i : '🏋️') + '</span><div><h2 style="font-size:19px">' + esc(e.name) + '</h2><div class="small muted">' + (info ? info.m + ' · ' + info.e : 'Ejercicio personalizado') + (e.group ? ' · <span class="tag">' + esc(e.group) + '</span>' : '') + '</div></div></div>' + (info ? '<button class="icon-btn" data-act="ex-detail" data-n="' + esc(e.name) + '">ℹ️</button>' : '') + '</div>' +
    (pr ? '<div class="small muted" style="margin-top:6px">🏆 Récord: ' + esc(prText(pr)) + '</div>' : '') +
    (window.FitIAStrength ? FitIAStrength.trainHtml(e) : '') +
    (window.FitIAGymCalc && e.type === 'reps' ? '<button type="button" class="btn sm block" data-gc-train style="margin-bottom:12px">🧮 Calcular discos y calentamiento</button>' : '') +
    (window.FitIAWater ? FitIAWater.widget('train') : '') +
    typeSelect(e.type) +
    '<div>' + e.sets.map((s, i) => '<div class="train-set ' + (s.done ? 'done' : '') + '" data-s="' + i + '"><div class="between"><b>' + (e.type === 'rounds' ? 'Round ' : 'Serie ') + (i + 1) + '</b><div class="row" style="gap:6px">' +
      '<button class="btn sm ' + (s.done ? 'primary' : '') + '" data-done>' + (s.done ? '✓ Hecha' : '✓ Completar') + '</button>' +
      (e.sets.length > 1 ? '<button class="icon-btn" data-remove-set aria-label="Quitar serie" style="width:32px;height:32px">✕</button>' : '') + '</div></div>' +
      liveFields(e, s) + '</div>').join('') +
    '<label class="lf" style="margin-top:10px"><span>Notas del ejercicio</span><textarea class="inp log-note" id="trnotes" rows="2" placeholder="Opcional">' + esc(e.notes || '') + '</textarea></label>' +
    '<div class="row wrap-row" style="margin-top:10px"><button class="btn sm" id="addset">＋ ' + (e.type === 'rounds' ? 'Round' : 'Serie') + '</button><button class="btn sm ghost" id="trexremove">Quitar ejercicio</button></div></div>' +
    (T.mode === 'train' && T.running ? '<div class="card" style="text-align:center;border-color:var(--blue)"><div class="phase" style="color:var(--blue)">' + esc(TRAIN.cx && T.phase ? T.phase : 'DESCANSO') + '</div><div class="bigtime" id="tDisplay" style="font-size:54px">' + fmtT(T.left) + '</div><div class="row" style="justify-content:center"><button class="btn sm" id="restSkip">Saltar</button><button class="btn sm" id="restPlus">+15 s</button></div></div>' : '') +
    '<div class="row"><button class="btn" id="trprev" ' + (TRAIN.idx === 0 ? 'disabled' : '') + '>‹ Anterior</button>' + (TRAIN.idx < TRAIN.ex.length - 1 ? '<button class="btn primary block" id="trnext">Siguiente ›</button>' : '<button class="btn primary block" id="trfinish">🏁 Terminar entreno</button>') + '</div>' +
    (TRAIN.cooldown ? '<details class="card tight" style="margin-top:12px"' + (TRAIN.idx === TRAIN.ex.length - 1 ? ' open' : '') + '><summary>🧘 Vuelta a la calma' + (TRAIN.cooldownMin ? ' · ' + TRAIN.cooldownMin + ' min' : '') + '</summary><div class="small muted" style="line-height:1.5">' + esc(TRAIN.cooldown) + '</div>' + (TRAIN.cooldownMin ? '<button class="btn sm" data-phase-kind="cool" data-phase-timer="' + (TRAIN.cx && TRAIN.cx.cool && TRAIN.cx.cool.length ? TRAIN.cx.cool.reduce((a, x) => a + cxExSec(x), 0) : TRAIN.cooldownMin * 60) + '" style="margin-top:8px">⏱ Iniciar vuelta a la calma</button>' : '') + '</details>' : '') +
    '<button class="btn ghost block" id="trfinish2" style="margin-top:8px">Terminar y guardar</button></div>';
  $$('[data-phase-timer]', m).forEach(b => b.onclick = () => {
    if (WORK) { toast('Termina o cancela primero la serie que está en curso'); return; }
    const sec = +b.dataset.phaseTimer;
    const kind = b.dataset.phaseKind;
    T.mode = 'train'; T.phase = TRAIN.cx ? (kind === 'cool' ? 'VUELTA A LA CALMA' : 'CALENTAMIENTO') : 'FASE'; T.rounds = 0; T.left = sec; T.combos = false;
    startTick(() => {
      beep(990,400); vibrate([200,100,200]); speak('Fase terminada');
      if (TRAIN && TRAIN.cx && kind === 'warm') {
        const next = TRAIN.ex.find(x => x.sets.some(y => !y.done));
        if (next) { TRAIN.idx = TRAIN.ex.indexOf(next); if (positive(next.transition)) cxStartPause({ sec: positive(next.transition), phase: 'TRANSICIÓN' }); }
      }
      pill(); if ($('#trainScreen')) drawTrain();
    });
    drawTrain();
  });
  m.scrollTop = scroll;
  $('#trclose', m).onclick = async () => { if (await confirmBox('¿Salir del entrenamiento? Puedes terminarlo y guardarlo.', 'Salir')) { stopWork(); stopTick(); T.running = false; T.mode = null; pill(); m.remove(); } };
  $$('[data-go]', m).forEach(b => b.onclick = () => { TRAIN.idx = +b.dataset.go; drawTrain(); });
  $('[data-add-train]', m).onclick = () => pickExercise(addTrainingExercise);
  $('[data-describe-train]', m).onclick = () => describeDuringTraining();
  $('#trnotes', m).oninput = (ev) => { e.notes = ev.target.value; };
  $$('.train-set', m).forEach(row => {
    const s = e.sets[+row.dataset.s], d = $('details', row);
    if (d) d.ontoggle = () => { s._open = d.open; };
  });
  m.oninput = (ev) => {
    const row = ev.target.closest('[data-s]'); if (!row || !ev.target.dataset.f) return;
    const s = e.sets[+row.dataset.s], t = ev.target;
    s[t.dataset.f] = readLogField(t, e, false);
    if (t.dataset.f === 'time') {
      const b = $('[data-countdown]', row);
      if (b) { b.hidden = !positive(s.time); }
    }
  };
  m.onchange = (ev) => {
    const t = ev.target;
    if (t.hasAttribute('data-type')) {
      if (WORK && WORK.ex === e) { t.value = e.type; toast('Termina o cancela la serie en curso para cambiar el tipo'); return; }
      const from = e.type, to = t.value;
      // Conserva las series ya completadas y adapta las pendientes.
      const pending = e.sets.filter(s => !s.done);
      pending.forEach(s => { if (from === 'rounds') s.rounds = ''; });
      switchLogType(pending, from, to);
      e.type = to; delete e.timeUnit; delete e.distUnit; freezeUnits(e, { ...e, ...(pending[0] || {}), timeUnit: undefined, distUnit: undefined });
      drawTrain(); return;
    }
    const row = t.closest('[data-s]'); if (!row) return;
    const s = e.sets[+row.dataset.s];
    if (t.dataset.unit) { e[t.dataset.unit === 'time' ? 'timeUnit' : 'distUnit'] = t.value; drawTrain(); }
    else if (t.dataset.f === 'rpe') s.rpe = t.value ? num(t.value) : '';
  };
  m.onclick = (ev) => {
    const row = ev.target.closest('[data-s]'); if (!row) return;
    const s = e.sets[+row.dataset.s];
    if (ev.target.closest('[data-countdown]')) { startWork(e, s); return; }
    if (ev.target.closest('[data-remove-set]')) {
      if (WORK && WORK.s === s) stopWork();
      e.sets.splice(+row.dataset.s, 1); drawTrain(); pill(); return;
    }
    if (ev.target.closest('[data-done]')) {
      if (WORK && WORK.s === s) { endWork(false); return; }
      s.done = !s.done;
      if (s.done) {
        beep(880, 120); vibrate(60);
        const rest = s.rest === '' || s.rest == null ? e.rest : positive(s.rest);
        const pending = TRAIN.ex.some(x => x.sets.some(y => !y.done));
        const guided = TRAIN.cx && e.cxCoach ? cxTrainRest(e, s) : null;
        if (guided) { if (!WORK) cxStartPause(guided); }
        else if (!WORK && rest > 0 && pending) startRestInTrain(rest);
      }
      drawTrain();
    }
  };
  if ($('#workPause', m)) $('#workPause', m).onclick = () => {
    if (WORK.running) { WORK.left = workRemaining(); WORK.running = false; clearInterval(WORK.iv); }
    else { WORK.end = Date.now() + WORK.left * 1000; WORK.running = true; WORK.iv = setInterval(tickWork, 250); }
    drawTrain(); pill();
  };
  if ($('#workEnd', m)) $('#workEnd', m).onclick = () => endWork(false);
  if ($('#workCancel', m)) $('#workCancel', m).onclick = () => { stopWork(); drawTrain(); pill(); };
  $('#addset', m).onclick = () => {
    const last = e.sets[e.sets.length - 1] || { kg: 0, reps: '' };
    const next = { ...last, done: false, notes: '', _open: false }; delete next.legacyReps;
    e.sets.push(next); drawTrain();
  };
  $('#trexremove', m).onclick = async () => {
    if (!(await confirmBox('¿Quitar ' + esc(e.name) + ' de este entrenamiento?', 'Quitar'))) return;
    if (WORK && WORK.ex === e) stopWork();
    TRAIN.ex = TRAIN.ex.filter(x => x !== e); TRAIN.idx = Math.max(0, Math.min(TRAIN.idx, TRAIN.ex.length - 1)); drawTrain(); pill();
  };
  if ($('#trprev', m)) $('#trprev', m).onclick = () => { TRAIN.idx--; drawTrain(); };
  if ($('#trnext', m)) $('#trnext', m).onclick = () => { TRAIN.idx++; drawTrain(); };
  $('#trfinish', m) && ($('#trfinish', m).onclick = finishTraining);
  $('#trfinish2', m).onclick = finishTraining;
  if ($('#restSkip', m)) $('#restSkip', m).onclick = () => { stopTick(); T.running = false; pill(); drawTrain(); };
  if ($('#restPlus', m)) $('#restPlus', m).onclick = () => { T.left += 15; T.adjust = (T.adjust || 0) + 15; updateTimerUI(); };
}
function liveFields(e, s) {
  const repTimer = !!(TRAIN && TRAIN.cx && e.cxCoach && e.type === 'reps');
  return flexibleFields(s, e.type, { units: e, perSet: true, open: !!s._open }) +
    '<button class="btn block sm countdown-btn" data-countdown ' + (((positive(s.time) > 0 || repTimer) && !s.done) ? '' : 'hidden') + '>⏱ ' + (WORK && WORK.s === s ? 'Cuenta regresiva en curso' : repTimer ? 'Iniciar serie · ' + fmtDur(cxTrainWork(e, s)) : 'Iniciar cuenta regresiva') + '</button>';
}
function finishRestAlert() { if (window.FitIARest && (T.mode === 'rest' || T.phase === 'DESCANSO')) FitIARest.complete(); else { beep(990, 400); vibrate([200, 100, 200]); speak(T.mode === 'train' && T.phase !== 'DESCANSO' ? '' : 'Descanso terminado'); } }
function startRestInTrain(sec) {
  T.mode = 'train'; T.phase = 'DESCANSO'; T.rounds = 0; T.left = sec; T.combos = false;
  startTick(() => { finishRestAlert(); pill(); if ($('#trainScreen')) drawTrain(); });
}
let finishingTrain = false;
async function finishTraining() {
  if (!TRAIN || finishingTrain) return;
  if (WORK) { toast('Termina o cancela la cuenta regresiva antes de guardar'); return; }
  if (!TRAIN.ex.length) { toast('Agrega al menos un ejercicio'); return; }
  finishingTrain = true;
  try {
    const minutes = Math.max(1, Math.round((Date.now() - TRAIN.start) / 60000));
    const done = TRAIN.ex.filter(x => x.sets.some(s => s.done));
    if (!done.length && !(await confirmBox('No marcaste ninguna serie. ¿Guardar de todos modos?', 'Guardar'))) return;
    const before = personalRecords();
    const exercises = TRAIN.ex.map(x => ({ name: x.name, type: x.type, ...(x.targetReps ? { target: x.targetReps } : {}), rest: x.rest, notes: x.notes || '', ...(x.deload ? { deload: true } : {}), sets: x.sets.map(cleanSet), ...(x.met ? { met: x.met } : {}) }));
    const met = weightedMet(done.length ? exercises.map(x => ({ ...x, sets: x.sets.filter(s => s.done) })) : exercises.map(x => ({ ...x, sets: x.sets.map(s => ({ ...s, done: true })) })));
    const w = { id: uid(), d: dkey(), t: new Date().toTimeString().slice(0, 5), name: TRAIN.name, minutes, kcal: r0(estimateKcal(met, minutes, S.profile.weight)), exercises };
    S.workouts.push(w); save();
    const after = personalRecords();
    const newPRs = improvedRecords(before, after, w);
    stopWork(); stopTick(); T.running = false; T.mode = null; pill();
    TRAIN = null; $('#trainScreen')?.remove();
    if (window.FitIARecoverTrain) FitIARecoverTrain.reset();
    checkBadges(); render();
    workoutSummary(w, newPRs);
  } finally { finishingTrain = false; }
}
function improvedRecords(before, after, w) {
  return Object.keys(after).filter(n => w.exercises.some(x => x.name === n && x.sets.some(s => s.done))).filter(n => {
    const a = after[n], b = before[n];
    if (!b) return true;
    return (a.kind === b.kind && a.score > b.score) || (a.maxTime || 0) > (b.maxTime || 0) || (a.maxDist || 0) > (b.maxDist || 0) || (a.maxRounds || 0) > (b.maxRounds || 0);
  });
}
function workoutSummary(w, newPRs = []) {
  const vol = w.exercises.reduce((a, x) => a + x.sets.reduce((b, s) => b + (s.done ? num(s.kg) * num(s.reps) : 0), 0), 0);
  const sh = openSheet('🏁 ¡Entreno completado!', '<div class="grid3"><div class="stat"><b>' + w.minutes + '</b><span>minutos</span></div><div class="stat"><b>' + r0(w.kcal) + '</b><span>kcal aprox.</span></div><div class="stat"><b>' + r0(vol) + '</b><span>kg movidos</span></div></div>' +
    (newPRs.length ? '<div class="note" style="margin-top:10px;background:var(--acc-soft);color:var(--acc)">🏆 ¡Nuevo récord en: ' + newPRs.map(esc).join(', ') + '!</div>' : '') +
    '<div class="list log-history" style="margin-top:8px">' + w.exercises.map(x => '<div class="item"><div class="grow"><b>' + esc(x.name) + '</b><span>' + setsHistory(x, true) + '</span></div><div class="kcal">' + x.sets.filter(s => s.done).length + '<small>' + (x.type === 'rounds' ? 'rounds' : 'series') + '</small></div></div>').join('') + '</div>',
    { footer: '<button class="btn primary block" id="wshare">📤 Compartir resumen</button>' });
  $('#wshare', sh.el).onclick = () => shareCard('workout', w);
}
function workoutDetail(id) {
  const w = S.workouts.find(x => x.id === id); if (!w) return;
  const sh = openSheet(esc(w.name), '<div class="small muted">' + fmtDate(w.d) + ' ' + fmtShort(w.d) + (w.free ? ' · Entreno libre' : '') + '</div><div class="grid3" style="margin:10px 0"><div class="stat"><b>' + w.minutes + '</b><span>minutos</span></div><div class="stat"><b>' + r0(w.kcal) + '</b><span>kcal aprox.</span></div><div class="stat"><b>' + w.exercises.length + '</b><span>ejercicios</span></div></div><div class="list log-history">' + w.exercises.map(x => '<div class="item"><div class="grow"><b>' + esc(x.name) + '</b><span>' + setsHistory(x) + '</span></div></div>').join('') + '</div>' +
    (w.notes ? '<div class="note" style="margin-top:10px;white-space:pre-wrap">' + esc(w.notes) + '</div>' : '') +
    '<button class="btn block" id="wrepeat" style="margin-top:12px">↻ Registrar otra vez</button>',
    { footer: '<button class="btn danger" id="wdel">Eliminar</button><button class="btn" id="wedit">✏️ Editar</button><button class="btn primary block" id="wshare">📤 Compartir</button>' });
  $('#wshare', sh.el).onclick = () => shareCard('workout', w);
  $('#wedit', sh.el).onclick = () => { sh.close(); freeWorkoutSheet({ id: w.id }); };
  $('#wrepeat', sh.el).onclick = () => { sh.close(); freeWorkoutSheet({ repeat: w.id }); };
  $('#wdel', sh.el).onclick = async () => { if (await confirmBox('¿Eliminar este entrenamiento?', 'Eliminar')) { S.workouts = S.workouts.filter(x => x.id !== id); save(); sh.close(); render(); } };
}

/* ===================== registrar entreno libre ===================== */
function freeWorkoutSheet(opts = {}) {
  const orig = opts.id ? S.workouts.find(w => w.id === opts.id) : null;
  const source = orig || (opts.repeat ? S.workouts.find(w => w.id === opts.repeat) : null);
  const w = source ? copyData(source) : { id: uid(), d: opts.date || dkey(), t: new Date().toTimeString().slice(0, 5), name: '', minutes: '', kcal: '', exercises: [], notes: '' };
  if (!orig) { w.id = uid(); w.d = opts.date || dkey(); w.t = new Date().toTimeString().slice(0, 5); w.free = true; }
  if (opts.routine) {
    const r = S.routines.find(x => x.id === opts.routine);
    if (r) { w.name = r.name; w.exercises = r.exercises.map(fromRoutine); }
  }
  if (opts.exercise) w.exercises.push(fromRoutine(newExercise(opts.exercise)));
  function fromRoutine(e) {
    const p = normalizePlan(copyData(e));
    return { name: p.name, type: p.type, rest: p.rest, notes: p.notes || '', sets: planToSets(p, true), timeUnit: timeUnitOf(p), distUnit: distUnitOf(p) };
  }
  const similar = (a, b) => {
    const keys = ['kg', 'reps', 'time', 'rounds', 'dist', 'rest', 'rpe', 'notes'];
    return keys.every(k => String(a[k] || '') === String(b[k] || ''));
  };
  const prepare = (ex) => {
    ex.type = ex.type || 'reps';
    if (!ex.sets || !ex.sets.length) ex.sets = [{ kg: 0, reps: '', done: true }];
    ex.sets.forEach(s => {
      if (s.rest === undefined && ex.rest !== undefined) s.rest = ex.rest;
      if (s.rpe === undefined && ex.rpe !== undefined) s.rpe = ex.rpe;
    });
    freezeUnits(ex, Object.assign({}, ex.sets[0], { timeUnit: ex.timeUnit, distUnit: ex.distUnit }));
    // Las series no completadas se conservan al editar.
    ex._individual = ex.sets.some(s => !similar(s, ex.sets[0]) || s.done === false);
    return ex;
  };
  w.exercises.forEach(prepare);
  let durManual = !!source, kcalManual = !!source;
  let dirty = false;
  if (!w.met) w.met = 5;
  const sh = openSheet(orig ? 'Editar entrenamiento' : 'Registrar entreno libre',
    '<button class="btn primary block" id="fwdescribe" style="margin-bottom:6px">✍️ Describe tu entreno</button><label class="f">Nombre del entrenamiento</label><input class="inp" id="fwname" value="' + esc(w.name) + '" placeholder="Ej. Box y pierna">' +
    '<div class="grid2"><div><label class="f">Fecha</label><input class="inp" type="date" id="fwdate" max="' + dkey() + '" value="' + esc(w.d) + '"></div><div><label class="f">Hora</label><input class="inp" type="time" id="fwtime" value="' + esc(w.t || '') + '"></div></div>' +
    '<p class="small muted" style="line-height:1.5">Anota tu entreno después de hacerlo. Llena solo los campos que apliquen; los valores de cada serie se repiten para todas las series.</p>' +
    '<div id="fwex"></div><div class="row"><button class="btn primary block" id="fwadd">＋ Agregar ejercicio</button></div>' +
    (S.routines.length ? '<select class="inp" id="fwroutine" style="margin-top:8px" aria-label="Usar ejercicios de una rutina"><option value="">Usar ejercicios de una rutina…</option>' + S.routines.map(r => '<option value="' + esc(r.id) + '">' + esc(r.name) + '</option>').join('') + '</select>' : '') +
    '<div class="card" style="margin-top:14px"><h3>Total del entrenamiento</h3><label class="f">Actividad general</label><select class="inp" id="fwmet"><option value="auto">Automática según los ejercicios</option>' + [...new Map(MET_OPTIONS.map((x, i) => [i, x])).values()].map(([v, l], i) => '<option value="' + i + '">' + l + ' · MET ' + v + '</option>').join('') + '</select>' +
    '<div class="grid2"><div><label class="f">Duración total (min)</label><input class="inp" id="fwmin" type="number" min="0.5" step="any" inputmode="decimal" value="' + esc(w.minutes) + '"></div><div><label class="f">Calorías (kcal)</label><input class="inp" id="fwkcal" type="number" min="0" step="any" inputmode="decimal" value="' + esc(w.kcal) + '"></div></div><div class="small muted" id="fwcalc" style="margin-top:8px;line-height:1.5"></div><button class="link" id="fwauto" style="margin-top:8px">↻ Recalcular duración y calorías</button></div>' +
    '<label class="f">Notas del entrenamiento</label><textarea class="inp log-note" id="fwnotes" rows="2" placeholder="Opcional: cómo te sentiste">' + esc(w.notes || '') + '</textarea>',
    { footer: '<button class="btn primary block" id="fwsave">Guardar entrenamiento</button>' });
  const el = sh.el, root = $('#fwex', el);
  let activity = orig && orig.activityMet ? orig.activityMet : 0;
  if (orig && orig.activityIndex != null) { $('#fwmet', el).value = String(orig.activityIndex); }

  const doneView = () => w.exercises.map(ex => ({ ...ex, sets: ex.sets.filter(s => s.done !== false) }));
  const updateTotals = () => {
    const list = doneView();
    if (!durManual) {
      const sec = setsToSeconds(list);
      w.minutes = list.some(x => x.sets.length) ? Math.max(1, Math.ceil(sec / 60)) : '';
      $('#fwmin', el).value = w.minutes;
    }
    const met = activity || weightedMet(list, 5);
    if (!kcalManual) {
      w.kcal = positive(w.minutes) ? r0(estimateKcal(met, positive(w.minutes), S.profile.weight)) : '';
      $('#fwkcal', el).value = w.kcal;
    }
    $('#fwcalc', el).textContent = 'Estimación: MET ' + r1(met) + ' · peso ' + (num(S.profile.weight) || 63) + ' kg' + (num(S.profile.weight) ? '' : ' (completa tu perfil para mayor precisión)') + '. Puedes editar la duración y las calorías.' + (durManual || kcalManual ? ' Valores ajustados manualmente.' : '');
  };
  const draw = () => {
    root.innerHTML = w.exercises.map((ex, i) => {
      const head = '<div class="card tight" data-ex="' + i + '"><div class="between"><b>' + esc(ex.name) + '</b><button class="icon-btn" data-remove aria-label="Quitar ejercicio" style="width:30px;height:30px">✕</button></div>' + typeSelect(ex.type);
      let body;
      if (!ex._individual) body = flexibleFields(ex.sets[0], ex.type, { count: ex._count ?? ex.sets.length, units: ex, open: !!ex._open });
      else body = ex.sets.map((s, j) => '<div class="train-set" data-set="' + j + '"><div class="between"><label class="row small" style="gap:6px"><input type="checkbox" data-completed ' + (s.done ? 'checked' : '') + '> ' + (ex.type === 'rounds' ? 'Round ' : 'Serie ') + (j + 1) + ' completada</label>' + (ex.sets.length > 1 ? '<button class="icon-btn" data-remove-set aria-label="Quitar serie" style="width:28px;height:28px">✕</button>' : '') + '</div>' + flexibleFields(s, ex.type, { units: ex, perSet: true, open: !!s._open }) + '</div>').join('') +
        '<button class="btn sm" data-add-set style="margin-top:8px">＋ Agregar ' + (ex.type === 'rounds' ? 'round' : 'serie') + '</button>';
      return head + body +
        '<div class="row wrap-row" style="margin-top:6px"><button class="link" data-individual>' + (ex._individual ? 'Usar los mismos datos en todas' : 'Ajustar cada ' + (ex.type === 'rounds' ? 'round' : 'serie') + ' por separado') + '</button></div>' +
        '<label class="lf" style="margin-top:8px"><span>Notas del ejercicio</span><input class="inp" data-note value="' + esc(ex.notes || '') + '" placeholder="Opcional"></label></div>';
    }).join('');
    $$('.card', root).forEach(c => {
      const ex = w.exercises[+c.dataset.ex];
      $$('details', c).forEach(d => d.ontoggle = () => {
        const sr = d.closest('[data-set]');
        if (sr) { const s = ex.sets[+sr.dataset.set]; if (s) s._open = d.open; } else ex._open = d.open;
      });
    });
    updateTotals();
  };
  const context = (t) => {
    const c = t.closest('[data-ex]'); if (!c) return null;
    const ex = w.exercises[+c.dataset.ex]; if (!ex) return null;
    const sr = t.closest('[data-set]');
    return { ex, i: +c.dataset.ex, targets: sr ? [ex.sets[+sr.dataset.set]] : ex.sets, sr };
  };
  el.addEventListener('input', () => { dirty = true; });
  root.addEventListener('input', (ev) => {
    const t = ev.target, c = context(t); if (!c) return;
    if (t.hasAttribute('data-note')) { c.ex.notes = t.value; return; }
    if (!t.dataset.f || t.tagName === 'SELECT') return;
    if (t.dataset.f === 'sets') {
      c.ex._count = t.value;
      const n = Math.round(num(t.value));
      if (n >= 1 && n <= 100) {
        const base = c.ex.sets[0];
        c.ex.sets = Array.from({ length: n }, (_, j) => c.ex.sets[j] || { ...base, done: true });
      }
    } else {
      const v = readLogField(t, c.ex, false);
      c.targets.forEach(s => { s[t.dataset.f] = v; });
    }
    updateTotals();
  });
  root.addEventListener('change', (ev) => {
    const t = ev.target, c = context(t); if (!c) return;
    dirty = true;
    if (t.hasAttribute('data-type')) {
      switchLogType(c.ex.sets, c.ex.type, t.value);
      c.ex.type = t.value; delete c.ex.timeUnit; delete c.ex.distUnit;
      freezeUnits(c.ex, c.ex.sets[0]);
      draw();
    } else if (t.dataset.unit) {
      c.ex[t.dataset.unit === 'time' ? 'timeUnit' : 'distUnit'] = t.value; draw();
    } else if (t.dataset.f === 'rpe') {
      c.targets.forEach(s => s.rpe = t.value ? num(t.value) : ''); updateTotals();
    } else if (t.hasAttribute('data-completed')) {
      c.targets[0].done = t.checked; updateTotals();
    }
  });
  root.addEventListener('click', async (ev) => {
    const t = ev.target, c = context(t); if (!c) return;
    if (t.closest('[data-remove]')) { w.exercises.splice(c.i, 1); dirty = true; draw(); }
    else if (t.closest('[data-individual]')) {
      dirty = true;
      if (c.ex._individual) {
        if (!c.ex.sets.every(s => similar(s, c.ex.sets[0])) && !(await confirmBox('Se usarán los datos de la primera serie para todas las demás. ¿Continuar?', 'Continuar'))) return;
        const base = { ...c.ex.sets[0], done: true };
        c.ex.sets = c.ex.sets.map(() => ({ ...base }));
        c.ex._individual = false;
      } else c.ex._individual = true;
      c.ex._count = undefined;
      if (c.ex._count === undefined) delete c.ex._count;
      draw();
    } else if (t.closest('[data-add-set]')) {
      if (c.ex.sets.length >= 100) return;
      c.ex.sets.push({ ...c.ex.sets[c.ex.sets.length - 1], done: true }); dirty = true; draw();
    } else if (t.closest('[data-remove-set]')) {
      c.ex.sets.splice(+c.sr.dataset.set, 1); dirty = true; draw();
    }
  });
  $('#fwdescribe', el).onclick = () => {
    const existing = !!source || !!opts.routine || !!opts.exercise || dirty || w.exercises.length > 0 || !!$('#fwname', el).value.trim() || !!$('#fwnotes', el).value.trim();
    const d = $('#fwdate', el).value || w.d;
    if (!existing) { describeWorkoutSheet({ date: d, time: $('#fwtime', el).value, parent: sh }); return; }
    describeWorkoutSheet({ date: d, onAppend: parsed => {
      if (!sh.el.isConnected) { toast('El registro anterior ya se cerró'); return false; }
      w.exercises.push(...parsed.exercises.map(prepare));
      if (!$('#fwname', el).value.trim()) $('#fwname', el).value = parsed.name;
      const notes = $('#fwnotes', el);
      if (parsed.notes) notes.value = notes.value.trim() ? notes.value.trim() + String.fromCharCode(10) + parsed.notes : parsed.notes;
      dirty = true; durManual = false; kcalManual = false; draw();
      return true;
    } });
  };
  $('#fwadd', el).onclick = () => pickExercise(name => {
    dirty = true;
    const p = newExercise(name);
    w.exercises.push(prepare({ name, type: p.type, rest: p.rest, notes: '', sets: planToSets(p, true), timeUnit: timeUnitOf(p), distUnit: distUnitOf(p) }));
    draw();
  });
  if ($('#fwroutine', el)) $('#fwroutine', el).onchange = (ev) => {
    const r = S.routines.find(x => x.id === ev.target.value); if (!r) return;
    dirty = true;
    w.exercises.push(...r.exercises.map(e => prepare(fromRoutine(e))));
    if (!$('#fwname', el).value.trim()) $('#fwname', el).value = r.name;
    ev.target.value = ''; draw();
  };
  $('#fwmin', el).oninput = (ev) => { durManual = true; w.minutes = ev.target.value; updateTotals(); };
  $('#fwkcal', el).oninput = (ev) => { kcalManual = true; w.kcal = ev.target.value; updateTotals(); };
  $('#fwmet', el).onchange = (ev) => {
    dirty = true;
    const v = ev.target.value; activity = v === 'auto' ? 0 : MET_OPTIONS[+v][0];
    w.activityMet = activity; w.activityIndex = v === 'auto' ? null : +v;
    kcalManual = false; updateTotals();
  };
  $('#fwauto', el).onclick = () => { durManual = false; kcalManual = false; dirty = true; updateTotals(); };
  $('#fwsave', el).onclick = () => {
    if (!validateLog(el)) return;
    const d = $('#fwdate', el).value;
    if (!d) { toast('Elige la fecha del entrenamiento'); return; }
    if (d > dkey()) { toast('Elige hoy o una fecha anterior'); return; }
    if (!(positive(w.minutes) > 0)) { toast('Indica la duración total del entrenamiento'); return; }
    if ($('#fwkcal', el).value === '' || num($('#fwkcal', el).value) < 0) { toast('Indica las calorías o recalcula'); return; }
    for (const ex of w.exercises) {
      if (ex._count !== undefined && (Math.round(num(ex._count)) < 1 || num(ex._count) > 100)) { toast('Revisa el número de series de ' + ex.name); return; }
      if (ex.sets.some(s => s.done && !positive(s.kg) && !positive(s.reps) && !positive(s.time) && !positive(s.rounds) && !positive(s.dist))) {
        toast('Anota repeticiones, tiempo, rounds, distancia o peso en ' + ex.name); return;
      }
    }
    const before = personalRecords();
    const saved = {
      ...w, d, t: $('#fwtime', el).value || '12:00',
      name: $('#fwname', el).value.trim() || (w.exercises.length === 1 ? w.exercises[0].name : 'Entrenamiento libre'),
      minutes: r1(positive(w.minutes)), kcal: r0(positive($('#fwkcal', el).value)),
      notes: $('#fwnotes', el).value.trim(),
      exercises: w.exercises.map(ex => {
        const out = { ...ex, sets: ex.sets.map(cleanSet) };
        Object.keys(out).forEach(k => { if (k.startsWith('_')) delete out[k]; });
        // Los valores guardados en cada serie tienen prioridad.
        delete out.rpe;
        return out;
      })
    };
    if (saved.exercises.length && !saved.exercises.some(ex => ex.sets.some(s => s.done))) { toast('Marca al menos una serie como completada'); return; }
    if (orig) S.workouts[S.workouts.findIndex(x => x.id === orig.id)] = saved;
    else S.workouts.push(saved);
    save(); sh.close(); checkBadges();
    const news = orig ? [] : improvedRecords(before, personalRecords(), saved);
    render();
    if (news.length) toast('Entreno guardado · 🏆 nuevo récord');
    else toast('Entreno guardado');
    workoutDetail(saved.id);
  };
  // Evita perder un registro sin guardar al cerrar por accidente.
  const requestClose = async () => {
    if (dirty && !(await confirmBox('¿Cerrar sin guardar este entrenamiento?', 'Cerrar sin guardar'))) return;
    sh.close();
  };
  $('.x', el).onclick = requestClose;
  el.previousElementSibling.onclick = requestClose;
  draw();
}

/* ===================== IA ===================== */
let IA_TAB = 'coach';
function viewIA() {
  let h = '<h1>IA ✨</h1><p class="sub">Tu coach, planes de entrenamiento y menús con IA.</p>' + aiNotice();
  h += '<div class="seg" style="margin-bottom:12px">' + [['coach', 'Coach'], ['plan', 'Plan entreno'], ['menu', 'Menú'], ['analisis', 'Análisis']].map(([k, l]) => '<button data-act="iatab" data-k="' + k + '" class="' + (IA_TAB === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  if (IA_TAB === 'coach') h += coachHtml();
  else if (IA_TAB === 'plan') h += planHtml();
  else if (IA_TAB === 'menu') h += menuHtml();
  else h += analysisHtml();
  return h;
}
const COACH_SUGGEST = ['¿Qué como después de entrenar box?', 'Dame una rutina de 20 min sin equipo', '¿Cómo mejoro mi jab?', 'Ideas de desayuno con proteína', '¿Cuánta agua debo tomar?'];
function coachHtml() {
  let h = '<div class="card" style="min-height:300px"><div class="chat" id="chat">';
  if (!S.chat.length) h += '<div class="msg a">¡Hola' + (S.profile.name ? ' ' + esc(S.profile.name) : '') + '! Soy tu Coach IA 🥊 Pregúntame sobre entrenamiento, box o alimentación. Conozco tu perfil y tu objetivo.</div>';
  h += S.chat.map(m => '<div class="msg ' + (m.r === 'u' ? 'u' : 'a') + '">' + esc(m.t) + '</div>').join('');
  h += '</div></div><div class="chips">' + COACH_SUGGEST.map(s => '<button class="chip" data-act="coach-sug" data-t="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>';
  h += '<div class="chatbar"><textarea class="inp" id="coachIn" placeholder="Escribe tu pregunta…" rows="1"></textarea>' + (canVoice() ? '<button class="icon-btn" data-act="coach-mic" aria-label="Dictar">🎙️</button>' : '') + '<button class="btn primary" data-act="coach-send" id="coachSend">➤</button></div>';
  if (S.chat.length) h += '<button class="btn ghost sm" data-act="coach-clear" style="margin-top:8px">Borrar conversación</button>';
  return h;
}
async function coachSend(text) {
  if (window.FitIACoachChat) return FitIACoachChat.send(text || $('#coachIn')?.value || '');
  return legacyCoachSend();
}
async function legacyCoachSend(text) {
  text = (text || $('#coachIn')?.value || '').trim(); if (!text) return;
  S.chat.push({ r: 'u', t: text }); S.chat.push({ r: 'a', t: '…', loading: true }); save(); render();
  scrollChat();
  try {
    const hist = S.chat.filter(m => !m.loading).slice(-12).map(m => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t }));
    const out = await aiChat([{ role: 'system', content: SAFETY_SYS + ' Responde breve y práctico (máximo ~150 palabras), con listas cortas si ayudan. ' + profileContext() }, ...hist], { temperature: 0.6 });
    S.chat = S.chat.filter(m => !m.loading); S.chat.push({ r: 'a', t: out.trim() });
  } catch (e) { S.chat = S.chat.filter(m => !m.loading); S.chat.push({ r: 'a', t: '⚠️ ' + aiErrorMsg(e) }); }
  save(); if (TAB === 'ia') { render(); scrollChat(); }
}
function scrollChat() { setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 50); }

/* plan de entrenamiento */
let PLAN_CFG = { days: 4, minutes: 45, level: 'principiante', equip: ['gym', 'costal', 'guantes'] };
const EQUIPS = [['gym', '🏋️ Gym (pesas/máquinas)'], ['costal', '🥊 Costal'], ['guantes', '🧤 Guantes'], ['cuerda', '🪢 Cuerda'], ['mancuernas', '🏠 Mancuernas en casa'], ['nada', '🤸 Sin equipo']];
function planHtml() {
  if(window.FitIABlocks && FitIABlocks.weeklyView){
    const active=S.coachPlan&&S.coachPlan.weekly?S.coachPlan:null;
    let h='<div class="card"><h3>Rutina semanal con IA</h3><p class="small muted">Elige tus días, los minutos de cada uno, tus materiales y las partes del cuerpo, o deja que la IA decida.</p>'+
      '<button type="button" class="btn primary block" data-act="cx-weekly-new">✨ Crear rutina semanal con IA</button>'+
      (active?'<button type="button" class="btn block" data-act="cx-plan-view" style="margin-top:8px">📅 Ver '+esc(active.title)+'</button>':'')+'</div>';
    if(S.lastPlan)h+='<details style="margin-bottom:12px"><summary>Plan semanal anterior</summary>'+planResultHtml(S.lastPlan)+'</details>';
    return h;
  }
  return previousWeeklyPlanHtml();
}
function previousWeeklyPlanHtml() {
  const c = PLAN_CFG;
  if (window.FitIALib) c.equip = FitIALib.savedEquip() || FitIALib.expandEquip(c.equip);
  let h = '<div class="card"><h3>Plan semanal con IA</h3><p class="small muted">Se adapta a tu objetivo, nivel y equipo. Incluye calentamiento y vuelta a la calma.</p>' +
    '<label class="f">Nivel</label><div class="seg" id="plLevel">' + [['principiante', 'Principiante'], ['intermedio', 'Intermedio'], ['avanzado', 'Avanzado']].map(([k, l]) => '<button data-v="' + k + '" class="' + (c.level === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
    '<label class="f">Días por semana: <b id="plDaysL">' + c.days + '</b></label><input type="range" id="plDays" min="2" max="6" value="' + c.days + '">' +
    '<label class="f">Minutos por sesión: <b id="plMinL">' + c.minutes + '</b></label><input type="range" id="plMin" min="20" max="90" step="5" value="' + c.minutes + '">' +
    (window.FitIAParts ? '<label class="f">Partes del cuerpo</label><p class="small muted">Elige una o varias. Si no eliges ninguna, el plan será automático.</p><div id="plParts">' + FitIAParts.html(c.focus || [], true) + '</div>' : '') +
    '<label class="f">Materiales disponibles</label>' + (window.FitIALib ? FitIALib.selector('plEquip', c.equip) : '<div class="chips" style="flex-wrap:wrap" id="plEq">' + EQUIPS.map(([k, l]) => '<button class="chip ' + (c.equip.includes(k) ? 'on' : '') + '" data-v="' + k + '">' + l + '</button>').join('') + '</div>') +
    '<div class="row" style="margin-top:10px"><button class="btn primary block" data-act="plan-ai">✨ Generar con IA</button><button class="btn block" data-act="plan-local">Sin IA</button></div><div id="planOut" style="margin-top:12px"></div></div>';
  if (S.lastPlan) h += planResultHtml(S.lastPlan);
  return h;
}
function planResultHtml(plan) {
  if (window.FitIABlocks && FitIABlocks.ensurePlan) FitIABlocks.ensurePlan(plan);
  if (window.FitIABlocks && plan.dias.some(d => d.rutina)) {
    return '<div class="section-title"><h2>'+esc(plan.titulo||'Tu plan')+'</h2></div>'+(plan.nota?'<div class="note" style="margin-bottom:10px">'+esc(plan.nota)+'</div>':'')+
      plan.dias.map(d=>d.rutina?FitIABlocks.dayHtml(d):'').join('')+
      '<button class="btn primary block" data-act="plan-save" style="margin-bottom:12px">💾 Guardar como rutinas (editables)</button>';
  }
  return previousPlanResultHtml(plan);
}
function previousPlanResultHtml(plan) {
  return '<div class="section-title"><h2>' + esc(plan.titulo || 'Tu plan') + '</h2></div>' + (plan.nota ? '<div class="note" style="margin-bottom:10px">' + esc(plan.nota) + '</div>' : '') +
    plan.dias.map((d, i) => '<div class="card"><h3>' + esc(d.nombre) + '</h3>' + (d.calentamiento ? '<div class="small" style="margin-top:6px"><b>🔥 Calentamiento:</b> <span class="muted">' + esc(d.calentamiento) + '</span></div>' : '') +
      '<div class="list">' + d.ejercicios.map(e => '<div class="item"><div class="grow"><b>' + (e.grupo ? '<span class="tag">' + esc(e.grupo) + '</span>' : '') + esc(e.nombre) + '</b><span>' + esc(e.series) + ' × ' + esc(e.reps) + (e.descanso ? ' · descanso ' + esc(e.descanso) + ' s' : '') + '</span></div></div>').join('') + '</div>' +
      (d.enfriamiento ? '<div class="small"><b>🧘 Vuelta a la calma:</b> <span class="muted">' + esc(d.enfriamiento) + '</span></div>' : '') + '</div>').join('') +
    '<button class="btn primary block" data-act="plan-save" style="margin-bottom:12px">💾 Guardar como rutinas (editables)</button>';
}
function localPlan() {
  if (window.FitIALib && FitIALib.loaded) return expandedLocalPlan();
  const c = PLAN_CFG; const eq = c.equip; const gym = eq.includes('gym'); const db = eq.includes('mancuernas'); const box = eq.includes('costal') || eq.includes('guantes');
  const goal = S.goal.type; const sets = c.level === 'principiante' ? 3 : 4; const reps = goal === 'musculo' ? '8-10' : '10-12';
  const strength = gym ? [['Sentadilla goblet', 'Prensa de piernas'], ['Press de banca con mancuernas', 'Press de pecho en máquina'], ['Jalón al pecho', 'Remo en polea sentado'], ['Press de hombros con mancuernas'], ['Peso muerto rumano'], ['Plancha']]
    : db ? [['Sentadilla goblet'], ['Press de banca con mancuernas'], ['Remo con mancuerna a una mano'], ['Press de hombros con mancuernas'], ['Zancadas con mancuernas'], ['Plancha']]
      : [['Sentadilla libre'], ['Lagartijas inclinadas'], ['Remo invertido'], ['Zancadas'], ['Puente de glúteo'], ['Plancha']];
  const boxDay = [eq.includes('cuerda') || box ? 'Saltar la cuerda' : 'Jumping jacks', 'Sombra de boxeo', eq.includes('costal') ? 'Costal por rounds' : 'Sombra con desplazamientos', 'Footwork de boxeo', 'Burpee de boxeador', 'Abdominales de boxeador'];
  const cond = ['Jumping jacks', 'Sentadilla libre', 'Mountain climbers', 'Zancadas', 'Burpees', 'Plancha'];
  const days = [];
  for (let i = 0; i < c.days; i++) {
    let nombre, list;
    if (box && i % 2 === 0) { nombre = 'Día ' + (i + 1) + ' · Box y acondicionamiento'; list = boxDay; }
    else if (i % 3 === 2) { nombre = 'Día ' + (i + 1) + ' · Acondicionamiento'; list = cond; }
    else { nombre = 'Día ' + (i + 1) + ' · Fuerza cuerpo completo'; list = strength.map(a => a[0]); }
    const isCardio = list === boxDay || list === cond;
    days.push({ nombre, calentamiento: '5 min: movilidad articular, jumping jacks y sentadillas suaves', enfriamiento: '5 min: estiramientos de piernas, pecho y hombros + respiración', ejercicios: list.map(n => ({ nombre: n, series: isCardio ? 3 : sets, reps: isCardio ? (n.includes('Plancha') ? '30 s' : '2 min') : reps, descanso: isCardio ? 45 : 60 })) });
  }
  return { titulo: 'Plan ' + goalLabel(goal).toLowerCase() + ' · ' + c.days + ' días', nota: 'Plan generado sin IA. Progresa poco a poco y cuida la técnica.', dias: days };
}
function expandedLocalPlan() {
  if (window.FitIABlocks) {
    const c=PLAN_CFG, B=FitIABlocks, week=new Map();
    const dias=[];
    for(let i=0;i<c.days;i++) {
      const d=B.planCfg(c,i);
      dias.push(B.day(B.build(d.cfg,null,{week}),'Día '+(i+1)+' · '+d.title));
    }
    return {titulo:'Plan '+goalLabel(S.goal.type).toLowerCase()+' · '+c.days+' días',nota:'Plan generado sin IA. Cada sesión tiene '+B.count(c.minutes)+' bloques y dura '+c.minutes+' minutos.',dias};
  }
  return previousExpandedLocalPlan();
}
function previousExpandedLocalPlan() {
  const c = PLAN_CFG, L = FitIALib;
  const cfg = { equip: L.expandEquip(c.equip), level: c.level, minutes: c.minutes };
  const eq = cfg.equip;
  const box = eq.includes('costal') || eq.includes('guantes') || eq.includes('manoplas');
  const goal = S.goal.type, sets = c.level === 'principiante' ? 3 : 4, reps = goal === 'musculo' ? '8-10' : '10-12';
  const available = EXERCISES.filter(e => L.safeFor(e, cfg));
  const count = c.minutes <= 25 ? 4 : c.minutes <= 45 ? 6 : c.minutes <= 65 ? 7 : 9;
  const days = [], weekCounts = new Map();

  function choose(test, used) {
    let pool = available.filter(e => test(e) && !used.has(L.family(e.n)));
    if (!pool.length) return null;
    // Limita el trabajo y favorece ejercicios sencillos y materiales seleccionados.
    const sample = pool.length > 500 ? Array.from({length: 500}, () => pool[Math.floor(Math.random() * pool.length)]) : pool;
    let best = null, bs = -Infinity;
    for (const e of sample) {
      const score = Math.random() * 1.5 + (L.reqOf(e).length ? 1 : 0) - (e.n.includes('(') ? .8 : 0) - (weekCounts.get(L.family(e.n)) || 0) * .8;
      if (score > bs) { bs = score; best = e; }
    }
    used.add(L.family(best.n));
    weekCounts.set(L.family(best.n), (weekCounts.get(L.family(best.n)) || 0) + 1);
    return best;
  }
  const strength = e => e.xl ? ['fuerza','calistenia'].includes(e.t) : ['Pecho','Espalda','Piernas','Glúteos','Hombros','Brazos','Core','Calistenia'].includes(e.m);
  for (let i = 0; i < c.days; i++) {
    const used = new Set(), list = [];
    let title, slots;
    if (box && i % 2 === 0) {
      title = 'Box y acondicionamiento';
      slots = [e => e.m === 'Boxeo', e => e.m === 'Boxeo', e => e.m === 'Boxeo', e => e.t === 'caminar', e => strength(e) && e.m === 'Core', e => e.m === 'Cardio' && e.t !== 'hiit'];
    } else if (i % 3 === 2) {
      title = 'Caminata y acondicionamiento';
      slots = [e => e.t === 'caminar', e => e.m === 'Cardio' && e.t === 'cardio', e => strength(e) && e.m === 'Piernas', e => strength(e) && e.m === 'Glúteos', e => strength(e) && e.m === 'Core', e => e.t === 'caminar'];
    } else {
      title = 'Fuerza cuerpo completo';
      slots = [
        e => strength(e) && (e.p === 'squat' || (!e.xl && /^Sentadilla/.test(e.n))),
        e => strength(e) && e.m === 'Pecho',
        e => strength(e) && e.m === 'Espalda',
        e => strength(e) && e.m === 'Glúteos',
        e => strength(e) && e.m === 'Hombros',
        e => strength(e) && e.m === 'Core',
        e => strength(e) && e.p === 'lunge',
        e => strength(e) && e.m === 'Brazos'
      ];
    }
    for (let j = 0; j < count - 1; j++) {
      if (i % 3 === 2 && !(box && i % 2 === 0) && j >= slots.length) break;
      let e = choose(slots[j % slots.length], used);
      if (!e) e = choose(x => strength(x) || x.m === 'Cardio', used);
      if (e) list.push(e);
    }
    // Caminata final en todos los días.
    const lastWalk = choose(e => e.t === 'caminar' && !/intervalos|nocturna|hacia atrás/.test(e.n), used);
    if (lastWalk) list.push(lastWalk);
    days.push({
      nombre: 'Día ' + (i + 1) + ' · ' + title,
      calentamiento: '5 min: movilidad articular y marcha suave',
      enfriamiento: '5 min: estiramientos de piernas, pecho y hombros + respiración',
      ejercicios: list.map(e => {
        if (e.t === 'caminar' || e.t === 'cardio') return { nombre:e.n, series:1, reps:Math.max(3, Math.min(20, Math.round((c.minutes - 10) / Math.max(3, list.length)))) + ' min', descanso:0, grupo:'' };
        if (e.m === 'Boxeo') return { nombre:e.n, series:2, reps:qrSafe() ? '1-2 min' : '2 min', descanso:45, grupo:'' };
        if (/^(Plancha|Hollow hold|Sentadilla en pared|Sentadilla isométrica)/.test(e.n)) return { nombre:e.n, series:Math.min(sets,3), reps:'30 s', descanso:45, grupo:'' };
        return { nombre:e.n, series:sets, reps, descanso:60, grupo:'' };
      })
    });
  }
  return { titulo:'Plan ' + goalLabel(goal).toLowerCase() + ' · ' + c.days + ' días', nota:'Plan generado sin IA. Progresa poco a poco y cuida la técnica.', dias:days };
}

async function genPlanAI() {
  if (window.FitIABlocks && window.FitIALib) {
    await FitIALib.ensure();
    const c=PLAN_CFG,B=FitIABlocks;
    const out=$('#planOut');
    if(out)out.innerHTML='<div class="empty"><span class="spinner" style="border-top-color:var(--acc)"></span> Creando tu plan…</div>';
    try {
      const week=new Map();
      const days=Array.from({length:c.days},(_,i)=>B.planCfg(c,i));
      const planCfg={equip:FitIALib.expandEquip(c.equip),level:c.level,minutes:c.minutes,xlStrict:true};
      const pool=EXERCISES.filter(e=>FitIALib.safeFor(e,planCfg));
      const focused=window.FitIAParts&&FitIAParts.active(c)&&B.focusedSamples?[...new Set(days.flatMap(d=>B.focusedSamples(d.cfg,3)))]:[];
      const names=(focused.length?focused.concat(FitIALib.sample(pool.filter(e=>['Cardio','Movilidad'].includes(e.m)||['caminar','cardio','movilidad','estiramiento'].includes(e.t)),planCfg,60,1).map(e=>e.n+' | '+e.m)):FitIALib.sample(pool,planCfg,220,1).map(e=>e.n+' | '+e.m)).join('; ');
      const system=SAFETY_SYS+' Diseña un plan de entrenamiento seguro. '+B.prompt+
        'Incluye caminata y box solo con material o sombra. Sin sparring ni ejercicios al fallo. Responde SOLO JSON: {"titulo":"...","nota":"...","dias":[{"nombre":"Día 1 · ...","bloques":[{"id":1,"nombre":"Calentamiento","minutos":3,"ejercicios":["nombre exacto"]}]}]}';
      const user=JSON.stringify({perfil:profileContext(),partesElegidas:(c.focus||[]).map(f=>window.FitIAParts?FitIAParts.label(f):f),dias:days.map((d,i)=>({dia:i+1,tipo:d.title,bloques:B.promptBlocks(d.cfg)})),
        minutosPorSesion:c.minutes,numeroDeBloques:B.count(c.minutes),materiales:FitIALib.labels(c.equip),ejerciciosPermitidos:names,ejerciciosRecientes:B.recent()});
      let timer, txt;
      try {
        txt=await Promise.race([aiChat([{role:'system',content:system},{role:'user',content:user}],{json:true}),
          new Promise((_,rej)=>{timer=setTimeout(()=>rej(Object.assign(new Error('timeout'),{code:'timeout'})),90000);})]);
      } finally {clearTimeout(timer);}
      const data=parseJSON(txt);
      if(!data||!Array.isArray(data.dias)||!data.dias.length)throw Object.assign(new Error('badjson'),{code:'badjson'});
      const dias=days.map((d,i)=>{
        const src=data.dias[i];
        let r;
        try {
          if(!src||typeof src!=='object')throw new Error('badjson');
          r=B.build(d.cfg,src,{week});
        } catch(_) {r=B.build(d.cfg,null,{week});}
        const title=src&&typeof src.nombre==='string'&&src.nombre.trim()?src.nombre.trim().slice(0,80):'Día '+(i+1)+' · '+d.title;
        return B.day(r,title);
      });
      S.lastPlan={titulo:typeof data.titulo==='string'&&data.titulo.trim()?data.titulo.slice(0,100):'Tu plan semanal',
        nota:typeof data.nota==='string'?data.nota.slice(0,500):'',dias};
      save();render();
    } catch(e) { if(out)out.innerHTML='<div class="note warn">'+esc(aiErrorMsg(e))+' Puedes usar "Sin IA".</div>'; }
    return;
  }
  return previousGenPlanAI();
}
async function previousGenPlanAI() {
  if (window.FitIALib) await FitIALib.ensure();
  const c = PLAN_CFG;
  const out = $('#planOut'); if (out) out.innerHTML = '<div class="empty"><span class="spinner" style="border-top-color:var(--acc)"></span> Creando tu plan…</div>';
  try {
    const local = window.FitIALib && FitIALib.loaded ? expandedLocalPlan() : null;
    const planCfg = { equip:c.equip, level:c.level, minutes:c.minutes };
    const planPool = window.FitIALib ? EXERCISES.filter(e => FitIALib.safeFor(e, planCfg)) : EXERCISES;
    const names = (window.FitIALib ? FitIALib.sample(planPool.filter(e => e.m !== 'Movilidad'), planCfg, 240, 2) : planPool).map(e => e.n).join(', ');
    const txt = await aiChat([{ role: 'system', content: SAFETY_SYS + ' Diseña planes de entrenamiento seguros para principiantes cuando aplique, con calentamiento y vuelta a la calma. Usa únicamente estos ejercicios: ' + names + '. Responde SOLO JSON: {"titulo":"...","nota":"...","dias":[{"nombre":"Día 1 · ...","calentamiento":"...","ejercicios":[{"nombre":"...","series":3,"reps":"10","descanso":60,"grupo":""}],"enfriamiento":"..."}]}' },
    { role: 'user', content: profileContext() + ' Nivel: ' + c.level + '. Días por semana: ' + c.days + '. Minutos por sesión: ' + c.minutes + '. Equipo: ' + (window.FitIALib ? FitIALib.labels(c.equip) : c.equip.map(k => (EQUIPS.find(e => e[0] === k) || [k,k])[1])).join(', ') + '. Incluye caminata. Evita repetir variantes del mismo movimiento en un mismo día. ' + '. Incluye box si hay costal o guantes. Para superseries/circuitos usa el campo grupo (A, B…).' }], { json: true });
    const plan = parseJSON(txt);
    plan.dias = (plan.dias || []).slice(0, c.days).map((d, di) => {
      const used = new Set(), familias = new Map(), max = window.FitIALib ? FitIALib.maxFamily(c.minutes) : 99;
      let ejercicios = (d.ejercicios || []).map(e => {
        let name = e.nombre;
        if (window.FitIALib) {
          const lib = FitIALib.resolve(name);
          if (!lib || !FitIALib.safeFor(lib, planCfg) || used.has(lib.n)) return null;
          const f = FitIALib.family(lib.n);
          if ((familias.get(f) || 0) >= max) return null;
          familias.set(f, (familias.get(f) || 0) + 1); used.add(lib.n); name = lib.n;
        }
        return { nombre:name, series:clamp(num(e.series, 3), 1, 5), reps:String(e.reps ?? '10'), descanso:num(e.descanso, 60), grupo:e.grupo || '' };
      }).filter(Boolean);
      if (local && local.dias[di]) {
        const target = Math.min(4, local.dias[di].ejercicios.length);
        for (const alt of local.dias[di].ejercicios) {
          if (ejercicios.length >= target) break;
          const f = FitIALib.family(alt.nombre);
          if (!familias.has(f)) { ejercicios.push(alt); familias.set(f, 1); }
        }
      }
      return { ...d, ejercicios };
    });
    if (!plan.dias.length) throw Object.assign(new Error('badjson'), { code: 'badjson' });
    S.lastPlan = plan; save(); render();
  } catch (e) { if (out) out.innerHTML = '<div class="note warn">' + esc(aiErrorMsg(e)) + ' Puedes usar "Sin IA".</div>'; }
}
function savePlan() {
  const p = S.lastPlan; if (!p) return;
  if (window.FitIABlocks && FitIABlocks.ensurePlan) FitIABlocks.ensurePlan(p);
  p.dias.forEach(d => {
    if(d.rutina) {
      const r=copyData(d.rutina);
      r.id=uid();r.name=d.nombre;r.tag=p.titulo;r.savedName=r.name;
      S.routines.push(r);return;
    }
    S.routines.push({ id: uid(), name: d.nombre, tag: p.titulo, warmup: d.calentamiento, cooldown: d.enfriamiento, exercises: d.ejercicios.map(e => rx(e.nombre, num(e.series, 3), String(e.reps), num(e.descanso, 60), e.grupo ? { group: e.grupo } : {})) });
  });
  save(); toast('Plan guardado en Rutinas'); R_TAB = 'mias'; go('rutinas');
}

/* menú IA */
function menuHtml() { return window.FitIAMenu ? FitIAMenu.render() : legacyMenuHtml(); }
function legacyMenuHtml() {
  let h = '<div class="card"><h3>Plan de comidas</h3><p class="small muted">Menú con comida mexicana que se acerca a tus calorías y macros, con lista del súper.</p><div class="row"><button class="btn primary block" data-act="menu-ai" data-k="dia">✨ Menú del día</button><button class="btn block" data-act="menu-ai" data-k="semana">✨ Menú semanal</button></div><div id="menuOut" style="margin-top:10px"></div></div>';
  const mp = S.mealPlan;
  if (mp) {
    h += '<div class="section-title"><h2>' + esc(mp.titulo || 'Tu menú') + '</h2></div>';
    (mp.dias || []).forEach(d => {
      h += '<div class="card"><h3>' + esc(d.dia || 'Día') + '</h3><div class="list">' + (d.comidas || []).map(c => '<div class="item"><div class="grow"><b>' + esc(c.tipo) + ': ' + esc(c.nombre) + '</b><span>' + esc(c.descripcion || '') + ' · P ' + r0(num(c.p)) + ' · C ' + r0(num(c.c)) + ' · G ' + r0(num(c.f)) + '</span></div><div class="kcal">' + r0(num(c.kcal)) + '<small>kcal</small></div></div>').join('') + '</div></div>';
    });
    if (mp.lista_super && mp.lista_super.length) h += '<div class="card"><h3>🛒 Lista del súper</h3><ul style="margin:8px 0 0;padding-left:20px;line-height:1.6">' + mp.lista_super.map(x => '<li>' + esc(typeof x === 'string' ? x : (x.item || JSON.stringify(x))) + '</li>').join('') + '</ul></div>';
    h += '<p class="small muted">Las cantidades son aproximadas. Si eres menor de edad, revisa tu alimentación con un médico o nutriólogo.</p>';
  }
  return h;
}
async function genMenu(kind) {
  if (window.FitIAMenu) { FitIAMenu.open(kind === 'semana' ? 'semana' : 'dia'); return FitIAMenu.generate(kind === 'semana' ? 'semana' : 'dia', getOpenAIKey() ? 'ai' : 'offline').then(() => render()); }
  const out = $('#menuOut'); if (out) out.innerHTML = '<div class="empty"><span class="spinner" style="border-top-color:var(--acc)"></span> Preparando tu menú…</div>';
  const c = calc();
  try {
    const txt = await aiChat([{ role: 'system', content: SAFETY_SYS + ' Crea menús con comida mexicana accesible, variada y rica, con porciones claras. Responde SOLO JSON: {"titulo":"...","dias":[{"dia":"Lunes","comidas":[{"tipo":"Desayuno","nombre":"...","descripcion":"porciones","kcal":0,"p":0,"c":0,"f":0}]}],"lista_super":["..."]}' },
    { role: 'user', content: profileContext() + ' Genera un menú de ' + (kind === 'semana' ? '7 días (lunes a domingo)' : '1 día') + ' con desayuno, comida, cena y 1-2 snacks. Cada día debe sumar cerca de ' + c.target + ' kcal (nunca menos de ' + Math.round(c.floor) + ' kcal), con proteína cercana a ' + c.prot + ' g. Incluye lista del súper consolidada.' }], { json: true });
    S.mealPlan = parseJSON(txt); save(); render();
  } catch (e) { if (out) out.innerHTML = '<div class="note warn">' + esc(aiErrorMsg(e)) + '</div>'; }
}

/* análisis del día y reporte semanal */
function analysisHtml() {
  const d = SEL_DATE; const t = dayTotals(d); const c = calc();
  let h = '<div class="card"><div class="between"><h3>¿Cómo comí ' + (d === dkey() ? 'hoy' : 'el ' + fmtShort(d)) + '?</h3><button class="link" data-act="tab" data-tab="comida">Cambiar día</button></div><div class="grid3" style="margin:10px 0"><div class="stat"><b>' + r0(t.kcal) + '</b><span>kcal / ' + c.target + '</span></div><div class="stat"><b>' + r0(t.p) + ' g</b><span>proteína / ' + c.prot + '</span></div><div class="stat"><b>' + dayFoods(d).length + '</b><span>alimentos</span></div></div><button class="btn primary block" data-act="analyze-day">✨ Analizar mi día con IA</button><div id="anOut" style="margin-top:10px">' + (S.lastAnalysis && S.lastAnalysis.d === d ? '<div class="msg a" style="max-width:100%">' + esc(S.lastAnalysis.t) + '</div>' : '') + '</div></div>';
  const w = weeklyStats();
  h += '<div class="card"><h3>📊 Reporte semanal de nutrición</h3>' + barChart(w.ds.map(k => ({ v: r0(dayTotals(k).kcal), l: DAYS_ES[parseD(k).getDay()].slice(0, 2) })), { goal: c.target }) +
    '<div class="grid3"><div class="stat"><b>' + r0(w.avg) + '</b><span>kcal promedio</span></div><div class="stat"><b>' + r0(w.avgP) + ' g</b><span>proteína prom.</span></div><div class="stat"><b>' + w.days + '/7</b><span>días registrados</span></div></div>' +
    '<button class="btn block" data-act="analyze-week" style="margin-top:10px">✨ Consejos semanales con IA</button><div id="wkOut" style="margin-top:10px">' + (S.lastWeekAI ? '<div class="msg a" style="max-width:100%">' + esc(S.lastWeekAI) + '</div>' : '') + '</div></div>';
  return h;
}
function dayLogText(d) {
  return MEALS.map(([k, n]) => { const it = dayFoods(d).filter(x => x.meal === k); return it.length ? n + ': ' + it.map(x => x.name + ' (' + (x.portion || '') + ', ' + r0(x.kcal) + ' kcal, P' + r1(x.p) + ' C' + r1(x.c) + ' G' + r1(x.f) + ')').join('; ') : ''; }).filter(Boolean).join('\n');
}
async function analyzeDay() {
  const d = SEL_DATE; const out = $('#anOut');
  if (!dayFoods(d).length) { toast('No hay comida registrada ese día'); return; }
  out.innerHTML = '<div class="empty"><span class="spinner" style="border-top-color:var(--acc)"></span> Analizando…</div>';
  const t = dayTotals(d);
  try {
    const txt = await aiChat([{ role: 'system', content: SAFETY_SYS + ' Analiza el día de alimentación: qué estuvo bien, qué mejorar y 2-3 consejos prácticos. Máximo 130 palabras. No juzgues ni uses lenguaje de culpa.' }, { role: 'user', content: profileContext() + '\nRegistro:\n' + dayLogText(d) + '\nTotales: ' + r0(t.kcal) + ' kcal, P ' + r0(t.p) + ' g, C ' + r0(t.c) + ' g, G ' + r0(t.f) + ' g, fibra ' + r0(t.fi) + ' g, azúcar ' + r0(t.az) + ' g, sodio ' + r0(t.na) + ' mg. Agua: ' + (S.water[d] || 0) + ' ml. Ejercicio: ' + r0(dayBurned(d)) + ' kcal.' }], { temperature: 0.5 });
    S.lastAnalysis = { d, t: txt.trim() }; save(); out.innerHTML = '<div class="msg a" style="max-width:100%">' + esc(txt.trim()) + '</div>';
  } catch (e) { out.innerHTML = '<div class="note warn">' + esc(aiErrorMsg(e)) + '</div>'; }
}
async function analyzeWeek() {
  const out = $('#wkOut'); const w = weeklyStats();
  out.innerHTML = '<div class="empty"><span class="spinner" style="border-top-color:var(--acc)"></span> Analizando…</div>';
  try {
    const lines = w.ds.map(k => fmtShort(k) + ': ' + r0(dayTotals(k).kcal) + ' kcal, P ' + r0(dayTotals(k).p) + ' g, entrenos ' + S.workouts.filter(x => x.d === k).length).join('\n');
    const txt = await aiChat([{ role: 'system', content: SAFETY_SYS + ' Da un resumen semanal breve y 3 consejos. Máximo 130 palabras.' }, { role: 'user', content: profileContext() + '\nSemana:\n' + lines }], { temperature: 0.5 });
    S.lastWeekAI = txt.trim(); save(); out.innerHTML = '<div class="msg a" style="max-width:100%">' + esc(txt.trim()) + '</div>';
  } catch (e) { out.innerHTML = '<div class="note warn">' + esc(aiErrorMsg(e)) + '</div>'; }
}

/* ===================== PROGRESO ===================== */
let P_TAB = 'peso';
let MEASURE = 'cintura';
const MEASURES = [['cintura', 'Cintura'], ['pecho', 'Pecho'], ['brazo', 'Brazo'], ['cadera', 'Cadera'], ['muslo', 'Muslo'], ['cuello', 'Cuello']];
function viewProgreso() {
  let h = '<h1>Progreso</h1><p class="sub">Peso, medidas, hábitos, fotos y logros.</p>';
  h += '<div class="seg" style="margin-bottom:12px;overflow-x:auto">' + [['peso', 'Peso'], ['cuerpo', 'Cuerpo'], ['fotos', 'Fotos'], ['logros', 'Logros'], ['calendario', 'Calendario']].map(([k, l]) => '<button data-act="ptab" data-k="' + k + '" class="' + (P_TAB === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  h += '<div class="row" style="margin-bottom:12px;flex-wrap:wrap;gap:6px"><button class="btn sm primary" data-act="open-weekly-balance">📊 Balance</button><button class="btn sm" data-act="share-story">✨ Historia IG</button><button class="btn sm" data-act="open-prs">🏆 Récords</button><button class="btn sm" data-act="open-challenges30">🎯 Retos</button><button class="btn sm" data-act="open-photo-compare">🖼️ Antes/Después</button><button class="btn sm" data-act="open-mood">🧠 Ánimo</button><button class="btn sm" data-act="open-levels">⚡ Nivel</button><button class="btn sm" data-act="open-extra-badges">🏅 +14 Insignias</button><button class="btn sm" data-act="open-pdf">📄 PDF</button></div>';
  if (window.FitIAStrength) h += '<div class="grid2" style="margin-bottom:12px"><button class="btn sm" data-fm="strength">🏋️ Fuerza por ejercicio</button><button class="btn sm" data-fm="body">📏 Medidas corporales</button></div>';
  if (P_TAB === 'peso') h += pesoHtml();
  else if (P_TAB === 'cuerpo') h += cuerpoHtml();
  else if (P_TAB === 'fotos') h += '<div id="photosBox"><div class="empty">Cargando fotos…</div></div>';
  else if (P_TAB === 'logros') h += logrosHtml();
  else h += calendarHtml();
  return h;
}
function pesoHtml() {
  const ws = S.weights.slice().sort((a, b) => a.d.localeCompare(b.d));
  const cur = ws.length ? ws[ws.length - 1].kg : num(S.profile.weight);
  const first = ws.length ? ws[0].kg : cur;
  const c = calc();
  let h = '<div class="card"><div class="between"><h3>⚖️ Peso corporal</h3><button class="btn primary sm" data-act="log-weight">＋ Registrar</button></div><div class="grid3" style="margin:10px 0"><div class="stat"><b>' + (cur || '—') + '</b><span>kg actual</span></div><div class="stat"><b>' + (ws.length > 1 ? ((cur - first) > 0 ? '+' : '') + r1(cur - first) : '—') + '</b><span>kg cambio</span></div><div class="stat"><b>' + (S.goal.targetWeight || '—') + '</b><span>kg meta</span></div></div>' + lineChart(ws.map(w => ({ v: w.kg, l: fmtShort(w.d) })), { goal: num(S.goal.targetWeight) || undefined }) + (profileOk() ? '<details style="margin-top:10px"><summary>Ver desglose de calorías</summary><div style="margin-top:8px">' + targetsHtml() + '</div></details><button type="button" class="btn sm ghost" data-act="open-profile" style="margin-top:8px">Cambiar peso meta y ritmo</button>' : '') + '</div>';
  if (ws.length) h += '<div class="card list">' + ws.slice().reverse().slice(0, 10).map(w => '<div class="item"><div class="grow"><b>' + w.kg + ' kg</b><span>' + fmtDate(w.d) + ' ' + fmtShort(w.d) + '</span></div><button class="icon-btn" data-act="del-weight" data-d="' + w.d + '" style="width:32px;height:32px">🗑️</button></div>').join('') + '</div>';
  h += '<div class="grid2"><div class="card tight"><h3>🔥 Racha</h3><div style="font-size:26px;font-weight:900;margin-top:6px">' + streak() + ' días</div><div class="small muted">Días seguidos registrando algo</div></div><div class="card tight"><h3>📐 IMC</h3><div style="font-size:26px;font-weight:900;margin-top:6px">' + (profileOk() ? r1(c.bmi) : '—') + '</div><div class="small muted">' + (profileOk() ? bmiLabel(c.bmi, c.teen) : 'Completa tu perfil') + '</div></div></div>';
  h += weeklySummaryCard();
  h += '<div class="section-title"><h2>Herramientas</h2></div>' + toolsGrid();
  return h;
}
function cuerpoHtml() {
  const ms = S.measures.slice().sort((a, b) => a.d.localeCompare(b.d));
  const pts = ms.filter(m => num(m[MEASURE]) > 0).map(m => ({ v: num(m[MEASURE]), l: fmtShort(m.d) }));
  let h = '<div class="card"><div class="between"><h3>📏 Medidas corporales</h3><button class="btn primary sm" data-act="log-measure">＋ Registrar</button></div><div class="chips" style="margin-top:8px">' + MEASURES.map(([k, l]) => '<button class="chip ' + (MEASURE === k ? 'on' : '') + '" data-act="measure-sel" data-k="' + k + '">' + l + '</button>').join('') + '</div>' + lineChart(pts, { color: 'var(--blue)' }) + '</div>';
  const ds = weekDays();
  h += '<div class="card"><div class="between"><h3>😴 Sueño (horas)</h3><button class="btn sm" data-act="log-sleep">Registrar</button></div>' + barChart(ds.map(d => ({ v: num(S.sleep[d]), l: DAYS_ES[parseD(d).getDay()].slice(0, 2) })), { color: 'var(--purple)', goal: 8 }) + '<div class="small muted">Para tu edad se recomiendan entre 8 y 10 horas.</div></div>';
  h += '<div class="card"><div class="between"><h3>👟 Pasos</h3><button class="btn sm" data-act="log-steps">Registrar</button></div>' + barChart(ds.map(d => ({ v: num(S.steps[d]), l: DAYS_ES[parseD(d).getDay()].slice(0, 2) })), { color: 'var(--cyan)', goal: 8000 }) + '<button class="btn sm block" style="margin-top:8px" data-fi-steps>🍎 Sincronizar pasos con Apple Salud</button></div>';
  h += '<div class="card"><h3>💧 Agua</h3>' + barChart(ds.map(d => ({ v: num(S.water[d]), l: DAYS_ES[parseD(d).getDay()].slice(0, 2) })), { color: 'var(--blue)', goal: S.waterGoal }) + '</div>';
  return h;
}
function toolsGrid() {
  return '<div class="grid2">' + [['1rm', '🏋️', 'Calculadora 1RM'], ['discos', '⚫', 'Discos de la barra'], ['grasa', '📏', '% grasa estimado'], ['fc', '❤️', 'Zonas cardiacas'], ['perfil', '👤', 'Mi perfil y objetivo']].map(([k, e, l]) => '<button class="opt" style="margin:0" data-act="tool" data-k="' + k + '"><span class="e">' + e + '</span>' + l + '</button>').join('') + '</div>';
}

/* fotos */
async function renderPhotos() {
  const box = $('#photosBox'); if (!box) return;
  let photos = [];
  try { photos = await IDB.all(); } catch (e) { }
  PHOTOS = photos;
  let h = '<div class="row" style="margin-bottom:12px"><label class="btn primary block" style="position:relative;overflow:hidden">📷 Agregar foto<input type="file" accept="image/*" id="photoIn" hidden></label></div>';
  if (photos.length >= 2) {
    const a = photos[0], b = photos[photos.length - 1];
    h += '<div class="card"><h3>Antes / después</h3><div class="grid2" style="margin:8px 0"><select class="inp" id="cmpA">' + photos.map((p, i) => '<option value="' + p.id + '"' + (i === 0 ? ' selected' : '') + '>' + fmtShort(p.d) + (p.kg ? ' · ' + p.kg + ' kg' : '') + '</option>').join('') + '</select><select class="inp" id="cmpB">' + photos.map((p, i) => '<option value="' + p.id + '"' + (i === photos.length - 1 ? ' selected' : '') + '>' + fmtShort(p.d) + (p.kg ? ' · ' + p.kg + ' kg' : '') + '</option>').join('') + '</select></div><div class="compare" id="cmpBox"><div><img src="' + a.data + '"><div class="small muted">Antes · ' + fmtShort(a.d) + '</div></div><div><img src="' + b.data + '"><div class="small muted">Después · ' + fmtShort(b.d) + '</div></div></div></div>';
  }
  h += '<div class="photos">' + photos.slice().reverse().map(p => '<figure data-id="' + p.id + '"><img src="' + p.data + '" alt=""><figcaption>' + fmtShort(p.d) + (p.kg ? ' · ' + p.kg + ' kg' : '') + '</figcaption></figure>').join('') + '</div>';
  if (!photos.length) h += '<div class="card empty">Guarda fotos de progreso aquí. Se quedan solo en tu dispositivo.</div>';
  h += '<p class="small muted">Las fotos se guardan solo en este dispositivo (IndexedDB).</p>';
  box.innerHTML = h;
  $('#photoIn', box).onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const data = await resizeImage(f, 900, 0.75);
    const kg = prompt('Peso en ese día (opcional, kg):', S.profile.weight || '');
    await IDB.put({ id: uid(), d: dkey(), data, kg: kg ? num(kg) : null });
    toast('Foto guardada'); checkBadges(); renderPhotos();
  };
  const upd = () => { const A = photos.find(p => p.id === $('#cmpA', box).value), B = photos.find(p => p.id === $('#cmpB', box).value); if (A && B) $('#cmpBox', box).innerHTML = '<div><img src="' + A.data + '"><div class="small muted">' + fmtShort(A.d) + (A.kg ? ' · ' + A.kg + ' kg' : '') + '</div></div><div><img src="' + B.data + '"><div class="small muted">' + fmtShort(B.d) + (B.kg ? ' · ' + B.kg + ' kg' : '') + '</div></div>'; };
  if ($('#cmpA', box)) { $('#cmpA', box).onchange = upd; $('#cmpB', box).onchange = upd; }
  $$('.photos figure', box).forEach(f => f.onclick = async () => { if (await confirmBox('¿Eliminar esta foto?', 'Eliminar')) { await IDB.del(f.dataset.id); renderPhotos(); } });
}
let PHOTOS = [];

/* logros */
const BADGES = [
  ['first-food', '🍽️', 'Primer registro', s => Object.values(s.foods).some(a => a.length)],
  ['food-50', '🥗', '50 alimentos', s => Object.values(s.foods).reduce((a, x) => a + x.length, 0) >= 50],
  ['week-log', '📅', '7 días comiendo', s => Object.keys(s.foods).filter(k => s.foods[k].length).length >= 7],
  ['first-workout', '🏋️', 'Primer entreno', s => s.workouts.length >= 1],
  ['workouts-10', '💪', '10 entrenos', s => s.workouts.length >= 10],
  ['workouts-25', '🥇', '25 entrenos', s => s.workouts.length >= 25],
  ['box', '🥊', 'Sesión de box', s => s.workouts.some(w => /box/i.test(w.name) || (w.exercises || []).some(e => /costal|sombra|cuerda/i.test(e.name)))],
  ['streak-3', '🔥', 'Racha 3 días', () => streak() >= 3],
  ['streak-7', '🔥', 'Racha 7 días', () => streak() >= 7],
  ['streak-30', '🏆', 'Racha 30 días', () => streak() >= 30],
  ['water', '💧', 'Meta de agua', s => Object.values(s.water).some(v => v >= (s.waterGoal || 2000))],
  ['weight-5', '⚖️', '5 pesajes', s => s.weights.length >= 5],
  ['photo', '📸', 'Foto de progreso', () => PHOTOS.length >= 1],
  ['routine', '📝', 'Rutina propia', s => s.routines.length >= 1],
  ['measure', '📏', 'Medidas', s => s.measures.length >= 1],
  ['sleep', '😴', 'Registro de sueño', s => Object.keys(s.sleep).length >= 1],
];
function earnedBadges() { return BADGES.filter(b => { try { return b[3](S); } catch (e) { return false; } }).map(b => b[0]); }
function checkBadges() {
  const earned = earnedBadges();
  const fresh = earned.filter(id => !S.badgesSeen.includes(id));
  if (fresh.length) { S.badgesSeen = earned; save(); const b = BADGES.find(x => x[0] === fresh[0]); setTimeout(() => toast('🏅 ¡Logro desbloqueado! ' + b[2]), 600); }
}
function logrosHtml() {
  const earned = earnedBadges();
  let h = '<div class="card"><div class="between"><h3>🏅 Logros</h3><span class="small muted">' + earned.length + '/' + BADGES.length + '</span></div><div class="badges" style="margin-top:10px">' + BADGES.map(b => '<div class="bdg ' + (earned.includes(b[0]) ? 'on' : '') + '"><span class="e">' + b[1] + '</span>' + b[2] + '</div>').join('') + '</div></div>';
  h += '<div class="grid2"><div class="card tight"><h3>🔥 Racha actual</h3><div style="font-size:26px;font-weight:900">' + streak() + ' días</div></div><div class="card tight"><h3>🏋️ Entrenos totales</h3><div style="font-size:26px;font-weight:900">' + S.workouts.length + '</div></div></div>';
  h += weeklySummaryCard();
  return h;
}

/* calendario */
let CAL_MONTH = new Date(); CAL_MONTH.setDate(1);
function calendarHtml() {
  const y = CAL_MONTH.getFullYear(), m = CAL_MONTH.getMonth();
  const first = new Date(y, m, 1); const startDow = (first.getDay() + 6) % 7;
  const dim = new Date(y, m + 1, 0).getDate();
  let h = '<div class="card"><div class="between"><button class="icon-btn" data-act="cal-prev">‹</button><h3>' + ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'][m] + ' ' + y + '</h3><button class="icon-btn" data-act="cal-next">›</button></div><div class="cal" style="margin-top:10px">' + ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => '<div class="h">' + x + '</div>').join('');
  for (let i = 0; i < startDow; i++) h += '<div></div>';
  for (let d = 1; d <= dim; d++) {
    const k = y + '-' + pad(m + 1) + '-' + pad(d);
    const dots = (dayFoods(k).length ? '<i style="background:var(--acc)"></i>' : '') + (S.workouts.some(w => w.d === k) ? '<i style="background:var(--orange)"></i>' : '') + (S.weights.some(w => w.d === k) ? '<i style="background:var(--blue)"></i>' : '');
    h += '<button class="c ' + (k === dkey() ? 'today ' : '') + (k === SEL_DATE ? 'sel' : '') + '" data-act="cal-day" data-d="' + k + '">' + d + '<span class="dots">' + dots + '</span></button>';
  }
  h += '</div><div class="small muted" style="margin-top:8px"><span style="color:var(--acc)">●</span> comida · <span style="color:var(--orange)">●</span> entreno · <span style="color:var(--blue)">●</span> peso</div></div>';
  const d = SEL_DATE, t = dayTotals(d);
  h += '<div class="card"><h3>' + fmtDate(d) + ' ' + fmtShort(d) + '</h3><div class="grid3" style="margin:10px 0"><div class="stat"><b>' + r0(t.kcal) + '</b><span>kcal</span></div><div class="stat"><b>' + S.workouts.filter(w => w.d === d).length + '</b><span>entrenos</span></div><div class="stat"><b>' + (S.water[d] || 0) + '</b><span>ml agua</span></div></div><div class="list">' +
    dayFoods(d).map(x => '<div class="item"><div class="grow"><b>' + esc(x.name) + '</b><span>' + mealName(x.meal) + '</span></div><div class="kcal">' + r0(x.kcal) + '<small>kcal</small></div></div>').join('') +
    S.workouts.filter(w => w.d === d).map(w => '<div class="item" data-act="workout-detail" data-id="' + w.id + '"><div class="ico">🏋️</div><div class="grow"><b>' + esc(w.name) + '</b><span>' + w.minutes + ' min</span></div><div class="kcal">' + r0(w.kcal) + '<small>kcal</small></div></div>').join('') + '</div>' + (d <= dkey() ? '<button class="btn block" data-act="free-workout" data-d="' + d + '" style="margin-bottom:8px">📝 Registrar entreno libre</button>' : '') + '<button class="btn block" data-act="goto-day" data-d="' + d + '">Ver en Comida</button></div>';
  return h;
}
function openCalendar() { closeAllSheets(); P_TAB = 'calendario'; go('progreso'); }

/* ===================== perfil / ajustes / herramientas ===================== */
function inferredGoal(current = calc().w) {
  const g = S.goal, t = num(g.targetWeight);
  return t > 0 ? (t > current ? 'musculo' : t < current ? 'bajar' : 'mantener') : g.type;
}
function syncGoalDirection() {
  if (num(S.goal.targetWeight) > 0 && !goalWeightError(S.goal.targetWeight,num(S.profile.age,15),S.profile.sex,num(S.profile.height,170))) {
    const last = latestWeight();
    S.goal.type = inferredGoal(last ? num(last.kg) : num(S.profile.weight,63));
  }
}
function paceOptionsHtml(type, selected) {
  const list = type === 'musculo'
    ? [['suave','Ganar suave · +0.25 kg/sem (+275 kcal)'],['normal','Ganar normal · +0.5 kg/sem (+550 kcal)']]
    : PACES.map(([k,l,v]) => [k, (type === 'bajar' ? 'Bajar ' : '') + (type === 'bajar' ? l.toLowerCase() : l) + ' · ' + v + ' kg/sem']);
  if (type === 'musculo' && selected === 'rapido') selected = 'normal';
  return list.map(([k,l]) => '<option value="' + k + '"' + ((selected || 'normal') === k ? ' selected' : '') + '>' + l + '</option>').join('');
}
function paceSelect(id) {
  const g = S.goal || {}, type = inferredGoal(), prefix = id === 'opace' ? 'o' : '';
  const c = calc();
  return '<div id="' + prefix + 'autoPaceBox"' + (g.manual ? ' style="display:none"' : '') + '><label class="f" for="' + id + '">Ritmo semanal</label><select class="inp" id="' + id + '" data-direction="' + type + '"' + (type === 'mantener' ? ' disabled' : '') + '>' + paceOptionsHtml(type,g.pace) + '</select></div>' +
    '<label class="f" style="display:flex;align-items:center;gap:10px;margin-top:12px;cursor:pointer"><input type="checkbox" id="' + prefix + 'pmanual" style="width:20px;height:20px;accent-color:var(--acc)"' + (g.manual ? ' checked' : '') + '> Calorías manuales</label>' +
    '<div id="' + prefix + 'manualBox"' + (g.manual ? '' : ' style="display:none"') + '><input class="inp" id="' + prefix + 'pmanualKcal" aria-label="Calorías manuales por día" type="number" inputmode="numeric" step="1" min="' + c.minKcal + '" max="' + c.maxKcal + '" value="' + esc(g.manualKcal != null && g.manualKcal !== '' ? g.manualKcal : c.target) + '"><div class="small muted" id="' + prefix + 'manualRange" style="margin-top:4px">Entre ' + c.minKcal + ' y ' + c.maxKcal + ' kcal al día</div><div class="note warn" id="' + prefix + 'manualWarning" role="status" style="' + (c.manualWarning ? '' : 'display:none;') + 'margin-top:8px">' + esc(c.manualWarning) + '</div></div>';
}
function updatePaceOptions(root, id, type) {
  const el = $('#' + id, root); if (!el) return;
  if (el.dataset.direction !== type) {
    let selected = el.value || S.goal.pace || 'normal';
    el.innerHTML = paceOptionsHtml(type,selected);
    el.dataset.direction = type;
    if (type === 'musculo' && selected === 'rapido') selected = 'normal';
    el.value = selected;
  }
  el.disabled = type === 'mantener';
}
function readManualControls(root, prefix, direction) {
  const p = '#' + prefix;
  const paceEl = $(p + 'ppace',root) || (prefix === 'o' ? $('#opace',root) : null);
  const toggle = $(p + 'pmanual',root), input = $(p + 'pmanualKcal',root);
  const g = S.goal;
  if (paceEl && PACES.some(x => x[0] === paceEl.value)) g.pace = paceEl.value;
  if (toggle) {
    const was = !!g.manual;
    g.manual = !!toggle.checked;
    if (g.manual) {
      if (!was && input && (input.value === '' || !g.manualKcal)) input.value = String(calc().target);
      if (input && input.value !== '' && isFinite(Number(input.value))) g.manualKcal = Number(input.value);
      else if (!was) g.manualKcal = calc().target;
      if (!was && S.settings && S.settings.limits) S.settings.limits.kcal = null;
    }
  }
  syncGoalDirection();
  direction = inferredGoal();
  const c = calc();
  const autoBox = $(p + 'autoPaceBox',root), manualBox = $(p + 'manualBox',root);
  if (autoBox) autoBox.style.display = g.manual ? 'none' : '';
  if (manualBox) manualBox.style.display = g.manual ? '' : 'none';
  if (paceEl) updatePaceOptions(root,paceEl.id,direction);
  if (input) {
    input.min = c.minKcal; input.max = c.maxKcal;
    const range = $(p + 'manualRange',root), warning = $(p + 'manualWarning',root);
    if (range) range.textContent = 'Entre ' + c.minKcal + ' y ' + c.maxKcal + ' kcal al día';
    const msg = input.value === '' && g.manual ? 'Escribe tus calorías diarias. Se mantiene el cálculo anterior: ' + c.target + ' kcal.' : c.manualWarning;
    if (warning) { warning.textContent = msg; warning.style.display = msg ? '' : 'none'; }
  }
  const buttons = prefix === 'o' ? $$('[data-goal]',root) : $$('#' + prefix + 'pgoal button',root);
  buttons.forEach(b => b.classList.toggle('on',(b.dataset.goal || b.dataset.v) === g.type));
}
function profileForm(prefix = '') {
  const p = S.profile, g = S.goal, last = latestWeight();
  return '<label class="f">Nombre</label><input class="inp" id="' + prefix + 'pname" value="' + esc(p.name) + '" placeholder="Tu nombre">' +
    '<div class="grid2"><div><label class="f">Edad</label><input class="inp" id="' + prefix + 'page" type="number" inputmode="numeric" value="' + esc(p.age) + '"></div><div><label class="f">Sexo</label><select class="inp" id="' + prefix + 'psex"><option value="m"' + (p.sex !== 'f' ? ' selected' : '') + '>Hombre</option><option value="f"' + (p.sex === 'f' ? ' selected' : '') + '>Mujer</option></select></div>' +
    '<div><label class="f">Peso (kg)</label><input class="inp" id="' + prefix + 'pweight" type="number" inputmode="decimal" step="0.1" value="' + esc(last ? last.kg : p.weight) + '"></div><div><label class="f">Estatura (cm)</label><input class="inp" id="' + prefix + 'pheight" type="number" inputmode="decimal" value="' + esc(p.height) + '"></div></div>' +
    '<label class="f">Nivel de actividad</label><select class="inp" id="' + prefix + 'pact">' + ACTS.map(a => '<option value="' + a[0] + '"' + (num(p.activity) === a[0] ? ' selected' : '') + '>' + a[1] + ' · ' + a[2] + '</option>').join('') + '</select>' +
    '<label class="f">Objetivo</label><div class="seg" id="' + prefix + 'pgoal">' + [['bajar', 'Bajar de peso'], ['musculo', 'Ganar músculo'], ['mantener', 'Mantener']].map(([k, l]) => '<button type="button" data-v="' + k + '" class="' + (g.type === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
    '<label class="f" for="' + prefix + 'ptarget">Peso meta (kg, opcional)</label><input class="inp" id="' + prefix + 'ptarget" type="number" inputmode="decimal" step="0.1" value="' + esc(g.targetWeight) + '">' +
    '<div class="note warn" id="' + prefix + 'ptargetError" role="alert" style="display:none;margin-top:8px"></div>' + paceSelect(prefix + 'ppace');
}
function readProfileForm(root, prefix = '', changedId = '') {
  const v = (id) => $('#' + prefix + id, root)?.value;
  const p = S.profile;
  const age = num(v('page')), h = num(v('pheight')), sex = v('psex'), w = num(v('pweight'));
  const raw = v('ptarget') || '';
  const err = goalWeightError(raw, age || num(p.age, 15), sex || p.sex, h || num(p.height, 170));
  const box = $('#' + prefix + 'ptargetError', root);
  if (box) { box.textContent = err; box.style.display = err ? '' : 'none'; }
  if (err) return false;
  if (!(age >= 10 && age <= 100) || !(w >= 25 && w <= 300) || !(h >= 100 && h <= 230)) {
    if (box) { box.textContent = 'Revisa edad (10–100), peso (25–300 kg) y estatura (100–230 cm).'; box.style.display = ''; }
    return false;
  }
  const last = latestWeight(), current = last ? num(last.kg) : num(p.weight);
  p.name = (v('pname') || '').trim(); p.age = age; p.sex = sex; p.weight = w; p.height = h; p.activity = num(v('pact'), 1.55);
  const on = $('#' + prefix + 'pgoal button.on', root); if (on) S.goal.type = on.dataset.v;
  S.goal.targetWeight = raw ? num(raw) : '';
  if (w !== current) setTodayWeight(w);
  readManualControls(root,prefix,S.goal.type);
  save();
  return true;
}
function alignGoalButton(type, input) {
  if (type === 'mantener' && input) {
    const last = latestWeight();
    if (num(input.value) > 0) input.value = String(last ? last.kg : S.profile.weight);
  }
}
function bindGoalSeg(root, prefix = '') {
  $$('#' + prefix + 'pgoal button', root).forEach(b => b.onclick = () => {
    alignGoalButton(b.dataset.v, $('#' + prefix + 'ptarget',root));
    $$('#' + prefix + 'pgoal button', root).forEach(x => x.classList.toggle('on', x === b));
    updatePaceOptions(root, prefix + 'ppace', b.dataset.v);
  });
}
function calorieDate(k) { return parseD(k).toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric'}); }
function calorieDelta(c) {
  const actual = c.target - c.tdee;
  let d = Math.round(actual);
  if (!c.manual && c.mode !== 'mantener' && Math.abs(Math.abs(actual) - c.requested) <= 10) d = (actual < 0 ? -1 : 1) * Math.round(c.requested);
  if (c.mode === 'mantener' && Math.abs(actual) <= 5) d = 0;
  return (d < 0 ? '−' : d > 0 ? '+' : '') + Math.abs(d) + ' kcal/día';
}
function goalDateText(c) {
  if (c.eta) return calorieDate(c.eta) + ' (~' + (c.etaDays < 14 ? (c.etaDays === 1 ? '1 día' : c.etaDays + ' días') : r1(c.etaDays / 7) + ' semanas') + ')';
  if (c.mode === 'mantener' && (c.reached || !c.goalWeight) && !c.blocked) return calorieDate(c.forecastDate) + ' · mantienes ~' + r1(c.w) + ' kg';
  return calorieDate(c.forecastDate) + ' · ~' + r1(c.forecastWeight) + ' kg en 4 semanas';
}
function targetsHtml() {
  const c = calc();
  if (!profileOk()) return '<div class="note">Completa tu perfil para ver tus cálculos.</div>';
  const line = (label, value, id) => '<div class="between" style="gap:12px;padding:6px 0"><span>' + label + '</span><b data-cal="' + id + '" style="text-align:right">' + value + '</b></div>';
  const adjustment = Math.abs(Math.round(r0(c.tdee) - c.target));
  const lim = typeof limValues === 'function' ? limValues() : null;
  return '<div class="small calorie-breakdown">' +
    line('Peso actual', r1(c.w) + ' kg · IMC ' + r1(c.bmi), 'calWeight') +
    line('Metabolismo basal (TMB)', r0(c.bmr) + ' kcal', 'calBmr') +
    line('Con tu nivel de actividad', r0(c.baseTdee) + ' kcal', 'calBase') +
    (c.trainingDaily > 0 ? line('Entrenamiento adicional', '+' + r0(c.trainingExtra) + ' kcal', 'calTraining') : '') +
    line('Gasto total (TDEE)', r0(c.tdee) + ' kcal', 'calTdee') +
    line(c.manual ? 'Manual vs mantenimiento' : 'Diferencia vs mantenimiento', calorieDelta(c), 'calDeficit') +
    (c.mode !== 'mantener' ? '<div class="muted" style="padding-bottom:5px">Ritmo estimado: ' + Math.round(c.effectivePace * 100) / 100 + ' kg/sem. ' + (!c.manual && c.mode === 'bajar' && Math.abs(adjustment - c.requested) > 10 ? 'Déficit solicitado: ' + r0(c.requested) + ' kcal; se redujo por seguridad. ' : '') + '</div>' : '') +
    (c.trainingDaily > 0 ? '<div class="muted" style="padding-bottom:5px">Tu nivel de actividad ya incluye parte del ejercicio; solo sumamos el entrenamiento adicional.</div>' : '') +
    line('Fecha estimada', esc(goalDateText(c)), 'calEta') + '</div>' +
    '<div class="card tight" style="margin-top:10px;background:var(--acc-soft)"><div class="between"><b>Objetivo diario</b><b data-cal="calTarget" style="font-size:20px">' + c.target + ' kcal</b></div><div class="grid3" style="margin-top:8px"><div class="stat"><b>' + c.prot + ' g</b><span>Proteína</span></div><div class="stat"><b>' + c.carbs + ' g</b><span>Carbs</span></div><div class="stat"><b>' + c.fat + ' g</b><span>Grasa</span></div></div></div>' +
    (lim && Math.round(lim.kcal) !== c.target ? '<div class="note" style="margin-top:8px">Tienes un límite personalizado de ' + r0(lim.kcal) + ' kcal. En Ajustes puedes volver a los valores recomendados.</div>' : '') +
    (c.manualWarning ? '<div class="note warn" style="margin-top:8px">' + esc(c.manualWarning) + '</div>' : '') + (c.note ? '<div class="note warn" style="margin-top:8px">' + esc(c.note) + '</div>' : '') +
    '<p class="small muted" style="margin-top:8px">' + esc(bmiLabel(c.bmi, c.teen)) + ' Peso mínimo permitido para tu estatura: ' + r1(c.minWeight) + ' kg.</p>' +
    (c.teen ? '<div class="note warn">Como tienes menos de 18 años y sigues creciendo, consulta a un nutriólogo o a tu médico antes de reducir calorías. El ritmo máximo es de 0.5 kg por semana y respetamos un mínimo seguro.</div>' : '');
}
function refreshCalorieViews() {
  if (!S.onboarded) return;
  const root = view(), y = window.scrollY;
  const opened = $$('details', root).map(d => d.open);
  const scroll = root.scrollTop;
  render();
  $$('details', view()).forEach((d, i) => { if (opened[i]) d.open = true; });
  view().scrollTop = scroll;
  if (window.scrollY !== y) window.scrollTo(0, y);
}
function applyLiveProfile(root) {
  const field = id => $('#' + id, root);
  const val = id => field(id)?.value ?? '';
  const p = S.profile, errors = [];
  const candidate = { ...p, name: val('pname').trim(), sex: val('psex') === 'f' ? 'f' : 'm' };
  for (const [id,key,min,max,label] of [['page','age',10,100,'Edad'],['pheight','height',100,230,'Estatura'],['pweight','weight',25,300,'Peso']]) {
    const raw = val(id), n = Number(raw);
    if (raw !== '' && isFinite(n) && n >= min && n <= max) candidate[key] = n;
    else errors.push(label + ': escribe un valor entre ' + min + ' y ' + max + '.');
  }
  const targetEl = field('ptarget'), rawTarget = targetEl ? targetEl.value : '';
  const err = targetEl?.validity?.badInput ? 'Escribe un peso meta válido.' : goalWeightError(rawTarget,num(candidate.age,15),candidate.sex,num(candidate.height,170));
  let nextTarget = err ? S.goal.targetWeight : (rawTarget === '' ? '' : Number(rawTarget));
  if (err) {
    errors.unshift(err);
    const oldErr = goalWeightError(nextTarget,num(candidate.age,15),candidate.sex,num(candidate.height,170));
    if (oldErr) {
      candidate.age = p.age; candidate.height = p.height; candidate.sex = p.sex;
    }
  }
  const last = latestWeight(), current = last ? num(last.kg) : num(p.weight);
  Object.assign(p,{name:candidate.name,age:candidate.age,height:candidate.height,sex:candidate.sex});
  if (num(candidate.weight) !== current && num(candidate.weight) >= 25) setTodayWeight(num(candidate.weight));
  const act = Number(val('pact'));
  if (ACTS.some(a => a[0] === act)) p.activity = act;
  const on = $('#pgoal button.on',root); if (on) S.goal.type = on.dataset.v;
  S.goal.targetWeight = nextTarget;
  readManualControls(root,'',S.goal.type);
  const box = $('#ptargetError',root);
  if (box) { box.textContent = errors.join(' '); box.style.display = errors.length ? '' : 'none'; }
  save();
  $('#ptargets',root).innerHTML = targetsHtml();
  refreshCalorieViews();
}
function openProfile() {
  const sh = openSheet('Mi perfil y objetivo', profileForm() + '<div id="ptargets" style="margin-top:14px">' + targetsHtml() + '</div>', { footer: '<button class="btn primary block" id="psave">Guardar</button>' });
  bindGoalSeg(sh.el);
  const recalc = () => applyLiveProfile(sh.el);
  sh.el.addEventListener('input', e => { if (e.target.matches('input,select')) recalc(); });
  sh.el.addEventListener('change', e => { if (e.target.matches('input,select')) recalc(); });
  $$('#pgoal button', sh.el).forEach(b => b.addEventListener('click', recalc));
  $('#psave', sh.el).onclick = () => {
    if (!readProfileForm(sh.el)) { const b = $('#ptargetError', sh.el); if (b) b.scrollIntoView({ block: 'center' }); return; }
    closeAllSheets(); render(); toast('Perfil guardado');
  };
}
function openSettings() {
  const st = S.settings, rm = st.reminders;
  const sh = openSheet('Ajustes', '<div class="card tight" id="fitiaVersionBox" style="margin-bottom:14px"><div class="between"><b>FitIA</b><span id="fitiaVersion">Versión ' + esc(APP_VERSION) + '</span></div><button type="button" class="btn block" id="fitiaUpdate" style="margin-top:10px">↻ Buscar actualización</button><p class="small muted" style="margin:6px 0 0">Actualizar no borra tus rutinas ni tus datos.</p></div><div class="between"><div><b>Tema</b></div><div class="seg" id="themeSeg" style="width:180px"><button data-v="dark" class="' + (st.theme !== 'light' ? 'on' : '') + '">🌙 Oscuro</button><button data-v="light" class="' + (st.theme === 'light' ? 'on' : '') + '">☀️ Claro</button></div></div>' +
    '<div class="between" style="margin-top:12px"><b>🔊 Sonidos del timer</b><button class="switch ' + (st.sound ? 'on' : '') + '" id="swSound"></button></div>' +
    '<div class="between" style="margin-top:12px"><b>🗣️ Voz (combos y avisos)</b><button class="switch ' + (st.voice ? 'on' : '') + '" id="swVoice"></button></div>' +
    '<div class="between" style="margin:6px 0 8px"><span class="small muted">Volumen coach de voz</span><div class="row" style="gap:6px"><input id="voiceVol" type="range" min="0.1" max="1" step="0.1" value="' + (typeof S.settings.voiceVolume === 'number' ? S.settings.voiceVolume : 0.9) + '" style="width:110px"><button class="btn sm ghost" id="voiceTest">🔊 Probar</button></div></div>' +
    '<div class="between" style="margin-top:10px"><b>🔠 Texto grande (accesibilidad)</b><button class="switch ' + (S.settings.largeText ? 'on' : '') + '" id="swLargeText"></button></div>' +
    '<div class="between" style="margin-top:10px"><b>🌐 Idioma / Language</b><div class="seg" id="langSeg" style="width:160px"><button data-lv="es" class="' + (S.settings.lang !== 'en' ? 'on' : '') + '">ES</button><button data-lv="en" class="' + (S.settings.lang === 'en' ? 'on' : '') + '">EN</button></div></div>' +
    '<hr class="sep"><h3>👤 Perfil</h3><button class="btn block" data-act="open-profile" style="margin-top:8px">Editar perfil y objetivo</button><button class="btn block" data-act="open-vacation" style="margin-top:8px">🌴 Modo vacaciones / pausa</button><button class="btn block" data-act="open-push" style="margin-top:8px">🔔 Notificaciones Push (app cerrada)</button>' +
    limSettingsHtml() +
    '<hr class="sep"><h3>✨ Inteligencia artificial (OpenAI)</h3><p class="small muted">Pega tu clave de OpenAI (sk-…). Se crea en platform.openai.com/api-keys y necesita saldo en tu cuenta.</p>' +
    '<div id="aiOpenAIBox"><input class="inp" id="apikey" type="password" placeholder="sk-…" value="' + esc(getOpenAIKey()) + '" autocomplete="off" style="margin-top:8px"><div class="row" style="margin-top:8px"><button class="btn primary" id="keySave">Guardar clave</button><button class="btn" id="keyTest">Probar</button><button class="btn danger" id="keyDel">Quitar</button></div></div>' +
    '<p class="small muted">Las claves se guardan solo en este dispositivo (localStorage) y se envían únicamente a OpenAI. Sin clave, todo lo demás funciona igual.</p><div id="keyOut"></div>' +
    '<hr class="sep"><h3>🏷️ Clave de USDA FoodData Central (opcional)</h3><input class="inp" id="fdckey" type="password" placeholder="Clave gratuita de USDA" value="' + esc(getFdcKey()) + '" autocomplete="off" style="margin-top:8px"><div class="row" style="margin-top:8px"><button class="btn primary" id="fdcSave">Guardar clave</button><button class="btn danger" id="fdcDel">Quitar</button></div><p class="small muted">Sin clave propia se usa la clave de demostración. Puedes pedir una gratis en <a href="https://fdc.nal.usda.gov/api-key-signup/" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline">USDA FoodData Central</a>. Se guarda solo en este dispositivo.</p>' +
    '<hr class="sep"><h3>🔔 Recordatorios</h3><button class="btn sm block" type="button" data-fm="reminders" style="margin-bottom:8px">Personalizar todos los recordatorios</button><div class="between" style="margin-top:8px"><span>Activar recordatorios</span><button class="switch ' + (rm.on ? 'on' : '') + '" id="swRem"></button></div>' +
    '<div class="grid3"><div><label class="f">Desayuno</label><input class="inp" type="time" data-rem="0" value="' + rm.comida[0] + '"></div><div><label class="f">Comida</label><input class="inp" type="time" data-rem="1" value="' + rm.comida[1] + '"></div><div><label class="f">Cena</label><input class="inp" type="time" data-rem="2" value="' + rm.comida[2] + '"></div></div>' +
    '<div class="between" style="margin-top:10px"><span>💧 Recordar agua cada</span><select class="inp" id="remAgua" style="width:auto"><option value="1">1 h</option><option value="2">2 h</option><option value="3">3 h</option></select></div>' +
    '<div class="between" style="margin-top:10px"><span>🏋️ Recordar entrenar</span><input class="inp" type="time" id="remTrain" value="' + rm.entrenar + '" style="width:auto"></div>' +
    '<p class="small muted">Los recordatorios se muestran mientras FitIA está abierta (o instalada y en segundo plano, según el teléfono). En iPhone requieren instalar la app en la pantalla de inicio y iOS 16.4 o superior.</p>' +
    '<hr class="sep"><h3>📲 Instalar FitIA</h3><p class="small muted">iPhone: abre en Safari → Compartir → "Agregar a inicio". Android: Chrome → menú ⋮ → "Instalar app" o "Agregar a pantalla principal". Después funciona sin internet.</p>' +
    '<hr class="sep"><h3 style="margin-bottom:8px">💾 Datos y respaldos</h3>' + backupSettingsHtml() + cloudSettingsHtml() + '<button class="btn danger block" id="delAll" style="margin-top:10px">🗑️ Borrar datos</button>' +
    'FitIA v' + APP_VERSION + ' · Tus datos se guardan solo en tu dispositivo.</p><p class="small muted"><button type="button" class="link" data-fv-credits>Créditos de videos</button> · Base de alimentos: <a href="https://fdc.nal.usda.gov/" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline">USDA FoodData Central</a> (dominio público) y productos de <a href="https://mx.openfoodfacts.org/" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline">Open Food Facts</a> y sus colaboradores, bajo la licencia <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline">Open Database License (ODbL 1.0)</a>. La base derivada de productos de Open Food Facts se comparte bajo la misma licencia. Las calorías de actividades se estiman con valores MET.</p><div id="restaurantCredits"></div>');
  limBindSettings(sh);
  loadFoodDB().then(() => { const box = $('#restaurantCredits', sh.el); if (box) box.innerHTML = restaurantCredits(); });
  $('#remAgua', sh.el).value = String(rm.aguaCada || 2);
  $$('#themeSeg button', sh.el).forEach(b => b.onclick = () => { st.theme = b.dataset.v; save(); applyTheme(); $$('#themeSeg button', sh.el).forEach(x => x.classList.toggle('on', x === b)); });
  $('#swSound', sh.el).onclick = (e) => { st.sound = !st.sound; save(); e.currentTarget.classList.toggle('on', st.sound); };
  $('#swVoice', sh.el).onclick = (e) => { st.voice = !st.voice; save(); e.currentTarget.classList.toggle('on', st.voice); };
  if ($('#voiceVol', sh.el)) $('#voiceVol', sh.el).oninput = (e) => { S.settings.voiceVolume = clamp(num(e.target.value, 0.9), 0.1, 1); save(); };
  if ($('#voiceTest', sh.el)) $('#voiceTest', sh.el).onclick = () => { if (!S.settings.voice) { S.settings.voice = true; save(); $('#swVoice', sh.el)?.classList.add('on'); } speak('Coach de voz activado. ¡Vamos con todo!'); };
  if ($('#swLargeText', sh.el)) $('#swLargeText', sh.el).onclick = (e) => { S.settings.largeText = !S.settings.largeText; save(); e.currentTarget.classList.toggle('on', S.settings.largeText); if (typeof applyAccessibility === 'function') applyAccessibility(); };
  $$('#langSeg button', sh.el).forEach(b => b.onclick = () => { S.settings.lang = b.dataset.lv; save(); $$('#langSeg button', sh.el).forEach(x => x.classList.toggle('on', x === b)); render(); });
  cloudBindSettings(sh);
  const testKey = async (btnId) => {
    $('#keyOut', sh.el).innerHTML = '<div class="small muted">Probando…</div>';
    try { await aiChat([{ role: 'user', content: 'Responde solo: ok' }]); $('#keyOut', sh.el).innerHTML = '<div class="note" style="color:var(--acc)">✅ La clave de ' + providerName() + ' funciona</div>'; }
    catch (e) { $('#keyOut', sh.el).innerHTML = '<div class="note warn">' + esc(aiErrorMsg(e)) + '</div>'; }
  };
  $('#keySave', sh.el).onclick = () => { const k = $('#apikey', sh.el).value.trim(); localStorage.setItem(LS_APIKEY, k); toast(k ? 'Clave guardada' : 'Clave vacía'); };
  $('#keyDel', sh.el).onclick = () => { localStorage.removeItem(LS_APIKEY); $('#apikey', sh.el).value = ''; toast('Clave eliminada'); };
  $('#keyTest', sh.el).onclick = () => { localStorage.setItem(LS_APIKEY, $('#apikey', sh.el).value.trim()); localStorage.setItem(LS_AI_PROVIDER, 'openai'); testKey(); };
  $('#swRem', sh.el).onclick = async (e) => {
    if (!rm.on) {
      if (!('Notification' in window)) { toast('Este navegador no permite notificaciones'); return; }
      const p = await Notification.requestPermission();
      if (p !== 'granted') { toast('Permiso de notificaciones denegado'); return; }
    }
    rm.on = !rm.on; save(); e.currentTarget.classList.toggle('on', rm.on);
    if (rm.on) notify('FitIA', 'Recordatorios activados 💪');
  };
  $$('[data-rem]', sh.el).forEach(i => i.onchange = () => { rm.comida[+i.dataset.rem] = i.value; save(); });
  $('#remAgua', sh.el).onchange = (e) => { rm.aguaCada = num(e.target.value, 2); save(); };
  $('#remTrain', sh.el).onchange = (e) => { rm.entrenar = e.target.value; save(); };
  $('#delAll', sh.el).onclick = async () => { if (await confirmBox('¿Borrar todos tus datos de FitIA? Esto no se puede deshacer. Exporta antes si quieres guardarlos.', 'Borrar todo')) { localStorage.removeItem(LS_KEY); localStorage.removeItem(LS_APIKEY); localStorage.removeItem(LS_GEMINI_KEY); try { const cc = cloudCfg(); cloudSaveCfg({ on: false, photos: cc.photos === true }); } catch (e) { } localStorage.removeItem(LS_FDC); clearTimeout(mirrorTimer); mirrorTimer = null; await flushMirror().catch(() => {}); try { await LOCAL_MIRROR.run('readwrite', null); } catch (e) { } try { await IDB.clear(); } catch (e) { } if (window.FitIARecoverTrain) { TRAIN = null; FitIARecoverTrain.reset(); } S = DEFAULTS(); await LOCAL_MIRROR.run('readwrite', null).catch(() => {}); closeAllSheets(); render(); toast('Datos borrados'); } };
  $('#fitiaUpdate', sh.el).onclick = (ev) => fitiaForceUpdate(ev.currentTarget);
}

function downloadBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function openTools() {
  openSheet('🧰 Herramientas', toolsGrid() + '<div class="section-title"><h2>Más</h2></div><div class="grid2"><button class="opt" style="margin:0" data-act="open-timer"><span class="e">⏱️</span>Temporizador</button><button class="opt" style="margin:0" data-act="open-combos"><span class="e">🥊</span>Combos de box</button><button class="opt" style="margin:0" data-act="open-calendar"><span class="e">📅</span>Calendario</button><button class="opt" style="margin:0" data-act="share-day"><span class="e">📤</span>Compartir mi día</button><button class="opt" style="margin:0" data-act="open-gps"><span class="e">📍</span>GPS ruta</button><button class="opt" style="margin:0" data-act="open-hiit"><span class="e">⚡</span>HIIT / Tabata</button><button class="opt" style="margin:0" data-act="open-punch"><span class="e">🥊</span>Contador golpes</button><button class="opt" style="margin:0" data-act="open-box-guide"><span class="e">📖</span>Guía de box</button><button class="opt" style="margin:0" data-act="open-box-plan"><span class="e">🗓️</span>Plan box 4 sem</button><button class="opt" style="margin:0" data-act="open-mobility"><span class="e">🧘</span>Movilidad 5 min</button><button class="opt" style="margin:0" data-act="open-metronome"><span class="e">🎵</span>Metrónomo BPM</button><button class="opt" style="margin:0" data-act="open-recipes"><span class="e">🥑</span>Recetas fit</button><button class="opt" style="margin:0" data-act="open-shopping"><span class="e">🛒</span>Lista súper</button><button class="opt" style="margin:0" data-act="open-weekly-balance"><span class="e">📊</span>Balance semanal</button><button class="opt" style="margin:0" data-act="share-story"><span class="e">✨</span>Historia IG</button><button class="opt" style="margin:0" data-act="open-challenges30"><span class="e">🎯</span>Retos</button><button class="opt" style="margin:0" data-act="open-mood"><span class="e">🧠</span>Diario ánimo</button><button class="opt" style="margin:0" data-act="open-vacation"><span class="e">🌴</span>Modo pausa</button><button class="opt" style="margin:0" data-act="open-friends"><span class="e">🤝</span>Retos amigos</button><button class="opt" style="margin:0" data-act="open-push"><span class="e">🔔</span>Push real</button></div>');
}
function toolSheet(k) {
  if (k === 'perfil') { openProfile(); return; }
  const p = S.profile;
  if (k === '1rm') {
    const sh = openSheet('🏋️ Calculadora 1RM', '<p class="small muted">Estima tu repetición máxima a partir de un peso y las repeticiones que hiciste (fórmula de Epley).</p><div class="grid2"><div><label class="f">Peso (kg)</label><input class="inp" id="tkg" type="number" inputmode="decimal" value="40"></div><div><label class="f">Repeticiones</label><input class="inp" id="treps" type="number" inputmode="numeric" value="8"></div></div><div id="t1out" style="margin-top:12px"></div><p class="note" style="margin-top:10px">Es una estimación. No intentes un máximo real sin supervisión.</p>');
    const calc1 = () => { const kg = num($('#tkg', sh.el).value), r = num($('#treps', sh.el).value); const one = kg * (1 + r / 30); $('#t1out', sh.el).innerHTML = '<div class="card" style="text-align:center"><div class="small muted">1RM estimado</div><div style="font-size:36px;font-weight:900">' + r1(one) + ' kg</div></div><table class="tbl"><tr><th>%</th><th>Peso</th><th>Reps aprox.</th></tr>' + [[95, 2], [90, 4], [85, 6], [80, 8], [75, 10], [70, 12], [65, 15]].map(([pc, rp]) => '<tr><td>' + pc + '%</td><td>' + r1(one * pc / 100) + ' kg</td><td>' + rp + '</td></tr>').join('') + '</table>'; };
    $('#tkg', sh.el).oninput = calc1; $('#treps', sh.el).oninput = calc1; calc1();
  }
  if (k === 'discos') {
    const sh = openSheet('⚫ Discos de la barra', '<div class="grid2"><div><label class="f">Peso objetivo (kg)</label><input class="inp" id="dtarget" type="number" value="60"></div><div><label class="f">Barra (kg)</label><select class="inp" id="dbar"><option>20</option><option>15</option><option>10</option><option value="0">Sin barra</option></select></div></div><div id="dout" style="margin-top:12px"></div>');
    const calcD = () => {
      const target = num($('#dtarget', sh.el).value), bar = num($('#dbar', sh.el).value);
      let side = (target - bar) / 2; const plates = [25, 20, 15, 10, 5, 2.5, 1.25]; const res = [];
      if (side < 0) { $('#dout', sh.el).innerHTML = '<div class="note warn">El objetivo es menor que la barra.</div>'; return; }
      plates.forEach(pl => { const n = Math.floor((side + 1e-9) / pl); if (n) { res.push([pl, n]); side -= n * pl; } });
      const colors = { 25: '#e53935', 20: '#1e88e5', 15: '#fdd835', 10: '#43a047', 5: '#f5f5f5', 2.5: '#333', 1.25: '#9e9e9e' };
      $('#dout', sh.el).innerHTML = '<div class="card"><b>Por lado:</b><div style="display:flex;align-items:center;gap:3px;margin:12px 0;min-height:90px"><div style="width:40px;height:10px;background:#888;border-radius:3px"></div>' + res.flatMap(([pl, n]) => Array.from({ length: n }, () => '<div title="' + pl + '" style="width:' + (10 + pl * 0.6) + 'px;height:' + (30 + pl * 2.2) + 'px;background:' + colors[pl] + ';border-radius:3px;border:1px solid rgba(0,0,0,.3)"></div>')).join('') + '<div style="width:14px;height:14px;background:#aaa"></div></div><div class="list">' + (res.length ? res.map(([pl, n]) => '<div class="item"><div class="grow"><b>' + pl + ' kg</b></div><div class="kcal">× ' + n + '</div></div>').join('') : '<div class="empty">Solo la barra</div>') + '</div>' + (side > 0.01 ? '<div class="note warn">Faltan ' + r1(side * 2) + ' kg que no se pueden armar con discos estándar.</div>' : '') + '</div>';
    };
    $('#dtarget', sh.el).oninput = calcD; $('#dbar', sh.el).onchange = calcD; calcD();
  }
  if (k === 'grasa') {
    const last = S.measures[S.measures.length - 1] || {};
    const sh = openSheet('📏 % de grasa estimado', '<p class="small muted">Método de la Marina de EE. UU. (circunferencias). Es aproximado.</p><div class="grid2"><div><label class="f">Estatura (cm)</label><input class="inp" id="gh" type="number" value="' + esc(p.height) + '"></div><div><label class="f">Cuello (cm)</label><input class="inp" id="gn" type="number" value="' + esc(last.cuello || '') + '"></div><div><label class="f">Cintura (cm)</label><input class="inp" id="gw" type="number" value="' + esc(last.cintura || '') + '"></div><div id="ghipbox"><label class="f">Cadera (cm, mujeres)</label><input class="inp" id="ghip" type="number" value="' + esc(last.cadera || '') + '"></div></div><div id="gout" style="margin-top:12px"></div>');
    const cg = () => {
      const h = num($('#gh', sh.el).value), n = num($('#gn', sh.el).value), w = num($('#gw', sh.el).value), hip = num($('#ghip', sh.el).value);
      let bf = null;
      try {
        if (p.sex === 'f') { if (h && n && w && hip && w + hip - n > 0) bf = 495 / (1.29579 - 0.35004 * Math.log10(w + hip - n) + 0.22100 * Math.log10(h)) - 450; }
        else if (h && n && w && w - n > 0) bf = 495 / (1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h)) - 450;
      } catch (e) { }
      $('#gout', sh.el).innerHTML = bf && bf > 0 ? '<div class="card" style="text-align:center"><div class="small muted">Grasa corporal estimada</div><div style="font-size:36px;font-weight:900">' + r1(bf) + '%</div></div>' + (num(p.age) < 18 ? '<div class="note warn">En adolescentes esta fórmula es menos precisa. Tómalo solo como referencia y consulta a un profesional si tienes dudas.</div>' : '') : '<div class="empty">Completa las medidas</div>';
    };
    $$('input', sh.el).forEach(i => i.oninput = cg); cg();
  }
  if (k === 'fc') {
    const sh = openSheet('❤️ Zonas de frecuencia cardiaca', '<label class="f">Edad</label><input class="inp" id="hage" type="number" value="' + esc(p.age || 15) + '"><div id="hout" style="margin-top:12px"></div>');
    const ch = () => { const a = num($('#hage', sh.el).value, 15); const max = Math.round(208 - 0.7 * a); const z = [['Z1 Muy suave', .5, .6, 'var(--blue)'], ['Z2 Suave (quema grasa)', .6, .7, 'var(--cyan)'], ['Z3 Moderada', .7, .8, 'var(--acc)'], ['Z4 Intensa', .8, .9, 'var(--orange)'], ['Z5 Máxima', .9, 1, 'var(--red)']]; $('#hout', sh.el).innerHTML = '<div class="card" style="text-align:center"><div class="small muted">FC máxima estimada</div><div style="font-size:34px;font-weight:900">' + max + ' <span style="font-size:14px">lpm</span></div></div><div class="list">' + z.map(([n, a1, b1, c]) => '<div class="item"><div class="ico" style="background:' + c + ';width:14px;height:14px;border-radius:50%"></div><div class="grow"><b>' + n + '</b></div><div class="kcal">' + Math.round(max * a1) + '–' + Math.round(max * b1) + '</div></div>').join('') + '</div>'; };
    $('#hage', sh.el).oninput = ch; ch();
  }
}

/* ===================== compartir tarjeta ===================== */
async function shareCard(kind, w) {
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350; const x = cv.getContext('2d');
  x.fillStyle = '#0B0F0C'; x.fillRect(0, 0, 1080, 1350);
  const g = x.createRadialGradient(900, 150, 20, 900, 150, 600); g.addColorStop(0, 'rgba(198,255,61,.25)'); g.addColorStop(1, 'rgba(198,255,61,0)'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
  x.fillStyle = '#C6FF3D'; x.font = 'bold 64px sans-serif'; x.fillText('FitIA', 80, 130);
  x.fillStyle = '#93A197'; x.font = '36px sans-serif';
  const box = (bx, by, bw, bh) => { x.fillStyle = '#151C17'; roundRect(x, bx, by, bw, bh, 36); x.fill(); };
  const stat = (bx, by, bw, val, lab) => { box(bx, by, bw, 220); x.fillStyle = '#F2F6F0'; x.font = 'bold 72px sans-serif'; x.fillText(String(val), bx + 36, by + 120); x.fillStyle = '#93A197'; x.font = '32px sans-serif'; x.fillText(lab, bx + 36, by + 175); };
  if (kind === 'workout' && w) {
    x.fillStyle = '#F2F6F0'; x.font = 'bold 76px sans-serif'; wrapText(x, w.name, 80, 260, 920, 86);
    x.fillStyle = '#93A197'; x.font = '36px sans-serif'; x.fillText(fmtDate(w.d) + ' · ' + fmtShort(w.d), 80, 340);
    stat(80, 400, 290, w.minutes, 'minutos'); stat(395, 400, 290, r0(w.kcal), 'kcal aprox.'); stat(710, 400, 290, w.exercises.length, 'ejercicios');
    let y = 720; x.font = '40px sans-serif';
    w.exercises.slice(0, 9).forEach(e => { x.fillStyle = '#C6FF3D'; x.fillText('✓', 80, y); x.fillStyle = '#F2F6F0'; const done = e.sets.filter(s => s.done); x.fillText(e.name.slice(0, 32), 140, y); x.fillStyle = '#93A197'; x.fillText(done.length + ' series', 820, y); y += 62; });
  } else if (kind === 'week') {
    const s = weeklyStats();
    x.fillStyle = '#F2F6F0'; x.font = 'bold 76px sans-serif'; x.fillText('Mi semana', 80, 270);
    stat(80, 360, 440, r0(s.avg), 'kcal promedio/día'); stat(560, 360, 440, s.workouts, 'entrenamientos');
    stat(80, 610, 440, s.minutes + ' min', 'entrenando'); stat(560, 610, 440, s.change === null ? '—' : (s.change > 0 ? '+' : '') + s.change + ' kg', 'cambio de peso');
    stat(80, 860, 440, '🔥 ' + streak(), 'días de racha'); stat(560, 860, 440, r0(s.water) + ' ml', 'agua promedio');
  } else {
    const d = dkey(), t = dayTotals(d), c = calc();
    x.fillStyle = '#F2F6F0'; x.font = 'bold 76px sans-serif'; x.fillText('Mi día' + (S.profile.name ? ' · ' + S.profile.name : ''), 80, 270);
    stat(80, 360, 440, r0(t.kcal), 'kcal de ' + c.target); stat(560, 360, 440, r0(dayBurned(d)), 'kcal quemadas');
    stat(80, 610, 290, r0(t.p) + ' g', 'proteína'); stat(395, 610, 290, r0(t.c) + ' g', 'carbs'); stat(710, 610, 290, r0(t.f) + ' g', 'grasa');
    stat(80, 860, 440, (S.water[d] || 0) + ' ml', 'agua'); stat(560, 860, 440, S.workouts.filter(q => q.d === d).length, 'entrenos');
  }
  x.fillStyle = '#93A197'; x.font = '30px sans-serif'; x.fillText('Hecho con FitIA · ' + fmtShort(dkey()), 80, 1280);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const file = new File([blob], 'fitia-' + kind + '.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'FitIA' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const url = URL.createObjectURL(blob);
  openSheet('Tu tarjeta', '<img src="' + url + '" style="width:100%;border-radius:18px" alt="Tarjeta resumen"><a class="btn primary block" style="margin-top:12px" download="' + file.name + '" href="' + url + '">⬇️ Descargar imagen</a>');
}
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function wrapText(x, text, a, b, max, lh) { const words = String(text).split(' '); let line = '', y = b; words.forEach(wd => { if (x.measureText(line + wd).width > max) { x.fillText(line, a, y); line = wd + ' '; y += lh; } else line += wd + ' '; }); x.fillText(line, a, y); }

/* ===================== recordatorios ===================== */
async function notify(title, body) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg && reg.showNotification) reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
    else new Notification(title, { body, icon: 'icons/icon-192.png' });
  } catch (e) { }
}
function checkReminders() { return window.FitIAReminders ? FitIAReminders.check() : legacyCheckReminders(); }
function legacyCheckReminders() {
  const rm = S.settings.reminders; if (!rm.on) return;
  const now = new Date(); const hm = pad(now.getHours()) + ':' + pad(now.getMinutes()); const today = dkey();
  const fire = (id, title, body) => { const key = today + ' ' + id; if (S.lastRemind[key]) return; S.lastRemind[key] = 1; save(); notify(title, body); };
  const names = ['desayunar', 'comer', 'cenar'];
  rm.comida.forEach((t, i) => { if (t && t === hm) fire('comida' + i, '🍽️ Hora de ' + names[i], 'Registra tu comida en FitIA'); });
  if (rm.entrenarOn && rm.entrenar === hm && !S.workouts.some(w => w.d === today)) fire('train', '🏋️ Hora de entrenar', '¡Vamos! Abre FitIA y empieza tu rutina');
  if (rm.agua) {
    const [fh] = rm.aguaDesde.split(':').map(Number), [th] = rm.aguaHasta.split(':').map(Number);
    if (now.getMinutes() === 0 && now.getHours() >= fh && now.getHours() <= th && (now.getHours() - fh) % (rm.aguaCada || 2) === 0) fire('agua' + now.getHours(), '💧 Toma agua', 'Llevas ' + (S.water[today] || 0) + ' ml de ' + S.waterGoal + ' ml');
  }
}
setInterval(checkReminders, 30000);

/* ===================== onboarding ===================== */
let ONB = 0;
function showOnboarding() {
  let o = $('#onb'); if (!o) { o = document.createElement('div'); o.className = 'onb'; o.id = 'onb'; document.body.appendChild(o); }
  const steps = 4;
  let h = '<div class="inner"><div class="dots-step">' + Array.from({ length: steps }, (_, i) => '<i class="' + (i <= ONB ? 'on' : '') + '"></i>').join('') + '</div>';
  if (ONB === 0) h += '<div style="text-align:center;margin-top:30px"><img src="icons/icon-192.png" width="110" height="110" style="border-radius:28px"><h1 style="font-size:34px;margin-top:18px">Bienvenido a Fit<span class="acc">IA</span></h1><p class="sub" style="font-size:15px">Rutinas, box, comida y progreso. Funciona sin conexión.</p></div><div class="card"><div class="item"><div class="ico">🍽️</div><div class="grow"><b>Registra tu comida</b><span>Foto, código de barras, texto o búsqueda</span></div></div><div class="item"><div class="ico">🥊</div><div class="grow"><b>Entrena</b><span>Rutinas, rounds de box y temporizador</span></div></div><div class="item"><div class="ico">✨</div><div class="grow"><b>Coach IA</b><span>Planes y consejos (opcional, con tu clave)</span></div></div></div>';
  if (ONB === 1) h += '<h1>Sobre ti</h1><p class="sub">Para calcular tus calorías.</p>' + profileForm('o').replace(/<label class="f">Objetivo[\s\S]*$/, '');
  if (ONB === 2) {
    h += '<h1>Tu objetivo</h1><p class="sub">Lo puedes cambiar cuando quieras.</p>' + [['bajar', '🔥', 'Bajar de peso', 'Déficit moderado y seguro'], ['musculo', '💪', 'Ganar músculo', 'Un poco más de calorías y fuerza'], ['mantener', '⚖️', 'Mantener', 'Mantener tu peso y estar en forma']].map(([k, e, l, s]) => '<button class="opt ' + (S.goal.type === k ? 'on' : '') + '" data-goal="' + k + '"><span class="e">' + e + '</span><div>' + l + '<small>' + s + '</small></div></button>').join('') + '<label class="f">Peso meta (kg, opcional)</label><input class="inp" id="otarget" type="number" inputmode="decimal" step="0.1" value="' + esc(S.goal.targetWeight) + '"><div class="note warn" id="otargetError" role="alert" style="display:none;margin-top:8px"></div>' + paceSelect('opace');
  }
  if (ONB === 3) h += '<h1>Tu plan diario</h1><p class="sub">Calculado con la fórmula Mifflin-St Jeor.</p>' + targetsHtml() + '<div class="note" style="margin-top:10px">📲 Para instalarla: iPhone → Safari → Compartir → Agregar a inicio. Android → Chrome → Instalar app.</div>';
  if (ONB === 1 || ONB === 2) h += '<div id="onbTargets" style="margin-top:14px">' + (profileOk() ? targetsHtml() : '') + '</div>';
  h += '<div class="row" style="margin-top:20px">' + (ONB > 0 ? '<button class="btn" id="oback">Atrás</button>' : '') + '<button class="btn primary block" id="onext">' + (ONB === 3 ? '¡Empezar!' : 'Continuar') + '</button></div></div>';
  o.innerHTML = h;
  $$('[data-goal]', o).forEach(b => b.onclick = () => { S.goal.type = b.dataset.goal; alignGoalButton(b.dataset.goal,$('#otarget',o)); $$('[data-goal]', o).forEach(x => x.classList.toggle('on', x === b)); updatePaceOptions(o, 'opace', S.goal.type); });
  const liveOnboarding = () => {
    const box = $('#onbTargets', o); if (!box) return;
    if (ONB === 1) {
      const p = S.profile;
      p.name = $('#opname',o).value.trim();
      p.sex = $('#opsex',o).value;
      p.activity = num($('#opact',o).value,1.55);
      for (const [id,key,min,max] of [['opage','age',10,100],['opweight','weight',25,300],['opheight','height',100,230]]) {
        const n = Number($('#'+id,o).value);
        if (isFinite(n) && n >= min && n <= max) {
          if (key === 'weight' && latestWeight()) setTodayWeight(n);
          else p[key] = n;
        }
      }
      save();
    } else if (ONB === 2) {
      const el = $('#otarget',o), raw = el.value;
      const err = el.validity.badInput ? 'Escribe un peso meta válido.' : goalWeightError(raw,num(S.profile.age),S.profile.sex,num(S.profile.height));
      const warning = $('#otargetError',o);
      warning.textContent = err; warning.style.display = err ? '' : 'none';
      if (!err) S.goal.targetWeight = raw ? Number(raw) : '';
      readManualControls(o,'o',S.goal.type);
      save();
    }
    box.innerHTML = profileOk() ? targetsHtml() : '';
  };
  if (ONB === 1 || ONB === 2) {
    const step = o.firstElementChild;
    step.addEventListener('input', liveOnboarding);
    step.addEventListener('change', liveOnboarding);
    $$('[data-goal]',o).forEach(b => b.addEventListener('click',liveOnboarding));
  }
  if ($('#oback', o)) $('#oback', o).onclick = () => { ONB--; showOnboarding(); };
  $('#onext', o).onclick = () => {
    if (ONB === 1) {
      const age = num($('#opage', o).value), w = num($('#opweight', o).value), hh = num($('#opheight', o).value);
      if (!(age >= 10 && age <= 100) || !(w >= 25 && w <= 300) || !(hh >= 100 && hh <= 230)) { toast('Revisa edad, peso y estatura'); return; }
      S.profile.name = $('#opname', o).value.trim(); S.profile.age = age; S.profile.sex = $('#opsex', o).value; S.profile.weight = w; S.profile.height = hh; S.profile.activity = num($('#opact', o).value, 1.55); save();
    }
    if (ONB === 2) {
      const raw = $('#otarget', o).value;
      const err = goalWeightError(raw, num(S.profile.age), S.profile.sex, num(S.profile.height));
      if (err) { const box = $('#otargetError', o); box.textContent = err; box.style.display = ''; return; }
      S.goal.targetWeight = raw ? num(raw) : '';
      readManualControls(o,'o',S.goal.type);
      save();
    }
    if (ONB === 3) { S.onboarded = true; if (S.profile.weight && (!latestWeight() || num(latestWeight().kg) !== num(S.profile.weight))) setTodayWeight(num(S.profile.weight)); save(); o.remove(); render(); return; }
    ONB++; showOnboarding();
  };
}

/* ===================== registros rápidos ===================== */
function simpleLog(title, label, value, cb, type = 'number') {
  const sh = openSheet(title, '<label class="f">' + label + '</label><input class="inp" id="slv" type="' + type + '" inputmode="decimal" step="0.1" value="' + esc(value ?? '') + '">', { footer: '<button class="btn primary block" id="slok">Guardar</button>' });
  $('#slok', sh.el).onclick = () => { cb($('#slv', sh.el).value); sh.close(); render(); };
  setTimeout(() => $('#slv', sh.el).focus(), 250);
}
function openLiveWeight() {
  const current = latestWeight() ? latestWeight().kg : S.profile.weight || '';
  const sh = openSheet('⚖️ Peso', '<label class="f" for="slv">Peso de hoy (kg)</label><input class="inp" id="slv" type="number" inputmode="decimal" step="0.1" value="' + esc(current) + '"><div class="note warn" id="liveWeightError" role="alert" style="display:none;margin-top:8px"></div><div id="liveWeightPreview" style="margin-top:14px">' + targetsHtml() + '</div>', { footer: '<button class="btn primary block" id="slok">Guardar</button>' });
  const input = $('#slv',sh.el), error = $('#liveWeightError',sh.el);
  let changed = false;
  const update = () => {
    const kg = Number(input.value);
    if (!(kg >= 25 && kg <= 300)) {
      error.textContent = 'Escribe un peso entre 25 y 300 kg.'; error.style.display = '';
      return false;
    }
    error.style.display = 'none';
    const last = latestWeight();
    if (!last || last.d !== dkey() || num(last.kg) !== kg) {
      setTodayWeight(kg); save(); changed = true;
    }
    $('#liveWeightPreview',sh.el).innerHTML = targetsHtml();
    refreshCalorieViews();
    return true;
  };
  input.addEventListener('input',update);
  input.addEventListener('change',update);
  $('#slok',sh.el).onclick = () => {
    if (input.value !== '' && !update()) return;
    if (input.value === '' || input.validity.badInput) { update(); return; }
    if (changed) checkBadges();
    sh.close(); render();
  };
  // Closing the sheet also preserves any valid weight already entered.
  sh.el.addEventListener('focusout', () => { if (changed) { changed = false; checkBadges(); } });
  setTimeout(() => input.focus(),250);
}

function logMeasure() {
  const last = S.measures.find(m => m.d === dkey()) || {};
  const sh = openSheet('📏 Medidas (cm)', '<div class="grid2">' + MEASURES.map(([k, l]) => '<div><label class="f">' + l + '</label><input class="inp" data-m="' + k + '" type="number" inputmode="decimal" step="0.1" value="' + esc(last[k] || '') + '"></div>').join('') + '</div>', { footer: '<button class="btn primary block" id="mok">Guardar</button>' });
  $('#mok', sh.el).onclick = () => {
    const o = { d: dkey() }; $$('[data-m]', sh.el).forEach(i => { if (i.value) o[i.dataset.m] = num(i.value); });
    S.measures = S.measures.filter(m => m.d !== dkey()); S.measures.push(o); save(); checkBadges(); sh.close(); render(); toast('Medidas guardadas');
  };
}

/* ===================== eventos ===================== */
document.addEventListener('click', async (ev) => {
  const tabBtn = ev.target.closest('#tabbar button');
  if (tabBtn) { go(tabBtn.dataset.tab); return; }
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, ds = el.dataset;
  switch (a) {
    case 'tab': go(ds.tab); break;
    case 'day-prev': SEL_DATE = addDays(SEL_DATE, -1); render(); break;
    case 'day-next': SEL_DATE = addDays(SEL_DATE, 1); render(); break;
    case 'goto-day': SEL_DATE = ds.d; go('comida'); break;
    case 'open-settings': openSettings(); break;
    case 'open-tools': openTools(); break;
    case 'open-profile': openProfile(); break;
    case 'tool': toolSheet(ds.k); break;
    case 'open-calendar': openCalendar(); break;
    case 'water-add': { const d = dkey(); S.water[d] = Math.max(0, (S.water[d] || 0) + num(ds.ml)); save(); checkBadges(); render(); break; }
    case 'water-cup': { const d = dkey(); const i = +ds.i; const cur = Math.floor((S.water[d] || 0) / 250); S.water[d] = (cur === i ? i - 1 : i) * 250; save(); checkBadges(); render(); break; }
    case 'log-sleep': if (window.FitIASleep) { FitIASleep.open(); break; } simpleLog('😴 Sueño', 'Horas dormidas anoche', S.sleep[dkey()] || '', v => { S.sleep[dkey()] = num(v); save(); checkBadges(); }); break;
    case 'log-steps': simpleLog('👟 Pasos', 'Pasos de hoy', S.steps[dkey()] || '', v => { S.steps[dkey()] = num(v); save(); }); break;
    case 'log-weight': openLiveWeight(); break;
    case 'del-weight': S.weights = S.weights.filter(w => w.d !== ds.d); { const last = latestWeight(); if (last) S.profile.weight = num(last.kg); } save(); render(); break;
    case 'log-measure': logMeasure(); break;
    case 'measure-sel': MEASURE = ds.k; render(); break;
    case 'ptab': P_TAB = ds.k; render(); break;
    case 'cal-prev': CAL_MONTH.setMonth(CAL_MONTH.getMonth() - 1); render(); break;
    case 'cal-next': CAL_MONTH.setMonth(CAL_MONTH.getMonth() + 1); render(); break;
    case 'cal-day': SEL_DATE = ds.d; render(); break;
    case 'share-week': shareCard('week'); break;
    case 'share-day': closeAllSheets(); shareCard('day'); break;
    // comida
    case 'food-add': CUR_MEAL = ds.meal || defaultMeal(); foodAddMenu(CUR_MEAL); break;
    case 'food-photo': if (ds.meal) CUR_MEAL = ds.meal; foodPhotoSheet(CUR_MEAL); break;
    case 'food-barcode': if (ds.meal) CUR_MEAL = ds.meal; barcodeSheet(CUR_MEAL); break;
    case 'food-text': if (ds.meal) CUR_MEAL = ds.meal; foodTextSheet(CUR_MEAL); break;
    case 'food-search': if (ds.meal) CUR_MEAL = ds.meal; foodSearchSheet(CUR_MEAL); break;
    case 'food-manual': if (ds.meal) CUR_MEAL = ds.meal; manualSheet(CUR_MEAL); break;
    case 'my-foods': myFoodsSheet(); break;
    case 'copy-meal': copyMealSheet(); break;
    case 'day-analysis': IA_TAB = 'analisis'; go('ia'); break;
    case 'food-edit': { const e = dayFoods(SEL_DATE).find(x => x.id === ds.id); if (!e) break; const f = e.ref ? foodByName(e.ref) : null; if (f) portionSheet(f, e.meal, e); else manualSheet(e.meal, e); break; }
    // rutinas
    case 'rtab': R_TAB = ds.k; render(); break;
    case 'routine-new': routineEditSheet(null); break;
    case 'quick-routine': quickRoutineSheet(); break;
    case 'routine-edit': routineEditSheet(ds.id); break;
    case 'routine-menu': routineMenu(ds.id); break;
    case 'template-add': addTemplate(+ds.i); R_TAB = 'mias'; render(); break;
    case 'train-pick': trainPick(); break;
    case 'free-workout': freeWorkoutSheet({ date: ds.d || dkey() }); break;
    case 'describe-workout': describeWorkoutSheet({ date: ds.d || dkey() }); break;
    case 'train-start': startTraining(ds.id); break;
    case 'open-timer': closeAllSheets(); openRestTimer(T.mode === 'rest' && T.running); break;
    case 'open-combos': closeAllSheets(); openCombos(); break;
    case 'lib-muscle': LIB_MUSCLE = ds.m; render(); break;
    case 'ex-detail': exDetailSheet(ds.n); break;
    case 'workout-detail': workoutDetail(ds.id); break;
    case 'pr-detail': exDetailSheet(ds.n); break;
    // IA
    case 'iatab': IA_TAB = ds.k; render(); break;
    case 'coach-send': coachSend(); break;
    case 'coach-sug': coachSend(ds.t); break;
    case 'coach-mic': listen(t => { const i = $('#coachIn'); if (i) i.value = (i.value + ' ' + t).trim(); }, el); break;
    case 'coach-clear': S.chat = []; save(); render(); break;
    case 'plan-ai': genPlanAI(); break;
    case 'plan-local': if (window.FitIALib) FitIALib.ensure().then(() => { S.lastPlan = localPlan(); save(); render(); }); else { S.lastPlan = localPlan(); save(); render(); } break;
    case 'plan-save': savePlan(); break;
    case 'menu-ai': genMenu(ds.k); break;
    case 'analyze-day': analyzeDay(); break;
    case 'analyze-week': analyzeWeek(); break;
  }
});
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'libq') { LIB_Q = ev.target.value; const l = $('#liblist'); if (l) l.innerHTML = libList(); }
  if (ev.target.id === 'plDays') { PLAN_CFG.days = +ev.target.value; $('#plDaysL').textContent = ev.target.value; }
  if (ev.target.id === 'plMin') { PLAN_CFG.minutes = +ev.target.value; $('#plMinL').textContent = ev.target.value; }
});
document.addEventListener('click', (ev) => {
  const lv = ev.target.closest('#plLevel button'); if (lv) { PLAN_CFG.level = lv.dataset.v; $$('#plLevel button').forEach(b => b.classList.toggle('on', b === lv)); }
  const eq = ev.target.closest('#plEq .chip'); if (eq) { const v = eq.dataset.v; PLAN_CFG.equip = PLAN_CFG.equip.includes(v) ? PLAN_CFG.equip.filter(x => x !== v) : [...PLAN_CFG.equip, v]; eq.classList.toggle('on'); }
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.id === 'coachIn' && !ev.shiftKey) { ev.preventDefault(); coachSend(); }
});

let needsCalorieMigration = false;
try { const old = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); needsCalorieMigration = !!old && old.calorieSchema !== 1; } catch (e) { console.warn(e); }
migrateWorkouts(S);
try { if (localStorage.getItem(LS_KEY) && (S.workoutSchema === 2 || needsCalorieMigration)) save(); } catch (e) { console.warn(e); }

/* ===================== rutina rápida con IA ===================== */
const QR_FOCUS = [
  ['box','🥊 Box'],['pecho','Pecho'],['espalda','Espalda'],['piernas','Piernas'],['brazos','Brazos'],
  ['hombro','Hombros'],['abdomen','Abdomen'],['full','Full body'],['cardio','Cardio'],['hiit','HIIT'],['calistenia','Calistenia'],['aire','🌳 Aire libre'],['deportes','⚽ Deportes']
];
function qrButton() {
  return '<button class="qr-launch" data-act="quick-routine"><span class="qr-icon">✨</span><span><b>Rutina con IA</b><small>Elige tiempo y qué quieres entrenar. Nosotros armamos lo demás.</small></span><span class="qr-arrow">›</span></button>';
}
function qrSafe() { const age = num(S.profile.age); return !age || age < 18; }
function qrEquipment(e, cfg) {
  if (window.FitIALib) {
    if (FitIALib.equipOk(e, cfg)) return true;
    // Compatibilidad con la rutina rápida anterior sin materiales indicados.
    if (!cfg.equip.length && !cfg.xlStrict && cfg.focus && cfg.focus.includes('box')) {
      const req = FitIALib.reqOf(e);
      return req.length > 0 && req.every(k => ['costal', 'guantes', 'cuerda'].includes(k));
    }
    return false;
  }
  const eq = e.e;
  let selected = cfg.equip.slice();
  if (['Peso corporal','Sin equipo'].includes(eq)) return true;
  if (!selected.length) {
    // Sin indicar equipo, evita depender de máquinas o barras.
    if (cfg.focus.includes('box') && ['Costal','Guantes','Cuerda'].includes(eq)) return true;
    return false;
  }
  if (eq === 'Guantes' && selected.includes('costal')) return true;
  if (selected.includes('gym') && ['Barra y banco','Mancuernas','Polea','Máquina','Barra de dominadas','Barra'].includes(eq)) return true;
  if (selected.includes('costal') && eq === 'Costal') return true;
  if (selected.includes('guantes') && eq === 'Guantes') return true;
  if (selected.includes('cuerda') && eq === 'Cuerda') return true;
  if (selected.includes('mancuernas') && eq === 'Mancuernas') return true;
  if (selected.includes('dominadas') && eq === 'Barra de dominadas') return true;
  return false;
}
function qrAllowed(e) {
  if (!e || e.m === 'Movilidad') return false;
  if (e.xl && window.FitIALib && (!FitIALib.levelOk(e, {}) || !FitIALib.safeFor(e, { equip: e.eq || [] }))) return false;
  if (qrSafe() && /Escalada|Esquí|Snowboard|Lucha|Rugby|Hockey/.test(e.n) && (S.profile.level || 'principiante') === 'principiante') return false;
  const beginner = (S.profile.level || 'principiante') === 'principiante';
  const advanced = /Muscle-up|Pistol squat|Salto al cajón|L-sit|Flexiones explosivas|Jumping lunges|Sprints|Peso muerto convencional|Sentadilla frontal|Remo al mentón|Rueda abdominal|Gancho al hígado/;
  if ((qrSafe() || beginner) && advanced.test(e.n)) return false;
  if (qrSafe() && /Barra y banco/.test(e.e) && beginner) return false;
  return true;
}
function qrPool(focus, cfg) {
  return EXERCISES.filter(e => {
    // La sombra de boxeo se puede hacer sin guantes.
    const equipOk = qrEquipment(e, cfg) || (focus === 'box' && ['Sombra de boxeo','Sombra con desplazamientos','Jab-recto (1-2)','Esquivas y slips'].includes(e.n));
    if (!equipOk || !qrAllowed(e)) return false;
    if(window.FitIAParts&&FitIAParts.isDetail(focus))return FitIAParts.matches(e,focus);
    switch (focus) {
      case 'box': return e.m === 'Boxeo';
      case 'pecho': return e.m === 'Pecho';
      case 'espalda': return e.m === 'Espalda' && !/Encogimientos/.test(e.n);
      case 'piernas': return e.m === 'Piernas' || e.m === 'Glúteos';
      case 'brazos': return e.m === 'Brazos';
      case 'hombro': return e.m === 'Hombros';
      case 'abdomen': return e.m === 'Core';
      case 'full': return ['Pecho','Espalda','Piernas','Glúteos','Hombros','Core'].includes(e.m);
      case 'cardio': return e.m === 'Cardio' && !['Sprints','Burpees'].includes(e.n);
      case 'hiit': return (e.xl && e.t === 'hiit') || ['Jumping jacks','Burpees','Rodillas arriba','Talones al glúteo','Escaladores','Saltos de tijera laterales','Skipping','Mountain climbers','Sentadilla con salto','Sprints','Burpee de boxeador','Bear crawl'].includes(e.n);
      case 'aire': return e.grp === 'aire' || !!(e.xl && !e.eq.length && (e.t === 'caminar' || (e.t === 'cardio' && !/intervalos/.test(e.n)) || /^Carrera|^Trote/.test(e.n) && e.m === 'Cardio' && e.t === 'cardio'));
      case 'deportes': return e.grp === 'deporte';
      case 'calistenia': return e.m === 'Calistenia' || (['Pecho','Espalda','Piernas'].includes(e.m) && ['Peso corporal','Barra de dominadas'].includes(e.e));
      default: return false;
    }
  });
}
function qrMake(e, focus) {
  const level = S.profile.level || 'principiante', goal = S.goal.type;
  const safe = qrSafe(), beginner = level === 'principiante';
  const rpe = safe || beginner ? 6 : 7;
  const base = { name:e.n, sets:1, reps:'10', kg:0, rest:60, rpe, notes:'', focus };
  if (e.grp) {
    const mins = focus === 'aire' ? (beginner || safe ? 20 : 30) : (beginner || safe ? 15 : 25);
    if (e.lt === 'distance') return { ...base, type:'distance', reps:'', dist:0, distUnit:'km', time:mins*60, timeUnit:'min', rest:0, notes:'Registra el tiempo y, si puedes, la distancia. Ritmo cómodo y constante.' };
    if (e.lt === 'rounds') return { ...base, type:'rounds', reps:'', time: safe ? 90 : 120, timeUnit:'s', rest:60, sets:3, notes:'Solo técnica y trabajo controlado, nunca sparring.' };
    return { ...base, type:'time', reps:'', time:mins*60, timeUnit:'min', rest:0, notes:'Ritmo moderado: debes poder hablar. Registra el tiempo.' };
  }
  if (e.xl && (focus === 'aire' || focus === 'cardio') && (e.t === 'caminar' || e.t === 'cardio')) {
    const mins = focus === 'aire' ? (beginner || safe ? 20 : 30) : 5;
    return { ...base, type:'time', reps:'', time:mins*60, timeUnit:'min', rest:focus === 'aire' ? 0 : 30, notes:e.t === 'caminar' ? 'Caminata a ritmo en el que puedas hablar.' : 'Ritmo moderado: debes poder hablar.' };
  }
  if (e.xl && /^(Plancha|Hollow hold|Sentadilla en pared|Sentadilla isométrica)/.test(e.n) && !/arriba-abajo|toque de hombro|rodilla al codo/.test(e.n)) {
    return { ...base, type:'time', reps:'', time:beginner ? 20 : safe ? 30 : 40, timeUnit:'s', rest:safe ? 45 : 35, notes:'Mantén la postura y respira constante.' };
  }
  if (focus === 'box') {
    const round = beginner ? (safe ? 60 : 90) : level === 'intermedio' ? 120 : 180;
    return { ...base, type:'rounds', reps:'', time: safe ? Math.min(round,120) : round, timeUnit:'s', rest:beginner || safe ? 60 : 45, notes:'Mantén la guardia, respira y prioriza la técnica.' };
  }
  if (focus === 'hiit') {
    return { ...base, type:'time', reps:'', time:beginner ? 20 : safe ? 30 : 40, timeUnit:'s', rest:safe || beginner ? 40 : 30, notes:'Intervalo controlado, sin llegar al agotamiento.' };
  }
  if (focus === 'cardio') {
    return { ...base, type:'time', reps:'', time:120, timeUnit:'s', rest:30, notes:'Ritmo moderado: debes poder hablar.' };
  }
  if (/^(Plancha|Plancha lateral|Hollow hold|Sentadilla en pared|Superman hold|Bear crawl|Cangrejo.*)$/.test(e.n)) {
    return { ...base, type:'time', reps:'', time:beginner ? 20 : safe ? 30 : 40, timeUnit:'s', rest:safe ? 45 : 35, notes:'Cuida la postura durante todo el tiempo.' };
  }
  const body = ['Peso corporal','Sin equipo','Barra de dominadas'].includes(e.e);
  let reps = goal === 'musculo' ? (safe || beginner ? '10-12' : '8-12') : goal === 'bajar' ? '12-15' : '10-12';
  if (body && /Dominadas|Fondos en paralelas|Pike push-up|diamante|declinadas/.test(e.n)) reps = beginner ? '4-6' : '6-10';
  const rest = goal === 'musculo' ? (safe ? 75 : 90) : safe ? 60 : 45;
  return { ...base, type:'reps', reps, rest, notes: body ? 'Movimiento controlado; detente si pierdes la técnica.' : 'Usa un peso cómodo y deja al menos 2 o 3 repeticiones en reserva.' };
}
function qrWork(e) {
  if (e.type === 'time' || e.type === 'rounds') return positive(e.time) || 30;
  if (e.type === 'distance') return positive(e.time) || positive(e.dist)/1000*600 || 60;
  const m = String(e.reps || '').match(/\d+(\.\d+)?/g);
  const reps = m ? m.map(Number).reduce((a,b)=>a+b,0)/m.length : 10;
  return Math.max(15, Math.round(reps*3.2));
}
function qrMainSeconds(exercises) {
  return exercises.reduce((a,e)=>a+positive(e.sets)*(qrWork(e)+positive(e.rest)),0);
}
function qrTotal(r) {
  if(r&&r.multi&&window.FitIABlocks)return FitIABlocks.seconds(r)/60;
  return Math.round(((positive(r.warmupMin)+positive(r.cooldownMin))*60+qrMainSeconds(r.exercises))/60);
}
function qrPhases(minutes) {
  if (minutes <= 10) return { warm:1, cool:1 };
  if (minutes <= 15) return { warm:3, cool:2 };
  if (minutes <= 30) return { warm:5, cool:3 };
  if (minutes <= 45) return { warm:6, cool:4 };
  if (minutes <= 60) return { warm:8, cool:5 };
  return { warm:10, cool:8 };
}
function qrShuffle(a) {
  const out=a.slice();
  for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
  return out;
}
function qrPick(focus, cfg, used) {
  let pool=qrPool(focus,cfg).filter(e=>!used.has(e.n));
  if (pool.length && window.FitIALib && FitIALib.loaded) {
    const counts = new Map();
    used.forEach(n => { const f = FitIALib.family(n); counts.set(f, (counts.get(f) || 0) + 1); });
    const fresh = pool.filter(e => (counts.get(FitIALib.family(e.n)) || 0) < FitIALib.maxFamily(cfg.minutes));
    if (fresh.length) pool = fresh;
    else if (!cfg.qrAllowRepeat) return null;
  }
  if (!pool.length) return null;
  const level=S.profile.level||'principiante';
  const preferred = {
    aire:['Caminar','Bicicleta de ruta','Senderismo / hiking','Trotar','Natación en alberca','Caminar en la playa'],
    deportes:['Fútbol','Básquetbol','Yoga','Baile','Pádel','Voleibol'],
    box:['Sombra de boxeo','Costal por rounds','Footwork de boxeo','Jab-recto (1-2)','Esquivas y slips'],
    pecho:['Press de banca con mancuernas','Lagartijas (flexiones)','Press de banca con barra','Lagartijas inclinadas','Press de pecho en máquina'],
    espalda:['Remo con mancuerna a una mano','Jalón al pecho','Remo invertido','Superman','Dominadas'],
    piernas:['Sentadilla goblet','Sentadilla libre','Zancadas','Puente de glúteo','Prensa de piernas'],
    brazos:['Curl de bíceps con mancuernas','Extensión de tríceps sobre la cabeza','Lagartijas cerradas','Fondos en banca'],
    hombro:['Press de hombros con mancuernas','Pike push-up','Elevaciones laterales'],
    abdomen:['Plancha','Dead bug','Bird dog','Crunch abdominal'],
    full:['Sentadilla libre','Sentadilla goblet','Lagartijas (flexiones)','Remo con mancuerna a una mano','Superman','Puente de glúteo','Press de hombros con mancuernas','Plancha','Press de banca con barra','Jalón al pecho','Dominadas','Zancadas'],
    cardio:['Trote','Caminata rápida','Jumping jacks','Bicicleta estática','Skipping'],
    hiit:['Jumping jacks','Mountain climbers','Rodillas arriba','Escaladores'],
    calistenia:['Lagartijas (flexiones)','Sentadilla libre','Zancadas','Bear crawl','Cangrejo (crab walk)','Dominadas']
  }[focus] || [];
  const weighted=pool.map(e=>{
    let score=Math.random();
    if(preferred.includes(e.n))score+=.8;
    if(e.e==='Mancuernas'||e.e==='Máquina'||/Barra/.test(e.e))score+=.15;
    if(e.xl&&window.FitIALib){score+=.45;if(e.eq&&e.eq.length)score+=.5;if(e.n.includes('('))score-=.3;}
    if(level==='principiante'&&/diamante|declinadas|Dominadas|Pike|Burpees/.test(e.n))score-=.7;
    if(focus==='full'){
      const usedMuscles=[...used].map(n=>exByName(n)?.m);
      if(usedMuscles.includes(e.m))score-=1.2;
    }
    return {e,score};
  }).sort((a,b)=>b.score-a.score);
  return weighted[0].e;
}
function qrSort(list, cfg) {
  // Primero fuerza y técnica; después brazos, abdomen y cardio o intervalos.
  const phase=e=>e.focus==='hiit'||e.focus==='cardio'?3:e.focus==='abdomen'&&cfg.focus.length>1?2:e.focus==='brazos'&&cfg.focus.length>1?1:0;
  return list.map((e,i)=>({e,i})).sort((a,b)=>phase(a.e)-phase(b.e)||cfg.focus.indexOf(a.e.focus)-cfg.focus.indexOf(b.e.focus)||a.i-b.i).map(x=>x.e);
}
function qrFit(list,cfg) {
  const {warm,cool}=qrPhases(cfg.minutes);
  const budget=(cfg.minutes-warm-cool)*60;
  let ex=list.map(e=>({...e,sets:clamp(Math.round(num(e.sets,1))||1,1,6)}));
  const cost=e=>qrWork(e)+positive(e.rest);
  // Reduce si excede el tiempo disponible.
  while(qrMainSeconds(ex)>budget && ex.length){
    const candidates=ex.map((e,i)=>({e,i})).filter(x=>x.e.sets>1);
    if(candidates.length){
      candidates.sort((a,b)=>b.e.sets-a.e.sets||b.i-a.i);
      candidates[0].e.sets--;
    }else{
      const cardio=ex.filter(e=>e.focus==='cardio'&&e.time>60);
      if(cardio.length){const e=cardio[cardio.length-1];e.time=Math.max(60,e.time-30);continue;}
      // Conserva tantas categorías como sea posible.
      let idx=-1;
      for(let i=ex.length-1;i>=0;i--){if(ex.filter(e=>e.focus===ex[i].focus).length>1){idx=i;break;}}
      if(idx>=0)ex.splice(idx,1);
      else{
        const adjustable=ex.filter(e=>(e.type==='time'||e.type==='rounds')&&e.time>20);
        if(adjustable.length){const e=adjustable[adjustable.length-1];e.time=Math.max(20,e.time-10);}
        else ex.pop();
      }
    }
  }
  const maxSets=qrSafe()?4:5;
  let guard=0;
  while(guard++<300){
    const remaining=budget-qrMainSeconds(ex);
    if(remaining<20)break;
    const counts={};
    ex.forEach(e=>counts[e.focus]=(counts[e.focus]||0)+e.sets);
    const options=ex.filter(e=>e.sets<(e.focus==='cardio'?5:e.focus==='hiit'?(qrSafe()?4:6):e.focus==='box'?(qrSafe()?4:6):maxSets)&&cost(e)<=remaining);
    // Añade variedad antes de repetir demasiadas series del mismo ejercicio.
    const maxEx=cfg.minutes<=15?4:cfg.minutes<=30?6:cfg.minutes<=60?8:10;
    const minSets=ex.length?Math.min(...ex.map(e=>e.sets)):0;
    const desiredMin=cfg.focus.length===1&&cfg.focus[0]==='cardio'?1:2;
    if(ex.length<Math.max(maxEx,cfg.focus.length) && (minSets>=desiredMin) && (options.length===0 || ex.length<Math.max(2,Math.ceil(cfg.minutes/10)))){
      const ordered=cfg.focus.slice().sort((a,b)=>ex.filter(e=>e.focus===a).length-ex.filter(e=>e.focus===b).length);
      let added=false;
      for(const f of ordered){
        const e=qrPick(f,cfg,new Set(ex.map(x=>x.name)));
        if(e){
          const n=qrMake(e,f);
          if(cost(n)<=remaining){
            // Inserta cerca de ejercicios de la misma categoría para conservar el orden.
            let pos=-1;ex.forEach((x,i)=>{if(x.focus===f)pos=i;});
            if(pos>=0)ex.splice(pos+1,0,n);else ex.push(n);
            added=true;break;
          }
        }
      }
      if(added)continue;
    }
    if(options.length){
      options.sort((a,b)=>(counts[a.focus]/Math.max(1,ex.filter(x=>x.focus===a.focus).length))-(counts[b.focus]/Math.max(1,ex.filter(x=>x.focus===b.focus).length))||a.sets-b.sets);
      options[0].sets++;continue;
    }
    // Amplía moderadamente los bloques de tiempo restantes.
    const timed=ex.filter(e=>(e.focus==='cardio'&&e.time<600)||(e.focus==='box'&&e.time<(qrSafe()?120:180)));
    const t=timed.sort((a,b)=>a.time-b.time).find(e=>e.sets*30<=remaining);
    if(t){t.time+=30;continue;}
    // Añade un último ejercicio si todavía queda una parte importante.
    if(ex.length<12 && remaining>=90){
      let added=false;
      for(const f of qrShuffle(cfg.focus)){
        const e=qrPick(f,cfg,new Set(ex.map(x=>x.name)));
        if(e){const n=qrMake(e,f);if(cost(n)<=remaining){ex=qrSort([...ex,n],cfg);added=true;break;}}
      }
      if(added)continue;
    }
    break;
  }
  return ex;
}
function qrComplete(list,cfg) {
  let ex=qrFit(list,cfg);
  const {warm,cool}=qrPhases(cfg.minutes),budget=(cfg.minutes-warm-cool)*60;
  const related={
    box:['calistenia','abdomen','cardio'],pecho:['espalda','brazos','hombro','cardio'],
    espalda:['hombro','brazos','abdomen','cardio'],piernas:['abdomen','cardio','calistenia'],
    brazos:['pecho','espalda','hombro','cardio'],hombro:['espalda','brazos','pecho','cardio'],
    abdomen:['calistenia','cardio','piernas'],full:['cardio','abdomen'],
    cardio:['abdomen','calistenia'],hiit:['cardio','abdomen','box'],calistenia:['full','abdomen','cardio']
  };
  const extras=[...new Set(cfg.focus.flatMap(f=>related[f]||[]))];
  let guard=0;
  while(guard++<40 && budget-qrMainSeconds(ex)>90 && ex.length<16){
    const remaining=budget-qrMainSeconds(ex);
    let added=false;
    for(let j=0;j<extras.length;j++){
      const f=extras[(guard+j)%extras.length];
      const e=qrPick(f,cfg,new Set(ex.map(x=>x.name)));
      if(!e)continue;
      const n=qrMake(e,f);
      const one=qrWork(n)+n.rest;
      if(one>remaining)continue;
      n.sets=Math.max(1,Math.min(f==='cardio'?3:3,Math.floor(remaining/one)));
      n.notes='Complementario. '+n.notes;
      ex.push(n);added=true;break;
    }
    if(!added)break;
  }
  return ex;
}
function qrBase(cfg,exercises,source='local') {
  const {warm,cool}=qrPhases(cfg.minutes);
  const labels=cfg.focus.map(f=>(QR_FOCUS.find(x=>x[0]===f)||[f,f])[1].replace('🥊 ',''));
  const focusStretch=[];
  if(cfg.focus.some(f=>['piernas','full','cardio','hiit','box','calistenia'].includes(f)))focusStretch.push('piernas y cadera');
  if(cfg.focus.some(f=>['pecho','espalda','brazos','hombro','full','box','calistenia'].includes(f)))focusStretch.push('pecho, espalda y hombros');
  if(cfg.focus.includes('abdomen')&&!focusStretch.length)focusStretch.push('abdomen y espalda');
  return {
    id:uid(),name:labels.join(' + ')+' · '+cfg.minutes+' min',tag:source==='ai'?'Rutina con IA':'Rutina automática',
    quick:true,source,targetMin:cfg.minutes,warmupMin:warm,cooldownMin:cool,
    warmup:warm+' min: marcha suave, movilidad articular y movimientos preparatorios de cada ejercicio.',
    cooldown:cool+' min: baja el ritmo caminando y estira suavemente '+focusStretch.join(', ')+'. Termina con respiración tranquila.',
    exercises:exercises.map(e=>{if(e.type==='time'||e.type==='rounds')e.timeUnit=e.time>=60&&e.time%60===0?'min':'s';return e;})
  };
}
function qrLocal(cfg) {
  if(window.FitIABlocks)return FitIABlocks.build({...cfg,xlStrict:true});
  const budget=cfg.minutes-qrPhases(cfg.minutes).warm-qrPhases(cfg.minutes).cool;
  let count=budget<=12?3:budget<=25?4:budget<=35?5:budget<=50?6:8;
  count=Math.max(count,cfg.focus.length);
  const used=new Set(),list=[];
  for(let i=0;i<count;i++){
    const f=cfg.focus[i%cfg.focus.length];
    const e=qrPick(f,cfg,used);
    if(e){used.add(e.n);list.push(qrMake(e,f));}
  }
  return qrBase(cfg,qrComplete(qrSort(list,cfg),cfg),'local');
}
async function qrGenerate(cfg) {
  if(window.FitIALib)await FitIALib.ensure();
  if(window.FitIABlocks) {
    const c={...cfg,xlStrict:true},B=FitIABlocks;
    if(!getKey()||!isOnline()) {
      const r=B.build(c);
      r.fallback=isOnline()?'Sin clave de IA: se creó con el generador sin conexión.':'Sin conexión: se creó con el generador sin conexión.';
      return r;
    }
    try {
      const pool=EXERCISES.filter(e=>FitIALib.safeFor(e,c));
      const tpl=B.template(c);
      const focused=window.FitIAParts&&FitIAParts.active(tpl.cfg)&&B.focusedSamples?B.focusedSamples(c):[];
      const names=(focused.length?focused.concat(FitIALib.sample(pool.filter(e=>['cardio','caminar','movilidad','estiramiento'].includes(e.t)||['Cardio','Movilidad'].includes(e.m)),tpl.cfg,50,1).map(e=>e.n+' | '+e.m)):FitIALib.sample(pool,tpl.cfg,240,1).map(e=>e.n+' | '+e.m)).join('; ');
      const system=SAFETY_SYS+' Eres entrenador. Crea UNA rutina en español de México. '+B.prompt+
        'Incluye todas las categorías elegidas. No uses ejercicios al fallo ni pesos máximos. En box solo técnica, nunca sparring. Formato: {"nombre":"...","bloques":[{"id":1,"nombre":"Calentamiento","minutos":3,"ejercicios":["nombre exacto"]}]}';
      const user=JSON.stringify({minutosTotales:tpl.cfg.minutes,numeroDeBloques:tpl.blocks.length,estructuraBloques:B.promptBlocks(c),
        categorias:tpl.cfg.focus.map(f=>window.FitIAParts?FitIAParts.label(f):f),equipo:FitIALib.labels(c.equip||[]),nivel:tpl.cfg.level,ejerciciosPermitidos:names,ejerciciosRecientes:B.recent()});
      let timer,txt;
      try {txt=await Promise.race([aiChat([{role:'system',content:system},{role:'user',content:user}],{json:true,temperature:.5}),
        new Promise((_,rej)=>{timer=setTimeout(()=>rej(new Error('timeout')),45000);})]);}
      finally{clearTimeout(timer);}
      return B.build(c,parseJSON(txt));
    } catch(e) {
      const r=B.build(c);r.fallback='La IA no estuvo disponible. Se creó una rutina con el generador sin conexión.';return r;
    }
  }
  if(!getKey()||!isOnline()){
    const r=qrLocal(cfg);r.fallback=isOnline()?'Sin clave de IA: se creó con el generador sin conexión.':'Sin conexión: se creó con el generador sin conexión.';return r;
  }
  const allowed=new Map();
  cfg.focus.forEach(f=>{
    const full=qrPool(f,cfg);
    const pool=window.FitIALib&&FitIALib.loaded?FitIALib.sample(full,cfg,Math.max(40,Math.floor(240/cfg.focus.length)),2):full;
    pool.forEach(e=>{if(!allowed.has(e.n))allowed.set(e.n,{n:e.n,focus:[]});allowed.get(e.n).focus.push(f);});
  });
  const phases=qrPhases(cfg.minutes);
  const system=SAFETY_SYS+' Eres entrenador. Crea UNA rutina en español de México. Usa únicamente ejercicios de la lista permitida, con sus nombres exactos. Incluye todas las categorías elegidas. Ordena los ejercicios de forma lógica: fuerza principal antes que accesorios, y cardio o intervalos al final si se combinan con fuerza. El tiempo total debe incluir calentamiento y vuelta a la calma. '+
    'No uses ejercicios hasta el fallo ni pesos máximos. En box solo técnica y sombra o costal, nunca sparring. Para adolescentes, principiantes o edad desconocida mantén intensidad moderada (RPE máximo 7), descansos suficientes y nada de ejercicios extremos. '+
    'Responde SOLO JSON: {"nombre":"...","calentamiento":"...","enfriamiento":"...","ejercicios":[{"nombre":"...","categoria":"box","tipo":"reps","series":3,"reps":"10","segundos":0,"descanso":60,"rpe":6,"notas":"..."}]}. tipo debe ser reps, time o rounds. Para time y rounds indica segundos por serie o round; para reps indica repeticiones.';
  const user=JSON.stringify({
    minutosTotales:cfg.minutes,calentamientoMinutos:phases.warm,vueltaALaCalmaMinutos:phases.cool,
    categorias:cfg.focus,equipo:cfg.equip.length?cfg.equip:['peso corporal',...(cfg.focus.includes('box')?['equipo de box disponible']:[])],
    edad:num(S.profile.age)||'desconocida',nivel:S.profile.level||'principiante',objetivo:goalLabel(S.goal.type),
    ejerciciosPermitidos:[...allowed.values()].map(e=>e.n+' | '+e.focus.join(','))
  });
  try{
    let timer;
    const timeout=new Promise((_,rej)=>{timer=setTimeout(()=>rej(Object.assign(new Error('timeout'),{code:'timeout'})),35000);});
    let txt;
    try{txt=await Promise.race([aiChat([{role:'system',content:system},{role:'user',content:user}],{json:true,temperature:.5}),timeout]);}
    finally{clearTimeout(timer);}
    const data=parseJSON(txt);
    if(!Array.isArray(data.ejercicios))throw new Error('badjson');
    const seen=new Set(),list=[];
    data.ejercicios.slice(0,12).forEach(x=>{
      if(!x||typeof x!=='object')return;
      const e=window.FitIALib?FitIALib.resolve(x.nombre):exByName(x.nombre);if(!e||!allowed.has(e.n)||seen.has(e.n))return;
      if(window.FitIALib&&FitIALib.loaded&&[...seen].filter(n=>FitIALib.family(n)===FitIALib.family(e.n)).length>=FitIALib.maxFamily(cfg.minutes))return;
      const fs=allowed.get(e.n).focus, f=fs.includes(x.categoria)?x.categoria:fs[0];
      const base=qrMake(e,f), safe=qrSafe();
      seen.add(e.n);
      const out={...base,sets:clamp(Math.round(num(x.series,2))||1,1,safe?4:6)};
      // Conserva la modalidad recomendada para cada categoría; ajusta dentro de límites seguros.
      if(base.type==='reps'){
        const reps=String(x.reps??base.reps).trim();
        if(/^\d{1,2}(\s*-\s*\d{1,2})?$/.test(reps)){
          const vals=reps.split('-').map(Number);
          if(vals.every(v=>v>=3&&v<=20)&&vals[0]<=vals[vals.length-1])out.reps=reps;
        }
      }else{
        const lim={box:[30,safe?120:180],cardio:[30,600],hiit:[15,safe?30:45],other:[15,safe?45:60]}[f]||[15,safe?45:60];
        out.time=clamp(Math.round(num(x.segundos,base.time))||base.time,lim[0],lim[1]);
      }
      out.rest=clamp(Math.round(num(x.descanso,base.rest)),safe?30:15,150);
      out.rpe=clamp(Math.round(num(x.rpe,base.rpe))||base.rpe,3,safe?7:8);
      if(typeof x.notas==='string'&&x.notas.trim())out.notes=x.notas.trim().slice(0,180);
      list.push(out);
    });
    if(!list.length)throw new Error('badjson');
    cfg.focus.forEach(f=>{
      if(!list.some(e=>e.focus===f)){
        const e=qrPick(f,cfg,seen);if(e){seen.add(e.n);list.push(qrMake(e,f));}
      }
    });
    const r=qrBase(cfg,qrComplete(qrSort(list,cfg),cfg),'ai');
    if(typeof data.nombre==='string'&&data.nombre.trim())r.name=data.nombre.trim().slice(0,80);
    if(typeof data.calentamiento==='string'&&data.calentamiento.trim())r.warmup=data.calentamiento.trim().slice(0,600);
    if(typeof data.enfriamiento==='string'&&data.enfriamiento.trim())r.cooldown=data.enfriamiento.trim().slice(0,600);
    return r;
  }catch(e){
    const r=qrLocal(cfg);r.fallback='La IA no estuvo disponible. Se creó una rutina con el generador sin conexión.';return r;
  }
}
function quickRoutineSheet() {
  const prev=S.quickPrefs||{};
  const cfg={minutes:clamp(num(prev.minutes,30)||30,5,120),focus:Array.isArray(prev.focus)?prev.focus.filter(f=>QR_FOCUS.some(x=>x[0]===f)):[],equip:window.FitIALib?(FitIALib.savedEquip()||FitIALib.expandEquip(prev.equip||[])):Array.isArray(prev.equip)?prev.equip.filter(k=>EQUIPS.some(x=>x[0]===k)||k==='dominadas'):[]};
  let closed=false,r=null,saved=false;
  const sh=openSheet('✨ Rutina con IA','<div id="qrBody"></div>',{footer:'<div id="qrFooter" style="width:100%;display:flex;gap:8px"></div>',onClose:()=>{closed=true;}});
  const body=$('#qrBody',sh.el),footer=$('#qrFooter',sh.el);
  const std=[15,30,45,60,90];
  let custom=!std.includes(cfg.minutes);
  const config=()=>{
    const online=getKey()&&isOnline();
    body.innerHTML='<h3>1. ¿Cuánto tiempo tienes?</h3><div class="chips qr-chips">'+std.map(n=>'<button class="chip '+(!custom&&cfg.minutes===n?'on':'')+'" data-time="'+n+'">'+n+' min</button>').join('')+'<button class="chip '+(custom?'on':'')+'" data-time="custom">Otro</button></div>'+
      (custom?'<label class="f">Minutos (5 a 120)</label><input class="inp" type="number" id="qrCustom" min="5" max="120" step="1" inputmode="numeric" value="'+cfg.minutes+'">':'')+
      '<h3 style="margin-top:18px">2. ¿Qué quieres entrenar?</h3><p class="small muted" style="margin:4px 0 8px">Puedes elegir varias opciones.</p>'+(window.FitIAParts?FitIAParts.html(cfg.focus,true):'<div class="chips qr-chips">'+QR_FOCUS.map(([k,l])=>'<button class="chip '+(cfg.focus.includes(k)?'on':'')+'" data-focus="'+k+'" aria-pressed="'+cfg.focus.includes(k)+'">'+l+'</button>').join('')+'</div>')+
      (window.FitIALib ? '<h3 style="margin-top:18px">Materiales disponibles</h3>'+FitIALib.selector('qrEquip',cfg.equip) : '<h3 style="margin-top:18px">Equipo disponible</h3><div class="chips qr-chips">'+EQUIPS.map(([k,l])=>'<button class="chip '+(cfg.equip.includes(k)?'on':'')+'" data-eq="'+k+'" aria-pressed="'+cfg.equip.includes(k)+'">'+l+'</button>').join('')+'</div>')+
      '<div class="note" style="margin-top:16px">Objetivo: <b>'+esc(goalLabel(S.goal.type))+'</b> · Nivel: <b>'+esc(S.profile.level||'principiante')+'</b><br>'+(online?'La IA preparará ejercicios, series, descansos, calentamiento y vuelta a la calma.':'Se creará automáticamente sin conexión con ejercicios de la biblioteca.')+'</div>';
    footer.innerHTML='<button class="btn primary block" id="qrGo">✨ Crear mi rutina</button>';
    $$('[data-time]',body).forEach(b=>b.onclick=()=>{syncCustom();if(b.dataset.time==='custom')custom=true;else{custom=false;cfg.minutes=+b.dataset.time;}config();});
    $$('[data-focus]',body).forEach(b=>b.onclick=()=>{syncCustom();const f=b.dataset.focus;cfg.focus=cfg.focus.includes(f)?cfg.focus.filter(x=>x!==f):[...cfg.focus,f];config();});
    if(window.FitIAParts)FitIAParts.bind(body,cfg,()=>{syncCustom();config();});
    if(window.FitIALib)FitIALib.bindSelector('qrEquip',sel=>{syncCustom();cfg.equip=sel;});
    $$('[data-eq]',body).forEach(b=>b.onclick=()=>{
      syncCustom();const k=b.dataset.eq;
      if(cfg.equip.includes(k))cfg.equip=cfg.equip.filter(x=>x!==k);
      else if(k==='nada')cfg.equip=['nada'];
      else cfg.equip=[...cfg.equip.filter(x=>x!=='nada'),k];
      config();
    });
    $('#qrGo',footer).onclick=generate;
  };
  const syncCustom=()=>{const c=$('#qrCustom',body);if(c)cfg.minutes=c.value===''?'':num(c.value);};
  const generate=async()=>{
    syncCustom();
    if(!Number.isInteger(Number(cfg.minutes))||num(cfg.minutes)<5||num(cfg.minutes)>120){toast('Elige un tiempo de 5 a 120 minutos');return;}
    if(!cfg.focus.length){toast('Elige al menos una cosa para entrenar');return;}
    cfg.minutes=Number(cfg.minutes);
    if(window.FitIALib)cfg.xlStrict=true;
    S.quickPrefs=copyData(cfg);save();requestPersistence();
    body.innerHTML='<div class="empty" style="padding:45px 10px"><div style="font-size:36px;margin-bottom:12px">✨</div><b>Preparando tu rutina…</b><p class="small">Adaptándola a '+cfg.minutes+' minutos y a tu perfil.</p></div>';
    footer.innerHTML='';
    const generated=await qrGenerate(cfg);
    if(closed)return;
    r=generated;saved=false;result();
  };
  const collect=()=>{
    if(!validateLog(sh.el))return false;
    r.name=$('#qrName',body).value.trim()||'Mi rutina';
    r.warmup=$('#qrWarm',body).value.trim();r.cooldown=$('#qrCool',body).value.trim();
    for(const e of r.exercises){
      if(num(e.sets)<1||num(e.sets)>100){toast('Revisa las series de '+e.name);return false;}
      if((e.type==='time'||e.type==='rounds')&&!positive(e.time)){toast('Indica el tiempo de '+e.name);return false;}
      e.sets=Math.round(num(e.sets));
    }
    if(!r.exercises.length){toast('Agrega al menos un ejercicio');return false;}
    return true;
  };
  const result=()=>{
    if(window.FitIABlocks&&FitIABlocks.ensure)FitIABlocks.ensure(r);
    const total=qrTotal(r);
    body.innerHTML='<div class="qr-summary"><span class="tag">'+esc(r.source==='ai'?'✨ Creada con IA':'⚙️ Generada sin conexión')+'</span><b id="qrTotal">~'+total+' min</b><span class="small muted">Objetivo: '+r.targetMin+' min</span></div>'+
      (r.fallback?'<p class="small muted">'+esc(r.fallback)+'</p>':'')+
      '<label class="f">Nombre</label><input class="inp" id="qrName" value="'+esc(r.name)+'">'+
      '<div class="card tight" style="margin-top:12px"><label class="lf"><span>🔥 Calentamiento · '+(r.multi?fmtDur(FitIABlocks.blocks(r).filter(b=>b.part==='warm').reduce((s,b)=>s+b.sec,0)):r.warmupMin+' min')+'</span><textarea class="inp log-note" id="qrWarm" rows="2">'+esc(r.warmup)+'</textarea></label></div>'+
      '<p class="small muted" style="margin:12px 0 8px">Puedes cambiar cualquier dato antes de empezar.</p>'+
      r.exercises.map((e,i)=>{
        const timed=e.type==='time'||e.type==='rounds';
        let blockHead='';
        if(r.multi&&(i===0||r.exercises[i-1].mb!==e.mb)) {
          const bs=FitIABlocks.blocks(r),bi=bs.findIndex(b=>b.entries.some(x=>x.e===e));
          if(bi>=0)blockHead='<h3 class="cx-block" data-mb="'+bi+'">'+esc((bi+1)+'. '+bs[bi].title)+' · '+(bs[bi].sec%60===0?(bs[bi].sec/60)+' min':fmtDur(bs[bi].sec))+'</h3>';
        }
        return blockHead+'<div class="card tight qr-ex" data-q="'+i+'"><div class="between"><b class="fi-title">'+(window.FitIAImages?FitIAImages.html(e.name,'sm'):'')+(i+1)+'. '+esc(e.name)+'</b><div class="row" style="gap:4px">'+
          '<button class="icon-btn" data-qact="up" aria-label="Subir" '+(i===0?'disabled':'')+'>↑</button><button class="icon-btn" data-qact="down" aria-label="Bajar" '+(i===r.exercises.length-1?'disabled':'')+'>↓</button><button class="icon-btn" data-qact="swap" aria-label="Cambiar ejercicio">↻</button><button class="icon-btn" data-qact="remove" aria-label="Quitar">✕</button></div></div>'+
          '<div class="log-grid">'+lf(e.type==='rounds'?'Rounds':'Series','sets',e.sets,'number','min="1" max="100" step="1"')+
          (timed?lf(e.type==='rounds'?'Segundos por round':'Segundos por serie','time',e.time,'number','min="1"'):e.type==='distance'?lf('Distancia (m)','dist',e.dist,'number'):lf('Repeticiones','reps',e.reps,'text'))+
          lf('Descanso (s)','rest',e.rest,'number')+lf('Peso (kg)','kg',e.kg||'','number','placeholder="0"')+'</div>'+
          '<label class="lf" style="margin-top:8px"><span>Notas'+(e.rpe?' · RPE '+esc(e.rpe):'')+'</span><input class="inp" data-qnote value="'+esc(e.notes||'')+'"></label>'+(window.FitIABlocks&&FitIABlocks.cuesHtml?'<div class="small muted">'+(e.repHint?esc(e.repHint):'')+'</div>'+FitIABlocks.cuesHtml(e.name):'')+'</div>';
      }).join('')+
      '<button class="btn block" id="qrAdd" style="margin-bottom:12px">＋ Agregar ejercicio</button>'+
      '<div class="card tight"><label class="lf"><span>🧘 Enfriamiento · '+(r.multi?fmtDur(FitIABlocks.blocks(r).filter(b=>b.part==='cool').reduce((s,b)=>s+b.sec,0)):r.cooldownMin+' min')+'</span><textarea class="inp log-note" id="qrCool" rows="2">'+esc(r.cooldown)+'</textarea></label></div>'+
      '<p class="note" style="margin-top:12px">'+(qrSafe()?'Entrena con técnica, toma agua y descansa. Si usas pesas, hazlo con supervisión de un adulto o entrenador. ':'')+'Si algo te duele, detente.</p>'+
      '<div class="row wrap-row"><button class="btn block" id="qrAgain">↻ Generar otra</button><button class="btn block" id="qrBack">Cambiar opciones</button></div>';
    footer.innerHTML='<button class="btn block" id="qrSave">'+(saved?'✓ Actualizar':'💾 Guardar')+'</button><button class="btn primary block" id="qrStart">▶ Entrenar ahora</button>';
    const syncText=()=>{r.name=$('#qrName',body).value;r.warmup=$('#qrWarm',body).value;r.cooldown=$('#qrCool',body).value;};
    body.oninput=ev=>{
      const c=ev.target.closest('[data-q]');if(!c)return;
      const e=r.exercises[+c.dataset.q],t=ev.target;
      if(t.hasAttribute('data-qnote'))e.notes=t.value;
      else if(t.dataset.f){
        const f=t.dataset.f;e[f]=f==='reps'?t.value:t.value===''?'':positive(t.value);
        if(f==='time')e.timeUnit='s';
      }
      $('#qrTotal',body).textContent='~'+qrTotal(r)+' min';
    };
    body.onclick=ev=>{
      const b=ev.target.closest('[data-qact]');if(!b)return;
      syncText();const i=+b.closest('[data-q]').dataset.q,a=b.dataset.qact;
      const move=(j)=>{
        const x=r.exercises[i],y=r.exercises[j];
        if(r.multi){
          for(const k of ['mb','mbName','mbType']){const v=x[k];x[k]=y[k];y[k]=v;}
        }
        [r.exercises[i],r.exercises[j]]=[y,x];
      };
      if(a==='up'&&i>0)move(i-1);
      if(a==='down'&&i<r.exercises.length-1)move(i+1);
      if(a==='remove')r.exercises.splice(i,1);
      if(r.multi&&a==='remove')FitIABlocks.refit(r,{...r.cfg,minutes:r.targetMin});
      if(a==='swap'&&window.FitIABlocks&&FitIABlocks.swapSheet){
        if(!r.cfg)r.cfg={...cfg,xlStrict:true};
        FitIABlocks.swapSheet(r,'main',i,()=>{if(S.routines.some(x=>x.id===r.id))saved=true;const scroll=body.scrollTop;result();body.scrollTop=scroll;});
        return;
      }
      if(a==='swap'){
        const old=r.exercises[i],f=old.focus||cfg.focus[0];
        const e=qrPick(f,cfg,new Set(r.exercises.map(x=>x.name)));
        if(r.multi){if(!FitIACoach.swapMulti(r,i))toast('No hay otro ejercicio disponible para este bloque');result();return;}
        if(!e){toast('No hay otro ejercicio disponible para esta categoría');return;}
        r.exercises[i]={...qrMake(e,f),sets:old.sets};
        qrBaseUnits(r.exercises[i]);
      }
      const scroll=body.scrollTop;result();body.scrollTop=scroll;
    };
    $('#qrAdd',body).onclick=()=>{syncText();pickExercise(name=>{r.exercises.push(newExercise(name));result();});};
    $('#qrAgain',body).onclick=generate;
    $('#qrBack',body).onclick=()=>{body.oninput=null;body.onclick=null;config();};
    const saveRoutine=()=>{
      const clean=copyData(r);delete clean.fallback;
      const i=S.routines.findIndex(x=>x.id===clean.id);
      if(i>=0)S.routines[i]=clean;else S.routines.push(clean);
      save();saved=true;
    };
    $('#qrSave',footer).onclick=()=>{
      if(!collect())return;saveRoutine();sh.close();R_TAB='mias';go('rutinas');toast('Rutina guardada');
    };
    $('#qrStart',footer).onclick=async()=>{
      if(!collect())return;
      if(TRAIN){
        if(!(await confirmBox('Tienes un entrenamiento sin terminar. ¿Descartarlo y empezar esta rutina?','Empezar esta rutina')))return;
        stopWork();TRAIN=null;$('#trainScreen')?.remove();
      }
      const clean=copyData(r);delete clean.fallback;
      // Permite conservar la rutina generada desde el entrenamiento si la guardó antes.
      if(saved)saveRoutine();
      sh.close();startTraining(clean.id,clean);
    };
    body.scrollTop=0;
  };
  config();
}
function qrBaseUnits(e){if(e.type==='time'||e.type==='rounds')e.timeUnit=e.time>=60&&e.time%60===0?'min':'s';}

/* ===================== persistencia y respaldos ===================== */
let BACKUP_PERSISTED = false;
function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      return navigator.storage.persist().then(ok => {
        BACKUP_PERSISTED = !!ok;
        updateStorageLabels();
        return !!ok;
      }).catch(() => false);
    }
  } catch (e) { }
  return Promise.resolve(false);
}
const LOCAL_MIRROR = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const rq = indexedDB.open('fitia-respaldo', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('state');
      rq.onsuccess = () => { this.db = rq.result; res(this.db); };
      rq.onerror = () => rej(rq.error);
    });
  },
  async run(mode, value) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('state', mode);
      const st = tx.objectStore('state');
      const rq = mode === 'readonly' ? st.get('current') : value === null ? st.delete('current') : st.put(value, 'current');
      tx.oncomplete = () => res(rq.result);
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
  }
};
let mirrorTimer = null, mirrorReady = false;
function scheduleMirror() {
  if (!mirrorReady) return;
  clearTimeout(mirrorTimer);
  mirrorTimer = setTimeout(flushMirror, 300);
}
function flushMirror() {
  clearTimeout(mirrorTimer); mirrorTimer = null;
  if (!mirrorReady) return Promise.resolve();
  try { return LOCAL_MIRROR.run('readwrite', copyData(S)).catch(e => console.warn('Respaldo local', e)); }
  catch (e) { console.warn(e); return Promise.resolve(); }
}
async function initPersistence() {
  try {
    let raw = null, corrupt = false;
    try { raw = localStorage.getItem(LS_KEY); if (raw) JSON.parse(raw); } catch (e) { corrupt = true; }
    if (!raw || corrupt) {
      const backup = await LOCAL_MIRROR.run('readonly');
      // No sobrescribe cambios que el usuario haya hecho durante el arranque.
      if (backup && !S.onboarded) {
        S = migrateWorkouts(merge(DEFAULTS(), backup));
        PLAN_CFG.level = S.profile.level || 'principiante';
        closeAllSheets();
        save(); render();
        toast('Se recuperaron tus datos guardados');
      }
    }
  } catch (e) { console.warn('Respaldo local', e); }
  mirrorReady = true;
  if (!S.backup) {
    S.backup = { since: Date.now(), last: null, snooze: 0, photos: true };
    // Para quienes ya usaban FitIA, toma en cuenta su actividad anterior.
    const dates = [...S.workouts.map(w => w.d), ...Object.keys(S.foods || {})].filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
    if (dates.length) S.backup.since = Math.min(Date.now(), parseD(dates[0]).getTime());
    if (S.onboarded) save();
  }
  await flushMirror();
  requestPersistence();
  if (S.onboarded && TAB === 'hoy') render();
  let interacted = false;
  document.addEventListener('pointerdown', () => {
    if (interacted) return;
    interacted = true;
    if (!BACKUP_PERSISTED) requestPersistence();
  }, { once: true, capture: true });
}
window.addEventListener('pagehide', () => { if (mirrorTimer) flushMirror(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && mirrorTimer) flushMirror(); });

function backupDate(ts) {
  if (!ts) return 'Aún no has guardado un respaldo';
  return 'Último respaldo: ' + fmtDate(dkey(new Date(ts))) + ' (' + new Date(ts).toLocaleDateString('es-MX', { day:'numeric', month:'short', year:'numeric' }) + ')';
}
function updateStorageLabels() {
  $$('[data-storage-status]').forEach(el => {
    el.textContent = BACKUP_PERSISTED ? 'Protección de almacenamiento permanente activada.' : 'Guarda respaldos para proteger tus datos si cambias de teléfono o borras el navegador.';
  });
  $$('[data-backup-last]').forEach(el => { el.textContent = backupDate(S.backup?.last); });
}
function backupSettingsHtml() {
  return '<div class="card tight backup-card"><div style="color:var(--acc);font-weight:800">✓ Tus datos se guardan en este teléfono</div>' +
    '<p class="small muted" style="margin:6px 0"><span data-storage-status>' + (BACKUP_PERSISTED ? 'Protección de almacenamiento permanente activada.' : 'Guarda respaldos para proteger tus datos si cambias de teléfono o borras el navegador.') + '</span></p>' +
    '<p class="small muted" data-backup-last style="margin:0 0 10px">' + esc(backupDate(S.backup?.last)) + '</p>' +
    '<label class="row small" style="margin:10px 0;gap:8px"><input type="checkbox" data-backup-photos ' + (S.backup?.photos === false ? '' : 'checked') + '> Incluir fotos de progreso en el respaldo</label>' +
    '<div class="grid2"><button class="btn primary" data-backup-save>💾 Guardar respaldo</button><label class="btn" style="position:relative;overflow:hidden">⬆️ Restaurar respaldo<input type="file" accept="application/json,.json" data-backup-restore hidden></label></div>' +
    '<button class="link" data-backup-download style="margin-top:10px">Descargar respaldo como archivo</button>' +
    '<p class="small muted" style="margin:8px 0 0">El respaldo es un archivo JSON. No incluye tus claves de IA ni tu código de sincronización.</p></div>';
}
function backupMeta() {
  if (!S.backup) S.backup = { since:Date.now(), last:null, snooze:0, photos:true };
  return S.backup;
}
function blobToDataURL(blob) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
}
let backupBusy = false;
async function exportData(mode = 'share') {
  if (backupBusy) return;
  backupBusy = true;
  try {
    const meta = backupMeta(), include = meta.photos !== false;
    let photos = [];
    if (include) {
      try {
        photos = await IDB.all();
        photos = await Promise.all(photos.map(async p => ({ ...p, data: p.data instanceof Blob ? await blobToDataURL(p.data) : p.data })));
      } catch (e) {
        toast('No se pudieron leer las fotos. Inténtalo de nuevo o desmarca incluir fotos.'); return;
      }
    }
    const now = Date.now();
    const data = copyData(S);
    // La clave se guarda por separado; nunca debe formar parte del respaldo.
    ['apiKey','apikey','openaiKey','key','fitia_openai_key','fitia_fdc_key','geminiKey','fitia_gemini_key'].forEach(k => { delete data[k]; });
    const payload = { app:'FitIA', version:APP_VERSION, exported:new Date(now).toISOString(), data, photosIncluded:include, photos };
    const name = 'fitia-respaldo-' + dkey() + '.json';
    const blob = new Blob([JSON.stringify(payload)], { type:'application/json' });
    let shared = false;
    if (mode !== 'download' && navigator.share && typeof File !== 'undefined') {
      const file = new File([blob], name, { type:'application/json' });
      let can = false;
      try { can = !!(navigator.canShare && navigator.canShare({ files:[file] })); } catch (e) { }
      if (can) {
        try {
          await navigator.share({ files:[file], title:'Respaldo de FitIA' });
          shared = true;
        } catch (e) {
          if (e && e.name === 'AbortError') return;
          // Si el navegador no permite compartir, descarga el archivo.
        }
      }
    }
    if (!shared) downloadBlob(blob, name);
    backupMeta().last = now;
    backupMeta().snooze = 0;
    save(); updateStorageLabels(); render();
    toast(shared ? 'Respaldo compartido' : 'Respaldo descargado');
  } catch (e) {
    toast('No se pudo guardar el respaldo'); console.warn(e);
  } finally { backupBusy = false; }
}
function importData(e) {
  const input = e.target, f = input.files[0]; if (!f) return;
  const rd = new FileReader();
  input.value = '';
  rd.onload = async () => {
    let j, data, restored, photos;
    try {
      j = JSON.parse(rd.result);
      data = j && (j.data || j);
      if (!data || typeof data !== 'object' || !data.profile || typeof data.profile !== 'object') throw new Error('formato');
      for (const k of ['routines','workouts','weights']) if (data[k] !== undefined && !Array.isArray(data[k])) throw new Error('formato');
      photos = Array.isArray(j.photos) ? j.photos : [];
      if (photos.some(p => !p || !p.id || !p.d || typeof p.data !== 'string')) throw new Error('fotos');
      restored = migrateWorkouts(merge(DEFAULTS(), copyData(data)));
    } catch (err) { toast('El archivo no es un respaldo válido de FitIA'); return; }
    const when = j.exported && !isNaN(new Date(j.exported)) ? ' del ' + new Date(j.exported).toLocaleDateString('es-MX') : '';
    if (!(await confirmBox('¿Restaurar este respaldo' + esc(when) + '? Se reemplazarán los datos actuales de FitIA.', 'Restaurar'))) return;
    try {
      const replacePhotos = Array.isArray(j.photos) && j.photosIncluded !== false;
      const previousRaw = localStorage.getItem(LS_KEY);
      localStorage.setItem(LS_KEY, JSON.stringify(restored));
      try {
      if (replacePhotos) {
        const db = await IDB.open();
        await new Promise((res, rej) => {
          const tx = db.transaction('photos','readwrite');
          const st = tx.objectStore('photos');
          st.clear(); photos.forEach(p => st.put(p));
          tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
        });
      }
      } catch (err) {
        if (previousRaw === null) localStorage.removeItem(LS_KEY); else localStorage.setItem(LS_KEY, previousRaw);
        throw err;
      }
      S = restored; if (window.FitIARecoverTrain) { FitIARecoverTrain.reset(); }
      await flushMirror();
      closeAllSheets(); render(); requestPersistence(); toast('Respaldo restaurado');
    } catch (err) { console.warn(err); toast('Hubo un problema al restaurar el respaldo'); }
  };
  rd.onerror = () => toast('No se pudo leer el archivo');
  rd.readAsText(f);
}
function backupReminderHtml() {
  const b = S.backup;
  if (!S.onboarded || !b) return '';
  const now = Date.now(), week = 7 * 24 * 60 * 60 * 1000;
  if (now - (b.last || b.since || now) < week || now < (b.snooze || 0)) return '';
  return '<div class="card tight backup-reminder"><div class="between"><b>💾 Guarda un respaldo</b><button class="link" data-backup-later>Más tarde</button></div>' +
    '<p class="small muted" style="margin:6px 0 10px">Tus datos se guardan en este teléfono. Un respaldo semanal te ayuda a recuperarlos si lo cambias o lo pierdes.</p>' +
    '<div class="row"><button class="btn sm primary" data-backup-save>Guardar respaldo</button><button class="btn sm" data-act="open-settings">Opciones</button></div></div>';
}
document.addEventListener('click', ev => {
  const saveBtn = ev.target.closest('[data-backup-save]');
  if (saveBtn) { exportData('share'); return; }
  if (ev.target.closest('[data-backup-download]')) { exportData('download'); return; }
  if (ev.target.closest('[data-backup-later]')) {
    backupMeta().snooze = Date.now() + 24 * 60 * 60 * 1000; save(); render();
  }
});
document.addEventListener('change', ev => {
  if (ev.target.matches('[data-backup-photos]')) {
    backupMeta().photos = ev.target.checked;
    $$('[data-backup-photos]').forEach(c => c.checked = ev.target.checked);
    save();
  }
  if (ev.target.matches('[data-backup-restore]')) importData(ev);
});

/* ===================== inicio ===================== */
function updateOnline() { $('#offlineBadge').classList.toggle('hidden', isOnline()); }
window.addEventListener('online', updateOnline); window.addEventListener('offline', updateOnline);
applyTheme(); updateOnline();
PLAN_CFG.level = S.profile.level || 'principiante';
render();
if (TAB === 'progreso' && P_TAB === 'fotos') renderPhotos();
const _render = render;
render = function () { _render(); if (TAB === 'progreso' && P_TAB === 'fotos') renderPhotos(); if (TAB === 'ia' && IA_TAB === 'coach') { const c = $('#chat'); if (c) c.scrollIntoView({ block: 'end' }); } };

initPersistence();
let fitiaReloading = false;
function fitiaReloadOnce(version, force = false) {
  if (fitiaReloading) return;
  if (!force && version && version === APP_VERSION) return;
  const key = 'fitia_reload_' + (version || 'new');
  if (!force) {
    try {
      const last = Number(sessionStorage.getItem(key) || 0);
      if (last && Date.now() - last < 60000) return;
    } catch (_) {}
  }
  fitiaReloading = true;
  const reload = () => {
    try { sessionStorage.setItem(key, String(Date.now())); } catch (_) {}
    save();
    location.reload();
  };
  // No interrumpir un entrenamiento en curso por una actualización automática.
  if (!force && typeof TRAIN !== 'undefined' && TRAIN) {
    const timer = setInterval(() => { if (!TRAIN) { clearInterval(timer); reload(); } }, 2000);
    return;
  }
  reload();
}

let fitiaChecking = null;
async function fitiaCheckUpdate() {
  if (!('serviceWorker' in navigator)) return null;
  if (fitiaChecking) return fitiaChecking;
  fitiaChecking = (async () => {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    await reg.update();
    if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    return reg;
  })();
  try { return await fitiaChecking; } finally { fitiaChecking = null; }
}

async function fitiaForceUpdate(btn) {
  if (btn) { btn.disabled = true; btn.textContent = 'Buscando actualización…'; }
  try {
    const res = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('network');
    const data = await res.json();
    save();
    fitiaReloading = true;
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
      await reg.update();
      const w = reg.installing || reg.waiting;
      if (w) {
        if (w.state === 'installed') w.postMessage({ type: 'SKIP_WAITING' });
        await new Promise(resolve => {
          const t = setTimeout(resolve, 8000);
          w.addEventListener('statechange', () => {
            if (w.state === 'installed') w.postMessage({ type: 'SKIP_WAITING' });
            if (w.state === 'activated' || w.state === 'redundant') { clearTimeout(t); resolve(); }
          });
        });
      }
    }
    if ('caches' in window) {
      const ks = await caches.keys();
      await Promise.all(ks.map(k => caches.delete(k)));
    }
    const c = await caches.open('fitia-v' + data.version);
    const files = ['./index.html', ...[...document.querySelectorAll('script[src]')].map(x => x.getAttribute('src')), './styles.css', './version.json'];
    await Promise.all(files.map(async f => {
      try {
        const r = await fetch(f, { cache: 'reload' });
        if (r.ok) await c.put(new URL(f, location.href).href, r);
      } catch (_) {}
    }));
    location.reload();
  } catch (e) {
    fitiaReloading = false;
    if (btn) { btn.disabled = false; btn.textContent = '↻ Buscar actualización'; }
    toast('No se pudo buscar la actualización. Revisa tu conexión e inténtalo de nuevo.');
  }
}

if ('serviceWorker' in navigator) {
  let fitiaHadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('message', ev => {
    if (ev.data && ev.data.type === 'FITIA_UPDATED') fitiaReloadOnce(ev.data.version);
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!fitiaHadController) { fitiaHadController = true; return; }
    if (fitiaReloading) return;
    fetch('./version.json?t=' + Date.now(), { cache: 'no-store' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d && d.version !== APP_VERSION) fitiaReloadOnce(d.version); })
      .catch(() => {});
  });
  window.addEventListener('load', () => {
    fitiaCheckUpdate().catch(e => console.warn('SW', e));
  });
  const checkAgain = () => {
    if (document.visibilityState !== 'visible' || navigator.onLine === false) return;
    fitiaCheckUpdate().then(async () => {
      const r = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
      if (r.ok) {
        const d = await r.json();
        if (d.version && d.version !== APP_VERSION) {
          // El service worker nuevo avisará al activarse.
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    }).catch(() => {});
  };
  document.addEventListener('visibilitychange', checkAgain);
  window.addEventListener('pageshow', ev => { if (ev.persisted) checkAgain(); });
  window.addEventListener('online', checkAgain);
}

let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });
