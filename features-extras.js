'use strict';
/* ===================== FitIA v1.9.0 · 9 Extras aprobados =====================
   1) Favoritos por momento del día  2) Planificador semanal de comidas
   3) Meta de pasos                  4) Sugerencias de día de descanso
   5) Notas y búsqueda de entrenos   6) Exportar reporte a PDF
   7) 12 insignias nuevas            8) Accesibilidad: texto grande
   9) Idioma Español / English
   ============================================================================= */

function feEnsure() {
  if (!S.mealPlanner || typeof S.mealPlanner !== 'object') S.mealPlanner = {};
  if (!num(S.stepGoal)) S.stepGoal = 8000;
  if (!S.settings.lang) S.settings.lang = 'es';
  if (typeof S.settings.largeText !== 'boolean') S.settings.largeText = false;
}

/* ---------- 8) Accesibilidad: Texto grande ---------- */
function applyAccessibility() {
  feEnsure();
  document.documentElement.dataset.largeText = S.settings.largeText ? '1' : '0';
}

/* ---------- 9) Español / English ---------- */
const EN_MAP = {
  'Hoy': 'Today', 'Comida': 'Food', 'Rutinas': 'Workouts', 'IA': 'AI', 'Progreso': 'Progress',
  'Buenos días': 'Good morning', 'Buenas tardes': 'Good afternoon', 'Buenas noches': 'Good evening',
  'Agua': 'Water', 'Sueño': 'Sleep', 'Pasos': 'Steps', 'Entrenamiento de hoy': "Today's workout",
  'Ver rutinas': 'See routines', 'Registrar': 'Log', 'Ajustes': 'Settings', 'Herramientas': 'Tools',
  'Desayuno': 'Breakfast', 'Cena': 'Dinner', 'Snacks': 'Snacks', 'Guardar': 'Save',
  'Mis rutinas': 'My routines', 'Programas': 'Programs', 'Ejercicios': 'Exercises', 'Historial': 'History',
  'Peso': 'Weight', 'Medidas': 'Measures', 'Fotos': 'Photos', 'Logros': 'Badges', 'Calendario': 'Calendar',
  'Sin conexión': 'Offline', 'racha': 'streak', 'Meta': 'Goal',
};
function applyLanguage() {
  feEnsure();
  const isEn = S.settings.lang === 'en';
  document.documentElement.lang = isEn ? 'en' : 'es-MX';
  const tabLabels = isEn ? { hoy: 'Today', comida: 'Food', rutinas: 'Workouts', ia: 'AI', progreso: 'Progress' }
                         : { hoy: 'Hoy', comida: 'Comida', rutinas: 'Rutinas', ia: 'IA', progreso: 'Progreso' };
  $$('#tabbar button[data-tab]').forEach(b => {
    const sp = b.querySelectorAll('span')[1];
    if (sp && tabLabels[b.dataset.tab]) sp.textContent = tabLabels[b.dataset.tab];
  });
  if (!isEn) return;
  const view = $('#view');
  if (!view) return;
  const walk = document.createTreeWalker(view, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walk.nextNode())) {
    const t = n.nodeValue.trim();
    if (t && EN_MAP[t]) n.nodeValue = n.nodeValue.replace(t, EN_MAP[t]);
    else if (t.startsWith('Buenos días')) n.nodeValue = n.nodeValue.replace('Buenos días', 'Good morning');
    else if (t.startsWith('Buenas tardes')) n.nodeValue = n.nodeValue.replace('Buenas tardes', 'Good afternoon');
    else if (t.startsWith('Buenas noches')) n.nodeValue = n.nodeValue.replace('Buenas noches', 'Good evening');
  }
}

