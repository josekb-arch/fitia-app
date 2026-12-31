'use strict';
/* ===================== FitIA v1.6.0 · Entrenamiento avanzado =====================
   Incluye: GPS (#1), Coach de voz (#2), Contador de golpes (#3), Timer HIIT/Tabata (#9),
   Guía de técnica de box (#13), Movilidad diaria 5 min (#14), Metrónomo BPM (#17),
   Plan de box sin contacto (#24).
   ================================================================================= */

/* ---------- helpers internos ---------- */
function ftEnsure() {
  if (!Array.isArray(S.gpsRoutes)) S.gpsRoutes = [];
  if (!Array.isArray(S.punchSessions)) S.punchSessions = [];
  if (!S.mobility || typeof S.mobility !== 'object') S.mobility = { dates: [] };
  if (!Array.isArray(S.mobility.dates)) S.mobility.dates = [];
  if (!S.boxPlan || typeof S.boxPlan !== 'object') S.boxPlan = { active: false, level: 'principiante', startDate: null, done: {} };
  if (typeof S.settings.voiceVolume !== 'number') S.settings.voiceVolume = 0.9;
  if (typeof S.settings.voiceRate !== 'number') S.settings.voiceRate = 1.02;
}
function ftFmtClock(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? h + ':' + pad(m) + ':' + pad(s) : pad(m) + ':' + pad(s);
}
function ftFmtPace(secPerKm) {
  if (!isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3600) return '—';
  const m = Math.floor(secPerKm / 60), s = Math.round(secPerKm % 60);
  return m + ':' + pad(s === 60 ? 0 : s) + ' /km';
}
function ftHaversineKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lng - a.lng) * rad;
  const la1 = a.lat * rad, la2 = b.lat * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
function ftNotifyPRAndXP(kind, payload) {
  if (typeof window.fitiaCheckPRs === 'function') window.fitiaCheckPRs(payload);
  if (typeof window.fitiaAddXP === 'function') window.fitiaAddXP(kind, payload);
}

/* ===================== #17 METRÓNOMO / CADENCIA BPM ===================== */
const METRO = { running: false, bpm: 125, accent: 4, vol: 0.5, beat: 0, timer: null, nextTime: 0, ctx: null, taps: [] };
const METRO_PRESETS = [
  { name: 'Caminata suave', bpm: 105, desc: 'Paso cómodo' },
  { name: 'Caminata rápida', bpm: 125, desc: 'Quema grasa en playa' },
  { name: 'Cuerda / Box', bpm: 140, desc: 'Ritmo de salto y pies' },
  { name: 'Trote ligero', bpm: 155, desc: 'Cadencia constante' },
  { name: 'Carrera', bpm: 172, desc: 'Zancada eficiente' },
];

