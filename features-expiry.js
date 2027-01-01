
(function(){
'use strict';
const C=window.FitIAMenu.core;
function meta(){
 if(!S.fridgeExpiry||typeof S.fridgeExpiry!=='object'||Array.isArray(S.fridgeExpiry))S.fridgeExpiry=Object.create(null);
 return S.fridgeExpiry;
}
const key=n=>norm(n).trim();
function info(n){const m=meta(),k=key(n);return Object.prototype.hasOwnProperty.call(m,k)?m[k]:{};}
function setInfo(n,v){Object.defineProperty(meta(),key(n),{value:v,writable:true,enumerable:true,configurable:true});}
function days(d){return d?Math.round((parseD(d)-parseD(dkey()))/86400000):null;}
function list(){
 return FitIAFridge.items().map(name=>{
   const x=info(name),left=days(x.date);
   return {name,date:x.date||'',quantity:x.quantity||'',location:x.location||'Refrigerador',left};
 }).sort((a,b)=>{
   if(!a.date&&!b.date)return a.name.localeCompare(b.name,'es');
   if(!a.date)return 1;if(!b.date)return -1;
   return a.date.localeCompare(b.date);
 });
}
function status(x){
 if(!x.date)return 'Sin fecha';
 if(x.left<0)return 'Fecha vencida hace '+(-x.left)+(x.left===-1?' día':' días');
 if(x.left===0)return 'Vence hoy';
 if(x.left===1)return 'Vence mañana';
 return 'Vence en '+x.left+' días';
}
function urgent(){return list().filter(x=>x.date&&x.left>=0&&x.left<=3);}
function home(){
 const all=list(),soon=urgent(),expired=all.filter(x=>x.date&&x.left<0);
 if(!soon.length&&!expired.length)return '';
 return '<div class="card tight" style="border-color:var(--orange)"><div class="between" style="gap:8px"><div><b>🧊 Revisa tus alimentos</b><div class="small muted" style="margin-top:4px">'+
 esc([soon.length?soon.map(x=>x.name).slice(0,4).join(', ')+(soon.length>4?'…':'')+' por vencer':'',expired.length?expired.length+(expired.length===1?' alimento vencido':' alimentos vencidos'):''].filter(Boolean).join(' · '))+'</div></div><button type="button" class="btn sm" data-fm="expiry">Ver</button></div></div>';
}
function recipes(){
 const api=FitIARecipes.fridgeData(),m=api.manifest;if(!m)return [];
 const all=list(),usable=all.filter(x=>!x.date||x.left>=0),soon=urgent(),expired=all.filter(x=>x.date&&x.left<0);
 if(!soon.length)return [];
 const urgentNames=soon.map(x=>x.name),available=usable.map(x=>x.name);
 const expiredNames=expired.map(x=>x.name.toLowerCase());
 const out=[];
 for(const r of api.index){
   const foods=r.ing.map(i=>m.foods[i]).filter(f=>f&&f.n!=='Agua natural');
   const names=foods.map(f=>f.n+' '+(f.es||''));
   const matched=urgentNames.filter(h=>names.some(n=>C.hasIng(n,same(h))));
   if(!matched.length)continue;
   if(C.excluded(r.search)||!C.dietOK(names.join(' ')+' '+r.name,r.tags||[]))continue;
   if(C.blocked({name:r.name,fam:C.family(r.name)}))continue;
   const expiredUsed=expiredNames.some(h=>names.some(n=>C.hasIng(n,same(h))));
   if(expiredUsed)continue;
   const missing=foods.filter(f=>!C.hasIng(f.n+' '+(f.es||''),available.flatMap(same)));
   const priority=matched.reduce((a,h)=>{const x=soon.find(y=>y.name===h);return a+4-x.left;},0);
   out.push({r,matched,missing:missing.map(f=>f.es||f.n),score:priority*3-missing.length*2});
 }
 return out.sort((a,b)=>b.score-a.score).slice(0,8);
}
const aliases={'plátano':'banana','banana':'plátano','jitomate':'tomate','tomate':'jitomate','huevos':'huevo','fresas':'fresa','aguacates':'aguacate','manzanas':'manzana','tortillas':'tortilla'};
function same(h){const k=norm(h).trim();const a=aliases[k];if(a)return [k,norm(a)];if(k.endsWith('s')&&k.length>4)return [k,k.slice(0,-1)];return [k];}

function open(){
 let closed=false;
 const sh=openSheet('🧊 Caducidades del refri','<div id="exBody"><div class="empty">Cargando…</div></div>',{onClose:()=>{closed=true;}});
 const body=$('#exBody',sh.el);
 function store(items){FitIAFridge.setItems(items);save();}
 function draw(){
   if(closed||!body.isConnected)return;
   const all=list(),rec=recipes();
   body.innerHTML='<div class="card tight"><h3>Agregar alimento</h3><label class="f" for="exName">Nombre</label><input class="inp" id="exName" maxlength="60" placeholder="Ej. yogur, fresas, pollo">'+
   '<div class="grid2"><div><label class="f" for="exDate">Fecha de caducidad</label><input class="inp" type="date" id="exDate"></div><div><label class="f" for="exQty">Cantidad (opcional)</label><input class="inp" id="exQty" maxlength="40" placeholder="Ej. 2 piezas"></div></div>'+
   '<label class="f" for="exLoc">Dónde está</label><select class="inp" id="exLoc"><option>Refrigerador</option><option>Congelador</option><option>Despensa</option></select>'+
   '<button class="btn primary block" id="exAdd" style="margin-top:12px">Guardar alimento</button></div>'+
   '<div class="section-title"><h2>Mis alimentos ('+all.length+')</h2><button class="link" id="exFridge">Abrir escáner</button></div>'+
   (all.length?all.map((x,i)=>'<div class="card tight"><div class="between" style="gap:8px;align-items:flex-start"><div style="min-width:0;overflow-wrap:anywhere"><b>'+esc(x.name)+'</b><div class="small muted">'+esc([x.quantity,x.location,x.date?fmtShort(x.date):''].filter(Boolean).join(' · '))+'</div><div class="small" style="margin-top:4px;font-weight:600;color:'+(x.date&&x.left<0?'var(--red)':x.date&&x.left<=3?'var(--orange)':'var(--muted)')+'">'+esc(status(x))+'</div></div></div>'+
   '<div class="row" style="margin-top:8px"><button class="btn sm" data-exedit="'+i+'">Editar</button><button class="btn sm ghost" data-exremove="'+i+'">Ya se terminó</button></div></div>').join(''):'<div class="empty">Agrega alimentos o escanea tu refrigerador. Aquí se comparte la misma lista.</div>')+
   '<div class="section-title"><h2>Recetas para aprovechar lo que está por vencer</h2></div>'+
   (rec.length?rec.map(x=>'<div class="card tight"><button class="link" style="text-align:left;font-weight:700" data-exrecipe="'+esc(x.r.id)+'">'+esc(x.r.name)+'</button><div class="small" style="margin-top:5px">Usa: '+esc(x.matched.join(', '))+'</div><div class="small muted" style="margin-top:4px">'+esc(x.r.min)+' min · '+(x.missing.length?'También necesitas: '+esc(x.missing.join(', ')):'Tienes todos los ingredientes')+'</div></div>').join(''):
   '<p class="small muted">'+(urgent().length?'No encontré recetas compatibles con los alimentos que vencen pronto.':!FitIARecipes.fridgeData().manifest?'No se pudieron cargar las recetas. Tu inventario sigue disponible.':'Aquí aparecerán recetas cuando un alimento venza en los próximos 3 días.')+'</p>')+
   '<p class="small muted">Revisa la etiqueta y cómo conservaste cada alimento. No te recomendaremos recetas con ingredientes cuya fecha ya venció.</p>';
   $('#exAdd',body).onclick=()=>{
     const name=$('#exName',body).value.replace(/\s+/g,' ').trim(),date=$('#exDate',body).value;
     if(!name){toast('Escribe el nombre del alimento');return;}
     const items=FitIAFridge.items();
     if(!items.some(x=>key(x)===key(name))){
       if(items.length>=40){toast('Tu lista permite hasta 40 ingredientes');return;}
       items.push(name);FitIAFridge.setItems(items);
     }
     setInfo(name,{date,quantity:$('#exQty',body).value.trim(),location:$('#exLoc',body).value});
     save();draw();refresh();toast('Alimento guardado');
   };
   $$('[data-exedit]',body).forEach(b=>b.onclick=()=>{
     const x=all[+b.dataset.exedit];if(!x)return;
     $('#exName',body).value=x.name;$('#exDate',body).value=x.date;$('#exQty',body).value=x.quantity;
     const loc=$('#exLoc',body);loc.value=x.location;
     $('#exName',body).scrollIntoView({block:'center'});
     toast('Edita los datos y pulsa Guardar alimento');
   });
   $$('[data-exremove]',body).forEach(b=>b.onclick=()=>{
     const x=all[+b.dataset.exremove];if(!x)return;
     delete meta()[key(x.name)];
     store(FitIAFridge.items().filter(n=>key(n)!==key(x.name)));
     draw();refresh();
   });
   $$('[data-exrecipe]',body).forEach(b=>b.onclick=()=>FitIARecipes.fridgeData().openDetail(b.dataset.exrecipe));
   $('#exFridge',body).onclick=()=>{sh.close();FitIAFridge.open();};
 }
 function refresh(){if(TAB==='hoy')render();}
 FitIARecipes.load().catch(()=>{}).then(draw);
}
C.hubItems.push(['expiry','🧊','Caducidades del refri','Cantidades, fechas y recetas para no desperdiciar']);
C.actions.expiry=open;
window.FitIAExpiry={open,home,list,recipes};
})();
