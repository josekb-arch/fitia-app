/* ===================== Nube: respaldo cifrado de extremo a extremo ===================== */
const CLOUD_API = 'https://fitia-sync-web-4a54.vercel.app/api/sync/';
const LS_CLOUD = 'fitia_cloud_v1';
const CLOUD_WORDS = 'abeja abril acero agua aguja ala alce aldea alegre alfa alma alto amanecer amigo ancla angel anillo antorcha arbol arena aroma arpa arte asombro atlas aurora ave avion azul bahia baile balcon ballena bambu banco barco barro base bayas bello beso bisonte blanco boca bosque boton bravo brisa bronce broma bueno buho burbuja caballo cable cacao cactus cafe caja calma calor cama camino campo cancion candil canela cangrejo canoa canto capa capitan caracol carbon carta casa cascada castor cedro celeste cena centro cereza cerro cesta cielo ciervo cima cine cinta ciruela cisne ciudad claro clavel clima cobre coche coco cofre colina collar color cometa comida conejo coral corona correo corteza cosmos costa crema cristal cruz cuadro cuarzo cubo cuenca cuento cueva cumbre dardo datil delfin delta desierto dia diamante dibujo diente dinero disco dragon dulce duna duende eco edad elote enero enigma equipo erizo escala escudo esfera espiga espuma estacion estrella faro felino feria fiesta figura flor foca fogata forma fresa fruta fuego fuente gacela galleta gallo ganso garza gato gavilan gemas gigante girasol globo golfo gorra gota grano granja grillo grua grupo guante guitarra hada halo hamaca harina helado helecho heroe hielo higo hilo hoja hongo horizonte horno huerta huevo humo idea iglesia iguana iman imagen india invierno iris isla jabali jade jaguar jardin jarra jazmin jefe jirafa joya juego julio junco kiwi lago laguna lampara lanza lapiz largo latido laurel lava leche lechuza leon letra leyenda libro liebre lima limon lince lirio lista llama llano lluvia lobo loma loro lotus lucero luna luz madera'.split(' ');
const CLOUD_DAY = 24 * 60 * 60 * 1000;
let cloudTimer = null, cloudBusy = false, cloudApplying = false;

function cloudCfg() {
  try { const c = JSON.parse(localStorage.getItem(LS_CLOUD) || 'null'); if (c && typeof c === 'object') return c; } catch (e) { }
  return { on: false };
}
function cloudSaveCfg(c) { try { localStorage.setItem(LS_CLOUD, JSON.stringify(c)); } catch (e) { } }

/* ---- código de sincronización: 16 bytes (128 bits) = 16 palabras ---- */
function cloudNewCode() {
  const b = new Uint8Array(16); crypto.getRandomValues(b);
  return [...b].map(x => CLOUD_WORDS[x]).join(' ');
}
function cloudNormCode(s) {
  return norm(String(s || '')).replace(/[^a-z]+/g, ' ').trim().replace(/\s+/g, ' ');
}
function cloudCodeValid(s) {
  const ws = cloudNormCode(s).split(' ');
  return ws.length === 16 && ws.every(w => CLOUD_WORDS.includes(w));
}
function cloudPretty(s) { return cloudNormCode(s).split(' ').join(' · '); }

