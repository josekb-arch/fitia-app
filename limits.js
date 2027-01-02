'use strict';
/* ===================== Límites diarios de comida ===================== */
const LIM_DEFS = [
  { k: 'f', name: 'grasa', label: 'Grasa', unit: 'g' },
  { k: 'az', name: 'azúcar', label: 'Azúcar', unit: 'g' },
  { k: 'na', name: 'sodio', label: 'Sodio', unit: 'mg' },
  { k: 'kcal', name: 'calorías', label: 'Calorías', unit: 'kcal' }
];
const limFmt = (v, k) => {
  const n = k === 'kcal' || k === 'na' ? Math.round(v * 10) / 10 : Math.round(v * 10) / 10;
  return String(n);
};
function limConfig() {
  const c = S.settings && S.settings.limits;
  return c && typeof c === 'object' && !Array.isArray(c) ? c : {};
}
function limStrict() { return limConfig().strict !== false; }
function limDefaults(c = calc()) { return { f: c.fat, az: 50, na: 2300, kcal: c.target }; }
function limRanges(c = calc()) {
  const d = limDefaults(c);
  // La meta personalizada nunca puede quedar por debajo del mínimo seguro.
  const kcalMin = Math.ceil(c.floor);
  return {
    kcal: [kcalMin, c.teen ? Math.max(kcalMin, c.maxKcal || 6000) : Math.max(6000, d.kcal)],
    f: [Math.min(d.f, Math.max(35, Math.ceil(c.w * 0.6))), Math.max(250, d.f)],
    az: [20, 150],
    na: [1000, 5000]
  };
}
function limValues() {
  const c = calc(), d = limDefaults(c), ranges = limRanges(c), cfg = limConfig(), out = {};
  LIM_DEFS.forEach(({ k }) => {
    const v = cfg[k];
    out[k] = typeof v === 'number' && isFinite(v) && v > 0 ? clamp(v, ranges[k][0], ranges[k][1]) : d[k];
  });
  return out;
}
function limSum(entries) {
  const t = { kcal: 0, p: 0, c: 0, f: 0, fi: 0, az: 0, na: 0 };
  entries.forEach(e => { if (e) NKEYS.forEach(k => t[k] += num(e[k])); });
  return t;
}
function limCheck(entries, d = SEL_DATE, edit = null, others = null) {
  const limits = limValues(), base = dayTotals(d), add = limSum(entries);
  if (edit && dayFoods(d).some(x => x.id === edit.id)) NKEYS.forEach(k => base[k] = Math.max(0, base[k] - num(edit[k])));
  if (others) NKEYS.forEach(k => base[k] += num(others[k]));
  const over = [], near = [], allowedOver = [];
  LIM_DEFS.forEach(l => {
    const k = l.k, total = base[k] + add[k];
    const row = { ...l, total, base: base[k], add: add[k], limit: limits[k], excess: total - limits[k] };
    if (add[k] > 0 && total > limits[k] + 1e-6) {
      // Editar un registro sin aumentar lo que ya se guardó siempre es posible.
      if (edit && add[k] <= num(edit[k]) + 1e-6) allowedOver.push(row);
      else over.push(row);
    } else if (add[k] > 0 && total > limits[k] * 0.85 && total <= limits[k] + 1e-6) near.push(row);
  });
  return { limits, base, add, over, near, allowedOver };
}
function limLine(x) {
  return 'Con esto te pasas de ' + x.name + ': ' + limFmt(x.total, x.k) + '/' + limFmt(x.limit, x.k) + ' ' + x.unit + ' (+' + limFmt(Math.max(0.1, x.excess), x.k) + ' ' + x.unit + ')';
}
function limRatio(ch) {
  let ratio = 1;
  const overKeys = new Set(ch.over.map(x => x.k));
  for (const l of LIM_DEFS) {
    const k = l.k, add = ch.add[k];
    if (add <= 0) continue;
    const rem = ch.limits[k] - ch.base[k];
    // Una edición que reduce un registro existente puede conservar ese valor.
    if (!overKeys.has(k) && ch.allowedOver.some(x => x.k === k)) continue;
    if (rem <= 0) return 0;
    ratio = Math.min(ratio, rem / add);
  }
  return ratio;
}
function limDown(v, k) {
  const dec = k === 'kcal' || k === 'na' ? 1 : 10;
  return Math.floor(num(v) * dec + 1e-8) / dec;
}
function limScaled(e, factor, originalPortion) {
  const o = { ...e };
  NKEYS.forEach(k => { o[k] = limDown(num(e[k]) * factor, k); });
  if (e.grams) o.grams = Math.round(num(e.grams) * factor);
  if (e.qty) o.qty = Math.floor(num(e.qty) * factor * 1000) / 1000;
  const p = originalPortion !== undefined ? originalPortion : e.portion;
  o.portion = Math.round(factor * 1000) / 10 + '% de ' + (p || 'la porción');
  return o;
}
const LIM_STOP = new Set(['con','sin','del','las','los','una','uno','unos','por','para','de','la','el','en','y','al','porcion','pieza','piezas','marca','producto','natural','cocido','cocida','cocidos','cocidas','fresco','fresca','original','grande','chico','mediano','tamano','sabor','100','g','ml']);
function limTokens(s) {
  return norm(s).split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !LIM_STOP.has(w)).map(w => w.length > 4 && w.endsWith('es') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
}
const LIM_HINTS = [
  ['Bebidas', /refresco|coca|pepsi|sprite|fanta|jugo|nectar|bebida|soda|latte|cafe|te |licuado|smoothie|jumex|boing/],
  ['Snacks', /papas|chips|doritos|takis|cheetos|ruffles|sabrita|galleta|chocolate|gansito|dulce|pastel|panque|don(a|ut)|helado|churr|totopo|snack|barrita|golosina/],
  ['Huevos y lácteos', /leche|yogur|yogurt|queso|huevo|yakult|crema|lala|alpura/],
  ['Comida rápida', /pizza|hamburg|burger|nugget|hot dog|hotdog|mcnugget|whopper/],
  ['Carnes y aves', /pollo|carne|bistec|alita|res|cerdo|salchicha|jamon/],
  ['Pescados y mariscos', /pescado|atun|camaron|salmon|tilapia/],
  ['Frutos secos', /almendra|nuez|nueces|cacahuate|pistache|mani/],
  ['Tortillas y panes', /tortilla|pan |bolillo|tostada|bagel|sandwich/],
  ['Cereales y granos', /arroz|pasta|cereal|espagueti|avena|maruchan|sopa/],
  ['Mexicanos', /taco|quesadilla|enchilada|tamal|torta|burrito|sopes|gordita/],
  ['Frutas', /manzana|platano|fresa|mango|naranja|fruta/]
];
const LIM_RELATED = {
  'Carnes y aves': ['Pescados y mariscos', 'Leguminosas'],
  'Pescados y mariscos': ['Carnes y aves'],
  'Mexicanos': ['Carnes y aves', 'Leguminosas', 'Tortillas y panes'],
  'Comida rápida': ['Mexicanos', 'Carnes y aves'],
  'Snacks': ['Frutas', 'Verduras', 'Tortillas y panes'],
  'Frutos secos': ['Frutas', 'Snacks'],
  'Condimentos': ['Verduras'],
  'Huevos y lácteos': ['Frutas', 'Carnes y aves'],
  'Cereales y granos': ['Leguminosas', 'Tortillas y panes'],
  'Tortillas y panes': ['Cereales y granos', 'Frutas'],
  'Suplementos': ['Huevos y lácteos', 'Frutas'],
  'Bebidas': ['Frutas'],
  'Frutas': ['Verduras'],
  'Verduras': ['Frutas'],
  'Leguminosas': ['Cereales y granos']
};
let limIndex = null;
function limCandidates(ch, target, food, d, edit) {
  if (!ch.over.length || !target) return [];
  if (!limIndex) limIndex = FOODS.map(f => ({ f, tokens: limTokens(f.n) }));
  const name = (food && food.n) || target.name || '';
  const tokens = limTokens(name);
  const baseCats = new Set(FOODS.map(f => f.c));
  let cat = food && baseCats.has(food.c) ? food.c : null;
  if (!cat) {
    const local = FOODS.find(f => f.n === target.ref || f.n === name);
    if (local) cat = local.c;
  }
  if (!cat) {
    const votes = {};
    limIndex.forEach(x => {
      const common = tokens.filter(t => x.tokens.includes(t)).length;
      if (common) votes[x.f.c] = (votes[x.f.c] || 0) + common * (tokens[0] === x.tokens[0] ? 2 : 1);
    });
    const n = norm(name) + ' ';
    LIM_HINTS.forEach(([c, re]) => { if (re.test(n)) votes[c] = (votes[c] || 0) + 5; });
    const best = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
    if (best) cat = best[0];
  }

  // El presupuesto restante también considera los demás alimentos del mismo registro.
  const fits = (e) => {
    return LIM_DEFS.every(({ k }) => {
      const v = num(e[k]);
      if (v <= 0) return true;
        return ch.base[k] + v <= ch.limits[k] + 1e-6;
    });
  };
  const main = [...ch.over].sort((a, b) => (b.excess / b.limit) - (a.excess / a.limit));
  // La grasa tiene prioridad si también se excede.
  const fat = ch.over.find(x => x.k === 'f');
  const primary = fat || main[0];

  const out = [];
  for (let idx = 0; idx < limIndex.length; idx++) {
    const { f, tokens: ft } = limIndex[idx];
    if (f.n === name || !(num(f.g) > 0)) continue;
    if (/\b(cerveza|vino|tequila|mezcal|licor|whisky|vodka|ron|alcohol|alcoholica)\b/.test(norm(f.n))) continue;
    const common = tokens.filter(t => ft.includes(t)).length;
    const same = cat && f.c === cat;
    const related = cat && (LIM_RELATED[cat] || []).includes(f.c);
    if ((f.c === 'Condimentos' || f.c === 'Suplementos') && !same) continue;
    const isDrink = cat === 'Bebidas';
    if (f.c === 'Bebidas' && !isDrink && !common) continue;
    const serving = num(f.g);
    let grams = serving;
    let e = entryFromFood(f, grams, target.meal || defaultMeal(), '');
    let reduced = false;
    if (!fits(e)) {
      let ratio = 1;
      for (const { k } of LIM_DEFS) {
        if (e[k] > 0) ratio = Math.min(ratio, Math.max(0, ch.limits[k] - ch.base[k]) / e[k]);
      }
      if (ratio < 0.25) continue;
      grams = Math.floor(serving * ratio);
      if (grams < 10) continue;
      e = entryFromFood(f, grams, target.meal || defaultMeal(), '');
      let tries = 0;
      while (!fits(e) && grams > 1 && tries++ < 10) { grams--; e = entryFromFood(f, grams, target.meal || defaultMeal(), ''); }
      if (!fits(e)) continue;
      reduced = true;
    }
    // The alternative must be lower in the nutrients that exceeded a limit.
    const comparable = ch.over.filter(x => num(target[x.k]) > 0);
    if (!comparable.length || !comparable.every(x => num(e[x.k]) < num(target[x.k]))) continue;
    if (num(e.kcal) <= 0 && !isDrink) continue;

    let score = 0;
    const salty = /papas|chips|doritos|takis|cheetos|ruffles|sabrita|churrumais|rancheritos|totopo|chicharr|fritura|snack salado/;
    if (cat === 'Snacks') {
      if (/^(Azúcar|Miel|Lechera|Cajón|Cajeta|Mermelada|Ate de membrillo)$/.test(f.n) && !common) continue;
      if (salty.test(norm(name))) {
        if (salty.test(norm(f.n)) || /palomitas|tostada|elote|jícama|jicama/i.test(f.n)) score += 25;
        if (f.c === 'Frutas' || f.c === 'Verduras') score += 85;
        if (f.c === 'Snacks' && !salty.test(norm(f.n)) && !common) score -= 45;
      }
    }
    for (const k of ['az', 'na']) {
      if (num(e[k]) > num(target[k]) + ch.limits[k] * .15) score -= 35;
    }
    if (same) score += 100;
    else if (related) score += 35;
    score += common * 45;
    if (tokens.length && ft[0] === tokens[0]) score += 30;
    if (reduced) score -= 25;
    if (num(e.kcal) > num(target.kcal)) score -= 30;
    if (num(e.kcal) <= 0 && !isDrink) score -= 80;
    for (const x of comparable) {
      if (num(e[x.k]) > num(target[x.k]) * .75) score -= 40;
    }
    // Preferir porciones que alimenten.
    if (num(e.kcal) < 25 && !isDrink) score -= 15;
    score += Math.min(10, num(e.p));
    const concTarget = num(target.grams) > 0 ? num(target[primary.k]) / num(target.grams) : 0;
    const field = primary.k === 'kcal' ? 'k' : primary.k;
    const concAlt = num(f[field]) / 100;
    if (concTarget > 0 && concAlt < concTarget) score += 12;
    score -= idx / 10000;
    out.push({ f, grams, reduced, e, score, same: !!same });
  }
  out.sort((a, b) => b.score - a.score);
  // Variedad entre las opciones.
  const chosen = [], heads = {};
  for (const pass of [0, 1]) {
    for (const x of out) {
      if (chosen.length >= 4) break;
      if (chosen.includes(x)) continue;
      const head = limTokens(x.f.n)[0] || x.f.n;
      if (pass === 0 && (heads[head] || 0) >= 2) continue;
      chosen.push(x); heads[head] = (heads[head] || 0) + 1;
    }
    if (chosen.length >= 3) break;
  }
  return chosen;
}

