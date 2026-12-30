'use strict';
/* ===================== FitIA · app ===================== */
const APP_VERSION = '1.0.0';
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
function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { toast('No se pudo guardar: almacenamiento lleno'); } }
const getKey = () => { try { return localStorage.getItem(LS_APIKEY) || ''; } catch (e) { return ''; } };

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
function speak(text) {
  if (!S.settings.voice || !('speechSynthesis' in window)) return;
  try { const u = new SpeechSynthesisUtterance(text); u.lang = 'es-MX'; const v = speechSynthesis.getVoices().find(v => /es[-_]MX/i.test(v.lang)) || speechSynthesis.getVoices().find(v => /^es/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { }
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
function calc() {
  const p = S.profile;
  const age = num(p.age, 15), w = num(p.weight, 63), h = num(p.height, 170), sex = p.sex || 'm';
  const bmi = w / Math.pow(h / 100, 2);
  const bmr = 10 * w + 6.25 * h - 5 * age + (sex === 'f' ? -161 : 5);
  const tdee = bmr * num(p.activity, 1.55);
  const teen = age < 18;
  const floor = Math.max(bmr, teen ? (sex === 'f' ? 1600 : 1800) : (sex === 'f' ? 1400 : 1600));
  let target = tdee, note = '';
  const g = S.goal.type;
  if (g === 'bajar') {
    const want = tdee * 0.85; // déficit moderado del 15%
    target = Math.max(want, Math.min(floor, tdee));
    if (target > want + 1) note = 'Ajustamos tu objetivo para que no baje del mínimo seguro para tu edad y tu metabolismo.';
    if (tdee <= floor) note = 'Tu gasto estimado ya está en el mínimo seguro, así que tu objetivo se queda en mantenimiento. Enfócate en comer bien y moverte.';
  } else if (g === 'musculo') target = tdee * 1.1;
  target = Math.round(target / 10) * 10;
  // macros
  let prot = (g === 'bajar' ? 1.8 : g === 'musculo' ? 1.7 : 1.5) * w;
  let fat = Math.max(0.8 * w, target * 0.25 / 9);
  let carbs = (target - prot * 4 - fat * 9) / 4;
  if (carbs < 0) { carbs = 0; }
  return { age, w, h, sex, teen, bmi, bmr, tdee, floor, target, prot: r0(prot), fat: r0(fat), carbs: r0(carbs), note };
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
function activeDay(d) { return dayFoods(d).length > 0 || S.workouts.some(w => w.d === d) || (S.water[d] || 0) > 0 || S.weights.some(w => w.d === d); }
function streak() {
  let d = dkey(), n = 0;
  if (!activeDay(d)) d = addDays(d, -1);
  while (activeDay(d)) { n++; d = addDays(d, -1); }
  return n;
}

/* PRs */
function personalRecords() {
  const pr = {};
  S.workouts.forEach(w => (w.exercises || []).forEach(ex => (ex.sets || []).forEach(s => {
    if (!s.done) return;
    const kg = num(s.kg), reps = num(s.reps);
    const score = kg > 0 ? kg * (1 + reps / 30) : reps; // 1RM estimado (Epley) o reps
    if (!pr[ex.name] || score > pr[ex.name].score) pr[ex.name] = { score, kg, reps, d: w.d, e1rm: kg > 0 ? r1(kg * (1 + reps / 30)) : 0 };
  })));
  return pr;
}
function exerciseHistory(name) {
  const out = [];
  S.workouts.slice().sort((a, b) => a.d.localeCompare(b.d)).forEach(w => (w.exercises || []).forEach(ex => {
    if (ex.name !== name) return;
    let best = 0;
    (ex.sets || []).forEach(s => { if (!s.done) return; const v = num(s.kg) > 0 ? num(s.kg) * (1 + num(s.reps) / 30) : num(s.reps); best = Math.max(best, v); });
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
  const fn = { hoy: viewHoy, comida: viewComida, rutinas: viewRutinas, ia: viewIA, progreso: viewProgreso }[TAB] || viewHoy;
  view().innerHTML = '<div class="screen">' + fn() + '</div>';
  if (!S.onboarded) showOnboarding(); else $('#onb')?.remove();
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
  const left = c.target - t.kcal;
  const pct = c.target ? t.kcal / c.target : 0;
  return '<div class="card hero"><div class="rings"><div class="ring-wrap">' + ringSvg(pct, 150, 13, pct > 1.05 ? 'var(--orange)' : 'var(--acc)') +
    '<div class="ring-center"><b>' + r0(Math.abs(left)) + '</b><span>' + (left >= 0 ? 'kcal restantes' : 'kcal de más') + '</span></div></div>' +
    '<div class="macros">' + macroBar('Proteína', t.p, c.prot, 'var(--pink)') + macroBar('Carbs', t.c, c.carbs, 'var(--blue)') + macroBar('Grasa', t.f, c.fat, 'var(--orange)') +
    '<div class="small muted" style="margin-top:2px">' + r0(t.kcal) + ' consumidas · meta ' + c.target + (burned ? ' · 🔥 ' + r0(burned) + ' quemadas' : '') + '</div></div></div>' +
    (compact ? '' : '<hr class="sep"><div class="grid3"><div class="stat"><b>' + r1(t.fi) + ' g</b><span>Fibra</span></div><div class="stat"><b>' + r1(t.az) + ' g</b><span>Azúcar</span></div><div class="stat"><b>' + r0(t.na) + ' mg</b><span>Sodio</span></div></div>') + '</div>';
}
function waterCard(d) {
  const ml = S.water[d] || 0, goal = S.waterGoal || 2000, cups = Math.round(goal / 250), done = Math.floor(ml / 250);
  let c = '';
  for (let i = 0; i < Math.max(cups, done); i++) c += '<button data-act="water-cup" data-i="' + (i + 1) + '" class="' + (i < done ? 'on' : '') + '">💧</button>';
  return '<div class="card"><div class="between"><h3>💧 Agua</h3><span class="small muted">' + ml + ' / ' + goal + ' ml</span></div><div class="bar" style="margin:8px 0 10px"><i style="width:' + clamp(ml / goal * 100, 0, 100) + '%;background:var(--blue)"></i></div><div class="water-cups">' + c + '</div><div class="row" style="margin-top:10px"><button class="btn sm" data-act="water-add" data-ml="250">+1 vaso (250 ml)</button><button class="btn sm" data-act="water-add" data-ml="500">+500 ml</button><button class="btn sm ghost" data-act="water-add" data-ml="-250">−</button></div></div>';
}
function viewHoy() {
  const d = dkey(); const p = S.profile; const st = streak();
  const todayW = S.workouts.filter(w => w.d === d);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const nextRoutine = S.routines[0];
  let h = '<div class="between"><div><h1>' + greet + (p.name ? ', ' + esc(p.name) : '') + ' 👋</h1><p class="sub">' + DAYS_ES[new Date().getDay()] + ' ' + new Date().getDate() + ' de ' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][new Date().getMonth()] + ' · Objetivo: ' + goalLabel(S.goal.type) + '</p></div><div class="stat" style="min-width:64px"><b>🔥 ' + st + '</b><span>racha</span></div></div>';
  h += profileBanner();
  h += summaryCard(d);
  h += '<div class="quick"><button data-act="food-add" data-meal="' + defaultMeal() + '"><span class="e">🍽️</span>Comida</button><button data-act="train-pick"><span class="e">▶️</span>Entrenar</button><button data-act="open-timer"><span class="e">⏱️</span>Timer</button><button data-act="open-combos"><span class="e">🥊</span>Combos</button></div>';
  h += waterCard(d);
  h += '<div class="card"><div class="between"><h3>🏋️ Entrenamiento de hoy</h3><button class="link" data-act="tab" data-tab="rutinas">Ver rutinas</button></div>';
  if (todayW.length) h += '<div class="list">' + todayW.map(w => '<div class="item"><div class="ico">✅</div><div class="grow"><b>' + esc(w.name) + '</b><span>' + w.minutes + ' min · ' + (w.exercises || []).length + ' ejercicios</span></div><div class="kcal">' + r0(w.kcal) + '<small>kcal</small></div></div>').join('') + '</div>';
  else h += '<div class="empty">Todavía no registras entreno hoy.</div>' + (nextRoutine ? '<button class="btn primary block" data-act="train-start" data-id="' + nextRoutine.id + '">▶️ Entrenar ahora: ' + esc(nextRoutine.name) + '</button>' : '<button class="btn block" data-act="tab" data-tab="rutinas">Crear mi primera rutina</button>');
  h += '</div>';
  h += '<div class="grid2"><div class="card tight"><div class="between"><h3>😴 Sueño</h3></div><div style="font-size:22px;font-weight:800;margin:6px 0">' + (S.sleep[d] ? S.sleep[d] + ' h' : '—') + '</div><button class="btn sm block" data-act="log-sleep">Registrar</button></div><div class="card tight"><div class="between"><h3>👟 Pasos</h3></div><div style="font-size:22px;font-weight:800;margin:6px 0">' + (S.steps[d] ? num(S.steps[d]).toLocaleString('es-MX') : '—') + '</div><button class="btn sm block" data-act="log-steps">Registrar</button></div></div>';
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
  let h = '<h1>Comida</h1><p class="sub">Registra lo que comes con foto, código de barras, texto o búsqueda.</p>' + dateBar();
  h += summaryCard(d);
  h += '<div class="quick"><button data-act="food-photo"><span class="e">📸</span>Foto IA</button><button data-act="food-barcode"><span class="e">🏷️</span>Código</button><button data-act="food-text"><span class="e">✍️</span>Escribir</button><button data-act="food-search"><span class="e">🔎</span>Buscar</button></div>';
  h += '<div class="row" style="margin-bottom:12px;flex-wrap:wrap"><button class="btn sm" data-act="food-manual">＋ Manual</button><button class="btn sm" data-act="copy-meal">📋 Copiar comida/día</button><button class="btn sm" data-act="my-foods">⭐ Mis alimentos</button><button class="btn sm" data-act="day-analysis">✨ ¿Cómo comí?</button></div>';
  MEALS.forEach(([k, name, e]) => {
    const items = dayFoods(d).filter(x => x.meal === k);
    const kc = items.reduce((a, x) => a + num(x.kcal), 0);
    h += '<div class="card"><div class="meal-head"><div class="t"><span>' + e + '</span>' + name + '</div><div class="row"><span class="small muted">' + r0(kc) + ' kcal</span><button class="icon-btn" style="width:32px;height:32px" data-act="food-add" data-meal="' + k + '">＋</button></div></div>';
    if (!items.length) h += '<div class="empty" style="padding:10px">Sin registros</div>';
    else h += '<div class="list">' + items.map(x => '<div class="item" data-act="food-edit" data-id="' + x.id + '"><div class="grow"><b>' + esc(x.name) + '</b><span>' + esc(x.portion || (x.grams ? x.grams + ' g' : '')) + ' · P ' + r1(x.p) + ' · C ' + r1(x.c) + ' · G ' + r1(x.f) + '</span></div><div class="kcal">' + r0(x.kcal) + '<small>kcal</small></div></div>').join('') + '</div>';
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
    '<button class="opt" data-act="food-barcode" data-meal="' + meal + '"><span class="e">🏷️</span><div>Código de barras<small>Productos empacados (Open Food Facts)</small></div></button>' +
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
  return '<div class="item" data-food="' + esc(f.n) + '"><div class="grow"><b>' + esc(f.n) + '</b><span>' + esc(f.u) + ' (' + f.g + ' g) · P ' + r1(m.p) + ' · C ' + r1(m.c) + ' · G ' + r1(m.f) + '</span></div><div class="kcal">' + r0(m.k) + '<small>kcal</small></div><button class="icon-btn" data-fav style="width:34px;height:34px">' + (fav ? '⭐' : '☆') + '</button></div>';
}
function toggleFav(n) { S.favorites = S.favorites.includes(n) ? S.favorites.filter(x => x !== n) : [n, ...S.favorites]; save(); }

/* portion */
function portionSheet(food, meal, editEntry) {
  const units = [['porcion', food.u + ' (' + food.g + ' g)'], ['g', 'gramos']];
  if (/taza/.test(food.u)) units.push(['taza', 'tazas (' + food.g / (food.u.startsWith('1/2') ? 0.5 : 1) + ' g)']);
  let qty = editEntry ? (editEntry.qty || 1) : 1, unit = editEntry ? (editEntry.unit || 'porcion') : 'porcion';
  if (editEntry && unit === 'g') qty = editEntry.grams;
  const gramsOf = () => unit === 'g' ? qty : unit === 'taza' ? qty * (food.g / (food.u.startsWith('1/2') ? 0.5 : 1)) : qty * food.g;
  const sh = openSheet(esc(food.n), '<div class="grid2"><div><label class="f">Cantidad</label><input class="inp" id="pq" type="number" inputmode="decimal" step="0.25" min="0" value="' + qty + '"></div><div><label class="f">Unidad</label><select class="inp" id="pu">' + units.map(u => '<option value="' + u[0] + '"' + (u[0] === unit ? ' selected' : '') + '>' + esc(u[1]) + '</option>').join('') + '</select></div></div>' +
    '<label class="f">Comida</label><div class="seg" id="pm">' + MEALS.map(m => '<button data-m="' + m[0] + '" class="' + (m[0] === (editEntry ? editEntry.meal : meal) ? 'on' : '') + '">' + m[1] + '</button>').join('') + '</div>' +
    '<div class="card" style="margin-top:14px" id="pcalc"></div><div class="small muted">Valores aproximados por cada 100 g: ' + food.k + ' kcal · P ' + food.p + ' · C ' + food.cb + ' · G ' + food.f + '</div>',
    { footer: (editEntry ? '<button class="btn danger" id="pdel">Eliminar</button>' : '') + '<button class="btn primary block" id="padd">' + (editEntry ? 'Guardar cambios' : 'Agregar') + '</button>' });
  let selMeal = editEntry ? editEntry.meal : meal;
  const draw = () => {
    qty = num($('#pq', sh.el).value, 0); unit = $('#pu', sh.el).value;
    const g = gramsOf(), m = scaleFood(food, g);
    $('#pcalc', sh.el).innerHTML = '<div class="between"><b>' + r0(g) + ' g</b><b style="font-size:22px">' + r0(m.kcal) + ' kcal</b></div><div class="grid3" style="margin-top:10px"><div class="stat"><b>' + r1(m.p) + '</b><span>Proteína</span></div><div class="stat"><b>' + r1(m.c) + '</b><span>Carbs</span></div><div class="stat"><b>' + r1(m.f) + '</b><span>Grasa</span></div></div><div class="grid3" style="margin-top:8px"><div class="stat"><b>' + r1(m.fi) + '</b><span>Fibra</span></div><div class="stat"><b>' + r1(m.az) + '</b><span>Azúcar</span></div><div class="stat"><b>' + r0(m.na) + '</b><span>Sodio mg</span></div></div>';
  };
  $('#pq', sh.el).oninput = draw; $('#pu', sh.el).onchange = draw;
  $$('#pm button', sh.el).forEach(b => b.onclick = () => { selMeal = b.dataset.m; $$('#pm button', sh.el).forEach(x => x.classList.toggle('on', x === b)); });
  $('#padd', sh.el).onclick = () => {
    const g = gramsOf(); if (g <= 0) { toast('Pon una cantidad'); return; }
    const label = unit === 'g' ? r0(g) + ' g' : unit === 'taza' ? qty + ' taza(s)' : qty + ' × ' + food.u;
    if (editEntry) { Object.assign(editEntry, entryFromFood(food, g, selMeal, label), { qty, unit, id: editEntry.id }); save(); }
    else addFoodEntry(SEL_DATE, { ...entryFromFood(food, g, selMeal, label), qty, unit });
    save(); closeAllSheets(); render(); toast(editEntry ? 'Actualizado' : 'Agregado a ' + mealName(selMeal));
  };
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
  if (entry) $('#mdel', sh.el).onclick = () => { S.foods[SEL_DATE] = dayFoods(SEL_DATE).filter(x => x.id !== entry.id); save(); closeAllSheets(); render(); };
}
function saveCustomFromEntry(o) {
  S.customFoods.push({ n: o.name, c: 'Míos', u: o.portion || '1 porción', g: 100, k: o.kcal, p: o.p, cb: o.c, f: o.f, fi: o.fi, az: o.az, na: o.na, custom: true, perPortion: true });
}

/* ===================== IA (OpenAI) ===================== */
const AI_MODEL = 'gpt-4o-mini';
async function aiChat(messages, opts = {}) {
  const key = getKey();
  if (!key) { const err = new Error('nokey'); err.code = 'nokey'; throw err; }
  if (!isOnline()) { const err = new Error('offline'); err.code = 'offline'; throw err; }
  const body = { model: AI_MODEL, messages, temperature: opts.temperature ?? 0.4 };
  if (opts.json) body.response_format = { type: 'json_object' };
  let res;
  try {
    res = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key }, body: JSON.stringify(body) });
  } catch (e) { const err = new Error('network'); err.code = 'network'; throw err; }
  if (!res.ok) {
    const err = new Error('http ' + res.status); err.code = res.status === 401 ? 'badkey' : res.status === 429 ? 'quota' : 'http'; err.status = res.status; throw err;
  }
  const j = await res.json();
  return j.choices?.[0]?.message?.content || '';
}
function aiErrorMsg(e) {
  if (e.code === 'nokey') return 'Para usar la IA agrega tu clave de OpenAI en Ajustes ⚙️. Mientras tanto puedes registrar a mano o buscar en la base de alimentos.';
  if (e.code === 'offline') return 'Estás sin conexión. La IA necesita internet; puedes registrar a mano o buscar en la base de alimentos.';
  if (e.code === 'badkey') return 'La clave de OpenAI no es válida. Revísala en Ajustes ⚙️.';
  if (e.code === 'quota') return 'OpenAI rechazó la solicitud por límite de uso o saldo. Revisa tu cuenta de OpenAI.';
  if (e.code === 'network') return 'No se pudo conectar con OpenAI. Revisa tu internet e intenta de nuevo.';
  return 'La IA no respondió bien (' + (e.status || e.message) + '). Intenta de nuevo.';
}
function aiNotice() {
  if (!getKey()) return '<div class="note warn" style="margin-bottom:10px">Sin clave de IA: agrégala en Ajustes ⚙️ para usar esta función. <button class="link" data-act="open-settings">Abrir Ajustes</button></div>';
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
  return 'Perfil: ' + (p.name || 'usuario') + ', ' + c.age + ' años, sexo ' + (c.sex === 'f' ? 'femenino' : 'masculino') + ', peso ' + c.w + ' kg, estatura ' + c.h + ' cm, nivel ' + (p.level || 'principiante') + '. Objetivo: ' + goalLabel(S.goal.type) + (S.goal.targetWeight ? ' (peso meta ' + S.goal.targetWeight + ' kg)' : '') + '. Meta diaria: ' + c.target + ' kcal, proteína ' + c.prot + ' g, carbohidratos ' + c.carbs + ' g, grasa ' + c.fat + ' g.';
}
const SAFETY_SYS = 'Eres un coach de fitness y nutrición amable que habla en español de México. El usuario puede ser adolescente: da recomendaciones seguras y moderadas, nunca dietas extremas, ayunos, restricciones severas, suplementos para bajar de peso ni lenguaje que promueva obsesión con el peso o el cuerpo. Prioriza comida real, descanso, hidratación y técnica. Si algo parece médico o riesgoso, recomienda consultar a un médico, nutriólogo o entrenador adulto. No inventes datos médicos.';

/* ---------- texto / foto con IA ---------- */
const FOOD_JSON_INSTR = 'Identifica cada alimento con su porción estimada y calcula calorías (kcal), proteína (p), carbohidratos (c), grasa (f), fibra (fi), azúcar (az) en gramos y sodio (na) en mg. Responde SOLO JSON con este formato: {"items":[{"nombre":"...","porcion":"ej. 2 piezas (100 g)","gramos":100,"kcal":0,"p":0,"c":0,"f":0,"fi":0,"az":0,"na":0}],"nota":"comentario breve opcional"}. Usa valores aproximados realistas.';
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
      const out = await aiChat([{ role: 'system', content: 'Eres un nutriólogo que estima valores nutrimentales de comida, incluyendo comida mexicana. ' + FOOD_JSON_INSTR }, { role: 'user', content: text }], { json: true, temperature: 0.2 });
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
      const out = await aiChat([{ role: 'system', content: 'Eres un nutriólogo que estima porciones y valores nutrimentales a partir de fotos de comida, incluyendo comida mexicana. ' + FOOD_JSON_INSTR }, { role: 'user', content: [{ type: 'text', text: 'Analiza esta comida.' + (note ? ' Detalles: ' + note : '') }, { type: 'image_url', image_url: { url: dataUrl, detail: 'low' } }] }], { json: true, temperature: 0.2 });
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
  $('#aisave', host).onclick = () => {
    const m = $('#aim', host).value; let n = 0;
    $$('#aiitems .card', host).forEach(card => {
      const get = (k) => $('[data-k=' + k + ']', card);
      if (!get('on').checked) return;
      const i = num(card.dataset.i); const it = items[i];
      addFoodEntry(SEL_DATE, { name: get('nombre').value.trim() || it.nombre, portion: get('porcion').value.trim(), grams: it.gramos, meal: m, src: 'ia', kcal: r0(num(get('kcal').value)), p: num(get('p').value), c: num(get('c').value), f: num(get('f').value), fi: num(get('fi').value), az: num(get('az').value), na: num(get('na').value) });
      n++;
    });
    closeAllSheets(); render(); toast(n + ' alimento(s) guardado(s)');
  };
}

/* ---------- código de barras ---------- */
let scanStream = null;
function stopScan() { if (scanStream) { scanStream.getTracks().forEach(t => t.stop()); scanStream = null; } }
function barcodeSheet(meal) {
  CUR_MEAL = meal || CUR_MEAL;
  const supported = 'BarcodeDetector' in window;
  const sh = openSheet('Código de barras', '<div id="scanbox">' + (supported ? '<video class="scan" id="scanvid" playsinline muted></video><div class="row" style="margin-top:8px"><button class="btn block" id="scanstart">📷 Escanear con la cámara</button></div>' : '<div class="note">Tu navegador no permite escanear con la cámara aquí. Escribe el número del código de barras.</div>') + '</div>' +
    '<label class="f">O escribe el código</label><div class="row"><input class="inp" id="bcode" inputmode="numeric" placeholder="Ej. 7501055300075"><button class="btn primary" id="bgo">Buscar</button></div><p class="small muted">Datos de Open Food Facts (necesita internet). Si no hay conexión puedes usar la entrada manual.</p><div id="bres"></div>',
    { onClose: stopScan });
  const lookup = async (code) => {
    code = String(code).replace(/\D/g, ''); if (code.length < 6) { toast('Código no válido'); return; }
    stopScan();
    if (!isOnline()) { $('#bres', sh.el).innerHTML = '<div class="note warn">Sin conexión: la búsqueda por código necesita internet. Usa la entrada manual.</div>'; return; }
    $('#bres', sh.el).innerHTML = '<div class="empty"><span class="spinner" style="border-top-color:var(--acc)"></span> Buscando…</div>';
    try {
      const r = await fetch('https://world.openfoodfacts.org/api/v2/product/' + code + '.json?fields=product_name,product_name_es,brands,serving_size,serving_quantity,nutriments,image_front_small_url');
      const j = await r.json();
      if (!j.product || j.status === 0) { $('#bres', sh.el).innerHTML = '<div class="note warn">No encontramos ese producto en Open Food Facts. Puedes agregarlo manualmente.</div><button class="btn block" data-act="food-manual" style="margin-top:8px">Entrada manual</button>'; return; }
      showBarcodeProduct(j.product, code, sh);
    } catch (e) { $('#bres', sh.el).innerHTML = '<div class="note warn">No se pudo consultar Open Food Facts. Intenta de nuevo.</div>'; }
  };
  $('#bgo', sh.el).onclick = () => lookup($('#bcode', sh.el).value);
  $('#bcode', sh.el).onkeydown = (e) => { if (e.key === 'Enter') lookup(e.target.value); };
  if (supported) $('#scanstart', sh.el).onclick = async () => {
    try {
      scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      const v = $('#scanvid', sh.el); v.srcObject = scanStream; await v.play();
      const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
      const tick = async () => {
        if (!scanStream) return;
        try { const codes = await det.detect(v); if (codes.length) { beep(1200, 100); vibrate(80); lookup(codes[0].rawValue); return; } } catch (e) { }
        setTimeout(tick, 300);
      };
      tick();
    } catch (e) { toast('No se pudo abrir la cámara. Escribe el código.'); }
  };
}
function showBarcodeProduct(p, code, sh) {
  const n = p.nutriments || {};
  const name = (p.product_name_es || p.product_name || 'Producto ' + code) + (p.brands ? ' · ' + p.brands.split(',')[0] : '');
  const per = { k: num(n['energy-kcal_100g'], num(n['energy_100g']) / 4.184), p: num(n.proteins_100g), cb: num(n.carbohydrates_100g), f: num(n.fat_100g), fi: num(n.fiber_100g), az: num(n.sugars_100g), na: n.sodium_100g != null ? num(n.sodium_100g) * 1000 : num(n.salt_100g) * 400 };
  const servG = num(p.serving_quantity) || 100;
  const food = { n: name, c: 'Código', u: p.serving_size ? '1 porción (' + p.serving_size + ')' : '100 g', g: servG, ...per, custom: true };
  $('#bres', sh.el).innerHTML = '<div class="card tight"><div class="row">' + (p.image_front_small_url ? '<img class="thumb" src="' + esc(p.image_front_small_url) + '" alt="">' : '') + '<div class="grow"><b>' + esc(name) + '</b><div class="small muted">Por 100 g: ' + r0(per.k) + ' kcal · P ' + r1(per.p) + ' · C ' + r1(per.cb) + ' · G ' + r1(per.f) + '</div></div></div><div class="row" style="margin-top:10px"><button class="btn primary block" id="badd">Elegir porción</button><button class="btn" id="bsave">Guardar en Míos</button></div></div>';
  $('#badd', sh.el).onclick = () => portionSheet(food, CUR_MEAL);
  $('#bsave', sh.el).onclick = () => { if (!S.customFoods.some(f => f.n === food.n)) S.customFoods.push(food); save(); toast('Guardado en Mis alimentos'); };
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
function customFoodSheet(done) {
  const sh = openSheet('Alimento propio', '<label class="f">Nombre</label><input class="inp" id="cn"><div class="grid2"><div><label class="f">Porción</label><input class="inp" id="cu" value="1 porción"></div><div><label class="f">Gramos de la porción</label><input class="inp" id="cg" type="number" value="100"></div></div><div class="grid2"><div><label class="f">Calorías</label><input class="inp" id="ck" type="number"></div><div><label class="f">Proteína (g)</label><input class="inp" id="cp" type="number"></div><div><label class="f">Carbs (g)</label><input class="inp" id="cc" type="number"></div><div><label class="f">Grasa (g)</label><input class="inp" id="cf" type="number"></div><div><label class="f">Fibra (g)</label><input class="inp" id="cfi" type="number"></div><div><label class="f">Azúcar (g)</label><input class="inp" id="caz" type="number"></div><div><label class="f">Sodio (mg)</label><input class="inp" id="cna" type="number"></div></div><p class="small muted">Escribe los valores de UNA porción.</p>', { footer: '<button class="btn primary block" id="cok">Guardar</button>' });
  $('#cok', sh.el).onclick = () => {
    const n = $('#cn', sh.el).value.trim(); if (!n) { toast('Escribe un nombre'); return; }
    const g = num($('#cg', sh.el).value, 100) || 100; const k = 100 / g;
    let kcal = num($('#ck', sh.el).value); const p = num($('#cp', sh.el).value), c = num($('#cc', sh.el).value), f = num($('#cf', sh.el).value);
    if (!kcal) kcal = p * 4 + c * 4 + f * 9;
    S.customFoods.push({ n, c: 'Míos', u: $('#cu', sh.el).value.trim() || '1 porción', g, k: kcal * k, p: p * k, cb: c * k, f: f * k, fi: num($('#cfi', sh.el).value) * k, az: num($('#caz', sh.el).value) * k, na: num($('#cna', sh.el).value) * k, custom: true });
    save(); sh.close(); done && done(); toast('Alimento guardado');
  };
}
function recipeSheet(done) {
  const ing = [];
  const sh = openSheet('Nueva receta', '<label class="f">Nombre de la receta</label><input class="inp" id="rn" placeholder="Ej. Licuado de proteína"><label class="f">Buscar ingrediente</label><input class="inp" id="rq" placeholder="Ej. plátano"><div class="list" id="rres"></div><div class="section-title"><h2>Ingredientes</h2></div><div class="list" id="ring"></div><div class="grid2"><div><label class="f">Porciones que rinde</label><input class="inp" id="rserv" type="number" value="1" min="1"></div></div><div class="card" id="rtot" style="margin-top:12px"></div>', { footer: '<button class="btn primary block" id="rok">Guardar receta</button>' });
  const draw = () => {
    $('#ring', sh.el).innerHTML = ing.length ? ing.map((x, i) => '<div class="item"><div class="grow"><b>' + esc(x.f.n) + '</b><span>' + x.g + ' g</span></div><div class="kcal">' + r0(scaleFood(x.f, x.g).kcal) + '<small>kcal</small></div><button class="icon-btn" data-rm="' + i + '" style="width:32px;height:32px">✕</button></div>').join('') : '<div class="empty">Agrega ingredientes</div>';
    const serv = Math.max(1, num($('#rserv', sh.el).value, 1));
    const tot = { kcal: 0, p: 0, c: 0, f: 0 }; let grams = 0;
    ing.forEach(x => { const m = scaleFood(x.f, x.g); tot.kcal += m.kcal; tot.p += m.p; tot.c += m.c; tot.f += m.f; grams += x.g; });
    $('#rtot', sh.el).innerHTML = '<b>Por porción:</b> ' + r0(tot.kcal / serv) + ' kcal · P ' + r1(tot.p / serv) + ' · C ' + r1(tot.c / serv) + ' · G ' + r1(tot.f / serv) + ' <span class="muted small">(' + r0(grams / serv) + ' g)</span>';
  };
  $('#rq', sh.el).oninput = () => { const q = norm($('#rq', sh.el).value.trim()); $('#rres', sh.el).innerHTML = q ? allFoods().filter(f => norm(f.n).includes(q)).slice(0, 6).map(f => '<div class="item" data-add="' + esc(f.n) + '"><div class="grow"><b>' + esc(f.n) + '</b><span>' + esc(f.u) + ' · ' + f.g + ' g</span></div><span>＋</span></div>').join('') : ''; };
  $('#rres', sh.el).onclick = (e) => { const r = e.target.closest('[data-add]'); if (!r) return; const f = foodByName(r.dataset.add); const g = prompt('¿Cuántos gramos de ' + f.n + '?', f.g); if (g === null) return; ing.push({ f, g: num(g, f.g) }); $('#rq', sh.el).value = ''; $('#rres', sh.el).innerHTML = ''; draw(); };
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
  const items = () => { const f = $('#cfrom', sh.el).value, w = $('#cwhat', sh.el).value; return dayFoods(f).filter(x => w === 'all' || x.meal === w); };
  const draw = () => { const it = items(); $('#cprev', sh.el).innerHTML = it.length ? it.map(x => '<div class="item"><div class="grow"><b>' + esc(x.name) + '</b><span>' + mealName(x.meal) + '</span></div><div class="kcal">' + r0(x.kcal) + '<small>kcal</small></div></div>').join('') : '<div class="empty">Ese día no tiene registros</div>'; };
  $('#cfrom', sh.el).onchange = draw; $('#cwhat', sh.el).onchange = draw;
  $('#cok', sh.el).onclick = () => { const it = items(); if (!it.length) { toast('Nada que copiar'); return; } it.forEach(x => addFoodEntry(SEL_DATE, { ...x, id: undefined })); closeAllSheets(); render(); toast('Copiado'); };
  draw();
}

/* ===================== RUTINAS ===================== */
let R_TAB = 'mias';
const exByName = (n) => EXERCISES.find(e => e.n === n);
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
function routineMinutes(r) { return Math.max(5, Math.round((r.exercises || []).reduce((a, e) => a + num(e.sets, 3) * (45 + num(e.rest, 60)), 0) / 60 + 8)); }
function routineMet(r) {
  const ex = r.exercises || []; if (!ex.length) return 5;
  return ex.reduce((a, e) => a + (exByName(e.name)?.met || 5), 0) / ex.length;
}
function estimateKcal(met, minutes, weight) { return met * 3.5 * num(weight, 63) / 200 * minutes; }

function viewRutinas() {
  let h = '<h1>Rutinas</h1><p class="sub">Crea tus rutinas, entrena guiado y lleva tus récords.</p>';
  h += '<div class="seg" style="margin-bottom:12px">' + [['mias', 'Mis rutinas'], ['programas', 'Programas'], ['biblio', 'Ejercicios'], ['historial', 'Historial']].map(([k, l]) => '<button data-act="rtab" data-k="' + k + '" class="' + (R_TAB === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  h += '<div class="quick"><button data-act="train-pick"><span class="e">▶️</span>Entrenar</button><button data-act="open-timer"><span class="e">⏱️</span>Timer</button><button data-act="open-combos"><span class="e">🥊</span>Combos</button><button data-act="open-calendar"><span class="e">📅</span>Calendario</button></div>';
  if (R_TAB === 'mias') {
    h += '<button class="btn primary block" data-act="routine-new" style="margin-bottom:12px">＋ Nueva rutina</button>';
    if (!S.routines.length) h += '<div class="card empty">Aún no tienes rutinas. Crea una o agrega un programa.</div>';
    S.routines.forEach(r => {
      h += '<div class="card"><div class="between"><div><h3>' + esc(r.name) + '</h3><div class="small muted">' + (r.tag ? esc(r.tag) + ' · ' : '') + r.exercises.length + ' ejercicios · ~' + routineMinutes(r) + ' min</div></div><button class="icon-btn" data-act="routine-menu" data-id="' + r.id + '">⋯</button></div>' +
        '<div class="small muted" style="margin:8px 0 10px;line-height:1.5">' + r.exercises.slice(0, 5).map(e => (e.group ? '<span class="tag">' + esc(e.group) + '</span>' : '') + esc(e.name)).join(' · ') + (r.exercises.length > 5 ? ' …' : '') + '</div>' +
        '<div class="row"><button class="btn primary block" data-act="train-start" data-id="' + r.id + '">▶️ Entrenar ahora</button><button class="btn" data-act="routine-edit" data-id="' + r.id + '">Editar</button></div></div>';
    });
  } else if (R_TAB === 'programas') {
    TEMPLATES.forEach((t, i) => {
      h += '<div class="card"><div class="between"><div class="row"><span style="font-size:28px">' + t.e + '</span><div><h3>' + esc(t.name) + '</h3><div class="small muted">' + esc(t.desc) + '</div></div></div></div><details style="margin-top:8px"><summary class="small">Ver días</summary>' + t.days.map(d => '<div class="small" style="margin:6px 0"><b>' + esc(d.name) + '</b><div class="muted">' + d.ex.map(e => esc(e.name) + ' ' + e.sets + '×' + esc(e.reps)).join(' · ') + '</div></div>').join('') + '</details><button class="btn block" data-act="template-add" data-i="' + i + '" style="margin-top:10px">＋ Agregar a mis rutinas</button></div>';
    });
  } else if (R_TAB === 'biblio') {
    h += libraryHtml();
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
  return list.length ? list.map(e => '<div class="item" data-act="ex-detail" data-n="' + esc(e.n) + '"><div class="ico">' + e.i + '</div><div class="grow"><b>' + esc(e.n) + '</b><span>' + e.m + ' · ' + e.e + '</span></div><span class="muted">›</span></div>').join('') : '<div class="empty">Sin resultados</div>';
}
function historyHtml() {
  const ws = S.workouts.slice().sort((a, b) => (b.d + (b.t || '')).localeCompare(a.d + (a.t || '')));
  let h = '<div class="card list">';
  h += ws.length ? ws.slice(0, 60).map(w => '<div class="item" data-act="workout-detail" data-id="' + w.id + '"><div class="ico">🏋️</div><div class="grow"><b>' + esc(w.name) + '</b><span>' + fmtDate(w.d) + ' ' + fmtShort(w.d) + ' · ' + w.minutes + ' min · ' + (w.exercises || []).length + ' ejercicios</span></div><div class="kcal">' + r0(w.kcal) + '<small>kcal</small></div></div>').join('') : '<div class="empty">Aún no hay entrenamientos completados</div>';
  h += '</div>';
  const pr = personalRecords(); const names = Object.keys(pr);
  h += '<div class="section-title"><h2>🏆 Récords personales</h2></div><div class="card list">';
  h += names.length ? names.map(n => '<div class="item" data-act="pr-detail" data-n="' + esc(n) + '"><div class="ico">🏆</div><div class="grow"><b>' + esc(n) + '</b><span>' + fmtShort(pr[n].d) + (pr[n].e1rm ? ' · 1RM est. ' + pr[n].e1rm + ' kg' : '') + '</span></div><div class="kcal">' + (pr[n].kg ? pr[n].kg + ' kg' : pr[n].reps + ' reps') + '<small>' + (pr[n].kg ? pr[n].reps + ' reps' : '') + '</small></div></div>').join('') : '<div class="empty">Completa entrenos en "Entrenar ahora" para registrar récords</div>';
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
  const e = exByName(name); if (!e) return;
  const pr = personalRecords()[name];
  const hist = exerciseHistory(name);
  openSheet(e.i + ' ' + esc(e.n), '<div><span class="tag">' + e.m + '</span><span class="tag g">' + e.e + '</span><span class="tag g">MET ' + e.met + '</span></div>' + muscleMap(e.m) + '<h3 style="margin:12px 0 6px">Cómo hacerlo</h3><ol style="margin:0;padding-left:20px;line-height:1.6">' + e.s.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>' +
    (pr ? '<div class="card tight" style="margin-top:12px">🏆 Récord: <b>' + (pr.kg ? pr.kg + ' kg × ' + pr.reps : pr.reps + ' reps') + '</b></div>' : '') +
    (hist.length > 1 ? '<h3 style="margin:12px 0 6px">Progreso</h3>' + lineChart(hist.map(p => ({ v: p.v, l: fmtShort(p.d) }))) : '') +
    '<p class="note" style="margin-top:12px">Cuida la técnica antes de subir peso. Si algo duele, detente y pide ayuda a un entrenador.</p>');
}

/* routine editor */
function routineEditSheet(id) {
  const orig = id ? S.routines.find(r => r.id === id) : null;
  const r = orig ? JSON.parse(JSON.stringify(orig)) : { id: uid(), name: '', exercises: [] };
  const sh = openSheet(orig ? 'Editar rutina' : 'Nueva rutina', '<label class="f">Nombre</label><input class="inp" id="rname" value="' + esc(r.name) + '" placeholder="Ej. Box + pierna"><div id="rex" style="margin-top:12px"></div><button class="btn block" id="raddex" style="margin-top:8px">＋ Agregar ejercicio</button><p class="small muted">Para superseries o circuitos, pon la misma etiqueta (ej. A) a ejercicios seguidos.</p>',
    { footer: (orig ? '<button class="btn danger" id="rdel">Eliminar</button>' : '') + '<button class="btn primary block" id="rsave">Guardar</button>' });
  const draw = () => {
    $('#rex', sh.el).innerHTML = r.exercises.length ? r.exercises.map((e, i) => '<div class="card tight" data-i="' + i + '"><div class="between"><b>' + esc(e.name) + '</b><div class="row"><button class="icon-btn" data-up style="width:30px;height:30px">↑</button><button class="icon-btn" data-rm style="width:30px;height:30px">✕</button></div></div><div class="grid4" style="margin-top:8px">' +
      '<div><label class="f" style="margin:0 0 3px">Series</label><input class="inp" style="padding:8px" type="number" data-k="sets" value="' + e.sets + '"></div>' +
      '<div><label class="f" style="margin:0 0 3px">Reps</label><input class="inp" style="padding:8px" data-k="reps" value="' + esc(e.reps) + '"></div>' +
      '<div><label class="f" style="margin:0 0 3px">Kg</label><input class="inp" style="padding:8px" type="number" data-k="kg" value="' + (e.kg || 0) + '"></div>' +
      '<div><label class="f" style="margin:0 0 3px">Desc. s</label><input class="inp" style="padding:8px" type="number" data-k="rest" value="' + e.rest + '"></div></div>' +
      '<div class="row" style="margin-top:6px"><label class="small muted">Grupo (superserie)</label><input class="inp" style="padding:6px;width:70px" data-k="group" value="' + esc(e.group || '') + '" placeholder="—"></div></div>').join('') : '<div class="empty">Agrega ejercicios</div>';
  };
  $('#rex', sh.el).oninput = (ev) => { const c = ev.target.closest('[data-i]'); if (!c || !ev.target.dataset.k) return; const e = r.exercises[+c.dataset.i]; const k = ev.target.dataset.k; e[k] = (k === 'reps' || k === 'group') ? ev.target.value : num(ev.target.value); };
  $('#rex', sh.el).onclick = (ev) => { const c = ev.target.closest('[data-i]'); if (!c) return; const i = +c.dataset.i; if (ev.target.closest('[data-rm]')) { r.exercises.splice(i, 1); draw(); } if (ev.target.closest('[data-up]') && i > 0) { [r.exercises[i - 1], r.exercises[i]] = [r.exercises[i], r.exercises[i - 1]]; draw(); } };
  $('#raddex', sh.el).onclick = () => pickExercise(name => { r.exercises.push(rx(name, 3, '10', 60)); draw(); });
  $('#rsave', sh.el).onclick = () => { r.name = $('#rname', sh.el).value.trim() || 'Mi rutina'; if (!r.exercises.length) { toast('Agrega al menos un ejercicio'); return; } if (orig) Object.assign(orig, r); else S.routines.push(r); save(); closeAllSheets(); render(); toast('Rutina guardada'); };
  if (orig) $('#rdel', sh.el).onclick = async () => { if (await confirmBox('¿Eliminar esta rutina?', 'Eliminar')) { S.routines = S.routines.filter(x => x.id !== orig.id); save(); closeAllSheets(); render(); } };
  draw();
}
function pickExercise(cb) {
  const sh = openSheet('Elegir ejercicio', '<input class="inp" id="pq2" placeholder="Buscar…"><div class="chips" id="pm2" style="margin-top:8px">' + ['Todos', ...MUSCLES].map(m => '<button class="chip ' + (m === 'Todos' ? 'on' : '') + '" data-m="' + m + '">' + m + '</button>').join('') + '</div><div class="row"><input class="inp" id="pcustom" placeholder="O escribe uno propio"><button class="btn" id="pcustomok">＋</button></div><div class="list" id="plist"></div>');
  let mus = 'Todos';
  const draw = () => { const q = norm($('#pq2', sh.el).value); $('#plist', sh.el).innerHTML = EXERCISES.filter(e => (mus === 'Todos' || e.m === mus) && (!q || norm(e.n).includes(q))).map(e => '<div class="item" data-n="' + esc(e.n) + '"><div class="ico">' + e.i + '</div><div class="grow"><b>' + esc(e.n) + '</b><span>' + e.m + ' · ' + e.e + '</span></div></div>').join(''); };
  $('#pq2', sh.el).oninput = draw;
  $$('#pm2 .chip', sh.el).forEach(c => c.onclick = () => { mus = c.dataset.m; $$('#pm2 .chip', sh.el).forEach(x => x.classList.toggle('on', x === c)); draw(); });
  $('#plist', sh.el).onclick = (e) => { const it = e.target.closest('[data-n]'); if (it) { sh.close(); cb(it.dataset.n); } };
  $('#pcustomok', sh.el).onclick = () => { const v = $('#pcustom', sh.el).value.trim(); if (v) { sh.close(); cb(v); } };
  draw();
}
function routineMenu(id) {
  const r = S.routines.find(x => x.id === id); if (!r) return;
  const sh = openSheet(esc(r.name), '<button class="opt" data-a="train"><span class="e">▶️</span>Entrenar ahora</button><button class="opt" data-a="edit"><span class="e">✏️</span>Editar</button><button class="opt" data-a="dup"><span class="e">📄</span>Duplicar</button><button class="opt" data-a="done"><span class="e">✅</span>Marcar como completada hoy</button><button class="opt" data-a="del"><span class="e">🗑️</span>Eliminar</button>');
  sh.el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; sh.close();
    if (a === 'train') startTraining(id);
    if (a === 'edit') routineEditSheet(id);
    if (a === 'dup') { S.routines.push({ ...JSON.parse(JSON.stringify(r)), id: uid(), name: r.name + ' (copia)' }); save(); render(); }
    if (a === 'done') { const min = routineMinutes(r); S.workouts.push({ id: uid(), d: dkey(), t: new Date().toTimeString().slice(0, 5), name: r.name, minutes: min, kcal: r0(estimateKcal(routineMet(r), min, S.profile.weight)), exercises: r.exercises.map(x => ({ name: x.name, sets: Array.from({ length: num(x.sets, 3) }, () => ({ kg: num(x.kg), reps: num(x.reps), done: true })) })) }); save(); checkBadges(); render(); toast('Entreno registrado'); }
    if (a === 'del') { if (await confirmBox('¿Eliminar esta rutina?', 'Eliminar')) { S.routines = S.routines.filter(x => x.id !== id); save(); render(); } }
  };
}
function trainPick() {
  if (!S.routines.length) { toast('Primero crea una rutina o agrega un programa'); R_TAB = 'programas'; go('rutinas'); return; }
  const sh = openSheet('¿Qué vas a entrenar?', S.routines.map(r => '<button class="opt" data-id="' + r.id + '"><span class="e">▶️</span><div>' + esc(r.name) + '<small>' + r.exercises.length + ' ejercicios · ~' + routineMinutes(r) + ' min</small></div></button>').join(''));
  sh.el.onclick = (e) => { const b = e.target.closest('[data-id]'); if (b) { sh.close(); startTraining(b.dataset.id); } };
}

/* ===================== temporizadores ===================== */
const T = { mode: null, running: false, left: 0, total: 0, phase: '', round: 0, rounds: 0, iv: null, cfg: { rounds: 6, work: 180, rest: 60, prep: 10 }, restEnd: null, label: '', combos: false, comboEvery: 20, comboT: 0, combo: '' };
const fmtT = (s) => Math.floor(s / 60) + ':' + pad(Math.max(0, s) % 60);
function pill() {
  const p = $('#timerPill');
  if (T.mode && T.running) { p.classList.remove('hidden'); p.innerHTML = '⏱️ ' + fmtT(T.left) + ' <span style="font-weight:600">' + esc(T.phase) + '</span>'; }
  else p.classList.add('hidden');
}
$('#timerPill').onclick = () => { if (T.mode === 'train' && TRAIN) showTrain(); else if (T.mode === 'box') openBoxTimer(true); else openRestTimer(true); };
function stopTick() { clearInterval(T.iv); T.iv = null; }
function startTick(onEnd) {
  stopTick(); T.running = true;
  const started = Date.now(); const startLeft = T.left;
  T.iv = setInterval(() => {
    T.left = startLeft - Math.round((Date.now() - started) / 1000);
    if (T.combos && T.phase === 'ROUND') { T.comboT++; if (T.comboT >= T.comboEvery) { T.comboT = 0; nextCombo(); } }
    if (T.left <= 3 && T.left > 0) beep(660, 90);
    if (T.left <= 0) { stopTick(); T.running = false; onEnd(); }
    updateTimerUI(); pill();
  }, 250);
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
    '<button class="btn block" id="tBox" style="margin-top:10px">🥊 Cambiar a rounds de box</button></div>';
  $('#modalRoot').innerHTML = ''; document.body.appendChild(m);
  const done = () => { beep(990, 400); vibrate([200, 100, 200]); speak('Descanso terminado'); T.phase = '¡LISTO!'; updateTimerUI(); pill(); };
  $('#tclose', m).onclick = () => { m.remove(); if (!T.running) T.mode = null; pill(); };
  $$('.chip', m).forEach(c => c.onclick = () => { stopTick(); T.running = false; T.left = T.restPreset = +c.dataset.s; T.phase = 'DESCANSO'; updateTimerUI(); });
  $('#tm10', m).onclick = () => { T.left = Math.max(0, T.left - 10); updateTimerUI(); };
  $('#tp10', m).onclick = () => { T.left += 10; updateTimerUI(); };
  $('#tToggle', m).onclick = () => { if (T.running) { stopTick(); T.running = false; updateTimerUI(); pill(); } else { if (T.left <= 0) T.left = T.restPreset || 60; T.phase = 'DESCANSO'; startTick(done); updateTimerUI(); } };
  $('#tBox', m).onclick = () => { m.remove(); openBoxTimer(); };
  updateTimerUI();
}
/* rounds de box */
function openBoxTimer(keep, combos) {
  if (!keep) { stopTick(); T.mode = 'box'; T.running = false; T.rounds = T.cfg.rounds; T.round = 0; T.phase = 'LISTO'; T.left = T.cfg.work; if (combos !== undefined) T.combos = combos; }
  const old = $('#timerScreen'); if (old) old.remove();
  const m = document.createElement('div'); m.className = 'fullscreen'; m.id = 'timerScreen';
  m.innerHTML = '<div class="inner"><div class="between"><h2>🥊 Rounds de box</h2><button class="x" id="tclose">✕</button></div>' +
    '<div style="margin-top:26px"><div class="phase" id="tPhase">' + T.phase + '</div><div class="bigtime" id="tDisplay">' + fmtT(T.left) + '</div><div class="combo" id="tCombo"></div></div>' +
    '<div class="row" style="margin-top:10px"><button class="btn primary block" id="tToggle">▶️ Iniciar</button><button class="btn" id="tReset">↺</button></div>' +
    '<div class="card" style="margin-top:18px"><div class="grid2"><div><label class="f">Rounds</label><input class="inp" type="number" id="cRounds" value="' + T.cfg.rounds + '" min="1" max="20"></div><div><label class="f">Preparación (s)</label><input class="inp" type="number" id="cPrep" value="' + T.cfg.prep + '"></div><div><label class="f">Round (s)</label><input class="inp" type="number" id="cWork" value="' + T.cfg.work + '"></div><div><label class="f">Descanso (s)</label><input class="inp" type="number" id="cRest" value="' + T.cfg.rest + '"></div></div>' +
    '<div class="between" style="margin-top:12px"><div><b>🥊 Combos por voz</b><div class="small muted">Canta combinaciones aleatorias durante el round</div></div><button class="switch ' + (T.combos ? 'on' : '') + '" id="cCombos"></button></div>' +
    '<label class="f">Nuevo combo cada (s)</label><input class="inp" type="number" id="cEvery" value="' + T.comboEvery + '"></div>' +
    '<button class="btn block" id="logBox" style="margin-top:4px">✅ Registrar sesión de box de hoy</button></div>';
  document.body.appendChild(m);
  const readCfg = () => { T.cfg.rounds = clamp(num($('#cRounds', m).value, 6), 1, 30); T.cfg.prep = clamp(num($('#cPrep', m).value, 10), 0, 60); T.cfg.work = clamp(num($('#cWork', m).value, 180), 10, 900); T.cfg.rest = clamp(num($('#cRest', m).value, 60), 0, 600); T.comboEvery = clamp(num($('#cEvery', m).value, 20), 5, 120); };
  const advance = () => {
    beep(1000, 500); vibrate([300, 100, 300]);
    if (T.phase === 'PREPÁRATE') { T.phase = 'ROUND'; T.round = 1; T.left = T.cfg.work; speak('Round 1'); if (T.combos) nextCombo(); startTick(advance); }
    else if (T.phase === 'ROUND') {
      if (T.round >= T.cfg.rounds) { T.phase = '¡FIN!'; T.left = 0; speak('Terminaste, buen trabajo'); updateTimerUI(); pill(); return; }
      if (T.cfg.rest > 0) { T.phase = 'DESCANSO'; T.left = T.cfg.rest; speak('Descanso'); startTick(advance); }
      else { T.round++; T.phase = 'ROUND'; T.left = T.cfg.work; speak('Round ' + T.round); startTick(advance); }
    } else if (T.phase === 'DESCANSO') { T.round++; T.phase = 'ROUND'; T.left = T.cfg.work; T.comboT = 0; speak('Round ' + T.round); if (T.combos) nextCombo(); startTick(advance); }
    updateTimerUI();
  };
  $('#tclose', m).onclick = () => { m.remove(); pill(); };
  $('#tToggle', m).onclick = () => {
    if (T.running) { stopTick(); T.running = false; updateTimerUI(); pill(); return; }
    if (T.phase === 'LISTO' || T.phase === '¡FIN!') { readCfg(); T.rounds = T.cfg.rounds; T.round = 0; if (T.cfg.prep > 0) { T.phase = 'PREPÁRATE'; T.left = T.cfg.prep; } else { T.phase = 'ROUND'; T.round = 1; T.left = T.cfg.work; } beep(880, 150); }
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
function startTraining(id) {
  const r = S.routines.find(x => x.id === id); if (!r) return;
  TRAIN = { routineId: id, name: r.name, start: Date.now(), idx: 0, ex: r.exercises.map(e => ({ name: e.name, rest: num(e.rest, 60), group: e.group || '', target: e.reps, sets: Array.from({ length: Math.max(1, num(e.sets, 3)) }, () => ({ kg: num(e.kg), reps: num(e.reps) || '', done: false })) })) };
  if (T.mode !== 'train') { stopTick(); T.running = false; }
  T.mode = 'train';
  showTrain();
}
function showTrain() {
  let m = $('#trainScreen'); if (!m) { m = document.createElement('div'); m.className = 'fullscreen'; m.id = 'trainScreen'; document.body.appendChild(m); }
  drawTrain();
}
function drawTrain() {
  const m = $('#trainScreen'); if (!m || !TRAIN) return;
  const e = TRAIN.ex[TRAIN.idx]; const info = exByName(e.name);
  const totalSets = TRAIN.ex.reduce((a, x) => a + x.sets.length, 0), doneSets = TRAIN.ex.reduce((a, x) => a + x.sets.filter(s => s.done).length, 0);
  const elapsed = Math.round((Date.now() - TRAIN.start) / 60000);
  const pr = personalRecords()[e.name];
  m.innerHTML = '<div class="inner"><div class="between"><div><h2>' + esc(TRAIN.name) + '</h2><div class="small muted">' + doneSets + '/' + totalSets + ' series · ' + elapsed + ' min</div></div><button class="x" id="trclose">✕</button></div>' +
    '<div class="bar" style="margin:10px 0 14px"><i style="width:' + (doneSets / totalSets * 100) + '%;background:var(--acc)"></i></div>' +
    '<div class="chips">' + TRAIN.ex.map((x, i) => '<button class="chip ' + (i === TRAIN.idx ? 'on' : '') + '" data-go="' + i + '">' + (x.sets.every(s => s.done) ? '✓ ' : '') + (i + 1) + '. ' + esc(x.name) + '</button>').join('') + '</div>' +
    '<div class="card"><div class="between"><div class="row"><span style="font-size:30px">' + (info ? info.i : '🏋️') + '</span><div><h2 style="font-size:19px">' + esc(e.name) + '</h2><div class="small muted">' + (info ? info.m + ' · ' + info.e : '') + (e.group ? ' · <span class="tag">' + esc(e.group) + '</span>' : '') + '</div></div></div>' + (info ? '<button class="icon-btn" data-act="ex-detail" data-n="' + esc(e.name) + '">ℹ️</button>' : '') + '</div>' +
    (pr ? '<div class="small muted" style="margin-top:6px">🏆 Récord: ' + (pr.kg ? pr.kg + ' kg × ' + pr.reps : pr.reps + ' reps') + '</div>' : '') +
    '<div style="margin-top:10px"><div class="row small muted" style="padding:0 2px"><span style="width:34px">Serie</span><span style="flex:1">Kg</span><span style="flex:1">Reps</span><span style="width:48px"></span></div>' +
    e.sets.map((s, i) => '<div class="row" data-s="' + i + '" style="margin-top:6px"><span style="width:34px;font-weight:800">' + (i + 1) + '</span><input class="inp" style="flex:1;padding:9px" type="number" inputmode="decimal" data-k="kg" value="' + s.kg + '"><input class="inp" style="flex:1;padding:9px" inputmode="decimal" data-k="reps" value="' + esc(s.reps) + '" placeholder="' + esc(e.target) + '"><button class="btn ' + (s.done ? 'primary' : '') + '" data-done style="width:48px;padding:9px">✓</button></div>').join('') +
    '<div class="row" style="margin-top:10px"><button class="btn sm" id="addset">＋ Serie</button><span class="small muted">Descanso: ' + e.rest + ' s</span></div></div>' +
    (T.mode === 'train' && T.running ? '<div class="card" style="text-align:center;border-color:var(--blue)"><div class="phase" style="color:var(--blue)">DESCANSO</div><div class="bigtime" id="tDisplay" style="font-size:54px">' + fmtT(T.left) + '</div><div class="row" style="justify-content:center"><button class="btn sm" id="restSkip">Saltar</button><button class="btn sm" id="restPlus">+15 s</button></div></div>' : '') +
    '<div class="row"><button class="btn" id="trprev" ' + (TRAIN.idx === 0 ? 'disabled' : '') + '>‹ Anterior</button>' + (TRAIN.idx < TRAIN.ex.length - 1 ? '<button class="btn primary block" id="trnext">Siguiente ›</button>' : '<button class="btn primary block" id="trfinish">🏁 Terminar entreno</button>') + '</div>' +
    '<button class="btn ghost block" id="trfinish2" style="margin-top:8px">Terminar y guardar</button></div>';
  $('#trclose', m).onclick = async () => { if (await confirmBox('¿Salir del entrenamiento? Puedes terminarlo y guardarlo.', 'Salir')) { m.remove(); } };
  $$('[data-go]', m).forEach(b => b.onclick = () => { TRAIN.idx = +b.dataset.go; drawTrain(); });
  m.oninput = (ev) => { const row = ev.target.closest('[data-s]'); if (!row || !ev.target.dataset.k) return; e.sets[+row.dataset.s][ev.target.dataset.k] = ev.target.dataset.k === 'kg' ? num(ev.target.value) : ev.target.value; };
  m.onclick = (ev) => {
    const row = ev.target.closest('[data-s]');
    if (row && ev.target.closest('[data-done]')) {
      const s = e.sets[+row.dataset.s]; s.done = !s.done;
      if (s.done) { beep(880, 120); vibrate(60); if (e.rest > 0) startRestInTrain(e.rest); }
      drawTrain();
    }
  };
  $('#addset', m).onclick = () => { const last = e.sets[e.sets.length - 1] || { kg: 0, reps: '' }; e.sets.push({ kg: last.kg, reps: last.reps, done: false }); drawTrain(); };
  if ($('#trprev', m)) $('#trprev', m).onclick = () => { TRAIN.idx--; drawTrain(); };
  if ($('#trnext', m)) $('#trnext', m).onclick = () => { TRAIN.idx++; drawTrain(); };
  $('#trfinish', m) && ($('#trfinish', m).onclick = finishTraining);
  $('#trfinish2', m).onclick = finishTraining;
  if ($('#restSkip', m)) $('#restSkip', m).onclick = () => { stopTick(); T.running = false; pill(); drawTrain(); };
  if ($('#restPlus', m)) $('#restPlus', m).onclick = () => { T.left += 15; updateTimerUI(); };
}
function startRestInTrain(sec) {
  T.mode = 'train'; T.phase = 'DESCANSO'; T.rounds = 0; T.left = sec; T.combos = false;
  startTick(() => { beep(990, 400); vibrate([200, 100, 200]); speak('Descanso terminado'); pill(); if ($('#trainScreen')) drawTrain(); });
}
async function finishTraining() {
  if (!TRAIN) return;
  const minutes = Math.max(1, Math.round((Date.now() - TRAIN.start) / 60000));
  const done = TRAIN.ex.filter(x => x.sets.some(s => s.done));
  if (!done.length && !(await confirmBox('No marcaste ninguna serie. ¿Guardar de todos modos?', 'Guardar'))) return;
  const before = personalRecords();
  const met = TRAIN.ex.reduce((a, x) => a + (exByName(x.name)?.met || 5), 0) / TRAIN.ex.length;
  const w = { id: uid(), d: dkey(), t: new Date().toTimeString().slice(0, 5), name: TRAIN.name, minutes, kcal: r0(estimateKcal(met, minutes, S.profile.weight)), exercises: TRAIN.ex.map(x => ({ name: x.name, sets: x.sets.map(s => ({ kg: num(s.kg), reps: num(s.reps), done: !!s.done })) })) };
  S.workouts.push(w); save();
  const after = personalRecords();
  const newPRs = Object.keys(after).filter(n => !before[n] || after[n].score > before[n].score).filter(n => w.exercises.some(x => x.name === n && x.sets.some(s => s.done)));
  stopTick(); T.running = false; T.mode = null; pill();
  TRAIN = null; $('#trainScreen')?.remove();
  checkBadges(); render();
  workoutSummary(w, newPRs);
}
function workoutSummary(w, newPRs = []) {
  const vol = w.exercises.reduce((a, x) => a + x.sets.reduce((b, s) => b + (s.done ? s.kg * s.reps : 0), 0), 0);
  const sh = openSheet('🏁 ¡Entreno completado!', '<div class="grid3"><div class="stat"><b>' + w.minutes + '</b><span>minutos</span></div><div class="stat"><b>' + r0(w.kcal) + '</b><span>kcal aprox.</span></div><div class="stat"><b>' + r0(vol) + '</b><span>kg movidos</span></div></div>' +
    (newPRs.length ? '<div class="note" style="margin-top:10px;background:var(--acc-soft);color:var(--acc)">🏆 ¡Nuevo récord en: ' + newPRs.map(esc).join(', ') + '!</div>' : '') +
    '<div class="list" style="margin-top:8px">' + w.exercises.map(x => '<div class="item"><div class="grow"><b>' + esc(x.name) + '</b><span>' + x.sets.filter(s => s.done).map(s => (s.kg ? s.kg + '×' : '') + s.reps).join(', ') + '</span></div><div class="kcal">' + x.sets.filter(s => s.done).length + '<small>series</small></div></div>').join('') + '</div>',
    { footer: '<button class="btn primary block" id="wshare">📤 Compartir resumen</button>' });
  $('#wshare', sh.el).onclick = () => shareCard('workout', w);
}
function workoutDetail(id) {
  const w = S.workouts.find(x => x.id === id); if (!w) return;
  const sh = openSheet(esc(w.name), '<div class="small muted">' + fmtDate(w.d) + ' ' + fmtShort(w.d) + '</div><div class="grid3" style="margin:10px 0"><div class="stat"><b>' + w.minutes + '</b><span>minutos</span></div><div class="stat"><b>' + r0(w.kcal) + '</b><span>kcal aprox.</span></div><div class="stat"><b>' + w.exercises.length + '</b><span>ejercicios</span></div></div><div class="list">' + w.exercises.map(x => '<div class="item"><div class="grow"><b>' + esc(x.name) + '</b><span>' + x.sets.filter(s => s.done).map(s => (s.kg ? s.kg + ' kg × ' : '') + s.reps).join(', ') + '</span></div></div>').join('') + '</div>',
    { footer: '<button class="btn danger" id="wdel">Eliminar</button><button class="btn primary block" id="wshare">📤 Compartir</button>' });
  $('#wshare', sh.el).onclick = () => shareCard('workout', w);
  $('#wdel', sh.el).onclick = async () => { if (await confirmBox('¿Eliminar este entrenamiento?', 'Eliminar')) { S.workouts = S.workouts.filter(x => x.id !== id); save(); sh.close(); render(); } };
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
  const c = PLAN_CFG;
  let h = '<div class="card"><h3>Plan semanal con IA</h3><p class="small muted">Se adapta a tu objetivo, nivel y equipo. Incluye calentamiento y vuelta a la calma.</p>' +
    '<label class="f">Nivel</label><div class="seg" id="plLevel">' + [['principiante', 'Principiante'], ['intermedio', 'Intermedio'], ['avanzado', 'Avanzado']].map(([k, l]) => '<button data-v="' + k + '" class="' + (c.level === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
    '<label class="f">Días por semana: <b id="plDaysL">' + c.days + '</b></label><input type="range" id="plDays" min="2" max="6" value="' + c.days + '">' +
    '<label class="f">Minutos por sesión: <b id="plMinL">' + c.minutes + '</b></label><input type="range" id="plMin" min="20" max="90" step="5" value="' + c.minutes + '">' +
    '<label class="f">Equipo disponible</label><div class="chips" style="flex-wrap:wrap" id="plEq">' + EQUIPS.map(([k, l]) => '<button class="chip ' + (c.equip.includes(k) ? 'on' : '') + '" data-v="' + k + '">' + l + '</button>').join('') + '</div>' +
    '<div class="row" style="margin-top:10px"><button class="btn primary block" data-act="plan-ai">✨ Generar con IA</button><button class="btn block" data-act="plan-local">Sin IA</button></div><div id="planOut" style="margin-top:12px"></div></div>';
  if (S.lastPlan) h += planResultHtml(S.lastPlan);
  return h;
}
function planResultHtml(plan) {
  return '<div class="section-title"><h2>' + esc(plan.titulo || 'Tu plan') + '</h2></div>' + (plan.nota ? '<div class="note" style="margin-bottom:10px">' + esc(plan.nota) + '</div>' : '') +
    plan.dias.map((d, i) => '<div class="card"><h3>' + esc(d.nombre) + '</h3>' + (d.calentamiento ? '<div class="small" style="margin-top:6px"><b>🔥 Calentamiento:</b> <span class="muted">' + esc(d.calentamiento) + '</span></div>' : '') +
      '<div class="list">' + d.ejercicios.map(e => '<div class="item"><div class="grow"><b>' + (e.grupo ? '<span class="tag">' + esc(e.grupo) + '</span>' : '') + esc(e.nombre) + '</b><span>' + esc(e.series) + ' × ' + esc(e.reps) + (e.descanso ? ' · descanso ' + esc(e.descanso) + ' s' : '') + '</span></div></div>').join('') + '</div>' +
      (d.enfriamiento ? '<div class="small"><b>🧘 Vuelta a la calma:</b> <span class="muted">' + esc(d.enfriamiento) + '</span></div>' : '') + '</div>').join('') +
    '<button class="btn primary block" data-act="plan-save" style="margin-bottom:12px">💾 Guardar como rutinas (editables)</button>';
}
function localPlan() {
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
async function genPlanAI() {
  const c = PLAN_CFG;
  const out = $('#planOut'); if (out) out.innerHTML = '<div class="empty"><span class="spinner" style="border-top-color:var(--acc)"></span> Creando tu plan…</div>';
  try {
    const names = EXERCISES.map(e => e.n).join(', ');
    const txt = await aiChat([{ role: 'system', content: SAFETY_SYS + ' Diseña planes de entrenamiento seguros para principiantes cuando aplique, con calentamiento y vuelta a la calma. Usa preferentemente estos ejercicios: ' + names + '. Responde SOLO JSON: {"titulo":"...","nota":"...","dias":[{"nombre":"Día 1 · ...","calentamiento":"...","ejercicios":[{"nombre":"...","series":3,"reps":"10","descanso":60,"grupo":""}],"enfriamiento":"..."}]}' },
    { role: 'user', content: profileContext() + ' Nivel: ' + c.level + '. Días por semana: ' + c.days + '. Minutos por sesión: ' + c.minutes + '. Equipo: ' + c.equip.map(k => EQUIPS.find(e => e[0] === k)[1]).join(', ') + '. Incluye box si hay costal o guantes. Para superseries/circuitos usa el campo grupo (A, B…).' }], { json: true });
    const plan = parseJSON(txt);
    plan.dias = (plan.dias || []).map(d => ({ ...d, ejercicios: (d.ejercicios || []).map(e => ({ nombre: e.nombre, series: num(e.series, 3), reps: String(e.reps ?? '10'), descanso: num(e.descanso, 60), grupo: e.grupo || '' })) }));
    if (!plan.dias.length) throw Object.assign(new Error('badjson'), { code: 'badjson' });
    S.lastPlan = plan; save(); render();
  } catch (e) { if (out) out.innerHTML = '<div class="note warn">' + esc(aiErrorMsg(e)) + ' Puedes usar "Sin IA".</div>'; }
}
function savePlan() {
  const p = S.lastPlan; if (!p) return;
  p.dias.forEach(d => S.routines.push({ id: uid(), name: d.nombre, tag: p.titulo, warmup: d.calentamiento, cooldown: d.enfriamiento, exercises: d.ejercicios.map(e => rx(e.nombre, num(e.series, 3), String(e.reps), num(e.descanso, 60), e.grupo ? { group: e.grupo } : {})) }));
  save(); toast('Plan guardado en Rutinas'); R_TAB = 'mias'; go('rutinas');
}

/* menú IA */
function menuHtml() {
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
  let h = '<div class="card"><div class="between"><h3>⚖️ Peso corporal</h3><button class="btn primary sm" data-act="log-weight">＋ Registrar</button></div><div class="grid3" style="margin:10px 0"><div class="stat"><b>' + (cur || '—') + '</b><span>kg actual</span></div><div class="stat"><b>' + (ws.length > 1 ? ((cur - first) > 0 ? '+' : '') + r1(cur - first) : '—') + '</b><span>kg cambio</span></div><div class="stat"><b>' + (S.goal.targetWeight || '—') + '</b><span>kg meta</span></div></div>' + lineChart(ws.map(w => ({ v: w.kg, l: fmtShort(w.d) })), { goal: num(S.goal.targetWeight) || undefined }) + '</div>';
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
  h += '<div class="card"><div class="between"><h3>👟 Pasos</h3><button class="btn sm" data-act="log-steps">Registrar</button></div>' + barChart(ds.map(d => ({ v: num(S.steps[d]), l: DAYS_ES[parseD(d).getDay()].slice(0, 2) })), { color: 'var(--cyan)', goal: 8000 }) + '</div>';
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
    S.workouts.filter(w => w.d === d).map(w => '<div class="item" data-act="workout-detail" data-id="' + w.id + '"><div class="ico">🏋️</div><div class="grow"><b>' + esc(w.name) + '</b><span>' + w.minutes + ' min</span></div><div class="kcal">' + r0(w.kcal) + '<small>kcal</small></div></div>').join('') + '</div><button class="btn block" data-act="goto-day" data-d="' + d + '">Ver en Comida</button></div>';
  return h;
}
function openCalendar() { closeAllSheets(); P_TAB = 'calendario'; go('progreso'); }

/* ===================== perfil / ajustes / herramientas ===================== */
function profileForm(prefix = '') {
  const p = S.profile, g = S.goal;
  return '<label class="f">Nombre</label><input class="inp" id="' + prefix + 'pname" value="' + esc(p.name) + '" placeholder="Tu nombre">' +
    '<div class="grid2"><div><label class="f">Edad</label><input class="inp" id="' + prefix + 'page" type="number" inputmode="numeric" value="' + esc(p.age) + '"></div><div><label class="f">Sexo</label><select class="inp" id="' + prefix + 'psex"><option value="m"' + (p.sex !== 'f' ? ' selected' : '') + '>Hombre</option><option value="f"' + (p.sex === 'f' ? ' selected' : '') + '>Mujer</option></select></div>' +
    '<div><label class="f">Peso (kg)</label><input class="inp" id="' + prefix + 'pweight" type="number" inputmode="decimal" step="0.1" value="' + esc(p.weight) + '"></div><div><label class="f">Estatura (cm)</label><input class="inp" id="' + prefix + 'pheight" type="number" inputmode="decimal" value="' + esc(p.height) + '"></div></div>' +
    '<label class="f">Nivel de actividad</label><select class="inp" id="' + prefix + 'pact">' + ACTS.map(a => '<option value="' + a[0] + '"' + (num(p.activity) === a[0] ? ' selected' : '') + '>' + a[1] + ' · ' + a[2] + '</option>').join('') + '</select>' +
    '<label class="f">Objetivo</label><div class="seg" id="' + prefix + 'pgoal">' + [['bajar', 'Bajar de peso'], ['musculo', 'Ganar músculo'], ['mantener', 'Mantener']].map(([k, l]) => '<button type="button" data-v="' + k + '" class="' + (g.type === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
    '<label class="f">Peso meta (kg, opcional)</label><input class="inp" id="' + prefix + 'ptarget" type="number" inputmode="decimal" step="0.1" value="' + esc(g.targetWeight) + '">';
}
function readProfileForm(root, prefix = '') {
  const v = (id) => $('#' + prefix + id, root)?.value;
  const p = S.profile;
  p.name = (v('pname') || '').trim(); p.age = num(v('page')); p.sex = v('psex'); p.weight = num(v('pweight')); p.height = num(v('pheight')); p.activity = num(v('pact'), 1.55);
  const on = $('#' + prefix + 'pgoal button.on', root); if (on) S.goal.type = on.dataset.v;
  S.goal.targetWeight = v('ptarget') ? num(v('ptarget')) : '';
  if (p.weight && !S.weights.some(w => w.d === dkey())) S.weights.push({ d: dkey(), kg: p.weight });
  else if (p.weight) { const w = S.weights.find(w => w.d === dkey()); if (w && prefix === '') w.kg = p.weight; }
  save();
}
function bindGoalSeg(root, prefix = '') { $$('#' + prefix + 'pgoal button', root).forEach(b => b.onclick = () => { $$('#' + prefix + 'pgoal button', root).forEach(x => x.classList.toggle('on', x === b)); }); }
function targetsHtml() {
  const c = calc();
  if (!profileOk()) return '<div class="note">Completa tu perfil para ver tus cálculos.</div>';
  return '<div class="grid3"><div class="stat"><b>' + r1(c.bmi) + '</b><span>IMC</span></div><div class="stat"><b>' + r0(c.bmr) + '</b><span>TMB kcal</span></div><div class="stat"><b>' + r0(c.tdee) + '</b><span>Mantenimiento</span></div></div>' +
    '<div class="card tight" style="margin-top:10px;background:var(--acc-soft)"><div class="between"><b>Objetivo diario</b><b style="font-size:20px">' + c.target + ' kcal</b></div><div class="grid3" style="margin-top:8px"><div class="stat"><b>' + c.prot + ' g</b><span>Proteína</span></div><div class="stat"><b>' + c.carbs + ' g</b><span>Carbs</span></div><div class="stat"><b>' + c.fat + ' g</b><span>Grasa</span></div></div></div>' +
    (c.note ? '<div class="note" style="margin-top:8px">' + esc(c.note) + '</div>' : '') +
    '<p class="small muted" style="margin-top:8px">' + esc(bmiLabel(c.bmi, c.teen)) + '</p>' +
    (c.teen ? '<div class="note warn">Si eres menor de 18 años, consulta a tu médico o nutriólogo antes de cambiar tu alimentación o entrenamiento. Estos números son orientativos y moderados.</div>' : '');
}
function openProfile() {
  const sh = openSheet('Mi perfil y objetivo', profileForm() + '<div id="ptargets" style="margin-top:14px">' + targetsHtml() + '</div>', { footer: '<button class="btn primary block" id="psave">Guardar</button>' });
  bindGoalSeg(sh.el);
  const recalc = () => { const tmp = JSON.stringify([S.profile, S.goal]); readProfileForm(sh.el); $('#ptargets', sh.el).innerHTML = targetsHtml(); };
  sh.el.addEventListener('change', recalc);
  $('#psave', sh.el).onclick = () => { readProfileForm(sh.el); closeAllSheets(); render(); toast('Perfil guardado'); };
}
function openSettings() {
  const st = S.settings, rm = st.reminders;
  const sh = openSheet('Ajustes', '<div class="between"><div><b>Tema</b></div><div class="seg" id="themeSeg" style="width:180px"><button data-v="dark" class="' + (st.theme !== 'light' ? 'on' : '') + '">🌙 Oscuro</button><button data-v="light" class="' + (st.theme === 'light' ? 'on' : '') + '">☀️ Claro</button></div></div>' +
    '<div class="between" style="margin-top:12px"><b>🔊 Sonidos del timer</b><button class="switch ' + (st.sound ? 'on' : '') + '" id="swSound"></button></div>' +
    '<div class="between" style="margin-top:12px"><b>🗣️ Voz (combos y avisos)</b><button class="switch ' + (st.voice ? 'on' : '') + '" id="swVoice"></button></div>' +
    '<hr class="sep"><h3>👤 Perfil</h3><button class="btn block" data-act="open-profile" style="margin-top:8px">Editar perfil y objetivo</button>' +
    '<hr class="sep"><h3>✨ Clave de OpenAI (IA)</h3><input class="inp" id="apikey" type="password" placeholder="sk-…" value="' + esc(getKey()) + '" autocomplete="off" style="margin-top:8px"><div class="row" style="margin-top:8px"><button class="btn primary" id="keySave">Guardar clave</button><button class="btn" id="keyTest">Probar</button><button class="btn danger" id="keyDel">Quitar</button></div><p class="small muted">La clave se guarda solo en este dispositivo (localStorage) y se envía únicamente a OpenAI. No se comparte con nadie más. Sin clave, todo lo demás funciona igual.</p><div id="keyOut"></div>' +
    '<hr class="sep"><h3>🔔 Recordatorios</h3><div class="between" style="margin-top:8px"><span>Activar recordatorios</span><button class="switch ' + (rm.on ? 'on' : '') + '" id="swRem"></button></div>' +
    '<div class="grid3"><div><label class="f">Desayuno</label><input class="inp" type="time" data-rem="0" value="' + rm.comida[0] + '"></div><div><label class="f">Comida</label><input class="inp" type="time" data-rem="1" value="' + rm.comida[1] + '"></div><div><label class="f">Cena</label><input class="inp" type="time" data-rem="2" value="' + rm.comida[2] + '"></div></div>' +
    '<div class="between" style="margin-top:10px"><span>💧 Recordar agua cada</span><select class="inp" id="remAgua" style="width:auto"><option value="1">1 h</option><option value="2">2 h</option><option value="3">3 h</option></select></div>' +
    '<div class="between" style="margin-top:10px"><span>🏋️ Recordar entrenar</span><input class="inp" type="time" id="remTrain" value="' + rm.entrenar + '" style="width:auto"></div>' +
    '<p class="small muted">Los recordatorios se muestran mientras FitIA está abierta (o instalada y en segundo plano, según el teléfono). En iPhone requieren instalar la app en la pantalla de inicio y iOS 16.4 o superior.</p>' +
    '<hr class="sep"><h3>📲 Instalar FitIA</h3><p class="small muted">iPhone: abre en Safari → Compartir → "Agregar a inicio". Android: Chrome → menú ⋮ → "Instalar app" o "Agregar a pantalla principal". Después funciona sin internet.</p>' +
    '<hr class="sep"><h3>💾 Datos</h3><div class="row" style="flex-wrap:wrap"><button class="btn" id="expJson">⬇️ Exportar JSON</button><label class="btn" style="position:relative;overflow:hidden">⬆️ Importar JSON<input type="file" accept="application/json,.json" id="impJson" hidden></label><button class="btn danger" id="delAll">🗑️ Borrar datos</button></div>' +
    '<p class="small muted" style="margin-top:14px">FitIA v' + APP_VERSION + ' · Tus datos se guardan solo en tu dispositivo.</p>');
  $('#remAgua', sh.el).value = String(rm.aguaCada || 2);
  $$('#themeSeg button', sh.el).forEach(b => b.onclick = () => { st.theme = b.dataset.v; save(); applyTheme(); $$('#themeSeg button', sh.el).forEach(x => x.classList.toggle('on', x === b)); });
  $('#swSound', sh.el).onclick = (e) => { st.sound = !st.sound; save(); e.currentTarget.classList.toggle('on', st.sound); };
  $('#swVoice', sh.el).onclick = (e) => { st.voice = !st.voice; save(); e.currentTarget.classList.toggle('on', st.voice); };
  $('#keySave', sh.el).onclick = () => { const k = $('#apikey', sh.el).value.trim(); localStorage.setItem(LS_APIKEY, k); toast(k ? 'Clave guardada' : 'Clave vacía'); };
  $('#keyDel', sh.el).onclick = () => { localStorage.removeItem(LS_APIKEY); $('#apikey', sh.el).value = ''; toast('Clave eliminada'); };
  $('#keyTest', sh.el).onclick = async () => {
    localStorage.setItem(LS_APIKEY, $('#apikey', sh.el).value.trim());
    $('#keyOut', sh.el).innerHTML = '<div class="small muted">Probando…</div>';
    try { await aiChat([{ role: 'user', content: 'Responde solo: ok' }]); $('#keyOut', sh.el).innerHTML = '<div class="note" style="color:var(--acc)">✅ La clave funciona</div>'; }
    catch (e) { $('#keyOut', sh.el).innerHTML = '<div class="note warn">' + esc(aiErrorMsg(e)) + '</div>'; }
  };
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
  $('#expJson', sh.el).onclick = exportData;
  $('#impJson', sh.el).onchange = importData;
  $('#delAll', sh.el).onclick = async () => { if (await confirmBox('¿Borrar todos tus datos de FitIA? Esto no se puede deshacer. Exporta antes si quieres guardarlos.', 'Borrar todo')) { localStorage.removeItem(LS_KEY); localStorage.removeItem(LS_APIKEY); try { await IDB.clear(); } catch (e) { } S = DEFAULTS(); closeAllSheets(); render(); toast('Datos borrados'); } };
}
async function exportData() {
  let photos = []; try { photos = await IDB.all(); } catch (e) { }
  const blob = new Blob([JSON.stringify({ app: 'FitIA', version: APP_VERSION, exported: new Date().toISOString(), data: S, photos }, null, 1)], { type: 'application/json' });
  downloadBlob(blob, 'fitia-datos-' + dkey() + '.json');
}
function importData(e) {
  const f = e.target.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = async () => {
    try {
      const j = JSON.parse(rd.result); const data = j.data || j;
      if (!data.profile) throw new Error('formato');
      S = merge(DEFAULTS(), data); save();
      if (Array.isArray(j.photos)) for (const p of j.photos) await IDB.put(p);
      closeAllSheets(); render(); toast('Datos importados');
    } catch (err) { toast('El archivo no es un respaldo válido de FitIA'); }
  };
  rd.readAsText(f);
}
function downloadBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function openTools() {
  openSheet('🧰 Herramientas', toolsGrid() + '<div class="section-title"><h2>Más</h2></div><div class="grid2"><button class="opt" style="margin:0" data-act="open-timer"><span class="e">⏱️</span>Temporizador</button><button class="opt" style="margin:0" data-act="open-combos"><span class="e">🥊</span>Combos de box</button><button class="opt" style="margin:0" data-act="open-calendar"><span class="e">📅</span>Calendario</button><button class="opt" style="margin:0" data-act="share-day"><span class="e">📤</span>Compartir mi día</button></div>');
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
function checkReminders() {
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
    h += '<h1>Tu objetivo</h1><p class="sub">Lo puedes cambiar cuando quieras.</p>' + [['bajar', '🔥', 'Bajar de peso', 'Déficit moderado y seguro'], ['musculo', '💪', 'Ganar músculo', 'Un poco más de calorías y fuerza'], ['mantener', '⚖️', 'Mantener', 'Mantener tu peso y estar en forma']].map(([k, e, l, s]) => '<button class="opt ' + (S.goal.type === k ? 'on' : '') + '" data-goal="' + k + '"><span class="e">' + e + '</span><div>' + l + '<small>' + s + '</small></div></button>').join('') + '<label class="f">Peso meta (kg, opcional)</label><input class="inp" id="otarget" type="number" inputmode="decimal" value="' + esc(S.goal.targetWeight) + '">';
  }
  if (ONB === 3) h += '<h1>Tu plan diario</h1><p class="sub">Calculado con la fórmula Mifflin-St Jeor.</p>' + targetsHtml() + '<div class="note" style="margin-top:10px">📲 Para instalarla: iPhone → Safari → Compartir → Agregar a inicio. Android → Chrome → Instalar app.</div>';
  h += '<div class="row" style="margin-top:20px">' + (ONB > 0 ? '<button class="btn" id="oback">Atrás</button>' : '') + '<button class="btn primary block" id="onext">' + (ONB === 3 ? '¡Empezar!' : 'Continuar') + '</button></div></div>';
  o.innerHTML = h;
  $$('[data-goal]', o).forEach(b => b.onclick = () => { S.goal.type = b.dataset.goal; $$('[data-goal]', o).forEach(x => x.classList.toggle('on', x === b)); });
  if ($('#oback', o)) $('#oback', o).onclick = () => { ONB--; showOnboarding(); };
  $('#onext', o).onclick = () => {
    if (ONB === 1) {
      const age = num($('#opage', o).value), w = num($('#opweight', o).value), hh = num($('#opheight', o).value);
      if (!(age >= 10 && age <= 100) || !(w >= 25 && w <= 300) || !(hh >= 100 && hh <= 230)) { toast('Revisa edad, peso y estatura'); return; }
      S.profile.name = $('#opname', o).value.trim(); S.profile.age = age; S.profile.sex = $('#opsex', o).value; S.profile.weight = w; S.profile.height = hh; S.profile.activity = num($('#opact', o).value, 1.55); save();
    }
    if (ONB === 2) { S.goal.targetWeight = $('#otarget', o).value ? num($('#otarget', o).value) : ''; save(); }
    if (ONB === 3) { S.onboarded = true; if (S.profile.weight && !S.weights.some(x => x.d === dkey())) S.weights.push({ d: dkey(), kg: num(S.profile.weight) }); save(); o.remove(); render(); return; }
    ONB++; showOnboarding();
  };
}

/* ===================== registros rápidos ===================== */
function simpleLog(title, label, value, cb, type = 'number') {
  const sh = openSheet(title, '<label class="f">' + label + '</label><input class="inp" id="slv" type="' + type + '" inputmode="decimal" step="0.1" value="' + esc(value ?? '') + '">', { footer: '<button class="btn primary block" id="slok">Guardar</button>' });
  $('#slok', sh.el).onclick = () => { cb($('#slv', sh.el).value); sh.close(); render(); };
  setTimeout(() => $('#slv', sh.el).focus(), 250);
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
    case 'log-sleep': simpleLog('😴 Sueño', 'Horas dormidas anoche', S.sleep[dkey()] || '', v => { S.sleep[dkey()] = num(v); save(); checkBadges(); }); break;
    case 'log-steps': simpleLog('👟 Pasos', 'Pasos de hoy', S.steps[dkey()] || '', v => { S.steps[dkey()] = num(v); save(); }); break;
    case 'log-weight': simpleLog('⚖️ Peso', 'Peso de hoy (kg)', S.weights.find(w => w.d === dkey())?.kg || S.profile.weight || '', v => { const kg = num(v); if (!kg) return; S.weights = S.weights.filter(w => w.d !== dkey()); S.weights.push({ d: dkey(), kg }); S.profile.weight = kg; save(); checkBadges(); }); break;
    case 'del-weight': S.weights = S.weights.filter(w => w.d !== ds.d); save(); render(); break;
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
    case 'routine-edit': routineEditSheet(ds.id); break;
    case 'routine-menu': routineMenu(ds.id); break;
    case 'template-add': addTemplate(+ds.i); R_TAB = 'mias'; render(); break;
    case 'train-pick': trainPick(); break;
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
    case 'plan-local': S.lastPlan = localPlan(); save(); render(); break;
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

/* ===================== inicio ===================== */
function updateOnline() { $('#offlineBadge').classList.toggle('hidden', isOnline()); }
window.addEventListener('online', updateOnline); window.addEventListener('offline', updateOnline);
applyTheme(); updateOnline();
PLAN_CFG.level = S.profile.level || 'principiante';
render();
if (TAB === 'progreso' && P_TAB === 'fotos') renderPhotos();
const _render = render;
render = function () { _render(); if (TAB === 'progreso' && P_TAB === 'fotos') renderPhotos(); if (TAB === 'ia' && IA_TAB === 'coach') { const c = $('#chat'); if (c) c.scrollIntoView({ block: 'end' }); } };

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW', e)); });
}
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });
