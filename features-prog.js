'use strict';
/* ===================== FitIA v1.7.0 · Progreso, gamificación y bienestar =====================
   Incluye: Récords personales con festejo (#10), Retos de 30 días (#11),
   Niveles y XP (#12), Comparador de fotos antes/después (#15), Balance semanal (#19),
   Resumen semanal 1080x1920 para historias IG (#20), Modo vacaciones/pausa (#22),
   Diario de ánimo y energía (#23).
   ============================================================================================= */

function fpEnsure() {
  if (!S.xp || typeof S.xp !== 'object') S.xp = { total: 0, level: 1, log: [] };
  if (!S.prBest || typeof S.prBest !== 'object') S.prBest = { weights: {}, reps: {}, longestKm: 0, fastestPace: 0, maxRounds: 0 };
  if (!Array.isArray(S.prHistory)) S.prHistory = [];
  if (!S.challenges30 || typeof S.challenges30 !== 'object') S.challenges30 = {};
  if (!S.vacation || typeof S.vacation !== 'object') S.vacation = { on: false, from: null, to: null, pausedDates: [] };
  if (!Array.isArray(S.vacation.pausedDates)) S.vacation.pausedDates = [];
  if (!S.mood || typeof S.mood !== 'object') S.mood = {};
}

/* ===================== #12 NIVELES Y XP ===================== */
const XP_LEVELS = [
  { lvl: 1, min: 0, title: 'Novato Fit', badge: '🌱' },
  { lvl: 2, min: 100, title: 'Constante', badge: '⚡' },
  { lvl: 3, min: 250, title: 'Disciplinado', badge: '🔥' },
  { lvl: 4, min: 450, title: 'Atleta en marcha', badge: '🏃' },
  { lvl: 5, min: 700, title: 'Boxeador Fit', badge: '🥊' },
  { lvl: 6, min: 1050, title: 'Guerrero', badge: '🛡️' },
  { lvl: 7, min: 1500, title: 'Campeón', badge: '🏆' },
  { lvl: 8, min: 2100, title: 'Leyenda FitIA', badge: '👑' },
];
function xpInfo(total) {
  let cur = XP_LEVELS[0], next = XP_LEVELS[1];
  for (let i = 0; i < XP_LEVELS.length; i++) {
    if (total >= XP_LEVELS[i].min) { cur = XP_LEVELS[i]; next = XP_LEVELS[i + 1] || null; }
  }
  const pct = next ? clamp(Math.round(((total - cur.min) / (next.min - cur.min)) * 100), 0, 100) : 100;
  return { cur, next, pct, total };
}
function showCelebration(emoji, title, subtitle) {
  const m = document.createElement('div');
  m.className = 'celeb-overlay';
  const confetti = Array.from({ length: 18 }, (_, i) => '<i style="left:' + (5 + i * 5) + '%;animation-delay:' + ((i % 6) * 0.08) + 's;background:' + ['#C6FF3D', '#4DB8FF', '#FFB547', '#FF6B9D', '#3DE0D0'][i % 5] + '"></i>').join('');
  m.innerHTML = '<div class="celeb-confetti">' + confetti + '</div><div class="celeb-card"><div style="font-size:52px">' + emoji + '</div><h2 style="margin:8px 0 4px">' + esc(title) + '</h2><p class="small muted">' + esc(subtitle) + '</p><button class="btn primary block" style="margin-top:14px" id="celebOk">¡A seguirle!</button></div>';
  document.body.appendChild(m);
  beep(1040, 180); vibrate([100, 50, 150]);
  $('#celebOk', m).onclick = () => m.remove();
  m.onclick = (e) => { if (e.target === m) m.remove(); };
}
function fitiaAddXP(kind, meta) {
  fpEnsure();
  const table = { food: 10, water: 15, workout: 40, mobility: 20, challenge: 15, pr: 30, mood: 10 };
  const pts = table[kind] || 10;
  const before = xpInfo(S.xp.total).cur.lvl;
  S.xp.total += pts;
  const after = xpInfo(S.xp.total);
  S.xp.level = after.cur.lvl;
  S.xp.log.unshift({ d: dkey(), kind, pts });
  if (S.xp.log.length > 40) S.xp.log.length = 40;
  save();
  if (after.cur.lvl > before) {
    showCelebration(after.cur.badge, '¡Subiste a Nivel ' + after.cur.lvl + '!', 'Nuevo título: ' + after.cur.title + ' (' + S.xp.total + ' XP)');
  }
}
function xpSummaryCard() {
  fpEnsure();
  const x = xpInfo(S.xp.total);
  return '<div class="card tight" style="cursor:pointer" data-act="open-levels">' +
    '<div class="between"><div><b>' + x.cur.badge + ' Nivel ' + x.cur.lvl + ' · ' + esc(x.cur.title) + '</b><div class="small muted">' + x.total + ' XP' + (x.next ? ' · faltan ' + (x.next.min - x.total) + ' XP para Nivel ' + x.next.lvl : ' · ¡Nivel máximo!') + '</div></div><span class="tag">Ver XP</span></div>' +
    '<div class="bar" style="margin-top:8px"><i style="width:' + x.pct + '%;background:var(--acc)"></i></div>' +
  '</div>';
}
function openLevels() {
  fpEnsure();
  const x = xpInfo(S.xp.total);
  openSheet('🏆 Niveles y Experiencia',
    '<div class="card" style="text-align:center;margin-bottom:10px">' +
      '<div style="font-size:48px">' + x.cur.badge + '</div>' +
      '<h2>Nivel ' + x.cur.lvl + ' · ' + esc(x.cur.title) + '</h2>' +
      '<div class="small muted" style="margin-bottom:8px">' + x.total + ' XP acumulados</div>' +
      '<div class="bar"><i style="width:' + x.pct + '%;background:var(--acc)"></i></div>' +
    '</div>' +
    '<div class="card tight" style="margin-bottom:10px"><b>¿Cómo ganas XP?</b><div class="small muted" style="line-height:1.6;margin-top:4px">🏋️ Entrenamiento: +40 XP · 🏆 Récord personal: +30 XP<br>🧘 Movilidad 5 min: +20 XP · 🎯 Día de reto 30d: +15 XP<br>💧 Meta de agua: +15 XP · 🍽️ Comida / 📝 Diario: +10 XP</div></div>' +
    '<div class="section-title"><h2>Títulos</h2></div>' +
    '<div class="list">' + XP_LEVELS.map(l => '<div class="item" style="' + (x.total >= l.min ? '' : 'opacity:.45') + '"><div class="ico">' + l.badge + '</div><div class="grow"><b>Nivel ' + l.lvl + ' · ' + esc(l.title) + '</b><span>Desde ' + l.min + ' XP</span></div>' + (x.total >= l.min ? '<span style="color:var(--acc)">✓</span>' : '') + '</div>').join('') + '</div>'
  );
}