const cloudEnc = new TextEncoder();
const cloudB64 = (buf) => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x2000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x2000)); return btoa(s); };
const cloudUnb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function cloudId(code) {
  const h = await crypto.subtle.digest('SHA-256', cloudEnc.encode('fitia-sync-id-v1|' + cloudNormCode(code)));
  return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('');
}
async function cloudKey(code, salt) {
  const base = await crypto.subtle.importKey('raw', cloudEnc.encode('fitia-sync-key-v1|' + cloudNormCode(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 210000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function cloudEncrypt(code, obj, updatedAt) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await cloudKey(code, salt);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, cloudEnc.encode(JSON.stringify(obj)));
  return { v: 1, salt: cloudB64(salt), iv: cloudB64(iv), ct: cloudB64(ct), updatedAt };
}
async function cloudDecrypt(code, blob) {
  const key = await cloudKey(code, cloudUnb64(blob.salt));
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: cloudUnb64(blob.iv) }, key, cloudUnb64(blob.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}

async function cloudFetch(code, method, body) {
  const id = await cloudId(code);
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const t = ctl ? setTimeout(() => ctl.abort(), 30000) : null;
  let res;
  try {
    res = await fetch(CLOUD_API + id, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, signal: ctl ? ctl.signal : undefined, cache: 'no-store' });
  } catch (e) { throw Object.assign(new Error('network'), { code: 'network' }); }
  finally { if (t) clearTimeout(t); }
  if (res.status === 404) return null;
  if (!res.ok) throw Object.assign(new Error('http ' + res.status), { code: res.status === 413 ? 'toobig' : res.status === 429 ? 'rate' : 'http', status: res.status });
  return res.json();
}
function cloudErrMsg(e) {
  if (!isOnline() || e.code === 'network') return 'Sin conexión con la nube. Se intentará de nuevo cuando haya internet.';
  if (e.code === 'toobig') return 'El respaldo es demasiado grande para la nube.';
  if (e.code === 'rate') return 'Demasiados intentos seguidos. Espera un minuto e intenta de nuevo.';
  if (e.name === 'OperationError') return 'No se pudo descifrar el respaldo. Revisa que el código esté bien escrito.';
  return 'La nube no respondió bien. Intenta más tarde.';
}

/* ---- huella de los datos para saber si cambiaron ---- */
function cloudSnapshot(includePhotos) {
  const data = copyData(S);
  ['apiKey', 'apikey', 'openaiKey', 'key', 'fitia_openai_key', 'fitia_fdc_key', 'geminiKey'].forEach(k => { delete data[k]; });
  if (data.backup) { delete data.backup.snooze; }
  return { app: 'FitIA', version: APP_VERSION, exported: new Date().toISOString(), data, photosIncluded: !!includePhotos, photos: [] };
}
function cloudHash(str) {
  let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822519); }
  return (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16) + ':' + str.length;
}
async function cloudPhotosPayload() {
  const photos = await IDB.all();
  return Promise.all(photos.map(async p => ({ ...p, data: p.data instanceof Blob ? await blobToDataURL(p.data) : p.data })));
}
async function cloudBuildPayload(c) {
  const p = cloudSnapshot(c.photos === true);
  if (c.photos === true) { try { p.photos = await cloudPhotosPayload(); } catch (e) { p.photosIncluded = false; } }
  return p;
}
async function cloudLocalHash(c) {
  const p = cloudSnapshot(false);
  let s = JSON.stringify(p.data);
  if (c.photos === true) { try { s += JSON.stringify((await IDB.all()).map(x => [x.id, x.d, x.data instanceof Blob ? x.data.size : String(x.data).length])); } catch (e) { } }
  return cloudHash(s);
}

function cloudMarkChanged() {
  if (cloudApplying) return;
  const c = cloudCfg();
  if (!c.on) return;
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(() => { cloudTimer = null; cloudSync({ auto: true }); }, 8000);
}

async function cloudUpload(c) {
  const payload = await cloudBuildPayload(c);
  const now = Date.now();
  payload.cloudUpdated = now;
  const blob = await cloudEncrypt(c.code, payload, now);
  await cloudFetch(c.code, 'PUT', blob);
  c.lastSync = now; c.remoteUpdated = now; c.pending = false;
  c.hash = await cloudLocalHash(c);
  cloudSaveCfg(c);
}

// Aplica un respaldo de la nube reemplazando los datos locales.
async function cloudApply(payload) {
  const data = payload && (payload.data || payload);
  if (!data || typeof data !== 'object' || !data.profile || typeof data.profile !== 'object') throw new Error('formato');
  const restored = migrateWorkouts(merge(DEFAULTS(), copyData(data)));
  cloudApplying = true;
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(restored));
    if (Array.isArray(payload.photos) && payload.photosIncluded === true) {
      const db = await IDB.open();
      await new Promise((res, rej) => {
        const tx = db.transaction('photos', 'readwrite'); const st = tx.objectStore('photos');
        st.clear(); payload.photos.forEach(p => { if (p && p.id) st.put(p); });
        tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
      });
    }
    S = restored;
    await flushMirror();
  } finally { cloudApplying = false; }
}

