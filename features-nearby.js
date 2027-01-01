
(function(){
'use strict';
const C=window.FitIAMenu.core;
const CACHE='fitia_nearby_v1';
const clean=s=>' '+norm(s).replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim()+' ';
function match(tags){
 const chains=C.chains();
 const candidates=[tags.brand,tags.name,tags['brand:es'],tags.operator].filter(Boolean);
 // Exact matches first.
 for(const value of candidates){
   const v=clean(value);
   const exact=chains.find(c=>clean(c.name)===v);
   if(exact)return exact;
 }
 const aliases={dominos:['domino'],dunkin:['dunkin donuts'],costacoffee:['costa'],seveneleven:['7 eleven','711'],carlsjr:['carls jr','carls junior']};
 for(const value of candidates.slice(0,2)){
   const v=clean(value);
   const sorted=chains.slice().sort((a,b)=>b.name.length-a.name.length);
   for(const c of sorted){
     const names=[c.name,...(aliases[c.id]||[])].map(clean);
     for(const n of names){
       if(!v.includes(n))continue;
       // Generic names must be the full establishment name or brand.
       if(['california','wings','la mar','cancino','nobu','costa'].includes(n.trim())&&v!==n){
         if(tags.brand&&clean(tags.brand)===n)return c;
         continue;
       }
       return c;
     }
   }
 }
 return null;
}
function distance(a,b,c,d){
 const r=6371000,rad=Math.PI/180;
 const x=(c-a)*rad,y=(d-b)*rad;
 const h=Math.sin(x/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin(y/2)**2;
 return 2*r*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
}
function readCache(){try{return JSON.parse(localStorage.getItem(CACHE)||'null');}catch(_){return null;}}
function locate(){
 return new Promise((resolve,reject)=>{
   if(!navigator.geolocation){reject(new Error('Tu dispositivo no permite obtener la ubicación.'));return;}
   navigator.geolocation.getCurrentPosition(p=>resolve({lat:p.coords.latitude,lon:p.coords.longitude}),e=>reject(new Error(e.code===1?'No diste permiso para usar tu ubicación. Puedes elegir un restaurante manualmente.':'No se pudo obtener tu ubicación. Inténtalo de nuevo.')),{enableHighAccuracy:false,timeout:15000,maximumAge:300000});
 });
}
async function query(pos,radius){
 const area='(around:'+radius+','+pos.lat.toFixed(5)+','+pos.lon.toFixed(5)+')';
 // Chains are usually tagged with a brand; also include well-known Mexican chains that may only have a name.
 const names='^(Vips|Sanborns|Toks|El Portón|Sushi Roll|Italianni|Wings|Little Caesars|Carl)';
 const q='[out:json][timeout:25];(nwr["amenity"~"^(restaurant|fast_food|cafe)$"]["brand"]'+area+';nwr["amenity"~"^(restaurant|fast_food|cafe)$"]["name"~"'+names+'",i]'+area+';);out center tags;';
 const endpoints=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
 for(const endpoint of endpoints){
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),28000);
   try{
     const res=await fetch(endpoint+'?data='+encodeURIComponent(q),{signal:ctrl.signal});
     if(!res.ok)throw new Error('http');
     const data=await res.json();
     if(!data||!Array.isArray(data.elements))throw new Error('data');
     if(data.remark&&!data.elements.length)throw new Error('incomplete');
     return data.elements;
   }catch(_){}finally{clearTimeout(timer);}
 }
 throw new Error('OpenStreetMap no respondió. Inténtalo de nuevo en un momento.');
}
function extract(elements,pos){
 const out=[],seen=new Set();
 for(const e of elements){
   const tags=e.tags||{},c=match(tags);if(!c)continue;
   const lat=e.lat??(e.center&&e.center.lat),lon=e.lon??(e.center&&e.center.lon);
   if(!Number.isFinite(lat)||!Number.isFinite(lon))continue;
   const id=e.type+'/'+e.id;if(seen.has(id))continue;seen.add(id);
   out.push({id,name:tags.name||c.name,chain:c.id,chainName:c.name,lat,lon,distance:Math.round(distance(pos.lat,pos.lon,lat,lon)),
     address:[tags['addr:street'],tags['addr:housenumber'],tags['addr:suburb']].filter(Boolean).join(' ')});
 }
 return out.sort((a,b)=>a.distance-b.distance).slice(0,30);
}
async function open(){
 const sh=openSheet('📍 Cerca de ti','<div id="fmNear"></div>');
 const body=$('#fmNear',sh.el);
 let data=readCache(),busy=false,error='',cached=!!data;
 try{await Promise.all([C.load(),C.restaurants()]);}catch(e){body.innerHTML='<p class="note warn">No se pudieron cargar los restaurantes.</p>';return;}
 function draw(){
   if(!sh.el.isConnected)return;
   const t=C.restaurantRemaining();
   body.innerHTML='<p class="small muted">Busca cadenas cercanas con tu ubicación. Solo pediremos permiso cuando toques el botón.</p>'+
   '<button class="btn primary block" id="fmNearGo" '+(busy?'disabled':'')+'>'+(busy?'Buscando restaurantes…':'📍 Buscar cerca de mí')+'</button>'+
   (error?'<p class="note warn" role="alert">'+esc(error)+'</p>':'')+
   (data?'<p class="small muted" style="margin:12px 0">'+ (cached?'Última búsqueda guardada · ':'Resultados · ')+new Date(data.at).toLocaleString('es-MX',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+'</p>'+
   (data.items.length?data.items.map((x,i)=>{
     const best=C.distinct(C.rankRest(x.chain,t),3);
     return '<section class="card tight" data-near="'+i+'"><div class="between"><h3>'+esc(x.name)+'</h3><b class="small" style="white-space:nowrap">'+(x.distance<1000?x.distance+' m':(x.distance/1000).toFixed(1)+' km')+'</b></div>'+
     (x.address?'<div class="small muted">'+esc(x.address)+'</div>':'')+
     '<div style="margin:8px 0">'+best.map(it=>'<div class="between fm-near-dish"><span class="small">'+esc(it.name)+' · '+r0(it.base.kcal)+' kcal'+(it.estimated?' <span class="muted">(estimado)</span>':'')+'</span>'+C.badge(C.light(it.base,t))+'</div>').join('')+'</div>'+
     '<div class="fm-actions"><button class="btn sm primary" data-near-pick="'+i+'">¿Qué pido aquí?</button><a class="btn sm" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat='+x.lat+'&mlon='+x.lon+'#map=18/'+x.lat+'/'+x.lon+'">Ver mapa</a></div></section>';
   }).join(''):'<p class="note">No encontré cadenas conocidas cerca de esta ubicación.</p>'):'')+
   '<p class="small muted" style="margin-top:12px">Ubicaciones © colaboradores de OpenStreetMap. Tu ubicación se envía a Overpass únicamente para buscar restaurantes.</p>';
   $('#fmNearGo',body).onclick=async()=>{
     if(busy)return;
     busy=true;error='';draw();
     try{
       if(!isOnline())throw new Error('Sin internet. '+(data?'Se muestran los últimos restaurantes guardados.':'Conéctate para hacer tu primera búsqueda.'));
       const pos=await locate();
       let items=extract(await query(pos,3000),pos);
       if(items.length<3){
         try{items=extract(await query(pos,10000),pos);}catch(e){if(!items.length)throw e;}
       }
       data={at:Date.now(),items};cached=false;
       try{localStorage.setItem(CACHE,JSON.stringify(data));}catch(_){}
     }catch(e){error=e.message||'No se pudo completar la búsqueda.';}
     busy=false;draw();
   };
   $$('[data-near-pick]',body).forEach(b=>b.onclick=()=>C.restaurantSheet({chain:data.items[+b.dataset.nearPick].chain}));
 }
 draw();
}
C.hubItems.push(['nearby','📍','Cerca de ti','Restaurantes cercanos y opciones fit']);
C.actions.nearby=open;
C.nearby={open,match,distance,extract};
})();