function limDayMarks(d) {
  const limits = limValues(), run = limSum([]), marks = new Map();
  dayFoods(d).forEach(e => {
    const hit = [];
    LIM_DEFS.forEach(l => {
      const v = num(e[l.k]);
      run[l.k] += v;
      if (v > 0 && run[l.k] > limits[l.k] + 1e-6) hit.push(l.name);
    });
    if (hit.length) marks.set(e.id, hit);
  });
  return marks;
}
function limMarkHtml(marks, e) {
  const hit = marks.get(e.id);
  return hit ? '<span class="lim-mark">Sobre el límite de ' + esc(hit.join(', ')) + '</span>' : '';
}
function limSummaryHtml(d) {
  const t = dayTotals(d), limits = limValues();
  const over = [], near = [];
  LIM_DEFS.forEach(l => {
    const txt = l.label + ': ' + limFmt(t[l.k], l.k) + '/' + limFmt(limits[l.k], l.k) + ' ' + l.unit;
    if (t[l.k] > limits[l.k] + 1e-6) over.push(txt + ' (+' + limFmt(Math.max(.1, t[l.k] - limits[l.k]), l.k) + ' ' + l.unit + ')');
    else if (t[l.k] > limits[l.k] * .85) near.push(txt);
  });
  let h = '';
  if (over.length) h += '<div class="lim-alert lim-over" data-lim-summary="over"><b>' + (d === dkey() ? 'Hoy pasaste' : 'Este día pasaste') + ' de tu límite</b>' + over.map(x => '<div>' + esc(x) + '</div>').join('') + '<div class="lim-soft">Un día no define tu progreso. Registrar lo que comes ayuda a que tu diario sea preciso.</div></div>';
  if (near.length) h += '<div class="lim-alert lim-near" data-lim-summary="near"><b>Cerca de tu límite</b>' + near.map(x => '<div>' + esc(x) + '</div>').join('') + '</div>';
  return h;
}

