/* ===== Base ampliada de alimentos (~13,000) + búsqueda en línea (Open Food Facts) ===== */
const FOODB = { state: 'idle', foods: [], cats: [], byName: new Map(), index: null, promise: null, vocab: null };

function foodFromRow(r, cats, i) {
  return { n: r[0], c: cats[r[1]] || 'Otros', u: r[2], g: r[3], k: r[4], p: r[5], cb: r[6], f: r[7], fi: r[8], az: r[9], na: r[10], en: r[11] || '', x: true, ord: i };
}
function loadFoodDB() {
  if (FOODB.promise) return FOODB.promise;
  FOODB.state = 'loading';
  FOODB.promise = fetch('foods/manifest.json').then(r => { if (!r.ok) throw new Error('manifest'); return r.json(); }).then(m => {
    FOODB.cats = m.cats || [];
    return Promise.all(m.shards.map(s => fetch('foods/' + s).then(r => { if (!r.ok) throw new Error('shard'); return r.json(); })));
  }).then(parts => {
    const out = [];
    parts.forEach(p => p.forEach(r => out.push(r)));
    FOODB.foods = out.map((r, i) => foodFromRow(r, FOODB.cats, i));
    FOODB.foods.forEach(f => { if (!FOODB.byName.has(f.n)) FOODB.byName.set(f.n, f); });
    buildFoodIndex();
    FOODB.state = 'ready';
    return FOODB.foods;
  }).catch(e => { FOODB.state = 'error'; FOODB.promise = null; console.warn('Base ampliada no disponible', e); return []; });
  return FOODB.promise;
}