/* ===================== #10 RÉCORDS PERSONALES AUTOMÁTICOS ===================== */
function fitiaCheckPRs(w) {
  fpEnsure();
  if (!w) return [];
  const broken = [];
  const pb = S.prBest;
  // 1) Peso más alto y más reps por ejercicio
  (w.exercises || []).forEach(ex => {
    (ex.sets || []).forEach(st => {
      if (!st.done) return;
      const kg = num(st.kg), reps = num(st.reps), rds = num(st.rounds);
      if (kg > 0 && kg > (pb.weights[ex.name] || 0)) {
        pb.weights[ex.name] = kg;
        broken.push('🏋️ Peso máximo en ' + ex.name + ': ' + kg + ' kg');
      }
      if (reps > 0 && reps > (pb.reps[ex.name] || 0)) {
        pb.reps[ex.name] = reps;
        broken.push('🔁 Más reps en ' + ex.name + ': ' + reps);
      }
      if (rds > 0 && rds > (pb.maxRounds || 0)) {
        pb.maxRounds = rds;
        broken.push('🥊 Más rounds en una sesión: ' + rds + ' rounds');
      }
    });
  });
  // 2) Caminata / carrera más larga y ritmo más rápido
  if (num(w.distKm) > 0 && num(w.distKm) > (pb.longestKm || 0)) {
    pb.longestKm = r1(num(w.distKm) * 10) / 10;
    broken.push('📍 Ruta más larga: ' + num(w.distKm).toFixed(2) + ' km');
  }
  if (num(w.paceSec) > 60 && num(w.distKm) >= 0.3 && (!pb.fastestPace || num(w.paceSec) < pb.fastestPace)) {
    pb.fastestPace = num(w.paceSec);
    broken.push('⚡ Mejor ritmo: ' + Math.floor(w.paceSec / 60) + ':' + pad(w.paceSec % 60) + ' /km');
  }
  if (broken.length) {
    broken.forEach(b => S.prHistory.unshift({ d: w.d || dkey(), text: b }));
    if (S.prHistory.length > 40) S.prHistory.length = 40;
    save();
    fitiaAddXP('pr', { count: broken.length });
    showCelebration('🏆', '¡Nuevo récord personal!', broken[0]);
  }
  return broken;
}
function openPRs() {
  fpEnsure();
  const pb = S.prBest;
  const wEntries = Object.entries(pb.weights || {}).sort((a, b) => b[1] - a[1]);
  openSheet('🏆 Récords personales',
    '<div class="grid3" style="margin-bottom:12px">' +
      '<div class="card tight" style="text-align:center"><b>' + (pb.longestKm ? pb.longestKm + ' km' : '—') + '</b><div class="small muted">Ruta más larga</div></div>' +
      '<div class="card tight" style="text-align:center"><b>' + (pb.fastestPace ? Math.floor(pb.fastestPace / 60) + ':' + pad(pb.fastestPace % 60) : '—') + '</b><div class="small muted">Mejor ritmo</div></div>' +
      '<div class="card tight" style="text-align:center"><b>' + (pb.maxRounds || '—') + '</b><div class="small muted">Máx. rounds</div></div>' +
    '</div>' +
    (wEntries.length ? '<div class="section-title"><h2>Pesos máximos</h2></div><div class="list" style="margin-bottom:10px">' + wEntries.slice(0, 10).map(([n, kg]) => '<div class="item"><div class="grow"><b>' + esc(n) + '</b></div><div class="kcal">' + kg + '<small>kg</small></div></div>').join('') + '</div>' : '') +
    '<div class="section-title"><h2>Historial de récords</h2></div>' +
    (!S.prHistory.length ? '<div class="empty">Aún no registras récords. Cada vez que superes un peso, reps, distancia o rounds, ¡lo celebramos aquí!</div>' :
      '<div class="list">' + S.prHistory.slice(0, 15).map(h => '<div class="item"><div class="grow"><b>' + esc(h.text) + '</b><span>' + fmtDate(h.d) + '</span></div></div>').join('') + '</div>')
  );
}