/* ---------- 1) Favoritos por momento del día ---------- */
function openTimeFavorites(meal = defaultMeal()) {
  let sel = meal;
  const sh = openSheet('⭐ Favoritos por horario', '<div id="tfBody"></div>');
  const body = $('#tfBody', sh.el);

  const draw = () => {
    const counts = new Map();
    Object.values(S.foods || {}).forEach(arr => (arr || []).forEach(it => {
      if (it.meal !== sel || !it.name) return;
      const cur = counts.get(it.name) || { item: it, n: 0 };
      cur.n++; counts.set(it.name, cur);
    }));
    const list = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 15);
    const favs = (S.favorites || []).map(nm => foodByName(nm)).filter(Boolean);

    body.innerHTML =
      '<div class="seg" style="margin-bottom:12px">' + MEALS.map(([k, l, e]) => '<button data-tfm="' + k + '" class="' + (sel === k ? 'on' : '') + '">' + e + ' ' + l + '</button>').join('') + '</div>' +
      '<div class="section-title"><h2>Más repetidos en ' + mealName(sel) + '</h2></div>' +
      (!list.length ? '<div class="empty">Todavía no hay historial en ' + mealName(sel) + '. Conforme registres, aparecerán aquí para agregarlos en 1 toque.</div>' :
        '<div class="list" style="margin-bottom:12px">' + list.map((x, i) =>
          '<div class="item"><div class="grow"><b>' + esc(x.item.name) + '</b><span>' + x.n + '× · ' + r0(x.item.kcal) + ' kcal · P ' + r1(x.item.p) + 'g</span></div><button class="btn sm primary" data-tfadd="' + i + '">＋</button></div>'
        ).join('') + '</div>') +
      (favs.length ? '<div class="section-title"><h2>Tus favoritos marcados</h2></div><div class="list">' + favs.slice(0, 10).map((f, i) =>
        '<div class="item"><div class="grow"><b>' + esc(f.n) + '</b><span>' + esc(f.u) + ' · ' + r0(f.k * f.g / 100) + ' kcal</span></div><button class="btn sm" data-tffav="' + i + '">＋</button></div>'
      ).join('') + '</div>' : '');

    $$('[data-tfm]', sh.el).forEach(b => b.onclick = () => { sel = b.dataset.tfm; draw(); });
    $$('[data-tfadd]', sh.el).forEach(b => b.onclick = () => {
      const src = list[+b.dataset.tfadd].item;
      addFoodEntry(typeof DAY !== 'undefined' ? DAY : dkey(), { ...src, id: uid(), meal: sel });
      if (typeof window.fitiaAddXP === 'function') window.fitiaAddXP('food', { count: 1 });
      toast('Agregado a ' + mealName(sel));
    });
    $$('[data-tffav]', sh.el).forEach(b => b.onclick = () => {
      const f = favs[+b.dataset.tffav];
      addFoodEntry(typeof DAY !== 'undefined' ? DAY : dkey(), entryFromFood(f, f.g || 100, sel, f.u));
      if (typeof window.fitiaAddXP === 'function') window.fitiaAddXP('food', { count: 1 });
      toast('Favorito agregado a ' + mealName(sel));
    });
  };
  draw();
}

