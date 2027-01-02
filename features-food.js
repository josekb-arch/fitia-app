'use strict';
/* ===================== FitIA v1.7.0 · Nutrición inteligente =====================
   Incluye: Foto de menú IA (#5), Describe tu comida sin IA (#7),
   Foto etiqueta nutrimental (#8), Recetas fit mexicanas (#16),
   Agua por calor y ejercicio (#18), Lista de súper inteligente (#21).
   ================================================================================ */

function ffEnsure() {
  if (!S.smartWater || typeof S.smartWater !== 'object') S.smartWater = { city: 'acapulco', tempC: null, updated: 0 };
  if (!Array.isArray(S.shopping)) S.shopping = [];
}

/* ===================== #7 DESCRIBE TU COMIDA (SIN IA + OPCIÓN IA) ===================== */
const FOOD_UNIT_G = {
  g: 1, gr: 1, grs: 1, gramo: 1, gramos: 1,
  kg: 1000, kilo: 1000, kilos: 1000,
  ml: 1, mililitro: 1, mililitros: 1, l: 1000, litro: 1000, litros: 1000,
  oz: 28.35, onza: 28.35, onzas: 28.35,
  taza: 200, tazas: 200, vaso: 240, vasos: 240,
  cda: 15, cdas: 15, cucharada: 15, cucharadas: 15,
  cdita: 5, cditas: 5, cucharadita: 5, cucharaditas: 5,
  pza: -1, pzas: -1, pieza: -1, piezas: -1, unidad: -1, unidades: -1,
  rebanada: -1, rebanadas: -1, plato: 250, platos: 250, porcion: -1, porciones: -1,
  lata: 130, latas: 130, bote: 150, scoop: 30, scoops: 30, puno: 30, punado: 30,
};
const WORD_NUMS = {
  un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  medio: 0.5, media: 0.5, cuarto: 0.25, par: 2, docena: 12,
};

function parseFoodPhraseOffline(text) {
  const pool = allFoods().concat(typeof FOODB !== 'undefined' && Array.isArray(FOODB.foods) ? FOODB.foods : []);
  const rawParts = String(text || '')
    .replace(/\n/g, ',')
    .split(/(?:,|;|\s+y\s+|\s+con\s+|\s*\+\s*)/i)
    .map(s => s.trim())
    .filter(s => s.length >= 2);

  const items = [];
  for (const part of rawParts) {
    let s = norm(part).replace(/^(me comi|comi|desayune|cene|tome|un poco de|algo de)\s+/, '').trim();
    if (!s) continue;
    let qty = 1, unit = null, rest = s;

    // 1) número al inicio: "150 g de pollo", "2.5 tortillas", "1/2 aguacate", "dos huevos"
    const mFrac = rest.match(/^(\d+)\s*\/\s*(\d+)\s+(.*)$/);
    const mNum = rest.match(/^(\d+(?:[.,]\d+)?)\s*([a-z]+)?\s*(.*)$/);
    if (mFrac) {
      qty = num(mFrac[1], 1) / Math.max(1, num(mFrac[2], 1));
      rest = mFrac[3];
    } else if (mNum) {
      qty = num(mNum[1], 1);
      const uCand = mNum[2] || '';
      if (uCand && FOOD_UNIT_G[uCand] !== undefined) {
        unit = uCand;
        rest = (mNum[3] || '').replace(/^de\s+/, '');
      } else {
        rest = (uCand + ' ' + (mNum[3] || '')).trim();
      }
    } else {
      const toks = rest.split(/\s+/);
      if (WORD_NUMS[toks[0]] !== undefined) {
        qty = WORD_NUMS[toks[0]];
        toks.shift();
        if (toks[0] && FOOD_UNIT_G[toks[0]] !== undefined) { unit = toks.shift(); }
        if (toks[0] === 'de') toks.shift();
        rest = toks.join(' ');
      }
    }
    rest = rest.replace(/^de\s+/, '').trim();
    if (!rest) continue;

    // buscar mejor coincidencia en la base
    const toks = rest.split(/\s+/).filter(t => t.length >= 2 && !['de', 'la', 'el', 'los', 'las', 'en', 'al', 'del', 'sin'].includes(t));
    let best = null, bestScore = -1;
    for (let i = 0; i < pool.length; i++) {
      const f = pool[i];
      const fn = norm(f.n);
      let sc = 0;
      if (fn === rest) sc = 100;
      else if (fn.startsWith(rest)) sc = 70;
      else if (fn.includes(rest)) sc = 50;
      else if (toks.length) {
        let hits = 0;
        for (const t of toks) {
          const sing = t.endsWith('es') && t.length > 4 ? t.slice(0, -2) : t.endsWith('s') && t.length > 3 ? t.slice(0, -1) : t;
          if (fn.includes(t) || fn.includes(sing)) hits++;
        }
        if (hits > 0) sc = (hits / toks.length) * 42 - Math.min(12, Math.abs(fn.length - rest.length) * 0.25);
      }
      if (sc > 0 && !f.x) sc += 8; // priorizar FOODS core en español limpio
      if (sc > bestScore) { bestScore = sc; best = f; }
    }
    if (best && bestScore >= 16) {
      let grams = best.g || 100;
      if (unit && FOOD_UNIT_G[unit] > 0) grams = Math.round(qty * FOOD_UNIT_G[unit]);
      else grams = Math.round(qty * (best.g || 100));
      grams = clamp(grams, 5, 2500);
      items.push({ raw: part, food: best, grams, qty, unit: unit || best.u || 'porción' });
    } else {
      items.push({ raw: part, food: null, grams: 100, qty, unit: unit || 'g' });
    }
  }
  return items;
}

