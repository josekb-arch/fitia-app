
/* ===== FitIA v2.0.29: búsqueda indexada, sinónimos y porciones ===== */
const FOOD_SYN_GROUPS = [
 'jitomate jitomates tomate tomates tomato tomatoes',
 'elote elotes maiz choclo choclos corn',
 'platano platanos banana bananas banano',
 'papa papas patata patatas potato potatoes',
 'aguacate aguacates palta palto avocado',
 'fresa fresas frutilla frutillas strawberry strawberries',
 'cacahuate cacahuates cacahuate mani peanuts peanut',
 'yogur yogures yogurt yogurts yoghurt',
 'chile chiles aji ajies chili chilli',
 'frijol frijoles frijolito poroto porotos beans bean',
 'garbanzo garbanzos chickpea chickpeas',
 'lenteja lentejas lentil lentils',
 'pollo pollos chicken chickens',
 'pechuga pechugas breast',
 'res bistec bisteces beef steak',
 'cerdo puerco pork',
 'pavo turkey',
 'pescado pescados fish',
 'camaron camarones shrimp prawn prawns',
 'atun tuna',
 'salmon salmones',
 'huevo huevos egg eggs',
 'leche milk',
 'queso quesos cheese',
 'avena oats oat oatmeal',
 'arroz rice',
 'pan panes bread',
 'zanahoria zanahorias carrot carrots',
 'calabacita calabacitas calabacin zucchini courgette',
 'chicharo chicharos arveja arvejas peas pea',
 'nopal nopales cactus',
 'pimiento pimientos morron bellpepper',
 'cebolla cebollas onion onions',
 'ajo ajos garlic',
 'limon limones lima lime lemon',
 'naranja naranjas orange oranges',
 'manzana manzanas apple apples',
 'sandia sandias watermelon',
 'pina pinas anana ananas pineapple',
 'durazno duraznos melocoton peach peaches',
 'arandano arandanos blueberry blueberries',
 'camote camotes batata boniato',
 'betabel betabeles remolacha beet beetroot',
 'ejote ejotes',
 'champinon champinones champinon hongo hongos mushroom mushrooms',
 'col coles repollo cabbage',
 'apio celery',
 'pepino pepinos cucumber cucumbers',
 'espinaca espinacas spinach',
 'lechuga lettuce',
 'brocoli broccoli',
 'almendra almendras almond almonds',
 'nuez nueces walnut walnuts',
 'ajonjoli sesamo sesame',
 'cacao cocoa cocoa',
 'azucar sugar',
 'miel honey',
 'aceite oil',
 'mantequilla butter',
 'harina flour',
 'jugo jugos zumo zumos juice',
 'refresco refrescos gaseosa soda softdrink',
 'galleta galletas cookie cookies',
 'pastel pasteles cake cakes',
 'hamburguesa hamburguesas burger burgers hamburger',
 'tamal tamales tamale',
 'integral integrales wholewheat',
 'deslactosada deslactosado sinlactosa',
 'proteina protein',
 'soya soja soy soya',
 'cuscus couscous',
 'fideo fideos spaghetti espagueti noodle noodles',
 'cafe coffee',
 'te tea',
 'agua water',
 'cocido cocida cocidos cocidas cocido',
 'ensalada ensaladas salad salads',
 'sopa sopas soup soups',
 'panqueque panqueques hotcake hotcakes panque pancake pancakes',
 'palomitas poporopo popcorn',
 'tocino bacon',
 'jamon ham',
 'salchicha salchichas sausage sausages',
 'crema cream',
 'chuleta chuletas chop',
 'molida molido ground',
 'tostada tostadas'
];
const FOOD_SYN = new Map();
FOOD_SYN_GROUPS.forEach(g => {
  const a = [...new Set(g.split(' ').filter(Boolean))];
  a.forEach(w => FOOD_SYN.set(w, a));
});
const FOOD_PHRASES = [
 ['peanut butter','crema de cacahuate'],['sweet potato','camote'],['sweet potatoes','camote'],
 ['olive oil','aceite de oliva'],['egg white','clara de huevo'],['egg whites','clara de huevo'],
 ['whole wheat','integral'],['ice cream','helado'],['green beans','ejotes'],['hot cake','hotcakes'],
 ['hot cakes','hotcakes'],['bell pepper','pimiento'],['sin lactosa','deslactosada'],
 ['brown rice','arroz integral'],['white rice','arroz blanco'],['greek yogurt','yogur griego'],
 ['cream cheese','queso crema'],['sour cream','crema acida'],['french fries','papas fritas'],
 ['sweet bread','pan dulce'],['cottage cheese','queso cottage']
];
// Sinónimos de varias palabras presentes en el documento.
const FOOD_DOC_PHRASES = FOOD_PHRASES.map(([a,b]) => [a,b,fTokens(a),fTokens(b)]);