/* ---------- 2) Planificador semanal de comidas (Meal Prep) ---------- */
const MP_DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
function openMealPlanner(manual) {
  if (window.FitIAMenu && manual !== true) { FitIAMenu.open('semana'); return; }
  feEnsure();
  let selDay = MP_DAYS[(new Date().getDay() + 6) % 7];
  const baseRecs = typeof FIT_RECIPES !== 'undefined' ? FIT_RECIPES : [];
  const recs = window.FitIARecipes ? baseRecs.concat(FitIARecipes.plannerRecipes().filter(r => !baseRecs.some(b => b.id === r.id))) : baseRecs;
  const pm = k => window.FitIARecipes ? FitIARecipes.servings(selDay, k) : 1;
  const sh = openSheet('🗓️ Planificador semanal de comidas', '<div id="mpBody"></div>');
  const body = $('#mpBody', sh.el);

  const autoFillWeek = () => {
    const byCat = (c) => baseRecs.filter(r => r.cat === c);
    const des = byCat('Desayuno'), com = byCat('Comida'), cen = byCat('Cena'), snk = byCat('Snacks');
    if (window.FitIARecipes) FitIARecipes.clearServings();
    MP_DAYS.forEach((day, i) => {
      S.mealPlanner[day] = {
        desayuno: des[i % des.length]?.id || '',
        comida: com[i % com.length]?.id || '',
        cena: cen[i % cen.length]?.id || '',
        snacks: snk[i % snk.length]?.id || '',
      };
    });
    save(); toast('Semana armada con recetas fit mexicanas 🥑'); draw();
  };

  const draw = () => {
    const plan = S.mealPlanner[selDay] || {};
    const slotRec = (k) => recs.find(r => r.id === plan[k]);
    const dayTotalsK = MEALS.reduce((a, [k]) => a + (slotRec(k)?.k || 0) * pm(k), 0);
    const dayTotalsP = MEALS.reduce((a, [k]) => a + (slotRec(k)?.p || 0) * pm(k), 0);

    body.innerHTML =
      '<div class="chips" style="margin-bottom:10px">' + MP_DAYS.map(d => '<button class="chip ' + (d === selDay ? 'on' : '') + '" data-mpd="' + d + '">' + d.slice(0, 3) + '</button>').join('') + '</div>' +
      '<div class="row" style="gap:6px;margin-bottom:10px;flex-wrap:wrap">' +
        '<button class="btn sm primary" id="mpAuto">✨ Auto-llenar semana</button>' +
        '<button class="btn sm" id="mpToShop">🛒 Mandar semana al súper</button>' +
      '</div>' +
      '<div class="card tight" style="margin-bottom:10px"><div class="between"><b>' + selDay + '</b><span class="small muted">' + r0(dayTotalsK) + ' kcal · P ' + r1(dayTotalsP) + ' g</span></div></div>' +
      MEALS.map(([k, l, e]) => {
        const chosen = slotRec(k);
        return '<div class="card tight" style="margin-bottom:8px">' +
          '<div class="between"><b>' + e + ' ' + l + '</b>' + (chosen ? '<button class="btn sm ghost" data-mplog="' + k + '">＋ Registrar hoy</button>' : '') + '</div>' +
          '<select class="inp" data-mpsel="' + k + '" style="margin-top:6px"><option value="">— Elegir receta —</option>' +
            recs.map(r => '<option value="' + r.id + '"' + (plan[k] === r.id ? ' selected' : '') + '>' + esc(r.name) + ' (' + r.k + ' kcal · P ' + r.p + 'g)</option>').join('') +
          '</select>' +
            (chosen && window.FitIARecipes ? '<div class="small muted" style="margin-top:6px">' + r1(pm(k)) + ' porción(es)</div>' : '') +
        '</div>';
      }).join('');

    $$('[data-mpd]', sh.el).forEach(b => b.onclick = () => { selDay = b.dataset.mpd; draw(); });
    $('#mpAuto', sh.el).onclick = autoFillWeek;
    $('#mpToShop', sh.el).onclick = () => {
      const ings = [];
      MP_DAYS.forEach(d => {
        const p = S.mealPlanner[d] || {};
        MEALS.forEach(([k]) => { const r = recs.find(x => x.id === p[k]); if (r) r.ings.forEach(ig => { if (ig.n !== 'Agua natural') ings.push(ig.label || ig.n); }); });
      });
      if (!ings.length) { toast('Primero elige o auto-llena algunas comidas'); return; }
      if (typeof addIngredientsToShopping === 'function') addIngredientsToShopping(ings);
      toast('Ingredientes de la semana agregados al súper 🛒');
    };
    $$('[data-mpsel]', sh.el).forEach(sel => sel.onchange = () => {
      if (!S.mealPlanner[selDay]) S.mealPlanner[selDay] = {};
      S.mealPlanner[selDay][sel.dataset.mpsel] = sel.value;
      if (window.FitIARecipes) FitIARecipes.clearServings(selDay, sel.dataset.mpsel);
      save(); draw();
    });
    $$('[data-mplog]', sh.el).forEach(b => b.onclick = () => {
      const k = b.dataset.mplog, r = slotRec(k);
      if (!r) return;
      const m = pm(k);
      addFoodEntry(dkey(), { id: uid(), name: r.name, meal: k, portion: r1(m) + ' porción(es) (' + r0(r.g * m) + ' g)', grams: r0(r.g * m), kcal: r0(r.k * m), p: r1(r.p * m), c: r1(r.c * m), f: r1(r.f * m), fi: r1(r.fi * m), az: r1(r.az * m), na: r0(r.na * m) });
      if (typeof window.fitiaAddXP === 'function') window.fitiaAddXP('food', { count: 1 });
      toast(r.name + ' registrada hoy ✅');
    });
  };
  draw();
}