/* Shared confirmation controls for every food-entry path. */
function limAttach(o) {
  const panel = document.createElement('div');
  panel.className = 'lim-panel';
  panel.setAttribute('aria-live', 'polite');
  if (o.after && o.after.parentNode) o.after.parentNode.insertBefore(panel, o.after.nextSibling);
  else if (o.before && o.before.parentNode) o.before.parentNode.insertBefore(panel, o.before);
  else o.host.appendChild(panel);

  const footer = o.primary.closest('footer');
  const bar = document.createElement('div');
  bar.className = 'lim-footer';
  const mini = document.createElement('div'); mini.className = 'lim-mini'; mini.hidden = true;
  const override = document.createElement('button');
  override.type = 'button'; override.className = 'lim-override';
  override.textContent = 'Ya me lo comí, registrar igual';
  override.hidden = true;

  // Keep the primary action where it was; place the secondary action directly below it.
  if (footer) {
    footer.classList.add('lim-foot');
    bar.className = 'lim-footer';
    o.primary.parentNode.insertBefore(bar, o.primary);
    bar.append(o.primary, override);
    const del = [...footer.children].filter(x => x !== bar);
    del.forEach(x => { x.style.alignSelf = 'flex-start'; });
  } else {
    o.primary.parentNode.insertBefore(bar, o.primary);
    bar.append(o.primary, override);
  }
  bar.prepend(mini);

  let alts = [], lastSig = '', lastAlts = [];
  const date = () => o.date || SEL_DATE;

  function state() {
    const entries = o.get();
    const ch = limCheck(entries, date(), o.edit || null);
    return { entries, ch, blocked: ch.over.length > 0 && limStrict() };
  }
  function targetInfo(st) {
    if (o.target) return o.target(st);
    return { entry: st.entries[0], food: o.food ? o.food() : null, others: null, index: 0 };
  }
  function update() {
    const st = state(), ch = st.ch;
    o.primary.disabled = st.blocked;
    override.hidden = !st.blocked;
    mini.hidden = true;
    let h = '';
    alts = [];
    if (ch.over.length) {
      h += '<div class="lim-alert lim-over" role="alert">' + ch.over.map(x => '<b>' + esc(limLine(x)) + '</b>').join('') +
        '<div class="lim-soft">' + (limStrict() ? 'Puedes elegir una porción más pequeña u otro alimento. Si ya lo comiste, regístralo igual para que tu diario sea preciso.' : 'El modo estricto está desactivado; puedes agregarlo si así lo decides.') + '</div></div>';
      const ratio = limRatio(ch);
      const small = ratio > 0 && ratio < 1 && o.smaller ? o.smaller(ratio, ch, false) : null;
      if (small) h += '<button type="button" class="btn lim-smaller" data-lim-smaller>Usar porción más pequeña: ' + esc(small) + '</button>';
      const ti = targetInfo(st);
      if (ti && ti.entry && o.swap) {
        const ach = ti.others ? limCheck([ti.entry], date(), o.edit || null, ti.others) : ch;
        const sig = JSON.stringify([ti.entry.name, NKEYS.map(k => ti.entry[k]), ach.base, ach.limits]);
        if (sig !== lastSig) {
          lastSig = sig;
          lastAlts = limCandidates(ach, ti.entry, ti.food, date(), o.edit || null);
        }
        alts = lastAlts;
      }
      if (alts.length) {
        const ti2 = targetInfo(st);
        h += '<div class="lim-alts"><div class="lim-title">Opciones más ligeras' + (st.entries.length > 1 && ti2 && ti2.entry ? ' para cambiar ' + esc(ti2.entry.name) : '') + '</div>' +
          alts.map((a, i) => '<button type="button" class="lim-alt" data-lim-alt="' + i + '"><span><b>' + esc(a.f.n) + '</b><small>' + esc(a.reduced ? r0(a.grams) + ' g' : a.f.u + ' (' + r0(a.f.g) + ' g)') + ' · G ' + r1(a.e.f) + ' g' +
            (ch.over.some(x => x.k === 'az') ? ' · Azúcar ' + r1(a.e.az) + ' g' : '') +
            (ch.over.some(x => x.k === 'na') ? ' · Sodio ' + r0(a.e.na) + ' mg' : '') +
            '</small></span><span class="lim-alt-k">' + r0(a.e.kcal) + ' kcal</span></button>').join('') + '</div>';
      } else {
        h += '<div class="small muted" style="margin-top:8px">No encontré otra porción que quepa en lo que queda de hoy. Si tienes hambre, puedes comer y registrar tu alimento sin problema; alimentarte sigue siendo importante.</div>';
      }
      const m = ch.over[0];
      mini.textContent = limLine(m) + (ch.over.length > 1 ? ' · y ' + (ch.over.length - 1) + ' más' : '');
      mini.className = 'lim-mini lim-over';
      mini.hidden = !footer;
    }
    const showNear = ch.near;
    if (showNear.length && !ch.over.length) {
      h += '<div class="lim-alert lim-near"><b>Te estás acercando a tu límite</b>' + showNear.map(x => '<div>' + esc(x.label + ': ' + limFmt(x.total, x.k) + '/' + limFmt(x.limit, x.k) + ' ' + x.unit) + '</div>').join('') + '</div>';
    }
    const f = o.food && o.food();
    if (f && (f.az == null || f.na == null) && (f.chain || f.barcode)) {
      const missing = [f.az == null ? 'azúcar' : '', f.na == null ? 'sodio' : '' ].filter(Boolean);
      h += '<div class="small muted" style="margin-top:8px">Este alimento no incluye datos de ' + missing.join(' ni de ') + '; puedes revisar su etiqueta.</div>';
    }
    panel.innerHTML = h;
    const sm = $('[data-lim-smaller]', panel);
    if (sm) sm.onclick = () => {
      const now = state();
      const ratio = limRatio(now.ch);
      if (ratio > 0) o.smaller(ratio, now.ch, true);
      update();
    };
    $$('[data-lim-alt]', panel).forEach(b => b.onclick = () => {
      const a = alts[+b.dataset.limAlt];
      if (a) o.swap(a);
    });
    return st;
  }
  const original = o.primary.onclick;
  let saving = false;
  const commit = (force) => {
    if (saving) return;
    const st = update();
    if (st.blocked && !force) {
      panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    saving = true;
    try { original.call(o.primary); } finally { saving = false; }
  };
  o.primary.onclick = () => commit(false);
  override.onclick = () => commit(true);
  const root = o.root || o.host;
  root.addEventListener('input', e => { if (!panel.contains(e.target)) update(); });
  root.addEventListener('change', e => { if (!panel.contains(e.target)) update(); });
  update();
  return { update, panel };
}

function limEntryFromAlt(a, meal) {
  const label = a.reduced ? r0(a.grams) + ' g' : '1 × ' + a.f.u;
  return { ...entryFromFood(a.f, a.grams, meal || defaultMeal(), label), qty: a.reduced ? a.grams : 1, unit: a.reduced ? 'g' : 'porcion' };
}
function limMainTarget(st) {
  const entries = st.entries;
  if (!entries.length) return null;
  const fat = st.ch.over.find(x => x.k === 'f');
  const main = fat || [...st.ch.over].sort((a, b) => b.excess / b.limit - a.excess / a.limit)[0];
  let index = 0;
  if (main) entries.forEach((e, i) => { if (num(e[main.k]) > num(entries[index][main.k])) index = i; });
  const entry = entries[index];
  const food = (entry.ref && foodByName(entry.ref)) || foodByName(entry.name) || null;
  return { entry, food, index, others: entries.length > 1 ? limSum(entries.filter((_, i) => i !== index)) : null };
}
function limSettingsHtml() {
  const c = calc(), vals = limValues(), ranges = limRanges(c), strict = limStrict();
  return '<hr class="sep"><h3>🎯 Límites diarios</h3>' +
    '<div class="between lim-toggle"><div><b>Bloquear alimentos que te pasen de tus límites</b><div class="small muted">Modo estricto</div></div><button type="button" class="switch ' + (strict ? 'on' : '') + '" id="swLimits" role="switch" aria-checked="' + strict + '" aria-label="Bloquear alimentos que te pasen de tus límites"></button></div>' +
    '<div class="grid2">' + LIM_DEFS.map(l => '<div><label class="f" for="lim-' + l.k + '">' + l.label + ' (' + l.unit + ')</label><input class="inp" id="lim-' + l.k + '" data-lim-input="' + l.k + '" type="number" inputmode="decimal" min="' + ranges[l.k][0] + '" max="' + ranges[l.k][1] + '" step="1" value="' + vals[l.k] + '"><div class="small muted">' + ranges[l.k][0] + '–' + ranges[l.k][1] + ' ' + l.unit + '</div></div>').join('') + '</div>' +
    '<p class="small muted">Las calorías respetan el mínimo seguro para tu edad y metabolismo. La proteína y la fibra son metas, no límites. Siempre puedes registrar lo que ya comiste.</p>' +
    '<div class="row" style="flex-wrap:wrap"><button type="button" class="btn primary sm" id="limSave">Guardar límites</button><button type="button" class="btn sm ghost" id="limReset">Usar valores recomendados</button></div>';
}
function limBindSettings(sh) {
  const cfg = () => {
    if (!S.settings.limits || typeof S.settings.limits !== 'object' || Array.isArray(S.settings.limits)) S.settings.limits = {};
    return S.settings.limits;
  };
  const sw = $('#swLimits', sh.el);
  sw.onclick = () => {
    const c = cfg(); c.strict = !limStrict(); save();
    sw.classList.toggle('on', c.strict); sw.setAttribute('aria-checked', String(c.strict));
    render();
  };
  $('#limSave', sh.el).onclick = () => {
    const c = calc(), ranges = limRanges(c), defs = limDefaults(c), next = {};
    for (const l of LIM_DEFS) {
      const input = $('[data-lim-input="' + l.k + '"]', sh.el);
      const raw = input.value.trim();
      const v = Number(raw.replace(',', '.'));
      if (!raw || !isFinite(v) || v < ranges[l.k][0] || v > ranges[l.k][1]) {
        input.focus();
        toast(l.label + ': escribe un valor entre ' + ranges[l.k][0] + ' y ' + ranges[l.k][1] + ' ' + l.unit);
        return;
      }
      next[l.k] = v === defs[l.k] ? null : v;
    }
    Object.assign(cfg(), next); save(); render(); toast('Límites guardados');
  };
  $('#limReset', sh.el).onclick = () => {
    const c = cfg();
    LIM_DEFS.forEach(l => { c[l.k] = null; });
    save();
    const d = limDefaults();
    LIM_DEFS.forEach(l => { $('[data-lim-input="' + l.k + '"]', sh.el).value = d[l.k]; });
    render(); toast('Límites recomendados restablecidos');
  };
}