function openDescribeFoodOffline(meal = defaultMeal()) {
  ffEnsure();
  if (typeof ensureFoodDB === 'function') ensureFoodDB();
  const sh = openSheet('✍️ Describe tu comida (sin IA)',
    '<p class="small muted">Escribe o dicta lo que comiste y lo buscamos al instante en la base de datos local, sin gastar IA.</p>' +
    '<label class="f">Comida</label>' +
    '<select class="inp" id="dfoMeal" style="margin-bottom:8px">' + MEALS.map(([k, l, e]) => '<option value="' + k + '"' + (k === meal ? ' selected' : '') + '>' + e + ' ' + l + '</option>').join('') + '</select>' +
    '<textarea class="inp" id="dfoTxt" rows="3" placeholder="Ej: 2 huevos, 3 tortillas de maíz, medio aguacate y 1 vaso de leche"></textarea>' +
    '<div class="row" style="gap:6px;margin-top:8px">' +
      '<button class="btn primary block" id="dfoParse">🔎 Analizar sin IA</button>' +
      (canVoice() ? '<button class="btn" id="dfoMic">🎤</button>' : '') +
      '<button class="btn ghost" id="dfoUseAI" title="Usar IA">✨ IA</button>' +
    '</div>' +
    '<div id="dfoOut" style="margin-top:12px"></div>'
  );
  if ($('#dfoMic', sh.el)) $('#dfoMic', sh.el).onclick = (e) => listen(t => { $('#dfoTxt', sh.el).value = t; }, e.currentTarget);
  $('#dfoUseAI', sh.el).onclick = () => {
    const m = $('#dfoMeal', sh.el).value;
    sh.close();
    foodTextSheet(m);
  };
  let parsed = [];
  const drawRes = () => {
    const out = $('#dfoOut', sh.el);
    if (!parsed.length) { out.innerHTML = '<div class="empty">Escribe al menos un alimento para analizarlo.</div>'; return; }
    let totK = 0, totP = 0, totC = 0, totF = 0;
    const rows = parsed.map((it, i) => {
      if (!it.food) return '<div class="card tight" style="margin-bottom:6px;border-color:var(--orange)"><div class="between"><b>No encontrado: ' + esc(it.raw) + '</b><button class="btn sm ghost" data-dforem="' + i + '">✕</button></div><div class="small muted">Prueba con un nombre más simple o búscalo manualmente.</div></div>';
      const sc = scaleFood(it.food, it.grams);
      totK += sc.kcal; totP += sc.p; totC += sc.c; totF += sc.f;
      return '<div class="card tight" style="margin-bottom:6px">' +
        '<div class="between"><div><b>' + esc(it.food.n) + '</b><div class="small muted">"' + esc(it.raw) + '" · P ' + r1(sc.p) + ' · C ' + r1(sc.c) + ' · G ' + r1(sc.f) + '</div></div><div class="kcal">' + r0(sc.kcal) + '<small>kcal</small></div></div>' +
        '<div class="row" style="gap:6px;margin-top:6px"><input class="inp" style="width:95px;padding:6px 8px" type="number" min="5" max="2500" data-dfog="' + i + '" value="' + it.grams + '"><span class="small muted">g</span><button class="btn sm ghost" style="margin-left:auto;color:var(--red)" data-dforem="' + i + '">Quitar</button></div>' +
      '</div>';
    }).join('');
    out.innerHTML = rows +
      '<div class="card tight" style="background:var(--card2);margin:8px 0"><div class="between"><b>Total estimado</b><b>' + r0(totK) + ' kcal</b></div><div class="small muted">P ' + r1(totP) + ' g · C ' + r1(totC) + ' g · G ' + r1(totF) + ' g</div></div>' +
      '<button class="btn primary block" id="dfoSave">✅ Agregar todo a ' + mealName($('#dfoMeal', sh.el).value) + '</button>';

    $$('[data-dfog]', out).forEach(inp => inp.oninput = () => {
      parsed[+inp.dataset.dfog].grams = clamp(num(inp.value, 100), 5, 2500);
      drawRes();
    });
    $$('[data-dforem]', out).forEach(b => b.onclick = () => { parsed.splice(+b.dataset.dforem, 1); drawRes(); });
    $('#dfoSave', out).onclick = () => {
      const m = $('#dfoMeal', sh.el).value;
      const valid = parsed.filter(x => x.food);
      if (!valid.length) { toast('No hay alimentos válidos para guardar'); return; }
      let added = 0;
      valid.forEach(it => {
        const entry = entryFromFood(it.food, it.grams, m, it.grams + ' g');
        if (typeof addFoodEntry === 'function') { addFoodEntry((typeof DAY !== 'undefined' ? DAY : dkey()), entry); added++; }
      });
      if (typeof window.fitiaAddXP === 'function') window.fitiaAddXP('food', { count: added });
      toast(added + ' alimento(s) agregado(s)');
      sh.close();
    };
  };
  $('#dfoParse', sh.el).onclick = () => {
    parsed = parseFoodPhraseOffline($('#dfoTxt', sh.el).value);
    drawRes();
  };
}