function cloudFmt(ts) {
  if (!ts) return 'nunca';
  const d = new Date(ts);
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

/* ---- sincronización ----
   opts.auto: disparada por cambios; opts.manual: botón; opts.startup: al abrir
   Devuelve: 'uploaded' | 'downloaded' | 'same' | 'kept' | 'offline' | 'error' | 'off' */
async function cloudSync(opts = {}) {
  let c = cloudCfg();
  if (!c.on || !c.code) return 'off';
  if (cloudBusy) return 'busy';
  if (!isOnline()) { c.pending = true; cloudSaveCfg(c); cloudRefreshLabel(); return 'offline'; }
  cloudBusy = true;
  try {
    const localHash = await cloudLocalHash(c);
    const localChanged = c.hash !== undefined && localHash !== c.hash;
    const remote = await cloudFetch(c.code, 'GET');
    if (!remote) { await cloudUpload(c); return 'uploaded'; }
    const remoteChanged = remote.updatedAt !== c.remoteUpdated;
    if (!remoteChanged) {
      if (localChanged || c.pending) { await cloudUpload(c); return 'uploaded'; }
      c.lastSync = Date.now(); cloudSaveCfg(c); return 'same';
    }
    // La nube cambió desde otro dispositivo.
    let payload;
    try { payload = await cloudDecrypt(c.code, remote); }
    catch (e) { throw e; }
    const remoteTime = remote.updatedAt || 0;
    const localTime = c.localChangedAt || 0;
    if (!localChanged) {
      // Este teléfono no cambió: se toma la versión de la nube (más reciente).
      if (!opts.auto || await confirmBox('Hay datos más recientes en la nube (' + esc(cloudFmt(remoteTime)) + ') guardados desde otro dispositivo. ¿Reemplazar los datos de este teléfono?', 'Usar la nube')) {
        await cloudApply(payload);
        c = cloudCfg(); c.remoteUpdated = remote.updatedAt; c.lastSync = Date.now(); c.pending = false; c.hash = await cloudLocalHash(c); cloudSaveCfg(c);
        closeAllSheets(); render(); toast('Datos actualizados desde la nube');
        return 'downloaded';
      }
      return 'kept';
    }
    // Ambos cambiaron: conflicto. Gana el más reciente, con confirmación.
    const remoteNewer = remoteTime >= localTime;
    const msg = 'Conflicto: los datos cambiaron en este teléfono y también en la nube desde otro dispositivo.<br><br>' +
      'Este teléfono: ' + esc(cloudFmt(localTime)) + '<br>Nube: ' + esc(cloudFmt(remoteTime)) + '<br><br>' +
      'Lo más reciente es <b>' + (remoteNewer ? 'la nube' : 'este teléfono') + '</b>. ¿Qué quieres conservar?';
    const useRemote = await cloudChoice(msg, remoteNewer ? 'Usar la nube (más reciente)' : 'Usar la nube', remoteNewer ? 'Conservar este teléfono' : 'Conservar este teléfono (más reciente)');
    if (useRemote === null) { return 'kept'; }
    if (useRemote) {
      await cloudApply(payload);
      c = cloudCfg(); c.remoteUpdated = remote.updatedAt; c.lastSync = Date.now(); c.pending = false; c.hash = await cloudLocalHash(c); cloudSaveCfg(c);
      closeAllSheets(); render(); toast('Datos actualizados desde la nube');
      return 'downloaded';
    }
    c.remoteUpdated = remote.updatedAt; cloudSaveCfg(c);
    await cloudUpload(c);
    return 'uploaded';
  } catch (e) {
    c = cloudCfg(); c.pending = true; c.lastError = cloudErrMsg(e); cloudSaveCfg(c);
    if (opts.manual) toast(cloudErrMsg(e));
    console.warn('Nube', e);
    return 'error';
  } finally { cloudBusy = false; cloudRefreshLabel(); }
}

function cloudChoice(msg, aText, bText) {
  return new Promise(res => {
    const root = $('#modalRoot');
    root.innerHTML = '<div class="modal-bg"><div class="modal"><p style="margin-top:0;line-height:1.5">' + msg + '</p><div style="display:flex;flex-direction:column;gap:8px"><button class="btn primary" data-a>' + esc(aText) + '</button><button class="btn" data-b>' + esc(bText) + '</button><button class="link" data-c>Decidir después</button></div></div></div>';
    $('[data-a]', root).onclick = () => { root.innerHTML = ''; res(true); };
    $('[data-b]', root).onclick = () => { root.innerHTML = ''; res(false); };
    $('[data-c]', root).onclick = () => { root.innerHTML = ''; res(null); };
  });
}

function cloudMarkLocalTime() {
  const c = cloudCfg();
  if (!c.on || cloudApplying) return;
  c.localChangedAt = Date.now(); cloudSaveCfg(c);
}

/* ---- QR con el codificador de ZXing que ya trae la app ---- */
function cloudQRSvg(text) {
  try {
    const Z = window.ZXing;
    const m = new Z.QRCodeWriter().encode(text, Z.BarcodeFormat.QR_CODE, 0, 0, new Map([[Z.EncodeHintType.MARGIN, 2]]));
    const w = m.getWidth(), h = m.getHeight();
    let d = '';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m.get(x, y)) d += 'M' + x + ' ' + y + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="190" height="190" shape-rendering="crispEdges" role="img" aria-label="Código QR de sincronización"><rect width="' + w + '" height="' + h + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  } catch (e) { console.warn('QR', e); return ''; }
}

/* ---- interfaz en Ajustes ---- */
function cloudStatusText(c) {
  if (!c.on) return '';
  let s = 'Última sincronización: ' + cloudFmt(c.lastSync);
  if (c.pending) s += ' · pendiente' + (isOnline() ? '' : ' (sin conexión)');
  return s;
}
function cloudSettingsHtml() {
  const c = cloudCfg();
  let h = '<hr class="sep"><h3>☁️ Nube</h3>';
  if (!c.on) {
    h += '<p class="small muted">Guarda una copia cifrada de tus datos para recuperarlos si cambias de teléfono. Se cifra en tu dispositivo con un código de sincronización; el servidor solo guarda datos cifrados. Las fotos de progreso no se suben, salvo que lo actives.</p>' +
      '<button class="btn primary block" id="cloudOn">☁️ Activar respaldo en la nube</button>' +
      '<button class="btn block" id="cloudRestore" style="margin-top:8px">📲 Restaurar en otro teléfono</button>';
  } else {
    h += '<p class="small muted" id="cloudStatus" style="margin:6px 0">' + esc(cloudStatusText(c)) + '</p>' +
      '<div class="row" style="flex-wrap:wrap"><button class="btn primary" id="cloudNow">🔄 Sincronizar ahora</button><button class="btn" id="cloudShow">🔑 Ver código</button><button class="btn" id="cloudRestore">📲 Restaurar desde la nube</button><button class="btn danger" id="cloudOff">Desactivar</button></div>' +
      '<label class="row small" style="margin:10px 0 0;gap:8px"><input type="checkbox" id="cloudPhotos" ' + (c.photos === true ? 'checked' : '') + '> Incluir fotos de progreso (pueden ocupar mucho)</label>' +
      '<p class="small muted" style="margin:6px 0 0">Se sube solo cuando cambias tus datos y una vez al día. Si estás sin conexión, se sube después.</p>';
  }
  return h;
}
function cloudRefreshLabel() {
  const el = document.getElementById('cloudStatus');
  if (el) el.textContent = cloudStatusText(cloudCfg());
}
async function cloudCopy(text) {
  try { await navigator.clipboard.writeText(text); toast('Código copiado'); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Código copiado'); } catch (x) { toast('Copia el código manualmente'); }
    ta.remove();
  }
}
function cloudCodeSheet(code, isNew) {
  const pretty = cloudPretty(code);
  const sh = openSheet('🔑 Tu código de sincronización',
    '<div class="note warn"><b>Guarda este código en un lugar seguro.</b> Es la única forma de recuperar tus datos en otro teléfono. Quien tenga el código puede ver tus datos, y si lo pierdes no se pueden recuperar desde la nube.</div>' +
    '<div id="cloudCodeText" style="margin:12px 0;padding:12px;border:1px dashed var(--line,#444);border-radius:12px;font-weight:700;line-height:1.7;text-align:center">' + esc(pretty) + '</div>' +
    '<div style="text-align:center;margin:8px 0" id="cloudQR">' + cloudQRSvg(cloudNormCode(code)) + '</div>' +
    '<p class="small muted" style="text-align:center">En el otro teléfono abre Ajustes → Nube → "Restaurar en otro teléfono" y escribe o escanea este código.</p>' +
    '<button class="btn primary block" id="cloudCopy">📋 Copiar código</button>',
    { footer: '<button class="btn block" id="cloudSaved">' + (isNew ? 'Ya lo guardé' : 'Cerrar') + '</button>' });
  if (!window.ZXing && typeof loadZXing === 'function') loadZXing().then(() => { const q = $('#cloudQR', sh.el); if (q) q.innerHTML = cloudQRSvg(cloudNormCode(code)); }).catch(() => { });
  $('#cloudCopy', sh.el).onclick = () => cloudCopy(cloudNormCode(code));
  $('#cloudSaved', sh.el).onclick = () => sh.close();
}
async function cloudActivate() {
  if (!window.crypto?.subtle) { toast('Este navegador no permite cifrar datos'); return; }
  if (!(await confirmBox('Se creará un código de sincronización de 16 palabras. Tendrás que guardarlo: sin él no podrás recuperar tus datos. ¿Continuar?', 'Activar'))) return;
  const code = cloudNewCode();
  const c = { on: true, code, photos: false, lastSync: null, remoteUpdated: null, pending: true, localChangedAt: Date.now() };
  cloudSaveCfg(c);
  cloudCodeSheet(code, true);
  if (isOnline()) {
    try { await cloudUpload(cloudCfg()); toast('Respaldo en la nube activado'); }
    catch (e) { const cc = cloudCfg(); cc.pending = true; cloudSaveCfg(cc); toast(cloudErrMsg(e)); }
  } else toast('Sin conexión: se subirá cuando haya internet');
  openSettings();
}
function cloudRestoreSheet() {
  const sh = openSheet('📲 Restaurar en otro teléfono',
    '<p class="small muted">Escribe las 16 palabras de tu código de sincronización, separadas por espacios.</p>' +
    '<textarea class="inp" id="cloudCodeIn" rows="3" placeholder="palabra palabra palabra…" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>' +
    '<div id="cloudRestoreOut" style="margin-top:10px"></div>',
    { footer: '<button class="btn primary block" id="cloudRestoreGo">Restaurar</button>' });
  $('#cloudRestoreGo', sh.el).onclick = async () => {
    const code = cloudNormCode($('#cloudCodeIn', sh.el).value);
    const out = $('#cloudRestoreOut', sh.el);
    if (!cloudCodeValid(code)) { out.innerHTML = '<div class="note warn">El código debe tener 16 palabras válidas. Revísalo e intenta de nuevo.</div>'; return; }
    if (!isOnline()) { out.innerHTML = '<div class="note warn">Necesitas internet para restaurar desde la nube.</div>'; return; }
    out.innerHTML = '<div class="small muted">Buscando tu respaldo…</div>';
    try {
      const remote = await cloudFetch(code, 'GET');
      if (!remote) { out.innerHTML = '<div class="note warn">No hay ningún respaldo en la nube con ese código.</div>'; return; }
      const payload = await cloudDecrypt(code, remote);
      const when = remote.updatedAt ? cloudFmt(remote.updatedAt) : '';
      if (!(await confirmBox('Se encontró un respaldo en la nube' + (when ? ' del ' + esc(when) : '') + '. ¿Reemplazar los datos actuales de este teléfono?', 'Restaurar'))) return;
      await cloudApply(payload);
      const c = { on: true, code, photos: cloudCfg().photos === true || payload.photosIncluded === true, lastSync: Date.now(), remoteUpdated: remote.updatedAt, pending: false, localChangedAt: Date.now() };
      c.hash = await cloudLocalHash(c);
      cloudSaveCfg(c);
      closeAllSheets(); render(); toast('Datos restaurados desde la nube');
    } catch (e) { out.innerHTML = '<div class="note warn">' + esc(cloudErrMsg(e)) + '</div>'; }
  };
}
function cloudBindSettings(sh) {
  const on = (id, fn) => { const el = $('#' + id, sh.el); if (el) el.onclick = fn; };
  on('cloudOn', cloudActivate);
  on('cloudRestore', cloudRestoreSheet);
  on('cloudShow', () => cloudCodeSheet(cloudCfg().code, false));
  on('cloudNow', async () => { const r = await cloudSync({ manual: true }); if (r === 'uploaded') toast('Respaldo subido a la nube'); else if (r === 'same') toast('La nube ya está al día'); });
  on('cloudOff', async () => {
    if (!(await confirmBox('¿Desactivar el respaldo en la nube en este teléfono? La copia que ya está en la nube se conserva y podrás restaurarla con tu código.', 'Desactivar'))) return;
    const c = cloudCfg(); cloudSaveCfg({ on: false, photos: c.photos === true }); openSettings();
  });
  const ph = $('#cloudPhotos', sh.el);
  if (ph) ph.onchange = () => { const c = cloudCfg(); c.photos = ph.checked; c.hash = undefined; cloudSaveCfg(c); cloudMarkChanged(); };
}
function cloudInit() {
  const c = cloudCfg();
  if (c.on) {
    if (!c.lastSync || Date.now() - c.lastSync > CLOUD_DAY || c.pending) setTimeout(() => cloudSync({ startup: true }), 2500);
  }
  window.addEventListener('online', () => { const cc = cloudCfg(); if (cc.on) cloudSync({ auto: true }); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && cloudTimer) { clearTimeout(cloudTimer); cloudTimer = null; cloudSync({ auto: true }); }
  });
  setInterval(() => { const cc = cloudCfg(); if (cc.on && isOnline() && (cc.pending || !cc.lastSync || Date.now() - cc.lastSync > CLOUD_DAY)) cloudSync({ auto: true }); }, 60 * 60 * 1000);
}

// cloud.js se carga después de app.js, por eso el arranque va aquí.
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', cloudInit); else cloudInit();