/* ---------- 3) Meta de pasos ---------- */
function openStepGoal() {
  feEnsure();
  const d = dkey();
  const sh = openSheet('👟 Meta de pasos diarios', '<div id="sgBody"></div>');
  const body = $('#sgBody', sh.el);
  const draw = () => {
    const cur = num(S.steps[d], 0), goal = num(S.stepGoal, 8000);
    const pct = clamp(Math.round((cur / goal) * 100), 0, 100);
    const pts = weekDays().map(k => ({ l: DAYS_ES[parseD(k).getDay()].slice(0, 2), v: num(S.steps[k], 0) }));
    body.innerHTML =
      '<div class="card" style="text-align:center;margin-bottom:10px">' +
        '<div style="font-size:40px;font-weight:900;color:var(--acc)">' + cur.toLocaleString('es-MX') + '</div>' +
        '<div class="small muted">de ' + goal.toLocaleString('es-MX') + ' pasos (' + pct + '%)</div>' +
        '<div class="bar" style="margin:10px 0"><i style="width:' + pct + '%;background:var(--acc)"></i></div>' +
        '<div class="row" style="gap:6px;justify-content:center"><button class="btn sm" id="sgAdd1">+1,000</button><button class="btn sm" id="sgAdd2">+2,500</button><button class="btn sm ghost" id="sgSet">Escribir exacto</button></div>' +
      '</div>' +
      '<div class="card tight" style="margin-bottom:10px">' +
        '<label class="f">Tu meta diaria</label>' +
        '<div class="chips" style="margin-bottom:8px">' + [6000, 8000, 10000, 12000].map(g => '<button class="chip ' + (goal === g ? 'on' : '') + '" data-sgg="' + g + '">' + g.toLocaleString('es-MX') + '</button>').join('') + '</div>' +
        '<div class="row" style="gap:6px"><input class="inp" id="sgCustom" type="number" min="1000" max="30000" value="' + goal + '"><button class="btn sm primary" id="sgSave">Guardar</button></div>' +
      '</div>' +
      '<div class="card tight"><b>Últimos 7 días</b>' + barChart(pts, { color: 'var(--acc)', target: goal }) + '</div>' +
      '<button class="btn block" style="margin-top:10px" data-fi-steps>🍎 Sincronizar pasos con Apple Salud</button>';

    $('#sgAdd1', sh.el).onclick = () => { S.steps[d] = cur + 1000; save(); render(); draw(); };
    $('#sgAdd2', sh.el).onclick = () => { S.steps[d] = cur + 2500; save(); render(); draw(); };
    $('#sgSet', sh.el).onclick = () => {
      const v = prompt('Pasos de hoy:', String(cur));
      if (v != null && isFinite(num(v))) { S.steps[d] = Math.max(0, r0(num(v))); save(); render(); draw(); }
    };
    $$('[data-sgg]', sh.el).forEach(b => b.onclick = () => { S.stepGoal = +b.dataset.sgg; save(); render(); draw(); });
    $('#sgSave', sh.el).onclick = () => { S.stepGoal = clamp(r0(num($('#sgCustom', sh.el).value, 8000)), 1000, 30000); save(); render(); toast('Meta actualizada'); draw(); };
  };
  draw();
}