/* ===================== #5 FOTO DEL MENÚ DE RESTAURANTE (IA) ===================== */
function openMenuPhotoAI(meal = defaultMeal()) {
  const c = calc(), t = dayTotals((typeof DAY !== 'undefined' ? DAY : dkey()));
  const remK = Math.max(0, r0((typeof limValues === 'function' ? limValues().kcal : c.target) - t.kcal));
  const remP = Math.max(15, r0(c.prot - t.p));
  const remF = Math.max(10, r0(c.fat - t.f));
  const sh = openSheet('🍽️ Foto del menú de restaurante',
    '<div class="card tight" style="margin-bottom:10px"><div class="small muted">Te quedan hoy aprox.</div><b>' + remK + ' kcal · ' + remP + ' g proteína · ' + remF + ' g grasa</b></div>' +
    aiNotice() +
    '<div class="grid2" style="margin-top:8px"><label class="btn primary">📷 Tomar foto<input type="file" accept="image/*" capture="environment" id="menuFile" hidden></label><label class="btn">🖼️ Fototeca<input type="file" accept="image/*" id="menuFile2" hidden></label></div>' +
    '<div id="menuPrev" style="margin-top:10px"></div>' +
    '<div id="menuRes" style="margin-top:10px"></div>'
  );
  $('#menuFile2', sh.el).onchange = (ev) => $('#menuFile', sh.el).onchange(ev);
  $('#menuFile', sh.el).onchange = async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const dataUrl = await resizeImage(file, 960, 0.82);
    $('#menuPrev', sh.el).innerHTML = '<img src="' + dataUrl + '" alt="Menú" style="width:100%;max-height:180px;object-fit:cover;border-radius:12px">';
    $('#menuRes', sh.el).innerHTML = '<div class="empty"><span class="spinner" style="border-top-color:var(--acc)"></span> Analizando opciones del menú…</div>';
    try {
      const prompt = 'Eres un nutriólogo amable para un joven en México. Analiza este menú de restaurante y describe hasta 6 platillos distintos que aparezcan en esta foto, empezando por los más adecuados para pedir hoy, sabiendo que le quedan aprox. ' + remK + ' kcal, ' + remP + ' g proteína y ' + remF + ' g grasa. Tono positivo, sin regaños. Responde SOLO JSON: {"opciones":[{"nombre":"...","por_que":"breve razón","tip":"ej. pedir salsa aparte","kcal":450,"p":35,"c":40,"f":14,"az":5,"na":500}]}';
      const txt = await aiChat([
        { role: 'system', content: SAFETY_SYS },
        { role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: dataUrl } }] }
      ], { json: true });
      const data = parseJSON(txt);
      const opts = (data && Array.isArray(data.opciones)) ? data.opciones : [];
      if (!opts.length) { $('#menuRes', sh.el).innerHTML = '<div class="note warn">No se pudieron leer platillos claros en la foto. Intenta acercar más la cámara.</div>'; return; }
      $('#menuRes', sh.el).innerHTML = opts.map((o, i) =>
        '<div class="card tight fm-photo" style="margin-bottom:8px">' +
          (window.FitIAMenu ? '<div style="margin-bottom:5px">' + FitIAMenu.badge(FitIAMenu.photoLight(o, meal), '') + '</div>' : '') +
          '<div class="between"><b>' + (i + 1) + '. ' + esc(o.nombre) + '</b><div class="kcal">' + r0(num(o.kcal)) + '<small>kcal</small></div></div>' +
          '<div class="small muted" style="margin:4px 0">P ' + r1(num(o.p)) + ' g · C ' + r1(num(o.c)) + ' g · G ' + r1(num(o.f)) + ' g</div>' +
          '<p class="small" style="margin:4px 0">' + esc(o.por_que || '') + (o.tip ? ' · <b>Tip:</b> ' + esc(o.tip) : '') + '</p>' +
          '<button class="btn sm primary" data-mlog="' + i + '">＋ Registrar este platillo</button>' +
        '</div>'
      ).join('');
      $$('[data-mlog]', sh.el).forEach(b => b.onclick = () => {
        const o = opts[+b.dataset.mlog];
        addFoodEntry((typeof DAY !== 'undefined' ? DAY : dkey()), { id: uid(), name: o.nombre, meal, portion: '1 platillo (menú)', grams: 300, kcal: r0(num(o.kcal)), p: r1(num(o.p)), c: r1(num(o.c)), f: r1(num(o.f)), fi: 3, az: 4, na: 500 });
        if (typeof window.fitiaAddXP === 'function') window.fitiaAddXP('food', { count: 1 });
        toast('Platillo registrado'); sh.close();
      });
    } catch (e) {
      $('#menuRes', sh.el).innerHTML = '<div class="note warn">' + esc(aiErrorMsg(e)) + '</div>';
    }
  };
}

