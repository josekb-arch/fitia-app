/* Búsqueda de códigos de barras en varias bases abiertas */
const LS_FDC = 'fitia_fdc_key';
function getFdcKey() { try { return localStorage.getItem(LS_FDC) || ''; } catch (e) { return ''; } }
const barcodeKey = c => { const s = String(c ?? '').trim(); return /^\d+$/.test(s) ? (s.replace(/^0+/, '') || '0') : s; };
function barcodeVariants(code) {
  const c = String(code || '').trim();
  if (!/^\d{6,14}$/.test(c)) return [c];
  const s = c.replace(/^0+/, '');
  if (!s) return [c];
  const out = [];
  const add = x => { if (x && !out.includes(x)) out.push(x); };
  if (c.length === 8) add(c);
  add(s.padStart(13, '0'));
  if (s.length <= 12) add(s.padStart(12, '0'));
  if (s.length === 8 && c.length < 8) add(s);
  add(s.padStart(14, '0'));
  add(s);
  add(c);
  return out;
}
const bcNum = v => {
  if (v === null || v === undefined || typeof v === 'boolean' || (typeof v === 'string' && !v.trim())) return null;
  const n = typeof v === 'number' ? v : Number(String(v).trim().replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const bcText = v => {
  if (Array.isArray(v)) v = v.find(x => typeof x === 'string' && x.trim()) || '';
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
};
const bcFirst = (...v) => { for (const x of v) { const n = bcNum(x); if (n !== null) return n; } return null; };
const bcComplete = p => p && p.k != null && p.p != null && p.cb != null && p.f != null;
function bcPlausible(p) {
  if (p.k != null && p.k > 930) return false;
  const m = [p.p, p.cb, p.f].filter(x => x != null);
  return m.every(x => x <= 100.5) && m.reduce((a, b) => a + b, 0) <= 105;
}
function bcFromOFF(p, source = 'Open Food Facts') {
  if (!p || typeof p !== 'object') return null;
  const n = p.nutriments || {};
  let brand = Array.isArray(p.brands) ? bcText(p.brands) : bcText(p.brands).split(',')[0].trim();
  brand = brand.replace(/^(?:[a-z]{2}|xx):/, '').trim();
  let name = [p.product_name_es, p.product_name, p.product_name_en, p.generic_name_es, p.generic_name, p.abbreviated_product_name].map(bcText).find(Boolean) || '';
  let k = bcNum(n['energy-kcal_100g']);
  if (k == null) {
    const kj = bcFirst(n['energy-kj_100g'], n.energy_100g);
    if (kj != null) k = kj / 4.184;
  }
  const g = bcNum(Array.isArray(p.serving_quantity) ? p.serving_quantity[0] : p.serving_quantity);
  const serving = bcText(p.serving_size);
  const get = (main, serv) => {
    const v = bcNum(n[main]);
    if (v != null) return v;
    const sv = bcNum(n[serv]);
    return sv != null && g > 0 ? sv * 100 / g : null;
  };
  if (k == null && g > 0) {
    const sk = bcNum(n['energy-kcal_serving']);
    const sj = bcFirst(n['energy-kj_serving'], n.energy_serving);
    if (sk != null) k = sk * 100 / g;
    else if (sj != null) k = sj * 100 / g / 4.184;
  }
  const sodium = get('sodium_100g', 'sodium_serving'), salt = get('salt_100g', 'salt_serving');
  const out = {
    source, name, brand, k,
    p: get('proteins_100g', 'proteins_serving'),
    cb: get('carbohydrates_100g', 'carbohydrates_serving'),
    f: get('fat_100g', 'fat_serving'),
    fi: get('fiber_100g', 'fiber_serving'),
    az: get('sugars_100g', 'sugars_serving'),
    na: sodium != null ? sodium * 1000 : salt != null ? salt * 400 : null,
    g: g > 0 && g <= 2000 ? g : null,
    liquid: /\d\s*(ml|cl|l)\b/i.test(serving || bcText(p.quantity)) || p.nutrition_data_per === '100ml',
    image: /^https:\/\//.test(bcText(p.image_front_small_url)) ? p.image_front_small_url : ''
  };
  if (!bcPlausible(out)) { out.k = out.p = out.cb = out.f = null; out.invalid = true; }
  return out.name || out.brand || out.k != null ? out : null;
}
function bcFromUSDA(p) {
  if (!p || typeof p !== 'object') return null;
  const ns = Array.isArray(p.foodNutrients) ? p.foodNutrients : [];
  const get = (ids, numbers) => {
    for (const id of ids) {
      const n = ns.find(x => x && (Number(x.nutrientId || (x.nutrient && x.nutrient.id)) === id));
      if (n && bcNum(n.value ?? n.amount) != null) return bcNum(n.value ?? n.amount);
    }
    for (const id of numbers || []) {
      const n = ns.find(x => x && String(x.nutrientNumber || (x.nutrient && x.nutrient.number) || '') === String(id));
      if (n && bcNum(n.value ?? n.amount) != null) return bcNum(n.value ?? n.amount);
    }
    return null;
  };
  const tidy = s => {
    s = bcText(s);
    return s && s === s.toUpperCase() && /[A-Z]/.test(s) ? s.toLowerCase().replace(/(^|[\s(-])([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase()) : s;
  };
  let k = get([1008, 2047, 2048], [208, 958, 957]);
  if (k == null) { const kj = get([1062], [268]); if (kj != null) k = kj / 4.184; }
  const g = bcNum(p.servingSize);
  const out = {
    source: 'USDA FoodData Central',
    name: tidy(p.description), brand: tidy(p.brandName || p.brandOwner),
    k, p: get([1003], [203]), cb: get([1005], [205]), f: get([1004], [204]),
    fi: get([1079], [291]), az: get([2000, 1063], [269, 269]), na: get([1093], [307]),
    g: g > 0 && g <= 2000 ? g : null,
    liquid: /^(ml|mlt|milliliter)/i.test(bcText(p.servingSizeUnit)),
    image: ''
  };
  if (!bcPlausible(out)) { out.k = out.p = out.cb = out.f = null; out.invalid = true; }
  return out.name || out.brand || out.k != null ? out : null;
}

let bcNamesPromise = null;
function offlineBarcodeName(code) {
  return loadFoodDB().then(() => {
    if (!FOODB.barcodeNamesFile) return null;
    if (!bcNamesPromise) {
      bcNamesPromise = fetch('foods/' + FOODB.barcodeNamesFile).then(r => {
        if (!r.ok) throw new Error('nombres');
        return r.json();
      }).then(data => new Map(Object.entries(data).map(([c, v]) => [barcodeKey(c), v]))).catch(() => { bcNamesPromise = null; return null; });
    }
    return bcNamesPromise.then(m => {
      const v = m && m.get(barcodeKey(code));
      return v ? { source: 'Open Food Facts (guardado en la app)', name: v[0] || '', brand: v[1] || '', priority: 5 } : null;
    });
  });
}

const bcMemory = new Map();
async function onlineBarcodeLookup(code, timeoutMs = 6000) {
  const ck = barcodeKey(code);
  const cached = bcMemory.get(ck);
  if (cached && Date.now() - cached.t < 10 * 60 * 1000) return cached.result;
  const variants = barcodeVariants(code);
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const signal = controller ? controller.signal : undefined;
  const fields = 'code,product_name,product_name_es,product_name_en,generic_name,generic_name_es,abbreviated_product_name,brands,serving_size,serving_quantity,quantity,nutrition_data_per,nutriments,image_front_small_url';
  const results = [];
  let successes = 0, failures = 0, stopped = false;
  const errors = [];
  async function getJSON(url) {
    let r;
    try {
      r = await fetch(url, signal ? { signal } : {});
      if (r.status === 404) {
        let j = null;
        try { j = await r.json(); } catch (e) { }
        successes++;
        return j && typeof j === 'object' && j.product ? j : null;
      }
      if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
      const j = await r.json();
      successes++;
      return j;
    } catch (e) {
      if (!stopped) { failures++; errors.push(e); }
      throw e;
    }
  }
  const same = c => c == null || c === '' || barcodeKey(c) === ck;
  function add(p, priority) {
    if (p && !stopped) { p.priority = priority; results.push(p); notify(); }
  }
  function offProduct(j, priority, source) {
    if (!j || j.status === 0 || j.status === '0' || j.status === 'failure' || !j.product) return null;
    if (!same(j.product.code)) return null;
    const p = bcFromOFF(j.product, source);
    if (p) add(p, priority);
    return p;
  }
  const direct = (c, host = 'world.openfoodfacts.org') => getJSON('https://' + host + '/api/v2/product/' + encodeURIComponent(c) + '?fields=' + fields);
  async function offPrimary() {
    let first = null;
    try { first = offProduct(await direct(variants[0]), 0); } catch (e) { }
    if (bcComplete(first) || stopped) return;
    // Si ya devolvió ese producto, OFF lo normalizó. Si no, prueba las demás variantes en paralelo.
    if (first) return;
    const rest = variants.slice(1).filter(v => v.length >= 8 || v === code);
    await Promise.all(rest.map(async (v, i) => {
      try { offProduct(await direct(v), 0.1 + i / 100); } catch (e) { }
    }));
  }
  async function offSearch() {
    const query = /^\d+$/.test(code) ? 'code:(' + variants.map(v => '"' + v + '"').join(' OR ') + ')' : 'code:"' + String(code).replace(/"/g, '') + '"';
    try {
      const j = await getJSON('https://search.openfoodfacts.org/search?q=' + encodeURIComponent(query) + '&langs=es&page_size=10&fields=' + fields);
      const hits = j && Array.isArray(j.hits) ? j.hits : [];
      if (!(j && (j.status === 0 || j.status === '0'))) {
        hits.filter(h => h && h.code != null && barcodeKey(h.code) === ck).forEach(h => add(bcFromOFF(h), 1));
      }
      return;
    } catch (e) { }
    if (stopped || results.some(bcComplete)) return;
    const j = await getJSON('https://world.openfoodfacts.org/api/v2/search?code=' + encodeURIComponent(variants[0]) + '&page_size=10&fields=' + fields);
    if (j && j.status !== 0 && j.status !== '0') {
      (Array.isArray(j.products) ? j.products : []).filter(h => h && h.code != null && barcodeKey(h.code) === ck).forEach(h => add(bcFromOFF(h), 1));
    }
  }
  async function usda() {
    if (!/^\d{6,14}$/.test(code)) return;
    const personal = getFdcKey();
    const run = key => getJSON('https://api.nal.usda.gov/fdc/v1/foods/search?query=' + encodeURIComponent(variants.join(' OR ')) + '&dataType=Branded&pageSize=50&api_key=' + encodeURIComponent(key || 'DEMO_KEY'));
    let j;
    try { j = await run(personal); }
    catch (e) {
      if (personal && !stopped && [401, 403, 429].includes(e.status)) j = await run('DEMO_KEY');
      else throw e;
    }
    if (!j || j.status === 0 || j.status === '0') return;
    const foods = (Array.isArray(j.foods) ? j.foods : []).filter(f => f && f.gtinUpc != null && barcodeKey(f.gtinUpc) === ck);
    foods.sort((a, b) => String(b.publishedDate || b.modifiedDate || '').localeCompare(String(a.publishedDate || a.modifiedDate || '')));
    const parsed = foods.map(bcFromUSDA).filter(Boolean);
    const best = parsed.find(bcComplete) || parsed.find(p => p.k != null) || parsed[0];
    // En productos mexicanos damos preferencia a Open Food Facts; fuera de México, a la fuente más completa.
    add(best, /^0?750/.test(code) ? 2 : 0.5);
  }

  let grace = null, finish;
  const done = new Promise(resolve => { finish = resolve; });
  function notify() {
    if (!grace && !stopped && results.some(bcComplete)) {
      grace = setTimeout(() => finish('grace'), 800);
    }
  }
  const started = Date.now();
  const timer = setTimeout(() => finish('timeout'), timeoutMs);
  const safe = fn => Promise.resolve().then(fn).catch(() => null);
  let timedOut = false;
  try {
    const main = Promise.all([safe(offPrimary), safe(offSearch), safe(usda)]);
    const reason = await Promise.race([main.then(() => 'done'), done]);
    timedOut = reason === 'timeout';
    // Si nadie conoce el producto, buscamos su nombre en otras bases de Open Food Facts.
    if (reason === 'done' && !results.length && /^\d{6,14}$/.test(code) && Date.now() - started < timeoutMs - 300) {
      const extra = [['world.openproductsfacts.org', 'Open Products Facts'], ['world.openbeautyfacts.org', 'Open Beauty Facts']];
      const p = Promise.all(extra.map(([host, source]) => safe(async () => {
        const j = await direct(variants[0], host);
        if (j && j.status !== 0 && j.status !== '0' && j.product && same(j.product.code)) {
          const parsed = bcFromOFF({ ...j.product, nutriments: {} }, source);
          add(parsed, 4);
        }
      })));
      timedOut = (await Promise.race([p.then(() => 'done'), done])) === 'timeout';
    }
  } finally {
    clearTimeout(timer);
    if (grace) clearTimeout(grace);
    stopped = true;
    if (controller) controller.abort();
  }
  const result = { product: mergeBarcodeResults(results), failures, successes, timedOut, errors: errors.map(e => e.status || e.name) };
  if (result.product && bcComplete(result.product)) bcMemory.set(ck, { t: Date.now(), result });
  return result;
}
function mergeBarcodeResults(list) {
  if (!list || !list.length) return null;
  const score = p => (bcComplete(p) ? 100 : 0) + (p.k != null ? 20 : 0) + ['p', 'cb', 'f'].filter(k => p[k] != null).length * 3 + (p.name ? 1 : 0);
  const sorted = list.filter(Boolean).slice().sort((a, b) => (bcComplete(b) - bcComplete(a)) || ((a.priority || 0) - (b.priority || 0)) || (score(b) - score(a)));
  // Si ninguna fuente está completa, empieza por la que tiene más información.
  if (!sorted.some(bcComplete)) sorted.sort((a, b) => score(b) - score(a) || (a.priority || 0) - (b.priority || 0));
  const base = { ...sorted[0] };
  const sources = new Set([base.source]);
  for (const other of sorted.slice(1)) {
    const consistent = base.k == null || other.k == null || Math.abs(base.k - other.k) <= Math.max(50, .3 * Math.max(base.k, other.k));
    for (const field of ['name', 'brand', 'image', 'g']) {
      if ((base[field] == null || base[field] === '') && other[field]) {
        base[field] = other[field];
        if (field === 'g') base.liquid = other.liquid;
        if (field === 'name' || field === 'brand') sources.add(other.source);
      }
    }
    if (!consistent || other.invalid) continue;
    for (const field of ['k', 'p', 'cb', 'f', 'fi', 'az', 'na']) {
      if (base[field] == null && other[field] != null) {
        const trial = { ...base, [field]: other[field] };
        if (bcPlausible(trial)) {
          base[field] = other[field];
          if (['k', 'p', 'cb', 'f'].includes(field)) sources.add(other.source);
        }
      }
    }
  }
  // Si el nombre viene en español de Open Food Facts, úsalo aunque la nutrición venga de otra base.
  base.sources = [...sources].filter(Boolean);
  return base;
}
function bcDisplayName(p, code) {
  const name = p.name || p.brand || ('Producto ' + code);
  const brand = p.brand || '';
  return brand && !norm(name).includes(norm(brand)) ? name + ' · ' + brand : name;
}
function bcOffLink(code) {
  if (!code || !/^\d{6,14}$/.test(String(code))) return '';
  return '<a class="btn block" style="margin-top:8px;text-align:center;text-decoration:none" target="_blank" rel="noopener noreferrer" href="https://mx.openfoodfacts.org/cgi/product.pl?type=add&amp;code=' + encodeURIComponent(code) + '">Agregar a Open Food Facts ↗</a><p class="small muted" style="margin-top:4px">Opcional. Se abre Open Food Facts; tú decides si agregas el producto.</p>';
}
function cacheBarcodeFood(food) {
  if (!Array.isArray(S.onlineFoods)) S.onlineFoods = [];
  const ck = barcodeKey(food.barcode);
  const i = S.onlineFoods.findIndex(f => f && f.barcode && barcodeKey(f.barcode) === ck);
  if (i >= 0) S.onlineFoods.splice(i, 1);
  S.onlineFoods.push(food);
  if (S.onlineFoods.length > 300) S.onlineFoods.splice(0, S.onlineFoods.length - 300);
  if (typeof _extraByName !== 'undefined' && !_extraByName.has(food.n)) _extraByName.set(food.n, food);
  save();
}