/* ---------- 4) Sugerencias de día de descanso ---------- */
function restDayRecommendation() {
  let consec = 0;
  for (let i = 0; i < 7; i++) {
    const dk = addDays(dkey(), -i);
    if (S.workouts.some(w => w.d === dk)) consec++;
    else if (i > 0) break;
  }
  const todayMood = S.mood && S.mood[dkey()];
  const lowEnergy = todayMood && (todayMood.energia <= 2 || todayMood.sueno <= 2);
  if (consec >= 4 || lowEnergy) {
    return {
      suggest: true,
      reason: consec >= 4 ? 'Llevas ' + consec + ' días seguidos entrenando.' : 'Tu diario de hoy marca energía o sueño bajos.',
      tips: ['Haz solo 5 min de movilidad suave', 'Una caminata tranquila de 15–20 min', 'Toma agua suficiente y duerme bien para crecer y recuperarte']
    };
  }
  return { suggest: false, consec };
}
function restDayBannerHtml() {
  const rec = restDayRecommendation();
  if (!rec.suggest) return '';
  return '<div class="card tight" style="border-color:var(--purple);margin-bottom:10px">' +
    '<div class="between"><div><b>🛌 Sugerencia: día de descanso activo</b><div class="small muted">' + esc(rec.reason) + ' Descansar también mejora tu rendimiento.</div></div><button class="btn sm ghost" data-act="open-mobility">🧘 5m</button></div>' +
  '</div>';
}

/* ---------- 5) Notas de entrenamiento y búsqueda en historial ---------- */
function openWorkoutSearch() {
  let q = '';
  const sh = openSheet('🔎 Historial y notas de entrenos', '<div id="wsBody"></div>');
  const body = $('#wsBody', sh.el);
  const draw = () => {
    const nq = norm(q);
    const list = (S.workouts || []).filter(w => {
      if (!nq) return true;
      const hay = norm(w.name + ' ' + (w.notes || '') + ' ' + (w.exercises || []).map(e => e.name).join(' '));
      return hay.includes(nq);
    });
    body.innerHTML =
      '<input class="inp" id="wsQ" placeholder="Buscar ejercicio, fecha, box, caminata o nota…" value="' + esc(q) + '" style="margin-bottom:10px">' +
      (!list.length ? '<div class="empty">No se encontraron entrenamientos.</div>' :
        list.slice(0, 30).map(w =>
          '<div class="card tight" style="margin-bottom:8px">' +
            '<div class="between"><div><b>' + esc(w.name) + '</b><div class="small muted">' + fmtDate(w.d) + ' · ' + w.minutes + ' min · ' + r0(w.kcal) + ' kcal</div></div><button class="btn sm ghost" data-wnote="' + w.id + '">📝 Nota</button></div>' +
            (w.notes ? '<div class="small" style="margin-top:6px;padding:6px 8px;background:var(--card2);border-radius:8px">' + esc(w.notes) + '</div>' : '') +
          '</div>'
        ).join(''));
    $('#wsQ', sh.el).oninput = (e) => { q = e.target.value; draw(); };
    $$('[data-wnote]', sh.el).forEach(b => b.onclick = () => {
      const w = S.workouts.find(x => x.id === b.dataset.wnote);
      if (!w) return;
      const nsh = openSheet('📝 Nota del entrenamiento',
        '<div class="small muted" style="margin-bottom:6px">' + esc(w.name) + ' · ' + fmtDate(w.d) + '</div>' +
        '<textarea class="inp" id="wnTxt" rows="4" placeholder="Ej: Me sentí con buena guardia en el costal, subir 2 kg la próxima semana…">' + esc(w.notes || '') + '</textarea>' +
        '<button class="btn primary block" id="wnSave" style="margin-top:10px">💾 Guardar nota</button>'
      );
      $('#wnSave', nsh.el).onclick = () => { w.notes = $('#wnTxt', nsh.el).value.trim(); save(); toast('Nota guardada'); nsh.close(); draw(); };
    });
  };
  draw();
}