/* ===================== #8 FOTO DE ETIQUETA NUTRIMENTAL ===================== */
function openLabelScanner(prefillBarcode = '') {
  const sh = openSheet('🏷️ Etiqueta nutrimental',
    '<p class="small muted">Toma foto a la tabla nutrimental para llenar los datos automáticamente con IA, o llénalo manual si no tienes IA activa.</p>' +
    aiNotice() +
    '<div class="grid2" style="margin:8px 0"><label class="btn primary">📷 Tomar foto de la etiqueta<input type="file" accept="image/*" capture="environment" id="lblFile" hidden></label><label class="btn">🖼️ Fototeca<input type="file" accept="image/*" id="lblFile2" hidden></label></div>' +
    '<div id="lblStatus" class="small muted" style="margin-bottom:8px"></div>' +
    '<div class="card tight">' +
      '<label class="f">Nombre del producto</label><input class="inp" id="lbName" placeholder="Ej: Barra de proteína X">' +
      '<div class="grid2" style="margin-top:6px">' +
        '<div><label class="f">Código de barras (opcional)</label><input class="inp" id="lbCode" value="' + esc(prefillBarcode) + '" placeholder="750..."></div>' +
        '<div><label class="f">Porción (g o ml)</label><input class="inp" id="lbG" type="number" value="100"></div>' +
      '</div>' +
      '<div class="grid2" style="margin-top:6px">' +
        '<div><label class="f">Calorías (por porción)</label><input class="inp" id="lbK" type="number" value="0"></div>' +
        '<div><label class="f">Proteína (g)</label><input class="inp" id="lbP" type="number" step="0.1" value="0"></div>' +
        '<div><label class="f">Carbohidratos (g)</label><input class="inp" id="lbC" type="number" step="0.1" value="0"></div>' +
        '<div><label class="f">Grasas (g)</label><input class="inp" id="lbF" type="number" step="0.1" value="0"></div>' +
        '<div><label class="f">Azúcares (g)</label><input class="inp" id="lbAz" type="number" step="0.1" value="0"></div>' +
        '<div><label class="f">Sodio (mg)</label><input class="inp" id="lbNa" type="number" value="0"></div>' +
      '</div>' +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn primary block" id="lbSave">💾 Guardar producto</button><button class="btn block" id="lbSaveLog">💾 Guardar y registrar hoy</button></div>' +
    '</div>'
  );

  $('#lblFile2', sh.el).onchange = (ev) => $('#lblFile', sh.el).onchange(ev);
  $('#lblFile', sh.el).onchange = async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    $('#lblStatus', sh.el).innerHTML = '<span class="spinner" style="border-top-color:var(--acc)"></span> Leyendo etiqueta con IA…';
    try {
      const dataUrl = await resizeImage(file, 1024, 0.85);
      const txt = await aiChat([
        { role: 'user', content: [
          { type: 'text', text: 'Lee esta tabla nutrimental (etiqueta de producto en México o EE.UU.) y extrae los valores POR PORCIÓN (o por 100 g si solo muestra 100 g). Responde SOLO JSON: {"nombre":"","porcion_g":100,"kcal":0,"p":0,"c":0,"f":0,"fi":0,"az":0,"na":0}' },
          { type: 'image_url', image_url: { url: dataUrl } }
        ] }
      ], { json: true });
      const d = parseJSON(txt) || {};
      if (d.nombre) $('#lbName', sh.el).value = d.nombre;
      if (d.porcion_g) $('#lbG', sh.el).value = r0(num(d.porcion_g, 100));
      $('#lbK', sh.el).value = r0(num(d.kcal));
      $('#lbP', sh.el).value = r1(num(d.p));
      $('#lbC', sh.el).value = r1(num(d.c));
      $('#lbF', sh.el).value = r1(num(d.f));
      $('#lbAz', sh.el).value = r1(num(d.az));
      $('#lbNa', sh.el).value = r0(num(d.na));
      $('#lblStatus', sh.el).innerHTML = '<span style="color:var(--acc)">✅ Etiqueta leída. Revisa los números antes de guardar.</span>';
    } catch (e) {
      $('#lblStatus', sh.el).innerHTML = '<span style="color:var(--orange)">' + esc(aiErrorMsg(e)) + ' Puedes llenarlo manualmente abajo.</span>';
    }
  };

  const doSave = (alsoLog) => {
    const name = $('#lbName', sh.el).value.trim();
    if (!name) { toast('Escribe el nombre del producto'); return; }
    const g = Math.max(1, num($('#lbG', sh.el).value, 100));
    const scale100 = 100 / g;
    const code = $('#lbCode', sh.el).value.trim().replace(/\D/g, '');
    const prod = {
      n: name, c: 'Mis productos', u: '1 porción (' + g + ' g)', g,
      k: r0(num($('#lbK', sh.el).value) * scale100),
      p: r1(num($('#lbP', sh.el).value) * scale100),
      cb: r1(num($('#lbC', sh.el).value) * scale100),
      f: r1(num($('#lbF', sh.el).value) * scale100),
      fi: 0,
      az: r1(num($('#lbAz', sh.el).value) * scale100),
      na: r0(num($('#lbNa', sh.el).value) * scale100),
      barcode: code || undefined,
    };
    S.customFoods.unshift(prod);
    if (alsoLog) {
      addFoodEntry((typeof DAY !== 'undefined' ? DAY : dkey()), entryFromFood(prod, g, defaultMeal(), '1 porción (' + g + ' g)'));
      if (typeof window.fitiaAddXP === 'function') window.fitiaAddXP('food', { count: 1 });
    }
    save(); render();
    toast(alsoLog ? 'Producto guardado y registrado' : 'Producto guardado en Mis alimentos');
    sh.close();
  };
  $('#lbSave', sh.el).onclick = () => doSave(false);
  $('#lbSaveLog', sh.el).onclick = () => doSave(true);
}

