/* CarScan UI - deliberately small and deterministic. No external dependencies. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const state = {mode:'offline',vehicle:null,sessions:[],selected:null,report:null};
const fmt = (n,d=1) => typeof n==='number' && Number.isFinite(n) ? n.toLocaleString('pt-BR',{maximumFractionDigits:d,minimumFractionDigits:d}) : '—';
const safeText = (el,value) => {el.textContent=String(value??'');};
let toastTimer;
function toast(message){safeText($('toast'),message);$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3300)}
async function api(path, options={}) {
  const controller=new AbortController(); const id=setTimeout(()=>controller.abort(),6500);
  try {
    const response=await fetch(path,{...options,signal:controller.signal,headers:{'Content-Type':'application/json',...(options.headers||{})}});
    if(!response.ok) throw Error(`${response.status}: ${await response.text()}`);
    return response.json();
  } finally {clearTimeout(id)}
}
function demoSeries(scenario){
  return Array.from({length:40},(_,i)=>{
    const t=i/39; const noise=Math.sin(i*.72)*.4;
    const ltft=scenario==='normal'?3.3+noise:3.5+t*(scenario==='degradacao'?13:18)+noise;
    const day={normal:1,degradacao:8,falha:15}[scenario];
    return {timestamp:new Date(Date.UTC(2026,9,day,12,0,i*15)).toISOString(),rpm:Math.round(770+Math.sin(i*.92)*18),coolant_c:89+t*3,stft_pct:scenario==='normal'?1.8+Math.cos(i*.55):2.7+t*5,battery_v:14+Math.sin(i*.37)*.08,ltft_pct:ltft,speed_kmh:0}
  });
}
function fallbackReport(scenario){
  const samples=demoSeries(scenario);
  const alert=scenario==='normal'?[]:[{rule_id:'LTFT-TREND',title:'Correção de combustível em elevação',severity:'attention',details:{early_pct:samples[0].ltft_pct,late_pct:samples.at(-1).ltft_pct,guidance:'Avaliar alimentação e admissão com uma oficina. Repetir coleta em condições equivalentes.',limitation:'Regra didática sem validação específica.'}}];
  if(scenario==='falha') alert.push({rule_id:'DTC-P0171',title:'P0171 · Mistura pobre registrada',severity:'attention',details:{code:'P0171',guidance:'Consultar histórico, condições e freeze frame antes de substituir peças.',limitation:'DTC não identifica peça com defeito.'}});
  return {session:{name:{normal:'Referência',degradacao:'Tendência',falha:'Falha simulada'}[scenario],source:'synthetic',regime:'warm_idle'},vehicle:{make:'Volkswagen',model:'Polo',year:2026,label:'Polo · laboratório'},samples,dtcs:scenario==='falha'?[{code:'P0171',state:'stored'}]:[],analysis:{status:scenario==='normal'?'normal':'attention',findings:alert,quality:{total_samples:40,comparable_samples:40,provenance:'synthetic'},limitations:['Dados e limiares ilustrativos.']}};
}
function showSessions(items){const select=$('sessionSelect');select.replaceChildren();items.forEach(s=>{const option=document.createElement('option');option.value=s.id;option.textContent=s.name;select.append(option)});if(state.selected)select.value=state.selected}
function showFallback(scenario='normal'){
  state.mode='offline';state.vehicle={make:'Volkswagen',model:'Polo',year:2026};
  state.sessions=[{id:'normal',name:'Referência · demo'},{id:'degradacao',name:'Tendência · demo'},{id:'falha',name:'Falha simulada · demo'}];
  state.selected=scenario;showSessions(state.sessions);
  render(fallbackReport(scenario));
  safeText($('dataNote'),'Modo demonstração local. Leituras sintéticas, sem coleta real ou conexão com hardware.');
}
async function loadServerSession(sessionId){
  state.selected=sessionId;const [report]=await Promise.all([api(`/v1/sessions/${encodeURIComponent(sessionId)}/report`)]);
  state.report=report;render(report);safeText($('dataNote'),report.session.source==='synthetic'?'Sessão sintética gerada para avaliação do software. Não corresponde a dados medidos em um carro.':'Sessão registrada no backend. Dados ainda não validados por uma oficina.');
}
async function seed(){
  const button=$('seedButton');button.disabled=true;button.textContent='Carregando...';
  if(location.hostname.endsWith('github.io')){showFallback('degradacao');toast('Cenário fictício de tendência aberto.');button.disabled=false;button.innerHTML='Carregar demonstração <span>＋</span>';return}
  try {
    const r=await api('/v1/demo/seed',{method:'POST'});state.mode='remote';state.vehicle=r.vehicle;
    state.sessions=r.sessions.map(s=>({id:s.id,name:s.name}));state.selected=state.sessions[0].id;
    showSessions(state.sessions);await loadServerSession(state.selected);toast('Três sessões sintéticas gravadas no backend.');
  } catch(e){showFallback('degradacao');toast('Backend indisponível. Demonstração local aberta.');}
  finally {button.disabled=false;button.innerHTML='Carregar demonstração <span>＋</span>'}
}
async function chooseSession(id){if(state.mode==='remote'){try{await loadServerSession(id)}catch(e){toast(`Não foi possível ler a sessão: ${e.message}`)}}else showFallback(id)}
function makeChart(samples){
  const points=samples.filter(s=>typeof s.ltft_pct==='number'&&Number.isFinite(s.ltft_pct));
  const box=$('chart');box.replaceChildren();
  if(points.length<2){safeText(box,'Dados insuficientes para exibir uma série temporal.');return}
  const W=660,H=235,left=25,right=10,top=12,bottom=18;
  const values=points.map(s=>s.ltft_pct);const mn=Math.min(0,Math.floor(Math.min(...values)/5)*5);const mx=Math.max(10,Math.ceil(Math.max(...values)/5)*5);const rng=mx-mn||1;
  const px=i=>left+i/(points.length-1)*(W-left-right);const py=v=>top+(mx-v)/rng*(H-top-bottom);
  const ns='http://www.w3.org/2000/svg';const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('preserveAspectRatio','none');
  function svgEl(tag,attrs){const node=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>node.setAttribute(k,String(v)));svg.append(node);return node}
  for(let i=0;i<5;i++){const y=top+(H-top-bottom)*i/4;svgEl('line',{x1:left,y1:y,x2:W-right,y2:y,stroke:'#eef1ef','stroke-width':1});const t=svgEl('text',{x:0,y:y+3,fill:'#a3afb1','font-size':10});t.textContent=fmt(mx-rng*i/4,0)}
  const coords=values.map((v,i)=>`${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(' ');
  const area=`M ${px(0)} ${H-bottom} L ${values.map((v,i)=>`${px(i)} ${py(v)}`).join(' L ')} L ${px(values.length-1)} ${H-bottom} Z`;
  svgEl('path',{d:area,fill:'#e7f1ee'});
  svgEl('polyline',{points:coords,fill:'none',stroke:'#347c78','stroke-width':2.25,'stroke-linecap':'round','stroke-linejoin':'round'});
  const n=values.length-1;svgEl('circle',{cx:px(n),cy:py(values[n]),r:4,fill:'#fff',stroke:'#347c78','stroke-width':2});box.append(svg);
  safeText($('lastPoint'),`Última leitura: ${fmt(values.at(-1))}%`);
}
function makeFindings(items){
  const target=$('findings');target.replaceChildren();
  safeText($('ruleCount'),`${items.length} ${items.length===1?'achado':'achados'}`);
  if(!items.length){const div=document.createElement('div');div.className='empty';const badge=document.createElement('span');badge.className='empty-symbol';badge.textContent='✓';const title=document.createElement('strong');title.textContent='Nenhuma anomalia nas regras';const p=document.createElement('p');p.textContent='Nenhuma regra demonstrativa foi acionada nesta sessão. Isso não confirma ausência de defeitos.';div.append(badge,title,p);target.append(div);return}
  for(const x of items.slice(0,4)){
    const row=document.createElement('div');row.className='issue';const kind=document.createElement('div');kind.className='issue-kind';kind.textContent=x.rule_id?.startsWith('DTC')?'Código registrado':'Tendência monitorada';
    const title=document.createElement('h3');title.textContent=x.title;const p=document.createElement('p');p.textContent=x.details?.guidance||'Recomenda-se avaliação técnica.';row.append(kind,title,p);
    if(x.details?.late_pct!=null){const info=document.createElement('code');info.textContent=`LTFT final: ${fmt(x.details.late_pct)}%`;row.append(info)}target.append(row)
  }
}
function makeRows(samples){const body=$('recentRows');body.replaceChildren();for(const s of samples.slice(-4).reverse()){
  const tr=document.createElement('tr');const date=new Date(s.timestamp);
  for(const text of [Number.isNaN(date.getTime())?'—':date.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'UTC'}),fmt(s.rpm,0),`${fmt(s.coolant_c)} °C`,`${fmt(s.stft_pct)}%`,`${fmt(s.ltft_pct)}%`,`${fmt(s.battery_v,2)} V`]){const td=document.createElement('td');td.textContent=text;tr.append(td)}body.append(tr)
}}
function makeJourney(session){
  const panel=document.querySelector('.journey');panel.hidden=session.source!=='synthetic';
  if(panel.hidden)return;
  const list=$('journeyList');list.replaceChildren();
  const scenarios=['normal','degradacao','falha'];
  scenarios.forEach((scenario,i)=>{
    const names={normal:'Referência',degradacao:'Tendência',falha:'Falha simulada'};
    const entry=state.sessions.find(s=>s.name.startsWith(names[scenario]));if(!entry)return;
    const sample=demoSeries(scenario).at(-1);
    const button=document.createElement('button');button.type='button';button.className='journey-item';button.setAttribute('aria-pressed',String(entry.id===state.selected));
    const date=document.createElement('span');date.className='journey-date';date.textContent=new Date(sample.timestamp).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',timeZone:'UTC'});
    const title=document.createElement('strong');title.textContent=names[scenario];
    const value=document.createElement('span');value.className='journey-value';value.textContent=`LTFT ${fmt(sample.ltft_pct)}%`;
    const caption=document.createElement('small');caption.textContent=i===0?'Base para comparação':i===1?'Mudança a acompanhar':'Código P0171 ilustrativo';
    button.append(date,title,value,caption);button.addEventListener('click',()=>{ $('sessionSelect').value=entry.id;chooseSession(entry.id) });list.append(button);
  });
}
function makeSignals(samples,session){
  const target=$('signalValues');target.replaceChildren();const s=samples.at(-1);
  const values=s?[['RPM',fmt(s.rpm,0)],['Temperatura',`${fmt(s.coolant_c)} °C`],['STFT',`${fmt(s.stft_pct)}%`],['Tensão',`${fmt(s.battery_v,2)} V`]]:[];
  for(const [label,value] of values){const box=document.createElement('div');box.className='signal-value';const name=document.createElement('span');name.textContent=label;const number=document.createElement('strong');number.textContent=value;box.append(name,number);target.append(box)}
  document.querySelector('.signals-panel .submark').textContent=session.source==='synthetic'?'OBD2 · sintético':'OBD2 · sessão';
  document.querySelector('.sources-panel .source-row strong').textContent=session.source==='synthetic'?'Dados simulados nesta demo':'Dados da sessão';
}
function render(report){
  state.report=report;const {session,vehicle,samples,analysis}=report;
  safeText($('vehicleName'),`${vehicle.make} ${vehicle.model} · ${vehicle.year}`);
  const statuses={normal:'Sem alerta',attention:'Atenção',priority:'Prioritário',unknown:'Sem dados'};
  safeText($('statusText'),statuses[analysis.status]||analysis.status);
  safeText($('statusFoot'),analysis.status==='normal'?'Nas regras avaliadas':analysis.status==='unknown'?'Dados insuficientes':'Requer inspeção técnica');
  safeText($('sampleCount'),samples.length);safeText($('issueCount'),analysis.findings.length);
  safeText($('originText'),session.source==='synthetic'?'Simulada':session.source==='elm'?'OBD2':'Importada');
  safeText($('originFoot'),session.source==='synthetic'?'Sem conexão física':'Aguardando validação');
  makeChart(samples);makeFindings(analysis.findings);makeRows(samples);makeJourney(session);makeSignals(samples,session);
  safeText($('nextAction'),analysis.findings.length?analysis.findings[0].details.guidance:'Registre uma sessão de referência e repita a medição em condições equivalentes para observar mudanças.');
}
function download(name,content){const blob=new Blob([JSON.stringify(content,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
async function saveInspection(ev){ev.preventDefault();const desc=$('inspectionText').value.trim();if(desc.length<3){toast('Preencha uma observação válida.');return}
  if(state.mode==='remote'){
    try{await api('/v1/interventions',{method:'POST',body:JSON.stringify({vehicle_id:state.vehicle.id,session_id:state.selected,description:desc})});toast('Inspeção registrada no backend.')}
    catch(e){toast(`Erro ao registrar: ${e.message}`);return}
  } else {toast('Demonstração local: registro não foi enviado ao servidor.')}
  $('modal').hidden=true;$('inspectionText').value='';
}
$('seedButton').addEventListener('click',seed);$('sessionSelect').addEventListener('change',e=>chooseSession(e.target.value));
$('exportButton').addEventListener('click',()=>state.report?download(`carscan-${state.selected}.json`,state.report):toast('Nenhum dado para exportar.'));
$('registerButton').addEventListener('click',()=>{$('modal').hidden=false;$('inspectionText').focus()});
$('cancelButton').addEventListener('click',()=>{$('modal').hidden=true});
$('modal').addEventListener('click',e=>{if(e.target===$('modal'))$('modal').hidden=true});
$('inspectionForm').addEventListener('submit',saveInspection);
(async()=>{
  if(location.hostname.endsWith('github.io')){showFallback();return}
  try {
    const vehicles=await api('/v1/vehicles');
    if(!vehicles.length){showFallback();return}
    const latest=vehicles[0];const sessions=await api(`/v1/vehicles/${latest.id}/sessions`);
    if(!sessions.length){showFallback();return}
    state.mode='remote';state.vehicle=latest;state.sessions=sessions.map(s=>({id:s.id,name:s.name}));state.selected=state.sessions[0].id;showSessions(state.sessions);await loadServerSession(state.selected);
  }catch(e){showFallback()}
})();
})();