/* ---------- 6) Exportar reporte a PDF ---------- */
function openPdfExport() {
  const s = weeklyStats();
  const c = calc();
  const p = S.profile;
  const html = '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Reporte FitIA · ' + dkey() + '</title>' +
    '<style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:720px;margin:24px auto;padding:0 16px;color:#111}h1{color:#2e5c00}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:13px}th{background:#f3f5ef}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:12px 0}.box{border:1px solid #ddd;border-radius:10px;padding:10px;text-align:center}.box b{font-size:20px;display:block}@media print{.noprint{display:none}}</style></head><body>' +
    '<div class="noprint" style="margin-bottom:14px"><button onclick="window.print()" style="padding:10px 16px;background:#111;color:#fff;border:0;border-radius:8px;cursor:pointer">🖨️ Guardar / Imprimir PDF</button></div>' +
    '<h1>FitIA · Reporte de progreso</h1>' +
    '<p><b>' + esc(p.name || 'Usuario') + '</b> · Fecha: ' + dkey() + ' · Peso: ' + (p.weight || '—') + ' kg · Estatura: ' + (p.height || '—') + ' cm · Meta diaria: ' + c.target + ' kcal</p>' +
    '<div class="grid"><div class="box"><b>' + s.workouts + '</b>Entrenos (7 días)</div><div class="box"><b>' + r0(s.avg) + ' kcal</b>Promedio comido</div><div class="box"><b>' + r0(s.avgP) + ' g</b>Proteína / día</div></div>' +
    '<h2>Últimos entrenamientos</h2><table><tr><th>Fecha</th><th>Entrenamiento</th><th>Duración</th><th>kcal</th><th>Notas</th></tr>' +
    (S.workouts || []).slice(0, 15).map(w => '<tr><td>' + esc(w.d) + '</td><td>' + esc(w.name) + '</td><td>' + w.minutes + ' min</td><td>' + r0(w.kcal) + '</td><td>' + esc(w.notes || '') + '</td></tr>').join('') +
    '</table>' +
    '<h2>Récords personales</h2><ul>' + ((S.prHistory || []).slice(0, 10).map(x => '<li>' + esc(x.d) + ' — ' + esc(x.text) + '</li>').join('') || '<li>Sin récords registrados aún</li>') + '</ul>' +
    '</body></html>';

  const sh = openSheet('📄 Exportar reporte PDF',
    '<p class="small muted">Genera un reporte limpio con tu semana, entrenamientos, promedios y récords personales. Puedes guardarlo como PDF desde el menú de impresión de tu cel o compu.</p>' +
    '<button class="btn primary block" id="pdfPrint" style="margin-bottom:8px">🖨️ Abrir vista imprimible / Guardar PDF</button>' +
    '<button class="btn block" id="pdfDown">⬇️ Descargar reporte (HTML listo para PDF)</button>'
  );
  $('#pdfPrint', sh.el).onclick = () => {
    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); setTimeout(() => w.print(), 300); }
    else toast('Permite ventanas emergentes o usa Descargar reporte');
  };
  $('#pdfDown', sh.el).onclick = () => {
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'fitia-reporte-' + dkey() + '.html');
    toast('Reporte descargado');
  };
}