/* ===================== #16 RECETAS FIT MEXICANAS ===================== */
function openFitRecipes() {
  if (window.FitIARecipes) return window.FitIARecipes.open();
  ffEnsure();
  const list = typeof FIT_RECIPES !== 'undefined' ? FIT_RECIPES : [];
  let cat = 'Todas', q = '';
  const sh = openSheet('🥑 Recetas fit mexicanas (' + list.length + ')', '<div id="recBody"></div>');
  const body = $('#recBody', sh.el);

  const openDetail = (r) => {
    let mult = 1;
    const dsh = openSheet('🍳 ' + r.name, '<div id="rdBody"></div>');
    const drawD = () => {
      $('#rdBody', dsh.el).innerHTML =
        '<div class="between" style="margin-bottom:8px"><span class="tag">' + esc(r.cat) + ' · ' + r.min + ' min</span><span class="small muted">' + r0(r.g * mult) + ' g aprox.</span></div>' +
        '<div class="card tight" style="margin-bottom:10px">' +
          '<div class="grid4" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center">' +
            '<div class="stat"><b>' + r0(r.k * mult) + '</b><span>kcal</span></div>' +
            '<div class="stat"><b style="color:var(--acc)">' + r1(r.p * mult) + 'g</b><span>Prot</span></div>' +
            '<div class="stat"><b style="color:var(--blue)">' + r1(r.c * mult) + 'g</b><span>Carbs</span></div>' +
            '<div class="stat"><b style="color:var(--orange)">' + r1(r.f * mult) + 'g</b><span>Grasa</span></div>' +
          '</div>' +
          '<div class="small muted" style="text-align:center;margin-top:6px">Fibra ' + r1(r.fi * mult) + ' g · Azúcar ' + r1(r.az * mult) + ' g · Sodio ' + r0(r.na * mult) + ' mg</div>' +
        '</div>' +
        '<label class="f">Porción</label>' +
        '<div class="chips" style="margin-bottom:10px">' + [0.5, 1, 1.5, 2].map(m => '<button class="chip ' + (mult === m ? 'on' : '') + '" data-rm="' + m + '">' + m + '×</button>').join('') + '</div>' +
        '<label class="f">Comida</label>' +
        '<select class="inp" id="rdMeal" style="margin-bottom:10px">' + MEALS.map(([k, l, e]) => '<option value="' + k + '"' + (k === defaultMeal() ? ' selected' : '') + '>' + e + ' ' + l + '</option>').join('') + '</select>' +
        '<div class="section-title"><h2>Ingredientes (base FitIA)</h2></div>' +
        '<div class="list" style="margin-bottom:10px">' + r.ings.map(ig => '<div class="item"><div class="grow"><b>' + esc(ig.n) + '</b></div><div class="small muted">' + r0(ig.g * mult) + ' g</div></div>').join('') + '</div>' +
        '<div class="card tight" style="margin-bottom:12px"><b>Preparación</b><p class="small" style="margin:6px 0 0;line-height:1.5">' + esc(r.steps) + '</p></div>' +
        '<div class="row" style="gap:8px"><button class="btn primary block" id="rdLog">✅ Registrar porción</button><button class="btn" id="rdShop">🛒 Al súper</button></div>';
      $$('[data-rm]', dsh.el).forEach(b => b.onclick = () => { mult = num(b.dataset.rm, 1); drawD(); });
      $('#rdLog', dsh.el).onclick = () => {
        const m = $('#rdMeal', dsh.el).value;
        addFoodEntry((typeof DAY !== 'undefined' ? DAY : dkey()), {
          id: uid(), name: r.name, meal: m, portion: mult + ' porción (' + r0(r.g * mult) + ' g)', grams: r0(r.g * mult),
          kcal: r0(r.k * mult), p: r1(r.p * mult), c: r1(r.c * mult), f: r1(r.f * mult),
          fi: r1(r.fi * mult), az: r1(r.az * mult), na: r0(r.na * mult)
        });
        if (typeof window.fitiaAddXP === 'function') window.fitiaAddXP('food', { count: 1 });
        toast('Receta registrada'); dsh.close();
      };
      $('#rdShop', dsh.el).onclick = () => {
        addIngredientsToShopping(r.ings.map(ig => ig.n));
        toast('Ingredientes agregados a tu lista del súper 🛒');
      };
    };
    drawD();
  };

  const draw = () => {
    const filtered = list.filter(r => {
      if (cat === 'Alta proteína' && r.p < 28) return false;
      if (cat !== 'Todas' && cat !== 'Alta proteína' && r.cat !== cat) return false;
      if (q && !norm(r.name + ' ' + r.ings.map(i => i.n).join(' ')).includes(norm(q))) return false;
      return true;
    });
    body.innerHTML =
      '<input class="inp" id="recQ" placeholder="Buscar receta o ingrediente (pollo, atún, avena…)" value="' + esc(q) + '" style="margin-bottom:8px">' +
      '<div class="chips" style="margin-bottom:10px">' + ['Todas', 'Desayuno', 'Comida', 'Cena', 'Snacks', 'Alta proteína'].map(c => '<button class="chip ' + (cat === c ? 'on' : '') + '" data-rcat="' + c + '">' + c + '</button>').join('') + '</div>' +
      '<div class="small muted" style="margin-bottom:8px">Macros calculados directamente con los ingredientes de la base de FitIA.</div>' +
      (!filtered.length ? '<div class="empty">No hay recetas con ese filtro.</div>' :
        '<div class="list">' + filtered.map(r =>
          '<button class="item" data-rid="' + r.id + '" style="text-align:left;width:100%"><div class="grow"><b>' + esc(r.name) + '</b><span>' + esc(r.cat) + ' · ' + r.min + ' min · P ' + r.p + 'g · C ' + r.c + 'g · G ' + r.f + 'g</span></div><div class="kcal">' + r.k + '<small>kcal</small></div></button>'
        ).join('') + '</div>');
    $('#recQ', sh.el).oninput = (e) => { q = e.target.value; draw(); };
    $$('[data-rcat]', sh.el).forEach(b => b.onclick = () => { cat = b.dataset.rcat; draw(); });
    $$('[data-rid]', sh.el).forEach(b => b.onclick = () => {
      const r = list.find(x => x.id === b.dataset.rid);
      if (r) openDetail(r);
    });
  };
  draw();
}

