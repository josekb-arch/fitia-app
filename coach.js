/* ===================== FitIA v1.4.0 · Rutinas con IA completas =====================
   Generador sin conexión (y con IA usando las mismas opciones y el mismo formato) de sesiones
   estructuradas: calentamiento, bloque principal, finalizador opcional y vuelta a la calma.
   Incluye sesiones de box por rounds, caminata y cardio/aire libre, planes de 4/8 semanas,
   progresión según el historial, cambiar ejercicio, regenerar, guardar y entrenar. */
(function () {
'use strict';

/* ---------- catálogo de ejercicios con banda (nuevo equipo) ---------- */
[
  ['Sentadilla con banda', 'Piernas', 4, ['Pisa la banda con los pies al ancho de hombros.', 'Sujeta los extremos a la altura de los hombros.', 'Baja y sube manteniendo la tensión.']],
  ['Press de pecho con banda', 'Pecho', 4, ['Pasa la banda por tu espalda.', 'Empuja al frente con los brazos.', 'Regresa controlado.']],
  ['Remo con banda', 'Espalda', 4, ['Sujeta la banda al frente con los brazos estirados.', 'Jala hacia el abdomen juntando los omóplatos.', 'Regresa lento.']],
  ['Jalón con banda', 'Espalda', 3.5, ['Ancla la banda arriba.', 'Jala hacia el pecho con los codos hacia abajo.', 'Sube controlado.']],
  ['Press de hombros con banda', 'Hombros', 4, ['Pisa la banda.', 'Empuja hacia arriba.', 'Baja controlado.']],
  ['Curl de bíceps con banda', 'Brazos', 3, ['Pisa la banda.', 'Flexiona los codos sin moverlos.', 'Baja lento.']],
  ['Caminata lateral con banda', 'Glúteos', 4, ['Banda arriba de las rodillas.', 'Media sentadilla.', 'Da pasos laterales sin juntar las rodillas.']],
  ['Puente de glúteo con banda', 'Glúteos', 4, ['Banda arriba de las rodillas, boca arriba.', 'Sube la cadera y abre un poco las rodillas.', 'Baja controlado.']],
  ['Pallof press con banda', 'Core', 3, ['Banda anclada a un lado.', 'Empuja al frente sin que el tronco gire.', 'Regresa lento.']]
].forEach(([n, m, met, s]) => { if (!EXERCISES.some(e => e.n === n)) EXERCISES.push({ n, m, e: 'Banda', met, i: '🎗️', s }); });

/* ---------- opciones ---------- */
const CX_FOCUS = QR_FOCUS.concat([['caminar', '🚶 Caminar'], ['airelibre', '🌳 Cardio / aire libre']]);
if (window.FitIAParts) for (const [k,l] of Object.entries(FitIAParts.labels)) {
 if (!QR_FOCUS.some(x=>x[0]===k)) QR_FOCUS.push([k,l]);
 if (!CX_FOCUS.some(x=>x[0]===k)) CX_FOCUS.push([k,l]);
}
const CX_EQUIP = [['nada', '🤸 Nada / peso corporal'], ['costal', '🥊 Costal'], ['guantes', '🧤 Guantes'], ['cuerda', '🪢 Cuerda'], ['mancuernas', 'Mancuernas'], ['barra', 'Barra'], ['banda', 'Banda'], ['banca', 'Banca'], ['dominadas', 'Barra de dominadas'], ['bici', '🚲 Bici'], ['alberca', '🏊 Alberca'], ['disco', 'Disco'], ['kettlebell', 'Kettlebell'], ['maquina', 'Máquinas'], ['polea', 'Poleas'], ['trx', 'TRX'], ['balon', 'Balón medicinal'], ['step', 'Step'], ['rodillo', 'Rodillo de abdomen'], ['foam', 'Foam roller'], ['manoplas', 'Manoplas'], ['caminadora', 'Caminadora'], ['eliptica', 'Elíptica'], ['remo', 'Remo'], ['escaladora', 'Escaladora'], ['gym', 'Gym']];
const CX_GOALS = [['bajar', '🔥 Bajar grasa'], ['musculo', '💪 Músculo'], ['fuerza', '🏋️ Fuerza'], ['resistencia', '🫀 Resistencia'], ['box', '🥊 Box técnico'], ['movilidad', '🧘 Movilidad'], ['caminar', '🚶 Caminar']];
const CX_LEVELS = [['principiante', 'Principiante'], ['intermedio', 'Intermedio'], ['avanzado', 'Avanzado']];
const CX_INT = [['suave', 'Suave'], ['moderada', 'Moderada'], ['alta', 'Alta']];
const CX_INJ = [['rodilla', 'Rodilla'], ['espalda', 'Espalda baja'], ['hombro', 'Hombro'], ['muneca', 'Muñeca'], ['tobillo', 'Tobillo'], ['cuello', 'Cuello'], ['codo', 'Codo'], ['cadera', 'Cadera']];
const CX_WD = [[1, 'L'], [2, 'M'], [3, 'M'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']];
const CX_WD_FULL = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const CX_DEFAULT_DAYS = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 6], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] };
const lbl = (arr, k) => (arr.find(x => x[0] === k) || [k, k])[1];
const plain = (s) => String(s).replace(/^[^\p{L}\p{N}]+/u, '').trim();

/* ---------- seguridad (mismos límites que antes) ---------- */
const cxSafe = () => qrSafe();
const cxLevel = (cfg) => cfg.level || S.profile.level || 'principiante';
const cxBeginner = (cfg) => cxLevel(cfg) === 'principiante';
const cxGentle = (cfg) => cxSafe() || cxBeginner(cfg);
function cxRpeCap(cfg) {
  let cap = cxSafe() ? 7 : cxLevel(cfg) === 'avanzado' ? 8 : 7;
  if (cfg.intensity === 'suave') cap = Math.min(cap, 5);
  if (cfg.intensity === 'moderada') cap = Math.min(cap, 6);
  return cap;
}
function cxBaseRpe(cfg) {
  const b = cfg.intensity === 'suave' ? 5 : cfg.intensity === 'alta' ? 7 : 6;
  return Math.min(b, cxRpeCap(cfg));
}
const CX_ADV = /Muscle-up|Pistol squat|Salto al cajón|L-sit|Flexiones explosivas|Jumping lunges|Sprints|Peso muerto convencional|Sentadilla frontal|Remo al mentón|Rueda abdominal|Gancho al hígado/;
function cxLevelOk(e, cfg) {
  if (!e) return false;
  if (e.xl && window.FitIALib && !FitIALib.levelOk(e, cfg)) return false;
  if (cxSafe() && /Escalada|Esquí|Snowboard|Lucha|Rugby|Hockey/.test(e.n) && cxBeginner(cfg)) return false;
  if ((cxSafe() || cxBeginner(cfg)) && CX_ADV.test(e.n)) return false;
  if (cxSafe() && /Barra y banco/.test(e.e) && cxBeginner(cfg)) return false;
  return true;
}
function cxEquipOk(e, cfg) {
  if (window.FitIALib) return FitIALib.equipOk(e, cfg);
  const eq = e.e, sel = cfg.equip || [];
  if (eq === 'Peso corporal' || eq === 'Sin equipo') return true;
  if (eq === 'Banda') return sel.includes('banda');
  if (eq === 'Costal') return sel.includes('costal');
  if (eq === 'Guantes') return true; // sombra y técnica se pueden hacer sin guantes
  if (eq === 'Cuerda') return sel.includes('cuerda');
  if (eq === 'Mancuernas') return sel.includes('mancuernas');
  if (eq === 'Barra') return sel.includes('barra');
  if (eq === 'Barra y banco') return sel.includes('barra') && sel.includes('banca');
  if (eq === 'Barra de dominadas') return sel.includes('dominadas');
  if (eq === 'Bicicleta') return sel.includes('bici');
  if (eq === 'Alberca') return sel.includes('alberca');
  if (eq === 'Máquina' || eq === 'Polea') return false;
  return false;
}

/* ---------- lesiones / zonas a evitar ---------- */
const CX_INJ_RULES = {
  rodilla: /salto|jump|burpee|zancada|lunge|sentadilla|pistol|step-up|prensa|extensión de piernas|hack|correr|carrera|trote|trotar|sprint|skipping|rodillas arriba|escalador|mountain|bear crawl|cangrejo|cosaco|tijera|escaladora|voleibol|básquet|fútbol|tenis|pádel|bádminton|frontón|kickboxing|muay|artes marciales|karate|hockey|rugby|tocho|porristas|gimnasia|baile aeróbico|saltar la cuerda|patinar/i,
  espalda: /peso muerto|buenos días|remo con barra|russian|v-ups|elevación de piernas|hiperextens|crunch|sit-up|abdominales de boxeador|burpee|saltos|salto|sentadilla con barra|sentadilla frontal|press militar|swing|hollow|correr|carrera|sprint|remo en máquina \(cardio\)|kayak|canotaje|escalada|lucha/i,
  hombro: /press de banca|press inclinado|press declinado|press militar|press de hombros|press arnold|press de pecho|elevaciones|pájaros|pike|dominadas|jalón|fondos|lagartija|flexiones|flexión|burpee|plancha|escalador|mountain|bear crawl|cangrejo|muscle|remo al mentón|aperturas|cruces|pec deck|pullover|natación|surf|paddle|kayak|canotaje|voleibol|tenis|bádminton|escalada|lanzar/i,
  muneca: /lagartija|flexiones|flexión|plancha|burpee|fondos|bear crawl|cangrejo|mountain|escalador|pike|muscle|curl de muñeca|press de banca con barra|costal|manoplas|golpes al aire|uppercut|gancho|jab|burpee de boxeador|voleibol|básquet|escalada|skate/i,
  tobillo: /salto|jump|sprint|correr|carrera|trote|trotar|cuerda|skipping|tijera|burpee|rodillas arriba|talones|escaladora|voleibol|básquet|fútbol|tenis|pádel|patinar|skate|senderismo|caminar con pendiente|caminar en arena|caminar en la playa|escalada/i,
  cuello: /press francés|encogimientos|puente|abdominales|crunch|escalada|lucha|judo/i,
  codo: /fondos|press francés|lagartija|flexiones|flexión|dominadas|jalón|curl|extensión de tríceps|costal|manoplas|golpes|uppercut|gancho|jab|tenis|pádel|escalada|muscle/i,
  cadera: /zancada|sentadilla profunda|cosaco|pistol|peso muerto|salto|jump|sprint|correr|carrera|burpee|patada de glúteo|abducción|fútbol|artes marciales|kickboxing|muay|karate/i
};
const CX_INJ_OK = { rodilla: /sentadilla en pared|puente de glúteo/ };
function cxInjuryOk(e, cfg) {
  const inj = cfg.injuries || [];
  for (const k of inj) {
    const re = CX_INJ_RULES[k]; if (!re) continue;
    if (CX_INJ_OK[k] && CX_INJ_OK[k].test(e.n)) continue;
    if (re.test(e.n)) return false;
  }
  return true;
}
const cxUsable = (e, cfg) => !!e && cxEquipOk(e, cfg) && cxLevelOk(e, cfg) && cxInjuryOk(e, cfg);
const cxHas = (cfg, k) => (cfg.injuries || []).includes(k);

/* ---------- cómo se hace: claves técnicas y error común ---------- */
const CX_CUES = {
  'Press de banca con barra': [['Omóplatos juntos y apoyados en el banco', 'Baja la barra a la parte media del pecho', 'Muñecas rectas sobre los codos'], 'Rebotar la barra en el pecho'],
  'Press de banca inclinado con barra': [['Banco a 30-45 grados', 'Baja a la parte alta del pecho', 'Pies firmes en el suelo'], 'Arquear demasiado la espalda'],
  'Press de banca con mancuernas': [['Omóplatos juntos', 'Baja las mancuernas a los lados del pecho', 'Empuja sin chocar las mancuernas'], 'Bajar los codos muy abiertos (90°)'],
  'Press inclinado con mancuernas': [['Banco inclinado 30-45°', 'Controla la bajada 2 segundos', 'Empuja arriba sin bloquear de golpe'], 'Usar un peso que te obligue a arquear la espalda'],
  'Press declinado con mancuernas': [['Sujétate bien al banco', 'Baja a la parte baja del pecho', 'Empuja hacia arriba'], 'Bajar demasiado rápido'],
  'Aperturas con mancuernas': [['Codos ligeramente flexionados', 'Abre en arco amplio', 'Junta las mancuernas arriba como abrazando'], 'Bajar más allá de la línea del pecho'],
  'Fondos en paralelas': [['Hombros abajo, lejos de las orejas', 'Inclina un poco el torso al frente', 'Baja hasta que el brazo quede paralelo al suelo'], 'Bajar demasiado y cargar el hombro'],
  'Lagartijas (flexiones)': [['Cuerpo recto de cabeza a talones', 'Manos un poco más abiertas que los hombros', 'Codos a unos 45° del cuerpo'], 'Dejar caer la cadera'],
  'Lagartijas inclinadas': [['Manos en una banca o pared', 'Cuerpo recto', 'Pecho hacia el apoyo'], 'Subir la cadera'],
  'Lagartijas diamante': [['Manos juntas formando un diamante', 'Codos pegados al cuerpo', 'Baja controlado'], 'Abrir los codos hacia los lados'],
  'Lagartijas declinadas': [['Pies elevados en una banca', 'Cuerpo recto', 'Baja el pecho al suelo'], 'Hundir la zona lumbar'],
  'Pullover con mancuerna': [['Acostado, mancuerna sobre el pecho', 'Lleva la mancuerna atrás con brazos casi rectos', 'Regresa con pecho y espalda'], 'Arquear la espalda baja'],
  'Dominadas': [['Agarre un poco más ancho que hombros', 'Empieza con los omóplatos hacia abajo', 'Sube hasta pasar la barbilla la barra'], 'Balancearte para subir'],
  'Dominadas supinas': [['Palmas hacia ti', 'Pecho hacia la barra', 'Baja lento'], 'Soltarte de golpe al bajar'],
  'Remo con barra': [['Torso inclinado con espalda recta', 'Jala la barra al abdomen', 'Junta los omóplatos'], 'Redondear la espalda'],
  'Remo con mancuerna a una mano': [['Rodilla y mano apoyadas en la banca', 'Espalda recta', 'Jala el codo hacia la cadera'], 'Girar el tronco para subir la mancuerna'],
  'Remo invertido': [['Cuerpo recto bajo una barra o mesa firme', 'Jala el pecho hacia la barra', 'Baja controlado'], 'Dejar caer la cadera'],
  'Peso muerto convencional': [['Barra pegada a las espinillas', 'Espalda recta y abdomen firme', 'Empuja el suelo con los pies'], 'Redondear la espalda'],
  'Peso muerto rumano': [['Rodillas apenas flexionadas', 'Lleva la cadera atrás', 'Siente el estiramiento en la parte de atrás de las piernas'], 'Bajar doblando mucho las rodillas'],
  'Hiperextensiones': [['Sube hasta alinear el cuerpo', 'Aprieta glúteos', 'Baja controlado'], 'Subir más allá de la línea recta'],
  'Encogimientos de hombros': [['Brazos rectos', 'Sube los hombros hacia las orejas', 'Baja lento'], 'Girar los hombros en círculos'],
  'Superman': [['Boca abajo', 'Eleva brazos y piernas a la vez', 'Mantén 1-2 segundos'], 'Levantar demasiado y forzar la espalda'],
  'Sentadilla con barra': [['Pies al ancho de hombros', 'Baja con la espalda recta', 'Rodillas en dirección de los pies'], 'Que las rodillas se metan hacia adentro'],
  'Sentadilla goblet': [['Mancuerna pegada al pecho', 'Baja entre las piernas', 'Pecho arriba'], 'Levantar los talones'],
  'Sentadilla libre': [['Pies al ancho de hombros', 'Cadera atrás y abajo', 'Rodillas hacia las puntas de los pies'], 'Despegar los talones o encorvar la espalda'],
  'Sentadilla búlgara': [['Pie trasero sobre la banca', 'Baja recto', 'Rodilla delantera estable'], 'Dar un paso muy corto'],
  'Sentadilla frontal': [['Barra apoyada al frente de los hombros', 'Codos altos', 'Baja con el torso vertical'], 'Dejar caer los codos'],
  'Sentadilla sumo': [['Pies anchos y puntas hacia afuera', 'Baja con rodillas hacia afuera', 'Sube apretando glúteos'], 'Juntar las rodillas'],
  'Zancadas': [['Da un paso al frente', 'Baja hasta que ambas rodillas queden a 90°', 'Empuja con el talón para volver'], 'Golpear la rodilla trasera contra el suelo'],
  'Zancadas con mancuernas': [['Mancuernas a los lados', 'Paso firme al frente', 'Torso recto'], 'Inclinar el torso al frente'],
  'Zancadas caminando': [['Avanza con pasos largos', 'Baja controlado', 'Mantén el equilibrio'], 'Pasos muy cortos'],
  'Zancadas laterales': [['Paso amplio a un lado', 'Cadera atrás', 'La otra pierna queda recta'], 'Meter la rodilla hacia adentro'],
  'Peso muerto sumo': [['Pies anchos', 'Espalda recta', 'Empuja el suelo y extiende la cadera'], 'Jalar con la espalda'],
  'Elevación de talones (peso corporal)': [['De pie, puedes apoyarte en la pared', 'Sube a puntas', 'Baja lento'], 'Rebotar'],
  'Sentadilla en pared': [['Espalda apoyada en la pared', 'Rodillas a 90° o menos si molesta', 'Respira constante'], 'Aguantar la respiración'],
  'Step-ups': [['Pie completo sobre el banco o escalón', 'Sube empujando con el talón', 'Baja controlado'], 'Impulsarte con la pierna de abajo'],
  'Sentadilla con salto': [['Baja a media sentadilla', 'Salta explosivo', 'Cae suave con rodillas flexionadas'], 'Caer con las piernas rectas'],
  'Hip thrust': [['Espalda alta apoyada en la banca', 'Sube la cadera hasta alinear el cuerpo', 'Aprieta glúteos arriba'], 'Arquear la espalda baja'],
  'Puente de glúteo': [['Boca arriba, rodillas flexionadas', 'Sube la cadera apretando glúteos', 'Baja sin tocar del todo'], 'Empujar con la espalda baja'],
  'Patada de glúteo': [['En cuatro apoyos', 'Lleva el talón hacia el techo', 'No arquees la espalda'], 'Balancear la pierna'],
  'Peso muerto a una pierna': [['Apoyo en una pierna', 'Cadera atrás, espalda recta', 'La pierna libre va hacia atrás'], 'Girar la cadera'],
  'Puente de glúteo a una pierna': [['Una pierna arriba', 'Sube la cadera', 'Cadera nivelada'], 'Dejar caer un lado de la cadera'],
  'Press militar con barra': [['Barra a la altura de los hombros', 'Abdomen firme', 'Empuja arriba sin arquear'], 'Arquear la espalda baja'],
  'Press de hombros con mancuernas': [['Mancuernas a la altura de los hombros', 'Empuja arriba', 'Baja controlado'], 'Arquear la espalda'],
  'Press Arnold': [['Palmas hacia ti al inicio', 'Gira mientras empujas', 'Regresa girando'], 'Hacerlo muy rápido'],
  'Elevaciones laterales': [['Codos ligeramente flexionados', 'Sube hasta la altura de los hombros', 'Baja lento'], 'Usar impulso del cuerpo'],
  'Elevaciones frontales': [['Brazos al frente', 'Sube hasta la altura de hombros', 'Baja controlado'], 'Balancearte'],
  'Pájaros (deltoide posterior)': [['Torso inclinado, espalda recta', 'Abre los brazos a los lados', 'Aprieta omóplatos'], 'Subir con impulso'],
  'Pike push-up': [['Cadera arriba en V invertida', 'Baja la cabeza hacia el suelo', 'Empuja'], 'Doblar demasiado los codos hacia afuera'],
  'Curl de bíceps con barra': [['Codos pegados al cuerpo', 'Sube sin balancearte', 'Baja lento'], 'Usar la espalda para subir'],
  'Curl de bíceps con mancuernas': [['Codos quietos', 'Gira la palma hacia arriba al subir', 'Baja controlado'], 'Balancear el cuerpo'],
  'Curl martillo': [['Palmas enfrentadas', 'Sube sin girar la muñeca', 'Baja lento'], 'Mover los codos al frente'],
  'Curl concentrado': [['Codo apoyado en el muslo', 'Sube completo', 'Baja lento'], 'Despegar el codo'],
  'Extensión de tríceps sobre la cabeza': [['Mancuerna detrás de la cabeza', 'Codos apuntando al frente', 'Extiende arriba'], 'Abrir los codos'],
  'Fondos en banca': [['Manos en la banca detrás de ti', 'Baja flexionando los codos', 'Codos hacia atrás'], 'Bajar demasiado y cargar el hombro'],
  'Patada de tríceps': [['Torso inclinado', 'Brazo pegado al cuerpo', 'Extiende el codo hacia atrás'], 'Mover el hombro'],
  'Curl de muñeca': [['Antebrazos apoyados', 'Flexiona solo las muñecas', 'Baja lento'], 'Usar peso excesivo'],
  'Lagartijas cerradas': [['Manos al ancho de hombros', 'Codos pegados', 'Cuerpo recto'], 'Abrir los codos'],
  'Plancha': [['Antebrazos y puntas de pie', 'Cuerpo recto', 'Aprieta abdomen y glúteos'], 'Subir o hundir la cadera'],
  'Plancha lateral': [['Apoyo en un antebrazo', 'Cadera arriba', 'Cuerpo alineado'], 'Dejar caer la cadera'],
  'Crunch abdominal': [['Espalda baja apoyada', 'Sube los hombros con el abdomen', 'Baja lento'], 'Jalar el cuello con las manos'],
  'Crunch bicicleta': [['Codo a la rodilla contraria', 'Espalda baja pegada', 'Movimiento controlado'], 'Jalar el cuello'],
  'Elevación de piernas': [['Piernas casi rectas', 'Sube a 90°', 'Baja sin tocar el suelo'], 'Despegar la espalda baja'],
  'Elevación de rodillas colgado': [['Colgado de la barra', 'Sube las rodillas al pecho', 'Baja sin balancearte'], 'Balancearte'],
  'Russian twist': [['Torso inclinado atrás', 'Gira el tronco a cada lado', 'Espalda recta'], 'Girar solo los brazos'],
  'Mountain climbers': [['Posición de plancha', 'Lleva rodillas al pecho alternando', 'Cadera estable'], 'Subir la cadera'],
  'Dead bug': [['Boca arriba, espalda baja pegada', 'Baja brazo y pierna contrarios', 'Alterna lento'], 'Arquear la espalda baja'],
  'Bird dog': [['En cuatro apoyos', 'Extiende brazo y pierna contrarios', 'Cadera nivelada'], 'Girar la cadera'],
  'Toques de talón': [['Boca arriba, hombros elevados', 'Toca cada talón alternando', 'Abdomen firme'], 'Jalar el cuello'],
  'Hollow hold': [['Espalda baja pegada al suelo', 'Eleva hombros y piernas', 'Mantén respirando'], 'Despegar la espalda baja'],
  'V-ups': [['Boca arriba', 'Sube piernas y tronco a la vez', 'Baja controlado'], 'Hacerlo con impulso'],
  'Plancha con toque de hombro': [['Plancha alta', 'Toca el hombro contrario', 'Cadera quieta'], 'Balancear la cadera'],
  'Abdominales de boxeador': [['Sube el tronco', 'Gira lanzando un golpe', 'Alterna lados'], 'Jalar el cuello'],
  'Sombra de boxeo': [['Guardia arriba, barbilla abajo', 'Lanza combinaciones moviéndote', 'Regresa siempre a la guardia'], 'Bajar las manos después de golpear'],
  'Costal (saco pesado)': [['Vendas y guantes puestos', 'Golpea con los nudillos alineados', 'Gira cadera y pie en cada golpe'], 'Empujar el costal en lugar de golpear'],
  'Costal por rounds': [['Trabaja por rounds con descansos', 'Combina golpes rectos y circulares', 'Muévete alrededor del costal'], 'Quedarte parado frente al costal'],
  'Manoplas': [['Con un compañero o entrenador', 'Responde a las señales', 'Regresa a la guardia'], 'Mirar tus manos en vez de las manoplas'],
  'Saltar la cuerda': [['Saltos pequeños de puntas', 'Codos pegados', 'Gira la cuerda con las muñecas'], 'Saltar muy alto'],
  'Jab-recto (1-2)': [['Jab con la mano adelantada', 'Recto girando cadera y pie trasero', 'Regresa a la guardia'], 'Dejar la mano abajo después del jab'],
  'Gancho al hígado': [['Baja el nivel con las piernas', 'Gancho corto con giro de cadera', 'Codo a 90°'], 'Hacer un gancho muy abierto'],
  'Uppercut': [['Flexiona un poco las rodillas', 'Sube el puño desde abajo con giro', 'Palma hacia ti'], 'Echar el cuerpo hacia atrás'],
  'Esquivas y slips': [['Mueve la cabeza fuera de la línea', 'Flexiona un poco las rodillas', 'Guardia arriba'], 'Agacharte doblando solo la cintura'],
  'Footwork de boxeo': [['Pasos cortos', 'Nunca cruces los pies', 'Mantén la base'], 'Cruzar los pies al moverte'],
  'Golpes al aire con mancuernas ligeras': [['Mancuernas de 1-2 kg', 'Golpes controlados', 'No bloquees los codos'], 'Usar mancuernas pesadas'],
  'Burpee de boxeador': [['Baja a plancha', 'Levántate y lanza 1-2', 'Ritmo constante'], 'Caer pesado al suelo'],
  'Sombra con desplazamientos': [['Muévete por todo el espacio', 'Combina ataques y salidas laterales', 'Guardia arriba'], 'Moverte sin golpear o golpear sin moverte'],
  'Defensa con bloqueos': [['Bloquea con guantes y antebrazos', 'Absorbe sin cerrar los ojos', 'Responde con un contragolpe'], 'Bajar la otra mano al bloquear'],
  'Caminata rápida': [['Paso rápido y postura erguida', 'Brazos activos', 'Respiración cómoda'], 'Dar pasos muy largos'],
  'Trote': [['Ritmo en el que puedas hablar', 'Pisa suave', 'Hombros relajados'], 'Salir demasiado rápido'],
  'Carrera': [['Ritmo exigente pero controlado', 'Respiración constante', 'Pisa debajo de tu cuerpo'], 'Tensar hombros y manos'],
  'Jumping jacks': [['Salta abriendo piernas y subiendo brazos', 'Cae suave', 'Ritmo constante'], 'Caer con las rodillas rígidas'],
  'Burpees': [['Baja a plancha', 'Pecho al suelo opcional', 'Salta arriba'], 'Hundir la cadera en la plancha'],
  'Rodillas arriba': [['Corre en tu lugar', 'Sube rodillas a la cadera', 'Brazos activos'], 'Inclinarte hacia atrás'],
  'Talones al glúteo': [['Corre en tu lugar', 'Lleva talones al glúteo', 'Postura erguida'], 'Inclinar el torso'],
  'Escaladores': [['Plancha alta', 'Alterna rodillas al pecho', 'Cadera estable'], 'Rebotar la cadera'],
  'Bicicleta estática': [['Asiento a la altura de la cadera', 'Pedalea constante', 'Espalda recta'], 'Asiento muy bajo'],
  'Bicicleta al aire libre': [['Usa casco', 'Ritmo moderado', 'Respeta el tráfico'], 'Ir sin casco'],
  'Natación': [['Respira de forma coordinada', 'Cuerpo alineado', 'Ritmo constante'], 'Levantar mucho la cabeza'],
  'Saltos de tijera laterales': [['Salta de lado a lado', 'Cae suave', 'Rodillas flexionadas'], 'Caer rígido'],
  'Skipping': [['Saltos cortos alternando pies', 'Puntas de pie', 'Brazos coordinados'], 'Saltar muy alto'],
  'Pistol squat asistida': [['Sujétate de un apoyo', 'Baja en una pierna', 'Sube controlado'], 'Dejar que la rodilla se meta'],
  'Fondos entre bancos': [['Manos en un banco detrás', 'Baja hasta 90°', 'Codos hacia atrás'], 'Alejar mucho la cadera del banco'],
  'Plancha lateral con elevación': [['Plancha lateral', 'Baja y sube la cadera', 'Control'], 'Girar el tronco'],
  'Superman hold': [['Boca abajo', 'Eleva pecho y piernas', 'Mantén respirando'], 'Aguantar la respiración'],
  'Bear crawl': [['Cuatro apoyos, rodillas despegadas', 'Avanza mano y pie contrarios', 'Espalda plana'], 'Subir mucho la cadera'],
  'Cangrejo (crab walk)': [['Sentado con manos atrás', 'Eleva la cadera', 'Desplázate'], 'Dejar caer la cadera'],
  'Dominadas australianas': [['Barra baja, cuerpo inclinado', 'Jala el pecho a la barra', 'Cuerpo recto'], 'Doblar la cadera'],
  'Sentadilla cosaco': [['Pies muy anchos', 'Baja hacia un lado', 'Alterna'], 'Despegar el talón de la pierna que baja'],
  'Calentamiento articular': [['Círculos suaves de cuello, hombros, cadera, rodillas y tobillos', '10 repeticiones de cada uno', 'Sin rebotes'], 'Hacerlo rápido y con rebotes'],
  'Rotación de tronco': [['De pie, pies firmes', 'Gira el tronco a los lados', 'Cadera estable'], 'Girar con impulso'],
  'Balanceo de piernas': [['Sujétate de un apoyo', 'Balancea la pierna al frente y atrás', 'Luego a los lados'], 'Balancear con impulso fuerte'],
  'Gato-vaca': [['En cuatro apoyos', 'Arquea y redondea la espalda', 'Sigue tu respiración'], 'Forzar el movimiento'],
  'Estiramiento de isquiotibiales': [['Sentado, piernas extendidas', 'Inclínate al frente desde la cadera', 'Mantén 20-30 s sin rebotar'], 'Rebotar o redondear mucho la espalda'],
  'Estiramiento de cuádriceps': [['De pie, talón al glúteo', 'Rodillas juntas', 'Mantén 20-30 s por pierna'], 'Arquear la espalda'],
  'Estiramiento de pecho en puerta': [['Antebrazo en el marco', 'Gira el cuerpo suavemente', 'Mantén 20-30 s'], 'Forzar el hombro'],
  'Estiramiento de hombros cruzado': [['Brazo cruzado al pecho', 'Empuja suave con el otro brazo', 'Mantén 20-30 s'], 'Jalar del codo con fuerza'],
  'Estiramiento de tríceps': [['Mano detrás de la cabeza', 'Empuja el codo suavemente', 'Mantén 20-30 s'], 'Empujar demasiado'],
  'Postura del niño': [['De rodillas, siéntate sobre los talones', 'Estira los brazos al frente', 'Respira lento'], 'Tensar los hombros'],
  'Cobra': [['Boca abajo, manos bajo los hombros', 'Eleva el pecho suavemente', 'Hombros lejos de las orejas'], 'Forzar la espalda baja'],
  'Estiramiento de cadera (zancada baja)': [['Zancada con rodilla trasera en el suelo', 'Lleva la cadera al frente', 'Mantén 20-30 s'], 'Arquear la espalda'],
  'Estiramiento de glúteo (figura 4)': [['Boca arriba, tobillo sobre la rodilla contraria', 'Acerca la pierna al pecho', 'Mantén 20-30 s'], 'Levantar la cabeza y tensar el cuello'],
  'Estiramiento de pantorrilla': [['Manos en la pared, una pierna atrás', 'Talón trasero en el suelo', 'Mantén 20-30 s'], 'Despegar el talón'],
  'Estiramiento de cuello': [['Inclina la cabeza a un lado', 'Suave, sin jalar', 'Mantén 15-20 s por lado'], 'Girar el cuello en círculos rápidos'],
  'Respiración y relajación': [['Inhala por la nariz 4 s', 'Exhala 6 s', 'Repite 5 veces'], 'Respirar rápido'],
  'Rotación de columna acostado': [['Boca arriba, rodillas flexionadas', 'Deja caer las rodillas a un lado', 'Hombros en el suelo'], 'Despegar los hombros'],
  'Sentadilla profunda sostenida': [['Baja a sentadilla profunda', 'Sujétate si lo necesitas', 'Mantén 20-30 s'], 'Despegar los talones'],
  'Sentadilla con banda': [['Pisa la banda', 'Mantén tensión arriba', 'Baja controlado'], 'Aflojar la banda arriba'],
  'Press de pecho con banda': [['Banda por la espalda', 'Empuja al frente', 'Regresa controlado'], 'Soltar la banda de golpe'],
  'Remo con banda': [['Brazos al frente', 'Jala al abdomen', 'Junta omóplatos'], 'Encoger los hombros'],
  'Jalón con banda': [['Banda anclada arriba', 'Jala al pecho', 'Sube lento'], 'Jalar detrás del cuello'],
  'Press de hombros con banda': [['Pisa la banda', 'Empuja arriba', 'Abdomen firme'], 'Arquear la espalda'],
  'Curl de bíceps con banda': [['Pisa la banda', 'Codos quietos', 'Baja lento'], 'Mover los codos'],
  'Caminata lateral con banda': [['Banda arriba de las rodillas', 'Media sentadilla', 'Pasos laterales'], 'Juntar las rodillas'],
  'Puente de glúteo con banda': [['Banda arriba de las rodillas', 'Sube la cadera', 'Rodillas un poco abiertas'], 'Juntar las rodillas'],
  'Pallof press con banda': [['Banda anclada a un lado', 'Empuja al frente', 'No dejes que el tronco gire'], 'Girar hacia la banda']
};
function cxCues(name) {
  const c = CX_CUES[name];
  if (c) return { cues: c[0], mistake: c[1] };
  const lib = exByName(name);
  if (lib && lib.grp) {
    const walk = /camin|marcha|senderismo|golf/i.test(name);
    return {
      cues: (lib.s || []).slice(0, 3).concat(walk ? ['Ritmo en el que puedas hablar'] : ['Ritmo constante y postura relajada']).slice(0, 3),
      mistake: walk ? 'Salir demasiado rápido y cansarte antes de terminar' : 'Empezar muy fuerte sin calentar'
    };
  }
  if (lib && lib.m === 'Movilidad') return { cues: (lib.s || []).slice(0, 3), mistake: 'Hacer rebotes o forzar el estiramiento' };
  if (lib) return { cues: (lib.s || []).slice(0, 3), mistake: 'Perder la técnica por usar demasiado peso o velocidad' };
  return { cues: ['Haz el movimiento controlado', 'Respira constante', 'Detente si algo duele'], mistake: 'Hacerlo con prisa' };
}

/* ---------- utilidades ---------- */
const cxByName = (n) => exByName(n);
function cxFirst(names, cfg, used) {
  for (const n of names) { const e = cxByName(n); if (e && cxUsable(e, cfg) && !(used && used.has(n))) return e; }
  return null;
}
function cxWorkSec(e) {
  if (e.type === 'reps' && positive(e.repSec)) return positive(e.repSec);
  if (e.type === 'time' || e.type === 'rounds') return positive(e.time) || 30;
  if (e.type === 'distance') return positive(e.time) || (positive(e.dist) / 1000 * 600) || 60;
  const m = String(e.reps || '').match(/\d+(\.\d+)?/g);
  const reps = m ? m.map(Number).reduce((a, b) => a + b, 0) / m.length : 10;
  return Math.max(10, Math.round(reps * (e.secPerRep || 3.5)));
}
function cxExSec(e) { const s = Math.max(1, Math.round(num(e.sets, 1))); return s * cxWorkSec(e) + Math.max(0, s - 1) * positive(e.rest) + positive(e.transition); }
function cxPhaseSec(list) { return (list || []).reduce((a, e) => a + cxExSec(e), 0); }
function cxSessionSeconds(r) {
  return cxPhaseSec(r.warmupItems) + cxPhaseSec(r.exercises) + cxPhaseSec(r.finisherItems) + cxPhaseSec(r.cooldownItems);
}
function cxSessionKcal(r) {
  const w = num(S.profile.weight, 63);
  let k = 0;
  const add = (list, metOverride) => (list || []).forEach(e => {
    const s = Math.max(1, Math.round(num(e.sets, 1)));
    const met = metOverride || exerciseMet(e.name);
    k += estimateKcal(met, s * cxWorkSec(e) / 60, w);
    k += estimateKcal(Math.min(met, 2.5), Math.max(0, s - 1) * positive(e.rest) / 60, w);
  });
  add(r.warmupItems, 3.5); add(r.exercises); add(r.finisherItems); add(r.cooldownItems, 2.3);
  return Math.round(k);
}
const cxMin = (sec) => Math.max(1, Math.round(sec / 60));
function cxPhases(minutes) {
  if (minutes <= 10) return { warm: 1, cool: 1 };
  if (minutes <= 15) return { warm: 3, cool: 2 };
  if (minutes <= 20) return { warm: 3, cool: 3 };
  if (minutes <= 30) return { warm: 5, cool: 3 };
  if (minutes <= 45) return { warm: 6, cool: 5 };
  if (minutes <= 60) return { warm: 8, cool: 7 };
  if (minutes <= 75) return { warm: 9, cool: 8 };
  return { warm: 10, cool: 10 };
}
function cxItem(name, o = {}) {
  const e = cxByName(name);
  const type = o.type || (e && e.lt) || 'time';
  const it = { name, type, sets: o.sets || 1, reps: o.reps || '', kg: 0, rest: o.rest ?? 0, time: o.time || 0, notes: o.notes || '' };
  if (type === 'time' || type === 'rounds') it.timeUnit = it.time >= 60 && it.time % 60 === 0 ? 'min' : 's';
  if (o.dist) { it.dist = o.dist; it.distUnit = 'm'; }
  return it;
}

/* ---------- caminata y cardio: ritmo, distancia, pasos ---------- */
const CX_PACE = {
  'Caminar': [4.8, 110], 'Caminar en la playa': [4.3, 105], 'Caminar en arena': [3.8, 100], 'Caminar con pendiente': [4.5, 108],
  'Caminar cargando mochila': [4.5, 108], 'Marcha nórdica': [5.5, 118], 'Caminata rápida': [6.0, 125], 'Caminadora inclinada': [5.0, 112],
  'Trotar': [7.5, 155], 'Trotar en la playa': [7.0, 150], 'Carrera': [9.5, 165], 'Correr en la playa / arena': [8.0, 158], 'Correr en caminadora': [9.0, 162],
  'Bicicleta de ruta': [20, 0], 'Bicicleta de montaña': [15, 0], 'Ciclismo recreativo': [16, 0], 'Bicicleta al aire libre': [16, 0], 'Bicicleta estática': [20, 0], 'Bicicleta fija (spinning)': [22, 0],
  'Natación en alberca': [2.0, 0], 'Natación': [2.0, 0], 'Natación en el mar': [1.8, 0], 'Senderismo / hiking': [4.0, 105], 'Senderismo con mochila': [3.5, 100],
  'Patinar (patines en línea)': [14, 0], 'Golf (caminando)': [4.5, 105]
};
function cxPaceInfo(name, minutes, cfg) {
  const p = CX_PACE[name] || cxDynamicPace(name); if (!p) return null;
  let kmh = p[0];
  if (cfg && cfg.intensity === 'suave') kmh *= 0.9;
  if (cfg && cfg.intensity === 'alta' && !cxGentle(cfg)) kmh *= 1.08;
  const km = kmh * minutes / 60;
  const paceMin = 60 / kmh;
  const pm = Math.floor(paceMin), ps = Math.round((paceMin - pm) * 60);
  const steps = p[1] ? Math.round(p[1] * minutes) : 0;
  return { kmh: r1(kmh), km: Math.round(km * 100) / 100, pace: pm + ':' + pad(ps) + ' min/km', steps };
}
function cxPaceText(name, minutes, cfg) {
  const p = cxPaceInfo(name, minutes, cfg); if (!p) return '';
  const bike = /bici|ciclis/i.test(name), swim = /nataci/i.test(name);
  let t = 'Meta: ' + minutes + ' min';
  if (swim) t += ' · ~' + Math.round(p.km * 1000) + ' m';
  else t += ' · ~' + p.km + ' km';
  if (!bike && !swim) t += ' · ritmo ~' + p.pace + ' (' + p.kmh + ' km/h)';
  else t += ' · ~' + p.kmh + ' km/h';
  if (p.steps) t += ' · ~' + p.steps.toLocaleString('es-MX') + ' pasos';
  return t;
}

/* ---------- calentamiento y vuelta a la calma ---------- */
function cxWarmup(kind, cfg, sec) {
  const items = [];
  const knee = cxHas(cfg, 'rodilla') || cxHas(cfg, 'tobillo');
  let left = sec;
  const push = (name, t, notes) => { if (t < 20 || left < 20) return; t = Math.min(t, left); items.push(cxItem(name, { time: t, notes })); left -= t; };
  if (kind === 'caminar') {
    push('Caminar', Math.round(sec * 0.6), 'Empieza muy suave para calentar.');
    push('Calentamiento articular', Math.round(sec * 0.4), 'Tobillos, rodillas y cadera.');
  } else if (kind === 'movilidad') {
    push('Calentamiento articular', Math.round(sec * 0.5));
    push('Gato-vaca', Math.round(sec * 0.25));
    push('Rotación de tronco', left);
  } else {
    push(knee ? 'Caminata rápida' : 'Jumping jacks', Math.round(sec * 0.3), knee ? 'Marcha en tu lugar o camina subiendo poco a poco el ritmo.' : 'Ritmo suave para subir pulsaciones.');
    push('Calentamiento articular', Math.round(sec * 0.3));
    if (kind === 'box') {
      const sh = cxFirst(['Sombra de boxeo'], cfg);
      if (sh) push(sh.n, Math.round(sec * 0.25), 'Sombra suave: guardia, jab y desplazamientos.');
      push('Rotación de tronco', left);
    } else {
      push('Balanceo de piernas', Math.round(sec * 0.2));
      push('Rotación de tronco', left);
    }
  }
  if (left >= 20 && items.length) { items[items.length - 1].time += left; }
  return items;
}
function cxCooldown(kind, cfg, sec) {
  const pools = {
    box: ['Estiramiento de hombros cruzado', 'Estiramiento de pecho en puerta', 'Estiramiento de tríceps', 'Estiramiento de cuádriceps', 'Estiramiento de pantorrilla', 'Estiramiento de cuello', 'Respiración y relajación'],
    piernas: ['Estiramiento de cuádriceps', 'Estiramiento de isquiotibiales', 'Estiramiento de glúteo (figura 4)', 'Estiramiento de cadera (zancada baja)', 'Estiramiento de pantorrilla', 'Respiración y relajación'],
    tren: ['Estiramiento de pecho en puerta', 'Estiramiento de hombros cruzado', 'Estiramiento de tríceps', 'Postura del niño', 'Estiramiento de cuello', 'Respiración y relajación'],
    caminar: ['Estiramiento de pantorrilla', 'Estiramiento de cuádriceps', 'Estiramiento de isquiotibiales', 'Estiramiento de cadera (zancada baja)', 'Respiración y relajación'],
    movilidad: ['Postura del niño', 'Gato-vaca', 'Rotación de columna acostado', 'Respiración y relajación'],
    full: ['Estiramiento de cuádriceps', 'Estiramiento de isquiotibiales', 'Estiramiento de pecho en puerta', 'Estiramiento de hombros cruzado', 'Postura del niño', 'Respiración y relajación']
  };
  let names = (pools[kind] || pools.full).slice();
  if (cxHas(cfg, 'rodilla')) names = names.filter(n => n !== 'Estiramiento de cuádriceps' || true);
  if (cxHas(cfg, 'espalda')) names = names.filter(n => n !== 'Estiramiento de isquiotibiales');
  names = names.filter(n => { const e = cxByName(n); return e && (cxInjuryOk(e, cfg) || n === 'Respiración y relajación'); });
  if (!names.length) names = ['Respiración y relajación'];
  const per = 30;
  const count = clamp(Math.round(sec / per), 2, names.length);
  const each = Math.max(20, Math.round(sec / count / 5) * 5);
  return names.slice(0, count).map(n => cxItem(n, { time: each, notes: /Respiración/.test(n) ? 'Respira lento y baja pulsaciones.' : 'Mantén sin rebotar, 20-30 s por lado.' }));
}

/* ---------- bloque principal: fuerza ---------- */
const CX_PATTERNS = {
  full: ['squat', 'push', 'pull', 'hinge', 'core', 'lunge', 'shoulder', 'core2'],
  piernas: ['squat', 'hinge', 'lunge', 'glute', 'calf', 'squat2', 'core'],
  pecho: ['push', 'push2', 'pull', 'shoulder', 'arms', 'core'],
  espalda: ['pull', 'pull2', 'hinge', 'shoulder', 'arms', 'core'],
  hombro: ['shoulder', 'shoulder2', 'pull', 'push', 'core', 'arms'],
  brazos: ['arms', 'arms2', 'push', 'pull', 'core', 'shoulder'],
  abdomen: ['core', 'core2', 'core3', 'core', 'core2', 'core3'],
  calistenia: ['push', 'squat', 'pull', 'core', 'lunge', 'calis', 'core2']
};
const CX_CANDS = {
  squat: ['Sentadilla goblet', 'Sentadilla con banda', 'Sentadilla libre', 'Sentadilla con barra', 'Sentadilla sumo', 'Sentadilla en pared', 'Puente de glúteo'],
  squat2: ['Sentadilla sumo', 'Sentadilla con banda', 'Sentadilla libre', 'Sentadilla en pared'],
  lunge: ['Zancadas', 'Zancadas con mancuernas', 'Zancadas laterales', 'Step-ups', 'Sentadilla búlgara', 'Puente de glúteo a una pierna', 'Puente de glúteo'],
  hinge: ['Peso muerto rumano', 'Peso muerto a una pierna', 'Puente de glúteo', 'Hip thrust', 'Superman', 'Bird dog'],
  glute: ['Puente de glúteo con banda', 'Puente de glúteo', 'Hip thrust', 'Patada de glúteo', 'Caminata lateral con banda', 'Puente de glúteo a una pierna'],
  calf: ['Elevación de talones (peso corporal)'],
  push: ['Press de banca con mancuernas', 'Lagartijas (flexiones)', 'Press de pecho con banda', 'Lagartijas inclinadas', 'Press inclinado con mancuernas', 'Press de banca con barra'],
  push2: ['Aperturas con mancuernas', 'Lagartijas inclinadas', 'Press inclinado con mancuernas', 'Press de pecho con banda', 'Lagartijas (flexiones)'],
  pull: ['Remo con mancuerna a una mano', 'Remo con banda', 'Remo invertido', 'Dominadas australianas', 'Dominadas', 'Remo con barra', 'Superman'],
  pull2: ['Jalón con banda', 'Dominadas supinas', 'Remo con banda', 'Remo invertido', 'Superman', 'Bird dog'],
  shoulder: ['Press de hombros con mancuernas', 'Press de hombros con banda', 'Pike push-up', 'Elevaciones laterales', 'Press militar con barra'],
  shoulder2: ['Elevaciones laterales', 'Pájaros (deltoide posterior)', 'Elevaciones laterales con banda', 'Caminata lateral con banda', 'Elevaciones frontales'],
  arms: ['Curl de bíceps con mancuernas', 'Curl de bíceps con banda', 'Curl martillo', 'Lagartijas cerradas', 'Fondos en banca'],
  arms2: ['Extensión de tríceps sobre la cabeza', 'Fondos en banca', 'Lagartijas cerradas', 'Patada de tríceps', 'Curl martillo'],
  core: ['Plancha', 'Dead bug', 'Bird dog', 'Plancha lateral'],
  core2: ['Dead bug', 'Bird dog', 'Plancha lateral', 'Toques de talón', 'Pallof press con banda', 'Crunch abdominal'],
  core3: ['Plancha lateral', 'Bird dog', 'Hollow hold', 'Abdominales de boxeador', 'Elevación de piernas', 'Dead bug'],
  calis: ['Bear crawl', 'Cangrejo (crab walk)', 'Dominadas australianas', 'Bird dog']
};
const CX_HOLD = /^(Plancha|Plancha lateral|Hollow hold|Sentadilla en pared|Superman hold|Bear crawl|Cangrejo.*)$/;
function cxPatternOf(name) {
  for (const p in CX_CANDS) if (CX_CANDS[p].includes(name)) return p;
  const e = cxByName(name); if (!e) return 'core';
  return { 'Pecho': 'push', 'Espalda': 'pull', 'Piernas': 'squat', 'Glúteos': 'glute', 'Hombros': 'shoulder', 'Brazos': 'arms', 'Core': 'core', 'Calistenia': 'calis' }[e.m] || 'core';
}
function cxStrengthParams(cfg, pattern) {
  const g = cfg.goal, gentle = cxGentle(cfg), safe = cxSafe();
  let reps = '10-12', rest = 60, tempo = '2-0-2';
  if (g === 'fuerza') { reps = gentle ? '8-10' : '6-8'; rest = gentle ? 90 : 120; tempo = '3-1-1'; }
  else if (g === 'musculo') { reps = gentle ? '10-12' : '8-12'; rest = gentle ? 75 : 90; tempo = '3-0-1'; }
  else if (g === 'bajar' || g === 'resistencia' || g === 'caminar') { reps = '12-15'; rest = g === 'bajar' ? 45 : 40; tempo = '2-0-1'; }
  else if (g === 'box') { reps = '10-12'; rest = 45; tempo = '2-0-1'; }
  if (/^core/.test(pattern)) { rest = Math.min(rest, 45); }
  let sets = gentle ? 3 : cxLevel(cfg) === 'avanzado' ? 4 : 3;
  if (safe) sets = Math.min(sets, 4);
  return { reps, rest, tempo, sets };
}
function cxStrengthEx(name, pattern, cfg, focus) {
  const p = cxStrengthParams(cfg, pattern);
  const rpe = cxBaseRpe(cfg);
  const base = { name, sets: p.sets, kg: 0, rest: p.rest, rpe, tempo: p.tempo, notes: '', focus: focus || 'full', pattern, block: 'principal' };
  if (CX_HOLD.test(name)) {
    const t = cxBeginner(cfg) ? 20 : cxSafe() ? 30 : 40;
    return { ...base, type: 'time', reps: '', time: /Bear crawl|Cangrejo/.test(name) ? 30 : t, timeUnit: 's' };
  }
  const body = ['Peso corporal', 'Sin equipo', 'Barra de dominadas', 'Banda'].includes((cxByName(name) || {}).e);
  let reps = p.reps;
  if (/Dominadas|Fondos/.test(name) && cxBeginner(cfg)) reps = '4-6';
  return { ...base, type: 'reps', reps, notes: body ? 'Movimiento controlado; detente si pierdes la técnica.' : 'Usa un peso cómodo y deja 2 o 3 repeticiones en reserva.' };
}
// Mezcla ejercicios de la biblioteca ampliada (mismo patrón) con los candidatos clásicos.
function cxDiverseLib(pool, limit) {
  const shuffled = qrShuffle(pool);
  const rank = e => (e.eq && e.eq.length ? 0 : 1) + (e.n.includes('(') ? 1 : 0);
  shuffled.sort((a, b) => rank(a) - rank(b));
  const out = [], later = [], seen = new Set();
  for (const e of shuffled) {
    const f = FitIALib.family(e.n);
    if (seen.has(f)) { if (later.length < limit) later.push(e.n); continue; }
    seen.add(f); out.push(e.n);
    if (out.length >= limit) return out;
  }
  return out.concat(later.slice(0, Math.max(0, limit - out.length)));
}
function cxLibFor(p, cfg, limit) {
  const L = window.FitIALib; if (!L || !L.loaded) return [];
  const base = p.replace(/\d$/, '');
  return cxDiverseLib(L.list.filter(e => (e.p === p || e.p === base) && ['fuerza', 'calistenia'].includes(e.t) && cxUsable(e, cfg)), limit || 30);
}
function cxMixLib(cands, p, cfg) {
  const extra = cxLibFor(p, cfg, 30);
  if (!extra.length) return cands;
  const out = [];
  const a = cands.slice(), b = extra.slice();
  while (a.length || b.length) { if (b.length) out.push(b.shift()); if (b.length) out.push(b.shift()); if (a.length) out.push(a.shift()); }
  return [...new Set(out)];
}
function cxStrengthBlock(focuses, cfg, used) {
  const list = [];
  const pats = [];
  focuses.forEach(f => (CX_PATTERNS[f] || CX_PATTERNS.full).forEach(p => { if (!pats.includes(p)) pats.push(p); }));
  const order = pats.length ? pats : CX_PATTERNS.full;
  const maxEx = cfg.minutes <= 15 ? 3 : cfg.minutes <= 30 ? 5 : cfg.minutes <= 45 ? 6 : 7;
  for (let i = 0; list.length < maxEx && i < order.length * 2; i++) {
    const p = order[i % order.length];
    const cands = cxMixLib(CX_CANDS[p] || [], p, cfg);
    const e = cxFirst(qrShuffle(cands.slice(0, 3)).concat(cands.slice(3)), cfg, used);
    if (!e) continue;
    used.add(e.n);
    list.push(cxStrengthEx(e.n, p, cfg, focuses[0]));
  }
  return list;
}

/* ---------- bloque principal: box ---------- */
const CX_COMBOS = [
  ['1', 'jab'], ['1-1', 'doble jab'], ['1-2', 'jab - recto'], ['1-2-3', 'jab - recto - gancho izquierdo'],
  ['1-2-3-2', 'jab - recto - gancho - recto'], ['1-2-5-2', 'jab - recto - uppercut - recto'],
  ['1-2-3-6', 'jab-cross-hook-uppercut'], ['2-3-2', 'recto - gancho - recto'],
  ['1-6-3-2', 'jab - uppercut - gancho - recto'], ['3-4-3', 'gancho izquierdo - gancho derecho - gancho izquierdo'],
  ['1-2 + slip + 2', 'jab - recto, slip y recto'], ['1-2 + salida lateral', 'jab - recto y salida lateral']
];
const cxComboText = (c) => c[0] + ' (' + c[1] + ')';
function cxRoundLen(cfg) {
  const lv = cxLevel(cfg);
  let t = lv === 'principiante' ? 60 : lv === 'intermedio' ? 90 : 120;
  if (cxSafe()) t = Math.min(t, 120);
  if (cfg.intensity === 'suave') t = Math.min(t, 90);
  return t;
}
function cxBoxBlock(cfg, used, budgetSec) {
  const list = [];
  const gentle = cxGentle(cfg);
  const round = cxRoundLen(cfg);
  const rest = gentle ? 60 : 45;
  const tech = cfg.goal === 'box';
  const rpe = Math.min(tech ? cxBaseRpe(cfg) : cxBaseRpe(cfg) + (cfg.intensity === 'alta' ? 1 : 0), cxRpeCap(cfg));
  const bag = cxFirst(['Costal por rounds', 'Costal (saco pesado)'], cfg);
  const mk = (name, o) => ({ name, type: 'rounds', sets: o.sets, reps: '', kg: 0, time: o.time || round, timeUnit: 's', rest: o.rest ?? rest, rpe: o.rpe ?? rpe, notes: o.notes || '', combos: o.combos || null, focus: 'box', block: 'principal', drill: o.drill || '' });
  // sombra técnica
  const shadow = cxFirst(['Sombra de boxeo', 'Sombra con desplazamientos'], cfg);
  if (shadow) { used.add(shadow.n); list.push(mk(shadow.n, { sets: 1, combos: [CX_COMBOS[0], CX_COMBOS[2]], notes: 'Sombra técnica: guardia arriba y regresa a ella después de cada golpe.', drill: 'sombra' })); }
  // rounds de costal o sombra con combinaciones
  const comboSets = tech ? [CX_COMBOS[2], CX_COMBOS[3], CX_COMBOS[4], CX_COMBOS[6], CX_COMBOS[5], CX_COMBOS[8]] : [CX_COMBOS[2], CX_COMBOS[3], CX_COMBOS[6], CX_COMBOS[7], CX_COMBOS[10], CX_COMBOS[11]];
  const roundsTarget = clamp(Math.floor((budgetSec * (bag ? 0.5 : 0.4)) / (round + rest)), 2, cxSafe() ? 6 : 8);
  const mainName = bag ? bag.n : (cxFirst(['Sombra con desplazamientos', 'Sombra de boxeo'], cfg) || { n: 'Sombra de boxeo' }).n;
  used.add(mainName);
  list.push(mk(mainName, { sets: roundsTarget, combos: comboSets.slice(0, Math.max(2, roundsTarget)), notes: bag ? 'Un combo principal por round. Muévete alrededor del costal y mantén la guardia.' : 'Sin costal: haz las combinaciones en sombra con desplazamientos.', drill: 'combos' }));
  // defensa
  const def = [];
  ['Esquivas y slips', 'Defensa con bloqueos', 'Footwork de boxeo'].forEach(n => { const e = cxByName(n); if (e && cxUsable(e, cfg)) def.push(e.n); });
  if (def.length) {
    const n = tech ? Math.min(2, def.length) : 1;
    for (let i = 0; i < n; i++) { used.add(def[i]); list.push(mk(def[i], { sets: tech ? 2 : 1, time: Math.min(round, 90), combos: i === 0 ? [['slip + 2', 'slip y contragolpe recto'], ['bloqueo + 1-2', 'bloqueo y 1-2']] : null, notes: 'Defensa: mueve la cabeza o bloquea y responde con un contragolpe. Solo técnica, nunca sparring.', drill: 'defensa' })); }
  }
  // técnica de golpe
  if (tech || cfg.minutes >= 45) {
    const up = cxFirst(['Uppercut', 'Jab-recto (1-2)', 'Golpes al aire con mancuernas ligeras'], cfg, used);
    if (up) { used.add(up.n); list.push(mk(up.n, { sets: 2, time: Math.min(round, 90), notes: 'Repite despacio cuidando la técnica y luego a velocidad normal.', drill: 'tecnica' })); }
  }
  return list;
}

/* ---------- bloque principal: caminar / cardio / aire libre ---------- */
const CX_WALK_SESSIONS = new WeakMap();
function cxWalkOptions(cfg) {
  if (!window.FitIALib || !FitIALib.loaded) return [];
  const place = cfg.walkPlace || 'auto';
  const treadmill = (cfg.equip || []).includes('caminadora');
  if (place === 'playa') return ['Caminar en la playa'];
  if (place === 'senderismo') return ['Senderismo / hiking'];
  let pool = FitIALib.list.filter(e => e.t === 'caminar' && cxUsable(e, cfg));
  pool = pool.filter(e => !/nocturna|matutina|después de comer|con amigos|escuchando música|hacia atrás|chaleco/.test(e.n));
  if (cxGentle(cfg) || cfg.intensity === 'suave') pool = pool.filter(e => !/escalones/.test(e.n));
  if (place === 'arena') pool = pool.filter(e => /arena/.test(e.n));
  else if (place === 'inclinada') {
    pool = pool.filter(e => /subida|inclinación|cuestas/.test(e.n));
    if (treadmill) pool = pool.filter(e => e.eq.includes('caminadora'));
  }
  else if (place === 'aire') pool = pool.filter(e => !e.eq.length && !/pasillo/.test(e.n));
  else if (place === 'interiores') pool = pool.filter(e => e.eq.includes('caminadora') || /pasillo/.test(e.n));
  else if (place === 'caminadora') pool = pool.filter(e => e.eq.includes('caminadora'));
  else {
    // Mantiene un solo entorno durante la sesión.
    let key = JSON.stringify([cfg.minutes, cfg.focus, cfg.equip, cfg.walkPlace, cfg.goal]);
    let env = CX_WALK_MEMORY.get(key);
    if (!env || Date.now() - env.t > 1500) {
      env = { treadmill: treadmill && Math.random() < 0.5, t: Date.now() };
      if (CX_WALK_MEMORY.size > 30) CX_WALK_MEMORY.clear();
      CX_WALK_MEMORY.set(key, env);
    }
    env.t = Date.now();
    pool = pool.filter(e => env.treadmill ? e.eq.includes('caminadora') : (!e.eq.length && !/pasillo/.test(e.n)));
  }
  const continuous = pool.filter(e => !/intervalos/.test(e.n));
  const chosen = cxGentle(cfg) || cfg.intensity === 'suave' ? continuous.filter(e => !/Caminata rápida/.test(e.n)) : continuous;
  return qrShuffle(chosen.length ? chosen : continuous).map(e => e.n);
}
const CX_WALK_MEMORY = new Map();
function cxNewWalk(cfg, exclude = []) {
  const opts = cxWalkOptions(cfg).filter(n => cxByName(n) && cxUsable(cxByName(n), cfg) && !exclude.includes(n));
  if (!opts.length) return null;
  const fams = new Set(exclude.map(n => FitIALib.family(n)));
  return opts.find(n => !fams.has(FitIALib.family(n))) || opts[0];
}
function cxDynamicPace(name) {
  const e = cxByName(name);
  if (!e || !e.xl) return null;
  const n = norm(name);
  if (e.t === 'caminar') {
    if (/rapida/.test(n)) return [6,125];
    if (/subida|inclinacion|cuestas/.test(n)) return [4.5,108];
    if (/arena/.test(n)) return [3.8,100];
    if (/hacia atras/.test(n)) return [3.5,90];
    if (/bastones/.test(n)) return [5.5,118];
    return [4.8,110];
  }
  if (e.m === 'Cardio' && e.t === 'cardio') {
    if (/bici/.test(n)) return [20,0];
    if (/trote/.test(n)) return [7.5,155];
    if (/carrera/.test(n)) return [9,162];
  }
  return null;
}

function cxWalkChoice(cfg) {
  if (window.FitIALib && FitIALib.loaded && !['playa', 'senderismo'].includes(cfg.walkPlace || 'auto')) {
    const n = cxNewWalk(cfg);
    if (n) return n;
  }
  const beach = cxFirst(['Caminar en la playa'], cfg);
  if (cfg.walkPlace === 'playa' && beach) return beach.n;
  if (cfg.walkPlace === 'arena') { const a = cxFirst(['Caminar en arena'], cfg); if (a) return a.n; }
  if (cfg.walkPlace === 'inclinada') { const a = cxFirst(['Caminar con pendiente', 'Caminadora inclinada'], cfg); if (a) return a.n; }
  if (cfg.walkPlace === 'senderismo') { const a = cxFirst(['Senderismo / hiking'], cfg); if (a) return a.n; }
  return 'Caminar';
}
function cxWalkBlock(cfg, budgetSec, used, opts = {}) {
  const list = [];
  const gentle = cxGentle(cfg);
  const name = opts.name || cxWalkChoice(cfg);
  used.add(name);
  let mins = Math.max(5, Math.round(budgetSec / 60));
  if (opts.minutes) mins = opts.minutes;
  const intervals = !opts.continuous && (cfg.goal === 'bajar' || cfg.goal === 'resistencia' || cfg.intensity === 'alta' || cfg.walkStyle === 'intervalos') && cfg.walkStyle !== 'continuo' && mins >= 12;
  if (intervals) {
    // intervalos caminar rápido / caminar suave (o caminar-trotar si no es principiante y sin lesión de rodilla)
    const jogOk = !gentle && !cxHas(cfg, 'rodilla') && !cxHas(cfg, 'tobillo') && cfg.intensity !== 'suave';
    const fast = jogOk ? (cxFirst(['Trotar'], cfg) ? 'Trotar' : 'Caminata rápida') : 'Caminata rápida';
    const rounds = clamp(Math.round(mins / (cxGentle(cfg) ? 6 : 4)), 3, cxSafe() ? 6 : 10);
    const fastSec = jogOk ? 60 : 120, slowSec = jogOk ? 120 : 60;
    list.push({ name: fast, type: 'time', sets: rounds, reps: '', kg: 0, time: fastSec, timeUnit: fastSec >= 60 ? 'min' : 's', rest: slowSec, rpe: Math.min(cxBaseRpe(cfg) + 1, cxRpeCap(cfg)), notes: 'Intervalos: ' + fmtDur(fastSec) + ' ' + (jogOk ? 'trotando' : 'caminando rápido') + ' + ' + fmtDur(slowSec) + ' caminando suave (el descanso). ' + cxPaceText(fast, Math.round(rounds * fastSec / 60), cfg), focus: 'caminar', block: 'principal', interval: true });
    const done = rounds * (fastSec + slowSec) - slowSec;
    const remain = Math.round(mins * 60 - done);
    if (remain >= 180) list.push({ name, type: 'time', sets: 1, reps: '', kg: 0, time: remain, timeUnit: 'min', rest: 0, rpe: Math.max(4, cxBaseRpe(cfg) - 1), notes: 'Caminata continua a ritmo cómodo. ' + cxPaceText(name, Math.round(remain / 60), cfg), focus: 'caminar', block: 'principal' });
  } else {
    const sec = mins * 60;
    list.push({ name, type: 'time', sets: 1, reps: '', kg: 0, time: sec, timeUnit: 'min', rest: 0, rpe: cxBaseRpe(cfg), notes: 'Caminata continua. ' + cxPaceText(name, mins, cfg) + '. Ritmo en el que puedas hablar.', focus: 'caminar', block: 'principal' });
  }
  return list;
}
const CX_CARDIO_PREF = ['Caminata rápida', 'Caminar', 'Bicicleta al aire libre', 'Bicicleta de ruta', 'Ciclismo recreativo', 'Senderismo / hiking', 'Natación en alberca', 'Saltar la cuerda', 'Trotar', 'Saltar la cuerda (ritmo lento)', 'Baile', 'Caminar en la playa', 'Marcha nórdica', 'Bicicleta estática'];
const CX_SPORT_PREF = ['Fútbol casual / cascarita', 'Básquetbol', 'Fútbol', 'Voleibol de playa', 'Pádel', 'Tenis', 'Baile', 'Voleibol', 'Bádminton', 'Tenis de mesa', 'Frisbee', 'Yoga'];
function cxCardioBlock(cfg, budgetSec, used, focuses) {
  const list = [];
  const gentle = cxGentle(cfg);
  const pool = EXERCISES.filter(e => e.grp && cxUsable(e, cfg) && !used.has(e.n) && !/Box \(rounds|Kickboxing|Muay/.test(e.n));
  const wantSports = focuses.includes('deportes') && !focuses.includes('aire') && !focuses.includes('airelibre') && !focuses.includes('cardio');
  let prefs = wantSports ? CX_SPORT_PREF : CX_CARDIO_PREF;
  if (focuses.includes('deportes') && focuses.length > 1) prefs = CX_CARDIO_PREF.concat(CX_SPORT_PREF);
  if ((cfg.equip || []).includes('alberca')) prefs = ['Natación en alberca'].concat(prefs);
  if ((cfg.equip || []).includes('bici')) prefs = ['Bicicleta al aire libre'].concat(prefs);
  if (cfg.goal === 'bajar' || cfg.goal === 'caminar') prefs = ['Caminata rápida', 'Caminar', 'Caminar con pendiente'].concat(prefs);
  const ordered = prefs.map(n => pool.find(e => e.n === n)).filter(Boolean).concat(qrShuffle(pool.filter(e => !prefs.includes(e.n))));
  const mins = Math.max(6, Math.round(budgetSec / 60));
  const hiit = focuses.includes('hiit');
  if (hiit) {
    const hi = ['Jumping jacks', 'Rodillas arriba', 'Talones al glúteo', 'Escaladores', 'Mountain climbers', 'Saltos de tijera laterales', 'Skipping', 'Burpee de boxeador', 'Sentadilla libre', 'Plancha con toque de hombro', 'Bear crawl'].map(n => cxByName(n)).filter(e => e && cxUsable(e, cfg) && !used.has(e.n));
    const n = Math.min(hi.length, cfg.minutes <= 20 ? 3 : 5);
    for (let i = 0; i < n; i++) {
      used.add(hi[i].n);
      list.push({ name: hi[i].n, type: CX_HOLD.test(hi[i].n) ? 'time' : 'time', sets: gentle ? 3 : 4, reps: '', kg: 0, time: gentle ? 30 : 40, timeUnit: 's', rest: gentle ? 30 : 20, rpe: cxBaseRpe(cfg), notes: 'Intervalo controlado, sin llegar al agotamiento.', focus: 'hiit', block: 'principal' });
    }
    if (list.length) return list;
  }
  const picks = ordered.slice(0, mins >= 30 && ordered.length > 1 ? 2 : 1);
  picks.forEach((e, i) => {
    used.add(e.n);
    const m = picks.length === 2 ? Math.round(mins * (i === 0 ? 0.6 : 0.4)) : mins;
    const sport = e.grp === 'deporte';
    list.push({ name: e.n, type: 'time', sets: 1, reps: '', kg: 0, time: Math.max(5, m) * 60, timeUnit: 'min', rest: 0, rpe: cxBaseRpe(cfg), notes: (sport ? 'Juega a ritmo moderado, diviértete y toma agua. ' : 'Ritmo moderado: debes poder hablar. ') + cxPaceText(e.n, Math.max(5, m), cfg), focus: sport ? 'deportes' : 'aire', block: 'principal' });
  });
  return list;
}

/* ---------- finalizador ---------- */
function cxFinisher(kind, cfg, sec, used) {
  if (sec < 120) return [];
  const gentle = cxGentle(cfg);
  if (kind === 'box' || kind === 'fuerza' || kind === 'full') {
    const rope = cxFirst(['Saltar la cuerda'], cfg, used);
    if (rope && kind === 'box' && sec >= 180) {
      used.add(rope.n);
      const rounds = clamp(Math.floor(sec / (60 + 30)), 2, cxSafe() ? 4 : 5);
      return [{ name: rope.n, type: 'rounds', sets: rounds, reps: '', kg: 0, time: 60, timeUnit: 'min', rest: 30, rpe: cxBaseRpe(cfg), notes: 'Finalizador: saltos suaves y constantes.', focus: 'box', block: 'final' }];
    }
    const walk = kind !== 'box' && (cfg.goal === 'bajar' || cfg.goal === 'caminar' || cfg.goal === 'resistencia');
    if (walk) {
      const w = cxWalkChoice(cfg);
      const m = Math.max(3, Math.round(sec / 60));
      return [{ name: w, type: 'time', sets: 1, reps: '', kg: 0, time: m * 60, timeUnit: 'min', rest: 0, rpe: Math.max(4, cxBaseRpe(cfg) - 1), notes: 'Finalizador de caminata. ' + cxPaceText(w, m, cfg), focus: 'caminar', block: 'final' }];
    }
    const core = ['Plancha', 'Dead bug', 'Abdominales de boxeador', 'Bird dog', 'Plancha lateral'].map(n => cxByName(n)).filter(e => e && cxUsable(e, cfg) && !used.has(e.n));
    if (!core.length) return [];
    const rounds = clamp(Math.floor(sec / 75), 2, gentle ? 3 : 4);
    return core.slice(0, Math.min(2, core.length)).map(e => { used.add(e.n); const hold = CX_HOLD.test(e.n); return { name: e.n, type: hold ? 'time' : 'reps', sets: rounds, reps: hold ? '' : '12', kg: 0, time: hold ? (gentle ? 20 : 30) : 0, timeUnit: 's', rest: 30, rpe: cxBaseRpe(cfg), notes: 'Finalizador de core, circuito controlado.', focus: 'abdomen', block: 'final' }; });
  }
  if (kind === 'caminar') {
    const core = ['Puente de glúteo', 'Bird dog', 'Sentadilla libre', 'Elevación de talones (peso corporal)', 'Dead bug'].map(n => cxByName(n)).filter(e => e && cxUsable(e, cfg));
    if (!core.length) return [];
    return core.slice(0, 2).map(e => ({ name: e.n, type: 'reps', sets: 2, reps: '12', kg: 0, rest: 30, rpe: Math.max(4, cxBaseRpe(cfg) - 1), notes: 'Movilidad y fuerza suave después de caminar.', focus: 'full', block: 'final' }));
  }
  return [];
}

/* ---------- movilidad (objetivo movilidad) ---------- */
function cxMobilityBlock(cfg, budgetSec, used) {
  const names = ['Gato-vaca', 'Rotación de tronco', 'Balanceo de piernas', 'Sentadilla profunda sostenida', 'Estiramiento de cadera (zancada baja)', 'Postura del niño', 'Cobra', 'Rotación de columna acostado', 'Estiramiento de isquiotibiales', 'Estiramiento de pecho en puerta', 'Estiramiento de glúteo (figura 4)'];
  const ok = names.map(n => cxByName(n)).filter(e => e && cxInjuryOk(e, cfg) && !(cxHas(cfg, 'rodilla') && /Sentadilla profunda/.test(e.n)));
  const each = 45;
  const count = clamp(Math.floor(budgetSec / (each * 2)), 3, ok.length);
  return ok.slice(0, count).map(e => { used.add(e.n); return { name: e.n, type: 'time', sets: 2, reps: '', kg: 0, time: each, timeUnit: 's', rest: 10, rpe: 4, notes: 'Movimiento lento, sin dolor.', focus: 'movilidad', block: 'principal' }; });
}

/* ---------- ajuste al tiempo ---------- */
function cxFitMain(list, budget, cfg) {
  if (!list.length) return list;
  const total = () => cxPhaseSec(list);
  const maxSets = cxSafe() ? 4 : cxLevel(cfg) === 'avanzado' ? 5 : 4;
  let guard = 0;
  while (total() > budget + 60 && guard++ < 200) {
    const multi = list.filter(e => e.sets > 1 && !e.interval);
    if (multi.length) { multi.sort((a, b) => b.sets - a.sets); multi[0].sets--; continue; }
    const timed = list.filter(e => (e.type === 'time' || e.type === 'distance') && e.time > 300 && e.sets === 1);
    if (timed.length) { timed.sort((a, b) => b.time - a.time); timed[0].time -= 60; continue; }
    const removable = list.filter(e => list.filter(x => x.focus === e.focus).length > 1 || list.length > 3);
    if (removable.length && list.length > 2) { list.splice(list.indexOf(removable[removable.length - 1]), 1); continue; }
    const roundsShort = list.filter(e => e.type === 'rounds' && e.time > 45);
    if (roundsShort.length) { roundsShort[roundsShort.length - 1].time -= 15; continue; }
    break;
  }
  guard = 0;
  while (budget - total() >= 60 && guard++ < 200) {
    const grow = list.filter(e => e.sets < (e.type === 'rounds' ? (cxSafe() ? 6 : 8) : maxSets) && !e.interval && e.sets >= 1 && !(e.type === 'time' && e.time >= 300));
    if (grow.length) { grow.sort((a, b) => a.sets - b.sets); const e = grow[0]; if (cxExSec({ ...e, sets: e.sets + 1 }) - cxExSec(e) <= budget - total() + 30) { e.sets++; continue; } }
    const timed = list.filter(e => (e.type === 'time') && e.sets === 1 && e.time >= 180 && e.time < 60 * 60);
    if (timed.length) { const e = timed[0]; e.time += Math.min(300, Math.max(60, budget - total())); if (e.time > 60 * 60) e.time = 3600; continue; }
    const rnd = list.filter(e => e.type === 'rounds' && e.time < cxRoundLen(cfg) && e.drill === 'combos');
    if (rnd.length && rnd[0].sets * 15 <= budget - total()) { rnd[0].time += 15; continue; }
    break;
  }
  return list;
}

/* ---------- tipo de sesión ---------- */
const CX_STRENGTH_F = ['pecho', 'espalda', 'piernas', 'brazos', 'hombro', 'abdomen', 'full', 'calistenia'];
if(window.FitIAParts)CX_STRENGTH_F.push(...Object.keys(FitIAParts.labels).filter(k=>k.startsWith('bp_')&&k!=='bp_mobility'));
function cxKind(cfg) {
  const f = cfg.focus || [];
  const hasBox = f.includes('box'), hasWalk = f.includes('caminar') || cfg.goal === 'caminar';
  const hasCardio = f.some(x => ['cardio', 'aire', 'airelibre', 'deportes', 'hiit'].includes(x));
  const hasStr = f.some(x => CX_STRENGTH_F.includes(x));
  if (cfg.goal === 'movilidad' && !hasBox) return 'movilidad';
  if (f.length && f.every(x=>x==='bp_mobility')) return 'movilidad';
  if (hasBox && (hasWalk || hasCardio || hasStr)) return 'mixto-box';
  if (hasBox) return 'box';
  if (hasWalk && (hasStr || hasCardio)) return 'mixto-caminar';
  if (hasWalk) return 'caminar';
  if (hasStr && hasCardio) return 'mixto-caminar';
  if (hasCardio) return 'cardio';
  return 'fuerza';
}
function cxKindLabel(kind, cfg) {
  const f = (cfg.focus || []).map(x => plain(lbl(CX_FOCUS, x)));
  if (kind === 'box') return 'Box';
  if (kind === 'caminar') return 'Caminata';
  if (kind === 'cardio') return f.join(' + ') || 'Cardio';
  if (kind === 'movilidad') return 'Movilidad';
  return f.join(' + ') || 'Full body';
}

/* ---------- generador local ---------- */
/* ---------- generador local con tiempos reales ---------- */
function cxIsEndurance(e) {
  if (!e || e.type === 'rounds' || e.type === 'reps') return false;
  if (e.focus === 'hiit' || e.focus === 'movilidad') return false;
  const lib = cxByName(e.name) || {};
  return !!(e.continuous || e.interval || lib.grp || CX_PACE[e.name] || ['caminar', 'aire', 'deportes'].includes(e.focus));
}
const cxAdjustable = (e) => cxIsEndurance(e) && !e.interval && Math.round(num(e.sets, 1)) === 1;
function cxCat(e) {
  const lib = cxByName(e.name) || {};
  if (e.type === 'rounds' || e.focus === 'box' || lib.m === 'Boxeo') return 'box';
  if (e.focus === 'hiit') return 'hiit';
  if (e.focus === 'movilidad') return 'movilidad';
  if (cxIsEndurance(e)) return /camin|senderismo|marcha/i.test(e.name) ? 'walk' : 'cardio';
  return 'strength';
}
function cxSyncNotes(e, cfg) {
  if (!cxAdjustable(e)) return;
  if (e.baseNote == null) e.baseNote = String(e.notes || '').replace(/\s*Meta:[\s\S]*$/, '').trim();
  e.notes = (e.baseNote + ' ' + cxPaceText(e.name, Math.max(1, Math.round(cxWorkSec(e) / 60)), cfg)).trim();
}
function cxCardioNames(cfg) {
  const f = cfg.focus || [];
  let p = [];
  if ((cfg.equip || []).includes('alberca')) p.push('Natación en alberca');
  if ((cfg.equip || []).includes('bici')) p.push('Bicicleta al aire libre', 'Ciclismo recreativo');
  if (f.includes('deportes')) p = p.concat(CX_SPORT_PREF);
  p = p.concat(['Caminata rápida', 'Marcha nórdica', 'Baile', 'Caminar', 'Caminar con pendiente']);
  // Máquinas y cardio de la biblioteca ampliada, solo si tienes ese material.
  if (window.FitIALib && FitIALib.loaded && (cfg.equip || []).some(k => ['caminadora', 'bici', 'eliptica', 'remo', 'escaladora', 'cuerda'].includes(k))) {
    p = FitIALib.list.filter(e => e.t === 'cardio' && e.eq.length && e.eq.every(k => (cfg.equip || []).includes(k)) && !/sprint|doble|intenso|intervalos/i.test(e.n)).map(e => e.n).concat(p);
  }
  return [...new Set(p)].filter(n => { const e = cxByName(n); return e && cxUsable(e, cfg); });
}
let cxCurrentWalk = [];
function cxEndItem(cfg, type, seconds, block = 'principal', index = 0) {
  let names;
  if (type === 'cardio' || type === 'hiit') names = cxCardioNames(cfg);
  else names = [cxNewWalk(cfg, cxCurrentWalk) || cxWalkChoice(cfg), 'Caminar', 'Caminata rápida', 'Marcha nórdica'].filter(n => { const e = cxByName(n); return e && cxUsable(e, cfg); });
  if (!names.length) names = cxCardioNames(cfg).concat(['Respiración y relajación']);
  // La caminata elegida se conserva; el cardio alterna actividades.
  const name = (type === 'cardio' || type === 'hiit') ? names[index % Math.min(names.length, 3)] : names[0];
  const walking = /camin|senderismo|marcha/i.test(name);
  const lib = cxByName(name) || {};
  const e = { name, type: 'time', sets: 1, reps: '', kg: 0, time: Math.max(10, Math.round(seconds - 40)), timeUnit: 's', rest: 0,
    rpe: clamp(cxBaseRpe(cfg) - (walking ? 1 : 0), 3, cxRpeCap(cfg)), focus: walking ? 'caminar' : lib.grp === 'deporte' ? 'deportes' : 'aire',
    block, transition: 40, continuous: true, baseNote: walking ? 'Caminata continua a ritmo en el que puedas hablar.' : 'Ritmo moderado: debes poder hablar.' };
  cxSyncNotes(e, cfg);
  return e;
}
function cxSegments(cfg, kind) {
  const f = cfg.focus || [], m = cfg.minutes;
  const str = f.some(x => CX_STRENGTH_F.includes(x));
  const walk = f.includes('caminar') || cfg.goal === 'caminar';
  const cardio = f.some(x => ['cardio', 'aire', 'airelibre', 'deportes', 'hiit'].includes(x));
  const cardType = f.includes('hiit') ? 'hiit' : 'cardio';
  const end = walk ? 'walk' : cardio ? cardType : 'walk';
  const seg = [];
  const add = (type, weight, final = false) => seg.push({ type, weight, final });
  if (kind === 'caminar') add('walk', 1);
  else if (kind === 'cardio') {
    if (f.includes('hiit')) {
      if (m >= 45) { add('hiit', 0.5); add('cardio', 0.5); }
      else add('hiit', 1);
    } else add('cardio', 1);
  } else if (kind === 'movilidad') {
    if (m >= 60) { add('movilidad', 0.55); add('walk', 0.45, true); }
    else add('movilidad', 1);
  } else if (kind === 'mixto-box' || kind === 'mixto-caminar') {
    if (kind === 'mixto-box') add('box', walk || cardio ? 4 : 5);
    if (str || kind === 'mixto-caminar' && !cardio && !walk) add('strength', kind === 'mixto-box' ? 3 : (walk || cardio ? 5 : 1));
    if (kind === 'mixto-caminar' && !str && (walk || cardio)) { /* el segundo bloque de cardio se agrega abajo */ }
    if (walk) add('walk', 3.5);
    if (cardio) add(cardType, 3.5);
    if (!seg.length) add('strength', 1);
  } else if (kind === 'box' || kind === 'fuerza') {
    const primary = kind === 'box' ? 'box' : 'strength';
    if (cfg.goal === 'bajar' && m >= 25) { add(primary, 45); add('walk', 25, true); }
    else if (m >= 75) { add(primary, primary === 'box' ? 0.75 : 0.82); add('walk', primary === 'box' ? 0.25 : 0.18, true); }
    else if (m >= 45 && primary === 'box') { add('box', 0.85); add('walk', 0.15, true); }
    else add(primary, 1);
  }
  const sum = seg.reduce((a, s) => a + s.weight, 0) || 1;
  seg.forEach(s => { s.weight /= sum; if (cfg.finisher === false) s.final = false; });
  return seg;
}
function cxSegmentFor(e, segments) {
  const c = cxCat(e);
  let s = segments.find(x => x.type === c);
  if (!s && (c === 'walk' || c === 'cardio')) s = segments.find(x => x.type === 'walk' || x.type === 'cardio');
  if (!s && c === 'strength') s = segments.find(x => x.type === 'hiit');
  return s || null;
}
function cxCandidates(cfg, type) {
  const ok = (names) => [...new Set(names)].filter(n => { const e = cxByName(n); return e && cxUsable(e, cfg); }).map(name => ({ name }));
  const L = window.FitIALib;
  const libT = (types, limit) => (L && L.loaded) ? cxDiverseLib(L.list.filter(e => types.includes(e.t) && cxUsable(e, cfg)), limit) : [];
  if (type === 'box') { const base = ok(['Sombra de boxeo', 'Costal por rounds', 'Footwork de boxeo', 'Esquivas y slips', 'Sombra con desplazamientos', 'Jab-recto (1-2)', 'Defensa con bloqueos', 'Uppercut', 'Saltar la cuerda', 'Golpes al aire con mancuernas ligeras']); libT(['box'], 30).forEach(n => { if (!base.some(x => x.name === n)) base.push({ name: n }); }); return base; }
  if (type === 'hiit') { const base = ok(['Jumping jacks', 'Rodillas arriba', 'Talones al glúteo', 'Escaladores', 'Mountain climbers', 'Saltos de tijera laterales', 'Skipping', 'Sentadilla libre', 'Plancha', 'Dead bug']); libT(['hiit'], 30).forEach(n => { if (!base.some(x => x.name === n)) base.push({ name: n }); }); return base; }
  if (type === 'movilidad') { const base = ['Gato-vaca', 'Rotación de tronco', 'Balanceo de piernas', 'Estiramiento de cadera (zancada baja)', 'Postura del niño', 'Cobra', 'Rotación de columna acostado', 'Estiramiento de isquiotibiales', 'Estiramiento de pecho en puerta', 'Estiramiento de glúteo (figura 4)', 'Bird dog', 'Respiración y relajación'].filter(n => { const e = cxByName(n); return e && cxUsable(e, cfg); }).map(name => ({ name })); libT(['movilidad', 'estiramiento'], 20).forEach(n => { if (!base.some(x => x.name === n)) base.push({ name: n }); }); return base; }
  const fs = (cfg.focus || []).filter(f => CX_STRENGTH_F.includes(f));
  const pats = [];
  (fs.length ? fs : ['full']).forEach(f => (CX_PATTERNS[f] || CX_PATTERNS.full).forEach(p => { if (!pats.includes(p)) pats.push(p); }));
  const collect = (patterns) => {
    const lists = patterns.map(p => { const c = CX_CANDS[p] || []; return qrShuffle(c.slice(0, 3)).concat(c.slice(3)).filter(n => { const e = cxByName(n); return e && cxUsable(e, cfg); }).map(name => ({ name, p })); });
    const out = [];
    for (let j = 0; j < 10; j++) lists.forEach(l => { if (l[j] && !out.some(x => x.name === l[j].name)) out.push(l[j]); });
    return out;
  };
  const primary = collect(pats);
  // Si hay lesiones o un enfoque limitado, completa con otros ejercicios seguros.
  const out = primary.concat(collect(CX_PATTERNS.full).filter(x => !primary.some(y => y.name === x.name)));
  if (L && L.loaded) {
    const pats = [];
    ((cfg.focus || []).filter(f => CX_STRENGTH_F.includes(f)).length ? cfg.focus.filter(f => CX_STRENGTH_F.includes(f)) : ['full']).forEach(f => (CX_PATTERNS[f] || CX_PATTERNS.full).forEach(p => { if (!pats.includes(p)) pats.push(p); }));
    pats.forEach(p => cxLibFor(p, cfg, 8).forEach(n => { if (!out.some(x => x.name === n)) out.push({ name: n, p }); }));
  }
  return out;
}
function cxMakeExercise(cfg, type, remaining, all, block = 'principal') {
  if (remaining < 75) return null;
  const list = all || [];
  if (type === 'walk' || type === 'cardio') {
    if (type === 'walk' && remaining >= 15 * 60 && !list.some(e => e.interval) &&
        cxKind(cfg) === 'caminar' && cfg.walkStyle !== 'continuo' &&
        (cfg.goal === 'bajar' || cfg.goal === 'resistencia' || cfg.intensity === 'alta' || cfg.walkStyle === 'intervalos')) {
      const jog = cxFirst(['Trotar'], cfg);
      const jogOk = !cxGentle(cfg) && !cxHas(cfg, 'rodilla') && !cxHas(cfg, 'tobillo') && cfg.intensity !== 'suave' && jog;
      let fast = jogOk ? jog.n : (cxFirst(['Caminata rápida', 'Caminar'], cfg) || {}).n;
      if (!jogOk && window.FitIALib && FitIALib.loaded && !['playa', 'senderismo'].includes(cfg.walkPlace || 'auto')) {
        const base = cxWalkChoice(cfg);
        const bl = cxByName(base);
        if (bl && bl.xl) {
          const candidates = FitIALib.list.filter(e => e.t === 'caminar' && /intervalos/.test(e.n) && cxUsable(e, cfg) && (bl.eq.includes('caminadora') ? e.eq.includes('caminadora') : !e.eq.length) && (FitIALib.family(e.n) === FitIALib.family(base)));
          if (candidates.length) fast = candidates[0].n;
        }
      }
      if (fast) {
        const fastSec = jogOk ? 60 : 120, slowSec = jogOk ? 120 : 60;
        const rounds = clamp(Math.floor((remaining * 0.4 - 40) / (fastSec + slowSec)), 2, cxSafe() ? 6 : 8);
        return { name: fast, type: 'time', sets: rounds, reps: '', kg: 0, time: fastSec, timeUnit: 's', rest: slowSec, rpe: Math.min(cxBaseRpe(cfg) + 1, cxRpeCap(cfg)),
          notes: 'Intervalos: ' + fmtDur(fastSec) + ' ' + (jogOk ? 'trotando' : 'caminando rápido') + ' + ' + fmtDur(slowSec) + ' caminando suave (el descanso).',
          focus: 'caminar', block, interval: true, transition: 40 };
      }
    }
    // Divide bloques muy largos para tomar agua entre uno y otro.
    let size = remaining;
    if (remaining > 35 * 60 + 120) size = remaining > 65 * 60 ? Math.round(remaining / 3) : Math.round(remaining / 2);
    if (size < 100 && remaining < 100) return null;
    const index = list.filter(cxIsEndurance).length;
    cxCurrentWalk = list.map(x => x.name);
    try { return cxEndItem(cfg, type, size, block, index); } finally { cxCurrentWalk = []; }
  }
  let candidates = cxCandidates(cfg, type);
  if (!candidates.length) return null;
  const famKey = name => window.FitIALib && FitIALib.loaded ? FitIALib.family(name) : name;
  const counts = new Map();
  list.forEach(e => { const k = famKey(e.name); counts.set(k, (counts.get(k) || 0) + 1); });
  if (window.FitIALib && FitIALib.loaded) {
    const max = FitIALib.maxFamily(cfg.minutes);
    const fresh = candidates.filter(c => (counts.get(famKey(c.name)) || 0) < max);
    if (fresh.length) candidates = fresh;
    else if (cfg.minutes < 60) return null;
  }
  let choice = candidates[0], best = Infinity;
  // Entre los menos usados, se alterna con ejercicios de la biblioteca ampliada.
  const order = (window.FitIALib && FitIALib.loaded) ? qrShuffle(candidates) : candidates;
  order.forEach(c => { const n = counts.get(famKey(c.name)) || 0; if (n < best) { best = n; choice = c; } });
  let e;
  if (type === 'box') {
    const round = cxRoundLen(cfg), rest = cxGentle(cfg) ? 60 : 45;
    const sets = Math.min(4, Math.floor((remaining - 40 + rest) / (round + rest)));
    if (sets < 1) return null;
    const boxIndex = list.filter(x => cxCat(x) === 'box').length;
    const combos = [0, 2, 3, 5].map((n, i) => CX_COMBOS[(n + boxIndex + i) % CX_COMBOS.length]);
    e = { name: choice.name, type: 'rounds', sets, reps: '', kg: 0, time: round, timeUnit: 's', rest, rpe: cxBaseRpe(cfg),
      notes: /Esquivas|Defensa|Footwork/.test(choice.name) ? 'Defensa y desplazamientos: solo técnica, nunca sparring.' : /Costal/.test(choice.name) ? 'Muévete alrededor del costal y mantén la guardia.' : 'Técnica controlada: vuelve a la guardia después de cada golpe.',
      combos: /Esquivas|Defensa/.test(choice.name) ? [['slip + 2', 'slip y contragolpe recto'], ['bloqueo + 1-2', 'bloqueo y 1-2']] : combos,
      focus: 'box', block, drill: /Esquivas|Defensa|Footwork/.test(choice.name) ? 'defensa' : 'combos' };
  } else if (type === 'strength') {
    e = cxStrengthEx(choice.name, choice.p, cfg, (cfg.focus || []).find(f => CX_STRENGTH_F.includes(f)) || 'full');
  } else if (type === 'hiit') {
    e = { name: choice.name, type: 'time', sets: cxGentle(cfg) ? 3 : 4, reps: '', kg: 0, time: cxGentle(cfg) ? 30 : 40, timeUnit: 's', rest: 30, rpe: cxBaseRpe(cfg), notes: 'Intervalo controlado, sin llegar al agotamiento.', focus: 'hiit', block };
  } else {
    e = { name: choice.name, type: 'time', sets: 2, reps: '', kg: 0, time: 60, timeUnit: 's', rest: 10, rpe: 4, notes: 'Movimiento lento, sin dolor.', focus: 'movilidad', block };
  }
  e.block = block;
  e.transition = 40;
  e.secPerRep = 3.5;
  while (e.sets > 1 && cxExSec(e) > remaining) e.sets--;
  if (cxExSec(e) > remaining) return null;
  // Evita fragmentos de una sola serie o un solo round; completa con series de bloques existentes o cardio.
  if (e.sets === 1 && list.length) return null;
  return e;
}
function cxFitEdge(items, budget, cfg) {
  items = (items || []).slice();
  while (items.length > 1 && items.length * 60 > budget) {
    const last = items.length - 1;
    items.splice(/Respiración/.test(items[last].name) && items.length > 2 ? last - 1 : last, 1);
  }
  if (!items.length) return items;
  const work = Math.max(items.length * 10, Math.round(budget - items.length * 30));
  const weights = items.map(e => Math.max(15, cxWorkSec(e)));
  let acc = 0;
  const sum = weights.reduce((a, b) => a + b, 0);
  items.forEach((e, i) => {
    const t = i === items.length - 1 ? work - acc : Math.max(10, Math.round(work * weights[i] / sum));
    acc += t;
    e.type = 'time'; e.sets = 1; e.time = t; e.rest = 0; e.transition = 30;
    e.timeUnit = t >= 60 && t % 60 === 0 ? 'min' : 's';
    if (/Mantén sin rebotar/.test(e.notes || '')) e.notes = 'Mantén sin rebotar y cambia de lado a la mitad del tiempo.';
  });
  // Ningún round o ejercicio de box supera 2 minutos seguidos para menores.
  if (cxSafe()) {
    for (let i = 0; i < items.length; i++) {
      const e = items[i];
      if ((cxByName(e.name) || {}).m !== 'Boxeo' || e.time <= 120) continue;
      let extra = e.time - 120;
      e.time = 120; e.timeUnit = 'min';
      const others = items.filter(x => x !== e && (cxByName(x.name) || {}).m !== 'Boxeo');
      if (others.length) { others[0].time += extra; others[0].timeUnit = others[0].time % 60 === 0 ? 'min' : 's'; }
      else {
        items.push({ name: 'Calentamiento articular', type: 'time', sets: 1, reps: '', kg: 0, time: Math.max(10, extra - 30), rest: 0, transition: 30, notes: '' });
      }
    }
  }
  return items;
}
function cxLabelBlocks(r) {
  const cfg = cxNormCfg(r.cfg || {});
  const counts = {};
  let prev = '', run = 0;
  (r.exercises || []).forEach(e => {
    const c = cxCat(e);
    if (c !== prev || run >= 4 && (c === 'strength' || c === 'hiit' || c === 'movilidad')) {
      counts[c] = (counts[c] || 0) + 1;
      run = 0;
    }
    prev = c; run++;
    if (cfg.minutes >= 45 && (c === 'strength' || c === 'hiit')) e.group = 'Circuito ' + counts[c];
    else if (cfg.minutes >= 45 && c === 'box') e.group = 'Bloque de box';
    else if (cfg.minutes >= 45 && (c === 'walk' || c === 'cardio')) e.group = c === 'walk' ? 'Bloque de caminata' : 'Bloque de cardio';
    else delete e.group;
  });
}
function cxFitSession(r, cfg) {
  if (r && r.multi) return mbRefit(r, cfg || r.cfg || {});
  cfg = cxNormCfg(cfg || r.cfg || {});
  const target = cfg.minutes * 60;
  r.timing = 2; r.targetMin = cfg.minutes;
  ['warmupItems', 'exercises', 'finisherItems', 'cooldownItems'].forEach(k => { if (!Array.isArray(r[k])) r[k] = []; });
  const ph = cxPhases(cfg.minutes);
  const kind = r.kind || cxKind(cfg);
  const types = cxEdgeKinds(cfg, kind);
  if (!r.warmupItems.length) r.warmupItems = cxWarmup(types.warm, cfg, ph.warm * 60);
  if (!r.cooldownItems.length) r.cooldownItems = cxCooldown(types.cool, cfg, ph.cool * 60);
  r.warmupItems = cxFitEdge(r.warmupItems, ph.warm * 60, cfg);
  r.cooldownItems = cxFitEdge(r.cooldownItems, ph.cool * 60, cfg);
  const segments = cxSegments(cfg, kind);
  const all = () => r.exercises.concat(r.finisherItems);
  all().forEach(e => {
    e.transition = 40;
    e.secPerRep = 3.5;
    if (cxSafe()) {
      if (e.rpe != null) e.rpe = Math.min(num(e.rpe, 6), 7);
      const boxing = cxCat(e) === 'box';
      if (boxing && (e.type === 'rounds' || e.type === 'time')) e.time = Math.min(positive(e.time) || 60, 120);
      if (!boxing && !e.interval) e.sets = Math.min(Math.max(1, Math.round(num(e.sets, 1))), 4);
      if (e.type === 'rounds') e.sets = Math.min(Math.max(1, Math.round(num(e.sets, 1))), 6);
    }
  });
  const total = () => cxSessionSeconds(r);
  const body = target - cxPhaseSec(r.warmupItems) - cxPhaseSec(r.cooldownItems);
  const actual = (s) => all().filter(e => cxSegmentFor(e, segments) === s).reduce((a, e) => a + cxExSec(e), 0);
  const remove = (list, e) => { const i = list.indexOf(e); if (i >= 0) list.splice(i, 1); };
  const locate = (e) => r.exercises.includes(e) ? r.exercises : r.finisherItems;
  const reduceContinuous = (e, amount) => {
    const current = cxWorkSec(e);
    e.type = 'time';
    e.time = Math.max(10, Math.round(current - amount));
    cxSyncNotes(e, cfg);
  };

  // Recorta primero la parte que más se excede respecto a la estructura elegida.
  let guard = 0;
  while (total() > target && guard++ < 1000) {
    const excess = total() - target;
    const ranked = segments.slice().sort((a, b) => (actual(b) - body * b.weight) - (actual(a) - body * a.weight));
    const extras = all().filter(e => !cxSegmentFor(e, segments));
    let pool = extras.length ? extras : [];
    if (!pool.length) {
      for (const s of ranked) { pool = all().filter(e => cxSegmentFor(e, segments) === s); if (pool.length) break; }
    }
    if (!pool.length) break;
    const continuous = pool.filter(cxAdjustable).sort((a, b) => cxWorkSec(b) - cxWorkSec(a));
    const adjustable = continuous.find(e => cxWorkSec(e) - excess >= 90);
    if (adjustable) { reduceContinuous(adjustable, excess); break; }
    const e = pool[pool.length - 1];
    const same = all().filter(x => cxSegmentFor(x, segments) === cxSegmentFor(e, segments));
    // Si quitarlo deja un hueco grande, reduce series o tiempo gradualmente.
    if (cxAdjustable(e)) {
      if (cxWorkSec(e) > 90) { reduceContinuous(e, Math.min(excess, cxWorkSec(e) - 90)); continue; }
      if (all().length > 1) { remove(locate(e), e); continue; }
      reduceContinuous(e, excess); break;
    }
    const sets = Math.max(1, Math.round(num(e.sets, 1)));
    if (sets > 1) {
      const one = cxWorkSec(e) + positive(e.rest);
      if (one <= excess || same.length === 1) { e.sets = sets - 1; continue; }
      // Quitar una serie aún puede dejarlo dentro del margen inferior.
      if (one - excess <= target * 0.04) { e.sets = sets - 1; continue; }
    }
    if (same.length > 1 || all().length > 1 && !cxSegmentFor(e, segments)) { remove(locate(e), e); continue; }
    // Último ejercicio de un enfoque: reduce también otros bloques.
    const others = all().filter(x => x !== e);
    const otherAdj = others.filter(cxAdjustable).find(x => cxWorkSec(x) > 90);
    if (otherAdj) { reduceContinuous(otherAdj, Math.min(excess, cxWorkSec(otherAdj) - 90)); continue; }
    const multi = others.filter(x => num(x.sets, 1) > 1).sort((a, b) => b.sets - a.sets)[0];
    if (multi) { multi.sets--; continue; }
    if (others.length) { remove(locate(others[others.length - 1]), others[others.length - 1]); continue; }
    if (e.type === 'time' || e.type === 'rounds') { e.time = Math.max(15, Math.round(cxWorkSec(e) - excess)); break; }
    break;
  }

  // Completa con ejercicios, circuitos, rounds o cardio, según el enfoque.
  guard = 0;
  const blocked = new Set();
  while (target - total() >= 75 && guard++ < 300) {
    const remaining = target - total();
    const ranked = segments.filter(s => !blocked.has(s)).sort((a, b) => (body * b.weight - actual(b)) - (body * a.weight - actual(a)));
    if (!ranked.length) break;
    const s = ranked[0];
    const deficit = body * s.weight - actual(s);
    let budget = remaining;
    if (!(s.type === 'walk' || s.type === 'cardio') && deficit > 0) budget = Math.min(remaining, Math.max(deficit, 1));
    if (s.type === 'walk' || s.type === 'cardio') {
      budget = Math.min(remaining, deficit >= 100 ? deficit : remaining);
      // Para el ajuste exacto final, amplía un bloque continuo existente.
      const existing = all().filter(e => cxAdjustable(e) && cxSegmentFor(e, segments) === s).pop();
      if (existing && (budget < 180 || cxWorkSec(existing) < 20 * 60)) {
        existing.type = 'time';
        existing.time = Math.round(cxWorkSec(existing) + budget);
        cxSyncNotes(existing, cfg);
        continue;
      }
    }
    let e = cxMakeExercise(cfg, s.type, budget, all(), s.final ? 'final' : 'principal');
    if (!e && budget < remaining && deficit > 60) {
      // Permite un ejercicio un poco mayor si otro bloque puede compensar; evita pasarse.
      e = cxMakeExercise(cfg, s.type, Math.min(remaining, deficit + 60), all(), s.final ? 'final' : 'principal');
    }
    if (!e) {
      // Antes de abandonar este enfoque, agrega una serie a un ejercicio existente.
      const grow = all().filter(x => cxSegmentFor(x, segments) === s && !cxAdjustable(x) && !x.interval &&
        num(x.sets, 1) < (x.type === 'rounds' ? (cxSafe() ? 6 : 8) : 4) &&
        cxWorkSec(x) + positive(x.rest) <= remaining).sort((a, b) => a.sets - b.sets);
      if (grow.length && deficit > 30) { grow[0].sets = Math.round(num(grow[0].sets, 1)) + 1; continue; }
      blocked.add(s); continue;
    }
    if (s.final) r.finisherItems.push(e);
    else {
      // Conserva el orden de los bloques: principal primero, cardio al final.
      const si = segments.indexOf(s);
      let pos = r.exercises.length;
      while (pos > 0) {
        const ps = cxSegmentFor(r.exercises[pos - 1], segments);
        const pi = ps ? segments.indexOf(ps) : -1;
        if (pi > si) pos--; else break;
      }
      r.exercises.splice(pos, 0, e);
    }
  }

  // Ajuste final exacto sin subir la intensidad.
  let diff = Math.round(target - total());
  if (diff >= 100) {
    const preferred = segments.find(s => s.type === 'walk' || s.type === 'cardio');
    const type = preferred ? preferred.type : segments.some(s => s.type === 'cardio' || s.type === 'hiit') ? 'cardio' : 'walk';
    const dest = cfg.finisher !== false && r.finisherItems.length ? r.finisherItems : r.exercises;
    const existing = all().filter(cxAdjustable).pop();
    if (existing) { existing.type = 'time'; existing.time = Math.round(cxWorkSec(existing) + diff); cxSyncNotes(existing, cfg); }
    else dest.push(cxEndItem(cfg, type, diff, dest === r.finisherItems ? 'final' : 'principal'));
  } else if (diff > 0) {
    const existing = all().filter(cxAdjustable).pop();
    if (existing) { existing.type = 'time'; existing.time = Math.round(cxWorkSec(existing) + diff); cxSyncNotes(existing, cfg); }
    else if (r.cooldownItems.length) { const c = r.cooldownItems[r.cooldownItems.length - 1]; c.time = Math.round(cxWorkSec(c) + diff); c.timeUnit = c.time % 60 === 0 ? 'min' : 's'; }
  } else if (diff < 0) {
    const c = all().filter(cxAdjustable).sort((a, b) => cxWorkSec(b) - cxWorkSec(a))[0];
    if (c && cxWorkSec(c) + diff >= 15) reduceContinuous(c, -diff);
  }
  all().forEach(e => { if (cxAdjustable(e)) cxSyncNotes(e, cfg); });
  cxLabelBlocks(r);
  return cxRefresh(r);
}
function cxEdgeKinds(cfg, kind) {
  const f = cfg.focus || [];
  return {
    warm: kind === 'box' || kind === 'mixto-box' ? 'box' : kind === 'caminar' ? 'caminar' : kind === 'movilidad' ? 'movilidad' : 'full',
    cool: kind === 'box' || kind === 'mixto-box' ? 'box' : kind === 'caminar' || kind === 'cardio' ? 'caminar' : kind === 'movilidad' ? 'movilidad' : f.includes('piernas') ? 'piernas' : f.some(x => ['pecho', 'espalda', 'hombro', 'brazos'].includes(x)) ? 'tren' : 'full'
  };
}
function cxLocal(cfg, opts = {}) {
  cfg = cxNormCfg(cfg);
  if (window.FitIALib) {
    const r = mbBuild(cfg, null, opts);
    if (opts.scale) cxScaleSession(r, opts.scale, cfg);
    return r;
  }
  const kind = cxKind(cfg), ph = cxPhases(cfg.minutes), types = cxEdgeKinds(cfg, kind);
  const warmupItems = cxFitEdge(cxWarmup(types.warm, cfg, ph.warm * 60), ph.warm * 60, cfg);
  const cooldownItems = cxFitEdge(cxCooldown(types.cool, cfg, ph.cool * 60), ph.cool * 60, cfg);
  const r = cxAssemble(cfg, { kind, warmupItems, exercises: [], finisherItems: [], cooldownItems }, 'local');
  cxFitSession(r, cfg);
  if (opts.scale) cxScaleSession(r, opts.scale, cfg);
  return mbEnsure(r);
}

function cxAssemble(cfg, parts, source) {
  const kind = parts.kind;
  const r = {
    id: uid(), quick: true, cx: 1, source, kind, cfg: copyData(cfg), targetMin: cfg.minutes,
    name: '', tag: source === 'ai' ? 'Rutina con IA' : 'Rutina automática',
    warmupItems: parts.warmupItems || [], exercises: parts.exercises || [], finisherItems: parts.finisherItems || [], cooldownItems: parts.cooldownItems || []
  };
  r.name = cxKindLabel(kind, cfg) + ' · ' + cfg.minutes + ' min';
  cxRefresh(r);
  return r;
}
function cxPhaseText(list) {
  return (list || []).map(e => e.name + ' ' + (e.sets > 1 ? e.sets + ' × ' : '') + (e.type==='reps'?e.reps+' reps':fmtDur(e.time))).join(' · ');
}
function cxRefresh(r) {
  (r.exercises || []).concat(r.finisherItems || []).forEach(e => { if ((e.type === 'time' || e.type === 'rounds') && e.time) e.timeUnit = e.time >= 60 && e.time % 60 === 0 ? 'min' : 's'; });
  r.warmupMin = cxMin(cxPhaseSec(r.warmupItems));
  r.cooldownMin = cxMin(cxPhaseSec(r.cooldownItems));
  r.warmup = cxPhaseText(r.warmupItems);
  r.cooldown = cxPhaseText(r.cooldownItems);
  r.estMin = cxMin(cxSessionSeconds(r));
  r.estKcal = cxSessionKcal(r);
  const bag = (r.exercises || []).concat(r.timing === 2 ? (r.finisherItems || []) : []).filter(e => e.type === 'rounds' && (e.focus === 'box' || /costal|sombra|manoplas|esquivas|defensa|footwork|uppercut|jab|gancho/i.test(e.name)));
  if (bag.length) {
    const seq = bag.map(e => ({ name: e.name, sets: Math.max(1, Math.round(num(e.sets, 1))), work: Math.round(cxWorkSec(e)), rest: Math.round(positive(e.rest)), transition: Math.round(positive(e.transition)) }));
    if (cxSafe()) seq.forEach(e => { e.work = Math.min(e.work, 120); });
    const rounds = seq.reduce((a, e) => a + e.sets, 0);
    const work = Math.round(seq.reduce((a, e) => a + e.work * e.sets, 0) / rounds);
    const rest = Math.round(seq.reduce((a, e) => a + e.rest * e.sets, 0) / rounds);
    r.boxing = { rounds, work: clamp(work, 30, cxSafe() ? 120 : 300), rest: clamp(rest, 0, 180), combos: bag.flatMap(e => e.combos || []).map(c => Array.isArray(c) ? c : [String(c), '']).filter((c, i, a) => a.findIndex(x => x[0] === c[0]) === i) };
    if (r.timing === 2) r.boxing.sequence = seq;
  } else delete r.boxing;
  return r;
}
function cxScaleSession(r, k, cfg) {
  if (!k || k === 1) return r;
  const all = (r.exercises || []).concat(r.finisherItems || []);
  all.forEach(e => {
    if (k < 1) {
      if (e.sets > 1) e.sets = Math.max(1, Math.round(e.sets * k));
      else if (e.time) e.time = Math.max(30, Math.round(e.time * k / 15) * 15);
      e.rpe = Math.max(4, (num(e.rpe) || 6) - 1);
    } else {
      if (e.sets > 1 && e.sets < (cxSafe() ? 4 : 5) && e.type !== 'rounds') e.sets += 1;
      else if (e.type === 'rounds' && e.sets < (cxSafe() ? 6 : 8)) e.sets += 1;
      else if (e.time && e.sets === 1) e.time = Math.round(e.time * Math.min(k, 1.25) / 15) * 15;
      if (cfg && cfg.intensity !== 'suave') e.rpe = Math.min(cxRpeCap(cfg), (num(e.rpe) || 6) + (k >= 1.15 ? 1 : 0));
    }
  });
  if (k > 1 && r.kind === 'fuerza') all.forEach(e => { if (e.type === 'reps' && /^\d+$/.test(String(e.reps))) e.reps = String(Math.min(20, num(e.reps) + 1)); });
  if (r.timing === 2) return cxFitSession(r, cxNormCfg(cfg || r.cfg || {}));
  return cxRefresh(r);
}

/* ---------- configuración ---------- */
function cxNormCfg(c) {
  const cfg = { ...(c || {}) };
  cfg.minutes = clamp(Math.round(num(cfg.minutes, 30)) || 30, 5, 120);
  cfg.focus = Array.isArray(cfg.focus) ? [...new Set(cfg.focus.filter(f => CX_FOCUS.some(x => x[0] === f)))] : [];
  if (!cfg.focus.length) cfg.focus = ['full'];
  cfg.equip = Array.isArray(cfg.equip) ? cfg.equip.flatMap(k => k === 'gym' ? ['mancuernas', 'barra', 'banca'] : [k]).filter(k => CX_EQUIP.some(x => x[0] === k)) : [];
  cfg.level = ['principiante', 'intermedio', 'avanzado'].includes(cfg.level) ? cfg.level : (S.profile.level || 'principiante');
  const g = S.goal.type === 'bajar' ? 'bajar' : S.goal.type === 'musculo' ? 'musculo' : 'resistencia';
  cfg.goal = CX_GOALS.some(x => x[0] === cfg.goal) ? cfg.goal : g;
  cfg.intensity = ['suave', 'moderada', 'alta'].includes(cfg.intensity) ? cfg.intensity : 'moderada';
  cfg.injuries = Array.isArray(cfg.injuries) ? cfg.injuries.filter(k => CX_INJ.some(x => x[0] === k)) : [];
  cfg.days = clamp(Math.round(num(cfg.days, 4)) || 4, 1, 6);
  cfg.weekdays = Array.isArray(cfg.weekdays) && cfg.weekdays.length ? cfg.weekdays.filter(d => d >= 0 && d <= 6) : CX_DEFAULT_DAYS[cfg.days].slice();
  cfg.days = cfg.weekdays.length;
  cfg.weeks = cfg.weeks === 8 ? 8 : 4;
  cfg.mode = ['sesion', 'plan'].includes(cfg.mode) ? cfg.mode : 'sesion';
  return cfg;
}

/* ---------- IA: mismas opciones y mismo formato ---------- */
async function cxGenerate(cfg, opts = {}) {
  cfg = cxNormCfg(cfg);
  if (window.FitIALib && !FitIALib.loaded) { try { await FitIALib.load(); } catch (_) {} }
  if (!getKey() || !isOnline()) {
    const r = cxLocal(cfg, opts);
    r.fallback = isOnline() ? 'Sin clave de IA: se creó con el generador sin conexión.' : 'Sin conexión: se creó con el generador sin conexión.';
    return r;
  }
  try {
    const originalAllowed = cxAllowedForAI(cfg);
    const focused = mbFocusedSamples(cfg);
    const allowed = focused.length ? [...new Set(focused.concat(originalAllowed.filter(x=>{
      const e=mbResolve(x.split(' | ')[0]);
      return e && (['Movilidad','Cardio'].includes(e.m)||e.t==='caminar'||cfg.focus.some(f=>FitIAParts.matches(e,f))||(cfg.focus.includes('box')&&e.m==='Boxeo'));
    })))] : originalAllowed;
    const system = SAFETY_SYS + ' Eres entrenador. Crea UNA sesión en español de México. ' + MB_PROMPT +
      'Usa exactamente una variante como máximo de cada movimiento base en cualquier sesión. Respeta equipo, lesiones, nivel e intensidad. Incluye las categorías elegidas y caminata. Los tiempos incluyen descansos y transiciones. No uses ejercicios al fallo ni pesos máximos. En box solo técnica, sombra o costal, nunca sparring. Para adolescentes, principiantes o edad desconocida: RPE máximo 7 y nada extremo. Formato: {"nombre":"...","bloques":[{"id":1,"nombre":"Calentamiento","minutos":3,"ejercicios":["nombre exacto"]}]}';
    const promptHistory=v5History();
    const user = JSON.stringify({
      minutosTotales: cfg.minutes, segundosTotales: cfg.minutes * 60,
      numeroDeBloques: mbCount(cfg.minutes), estructuraBloques: mbPromptBlocks(cfg),
      limites: { seriesMaximas: cxSafe() ? 4 : 5, rpeMaximo: cxRpeCap(cfg), segundosMaximosRound: cxSafe() ? 120 : 180 },
      queEntrenar: cfg.focus.map(f=>window.FitIAParts?FitIAParts.label(f):f), equipo: cfg.equip.length ? cfg.equip : ['peso corporal'], nivel: cxLevel(cfg), objetivo: lbl(CX_GOALS, cfg.goal),
      intensidad: cfg.intensity, lesionesOZonasAEvitar: cfg.injuries, diasPorSemana: cfg.days, edad: num(S.profile.age) || 'desconocida', ejerciciosPermitidos: allowed.filter(x=>!v5Recent(promptHistory,x.split(' | ')[0])), ejerciciosRecientes:v5MemoryReport()
    });
    let timer;
    const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout')), 45000); });
    let txt;
    try { txt = await Promise.race([aiChat([{ role: 'system', content: system }, { role: 'user', content: user }], { json: true, temperature: 0.5 }), timeout]); }
    finally { clearTimeout(timer); }
    const data = parseJSON(txt);
    const r = cxFromAI(data, cfg);
    if (opts.scale) cxScaleSession(r, opts.scale, cfg);
    return r;
  } catch (e) {
    const r = cxLocal(cfg, opts);
    r.fallback = 'La IA no estuvo disponible (sin saldo, sin conexión o respuesta inválida). Se creó con el generador sin conexión.';
    return r;
  }
}
// Lista permitida para la IA: biblioteca original + muestra variada de la ampliada que cumple material, nivel y lesiones.
function cxAllowedForAI(cfg) {
  const base = EXERCISES.filter(e => !e.xl && (cxUsable(e, cfg) || (e.m === 'Movilidad' && cxEquipOk(e, cfg) && cxInjuryOk(e, cfg))));
  const L = window.FitIALib;
  if (!L || !L.loaded) return base.map(e => e.n + ' | ' + e.m + ' | ' + e.e);
  const ok = L.list.filter(e => cxUsable(e, cfg) && (!cxIsGenericInterval(e)) );
  const walks = cxWalkOptions(cfg).map(cxByName).filter(Boolean).slice(0, 24);
  const walkIntervals = L.list.filter(e => e.t === 'caminar' && cfg.walkStyle !== 'continuo' && /intervalos/.test(e.n) && cxUsable(e, cfg) && walks.some(w => L.family(w.n) === L.family(e.n)));
  const pool = ok.filter(e => e.t !== 'caminar');
  const sampled = L.sample(pool, cfg, 320, 2);
  const out = [...new Set(walks.concat(walkIntervals.slice(0, 8), sampled, base))];
  return out.map(e => e.n + ' | ' + e.m + ' | ' + e.e);
}
function cxIsGenericInterval(e) { return e.t === 'caminar' && /intervalos/.test(e.n); }
function cxFromAI(data, cfg) { return mbEnsure(cxFromAILegacy(data, cfg)); }
function cxFromAILegacy(data, cfg) {
  if (window.FitIALib) {
    if (!data || typeof data !== 'object') throw new Error('badjson');
    return mbBuild(cfg, data);
  }
  const base = cxLocal(cfg);
  const safe = cxSafe();
  const conv = (x, block) => {
    if (!x || typeof x !== 'object') return null;
    const e = window.FitIALib ? FitIALib.resolve(x.nombre) : exByName(String(x.nombre || '').trim());
    if (!e) return null;
    if (e.m !== 'Movilidad' && !cxUsable(e, cfg)) return null;
    if (e.m === 'Movilidad' && !cxInjuryOk(e, cfg)) return null;
    const type = ['reps', 'time', 'rounds', 'distance'].includes(x.tipo) ? x.tipo : (e.m === 'Boxeo' ? 'rounds' : e.grp ? 'time' : CX_HOLD.test(e.n) ? 'time' : 'reps');
    const out = { name: e.n, type, sets: clamp(Math.round(num(x.series, 2)) || 1, 1, safe ? 4 : 6), reps: '', kg: 0, rest: clamp(Math.round(num(x.descanso, 45)), safe ? 30 : 15, 150), rpe: clamp(Math.round(num(x.rpe, cxBaseRpe(cfg))) || 6, 3, cxRpeCap(cfg)), notes: typeof x.notas === 'string' ? x.notas.trim().slice(0, 220) : '', focus: e.m === 'Boxeo' ? 'box' : e.grp ? 'aire' : 'full', block };
    if (typeof x.tempo === 'string' && /^[\dx](-[\dx]){1,3}$/i.test(x.tempo.trim())) out.tempo = x.tempo.trim();
    if (type === 'reps') {
      const reps = String(x.reps ?? '10-12').trim();
      out.reps = /^\d{1,2}(\s*-\s*\d{1,2})?$/.test(reps) && reps.split('-').map(Number).every(v => v >= 3 && v <= 20) ? reps : '10-12';
      if (!out.tempo) out.tempo = '2-0-2';
    } else {
      const lim = e.m === 'Boxeo' ? [30, safe ? 120 : 180] : e.grp ? [60, 3600] : [15, safe ? 45 : 60];
      out.time = clamp(Math.round(num(x.segundos, 60)) || 60, lim[0], lim[1]);
      if (type === 'rounds') out.sets = Math.min(out.sets, safe ? 6 : 8);
    }
    if (Array.isArray(x.combos) && x.combos.length) out.combos = x.combos.slice(0, 8).map(c => { const k = CX_COMBOS.find(q => q[0] === String(c).trim()); return k ? k : [String(c).slice(0, 30), comboWords(String(c).slice(0, 30))]; });
    if (e.grp && type === 'time') out.notes = (out.notes ? out.notes + ' ' : '') + cxPaceText(e.n, Math.round(out.time * out.sets / 60), cfg);
    return out;
  };
  const phase = (arr, fallback) => {
    if (!Array.isArray(arr)) return fallback;
    const out = arr.map(x => { const e = window.FitIALib ? FitIALib.resolve((x && x.nombre) || '') : exByName(String((x && x.nombre) || '').trim()); if (!e || !cxInjuryOk(e, cfg)) return null; return cxItem(e.n, { time: clamp(Math.round(num(x.segundos, 40)) || 40, 15, 900) }); }).filter(Boolean);
    return out.length ? out : fallback;
  };
  const main = (Array.isArray(data.ejercicios) ? data.ejercicios : []).slice(0, 40).map(x => conv(x, 'principal')).filter(Boolean);
  const seen = new Set(); const uniq = main.filter(e => !seen.has(e.name) && seen.add(e.name));
  if (!uniq.length) throw new Error('badjson');
  // Si la IA omitió una parte pedida (p. ej. caminata), se completa con el generador local.
  const wantsWalk = (cfg.focus || []).includes('caminar') || cfg.goal === 'caminar';
  const isWalk = (e) => /camin|senderismo|marcha/i.test(e.name);
  const fin = (Array.isArray(data.finalizador) ? data.finalizador : []).slice(0, 10).map(x => conv(x, 'final')).filter(Boolean);
  if (window.FitIALib && FitIALib.loaded) {
    const counts = new Map(), max = FitIALib.maxFamily(cfg.minutes);
    const keep = e => {
      if (isWalk(e) || cxIsEndurance(e)) return true;
      const f = FitIALib.family(e.name), n = counts.get(f) || 0;
      if (n >= max) return false;
      counts.set(f, n + 1); return true;
    };
    const u = uniq.filter(keep), f = fin.filter(keep);
    // Conserva al menos un ejercicio de box si la IA propuso box.
    uniq.splice(0, uniq.length, ...u);
    fin.splice(0, fin.length, ...f);
  }
  if (wantsWalk && !uniq.some(isWalk) && !fin.some(isWalk)) {
    const lw = base.exercises.concat(base.finisherItems).filter(isWalk);
    if (lw.length) fin.push(...lw.map(e => ({ ...e, block: 'final' })));
  }
  if ((cfg.focus || []).includes('box') && !uniq.some(e => (exByName(e.name) || {}).m === 'Boxeo')) throw new Error('nobox');
  const r = cxAssemble(cfg, { kind: base.kind, warmupItems: phase(data.calentamiento, base.warmupItems), exercises: uniq, finisherItems: fin, cooldownItems: phase(data.vueltaALaCalma, base.cooldownItems) }, 'ai');
  if (typeof data.nombre === 'string' && data.nombre.trim()) r.name = data.nombre.trim().slice(0, 80);
  return cxFitSession(r, cfg);
}


/* ---------- v1.9.7: sesiones en muchos bloques con tiempo exacto ---------- */
function mbCount(minutes) {
  const m = Number(minutes) || 30;
  if (m < 8) return 3;
  if (m < 15) return 4;
  if (m < 25) return 5;
  if (m < 40) return 6;
  if (m < 50) return 7;
  if (m < 60) return 8;
  if (m < 70) return 10;
  if (m < 80) return 11;
  if (m < 90) return 12;
  if (m <= 100) return 13;
  return 14;
}
function mbType(e) {
  if (!e) return '';
  if (e.xl) return e.t;
  if (e.m === 'Boxeo') return 'box';
  if (e.m === 'Movilidad') return /estir|postura del niño|respir|cobra/i.test(e.n) ? 'estiramiento' : 'movilidad';
  if (/jumping jacks|burpees|mountain climbers|saltar la cuerda|skipping/i.test(e.n)) return 'hiit';
  if (e.m === 'Cardio' || e.grp) return /camin|marcha|senderismo/i.test(e.n) ? 'caminar' : 'cardio';
  return 'fuerza';
}
const MB_MUSCLES = { pecho:['Pecho'], espalda:['Espalda'], piernas:['Piernas','Glúteos'], brazos:['Brazos'], hombro:['Hombros'], abdomen:['Core'] };
const MB_CACHE = new Map();
function mbPool(cfg) {
  const L = window.FitIALib;
  const key = JSON.stringify([cfg.equip, cfg.level, cfg.injuries, cfg.xlStrict, S.profile.age, S.profile.level, EXERCISES.length]);
  if (MB_CACHE.has(key)) return MB_CACHE.get(key);
  const p = {};
  ['fuerza','calistenia','hiit','cardio','caminar','box','movilidad','estiramiento'].forEach(k => p[k] = []);
  for (const e of EXERCISES) {
    if (!cxUsable(e, cfg)) continue;
    if (L && !L.safeFor(e, cfg)) continue;
    if (/sparring|al fallo|máxim[oa]s? repeticiones|bastones|cosaco|elevación de rodillas colgado|fondos en paralelas/i.test(e.n) && !(/colgado|paralelas/i.test(e.n) && cxEquipOk(e,cfg) && (cfg.equip||[]).includes('dominadas'))) continue;
    const t = mbType(e);
    if (p[t]) p[t].push(e);
  }
  if (MB_CACHE.size > 12) MB_CACHE.clear();
  MB_CACHE.set(key, p);
  return p;
}
function mbDistribute(total, weights) {
  const n = weights.length;
  if (!n) return [];
  const min = total >= n * 2 ? 2 : total >= n ? 1 : 0;
  const rest = total - min * n;
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map(w => rest * w / sum);
  const out = raw.map(x => min + Math.floor(x));
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]);
  for (let i = 0; left > 0; i = (i + 1) % n, left--) out[order[i][1]]++;
  return out;
}
function mbPartCandidates(cfg,focus) {
  const p=mbPool(cfg),P=window.FitIAParts;
  const strength=p.fuerza.concat(p.calistenia);
  if(focus==='bp_mobility')return p.movilidad.concat(p.estiramiento);
  if(['cardio','aire','airelibre'].includes(focus))return [...new Set(p.cardio.filter(e=>!/intervalos|sprint|cuestas/i.test(e.n)).concat(mbWalkList(cfg)))];
  if(focus==='caminar')return mbWalkList(cfg);
  if(focus==='box')return p.box;
  if(focus==='hiit')return p.hiit;
  if(focus==='deportes')return EXERCISES.filter(e=>(e.grp==='deporte'||e.m==='Aire libre y deportes')&&cxUsable(e,cfg)&&(!window.FitIALib||FitIALib.safeFor(e,cfg)));
  if(focus==='calistenia')return strength.filter(e=>window.FitIALib?!FitIALib.reqOf(e).length:true);
  if(focus==='full')return strength.filter(e=>P.matches(e,'bp_full'));
  return strength.filter(e=>P&&P.matches(e,focus));
}
const MB_PART_CACHE=new WeakMap();
function mbPartsAvailable(cfg,focus){
  if(['caminar','cardio','aire','airelibre'].includes(focus))return mbPartCandidates(cfg,focus);
  const pool=mbPool(cfg);
  let c=MB_PART_CACHE.get(pool);
  if(!c){c=new Map();MB_PART_CACHE.set(pool,c);}
  if(!c.has(focus))c.set(focus,mbPartCandidates(cfg,focus));
  return c.get(focus);
}
function mbDetailedBlock(focus,index){
  let type=['a','b','super','c','circuit'][index%5];
  if(focus==='bp_mobility')type='mob';
  else if(['cardio','aire','airelibre','deportes'].includes(focus))type='cardio';
  else if(focus==='caminar')type='walk';
  else if(focus==='box')type='box';
  else if(focus==='hiit')type='hiit';
  return {type,title:'🎯 '+String(window.FitIAParts.label(focus)).replace(/^[^\p{L}]+/u,''),focus};
}
function mbDetailedTemplate(cfg){
  const P=window.FitIAParts,m=cfg.minutes;
  const selected=[...new Set(cfg.focus)];
  let n=mbCount(m);
  const full=selected.includes('bp_full')||selected.includes('full');
  if(full&&m>=30)n=Math.max(n,m>=90?16:m>=60?13:m>=45?11:8);
  const walks=!cfg.wkNoWalk&&(selected.includes('caminar')||cfg.goal==='caminar');
  if(selected.length+2>n)n=Math.min(Math.max(n,Math.min(selected.length+2,Math.floor(m/2))),20);
  const midCount=Math.max(1,n-2);
  const extraWalk=!cfg.wkNoWalk&&!walks&&m>=25&&midCount>selected.length;
  let walkSlots=walks?Math.max(1,Math.min(cfg.goal==='caminar'?Math.ceil(midCount/2):1,midCount-1)):0;
  const other=selected.filter(f=>f!=='caminar');
  if(!other.length)walkSlots=midCount;
  const counters=new Map(),main=[];
  const rotation=Number(cfg.bpOffset)||0;
  const partCount=Math.max(0,midCount-walkSlots-(extraWalk?1:0));
  for(let i=0;i<partCount&&other.length;i++){
    let chosen='';
    for(let attempt=0;attempt<other.length&&!chosen;attempt++){
      const f=other[(i+attempt)%other.length];
      const subs=f==='full'?P.partsOf('bp_full'):f==='deportes'?[f]:P.partsOf(f);
      const available=subs.filter(x=>mbPartsAvailable(cfg,x).length);
      if(!available.length&&mbPartsAvailable(cfg,f).length)available.push(f);
      if(available.length){
        const c=counters.get(f)||0;
        chosen=available[(c+rotation)%available.length];
        counters.set(f,c+1);
      }
    }
    if(!chosen)chosen=other[i%other.length];
    main.push(mbDetailedBlock(chosen,i));
  }
  if(full&&main.length){
    const onlyFull=other.every(f=>f==='full'||f==='bp_full');
    const hasChest=main.some(b=>P.partsOf('pecho').includes(b.focus));
    if(!hasChest){
      const ch=P.partsOf('pecho').find(k=>mbPartsAvailable(cfg,k).length);
      if(ch){
        const idx=onlyFull?0:main.findIndex(b=>P.partsOf('bp_full').includes(b.focus));
        if(idx>=0)main[idx]=mbDetailedBlock(ch,idx);
      }
    }else if(onlyFull&&rotation===0&&!P.partsOf('pecho').includes(main[0].focus)){
      // Conserva el orden cuando hay varias selecciones.
    }
  }
  // Evita que una selección combinada repita la misma zona mientras otra zona seleccionada no aparece.
  const totalWalks=walkSlots+(extraWalk?1:0);
  for(let i=0;i<totalWalks;i++){
    const at=Math.min(main.length,Math.round((i+1)*(main.length+1)/(totalWalks+1)));
    main.splice(at,0,{type:'walk',title:totalWalks>1?'🚶 Caminata '+(i+1):'🚶 Caminata',focus:''});
  }
  const blocks=[{type:'warm',title:'🔥 Calentamiento',focus:''},...main,{type:'cool',title:'🧘 Enfriamiento',focus:''}];
  let mins;
  if(m<=10)mins=mbDistribute(m,blocks.map(b=>['warm','cool'].includes(b.type)?.5:1));
  else{
    const warm=m<=20?2:m<=30?3:m<=45?4:m<=60?5:6;
    const cool=m<=20?2:m<=30?3:m<=60?4:5;
    mins=[warm,...mbDistribute(m-warm-cool,main.map(b=>b.type==='walk'?(walks?1.8:1):1)),cool];
  }
  blocks.forEach((b,i)=>{
    b.id=i+1;b.min=mins[i];b.targeted=1;
    b.count=b.type==='walk'?1:b.min<=2?1:['super','circuit'].includes(b.type)&&b.min>=7?3:2;
  });
  return {cfg,kind:cxKind(cfg),blocks};
}
function mbFocusedSamples(input,limit=8){
  if(!window.FitIAParts||!FitIAParts.active(input))return [];
  const cfg=cxNormCfg(input),out=new Set();
  const focuses=[...new Set(mbTemplate(cfg).blocks.map(b=>b.focus).filter(Boolean))];
  for(const f of focuses){
    const list=mbPartsAvailable(cfg,f),fam=new Set(),chosen=[];
    for(const e of list){
      const family=mbFam(e.n);
      if(fam.has(family))continue;
      fam.add(family);chosen.push(e);
      if(chosen.length>=limit)break;
    }
    if(chosen.length<limit)for(const e of list){if(chosen.length>=limit)break;if(!chosen.includes(e))chosen.push(e);}
    chosen.forEach(e=>out.add(e.n+' | '+FitIAParts.tags(e).map(FitIAParts.label).join(', ')+' | '+e.e));
  }
  return [...out];
}

function mbTemplate(input) {
  if(window.FitIAParts&&(FitIAParts.active(input)||(input&&input.wkWeekly)))return mbDetailedTemplate(cxNormCfg(input));
  const cfg = cxNormCfg(input), f = cfg.focus, kind = cxKind(cfg), m = cfg.minutes;
  const eq = window.FitIALib ? FitIALib.expandEquip(cfg.equip) : cfg.equip;
  const hasBox = f.includes('box') || eq.some(k => ['costal','guantes','manoplas'].includes(k));
  const gentle = cfg.intensity === 'suave';
  const d = [];
  const add = (type, title, pr, focus = '') => d.push({ type, title, pr, focus });
  const boxTitle = n => eq.includes('costal') ? '🥊 Box y costal' + (n > 1 ? ' ' + n : '') : '🥊 Box: técnica y sombra' + (n > 1 ? ' ' + n : '');
  const finish = () => gentle ? add('cardio','🫀 Cardio suave final',9) : add('hiit','⚡ HIIT / finalizador', f.includes('hiit') ? 1 : 9);
  const muscles = f.filter(x => MB_MUSCLES[x] || x === 'calistenia');
  const fm = i => muscles.length ? muscles[i % muscles.length] : '';
  const suffix = i => { const x = fm(i); return x ? ' · ' + plain(lbl(CX_FOCUS,x)) : ''; };

  add('warm','🔥 Calentamiento',0);
  add('act','🔆 Activación',5);
  if (kind === 'caminar') {
    add('walk','🚶 Caminata suave',1);
    add('walk','🚶 Caminata continua',2);
    add('a','💪 Fuerza para caminar',8,'piernas');
    add('walk', gentle || cfg.walkStyle === 'continuo' ? '🚶 Caminata a ritmo constante' : '🚶 Caminata dinámica',3);
    add('core','🎯 Core',7);
    add('walk','🚶 Caminata de resistencia',4);
    add('b','💪 Fuerza complementaria',11);
    add('walk','🚶 Caminata activa',6);
    if (hasBox && f.includes('box')) add('box',boxTitle(1),1);
    add('walk','🚶 Caminata prolongada',9);
    add('walk','🚶 Caminata final',10);
    add('mob','🤸 Movilidad',4);
  } else if (kind === 'movilidad') {
    add('mob','🤸 Movilidad de cadera',1);
    add('mob','🤸 Movilidad de tronco',2);
    add('walk','🚶 Caminata suave',3);
    add('mob','🤸 Movilidad de hombros',6);
    add('core','🎯 Core suave',7);
    add('mob','🤸 Equilibrio y movilidad',8);
    add('walk','🚶 Caminata continua',5);
    add('mob','🤸 Movilidad general',9);
    add('mob','🤸 Estiramientos activos',10);
    add('walk','🚶 Caminata final',11);
    add('mob','🤸 Movilidad final',4);
  } else if (kind === 'box' || kind === 'mixto-box') {
    add('a','💪 Fuerza A' + suffix(0), f.some(x => CX_STRENGTH_F.includes(x)) ? 2 : 7, fm(0));
    add('box','🥊 Box: técnica',1);
    add('box',boxTitle(1),2);
    add('walk','🚶 Caminata',3);
    add('b','💪 Fuerza B' + suffix(1),8,fm(1));
    add('box','🥊 Box: combinaciones',4);
    add('super','🔁 Superserie',10,fm(2));
    add('box','🥊 Box: desplazamiento y defensa',9);
    add('core','🎯 Core',6);
    finish();
    if (kind === 'mixto-box' && f.includes('caminar')) add('walk','🚶 Caminata continua',2);
    else add('walk','🚶 Caminata de recuperación',11);
    add('mob','🤸 Movilidad',5);
  } else if (kind === 'cardio') {
    add('cardio','🫀 Cardio continuo',2);
    add('a','💪 Fuerza A',6);
    add('walk','🚶 Caminata',1);
    add('circuit','🔄 Circuito',3);
    add('cardio','🫀 Cardio variado',7);
    add('walk','🚶 Caminata dinámica',4);
    if (hasBox) add('box',boxTitle(1),5);
    add('core','🎯 Core',8);
    finish();
    add('b','💪 Fuerza B',11);
    add('walk','🚶 Caminata final',9);
    add('mob','🤸 Movilidad',5);
  } else {
    add('a','💪 Fuerza A' + suffix(0),1,fm(0));
    add('b','💪 Fuerza B' + suffix(1),4,fm(1));
    add('walk','🚶 Caminata', kind === 'mixto-caminar' ? 1 : 2);
    add('super','🔁 Superserie' + suffix(2),7,fm(2));
    if (hasBox) add('box',boxTitle(1),5);
    add('c','💪 Fuerza C' + suffix(3),11,fm(3));
    add('circuit','🔄 Circuito',8, f.includes('calistenia') ? 'calistenia' : '');
    add('core','🎯 Core', f.includes('abdomen') ? 1 : 6);
    finish();
    add('walk','🚶 Caminata de recuperación', kind === 'mixto-caminar' ? 3 : 10);
    add('mob','🤸 Movilidad', kind === 'mixto-caminar' ? 5 : 5);
  }
  // Añade bloques para cubrir todas las categorías elegidas cuando se combinan varias.
  if (kind !== 'caminar' && kind !== 'movilidad') {
    muscles.slice(0, 4).forEach((x, i) => {
      const found = d.find(b => b.focus === x);
      if (found) found.pr = Math.min(found.pr, 1 + i * .1);
      else {
        const at = d.findIndex(b => b.type === 'mob');
        d.splice(at < 0 ? d.length : at, 0, { type:'a', title:'💪 Fuerza · ' + plain(lbl(CX_FOCUS,x)), pr:1 + i*.1, focus:x });
      }
    });
    if (f.includes('core') || f.includes('abdomen')) d.filter(b => b.type === 'core').forEach(b => b.pr = 1);
    if (f.includes('hiit')) d.filter(b => b.type === 'hiit').forEach(b => b.pr = 1);
    if (f.some(x => ['cardio','aire','airelibre','deportes'].includes(x))) {
      const at = d.findIndex(b => b.type === 'mob');
      d.splice(at < 0 ? d.length : at, 0, {type:'cardio',title:'🫀 Cardio',pr:1,focus:''});
    }
  }
  add('cool','🧘 Enfriamiento',0);

  const n = mbCount(m);
  let extra = 0;
  while (d.length < n) {
    extra++;
    const at = d.length - 1;
    const item = kind === 'caminar' || extra % 2 === 1
      ? {type:'walk',title:'🚶 Caminata complementaria' + (extra > 1 ? ' ' + extra : ''),pr:20+extra,focus:''}
      : {type:'circuit',title:'🔄 Circuito complementario' + (extra > 2 ? ' ' + extra : ''),pr:20+extra,focus:''};
    d.splice(at,0,item);
  }
  // En sesiones cortas conserva calentamiento, trabajo principal y enfriamiento.
  let selected = new Set(d.map((b,i) => ({b,i})).sort((x,y) => x.b.pr-y.b.pr || x.i-y.i).slice(0,n).map(x => x.i));
  const blocks = d.filter((_,i) => selected.has(i)).map(({pr,...b}) => ({...b}));

  if (m <= 10) {
    const mins = mbDistribute(m, blocks.map(b => b.type === 'warm' || b.type === 'cool' ? .5 : 1));
    // Distribución mínima de 1 minuto para todos.
    blocks.forEach((b,i) => b.min = mins[i]);
  } else {
    const warm = m <= 20 ? 2 : m <= 30 ? 3 : m <= 45 ? 4 : m <= 60 ? 5 : 6;
    const cool = m <= 20 ? 2 : m <= 30 ? 3 : m <= 60 ? 4 : 5;
    blocks[0].min = warm; blocks[blocks.length-1].min = cool;
    const mid = blocks.slice(1,-1);
    const weights = mid.map(b => {
      if (b.type === 'act') return .6;
      if (b.type === 'mob') return kind === 'movilidad' ? 1 : .65;
      if (b.type === 'core') return .8;
      if (b.type === 'walk') return kind === 'caminar' ? 2.5 : 1.35;
      if (b.type === 'hiit') return .85;
      if (['a','b','c'].includes(b.type)) return 1.15;
      if (b.type === 'box') return 1.2;
      return 1;
    });
    const mins = mbDistribute(m-warm-cool,weights);
    mid.forEach((b,i) => b.min=mins[i]);
  }
  blocks.forEach((b,i) => {
    b.id=i+1;
    b.count = b.type === 'walk' ? 1 : b.min <= 2 ? 1 : ['super','circuit'].includes(b.type) && b.min >= 7 ? 3 : 2;
  });
  return {cfg,kind,blocks};
}
const MB_PROMPT = 'Respeta todas las partes elegidas por el usuario. Pecho incluye pecho superior, medio e inferior; Cuerpo completo debe incluir pecho. No omitas ni cambies ninguna parte elegida. Cuando un bloque indique parteDelCuerpo, usa solo ejercicios de esa parte. Divide la sesión en muchos bloques variados. Devuelve SOLO JSON compacto con el campo bloques: [{"id":1,"nombre":"Calentamiento","minutos":3,"ejercicios":["nombre exacto","nombre exacto"]}]. Respeta los id, nombres, orden y ejercicios por bloque de la estructura indicada. Los minutos son enteros y deben sumar exactamente el tiempo total, incluidos calentamiento y enfriamiento. Usa únicamente nombres exactos de ejercicios permitidos y no repitas variantes del mismo movimiento. Nunca repitas un ejercicio ni el mismo movimiento base dentro de una rutina. Evita los ejercicios recientes indicados. Fuerza, calistenia y pesas se prescriben en series por repeticiones (por ejemplo 4 × 10-12 reps, descanso 60-90 s, RPE moderado); usa tiempo solo para planchas e isométricos, cardio, caminata, rounds de box, HIIT, movilidad y estiramientos. Calcula 3-4 segundos por repetición más descansos y ajusta series y ejercicios para llenar cada bloque. Los elementos de ejercicios pueden ser nombres exactos u objetos {nombre,series,reps,descanso,rpe}. ';
function mbPromptBlocks(input) {
  return mbTemplate(input).blocks.map(b => ({id:b.id,nombre:plain(b.title),minutos:b.min,numeroEjercicios:b.count,...(b.targeted&&b.focus?{parteDelCuerpo:FitIAParts.label(b.focus)}:{ })}));
}
function mbFam(name) { return v5Family(name); }
function mbResolve(x) {
  const name = typeof x === 'string' ? x : x && typeof x === 'object' ? (x.nombre || x.name) : '';
  if (!name) return null;
  return window.FitIALib ? FitIALib.resolve(String(name)) : exByName(String(name));
}
function mbSetTime(e, total, cfg) {
  cfg=cfg||cxNormCfg({});
  delete e.repSec;delete e.restRange;delete e.loadHint;
  if(v5IsReps(e))return v5SetReps(e,total,cfg);
  const lib = cxByName(e.name) || {};
  const type = e.mbType || 'a';
  total = Math.max(1,Math.round(total));
  const boxing = lib.m === 'Boxeo';
  const continuous = ['warm','cool','mob','walk','cardio'].includes(type);
  let tr = total >= 45 ? 10 : 0;
  let avail = total-tr;
  let sets=1, rest=0;
  if (!continuous) {
    if (type === 'act') { sets=1; rest=0; }
    else if (type === 'hiit') { sets=clamp(Math.round(avail/55),1,8); rest=20; }
    else if (boxing) { sets=clamp(Math.ceil(avail/(cxSafe()?120:150)),1,20); rest=30; if(sets===1 && avail>=100)sets=2; }
    else { sets=avail>=360?4:avail>=240?3:avail>=85?2:1; rest=(type==='super'||type==='circuit')?15:25; }
  }
  if (boxing) {
    const cap=cxSafe()?120:180;
    while(Math.floor((avail-(sets-1)*rest)/sets)>cap) { sets++; rest=20; }
  }
  if (sets===1) rest=0;
  while(sets>1 && Math.floor((avail-(sets-1)*rest)/sets)<15) { sets--; if(sets===1)rest=0; }
  const work=Math.max(1,Math.floor((avail-(sets-1)*rest)/sets));
  e.type=boxing && !continuous ? 'rounds':'time';
  e.sets=sets; e.time=work; e.rest=rest; e.reps='';
  e.transition=total-(sets*work+(sets-1)*rest);
  delete e.dist; delete e.interval; delete e.continuous; delete e.baseNote;
  e.timeUnit=work>=60 && work%60===0?'min':'s';
  let note=e.mbNote || '';
  if(type==='walk' || type==='cardio') {
    const pace=cxPaceText(e.name,Math.max(1,Math.round(work/60)),cfg);
    if(pace)note=(note?note+' ':'')+pace;
  }
  e.notes=note;
  return e;
}
function mbWalkList(cfg) {
  let names=cxWalkOptions(cfg).map(cxByName).filter(e=>e && cxUsable(e,cfg) && !/bastones/i.test(e.n));
  if(!names.length) {
    const n=cxWalkChoice(cfg), e=cxByName(n);
    if(e && cxUsable(e,cfg))names=[e];
  }
  if(!names.length)names=mbPool(cfg).caminar.slice();
  return names;
}

/* ---------- FitIA v2.0.5: repeticiones e historial de ejercicios ---------- */
let V5_SAVE_TIMER=null;
const V5_CONTEXT=new WeakMap();
const V5_FAM=new Map();
function v5Family(name){
 const n=String(name||'');
 const lib=cxByName(n);
 const f=window.FitIALib?FitIALib.family(n):norm(n);
 if(!lib)return f;
 const t=mbType(lib);
 // Las caminatas distintas son sesiones de cardio diferentes.
 if(t==='caminar')return 'caminata '+norm((lib.base||lib.n).replace(/\s*\([^)]*\)/g,'')).trim();
 return f.replace(/\s+sin carga$/,'').replace(/^elevaciones\b/,'elevacion').trim();
}
function v5Parts(lib){
 if(!lib)return [];
 const p=window.FitIAParts?FitIAParts.tags(lib):[];
 return p.length?p:[lib.m||''];
}
function v5Date(d){
 if(!d)return 0;
 const t=new Date(String(d)+'T12:00:00').getTime();
 return Number.isFinite(t)?t:0;
}
function v5History(excludeId){
 const now=Date.now(),week=7*86400000;
 const records=(Array.isArray(S.exerciseHistory)?S.exerciseHistory:[]).filter(h=>h&&Array.isArray(h.n)).slice();
 const ids=new Set(records.map(h=>h.id));
 const workouts=(S.workouts||[]).slice(-30);
 workouts.forEach((w,i)=>{
   if(!w)return;
   const at=v5Date(w.d);
   if(!at)return;
   if(w.routineId&&ids.has(w.routineId))return;
   records.push({id:w.routineId||('w'+i),at,n:(w.exercises||[]).map(e=>e.name).filter(Boolean)});
 });
 records.sort((a,b)=>b.at-a.at);
 const names=new Set(),fams=new Map(),last=new Set();
 const counts=new Map();
 let first=true;
 for(const h of records){
   if(excludeId&&h.id===excludeId)continue;
   const recent=now-h.at<=week;
   const seen=new Set();
   const allowedParts=new Set();
   const entries=h.n.map(n=>{
     const lib=cxByName(n);
     return {n,parts:v5Parts(lib)};
   });
   entries.forEach(x=>x.parts.forEach(p=>seen.add(p)));
   seen.forEach(p=>{const c=(counts.get(p)||0)+1;counts.set(p,c);if(c<=3)allowedParts.add(p);});
   for(const x of entries){
     if(!recent&&!x.parts.some(p=>allowedParts.has(p)))continue;
     names.add(norm(x.n));
     const f=v5Family(x.n);
     fams.set(f,Math.max(fams.get(f)||0,h.at));
     if(first)last.add(f);
   }
   first=false;
   if(!recent&&counts.size&&records.indexOf(h)>60)break;
 }
 return {names,fams,last};
}
function v5Recent(h,n){
 return !!h&&(h.names.has(norm(n))||h.fams.has(v5Family(n)));
}
function v5Remember(r){
 if(!Array.isArray(S.exerciseHistory))S.exerciseHistory=[];
 const all=mbAll(r).filter(Boolean);
 S.exerciseHistory.push({id:r.id,at:Date.now(),n:all.map(e=>e.name)});
 const cutoff=Date.now()-7*86400000;
 // Conserva la semana y suficientes sesiones para recuperar las tres últimas de cada zona.
 let h=S.exerciseHistory;
 if(h.length>80){
   const old=h.filter(x=>x.at<cutoff);
   const keepOld=new Set(old.slice(-30));
   h=h.filter(x=>x.at>=cutoff||keepOld.has(x));
 }
 // Limita el tamaño de las generaciones repetidas conservando las más recientes.
 if(h.length>120)h=h.slice(-120);
 S.exerciseHistory=h;
 clearTimeout(V5_SAVE_TIMER);
 V5_SAVE_TIMER=setTimeout(()=>{V5_SAVE_TIMER=null;save();},600);
}
function v5IsReps(e){
 const lib=cxByName(e.name)||{};
 const t=lib.n?mbType(lib):'fuerza';
 const b=e.mbType||'a';
 if(lib.m==='Boxeo'||['box','hiit','cardio','caminar','movilidad','estiramiento'].includes(t))return false;
 if(['warm','cool','mob','walk','cardio','box','hiit'].includes(b))return false;
 if(lib.grp)return false;
 const n=norm((lib.base||lib.n||e.name||''));
 const dynamic=/con (rotacion|toque|movimiento)|plancha.* (a|con) .*|plank jacks|dinamica/i.test(n);
 if(/isometr|sostenid|sostén|sosten |hollow.*hold|wall sit|sentadilla en pared|l-sit|l sit|agarre de pinza|vacio abdominal/.test(n))return false;
 if(/^plancha/.test(n)||/plancha (lateral|frontal)/.test(n)){
   return /plancha.* (con toque|con remo|con elevacion|dinamica)|plancha a lagartija|plancha y /.test(n);
 }
 if(/hollow hold|^hollow$/.test(n))return false;
 if(/^(caminar|caminata|carrera|trote|bicicleta estatica|natacion|saltar la cuerda)/.test(n))return false;
 return ['fuerza','calistenia'].includes(t);
}
let V5_WEIGHTS=null,V5_WEIGHT_KEY='';
function v5Weight(lib){
 const ws=S.workouts||[];
 const key=ws.length+'|'+(ws.length?(ws[ws.length-1].d||''):'')+'|'+(ws.length?(ws[ws.length-1].t||''):'');
 if(!V5_WEIGHTS||key!==V5_WEIGHT_KEY){
   V5_WEIGHTS=new Map();V5_WEIGHT_KEY=key;
   ws.slice().sort((a,b)=>String(a.d||'').localeCompare(String(b.d||''))).forEach(w=>(w.exercises||[]).forEach(x=>{
     (x.sets||[]).forEach(s=>{if(s.done&&positive(s.kg)>0)V5_WEIGHTS.set(x.name,positive(s.kg));});
   }));
 }
 return V5_WEIGHTS.get(lib.n)||0;
}
function v5SetReps(e,total,cfg){
 const lib=cxByName(e.name)||{};
 const type=e.mbType||'a';
 total=Math.max(1,Math.round(total));
 const isolation=['Brazos','Hombros','Core'].includes(lib.m)||/elevacion|apertura|curl|extension|aduccion|abduccion|talones|pantorrilla|rotacion externa/.test(norm(lib.n));
 let lo=10,hi=12;
 if(type==='act'){lo=8;hi=10;}
 else if(cfg.goal==='resistencia'&&isolation){lo=12;hi=15;}
 else if(isolation){lo=12;hi=15;}
 else if(cfg.goal==='musculo'&&!cxBeginner(cfg)){lo=8;hi=10;}
 if(lib.m==='Core'||/cuello|cervical|menton/.test(norm(lib.n))){lo=10;hi=12;}
 const pace=/lento|descenso/.test(norm(lib.n))?4:3.5;
 const side=/unilateral|a una mano|a una pierna|lado izquierdo|comenzando por el lado derecho/.test(norm(lib.n||e.name));
 const multiplier=side?2:1;
 const circuit=type==='super'||type==='circuit';
 const preferred=type==='act'?30:circuit?60:isolation?60:75;
 const maxSets=type==='act'?2:(cxSafe()?4:5);
 const options=(type==='act'?[[8,10]]:[[lo,hi],[10,12],[8,10],[12,15]]).filter((x,i,arr)=>arr.findIndex(y=>y[0]===x[0])===i);
 let choice=null;
 options.forEach((o,oi)=>{
   const work=Math.round((o[0]+o[1])/2*pace*multiplier);
   for(let n=1;n<=maxSets;n++){
     const rests=n-1;
     const minRest=type==='act'?30:60;
     const minimum=n*work+rests*minRest+10;
     const ideal=n*work+rests*preferred+10;
     let score=Math.abs(ideal-total)+oi*12;
     if(type!=='act'){
       if(n<3)score+=(3-n)*450;
       if(n===5)score+=100;
     }
     if(minimum>total)score+=2000+(minimum-total)*10;
     if(!choice||score<choice.score)choice={score,n,o,work};
   }
 });
 let sets=choice.n,work=choice.work,rest=0,transition=0;
 lo=choice.o[0];hi=choice.o[1];
 if(type!=='act'&&sets<3&&total>=90){
   const target=total>=150?3:2;
   const per=Math.floor((total-10-(target-1)*45)/target);
   const reps=Math.floor(per/(3*multiplier));
   if(reps>=6){
     sets=target;lo=Math.min(8,reps-1);hi=Math.min(10,reps);
     work=Math.min(per,Math.round((lo+hi)/2*3*multiplier));
   }
 }
 if(work+10>total){
   sets=1;
   lo=Math.max(1,Math.floor((total-Math.min(10,total-1))/(4*multiplier)));
   hi=lo;
   work=Math.max(1,Math.min(total,Math.round(lo*pace*multiplier)));
 }
 if(sets===1){
   transition=total-work;
 }else{
   const available=total-sets*work;
   rest=Math.floor((available-10)/(sets-1));
   rest=clamp(rest,0,type==='act'?45:90);
   transition=total-sets*work-(sets-1)*rest;
 }
 e.type='reps';e.sets=sets;e.reps=lo===hi?String(lo):lo+'-'+hi;
 e.secPerRep=pace*multiplier;
 // Guarda el tiempo exacto por serie para evitar diferencias por redondeo.
 e.repSec=work;
 e.time=0;e.rest=rest;e.transition=transition;
 e.restRange=rest>=60&&rest<90?'60-90 s':rest>0?fmtDur(rest):'';
 delete e.dist;delete e.interval;delete e.continuous;delete e.baseNote;delete e.timeUnit;delete e.repHint;
 const kg=v5Weight(lib);
 e.kg=kg||0;
 const weighted=window.FitIALib?FitIALib.reqOf(lib).some(k=>!['banca','step','trx','dominadas','rodillo','foam','cinturon'].includes(k)):!!(lib.e&&lib.e!=='Peso corporal');
 e.loadHint=kg?'Peso sugerido: '+kg+' kg, según tu último registro':weighted?(cfg.intensity==='suave'?'Carga ligera; deja al menos 3 repeticiones en reserva':'Elige una carga con la que te queden 2-3 repeticiones en reserva'):'Peso corporal; controla cada repetición';
 e.rpe=e.rpe!=null?Math.min(num(e.rpe,cxBaseRpe(cfg)),cxRpeCap(cfg)):cxBaseRpe(cfg);
 e.mbNote=type==='act'?'Activa los músculos con repeticiones suaves.':'Haz cada repetición con control, en unos 3-4 segundos, y detente antes de perder la técnica.';
 e.notes=e.mbNote;
 e.rx=5;
 return e;
}
function v5HistoryCache(){return v5History();}
function v5MemoryReport(){
 const h=v5History();
 return [...h.names].slice(-60);
}

function mbBuild(input, ai = null, opts = {}) {
  const tpl=mbTemplate(input), cfg=tpl.cfg, kind=tpl.kind;
  const pool=mbPool(cfg), blocks=tpl.blocks;
  const walks=mbWalkList(cfg);
  const L=window.FitIALib;
  const max=1;
  const names=new Set(), fams=new Map();
  const week=opts.week || new Map();
  if(!week.v5fams){week.v5fams=new Set();week.v5names=new Set();}
  const history=v5History();
  let relaxed=0;
  const unique=e=>!!e&&!names.has(e.n)&&!fams.has(mbFam(e.n));
  const recent=e=>v5Recent(history,e.n)||week.v5fams.has(mbFam(e.n))||week.v5names.has(norm(e.n));
  const free=e=>unique(e)&&(relaxed===2?!history.last.has(mbFam(e.n))||relaxed===3:relaxed===3?true:relaxed===1?(!history.names.has(norm(e.n))&&!week.v5names.has(norm(e.n))):!recent(e));
  const take=e=>{if(!e)return;names.add(e.n);const f=mbFam(e.n);fams.set(f,(fams.get(f)||0)+1);week.set(f,(week.get(f)||0)+1);week.v5fams.add(f);week.v5names.add(norm(e.n));};
  const strength=pool.fuerza.concat(pool.calistenia);
  const gentle=cfg.intensity==='suave' || cxGentle(cfg);
  const low=e=>!/salto|saltar|jump|burpee|tuck|sprint|pliométr|tabata/i.test(e.n);
  const muscleSet=(b)=>{
    if(b.focus && MB_MUSCLES[b.focus])return MB_MUSCLES[b.focus];
    return null;
  };
  const cache=new Map();
  function candidates(b) {
    if(cache.has(b.id))return cache.get(b.id);
    let c=[];
    const t=b.type;
    if(b.targeted&&b.focus){
      c=mbPartsAvailable(cfg,b.focus).slice();
      if(!c.length)for(const f of cfg.focus)c.push(...mbPartsAvailable(cfg,f));
      c=[...new Set(c)];
      cache.set(b.id,c);
      return c;
    }
    if(t==='warm') {
      c=pool.movilidad.concat(pool.caminar.filter(e=>/Caminar$/.test(e.n)));
      const start=['Calentamiento articular','Caminar'].map(cxByName).filter(e=>e&&cxUsable(e,cfg));
      c=start.concat(c.filter(e=>!/postura|descans/i.test(e.n)));
    } else if(t==='act') {
      c=strength.filter(e=> /puente de glúteo|bird dog|dead bug|clamshell|patada de glúteo|abducción de cadera|elevación de talones|rotación externa/i.test(e.n))
        .concat(pool.movilidad.filter(e=>/dinámic|círculos|rotación|balanceo|gato|apertura/i.test(e.n)));
    } else if(t==='mob') c=pool.movilidad.concat(pool.estiramiento.filter(e=>/movimiento/i.test(e.n)));
    else if(t==='cool') c=pool.estiramiento.filter(e=>!/movimiento/i.test(e.n)).concat(pool.movilidad.filter(e=>/postura del niño|respir/i.test(e.n)));
    else if(t==='walk')c=walks;
    else if(t==='box')c=pool.box;
    else if(t==='core')c=strength.filter(e=>e.m==='Core'||/^core/.test(e.p||''));
    else if(t==='hiit')c=pool.hiit.filter(e=>!gentle || low(e));
    else if(t==='cardio') {
      c=pool.cardio.filter(e=>!/intervalos|sprint|cuestas/i.test(e.n) && !(gentle && /carrera/i.test(e.n)));
      if(!c.length)c=walks;
    } else {
      c=strength.filter(e=>e.m!=='Core');
      const ms=muscleSet(b);
      if(ms) {const x=(b.focus==='abdomen'?strength:c).filter(e=>ms.includes(e.m));if(x.length)c=x;}
      else if(b.focus==='calistenia') {const x=c.filter(e=>L?!L.reqOf(e).length:true);if(x.length)c=x;}
      else if(t==='a') {const x=c.filter(e=>['Piernas','Pecho','Espalda','Glúteos'].includes(e.m));if(x.length)c=x;}
      else if(t==='b') {const x=c.filter(e=>['Espalda','Pecho','Hombros','Brazos'].includes(e.m));if(x.length)c=x;}
      else if(t==='c') {const x=c.filter(e=>['Piernas','Glúteos','Hombros','Brazos'].includes(e.m));if(x.length)c=x;}
    }
    c=[...new Set(c)];
    cache.set(b.id,c);
    return c;
  }
  const sets=new Map();
  const compatible=(b,e)=>{
    if(!sets.has(b.id))sets.set(b.id,new Set(candidates(b)));
    return sets.get(b.id).has(e);
  };

  // Extrae las propuestas de IA y conserva solo ejercicios permitidos.
  const proposed=new Map(), general=[];
  let aiMinutes=new Map(), validAI=0;
  if(ai && typeof ai==='object') {
    const flat=(arr)=>Array.isArray(arr)?arr:[];
    if(Array.isArray(ai.bloques)) {
      for(const ab of ai.bloques.slice(0,40)) {
        if(!ab||typeof ab!=='object')continue;
        let b=blocks.find(x=>x.id===Number(ab.id));
        const named=blocks.find(x=>norm(plain(x.title))===norm(plain(ab.nombre||'')));
        if(named)b=named;
        const ex=flat(ab.ejercicios).slice(0,12).map(mbResolve).filter(Boolean);
        validAI+=ex.filter(e=>cxUsable(e,cfg)&&(!L||L.safeFor(e,cfg))).length;
        if(b && !proposed.has(b.id)) {
          proposed.set(b.id,ex);
          const mins=Number(ab.minutos);
          if(Number.isFinite(mins)&&mins>0)aiMinutes.set(b.id,mins);
        } else general.push(...ex);
      }
    }
    const legacy=[['calentamiento','warm'],['ejercicios',null],['finalizador',null],['vueltaALaCalma','cool'],['enfriamiento','cool']];
    for(const [k,t] of legacy) {
      for(const x of flat(ai[k]).slice(0,100)) {
        const e=mbResolve(x); if(!e)continue;
        if(cxUsable(e,cfg)&&(!L||L.safeFor(e,cfg)))validAI++;
        if(t) {
          const b=blocks.find(y=>y.type===t);
          if(b)proposed.set(b.id,(proposed.get(b.id)||[]).concat(e));
        } else {
          const g=x&&typeof x==='object'?(x.bloque||x.grupo):'';
          const b=g&&blocks.find(y=>norm(plain(y.title))===norm(plain(g)));
          if(b)proposed.set(b.id,(proposed.get(b.id)||[]).concat(e));else general.push(e);
        }
      }
    }
    if(!validAI && !(window.FitIAParts&&FitIAParts.active(cfg)&&Array.isArray(ai.bloques)&&ai.bloques.length))throw new Error('badjson');
    if(cfg.focus.includes('box')) {
      const all=[...proposed.values()].flat().concat(general);
      if(!all.some(e=>e.m==='Boxeo'&&cxUsable(e,cfg)) && !(window.FitIAParts&&FitIAParts.active(cfg)))throw new Error('nobox');
    }
  }
  if(aiMinutes.size) {
    // Acepta cierta variación de la IA, pero normaliza a minutos enteros y al total exacto.
    const weights=blocks.map(b=>{
      const v=aiMinutes.get(b.id);
      return v?clamp(v,Math.max(1,b.min*.65),b.min*1.5):b.min;
    });
    const mins=mbDistribute(cfg.minutes,weights);
    blocks.forEach((b,i)=>b.min=mins[i]);
  }

  if(cfg.minutes>=30){
    const strengthTypes=['a','b','c','super','circuit','core'];
    for(const b of blocks){
      if(!strengthTypes.includes(b.type)||b.min>=5)continue;
      while(b.min<5){
        const donors=blocks.slice(1,-1).filter(d=>d!==b&&(strengthTypes.includes(d.type)?d.min>=7:d.type==='act'?d.min>=2:d.min>=3));
        donors.sort((x,y)=>{
          const px=strengthTypes.includes(x.type)?x.min-6:x.min;
          const py=strengthTypes.includes(y.type)?y.min-6:y.min;
          return py-px;
        });
        if(!donors.length)break;
        donors[0].min--;b.min++;
      }
    }
  }
  const chosen=new Map(blocks.map(b=>[b.id,[]]));
  const assign=(b,e)=>{if(!e)return;chosen.get(b.id).push(e);take(e);};

  // Primero las elecciones de IA para el bloque correspondiente.
  for(const b of blocks) for(const e of proposed.get(b.id)||[]) {
    if(chosen.get(b.id).length>=b.count)break;
    if(compatible(b,e)&&free(e))assign(b,e);
  }
  for(const e of general.concat([...proposed.values()].flat())) {
    if(!free(e))continue;
    const b=blocks.find(y=>!['warm','cool'].includes(y.type)&&chosen.get(y.id).length<y.count&&compatible(y,e));
    if(b)assign(b,e);
  }

  function pick(b, list, required) {
    let c=[];
    if(list.length>1000){
      const attempt=[];
      for(let k=0;k<360&&attempt.length<180;k++){
        const e=list[Math.floor(Math.random()*list.length)];
        if(free(e))attempt.push(e);
      }
      if(attempt.length>=45)c=attempt;
    }
    if(!c.length)c=list.filter(free);
    if(!c.length){
      for(let level=1;level<=3&&!c.length;level++){
        relaxed=level;c=list.filter(free);
      }
      relaxed=0;
    }
    if(!c.length)return null;
    const current=chosen.get(b.id);
    const sample=c.length>180?Array.from({length:180},()=>c[Math.floor(Math.random()*c.length)]):c;
    let best=null,bs=-Infinity;
    for(const e of sample) {
      let s=Math.random()*2;
      if(L&&L.reqOf(e).length)s+=1.2;
      if(/\(.*(?:repeticiones parciales|descanso-pausa|1¼)/i.test(e.n))s-=3;
      else if(e.n.includes('('))s-=.6;
      if(/del lado (derecho|izquierdo)|durante \d+ segundos/i.test(e.n))s-=1.2;
      if(!e.xl)s+=.55;
      if(/unilateral|a una mano|a una pierna|lado izquierdo|comenzando por el lado derecho/.test(norm(e.n)))s-=2.5;
      s-=(week.get(mbFam(e.n))||0)*.45;
      if(history.names.has(norm(e.n)))s-=20;
      else if(history.fams.has(mbFam(e.n)))s-=6;
      if(e.img)s+=.65;
      if(current.some(x=>x.m===e.m)&&['a','b','c','super','circuit'].includes(b.type)&&!b.focus)s-=1;
      if(b.type==='box') {
        const bag=L&&L.reqOf(e).includes('costal');
        if(bag && /costal/i.test(b.title))s+=2;
        if(/técnica/i.test(b.title)&&/sombra|jab|técnic/i.test(e.n))s+=1;
        if(/desplazamiento|defensa/i.test(b.title)&&/desplaz|esquiv|defens|footwork/i.test(e.n))s+=2;
        if(/combinaciones/i.test(b.title)&&/combinaci/i.test(e.n))s+=2;
      }
      if(s>bs){bs=s;best=e;}
    }
    return best;
  }

  // Completa primero un ejercicio por bloque para no dejar bloques vacíos.
  const rounds=Math.max(...blocks.map(b=>b.count));
  for(let round=0;round<rounds;round++) {
    // Los bloques específicos eligen antes que los generales.
    const order=blocks.slice().sort((a,b)=> ((a.targeted&&a.focus)?-1:a.type==='core'?0:1)-((b.targeted&&b.focus)?-1:b.type==='core'?0:1));
    for(const b of order) {
      const arr=chosen.get(b.id);
      if(round>=b.count || arr.length>round)continue;
      let e=null;
      if(round===0 && b.type==='warm')e=['Calentamiento articular'].map(cxByName).find(x=>x&&cxUsable(x,cfg)&&free(x))||null;
      if(!e)e=pick(b,candidates(b),round===0);
      const strictPart=!!(b.targeted&&b.focus&&window.FitIAParts&&(wkStrengthParts().includes(b.focus)||['pecho','espalda','piernas','brazos','hombro','abdomen','full','bp_full','bp_upper','bp_lower','bp_push','bp_pull','bp_legs'].includes(b.focus)));
      if(!e && round===0 && b.targeted&&b.focus) {
        let same=candidates(b).slice();
        for(const f of cfg.focus)same=same.concat(mbPartsAvailable(cfg,f));
        same=[...new Set(same)];
        if(strictPart){
          // Si se agotan los movimientos de una zona, usa solo otra zona seleccionada; nunca una parte ajena.
          const allowed=new Set(cfg.focus.flatMap(f=>FitIAParts.partsOf(f)));
          same=same.filter(x=>FitIAParts.tags(x).some(t=>allowed.has(t)));
        }
        if(same.length)e=pick(b,same,true);
      }
      if(!e && round===0 && !strictPart) {
        const fallback=pool.movilidad.concat(strength,pool.caminar,pool.cardio);
        e=pick(b,fallback,true) || EXERCISES.find(x=>cxUsable(x,cfg)&&(!L||L.safeFor(x,cfg))&&unique(x));
      }
      if(e)assign(b,e);
    }
  }

  for(const b of blocks.slice(1,-1)){
    if(!b.targeted||chosen.get(b.id).length)continue;
    const receivers=blocks.slice(1,-1).filter(x=>x!==b&&chosen.get(x.id).length&&['a','b','c','super','circuit','core'].includes(x.type));
    const dest=receivers.length?receivers:blocks.slice(1,-1).filter(x=>x!==b&&chosen.get(x.id).length);
    if(!dest.length)continue;
    dest.sort((x,y)=>x.min-y.min)[0].min+=b.min;
    blocks.splice(blocks.indexOf(b),1);
  }

  const all=[];
  for(const b of blocks) {
    const list=chosen.get(b.id);
    const total=b.min*60;
    const isRep=lib=>v5IsReps({name:lib.n,mbType:b.type});
    if(['a','b','c','super','circuit','core','act'].includes(b.type)&&list.some(isRep)){
      const desired=b.type==='act'?Math.max(1,Math.round(total/120)):Math.max(1,Math.floor(total/300));
      while(list.length>desired)list.pop();
      while(list.length<desired){
        let c=candidates(b).filter(x=>isRep(x)&&unique(x)&&!recent(x));
        let e=c.length?pick(b,c,false):null;
        if(!e){
          c=candidates(b).filter(x=>unique(x)&&!recent(x));
          e=c.length?pick(b,c,false):null;
        }
        if(!e)e=pick(b,candidates(b),false);
        if(!e&&!b.targeted)e=pick(b,strength,false);
        if(!e)break;
        assign(b,e);
      }
    }
    if(list.length===1&&['super','circuit'].includes(b.type)){
      b.title=String(b.title).replace(/^(🔁 Superserie|🔄 Circuito)( complementario)?/,'💪 Fuerza');
    }
    let used=0;
    b.items=list.map((lib,i)=>{
      const sec=i===list.length-1?total-used:Math.floor(total/list.length);
      used+=sec;
      const focus=b.type==='walk'?'caminar':b.type==='box'?'box':b.type==='hiit'?'hiit':['mob','warm','cool'].includes(b.type)?'movilidad':b.type==='cardio'?'aire':(b.focus||'full');
      let note='';
      if(['a','b','c','super','circuit','core'].includes(b.type)) {
        note=/plancha|isométr|sostenid|hollow|sentadilla en pared/i.test(lib.n)?'Mantén una postura controlada y respira.':'Haz repeticiones controladas; detente antes de perder la técnica.';
        if(b.type==='super')note='Superserie de ritmo moderado. '+note;
      } else if(b.type==='box')note='Box técnico, sin sparring. Mantén la guardia.';
      else if(b.type==='hiit')note='Intervalos a intensidad controlada; recupera durante los descansos.';
      else if(b.type==='walk')note=cfg.intensity==='suave'?'Camina a un ritmo cómodo en el que puedas conversar.':'Mantén una postura erguida y un ritmo en el que puedas hablar.';
      else if(b.type==='warm')note='Empieza suave y aumenta el ritmo poco a poco.';
      else if(b.type==='act')note='Activa los músculos con movimientos suaves y controlados.';
      else note='Movimiento lento, sin rebotes ni dolor.';
      const e={name:lib.n,type:'time',sets:1,reps:'',kg:0,rest:0,time:sec,focus,block:'principal',mb:b.id,mbType:b.type,mbName:b.title,group:'',mbNote:note,
        rpe:['warm','act','mob','cool'].includes(b.type)?Math.min(3,cxRpeCap(cfg)):cxBaseRpe(cfg)};
      mbSetTime(e,sec,cfg);
      all.push(e);
      return e;
    });
  }
  const first=blocks[0].items[0];
  if(first && first.sets===1 && first.transition) { first.time+=first.transition; first.transition=0; first.timeUnit=first.time%60===0?'min':'s'; }
  const r=cxAssemble(cfg,{kind,warmupItems:blocks[0].items,exercises:blocks.slice(1,-1).flatMap(b=>b.items),finisherItems:[],cooldownItems:blocks[blocks.length-1].items},ai?'ai':'local');
  r.multi=1;r.timing=2;r.targetMin=cfg.minutes;r.rx=5;
  if(ai&&typeof ai.nombre==='string'&&ai.nombre.trim())r.name=ai.nombre.trim().slice(0,80);
  V5_CONTEXT.set(r,{history,week});
  v5Remember(r);
  return cxRefresh(r);
}
function mbBlocks(r) {
  const out=[];
  const add=(list,part,defaultName)=> (list||[]).forEach((e,i)=>{
    let last=out[out.length-1];
    const id=e.mb!=null?part+':'+e.mb:part+':extra';
    if(!last||last.key!==id) {
      last={key:id,title:e.mbName||defaultName(e),part,entries:[]};
      out.push(last);
    }
    last.entries.push({e,i});
  });
  add(r.warmupItems,'warm',()=> '🔥 Calentamiento');
  add((r.exercises||[]).concat(r.finisherItems||[]),'main',e=>e.mbName||'💪 Bloque principal');
  // Los índices del finalizador son independientes.
  const mainLen=(r.exercises||[]).length;
  for(const b of out) if(b.part==='main') for(const x of b.entries) {
    if(x.i>=mainLen){x.part='final';x.i-=mainLen;}else x.part='main';
  }
  add(r.cooldownItems,'cool',()=> '🧘 Enfriamiento');
  out.forEach(b=>b.sec=b.entries.reduce((a,x)=>a+cxExSec(x.e),0));
  return out;
}
function mbDur(sec) {return sec%60===0?(sec/60)+' min':fmtDur(sec);}
function mbRender(r,editable) {
  return mbBlocks(r).map((b,bi)=>{
    const list=b.entries.map(x=>x.e);
    const head=esc((bi+1)+'. '+b.title)+' · '+esc(mbDur(b.sec));
    if(b.part==='warm'||b.part==='cool')return '<div class="card tight cx-phase cx-multi" data-mb="'+bi+'"><b>'+head+'</b><div class="list" style="margin-top:6px">'+b.entries.map(({e,i})=>'<div class="item" data-cx="'+i+'" data-block="'+b.part+'">'+(window.FitIAImages?FitIAImages.html(e.name,'sm'):'')+'<div class="grow"><b>'+esc(e.name)+'</b><span>'+fmtDur(cxExSec(e))+(e.notes?' · '+esc(e.notes):'')+'</span></div>'+(editable?'<button type="button" class="btn sm" data-cxact="swap" aria-label="Cambiar ejercicio">↻ Cambiar</button>':'')+'</div>').join('')+'</div></div>';
    return '<section class="cx-multi" data-mb="'+bi+'"><h3 class="cx-block">'+head+'</h3>'+b.entries.map(x=>cxExCard(x.e,x.i,x.part,editable)).join('')+'</section>';
  }).join('');
}
function mbRefit(r,cfg) {
  cfg=cxNormCfg(cfg||r.cfg||{});
  const groups=mbBlocks(r);
  if(!groups.length) {
    const fresh=mbBuild(cfg);
    fresh.id=r.id;fresh.name=r.name;
    return Object.assign(r,fresh);
  }
  const target=cfg.minutes*60;
  const sum=groups.reduce((a,g)=>a+g.sec,0);
  if(sum===target && groups.every(g=>g.sec%60===0)) {r.targetMin=cfg.minutes;return cxRefresh(r);}
  const weights=groups.map(g=>Math.max(30,g.sec));
  const totalW=weights.reduce((a,b)=>a+b,0);
  const unit=cfg.minutes>=groups.length?60:1;
  const units=target/unit;
  const raw=weights.map(w=>units*w/totalW);
  const alloc=raw.map(x=>Math.max(1,Math.floor(x)));
  let left=Math.round(units-alloc.reduce((a,b)=>a+b,0));
  const order=raw.map((x,i)=>[x-Math.floor(x),i]).sort((a,b)=>b[0]-a[0]);
  for(let k=0;left>0;k=(k+1)%alloc.length,left--)alloc[order[k][1]]++;
  while(left<0) {
    let j=0;alloc.forEach((v,i)=>{if(v>alloc[j])j=i;});
    alloc[j]--;left++;
  }
  groups.forEach((g,i)=>{
    const sec=alloc[i]*unit;
    const ws=g.entries.map(x=>Math.max(1,cxExSec(x.e))),total=ws.reduce((a,b)=>a+b,0);
    let used=0;
    g.entries.forEach((x,j)=>{
      const t=j===g.entries.length-1?sec-used:Math.floor(sec*ws[j]/total);
      used+=t;
      mbSetTime(x.e,t,cfg);
    });
  });
  r.targetMin=cfg.minutes;r.timing=2;
  return cxRefresh(r);
}
function mbDay(r,title) {
  const blocks=mbBlocks(r);
  const exercises=blocks.flatMap((b,bi)=>b.entries.map(({e})=>({
    nombre:e.name,series:e.sets,reps:e.type==='reps'?e.reps+' reps':fmtDur(e.time),descanso:e.rest,grupo:(bi+1)+'. '+plain(b.title),
    bloque:bi+1
  })));
  return {nombre:title,calentamiento:'',enfriamiento:'',minutos:r.estMin,rutina:r,ejercicios:exercises};
}
function mbPlanDayHtml(d) {
  const r=d.rutina;
  if(!r)return '';
  mbEnsure(r);
  const blocks=mbBlocks(r);
  return '<details class="card" style="padding:12px" data-plan-day="'+esc(r.id)+'"><summary style="cursor:pointer"><b>'+esc(d.nombre)+'</b><div class="small muted">'+blocks.length+' bloques · '+esc(mbDur(cxSessionSeconds(r)))+'</div></summary>'+
    blocks.map((b,i)=>'<div style="margin-top:12px" data-plan-block="'+i+'"><b>'+esc((i+1)+'. '+b.title)+' · '+esc(mbDur(b.sec))+'</b><div class="list">'+
      b.entries.map(({e,i:ei,part})=>'<div class="item">'+(window.FitIAImages?FitIAImages.html(e.name,'sm'):'')+'<div class="grow"><b>'+esc(e.name)+'</b><span>'+cxPresc(e)+(e.rest&&e.rx!==5?' · descanso '+esc(fmtDur(e.rest)):e.rest&&e.type!=='reps'?' · descanso '+esc(fmtDur(e.rest)):'')+(e.loadHint?' · '+esc(e.loadHint):'')+'</span>'+cxHowHtml(e.name)+'</div>'+
      '<button type="button" class="btn sm" data-plan-swap="'+esc(r.id)+'" data-part="'+part+'" data-index="'+ei+'" aria-label="Cambiar ejercicio">↻ Cambiar</button></div>').join('')+
      '</div></div>').join('')+'</details>';
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-plan-swap]');if(!b)return;
  const plan=S.lastPlan;
  const d=plan&&(plan.dias||[]).find(x=>x.rutina&&String(x.rutina.id)===b.dataset.planSwap);
  if(!d)return;
  const details=b.closest('details');
  const part=b.dataset.part,i=+b.dataset.index;
  mbOpenChoices(d.rutina,part,i,name=>{
    if(!cxSwap(d.rutina,part,i,name))return false;
    mbPersist(d.rutina);
    if(details&&details.isConnected){
      const tmp=document.createElement('div');tmp.innerHTML=mbPlanDayHtml(d);
      const next=tmp.firstElementChild;next.open=true;details.replaceWith(next);
    }
    return true;
  });
});
function mbWeekFocus(focus,i,days){
  const P=window.FitIAParts;
  if(!P||!P.active({focus}))return null;
  const f=[...new Set(focus.map(x=>x==='full'?'bp_full':x))];
  if(f.length===1&&f[0]==='bp_full')return {focus:['bp_full'],bpOffset:i*3};
  const splits=['bp_push','bp_pull','bp_legs','bp_upper','bp_lower'];
  if(f.length>1&&f.every(x=>splits.includes(x))){
    const one=[f[i%f.length]];
    return {focus:one,bpOffset:Math.floor(i/f.length)};
  }
  // Reparte las partes entre los días cuando son muchas; rota dentro de las agrupaciones.
  if(f.length>=4&&days>=3){
    const per=Math.max(2,Math.ceil(f.length/Math.min(days,3)));
    const chosen=Array.from({length:Math.min(per,f.length)},(_,j)=>f[(i*per+j)%f.length]);
    return {focus:chosen,bpOffset:i};
  }
  return {focus:f,bpOffset:i};
}
function mbPlanCfg(c,i) {
  const chosen=mbWeekFocus(c.focus,i,c.days||4);
  if(chosen)return {title:chosen.focus.map(f=>String(FitIAParts.label(f)).replace(/^[^\p{L}]+/u,'')).join(' + '),
    cfg:cxNormCfg({equip:window.FitIALib?FitIALib.expandEquip(c.equip||[]):(c.equip||[]),level:c.level,minutes:c.minutes,focus:chosen.focus,bpOffset:chosen.bpOffset,xlStrict:true})};
  const eq=window.FitIALib?FitIALib.expandEquip(c.equip||[]):(c.equip||[]);
  const box=eq.some(k=>['costal','guantes','manoplas'].includes(k));
  let focus=['full'],title='Fuerza cuerpo completo';
  if(box&&i%3===0){focus=['box','bp_full'];title='Box y acondicionamiento';}
  else if(i%3===1&&box || !box&&i%3===1){focus=['bp_full','caminar'];title='Fuerza y caminata';}
  else if(i%3===2){focus=['bp_full'];title='Fuerza cuerpo completo';}
  else focus=['bp_full'];
  return {title,cfg:cxNormCfg({equip:eq,level:c.level,minutes:c.minutes,focus,xlStrict:true,bpOffset:i*3})};
}


/* ---------- FitIA v2.0.1: migración a bloques y cambio persistente ---------- */
function mbGetList(r, part) {
  if (!r) return [];
  const k = part === 'warm' ? 'warmupItems' : part === 'cool' ? 'cooldownItems' : part === 'final' ? 'finisherItems' : 'exercises';
  if (!Array.isArray(r[k])) r[k] = [];
  return r[k];
}
function mbAll(r) {
  return (r.warmupItems || []).concat(r.exercises || [], r.finisherItems || [], r.cooldownItems || []);
}
function mbNote(lib, type) {
  if (type === 'warm') return 'Empieza suave y aumenta el ritmo poco a poco.';
  if (type === 'cool') return 'Movimiento lento, sin rebotes ni dolor.';
  if (type === 'mob') return lib && mbType(lib) === 'estiramiento' ? 'Mantén el estiramiento sin rebotes y respira.' : 'Mueve las articulaciones con control y sin dolor.';
  if (type === 'walk') return 'Camina a un ritmo cómodo en el que puedas conversar.';
  if (type === 'cardio') return 'Mantén un ritmo continuo y controlado; ajusta la intensidad si lo necesitas.';
  if (lib && lib.m === 'Boxeo') return 'Box técnico, sin sparring. Mantén la guardia.';
  if (type === 'hiit') return 'Intervalos a intensidad controlada; recupera durante los descansos.';
  if (lib && /plancha|isométr|isometr|sostenid|hollow|sentadilla en pared|cuello/i.test(lib.n)) return 'Mantén una postura controlada y respira.';
  return 'Haz repeticiones controladas durante el tiempo indicado; detente antes de perder la técnica.';
}
function mbSetHint(e) {
  if(e.type==='reps'&&e.rx===5){delete e.repHint;return;}
  const lib = cxByName(e.name);
  delete e.repHint;
  if (!lib || !['a','b','c','super','circuit','core','act'].includes(e.mbType)) return;
  if (lib.m === 'Boxeo') { e.repHint = 'Combinaciones técnicas durante cada round'; return; }
  if (/plancha|isométr|isometr|sostenid|hollow|sentadilla en pared|sostén|agarre de pinza/i.test(lib.n)) { e.repHint = 'Sostén la posición durante ' + fmtDur(e.time); return; }
  const unilateral = /una pierna|una mano|unilateral|altern|lado|zancada/i.test(lib.n);
  const pace = /cuello|mentón|cervical/i.test(lib.n) ? 5 : /lento|descenso/i.test(lib.n) ? 4 : unilateral ? 4 : 3;
  e.repHint = 'Aprox. ' + Math.max(1, Math.floor(positive(e.time) / pace)) + ' repeticiones por serie, a tu ritmo';
}
function mbLegacyTime(e) {
  if (!e) return 60;
  if (!e.type) normalizePlan(e);
  if (e.type === 'time' || e.type === 'rounds' || e.type === 'distance') {
    return Math.max(15, cxExSec(e));
  }
  return Math.max(15, cxExSec(e));
}
function mbEnsure(r) {
  if (!r || typeof r !== 'object') return r;
  if (!Array.isArray(r.exercises)) r.exercises = [];
  if (r.multi) {
    if(r.rx!==5&&!(typeof TRAIN!=='undefined'&&TRAIN&&TRAIN.cx&&TRAIN.cx.source===r)){
      const cfg=cxNormCfg(r.cfg||{});
      let pending=false;
      mbAll(r).forEach(e=>{
        if(!e||e.rx===5)return;
        if(!cxByName(e.name)){pending=true;return;}
        if(v5IsReps(e)){
          const total=cxExSec(e);
          const kg=positive(e.kg);
          mbSetTime(e,total,cfg);
          if(kg)e.kg=kg;
        }else e.rx=5;
      });
      if(!pending){r.rx=5;cxRefresh(r);}
    }
    let next = Math.max(0, ...mbAll(r).map(e => Number(e.mb) || 0)) + 1;
    ['warmupItems','exercises','finisherItems','cooldownItems'].forEach(k => {
      if (!Array.isArray(r[k])) r[k] = [];
      r[k].forEach((e, i, arr) => {
        if (e && e.mb == null) {
          const prev = arr[i - 1];
          const cfg = cxNormCfg(r.cfg || {});
          e.mb = next++;
          e.mbType = k === 'warmupItems' ? 'warm' : k === 'cooldownItems' ? 'cool' : 'a';
          e.mbName = k === 'warmupItems' ? '🔥 Calentamiento' : k === 'cooldownItems' ? '🧘 Enfriamiento' : '💪 Ejercicios adicionales';
          e.block = k === 'finisherItems' ? 'final' : 'principal';
          mbSetTime(e, mbLegacyTime(e), cfg);
        }
      });
    });
    return r;
  }
  if (!r.exercises.length && !(r.warmupItems || []).length && !(r.finisherItems || []).length) return r;
  ['warmupItems','finisherItems','cooldownItems'].forEach(k => { if (!Array.isArray(r[k])) r[k] = []; });
  ['warmupItems','exercises','finisherItems','cooldownItems'].forEach(k => {
    r[k] = r[k].filter(Boolean).map(src => {
      const e = copyData(src);
      e.name = e.name || e.nombre || '';
      normalizePlan(e);
      e._legacySec = mbLegacyTime(e);
      return e;
    });
  });
  const cfgBase = r.cfg || {
    equip: window.FitIALib && FitIALib.savedEquip ? (FitIALib.savedEquip() || []) : [],
    focus: ['full'], level: S.profile.level || 'principiante', xlStrict: true
  };
  const mainSec = (r.exercises || []).concat(r.finisherItems || []).reduce((a,e) => a + e._legacySec, 0);
  const oldTotal = mbAll(r).reduce((a,e) => a + (e._legacySec || 0), 0);
  const legacyEstimate = !r.cx
    ? mainSec + positive(r.warmupMin || parseTimeText(r.warmup || '') / 60) * 60 + positive(r.cooldownMin || parseTimeText(r.cooldown || '') / 60) * 60
    : oldTotal;
  let minutes = Math.round(positive(r.targetMin) || positive(r.cfg && r.cfg.minutes) || Math.max(5, legacyEstimate / 60 + (legacyEstimate && !r.cx && !r.warmupMin ? 4 : 0)));
  minutes = clamp(minutes || 30, 5, 240);
  const cfg = cxNormCfg({ ...cfgBase, minutes: clamp(minutes, 5, 120) });

  if (!r.warmupItems.length) r.warmupItems = [cxItem(cxByName('Calentamiento articular') ? 'Calentamiento articular' : 'Caminar', { time: positive(r.warmupMin) * 60 || 60 })];
  if (!r.cooldownItems.length) r.cooldownItems = [cxItem(cxByName('Postura del niño') ? 'Postura del niño' : 'Respiración y relajación', { time: positive(r.cooldownMin) * 60 || 60 })];

  const groups = [];
  let id = 1;
  const add = (type, title, entries) => {
    const g = { id:id++, type, title, entries };
    groups.push(g);
    entries.forEach(e => { e.mb=g.id; e.mbType=type; e.mbName=title; });
    return g;
  };
  add('warm', '🔥 Calentamiento', r.warmupItems);
  let strengthIndex = 0, current = null, currentCat = '';
  r.exercises.forEach(e => {
    const lib = cxByName(e.name);
    const t = lib ? mbType(lib) : 'fuerza';
    const cat = t === 'caminar' ? 'walk' : t === 'caminar' || t === 'cardio' ? 'cardio' : t === 'box' ? 'box' :
      ['movilidad','estiramiento'].includes(t) ? 'mob' : lib && lib.m === 'Core' ? 'core' : 'strength';
    const limit = cat === 'walk' ? 1 : 2;
    if (!current || cat !== currentCat || current.entries.length >= limit) {
      let type, title;
      if (cat === 'walk') { type='walk'; title='🚶 Caminata'; }
      else if (cat === 'cardio') { type='cardio'; title='🏃 Cardio'; }
      else if (cat === 'box') { type='box'; title='🥊 Box'; }
      else if (cat === 'mob') { type='mob'; title='🧘 Movilidad'; }
      else if (cat === 'core') { type='core'; title='🧱 Core'; }
      else { type=['a','b','c'][strengthIndex % 3]; title='💪 Fuerza ' + String.fromCharCode(65 + (strengthIndex % 26)); strengthIndex++; }
      current = add(type, title, [e]);
      currentCat = cat;
    } else {
      current.entries.push(e);
      e.mb=current.id; e.mbType=current.type; e.mbName=current.title;
    }
    e.block = 'principal';
  });
  if (r.finisherItems.length) {
    add('c', '⚡ Finalizador', r.finisherItems);
    r.finisherItems.forEach(e => e.block='final');
  }
  add('cool', '🧘 Enfriamiento', r.cooldownItems);

  const total = minutes * 60;
  const edge = Math.max(30, Math.min(r.warmupItems.length ? 300 : 60, Math.round(total * 0.1 / 60) * 60 || 30));
  const weights = groups.map((g, i) => {
    if (i === 0 && !r.cx && positive(r.warmupMin)) return positive(r.warmupMin) * 60;
    if (i === groups.length - 1 && !r.cx && positive(r.cooldownMin)) return positive(r.cooldownMin) * 60;
    if ((i === 0 || i === groups.length - 1) && !r.cx) return edge;
    return Math.max(15, g.entries.reduce((a,e) => a + (e._legacySec || 60), 0));
  });
  // Asignación en segundos; con suficientes minutos, cada bloque dura minutos completos.
  const unit = minutes >= groups.length ? 60 : 1;
  const targetUnits = Math.floor(total / unit);
  const sumW = weights.reduce((a,b) => a+b, 0) || 1;
  const base = targetUnits >= groups.length ? 1 : 0;
  const alloc = weights.map(w => base + Math.floor((targetUnits - base * groups.length) * w / sumW));
  let left = targetUnits - alloc.reduce((a,b) => a+b, 0);
  for (let i=0; left>0; i=(i+1)%alloc.length, left--) alloc[i]++;
  groups.forEach((g,i) => {
    const sec = alloc[i] * unit;
    let used = 0;
    const ws = g.entries.map(e => Math.max(1,e._legacySec || 60));
    const sum = ws.reduce((a,b) => a+b,0);
    g.entries.forEach((e,j) => {
      const t = j === g.entries.length-1 ? sec-used : Math.floor(sec*ws[j]/sum);
      used += t;
      delete e._legacySec;
      e.mbNote = mbNote(cxByName(e.name), g.type);
      mbSetTime(e, t, cfg);
      mbSetHint(e);
    });
  });
  r.cx = 1; r.quick = true; r.multi = 1; r.timing = 2; r.migratedBlocks = 1; r.rx=5;
  r.id = r.id || uid();
  r.cfg = cfg;
  r.targetMin = minutes;
  return cxRefresh(r);
}
function mbSavedMatch(r) {
  return r && r.id ? (S.routines || []).findIndex(x => x.id === r.id) : -1;
}
function mbSyncDay(d) {
  if (!d || !d.rutina) return;
  const day = mbDay(d.rutina, d.nombre);
  d.ejercicios = day.ejercicios;
  d.minutos = day.minutos;
  d.calentamiento = '';
  d.enfriamiento = '';
}
function mbEnsurePlan(plan) {
  if (!plan || !Array.isArray(plan.dias)) return plan;
  let changed = false;
  plan.dias.forEach(d => {
    if (!d) return;
    if (!d.rutina) {
      const warm = parseTimeText(d.calentamiento || '') / 60;
      const cool = parseTimeText(d.enfriamiento || '') / 60;
      d.rutina = {
        id: uid(), name: d.nombre || 'Día del plan', quick: true,
        targetMin: positive(d.minutos) || undefined,
        warmupMin: warm || 3, cooldownMin: cool || 3,
        warmup: d.calentamiento || '', cooldown: d.enfriamiento || '',
        exercises: (d.ejercicios || []).map(e => rx(e.nombre || e.name || '', num(e.series,3), String(e.reps || '10'), num(e.descanso,60), e.grupo ? {group:e.grupo} : {}))
      };
      changed = true;
    }
    if (!d.rutina.multi) { mbEnsure(d.rutina); changed = true; }
    if (changed && d.rutina.multi) mbSyncDay(d);
  });
  // Sincroniza los días migrados que se procesaron antes de otros cambios.
  plan.dias.forEach(d => {
    if (d && d.rutina && d.rutina.migratedBlocks && (!d.ejercicios || !d.ejercicios.length || d.calentamiento || d.enfriamiento)) {
      mbSyncDay(d); changed = true;
    }
  });
  if (changed && S.lastPlan === plan) save();
  return plan;
}

function mbChoices0(r, block, i) {
  mbEnsure(r);
  const list = mbGetList(r, block), old = list[i];
  if (!old) return [];
  const cfg = cxNormCfg(r.cfg || {});
  const p = mbPool(cfg);
  const names = new Set(mbAll(r).map(e => e.name));
  let primary = [];
  if (block === 'warm') primary = p.movilidad.concat(p.cardio.filter(e => /jumping jacks|marcha|camin/i.test(e.n)), p.caminar.slice(0,4));
  else if (block === 'cool') primary = p.estiramiento.concat(p.movilidad);
  else if (window.FitIALib) {
    try { primary = mbSwapOptions(r, block, i); } catch (_) { primary = []; }
  }
  const lib = cxByName(old.name) || {};
  let same = [];
  if (block !== 'warm' && block !== 'cool') {
    if (old.mbType === 'walk') same = p.caminar;
    else if (old.mbType === 'cardio') same = p.cardio.concat(p.caminar);
    else if (old.mbType === 'box') same = p.box;
    else if (old.mbType === 'mob') same = p.movilidad.concat(p.estiramiento);
    else if (window.FitIAParts && old.focus && FitIAParts.isDetail(old.focus)) same = p.fuerza.concat(p.calistenia).filter(e => FitIAParts.matches(e,old.focus));
    else same = p.fuerza.concat(p.calistenia,p.hiit).filter(e => e.m === lib.m);
  }
  const seen = new Set(), fams = new Set(), first = [], second = [];
  const valid = e => e && !names.has(e.n) && e.n !== old.name && !seen.has(e.n) && seen.add(e.n);
  for (const e of primary.concat(same)) {
    if (!valid(e)) continue;
    const f = mbFam(e.n);
    if (!fams.has(f)) { fams.add(f); first.push(e); } else second.push(e);
    if (first.length >= 16) break;
  }
  let out = first.concat(second).slice(0,40);
  if (!out.length) {
    const fallback = p.fuerza.concat(p.calistenia,p.movilidad,p.caminar,p.cardio);
    out = fallback.filter(e => e && !names.has(e.n) && e.n !== old.name && (!lib.m || e.m === lib.m)).slice(0,12);
    if (!out.length) out = fallback.filter(e => e && !names.has(e.n) && e.n !== old.name).slice(0,12);
  }
  if(cfg.wkWeekly){
    const forbidden=wkRoutineNeighborMuscles(r);
    const filtered=out.filter(e=>wkAllowed(e,cfg)&&!wkLibGroups(e,old,block).some(g=>forbidden.has(g)));
    if(filtered.length)out=filtered;
  }
  return out;
}
function mbChoices(r,block,i){
  const list=mbGetList(r,block),old=list[i];
  if(!old)return [];
  const hist=v5History(r.id);
  const others=mbAll(r).filter(e=>e!==old);
  const usedNames=new Set(others.map(e=>norm(e.name)));
  const usedFams=new Set(others.map(e=>mbFam(e.name)));
  usedFams.add(mbFam(old.name));
  usedNames.add(norm(old.name));
  const valid=e=>e&&!usedNames.has(norm(e.n))&&!usedFams.has(mbFam(e.n))&&!v5Recent(hist,e.n);
  const base=mbChoices0(r,block,i).filter(valid);
  if(base.length>=6)return base;
  const cfg=cxNormCfg(r.cfg||{}),p=mbPool(cfg),lib=cxByName(old.name)||{};
  let extra=[];
  if(block==='warm')extra=p.movilidad;
  else if(block==='cool')extra=p.estiramiento.concat(p.movilidad);
  else if(old.mbType==='walk')extra=mbWalkList(cfg);
  else if(old.mbType==='cardio')extra=p.cardio;
  else if(old.mbType==='box')extra=p.box;
  else if(old.mbType==='hiit')extra=p.hiit;
  else if(old.mbType==='mob')extra=p.movilidad.concat(p.estiramiento);
  else if(window.FitIAParts&&old.focus&&FitIAParts.isDetail(old.focus))extra=mbPartsAvailable(cfg,old.focus);
  else extra=p.fuerza.concat(p.calistenia).filter(e=>e.m===lib.m);
  const forbidden=cfg.wkWeekly&&typeof wkRoutineNeighborMuscles==='function'?wkRoutineNeighborMuscles(r):new Set();
  const seen=new Set(base.map(e=>mbFam(e.n)));
  const shuffled=extra.length>400?Array.from({length:400},()=>extra[Math.floor(Math.random()*extra.length)]):extra;
  for(const e of shuffled){
    if(!valid(e)||seen.has(mbFam(e.n)))continue;
    if(cfg.wkWeekly&&(!wkAllowed(e,cfg)||wkLibGroups(e,old,block).some(g=>forbidden.has(g))))continue;
    base.push(e);seen.add(mbFam(e.n));
    if(base.length>=12)break;
  }
  if(base.length)return base;
  // Si se agotaron las opciones, permite movimientos anteriores distintos de la última sesión,
  // pero nunca el mismo ejercicio reciente ni un movimiento ya presente.
  return extra.filter(e=>!usedNames.has(norm(e.n))&&!usedFams.has(mbFam(e.n))&&!hist.names.has(norm(e.n))&&!hist.last.has(mbFam(e.n))&&(!cfg.wkWeekly||(wkAllowed(e,cfg)&&!wkLibGroups(e,old,block).some(g=>forbidden.has(g))))).slice(0,12);
}
function mbReplace(r, block, i, name) {
  if (!r) return false;
  mbEnsure(r);
  const list = mbGetList(r,block), old = list[i];
  if (!old) return false;
  const opts = mbChoices(r,block,i);
  let pick = name ? opts.find(e => e.n === name) : opts[0];
  // También acepta una alternativa válida elegida antes de volver a ordenar las opciones.
  if (!pick && name && name !== old.name) {
    const e = cxByName(name), cfg = cxNormCfg(r.cfg || {});
    if (e && cxUsable(e,cfg) && !v5Recent(v5History(r.id),e.n) && !mbAll(r).some(x => x.name === name || mbFam(x.name)===mbFam(e.n))) {
      const sameMuscle = e.m === (cxByName(old.name) || {}).m;
      const samePart = window.FitIAParts && old.focus && FitIAParts.isDetail(old.focus) && FitIAParts.matches(e,old.focus);
      const edge = (block === 'warm' || block === 'cool') && ['movilidad','estiramiento','caminar','cardio'].includes(mbType(e));
      if (sameMuscle || samePart || edge) pick=e;
    }
  }
  if (!pick) return false;
  const cfg = cxNormCfg(r.cfg || {});
  const total = cxExSec(old);
  const n = {
    name:pick.n, kg:0, focus:old.focus || '', block:old.block || 'principal',
    mb:old.mb, mbType:old.mbType || 'a', mbName:old.mbName || '💪 Bloque principal',
    group:old.group || '', rpe:old.rpe
  };
  n.mbNote=mbNote(pick,n.mbType);
  mbSetTime(n,total,cfg);
  mbSetHint(n);
  list[i]=n;
  const hist=(S.exerciseHistory||[]).find(h=>h.id===r.id);
  if(hist)hist.n=[...new Set(hist.n.concat(n.name))];
  cxRefresh(r);
  return true;
}

function mbPersist(r, opts = {}) {
  if (!r) return false;
  if (!r.id) r.id=uid();
  const clean=copyData(r);
  delete clean.fallback;
  let found=false;
  const idx=mbSavedMatch(r);
  if(idx>=0){S.routines[idx]=copyData(clean);found=true;}
  if(S.coachPlan && Array.isArray(S.coachPlan.days)){
    S.coachPlan.days.forEach(d=>{
      if(d.routine && d.routine.id===r.id){
        if(d.routine!==r) Object.assign(d.routine,copyData(clean));
        found=true;
      }
    });
  }
  for(const plan of [S.coachPlan,S.weeklyDraft]){
    if(!plan||!plan.weekly)continue;
    const list=(plan===S.weeklyDraft?(plan.days||[]):[]).map(d=>({owner:d,key:'routine'})).concat((plan.rest||[]).map(d=>({owner:d,key:'recoveryRoutine'})));
    list.forEach(({owner,key})=>{
      if(owner[key]&&owner[key].id===r.id){
        if(owner[key]!==r)Object.assign(owner[key],copyData(clean));
        found=true;
      }
    });
  }
  if(S.lastPlan && Array.isArray(S.lastPlan.dias)){
    S.lastPlan.dias.forEach(d=>{
      if(d.rutina && d.rutina.id===r.id){
        if(d.rutina!==r)Object.assign(d.rutina,copyData(clean));
        mbSyncDay(d);found=true;
      }
    });
  }
  if(!found && !opts.onlyExisting){
    const stored=copyData(clean);stored.savedName=stored.name;
    S.routines.push(stored);found=true;
  }
  save();
  return found;
}
function mbPersistExisting(r) {
  const exists=mbSavedMatch(r)>=0 ||
    !!(S.coachPlan && (S.coachPlan.days||[]).some(d=>d.routine && d.routine.id===r.id)) ||
    !!(S.lastPlan && (S.lastPlan.dias||[]).some(d=>d.rutina && d.rutina.id===r.id)) ||
    !!(S.weeklyDraft && (S.weeklyDraft.days||[]).some(d=>d.routine && d.routine.id===r.id)) ||
    [S.coachPlan,S.weeklyDraft].some(p=>p&&(p.rest||[]).some(d=>d.recoveryRoutine&&d.recoveryRoutine.id===r.id));
  if(exists)mbPersist(r,{onlyExisting:true});
}

function mbOpenChoices(r, block, i, apply, cancelled) {
  mbEnsure(r);
  const old=mbGetList(r,block)[i];
  if(!old)return;
  const opts=mbChoices(r,block,i);
  let applied=false;
  const sh=openSheet('↻ Cambiar '+esc(old.name),opts.length?
    '<p class="small muted">Alternativas para este bloque, con tu equipo y sin las zonas que quieres evitar. El tiempo del bloque no cambiará.</p>'+
    opts.slice(0,12).map(e=>'<button type="button" class="opt" data-swap-name="'+esc(e.n)+'">'+(window.FitIAImages?FitIAImages.html(e.n,'sm'):'')+'<div><b>'+esc(e.n)+'</b><small>'+esc(e.m)+' · '+esc(e.e)+'</small></div></button>').join(''):
    '<div class="empty">No hay otro ejercicio parecido con tu equipo y tus zonas a evitar.</div>',
    {onClose:()=>{if(!applied && cancelled)cancelled();}});
  sh.el.classList.add('swap-sheet');
  sh.el.style.setProperty('z-index','73','important');
  const prev=sh.el.previousElementSibling;
  if(prev && prev.classList.contains('sheet-bg')){prev.classList.add('swap-sheet-bg');prev.style.setProperty('z-index','72','important');}
  sh.el.onclick=ev=>{
    const b=ev.target.closest('[data-swap-name]');if(!b)return;
    ev.stopPropagation();
    const name=b.dataset.swapName;
    applied=true;
    const ok=apply(name);
    if(ok===false){applied=false;toast('No se pudo cambiar el ejercicio. Elige otra alternativa.');return;}
    sh.close();
    toast('Ejercicio cambiado y guardado');
  };
  return sh;
}

/* ---------- cambio de ejercicios durante el entrenamiento ---------- */
function mbTrainLabels(t) {
  if(!t || !t.cx || !t.cx.source)return;
  const src=t.cx.source;
  const labels=new Map(), lookup=new Map();
  [['warm',src.warmupItems],['main',src.exercises],['final',src.finisherItems],['cool',src.cooldownItems]].forEach(([part,list])=>{
    (list||[]).forEach((e,i)=>lookup.set(part+':'+i,e));
  });
  mbBlocks(src).forEach((b,i)=>b.entries.forEach(({e})=>labels.set(e,(i+1)+'. '+b.title+' · '+mbDur(b.sec))));
  const apply=(x)=>{
    const e=lookup.get(x.srcKey);if(!e)return;
    x.mbLabel=labels.get(e)||'';
  };
  t.ex.forEach(apply);
  (t.cx.warm||[]).forEach(apply);
  (t.cx.cool||[]).forEach(apply);
  t.cx.total=cxSessionSeconds(src);
  return lookup;
}
function mbAttachTraining(t,src) {
  if(!t || !src || !src.multi)return;
  if(!t.cx)t.cx={boxing:src.boxing||null,finisher:[],warm:copyData(src.warmupItems||[]),cool:copyData(src.cooldownItems||[]),total:cxSessionSeconds(src)};
  t.cx.source=copyData(src);
  t.cx.warm.forEach((e,i)=>e.srcKey='warm:'+i);
  t.cx.cool.forEach((e,i)=>e.srcKey='cool:'+i);
  const keys=(src.exercises||[]).map((e,i)=>'main:'+i).concat((src.finisherItems||[]).map((e,i)=>'final:'+i));
  t.ex.forEach((x,i)=>{if(keys[i])x.srcKey=keys[i];});
  mbTrainLabels(t);
}
function mbTrainTarget(t,x) {
  if(!t || !t.cx || !t.cx.source || !x || !x.srcKey)return null;
  const [part,index]=x.srcKey.split(':');
  const i=Number(index);
  if(!mbGetList(t.cx.source,part)[i])return null;
  return {r:t.cx.source,part,i};
}
function mbTrainSwap(t,x,after,cancelled) {
  const target=mbTrainTarget(t,x);
  if(!target){toast('Agrega este ejercicio desde la selección de ejercicios.');if(cancelled)cancelled();return;}
  if(WORK){toast('Termina o cancela primero la serie que está en curso');if(cancelled)cancelled();return;}
  const {r,part,i}=target;
  mbOpenChoices(r,part,i,name=>{
    const old=copyData(mbGetList(r,part)[i]);
    if(!mbReplace(r,part,i,name))return false;
    let n=mbGetList(r,part)[i];
    const guided=t.cx.guide;
    const done=(x.sets||[]).filter(z=>z.done).length;
    const started=done>0 || !!x._guideDone || !!(guided && guided.steps.slice(0,guided.idx).some(z=>z.ex===x));

    // Si el ejercicio ya comenzó, conserva sus series y el progreso realizado.
    if(started){
      const keep=copyData(old);
      keep.name=n.name;keep.kg=0;keep.mbNote=n.mbNote;keep.notes=n.notes;
      ['combos','tempo','pattern','cues','img','image'].forEach(k=>delete keep[k]);
      mbSetHint(keep);
      mbGetList(r,part)[i]=keep;n=keep;cxRefresh(r);
    }

    let replacement;
    if(part==='warm'||part==='cool'){
      replacement={...copyData(n),srcKey:x.srcKey,mbLabel:x.mbLabel};
    }else{
      replacement=trainingExercise(n);
      Object.assign(replacement,{loadHint:n.loadHint||'',secPerRep:n.secPerRep||0,cxCoach:true,cxWork:cxWorkSec(n),transition:positive(n.transition),cxFinal:part==='final',srcKey:x.srcKey,mbLabel:x.mbLabel});
      if(started){
        (x.sets||[]).forEach((z,j)=>{if(z.done && replacement.sets[j])replacement.sets[j]={...z,done:true};});
        // Mantener la identidad de las series usadas por la guía en curso.
        for(let j=0;j<replacement.sets.length;j++){
          if(x.sets && x.sets[j]){Object.assign(x.sets[j],replacement.sets[j]);replacement.sets[j]=x.sets[j];}
        }
      }
    }
    Object.keys(x).forEach(k=>delete x[k]);
    Object.assign(x,replacement);

    if(guided){
      if(!started){
        const before=guided.steps.slice(0,guided.idx);
        const pending=guided.steps.slice(guided.idx);
        const pos=pending.map((z,j)=>z.ex===x?j:-1).filter(j=>j>=0);
        if(pos.length){
          const current=pending[0];
          let elapsed=current && current.ex===x ? Math.max(0,current.sec*1000-guided.leftMs):0;
          const fresh=cxGuideSteps(t).filter(z=>z.ex===x);
          guided.steps=before.concat(pending.slice(0,pos[0]),fresh,pending.slice(pos[pos.length-1]+1));
          // Descuenta los segundos que ya pasaron en el paso actual.
          while(guided.idx<guided.steps.length){
            const z=guided.steps[guided.idx];
            if(elapsed>0 && z.ex===x && elapsed>=z.sec*1000){
              elapsed-=z.sec*1000;
              if(z.set){if(z.isEdge)x._guideDone=true;else z.set.done=true;}
              guided.idx++;
              continue;
            }
            guided.leftMs=z.sec*1000-(z.ex===x?elapsed:0);
            break;
          }
          if(guided.idx>=guided.steps.length)guided.leftMs=0;
        }
      }else{
        guided.steps.forEach(z=>{
          if(z.ex===x){
            z.name=n.name;
            if(z.kind!=='TRANSICIÓN'&&z.kind!=='DESCANSO')z.notes=n.notes||'';
          }
        });
      }
    }
    mbTrainLabels(t);
    if(guided)guided.steps.forEach(z=>{if(z.ex&&z.ex.mbLabel)z.phase=z.ex.mbLabel;});
    t.warmup=r.warmup;t.cooldown=r.cooldown;
    mbPersist(r);
    if(after)after();
    return true;
  },cancelled);
}

/* ---------- cambiar ejercicio ---------- */
function mbSwapOptions(r, block, i) {
  const list = block === 'final' ? r.finisherItems : r.exercises;
  const old = list[i]; if (!old) return [];
  const cfg = cxNormCfg(r.cfg || {}), lib = cxByName(old.name) || {};
  if(window.FitIAParts&&FitIAParts.active(cfg)&&old.focus&&old.focus!=='caminar'&&['a','b','c','super','circuit','core','mob','cardio','box','hiit'].includes(old.mbType)){
    const all=(r.warmupItems||[]).concat(r.exercises||[],r.finisherItems||[],r.cooldownItems||[]);
    const names=new Set(all.map(e=>e.name)),counts=new Map();
    all.forEach(e=>{if(e!==old){const f=mbFam(e.name);counts.set(f,(counts.get(f)||0)+1);}});
    const hist=v5History(r.id);
    return mbPartsAvailable(cfg,old.focus).filter(e=>!names.has(e.n)&&!counts.has(mbFam(e.n))&&!v5Recent(hist,e.n)).slice(0,80);
  }
  const all = (r.warmupItems || []).concat(r.exercises || [], r.finisherItems || [], r.cooldownItems || []);
  const counts = new Map();
  all.forEach(e => { if (e !== old) counts.set(mbFam(e.name), (counts.get(mbFam(e.name)) || 0) + 1); });
  const names = new Set(all.map(e => e.name));
  let pool;
  if (old.mbType === 'walk') pool = mbWalkList(cfg);
  else {
    const p = mbPool(cfg);
    const t = mbType(lib);
    pool = (p[t] || []).slice();
    if (['fuerza','calistenia'].includes(t)) pool = p.fuerza.concat(p.calistenia);
    pool = pool.filter(e => e.m === lib.m || old.mbType === 'box');
  }
  const hist=v5History(r.id);
  return pool.filter(e => !names.has(e.n) && !counts.has(mbFam(e.n)) && !v5Recent(hist,e.n))
    .map(e => ({e, s:Math.random() + (e.n.includes('(')?0:1)}))
    .sort((a,b)=>b.s-a.s).slice(0,40).map(x=>x.e);
}
function cxSwapOptionsLegacy205(r, block, i) {
  const list = block === 'final' ? r.finisherItems : r.exercises;
  const old = list[i]; if (!old) return [];
  const cfg = cxNormCfg(r.cfg || {});
  const lib = exByName(old.name);
  const inUse = new Set((r.exercises || []).concat(r.finisherItems || []).map(e => e.name));
  let pool;
  if (old.focus === 'box' || (lib && lib.m === 'Boxeo')) pool = EXERCISES.filter(e => e.m === 'Boxeo');
  else if (lib && lib.grp) pool = EXERCISES.filter(e => e.grp && (old.focus === 'caminar' ? /camin|senderismo|marcha/i.test(e.n) || e.grp === 'aire' : true));
  else if (old.pattern) { const p = old.pattern; pool = (CX_CANDS[p] || []).map(n => exByName(n)).filter(Boolean).concat(EXERCISES.filter(e => lib && e.m === lib.m)); }
  else pool = EXERCISES.filter(e => lib && e.m === lib.m && e.m !== 'Movilidad');
  if (window.FitIALib && FitIALib.loaded && lib) {
    const extra = FitIALib.list.filter(e => lib.xl ? (e.p === lib.p || e.m === lib.m) : (e.m === lib.m || (lib.m === 'Boxeo' && e.t === 'box')));
    pool = pool.concat(extra);
  }
  if (window.FitIALib && FitIALib.loaded && lib && (old.focus === 'caminar' || lib.t === 'caminar')) {
    pool = FitIALib.list.filter(e => e.t === 'caminar' && !/intervalos|nocturna|matutina/.test(e.n)).concat(pool.filter(e => e && /camin|senderismo|marcha/i.test(e.n)));
  }
  const seen = new Set();
  pool = pool.filter(e => e && !seen.has(e.n) && seen.add(e.n) && !inUse.has(e.n) && cxUsable(e, cfg));
  pool.sort((a, b) => ((lib && b.m === lib.m) - (lib && a.m === lib.m)) || ((lib && b.e === lib.e) - (lib && a.e === lib.e)));
  return pool;
}
function cxSwapOptions(r,block,i){
 if(r&&r.multi)return mbChoices(r,block,i);
 const h=v5History(r&&r.id);
 return cxSwapOptionsLegacy205(r,block,i).filter(e=>!v5Recent(h,e.n));
}
function cxSwap(r, block, i, name) {
  if (r) mbEnsure(r);
  if (r && r.multi) return mbReplace(r, block, i, name);
  if (r && r.multi) {
    const list = block === 'final' ? r.finisherItems : r.exercises;
    const old = list[i]; if (!old) return false;
    const opts = mbSwapOptions(r, block, i);
    const pick = name ? opts.find(e => e.n === name) : opts[0];
    if (!pick) return false;
    const n = { ...old, name: pick.n };
    mbSetTime(n, cxExSec(old), cxNormCfg(r.cfg || {}));
    list[i] = n;
    cxRefresh(r);
    return true;
  }
  const list = block === 'final' ? r.finisherItems : r.exercises;
  const old = list[i]; if (!old) return false;
  const opts = r.multi ? mbSwapOptions(r, block, i) : cxSwapOptions(r, block, i);
  const pick = name ? opts.find(e => e.n === name) : opts[0];
  if (!pick) return false;
  const cfg = cxNormCfg(r.cfg || {});
  let n;
  if (pick.m === 'Boxeo') n = { ...old, name: pick.n, type: 'rounds' };
  else if (pick.grp) { n = { ...old, name: pick.n, type: old.type === 'rounds' && pick.lt !== 'rounds' ? 'time' : old.type }; if (n.type === 'time' || n.type === 'distance') n.notes = (old.interval ? '' : '') + cxPaceText(pick.n, Math.round(cxWorkSec(old) * num(old.sets, 1) / 60), cfg); }
  else if (pick.xl && (pick.t === 'caminar' || pick.t === 'cardio') && cxIsEndurance(old)) {
    n = { ...old, name: pick.n, type: 'time' }; n.notes = cxPaceText(pick.n, Math.round(cxWorkSec(old) * num(old.sets, 1) / 60), cfg);
  }
  else { n = cxStrengthEx(pick.n, old.pattern || cxPatternOf(pick.n), cfg, old.focus); n.sets = old.sets; n.block = old.block; if (old.notes && /Finalizador|Complementario/.test(old.notes)) n.notes = old.notes; }
  n.block = old.block || 'principal';
  if (r.timing === 2) {
    n.transition = old.transition ?? 40; n.secPerRep = 3.5;
    if (!pick.grp) delete n.continuous;
  }
  list[i] = n;
  if (r.timing === 2) cxFitSession(r, cfg); else cxRefresh(r);
  return true;
}

/* ---------- progresión según historial ---------- */
function cxHistoryFor(r) {
  const ids = [r.id].concat(r.planRef ? [] : []);
  const list = (S.workouts || []).filter(w => (w.routineId && ids.includes(w.routineId)) || (!w.routineId && w.name === r.name) || (r.savedName && w.name === r.savedName));
  return list.sort((a, b) => (b.d + (b.t || '')).localeCompare(a.d + (a.t || '')));
}
function cxProgression(r) {
  const hist = cxHistoryFor(r);
  if (!hist.length) return null;
  const last = hist[0];
  const exs = last.exercises || [];
  const planned = (r.exercises || []).concat(r.finisherItems || []);
  let plannedSets = 0, doneSets = 0; const rpes = [];
  planned.forEach(p => {
    const w = exs.find(x => x.name === p.name);
    if (!w) return;
    plannedSets += Math.max(1, Math.round(num(p.sets, 1)));
    (w.sets || []).forEach(s => { if (s.done) { doneSets++; if (num(s.rpe)) rpes.push(num(s.rpe)); } });
  });
  exs.forEach(x => { if (!planned.some(p => p.name === x.name)) (x.sets || []).forEach(s => { if (s.done && num(s.rpe)) rpes.push(num(s.rpe)); }); });
  if (num(last.rpe)) rpes.push(num(last.rpe));
  const ratio = plannedSets ? doneSets / plannedSets : 0;
  const avg = rpes.length ? rpes.reduce((a, b) => a + b, 0) / rpes.length : null;
  const safe = cxSafe();
  let dir = 'igual', why = '';
  if (ratio < 0.8 || (avg !== null && avg >= 8.5)) { dir = 'bajar'; why = ratio < 0.8 ? 'la última vez completaste ' + Math.round(ratio * 100) + '% de las series' : 'la última vez se sintió muy dura (RPE ' + r1(avg) + ')'; }
  else if (ratio >= 0.99 && (avg === null || avg <= 6.5)) { dir = 'subir'; why = avg === null ? 'completaste todas las series' : 'completaste todo con esfuerzo bajo (RPE ' + r1(avg) + ')'; }
  else { dir = 'igual'; why = avg !== null ? 'la última vez fue un esfuerzo medio (RPE ' + r1(avg) + ')' : 'completaste casi todo'; }
  const changes = [];
  const apply = (e) => {
    const c = { name: e.name, from: '', to: '' };
    if (dir === 'subir') {
      if (e.type === 'reps') {
        if (num(e.kg) > 0) { c.from = e.kg + ' kg'; e.kg = r1(num(e.kg) + (num(e.kg) >= 20 ? 2.5 : 1)); c.to = e.kg + ' kg'; }
        else {
          const m = String(e.reps).match(/\d+/g);
          c.from = e.reps + ' reps';
          if (m) { const top = Math.min(20, Math.max(...m.map(Number)) + (safe ? 1 : 2)); e.reps = m.length > 1 ? Math.min(...m.map(Number)) + '-' + top : String(top); }
          c.to = e.reps + ' reps';
        }
      } else if (e.type === 'rounds') {
        if (e.sets < (safe ? 6 : 8)) { c.from = e.sets + ' rounds'; e.sets += 1; c.to = e.sets + ' rounds'; }
        else { c.from = fmtDur(e.time); e.time = Math.min(safe ? 120 : 180, e.time + 15); c.to = fmtDur(e.time); }
      } else {
        c.from = fmtDur(e.time);
        e.time = Math.round(e.time * 1.1 / 5) * 5;
        if (e.time >= 600) e.time = Math.min(e.time, Math.round(num(e._maxTime, 3600)));
        c.to = fmtDur(e.time);
      }
    } else if (dir === 'bajar') {
      if (e.type === 'reps') {
        if (num(e.kg) > 0) { c.from = e.kg + ' kg'; e.kg = Math.max(0, r1(num(e.kg) - (num(e.kg) >= 20 ? 2.5 : 1))); c.to = e.kg + ' kg'; }
        else { const m = String(e.reps).match(/\d+/g); c.from = e.reps + ' reps'; if (m) { const lo = Math.max(3, Math.min(...m.map(Number)) - 2); e.reps = m.length > 1 ? lo + '-' + Math.max(lo, Math.max(...m.map(Number)) - 2) : String(lo); } c.to = e.reps + ' reps'; }
      } else if (e.sets > 1) { c.from = e.sets + (e.type === 'rounds' ? ' rounds' : ' series'); e.sets -= 1; c.to = e.sets + (e.type === 'rounds' ? ' rounds' : ' series'); }
      else { c.from = fmtDur(e.time); e.time = Math.max(30, Math.round(e.time * 0.9 / 5) * 5); c.to = fmtDur(e.time); }
      if (num(e.rpe)) e.rpe = Math.max(4, num(e.rpe) - 1);
    }
    if (c.from && c.from !== c.to) changes.push(c);
  };
  return { dir, why, date: last.d, avg, ratio, apply, changes };
}

window.FitIACoach = { cxLocal, cxGenerate, cxNormCfg, cxSwap, cxSwapOptions, cxCues, cxProgression, cxRefresh, cxSessionSeconds, cxSessionKcal, cxPaceInfo, CX_COMBOS };

/* ===================== planes de 4/8 semanas ===================== */
function cxWeekFactor(weeks, w) {
  // [factor de volumen, etiqueta]
  if (weeks === 4) return [[1, 'Base'], [1.1, 'Progresión'], [1.18, 'Progresión'], [0.75, 'Descarga']][w - 1];
  return [[1, 'Base'], [1.08, 'Progresión'], [1.15, 'Progresión'], [0.75, 'Descarga'], [1.15, 'Construcción'], [1.22, 'Construcción'], [1.28, 'Pico'], [0.75, 'Descarga']][w - 1];
}
function cxDayTemplates(cfg) {
  if(window.FitIAParts&&FitIAParts.active(cfg)&&!(cfg.focus.every(f=>f==='full')&&['box','caminar'].includes(cfg.goal))){
    const n=cfg.weekdays.length;
    return Array.from({length:n},(_,i)=>{
      const d=mbWeekFocus(cfg.focus.map(f=>f==='full'?'bp_full':f),i,n);
      return {label:d.focus.map(f=>String(FitIAParts.label(f)).replace(/^[^\p{L}]+/u,'')).join(' + '),focus:d.focus,bpOffset:d.bpOffset,goal:cfg.goal};
    });
  }
  const f = cfg.focus || [];
  const eq = cfg.equip || [];
  const box = f.includes('box') || cfg.goal === 'box' || ((eq.includes('costal') || eq.includes('guantes')) && !f.length);
  const walkGoal = cfg.goal === 'caminar' || cfg.goal === 'bajar' || f.includes('caminar');
  const strF = f.filter(x => CX_STRENGTH_F.includes(x));
  const cardioF = f.filter(x => ['cardio', 'aire', 'airelibre', 'deportes', 'hiit'].includes(x));
  const strength = strF.length ? strF : ['full'];
  const T = {
    box: { label: 'Box', focus: ['box'], goal: cfg.goal === 'box' ? 'box' : cfg.goal },
    fuerza: { label: 'Fuerza', focus: strength, goal: cfg.goal === 'caminar' ? 'bajar' : cfg.goal },
    caminar: { label: 'Caminata', focus: ['caminar'], goal: 'caminar' },
    cardio: { label: 'Cardio / aire libre', focus: cardioF.length ? cardioF : ['airelibre'], goal: cfg.goal },
    movilidad: { label: 'Movilidad', focus: ['full'], goal: 'movilidad' },
    mixto: { label: box ? 'Box + caminata' : 'Fuerza + caminata', focus: (box ? ['box'] : strength).concat(['caminar']), goal: cfg.goal }
  };
  const n = cfg.weekdays.length;
  let seq;
  if (cfg.goal === 'movilidad') seq = ['movilidad', 'caminar', 'movilidad', 'fuerza', 'caminar', 'movilidad'];
  else if (cfg.goal === 'caminar' || (f.length === 1 && f[0] === 'caminar')) seq = ['caminar', 'mixto', 'caminar', 'fuerza', 'caminar', 'cardio'];
  else if (box && walkGoal) seq = ['box', 'caminar', 'fuerza', 'caminar', 'mixto', 'cardio'];
  else if (box) seq = ['box', 'fuerza', 'box', 'caminar', 'fuerza', 'cardio'];
  else if (walkGoal) seq = ['fuerza', 'caminar', 'cardio', 'caminar', 'mixto', 'fuerza'];
  else if (cardioF.length && !strF.length) seq = ['cardio', 'caminar', 'cardio', 'fuerza', 'caminar', 'cardio'];
  else seq = ['fuerza', 'caminar', 'fuerza', 'cardio', 'fuerza', 'caminar'];
  if (n === 1) seq = [seq[0]];
  return seq.slice(0, n).map(k => T[k]);
}
function cxWalkMinutesForWeek(cfg, weeks, w) {
  const gentle = cxGentle(cfg);
  const start = gentle ? 20 : 25;
  const top = weeks === 4 ? (gentle ? 40 : 50) : (gentle ? 50 : 60);
  const [k, tag] = cxWeekFactor(weeks, w);
  if (tag === 'Descarga') return Math.max(15, Math.round((start + (top - start) * ((w - 2) / Math.max(1, weeks - 2))) * 0.75 / 5) * 5);
  const idx = w <= 4 ? w - 1 : w - 2; // sin contar descargas
  const steps = weeks === 4 ? 2 : 5;
  return Math.round((start + (top - start) * (idx / steps)) / 5) * 5;
}
async function cxBuildPlan(cfg, useAI) {
  cfg = cxNormCfg(cfg);
  if (window.FitIALib && !FitIALib.loaded) { try { await FitIALib.load(); } catch (_) {} }
  const weeks = cfg.weeks;
  const templates = cxDayTemplates(cfg);
  const today = dkey();
  // empieza hoy si hoy es día elegido; si no, el siguiente día elegido
  let start = today;
  for (let i = 0; i < 7; i++) { if (cfg.weekdays.includes(parseD(start).getDay())) break; start = addDays(start, 1); }
  const startDow = parseD(start).getDay();
  const order = cfg.weekdays.slice().sort((a, b) => ((a - startDow + 7) % 7) - ((b - startDow + 7) % 7));
  const plan = { id: uid(), v: 1, created: Date.now(), weeks, cfg: copyData(cfg), start, source: 'local', days: [], title: '' };
  let aiUsed = false;
  for (let w = 1; w <= weeks; w++) {
    const [k, tag] = cxWeekFactor(weeks, w);
    for (let di = 0; di < order.length; di++) {
      const wd = order[di];
      const offset = (w - 1) * 7 + ((wd - startDow + 7) % 7);
      const date = addDays(start, offset);
      const t = templates[di];
      const dcfg = cxNormCfg({ ...cfg, focus: t.focus, goal: t.goal, bpOffset:t.bpOffset||0, minutes: cfg.minutes, mode: 'sesion' });
      let r;
      if (useAI && !aiUsed && w === 1) { r = await cxGenerate(dcfg); aiUsed = r.source === 'ai'; }
      else r = cxLocal(dcfg);
      // Cada sesión conserva el tiempo elegido; la progresión cambia la intensidad dentro de los límites.
      const all = r.exercises.concat(r.finisherItems);
      if (tag === 'Descarga') {
        all.forEach(e => { e.rpe = clamp((num(e.rpe) || 5) - 1, 3, cxRpeCap(dcfg)); });
        all.forEach(e => { if ((e.type === 'reps' || e.type === 'rounds') && e.sets > 2) e.sets--; });
      } else if (k > 1) {
        all.forEach(e => {
          if (e.type === 'reps' || e.type === 'rounds') e.rpe = clamp((num(e.rpe) || 5) + 1, 3, cxRpeCap(dcfg));
        });
      }
      cxFitSession(r, dcfg);
      r.name = 'S' + w + ' · ' + t.label + ' · ' + fmtShort(date);
      r.planRef = { planId: plan.id, week: w, date };
      cxRefresh(r);
      plan.days.push({ date, week: w, weekday: wd, label: t.label, tag, routine: r });
    }
  }
  plan.source = aiUsed ? 'ai' : 'local';
  plan.end = plan.days.length ? plan.days[plan.days.length - 1].date : start;
  const goals = lbl(CX_GOALS, cfg.goal);
  plan.title = 'Plan de ' + weeks + ' semanas · ' + plain(goals) + ' · ' + cfg.weekdays.length + ' días/sem';
  return plan;
}
function cxActivePlan() { return S.coachPlan && Array.isArray(S.coachPlan.days) ? S.coachPlan : null; }
function cxPlanToday() {
  const p = cxActivePlan(); if (!p) return null;
  const d = dkey();
  return p.days.find(x => x.date === d) || null;
}
function cxPlanNext() {
  const p = cxActivePlan(); if (!p) return null;
  const d = dkey();
  return p.days.find(x => x.date > d) || null;
}
function cxDayDone(day) {
  if(day.weekly && day.routine){
    const matches=(S.workouts||[]).filter(w=>w.routineId===day.routine.id).length;
    if(day.done===true)return true;
    if(day.done===false)return matches>(day.ignoredWorkouts||0);
    return matches>0;
  }
  return (S.workouts || []).some(w => w.d === day.date && (w.routineId === day.routine.id || w.name === day.routine.name));
}

/* ===================== interfaz ===================== */
let CX_LAST = null; // última sesión generada en la hoja (para pruebas)

function cxChips(arr, attr, isOn, multi) {
  return '<div class="chips qr-chips">' + arr.map(([k, l]) => '<button type="button" class="chip ' + (isOn(k) ? 'on' : '') + '" data-' + attr + '="' + k + '"' + (multi ? ' aria-pressed="' + isOn(k) + '"' : '') + '>' + l + '</button>').join('') + '</div>';
}
function cxCfgFromPrefs() {
  const p = S.quickPrefs || {};
  const c = S.coachPrefs || {};
  const saved = window.FitIALib ? FitIALib.savedEquip() : null;
  if (saved && !Array.isArray(c.equip) && !Array.isArray(p.equip)) return cxNormCfg({ ...p, ...c, equip: saved });
  return cxNormCfg({ ...p, ...c, focus: Array.isArray(c.focus) ? c.focus : p.focus, equip: Array.isArray(c.equip) ? c.equip : p.equip, minutes: c.minutes || p.minutes });
}
function cxSavePrefs(cfg) {
  S.coachPrefs = copyData(cfg);
  S.quickPrefs = { ...(S.quickPrefs || {}), minutes: cfg.minutes, focus: cfg.focus.filter(f => QR_FOCUS.some(x => x[0] === f)), equip: cfg.equip };
  save();
}

function cxConfigHtml(cfg) {
  const online = getKey() && isOnline();
  const std = [15, 30, 45, 60, 90];
  const custom = !std.includes(cfg.minutes);
  let h = wkModeHtml(cfg.mode);
  if (cfg.mode === 'plan') h += '<div class="seg" style="margin-bottom:8px"><button type="button" data-weeks="4" class="' + (cfg.weeks === 4 ? 'on' : '') + '">Plan de 4 semanas</button><button type="button" data-weeks="8" class="' + (cfg.weeks === 8 ? 'on' : '') + '">Plan de 8 semanas</button></div>';
  h += '<h3>1. ¿Cuánto tiempo tienes' + (cfg.mode === 'plan' ? ' por sesión' : '') + '?</h3>' + cxChips(std.map(n => [n, n + ' min']).concat([['custom', 'Otro']]), 'time', k => k === 'custom' ? custom : (!custom && cfg.minutes === +k)) +
    (custom ? '<label class="f">Minutos (5 a 120)</label><input class="inp" type="number" id="cxCustom" min="5" max="120" step="1" inputmode="numeric" value="' + cfg.minutes + '">' : '');
  h += '<h3 style="margin-top:18px">2. ¿Qué quieres entrenar?</h3><p class="small muted" style="margin:4px 0 0">Puedes elegir varias opciones. Combina por ejemplo Box + Caminar.</p>' +
    (window.FitIAParts ? FitIAParts.html(cfg.focus, true) : cxChips(CX_FOCUS, 'focus', k => cfg.focus.includes(k), true));
  if (cfg.focus.includes('caminar') || cfg.goal === 'caminar') {
    h += '<label class="f">Tipo de caminata</label>' + cxChips([['auto', 'Donde sea'], ['playa', '🏖️ En la playa'], ['arena', 'En arena'], ['inclinada', 'Con pendiente'], ['senderismo', 'Senderismo'], ['aire', '🌳 Al aire libre'], ['interiores', 'En interiores']].concat((cfg.equip || []).includes('caminadora') ? [['caminadora', '🏃 En caminadora']] : []), 'place', k => (cfg.walkPlace || 'auto') === k) +
      '<label class="f">Estilo</label>' + cxChips([['auto', 'Automático'], ['continuo', 'Continua'], ['intervalos', 'Intervalos caminar-trotar']], 'style', k => (cfg.walkStyle || 'auto') === k);
  }
  h += '<h3 style="margin-top:18px">3. Tu objetivo</h3>' + cxChips(CX_GOALS, 'goal', k => cfg.goal === k);
  h += '<h3 style="margin-top:18px">4. Tu nivel</h3>' + cxChips(CX_LEVELS, 'level', k => cfg.level === k);
  if (window.FitIALib) h += FitIALib.equipSectionHtml(cfg);
  else h += '<h3 style="margin-top:18px">5. Equipo disponible</h3><p class="small muted" style="margin:4px 0 0">El peso corporal siempre está disponible.</p>' + cxChips(CX_EQUIP, 'eq', k => cfg.equip.includes(k), true);
  h += '<h3 style="margin-top:18px">6. Intensidad</h3>' + cxChips(CX_INT, 'int', k => cfg.intensity === k) + (cxSafe() && cfg.intensity === 'alta' ? '<p class="small muted">Por tu edad la intensidad se mantiene moderada (RPE máximo 7).</p>' : '');
  h += '<h3 style="margin-top:18px">7. Lesiones o zonas a evitar <span class="small muted">(opcional)</span></h3>' + cxChips(CX_INJ, 'inj', k => cfg.injuries.includes(k), true);
  h += '<h3 style="margin-top:18px">8. Días de entreno por semana</h3><p class="small muted" style="margin:4px 0 0">' + (cfg.mode === 'plan' ? 'El plan se acomoda en estos días.' : 'Se usa para tus planes de semanas.') + '</p>' +
    cxChips(CX_WD.map(([k, l]) => [k, l + '<small style="display:block;font-size:10px">' + CX_WD_FULL[k].slice(0, 3) + '</small>']), 'wd', k => cfg.weekdays.includes(+k), true) +
    '<p class="small muted">' + cfg.weekdays.length + ' día' + (cfg.weekdays.length === 1 ? '' : 's') + ' por semana</p>';
  h += '<div class="note" style="margin-top:12px">' + (online ? 'La IA usará estas opciones. Si no responde, se crea igual con el generador sin conexión.' : 'Se creará sin conexión con el generador automático, usando la biblioteca de ejercicios y actividades.') + (cxSafe() ? '<br>Para tu edad: técnica primero, RPE máximo 7 y volumen moderado.' : '') + '</div>';
  return h;
}

function cxHowHtml(name) {
  const c = cxCues(name);
  return '<details class="cx-how"><summary>Cómo se hace</summary><ul>' + c.cues.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><div class="cx-mistake">⚠️ Error común: ' + esc(c.mistake) + '</div></details>';
}
function cxPresc(e) {
  if(e.type==='reps'&&e.rx===5){
    const side=positive(e.secPerRep)>4?' por lado':'';
    return esc(e.sets+' × '+e.reps+' reps'+side)+(e.rest?' · descanso '+esc(e.restRange||fmtDur(e.rest)):'');
  }
  const base = cxPrescBase(e);
  return base + (e.repHint ? ' · ' + esc(e.repHint) : '');
}
function cxPrescBase(e) {
  const s = Math.max(1, Math.round(num(e.sets, 1)));
  const unit = e.type === 'rounds' ? (s === 1 ? 'round' : 'rounds') : (s === 1 ? 'serie' : 'series');
  let work;
  if (e.type === 'reps') work = esc(e.reps || '10') + ' reps';
  else if (e.type === 'distance') work = fmtDist(e.dist) + (e.time ? ' · ' + fmtDur(e.time) : '');
  else work = fmtDur(e.time);
  let t = s + ' ' + unit + ' × ' + work;
  if (num(e.kg) > 0) t += ' · ' + e.kg + ' kg';
  return t;
}
function cxExCard(e, i, block, editable) {
  const meta = [];
  if (e.loadHint) meta.push(esc(e.loadHint));
  else if (positive(e.rest)) meta.push('Descanso ' + fmtDur(e.rest));
  if (e.tempo && e.type === 'reps') meta.push('Tempo ' + esc(e.tempo));
  if (num(e.rpe)) meta.push('RPE ' + esc(e.rpe));
  if (e.transition != null) meta.push('Total ~' + fmtDur(cxExSec(e)) + ' (incluye ' + fmtDur(e.transition) + ' de transición)');
  if (e.group) meta.unshift(esc(e.group));
  const lib = exByName(e.name);
  return '<div class="card tight qr-ex cx-ex" data-cx="' + i + '" data-block="' + block + '"><div class="between"><b class="fi-title">' + (window.FitIAImages ? FitIAImages.html(e.name, 'sm') : '') + '<span>' + (i + 1) + '. ' + (!window.FitIAImages && lib ? lib.i + ' ' : '') + esc(e.name) + '</span></b>' +
    (editable ? '<div class="row" style="gap:4px"><button type="button" class="btn sm" data-cxact="swap" aria-label="Cambiar ejercicio">↻ Cambiar</button><button type="button" class="icon-btn" data-cxact="remove" aria-label="Quitar">✕</button></div>' : '') + '</div>' +
    '<div class="cx-presc">' + cxPresc(e) + '</div>' + (meta.length ? '<div class="small muted">' + meta.join(' · ') + '</div>' : '') +
    (e.combos && e.combos.length ? '<div class="cx-combos"><b>Combos:</b> ' + e.combos.map(c => '<span class="tag">' + esc(Array.isArray(c) ? cxComboText(c) : c) + '</span>').join(' ') + '</div>' : '') +
    (e.notes ? '<div class="small" style="margin-top:4px">' + esc(e.notes) + '</div>' : '') +
    cxHowHtml(e.name) +
    (editable ? '<details class="cx-edit"><summary>Editar series, tiempo y descanso</summary><div class="log-grid">' + lf(e.type === 'rounds' ? 'Rounds' : 'Series', 'sets', e.sets, 'number', 'min="1" max="30" step="1"') +
      (e.type === 'time' || e.type === 'rounds' ? lf('Segundos', 'time', e.time, 'number', 'min="5"') : lf('Repeticiones', 'reps', e.reps, 'text')) +
      lf('Descanso (s)', 'rest', e.rest, 'number') + lf('Peso (kg)', 'kg', e.kg || '', 'number', 'placeholder="0"') + '</div></details>' : '') +
    '</div>';
}
function cxPhaseCard(title, list, min) {
  if (!list || !list.length) return '';
  return '<div class="card tight cx-phase"><b>' + title + ' · ' + min + ' min</b><div class="list" style="margin-top:6px">' + list.map(e => '<div class="item">' + (window.FitIAImages ? FitIAImages.html(e.name, 'sm') : '') + '<div class="grow"><b>' + esc(e.name) + '</b><span>' + (e.sets > 1 ? e.sets + ' × ' : '') + fmtDur(e.time) + (e.notes ? ' · ' + esc(e.notes) : '') + '</span></div></div>').join('') + '</div></div>';
}
function cxWalkSummary(r) {
  const walks = (r.exercises || []).concat(r.finisherItems || []).filter(e => /camin|senderismo|marcha|trotar/i.test(e.name));
  if (!walks.length) return '';
  let mins = 0, steps = 0, km = 0;
  walks.forEach(e => {
    const m = cxExSec(e) / 60; mins += m;
    const p = cxPaceInfo(e.name, m, r.cfg); if (p) { steps += p.steps; km += p.km; }
  });
  const today = num(S.steps[dkey()]);
  const goalSteps = cxGentle(cxNormCfg(r.cfg || {})) ? 8000 : 10000;
  return '<div class="note cx-walk" style="margin-top:10px">🚶 Caminata: ~' + Math.round(mins) + ' min · ~' + (Math.round(km * 100) / 100) + ' km · ~' + Math.round(steps).toLocaleString('es-MX') + ' pasos. Meta diaria sugerida: ' + goalSteps.toLocaleString('es-MX') + ' pasos' + (today ? ' (hoy llevas ' + today.toLocaleString('es-MX') + ')' : '') + '.</div>';
}
function cxDurationNote(r, editable) {
  const target = num(r.targetMin || (r.cfg && r.cfg.minutes));
  const sec = cxSessionSeconds(r);
  const off = target && Math.abs(sec - target * 60) > target * 60 * 0.1;
  let h = '<div class="small muted cx-duration">Tiempo estimado: ' + esc(fmtDur(sec)) + (target ? ' · elegiste ' + target + ' min' : '') + '. Incluye ejercicio, descansos y cambios entre ejercicios.</div>';
  if (editable && target && (r.timing !== 2 || off || (r.multi && sec !== target * 60))) {
    h += '<div class="small muted" style="margin-top:6px">' + (r.timing !== 2 ? 'Esta sesión se guardó con una versión anterior. ' : '') +
      '<button type="button" class="btn sm" data-cxact="fit-time">Ajustar a ' + target + ' min</button></div>';
  }
  return h;
}
function cxSessionHtml(r, opts = {}) {
  mbEnsure(r);
  const editable = opts.editable !== false;
  cxRefresh(r);
  const cfg = cxNormCfg(r.cfg || {});
  let h = '<div class="qr-summary"><span class="tag">' + esc(r.source === 'ai' ? '✨ Creada con IA' : '⚙️ Generada sin conexión') + '</span><b>' + (r.multi ? esc(mbDur(cxSessionSeconds(r))) : '~' + r.estMin + ' min') + '</b><span class="small muted">~' + r.estKcal + ' kcal</span></div>' +
    cxDurationNote(r, editable) +
    (r.fallback ? '<p class="small muted">' + esc(r.fallback) + '</p>' : '') +
    '<div class="small muted" style="margin:4px 0 8px">Objetivo: ' + esc(plain(lbl(CX_GOALS, cfg.goal))) + ' · Nivel: ' + esc(cfg.level) + ' · Intensidad: ' + esc(cfg.intensity) + (cfg.injuries.length ? ' · Evitando: ' + esc(cfg.injuries.map(k => lbl(CX_INJ, k).toLowerCase()).join(', ')) : '') + '</div>';
  if (opts.progression) h += opts.progression;
  if (editable) h += '<label class="f">Nombre</label><input class="inp" id="cxName" value="' + esc(r.name) + '">';
  else h += '<h3 style="margin-top:8px">' + esc(r.name) + '</h3>';
  if (r.multi) h += '<div style="margin-top:10px"><b>' + mbBlocks(r).length + ' bloques · ' + esc(mbDur(cxSessionSeconds(r))) + ' en total</b></div><div style="margin-top:10px">' + mbRender(r, editable) + '</div>';
  else {
  h += '<div style="margin-top:10px">' + cxPhaseCard('🔥 Calentamiento', r.warmupItems, r.warmupMin) + '</div>';
  h += '<h3 class="cx-block">💪 Bloque principal · ' + cxMin(cxPhaseSec(r.exercises)) + ' min</h3>' + (r.exercises || []).map((e, i) => cxExCard(e, i, 'main', editable)).join('');
  if (r.finisherItems && r.finisherItems.length) h += '<h3 class="cx-block">⚡ Finalizador · ' + cxMin(cxPhaseSec(r.finisherItems)) + ' min</h3>' + r.finisherItems.map((e, i) => cxExCard(e, i, 'final', editable)).join('');
  h += cxPhaseCard('🧘 Vuelta a la calma y estiramientos', r.cooldownItems, r.cooldownMin);
  }
  h += cxWalkSummary(r);
  if (r.boxing) h += '<div class="card tight cx-box"><b>🥊 Rounds de box</b><div class="small muted">' + (r.boxing.sequence ? r.boxing.rounds + ' rounds en total · ' + fmtDur(r.boxing.sequence.reduce((a, b, i, arr) => a + b.sets * b.work + (b.sets - 1) * b.rest + (i < arr.length - 1 ? positive(arr[i + 1].transition) : 0), 0)) + ' con descansos y transiciones' : r.boxing.rounds + ' rounds de ' + fmtDur(r.boxing.work) + ' con ' + fmtDur(r.boxing.rest) + ' de descanso') + '</div>' +
    (r.boxing.combos.length ? '<div class="cx-combos">' + r.boxing.combos.map(c => '<span class="tag">' + esc(cxComboText(c)) + '</span>').join(' ') + '</div>' : '') +
    '<button type="button" class="btn block" data-cxact="rounds" style="margin-top:8px">⏱️ Iniciar rounds con timer</button></div>';
  h += '<p class="note" style="margin-top:10px">' + (cxSafe() ? 'Entrena con técnica, toma agua y descansa. Si usas pesas, hazlo con supervisión de un adulto o entrenador. ' : '') + 'Si algo te duele, detente.</p>';
  return h;
}

function cxStartRounds(r) {
  if (!r.boxing) return;
  T.cfg.rounds = r.boxing.rounds; T.cfg.work = r.boxing.work; T.cfg.rest = r.boxing.rest;
  closeAllSheets();
  openBoxTimer(false, true);
  if (r.boxing.sequence && r.boxing.sequence.length) {
    const flat = [];
    r.boxing.sequence.forEach((b, bi) => {
      for (let i = 0; i < b.sets; i++) {
        const next = r.boxing.sequence[bi + 1];
        flat.push({ name: b.name, work: b.work, rest: i < b.sets - 1 ? b.rest : (next ? positive(next.transition) : 0) });
      }
    });
    T.sequence = flat;
    T.rounds = flat.length;
    T.left = flat[0].work;
  }
  const m = $('#timerScreen');
  if (m && r.boxing.combos.length) {
    const box = document.createElement('div'); box.className = 'card tight'; box.style.marginTop = '12px';
    box.innerHTML = '<b>Combos de esta sesión</b><div class="cx-combos" style="margin-top:6px">' + r.boxing.combos.map(c => '<span class="tag">' + esc(cxComboText(c)) + '</span>').join(' ') + '</div>';
    $('.inner', m).appendChild(box);
  }
}
async function cxStartSession(r, before) {
  if (TRAIN) {
    if (!(await confirmBox('Tienes un entrenamiento sin terminar. ¿Descartarlo y empezar esta rutina?', 'Empezar esta rutina'))) return false;
    stopWork(); TRAIN = null; $('#trainScreen')?.remove();
  }
  if (before) before();
  closeAllSheets();
  startTraining(r.id, copyData(r));
  return true;
}
function cxSaveRoutine(r) {
  const clean = copyData(r); delete clean.fallback;
  clean.savedName = clean.name;
  const i = S.routines.findIndex(x => x.id === clean.id);
  if (i >= 0) S.routines[i] = clean; else S.routines.push(clean);
  save();
  return clean;
}

/* hoja principal: Rutina con IA */
function cxSheet(opts = {}) {
  let cfg = cxCfgFromPrefs();
  if (opts.mode) cfg.mode = opts.mode;
  let closed = false, r = null, saved = false, plan = null, prog = null, progApplied = false;
  const sh = openSheet('✨ Rutina con IA', '<div id="cxBody"></div>', { footer: '<div id="cxFooter" style="width:100%;display:flex;gap:8px"></div>', onClose: () => { closed = true; } });
  const body = $('#cxBody', sh.el), footer = $('#cxFooter', sh.el);
  const syncCustom = () => { const c = $('#cxCustom', body); if (c) cfg.minutes = c.value === '' ? '' : num(c.value); };
  const weekly = (plan) => wkController({
    body, footer, plan,
    closed: () => closed,
    setWeekly: () => { cfg.mode = 'semanal'; },
    back: (mode) => { cfg.mode = mode; config(); }
  });
  const config = () => {
    if (cfg.mode === 'semanal') { weekly(null); return; }
    body.innerHTML = cxConfigHtml(cfg);
    footer.innerHTML = '<button class="btn primary block" id="cxGo">' + (cfg.mode === 'plan' ? '📅 Crear plan de ' + cfg.weeks + ' semanas' : '✨ Crear mi rutina') + '</button>';
    $$('[data-mode]', body).forEach(b => b.onclick = () => { syncCustom(); cfg.mode = b.dataset.mode; config(); });
    $$('[data-weeks]', body).forEach(b => b.onclick = () => { syncCustom(); cfg.weeks = +b.dataset.weeks; config(); });
    $$('[data-time]', body).forEach(b => b.onclick = () => { syncCustom(); cfg.minutes = b.dataset.time === 'custom' ? (std0(cfg.minutes) ? 40 : cfg.minutes) : +b.dataset.time; config(); });
    $$('[data-focus]', body).forEach(b => b.onclick = () => { syncCustom(); const f = b.dataset.focus; cfg.focus = cfg.focus.includes(f) ? cfg.focus.filter(x => x !== f) : [...cfg.focus, f]; config(); });
    if (window.FitIAParts) FitIAParts.bind(body, cfg, () => { syncCustom(); config(); });
    $$('[data-place]', body).forEach(b => b.onclick = () => { syncCustom(); cfg.walkPlace = b.dataset.place; config(); });
    $$('[data-style]', body).forEach(b => b.onclick = () => { syncCustom(); cfg.walkStyle = b.dataset.style; config(); });
    $$('[data-goal]', body).forEach(b => b.onclick = () => { syncCustom(); cfg.goal = b.dataset.goal; config(); });
    $$('[data-level]', body).forEach(b => b.onclick = () => { syncCustom(); cfg.level = b.dataset.level; config(); });
    $$('[data-int]', body).forEach(b => b.onclick = () => { syncCustom(); cfg.intensity = b.dataset.int; config(); });
    $$('[data-inj]', body).forEach(b => b.onclick = () => { syncCustom(); const k = b.dataset.inj; cfg.injuries = cfg.injuries.includes(k) ? cfg.injuries.filter(x => x !== k) : [...cfg.injuries, k]; config(); });
    $$('[data-eq]', body).forEach(b => b.onclick = () => {
      syncCustom(); const k = b.dataset.eq;
      if (k === 'nada') cfg.equip = [];
      else cfg.equip = cfg.equip.includes(k) ? cfg.equip.filter(x => x !== k) : [...cfg.equip.filter(x => x !== 'nada'), k];
      if (window.FitIALib) FitIALib.onEquipChange(cfg);
      config();
    });
    if (window.FitIALib) FitIALib.bindEquip(body, cfg, () => { syncCustom(); config(); });
    $$('[data-wd]', body).forEach(b => b.onclick = () => {
      syncCustom(); const k = +b.dataset.wd;
      if (cfg.weekdays.includes(k)) { if (cfg.weekdays.length > 1) cfg.weekdays = cfg.weekdays.filter(x => x !== k); }
      else if (cfg.weekdays.length < 6) cfg.weekdays = [...cfg.weekdays, k];
      else toast('Máximo 6 días por semana');
      cfg.days = cfg.weekdays.length; config();
    });
    $('#cxGo', footer).onclick = generate;
    body.onclick = null;
  };
  const std0 = (m) => [15, 30, 45, 60, 90].includes(+m);
  const validate = () => {
    syncCustom();
    if (!Number.isInteger(Number(cfg.minutes)) || num(cfg.minutes) < 5 || num(cfg.minutes) > 120) { toast('Elige un tiempo de 5 a 120 minutos'); return false; }
    cfg.minutes = Number(cfg.minutes);
    return true;
  };
  const loading = (txt) => { body.innerHTML = '<div class="empty" style="padding:45px 10px"><div style="font-size:36px;margin-bottom:12px">✨</div><b>' + txt + '</b><p class="small">Adaptándola a tus opciones.</p></div>'; footer.innerHTML = ''; };
  const generate = async () => {
    if (!validate()) return;
    cxSavePrefs(cfg); requestPersistence();
    if (cfg.mode === 'plan') {
      loading('Preparando tu plan de ' + cfg.weeks + ' semanas…');
      const p = await cxBuildPlan(cfg, true);
      if (closed) return;
      plan = p; planView(); return;
    }
    loading('Preparando tu rutina…');
    const g = await cxGenerate(cfg);
    if (closed) return;
    r = g; saved = false; progApplied = false; CX_LAST = r;
    result();
  };
  const progressionHtml = () => {
    const savedR = S.routines.find(x => x.id === r.id) || r;
    const p = cxProgression({ ...savedR, name: r.name });
    prog = p;
    if (!p) return '';
    const icon = p.dir === 'subir' ? '📈' : p.dir === 'bajar' ? '📉' : '➖';
    const txt = p.dir === 'subir' ? 'Sugerencia: sube un poco (más reps, tiempo o peso).' : p.dir === 'bajar' ? 'Sugerencia: baja un poco el volumen o el peso hoy.' : 'Sugerencia: mantén lo mismo y mejora la técnica.';
    return '<div class="note cx-prog" style="margin-bottom:10px">' + icon + ' ' + esc(txt) + '<br><span class="small">Porque ' + esc(p.why) + ' (' + fmtShort(p.date) + ').</span>' +
      (p.dir !== 'igual' && !progApplied ? ' <button type="button" class="btn sm" data-cxact="apply-prog" style="margin-top:6px">Aplicar sugerencia</button>' : '') + (progApplied ? ' <b>✓ Aplicada</b>' : '') + '</div>';
  };
  const result = () => {
    body.oninput = null;
    body.innerHTML = cxSessionHtml(r, { progression: progressionHtml() }) +
      '<div class="row wrap-row"><button class="btn block" id="cxAgain">↻ Regenerar</button><button class="btn block" id="cxBack">Cambiar opciones</button></div>';
    footer.innerHTML = '<button class="btn block" id="cxSave">' + (saved ? '✓ Actualizar' : '💾 Guardar') + '</button><button class="btn primary block" id="cxStart">▶ Entrenar ahora</button>';
    $('#cxName', body).oninput = (ev) => { r.name = ev.target.value; };
    body.oninput = (ev) => {
      if (ev.target.id === 'cxName') { r.name = ev.target.value; return; }
      const c = ev.target.closest('[data-cx]'); if (!c || !ev.target.dataset.f) return;
      const list = c.dataset.block === 'final' ? r.finisherItems : r.exercises;
      const e = list[+c.dataset.cx], f = ev.target.dataset.f;
      e[f] = f === 'reps' ? ev.target.value : ev.target.value === '' ? '' : positive(ev.target.value);
      if (f === 'sets') e.sets = Math.max(1, Math.round(num(e.sets, 1)));
      cxRefresh(r);
      const sm = $('.qr-summary', body); if (sm) { $('b', sm).textContent = '~' + r.estMin + ' min'; $$('span', sm)[1].textContent = '~' + r.estKcal + ' kcal'; }
      const dn = $('.cx-duration', body); if (dn) dn.textContent = 'Tiempo estimado: ' + fmtDur(cxSessionSeconds(r)) + (r.targetMin ? ' · elegiste ' + r.targetMin + ' min' : '') + '. Incluye ejercicio, descansos y cambios entre ejercicios.';
    };
    body.onclick = (ev) => {
      const b = ev.target.closest('[data-cxact]'); if (!b) return;
      const a = b.dataset.cxact;
      if (a === 'rounds') { cxStartRounds(r); return; }
      if (a === 'fit-time') { cxFitSession(r, cxNormCfg({ ...(r.cfg || {}), minutes: r.targetMin || 30 })); result(); return; }
      if (a === 'apply-prog') {
        if (prog && !progApplied) { (r.exercises || []).concat(r.finisherItems || []).forEach(e => prog.apply(e)); progApplied = true; if (r.timing === 2) cxFitSession(r, cxNormCfg(r.cfg || {})); else cxRefresh(r); toast('Sugerencia aplicada'); }
        result(); return;
      }
      const c = b.closest('[data-cx]'); if (!c) return;
      const i = +c.dataset.cx, block = c.dataset.block;
      if (a === 'remove') { (block === 'final' ? r.finisherItems : r.exercises).splice(i, 1); cxRefresh(r); }
      if (a === 'swap') { cxSwapSheet(r, block, i, () => {
        if (mbSavedMatch(r) >= 0) saved = true;
        const sc = body.scrollTop; result(); body.scrollTop = sc;
      }); return; }
      const sc = body.scrollTop; result(); body.scrollTop = sc;
    };
    $('#cxAgain', body).onclick = generate;
    $('#cxBack', body).onclick = () => { body.onclick = null; body.oninput = null; config(); };
    $('#cxSave', footer).onclick = () => { r.name = ($('#cxName', body) || {}).value?.trim() || r.name || 'Mi rutina'; cxSaveRoutine(r); saved = true; toast('Rutina guardada en Mis rutinas'); $('#cxSave', footer).textContent = '✓ Actualizar'; };
    $('#cxStart', footer).onclick = () => { r.name = ($('#cxName', body) || {}).value?.trim() || r.name || 'Mi rutina'; cxStartSession(r, () => { if (saved) cxSaveRoutine(r); }); };
    body.scrollTop = 0;
  };
  const planView = (week) => {
    const w = week || 1;
    const days = plan.days.filter(d => d.week === w);
    const tag = days[0] ? days[0].tag : '';
    body.innerHTML = '<div class="qr-summary"><span class="tag">' + esc(plan.source === 'ai' ? '✨ Con IA' : '⚙️ Sin conexión') + '</span><b>' + esc(plan.title) + '</b></div>' +
      '<p class="small muted">Del ' + fmtShort(plan.start) + ' al ' + fmtShort(plan.end) + '. Todas las sesiones duran el tiempo que elegiste. La intensidad sube poco a poco y la semana de descarga es más suave.</p>' +
      '<div class="chips qr-chips">' + Array.from({ length: plan.weeks }, (_, i) => '<button type="button" class="chip ' + (w === i + 1 ? 'on' : '') + '" data-pw="' + (i + 1) + '">Sem ' + (i + 1) + '</button>').join('') + '</div>' +
      '<div class="small" style="margin:6px 0"><b>Semana ' + w + ':</b> ' + esc(tag) + '</div>' +
      days.map((d, i) => '<div class="card tight"><div class="between"><div><b>' + esc(CX_WD_FULL[d.weekday][0].toUpperCase() + CX_WD_FULL[d.weekday].slice(1)) + ' ' + fmtShort(d.date) + ' · ' + esc(d.label) + '</b><div class="small muted">~' + d.routine.estMin + ' min · ~' + d.routine.estKcal + ' kcal · ' + d.routine.exercises.length + ' ejercicios</div></div><button type="button" class="btn sm" data-pd="' + plan.days.indexOf(d) + '">Ver</button></div>' +
        '<div class="small muted" style="margin-top:6px">' + d.routine.exercises.slice(0, 4).map(e => esc(e.name) + ' (' + esc(cxPresc(e)) + ')').join(' · ') + '</div></div>').join('') +
      '<div class="row wrap-row"><button class="btn block" id="cxPlanBack">Cambiar opciones</button></div>';
    footer.innerHTML = '<button class="btn primary block" id="cxPlanSave">📅 Guardar plan y ponerlo en mi calendario</button>';
    $$('[data-pw]', body).forEach(b => b.onclick = () => planView(+b.dataset.pw));
    $$('[data-pd]', body).forEach(b => b.onclick = () => cxPlanDaySheet(plan, +b.dataset.pd, false));
    $('#cxPlanBack', body).onclick = config;
    $('#cxPlanSave', footer).onclick = () => {
      S.coachPlan = copyData(plan); save();
sh.close(); go('hoy'); toast('Plan guardado: revisa tu entreno de hoy');
    };
    body.scrollTop = 0;
  };
  if ((opts.viewPlan && cxActivePlan() && cxActivePlan().weekly) || opts.weeklyPlan) {
    weekly(opts.weeklyPlan || cxActivePlan());
  } else if (opts.viewPlan && cxActivePlan()) { plan = cxActivePlan(); planView(); }
  else if (opts.routine) { if (!opts.routine.multi) { mbEnsure(opts.routine); mbPersistExisting(opts.routine); } r = copyData(opts.routine); saved = !!S.routines.find(x => x.id === r.id); CX_LAST = r; result(); }
  else config();
  return sh;
}
function cxSwapSheet(r, block, i, done) {
  mbEnsure(r);
  return mbOpenChoices(r, block, i, name => {
    if (!cxSwap(r, block, i, name)) return false;
    mbPersist(r);
    if (done) done();
    return true;
  });
}

/* ver un día del plan */
function cxPlanDaySheet(plan, idx, active) {
  const d = plan.days[idx]; if (!d) return;
  if(plan.weekly)return wkOpenPlan(plan,d.date);
  const r = d.routine;
  if (!r.multi) { mbEnsure(r); mbPersistExisting(r); }
  const sh = openSheet(esc(CX_WD_FULL[d.weekday]) + ' ' + fmtShort(d.date), cxSessionHtml(r, { editable: true }), { footer: '<button class="btn block" id="cxdSave">💾 Guardar en Mis rutinas</button><button class="btn primary block" id="cxdStart">▶ Entrenar ahora</button>' });
  const redraw=()=>{
    const body=$('.body',sh.el),top=body.scrollTop;
    body.innerHTML=cxSessionHtml(r,{editable:true});body.scrollTop=top;
  };
  sh.el.onclick = (ev) => {
    if (ev.target.closest('[data-cxact="rounds"]')) cxStartRounds(r);
    const b = ev.target.closest('[data-cxact="swap"]');
    if (b) {
      const card = b.closest('[data-cx]'); if (!card) return;
      const name = $('#cxName', sh.el); if (name && name.value.trim()) r.name = name.value.trim();
      mbOpenChoices(r, card.dataset.block, +card.dataset.cx, chosen => {
        if (!cxSwap(r, card.dataset.block, +card.dataset.cx, chosen)) return false;
        mbPersist(r); redraw(); return true;
      });
    }
    const rm=ev.target.closest('[data-cxact="remove"]');
    if(rm){
      const card=rm.closest('[data-cx]');
      if(card && card.dataset.block!=='warm'&&card.dataset.block!=='cool'){
        const list=mbGetList(r,card.dataset.block);list.splice(+card.dataset.cx,1);
        mbRefit(r,{...(r.cfg||{}),minutes:r.targetMin||30});mbPersist(r);redraw();
      }
    }
    if(ev.target.closest('[data-cxact="fit-time"]')){cxFitSession(r,cxNormCfg({...(r.cfg||{}),minutes:r.targetMin||30}));mbPersist(r);redraw();}
  };
  sh.el.oninput=(ev)=>{
    const t=ev.target;
    if(t.id==='cxName'){r.name=t.value;return;}
    const card=t.closest('[data-cx]');if(!card||!t.dataset.f)return;
    const e=mbGetList(r,card.dataset.block)[+card.dataset.cx];if(!e)return;
    const f=t.dataset.f;e[f]=f==='reps'?t.value:t.value===''?'':positive(t.value);
    if(f==='sets')e.sets=Math.max(1,Math.round(num(e.sets,1)));
    cxRefresh(r);
  };
  sh.el.onchange=(ev)=>{if(ev.target.matches('#cxName,[data-f]'))mbPersist(r);};
  $('#cxdSave', sh.el).onclick = () => { cxSaveRoutine(r); toast('Rutina guardada en Mis rutinas'); };
  $('#cxdStart', sh.el).onclick = () => cxStartSession(r);
}

/* plan activo: tarjeta */
function cxPlanCardHtml(context) {
  const p = cxActivePlan();
  if (!p) return context === 'rutinas' ? '<button class="btn block" data-act="cx-plan-new" style="margin-bottom:12px">📅 Plan de 4/8 semanas con IA</button>' : '';
  const today = cxPlanToday(), next = cxPlanNext();
  const done = p.days.filter(cxDayDone).length;
  let h = '<div class="card cx-plan"><div class="between"><h3>📅 ' + esc(p.title) + '</h3><button class="icon-btn" data-act="cx-plan-menu" aria-label="Opciones del plan">⋯</button></div>' +
    '<div class="small muted">' + done + '/' + p.days.length + ' sesiones completadas · termina el ' + fmtShort(p.end) + '</div><div class="bar" style="margin:8px 0"><i style="width:' + (done / Math.max(1, p.days.length) * 100) + '%;background:var(--acc)"></i></div>';
  if (today) {
    const r = today.routine;
    h += '<div class="cx-today"><b>Entreno de hoy: ' + esc(today.label) + '</b> <span class="tag g">Sem ' + today.week + ' · ' + esc(today.tag) + '</span><div class="small muted">~' + r.estMin + ' min · ~' + r.estKcal + ' kcal · ' + r.exercises.slice(0, 3).map(e => esc(e.name)).join(', ') + '</div>' +
      (cxDayDone(today) ? '<div class="small" style="color:var(--acc);margin-top:6px">✅ Completado hoy</div>' : '') +
      '<div class="row" style="margin-top:8px"><button class="btn primary block" data-act="cx-plan-start" data-i="' + p.days.indexOf(today) + '">▶ Entrenar ahora</button><button class="btn" data-act="cx-plan-day" data-i="' + p.days.indexOf(today) + '">Ver</button></div></div>';
  } else if (dkey() < p.start) h += '<div class="small">Tu plan empieza el ' + fmtDate(p.start) + ' ' + fmtShort(p.start) + '.</div>';
  else if (next) h += '<div class="small">Hoy toca descanso 😌 · Siguiente: ' + esc(CX_WD_FULL[next.weekday]) + ' ' + fmtShort(next.date) + ' · ' + esc(next.label) + ' <button class="link" data-act="cx-plan-day" data-i="' + p.days.indexOf(next) + '">Ver</button></div>';
  else h += '<div class="small">🏁 Terminaste tu plan. <button class="link" data-act="cx-plan-new">Crear otro</button></div>';
  h += '<button class="btn sm block" data-act="cx-plan-view" style="margin-top:8px">Ver plan completo</button></div>';
  return h;
}
function cxPlanViewSheet() {
  const p = cxActivePlan();
  if(p&&p.weekly)return wkOpenPlan(p); if (!p) return cxSheet({ mode: 'plan' });
  let week = (cxPlanToday() || cxPlanNext() || p.days[p.days.length - 1]).week;
  const sh = openSheet('📅 ' + esc(p.title), '<div id="cxpv"></div>');
  const draw = () => {
    const days = p.days.filter(d => d.week === week);
    $('#cxpv', sh.el).innerHTML = '<div class="chips qr-chips">' + Array.from({ length: p.weeks }, (_, i) => '<button type="button" class="chip ' + (week === i + 1 ? 'on' : '') + '" data-pw="' + (i + 1) + '">Sem ' + (i + 1) + '</button>').join('') + '</div>' +
      '<div class="small" style="margin:6px 0"><b>Semana ' + week + ':</b> ' + esc(days[0] ? days[0].tag : '') + '</div>' +
      days.map(d => '<div class="card tight"><div class="between"><div><b>' + (cxDayDone(d) ? '✅ ' : d.date === dkey() ? '📍 ' : '') + esc(CX_WD_FULL[d.weekday]) + ' ' + fmtShort(d.date) + ' · ' + esc(d.label) + '</b><div class="small muted">~' + d.routine.estMin + ' min · ~' + d.routine.estKcal + ' kcal</div></div><div class="row" style="gap:4px"><button class="btn sm" data-pd="' + p.days.indexOf(d) + '">Ver</button><button class="btn sm primary" data-ps="' + p.days.indexOf(d) + '">▶</button></div></div>' +
        '<div class="small muted" style="margin-top:6px">' + d.routine.exercises.slice(0, 4).map(e => esc(e.name)).join(' · ') + '</div></div>').join('');
    $$('[data-pw]', sh.el).forEach(b => b.onclick = () => { week = +b.dataset.pw; draw(); });
    $$('[data-pd]', sh.el).forEach(b => b.onclick = () => cxPlanDaySheet(p, +b.dataset.pd, true));
    $$('[data-ps]', sh.el).forEach(b => b.onclick = () => cxStartSession(p.days[+b.dataset.ps].routine));
  };
  draw();
}

/* rutinas guardadas: ver sesión completa */
function cxSavedSheet(id) {
  const r = S.routines.find(x => x.id === id); if (!r) return;
  cxSheet({ routine: r });
}

/* ---------- enganches con la app existente ---------- */
quickRoutineSheet = function () { cxSheet(); };


/* ---------- Entrenar ahora: sesión guiada con el mismo cálculo de tiempo ---------- */
let CX_GUIDE = null;
function cxTrainRest(e, s) {
  if (!TRAIN || !TRAIN.cx || !e || !e.cxCoach) return null;
  const i = e.sets.indexOf(s);
  const later = e.sets.slice(i + 1).some(x => !x.done) || e.sets.slice(0, i).some(x => !x.done);
  if (later) return { sec: s.rest === '' || s.rest == null ? positive(e.rest) : positive(s.rest), phase: 'DESCANSO' };
  const idx = TRAIN.ex.indexOf(e);
  const order = TRAIN.ex.slice(idx + 1).concat(TRAIN.ex.slice(0, idx));
  const next = order.find(x => x.sets.some(y => !y.done));
  if (next) {
    TRAIN.idx = TRAIN.ex.indexOf(next);
    return { sec: next.transition != null ? positive(next.transition) : 40, phase: 'TRANSICIÓN' };
  }
  return { sec: 0, phase: 'DESCANSO' };
}
function cxStartPause(pause) {
  if (!pause || pause.sec <= 0) { speak('Serie terminada'); return; }
  startRestInTrain(pause.sec);
  T.phase = pause.phase;
  updateTimerUI();
}
function cxTrainWork(e, s) {
  if (!e || !s) return 0;
  if (e.type === 'reps' && e.cxCoach) return positive(e.cxWork) || cxWorkSec({ type: 'reps', reps: e.target || s.reps });
  return positive(s.time) || (e.cxCoach ? positive(e.cxWork) : 0);
}

function numsRange(v){return /-/.test(String(v||''));}
function cxGuideSteps(t) {
  const steps = [];
  const add = (e, phase, workFn, isEdge) => {
    const sets = isEdge ? [{ time: cxWorkSec(e), done: !!e._guideDone }] : e.sets;
    const pending = sets.map((s, i) => ({ s, i })).filter(x => !x.s.done);
    if (!pending.length) return;
    const tr = positive(e.transition);
    if (tr && pending.length === sets.length) steps.push({ kind: 'TRANSICIÓN', sec: tr, phase, name: e.name, notes: 'Prepárate para el siguiente ejercicio.', ex: e });
    pending.forEach((x, j) => {
      const work = workFn(e, x.s);
      const manual = !isEdge && e.type === 'reps';
      const targetRep = x.s.guideReps || (manual ? (String(e.target || x.s.reps || '10').match(/\d+/g)||['10']) : null);
      let repText='';
      if(manual){
        const nums=Array.isArray(targetRep)?targetRep.map(Number):[Number(targetRep)];
        repText=String(nums.length>1?Math.round((nums[0]+nums[nums.length-1])/2):nums[0]);
        // La serie indica el objetivo máximo del rango, salvo que el usuario use el centro.
        repText=String(nums[nums.length-1]);
      }
      steps.push({
        kind: e.type === 'rounds' ? 'ROUND' : 'TRABAJO', sec: work, phase, name: e.name, manual,
        detail: manual ? 'Serie ' + (x.i + 1) + '/' + sets.length + ' · ' + repText + ' reps' + (e.secPerRep > 4 ? ' por lado' : '') + (numsRange(e.target) ? ' (' + e.target + ')' : '') :
          isEdge ? '' : (e.type === 'rounds' ? 'Round ' : 'Serie ') + (x.i + 1) + ' de ' + sets.length + (e.type === 'reps' ? ' · ' + (e.target || x.s.reps || 10) + ' reps controladas' : ''),
        notes: e.notes || '', group: e.group || '', ex: e, set: x.s, isEdge
      });
      if (x.i < sets.length - 1) {
        const rest = isEdge ? positive(e.rest) : (x.s.rest === '' || x.s.rest == null ? positive(e.rest) : positive(x.s.rest));
        if (rest > 0) steps.push({ kind: 'DESCANSO', sec: rest, phase, name: e.name, ex: e, notes: e.group && /caminata|cardio/i.test(e.group) ? 'Recupera el ritmo suavemente.' : 'Descansa y toma agua.' });
      }
    });
  };
  (t.cx.warm || []).forEach(e => add(e, e.mbLabel || '🔥 Calentamiento', e => cxWorkSec(e), true));
  t.ex.forEach(e => add(e, e.mbLabel || (e.cxFinal ? '⚡ Finalizador' : '💪 Bloque principal'), cxTrainWork, false));
  (t.cx.cool || []).forEach(e => add(e, e.mbLabel || '🧘 Vuelta a la calma', e => cxWorkSec(e), true));
  return steps.filter(s => s.sec > 0);
}

function cxOpenGuide() {
  if (!TRAIN || !TRAIN.cx) return;
  if (WORK) { toast('Termina o cancela primero la serie que está en curso'); return; }
  stopTick(); T.running = false; T.mode = 'train'; pill();
  const t = TRAIN;
  let g = t.cx.guide;
  if (!g || g.idx >= g.steps.length) {
    g = { steps: cxGuideSteps(t), idx: 0, running: true, last: Date.now(), iv: null, skipped: 0 };
    if (g.steps.length) g.leftMs = g.steps[0].sec * 1000;
    t.cx.guide = g;
  }
  CX_GUIDE = g;
  $('#cxGuide')?.remove();
  const m = document.createElement('div');
  m.id = 'cxGuide'; m.className = 'fullscreen'; m.style.zIndex = '68';
  document.body.appendChild(m);
  g.running = true; g.last = Date.now();

  const finishStep = (skipped) => {
    const st = g.steps[g.idx];
    if (st && st.set) {
      if (st.isEdge) st.ex._guideDone = true;
      else if (!skipped) {
        st.set.done = true;
        if (st.ex.type === 'time' || st.ex.type === 'rounds' || st.ex.type === 'distance') st.set.time = st.sec;
        const i = t.ex.indexOf(st.ex); if (i >= 0) t.idx = i;
      } else {
        st.set.done = true;
      }
    }
    if (skipped) g.skipped++;
    g.idx++;
    while (g.idx < g.steps.length) {
      const n = g.steps[g.idx];
      if (n.set && !n.isEdge && n.set.done) { g.idx++; continue; }
      break;
    }
    if (g.idx < g.steps.length) g.leftMs = g.steps[g.idx].sec * 1000;
    else { g.leftMs = 0; g.running = false; clearInterval(g.iv); }
  };
  const announce = () => {
    beep(880, 180); vibrate([150, 80, 150]);
    const st = g.steps[g.idx];
    if (!st) { speak('¡Terminaste tu rutina! Excelente trabajo.'); return; }
    const remWork = g.steps.slice(g.idx + 1).filter(x => x.kind !== 'DESCANSO' && x.kind !== 'TRANSICIÓN').length;
    if (st.kind === 'DESCANSO') speak('Descanso ' + st.sec + ' segundos');
    else if (st.kind === 'TRANSICIÓN') speak('Se acabó el descanso. Prepárate para ' + st.name);
    else {
      const prefix = remWork === 0 ? 'Último bloque: ' : '';
      speak(prefix + st.name + (st.detail ? '. ' + st.detail : ''));
    }
  };
  const close = () => {
    tick(false);
    g.running = false; clearInterval(g.iv); g.iv = null;
    m.remove(); CX_GUIDE = null;
    if (TRAIN === t) drawTrain();
    pill();
  };
  const renderGuide = () => {
    const st = g.steps[g.idx];
    const remaining = st ? Math.max(0, Math.ceil(g.leftMs / 1000)) + g.steps.slice(g.idx + 1).reduce((a, x) => a + x.sec, 0) : 0;
    const next = g.steps.slice(g.idx + 1).find(x => x.set);
    m.innerHTML = '<div class="inner"><div class="between"><h2>🏃 Sesión guiada</h2><div class="row" style="gap:6px"><button class="btn sm ghost" id="cgVoice">' + (S.settings.voice ? '🔊 Voz ON' : '🔇 Voz OFF') + '</button><button class="x" id="cgClose" aria-label="Volver al entrenamiento">✕</button></div></div>' +
      '<div class="small muted" style="margin:8px 0 18px">' + esc(t.name) + ' · quedan ' + fmtT(remaining) + '</div>' +
      '<div class="bar"><i style="width:' + Math.round((g.steps.length ? g.idx / g.steps.length : 1) * 100) + '%;background:var(--acc)"></i></div>' +
      (st ? '<div class="card" style="text-align:center;margin-top:18px"><div class="small muted">' + esc(st.phase) + (st.group ? ' · ' + esc(st.group) : '') + '</div>' +
        '<div class="phase" style="margin-top:16px">' + esc(st.kind) + '</div>' + (window.FitIAImages && st.name ? (window.FitIAVideos ? FitIAVideos.html(st.name, 'guide') : FitIAImages.html(st.name, 'guide')) : '') + '<h2>' + esc(st.name) + '</h2>' +
        (st.detail ? '<div class="small">' + esc(st.manual ? (numsRange(st.ex && st.ex.target) ? 'Rango: ' + st.ex.target + ' repeticiones' : '') : st.detail) + '</div>' : '') +
        (st.manual ? '<div class="bigtime" id="cgReps" style="margin:22px 0;font-size:30px">' + esc(st.detail.split(' (')[0]) + '</div><p class="small muted">Ritmo de 3-4 segundos por repetición' + (st.ex && st.ex.loadHint ? ' · ' + esc(st.ex.loadHint) : '') + '</p><button type="button" class="btn primary block" id="cgDone" style="min-height:52px;margin:12px 0">✓ Hecho</button>' :
        '<div class="bigtime" id="cgTime" style="margin:22px 0">' + fmtT(Math.ceil(g.leftMs / 1000)) + '</div>') +
        (st.ex && st.ex.repHint && st.kind !== 'TRANSICIÓN' && st.kind !== 'DESCANSO' ? '<p class="small">' + esc(st.ex.repHint) + '</p>' : '') +
        (st.notes ? '<p class="small muted">' + esc(st.notes) + '</p>' : '') +
        (st.name && exByName(st.name) ? cxHowHtml(st.name) : '') +
        (st.ex && t.cx.source && st.ex.srcKey ? '<button type="button" class="btn block" id="cgSwap" style="margin-top:10px">↻ Cambiar ejercicio</button>' : '') + '</div>' +
        (next ? '<div class="card tight"><span class="small muted">Después</span><div><b>' + esc(next.name) + '</b> · ' + esc(next.detail || fmtDur(next.sec)) + '</div></div>' : '') +
        '<div class="row" style="margin-top:16px"><button class="btn primary block" id="cgPause">' + (g.running ? '⏸ Pausar' : '▶ Continuar') + '</button><button class="btn" id="cgSkip">Saltar paso</button></div>' +
        '<p class="small muted" style="margin-top:14px">La sesión avanza sola por el calentamiento, los ejercicios, los descansos y la vuelta a la calma. Si saltas pasos, terminarás antes del tiempo elegido.</p>'
        : '<div class="card" style="text-align:center;margin-top:24px"><h2>✅ Sesión completada</h2><p>' + (g.skipped ? 'Terminaste la guía; algunos pasos se saltaron.' : 'Completaste todas las partes de tu rutina.') + '</p><button class="btn primary block" id="cgFinish">Terminar y guardar</button></div>') +
      '<button class="btn ghost block" id="cgManual" style="margin-top:10px">Volver al entrenamiento manual</button></div>';
    $('#cgClose', m).onclick = close;
    if ($('#cgVoice', m)) $('#cgVoice', m).onclick = () => { S.settings.voice = !S.settings.voice; save(); renderGuide(); if (S.settings.voice) speak('Coach de voz activado'); };
    $('#cgManual', m).onclick = close;
    if ($('#cgDone', m)) $('#cgDone', m).onclick = () => {
      const current=g.steps[g.idx];
      if(!current||!current.manual)return;
      finishStep(false);
      g.running=g.idx<g.steps.length;
      g.last=Date.now();
      if(g.running&&!g.iv)g.iv=setInterval(()=>tick(true),250);
      announce();renderGuide();
    };
    if ($('#cgSwap', m)) $('#cgSwap', m).onclick = () => {
      tick(false);
      const was = g.running;
      g.running = false; g.last = Date.now();
      const resume = () => {
        g.running = was && g.idx < g.steps.length;
        g.last = Date.now();
        renderGuide();
      };
      mbTrainSwap(t, g.steps[g.idx].ex, resume, resume);
    };
    if ($('#cgPause', m)) $('#cgPause', m).onclick = () => { tick(false); g.running = !g.running; g.last = Date.now(); renderGuide(); };
    if ($('#cgSkip', m)) $('#cgSkip', m).onclick = () => { finishStep(true); g.last = Date.now(); renderGuide(); };
    if ($('#cgFinish', m)) $('#cgFinish', m).onclick = () => { close(); finishTraining(); };
  };
  function tick(draw = true) {
    if (TRAIN !== t) { clearInterval(g.iv); m.remove(); return; }
    if (!g.running) return;
    const now = Date.now();
    let delta = Math.max(0, now - g.last);
    g.last = now;
    let changed = false;
    while (g.running && g.idx < g.steps.length) {
      if(g.steps[g.idx].manual)break;
      if(delta<g.leftMs)break;
      delta -= g.leftMs;
      finishStep(false);
      changed = true;
    }
    if (g.idx < g.steps.length && !g.steps[g.idx].manual) g.leftMs -= delta;
    if (changed) { announce(); renderGuide(); }
    else if (draw) {
      // Actualiza sólo los tiempos restantes sin reconstruir los controles.
      const el = $('#cgTime', m);
      if (el) el.textContent = fmtT(Math.ceil(g.leftMs / 1000));
      const info = m.querySelector('.inner > .small.muted');
      const remaining = Math.ceil(g.leftMs / 1000) + g.steps.slice(g.idx + 1).reduce((a, x) => a + x.sec, 0);
      if (info) info.textContent = t.name + ' · quedan ' + fmtT(remaining);
    }
  }
  clearInterval(g.iv);
  g.iv = setInterval(() => tick(true), 250);
  g.tick = tick;
  renderGuide();
}

const _cxStartTraining = startTraining;
startTraining = function (id, transient = null) {
  const before = TRAIN;
  let arg = transient;
  const src0 = transient || S.routines.find(x => x.id === id);
  if(src0&&src0.multi&&!TRAIN)mbEnsure(src0);
  if (src0 && !TRAIN && !src0.multi && (src0.exercises || []).length) {
    mbEnsure(src0);
    mbPersistExisting(src0);
    arg = copyData(src0);
  }
  if (src0 && src0.cx && (src0.finisherItems || []).length) {
    arg = copyData(src0);
    arg.exercises = (arg.exercises || []).concat(src0.finisherItems.map(e => ({ ...e, block: 'final' })));
  }
  _cxStartTraining(id, arg);
  if (TRAIN && TRAIN !== before) {
    const src = transient || S.routines.find(x => x.id === id);
    if (src) {
      TRAIN.routineId = src.id;
      if (src.cx) cxRefresh(src);
      TRAIN.cx = src.cx ? { boxing: src.boxing || null, finisher: (src.finisherItems || []).map(e => e.name), warm: copyData(src.warmupItems || []), cool: copyData(src.cooldownItems || []), total: cxSessionSeconds(src) } : null;
      if (TRAIN.cx) {
        const items = (src.exercises || []).concat((src.finisherItems || []).map(e => ({ ...e, block: 'final' })));
        TRAIN.ex.forEach((x, i) => {
          const e = items[i]; if (!e) return;
          x.cxCoach = true; x.cxWork = cxWorkSec(e); x.transition = positive(e.transition); x.loadHint=e.loadHint||''; x.secPerRep=e.secPerRep||0;
          x.cxFinal = e.block === 'final';
          if (e.type === 'distance' && !positive(e.time)) x.sets.forEach(y => { y.time = cxWorkSec(e); });
        });
      }
    }
    if (TRAIN.cx && src && src.multi) {
      const labels = {};
      mbBlocks(src).forEach((b,i) => b.entries.forEach(({e}) => { labels[e.mb] = (i+1) + '. ' + b.title + ' · ' + mbDur(b.sec); }));
      const items = (src.exercises || []).concat(src.finisherItems || []);
      TRAIN.ex.forEach((x,i) => { if(items[i]) x.mbLabel=labels[items[i].mb] || ''; });
      TRAIN.cx.warm.forEach(x => x.mbLabel=labels[x.mb] || '');
      TRAIN.cx.cool.forEach(x => x.mbLabel=labels[x.mb] || '');
    }
    if (TRAIN && src && src.multi) mbAttachTraining(TRAIN, src);
    if (TRAIN.cx && $("#trainScreen")) drawTrain();
  }
};

const _cxFinish = finishTraining;
finishTraining = async function () {
  const t = TRAIN;
  const n0 = S.workouts.length;
  await _cxFinish();
  if (t && S.workouts.length > n0 && t.routineId) { S.workouts[S.workouts.length - 1].routineId = t.routineId; save(); }
};

const _cxDrawTrain = drawTrain;
drawTrain = function () {
  _cxDrawTrain();
  const m = $('#trainScreen'); if (!m || !TRAIN) return;
  const e = TRAIN.ex[TRAIN.idx]; if (!e) return;
  if (TRAIN.cx && TRAIN.cx.warm) {
    const chips = $('.chips', m);
    const total = TRAIN.cx.total || 0;
    if (chips) chips.insertAdjacentHTML('beforebegin', '<div class="card tight cx-guide-launch"><b>⏱️ Duración estimada: ' + esc(fmtDur(total)) + '</b><div class="small muted" style="margin:4px 0 8px">Sigue el temporizador desde el calentamiento hasta la vuelta a la calma, con descansos y cambios de ejercicio.</div><button class="btn primary block" id="cxGuideBtn">▶ ' + (TRAIN.cx.guide ? 'Continuar sesión guiada' : 'Iniciar sesión guiada completa') + '</button></div>');
    if (e.mbLabel) {
      const launch = $('.cx-guide-launch', m);
      if (launch) launch.insertAdjacentHTML('beforeend','<div class="small" style="margin-top:8px"><b>'+esc(e.mbLabel)+'</b></div>');
    }
    if ($('#cxGuideBtn', m)) $('#cxGuideBtn', m).onclick = cxOpenGuide;
  }
  const card = $('.card h2', m)?.closest('.card');
  if (card && exByName(e.name) && !$('.cx-how', card)) card.insertAdjacentHTML('beforeend', cxHowHtml(e.name));
  if (card && TRAIN.cx && TRAIN.cx.source && e.srcKey) {
    const lookup = mbTrainLabels(TRAIN);
    const planned = lookup && lookup.get(e.srcKey);
    const template = document.createDocumentFragment();
    const holder = document.createElement('div');
    holder.innerHTML = (window.FitIAImages ? (window.FitIAVideos ? FitIAVideos.html(e.name, 'guide') : FitIAImages.html(e.name, 'guide')) : '') +
      (planned ? '<div class="cx-presc" style="margin:8px 0">' + cxPresc(planned) + '</div>' : '') +
      '<button type="button" class="btn block" id="trSwap" style="margin:8px 0">↻ Cambiar ejercicio</button>';
    while (holder.firstChild) template.appendChild(holder.firstChild);
    card.firstElementChild.after(template);
    const swap = $('#trSwap', card);
    if (swap) swap.onclick = () => { const t=TRAIN; mbTrainSwap(t, t.ex[t.idx], () => { if(TRAIN===t)drawTrain(); }); };
  }
  if (TRAIN.cx && TRAIN.cx.boxing && !$('#cxRoundsBtn', m)) {
    const chips = $('.chips', m);
    if (chips) chips.insertAdjacentHTML('afterend', '<button class="btn block" id="cxRoundsBtn" style="margin-bottom:10px">🥊 Rounds con timer · ' + TRAIN.cx.boxing.rounds + ' rounds' + (TRAIN.cx.boxing.sequence ? '' : ' de ' + fmtDur(TRAIN.cx.boxing.work)) + '</button>');
    const b = $('#cxRoundsBtn', m); if (b) b.onclick = () => cxStartRounds({ boxing: TRAIN.cx.boxing });
  }
};

const _cxHoy = viewHoy;
viewHoy = function () {
  let h = _cxHoy();
  const card = cxPlanCardHtml('hoy');
  if (card) {
    const marker = '<div class="card"><div class="between"><h3>🏋️ Entrenamiento de hoy</h3>';
    h = h.includes(marker) ? h.replace(marker, card + marker) : h + card;
  }
  return h;
};
const _cxRutinas = viewRutinas;
viewRutinas = function () {
  let h = _cxRutinas();
  if (R_TAB === 'mias') {
    const anchor = '<button class="btn primary block" data-act="routine-new"';
    h = h.replace(anchor, cxPlanCardHtml('rutinas') + anchor);
    S.routines.forEach(r => {
      if (!(r.exercises || []).length) return;
      const btn = '<button class="btn primary block" data-act="train-start" data-id="' + r.id + '">▶️ Entrenar ahora</button><button class="btn" data-act="routine-edit" data-id="' + r.id + '">Editar</button></div>';
      const i = h.indexOf('data-id="' + r.id + '">▶️ Entrenar ahora');
      if (i < 0) return;
      const extra = '<div class="row" style="margin-top:8px"><button class="btn sm block" data-act="cx-view" data-id="' + r.id + '">📋 Ver sesión, cambiar ejercicios y progresión</button></div>';
      const end = h.indexOf('</div>', h.indexOf('routine-edit" data-id="' + r.id, i));
      h = h.slice(0, end + 6) + extra + h.slice(end + 6);
    });
  }
  return h;
};
const _cxCal = calendarHtml;
calendarHtml = function () {
  let h = _cxCal();
  const p = cxActivePlan(); if (!p) return h;
  p.days.forEach(d => {
    const re = new RegExp('(<button class="c [^"]*" data-act="cal-day" data-d="' + d.date + '">\\d+<span class="dots">)');
    h = h.replace(re, '$1<i style="background:var(--purple)"></i>');
  });
  const day = p.days.find(x => x.date === SEL_DATE);
  if (day) {
    const marker = '<button class="btn block" data-act="goto-day"';
    const card = '<div class="card tight cx-plan"><b>📅 Plan: ' + esc(day.label) + '</b> <span class="tag g">Sem ' + day.week + ' · ' + esc(day.tag) + '</span><div class="small muted">~' + day.routine.estMin + ' min · ~' + day.routine.estKcal + ' kcal</div><div class="row" style="margin-top:8px"><button class="btn sm primary block" data-act="cx-plan-start" data-i="' + p.days.indexOf(day) + '">▶ Entrenar</button><button class="btn sm" data-act="cx-plan-day" data-i="' + p.days.indexOf(day) + '">Ver</button></div></div>';
    h = h.replace(marker, card + marker);
  }
  if (h.includes('●</span> peso')) h = h.replace('●</span> peso', '●</span> peso · <span style="color:var(--purple)">●</span> plan');
  return h;
};

document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-act^="cx-"]'); if (!el) return;
  const a = el.dataset.act, p = cxActivePlan();
  if (a === 'cx-plan-new') cxSheet({ mode: 'plan' });
  if (a === 'cx-weekly-new') cxSheet({ mode: 'semanal' });
  if (a === 'cx-plan-view') cxPlanViewSheet();
  if (a === 'cx-plan-day' && p) cxPlanDaySheet(p, +el.dataset.i, true);
  if (a === 'cx-plan-start' && p) {
    const pr=p.days[+el.dataset.i].routine;
    if(p.weekly)cxStartSession(pr).then(ok=>{if(ok)cxOpenGuide();});
    else cxStartSession(pr);
  }
  if (a === 'cx-view') cxSavedSheet(el.dataset.id);
  if (a === 'cx-plan-menu' && p) {
    const sh = openSheet('📅 Plan', '<button class="opt" data-a="view"><span class="e">📋</span>Ver plan completo</button><button class="opt" data-a="new"><span class="e">✨</span>Crear otro plan</button><button class="opt" data-a="del"><span class="e">🗑️</span>Quitar plan del calendario</button>');
    sh.el.onclick = async (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return; sh.close();
      if (b.dataset.a === 'view') cxPlanViewSheet();
      if (b.dataset.a === 'new') cxSheet({ mode: 'plan' });
      if (b.dataset.a === 'del' && await confirmBox('¿Quitar el plan del calendario? Las rutinas guardadas se quedan en Mis rutinas.', 'Quitar')) { delete S.coachPlan; save(); render(); }
    };
  }
});


const _legacyQrGenerate = qrGenerate;
qrGenerate = async function(cfg) {
  const r = await _legacyQrGenerate(cfg);
  if (r && !r.multi) { r.cfg = r.cfg || copyData(cfg); mbEnsure(r); }
  return r;
};
const _legacyQrLocal=qrLocal;
qrLocal=function(cfg){const r=_legacyQrLocal(cfg);if(r&&!r.multi){r.cfg=r.cfg||copyData(cfg);mbEnsure(r);}return r;};
const _legacyLocalPlan=localPlan;
localPlan=function(){return mbEnsurePlan(_legacyLocalPlan());};

const _mbPlanView=cxPlanDaySheet;
function mbMigrateCoachPlan(p){
 if(!p||!Array.isArray(p.days))return p;
 let changed=false;
 p.days.forEach(d=>{if(d.routine&&!d.routine.multi){mbEnsure(d.routine);changed=true;}});
 if(changed&&p===S.coachPlan)save();
 return p;
}
const _activeCoachPlan=cxActivePlan;
cxActivePlan=function(){return mbMigrateCoachPlan(_activeCoachPlan());};

Object.assign(window, { cxExSec, cxTrainWork, cxTrainRest, cxStartPause });
/* ---------- FitIA v2.0.2: rutina semanal con IA ---------- */
const WK_BALANCED=[
 ['bp_chest_mid','bp_delt_front','bp_triceps','bp_chest_up'],
 ['bp_lats','bp_biceps','bp_abs','bp_traps'],
 ['bp_quads','bp_glutes','bp_hams','bp_calves'],
 ['bp_chest_low','bp_delt_side','bp_obliques','bp_forearm'],
 ['bp_upper_back','bp_lower_back','bp_biceps','bp_neck'],
 ['bp_glute_med','bp_adductors','bp_abductors','bp_tibialis'],
 ['bp_deep','bp_hips','bp_delt_rear','bp_triceps']
];
// El último día no comparte músculos con el primero ni con el anterior.
WK_BALANCED[3]=['bp_chest_low','bp_delt_side','bp_obliques','bp_forearm'];
WK_BALANCED[4]=['bp_upper_back','bp_lower_back','bp_biceps','bp_neck'];
WK_BALANCED[6]=['bp_deep','bp_hips','bp_lats','bp_forearm'];
WK_BALANCED[5]=['bp_glute_med','bp_adductors','bp_abductors','bp_tibialis'];

const WK_SPLITS = {
 auto:{label:'La IA decide',seq:WK_BALANCED},
 ppl:{label:'Push / Pull / Legs',seq:WK_BALANCED.map(x=>x.slice())},
 upperlower:{label:'Superior / inferior',seq:[
   ['bp_chest_mid','bp_delt_front','bp_triceps','bp_chest_up'],
   ['bp_quads','bp_glutes','bp_hams','bp_abs'],
   ['bp_lats','bp_biceps','bp_traps','bp_forearm'],
   ['bp_glute_med','bp_adductors','bp_calves','bp_tibialis'],
   ['bp_chest_low','bp_delt_side','bp_delt_rear','bp_neck'],
   ['bp_upper_back','bp_lower_back','bp_biceps','bp_hips'],
   ['bp_obliques','bp_deep','bp_abductors','bp_calves']
 ]},
 full:{label:'Cuerpo completo',seq:[
   ['bp_chest_mid','bp_quads','bp_lats','bp_delts'].filter(x=>x!=='bp_delts').concat(['bp_delt_side']),
   ['bp_biceps','bp_triceps','bp_glutes','bp_abs'],
   ['bp_chest_up','bp_hams','bp_upper_back','bp_delt_front'],
   ['bp_forearm','bp_calves','bp_traps','bp_obliques'],
   ['bp_chest_low','bp_glute_med','bp_lower_back','bp_delt_rear'],
   ['bp_deep','bp_adductors','bp_biceps','bp_triceps'],
   ['bp_neck','bp_tibialis','bp_hips','bp_abductors']
 ]},
 boxwalk:{label:'Box + caminar',seq:[
   ['bp_chest_mid','bp_delt_front','bp_triceps','box'],
   ['bp_lats','bp_biceps','bp_abs','bp_traps'],
   ['bp_quads','bp_glutes','bp_hams','bp_calves'],
   ['bp_chest_up','bp_chest_low','bp_delt_side','box'],
   ['bp_upper_back','bp_lower_back','bp_forearm','bp_biceps'],
   ['bp_glute_med','bp_adductors','bp_tibialis','bp_abductors'],
   ['bp_obliques','bp_deep','bp_hips','bp_neck','box']
 ]}
};
const WK_GROUPS = {};
[
 ['pecho',['bp_chest_up','bp_chest_mid','bp_chest_low']],
 ['espalda',['bp_upper_back','bp_lats','bp_lower_back','bp_traps']],
 ['hombros',['bp_delt_front','bp_delt_side','bp_delt_rear']],
 ['core',['bp_abs','bp_obliques','bp_deep']],
 ['gluteos',['bp_glutes','bp_glute_med','bp_abductors']],
 ['pierna posterior',['bp_hams','bp_hips']]
].forEach(([g,a])=>a.forEach(k=>WK_GROUPS[k]=g));
const wkGroup=k=>WK_GROUPS[k]||k;
const wkStrengthParts=()=>FitIAParts.groups.slice(1,4).flatMap(([,a])=>a.map(x=>x[0]));
const wkLight=f=>['caminar','box','cardio','aire','airelibre','bp_mobility','deportes'].includes(f);
const wkName=f=>plain(FitIAParts.label(f));
const wkDayName=k=>CX_WD_FULL[k][0].toUpperCase()+CX_WD_FULL[k].slice(1);

function wkDefaults(){
  const p=cxCfgFromPrefs(),old=S.weeklyPrefs;
  const per={};
  CX_WD.forEach(([k])=>per[k]={minutes:[15,20,30,45,60,90].includes(+p.minutes)?+p.minutes:(+p.minutes||30),focus:[]});
  const base={days:(p.weekdays&&p.weekdays.length?p.weekdays:[1,3,5]).slice(),per,auto:true,split:'auto',
    goal:p.goal,level:p.level,equip:(window.FitIALib&&FitIALib.savedEquip())||p.equip||[],walking:true,injuries:p.injuries||[],intensity:p.intensity||'moderada'};
  if(old&&typeof old==='object')return {...copyData(base),...copyData(old),per:{...per,...copyData(old.per||{})},equip:copyData(base.equip)};
  return base;
}
function wkCleanFocus(input,c){
  const a=Array.isArray(input)?input:typeof input==='string'?[input]:[];
  const alias={push:'bp_push',pull:'bp_pull',legs:'bp_legs',upper:'bp_upper',lower:'bp_lower',boxeo:'box',boxing:'box',caminata:'caminar',walking:'caminar',movilidad:'bp_mobility',
 chest:'pecho',pectoral:'pecho','pectorales':'pecho','pecho general':'pecho','pecho (general)':'pecho',bp_chest:'pecho',
 'upper chest':'bp_chest_up','mid chest':'bp_chest_mid','lower chest':'bp_chest_lower',back:'espalda',shoulders:'hombro',arms:'brazos',abs:'bp_abs',core:'abdomen',glutes:'bp_glutes',
 'full body':'bp_full',fullbody:'bp_full',tren_superior:'bp_upper'};
 alias['lower chest']='bp_chest_low';
  const out=[];
  for(const raw of a){
    if(typeof raw!=='string')continue;
    let f=CX_FOCUS.some(x=>x[0]===raw)?raw:'';
    if(!f){const n=norm(plain(raw)).trim();f=alias[n]||(Object.entries(FitIAParts.labels).concat(FitIAParts.legacy).find(([,l])=>norm(plain(l))===n)||[])[0]||'';}
    if(f==='caminar'&&!c.walking)continue;
    if(f&&!out.includes(f))out.push(f);
  }
  return out.slice(0,8);
}
function wkNorm(input){
  const c=copyData(input||wkDefaults());
  c.days=[...new Set((Array.isArray(c.days)?c.days:[]).map(Number).filter(d=>Number.isInteger(d)&&d>=0&&d<=6))];
  if(!c.days.length)throw new Error('Elige al menos un día para entrenar');
  c.auto=c.auto!==false;
  c.split=WK_SPLITS[c.split]?c.split:'auto';
  c.walking=c.walking!==false;
  const base=cxNormCfg({...c,focus:['bp_full'],minutes:30,days:3,weekdays:c.days,mode:'sesion'});
  Object.assign(c,{goal:base.goal,level:base.level,equip:base.equip,injuries:base.injuries,intensity:base.intensity});
  delete c.focus;delete c.weekdays;delete c.mode;delete c.minutes;
  c.per=c.per||{};
  CX_WD.forEach(([k])=>{
    const d=c.per[k]||{};
    c.per[k]={minutes:clamp(Math.round(num(d.minutes,30))||30,5,120),focus:wkCleanFocus(d.focus,{walking:true})};
  });
  return c;
}
function wkFocusGroups(f){
  if(wkLight(f))return [];
  if(f==='hiit'||f==='calistenia')return [...new Set(wkStrengthParts().map(wkGroup))];
  if(f==='full')f='bp_full';
  return [...new Set(FitIAParts.partsOf(f).filter(x=>wkStrengthParts().includes(x)).map(wkGroup))];
}
function wkLibGroups(lib,e,part){
  if(!lib||part==='warm'||part==='cool')return [];
  if(e&&['warm','cool','mob','walk','cardio','box'].includes(e.mbType))return [];
  if(['movilidad','estiramiento','caminar','cardio','box'].includes(mbType(lib)))return [];
  return [...new Set(FitIAParts.tags(lib).map(wkGroup).filter(x=>x!=='cardio'&&x!=='bp_mobility'&&x!=='box'))];
}
function wkMuscles(r){
  const out=new Set();
  if(r)mbBlocks(r).forEach(b=>b.entries.forEach(({e,part})=>wkLibGroups(cxByName(e.name),e,part||b.part).forEach(g=>out.add(g))));
  return out;
}
function wkIsAuto(c,wd){return c.auto?c.split==='auto':!c.per[wd].focus.length;}
function wkSequence(c){
  if(c.auto&&c.split!=='auto')return WK_SPLITS[c.split].seq;
  if(c.goal==='box')return WK_SPLITS.boxwalk.seq;
  if(c.goal==='movilidad')return WK_BALANCED.map((d,i)=>i%3===2?d.concat(['bp_mobility']):d);
  if(c.goal==='caminar'&&c.walking)return WK_BALANCED.map(d=>d.concat(['caminar']));
  return WK_SPLITS.auto.seq;
}
function wkDayCfg(c,wd,focus,week=1){
  let f=wkCleanFocus(focus,c);
  if(!f.length)f=[c.walking?'caminar':'bp_mobility'];
  if(c.walking&&!f.includes('caminar')&&c.per[wd].minutes>=8)f.push('caminar');
  const cfg=cxNormCfg({minutes:c.per[wd].minutes,focus:f,goal:c.goal,level:c.level,equip:c.equip,injuries:c.injuries,
    intensity:c.intensity,xlStrict:true,mode:'sesion',weekdays:c.days,bpOffset:(week-1)%3,wkWeekly:1,wkNoWalk:!c.walking});
  if(!c.walking&&cfg.goal==='caminar')cfg.goal='resistencia';
  return cfg;
}
function wkSchedule(desired,forbidden,c,index=0){
  let f=wkCleanFocus(desired,c),changed=false;
  const out=[];
  f.forEach(k=>{
    const gs=wkFocusGroups(k);
    if(!gs.some(g=>forbidden.has(g))){out.push(k);return;}
    changed=true;
    if(['hiit','calistenia'].includes(k))return;
    FitIAParts.partsOf(k==='full'?'bp_full':k).forEach(p=>{if(wkStrengthParts().includes(p)&&!forbidden.has(wkGroup(p)))out.push(p);});
  });
  if(out.length)return {focus:[...new Set(out)],changed};
  if(f.length||desired&&desired.length){
    const seq=wkSequence(c).concat(WK_SPLITS.ppl.seq,WK_SPLITS.boxwalk.seq,[['bp_abs'],['bp_biceps'],['bp_traps'],['bp_mobility']]);
    for(let i=0;i<seq.length;i++){
      const opt=wkCleanFocus(seq[(i+index)%seq.length],c);
      if(opt.length&&opt.every(k=>wkFocusGroups(k).every(g=>!forbidden.has(g)))&&opt.some(k=>!['caminar'].includes(k)))
        return {focus:opt,changed:true};
    }
  }
  return {focus:[c.walking&&(!f.length||f.includes('caminar'))?'caminar':'bp_mobility'],changed:changed||!!(desired&&desired.length&&!f.length)};
}
function wkSet(r,part,i,lib,change){
  const list=mbGetList(r,part),old=list[i],total=cxExSec(old);
  const n={...copyData(old),name:lib.n,kg:0};
  if(change){n.focus=change.focus;n.mbType=change.type;n.mbName=change.title;}
  delete n.wkBaseNotes;
  n.mbNote=mbNote(lib,n.mbType);
  mbSetTime(n,total,cxNormCfg(r.cfg||{}));
  mbSetHint(n);
  list[i]=n;
}
function wkWalk(lib){return !!lib&&(mbType(lib)==='caminar'||/^caminar( |$)/i.test(lib.n));}
function wkAllowed(lib,cfg){
  return !!lib&&cxUsable(lib,cfg)&&(!window.FitIALib||FitIALib.safeFor(lib,cfg))&&!/sparring|al fallo/i.test(lib.n)&&!(cfg.wkNoWalk&&wkWalk(lib));
}
function wkRepair(r,c,forbidden,week=new Map()){
  const cfg=cxNormCfg(r.cfg),p=mbPool(cfg),P=FitIAParts;
  const names=new Set(),fams=new Map(),max=1;
  const ctx=V5_CONTEXT.get(r);
  const hist=ctx?ctx.history:v5History(r.id);
  const peer=ctx?ctx.week:week;
  // La rutina actual ya está en el mapa semanal; compara con los días anteriores guardados.
  const peerNames=ctx&&ctx.week&&ctx.before?ctx.before.names:(week.before?week.before.names:new Set());
  const peerFams=ctx&&ctx.before?ctx.before.fams:(week.before?week.before.fams:new Set());
  const ok=lib=>wkAllowed(lib,cfg);
  let changed=false;
  const entries=mbBlocks(r).flatMap(b=>b.entries.map(x=>({...x,part:x.part||b.part})));
  for(const {e,i,part} of entries){
    const lib=cxByName(e.name);
    const conflict=l=>wkLibGroups(l,e,part).some(g=>forbidden.has(g));
    const fam=lib?mbFam(lib.n):'';
    const duplicate=!!lib&&(names.has(lib.n)||(fams.get(fam)||0)>=max);
    const isRecent=l=>!!l&&(v5Recent(hist,l.n)||peerNames.has(norm(l.n))||peerFams.has(mbFam(l.n)));
    let current=lib;
    if(!ok(lib)||duplicate||conflict(lib)||(isRecent(lib)&&part!=='warm'&&part!=='cool'&&v5HasFresh(r,e,part,names,fams,hist,peerNames,peerFams,c,forbidden))){
      let candidates=[],preferred=null;
      if(part==='warm')candidates=p.movilidad.slice();
      else if(part==='cool')candidates=p.estiramiento.concat(p.movilidad);
      else if(e.mbType==='walk')candidates=c.walking?mbWalkList(cfg):p.movilidad.concat(p.box);
      else if(e.mbType==='mob')candidates=p.movilidad.concat(p.estiramiento);
      else if(e.mbType==='box')candidates=p.box.slice();
      else if(e.mbType==='cardio')candidates=p.cardio.concat(p.movilidad);
      else if(e.focus&&P.isDetail(e.focus))candidates=mbPartsAvailable(cfg,e.focus).slice();
      else candidates=p.fuerza.concat(p.calistenia);
      let useRecent=false;
      const usable=(l,strict)=>ok(l)&&!conflict(l)&&!names.has(l.n)&&(!strict||((fams.get(mbFam(l.n))||0)<max&&(useRecent||!isRecent(l))));
      let choices=candidates.filter(l=>usable(l,true));
      if(!choices.length){useRecent=true;choices=candidates.filter(l=>usable(l,true));}
      if(!choices.length&&part!=='warm'&&part!=='cool'){
        let alternatives=cfg.focus.flatMap(f=>P.partsOf(f)).filter(f=>wkStrengthParts().includes(f)&&!forbidden.has(wkGroup(f)));
        alternatives=alternatives.concat(wkStrengthParts().filter(f=>!forbidden.has(wkGroup(f))));
        for(const f of alternatives){
          choices=mbPartsAvailable(cfg,f).filter(l=>usable(l,true));
          if(choices.length){preferred={focus:f,type:'a',title:'🎯 '+wkName(f)};break;}
        }
      }
      if(!choices.length)choices=p.movilidad.concat(p.estiramiento,p.cardio).filter(l=>ok(l)&&!names.has(l.n)&&!fams.has(mbFam(l.n)));
      if(!choices.length)choices=p.movilidad.concat(p.fuerza,p.estiramiento).filter(l=>ok(l)&&!names.has(l.n)&&!fams.has(mbFam(l.n)));
      if(choices.length){
        // Prioriza variantes sencillas y ejercicios que no se hayan usado tanto en la semana.
        const sample=choices.length>250?Array.from({length:250},()=>choices[Math.floor(Math.random()*choices.length)]):choices;
        let best=sample[0],score=Infinity;
        for(const l of sample){
          const s=(isRecent(l)?20:0)+(hist.names.has(norm(l.n))?30:0)+(week.get(mbFam(l.n))||0)*1.5+(l.n.includes('(')?1:0)+Math.random()*2;
          if(s<score){best=l;score=s;}
        }
        if(!preferred){
          const t=mbType(best);
          if(part!=='warm'&&part!=='cool'){
            if(e.mbType==='walk'&&!c.walking)preferred={focus:t==='box'?'box':'bp_mobility',type:t==='box'?'box':'mob',title:t==='box'?'🥊 Box técnico':'🧘 Movilidad'};
            else if(['movilidad','estiramiento'].includes(t)&&!['mob','walk','cardio'].includes(e.mbType))preferred={focus:'bp_mobility',type:'mob',title:'🧘 Movilidad'};
          }
        }
        wkSet(r,part,i,best,preferred);
        current=best;changed=true;
      }
    }
    if(current){names.add(current.n);const f=mbFam(current.n);fams.set(f,(fams.get(f)||0)+1);week.set(f,(week.get(f)||0)+1);}
  }
  if(cxSessionSeconds(r)!==cfg.minutes*60||mbBlocks(r).some(b=>b.sec%60!==0))mbRefit(r,cfg);
  mbAll(r).forEach(e=>{if(e.rpe!=null)e.rpe=Math.min(num(e.rpe,5)||5,cxRpeCap(cfg));});
  if(changed)v5UpdateHistory(r);
  return cxRefresh(r);
}
function v5UpdateHistory(r){
 const h=(S.exerciseHistory||[]).find(x=>x.id===r.id);
 if(h)h.n=mbAll(r).map(e=>e.name);
}
function v5HasFresh(r,e,part,names,fams,hist,pn,pf,c,forbidden){
 const cfg=cxNormCfg(r.cfg),p=mbPool(cfg);
 let list;
 if(e.mbType==='walk')list=c.walking?mbWalkList(cfg):p.movilidad;
 else if(e.mbType==='mob')list=p.movilidad.concat(p.estiramiento);
 else if(e.mbType==='box')list=p.box;
 else if(e.mbType==='cardio')list=p.cardio;
 else if(e.focus&&FitIAParts.isDetail(e.focus))list=mbPartsAvailable(cfg,e.focus);
 else list=p.fuerza.concat(p.calistenia);
 return list.some(l=>!names.has(l.n)&&!fams.has(mbFam(l.n))&&!v5Recent(hist,l.n)&&!pn.has(norm(l.n))&&!pf.has(mbFam(l.n))&&wkAllowed(l,cfg)&&!wkLibGroups(l,e,part).some(g=>forbidden.has(g)));
}
function wkAllAI(src){
  if(!src||typeof src!=='object')return [];
  const out=[];
  if(Array.isArray(src.bloques))src.bloques.slice(0,40).forEach(b=>{if(b&&Array.isArray(b.ejercicios))out.push(...b.ejercicios.slice(0,12));});
  ['calentamiento','ejercicios','finalizador','vueltaALaCalma','enfriamiento'].forEach(k=>{if(Array.isArray(src[k]))out.push(...src[k].slice(0,30));});
  return out;
}
function wkAdapt(src,cfg,same){
  if(!src||typeof src!=='object')return null;
  const blocks=mbTemplate(cfg).blocks,map=new Map(),general=[];
  const put=(b,arr,min)=>{
    if(!map.has(b.id)){const o={id:b.id,nombre:b.title,ejercicios:[]};if(Number(min)>0)o.minutos=Number(min);map.set(b.id,o);}
    map.get(b.id).ejercicios.push(...arr);
  };
  (Array.isArray(src.bloques)?src.bloques.slice(0,40):[]).forEach(ab=>{
    if(!ab||typeof ab!=='object')return;
    const arr=Array.isArray(ab.ejercicios)?ab.ejercicios.slice(0,12):[];
    const n=norm(plain(ab.nombre||''));
    let b=blocks.find(x=>!map.has(x.id)&&norm(plain(x.title))===n);
    if(!b&&/calent/.test(n))b=blocks[0];
    if(!b&&/enfri|vuelta a la calma/.test(n))b=blocks[blocks.length-1];
    if(!b&&n)b=blocks.find(x=>!map.has(x.id)&&x.focus&&norm(wkName(x.focus))===n);
    if(!b&&/camin/.test(n))b=blocks.find(x=>!map.has(x.id)&&x.type==='walk');
    if(!b&&/\bbox/.test(n))b=blocks.find(x=>!map.has(x.id)&&x.type==='box');
    if(!b&&same)b=blocks.find(x=>!map.has(x.id)&&x.id===Number(ab.id));
    if(b)put(b,arr,ab.minutos);else general.push(...arr);
  });
  const out={bloques:[...map.values()].sort((a,b)=>a.id-b.id),ejercicios:general.concat(Array.isArray(src.ejercicios)?src.ejercicios:[])};
  ['calentamiento','finalizador','vueltaALaCalma','enfriamiento'].forEach(k=>{if(Array.isArray(src[k]))out[k]=src[k];});
  return out;
}
function wkDayKey(d){
  if(!d||typeof d!=='object')return -1;
  const v=d.dia??d.weekday??d.day;
  if(typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=6)return v;
  if(typeof v==='string'&&/^[0-6]$/.test(v))return +v;
  if(typeof v==='string')return CX_WD_FULL.indexOf(norm(v).trim());
  return -1;
}
function wkRecovery(c,src,i){
  const defaultText=c.walking?'Caminata suave de 15 a 20 minutos y 5 minutos de movilidad, sin esfuerzo.':'Movilidad suave y respiración durante 10 a 15 minutos. Descansa y toma agua.';
  let s=src&&typeof src.recuperacion==='string'?src.recuperacion.trim().slice(0,240):'';
  if(!c.walking||!s)s=defaultText;
  if(/sprint|hiit|máximo|maximo|sparring|al fallo/i.test(s))s=defaultText;
  const p=mbPool(wkDayCfg(c,c.days[0],['bp_mobility'])),cfg=wkDayCfg(c,c.days[0],['bp_mobility']);
  const pool=(c.walking?mbWalkList(cfg).slice(0,3):[]).concat(p.movilidad.slice(0,6));
  const ex=pool.length?pool[i%pool.length]:null;
  return {recovery:s,image:ex?ex.n:''};
}
function wkStored(p){return !!p&&!!S.coachPlan&&S.coachPlan.id===p.id;}
function wkPersist(p){
  if(wkStored(p))S.coachPlan=p;else S.weeklyDraft=p;
  save();
}
function wkNeighbors(index){return [(index+6)%7,(index+1)%7];}

async function wkGenerate(input,opts={}){
  const c=wkNorm(input);
  if(window.FitIALib)await FitIALib.ensure();
  const existing=opts.existing||null;
  let start=existing&&existing.end>=dkey()?existing.start:dkey();
  if(existing&&opts.day!=null)start=existing.start;
  const weekNo=existing?(existing.weeklyWeek||1):1;
  const dates=Array.from({length:7},(_,i)=>addDays(start,i));
  const wds=dates.map(d=>parseD(d).getDay());
  const targets=opts.day!=null?[dates.indexOf(opts.day)]:[0,1,2,3,4,5,6];
  if(targets[0]<0)throw new Error('Día no encontrado');
  const oldDay=i=>existing?[...existing.days,...(existing.rest||[])].find(d=>d.date===dates[i]):null;
  const seq=wkSequence(c);
  const local={};
  let ti=0;
  dates.forEach((date,i)=>{
    const wd=wds[i];if(!c.days.includes(wd))return;
    if(c.auto)local[wd]=seq[ti%seq.length].slice();
    else local[wd]=c.per[wd].focus.length?c.per[wd].focus.slice():seq[ti%seq.length].slice();
    local[wd]=wkCleanFocus(local[wd],c);
    if(!local[wd].length)local[wd]=['box'];
    ti++;
  });
  // Distribución inicial equilibrada, también para regeneraciones.
  const initial={};
  dates.forEach((date,i)=>{
    const wd=wds[i];if(!c.days.includes(wd))return;
    const forbidden=new Set(),prev=wds[(i+6)%7];
    if(i>0&&initial[prev])initial[prev].forEach(f=>wkFocusGroups(f).forEach(g=>forbidden.add(g)));
    initial[wd]=wkSchedule(local[wd],forbidden,c,i).focus;
  });
  let ai=null,fallback='';
  const key=getOpenAIKey();
  if(!key)fallback='Sin clave de OpenAI: se creó con el generador sin conexión.';
  else if(!isOnline())fallback='Sin conexión: se creó con el generador sin conexión.';
  else{
    try{
      const base=wkDayCfg(c,c.days[0],['bp_full']);
      const catalog={},pool=mbPool(base);
      const promptHistory=v5History();
      const sample=(list,n)=>{
        const reduced=list.length>1200?Array.from({length:1200},()=>list[Math.floor(Math.random()*list.length)]):list;
        let a=reduced.filter(e=>wkAllowed(e,base)&&!v5Recent(promptHistory,e.n));
        if(a.length<n)a=list.filter(e=>wkAllowed(e,base)&&!v5Recent(promptHistory,e.n));
        if(!a.length)a=reduced.filter(e=>wkAllowed(e,base));
        const sorted=a.map(e=>({e,s:Math.random()+(e.n.includes('(')?.8:0)-(FitIALib&&FitIALib.reqOf(e).length?.35:0)})).sort((a,b)=>a.s-b.s);
        const out=[],fs=new Set();
        for(const {e} of sorted){const f=mbFam(e.n);if(fs.has(f))continue;fs.add(f);out.push(e.n);if(out.length>=n)break;}
        return out;
      };
      const needed=new Set();
      const anyAuto=targets.some(i=>c.days.includes(wds[i])&&wkIsAuto(c,wds[i]));
      if(anyAuto)wkStrengthParts().forEach(f=>needed.add(f));
      targets.forEach(i=>{const wd=wds[i];if(c.days.includes(wd))initial[wd].forEach(f=>FitIAParts.partsOf(f==='full'?'bp_full':f).forEach(x=>{if(wkStrengthParts().includes(x))needed.add(x);}));});
      needed.forEach(f=>{const a=sample(mbPartsAvailable(base,f),anyAuto?3:5);if(a.length)catalog[f]=a;});
      catalog.movilidad=sample(pool.movilidad,6);
      catalog.estiramiento=sample(pool.estiramiento,5);
      catalog.box=sample(pool.box,6);
      if(c.walking)catalog.caminar=sample(mbWalkList(base),6);
      targets.forEach(i=>{const wd=wds[i];if(c.days.includes(wd))initial[wd].filter(f=>['cardio','hiit','calistenia','aire','airelibre','deportes'].includes(f)).forEach(f=>catalog[f]=sample(mbPartsAvailable(base,f),5));});
      const dias=targets.map(i=>{
        const wd=wds[i];
        if(!c.days.includes(wd))return {dia:wd,nombreDia:CX_WD_FULL[wd],tipo:'descanso'};
        const cfg=wkDayCfg(c,wd,initial[wd],weekNo);
        return {dia:wd,nombreDia:CX_WD_FULL[wd],tipo:'entreno',minutos:cfg.minutes,enfoque:initial[wd],laIADecide:wkIsAuto(c,wd),
          estructura:mbTemplate(cfg).blocks.map(b=>({id:b.id,nombre:plain(b.title),minutos:b.min,numeroEjercicios:b.count,...(b.focus?{parteDelCuerpo:b.focus}:{})}))};
      });
      const system=SAFETY_SYS+' Eres entrenador. Crea una rutina semanal en español de México. Devuelve SOLO JSON compacto con este formato: '+
        '{"titulo":"...","division":"Push / Pull / Legs","dias":[{"dia":1,"tipo":"entreno","enfoque":["bp_push"],"bloques":[{"id":1,"nombre":"Calentamiento","minutos":3,"ejercicios":["nombre exacto"]}]},{"dia":2,"tipo":"descanso","recuperacion":"..."}]}. '+
        'Devuelve todos los días solicitados, conservando el número dia. Los días de descanso tienen una sugerencia breve de recuperación activa. '+
        'En las semanas automáticas de tres o más días, reparte todas las partes principales a lo largo de la semana: pecho superior, medio e inferior, espalda, hombros, bíceps, tríceps, glúteos, cuádriceps, femorales, pantorrillas y abdomen. No omitas el pecho ni lo cambies por otra parte. Si el usuario eligió pecho o cualquier otra parte, conserva exactamente esa elección. '+
        'Cuando laIADecide sea true, elige una división coherente para toda la semana según objetivo y cantidad de días: por ejemplo Push/Pull/Legs, superior/inferior, o box y caminar. La estructura sugerida es solo una referencia: puedes cambiar enfoque y bloques. '+
        'Cuando laIADecide sea false, respeta el enfoque y la estructura indicados. Usa claves de enfoque: bp_push, bp_pull, bp_legs, bp_upper, bp_lower, bp_full, pecho, espalda, piernas, brazos, hombro, abdomen, box, caminar, bp_mobility o partes detalladas del catálogo. '+
        'Cada día de entreno empieza con Calentamiento y termina con Enfriamiento, con varios bloques variados en medio. Los minutos enteros de cada bloque suman exactamente los minutos de ese día e incluyen descansos y transiciones. '+
        'Fuerza, calistenia y pesas: prescribe series por repeticiones, por ejemplo 4 × 10-12 reps con descanso de 60-90 s y RPE moderado. Solo planchas e isométricos, cardio, caminata, rounds de box, HIIT, movilidad y estiramientos se hacen por tiempo. Calcula 3-4 segundos por repetición más descansos. Evita ejercicios recientes y repetir movimientos entre los días de la semana. '+
        'Usa únicamente nombres exactos del catálogo, adecuados a cada bloque. No repitas ejercicios ni variantes en un mismo día. Nunca entrenes fuerte el mismo grupo muscular en días consecutivos. Respeta materiales, lesiones y nivel. '+
        (c.walking?'Incluye un bloque de caminata en cada día de entreno. ':'No incluyas caminatas. ')+
        'No uses ejercicios al fallo ni pesos máximos. En box solo técnica, sombra o costal, nunca sparring.';
      const user={objetivo:lbl(CX_GOALS,c.goal),nivel:c.level,materiales:c.equip.length?c.equip:['peso corporal'],lesiones:c.injuries,
        ejerciciosRecientes:v5MemoryReport(),edad:num(S.profile.age)||'desconocida',rpeMaximo:cxRpeCap(base),caminar:c.walking,divisionSolicitada:c.auto?WK_SPLITS[c.split].label:'Por día',dias,ejerciciosPermitidos:catalog};
      if(existing&&opts.day!=null){
        const i=targets[0];
        user.diasVecinos=wkNeighbors(i).map(j=>{const d=oldDay(j);return d?{dia:d.weekday,enfoque:d.focus||[],tipo:d.routine?'entreno':'descanso'}:null;}).filter(Boolean);
        const old=oldDay(i);
        if(old&&old.routine)user.variarDe=mbAll(old.routine).map(e=>e.name);
        user.regenerar=true;
      }else if(existing)user.regenerar='Crea una variante diferente de la semana anterior.';
      let timer;
      try{
        const txt=await Promise.race([openaiChat([{role:'system',content:system},{role:'user',content:JSON.stringify(user)}],{json:true,temperature:existing?.7:.5},key),
          new Promise((_,rej)=>{timer=setTimeout(()=>rej(new Error('timeout')),75000);})]);
        const data=parseJSON(txt);
        if(!data||!Array.isArray(data.dias)||!data.dias.length)throw new Error('badjson');
        const valid=data.dias.some((d,ix)=>{
          const wd=wkDayKey(d);const i=wds.indexOf(wd);
          return targets.includes(i)&&c.days.includes(wd)&&wkAllAI(d).some(x=>wkAllowed(mbResolve(x),base));
        });
        const needsTraining=targets.some(i=>c.days.includes(wds[i]));
        if(needsTraining&&!valid)throw new Error('badjson');
        if(!needsTraining&&!data.dias.some(d=>targets.includes(wds.indexOf(wkDayKey(d)))))throw new Error('badjson');
        ai=new Map();
        data.dias.forEach(d=>{const wd=wkDayKey(d);if(wd>=0&&!ai.has(wd))ai.set(wd,d);});
        ai.title=typeof data.titulo==='string'?data.titulo.trim().slice(0,80):'';
        ai.division=typeof data.division==='string'?data.division.trim().slice(0,80):'';
      }finally{clearTimeout(timer);}
    }catch(e){ai=null;fallback='La IA no estuvo disponible o devolvió una respuesta inválida. Se creó con el generador sin conexión.';}
  }

  const plan=existing?copyData(existing):{id:uid(),v:2,weekly:1,created:Date.now(),weeks:1,weeklyWeek:1,source:'local',days:[],rest:[]};
  plan.start=start;plan.end=dates[6];plan.weeklyCfg=copyData(c);
  plan.cfg=cxNormCfg({...wkDayCfg(c,c.days[0],['bp_full']),weekdays:c.days});
  const result=dates.map((d,i)=>existing&&opts.day!=null?copyData(oldDay(i)||null):null);
  const week=new Map();
  result.forEach((d,i)=>{if(d&&d.routine&&targets[0]!==i)mbAll(d.routine).forEach(e=>week.set(mbFam(e.name),(week.get(mbFam(e.name))||0)+1));});
  if(existing)targets.forEach(i=>{const d=oldDay(i);if(d&&d.routine)mbAll(d.routine).forEach(e=>{if(!['warm','cool'].includes(e.mbType))week.set(mbFam(e.name),(week.get(mbFam(e.name))||0)+1);});});

  // Decide la distribución antes de construir para considerar días manuales posteriores.
  const chosen={};
  for(const i of targets){
    const wd=wds[i];if(!c.days.includes(wd))continue;
    const src=ai&&ai.get(wd);
    let desired=local[wd];
    if(wkIsAuto(c,wd)){
      desired=initial[wd];
      if(src){const f=wkCleanFocus(src.enfoque,c);if(f.length)desired=f;}
    }
    chosen[i]=desired;
  }
  if(ai&&opts.day==null&&c.days.length>=3){
    const planned=new Set();
    Object.values(chosen).forEach(fs=>fs.forEach(f=>{
      if(wkLight(f))return;
      FitIAParts.partsOf(f==='full'?'bp_full':f).forEach(k=>planned.add(k));
    }));
    const major=[['bp_chest_up','bp_chest_mid','bp_chest_low'],['bp_lats','bp_upper_back','bp_lower_back'],['bp_delt_front','bp_delt_side','bp_delt_rear'],['bp_biceps'],['bp_triceps'],['bp_glutes','bp_glute_med'],['bp_quads'],['bp_hams'],['bp_abs','bp_obliques','bp_deep']];
    const autoDays=targets.filter(i=>c.days.includes(wds[i])&&wkIsAuto(c,wds[i]));
    if(autoDays.length>=3&&major.some(group=>!group.some(k=>planned.has(k)))&&(c.auto||autoDays.length===c.days.length)){
      autoDays.forEach(i=>{chosen[i]=initial[wds[i]].slice();});
    }
  }
  for(const i of targets){
    const wd=wds[i],src=ai?ai.get(wd):null;
    if(!c.days.includes(wd)){
      result[i]={date:dates[i],week:1,weekday:wd,label:'Descanso activo',weekly:1,...wkRecovery(c,src,i)};
      continue;
    }
    const forbidden=new Set();
    for(const j of wkNeighbors(i)){
      if(result[j]&&result[j].routine)wkMuscles(result[j].routine).forEach(g=>forbidden.add(g));
      else if(targets.includes(j)&&!result[j]&&c.days.includes(wds[j])&&wkIsAuto(c,wd)&&!wkIsAuto(c,wds[j])){
        (c.auto?local[wds[j]]:c.per[wds[j]].focus).forEach(f=>wkFocusGroups(f).forEach(g=>forbidden.add(g)));
      }
    }
    const sch=wkSchedule(chosen[i],forbidden,c,i);
    const cfg=wkDayCfg(c,wd,sch.focus,weekNo);
    let r;
    const same=src&&wkCleanFocus(src.enfoque,c).join('|')===sch.focus.join('|');
    const before={names:new Set(),fams:new Set()};
    result.forEach((d,j)=>{if(j!==i&&d&&d.routine)mbAll(d.routine).forEach(e=>{before.names.add(norm(e.name));before.fams.add(mbFam(e.name));});});
    if(!week.v5fams){week.v5fams=new Set();week.v5names=new Set();}
    before.names.forEach(n=>week.v5names.add(n));before.fams.forEach(f=>week.v5fams.add(f));
    try{
      const adapted=src?wkAdapt(src,cfg,same):null;
      if(!adapted||!wkAllAI(adapted).some(x=>wkAllowed(mbResolve(x),cfg)))throw new Error('local');
      r=mbBuild(cfg,adapted,{week});
    }catch(_){r=mbBuild(cfg,null,{week});}
    const context=V5_CONTEXT.get(r);if(context)context.before=before;
    wkRepair(r,c,forbidden);
    let shown=sch.focus;
    if(shown.length>3){
      const actual=new Set(r.exercises.map(e=>e.focus));
      const filtered=shown.filter(f=>actual.has(f)||(FitIAParts.partsOf(f)||[]).some(x=>actual.has(x)));
      if(filtered.length)shown=filtered;
    }
    const label=shown.slice(0,3).map(wkName).join(' + ')+(shown.length>3?' + '+ (shown.length-3) :'');
    const previousId=r.id;
    r.id=uid();
    const recorded=(S.exerciseHistory||[]).find(h=>h.id===previousId);
    if(recorded)recorded.id=r.id;
    r.name=label+' · '+fmtShort(dates[i]);
    r.planRef={planId:plan.id,week:weekNo,date:dates[i]};
    const note=sch.changed?(wkCleanFocus(chosen[i],c).length?'Ajustado para evitar entrenar los mismos músculos en días consecutivos.':'Ajustado a tu preferencia de caminata.'):'';
    result[i]={date:dates[i],week:1,weekday:wd,label,tag:weekNo>1?'Progresión':'Base',weekly:1,focus:sch.focus,minutes:cfg.minutes,note,routine:r};
  }
  wkEnsureCoverage(result,c,targets);
  plan.days=result.filter(d=>d&&d.routine);
  plan.rest=result.filter(d=>d&&!d.routine);
  if(opts.day==null){
    plan.source=ai?'ai':'local';
    plan.title=ai&&ai.title?ai.title:'Rutina semanal · '+plain(lbl(CX_GOALS,c.goal));
    const used=plan.days.map(d=>d.focus.join('|'));
    plan.division=ai&&ai.division?ai.division:c.auto&&c.split!=='auto'?WK_SPLITS[c.split].label:!c.auto?'Personalizada':used.some(x=>x.includes('bp_push'))&&used.some(x=>x.includes('bp_pull'))?'Push / Pull / Legs':'Semana variada';
    plan.fallback=fallback;
  }else plan.fallback=fallback;
  return plan;
}

function wkEnsureCoverage(result,c,targets){
 if(c.days.length<3)return;
 const parts=['bp_chest_mid','bp_lats','bp_delt_side','bp_biceps','bp_triceps','bp_glutes','bp_quads','bp_hams','bp_abs','bp_calves','bp_chest_up','bp_chest_low'];
 const canChange=i=>{
   const d=result[i];
   if(!d||!d.routine||!targets.includes(i))return false;
   return c.auto||!(c.per[d.weekday]&&c.per[d.weekday].focus.length)||false;
 };
 // Los días manuales respetan la elección del usuario.
 const eligible=result.map((d,i)=>i).filter(canChange);
 if(!eligible.length)return;
 for(const part of parts){
   const has=()=>result.some(d=>d&&d.routine&&d.routine.exercises.some(e=>!['warm','cool','walk','cardio','box','mob'].includes(e.mbType)&&FitIAParts.tags(cxByName(e.name)||{}).includes(part)));
   if(has())continue;
   let done=false;
   const allNames=new Set(),allFams=new Set();
   const counts=new Map();
   result.forEach(d=>{if(d&&d.routine)mbAll(d.routine).forEach(e=>{
      allNames.add(e.name);allFams.add(mbFam(e.name));
      FitIAParts.tags(cxByName(e.name)||{}).forEach(t=>counts.set(t,(counts.get(t)||0)+1));
   });});
   const group=wkGroup(part);
   const options=[];
   for(const i of eligible){
     const d=result[i],r=d.routine,cfg=cxNormCfg(r.cfg||{});
     const neighbors=new Set();
     wkNeighbors(i).forEach(j=>{if(result[j]&&result[j].routine)wkMuscles(result[j].routine).forEach(g=>neighbors.add(g));});
     r.exercises.forEach((e,j)=>{
       if(['warm','cool'].includes(e.mbType))return;
       const isWalk=e.mbType==='walk';
       if(isWalk&&r.exercises.filter(x=>x.mbType==='walk').length<=1)return;
       const lib=cxByName(e.name);
       const ts=lib?FitIAParts.tags(lib):[];
       const repeated=ts.some(t=>(counts.get(t)||0)>1);
       const light=['box','cardio','hiit','mob'].includes(e.mbType)||!ts.some(t=>wkStrengthParts().includes(t));
       if(!repeated&&!light)return;
       // Prefiere sustituir una parte repetida en el mismo día.
       const sameDay=ts.some(t=>r.exercises.filter(x=>FitIAParts.tags(cxByName(x.name)||{}).includes(t)).length>1);
       const score=(neighbors.has(group)?100:0)+(light?1:0)+(sameDay?0:2)+wkMuscles(r).has(group)*0-(wkMuscles(r).has(group)?3:0);
       options.push({i,j,cfg,score});
     });
   }
   options.sort((a,b)=>a.score-b.score);
   for(const o of options){
     const d=result[o.i],r=d.routine,list=mbPartsAvailable(o.cfg,part);
     let chosen=null;
     for(let k=0;k<Math.min(300,list.length);k++){
       const e=list[Math.floor(Math.random()*list.length)];
       if(!allNames.has(e.n)&&!allFams.has(mbFam(e.n))&&wkAllowed(e,o.cfg)){chosen=e;break;}
     }
     if(!chosen)chosen=list.find(e=>!mbAll(r).some(x=>x.name===e.n||mbFam(x.name)===mbFam(e.n))&&wkAllowed(e,o.cfg));
     if(!chosen)continue;
     wkSet(r,'main',o.j,chosen,{focus:part,type:'a',title:'🎯 '+wkName(part)});
     cxRefresh(r);v5UpdateHistory(r);
     d.note=d.note||'';
     const fs=(d.focus||[]).filter(f=>r.exercises.some(e=>FitIAParts.partsOf(f==='full'?'bp_full':f).some(t=>FitIAParts.tags(cxByName(e.name)||{}).includes(t)))||f==='box'&&r.exercises.some(e=>e.mbType==='box'));
     if(!fs.includes(part))fs.push(part);
     d.focus=fs;
     d.label=fs.slice(0,3).map(wkName).join(' + ')+(fs.length>3?' + '+ (fs.length-3):'');
     r.name=d.label+' · '+fmtShort(d.date);
     done=true;break;
   }
   if(!done)continue;
 }
}

function wkNext(p){
  const n=copyData(p),oldId=n.id;
  n.id=uid();n.previousId=oldId;n.created=Date.now();
  let shift=7;
  while(addDays(p.end,shift)<dkey())shift+=7;
  n.start=addDays(p.start,shift);n.end=addDays(p.end,shift);
  n.weeklyWeek=(p.weeklyWeek||1)+1;
  const deload=n.weeklyWeek%4===0;
  n.days.concat(n.rest||[]).forEach(d=>{
    d.date=addDays(d.date,shift);delete d.done;delete d.ignoredWorkouts;
    if(!d.routine)return;
    const r=d.routine,cfg=cxNormCfg(r.cfg||{}),cap=cxRpeCap(cfg);
    r.id=uid();r.name=d.label+' · '+fmtShort(d.date);r.planRef={planId:n.id,week:n.weeklyWeek,date:d.date};
    d.tag=deload?'Descarga':'Progresión';
    (r.exercises||[]).concat(r.finisherItems||[]).forEach(e=>{
      const base=e.wkBaseNotes!=null?e.wkBaseNotes:(e.notes||'');
      e.wkBaseNotes=base;
      let tip='';
      if(deload){e.rpe=Math.max(3,(num(e.rpe)||5)-1);tip='Semana de descarga: trabaja a un ritmo cómodo.';}
      else{
        if(e.mbType==='mob'||e.mbType==='warm'||e.mbType==='cool')tip='Progresión: mejora el control y el rango de movimiento sin dolor.';
        else if(e.mbType==='walk'||e.mbType==='cardio'){e.rpe=Math.min(cap,(num(e.rpe)||5)+.5);tip='Progresión: camina o avanza un poco más ágil, sin dejar de poder conversar.';}
        else if(e.mbType==='box'){e.rpe=Math.min(cap,(num(e.rpe)||5)+.5);tip='Progresión: combina movimientos con mejor técnica y mantiene la guardia.';}
        else{
          e.rpe=Math.min(cap,(num(e.rpe)||5)+.5);
          if(num(e.kg)>0)e.kg=Math.round((num(e.kg)+(cxSafe()?.5:1))*2)/2;
          tip='Progresión: busca una o dos repeticiones controladas más, o baja un poco más lento, sin perder la técnica.';
        }
      }
      e.notes=tip+(base?' '+base:'');
    });
    mbRefit(r,{...cfg,minutes:d.minutes||r.targetMin});
    cxRefresh(r);
  });
  n.fallback='';
  n.progression=deload?'Semana de descarga: mantiene los tiempos y baja la intensidad.':'Progresión: mismos ejercicios y tiempos, con un esfuerzo ligeramente mayor sin superar tu límite.';
  return n;
}
function wkRoutineNeighborMuscles(r){
  const out=new Set();
  for(const p of [S.coachPlan,S.weeklyDraft]){
    if(!p||!p.weekly)continue;
    const d=(p.days||[]).find(x=>x.routine&&x.routine.id===r.id);
    if(!d)continue;
    p.days.forEach(x=>{if(x!==d&&(x.date===addDays(d.date,1)||x.date===addDays(d.date,-1)||x.date===addDays(d.date,6)||x.date===addDays(d.date,-6)))wkMuscles(x.routine).forEach(g=>out.add(g));});
  }
  return out;
}


function wkModeHtml(mode){
  return '<div class="seg wk-modes" style="margin-bottom:12px">'+[['sesion','Una sesión'],['semanal','Semana con IA'],['plan','Plan de semanas']].map(([k,l])=>'<button type="button" data-mode="'+k+'" class="'+(mode===k?'on':'')+'">'+l+'</button>').join('')+'</div>';
}
function wkController(ctx){
  const {body,footer}=ctx;
  let c=copyData(ctx.plan&&ctx.plan.weeklyCfg?ctx.plan.weeklyCfg:wkDefaults());
  let p=ctx.plan||null,busy=false;
  const expanded=new Set();
  let editing=null;
  const scroll=()=>body.closest('.body');
  const setTop=v=>{const s=scroll();if(s)s.scrollTop=v;};
  const top=()=>scroll()?scroll().scrollTop:0;
  const img=n=>n&&window.FitIAImages?FitIAImages.html(n,'sm'):'';
  const alive=()=>!ctx.closed();

  function form(){
    busy=false;
    ctx.setWeekly();
    let h=wkModeHtml('semanal')+'<h3>Rutina semanal con IA</h3><p class="small muted">Elige tus días y la IA preparará los próximos 7 días.</p>';
    const active=cxActivePlan();
    if(active&&active.weekly)h+='<button type="button" class="btn block" data-wk="view-saved" style="margin-bottom:8px">📅 Ver mi rutina semanal guardada</button>';
    if(S.weeklyDraft&&(!active||S.weeklyDraft.id!==active.id))h+='<button type="button" class="btn block" data-wk="view-draft" style="margin-bottom:8px">📝 Ver borrador sin guardar</button>';
    h+='<h3>1. ¿Qué días entrenas?</h3><div class="wk-days">'+CX_WD.map(([k,l])=>'<label class="wk-daypick '+(c.days.includes(k)?'on':'')+'"><input type="checkbox" data-wk-check="'+k+'" aria-label="'+esc(wkDayName(k))+'" '+(c.days.includes(k)?'checked':'')+'><b>'+l+'</b><small>'+CX_WD_FULL[k].slice(0,3)+'</small></label>').join('')+'</div>';
    h+='<h3 class="wk-h">2. Tiempo y partes del cuerpo por día</h3><div class="seg" style="margin:8px 0"><button type="button" data-wk-auto="1" class="'+(c.auto?'on':'')+'">La IA decide</button><button type="button" data-wk-auto="0" class="'+(!c.auto?'on':'')+'">Elegir por día</button></div>';
    if(c.auto)h+='<label class="f">División de la semana</label><select class="inp" id="wkSplit">'+Object.entries(WK_SPLITS).map(([k,v])=>'<option value="'+k+'" '+(c.split===k?'selected':'')+'>'+esc(k==='auto'?'La IA decide (Push/Pull/Legs, superior/inferior…)':v.label)+'</option>').join('')+'</select><p class="small muted">Deja que la IA distribuya la semana o elige una división.</p>';
    else h+='<label class="f">Aplicar una división a todos los días</label><div class="chips qr-chips">'+['ppl','upperlower','full','boxwalk'].map(k=>'<button type="button" class="chip" data-wk-preset="'+k+'">'+esc(WK_SPLITS[k].label)+'</button>').join('')+'</div>';
    h+=CX_WD.filter(([k])=>c.days.includes(k)).map(([k])=>{
      const d=c.per[k];
      return '<div class="card tight wk-config-day"><div class="wk-time"><b>'+esc(wkDayName(k))+'</b><label><input class="inp" type="number" min="5" max="120" step="1" inputmode="numeric" data-wk-min="'+k+'" aria-label="Minutos del '+esc(CX_WD_FULL[k])+'" value="'+esc(d.minutes)+'"><span>min</span></label></div>'+
        (!c.auto?'<div class="wk-dayfocus"><span class="small">'+(d.focus.length?esc(d.focus.map(wkName).join(', ')):'✨ La IA decide')+'</span><div class="row" style="gap:4px"><button type="button" class="btn sm" data-wk-edit="'+k+'">'+(editing===k?'Listo':'Elegir partes')+'</button>'+(d.focus.length?'<button type="button" class="btn sm" data-wk-clear="'+k+'">La IA decide</button>':'')+'</div></div>'+(editing===k?FitIAParts.html(d.focus,true):''):'')+'</div>';
    }).join('');
    if(c.days.length>1)h+='<button type="button" class="link small" data-wk="same-time" style="margin-bottom:4px">Usar el tiempo del '+esc(CX_WD_FULL[CX_WD.find(([k])=>c.days.includes(k))[0]])+' para todos los días</button>';
    h+='<h3 class="wk-h">3. Tu objetivo</h3>'+cxChips(CX_GOALS,'wk-goal',k=>c.goal===k);
    h+='<h3 class="wk-h">4. Tu nivel</h3>'+cxChips(CX_LEVELS,'wk-level',k=>c.level===k);
    if(window.FitIALib)h+=FitIALib.equipSectionHtml(c).replace('5. Materiales disponibles','5. Materiales disponibles');
    h+='<h3 class="wk-h">6. Caminata</h3><label class="wk-check"><input type="checkbox" id="wkWalking" '+(c.walking?'checked':'')+'><span>Incluir caminata en la semana</span></label>';
    h+='<details class="wk-extra"><summary>Lesiones o zonas a evitar (opcional)</summary>'+cxChips(typeof CX_INJ!=='undefined'?CX_INJ:[],'wk-inj',k=>(c.injuries||[]).includes(k),true)+'</details>';
    h+='<div class="note" style="margin-top:12px">'+(getOpenAIKey()&&isOnline()?'La IA usará gpt-4o-mini de OpenAI. Si no responde, se crea con el generador sin conexión.':'Se creará con el generador sin conexión, usando la biblioteca de ejercicios.')+(cxSafe()?'<br>Para tu edad: técnica primero, RPE máximo 7 y volumen moderado.':'')+'</div>';
    if(p)h+='<button type="button" class="btn block" data-wk="back-plan" style="margin-top:10px">Volver al plan</button>';
    body.innerHTML=h;body.onclick=null;body.oninput=null;body.onchange=null;
    footer.innerHTML='<button class="btn primary block" id="wkGo">✨ Crear mi rutina semanal</button>';
    $$('[data-mode]',body).forEach(b=>b.onclick=()=>{if(b.dataset.mode!=='semanal')ctx.back(b.dataset.mode);});
    const redraw=()=>{const t=top();form();setTop(t);};
    $$('[data-wk-check]',body).forEach(x=>x.onchange=()=>{const k=+x.dataset.wkCheck;c.days=x.checked?[...new Set(c.days.concat(k))]:c.days.filter(d=>d!==k);if(editing===k&&!x.checked)editing=null;redraw();});
    $$('[data-wk-min]',body).forEach(x=>x.oninput=()=>{c.per[+x.dataset.wkMin].minutes=x.value===''?'':Number(x.value);});
    $$('[data-wk-auto]',body).forEach(b=>b.onclick=()=>{c.auto=b.dataset.wkAuto==='1';editing=null;redraw();});
    if($('#wkSplit',body))$('#wkSplit',body).onchange=e=>{c.split=e.target.value;};
    $$('[data-wk-preset]',body).forEach(b=>b.onclick=()=>{
      const seq=WK_SPLITS[b.dataset.wkPreset].seq;
      CX_WD.filter(([k])=>c.days.includes(k)).forEach(([k],i)=>c.per[k].focus=seq[i%seq.length].slice());
      editing=null;redraw();
    });
    $$('[data-wk-edit]',body).forEach(b=>b.onclick=()=>{const k=+b.dataset.wkEdit;editing=editing===k?null:k;redraw();});
    $$('[data-wk-clear]',body).forEach(b=>b.onclick=()=>{c.per[+b.dataset.wkClear].focus=[];redraw();});
    if(editing!=null){
      const proxy={get focus(){return c.per[editing].focus;},set focus(v){c.per[editing].focus=v;}};
      FitIAParts.bind(body,proxy,redraw);
    }
    $$('[data-wk-goal]',body).forEach(b=>b.onclick=()=>{c.goal=b.dataset.wkGoal;redraw();});
    $$('[data-wk-level]',body).forEach(b=>b.onclick=()=>{c.level=b.dataset.wkLevel;redraw();});
    $$('[data-wk-inj]',body).forEach(b=>b.onclick=()=>{const k=b.dataset.wkInj;c.injuries=c.injuries||[];c.injuries=c.injuries.includes(k)?c.injuries.filter(x=>x!==k):c.injuries.concat(k);redraw();});
    $$('[data-eq]',body).forEach(b=>b.onclick=()=>{
      const k=b.dataset.eq;
      if(k==='nada')c.equip=[];else c.equip=(c.equip||[]).includes(k)?c.equip.filter(x=>x!==k):(c.equip||[]).filter(x=>x!=='nada').concat(k);
      if(window.FitIALib)FitIALib.onEquipChange(c);
      redraw();
    });
    if(window.FitIALib)FitIALib.bindEquip(body,c,redraw);
    $('#wkWalking',body).onchange=e=>{c.walking=e.target.checked;};
    body.onclick=e=>{
      const b=e.target.closest('[data-wk]');if(!b)return;
      const a=b.dataset.wk;
      if(a==='same-time'){const first=CX_WD.find(([k])=>c.days.includes(k))[0],m=c.per[first].minutes;c.days.forEach(k=>c.per[k].minutes=m);redraw();}
      if(a==='view-saved'){p=S.coachPlan;c=copyData(p.weeklyCfg);view(true);}
      if(a==='view-draft'){p=S.weeklyDraft;c=copyData(p.weeklyCfg);view(true);}
      if(a==='back-plan')view(true);
    };
    $('#wkGo',footer).onclick=async()=>{
      if(!c.days.length){toast('Elige al menos un día para entrenar');return;}
      const bad=c.days.find(k=>{const m=c.per[k].minutes;return m===''||!Number.isInteger(Number(m))||Number(m)<5||Number(m)>120;});
      if(bad!=null){toast('Elige de 5 a 120 minutos para el '+CX_WD_FULL[bad]);return;}
      c=wkNorm(c);S.weeklyPrefs=copyData(c);save();
      p=null;
      await generate();
    };
  }

  async function generate(){
    if(busy)return;
    busy=true;
    body.innerHTML='<div class="empty" style="padding:45px 10px"><div style="font-size:36px;margin-bottom:12px">✨</div><b>Preparando tu semana…</b><p class="small">Adaptándola a tus días, tiempo y materiales.</p></div>';
    footer.innerHTML='';body.onclick=null;
    try{p=await wkGenerate(c);wkPersist(p);}
    catch(e){p=null;toast('No se pudo crear la rutina semanal. Inténtalo de nuevo.');console.error(e);}
    busy=false;
    if(!alive())return;
    view(true);
  }

  async function regenerate(day){
    if(busy)return;
    const days=day?[...p.days,...(p.rest||[])].filter(d=>d.date===day):p.days;
    if(days.some(d=>d.routine&&cxDayDone(d))){
      if(!await confirmBox('¿Regenerar '+(day?'este día':'la semana')+'? Se quitará la marca de completado de los días regenerados.','Regenerar'))return;
    }
    busy=true;
    const before=p;
    body.innerHTML='<div class="empty" style="padding:45px 10px"><div style="font-size:36px;margin-bottom:12px">✨</div><b>'+(day?'Preparando este día…':'Preparando tu semana…')+'</b><p class="small">Adaptándola a tus días, tiempo y materiales.</p></div>';
    footer.innerHTML='';body.onclick=null;
    try{
      const opts={existing:before};if(day)opts.day=day;
      p=await wkGenerate(before.weeklyCfg,opts);
      wkPersist(p);
    }catch(e){p=before;toast('No se pudo regenerar. Inténtalo de nuevo.');}
    busy=false;
    if(!alive())return;
    if(day)expanded.add(day);else expanded.clear();
    view(!day);
    if(day){const el=$$('[data-wk-day]',body).find(x=>x.dataset.wkDay===day);if(el)el.scrollIntoView({block:'start'});}
    try{render();}catch(_){}
  }

  async function start(d){
    if(!d)return;
    let r=d.routine;
    if(!r){
      const c0=p.weeklyCfg,wd=d.weekday;
      const cc=copyData(c0);
      // La recuperación activa es una sesión suave y corta.
      cc.per[wd]={minutes:15,focus:[]};
      if(!cc.days.includes(wd))cc.days.push(wd);
      r=mbBuild(cxNormCfg({...wkDayCfg(cc,wd,[cc.walking?'caminar':'bp_mobility']),intensity:'suave'}));
      r.name='Recuperación activa · '+fmtShort(d.date);
      r.planRef={planId:p.id,week:p.weeklyWeek||1,date:d.date};
      d.recoveryRoutine=d.recoveryRoutine||r;
      r=d.recoveryRoutine;
      wkPersist(p);
    }
    const ok=await cxStartSession(r);
    if(ok)cxOpenGuide();
  }

  function dayContent(d){
    if(!d.routine)return '<div class="item wk-ex">'+img(d.image)+'<div class="grow"><b>Recuperación activa</b><span>'+esc(d.recovery)+'</span></div></div>';
    const r=d.routine;
    return (d.note?'<p class="small muted">'+esc(d.note)+'</p>':'')+mbBlocks(r).map((b,bi)=>'<section class="wk-block"><h4>'+esc((bi+1)+'. '+b.title)+' · '+esc(mbDur(b.sec))+'</h4>'+
      b.entries.map(({e,i,part})=>'<div class="item wk-ex" data-cx="'+i+'" data-block="'+esc(part||b.part)+'">'+img(e.name)+'<div class="grow"><b>'+esc(e.name)+'</b><span>'+cxPresc(e)+'</span>'+(e.notes?'<span class="muted">'+esc(e.notes)+'</span>':'')+'</div><button type="button" class="btn sm" data-wk="swap" data-date="'+d.date+'" aria-label="Cambiar ejercicio">↻ Cambiar</button></div>').join('')+'</section>').join('');
  }
  function findDay(date){return p?[...p.days,...(p.rest||[])].find(d=>d.date===date):null;}
  function done(d){return d.routine?cxDayDone(d):!!d.done;}

  function view(reset){
    if(!p)return form();
    ctx.setWeekly();
    const canonical=wkStored(p)?S.coachPlan:S.weeklyDraft&&S.weeklyDraft.id===p.id?S.weeklyDraft:p;
    p=canonical;
    const all=[...p.days,...(p.rest||[])].sort((a,b)=>a.date.localeCompare(b.date));
    if(reset){expanded.clear();const first=all.find(d=>d.date===dkey())||all.find(d=>d.routine)||all[0];if(first)expanded.add(first.date);}
    const saved=wkStored(p),count=p.days.filter(cxDayDone).length;
    let h='<div class="card wk-summary"><div class="row wrap-row" style="gap:6px"><span class="tag g">'+(p.source==='ai'?'✨ Con IA':'⚙️ Sin conexión')+'</span><span class="tag">'+(saved?'Guardado':'Sin guardar')+'</span>'+(p.weeklyWeek>1?'<span class="tag">Semana '+p.weeklyWeek+'</span>':'')+'</div>'+
      '<h3 style="margin-top:8px">'+esc(p.title)+'</h3><div class="small muted">'+esc(fmtShort(p.start)+' – '+fmtShort(p.end))+' · '+esc(p.division||'')+'</div>'+
      '<div class="bar" style="margin:8px 0"><i style="width:'+(count/Math.max(1,p.days.length)*100)+'%;background:var(--acc)"></i></div><div class="small">'+count+'/'+p.days.length+' entrenamientos completados</div></div>';
    if(p.fallback)h+='<div class="note" style="margin-bottom:10px">'+esc(p.fallback)+'</div>';
    if(p.progression)h+='<div class="note" style="margin-bottom:10px">📈 '+esc(p.progression)+'</div>';
    h+=all.map(d=>{
      const r=d.routine,isDone=done(d),open=expanded.has(d.date);
      return '<section class="card tight wk-day '+(d.date===dkey()?'wk-today':'')+'" data-wk-day="'+d.date+'"><div class="between"><div><b>'+(isDone?'✅ ':d.date===dkey()?'📍 ':'')+esc(wkDayName(d.weekday))+' '+esc(fmtShort(d.date))+'</b><div>'+esc(d.label)+'</div><div class="small muted">'+(r?esc(d.minutes||r.estMin)+' min · '+mbBlocks(r).length+' bloques':'Descanso')+'</div></div>'+
        '<button type="button" class="btn sm" data-wk="toggle" data-date="'+d.date+'" aria-expanded="'+open+'">'+(open?'Ocultar':'Ver día')+'</button></div>'+
        (!open&&r?'<div class="wk-thumbs">'+r.exercises.slice(0,4).map(e=>img(e.name)).join('')+'</div>':'')+
        (!open&&!r?'<p class="small muted">'+esc(d.recovery)+'</p>':'')+
        (open?'<div class="wk-content">'+dayContent(d)+'</div>':'')+
        '<div class="wk-actions">'+(r?'<button type="button" class="btn sm primary" data-wk="start" data-date="'+d.date+'">▶ Empezar hoy</button>':'<button type="button" class="btn sm" data-wk="start" data-date="'+d.date+'">▶ Empezar recuperación</button>')+
        '<button type="button" class="btn sm" data-wk="done" data-date="'+d.date+'" aria-pressed="'+isDone+'">'+(isDone?'✓ Completado':'Marcar como hecho')+'</button>'+
        '<button type="button" class="btn sm" data-wk="regen-day" data-date="'+d.date+'">↻ Regenerar día</button></div></section>';
    }).join('');
    h+='<div class="wk-bottom"><button type="button" class="btn block" data-wk="next">📈 Repetir la próxima semana con progresión</button><button type="button" class="btn block" data-wk="regen">↻ Regenerar toda la semana</button><button type="button" class="btn block" data-wk="edit">Cambiar opciones</button></div>';
    const t=top();
    body.innerHTML=h;body.oninput=null;body.onchange=null;
    footer.innerHTML=saved?'<button type="button" class="btn block" id="wkSaved">✓ Plan guardado en tu calendario</button>':'<button type="button" class="btn primary block" id="wkSave">💾 Guardar plan semanal</button>';
    setTop(reset?0:t);
    if(!saved)$('#wkSave',footer).onclick=async()=>{
      if(S.coachPlan&&S.coachPlan.id!==p.id&&!await confirmBox('Ya tienes un plan activo. ¿Reemplazarlo por esta rutina semanal?','Reemplazar'))return;
      S.coachPlan=p;
      if(S.weeklyDraft&&S.weeklyDraft.id===p.id)delete S.weeklyDraft;
      save();render();view();toast('Plan semanal guardado');
    };
    body.onclick=async e=>{
      const b=e.target.closest('[data-wk]');if(!b||busy)return;
      const a=b.dataset.wk,d=findDay(b.dataset.date);
      if(a==='toggle'&&d){if(expanded.has(d.date))expanded.delete(d.date);else expanded.add(d.date);view();}
      if(a==='start'&&d)await start(d);
      if(a==='swap'&&d&&d.routine){
        const card=b.closest('[data-cx]'),part=card.dataset.block,i=+card.dataset.cx,r=d.routine;
        mbOpenChoices(r,part,i,name=>{
          if(!cxSwap(r,part,i,name))return false;
          const ex=mbGetList(r,part)[i];
          if(p.weeklyWeek>1&&ex&&part!=='warm'&&part!=='cool'){
            ex.wkBaseNotes=ex.notes||'';
            ex.notes=(p.weeklyWeek%4===0?'Semana de descarga: trabaja a un ritmo cómodo.':'Progresión: sigue mejorando la técnica y el control.')+' '+ex.wkBaseNotes;
          }
          wkPersist(p);mbPersist(r,{onlyExisting:true});view();return true;
        });
      }
      if(a==='done'&&d){
        const now=done(d);
        d.done=!now;
        if(now&&d.routine)d.ignoredWorkouts=(S.workouts||[]).filter(w=>w.routineId===d.routine.id).length;
        else delete d.ignoredWorkouts;
        wkPersist(p);view();render();
      }
      if(a==='regen-day'&&d)await regenerate(d.date);
      if(a==='regen')await regenerate();
      if(a==='edit'){c=copyData(p.weeklyCfg);form();setTop(0);}
      if(a==='next'){
        if(!await confirmBox('¿Preparar los siguientes 7 días con progresión? Se restablecerán las marcas de completado de esta semana.','Preparar siguiente semana'))return;
        const wasSaved=wkStored(p);
        p=wkNext(p);
        if(wasSaved){S.coachPlan=p;save();render();}else wkPersist(p);
        view(true);toast('Siguiente semana lista con progresión');
      }
    };
  }
  if(p)view(true);else form();
  return {form,view};
}
function wkOpenPlan(p,day){
  cxSheet({mode:'semanal',weeklyPlan:p,weeklyDay:day});
}

window.FitIABlocks = { recent: v5MemoryReport, isRecent: n => v5Recent(v5History(),n), isReps: v5IsReps, family: v5Family, weekly: { generate: wkGenerate, defaults: wkDefaults, muscles: r => [...wkMuscles(r)], next: wkNext }, weeklyView: () => cxSheet({ mode: 'semanal' }), ensure: mbEnsure, ensurePlan: mbEnsurePlan, persist: mbPersist, persistExisting: mbPersistExisting, swapSheet: cxSwapSheet, cuesHtml: cxHowHtml, presc: cxPresc, focusedSamples: mbFocusedSamples, build: mbBuild, template: mbTemplate, count: mbCount, prompt: MB_PROMPT, promptBlocks: mbPromptBlocks, blocks: mbBlocks, day: mbDay, dayHtml: mbPlanDayHtml, planCfg: mbPlanCfg, refit: mbRefit, seconds: cxSessionSeconds, refresh: cxRefresh, view: r => cxSheet({ routine: r }) };
window.FitIACoach = Object.assign(window.FitIACoach || {}, { swapMulti: (r,i) => cxSwap(r,'main',i,''), last: () => CX_LAST,  cxBuildPlan, cxSheet, cxPlanToday, cxStartRounds, cxFromAI, cxFitSession, cxGuideSteps, cxOpenGuide });

const _cxRoutineMinutes = routineMinutes;
routineMinutes = function (r) { if (r && r.cx) { cxRefresh(r); return r.estMin; } return _cxRoutineMinutes(r); };

})();