const FOOD_POPULAR = ['tortilla de maiz','huevo','huevo cocido','huevos revueltos','platano','manzana','avena en hojuelas','arroz blanco cocido','arroz integral cocido','frijol negro cocido','frijoles','leche entera','leche descremada','pechuga de pollo a la plancha','pollo','aguacate','jitomate','tortilla','taco al pastor','yogur griego natural','yogur griego sin grasa','queso panela','queso oaxaca','brocoli cocido','papa cocida','camote cocido','pan integral de caja','atun en agua (lata)','fresa','fresas','naranja','mango','pasta integral cocida','crema de cacahuate','almendras','agua natural','cafe negro / americano','ensalada','quesadilla','chilaquiles','pozole','elote cocido'];
const FOOD_POPULAR_MAP = new Map(FOOD_POPULAR.map((n,i)=>[n,30-Math.min(15,i/5)]));

const _buildFoodIndex029 = buildFoodIndex;
buildFoodIndex = function () {
  _buildFoodIndex029();
  const docs = FOODB.index;
  // Alimentos y recetas propios también participan en sinónimos y errores de escritura.
  (S.customFoods || []).concat(S.recipes || []).forEach(f => {
    if (f && f.n) docs.push({ f, tier: 0, nn: norm(f.n), words: fTokens(f.n), alias: f.en ? fTokens(f.en) : [], cat: norm(f.c), mine: true });
  });
  docs.forEach((d, i) => {
    const txt = ' ' + d.words.join(' ') + ' ';
    const ent = ' ' + d.alias.join(' ') + ' ';
    const extra = [];
    if (d.f.barcode || d.f.barcodes) d.barcodes = d.f.barcodes || [d.f.barcode];
    for (const [a,b,at,bt] of FOOD_DOC_PHRASES) {
      const pa=' '+at.join(' ')+' ', pb=' '+bt.join(' ')+' ';
      if (txt.includes(pa) || ent.includes(pa)) extra.push(...bt);
      if (txt.includes(pb) || ent.includes(pb)) extra.push(...at);
    }
    if (d.f.alias) extra.push(...fTokens(d.f.alias));
    if (extra.length) d.alias = [...new Set(d.alias.concat(extra))];
    d.en = d.f.en ? norm(d.f.en) : '';
    d.pop = (FOODB.popularity && FOODB.popularity.get(d.f.n)) || 0;
  });
  const vocab = new Map(), cats = new Map();
  docs.forEach((d,i) => {
    for (const w of new Set(d.words.concat(d.alias))) {
      let a=vocab.get(w); if(!a)vocab.set(w,a=[]);a.push(i);
    }
    let c=cats.get(d.cat);if(!c)cats.set(d.cat,c=[]);c.push(i);
  });
  FOODB.vocab=vocab;FOODB.vocabList=[...vocab.keys()].sort();FOODB.catIndex=cats;
  FOODB.termCache=new Map();FOODB.fuzzyCache=new Map();
  const buckets=new Map();
  FOODB.vocabList.forEach(w=>{let a=buckets.get(w.length);if(!a)buckets.set(w.length,a=[]);a.push(w);});
  FOODB.lengthBuckets=buckets;
  FOODB.mineSignature=(S.customFoods||[]).map(f=>f&&f.n).join('|')+'#'+(S.recipes||[]).map(f=>f&&f.n).join('|');
};