/* ===================== #11 RETOS DE 30 DÍAS ===================== */
const CHAL30_LIST = [
  { id: 'pushups', name: '30 días de Lagartijas', emoji: '💪', unit: 'reps', target: d => d % 5 === 0 ? 'Descanso activo' : (8 + Math.floor(d * 1.1)) + ' lagartijas' },
  { id: 'squats', name: '30 días de Sentadillas', emoji: '🦵', unit: 'reps', target: d => d % 5 === 0 ? 'Descanso activo' : (15 + Math.floor(d * 1.6)) + ' sentadillas' },
  { id: 'walk', name: '30 días de Caminata', emoji: '🚶', unit: 'min', target: d => (15 + Math.floor(d * 1.0)) + ' min caminata' },
  { id: 'steps', name: '30 días de Pasos', emoji: '👟', unit: 'pasos', target: d => (5000 + Math.floor(d * 150)).toLocaleString('es-MX') + ' pasos' },
  { id: 'abs', name: '30 días de Abdominales / Core', emoji: '🔥', unit: 'reps', target: d => d % 5 === 0 ? 'Estiramiento 5 min' : (15 + Math.floor(d * 1.2)) + ' crunches + ' + (20 + d) + 's plancha' },
];
function c30Parts(){
  if(!window.FitIAParts)return [];
  const all=FitIAParts.legacy.concat(...FitIAParts.groups.slice(0,4).map(([,a])=>a));
  return [...new Map(all.map(x=>[x[0],x])).values()];
}
function openChallenges30() {
  fpEnsure();
  CHAL30_LIST.splice(0,CHAL30_LIST.length,...CHAL30_LIST.filter(c=>!c.part));
  c30Parts().forEach(([k,l])=>CHAL30_LIST.push({
    id:'part:'+k,part:k,name:'30 días de '+l,emoji:'💪',unit:'reps',
    target:d=>{
      if(d%5===0)return 'Descanso activo';
      let part=k;
      const subs=FitIAParts.partsOf(k);
      if(subs.length>1){
        const major=['full','bp_full'].includes(k)?subs.slice(0,9):subs;
        part=major[(d-1)%major.length];
      }
      const eq=window.FitIALib&&FitIALib.savedEquip()?FitIALib.savedEquip():[];
      const pool=EXERCISES.filter(e=>!e.xl||false);
      let list=pool.filter(e=>['Pecho','Espalda','Piernas','Glúteos','Hombros','Brazos','Core','Calistenia'].includes(e.m)&&FitIAParts.tags(e).includes(part)&&(!window.FitIALib||FitIALib.safeFor(e,{equip:eq,level:'principiante'})));
      if(!list.length){
        for(const e of EXERCISES){
          if(['fuerza','calistenia'].includes(e.t)&&FitIAParts.tags(e).includes(part)&&(!window.FitIALib||FitIALib.safeFor(e,{equip:eq,level:'principiante'}))){list.push(e);break;}
        }
      }
      if(!list.length)return '8-12 repeticiones controladas · '+FitIAParts.label(part);
      const e=list[(d-1)%list.length];
      const timed=window.FitIABlocks&&FitIABlocks.isReps?!FitIABlocks.isReps({name:e.n,mbType:'a'}):/plancha/i.test(e.n);
      return timed?'2 × '+(20+d)+' s · '+e.n:'3 × '+(8+Math.floor(d/6))+'-'+(10+Math.floor(d/6))+' reps · '+e.n;
    }
  }));
  let activeId = CHAL30_LIST[0].id;
  const sh = openSheet('🎯 Retos', '<div id="ccBody"></div><div class="cc-title">Retos de 30 días</div><div id="c30Body"></div>');
  if (typeof ccMount === 'function') ccMount($('#ccBody', sh.el));
  const body = $('#c30Body', sh.el);

  const draw = () => {
    const ch = CHAL30_LIST.find(x => x.id === activeId) || CHAL30_LIST[0];
    const done = S.challenges30[ch.id] || [];
    const nextDay = Math.min(30, done.length + 1);
    const pct = Math.round((done.length / 30) * 100);
    body.innerHTML =
      '<label class="f" for="c30Part">Reto por parte del cuerpo</label><select class="inp" id="c30Part" style="margin-bottom:10px"><option value="">Elegir pecho u otra parte…</option>'+CHAL30_LIST.filter(c=>c.part).map(c=>'<option value="'+esc(c.id)+'" '+(c.id===activeId?'selected':'')+'>'+esc(FitIAParts.label(c.part))+'</option>').join('')+'</select></label>' +
      '<div class="chips" style="margin-bottom:10px">' + CHAL30_LIST.filter(c=>!c.part).map(c => '<button class="chip ' + (c.id === activeId ? 'on' : '') + '" data-c30="' + c.id + '">' + c.emoji + ' ' + esc(c.name.replace('30 días de ', '')) + '</button>').join('') + '</div>' +
      '<div class="card" style="margin-bottom:10px">' +
        '<div class="between"><h3>' + ch.emoji + ' ' + esc(ch.name) + '</h3><span style="color:var(--acc);font-weight:800">' + done.length + '/30</span></div>' +
        '<div class="bar" style="margin:8px 0"><i style="width:' + pct + '%;background:var(--acc)"></i></div>' +
        '<div class="small muted" style="margin-bottom:10px">' + (done.length >= 30 ? '🎉 ¡Reto completado!' : 'Meta Día ' + nextDay + ': <b>' + esc(ch.target(nextDay)) + '</b>') + '</div>' +
        (done.length < 30 ? '<button class="btn primary block" id="c30Done">✅ Completar Día ' + nextDay + ' (+15 XP)</button>' : '<button class="btn block" id="c30Reset">🔁 Reiniciar reto</button>') +
      '</div>' +
      '<div class="c30-grid">' + Array.from({ length: 30 }, (_, i) => {
        const d = i + 1, ok = done.includes(d);
        return '<button class="c30-day ' + (ok ? 'on' : '') + '" data-c30d="' + d + '" title="Día ' + d + ': ' + esc(ch.target(d)) + '">' + (ok ? '✓' : d) + '</button>';
      }).join('') + '</div>';

    $('#c30Part', sh.el).onchange = ev => { if (ev.target.value) { activeId = ev.target.value; draw(); } };
    $$('[data-c30]', sh.el).forEach(b => b.onclick = () => { activeId = b.dataset.c30; draw(); });
    if ($('#c30Done', sh.el)) $('#c30Done', sh.el).onclick = () => {
      if (!S.challenges30[ch.id]) S.challenges30[ch.id] = [];
      if (!S.challenges30[ch.id].includes(nextDay)) {
        S.challenges30[ch.id].push(nextDay);
        save(); fitiaAddXP('challenge', { id: ch.id, day: nextDay });
        toast('Día ' + nextDay + ' completado 💪');
        if (S.challenges30[ch.id].length === 30) showCelebration('🎉', '¡Reto de 30 días completo!', ch.name);
        draw();
      }
    };
    if ($('#c30Reset', sh.el)) $('#c30Reset', sh.el).onclick = () => { S.challenges30[ch.id] = []; save(); draw(); };
    $$('[data-c30d]', sh.el).forEach(b => b.onclick = () => {
      const d = +b.dataset.c30d;
      const arr = S.challenges30[ch.id] || (S.challenges30[ch.id] = []);
      if (arr.includes(d)) S.challenges30[ch.id] = arr.filter(x => x !== d);
      else { arr.push(d); fitiaAddXP('challenge', { id: ch.id, day: d }); }
      save(); draw();
    });
  };
  draw();
}

