/* FitIA v1.9.8 · Imágenes de ejercicios y sincronización de pasos */
(function () {
'use strict';

/* ---------- imágenes ---------- */
const map = window.FITIA_IMAGE_MAP || { ids: [], original: {}, base: {}, exact: {}, rules: [] };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
const cache = new Map();
let rules = null;
const ICONS = { Pecho:'🏋️', Espalda:'🏋️', Hombros:'🏋️', Piernas:'🦵', Glúteos:'🦵', Brazos:'💪', Core:'🎯', Boxeo:'🥊', Cardio:'🏃', Calistenia:'🤸', Movilidad:'🧘' };

function imageId(name) {
  const e = name && typeof name === 'object' ? name : exByName(name);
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

function html(name, size = 'sm') {
  const e = name && typeof name === 'object' ? name : exByName(name);
  const id = imageId(e || name);
  const icon = e && (ICONS[e.m] || e.i) || '🤸';
  const label = e ? e.n : String(name || '');
  const alt = size === 'sm' ? '' : 'Imagen de referencia: ' + label;
  return '<span class="fi-img fi-' + size + (id ? '' : ' fi-none') + '" data-fi="' + esc(id || 'fallback') + '"><span class="fi-fallback" aria-hidden="true">' + esc(icon) + '</span>' +
    (id ? '<img src="./img/ejercicios/' + encodeURIComponent(id) + '.webp" alt="' + esc(alt) + '" loading="lazy" decoding="async">' : '') + '</span>';
}
document.addEventListener('error', ev => {
  const img = ev.target;
  if (img && img.tagName === 'IMG' && img.parentElement && img.parentElement.classList.contains('fi-img')) {
    img.parentElement.classList.add('fi-none');
    img.remove();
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
      (imageId(name) ? '<figcaption class="small muted">Imagen de referencia del movimiento.</figcaption>' : '') + '</figure>');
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
  const sh = openSheet('Acerca de · Imágenes de ejercicios', '<p class="small muted">FitIA usa fotografías e ilustraciones de <a href="https://wger.de/" target="_blank" rel="noopener">wger</a> y <a href="https://commons.wikimedia.org/" target="_blank" rel="noopener">Wikimedia Commons</a>. Las imágenes se redujeron y convirtieron a WebP; cada variante conserva la licencia de su imagen original. Muchas variantes comparten la imagen de su movimiento base.</p><div id="fiCredits" class="small">Cargando créditos…</div>');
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