/* índice de búsqueda */
function fTokens(s) { return norm(s).split(/[^a-z0-9%]+/).filter(Boolean); }
function buildFoodIndex() {
  const docs = [];
  const add = (f, tier) => {
    const nn = norm(f.n);
    const words = fTokens(f.n);
    const alias = f.en ? fTokens(f.en) : [];
    docs.push({ f, tier, nn, words, alias, cat: norm(f.c) });
  };
  FOODS.forEach(f => add(f, 0));
  FOODB.foods.forEach(f => add(f, f.src === 'off' || f.c === 'Productos de marca' ? 2 : 1));
  FOODB.index = docs;
  const vocab = new Map();
  docs.forEach((d, i) => {
    new Set(d.words.concat(d.alias)).forEach(w => { let a = vocab.get(w); if (!a) vocab.set(w, a = []); a.push(i); });
  });
  FOODB.vocab = vocab;
  FOODB.vocabList = [...vocab.keys()];
}
function editDist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) {
      const c = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(c); if (c < best) best = c;
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
function fuzzyWords(t) {
  const max = t.length >= 7 ? 2 : t.length >= 4 ? 1 : 0;
  if (!max) return [];
  const out = [];
  for (const w of FOODB.vocabList) {
    if (w === t) continue;
    if (w.startsWith(t)) continue;
    const d = editDist(t, w, max);
    if (d <= max) out.push(w);
    else if (w.length > t.length && editDist(t, w.slice(0, t.length), max > 1 ? 1 : 0) <= (max > 1 ? 1 : 0) && t.length >= 5) out.push(w);
  }
  return out;
}
/* puntaje de un token contra un documento: 0 = no coincide */
function tokenScore(d, t, fuzzy) {
  let best = 0;
  const t2 = t.length > 3 && t.endsWith('s') ? (t.endsWith('es') && t.length > 4 ? t.slice(0, -2) : t.slice(0, -1)) : null;
  const t1 = t.length > 3 && t.endsWith('s') ? t.slice(0, -1) : null;
  for (const w of d.words) {
    if (w === t) { best = Math.max(best, 40); }
    else if ((t1 && w === t1) || (t2 && w === t2)) { best = Math.max(best, 36); }
    else if (w.startsWith(t)) { best = Math.max(best, 30); }
    else if (t.length >= 4 && w.includes(t)) { best = Math.max(best, 14); }
  }
  if (!best) {
    for (const w of d.alias) {
      if (w === t) { best = Math.max(best, 34); }
      else if (w.startsWith(t)) { best = Math.max(best, 24); }
      else if (t.length >= 4 && w.includes(t)) { best = Math.max(best, 10); }
    }
  }
  if (!best && d.cat.includes(t) && t.length >= 4) best = 6;
  if (!best && fuzzy) {
    for (const w of fuzzy) {
      if (d.words.includes(w)) { best = 16; break; }
      if (d.alias.includes(w)) { best = 12; break; }
    }
  }
  return best;
}
function searchFoods(query, opts = {}) {
  if (!FOODB.index) buildFoodIndex();
  const q = norm(query).trim();
  if (!q) return [];
  const toks = fTokens(q);
  if (!toks.length) return [];
  const limit = opts.limit || 60;
  const run = (useFuzzy) => {
    const fz = useFuzzy ? toks.map(t => fuzzyWords(t)) : null;
    const res = [];
    for (const d of FOODB.index) {
      let s = 0, ok = true;
      for (let i = 0; i < toks.length; i++) {
        const ts = tokenScore(d, toks[i], fz ? fz[i] : null);
        if (!ts) { ok = false; break; }
        s += ts;
      }
      if (!ok) continue;
      if (d.nn === q) s += 200;
      else if (d.nn.startsWith(q)) s += 80;
      else if (d.nn.includes(q)) s += 30;
      s += d.tier === 0 ? 45 : d.tier === 1 ? 8 : 0;
      s -= Math.min(20, d.nn.length / 6);
      res.push({ f: d.f, s, tier: d.tier });
    }
    res.sort((a, b) => b.s - a.s || a.f.n.length - b.f.n.length);
    return res;
  };
  let res = run(false);
  if (res.length < 5) {
    const extra = run(true);
    const seen = new Set(res.map(r => r.f.n));
    extra.forEach(r => { if (!seen.has(r.f.n)) { r.s -= 50; res.push(r); } });
    res.sort((a, b) => b.s - a.s);
  }
  return res.slice(0, limit).map(r => r.f);
}

/* alimentos ampliados disponibles por nombre (favoritos, recientes, edición) */
const _allFoods0 = allFoods, _foodByName0 = foodByName;
allFoods = function () { return FOODS.concat(FOODB.foods, S.customFoods, S.recipes); };
foodByName = function (n) { return _allFoods0().find(f => f.n === n) || FOODB.byName.get(n) || _extraByName.get(n); };
const _extraByName = new Map(); // productos encontrados en línea

/* ---------- búsqueda en línea: Open Food Facts ---------- */
function offToFood(h) {
  const nm = h.nutriments || {};
  const name0 = (h.product_name_es || h.product_name || '').trim();
  if (!name0) return null;
  const k = num(nm['energy-kcal_100g'], NaN);
  if (!isFinite(k) || nm.proteins_100g == null || nm.carbohydrates_100g == null || nm.fat_100g == null) return null;
  const brand = Array.isArray(h.brands) ? (h.brands[0] || '') : String(h.brands || '').split(',')[0];
  const b = brand.replace(/^xx:/, '').trim();
  const name = b && !norm(name0).includes(norm(b)) ? name0 + ' · ' + b : name0;
  let na = nm.sodium_100g != null ? num(nm.sodium_100g) * 1000 : num(nm.salt_100g) * 400;
  if (na > 10000 && na / 1000 <= 10000) na = na / 1000;
  const servG = num(h.serving_quantity) || 100;
  const liquid = /ml|\bl\b/i.test(h.serving_size || '');
  return { n: name, c: 'En línea', u: h.serving_size ? '1 porción (' + h.serving_size + ')' : (liquid ? '100 ml' : '100 g'), g: servG,
    k: Math.round(k * 10) / 10, p: num(nm.proteins_100g), cb: num(nm.carbohydrates_100g), f: num(nm.fat_100g), fi: num(nm.fiber_100g), az: num(nm.sugars_100g), na: Math.round(na * 10) / 10,
    online: true, mx: (h.countries || []).includes('en:mexico'), pop: num(h.unique_scans_n) };
}
async function offSearchOnline(q, signal) {
  const fields = 'code,product_name,product_name_es,brands,countries,nutriments,serving_quantity,serving_size,unique_scans_n';
  const get = async (query) => {
    const url = 'https://search.openfoodfacts.org/search?q=' + encodeURIComponent(query) + '&langs=es&page_size=25&fields=' + fields;
    const r = await fetch(url, { signal });
    if (!r.ok) throw new Error('off ' + r.status);
    const j = await r.json();
    return (j.hits || []).map(offToFood).filter(Boolean);
  };
  const [mx, all] = await Promise.all([get(q + ' countries:"en:mexico"').catch(() => []), get(q).catch(() => [])]);
  const seen = new Set(), out = [];
  mx.concat(all.filter(f => f.mx)).concat(all).forEach(f => { const k = norm(f.n); if (!seen.has(k)) { seen.add(k); out.push(f); } });
  out.forEach(f => { if (!FOODB.byName.has(f.n) && !foodByName0Safe(f.n)) _extraByName.set(f.n, f); });
  return out.slice(0, 25);
}
function foodByName0Safe(n) { return _allFoods0().some(f => f.n === n); }
/* conserva productos en línea usados o marcados, para favoritos, recientes y edición */
(Array.isArray(S.onlineFoods) ? S.onlineFoods : []).forEach(f => { if (f && f.n && !_extraByName.has(f.n)) _extraByName.set(f.n, f); });
function rememberOnline(n) {
  const f = _extraByName.get(n);
  if (!f) return;
  if (!Array.isArray(S.onlineFoods)) S.onlineFoods = [];
  if (!S.onlineFoods.some(x => x.n === n)) { S.onlineFoods.push(f); if (S.onlineFoods.length > 300) S.onlineFoods.shift(); save(); }
}

/* ---------- pantalla de búsqueda ---------- */
foodSearchSheet = function (meal) {
  CUR_MEAL = meal || CUR_MEAL;
  const cats = ['Todos', ...new Set(FOODS.map(f => f.c).concat(FOODB.cats.filter(c => !FOODS.some(f => f.c === c))))];
  const total = () => FOODS.length + FOODB.foods.length;
  const sh = openSheet('Buscar alimento', '<input class="inp" id="fq" placeholder="Busca: taco, plátano, pizza, Bimbo…" autocomplete="off"><div class="chips" id="fcats" style="margin-top:10px"><button class="chip on" data-ftab="rec">Recientes</button><button class="chip" data-ftab="fav">⭐ Favoritos</button><button class="chip" data-ftab="mine">Míos</button>' + cats.map(c => '<button class="chip" data-fcat="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div><div class="small muted" style="margin:4px 0">Agregar a: <select id="fmeal" class="inp" style="width:auto;display:inline-block;padding:6px 8px">' + MEALS.map(m => '<option value="' + m[0] + '"' + (m[0] === CUR_MEAL ? ' selected' : '') + '>' + m[1] + '</option>').join('') + '</select> · <span id="fcount">' + total().toLocaleString('es-MX') + ' alimentos sin conexión</span></div><div class="list" id="fres"></div><div id="fon"></div>');
  let tab = 'rec', cat = null, seq = 0, deb = null, ctl = null;
  const rowHtml = (f) => foodRow(f) + '';
  const drawOnline = (q, mySeq) => {
    const box = $('#fon', sh.el); if (!box) return;
    if (!q || q.length < 2 || !isOnline()) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="section-title"><h2>🌐 Productos en línea</h2></div><div class="small muted" id="fonmsg">Buscando en Open Food Facts…</div><div class="list" id="fonres"></div>';
    clearTimeout(deb);
    deb = setTimeout(async () => {
      if (ctl) ctl.abort();
      ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      try {
        const res = await offSearchOnline(q, ctl ? ctl.signal : undefined);
        if (mySeq !== seq) return;
        const local = new Set(searchFoods(q, { limit: 80 }).map(f => norm(f.n)));
        const list = res.filter(f => !local.has(norm(f.n)));
        const msg = $('#fonmsg', sh.el), lr = $('#fonres', sh.el);
        if (!msg || !lr) return;
        msg.textContent = list.length ? 'Open Food Facts · productos de México primero' : 'Sin productos en línea para esta búsqueda.';
        lr.innerHTML = list.map(f => foodRow(f)).join('');
      } catch (e) {
        if (e && e.name === 'AbortError') return;
        const msg = $('#fonmsg', sh.el); if (msg && mySeq === seq) msg.textContent = 'No se pudo buscar en línea. Los resultados sin conexión siguen disponibles.';
      }
    }, 450);
  };
  const draw = () => {
    const raw = $('#fq', sh.el).value.trim();
    const q = norm(raw);
    const mySeq = ++seq;
    let list, note = '';
    if (q) {
      const mine = S.customFoods.concat(S.recipes).filter(f => norm(f.n).includes(q));
      list = mine.concat(searchFoods(raw, { limit: 80 }));
      if (FOODB.state !== 'ready') note = FOODB.state === 'error' ? '<div class="small muted">La base ampliada no se pudo cargar; se muestran los alimentos básicos.</div>' : '<div class="small muted">Cargando base ampliada de alimentos…</div>';
    }
    else if (tab === 'rec') list = S.recents.map(foodByName).filter(Boolean);
    else if (tab === 'fav') list = S.favorites.map(foodByName).filter(Boolean);
    else if (tab === 'mine') list = S.customFoods.concat(S.recipes);
    else if (cat && cat !== 'Todos') list = FOODS.filter(f => f.c === cat).concat(FOODB.foods.filter(f => f.c === cat).slice(0, 300));
    else list = FOODS;
    if (!q && tab === 'rec' && !list.length) list = FOODS.slice(0, 30);
    $('#fres', sh.el).innerHTML = note + (list.length ? list.slice(0, 80).map(f => foodRow(f)).join('') : '<div class="empty">Sin resultados. Puedes crear un alimento propio en "Mis alimentos".</div>');
    drawOnline(raw, mySeq);
  };
  $('#fq', sh.el).oninput = draw;
  $('#fmeal', sh.el).onchange = (e) => CUR_MEAL = e.target.value;
  $$('.chip', sh.el).forEach(c => c.onclick = () => { $$('.chip', sh.el).forEach(x => x.classList.remove('on')); c.classList.add('on'); if (c.dataset.ftab) { tab = c.dataset.ftab; cat = null; } else { cat = c.dataset.fcat; tab = 'cat'; } $('#fq', sh.el).value = ''; draw(); });
  $('#fres', sh.el).onclick = (e) => { const row = e.target.closest('[data-food]'); if (!row) return; if (e.target.closest('[data-fav]')) { toggleFav(row.dataset.food); draw(); return; } const f = foodByName(row.dataset.food); if (f) portionSheet(f, CUR_MEAL); };
  $('#fon', sh.el).onclick = (e) => { const row = e.target.closest('[data-food]'); if (!row) return; rememberOnline(row.dataset.food); if (e.target.closest('[data-fav]')) { toggleFav(row.dataset.food); const f = foodByName(row.dataset.food); if (f) row.outerHTML = foodRow(f); return; } const f = foodByName(row.dataset.food); if (f) portionSheet(f, CUR_MEAL); };
  if (FOODB.state !== 'ready') loadFoodDB().then(() => { if ($('#fcount', sh.el)) { $('#fcount', sh.el).textContent = total().toLocaleString('es-MX') + ' alimentos sin conexión'; draw(); } });
  draw();
  setTimeout(() => { const i = $('#fq', sh.el); if (i) i.focus(); }, 250);
};

/* ingredientes de recetas: incluir base ampliada */
document.addEventListener('input', (e) => {
  if (!e.target || e.target.id !== 'rq' || FOODB.state !== 'ready') return;
  const q = e.target.value.trim(); if (!q) return;
  setTimeout(() => {
    const box = document.getElementById('rres'); if (!box || e.target.value.trim() !== q) return;
    const list = searchFoods(q, { limit: 8 });
    box.innerHTML = list.map(f => '<div class="item" data-add="' + esc(f.n) + '"><div class="grow"><b>' + esc(f.n) + '</b><span>' + esc(f.u) + ' · ' + f.g + ' g</span></div><span>＋</span></div>').join('');
  }, 0);
});

/* precarga en segundo plano */
window.addEventListener('load', () => { setTimeout(() => loadFoodDB().then(() => { if (S.favorites.concat(S.recents).some(n => FOODB.byName.has(n))) { /* refrescar si hace falta */ } }), 1200); });