/* ===================== #15 COMPARADOR DE FOTOS ANTES/DESPUÉS ===================== */
async function openPhotoComparator() {
  const photos = await IDB.all().catch(() => []);
  const sh = openSheet('🖼️ Comparador Antes / Después', '<div id="pcBody"></div>');
  const body = $('#pcBody', sh.el);
  if (photos.length < 2) {
    body.innerHTML = '<div class="empty">Necesitas al menos 2 fotos de progreso para compararlas lado a lado.<br><br>Sube tus fotos en Progreso → Fotos y regresa aquí.</div>';
    return;
  }
  const urls = await Promise.all(photos.map(async p => ({
    id: p.id, d: p.d, w: p.w || '',
    url: p.data instanceof Blob ? URL.createObjectURL(p.data) : p.data
  })));
  let iA = 0, iB = urls.length - 1, split = 50;
  const draw = () => {
    const a = urls[iA], b = urls[iB];
    body.innerHTML =
      '<div class="grid2" style="margin-bottom:10px">' +
        '<div><label class="f">Antes</label><select class="inp" id="pcA">' + urls.map((u, i) => '<option value="' + i + '"' + (i === iA ? ' selected' : '') + '>' + fmtShort(u.d) + (u.w ? ' · ' + u.w + ' kg' : '') + '</option>').join('') + '</select></div>' +
        '<div><label class="f">Después</label><select class="inp" id="pcB">' + urls.map((u, i) => '<option value="' + i + '"' + (i === iB ? ' selected' : '') + '>' + fmtShort(u.d) + (u.w ? ' · ' + u.w + ' kg' : '') + '</option>').join('') + '</select></div>' +
      '</div>' +
      '<div class="pc-wrap">' +
        '<img src="' + b.url + '" alt="Después" class="pc-img">' +
        '<div class="pc-clip" id="pcClip" style="width:' + split + '%"><img src="' + a.url + '" alt="Antes" class="pc-img"></div>' +
        '<div class="pc-line" id="pcLine" style="left:' + split + '%"><span>⇄</span></div>' +
        '<span class="pc-tag" style="left:8px">Antes · ' + fmtShort(a.d) + '</span>' +
        '<span class="pc-tag" style="right:8px">Después · ' + fmtShort(b.d) + '</span>' +
      '</div>' +
      '<input id="pcRange" type="range" min="0" max="100" value="' + split + '" style="width:100%;margin-top:12px">' +
      '<div class="small muted" style="text-align:center">Desliza para comparar tu avance</div>';
    $('#pcA', sh.el).onchange = (e) => { iA = +e.target.value; draw(); };
    $('#pcB', sh.el).onchange = (e) => { iB = +e.target.value; draw(); };
    $('#pcRange', sh.el).oninput = (e) => {
      split = num(e.target.value, 50);
      $('#pcClip', sh.el).style.width = split + '%';
      $('#pcLine', sh.el).style.left = split + '%';
    };
  };
  draw();
}

