/* ===================== FitIA v1.9.5 · Biblioteca ampliada de ejercicios y materiales =====================
   Más de 10,000 ejercicios generados por familias (movimiento × material × agarre/postura/tempo/variante),
   guardados en ejercicios/*.json y cargados solo cuando se necesitan (rutina con IA o biblioteca).
   Los ejercicios ampliados se agregan a EXERCISES marcados con xl:1, así exByName, MET, cambiar ejercicio,
   modo guiado y detalles funcionan igual que con la biblioteca original. */
(function () {
'use strict';

const XL = { loaded: false, promise: null, count: 0, list: [], byNorm: new Map(), aliases: new Map(), error: null };
window.FitIALib = XL;

const EQ_LABEL = { mancuernas: 'Mancuernas', barra: 'Barra', kettlebell: 'Kettlebell', banda: 'Banda', banca: 'Banco', maquina: 'Máquina', polea: 'Polea', trx: 'TRX', balon: 'Balón medicinal', step: 'Step / cajón', cuerda: 'Cuerda', rodillo: 'Rodillo de abdomen', dominadas: 'Barra de dominadas', foam: 'Foam roller', costal: 'Costal', guantes: 'Guantes', manoplas: 'Manoplas', caminadora: 'Caminadora', bici: 'Bici', eliptica: 'Elíptica', remo: 'Remo (máquina)', escaladora: 'Escaladora', disco: 'Disco / placa' };
const ICON = { 'Pecho': '🏋️', 'Espalda': '🏋️', 'Piernas': '🦵', 'Glúteos': '🍑', 'Hombros': '🏋️', 'Brazos': '💪', 'Core': '🔥', 'Boxeo': '🥊', 'Cardio': '🫀', 'Calistenia': '🤸', 'Movilidad': '🧘' };
const nn = (s) => norm(String(s || '')).replace(/\s+/g, ' ').trim();


const compactMeta=new Map(),compactDefs=new Map();
function CompactExercise(d,proto,v,eqlabel){
 this.n=d[0]+v.es;this.m=proto.m;this.e=v.e;this.eq=v.eq;this.met=4;this.i=proto.i;
 this.lvl=v.advanced?'intermedio':'principiante';this.t=v.eq.length?'fuerza':'calistenia';
 this.p=proto.p;this.bp=proto.bp;this.base=proto.bases.get(eqlabel)||(proto.bases.set(eqlabel,d[0]+' '+eqlabel),proto.bases.get(eqlabel));
 this.fam=proto.fam;this.xl=1;this.img=d[5];this._d=d;this._c=v;
}
Object.defineProperties(CompactExercise.prototype,{
 en:{get(){return this._d[1]+this._c.en;},enumerable:true,configurable:true},
 s:{get(){return [this._c.steps[0],this._d[6],this._c.steps[1],this._c.steps[2],'Mantén una técnica controlada y detente si sientes dolor.'].filter(Boolean);},enumerable:true,configurable:true},
 easy:{get(){return '';},enumerable:true,configurable:true},
 hard:{get(){return '';},enumerable:true,configurable:true}
});
function expandCompact(row, man) {
  const c=man.compact,d=c.defs[row[0]],q=c.eq[row[1]],p=c.pos[row[2]],a=c.g[row[3]],b=c.g[row[4]];
  const key=row[1]+','+row[2]+','+row[3]+','+row[4];
  let v=compactMeta.get(key);
  if(!v){
    const eq=[...new Set(q[3].concat(p[3]))];
    const e=eq.length?eq.map(k=>EQ_LABEL[k]||k).join(' + '):'Peso corporal';
    v={eq,e,es:' ('+[q[0],p[0],a[0],b[0]].filter(Boolean).join(', ')+')',
       en:' ('+[q[1],p[1],a[1],b[1]].filter(Boolean).join(', ')+')',
       steps:[p[2],a[2],b[2]],
       search:nn([q[0],q[1],p[0],p[1],a[0],a[1],b[0],b[1],e].join(' ')),
       advanced:b[0]==='unilateral'||p[0]==='en banco declinado'};
    compactMeta.set(key,v);
  }
  let proto=compactDefs.get(row[0]);
  if(!proto){
    const muscle=man.muscles[d[2]];
    proto={m:muscle,i:ICON[muscle]||'🏋️',p:man.patterns[d[4]],bp:[d[3]],fam:nn(d[0]),dn:nn(d[0]+' '+d[1]+' '+muscle),bases:new Map()};
    compactDefs.set(row[0],proto);
  }
  if(!compactDefSearch.has(d))compactDefSearch.set(d,proto.dn);
  return new CompactExercise(d,proto,v,q[0]);
}
Object.defineProperty(CompactExercise.prototype,'dn',{get(){return compactDefSearch.get(this._d);},configurable:true});
const compactDefSearch=new WeakMap();

function expand(row, man) {
  // Las variantes nuevas se guardan de forma compacta.
  const eqk = man.equip || [];
  const eq = [];
  eqk.forEach((k, i) => { if (row[3] & (1 << i)) eq.push(k); });
  const m = man.muscles[row[2]];
  return { n: row[0], en: row[1], m, e: eq.length ? eq.map(k => EQ_LABEL[k] || k).join(' + ') : 'Peso corporal', eq, met: row[10],
    i: ICON[m] || '🏋️', s: (row[7] || []).map(c => man.cues[c]).filter(Boolean), lvl: (man.levels || [])[row[4]] || 'principiante',
    t: man.types[row[5]], p: man.patterns[row[6]], ...(Array.isArray(row[13]) ? { bp: row[13] } : {}), easy: row[8] || '', hard: row[9] || '', base: row[12] || '', xl: 1 };
}

async function loadShards(shards) {
  const out=new Array(shards.length);let next=0;
  async function worker(){
    while(next<shards.length){
      const i=next++;
      const r=await fetch('ejercicios/'+shards[i]);
      if(!r.ok)throw new Error('shard');
      out[i]=await r.json();
    }
  }
  await Promise.all(Array.from({length:Math.min(6,shards.length)},worker));
  return out;
}
XL.load = function () {
  if (XL.promise) return XL.promise;
  XL.promise = fetch('ejercicios/manifest.json').then(r => { if (!r.ok) throw new Error('manifest'); return r.json(); }).then(man =>
    loadShards(man.shards).then(parts => {
      const have = new Set(EXERCISES.map(e => nn(e.n)));
      parts.forEach(rows => {
      const compact = rows && rows.v === 2;
      (compact ? rows.r : rows).forEach(row => {
        const e = compact ? expandCompact(row, man) : expand(row, man);
        const k = nn(e.n);
        if (have.has(k)) return;
        have.add(k);
        EXERCISES.push(e);
        XL.list.push(e);
        XL.byNorm.set(k, e);
        if (!compact && row[11]) { XL.aliases.set(row[11], e); }
      });
    });
      const treadmill = XL.byNorm.get(nn('Caminata en caminadora'));
      if (treadmill) {
        [
          ['Marcha constante en caminadora', 'Camina erguido y mueve los brazos de forma natural.', 3.5],
          ['Marcha de pasos cortos en caminadora', 'Usa pasos cortos y una cadencia cómoda.', 3.5],
          ['Marcha cadenciada en caminadora', 'Camina marcando un ritmo regular con los pies.', 3.8],
          ['Caminata progresiva en caminadora', 'Aumenta la velocidad gradualmente sin dejar de poder hablar.', 4.0],
          ['Caminata en descenso de ritmo en caminadora', 'Reduce poco a poco la velocidad durante el bloque.', 3.0],
          ['Caminata de recuperación en caminadora', 'Camina despacio y respira con calma.', 2.8],
          ['Caminata con balanceo libre de brazos en caminadora', 'Camina sin sujetarte y balancea los brazos; usa el botón de parada si lo necesitas.', 3.5],
          ['Caminata con respiración rítmica en caminadora', 'Coordina cada inspiración y espiración con varios pasos.', 3.3]
        ].forEach(([n, cue, met]) => {
          if (have.has(nn(n))) return;
          const e = { ...treadmill, n, base:n, en:'', s:[cue, 'Mira al frente y camina en el centro de la banda.'], met };
          EXERCISES.push(e); XL.list.push(e); XL.byNorm.set(nn(n), e); have.add(nn(n));
        });
      }
      XL.loaded = true;
      XL.count = XL.list.length;
      try { window.dispatchEvent(new CustomEvent('fitia-lib-loaded')); } catch (_) {}
      return XL.list;
    })
  ).catch(err => { XL.error = err; XL.promise = null; return []; });
  return XL.promise;
};

/* ---------- materiales ---------- */
const XL_EQUIP = [
  ['mancuernas', '🏋️ Mancuernas'], ['barra', '🏋️ Barra'], ['disco', '⚫ Disco / placa'], ['kettlebell', '⚫ Kettlebell'], ['banda', '🎗️ Bandas / ligas'],
  ['banca', '🪑 Banco'], ['maquina', '⚙️ Máquinas de gym'], ['polea', '🔗 Poleas'], ['trx', '🪢 TRX / suspensión'], ['balon', '🏐 Balón medicinal'],
  ['step', '📶 Step / cajón'], ['dominadas', '🧗 Barra de dominadas'], ['rodillo', '🎯 Rodillo de abdomen'], ['foam', '🧻 Foam roller'],
  ['costal', '🥊 Costal'], ['guantes', '🧤 Guantes'], ['manoplas', '🥊 Manoplas'], ['cuerda', '🪢 Cuerda para saltar'],
  ['caminadora', '🏃 Caminadora'], ['bici', '🚲 Bici'], ['eliptica', '🌀 Elíptica'], ['remo', '🚣 Remo (máquina)'], ['escaladora', '🪜 Escaladora'], ['alberca', '🏊 Alberca']
];
const XL_KEYS = XL_EQUIP.map(x => x[0]);
const XL_PRESETS = [
  ['casa', '🏠 Casa sin material', []],
  ['costal', '🥊 Casa con costal', ['costal', 'guantes', 'cuerda']],
  ['mancuernas', '🏋️ Casa con mancuernas', ['mancuernas', 'banda', 'banca']],
  ['gym', '🏟️ Gym completo', ['mancuernas', 'barra', 'disco', 'kettlebell', 'banda', 'banca', 'maquina', 'polea', 'trx', 'balon', 'step', 'dominadas', 'rodillo', 'foam', 'cuerda', 'caminadora', 'bici', 'eliptica', 'remo', 'escaladora']]
];
XL.equip = XL_EQUIP; XL.presets = XL_PRESETS;

// Materiales que necesita cada etiqueta de equipo de la biblioteca original.
const OLD_REQ = {
  'Peso corporal': [], 'Sin equipo': [], 'Banda': ['banda'], 'Costal': ['costal'], 'Guantes': [], 'Cuerda': ['cuerda'],
  'Mancuernas': ['mancuernas'], 'Barra': ['barra'], 'Barra y banco': ['barra', 'banca'], 'Barra de dominadas': ['dominadas'],
  'Bicicleta': ['bici'], 'Alberca': ['alberca'], 'Máquina': ['maquina'], 'Polea': ['polea']
};
const GYM_KEYS = ['mancuernas', 'barra', 'banca', 'maquina', 'polea', 'dominadas', 'kettlebell', 'disco'];

function savedEquip() {
  try { const v = JSON.parse(localStorage.getItem('fitia_materiales') || 'null'); return Array.isArray(v) ? v.filter(k => XL_KEYS.includes(k)) : null; } catch (_) { return null; }
}
function saveEquip(list) { try { localStorage.setItem('fitia_materiales', JSON.stringify(list.filter(k => XL_KEYS.includes(k)))); } catch (_) {} }
XL.savedEquip = savedEquip;

function selectedSet(cfg) {
  const sel = new Set();
  ((cfg && cfg.equip) || []).forEach(k => {
    if (k === 'gym') GYM_KEYS.forEach(x => sel.add(x));
    else if (k !== 'nada') sel.add(k);
  });
  return sel;
}
function reqOf(e) {
  if (!e) return [];
  if (e.xl) return e.eq || [];
  if (OLD_REQ[e.e]) return OLD_REQ[e.e];
  return ['__desconocido__'];
}
XL.reqOf = reqOf;

// ¿Se puede hacer el ejercicio con los materiales elegidos?
const XL_IMPLIED = {
  'Crunch en polea':'polea',
  'Elevación de rodillas colgado':'dominadas',
  'Fondos en paralelas':'dominadas'
};
XL.equipOk = function (e, cfg) {
  if (!e) return false;
  if (XL_IMPLIED[e.n] && !selectedSet(cfg).has(XL_IMPLIED[e.n])) return false;
  const req = reqOf(e);
  const selArr = (cfg && cfg.equip) || [];
  if (!e.xl) {
    // Comportamiento anterior para la biblioteca original.
    if (e.e === 'Peso corporal' || e.e === 'Sin equipo' || e.e === 'Guantes') return true;
    if (!selArr.length) return !!(cfg && cfg.xlBoxDefault && ['Costal', 'Cuerda'].includes(e.e));
    if (e.e === 'Guantes' && selArr.includes('costal')) return true;
  }
  if (req.includes('__desconocido__')) return false;
  const sel = selectedSet(cfg);
  return req.every(k => sel.has(k));
};

// Nivel: ejercicios avanzados de la biblioteca ampliada solo para nivel avanzado.
XL.levelOk = function (e, cfg) {
  if (!e || !e.xl) return true;
  const lvl = (cfg && cfg.level) || S.profile.level || 'principiante';
  const teen = !num(S.profile.age) || num(S.profile.age) < 18;
  if (e.lvl === 'avanzado' && (lvl !== 'avanzado' || teen)) return false;
  if (e.lvl === 'intermedio' && lvl === 'principiante' && /series de fuerza|descanso-pausa/.test(e.n)) return false;
  return true;
};

/* ---------- nombres de la IA → biblioteca ---------- */
XL.resolve = function (name) {
  const raw = String(name || '').trim();
  if (!raw) return null;
  const exact = exByName(raw);
  if (exact) return exact;
  const k = nn(raw);
  if (XL.byNorm.has(k)) return XL.byNorm.get(k);
  const core = EXERCISES.find(e => nn(e.n) === k);
  if (core) return core;
  // Coincidencia por palabras: el nombre de la biblioteca que comparte más palabras.
  const words = k.split(' ').filter(w => w.length > 2 && !['con', 'los', 'las', 'del', 'para'].includes(w));
  if (!words.length) return null;
  let best = null, score = 0;
  for (const e of EXERCISES) {
    const ew = nn(e.n).split(' ');
    const hit = words.filter(w => ew.includes(w)).length;
    if (hit < Math.min(words.length, 2)) continue;
    const sc = hit / Math.max(words.length, ew.length);
    if (sc > score) { score = sc; best = e; }
  }
  return score >= 0.5 ? best : null;
};

/* ---------- selección para generadores ---------- */
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// Devuelve ejercicios ampliados utilizables, mezclando patrones; evita variantes demasiado específicas primero.
XL.pick = function (cfg, filter, limit) {
  if (!XL.loaded) return [];
  const pool = XL.list.filter(e => filter(e));
  const complex = e => (e.n.includes('(') ? 1 : 0) + (e.n.match(/,/g) || []).length;
  const simple = pool.filter(e => complex(e) === 0);
  const rest = pool.filter(e => complex(e) > 0);
  return shuffle(simple).concat(shuffle(rest)).slice(0, limit || 40);
};

/* ---------- interfaz de materiales (constructor de rutinas con IA) ---------- */
function equipSectionHtml(cfg) {
  const sel = cfg.equip || [];
  const presetOn = (keys) => keys.length === sel.length && keys.every(k => sel.includes(k));
  let h = '<h3 style="margin-top:18px">5. Materiales disponibles</h3><p class="small muted" style="margin:4px 0 6px">El peso corporal siempre está disponible. Marca todo lo que tengas; la rutina solo usará esos materiales.</p>';
  h += '<div class="chips qr-chips" id="xlPresets">' + XL_PRESETS.map(([k, l, keys]) => '<button type="button" class="chip ' + (presetOn(keys) ? 'on' : '') + '" data-xlpreset="' + k + '">' + l + '</button>').join('') + '</div>';
  h += '<div class="chips qr-chips" style="margin-top:8px" id="xlEquip">' + XL_EQUIP.map(([k, l]) => '<button type="button" class="chip ' + (sel.includes(k) ? 'on' : '') + '" data-eq="' + k + '" aria-pressed="' + sel.includes(k) + '">' + l + '</button>').join('') + '</div>';
  h += '<p class="small muted" style="margin:6px 0 0">' + (sel.length ? sel.length + ' material' + (sel.length === 1 ? '' : 'es') + ' elegido' + (sel.length === 1 ? '' : 's') : 'Sin material: solo peso corporal') + ' · <button type="button" class="link" data-xllib="1" style="background:none;border:0;color:var(--acc);padding:0;font:inherit;text-decoration:underline">Ver biblioteca de ejercicios</button></p>';
  return h;
}
XL.equipSectionHtml = equipSectionHtml;
XL.bindEquip = function (body, cfg, redraw) {
  body.querySelectorAll('[data-xlpreset]').forEach(b => b.onclick = () => {
    const p = XL_PRESETS.find(x => x[0] === b.dataset.xlpreset);
    if (!p) return;
    cfg.equip = p[2].slice();
    saveEquip(cfg.equip);
    redraw();
  });
  const lib = body.querySelector('[data-xllib]');
  if (lib) lib.onclick = () => XL.openLibrary();
};
XL.onEquipChange = function (cfg) { saveEquip(cfg.equip || []); };

/* ---------- biblioteca de ejercicios ---------- */
const LIBF = { q: '', m: 'Todos', eq: 'Todos', t: 'Todos', limit: 60 };
const TYPE_LABEL = { fuerza: 'Fuerza', calistenia: 'Calistenia', hiit: 'HIIT', cardio: 'Cardio', caminar: 'Caminar', box: 'Box', movilidad: 'Movilidad', estiramiento: 'Estiramiento' };
function typeOf(e) {
  if (e.xl) return e.t;
  if (e.m === 'Boxeo') return 'box';
  if (e.m === 'Movilidad') return 'movilidad';
  if (e.m === 'Cardio' || e.grp) return /camin|marcha|senderismo/i.test(e.n) ? 'caminar' : 'cardio';
  if (e.m === 'Calistenia') return 'calistenia';
  return 'fuerza';
}
function eqKeysOf(e) { return reqOf(e).filter(k => k !== '__desconocido__'); }
const searchCache=new WeakMap();
function libFiltered() {
  const q = nn(LIBF.q);
  const words = q ? q.split(' ') : [];
  return EXERCISES.filter(e => {
    if (LIBF.m !== 'Todos' && e.m !== LIBF.m && !(window.FitIAParts && ({Pecho:'pecho',Espalda:'espalda',Piernas:'piernas',Glúteos:'bp_glutes',Hombros:'hombro',Brazos:'brazos',Core:'abdomen'})[LIBF.m] && ['fuerza','calistenia'].includes(typeOf(e)) && FitIAParts.matches(e,({Pecho:'pecho',Espalda:'espalda',Piernas:'piernas',Glúteos:'bp_glutes',Hombros:'hombro',Brazos:'brazos',Core:'abdomen'})[LIBF.m]))) return false;
    if (LIBF.parts && LIBF.parts.length && window.FitIAParts && !LIBF.parts.some(k => {
      if(['caminar','aire','airelibre'].includes(k))return e.t==='caminar'||(k!=='caminar'&&(e.t==='cardio'||e.m==='Aire libre y deportes'));
      if(k==='hiit')return e.t==='hiit';
      if(k==='calistenia')return e.t==='calistenia'||e.m==='Calistenia';
      if(k==='deportes')return e.grp==='deporte'||e.m==='Aire libre y deportes';
      return FitIAParts.matches(e,k);
    })) return false;
    if (LIBF.t !== 'Todos' && typeOf(e) !== LIBF.t) return false;
    if (LIBF.eq === 'ninguno') { if (eqKeysOf(e).length) return false; }
    else if (LIBF.eq !== 'Todos' && !eqKeysOf(e).includes(LIBF.eq)) return false;
    if (words.length && e._c) {
      if (!words.every(w => e.dn.includes(w) || e._c.search.includes(w))) {
        // Permite también búsquedas que crucen el nombre y sus variantes.
        let fallback=searchCache.get(e);
        if(fallback===undefined){
          if(!/[()]/.test(q))return false;
          fallback=nn(e.n+' '+(e.en||'')+' '+e.e+' '+e.m);searchCache.set(e,fallback);
        }
        if(!words.every(w=>fallback.includes(w)))return false;
      }
      return true;
    }
    if (words.length) {
      let hay=searchCache.get(e);
      if(hay===undefined){hay=nn(e.n+' '+(e.en||'')+' '+e.e+' '+e.m);searchCache.set(e,hay);}
      if (!words.every(w => hay.includes(w))) return false;
    }
    return true;
  });
}
function libResultsHtml() {
  const list = libFiltered();
  const shown = list.slice(0, LIBF.limit);
  let h = '<div class="small muted" style="margin:6px 0" id="xlLibCount">' + list.length.toLocaleString('es-MX') + ' ejercicio' + (list.length === 1 ? '' : 's') + (XL.loaded ? '' : ' · cargando biblioteca ampliada…') + '</div>';
  h += '<div class="card list" id="liblist">' + (shown.length ? shown.map(e => '<div class="item" data-act="ex-detail" data-n="' + esc(e.n) + '">' + (window.FitIAImages ? FitIAImages.html(e, 'sm') : '<div class="ico">' + e.i + '</div>') + '<div class="grow"><b>' + esc(e.n) + '</b><span>' + esc(window.FitIAParts ? FitIAParts.tags(e).map(FitIAParts.label).join(', ') : e.m) + ' · ' + esc(e.e) + (e.xl ? ' · ' + esc(e.lvl) : '') + '</span></div><span class="muted">›</span></div>').join('') : '<div class="empty">Sin resultados</div>') + '</div>';
  if (list.length > shown.length) h += '<button class="btn block" id="xlLibMore" style="margin-top:8px">Ver más (' + (list.length - shown.length).toLocaleString('es-MX') + ' restantes)</button>';
  return h;
}
function libViewHtml() {
  const muscles = ['Todos', ...new Set(['Pecho','Espalda','Piernas','Glúteos','Hombros','Brazos','Core',...EXERCISES.map(e => e.m)])];
  const chip = (attr, val, label, on) => '<button type="button" class="chip ' + (on ? 'on' : '') + '" ' + attr + '="' + esc(val) + '">' + esc(label) + '</button>';
  let h = '<input class="inp" id="xlLibQ" placeholder="Buscar ejercicio (español o inglés)…" value="' + esc(LIBF.q) + '">';
  h += '<div class="chips" style="margin-top:8px;flex-wrap:wrap" id="xlLibM">' + muscles.map(m => chip('data-xlm', m, m, LIBF.m === m)).join('') + '</div>';
  if (window.FitIAParts) {
    LIBF.parts = LIBF.parts || [];
    h += '<label class="f" style="margin-top:6px" for="xlLibParts">Parte del cuerpo (puedes elegir varias)</label><select class="inp" id="xlLibParts" style="width:100%"><option value="">Elegir parte del cuerpo…</option>' + FitIAParts.filterOptions() + '</select><div class="chips" id="xlLibPartChips" style="flex-wrap:wrap;margin-top:6px">' +
      LIBF.parts.map(k => '<button type="button" class="chip on" data-xlpart="' + esc(k) + '">' + esc(FitIAParts.label(k)) + ' ×</button>').join('') + '</div>';
  }
  h += '<label class="f" style="margin-top:6px">Material</label><div class="chips" style="flex-wrap:wrap" id="xlLibE">' + chip('data-xleq', 'Todos', 'Todos', LIBF.eq === 'Todos') + chip('data-xleq', 'ninguno', '🤸 Sin material', LIBF.eq === 'ninguno') + XL_EQUIP.filter(x => x[0] !== 'alberca' && x[0] !== 'guantes').map(([k, l]) => chip('data-xleq', k, l, LIBF.eq === k)).join('') + '</div>';
  h += '<label class="f" style="margin-top:6px">Tipo</label><div class="chips" style="flex-wrap:wrap" id="xlLibT">' + chip('data-xlt', 'Todos', 'Todos', LIBF.t === 'Todos') + Object.entries(TYPE_LABEL).map(([k, l]) => chip('data-xlt', k, l, LIBF.t === k)).join('') + '</div>';
  h += '<div id="xlLibResults" style="margin-top:8px">' + libResultsHtml() + '</div>';
  return h;
}
function bindLibView(root) {
  const refresh = () => { const r = root.querySelector('#xlLibResults'); if (r) { r.innerHTML = libResultsHtml(); bindMore(root); } };
  const q = root.querySelector('#xlLibQ');
  let searchTimer=null;
  if (q) q.oninput = () => { LIBF.q=q.value;LIBF.limit=60;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(q.isConnected)refresh();},160); };
  const partSelect = root.querySelector('#xlLibParts'), partChips = root.querySelector('#xlLibPartChips');
  const drawParts = () => {
    if (partChips) {
      partChips.innerHTML = (LIBF.parts || []).map(k => '<button type="button" class="chip on" data-xlpart="' + esc(k) + '">' + esc(FitIAParts.label(k)) + ' ×</button>').join('');
      partChips.querySelectorAll('[data-xlpart]').forEach(b => b.onclick = () => { LIBF.parts = LIBF.parts.filter(k => k !== b.dataset.xlpart); LIBF.limit = 60; drawParts(); refresh(); });
    }
  };
  if (partSelect) partSelect.onchange = () => {
    const k = partSelect.value;
    if (k && !LIBF.parts.includes(k)) LIBF.parts.push(k);
    partSelect.value = ''; LIBF.limit = 60; drawParts(); refresh();
  };
  drawParts();
  root.querySelectorAll('[data-xlm]').forEach(b => b.onclick = () => { LIBF.m = b.dataset.xlm; LIBF.limit = 60; root.querySelectorAll('[data-xlm]').forEach(x => x.classList.toggle('on', x === b)); refresh(); });
  root.querySelectorAll('[data-xleq]').forEach(b => b.onclick = () => { LIBF.eq = b.dataset.xleq; LIBF.limit = 60; root.querySelectorAll('[data-xleq]').forEach(x => x.classList.toggle('on', x === b)); refresh(); });
  root.querySelectorAll('[data-xlt]').forEach(b => b.onclick = () => { LIBF.t = b.dataset.xlt; LIBF.limit = 60; root.querySelectorAll('[data-xlt]').forEach(x => x.classList.toggle('on', x === b)); refresh(); });
  bindMore(root, refresh);
  if (!XL.loaded) XL.load().then(() => { if (root.isConnected) refresh(); });
}
function bindMore(root, refresh) {
  const more = root.querySelector('#xlLibMore');
  if (more) more.onclick = () => { LIBF.limit += 100; (refresh || (() => { const r = root.querySelector('#xlLibResults'); if (r) { r.innerHTML = libResultsHtml(); bindMore(root); } }))(); };
}
XL.openLibrary = function () {
  const sh = openSheet('📚 Biblioteca de ejercicios', '<div id="xlLibRoot">' + libViewHtml() + '</div>');
  bindLibView(sh.el.querySelector('#xlLibRoot'));
};
XL.libViewHtml = libViewHtml;
XL.bindLibView = bindLibView;