// Distancia con transposición de letras contiguas.
editDist = function(a,b,max) {
  if(Math.abs(a.length-b.length)>max)return max+1;
  let p2=null,p1=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const cur=[i];let best=i;
    for(let j=1;j<=b.length;j++){
      let c=Math.min(p1[j]+1,cur[j-1]+1,p1[j-1]+(a.charCodeAt(i-1)===b.charCodeAt(j-1)?0:1));
      if(i>1&&j>1&&a.charCodeAt(i-1)===b.charCodeAt(j-2)&&a.charCodeAt(i-2)===b.charCodeAt(j-1))c=Math.min(c,p2[j-2]+1);
      cur.push(c);if(c<best)best=c;
    }
    if(best>max)return max+1;
    p2=p1;p1=cur;
  }
  return p1[b.length];
};
function foodPhonetic(w) {
  return w.replace(/h/g,'').replace(/v/g,'b').replace(/z/g,'s').replace(/c(?=[ei])/g,'s').replace(/qu/g,'k').replace(/ll/g,'y').replace(/(.)\1+/g,'$1');
}
fuzzyWordsUncached = function(t) {
  const max=t.length>=7?2:t.length>=4?1:0;
  if(!max)return [];
  const out=[],ph=foodPhonetic(t);
  for(const w of FOODB.vocabList){
    if(w===t||w.length<3)continue;
    const diff=Math.abs(w.length-t.length);
    if(diff<=max){
      const d=editDist(t,w,max);
      if(d<=max){out.push(w);continue;}
      if(t.length>=4&&foodPhonetic(w)===ph){out.push(w);continue;}
    }
    if(t.length>=5&&w.length>t.length&&w.charCodeAt(0)===t.charCodeAt(0)){
      if(editDist(t,w.slice(0,t.length),1)<=1)out.push(w);
    }
  }
  return out;
};

function foodSynonyms(t) {
  const direct=FOOD_SYN.get(t);
  if(direct)return direct.filter(x=>x!==t);
  if(t.length>4&&t.endsWith('s')){
    const g=FOOD_SYN.get(t.slice(0,-1))||FOOD_SYN.get(t.slice(0,-2));
    if(g)return g.filter(x=>x!==t);
  }
  return [];
}
function foodLowerBound(a,t){
  let l=0,r=a.length;
  while(l<r){const m=(l+r)>>>1;if(a[m]<t)l=m+1;else r=m;}
  return l;
}
function foodTerm(t,useFuzzy) {
  if(!FOODB.termCache)FOODB.termCache=new Map();
  const key=(useFuzzy?'1:':'0:')+t;
  const hit=FOODB.termCache.get(key);if(hit)return hit;
  const exact=new Map(),syn=new Map(),fz=new Map(),cat=new Set();
  const t1=t.length>3&&t.endsWith('s')?t.slice(0,-1):null;
  const t2=t.length>4&&t.endsWith('es')?t.slice(0,-2):null;
  const syns=foodSynonyms(t),ss=new Set(syns);
  const list=FOODB.vocabList;
  // La mayoría de coincidencias se encuentran en el vocabulario, mucho menor que las filas.
  for(let i=0;i<list.length;i++){
    const w=list[i];
    let score=0,kind=0;
    if(w===t)score=40;
    else if((t1&&w===t1)||(t2&&w===t2))score=36;
    else if(w.startsWith(t))score=30;
    else if(ss.has(w)){score=36;kind=1;}
    else if(t.length>=4&&w.includes(t))score=14;
    if(score)(kind?syn:exact).set(w,score);
  }
  // Variantes plurales de los sinónimos.
  for(const s of syns){
    for(const w of [s+'s',s+'es'])if(FOODB.vocab.has(w)&&!exact.has(w))syn.set(w,34);
  }
  if(t.length>=4){
    for(const [c,ids] of FOODB.catIndex)if(c.includes(t))ids.forEach(i=>cat.add(i));
  }
  if(useFuzzy){
    for(const w of fuzzyWords(t))if(!exact.has(w)&&!syn.has(w))fz.set(w,16);
  }
  const candidates=new Map();
  const add=(map,type)=>{
    for(const [w,v] of map){
      const ids=FOODB.vocab.get(w);if(!ids)continue;
      for(const id of ids){
        const d=FOODB.index[id];
        const inName=d.words.includes(w);
        let s=v;
        if(type===0){
          if(!inName)s=v===40?34:v===30?24:v===14?10:30;
        }else if(type===1)s=inName?34:28;
        else s=inName?16:12;
        if(s>(candidates.get(id)||0))candidates.set(id,s);
      }
    }
  };
  add(exact,0);add(syn,1);add(fz,2);
  cat.forEach(id=>{if(!candidates.has(id))candidates.set(id,6);});
  if(FOODB.termCache.size>250)FOODB.termCache.clear();
  FOODB.termCache.set(key,candidates);
  return candidates;
}