/* ===================== #19 BALANCE SEMANAL ===================== */
function openWeeklyBalance() {
  const days = weekDays();
  const c = calc();
  const rows = days.map(d => {
    const t = dayTotals(d);
    const burned = r0(c.baseTdee + dayBurned(d));
    const eaten = r0(t.kcal);
    return { d, lbl: DAYS_ES[parseD(d).getDay()].slice(0, 3), eaten, burned, ex: r0(dayBurned(d)), p: r1(t.p), cb: r1(t.c), f: r1(t.f), net: eaten ? eaten - burned : 0 };
  });
  const loggedDays = rows.filter(r => r.eaten > 0);
  const avgEaten = loggedDays.length ? r0(loggedDays.reduce((a, r) => a + r.eaten, 0) / loggedDays.length) : 0;
  const avgBurned = r0(rows.reduce((a, r) => a + r.burned, 0) / 7);
  const totEx = r0(rows.reduce((a, r) => a + r.ex, 0));
  const avgP = loggedDays.length ? r1(loggedDays.reduce((a, r) => a + r.p, 0) / loggedDays.length) : 0;
  const maxV = Math.max(1000, ...rows.map(r => Math.max(r.eaten, r.burned)));

  const svgBars = '<svg viewBox="0 0 350 150" style="width:100%;height:150px">' + rows.map((r, i) => {
    const x = 10 + i * 48;
    const hE = Math.round((r.eaten / maxV) * 110);
    const hB = Math.round((r.burned / maxV) * 110);
    return '<rect x="' + x + '" y="' + (125 - hE) + '" width="16" height="' + hE + '" rx="4" fill="var(--acc)"/>' +
      '<rect x="' + (x + 18) + '" y="' + (125 - hB) + '" width="16" height="' + hB + '" rx="4" fill="var(--blue)"/>' +
      '<text x="' + (x + 17) + '" y="143" fill="var(--muted)" font-size="11" text-anchor="middle">' + r.lbl + '</text>';
  }).join('') + '</svg>';

  const wts = S.weights.slice(-14).map(w => ({ l: fmtShort(w.d), v: w.kg }));

  openSheet('📊 Balance semanal',
    '<div class="grid3" style="margin-bottom:10px">' +
      '<div class="card tight" style="text-align:center"><b style="color:var(--acc)">' + avgEaten + '</b><div class="small muted">Comido/día</div></div>' +
      '<div class="card tight" style="text-align:center"><b style="color:var(--blue)">' + avgBurned + '</b><div class="small muted">Gasto/día</div></div>' +
      '<div class="card tight" style="text-align:center"><b>' + totEx + '</b><div class="small muted">kcal entreno</div></div>' +
    '</div>' +
    '<div class="card tight" style="margin-bottom:10px">' +
      '<div class="between"><b>Comido vs Gasto (7 días)</b><span class="small muted"><span style="color:var(--acc)">■</span> Comido · <span style="color:var(--blue)">■</span> Gasto</span></div>' +
      svgBars +
    '</div>' +
    '<div class="card tight" style="margin-bottom:10px">' +
      '<b>Promedios diarios</b><div class="small muted" style="margin-top:4px">Proteína: <b>' + avgP + ' g</b> / meta ' + c.prot + ' g · Balance promedio: <b>' + (avgEaten ? (avgEaten - avgBurned > 0 ? '+' : '') + (avgEaten - avgBurned) + ' kcal' : '—') + '</b></div>' +
    '</div>' +
    (wts.length >= 2 ? '<div class="card tight" style="margin-bottom:10px"><b>Tendencia de peso</b>' + lineChart(wts, { color: 'var(--cyan)', unit: ' kg' }) + '</div>' : '') +
    '<button class="btn primary block" data-act="share-story">✨ Crear resumen para historia IG</button>'
  );
}

