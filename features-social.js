'use strict';
/* ===================== FitIA v1.8.0 · Retos con amigos y Notificaciones Push =====================
   Incluye: Retos con amigos (#4) y Notificaciones Push reales con VAPID (#6).
   ================================================================================================= */

const FITIA_BACKEND = 'https://fitia-sync-web-4a54.vercel.app/api';

function fsEnsure() {
  if (!Array.isArray(S.friendChallenges)) S.friendChallenges = []; // [{code, nick, memberToken, title, metric}]
  if (!S.push || typeof S.push !== 'object') S.push = { id: uid() + uid(), on: false };
  if (!S.push.id) S.push.id = uid() + uid();
}

/* ===================== #4 RETOS CON AMIGOS ===================== */
const FC_METRICS = {
  minutes: { label: 'Minutos entrenando', unit: 'min', calcToday: () => S.workouts.filter(w => w.d === dkey()).reduce((a, w) => a + num(w.minutes), 0) },
  steps: { label: 'Pasos diarios', unit: 'pasos', calcToday: () => num(S.steps[dkey()], 0) },
  workouts: { label: 'Días entrenados', unit: 'días', calcToday: () => S.workouts.some(w => w.d === dkey()) ? 1 : 0 },
};

async function fcApi(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(FITIA_BACKEND + path, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status));
  return j;
}