function foodPersonalScores() {
  const out=new Map();
  const add=(n,s)=>{if(n)out.set(n,(out.get(n)||0)+s);};
  (S.recents||[]).forEach((n,i)=>add(typeof n==='string'?n:n&&n.n,Math.max(8,28-i)));
  (S.favorites||[]).forEach(n=>add(typeof n==='string'?n:n&&n.n,18));
  const freq=new Map();
  const days=Object.keys(S.foods||{}).sort().slice(-60);
  for(const d of days)for(const e of (S.foods[d]||[])){
    const n=e&&(e.ref||e.name);if(n)freq.set(n,(freq.get(n)||0)+1);
  }
  freq.forEach((c,n)=>add(n,Math.min(35,Math.log2(c+1)*9)));
  return out;
}

const _searchFoods029=searchFoods;
searchFoods=function(query,opts={}){
  const sig=(S.customFoods||[]).map(f=>f&&f.n).join('|')+'#'+(S.recipes||[]).map(f=>f&&f.n).join('|');
  if(!FOODB.index||FOODB.mineSignature!==sig)buildFoodIndex();
  const q=norm(query).trim();
  if(!q)return [];
  if(/^\d{8,14}$/.test(q)&&FOODB.barcodes&&FOODB.barcodes.has(q.replace(/^0+/,'')))return [FOODB.barcodes.get(q.replace(/^0+/,''))];
  if(chainMatch(query)||opts.chain){
    const legacy=_searchFoods029(query,Object.assign({},opts,{limit:opts.limit||60}));
    return legacy;
  }
  let normalized=fTokens(q).join(' ');
  let padded=' '+normalized+' ';
  for(const [a,b] of FOOD_PHRASES){
    const pa=' '+a+' ';
    if(padded.includes(pa))padded=padded.split(pa).join(' '+b+' ');
  }
  let toks=fTokens(padded);
  if(!toks.length)return [];
  if(toks.length>1){
    const reduced=toks.filter(t=>!['de','del','la','el','los','las','y','con','of','the','and','with'].includes(t));
    if(reduced.length)toks=reduced;
  }
  const limit=opts.limit||60,personal=foodPersonalScores();
  const qn=fTokens(q).join(' '),canonical=fTokens(padded).join(' ');
  const run=useFuzzy=>{
    const maps=toks.map(t=>{
      if(!useFuzzy)return foodTerm(t,false);
      const base=foodTerm(t,false);
      // Solo corrige las palabras que no tienen suficientes coincidencias directas.
      let direct=0;
      for(const v of base.values()){if(v>=24)direct++;if(direct>=3)break;}
      return direct>=3?base:foodTerm(t,true);
    });
    let order=maps.map((m,i)=>i).sort((a,b)=>maps[a].size-maps[b].size);
    const res=[];
    if(!maps.length)return res;
    for(const id of maps[order[0]].keys()){
      const d=FOODB.index[id];
      let s=0,ok=true;
      for(let j=0;j<maps.length;j++){const v=maps[j].get(id);if(!v){ok=false;break;}s+=v;}
      if(!ok)continue;
      const name=d.nameNorm||(d.nameNorm=fTokens(d.f.n).join(' '));
      const en=d.enNorm!==undefined?d.enNorm:(d.enNorm=d.f.en?fTokens(d.f.en).join(' '):'');
      if(name===qn||name===canonical)s+=200;
      else if(en&&(en===qn||en===canonical))s+=160;
      else if(name.startsWith(qn)||name.startsWith(canonical))s+=65;
      else if(en&&(en.startsWith(qn+',')||en.startsWith(qn+' ')||en.startsWith(canonical+',')||en.startsWith(canonical+',')||en.split(',')[0]===qn))s+=55;
      else if(name.includes(qn))s+=25;
      if(name!==qn&&toks.length===1&&foodSynonyms(toks[0]).includes(name))s+=110;
      if(d.f.c==='Equivalentes mexicanos'&&!qn.startsWith('equivalente'))s-=35;
      s+=d.tier===0?45:d.tier===1?8:0;
      s+=(FOOD_POPULAR_MAP.get(d.nn)||0)+d.pop+(personal.get(d.f.n)||0);
      if(d.f.chain)s-=18;
      if(d.f.chain){
        if(d.short===undefined)d.short=fTokens(d.f.n.split(' · ').slice(1).join(' · ')).join(' ');
        const short=d.short;
        if(short===qn||en===qn)s+=320;
        else if(toks.every(t=>short.includes(t)))s+=(toks.every(t=>fTokens(short).includes(t))?22:8)+Math.max(0,8-(d.f.chainOrder||0)/10);
      }
      s-=Math.min(20,d.nn.length/6);
      res.push({f:d.f,s});
    }
    return res;
  };
  let res=run(false);
  if(res.length<5){
    const seen=new Set(res.map(r=>r.f));
    for(const r of run(true))if(!seen.has(r.f)){r.s-=25;res.push(r);seen.add(r.f);}
  }
  res.sort((a,b)=>b.s-a.s||a.f.n.length-b.f.n.length);
  const out=[],seen=new Set();
  for(const r of res){
    if(seen.has(r.f.n))continue;
    seen.add(r.f.n);out.push(r.f);
    if(out.length>=limit)break;
  }
  return out;
};