/* ===================== #18 AGUA POR CALOR (OPEN-METEO) + EJERCICIO ===================== */
const MX_CITIES = [
  { id: 'acapulco', name: 'Acapulco', lat: 16.8531, lng: -99.8237 },
  { id: 'cdmx', name: 'Ciudad de México', lat: 19.4326, lng: -99.1332 },
  { id: 'gdl', name: 'Guadalajara', lat: 20.6597, lng: -103.3496 },
  { id: 'mty', name: 'Monterrey', lat: 25.6866, lng: -100.3161 },
  { id: 'cancun', name: 'Cancún', lat: 21.1619, lng: -86.8515 },
  { id: 'merida', name: 'Mérida', lat: 20.9674, lng: -89.5926 },
  { id: 'puebla', name: 'Puebla', lat: 19.0414, lng: -98.2063 },
  { id: 'tijuana', name: 'Tijuana', lat: 32.5149, lng: -117.0382 },
  { id: 'vancouver', name: 'Vancouver', lat: 49.2827, lng: -123.1207 },
];

function computeSmartWaterMl(tempC) {
  const kg = num(S.profile.weight, 63);
  const base = Math.round(kg * 35); // ~2205 ml para 63 kg
  const heat = tempC == null ? 0 : tempC >= 32 ? 550 : tempC >= 27 ? 300 : tempC >= 23 ? 150 : 0;
  const exMin = S.workouts.filter(w => w.d === dkey()).reduce((a, w) => a + num(w.minutes), 0);
  const exBonus = Math.min(1200, Math.round(exMin * 10));
  const total = Math.round((base + heat + exBonus) / 50) * 50;
  return { base, heat, exMin, exBonus, total: clamp(total, 1500, 4500) };
}