function metroClick(time, accented) {
  if (!METRO.ctx) return;
  try {
    const o = METRO.ctx.createOscillator(), g = METRO.ctx.createGain();
    o.type = accented ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(accented ? 1280 : 880, time);
    g.gain.setValueAtTime(Math.max(0.02, METRO.vol * (accented ? 0.55 : 0.35)), time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    o.connect(g); g.connect(METRO.ctx.destination);
    o.start(time); o.stop(time + 0.05);
  } catch (e) { }
}
function metroSchedule() {
  if (!METRO.running || !METRO.ctx) return;
  const ahead = 0.12;
  while (METRO.nextTime < METRO.ctx.currentTime + ahead) {
    const accented = METRO.accent > 1 && (METRO.beat % METRO.accent === 0);
    metroClick(METRO.nextTime, accented);
    const b = METRO.beat;
    const delay = Math.max(0, (METRO.nextTime - METRO.ctx.currentTime) * 1000);
    setTimeout(() => {
      const dot = $('#metroDot');
      if (dot) {
        dot.classList.remove('pulse', 'acc-beat');
        void dot.offsetWidth;
        dot.classList.add('pulse');
        if (accented) dot.classList.add('acc-beat');
      }
      const bc = $('#metroBeatNum');
      if (bc) bc.textContent = String((b % Math.max(1, METRO.accent)) + 1);
    }, delay);
    METRO.beat++;
    METRO.nextTime += 60 / clamp(METRO.bpm, 50, 220);
  }
}
function metroStart() {
  if (METRO.running) return;
  try {
    METRO.ctx = METRO.ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (METRO.ctx.state === 'suspended') METRO.ctx.resume();
  } catch (e) { toast('Audio no disponible'); return; }
  METRO.running = true; METRO.beat = 0;
  METRO.nextTime = METRO.ctx.currentTime + 0.05;
  METRO.timer = setInterval(metroSchedule, 25);
  metroSchedule();
}
function metroStop() {
  METRO.running = false;
  if (METRO.timer) { clearInterval(METRO.timer); METRO.timer = null; }
}
function openMetronome() {
  ftEnsure();
  const sh = openSheet('🎵 Metrónomo de ritmo',
    '<div class="card" style="text-align:center">' +
      '<div id="metroDot" class="metro-dot"><span id="metroBeatNum">1</span></div>' +
      '<div style="font-size:44px;font-weight:900;letter-spacing:-1px"><span id="metroBpmVal">' + METRO.bpm + '</span> <span class="small muted" style="font-size:16px">BPM</span></div>' +
      '<input id="metroRange" type="range" min="60" max="210" step="1" value="' + METRO.bpm + '" style="width:100%;margin:10px 0">' +
      '<div class="row" style="justify-content:center;gap:8px;margin-top:8px">' +
        '<button class="btn sm" id="metroMinus">−5</button>' +
        '<button class="btn primary" id="metroToggle" style="min-width:130px">' + (METRO.running ? '⏹ Detener' : '▶️ Iniciar') + '</button>' +
        '<button class="btn sm" id="metroPlus">+5</button>' +
      '</div>' +
      '<div class="row" style="justify-content:center;gap:8px;margin-top:10px">' +
        '<button class="btn sm ghost" id="metroTap">👆 Tap tempo</button>' +
        '<select id="metroAcc" class="inp" style="width:auto;padding:6px 10px">' +
          '<option value="1"' + (METRO.accent === 1 ? ' selected' : '') + '>Sin acento</option>' +
          '<option value="2"' + (METRO.accent === 2 ? ' selected' : '') + '>Acento cada 2</option>' +
          '<option value="4"' + (METRO.accent === 4 ? ' selected' : '') + '>Acento cada 4</option>' +
        '</select>' +
      '</div>' +
      '<div class="between" style="margin-top:12px"><span class="small muted">Volumen</span><input id="metroVol" type="range" min="0.1" max="1" step="0.05" value="' + METRO.vol + '" style="width:60%"></div>' +
    '</div>' +
    '<div class="section-title"><h2>Presets de paso</h2></div>' +
    '<div class="list">' + METRO_PRESETS.map((p, i) => '<button class="item" data-mp="' + i + '" style="text-align:left;width:100%"><div class="grow"><b>' + esc(p.name) + '</b><span>' + esc(p.desc) + '</span></div><div class="kcal">' + p.bpm + '<small>BPM</small></div></button>').join('') + '</div>' +
    '<p class="small muted" style="margin-top:10px">Tip: puedes dejarlo sonando mientras usas el rastreador GPS para mantener un paso constante.</p>'
  );
  const syncUI = () => {
    $('#metroBpmVal', sh.el).textContent = String(METRO.bpm);
    $('#metroRange', sh.el).value = String(METRO.bpm);
    $('#metroToggle', sh.el).textContent = METRO.running ? '⏹ Detener' : '▶️ Iniciar';
  };
  $('#metroRange', sh.el).oninput = (e) => { METRO.bpm = clamp(num(e.target.value, 120), 60, 210); syncUI(); };
  $('#metroMinus', sh.el).onclick = () => { METRO.bpm = clamp(METRO.bpm - 5, 60, 210); syncUI(); };
  $('#metroPlus', sh.el).onclick = () => { METRO.bpm = clamp(METRO.bpm + 5, 60, 210); syncUI(); };
  $('#metroVol', sh.el).oninput = (e) => { METRO.vol = clamp(num(e.target.value, 0.5), 0.1, 1); };
  $('#metroAcc', sh.el).onchange = (e) => { METRO.accent = num(e.target.value, 4); };
  $('#metroToggle', sh.el).onclick = () => { if (METRO.running) metroStop(); else metroStart(); syncUI(); };
  $('#metroTap', sh.el).onclick = () => {
    const now = performance.now();
    METRO.taps = METRO.taps.filter(t => now - t < 3000);
    METRO.taps.push(now);
    if (METRO.taps.length >= 2) {
      let sum = 0;
      for (let i = 1; i < METRO.taps.length; i++) sum += METRO.taps[i] - METRO.taps[i - 1];
      const avg = sum / (METRO.taps.length - 1);
      METRO.bpm = clamp(Math.round(60000 / avg), 60, 210);
      syncUI();
    }
  };
  $$('[data-mp]', sh.el).forEach(b => b.onclick = () => {
    METRO.bpm = METRO_PRESETS[+b.dataset.mp].bpm;
    syncUI();
    if (!METRO.running) { metroStart(); syncUI(); }
  });
}

/* ===================== #1 GPS PARA CAMINATAS Y CARRERAS ===================== */
const GPS_ACTS = [
  { id: 'walk', name: 'Caminata', met: 4.0, emoji: '🚶' },
  { id: 'beach', name: 'Caminata rápida / playa', met: 5.0, emoji: '🏖️' },
  { id: 'jog', name: 'Trote', met: 7.5, emoji: '🏃' },
  { id: 'run', name: 'Carrera', met: 9.5, emoji: '⚡' },
];
const GPS = {
  state: 'idle', // idle | running | paused
  actId: 'walk',
  watchId: null,
  wakeLock: null,
  points: [], // {lat, lng, t, acc}
  distKm: 0,
  elapsedMs: 0,
  lastTick: 0,
  iv: null,
  map: null,
  poly: null,
  marker: null,
  leafletReady: false,
};

function loadLeaflet() {
  if (window.L) { GPS.leafletReady = true; return Promise.resolve(true); }
  if (!isOnline()) return Promise.resolve(false);
  return new Promise((res) => {
    if (!$('#leaflet-css')) {
      const l = document.createElement('link');
      l.id = 'leaflet-css'; l.rel = 'stylesheet';
      l.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(l);
    }
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    s.onload = () => { GPS.leafletReady = !!window.L; res(GPS.leafletReady); };
    s.onerror = () => res(false);
    document.head.appendChild(s);
    setTimeout(() => res(!!window.L), 4000);
  });
}
function drawOfflineMap(canvas, pts) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width = canvas.clientWidth * (window.devicePixelRatio || 1) || 640;
  const h = canvas.height = 360;
  ctx.fillStyle = '#0F1511'; ctx.fillRect(0, 0, w, h);
  // grid
  ctx.strokeStyle = 'rgba(198,255,61,.08)'; ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  if (!pts.length) {
    ctx.fillStyle = '#93A197'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Esperando señal GPS…', w / 2, h / 2);
    return;
  }
  const lats = pts.map(p => p.lat), lngs = pts.map(p => p.lng);
  let minLa = Math.min(...lats), maxLa = Math.max(...lats), minLn = Math.min(...lngs), maxLn = Math.max(...lngs);
  if (maxLa - minLa < 0.0004) { minLa -= 0.0002; maxLa += 0.0002; }
  if (maxLn - minLn < 0.0004) { minLn -= 0.0002; maxLn += 0.0002; }
  const padPx = 36;
  const toXY = (p) => [
    padPx + ((p.lng - minLn) / (maxLn - minLn)) * (w - padPx * 2),
    h - padPx - ((p.lat - minLa) / (maxLa - minLa)) * (h - padPx * 2),
  ];
  ctx.strokeStyle = '#C6FF3D'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => { const [x, y] = toXY(p); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.stroke();
  const [sx, sy] = toXY(pts[0]), [ex, ey] = toXY(pts[pts.length - 1]);
  ctx.fillStyle = '#4DB8FF'; ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#C6FF3D'; ctx.beginPath(); ctx.arc(ex, ey, 10, 0, Math.PI * 2); ctx.fill();
}
async function gpsAcquireWakeLock() {
  try { if ('wakeLock' in navigator) GPS.wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { }
}
function gpsReleaseWakeLock() {
  try { if (GPS.wakeLock) { GPS.wakeLock.release(); GPS.wakeLock = null; } } catch (e) { }
}
function gpsKcal() {
  const act = GPS_ACTS.find(a => a.id === GPS.actId) || GPS_ACTS[0];
  const kg = num(S.profile.weight, 63);
  return Math.max(0, act.met * kg * (GPS.elapsedMs / 3600000));
}
function openGpsTracker() {
  ftEnsure();
  let tab = 'live';
  const sh = openSheet('📍 GPS Caminata y Carrera', '<div id="gpsBody"></div>');
  const body = $('#gpsBody', sh.el);

  const destroyMap = () => {
    if (GPS.map) { try { GPS.map.remove(); } catch (e) { } GPS.map = null; GPS.poly = null; GPS.marker = null; }
  };

  const updateMetrics = () => {
    if (tab !== 'live') return;
    if (GPS.state === 'running' && GPS.lastTick) {
      const now = Date.now();
      GPS.elapsedMs += now - GPS.lastTick;
      GPS.lastTick = now;
    }
    const sec = GPS.elapsedMs / 1000;
    const pace = GPS.distKm >= 0.03 ? sec / GPS.distKm : 0;
    const kc = gpsKcal();
    const elD = $('#gpsDist', sh.el), elT = $('#gpsTime', sh.el), elP = $('#gpsPace', sh.el), elK = $('#gpsKcal', sh.el);
    if (elD) elD.textContent = GPS.distKm.toFixed(2);
    if (elT) elT.textContent = ftFmtClock(sec);
    if (elP) elP.textContent = ftFmtPace(pace);
    if (elK) elK.textContent = String(r0(kc));
    const cv = $('#gpsCanvas', sh.el);
    if (cv && !GPS.map) drawOfflineMap(cv, GPS.points);
    if (GPS.map && GPS.poly && GPS.points.length) {
      const ll = GPS.points.map(p => [p.lat, p.lng]);
      GPS.poly.setLatLngs(ll);
      const last = ll[ll.length - 1];
      if (!GPS.marker) GPS.marker = window.L.circleMarker(last, { radius: 8, color: '#0B0F0C', fillColor: '#C6FF3D', fillOpacity: 1, weight: 2 }).addTo(GPS.map);
      else GPS.marker.setLatLng(last);
      GPS.map.panTo(last, { animate: false });
    }
  };

  const initMap = async () => {
    destroyMap();
    const mapBox = $('#gpsMapBox', sh.el);
    if (!mapBox) return;
    const ok = await loadLeaflet();
    if (ok && window.L && $('#gpsMapBox', sh.el)) {
      mapBox.innerHTML = '<div id="gpsLeaflet" style="width:100%;height:200px;border-radius:14px;overflow:hidden"></div>';
      const center = GPS.points.length ? [GPS.points[GPS.points.length - 1].lat, GPS.points[GPS.points.length - 1].lng] : [16.8531, -99.8237];
      GPS.map = window.L.map('gpsLeaflet', { zoomControl: false, attributionControl: false }).setView(center, 16);
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(GPS.map);
      GPS.poly = window.L.polyline(GPS.points.map(p => [p.lat, p.lng]), { color: '#C6FF3D', weight: 5 }).addTo(GPS.map);
      if (GPS.points.length) {
        const last = GPS.points[GPS.points.length - 1];
        GPS.marker = window.L.circleMarker([last.lat, last.lng], { radius: 8, color: '#0B0F0C', fillColor: '#C6FF3D', fillOpacity: 1, weight: 2 }).addTo(GPS.map);
      }
    } else {
      mapBox.innerHTML = '<canvas id="gpsCanvas" style="width:100%;height:190px;border-radius:14px;display:block"></canvas><div class="small muted" style="text-align:center;margin-top:4px">Mapa sin conexión (trazo GPS local)</div>';
      drawOfflineMap($('#gpsCanvas', sh.el), GPS.points);
    }
  };

  const stopWatch = () => {
    if (GPS.watchId != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(GPS.watchId);
      GPS.watchId = null;
    }
    if (GPS.iv) { clearInterval(GPS.iv); GPS.iv = null; }
    gpsReleaseWakeLock();
  };

  const startGps = () => {
    if (!navigator.geolocation) { toast('Tu navegador no tiene GPS'); return; }
    if (GPS.state === 'idle') { GPS.points = []; GPS.distKm = 0; GPS.elapsedMs = 0; }
    GPS.state = 'running';
    GPS.lastTick = Date.now();
    gpsAcquireWakeLock();
    speak('Iniciando rastreo GPS');
    GPS.watchId = navigator.geolocation.watchPosition((pos) => {
      if (GPS.state !== 'running') return;
      const { latitude: lat, longitude: lng, accuracy: acc } = pos.coords;
      if (acc && acc > 65 && GPS.points.length > 0) return;
      const pt = { lat, lng, t: Date.now(), acc: Math.round(acc || 0) };
      if (GPS.points.length) {
        const prev = GPS.points[GPS.points.length - 1];
        const d = ftHaversineKm(prev, pt);
        if (d < 0.003 || d > 0.35) return; // ignora ruido o saltos irreales
        GPS.distKm += d;
      }
      GPS.points.push(pt);
      const st = $('#gpsStatus', sh.el);
      if (st) st.textContent = 'Señal GPS activa (±' + (pt.acc || 5) + ' m) · ' + GPS.points.length + ' puntos';
      updateMetrics();
    }, (err) => {
      const st = $('#gpsStatus', sh.el);
      if (st) st.textContent = err.code === 1 ? 'Permiso de ubicación denegado' : 'Buscando señal GPS…';
    }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 });
    if (GPS.iv) clearInterval(GPS.iv);
    GPS.iv = setInterval(updateMetrics, 1000);
    draw();
  };

  const pauseGps = () => {
    updateMetrics();
    GPS.state = 'paused';
    stopWatch();
    speak('Pausa');
    draw();
  };

  const finishGps = () => {
    updateMetrics();
    stopWatch();
    const act = GPS_ACTS.find(a => a.id === GPS.actId) || GPS_ACTS[0];
    const mins = Math.max(1, Math.round(GPS.elapsedMs / 60000));
    const sec = Math.round(GPS.elapsedMs / 1000);
    const dist = r1(GPS.distKm * 10) / 10; // 2 decimales abajo
    const dist2 = Math.round(GPS.distKm * 100) / 100;
    const pace = dist2 >= 0.05 ? Math.round(sec / dist2) : 0;
    const kcal = Math.max(5, r0(gpsKcal()));
    // downsample puntos para ahorrar espacio
    const step = Math.max(1, Math.ceil(GPS.points.length / 120));
    const compactPts = GPS.points.filter((_, i) => i % step === 0 || i === GPS.points.length - 1).map(p => [r1(p.lat * 10000) / 10000, r1(p.lng * 10000) / 10000]);
    const route = { id: uid(), d: dkey(), actId: act.id, name: act.name, distKm: dist2, sec, pace, kcal, pts: compactPts };
    S.gpsRoutes.unshift(route);
    const wObj = {
      id: uid(), d: dkey(), name: act.emoji + ' ' + act.name + ' GPS (' + dist2.toFixed(2) + ' km)',
      minutes: mins, kcal, activityMet: act.met, gpsRouteId: route.id, distKm: dist2, paceSec: pace,
      exercises: [{ name: act.name, type: 'distance', sets: [{ dist: Math.round(dist2 * 1000), time: sec, done: true }] }],
    };
    S.workouts.unshift(wObj);
    GPS.state = 'idle'; GPS.points = []; GPS.distKm = 0; GPS.elapsedMs = 0;
    save(); render();
    ftNotifyPRAndXP('workout', wObj);
    toast('Ruta guardada y registrada (' + dist2.toFixed(2) + ' km · ' + kcal + ' kcal)');
    tab = 'history';
    draw();
  };

  const draw = () => {
    body.innerHTML =
      '<div class="seg" style="margin-bottom:12px">' +
        '<button id="gpsTabLive" class="' + (tab === 'live' ? 'on' : '') + '">En vivo</button>' +
        '<button id="gpsTabHist" class="' + (tab === 'history' ? 'on' : '') + '">Historial (' + S.gpsRoutes.length + ')</button>' +
      '</div>' +
      (tab === 'live' ? (
        '<div class="chips" style="margin-bottom:10px">' + GPS_ACTS.map(a => '<button class="chip ' + (GPS.actId === a.id ? 'on' : '') + '" data-gact="' + a.id + '">' + a.emoji + ' ' + esc(a.name) + '</button>').join('') + '</div>' +
        '<div id="gpsMapBox" style="margin-bottom:10px"></div>' +
        '<div id="gpsStatus" class="small muted" style="text-align:center;margin-bottom:10px">' + (GPS.state === 'running' ? 'Rastreando GPS (pantalla activa)…' : GPS.state === 'paused' ? 'En pausa' : 'Listo para iniciar. Mantén la app abierta durante el recorrido.') + '</div>' +
        '<div class="grid2" style="margin-bottom:12px">' +
          '<div class="card tight" style="text-align:center"><div id="gpsDist" style="font-size:30px;font-weight:900;color:var(--acc)">' + GPS.distKm.toFixed(2) + '</div><div class="small muted">km</div></div>' +
          '<div class="card tight" style="text-align:center"><div id="gpsTime" style="font-size:30px;font-weight:900">' + ftFmtClock(GPS.elapsedMs / 1000) + '</div><div class="small muted">tiempo</div></div>' +
          '<div class="card tight" style="text-align:center"><div id="gpsPace" style="font-size:22px;font-weight:800">' + ftFmtPace(GPS.distKm >= 0.03 ? (GPS.elapsedMs / 1000) / GPS.distKm : 0) + '</div><div class="small muted">ritmo</div></div>' +
          '<div class="card tight" style="text-align:center"><div id="gpsKcal" style="font-size:22px;font-weight:800">' + r0(gpsKcal()) + '</div><div class="small muted">kcal aprox.</div></div>' +
        '</div>' +
        '<div class="row" style="gap:8px">' +
          (GPS.state === 'idle' ? '<button class="btn primary block" id="gpsStart">▶️ Iniciar GPS</button>' :
            GPS.state === 'running' ? '<button class="btn block" id="gpsPause">⏸ Pausar</button><button class="btn primary block" id="gpsFinish">✅ Terminar y guardar</button>' :
            '<button class="btn primary block" id="gpsStart">▶️ Reanudar</button><button class="btn block" id="gpsFinish">✅ Guardar</button>') +
        '</div>' +
        '<div class="row" style="margin-top:8px;justify-content:space-between">' +
          '<button class="btn sm ghost" id="gpsMetro">🎵 Metrónomo (' + (METRO.running ? METRO.bpm + ' BPM ON' : 'OFF') + ')</button>' +
          (GPS.state !== 'idle' ? '<button class="btn sm ghost" id="gpsDiscard" style="color:var(--red)">Descartar</button>' : '') +
        '</div>'
      ) : (
        !S.gpsRoutes.length ? '<div class="empty">Todavía no guardas ninguna ruta GPS.</div>' :
        '<div class="list">' + S.gpsRoutes.map(r =>
          '<div class="card tight" style="margin-bottom:8px">' +
            '<div class="between"><div><b>' + esc(r.name) + '</b><div class="small muted">' + fmtDate(r.d) + ' · ' + fmtShort(r.d) + '</div></div><div class="kcal">' + r.distKm.toFixed(2) + '<small>km</small></div></div>' +
            '<div class="grid3" style="margin-top:8px"><div class="stat"><b>' + ftFmtClock(r.sec) + '</b><span>Tiempo</span></div><div class="stat"><b>' + ftFmtPace(r.pace) + '</b><span>Ritmo</span></div><div class="stat"><b>' + r0(r.kcal) + '</b><span>kcal</span></div></div>' +
            (r.pts && r.pts.length > 1 ? '<canvas class="gps-mini" data-rid="' + r.id + '" style="width:100%;height:110px;border-radius:10px;margin-top:8px;display:block"></canvas>' : '') +
            '<div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn sm ghost" data-gdel="' + r.id + '" style="color:var(--red)">Eliminar</button></div>' +
          '</div>'
        ).join('') + '</div>'
      ));

    $('#gpsTabLive', sh.el).onclick = () => { tab = 'live'; draw(); };
    $('#gpsTabHist', sh.el).onclick = () => { destroyMap(); tab = 'history'; draw(); };
    if (tab === 'live') {
      initMap();
      $$('[data-gact]', sh.el).forEach(b => b.onclick = () => { GPS.actId = b.dataset.gact; draw(); });
      if ($('#gpsStart', sh.el)) $('#gpsStart', sh.el).onclick = startGps;
      if ($('#gpsPause', sh.el)) $('#gpsPause', sh.el).onclick = pauseGps;
      if ($('#gpsFinish', sh.el)) $('#gpsFinish', sh.el).onclick = finishGps;
      if ($('#gpsMetro', sh.el)) $('#gpsMetro', sh.el).onclick = () => openMetronome();
      if ($('#gpsDiscard', sh.el)) $('#gpsDiscard', sh.el).onclick = () => { stopWatch(); GPS.state = 'idle'; GPS.points = []; GPS.distKm = 0; GPS.elapsedMs = 0; draw(); };
    } else {
      $$('.gps-mini', sh.el).forEach(cv => {
        const r = S.gpsRoutes.find(x => x.id === cv.dataset.rid);
        if (r && r.pts) drawOfflineMap(cv, r.pts.map(p => ({ lat: p[0], lng: p[1] })));
      });
      $$('[data-gdel]', sh.el).forEach(b => b.onclick = () => {
        S.gpsRoutes = S.gpsRoutes.filter(x => x.id !== b.dataset.gdel);
        save(); draw();
      });
    }
  };
  draw();
}

/* ===================== #3 CONTADOR DE GOLPES DE BOX ===================== */
const PUNCH = {
  running: false, calibrating: false,
  mode: 'arm', // arm | pocket
  threshold: 16, // m/s^2 peak over gravity
  rounds: 3, roundSec: 180, restSec: 60,
  curRound: 1, phase: 'WORK', left: 180,
  roundCounts: [], total: 0, lastPeak: 0,
  calPeaks: [], iv: null, handler: null,
};

async function requestMotionPerm() {
  if (typeof DeviceMotionEvent === 'undefined') return { ok: false, msg: 'Este dispositivo no tiene sensor de movimiento.' };
  if (typeof DeviceMotionEvent.requestPermission === 'function') {
    try {
      const r = await DeviceMotionEvent.requestPermission();
      if (r !== 'granted') return { ok: false, msg: 'Permiso de sensor denegado. Actívalo en Ajustes de Safari.' };
    } catch (e) {
      return { ok: false, msg: 'No se pudo pedir permiso al sensor en este navegador.' };
    }
  }
  return { ok: true };
}

function openPunchCounter() {
  ftEnsure();
  const sh = openSheet('🥊 Contador de golpes de box', '<div id="punchBody"></div>');
  const body = $('#punchBody', sh.el);

  const detachMotion = () => {
    if (PUNCH.handler) { window.removeEventListener('devicemotion', PUNCH.handler); PUNCH.handler = null; }
    if (PUNCH.iv) { clearInterval(PUNCH.iv); PUNCH.iv = null; }
  };

  const attachMotion = (onPeak) => {
    detachMotion();
    PUNCH.handler = (ev) => {
      const a = ev.acceleration && (ev.acceleration.x != null) ? ev.acceleration : ev.accelerationIncludingGravity;
      if (!a) return;
      const gx = a.x || 0, gy = a.y || 0, gz = a.z || 0;
      let mag = Math.sqrt(gx * gx + gy * gy + gz * gz);
      if (!(ev.acceleration && ev.acceleration.x != null)) mag = Math.abs(mag - 9.81);
      const now = Date.now();
      const mult = PUNCH.mode === 'pocket' ? 0.72 : 1.0;
      if (mag >= PUNCH.threshold * mult && now - PUNCH.lastPeak > 240) {
        PUNCH.lastPeak = now;
        onPeak(mag);
      }
    };
    window.addEventListener('devicemotion', PUNCH.handler);
  };

  const startCalibration = async () => {
    const perm = await requestMotionPerm();
    if (!perm.ok) { toast(perm.msg); return; }
    PUNCH.calibrating = true; PUNCH.calPeaks = [];
    const oldThr = PUNCH.threshold; PUNCH.threshold = 7;
    draw();
    attachMotion((mag) => {
      PUNCH.calPeaks.push(mag);
      beep(920, 60);
      const st = $('#calProg', sh.el);
      if (st) st.textContent = 'Golpes detectados: ' + PUNCH.calPeaks.length + ' / 5';
      if (PUNCH.calPeaks.length >= 5) {
        detachMotion();
        const avg = PUNCH.calPeaks.reduce((a, b) => a + b, 0) / PUNCH.calPeaks.length;
        PUNCH.threshold = clamp(Math.round(avg * 0.68), 8, 28);
        PUNCH.calibrating = false;
        toast('Calibrado: sensibilidad ' + PUNCH.threshold);
        draw();
      }
    });
    setTimeout(() => {
      if (PUNCH.calibrating) {
        detachMotion();
        PUNCH.threshold = oldThr;
        PUNCH.calibrating = false;
        toast('Calibración terminada');
        draw();
      }
    }, 15000);
  };

  const finishPunchSession = () => {
    detachMotion();
    PUNCH.running = false;
    const mins = Math.max(1, Math.round((PUNCH.curRound * PUNCH.roundSec) / 60));
    const kcal = Math.max(15, r0(9 * num(S.profile.weight, 63) * (mins / 60)));
    const sess = { id: uid(), d: dkey(), total: PUNCH.total, rounds: PUNCH.roundCounts.slice(), mode: PUNCH.mode, minutes: mins };
    S.punchSessions.unshift(sess);
    const wObj = {
      id: uid(), d: dkey(), name: '🥊 Box · ' + PUNCH.total + ' golpes (' + PUNCH.roundCounts.length + ' rounds)',
      minutes: mins, kcal, activityMet: 9,
      exercises: [{ name: 'Box con costal', type: 'rounds', sets: PUNCH.roundCounts.map((c, i) => ({ rounds: 1, reps: c, time: PUNCH.roundSec, done: true, notes: 'Round ' + (i + 1) })) }],
    };
    S.workouts.unshift(wObj);
    save(); render();
    ftNotifyPRAndXP('workout', wObj);
    speak('Sesión terminada. Total ' + PUNCH.total + ' golpes.');
    toast('Guardado: ' + PUNCH.total + ' golpes · ' + kcal + ' kcal');
    draw();
  };

  const startSession = async () => {
    const perm = await requestMotionPerm();
    if (!perm.ok) { toast(perm.msg); return; }
    PUNCH.running = true; PUNCH.calibrating = false;
    PUNCH.curRound = 1; PUNCH.phase = 'WORK'; PUNCH.left = PUNCH.roundSec;
    PUNCH.total = 0; PUNCH.roundCounts = [0];
    beep(1000, 220); speak('Round 1. ¡A tirar golpes!');
    attachMotion(() => {
      if (!PUNCH.running || PUNCH.phase !== 'WORK') return;
      PUNCH.total++;
      PUNCH.roundCounts[PUNCH.curRound - 1] = (PUNCH.roundCounts[PUNCH.curRound - 1] || 0) + 1;
      const elT = $('#pTotal', sh.el), elR = $('#pRoundCnt', sh.el);
      if (elT) elT.textContent = String(PUNCH.total);
      if (elR) elR.textContent = String(PUNCH.roundCounts[PUNCH.curRound - 1]);
    });
    PUNCH.iv = setInterval(() => {
      if (!PUNCH.running) return;
      PUNCH.left--;
      if (PUNCH.left <= 3 && PUNCH.left > 0) beep(740, 90);
      if (PUNCH.left <= 0) {
        if (PUNCH.phase === 'WORK') {
          if (PUNCH.curRound >= PUNCH.rounds) { finishPunchSession(); return; }
          PUNCH.phase = 'REST'; PUNCH.left = PUNCH.restSec;
          beep(520, 260); speak('Descanso');
        } else {
          PUNCH.curRound++; PUNCH.phase = 'WORK'; PUNCH.left = PUNCH.roundSec;
          PUNCH.roundCounts[PUNCH.curRound - 1] = 0;
          beep(1040, 260);
          speak(PUNCH.curRound === PUNCH.rounds ? 'Último round' : 'Round ' + PUNCH.curRound);
        }
        draw();
      } else {
        const elClock = $('#pClock', sh.el);
        if (elClock) elClock.textContent = ftFmtClock(PUNCH.left);
      }
    }, 1000);
    draw();
  };

  const draw = () => {
    body.innerHTML =
      '<div class="note" style="margin-bottom:10px">ℹ️ El conteo usa el acelerómetro del cel y es <b>aproximado</b>. Coloca el cel firme en un brazalete o en tu bolsillo.</div>' +
      (PUNCH.calibrating ? (
        '<div class="card" style="text-align:center"><h3>🎯 Calibrando sensibilidad</h3><p class="small muted">Lanza 5 golpes a tu ritmo normal con el cel puesto.</p><div id="calProg" style="font-size:22px;font-weight:800;margin:12px 0">Golpes detectados: 0 / 5</div><button class="btn sm ghost" id="calCancel">Cancelar</button></div>'
      ) : PUNCH.running ? (
        '<div class="card" style="text-align:center">' +
          '<div class="tag">' + (PUNCH.phase === 'WORK' ? '🔥 ROUND ' + PUNCH.curRound + ' DE ' + PUNCH.rounds : '😮‍💨 DESCANSO') + '</div>' +
          '<div id="pClock" style="font-size:48px;font-weight:900;margin:8px 0">' + ftFmtClock(PUNCH.left) + '</div>' +
          '<div class="grid2" style="margin:10px 0">' +
            '<div class="stat"><b id="pRoundCnt" style="font-size:32px;color:var(--acc)">' + (PUNCH.roundCounts[PUNCH.curRound - 1] || 0) + '</b><span>Este round</span></div>' +
            '<div class="stat"><b id="pTotal" style="font-size:32px">' + PUNCH.total + '</b><span>Total golpes</span></div>' +
          '</div>' +
          '<div class="row" style="gap:8px;margin-top:12px"><button class="btn block" id="pSim">+1 prueba</button><button class="btn primary block" id="pFinish">✅ Terminar y guardar</button></div>' +
        '</div>'
      ) : (
        '<div class="card">' +
          '<label class="f">Dónde llevas el cel</label>' +
          '<div class="seg" style="margin-bottom:10px"><button id="pmArm" class="' + (PUNCH.mode === 'arm' ? 'on' : '') + '">💪 En el brazo</button><button id="pmPok" class="' + (PUNCH.mode === 'pocket' ? 'on' : '') + '">👖 En el bolsillo</button></div>' +
          '<div class="grid3" style="margin-bottom:10px">' +
            '<div><label class="f">Rounds</label><input class="inp" id="pRounds" type="number" min="1" max="15" value="' + PUNCH.rounds + '"></div>' +
            '<div><label class="f">Round (s)</label><input class="inp" id="pWork" type="number" min="30" max="300" value="' + PUNCH.roundSec + '"></div>' +
            '<div><label class="f">Descanso (s)</label><input class="inp" id="pRest" type="number" min="15" max="180" value="' + PUNCH.restSec + '"></div>' +
          '</div>' +
          '<div class="between"><label class="f" style="margin:0">Sensibilidad (umbral: <span id="pThrV">' + PUNCH.threshold + '</span>)</label><button class="link" id="pCalBtn">🎯 Calibrar</button></div>' +
          '<input id="pThr" type="range" min="8" max="28" value="' + PUNCH.threshold + '" style="width:100%;margin:6px 0 12px">' +
          '<button class="btn primary block" id="pStart">🥊 Iniciar ronda</button>' +
        '</div>' +
        (S.punchSessions.length ? '<div class="section-title"><h2>Últimas sesiones</h2></div><div class="list">' + S.punchSessions.slice(0, 5).map(s => '<div class="item"><div class="grow"><b>' + s.total + ' golpes</b><span>' + fmtDate(s.d) + ' · ' + s.rounds.length + ' rounds (' + s.rounds.join(', ') + ')</span></div><div class="kcal">' + s.minutes + '<small>min</small></div></div>').join('') + '</div>' : '')
      ));

    if ($('#calCancel', sh.el)) $('#calCancel', sh.el).onclick = () => { detachMotion(); PUNCH.calibrating = false; draw(); };
    if ($('#pmArm', sh.el)) $('#pmArm', sh.el).onclick = () => { PUNCH.mode = 'arm'; draw(); };
    if ($('#pmPok', sh.el)) $('#pmPok', sh.el).onclick = () => { PUNCH.mode = 'pocket'; draw(); };
    if ($('#pThr', sh.el)) $('#pThr', sh.el).oninput = (e) => { PUNCH.threshold = num(e.target.value, 16); $('#pThrV', sh.el).textContent = String(PUNCH.threshold); };
    if ($('#pCalBtn', sh.el)) $('#pCalBtn', sh.el).onclick = startCalibration;
    if ($('#pStart', sh.el)) $('#pStart', sh.el).onclick = () => {
      PUNCH.rounds = clamp(num($('#pRounds', sh.el).value, 3), 1, 15);
      PUNCH.roundSec = clamp(num($('#pWork', sh.el).value, 180), 30, 300);
      PUNCH.restSec = clamp(num($('#pRest', sh.el).value, 60), 15, 180);
      startSession();
    };
    if ($('#pSim', sh.el)) $('#pSim', sh.el).onclick = () => {
      if (PUNCH.phase !== 'WORK') return;
      PUNCH.total++; PUNCH.roundCounts[PUNCH.curRound - 1] = (PUNCH.roundCounts[PUNCH.curRound - 1] || 0) + 1;
      $('#pTotal', sh.el).textContent = String(PUNCH.total);
      $('#pRoundCnt', sh.el).textContent = String(PUNCH.roundCounts[PUNCH.curRound - 1]);
    };
    if ($('#pFinish', sh.el)) $('#pFinish', sh.el).onclick = finishPunchSession;
  };
  draw();
}

/* ===================== #9 TIMER DE INTERVALOS HIIT / TABATA ===================== */
const HIIT_PRESETS = [
  { name: 'Tabata clásico', prep: 10, work: 20, rest: 10, rounds: 8, sets: 1, setRest: 60 },
  { name: 'HIIT 30/30', prep: 10, work: 30, rest: 30, rounds: 10, sets: 1, setRest: 60 },
  { name: 'HIIT 40/20', prep: 10, work: 40, rest: 20, rounds: 8, sets: 2, setRest: 90 },
  { name: 'EMOM 10 min', prep: 5, work: 50, rest: 10, rounds: 10, sets: 1, setRest: 60 },
  { name: 'Box explosivo', prep: 10, work: 120, rest: 30, rounds: 4, sets: 1, setRest: 60 },
];

function openHiitTimer(preset) {
  ftEnsure();
  const cfg = Object.assign({ name: 'Tabata clásico', prep: 10, work: 20, rest: 10, rounds: 8, sets: 1, setRest: 60 }, preset || {});
  const sh = openSheet('⚡ Timer HIIT / Tabata', '<div id="hiitBody"></div>');
  const body = $('#hiitBody', sh.el);
  let state = 'setup', iv = null, phase = 'PREP', left = cfg.prep, round = 1, setNum = 1, totalSec = 0, paused = false;

  const stop = () => { if (iv) { clearInterval(iv); iv = null; } };
  const totalPlanSec = () => cfg.prep + cfg.sets * (cfg.rounds * cfg.work + (cfg.rounds - 1) * cfg.rest) + (cfg.sets - 1) * cfg.setRest;

  const nextPhase = () => {
    if (phase === 'PREP') {
      phase = 'WORK'; left = cfg.work; beep(1040, 220); vibrate([120, 60, 120]);
      speak(round === cfg.rounds && setNum === cfg.sets ? 'Último round, ¡dale!' : 'Trabajo');
    } else if (phase === 'WORK') {
      if (round < cfg.rounds) {
        phase = 'REST'; left = cfg.rest; beep(520, 240); speak('Descanso');
      } else if (setNum < cfg.sets) {
        phase = 'SETREST'; left = cfg.setRest; beep(440, 300); speak('Descanso entre series');
      } else {
        stop(); state = 'done'; beep(1100, 350); vibrate([200, 100, 200]); speak('¡Terminaste tu sesión HIIT!');
      }
    } else if (phase === 'REST') {
      round++; phase = 'WORK'; left = cfg.work; beep(1040, 220);
      speak(round === cfg.rounds && setNum === cfg.sets ? 'Último round' : 'Round ' + round);
    } else if (phase === 'SETREST') {
      setNum++; round = 1; phase = 'WORK'; left = cfg.work; beep(1040, 220);
      speak('Serie ' + setNum + ', ¡vamos!');
    }
  };

  const start = () => {
    state = 'run'; paused = false; phase = cfg.prep > 0 ? 'PREP' : 'WORK';
    left = cfg.prep > 0 ? cfg.prep : cfg.work; round = 1; setNum = 1; totalSec = 0;
    beep(880, 160); speak(phase === 'PREP' ? 'Prepárate' : '¡Vamos!');
    stop();
    iv = setInterval(() => {
      if (paused || state !== 'run') return;
      totalSec++; left--;
      if (left <= 3 && left > 0) { beep(760, 90); speak(String(left)); }
      if (left <= 0) nextPhase();
      draw();
    }, 1000);
    draw();
  };

  const draw = () => {
    if (state === 'setup') {
      body.innerHTML =
        '<div class="chips" style="margin-bottom:10px">' + HIIT_PRESETS.map((p, i) => '<button class="chip ' + (cfg.name === p.name ? 'on' : '') + '" data-hp="' + i + '">' + esc(p.name) + '</button>').join('') + '</div>' +
        '<div class="card">' +
          '<div class="grid2" style="margin-bottom:8px">' +
            '<div><label class="f">Trabajo (s)</label><input class="inp" id="hWork" type="number" min="5" max="600" value="' + cfg.work + '"></div>' +
            '<div><label class="f">Descanso (s)</label><input class="inp" id="hRest" type="number" min="0" max="300" value="' + cfg.rest + '"></div>' +
            '<div><label class="f">Rounds</label><input class="inp" id="hRounds" type="number" min="1" max="50" value="' + cfg.rounds + '"></div>' +
            '<div><label class="f">Series</label><input class="inp" id="hSets" type="number" min="1" max="10" value="' + cfg.sets + '"></div>' +
            '<div><label class="f">Preparación (s)</label><input class="inp" id="hPrep" type="number" min="0" max="60" value="' + cfg.prep + '"></div>' +
            '<div><label class="f">Desc. entre series (s)</label><input class="inp" id="hSRest" type="number" min="10" max="300" value="' + cfg.setRest + '"></div>' +
          '</div>' +
          '<div class="between small muted" style="margin:8px 0 12px"><span>Duración total estimada</span><b>' + ftFmtClock(totalPlanSec()) + '</b></div>' +
          '<button class="btn primary block" id="hStart">▶️ Iniciar intervalos</button>' +
        '</div>';
      $$('[data-hp]', sh.el).forEach(b => b.onclick = () => { Object.assign(cfg, HIIT_PRESETS[+b.dataset.hp]); draw(); });
      const sync = () => {
        cfg.work = clamp(num($('#hWork', sh.el).value, 20), 5, 600);
        cfg.rest = clamp(num($('#hRest', sh.el).value, 10), 0, 300);
        cfg.rounds = clamp(num($('#hRounds', sh.el).value, 8), 1, 50);
        cfg.sets = clamp(num($('#hSets', sh.el).value, 1), 1, 10);
        cfg.prep = clamp(num($('#hPrep', sh.el).value, 10), 0, 60);
        cfg.setRest = clamp(num($('#hSRest', sh.el).value, 60), 10, 300);
      };
      $('#hStart', sh.el).onclick = () => { sync(); start(); };
    } else if (state === 'run') {
      const col = phase === 'WORK' ? 'var(--acc)' : phase === 'PREP' ? 'var(--orange)' : 'var(--blue)';
      const lbl = phase === 'WORK' ? '🔥 TRABAJO' : phase === 'PREP' ? '⏱ PREPÁRATE' : phase === 'SETREST' ? '💧 DESCANSO SERIE' : '😮‍💨 DESCANSO';
      body.innerHTML =
        '<div class="card" style="text-align:center;border-color:' + col + '">' +
          '<div style="font-weight:800;color:' + col + ';letter-spacing:1px">' + lbl + '</div>' +
          '<div style="font-size:64px;font-weight:900;margin:10px 0">' + ftFmtClock(left) + '</div>' +
          '<div class="small muted">Round ' + round + '/' + cfg.rounds + (cfg.sets > 1 ? ' · Serie ' + setNum + '/' + cfg.sets : '') + '</div>' +
          '<div class="row" style="gap:8px;margin-top:16px">' +
            '<button class="btn block" id="hPause">' + (paused ? '▶️ Reanudar' : '⏸ Pausar') + '</button>' +
            '<button class="btn block" id="hSkip">⏭ Siguiente</button>' +
            '<button class="btn ghost" id="hStop" style="color:var(--red)">Salir</button>' +
          '</div>' +
        '</div>';
      $('#hPause', sh.el).onclick = () => { paused = !paused; draw(); };
      $('#hSkip', sh.el).onclick = () => { nextPhase(); draw(); };
      $('#hStop', sh.el).onclick = () => { stop(); state = 'setup'; draw(); };
    } else {
      const mins = Math.max(1, Math.round(totalSec / 60));
      const kcal = Math.max(10, r0(8.5 * num(S.profile.weight, 63) * (mins / 60)));
      body.innerHTML =
        '<div class="card" style="text-align:center">' +
          '<div style="font-size:44px">🎉</div><h2>¡Intervalos completos!</h2>' +
          '<p class="small muted">' + esc(cfg.name) + ' · ' + mins + ' min · ~' + kcal + ' kcal</p>' +
          '<button class="btn primary block" id="hLog">💾 Guardar como entrenamiento</button>' +
          '<button class="btn block" id="hAgain" style="margin-top:8px">🔁 Repetir</button>' +
        '</div>';
      $('#hLog', sh.el).onclick = () => {
        const wObj = { id: uid(), d: dkey(), name: '⚡ ' + cfg.name, minutes: mins, kcal, activityMet: 8.5, exercises: [{ name: cfg.name, type: 'rounds', sets: [{ rounds: cfg.rounds * cfg.sets, time: cfg.work, done: true }] }] };
        S.workouts.unshift(wObj); save(); render();
        ftNotifyPRAndXP('workout', wObj);
        toast('HIIT guardado en tu historial'); sh.close();
      };
      $('#hAgain', sh.el).onclick = () => { state = 'setup'; draw(); };
    }
  };
  const origClose = sh.close;
  sh.close = () => { stop(); origClose(); };
  draw();
}

/* ===================== #13 GUÍA DE TÉCNICA DE BOX ===================== */
const BOX_PUNCHES = [
  { num: 1, name: 'Jab (1)', hand: 'Mano adelantada', cue: 'Extiende recto desde la barbilla, gira el puño al final y regresa rápido a tu guardia. Mantén el hombro protegiendo la quijada.', svg: '<svg viewBox="0 0 120 70" class="box-svg"><circle cx="28" cy="35" r="12" fill="none" stroke="var(--muted)" stroke-width="2"/><path d="M40 35 L95 35" stroke="var(--acc)" stroke-width="4" stroke-linecap="round"/><polygon points="95,28 110,35 95,42" fill="var(--acc)"/></svg>' },
  { num: 2, name: 'Cruzado / Recto (2)', hand: 'Mano atrasada', cue: 'Pivotea el pie trasero, rota cadera y hombro, lanza el puño recto al frente mientras tu otra mano cuida tu barbilla.', svg: '<svg viewBox="0 0 120 70" class="box-svg"><circle cx="28" cy="42" r="12" fill="none" stroke="var(--muted)" stroke-width="2"/><path d="M36 44 Q62 32 96 28" fill="none" stroke="var(--orange)" stroke-width="4" stroke-linecap="round"/><polygon points="94,21 110,27 96,35" fill="var(--orange)"/></svg>' },
  { num: 3, name: 'Gancho izquierdo (3)', hand: 'Mano adelantada', cue: 'Codo a 90° paralelo al piso, pivotea el pie delantero y gira el tronco como un bloque. No abras demasiado el brazo.', svg: '<svg viewBox="0 0 120 70" class="box-svg"><circle cx="28" cy="40" r="12" fill="none" stroke="var(--muted)" stroke-width="2"/><path d="M35 28 C55 10, 90 12, 95 34" fill="none" stroke="var(--cyan)" stroke-width="4" stroke-linecap="round"/><polygon points="88,32 96,46 102,32" fill="var(--cyan)"/></svg>' },
  { num: 4, name: 'Gancho derecho (4)', hand: 'Mano atrasada', cue: 'Transfiere peso al pie delantero, codo arriba y puño corto en arco cerrado hacia el objetivo.', svg: '<svg viewBox="0 0 120 70" class="box-svg"><circle cx="28" cy="30" r="12" fill="none" stroke="var(--muted)" stroke-width="2"/><path d="M35 42 C55 60, 90 58, 95 36" fill="none" stroke="var(--purple)" stroke-width="4" stroke-linecap="round"/><polygon points="88,38 96,24 102,38" fill="var(--purple)"/></svg>' },
  { num: 5, name: 'Uppercut izquierdo (5)', hand: 'Mano adelantada', cue: 'Flexiona ligeramente rodillas, baja el puño unos centímetros (sin exagerar) y sube impulsando con piernas y cadera.', svg: '<svg viewBox="0 0 120 70" class="box-svg"><circle cx="28" cy="48" r="12" fill="none" stroke="var(--muted)" stroke-width="2"/><path d="M40 52 Q72 52 86 22" fill="none" stroke="var(--pink)" stroke-width="4" stroke-linecap="round"/><polygon points="79,22 90,11 93,26" fill="var(--pink)"/></svg>' },
  { num: 6, name: 'Uppercut derecho (6)', hand: 'Mano atrasada', cue: 'Gira el pie trasero, empuja desde el suelo y sube el puño con palma hacia ti protegiendo el rostro con la izquierda.', svg: '<svg viewBox="0 0 120 70" class="box-svg"><circle cx="28" cy="48" r="12" fill="none" stroke="var(--muted)" stroke-width="2"/><path d="M42 54 Q80 50 94 20" fill="none" stroke="var(--blue)" stroke-width="4" stroke-linecap="round"/><polygon points="87,20 98,10 100,25" fill="var(--blue)"/></svg>' },
];
const BOX_DEFENSE = [
  { name: 'Guardia básica', cue: 'Pies al ancho de hombros, pie dominante atrás en 45°, rodillas suaves, barbilla abajo, manos pegadas a pómulos y codos cerrados cubriendo costillas.' },
  { name: 'Desplazamiento (Footwork)', cue: 'Nunca cruces los pies. Si vas adelante, mueve primero el pie delantero; si vas atrás, primero el trasero. Mantén siempre tu base.' },
  { name: 'Esquive (Slip)', cue: 'Rota ligeramente hombros y cadera para sacar la cabeza de la línea central sin bajar la guardia ni perder equilibrio.' },
  { name: 'Rol (Bob & Weave)', cue: 'Flexiona las rodillas (no la espalda) dibujando una "U" con la cabeza para pasar por debajo de un gancho imaginario.' },
  { name: 'Bloqueo alto', cue: 'Sube los guantes cubriendo sienes y frente, mentón pegado al pecho, codos juntos para absorber.' },
];
const BOX_COMBOS_GUIDE = [
  { name: '1 - 2 (Clásico)', seq: 'Jab + Recto', level: 'Principiante', steps: '1) Lanza jab rápido para medir distancia. 2) Gira cadera y conecta recto. 3) Regresa manos a la barbilla.' },
  { name: '1 - 1 - 2', seq: 'Doble Jab + Recto', level: 'Principiante', steps: '1) Primer jab suave, segundo jab con paso. 2) Recto firme. 3) Paso atrás en guardia.' },
  { name: '1 - 2 - 3', seq: 'Jab + Recto + Gancho izq.', level: 'Principiante', steps: '1) 1-2 al frente. 2) Aprovecha la rotación de vuelta para conectar el gancho izquierdo.' },
  { name: '1 - 2 - Slip - 2', seq: 'Jab + Recto + Esquive + Recto', level: 'Intermedio', steps: '1) Conecta 1-2. 2) Esquiva hacia afuera del lado derecho. 3) Responde con recto.' },
  { name: '1 - 2 - 3 - 2', seq: 'Combinación de 4 golpes', level: 'Intermedio', steps: '1) Ritmo fluido izquierda-derecha-izquierda-derecha. 2) Exhala en cada golpe.' },
  { name: '1 - 6 - 3 - 2', seq: 'Jab + Upper der. + Gancho izq. + Recto', level: 'Intermedio', steps: '1) Jab para entrar. 2) Uppercut derecho. 3) Gancho izquierdo corto y cierra con recto.' },
  { name: '2 - 3 - 2 + Rol', seq: 'Recto + Gancho + Recto + Rol', level: 'Intermedio', steps: '1) Empieza con recto, sigue gancho y recto. 2) Termina haciendo una "U" con rodillas.' },
  { name: '1 - 2 - 5 - 2', seq: 'Jab + Recto + Upper izq. + Recto', level: 'Avanzado', steps: '1) 1-2 arriba. 2) Flexiona leve y sube uppercut izquierdo. 3) Remata con recto.' },
];

function openBoxGuide() {
  ftEnsure();
  let tab = 'punches';
  const sh = openSheet('🥊 Guía de técnica de box', '<div id="bgBody"></div>');
  const body = $('#bgBody', sh.el);
  const draw = () => {
    body.innerHTML =
      '<div class="seg" style="margin-bottom:12px">' +
        '<button data-bgt="punches" class="' + (tab === 'punches' ? 'on' : '') + '">Golpes 1–6</button>' +
        '<button data-bgt="defense" class="' + (tab === 'defense' ? 'on' : '') + '">Guardia y Defensa</button>' +
        '<button data-bgt="combos" class="' + (tab === 'combos' ? 'on' : '') + '">Combos</button>' +
      '</div>' +
      (tab === 'punches' ? BOX_PUNCHES.map(p =>
        '<div class="card tight" style="margin-bottom:8px"><div class="between"><div><b>' + esc(p.name) + '</b><div class="small muted">' + esc(p.hand) + '</div></div>' + p.svg + '</div><p class="small" style="margin:6px 0 0;line-height:1.45">' + esc(p.cue) + '</p></div>'
      ).join('') : tab === 'defense' ? (
        '<div class="card tight" style="margin-bottom:10px;text-align:center"><svg viewBox="0 0 220 90" style="width:100%;max-width:240px;height:80px"><ellipse cx="75" cy="30" rx="22" ry="11" fill="none" stroke="var(--acc)" stroke-width="2.5"/><text x="75" y="34" fill="var(--acc)" font-size="10" text-anchor="middle">Pie adel.</text><ellipse cx="145" cy="60" rx="22" ry="11" transform="rotate(-35 145 60)" fill="none" stroke="var(--blue)" stroke-width="2.5"/><text x="145" y="64" fill="var(--blue)" font-size="10" text-anchor="middle">Pie atrás</text><line x1="20" y1="45" x2="200" y2="45" stroke="var(--line)" stroke-dasharray="4 4"/></svg><div class="small muted">Base de guardia (pies separados, nunca en línea recta)</div></div>' +
        BOX_DEFENSE.map(d => '<div class="card tight" style="margin-bottom:8px"><b>' + esc(d.name) + '</b><p class="small muted" style="margin:4px 0 0;line-height:1.45">' + esc(d.cue) + '</p></div>').join('')
      ) : BOX_COMBOS_GUIDE.map((c, i) =>
        '<div class="card tight" style="margin-bottom:8px"><div class="between"><div><b>' + esc(c.name) + '</b><div class="small muted">' + esc(c.seq) + '</div></div><span class="tag">' + esc(c.level) + '</span></div><p class="small" style="margin:6px 0 8px;line-height:1.45">' + esc(c.steps) + '</p><button class="btn sm primary" data-bgprac="' + i + '">⏱️ Practicar con timer</button></div>'
      ).join(''));
    $$('[data-bgt]', sh.el).forEach(b => b.onclick = () => { tab = b.dataset.bgt; draw(); });
    $$('[data-bgprac]', sh.el).forEach(b => b.onclick = () => {
      const c = BOX_COMBOS_GUIDE[+b.dataset.bgprac];
      sh.close();
      openBoxTimer(false, [c.name + ' (' + c.seq + ')']);
      speak('Practica el combo ' + c.name);
    });
  };
  draw();
}

/* ===================== #14 MOVILIDAD DIARIA DE 5 MINUTOS ===================== */
const MOBILITY_STEPS = [
  { name: 'Círculos suaves de cuello', sec: 30, cue: 'Gira despacio hacia un lado y luego al otro sin forzar.' },
  { name: 'Círculos de hombros', sec: 30, cue: '15 s hacia atrás y 15 s hacia adelante, brazos relajados.' },
  { name: 'Rotación torácica de pie', sec: 30, cue: 'Gira el tronco suavemente mirando hacia atrás en cada lado.' },
  { name: 'Gato – Vaca', sec: 30, cue: 'En cuatro puntos, arquea y redondea la espalda al ritmo de tu respiración.' },
  { name: 'Apertura de cadera (zancada baja)', sec: 30, cue: 'Rodilla trasera apoyada, empuja suavemente la cadera al frente (15 s por lado).' },
  { name: 'Sentadilla profunda asistida', sec: 30, cue: 'Baja cómodo, abre rodillas con los codos y mantén el pecho arriba.' },
  { name: 'Estiramiento de isquiotibiales', sec: 30, cue: 'Pierna al frente con talón apoyado, inclina el torso con espalda recta.' },
  { name: 'Movilidad de tobillos', sec: 30, cue: 'Lleva la rodilla hacia adelante sobre la punta del pie sin despegar el talón.' },
  { name: 'Apertura de pecho y muñecas', sec: 30, cue: 'Entrelaza manos atrás, abre el pecho y luego gira suavemente muñecas (ideal para box).' },
  { name: 'Respiración profunda final', sec: 30, cue: 'Inhala 4 s por la nariz, exhala 6 s lento soltando hombros.' },
];

function mobilityStreak() {
  ftEnsure();
  const set = new Set(S.mobility.dates);
  let k = dkey(), n = 0;
  if (!set.has(k)) k = addDays(k, -1);
  while (set.has(k)) { n++; k = addDays(k, -1); }
  return n;
}

function openMobility() {
  ftEnsure();
  const sh = openSheet('🧘 Movilidad diaria · 5 min', '<div id="mobBody"></div>');
  const body = $('#mobBody', sh.el);
  let idx = -1, left = 30, iv = null, paused = false;
  const stop = () => { if (iv) { clearInterval(iv); iv = null; } };

  const start = () => {
    idx = 0; left = MOBILITY_STEPS[0].sec; paused = false;
    beep(880, 140); speak(MOBILITY_STEPS[0].name);
    stop();
    iv = setInterval(() => {
      if (paused || idx < 0) return;
      left--;
      if (left <= 3 && left > 0) beep(700, 70);
      if (left <= 0) {
        idx++;
        if (idx >= MOBILITY_STEPS.length) {
          stop();
          const today = dkey();
          if (!S.mobility.dates.includes(today)) S.mobility.dates.push(today);
          save(); render();
          ftNotifyPRAndXP('mobility', { d: today });
          beep(1040, 280); speak('¡Excelente! Completaste tus 5 minutos de movilidad.');
          idx = -2;
        } else {
          left = MOBILITY_STEPS[idx].sec;
          beep(880, 150); speak(MOBILITY_STEPS[idx].name);
        }
      }
      draw();
    }, 1000);
    draw();
  };

  const draw = () => {
    const st = mobilityStreak();
    const todayDone = S.mobility.dates.includes(dkey());
    const days7 = [];
    for (let i = 6; i >= 0; i--) { const dk = addDays(dkey(), -i); days7.push({ dk, ok: S.mobility.dates.includes(dk) }); }
    if (idx === -1) {
      body.innerHTML =
        '<div class="card" style="text-align:center">' +
          '<div class="between" style="margin-bottom:8px"><span>🔥 Racha movilidad: <b>' + st + ' días</b></span><span class="tag">' + (todayDone ? '✅ Hecha hoy' : '5 minutos') + '</span></div>' +
          '<div class="row" style="justify-content:space-between;margin:10px 0">' + days7.map(x => '<div style="text-align:center;flex:1"><div style="width:28px;height:28px;margin:0 auto 4px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;background:' + (x.ok ? 'var(--acc)' : 'var(--card2)') + ';color:' + (x.ok ? 'var(--acc-ink)' : 'var(--muted)') + '">' + (x.ok ? '✓' : '·') + '</div><div class="small muted" style="font-size:10px">' + DAYS_ES[parseD(x.dk).getDay()].slice(0, 2) + '</div></div>').join('') + '</div>' +
          '<button class="btn primary block" id="mobStart">▶️ Empezar rutina guiada (5 min)</button>' +
        '</div>' +
        '<div class="section-title"><h2>Los 10 movimientos</h2></div>' +
        '<div class="list">' + MOBILITY_STEPS.map((m, i) => '<div class="item"><div class="ico">' + (i + 1) + '</div><div class="grow"><b>' + esc(m.name) + '</b><span>' + esc(m.cue) + '</span></div><div class="small muted">' + m.sec + ' s</div></div>').join('') + '</div>';
      $('#mobStart', sh.el).onclick = start;
    } else if (idx === -2) {
      body.innerHTML = '<div class="card" style="text-align:center"><div style="font-size:44px">🧘‍♂️✨</div><h2>¡Movilidad completada!</h2><p class="small muted">Racha actual: ' + mobilityStreak() + ' día(s). Tus articulaciones y tu boxeo te lo agradecen.</p><button class="btn primary block" id="mobClose">Listo</button></div>';
      $('#mobClose', sh.el).onclick = () => sh.close();
    } else {
      const step = MOBILITY_STEPS[idx];
      const pct = Math.round(((idx + (1 - left / step.sec)) / MOBILITY_STEPS.length) * 100);
      body.innerHTML =
        '<div class="bar" style="margin-bottom:12px"><i style="width:' + pct + '%;background:var(--cyan)"></i></div>' +
        '<div class="card" style="text-align:center">' +
          '<div class="small muted">Movimiento ' + (idx + 1) + ' de ' + MOBILITY_STEPS.length + '</div>' +
          '<h2 style="margin:8px 0">' + esc(step.name) + '</h2>' +
          '<div style="font-size:56px;font-weight:900;color:var(--cyan);margin:8px 0">' + ftFmtClock(left) + '</div>' +
          '<p class="small" style="line-height:1.45">' + esc(step.cue) + '</p>' +
          '<div class="row" style="gap:8px;margin-top:14px">' +
            '<button class="btn block" id="mobPause">' + (paused ? '▶️ Reanudar' : '⏸ Pausar') + '</button>' +
            '<button class="btn block" id="mobSkip">⏭ Siguiente</button>' +
          '</div>' +
        '</div>';
      $('#mobPause', sh.el).onclick = () => { paused = !paused; draw(); };
      $('#mobSkip', sh.el).onclick = () => { left = 1; };
    }
  };
  const origClose = sh.close;
  sh.close = () => { stop(); origClose(); };
  draw();
}

/* ===================== #24 PLAN DE BOX SIN CONTACTO (4 SEMANAS) ===================== */
const BOX_PLANS = {
  principiante: {
    title: 'Principiante · Base y técnica',
    desc: '4 semanas · 4 sesiones/semana · Sin sparring ni contacto. Guardia, 1-2, desplazamiento y costal.',
    weeks: [
      { w: 1, focus: 'Guardia, jab y desplazamiento', sessions: [
        { id: 'p1-1', name: 'Guardia y Jab en sombra', rounds: 4, work: 120, rest: 60, combos: ['1 (Jab) + paso adelante', '1 - 1 + paso atrás'], notes: 'Enfócate en regresar el puño a la barbilla.' },
        { id: 'p1-2', name: 'Costal básico 1-2', rounds: 4, work: 120, rest: 60, combos: ['1 - 2', '1 - 1 - 2'], notes: 'Golpea con ritmo constante, sin fuerza excesiva.' },
        { id: 'p1-3', name: 'Cuerda y condición ligera', rounds: 5, work: 90, rest: 45, combos: ['Salto básico / pasos laterales', 'Sombra libre suave'], notes: 'Mantén los talones ligeros.' },
        { id: 'p1-4', name: 'Sombra + Costal integrador', rounds: 5, work: 120, rest: 60, combos: ['1 - 2', '1 - 2 + paso atrás'], notes: 'Cierra la semana con buena postura.' },
      ] },
      { w: 2, focus: 'Gancho izquierdo y ritmo', sessions: [
        { id: 'p2-1', name: 'Técnica de gancho (3)', rounds: 4, work: 150, rest: 60, combos: ['1 - 2 - 3', '3 - 2'], notes: 'Codo paralelo al piso y gira el pie delantero.' },
        { id: 'p2-2', name: 'Costal 3 golpes', rounds: 5, work: 150, rest: 60, combos: ['1 - 2 - 3', '1 - 1 - 2'], notes: 'Respira exhalando en cada impacto.' },
        { id: 'p2-3', name: 'Defensa sin contacto (Slip y Rol)', rounds: 4, work: 150, rest: 60, combos: ['1 - 2 - Slip', 'Rol + 3 - 2'], notes: 'Dobla rodillas, no la cintura.' },
        { id: 'p2-4', name: 'Condición y volumen', rounds: 5, work: 150, rest: 60, combos: ['1 - 2 - 3', 'Jab constante 30 s'], notes: 'Ritmo parejo del round 1 al 5.' },
      ] },
      { w: 3, focus: 'Uppercuts y desplazamientos', sessions: [
        { id: 'p3-1', name: 'Sombra: Uppercuts 5 y 6', rounds: 5, work: 150, rest: 60, combos: ['1 - 6 - 3', '1 - 2 - 5 - 2'], notes: 'Impulsa desde las piernas.' },
        { id: 'p3-2', name: 'Costal: 4 golpes', rounds: 5, work: 180, rest: 60, combos: ['1 - 2 - 3 - 2', '1 - 1 - 2 - 3'], notes: 'Primeros rounds de 3 minutos.' },
        { id: 'p3-3', name: 'Cuerda + Footwork', rounds: 5, work: 150, rest: 45, combos: ['Desplazamiento en cuadrado', 'Sombra con esquives'], notes: 'Nunca cruces los pies.' },
        { id: 'p3-4', name: 'Costal con defensa', rounds: 6, work: 150, rest: 60, combos: ['1 - 2 - Slip - 2', '2 - 3 - 2 + Rol'], notes: 'Después de cada combo, muévete.' },
      ] },
      { w: 4, focus: 'Fluidez y prueba final', sessions: [
        { id: 'p4-1', name: 'Sombra completa', rounds: 5, work: 180, rest: 60, combos: ['1 - 2 - 3 - 2', '1 - 6 - 3 - 2'], notes: 'Combina ataque, defensa y movimiento.' },
        { id: 'p4-2', name: 'Costal resistencia', rounds: 6, work: 180, rest: 60, combos: ['1 - 2 - 3', '1 - 2 - Slip - 2', '1 - 1 - 2'], notes: 'Controla tu respiración.' },
        { id: 'p4-3', name: 'Velocidad y cuerda', rounds: 6, work: 120, rest: 45, combos: ['Ráfagas de 1-2 de 15 s', 'Salto de cuerda'], notes: 'Manos rápidas, hombros relajados.' },
        { id: 'p4-4', name: 'Sesión final de nivel', rounds: 6, work: 180, rest: 60, combos: ['1 - 2 - 3 - 2', '1 - 2 - 5 - 2', '2 - 3 - 2 + Rol'], notes: '¡Listo para pasar a Intermedio!' },
      ] },
    ],
  },
  intermedio: {
    title: 'Intermedio · Combos y condición',
    desc: '4 semanas · 4 sesiones/semana · Rounds de 3 min, cambios de nivel, esquives y alta condición sin contacto.',
    weeks: [
      { w: 1, focus: 'Cambios de ángulo y volumen', sessions: [
        { id: 'i1-1', name: 'Sombra con pivotes', rounds: 6, work: 180, rest: 60, combos: ['1 - 2 + pivote', '1 - 2 - 3 + salida lateral'], notes: 'Cambia de ángulo cada combo.' },
        { id: 'i1-2', name: 'Costal alto volumen', rounds: 6, work: 180, rest: 60, combos: ['1 - 2 - 3 - 2', '1 - 1 - 2 - 3'], notes: 'Mantén ritmo sin bajar manos.' },
        { id: 'i1-3', name: 'Cuerda + HIIT de sombra', rounds: 6, work: 180, rest: 45, combos: ['Últimos 30 s de cada round rápidos'], notes: 'Cardio específico de box.' },
        { id: 'i1-4', name: 'Costal defensa y contra', rounds: 6, work: 180, rest: 60, combos: ['Slip - 2 - 3 - 2', 'Rol - 3 - 2'], notes: 'Defiende y responde en un tiempo.' },
      ] },
      { w: 2, focus: 'Cuerpo y cabeza', sessions: [
        { id: 'i2-1', name: 'Niveles en sombra', rounds: 6, work: 180, rest: 60, combos: ['1 arriba - 2 al cuerpo - 3 arriba', '1 - 2 - 5 - 2'], notes: 'Flexiona rodillas para bajar al cuerpo.' },
        { id: 'i2-2', name: 'Costal cuerpo-cabeza', rounds: 7, work: 180, rest: 60, combos: ['1 - 2 - gancho cuerpo - 2', '1 - 6 - 3 - 2'], notes: 'Cadera firme.' },
        { id: 'i2-3', name: 'Velocidad y pies', rounds: 6, work: 150, rest: 45, combos: ['1 - 2 x5 rápido + movimiento'], notes: 'Pies activos todo el round.' },
        { id: 'i2-4', name: 'Mixto 7 rounds', rounds: 7, work: 180, rest: 60, combos: ['1 - 2 - 3 - 2', 'Slip - 6 - 3 - 2'], notes: 'Cierra fuerte los últimos 20 s.' },
      ] },
      { w: 3, focus: 'Resistencia de campeonato', sessions: [
        { id: 'i3-1', name: 'Sombra técnica 7 rounds', rounds: 7, work: 180, rest: 45, combos: ['Libre con 4 golpes mínimo'], notes: 'Descansos más cortos.' },
        { id: 'i3-2', name: 'Costal intervalos 20/10', rounds: 7, work: 180, rest: 60, combos: ['20 s rápido / 10 s jab suave'], notes: 'Gran quema calórica.' },
        { id: 'i3-3', name: 'Cuerda + core de box', rounds: 6, work: 180, rest: 45, combos: ['Cuerda 2 min + sombra 1 min'], notes: 'Enfócate en postura.' },
        { id: 'i3-4', name: 'Costal 8 rounds', rounds: 8, work: 180, rest: 60, combos: ['1 - 2 - 3 - 2 - Rol - 2', '1 - 6 - 3 - 2'], notes: 'Administra tu energía.' },
      ] },
      { w: 4, focus: 'Consolidación Intermedia', sessions: [
        { id: 'i4-1', name: 'Sombra fluida', rounds: 6, work: 180, rest: 45, combos: ['Todos los golpes 1–6 + defensa'], notes: 'Fluidez y equilibrio.' },
        { id: 'i4-2', name: 'Costal potencia controlada', rounds: 8, work: 180, rest: 60, combos: ['1 - 2 - 3 - 2', '2 - 3 - 2 + Rol'], notes: 'Calidad técnica sobre fuerza bruta.' },
        { id: 'i4-3', name: 'Condición y velocidad', rounds: 6, work: 180, rest: 45, combos: ['Ráfagas de 15 s cada minuto'], notes: 'Respiración nasal en descansos.' },
        { id: 'i4-4', name: 'Reto final 8 rounds', rounds: 8, work: 180, rest: 60, combos: ['Combos libres 1–6'], notes: '¡Nivel Intermedio dominado!' },
      ] },
    ],
  },
  avanzado: {
    title: 'Avanzado · Ritmo y precisión',
    desc: '4 semanas · 4 sesiones/semana · 8–10 rounds sin contacto, combos largos, pivotes y alta resistencia.',
    weeks: [
      { w: 1, focus: 'Ritmo alto 8 rounds', sessions: [
        { id: 'a1-1', name: 'Sombra de precisión', rounds: 8, work: 180, rest: 45, combos: ['1 - 2 - Slip - 3 - 2', '1 - 6 - 3 - 2 + pivote'], notes: 'Visualiza blancos exactos.' },
        { id: 'a1-2', name: 'Costal 8 rounds continuo', rounds: 8, work: 180, rest: 45, combos: ['1 - 2 - 3 - 2 - 3', 'Jab constante + explosiones'], notes: 'Sin bajar guardia.' },
        { id: 'a1-3', name: 'Cuerda + sombra explosiva', rounds: 8, work: 180, rest: 45, combos: ['Cuerda doble ritmo / sombra'], notes: 'Agilidad pura.' },
        { id: 'a1-4', name: 'Costal cambios de ritmo', rounds: 8, work: 180, rest: 45, combos: ['Suave 40 s + rápido 20 s'], notes: 'Control de pulso.' },
      ] },
      { w: 2, focus: 'Combos de 5 golpes', sessions: [
        { id: 'a2-1', name: 'Sombra 5 golpes', rounds: 8, work: 180, rest: 45, combos: ['1 - 2 - 3 - 6 - 3', '1 - 1 - 2 - 5 - 2'], notes: 'Transiciones limpias.' },
        { id: 'a2-2', name: 'Costal volumen élite', rounds: 9, work: 180, rest: 45, combos: ['1 - 2 - 3 - 2 + Rol + 3 - 2'], notes: 'Mantén precisión en rounds 7-9.' },
        { id: 'a2-3', name: 'Defensa en movimiento', rounds: 8, work: 180, rest: 45, combos: ['Slip - Rol - pivote - 2 - 3'], notes: 'Cero contacto, máxima movilidad.' },
        { id: 'a2-4', name: 'Costal 9 rounds', rounds: 9, work: 180, rest: 45, combos: ['Libre con 5 golpes'], notes: 'Fuerza controlada.' },
      ] },
      { w: 3, focus: '10 rounds de resistencia', sessions: [
        { id: 'a3-1', name: 'Sombra larga', rounds: 9, work: 180, rest: 45, combos: ['Ritmo constante 1–6'], notes: 'Relaja hombros.' },
        { id: 'a3-2', name: 'Costal 10 rounds', rounds: 10, work: 180, rest: 60, combos: ['1 - 2 - 3 - 2', '1 - 6 - 3 - 2', 'Slip - 2 - 3'], notes: 'Hidratación entre rounds.' },
        { id: 'a3-3', name: 'Velocidad pura', rounds: 8, work: 150, rest: 45, combos: ['Ráfagas de 10 s cada 30 s'], notes: 'Manos ligeras.' },
        { id: 'a3-4', name: 'Mixto 10 rounds', rounds: 10, work: 180, rest: 60, combos: ['3 sombra + 5 costal + 2 sombra'], notes: 'Enfoque mental.' },
      ] },
      { w: 4, focus: 'Semana pico sin contacto', sessions: [
        { id: 'a4-1', name: 'Sombra técnica maestra', rounds: 8, work: 180, rest: 45, combos: ['Todos los combos + defensa'], notes: 'Pulir cada detalle.' },
        { id: 'a4-2', name: 'Costal 10 rounds cierre', rounds: 10, work: 180, rest: 45, combos: ['1 - 2 - 3 - 2 - Rol - 2'], notes: 'Último minuto a tope.' },
        { id: 'a4-3', name: 'Cuerda y agilidad', rounds: 8, work: 180, rest: 45, combos: ['Footwork y velocidad'], notes: 'Recuperación activa.' },
        { id: 'a4-4', name: 'Graduación 10 rounds', rounds: 10, work: 180, rest: 60, combos: ['Combos libres 1–6'], notes: '¡Plan completado!' },
      ] },
    ],
  },
};

function openBoxPlan() {
  ftEnsure();
  let selWeek = 1;
  const sh = openSheet('🥊 Plan de box sin contacto', '<div id="bpBody"></div>');
  const body = $('#bpBody', sh.el);

  const draw = () => {
    const bp = S.boxPlan;
    const plan = BOX_PLANS[bp.level] || BOX_PLANS.principiante;
    const allSess = plan.weeks.flatMap(w => w.sessions);
    const doneCount = allSess.filter(s => bp.done && bp.done[s.id]).length;
    const pct = Math.round((doneCount / allSess.length) * 100);
    const wk = plan.weeks.find(w => w.w === selWeek) || plan.weeks[0];

    body.innerHTML =
      '<div class="note" style="margin-bottom:10px">🛡️ Plan 100% <b>sin contacto ni sparring</b>: técnica, sombra, costal y condición física segura.</div>' +
      '<div class="seg" style="margin-bottom:10px">' +
        [['principiante', 'Principiante'], ['intermedio', 'Intermedio'], ['avanzado', 'Avanzado']].map(([k, l]) =>
          '<button data-bpl="' + k + '" class="' + (bp.level === k ? 'on' : '') + '">' + l + '</button>'
        ).join('') +
      '</div>' +
      '<div class="card tight" style="margin-bottom:10px">' +
        '<div class="between"><b>' + esc(plan.title) + '</b><span class="small" style="color:var(--acc)">' + doneCount + '/' + allSess.length + ' (' + pct + '%)</span></div>' +
        '<div class="small muted" style="margin:4px 0 8px">' + esc(plan.desc) + '</div>' +
        '<div class="bar"><i style="width:' + pct + '%;background:var(--acc)"></i></div>' +
      '</div>' +
      '<div class="chips" style="margin-bottom:10px">' + plan.weeks.map(w => '<button class="chip ' + (w.w === selWeek ? 'on' : '') + '" data-bpw="' + w.w + '">Sem ' + w.w + '</button>').join('') + '</div>' +
      '<div class="small muted" style="margin-bottom:8px">Enfoque Semana ' + wk.w + ': <b>' + esc(wk.focus) + '</b></div>' +
      wk.sessions.map(s => {
        const done = bp.done && bp.done[s.id];
        const mins = Math.round((s.rounds * (s.work + s.rest)) / 60);
        return '<div class="card tight" style="margin-bottom:8px;' + (done ? 'border-color:var(--acc)' : '') + '">' +
          '<div class="between"><div><b>' + (done ? '✅ ' : '') + esc(s.name) + '</b><div class="small muted">' + s.rounds + ' rounds × ' + ftFmtClock(s.work) + ' / ' + s.rest + 's · ~' + mins + ' min</div></div></div>' +
          '<div class="small" style="margin:6px 0">Combos: ' + s.combos.map(c => '<span class="tag">' + esc(c) + '</span>').join(' ') + '</div>' +
          '<div class="small muted" style="margin-bottom:8px">' + esc(s.notes) + '</div>' +
          '<div class="row" style="gap:6px">' +
            '<button class="btn sm primary" data-bpgo="' + s.id + '">⏱️ Entrenar en timer</button>' +
            '<button class="btn sm ' + (done ? 'ghost' : '') + '" data-bpdone="' + s.id + '">' + (done ? 'Desmarcar' : '✓ Marcar hecha') + '</button>' +
          '</div>' +
        '</div>';
      }).join('');

    $$('[data-bpl]', sh.el).forEach(b => b.onclick = () => { S.boxPlan.level = b.dataset.bpl; save(); draw(); });
    $$('[data-bpw]', sh.el).forEach(b => b.onclick = () => { selWeek = +b.dataset.bpw; draw(); });
    $$('[data-bpgo]', sh.el).forEach(b => b.onclick = () => {
      const s = wk.sessions.find(x => x.id === b.dataset.bpgo);
      if (!s) return;
      sh.close();
      openBoxTimer(false, s.combos);
      // preconfigura el timer de box si sus inputs existen
      setTimeout(() => {
        const rr = $('#brounds'), rw = $('#bwork'), rrs = $('#brest');
        if (rr) rr.value = String(s.rounds);
        if (rw) rw.value = String(s.work);
        if (rrs) rrs.value = String(s.rest);
      }, 60);
      speak('Iniciando ' + s.name);
    });
    $$('[data-bpdone]', sh.el).forEach(b => b.onclick = () => {
      const id = b.dataset.bpdone;
      const s = wk.sessions.find(x => x.id === id);
      if (!S.boxPlan.done) S.boxPlan.done = {};
      if (S.boxPlan.done[id]) {
        delete S.boxPlan.done[id];
        save(); draw();
      } else {
        S.boxPlan.done[id] = dkey();
        const mins = Math.max(5, Math.round((s.rounds * (s.work + s.rest)) / 60));
        const kcal = Math.max(30, r0(8.5 * num(S.profile.weight, 63) * (mins / 60)));
        const wObj = {
          id: uid(), d: dkey(), name: '🥊 Plan Box: ' + s.name, minutes: mins, kcal, activityMet: 8.5, tag: 'box-plan',
          exercises: [{ name: s.name, type: 'rounds', sets: [{ rounds: s.rounds, time: s.work, done: true }] }],
        };
        S.workouts.unshift(wObj);
        save(); render();
        ftNotifyPRAndXP('workout', wObj);
        toast('Sesión marcada y registrada en tu calendario 🥊');
        draw();
      }
    });
  };
  draw();
}

/* ===================== EVENTOS GLOBALES v1.6.0 ===================== */
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'open-gps') { closeAllSheets(); openGpsTracker(); }
  else if (act === 'open-punch') { closeAllSheets(); openPunchCounter(); }
  else if (act === 'open-hiit') { closeAllSheets(); openHiitTimer(); }
  else if (act === 'open-box-guide') { closeAllSheets(); openBoxGuide(); }
  else if (act === 'open-mobility') { closeAllSheets(); openMobility(); }
  else if (act === 'open-metronome') { closeAllSheets(); openMetronome(); }
  else if (act === 'open-box-plan') { closeAllSheets(); openBoxPlan(); }
});

window.openGpsTracker = openGpsTracker;
window.openPunchCounter = openPunchCounter;
window.openHiitTimer = openHiitTimer;
window.openBoxGuide = openBoxGuide;
window.openMobility = openMobility;
window.openMetronome = openMetronome;
window.openBoxPlan = openBoxPlan;
window.mobilityStreak = mobilityStreak;