function foodCommonPortions(food) {
  if(!food||food.chain)return [];
  const out=[];
  const add=(label,g)=>{
    g=Math.round(Number(g)*10)/10;
    if(!g||g<=0)return;
    const key=norm(label).replace(/^1\s+/,'');
    if(out.some(x=>x.key===key))return;
    if(norm(food.u||'')===norm(label)&&Math.abs(Number(food.g)-g)<1)return;
    out.push({key,label,g});
  };
  const stored=FOODB.extraPortions&&FOODB.extraPortions.get(food.n);
  if(stored)stored.forEach(p=>add(p[0],p[1]));
  const n=norm(food.n),c=food.c||'';
  const specific=[
   [/huevo.*(claro|clara)|clara de huevo/,[['1 clara',33]]],
   [/^huevo|huevo entero|huevo cocido/,[['1 pieza',50]]],
   [/tortilla de maiz|^tortilla$/,[['1 pieza',30]]],
   [/tortilla de harina/,[['1 pieza',45]]],
   [/tostada/,[['1 pieza',15]]],
   [/^(platano|banana)/,[['1 pieza',118]]],
   [/^manzana/,[['1 pieza',182]]],
   [/^naranja/,[['1 pieza',131]]],
   [/^aguacate/,[['1 pieza',150],['1 cucharada',15]]],
   [/pan integral|pan de caja|pan blanco/,[['1 rebanada',28]]],
   [/^arroz.*cocid|arroz.*cocid|^rice.*cooked/,[['1 taza',158],['1 cucharada',10]]],
   [/^avena/,[['1 taza',80],['1 cucharada',5]]],
   [/crema de cacahuate|crema de almendra/,[['1 cucharada',16]]],
   [/^aceite/,[['1 cucharada',13.5],['1 cucharadita',4.5]]],
   [/^miel/,[['1 cucharada',21],['1 cucharadita',7]]],
   [/^(leche|bebida de soya|yogurt.*beber)/,[['1 taza',240],['1 cucharada',15]]]
  ];
  for(const [re,ps] of specific)if(re.test(n)){ps.forEach(p=>add(p[0],p[1]));break;}
  const defaults={
   'Cereales y granos':[['1 taza',150],['1 cucharada',10]],
   'Leguminosas':[['1 taza',170],['1 cucharada',11]],
   'Verduras':[['1 taza',100],['1 cucharada',8]],
   'Frutas':[['1 taza',150]],
   'Bebidas':[['1 taza',240],['1 cucharada',15]],
   'Sopas':[['1 taza',245],['1 cucharada',15]],
   'Frutos secos':[['1 puño',30],['1 cucharada',10]],
   'Condimentos':[['1 cucharada',15],['1 cucharadita',5]],
   'Grasas y aceites':[['1 cucharada',14],['1 cucharadita',5]],
   'Huevos y lácteos':[['1 taza',150],['1 cucharada',15]],
   'Carnes y aves':[['1 pieza',100],['1 taza',140]],
   'Pescados y mariscos':[['1 pieza',100]],
   'Tortillas y panes':[['1 pieza',50],['1 rebanada',28]],
   'Mexicanos':[['1 pieza',100],['1 taza',200]],
   'Platillos preparados':[['1 plato',300],['1 taza',200]]
  };
  const has=kind=>norm(food.u||'').includes(kind)||out.some(x=>norm(x.label).includes(kind));
  for(const [l,g] of defaults[c]||[['1 cucharada',15]]){
    const k=l.replace(/^1 /,'');
    if(!has(k))add(l,g);
  }
  return out.slice(0,6);
}