function openSmartWater() {
  ffEnsure();
  const sh = openSheet('🌡️ Agua recomendada por clima y entreno', '<div id="swBody"></div>');
  const body = $('#swBody', sh.el);

  const fetchWeather = async (lat, lng, label) => {
    $('#swStatus', sh.el).textContent = 'Consultando clima actual (Open-Meteo)…';
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lng + '&current=temperature_2m,relative_humidity_2m');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const tempC = j.current && typeof j.current.temperature_2m === 'number' ? r1(j.current.temperature_2m) : null;
      const hum = j.current && typeof j.current.relative_humidity_2m === 'number' ? r0(j.current.relative_humidity_2m) : null;
      S.smartWater = { city: label, tempC, hum, updated: Date.now() };
      save(); draw();
    } catch (e) {
      $('#swStatus', sh.el).textContent = 'Sin conexión al clima. Usando tu peso y ejercicio de hoy.';
    }
  };

  const draw = () => {
    const sw = S.smartWater;
    const calcW = computeSmartWaterMl(sw.tempC);
    body.innerHTML =
      '<div class="card" style="text-align:center;margin-bottom:10px">' +
        '<div class="small muted">Meta sugerida para hoy</div>' +
        '<div style="font-size:42px;font-weight:900;color:var(--blue);margin:4px 0">' + calcW.total + ' ml</div>' +
        '<div class="small muted">' + (sw.tempC != null ? '🌡️ ' + sw.tempC + '°C en ' + esc(sw.city || 'tu zona') + (sw.hum != null ? ' (' + sw.hum + '% hum.)' : '') : 'Sin dato de temperatura aún') + '</div>' +
        '<hr class="sep">' +
        '<div class="grid3"><div class="stat"><b>' + calcW.base + '</b><span>Base peso</span></div><div class="stat"><b>+' + calcW.heat + '</b><span>Calor</span></div><div class="stat"><b>+' + calcW.exBonus + '</b><span>Entreno (' + calcW.exMin + 'm)</span></div></div>' +
        '<button class="btn primary block" id="swApply" style="margin-top:12px">💧 Usar ' + calcW.total + ' ml como meta</button>' +
      '</div>' +
      '<div class="card tight">' +
        '<label class="f">Ubicación para el clima</label>' +
        '<div class="row" style="gap:6px;margin-bottom:8px">' +
          '<select class="inp" id="swCity">' + MX_CITIES.map(c => '<option value="' + c.id + '"' + (sw.city === c.name ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select>' +
          '<button class="btn sm" id="swCityGo">Actualizar</button>' +
        '</div>' +
        '<button class="btn sm block ghost" id="swGeo">📍 Usar mi ubicación GPS</button>' +
        '<div id="swStatus" class="small muted" style="margin-top:6px"></div>' +
      '</div>';

    $('#swApply', sh.el).onclick = () => { S.waterGoal = calcW.total; save(); render(); toast('Meta de agua actualizada a ' + calcW.total + ' ml'); sh.close(); };
    $('#swCityGo', sh.el).onclick = () => {
      const c = MX_CITIES.find(x => x.id === $('#swCity', sh.el).value) || MX_CITIES[0];
      fetchWeather(c.lat, c.lng, c.name);
    };
    $('#swGeo', sh.el).onclick = () => {
      if (!navigator.geolocation) { toast('Sin GPS disponible'); return; }
      navigator.geolocation.getCurrentPosition(
        p => fetchWeather(p.coords.latitude, p.coords.longitude, 'Mi ubicación'),
        () => { $('#swStatus', sh.el).textContent = 'Permiso de ubicación denegado; elige una ciudad arriba.'; },
        { timeout: 8000 }
      );
    };
  };
  draw();
}

/* ===================== #21 LISTA DE SÚPER INTELIGENTE ===================== */
const AISLE_RULES = [
  ['Frutas y verduras', /aguacate|jitomate|tomate|cebolla|espinaca|nopal|calabac|brocoli|pepino|lechuga|platano|manzana|fresa|mango|papaya|limon|chile|camote|papa|zanahoria|cilantro|fruta|verdura|pimiento/],
  ['Proteínas y carnes', /pollo|pechuga|atun|res|bistec|pavo|salmon|camaron|pescado|carne|jamon|lomo/],
  ['Lácteos y huevo', /huevo|clara|leche|yogur|queso|panela|cottage|requeson/],
  ['Granos, panes y tortillas', /tortilla|arroz|frijol|avena|pan |tostada|lenteja|garbanzo|pasta|quinoa|chia/],
  ['Despensa y aceites', /aceite|crema de cacahuate|cacahuate|almendra|nuez|canela|sal|ajo|salsa|miel|cafe/],
];
function guessAisle(name) {
  const n = norm(name);
  for (const [aisle, re] of AISLE_RULES) if (re.test(n)) return aisle;
  return 'Otros';
}
function addIngredientsToShopping(names) {
  ffEnsure();
  const existing = new Set(S.shopping.map(x => norm(x.name)));
  names.forEach(nm => {
    const clean = String(nm || '').trim();
    if (!clean || existing.has(norm(clean))) return;
    existing.add(norm(clean));
    S.shopping.push({ id: uid(), name: clean, aisle: guessAisle(clean), done: false });
  });
  save();
}

function openShoppingList() {
  ffEnsure();
  const sh = openSheet('🛒 Lista de súper inteligente', '<div id="shopBody"></div>');
  const body = $('#shopBody', sh.el);

  const buildAuto = () => {
    const names = [];
    // 1) Del menú IA si existe
    if (S.mealPlan && Array.isArray(S.mealPlan.lista_super)) names.push(...S.mealPlan.lista_super);
    // 2) Alimentos frecuentes de los últimos 14 días
    const freq = new Map();
    Object.values(S.foods || {}).forEach(arr => (arr || []).forEach(it => {
      const k = it.name; if (k) freq.set(k, (freq.get(k) || 0) + 1);
    }));
    [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([k]) => names.push(k));
    // 3) Si aún está vacía, sugerir básicos de las recetas fit
    if (!names.length && typeof FIT_RECIPES !== 'undefined') {
      FIT_RECIPES.slice(0, 4).forEach(r => r.ings.forEach(i => names.push(i.n)));
    }
    addIngredientsToShopping(names);
    toast('Lista armada desde tus comidas y plan');
    draw();
  };

  const draw = () => {
    const groups = new Map();
    S.shopping.forEach(it => {
      const a = it.aisle || guessAisle(it.name);
      if (!groups.has(a)) groups.set(a, []);
      groups.get(a).push(it);
    });
    const doneCnt = S.shopping.filter(x => x.done).length;
    body.innerHTML =
      '<div class="row" style="gap:6px;margin-bottom:10px">' +
        '<input class="inp" id="shopNew" placeholder="Agregar artículo (ej: Pechuga de pollo)">' +
        '<button class="btn primary" id="shopAdd">＋</button>' +
      '</div>' +
      '<div class="row" style="gap:6px;margin-bottom:12px;flex-wrap:wrap">' +
        '<button class="btn sm" id="shopAuto">✨ Armar desde mis comidas y menú</button>' +
        (S.shopping.length ? '<button class="btn sm" id="shopShare">📤 Compartir</button>' : '') +
        (doneCnt ? '<button class="btn sm ghost" id="shopClearDone">Limpiar tachados (' + doneCnt + ')</button>' : '') +
      '</div>' +
      (!S.shopping.length ? '<div class="empty">Tu lista está vacía. Usa "Armar desde mis comidas y menú" o agrega artículos arriba.</div>' :
        [...groups.entries()].map(([aisle, items]) =>
          '<div class="section-title"><h2>' + esc(aisle) + '</h2></div>' +
          '<div class="list" style="margin-bottom:10px">' + items.map(it =>
            '<div class="item" style="cursor:pointer" data-stog="' + it.id + '">' +
              '<div class="ico">' + (it.done ? '✅' : '⬜') + '</div>' +
              '<div class="grow"><b style="' + (it.done ? 'text-decoration:line-through;opacity:.55' : '') + '">' + esc(it.name) + (it.grams ? ' · ' + r0(it.grams) + ' g' : '') + '</b></div>' +
              '<button class="btn sm ghost" data-sdel="' + it.id + '" style="color:var(--red)">✕</button>' +
            '</div>'
          ).join('') + '</div>'
        ).join(''));

    const addOne = () => {
      const v = $('#shopNew', sh.el).value.trim();
      if (!v) return;
      addIngredientsToShopping([v]);
      draw();
    };
    $('#shopAdd', sh.el).onclick = addOne;
    $('#shopNew', sh.el).onkeydown = (e) => { if (e.key === 'Enter') addOne(); };
    $('#shopAuto', sh.el).onclick = buildAuto;
    if ($('#shopClearDone', sh.el)) $('#shopClearDone', sh.el).onclick = () => { S.shopping = S.shopping.filter(x => !x.done); save(); draw(); };
    if ($('#shopShare', sh.el)) $('#shopShare', sh.el).onclick = async () => {
      const txt = '🛒 Lista de súper FitIA\n' + [...groups.entries()].map(([a, items]) => '\n' + a + ':\n' + items.map(i => (i.done ? '✓ ' : '• ') + i.name).join('\n')).join('\n');
      try {
        if (navigator.share) await navigator.share({ title: 'Lista de súper FitIA', text: txt });
        else if (navigator.clipboard) { await navigator.clipboard.writeText(txt); toast('Lista copiada al portapapeles'); }
      } catch (e) {}
    };
    $$('[data-stog]', sh.el).forEach(row => row.onclick = (e) => {
      if (e.target.closest('[data-sdel]')) return;
      const it = S.shopping.find(x => x.id === row.dataset.stog);
      if (it) { it.done = !it.done; save(); draw(); }
    });
    $$('[data-sdel]', sh.el).forEach(b => b.onclick = (e) => {
      e.stopPropagation();
      S.shopping = S.shopping.filter(x => x.id !== b.dataset.sdel);
      save(); draw();
    });
  };
  draw();
}

/* ===================== EVENTOS GLOBALES features-food.js ===================== */
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'food-describe-offline') { closeAllSheets(); openDescribeFoodOffline(el.dataset.meal || defaultMeal()); }
  else if (act === 'food-menu-photo') { closeAllSheets(); openMenuPhotoAI(el.dataset.meal || defaultMeal()); }
  else if (act === 'food-label-photo') { closeAllSheets(); openLabelScanner(el.dataset.code || ''); }
  else if (act === 'open-recipes') { closeAllSheets(); openFitRecipes(); }
  else if (act === 'open-smart-water') { closeAllSheets(); openSmartWater(); }
  else if (act === 'open-shopping') { closeAllSheets(); openShoppingList(); }
});

window.openDescribeFoodOffline = openDescribeFoodOffline;
window.openMenuPhotoAI = openMenuPhotoAI;
window.openLabelScanner = openLabelScanner;
window.openFitRecipes = openFitRecipes;
window.openSmartWater = openSmartWater;
window.openShoppingList = openShoppingList;
window.parseFoodPhraseOffline = parseFoodPhraseOffline;
window.computeSmartWaterMl = computeSmartWaterMl;