/* ---------- 7) 12 insignias nuevas ---------- */
const EXTRA_BADGES = [
  { id: 'eb_gps', e: '📍', n: 'Explorador GPS', d: 'Guarda tu primera ruta con GPS', ok: () => (S.gpsRoutes || []).length >= 1 },
  { id: 'eb_boxp', e: '🥊', n: 'Boxeador técnico', d: 'Completa una sesión del Plan de Box', ok: () => Object.keys((S.boxPlan && S.boxPlan.done) || {}).length >= 1 },
  { id: 'eb_mob3', e: '🧘', n: 'Articulaciones felices', d: '3 días de movilidad de 5 min', ok: () => ((S.mobility && S.mobility.dates) || []).length >= 3 },
  { id: 'eb_rec', e: '🥑', n: 'Chef Fit', d: 'Usa el planificador o recetas fit', ok: () => Object.keys(S.mealPlanner || {}).length >= 1 || (S.shopping || []).length >= 3 },
  { id: 'eb_pr', e: '🏆', n: 'Rompe-Récords', d: 'Consigue tu primer récord personal', ok: () => (S.prHistory || []).length >= 1 },
  { id: 'eb_c30', e: '🎯', n: 'Retador 30 días', d: 'Avanza al menos 3 días en un reto', ok: () => Object.values(S.challenges30 || {}).some(a => (a || []).length >= 3) },
  { id: 'eb_lvl3', e: '⚡', n: 'Disciplinado', d: 'Alcanza el Nivel 3 de experiencia', ok: () => ((S.xp && S.xp.level) || 1) >= 3 },
  { id: 'eb_mood', e: '🧠', n: 'Mente clara', d: 'Registra 3 días en tu diario de ánimo', ok: () => Object.keys(S.mood || {}).length >= 3 },
  { id: 'eb_steps', e: '👟', n: 'Paso firme', d: 'Llega a tu meta diaria de pasos', ok: () => Object.values(S.steps || {}).some(v => num(v) >= num(S.stepGoal, 8000)) },
  { id: 'eb_fr', e: '🤝', n: 'En equipo', d: 'Crea o únete a un reto con amigos', ok: () => (S.friendChallenges || []).length >= 1 },
  { id: 'eb_punch', e: '💥', n: 'Manos rápidas', d: 'Registra 100+ golpes en una sesión', ok: () => (S.punchSessions || []).some(s => num(s.total) >= 100) },
  { id: 'eb_note', e: '📝', n: 'Entrenador propio', d: 'Agrega una nota a un entrenamiento', ok: () => (S.workouts || []).some(w => w.notes && w.notes.length > 0) },
];
function openExtraBadges() {
  const unlocked = EXTRA_BADGES.filter(b => b.ok()).length;
  openSheet('🏅 Insignias FitIA (' + unlocked + '/' + EXTRA_BADGES.length + ')',
    '<div class="grid2">' + EXTRA_BADGES.map(b => {
      const u = b.ok();
      return '<div class="card tight" style="text-align:center;' + (u ? 'border-color:var(--acc)' : 'opacity:.45') + '"><div style="font-size:30px">' + b.e + '</div><b>' + esc(b.n) + '</b><div class="small muted" style="margin-top:3px">' + esc(b.d) + '</div></div>';
    }).join('') + '</div>'
  );
}

/* ---------- Hooks de arranque y eventos ---------- */
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'open-time-favs') { closeAllSheets(); openTimeFavorites(el.dataset.meal || defaultMeal()); }
  else if (act === 'open-meal-planner') { closeAllSheets(); openMealPlanner(); }
  else if (act === 'open-step-goal') { closeAllSheets(); openStepGoal(); }
  else if (act === 'open-workout-search') { closeAllSheets(); openWorkoutSearch(); }
  else if (act === 'open-pdf') { closeAllSheets(); openPdfExport(); }
  else if (act === 'open-extra-badges') { closeAllSheets(); openExtraBadges(); }
});

applyAccessibility();
setTimeout(applyLanguage, 50);

window.applyAccessibility = applyAccessibility;
window.applyLanguage = applyLanguage;
window.restDayBannerHtml = restDayBannerHtml;
window.openTimeFavorites = openTimeFavorites;
window.openMealPlanner = openMealPlanner;
window.openStepGoal = openStepGoal;
window.openWorkoutSearch = openWorkoutSearch;
window.openPdfExport = openPdfExport;
window.openExtraBadges = openExtraBadges;
