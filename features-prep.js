
(function(){
'use strict';
const C=window.FitIAMenu.core;
const amount=g=>g>=1000?r1(g/1000)+' kg':Math.round(g)+' g';
function groups(p,dates,slots=['all']){
 const map=new Map();
 p.days.filter(d=>dates.includes(d.date)).forEach(d=>d.meals.forEach((m,i)=>{
   if(m.kind==='restaurante'||m.skipped||m.eaten)return;
   const main=['desayuno','comida','cena'].includes(m.slot)?m.slot:'col';
   if(!slots.includes('all')&&!slots.includes(main))return;
   const key=JSON.stringify([m.key||m.name,m.name,m.baseIngs||[],m.mods||null]);
   if(!map.has(key))map.set(key,{name:m.name,key:m.key,kind:m.kind,min:num(m.min),q:0,grams:0,ingredients:new Map(),meals:[],sig:[]});
   const g=map.get(key),q=num(m.q,1);
   g.q+=q;g.grams+=num(m.g);
   (m.baseIngs||[]).forEach(([n,v])=>g.ingredients.set(n,(g.ingredients.get(n)||0)+num(v)*q));
   g.meals.push({date:d.date,slot:(C.SLOTS[m.slot]||{label:m.slot}).label,grams:num(m.g),q});
   g.sig.push([d.date,m.id||i,q]);
 }));
 return [...map.values()].map(g=>({...g,ingredients:[...g.ingredients],id:JSON.stringify([g.name,g.sig])}));
}
function label(p){
 return (p.kind==='semana'?'Semana':'Día')+' · '+fmtShort(p.days[0].date)+(p.days.length>1?' – '+fmtShort(p.days[p.days.length-1].date):'');
}
function open(planId=''){
 const plans=C.allPlans().slice().sort((a,b)=>b.days[0].date.localeCompare(a.days[0].date));
 let p=plans.find(x=>x.id===planId)||plans.find(x=>x.kind==='semana'&&x.days.some(d=>d.date===dkey()))||C.current()||plans[0];
 let dates=[],slots='all';
 const defaults=()=>{
   if(!p){dates=[];return;}
   const future=p.days.filter(d=>d.date>=dkey());
   dates=(future.length?future:p.days).slice(0,3).map(d=>d.date);
 };
 defaults();
 const sh=openSheet('🍱 Preparar comidas por adelantado','<div id="fpBody"></div>');
 const body=$('#fpBody',sh.el);
 const isDone=g=>!!p&&Array.isArray(p.prepDone)&&p.prepDone.includes(g.id);
 function text(){
   const gs=groups(p,dates,[slots]);
   return ['Preparación de comidas · FitIA',...gs.map(g=>'\n'+(isDone(g)?'[Listo] ':'')+g.name+' — '+g.meals.length+(g.meals.length===1?' tupper':' tuppers')+'\n'+
     g.ingredients.map(([n,v])=>'- '+n+': '+amount(v)).join('\n')+'\n'+
     g.meals.map(m=>'* '+fmtShort(m.date)+' · '+m.slot+': '+amount(m.grams)).join('\n'))].join('\n');
 }
 function draw(){
   if(!body.isConnected)return;
   if(!p){
     body.innerHTML='<div class="empty">Primero crea un menú del día o de la semana.</div><button class="btn primary block" id="fpMenu">Abrir menú semanal</button>';
     $('#fpMenu',body).onclick=()=>C.actions.week();
     return;
   }
   const gs=groups(p,dates,[slots]);
   body.innerHTML='<label class="f" for="fpPlan">Menú</label><select class="inp" id="fpPlan">'+plans.map((x,i)=>'<option value="'+i+'" '+(x.id===p.id?'selected':'')+'>'+esc(label(x))+'</option>').join('')+'</select>'+
   '<label class="f">Días que vas a preparar</label><div class="chips">'+p.days.map(d=>'<button type="button" class="chip '+(dates.includes(d.date)?'on':'')+'" data-fpday="'+d.date+'" aria-pressed="'+dates.includes(d.date)+'">'+esc(DAYS_ES[parseD(d.date).getDay()].slice(0,3)+' '+parseD(d.date).getDate())+'</button>').join('')+'</div>'+
   '<label class="f" for="fpSlots">Comidas</label><select class="inp" id="fpSlots">'+[['all','Todas'],['desayuno','Desayunos'],['comida','Comidas'],['cena','Cenas'],['col','Colaciones']].map(([k,l])=>'<option value="'+k+'" '+(slots===k?'selected':'')+'>'+l+'</option>').join('')+'</select>'+
   '<p class="small muted" style="margin:12px 0">'+gs.reduce((a,g)=>a+g.meals.length,0)+' tuppers en '+gs.length+' platillos · '+gs.filter(isDone).length+' platillos preparados. No incluye comidas ya consumidas, omitidas o de restaurante.</p>'+
   (gs.length?gs.map((g,i)=>'<div class="card tight"><div class="between" style="gap:8px;align-items:flex-start"><h3 style="margin:0;overflow-wrap:anywhere">'+esc(g.name)+'</h3><b class="small" style="white-space:nowrap">'+g.meals.length+(g.meals.length===1?' tupper':' tuppers')+'</b></div>'+
   '<p class="small muted">'+r1(g.q)+' porciones en total'+(g.min?' · '+g.min+' min aprox.':'')+'</p>'+
   '<div class="list">'+g.ingredients.map(([n,v])=>'<div class="between small" style="padding:4px 0;gap:8px"><span>'+esc(n)+'</span><b style="white-space:nowrap">'+amount(v)+'</b></div>').join('')+'</div>'+
   '<details style="margin:10px 0"><summary>Cómo repartir los tuppers</summary>'+g.meals.map(m=>'<div class="between small" style="padding:6px 0;gap:8px"><span>'+esc(fmtShort(m.date)+' · '+m.slot)+'</span><b>'+amount(m.grams)+'</b></div>').join('')+'</details>'+
   '<div class="between" style="gap:8px;flex-wrap:wrap"><label class="fm-check" style="margin:0"><input type="checkbox" data-fpdone="'+i+'" '+(isDone(g)?'checked':'')+'><span>Ya lo preparé</span></label>'+
   (g.kind==='receta'?'<button type="button" class="btn sm" data-fprecipe="'+i+'">Ver instrucciones</button>':'')+'</div></div>').join('')+
   '<button type="button" class="btn block" id="fpShare">'+(navigator.share?'Compartir o copiar preparación':'Copiar preparación')+'</button>':'<div class="empty">No hay comidas pendientes para los días seleccionados.</div>')+
   '<p class="note" style="margin-top:12px">Guarda la comida cocinada en el refrigerador dentro de las 2 horas posteriores a cocinarla. En refrigeración suele conservarse de 3 a 4 días; congela las porciones para días posteriores y revisa cada ingrediente.</p>';
   $('#fpPlan',body).onchange=e=>{p=plans[Number(e.target.value)];defaults();draw();};
   $$('[data-fpday]',body).forEach(b=>b.onclick=()=>{const d=b.dataset.fpday;dates=dates.includes(d)?dates.filter(x=>x!==d):[...dates,d];draw();});
   $('#fpSlots',body).onchange=e=>{slots=e.target.value;draw();};
   $$('[data-fpdone]',body).forEach(el=>el.onchange=()=>{
     const g=gs[Number(el.dataset.fpdone)];
     p.prepDone=Array.isArray(p.prepDone)?p.prepDone.filter(x=>x!==g.id):[];
     if(el.checked)p.prepDone.push(g.id);
     save();draw();
   });
   $$('[data-fprecipe]',body).forEach(b=>b.onclick=async()=>{
     const g=gs[Number(b.dataset.fprecipe)];
     try{
       await FitIARecipes.load();
       const api=FitIARecipes.fridgeData(),id=String(g.key||'').replace(/^rx/,'');
       const r=api.index.find(x=>String(x.id)===id)||api.index.find(x=>x.name===g.name);
       if(!r){toast('No se encontró la receta original');return;}
       const detail=await FitIARecipes.detail(r.id);
       openSheet('🍳 '+esc(g.name),'<p class="small muted">Ingredientes para '+r1(g.q)+' porciones:</p><ul>'+g.ingredients.map(([n,v])=>'<li>'+esc(n)+': '+amount(v)+'</li>').join('')+'</ul><h3>Preparación</h3><ol style="padding-left:22px;line-height:1.5">'+(detail.steps||[]).map(s=>'<li style="margin:8px 0">'+esc(s)+'</li>').join('')+'</ol>');
     }catch(_){toast('No se pudieron cargar las instrucciones');}
   });
   if($('#fpShare',body))$('#fpShare',body).onclick=async()=>{
     const t=text();
     if(navigator.share){
       try{await navigator.share({title:'Preparación de comidas',text:t});return;}
       catch(e){if(e.name==='AbortError')return;}
     }
     try{await navigator.clipboard.writeText(t);toast('Preparación copiada');}
     catch(_){const s=openSheet('Copiar preparación','<textarea class="inp" rows="12" readonly>'+esc(t)+'</textarea>');const a=$('textarea',s.el);a.focus();a.select();}
   };
 }
 draw();
}
C.hubItems.push(['prep','🍱','Preparar comidas y tuppers','Ingredientes combinados y porciones para varios días']);
C.actions.prep=b=>open(b&&b.dataset&&b.dataset.p||'');
window.FitIAPrep={open,groups};
})();