/* ===================== #20 RESUMEN SEMANAL PARA HISTORIAS (1080x1920) ===================== */
async function shareWeeklyStory() {
  fpEnsure();
  const s = weeklyStats();
  const xInfo = xpInfo(S.xp.total);
  const st = streak();
  const mobDays = weekDays().filter(d => (S.mobility && S.mobility.dates || []).includes(d)).length;
  const burned = weekDays().reduce((a, d) => a + dayBurned(d), 0);

  const cv = document.createElement('canvas');
  cv.width = 1080; cv.height = 1920;
  const ctx = cv.getContext('2d');

  // Fondo degradado oscuro FitIA
  const bg = ctx.createLinearGradient(0, 0, 1080, 1920);
  bg.addColorStop(0, '#090D0A'); bg.addColorStop(0.5, '#111A13'); bg.addColorStop(1, '#080C09');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1920);
  const glow = ctx.createRadialGradient(850, 260, 40, 850, 260, 680);
  glow.addColorStop(0, 'rgba(198,255,61,.26)'); glow.addColorStop(1, 'rgba(198,255,61,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 1080, 1920);

  // Header
  ctx.fillStyle = '#C6FF3D'; ctx.font = 'bold 68px sans-serif'; ctx.fillText('FitIA', 84, 160);
  ctx.fillStyle = '#93A197'; ctx.font = '36px sans-serif'; ctx.fillText('RESUMEN SEMANAL', 84, 225);
  ctx.fillStyle = '#F2F6F0'; ctx.font = 'bold 88px sans-serif'; ctx.fillText('Mi semana 💪', 84, 345);
  ctx.fillStyle = '#93A197'; ctx.font = '36px sans-serif';
  ctx.fillText((S.profile.name ? S.profile.name + ' · ' : '') + fmtShort(addDays(dkey(), -6)) + ' – ' + fmtShort(dkey()), 84, 410);

  const drawBox = (bx, by, bw, bh, val, lab, col) => {
    ctx.fillStyle = '#161F18';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 38); ctx.fill();
    ctx.strokeStyle = '#26312A'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = col || '#F2F6F0'; ctx.font = 'bold 84px sans-serif'; ctx.fillText(String(val), bx + 44, by + 135);
    ctx.fillStyle = '#93A197'; ctx.font = '34px sans-serif'; ctx.fillText(lab, bx + 44, by + 195);
  };
  drawBox(84, 490, 440, 250, s.workouts, 'entrenamientos', '#C6FF3D');
  drawBox(556, 490, 440, 250, r0(burned), 'kcal entrenando', '#4DB8FF');
  drawBox(84, 775, 440, 250, '🔥 ' + st, 'días de racha', '#FFB547');
  drawBox(556, 775, 440, 250, r0(s.avgP) + ' g', 'proteína / día', '#3DE0D0');
  drawBox(84, 1060, 440, 250, r0(s.water) + ' ml', 'agua / día', '#4DB8FF');
  drawBox(556, 1060, 440, 250, mobDays + '/7', 'días movilidad', '#B18CFF');

  // Nivel banner
  ctx.fillStyle = '#161F18'; ctx.beginPath(); ctx.roundRect(84, 1365, 912, 185, 38); ctx.fill();
  ctx.fillStyle = '#C6FF3D'; ctx.font = 'bold 48px sans-serif';
  ctx.fillText(xInfo.cur.badge + ' Nivel ' + xInfo.cur.lvl + ' · ' + xInfo.cur.title, 128, 1445);
  ctx.fillStyle = '#93A197'; ctx.font = '34px sans-serif';
  ctx.fillText(xInfo.total + ' XP acumulados · Constancia diaria', 128, 1505);

  ctx.fillStyle = '#93A197'; ctx.font = '32px sans-serif';
  ctx.fillText('Hecho con FitIA · 1080×1920', 84, 1810);

  const dataUrl = cv.toDataURL('image/png');
  const sh = openSheet('✨ Historia semanal (IG)',
    '<img src="' + dataUrl + '" alt="Resumen semanal" style="width:100%;max-height:420px;object-fit:contain;border-radius:16px;background:#090D0A;margin-bottom:12px">' +
    '<div class="row" style="gap:8px"><button class="btn primary block" id="stShare">📤 Compartir</button><button class="btn block" id="stDown">⬇️ Descargar PNG</button></div>'
  );
  $('#stDown', sh.el).onclick = () => { cv.toBlob(b => downloadBlob(b, 'fitia-semana-' + dkey() + '.png')); toast('Imagen guardada'); };
  $('#stShare', sh.el).onclick = async () => {
    cv.toBlob(async (b) => {
      try {
        const file = new File([b], 'fitia-semana.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'Mi semana en FitIA' });
        } else {
          downloadBlob(b, 'fitia-semana-' + dkey() + '.png');
          toast('Imagen descargada lista para tus historias');
        }
      } catch (e) {}
    });
  };
}