function openFriendChallenges(prefillCode = '') {
  fsEnsure();
  let tab = prefillCode ? 'join' : (S.friendChallenges.length ? 'list' : 'create');
  let activeCode = S.friendChallenges[0]?.code || '';
  let boardCache = null;

  const sh = openSheet('🤝 Retos con amigos', '<div id="fcBody"></div>');
  const body = $('#fcBody', sh.el);

  const loadBoard = async (code) => {
    const out = $('#fcBoard', sh.el);
    if (out) out.innerHTML = '<div class="empty"><span class="spinner" style="border-top-color:var(--acc)"></span> Cargando tabla…</div>';
    try {
      const r = await fcApi('GET', '/challenges?code=' + encodeURIComponent(code));
      boardCache = r.challenge;
      renderBoard();
    } catch (e) {
      if (out) out.innerHTML = '<div class="note warn">No se pudo cargar el reto (' + esc(e.message) + '). Revisa tu conexión.</div>';
    }
  };

  const renderBoard = () => {
    const out = $('#fcBoard', sh.el);
    if (!out || !boardCache) return;
    const ch = boardCache;
    const met = FC_METRICS[ch.metric] || FC_METRICS.minutes;
    const mine = S.friendChallenges.find(x => x.code === ch.code);
    const todayVal = met.calcToday();
    const shareUrl = 'https://josekb-arch.github.io/fitia-app/?reto=' + ch.code;

    out.innerHTML =
      '<div class="card tight" style="margin-bottom:10px">' +
        '<div class="between"><div><b>' + esc(ch.title) + '</b><div class="small muted">' + esc(met.label) + ' · ' + ch.days + ' días</div></div><span class="tag" style="font-size:13px">' + esc(ch.code) + '</span></div>' +
        '<div class="row" style="gap:6px;margin-top:10px">' +
          '<button class="btn sm primary block" id="fcSubmit">📤 Enviar mi total de hoy (' + todayVal + ' ' + met.unit + ')</button>' +
          '<button class="btn sm" id="fcShare">🔗 Invitar</button>' +
        '</div>' +
      '</div>' +
      '<div class="section-title"><h2>Tabla de posiciones</h2></div>' +
      '<div class="list">' + (ch.leaderboard || []).map((m, i) => {
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : (i + 1) + '.';
        const isMe = mine && m.nick.toLowerCase() === mine.nick.toLowerCase();
        return '<div class="item" style="' + (isMe ? 'border-color:var(--acc)' : '') + '"><div class="ico">' + medal + '</div><div class="grow"><b>' + esc(m.nick) + (isMe ? ' (Tú)' : '') + '</b><span>' + m.daysCount + ' día(s) registrados</span></div><div class="kcal">' + num(m.total).toLocaleString('es-MX') + '<small>' + met.unit + '</small></div></div>';
      }).join('') + '</div>';

    $('#fcShare', out).onclick = async () => {
      const txt = '¡Únete a mi reto "' + ch.title + '" en FitIA! Código: ' + ch.code + ' · ' + shareUrl;
      try {
        if (navigator.share) await navigator.share({ title: 'Reto FitIA: ' + ch.title, text: txt, url: shareUrl });
        else if (navigator.clipboard) { await navigator.clipboard.writeText(txt); toast('Invitación copiada'); }
      } catch (e) {}
    };
    $('#fcSubmit', out).onclick = async () => {
      if (!mine) { toast('Únete primero al reto'); return; }
      try {
        const r = await fcApi('POST', '/challenges', { action: 'submit', code: ch.code, memberToken: mine.memberToken, date: dkey(), value: todayVal });
        boardCache = r.challenge;
        renderBoard();
        toast('Progreso enviado (' + todayVal + ' ' + met.unit + ')');
      } catch (e) { toast('Error al enviar: ' + e.message); }
    };
  };

  const draw = () => {
    body.innerHTML =
      '<div class="note" style="margin-bottom:10px">🔒 Solo se comparte tu <b>apodo</b> y tus totales del reto. Sin correos, fotos ni datos personales.</div>' +
      '<div class="seg" style="margin-bottom:12px">' +
        '<button data-fct="list" class="' + (tab === 'list' ? 'on' : '') + '">Mis retos (' + S.friendChallenges.length + ')</button>' +
        '<button data-fct="create" class="' + (tab === 'create' ? 'on' : '') + '">Crear</button>' +
        '<button data-fct="join" class="' + (tab === 'join' ? 'on' : '') + '">Unirme</button>' +
      '</div>' +
      (tab === 'list' ? (
        !S.friendChallenges.length ? '<div class="empty">Aún no estás en ningún reto. Crea uno o únete con un código.</div>' :
        '<div class="chips" style="margin-bottom:10px">' + S.friendChallenges.map(c => '<button class="chip ' + (c.code === activeCode ? 'on' : '') + '" data-fcc="' + c.code + '">' + esc(c.title || c.code) + '</button>').join('') + '</div>' +
        '<div id="fcBoard"></div>'
      ) : tab === 'create' ? (
        '<div class="card">' +
          '<label class="f">Nombre del reto</label><input class="inp" id="fcTitle" placeholder="Ej: Reto caminata de la semana" value="Reto semanal FitIA">' +
          '<label class="f" style="margin-top:8px">Tu apodo (visible para amigos)</label><input class="inp" id="fcNick" placeholder="Ej: José" value="' + esc(S.profile.name || '') + '">' +
          '<div class="grid2" style="margin-top:8px">' +
            '<div><label class="f">Métrica</label><select class="inp" id="fcMetric"><option value="minutes">Minutos entrenando</option><option value="steps">Pasos diarios</option><option value="workouts">Días entrenados</option></select></div>' +
            '<div><label class="f">Duración</label><select class="inp" id="fcDays"><option value="7">7 días</option><option value="14">14 días</option><option value="30">30 días</option></select></div>' +
          '</div>' +
          '<button class="btn primary block" id="fcCreateBtn" style="margin-top:12px">🚀 Crear reto y generar código</button>' +
        '</div>'
      ) : (
        '<div class="card">' +
          '<label class="f">Código del reto (6 letras/números)</label><input class="inp" id="fcJoinCode" placeholder="Ej: A1B2C3" value="' + esc(prefillCode.toUpperCase()) + '" style="text-transform:uppercase">' +
          '<label class="f" style="margin-top:8px">Tu apodo</label><input class="inp" id="fcJoinNick" placeholder="Ej: José" value="' + esc(S.profile.name || '') + '">' +
          '<button class="btn primary block" id="fcJoinBtn" style="margin-top:12px">🤝 Unirme al reto</button>' +
        '</div>'
      ));

    $$('[data-fct]', sh.el).forEach(b => b.onclick = () => { tab = b.dataset.fct; draw(); });
    if (tab === 'list' && activeCode) {
      $$('[data-fcc]', sh.el).forEach(b => b.onclick = () => { activeCode = b.dataset.fcc; draw(); });
      loadBoard(activeCode);
    }
    if ($('#fcCreateBtn', sh.el)) $('#fcCreateBtn', sh.el).onclick = async () => {
      const title = $('#fcTitle', sh.el).value.trim(), nick = $('#fcNick', sh.el).value.trim();
      const metric = $('#fcMetric', sh.el).value, days = num($('#fcDays', sh.el).value, 7);
      if (title.length < 2 || nick.length < 2) { toast('Escribe un nombre y tu apodo'); return; }
      try {
        const r = await fcApi('POST', '/challenges', { action: 'create', title, nick, metric, days });
        S.friendChallenges.unshift({ code: r.code, nick, memberToken: r.memberToken, title, metric });
        save(); activeCode = r.code; boardCache = r.challenge; tab = 'list';
        toast('Reto creado · Código: ' + r.code); draw();
      } catch (e) { toast('Error: ' + e.message); }
    };
    if ($('#fcJoinBtn', sh.el)) $('#fcJoinBtn', sh.el).onclick = async () => {
      const code = $('#fcJoinCode', sh.el).value.trim().toUpperCase(), nick = $('#fcJoinNick', sh.el).value.trim();
      if (code.length !== 6 || nick.length < 2) { toast('Código de 6 caracteres y apodo requeridos'); return; }
      try {
        const r = await fcApi('POST', '/challenges', { action: 'join', code, nick });
        S.friendChallenges.unshift({ code: r.code, nick, memberToken: r.memberToken, title: r.challenge.title, metric: r.challenge.metric });
        save(); activeCode = r.code; boardCache = r.challenge; tab = 'list';
        toast('¡Te uniste al reto!'); draw();
      } catch (e) {
        toast(e.message === 'nick_taken' ? 'Ese apodo ya existe en el reto, elige otro' : e.message === 'not_found' ? 'No existe ese código' : 'Error: ' + e.message);
      }
    };
  };
  draw();
}

