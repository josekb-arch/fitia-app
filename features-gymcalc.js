
(function(){
'use strict';
const C=window.FitIAMenu.core;
const LB=2.2046226218;
const defaults={
 kg:{bar:20,custom:false,stock:{25:2,20:2,15:2,10:2,5:2,2.5:2,1.25:2}},
 lb:{bar:45,custom:false,stock:{45:2,35:2,25:2,10:2,5:2,2.5:2}}
};
const fmt=n=>String(Math.round(n*100)/100);
function settings(){
 if(!S.gymCalc||typeof S.gymCalc!=='object')S.gymCalc={unit:'kg'};
 ['kg','lb'].forEach(u=>{if(!S.gymCalc[u])S.gymCalc[u]=JSON.parse(JSON.stringify(defaults[u]));});
 if(S.gymCalc.unit!=='lb')S.gymCalc.unit='kg';
 return S.gymCalc;
}
function load(target,bar,stock,limited){
 if(!Number.isFinite(target)||!Number.isFinite(bar)||target<0||bar<0||target>1500||bar>200)return {error:'Revisa el peso objetivo y el peso de la barra.'};
 if(target<bar)return {error:'El peso objetivo es menor que el peso de la barra.'};
 const max=Math.floor(((target-bar)/2)*4+1e-8);
 const size=max+1,count=new Int32Array(size).fill(100000),prev=new Int32Array(size).fill(-1),used=new Float64Array(size),usedN=new Int32Array(size);
 count[0]=0;
 // Keep reconstruction paths along with the best count.
 let paths=new Array(size).fill(null);paths[0]=[];
 const plates=Object.entries(stock).map(([p,n])=>[Number(p),Number(n)]).filter(([p,n])=>p>0&&(!limited||n>0)).sort((a,b)=>b[0]-a[0]);
 // Use a compact parent reconstruction that does not suffer from overwritten history:
 // store history nodes for each state.
 let hist=new Array(size).fill(null);
 hist[0]={start:true};
 for(const [p,n] of plates){
   const w=Math.round(p*4);
   if(!limited){
     for(let x=w;x<=max;x++)if(count[x-w]+1<count[x]){count[x]=count[x-w]+1;hist[x]={p,n:1,prev:hist[x-w]};}
   }else{
     let remain=Math.min(50,Math.floor(n)),bundle=1;
     while(remain>0){
       const take=Math.min(bundle,remain),bw=w*take;
       for(let x=max;x>=bw;x--)if(count[x-bw]+take<count[x]){count[x]=count[x-bw]+take;hist[x]={p,n:take,prev:hist[x-bw]};}
       remain-=take;bundle*=2;
     }
   }
 }
 let best=max;
 while(best>0&&!hist[best])best--;
 const grouped=new Map();
 for(let h=hist[best];h&&!h.start;h=h.prev)grouped.set(h.p,(grouped.get(h.p)||0)+h.n);
 const list=[...grouped].sort((a,b)=>b[0]-a[0]);
 const actual=bar+best/4*2;
 return {actual,difference:Math.max(0,target-actual),plates:list};
}
function oneRM(kg,reps){
 if(!Number.isFinite(kg)||!Number.isFinite(reps)||kg<=0||!Number.isInteger(reps)||reps<1||reps>30)return null;
 return reps===1?kg:kg*(1+reps/30);
}
function exerciseNames(){
 const names=new Map();
 (S.workouts||[]).forEach(w=>(w.exercises||[]).forEach(e=>{
   if(e&&e.name&&(!e.type||e.type==='reps')&&(e.sets||[]).some(s=>s.done&&num(s.kg)>0&&num(s.reps)>0))names.set(norm(e.name),e.name);
 }));
 return [...names.values()];
}
function history(name){
 const h=FitIAStrength.sessions(name);
 let best=null,last=null;
 h.forEach(s=>s.sets.forEach(x=>{
   if(x.kg>0&&x.reps>=1&&x.reps<=12){
     const v={kg:x.kg,reps:x.reps,estimate:oneRM(x.kg,x.reps),d:s.d};
     last=v;if(!best||v.estimate>best.estimate)best=v;
   }
 }));
 return {best,last};
}
function open(initial={}){
 let tab=initial.tab||'weights';
 const cfg=settings();
 let unit=cfg.unit;
 let target=initial.kg!=null?(unit==='lb'?initial.kg*LB:initial.kg):(unit==='lb'?65:40);
 let weight=unit==='lb'?90:40,reps=8,selected='';
 let inventoryOpen=false;
 const sh=openSheet('🧮 Calculadoras de gimnasio','<div id="gcBody"></div>');
 const body=$('#gcBody',sh.el);
 if(document.getElementById('trainScreen')){
   sh.el.style.zIndex='71';
   document.querySelectorAll('#sheetRoot .sheet-bg').forEach(el=>{if(el.nextElementSibling===sh.el)el.style.zIndex='70';});
 }
 const conf=()=>cfg[unit];
 const calcLoad=v=>load(v,num(conf().bar,-1),conf().stock,!!conf().limited);
 function plateText(r){return r.plates.length?r.plates.map(([p,n])=>n+' × '+fmt(p)).join(' + ')+' '+unit+' por lado':'Solo la barra';}
 function output(){
   const out=$('#gcOut',body);if(!out)return;
   const raw=$('#gcTarget',body).value;
   const t=raw===''?NaN:Number(raw),r=calcLoad(t),c=conf();
   if(r.error){out.innerHTML='<div class="note">'+esc(r.error)+'</div>';return;}
   const warm=[];
   [[.4,8],[.6,5],[.8,3]].forEach(([pct,n])=>{
     const v=calcLoad(Number(c.bar)+(t-Number(c.bar))*pct);
     if(!v.error&&v.actual<r.actual&&!warm.some(w=>w.actual===v.actual))warm.push({...v,n});
   });
   out.innerHTML='<div class="card tight"><div class="small muted">Peso que puedes armar</div><div style="font-size:34px;font-weight:800">'+fmt(r.actual)+' '+unit+'</div>'+
   '<div class="list" style="margin-top:8px">'+(r.plates.length?r.plates.map(([p,n])=>'<div class="between" style="padding:7px 0"><b>Disco de '+fmt(p)+' '+unit+'</b><span>'+n+' por lado</span></div>').join(''):'<div>Solo la barra</div>')+'</div>'+
   (r.difference>.001?'<div class="note" style="margin-top:10px">No se puede armar exactamente. Faltan '+fmt(r.difference)+' '+unit+'; se muestra el peso más cercano sin pasarte.</div>':'')+
   '<p class="small muted">Incluye la barra de '+fmt(Number(c.bar))+' '+unit+'. Coloca los mismos discos en ambos lados y usa seguros.</p></div>'+
   '<div class="card tight"><h3>Calentamiento antes de trabajar</h3>'+(warm.length?'<table class="fm-table"><thead><tr><th>Peso</th><th>Reps</th><th>Discos por lado</th></tr></thead><tbody>'+warm.map(w=>'<tr><td>'+fmt(w.actual)+' '+unit+'</td><td>'+w.n+'</td><td>'+esc(w.plates.length?w.plates.map(([p,n])=>n+' × '+fmt(p)).join(' + '):'Sin discos')+'</td></tr>').join('')+'</tbody></table>':'<p class="small muted">Con este peso basta un calentamiento ligero sin carga adicional en la barra.</p>')+'</div>';
 }
 function rmOutput(){
   const out=$('#gcRmOut',body);if(!out)return;
   const kr=$('#gcKg',body).value,rr=$('#gcReps',body).value;
   const one=oneRM(Number(kr),Number(rr));
   if(one==null||Number(kr)>1000){out.innerHTML='<div class="note">Escribe un peso mayor a cero y entre 1 y 30 repeticiones.</div>';return;}
   out.innerHTML='<div class="card tight" style="text-align:center"><div class="small muted">1RM estimado</div><div style="font-size:34px;font-weight:800">'+fmt(one)+' '+unit+'</div><div class="small muted">'+fmt(unit==='kg'?one*LB:one/LB)+' '+(unit==='kg'?'lb':'kg')+'</div>'+
   (Number(rr)>12?'<p class="small muted">Con más de 12 repeticiones la estimación es menos precisa.</p>':'')+'</div>'+
   '<div class="card tight"><table class="fm-table"><thead><tr><th>Porcentaje</th><th>Peso</th><th>Reps aprox.</th><th></th></tr></thead><tbody>'+
   [[90,3],[85,5],[80,8],[75,10],[70,12],[60,15]].map(([p,n])=>{const v=one*p/100;return '<tr><td>'+p+'%</td><td>'+fmt(v)+' '+unit+'</td><td>'+n+'</td><td><button class="btn sm" data-gcuse="'+v+'">Discos</button></td></tr>';}).join('')+
   '</tbody></table></div><p class="note">Es solo una estimación para orientar tus entrenamientos. No necesitas intentar levantar tu máximo real; entrena con buena técnica y supervisión.</p>';
   $$('[data-gcuse]',out).forEach(b=>b.onclick=()=>{target=Math.round(Number(b.dataset.gcuse)*100)/100;tab='weights';draw();});
 }
 function draw(){
   const c=conf(),names=exerciseNames();
   body.innerHTML='<div class="between" style="margin-bottom:12px;gap:8px"><div class="chips"><button class="chip '+(tab==='weights'?'on':'')+'" data-gctab="weights">Discos y calentamiento</button><button class="chip '+(tab==='rm'?'on':'')+'" data-gctab="rm">1RM estimado</button></div>'+
   '<select class="inp" id="gcUnit" aria-label="Unidad" style="width:80px"><option value="kg" '+(unit==='kg'?'selected':'')+'>kg</option><option value="lb" '+(unit==='lb'?'selected':'')+'>lb</option></select></div>'+
   (tab==='weights'?
   '<div class="grid2"><div><label class="f" for="gcTarget">Peso total ('+unit+')</label><input class="inp" id="gcTarget" type="number" inputmode="decimal" min="0" max="1500" step="any" value="'+fmt(target)+'"></div><div><label class="f" for="gcBar">Barra o mancuerna ('+unit+')</label><input class="inp" id="gcBar" type="number" inputmode="decimal" min="0" max="200" step="any" value="'+esc(c.bar)+'"></div></div>'+
   '<details class="card tight" id="gcInventory" style="margin-top:12px" '+(inventoryOpen?'open':'')+'><summary><b>Discos que tengo en casa o gimnasio</b></summary>'+
   '<label class="fm-check"><input type="checkbox" id="gcLimited" '+(c.limited?'checked':'')+'><span>Usar solo los discos que tengo</span></label><p class="small muted">Indica cuántos pares tienes de cada disco. Con la cantidad disponible, la calculadora busca la mejor combinación.</p>'+
   '<div class="grid3">'+Object.keys(c.stock).sort((a,b)=>b-a).map(p=>'<div><label class="f" for="gcPlate'+p.replace('.','_')+'">'+p+' '+unit+'</label><input class="inp" id="gcPlate'+p.replace('.','_')+'" data-gcplate="'+p+'" type="number" inputmode="numeric" min="0" max="50" step="1" value="'+c.stock[p]+'" '+(!c.limited?'disabled':'')+'></div>').join('')+'</div></details><div id="gcOut"></div>':
   (names.length?'<label class="f" for="gcExercise">Usar un ejercicio registrado</label><select class="inp" id="gcExercise"><option value="">Escribir manualmente</option>'+names.map(n=>'<option value="'+esc(n)+'" '+(n===selected?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select><div id="gcHistory" class="small muted" style="margin:8px 0"></div>':'')+
   '<div class="grid2"><div><label class="f" for="gcKg">Peso levantado ('+unit+')</label><input class="inp" id="gcKg" type="number" inputmode="decimal" min="0" max="1000" step="any" value="'+fmt(weight)+'"></div><div><label class="f" for="gcReps">Repeticiones</label><input class="inp" id="gcReps" type="number" inputmode="numeric" min="1" max="30" step="1" value="'+reps+'"></div></div><div id="gcRmOut" style="margin-top:12px"></div>');
   $$('[data-gctab]',body).forEach(b=>b.onclick=()=>{capture();tab=b.dataset.gctab;draw();});
   $('#gcUnit',body).onchange=e=>{
     capture();const next=e.target.value,k=next==='lb'?LB:1/LB;
     target=Math.max(0,target*k);weight=Math.max(0,weight*k);unit=next;cfg.unit=unit;save();draw();
   };
   if(tab==='weights'){
     $('#gcTarget',body).oninput=e=>{target=Number(e.target.value)||0;output();};
     $('#gcBar',body).oninput=e=>{if(e.target.value===''){$('#gcOut',body).innerHTML='<div class="note">Escribe el peso de la barra.</div>';return;}c.bar=Number(e.target.value);save();output();};
     const det=$('#gcInventory',body);det.ontoggle=()=>inventoryOpen=det.open;
     $('#gcLimited',body).onchange=e=>{c.limited=e.target.checked;save();$$('[data-gcplate]',body).forEach(x=>x.disabled=!c.limited);output();};
     $$('[data-gcplate]',body).forEach(x=>x.onchange=()=>{
       const n=Number(x.value);
       if(x.value===''||!Number.isInteger(n)||n<0||n>50){toast('Escribe entre 0 y 50 pares');x.value=c.stock[x.dataset.gcplate];return;}
       c.stock[x.dataset.gcplate]=n;save();output();
     });
     output();
   }else{
     const h=selected?history(selected):null;
     if(h&&$('#gcHistory',body))$('#gcHistory',body).innerHTML=h.best?'Mejor estimación registrada: '+fmt(unit==='kg'?h.best.estimate:h.best.estimate*LB)+' '+unit+' ('+esc(fmtShort(h.best.d))+'). Se muestran los datos de tu última serie registrada con hasta 12 repeticiones.':'';
     const ex=$('#gcExercise',body);
     if(ex)ex.onchange=()=>{
       selected=ex.value;
       if(selected){const l=history(selected).last;if(l){weight=unit==='kg'?l.kg:l.kg*LB;reps=l.reps;}}
       draw();
     };
     $('#gcKg',body).oninput=e=>{weight=Number(e.target.value)||0;rmOutput();};
     $('#gcReps',body).oninput=e=>{reps=Number(e.target.value)||0;rmOutput();};
     rmOutput();
   }
 }
 function capture(){
   if(tab==='weights'&&$('#gcTarget',body))target=Number($('#gcTarget',body).value)||0;
   if(tab==='rm'&&$('#gcKg',body)){weight=Number($('#gcKg',body).value)||0;reps=Number($('#gcReps',body).value)||0;}
 }
 draw();
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-gc-train]');if(!b||!TRAIN)return;
 const ex=TRAIN.ex[TRAIN.idx];if(!ex)return;
 const s=ex.sets.find(x=>!x.done)||ex.sets[0];
 open({kg:num(s&&s.kg)||40});
});
C.hubItems.push(['gymcalc','🧮','Calculadoras de gimnasio','1RM, tus discos disponibles y calentamiento']);
C.actions.gymcalc=()=>open();
window.FitIAGymCalc={open,load,oneRM,history};
})();