// Detalle: agrega inglés, nivel, tipo y alternativas a los ejercicios ampliados.
const _exDetailSheet = exDetailSheet;
exDetailSheet = function (name) {
  const before = document.querySelectorAll('#sheetRoot .sheet, #sheetRoot > *').length;
  const out = _exDetailSheet(name);
  const e = exByName(name);
  if (e && e.xl) {
    const roots = document.querySelectorAll('#sheetRoot > *');
    const top = roots[roots.length - 1];
    if (top && roots.length > before) {
      const host = top.querySelector('.body') || top;
      const div = document.createElement('div');
      div.className = 'xl-extra';
      div.style.marginTop = '10px';
      const alt = (n, label) => n ? '<div class="small">' + label + ': <b>' + esc(n) + '</b></div>' : '';
      div.innerHTML = '<div style="margin-bottom:6px"><span class="tag g">' + esc(TYPE_LABEL[e.t] || e.t) + '</span><span class="tag g">' + esc(e.lvl) + '</span></div>' +
        (e.en ? '<div class="small muted">' + esc(e.en) + '</div>' : '') + alt(e.easy, 'Más fácil') + alt(e.hard, 'Más difícil');
      const ol = host.querySelector('ol');
      if (ol && ol.parentNode) ol.parentNode.insertBefore(div, ol.nextSibling); else host.appendChild(div);
    }
  }
  return out;
};