/* ===================== #22 MODO VACACIONES / PAUSA ===================== */
function isVacationDay(dk = dkey()) {
  fpEnsure();
  const v = S.vacation;
  if (!v) return false;
  if (v.on && v.from && v.to && dk >= v.from && dk <= v.to) return true;
  return (v.pausedDates || []).includes(dk);
}
function openVacationMode() {
  fpEnsure();
  const sh = openSheet('🌴 Modo vacaciones / pausa', '<div id="vacBody"></div>');
  const body = $('#vacBody', sh.el);
  const draw = () => {
    const v = S.vacation;
    const active = v.on && v.to && dkey() <= v.to;
    body.innerHTML =
      '<p class="small muted">Pausa tus metas y recordatorios sin perder tu racha. Ideal para viajes, exámenes o descanso.</p>' +
      (active ? (
        '<div class="card" style="border-color:var(--cyan);margin-bottom:10px">' +
          '<b>🌴 Modo pausa activo</b>' +
          '<div class="small muted" style="margin:6px 0">Del ' + fmtShort(v.from) + ' al ' + fmtShort(v.to) + '. Tu racha está protegida y los recordatorios en pausa.</div>' +
          '<button class="btn block" id="vacOff">▶️ Reanudar ahora</button>' +
        '</div>'
      ) : (
        '<div class="card">' +
          '<label class="f">¿Cuántos días quieres pausar? (1–30)</label>' +
          '<input class="inp" id="vacDays" type="number" min="1" max="30" value="7" style="margin-bottom:10px">' +
          '<button class="btn primary block" id="vacOn">🌴 Activar modo pausa desde hoy</button>' +
        '</div>'
      ));
    if ($('#vacOn', sh.el)) $('#vacOn', sh.el).onclick = () => {
      const n = clamp(num($('#vacDays', sh.el).value, 7), 1, 30);
      const from = dkey(), to = addDays(from, n - 1);
      const dates = new Set(S.vacation.pausedDates || []);
      for (let i = 0; i < n; i++) dates.add(addDays(from, i));
      S.vacation = { on: true, from, to, pausedDates: [...dates] };
      save(); render(); toast('Modo pausa activado por ' + n + ' días 🌴'); draw();
    };
    if ($('#vacOff', sh.el)) $('#vacOff', sh.el).onclick = () => {
      S.vacation.on = false; save(); render(); toast('¡Bienvenido de vuelta!'); draw();
    };
  };
  draw();
}