/* ===================== #6 NOTIFICACIONES PUSH REALES (WEB PUSH VAPID) ===================== */
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function enableRealPush() {
  fsEnsure();
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    throw new Error('Tu navegador no soporta Web Push. En iPhone primero agrega FitIA a tu Pantalla de inicio.');
  }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Permiso de notificaciones denegado.');
  const kr = await fetch(FITIA_BACKEND + '/push?action=key');
  const kj = await kr.json();
  if (!kj.publicKey) throw new Error('Servidor sin llave VAPID configurada.');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(kj.publicKey) });
  }
  const r = await fetch(FITIA_BACKEND + '/push', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'subscribe', id: S.push.id, subscription: sub.toJSON(), reminders: S.settings.reminders, paused: typeof isVacationDay === 'function' && isVacationDay() })
  });
  if (!r.ok) throw new Error('No se pudo guardar la suscripción push.');
  S.push.on = true;
  save();
  return sub;
}

async function disableRealPush() {
  fsEnsure();
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
  } catch (e) {}
  try {
    await fetch(FITIA_BACKEND + '/push', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'unsubscribe', id: S.push.id })
    });
  } catch (e) {}
  S.push.on = false;
  save();
}

async function sendTestRealPush() {
  fsEnsure();
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  const r = await fetch(FITIA_BACKEND + '/push', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'test', id: S.push.id, subscription: sub ? sub.toJSON() : undefined })
  });
  if (!r.ok) throw new Error('Activa primero las notificaciones push.');
}

function openPushSettings() {
  fsEnsure();
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const sh = openSheet('🔔 Notificaciones reales (Push)', '<div id="pushBody"></div>');
  const body = $('#pushBody', sh.el);

  const draw = () => {
    body.innerHTML =
      (isIOS && !standalone ? '<div class="note warn" style="margin-bottom:10px">📱 <b>En iPhone (iOS):</b> Apple solo permite notificaciones push en apps instaladas en la Pantalla de inicio. Toca <b>Compartir (⬆️) → Agregar a pantalla de inicio</b>, abre FitIA desde ese ícono y actívalas aquí.</div>' : '') +
      '<div class="card" style="margin-bottom:10px">' +
        '<div class="between"><div><b>Notificaciones Push (app cerrada)</b><div class="small muted">' + (S.push.on ? '✅ Activas en este dispositivo' : 'Desactivadas') + '</div></div><button class="switch ' + (S.push.on ? 'on' : '') + '" id="pushSw"></button></div>' +
        (S.push.on ? '<button class="btn sm block" id="pushTest" style="margin-top:10px">📨 Enviar notificación de prueba ahora</button>' : '') +
      '</div>' +
      '<div class="note" style="margin-bottom:10px">ℹ️ <b>Cómo funcionan:</b> Con el servidor gratuito, recibes <b>1 aviso push diario automático a las 9:00 AM</b> (hora CDMX) aunque la app esté cerrada (pausado si activas Modo vacaciones). Tus recordatorios por hora exacta (agua cada 2 h, comidas y hora de entrenar) siguen sonando mientras tienes FitIA abierta.</div>' +
      '<div id="pushMsg" class="small muted"></div>';

    $('#pushSw', sh.el).onclick = async () => {
      $('#pushMsg', sh.el).textContent = 'Actualizando…';
      try {
        if (!S.push.on) { await enableRealPush(); toast('Notificaciones push activadas 🔔'); }
        else { await disableRealPush(); toast('Notificaciones push desactivadas'); }
        draw();
      } catch (e) {
        $('#pushMsg', sh.el).innerHTML = '<span style="color:var(--orange)">' + esc(e.message) + '</span>';
      }
    };
    if ($('#pushTest', sh.el)) $('#pushTest', sh.el).onclick = async () => {
      $('#pushMsg', sh.el).textContent = 'Enviando push de prueba…';
      try { await sendTestRealPush(); $('#pushMsg', sh.el).innerHTML = '<span style="color:var(--acc)">✅ Push enviado. Debería aparecer en tu dispositivo en unos segundos.</span>'; }
      catch (e) { $('#pushMsg', sh.el).innerHTML = '<span style="color:var(--orange)">' + esc(e.message) + '</span>'; }
    };
  };
  draw();
}

// Detectar enlace ?reto=XXXXXX al abrir la app
setTimeout(() => {
  try {
    const p = new URLSearchParams(location.search);
    const code = p.get('reto');
    if (code && /^[a-zA-Z0-9]{6}$/.test(code)) openFriendChallenges(code.toUpperCase());
  } catch (e) {}
}, 400);

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  if (el.dataset.act === 'open-friends') { closeAllSheets(); openFriendChallenges(); }
  else if (el.dataset.act === 'open-push') { closeAllSheets(); openPushSettings(); }
});

window.openFriendChallenges = openFriendChallenges;
window.openPushSettings = openPushSettings;