/* ---------- v1.9.6: selección compartida, variedad y caminatas ---------- */
XL.expandEquip = list => [...selectedSet({ equip: Array.isArray(list) ? list : [] })].filter(k => XL_KEYS.includes(k));
XL.saveEquip = list => saveEquip(XL.expandEquip(list));
XL.labels = list => { const a = XL.expandEquip(list); return a.length ? a.map(k => EQ_LABEL[k] || (k === 'alberca' ? 'Alberca' : k)) : ['peso corporal']; };
XL.ensure = async () => { if (!XL.loaded) { try { await XL.load(); } catch (_) {} } return XL.loaded; };

XL.selector = function (id, list) {
  const sel = XL.expandEquip(list);
  const same = keys => keys.length === sel.length && keys.every(k => sel.includes(k));
  return '<div class="xl-selector" id="' + id + '" style="margin:6px 0 10px">' +
    '<div class="chips qr-chips" style="flex-wrap:wrap;margin-bottom:8px">' + XL_PRESETS.map(([k, l, keys]) => '<button type="button" class="chip ' + (same(keys) ? 'on' : '') + '" data-xlps="' + k + '">' + l + '</button>').join('') + '</div>' +
    '<div class="chips qr-chips" style="flex-wrap:wrap">' + XL_EQUIP.map(([k, l]) => '<button type="button" class="chip ' + (sel.includes(k) ? 'on' : '') + '" data-xlpick="' + k + '" aria-pressed="' + sel.includes(k) + '">' + l + '</button>').join('') + '</div>' +
    '<p class="small muted" style="margin:6px 0 0" data-xlcount>' + (sel.length ? sel.length + ' materiales elegidos' : 'Sin material: solo peso corporal') + ' · El peso corporal siempre está disponible.</p></div>';
};
XL.selected = function (root) { return root ? [...root.querySelectorAll('[data-xlpick].on')].map(b => b.dataset.xlpick) : []; };
XL.bindSelector = function (root, onChange) {
  const el = typeof root === 'string' ? document.getElementById(root) : root;
  if (!el || el.dataset.xlBound) return;
  el.dataset.xlBound = '1';
  el.addEventListener('click', ev => {
    const p = ev.target.closest('[data-xlps]'), b = ev.target.closest('[data-xlpick]');
    if (!p && !b) return;
    let sel = XL.selected(el);
    if (p) { const pr = XL_PRESETS.find(x => x[0] === p.dataset.xlps); sel = pr ? pr[2].slice() : []; }
    else { const k = b.dataset.xlpick; sel = sel.includes(k) ? sel.filter(x => x !== k) : sel.concat(k); }
    el.querySelectorAll('[data-xlpick]').forEach(x => { const on = sel.includes(x.dataset.xlpick); x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
    el.querySelectorAll('[data-xlps]').forEach(x => { const pr = XL_PRESETS.find(y => y[0] === x.dataset.xlps); x.classList.toggle('on', !!pr && pr[2].length === sel.length && pr[2].every(k => sel.includes(k))); });
    const c = el.querySelector('[data-xlcount]'); if (c) c.textContent = (sel.length ? sel.length + ' materiales elegidos' : 'Sin material: solo peso corporal') + ' · El peso corporal siempre está disponible.';
    saveEquip(sel);
    if (onChange) onChange(sel);
  });
};

// Agrupa variantes del mismo movimiento, aunque cambien el material, el agarre o el ritmo.
const XL_FAM = [
  ['pike', /^pike|parada de manos/],
  ['plancha lateral', /^plancha lateral/],
  ['plancha', /^plancha/],
  ['escaladores', /escalador|mountain climber/],
  ['lagartija', /^lagartija|^flexiones|^flexion de brazo/],
  ['burpee', /^burpee/],
  ['sentadilla pared', /^sentadilla en pared/],
  ['sentadilla cosaca', /^sentadilla cosaca/],
  ['sentadilla bulgara', /bulgara/],
  ['sentadilla pistol', /pistol/],
  ['sentadilla', /^sentadilla/],
  ['zancada', /^zancada|^lunge/],
  ['step', /^step.?up|^subida/],
  ['prensa', /^prensa/],
  ['puente', /^puente de gluteo/],
  ['hip thrust', /^hip thrust/],
  ['peso muerto rumano', /^peso muerto rumano/],
  ['peso muerto una pierna', /^peso muerto a una pierna/],
  ['peso muerto', /^peso muerto/],
  ['talones', /^elevacion de talones|^elevacion de gemelo/],
  ['curl femoral', /^curl femoral/],
  ['curl martillo', /^curl martillo/],
  ['curl biceps', /^curl (de )?biceps/],
  ['triceps', /^extension de triceps/],
  ['press banca', /^press (de banca|de pecho|inclinado|declinado)|^press de pecho/],
  ['press hombros', /^press (de hombros|militar|arnold|landmine)/],
  ['remo cardio', /^remo (en maquina|cardi)/],
  ['dominadas', /^dominadas/],
  ['jalon', /^jalon/],
  ['remo', /^remo/],
  ['fondos', /^fondos/],
  ['aperturas', /^aperturas|^cruce/],
  ['elevaciones laterales', /^elevaciones laterales/],
  ['elevaciones frontales', /^elevaciones frontales/],
  ['pajaros', /^pajaros/],
  ['crunch', /^crunch/],
  ['dead bug', /^dead bug/],
  ['bird dog', /^bird dog/],
  ['superman', /^superman/],
  ['hiperextension', /^hiperextension/],
  ['encogimientos', /^encogimiento/],
  ['patada gluteo', /^patada de gluteo/],
  ['rueda', /^rueda abdominal|^ab wheel|^extension abdominal con rueda/],
  ['swing', /^swing/],
  ['thruster', /^thruster/],
  ['bear crawl', /^bear crawl|^caminata de oso/],
  ['burpee2', /^burpees/]
];
const famCache = new Map();
XL.family = function (name) {
  const n = String(name || '');
  if (famCache.has(n)) return famCache.get(n);
  const lib = exByName(n);
  let v;
  if (lib && lib.fam) v = lib.fam;
  else if (lib && lib.t === 'caminar') v = 'caminata ' + norm(lib.base || n).replace(/,.*$/, '');
  else {
    const base = lib && lib.base ? lib.base : n;
    v = nn(base);
    const hit = XL_FAM.find(([, re]) => re.test(v));
    if (hit) v = hit[0];
    else {
      v = v.split(/ (?:con|en|al|a ritmo|sobre|bajo|frente al|desde) /)[0].trim() || v;
      if (lib && lib.m === 'Boxeo') v = v.replace(/ negativo$/, '');
    }
  }
  if (!lib && !XL.loaded) return v;
  famCache.set(n, v);
  return v;
};
XL.maxFamily = () => 1;

XL.allowedOne = (e, cfg) => !!e && XL.equipOk(e, cfg) && XL.levelOk(e, cfg);

// Muestra variada: una o pocas variantes por movimiento, priorizando materiales elegidos.
XL.sample = function (list, cfg, limit = 160, distinct = 1) {
  const groups = new Map();
  let all=list;
  if(list.length>4000){
    const groupsSeen=new Map();
    all=[];
    const shuffledIdx=Array.from({length:list.length},(_,i)=>i);
    for(let i=0;i<shuffledIdx.length;i++){
      const j=i+Math.floor(Math.random()*(shuffledIdx.length-i));
      const t=shuffledIdx[i];shuffledIdx[i]=shuffledIdx[j];shuffledIdx[j]=t;
      const e=list[shuffledIdx[i]];
      const f=XL.family(e.n)+(e.xl?'|xl':'|base');
      const n=groupsSeen.get(f)||0;
      const limitPer=Math.max(2,distinct);
      if(n<limitPer){groupsSeen.set(f,n+1);all.push(e);}
    }
  }else all=shuffle(list);
  const score = e => {
    let s = 0;
    if (!e.xl) s += 1;
    if (XL.reqOf(e).length) s += 2;
    if (e.xl && /\(|en series|repeticiones parciales|descanso-pausa/.test(e.n)) s -= 1.5;
    return s + Math.random() * 1.5;
  };
  const scored = all.map(e => [score(e), e]).sort((a, b) => b[0] - a[0]);
  const famCount = new Map();
  scored.forEach(([, e]) => {
    const f = XL.family(e.n), c = famCount.get(f) || 0;
    if (c >= distinct) return;
    famCount.set(f, c + 1);
    const k = (e.m || '') + '|' + (e.t || '');
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  });
  const arrays = [...groups.values()], out = [];
  for (let i = 0; out.length < limit; i++) {
    let any = false;
    for (const a of arrays) { if (a[i]) { any = true; out.push(a[i]); if (out.length >= limit) break; } }
    if (!any) break;
  }
  return out;
};

// Revisa zonas sensibles de la biblioteca para los otros generadores.
XL.safeFor = function (e, cfg) {
  if (!XL.allowedOne(e, cfg)) return false;
  const lvl = cfg.level || S.profile.level || 'principiante';
  const teen = !num(S.profile.age) || num(S.profile.age) < 18;
  if ((teen || lvl === 'principiante') && /Muscle-up|Pistol|pistol|Salto al cajón|L-sit|Flexiones explosivas|Jumping lunges|Sprints|sprints|Peso muerto convencional|Sentadilla frontal|Remo al mentón|Rueda abdominal|Gancho al hígado|con salto/i.test(e.n)) return false;
  return true;
};

/* ---------- carga diferida ---------- */
// Si hay rutinas guardadas con ejercicios ampliados, carga la biblioteca para mostrar MET, detalles y alternativas.
function savedUsesXL() {
  try {
    const names = new Set();
    (S.routines || []).forEach(r => ['exercises', 'warmupItems', 'finisherItems', 'cooldownItems'].forEach(k => (r[k] || []).forEach(e => names.add(e.name))));
    if (S.coachPlan && Array.isArray(S.coachPlan.days)) S.coachPlan.days.forEach(d => ((d.routine && d.routine.exercises) || []).forEach(e => names.add(e.name)));
    for (const n of names) if (n && !exByName(n)) return true;
  } catch (_) {}
  return false;
}
setTimeout(() => { if (savedUsesXL()) XL.load(); }, 1500);
})();