/* ===================== #23 DIARIO DE ÁNIMO Y ENERGÍA ===================== */
function openMoodJournal(dk = dkey()) {
  fpEnsure();
  const cur = S.mood[dk] || { animo: 4, energia: 4, sueno: 4, hambre: 3, note: '' };
  const sh = openSheet('🧠 Diario de ánimo y energía', '<div id="moodBody"></div>');
  const body = $('#moodBody', sh.el);

  const buildInsights = () => {
    const keys = Object.keys(S.mood).sort().slice(-14);
    if (keys.length < 3) return 'Registra al menos 3 días para ver tendencias con tu comida, sueño y entrenamientos.';
    const hiEn = keys.filter(k => S.mood[k].energia >= 4);
    const loEn = keys.filter(k => S.mood[k].energia <= 2);
    const avgP = arr => arr.length ? r0(arr.reduce((a, k) => a + dayTotals(k).p, 0) / arr.length) : 0;
    const avgSl = arr => arr.length ? r1(arr.reduce((a, k) => a + (S.mood[k].sueno || 3), 0) / arr.length) : 0;
    const wDays = hiEn.filter(k => S.workouts.some(w => w.d === k)).length;
    const tips = [];
    if (hiEn.length) tips.push('Tus días con más energía tienen sueño promedio ' + avgSl(hiEn) + '/5 y ' + avgP(hiEn) + ' g de proteína.');
    if (wDays > 0) tips.push('Entrenaste en ' + wDays + ' de tus ' + hiEn.length + ' días con mejor energía.');
    if (loEn.length) tips.push('En días de energía baja, priorizar descanso e hidratación suele ayudar mucho.');
    return tips.join(' ');
  };

  const scaleRow = (key, label, emojis) =>
    '<div style="margin-bottom:10px"><div class="between"><label class="f" style="margin:0">' + label + '</label><span class="small muted">' + cur[key] + '/5</span></div>' +
    '<div class="row" style="gap:6px;margin-top:4px">' + [1, 2, 3, 4, 5].map(v => '<button class="btn sm ' + (cur[key] === v ? 'primary' : '') + '" style="flex:1" data-mk="' + key + '" data-mv="' + v + '">' + emojis[v - 1] + ' ' + v + '</button>').join('') + '</div></div>';

  const draw = () => {
    const recent = Object.entries(S.mood).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 7);
    body.innerHTML =
      '<div class="small muted" style="margin-bottom:8px">Fecha: <b>' + fmtDate(dk) + '</b> · Sin juicios, solo para conocerte mejor.</div>' +
      '<div class="card tight" style="margin-bottom:10px">' +
        scaleRow('animo', 'Ánimo', ['😔', '😕', '😐', '🙂', '😄']) +
        scaleRow('energia', 'Energía', ['🪫', '😴', '⚡', '💪', '🚀']) +
        scaleRow('sueno', 'Calidad de sueño', ['😫', '😪', '😌', '😴', '🌟']) +
        scaleRow('hambre', 'Nivel de hambre', ['😌', '🙂', '🍽️', '😋', '🦁']) +
        '<label class="f">Nota del día (opcional)</label><textarea class="inp" id="moodNote" rows="2" placeholder="¿Cómo te sentiste hoy entrenando o comiendo?">' + esc(cur.note || '') + '</textarea>' +
        '<button class="btn primary block" id="moodSave" style="margin-top:10px">💾 Guardar registro</button>' +
      '</div>' +
      '<div class="note" style="margin-bottom:10px">💡 <b>Insight:</b> ' + esc(buildInsights()) + '</div>' +
      (recent.length ? '<div class="section-title"><h2>Últimos días</h2></div><div class="list">' + recent.map(([d, m]) => '<div class="item"><div class="grow"><b>' + fmtDate(d) + '</b><span>Ánimo ' + m.animo + '/5 · Energía ' + m.energia + '/5 · Sueño ' + m.sueno + '/5 · Hambre ' + m.hambre + '/5' + (m.note ? ' — ' + esc(m.note) : '') + '</span></div></div>').join('') + '</div>' : '');

    $$('[data-mk]', sh.el).forEach(b => b.onclick = () => { cur[b.dataset.mk] = +b.dataset.mv; draw(); });
    $('#moodSave', sh.el).onclick = () => {
      cur.note = $('#moodNote', sh.el).value.trim();
      const firstToday = !S.mood[dk];
      S.mood[dk] = { ...cur };
      save();
      if (firstToday) fitiaAddXP('mood', { d: dk });
      toast('Diario guardado 🧠');
      draw();
    };
  };
  draw();
}

/* ===================== EVENTOS GLOBALES features-prog.js ===================== */
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'open-levels') { closeAllSheets(); openLevels(); }
  else if (act === 'open-prs') { closeAllSheets(); openPRs(); }
  else if (act === 'open-challenges30') { closeAllSheets(); openChallenges30(); }
  else if (act === 'open-photo-compare') { closeAllSheets(); openPhotoComparator(); }
  else if (act === 'open-weekly-balance') { closeAllSheets(); openWeeklyBalance(); }
  else if (act === 'share-story') { closeAllSheets(); shareWeeklyStory(); }
  else if (act === 'open-vacation') { closeAllSheets(); openVacationMode(); }
  else if (act === 'open-mood') { closeAllSheets(); openMoodJournal(); }
});

window.fitiaAddXP = fitiaAddXP;
window.fitiaCheckPRs = fitiaCheckPRs;
window.xpSummaryCard = xpSummaryCard;
window.isVacationDay = isVacationDay;
window.openLevels = openLevels;
window.openPRs = openPRs;
window.openChallenges30 = openChallenges30;
window.openPhotoComparator = openPhotoComparator;
window.openWeeklyBalance = openWeeklyBalance;
window.shareWeeklyStory = shareWeeklyStory;
window.openVacationMode = openVacationMode;
window.openMoodJournal = openMoodJournal;
