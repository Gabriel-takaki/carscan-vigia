import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { Bluetooth, CircleStop, Radio, RotateCcw, Check, ChevronRight, Activity, Fuel, Zap } from 'lucide-react'
import { loadRuns, saveRun } from '../data/storage'
import type { Sample, Session, Vehicle } from '../types'
import type { Adapter } from './bluetooth'
import { environment, findReaders, hostState, recordRpm } from './rpm'
import './rpm.css'

const num = (value?:number) => value === undefined ? '—' : Math.round(value).toLocaleString('pt-BR')
const time = (s:Session) => new Date(s.startedAt).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})
function pos(n:number,r:number) {
  const angle = (140+260*n/8000)*Math.PI/180
  return [160+r*Math.cos(angle),143+r*Math.sin(angle)]
}
function Meter({samples,phase,stale}:{samples:Sample[];phase:string;stale:boolean}) {
  const last=samples.at(-1)
  const rpm=stale?undefined:last?.rpm
  const a=last?.acceleration
  const peak=samples.length ? Math.max(...samples.map(p=>p.rpm!)) : undefined
  const needle=Math.min(8000,rpm ?? 0)
  const elapsed=last?(Date.parse(last.timestamp)-Date.parse(samples[0].timestamp))/1000:0
  const ceiling=Math.max(1500,Math.ceil((peak || 0)/500)*500)
  const path=samples.map(p=>{
    const t=(Date.parse(p.timestamp)-Date.parse(samples[0].timestamp))/1000
    return (3+294*t/Math.max(1,elapsed))+','+(53-49*p.rpm!/ceiling)
  })
  return <div className="rpm-meter">
    <div className="rpm-head"><span><i className={phase==='Ao vivo'?'on':''}/>{stale?'Sem sinal recente':phase}</span>
      <span>{elapsed.toFixed(1).replace('.',',')} s</span></div>
    <svg className="rpm-dial" viewBox="0 0 320 213" role="img" aria-label={'Rotação em rpm: '+num(rpm)}>
      <path d={'M'+pos(0,126)+' A126 126 0 1 1 '+pos(8000,126)} fill="none" stroke="#315557" strokeWidth="8" strokeLinecap="round"/>
      {needle>0 && <path d={'M'+pos(0,126)+' A126 126 0 '+(needle>5538.46?1:0)+' 1 '+pos(needle,126)}
        fill="none" stroke="#50ebc0" strokeWidth="8" strokeLinecap="round"/>}
      {Array.from({length:41},(_,i)=><path key={i} d={'M'+pos(i*200,116)+'L'+pos(i*200,i%5?112:106)}
        stroke={i%5?'#7ba3a0':'#f1fffc'} strokeWidth={i%5?1:2}/>)}
      {Array.from({length:9},(_,i)=>{const [x,y]=pos(i*1000,91)
        return <text key={i} x={x} y={y+5} fontSize="14" fill="#c2deda">{i}</text>})}
      {rpm!==undefined && <circle cx={pos(needle,126)[0]} cy={pos(needle,126)[1]} r="6" fill="#fff" stroke="#05c99a" strokeWidth="2"/>}
      <text x="160" y="111" fill="#a8c9c7" fontSize="11">× 1.000</text>
      <text x="160" y="164" fill="white" fontWeight="800" fontSize="48">{num(rpm)}</text>
      <text x="160" y="188" fill="#67ebc6" fontSize="14" fontWeight="700">RPM</text>
    </svg>
    <div className="rpm-stats">
      <div><small>Pico · rpm</small><strong>{num(peak)}</strong></div>
      <div><small>Velocidade</small><strong>{num(last?.speed_kmh)} <em>km/h</em></strong></div>
      <div><small>Amostras</small><strong>{samples.length}</strong></div>
    </div>
    <svg className="rpm-line" viewBox="0 0 300 56" role="img" aria-label="Rotação ao longo do registro">
      {[5,29,53].map(y=><path key={y} d={'M0 '+y+'H300'} stroke="#365b5b" strokeDasharray="3 4"/>)}
      {path.length>0 && <polyline points={path.join(' ')} fill="none" stroke="#65f0c8" strokeWidth="2" strokeLinejoin="round"/>}
      {!path.length && <text x="150" y="23" fontSize="12" fill="#bed8d6">Aguardando a primeira leitura</text>}
    </svg>
    {a && <div className="rpm-head"><span>Movimento do iPhone</span><span>{Math.hypot(a.x,a.y,a.z).toFixed(2).replace('.',',')} m/s²</span></div>}
  </div>
}

const fuelSignals = [
  ['stft_pct','Curto prazo','STFT'],
  ['ltft_pct','Longo prazo','LTFT'],
  ['coolant_c','Líquido','Temperatura'],
] as const

const volt = (value?:number, signed=false) => value===undefined ? '—' :
  value.toLocaleString('pt-BR',{minimumFractionDigits:3,maximumFractionDigits:3,signDisplay:signed?'exceptZero':'auto'})+' V'

function Electrical({points,live,stale}:{points:Sample[];live:boolean;stale:boolean}) {
  const [refAt,setRefAt] = useState<string>()
  const first=points[0]
  const rows=points.filter(s=>s.voltageAt)
  const data=rows.flatMap(p=>p.battery_v===undefined?[]:[p.battery_v])
  const latest=rows.at(-1)
  const current=stale || (live && latest?.voltageAt && Date.now()-Date.parse(latest.voltageAt)>2400)
    ? undefined : latest?.battery_v
  const ref=rows.find(s=>s.voltageAt===refAt) ?? rows.find(s=>s.battery_v!==undefined)
  const delta=current!==undefined && ref?.battery_v!==undefined ? current-ref.battery_v : undefined
  const min=data.length?Math.min(...data):undefined
  const max=data.length?Math.max(...data):undefined
  const elapsed=(p:Sample)=>Date.parse(p.voltageAt!)-Date.parse(first.timestamp)
  const x=(p:Sample)=>4+292*elapsed(p)/Math.max(1000,elapsed(latest!))
  const y=(v:number)=>30-48*(v-(min!+max!)/2)/Math.max(.1,max!-min!)
  const graph=rows.map((p,i)=>p.battery_v===undefined?'':((rows[i-1]?.battery_v===undefined?'M':'L')+x(p)+' '+y(p.battery_v))).join(' ')
  const bcm=first?.bcm
  return <section className="card rpm-fuel electric">
    <div className="row"><h2><Zap size={18}/> Elétrica</h2><small>Tensão da central · {first?.rpmSource??'0142'}</small></div>
    <div className="row"><strong className="electric-v">{current!==undefined?volt(current):!first?'— V':!rows.length?'Sem medição':'Indisponível'}</strong>
      <small>{live?'Ao vivo':data.length ? data.length+' medições':'OBD2'}</small></div>
    {data.length>0 && <svg className="rpm-line" viewBox="0 0 300 60" role="img" aria-label="Tensão da central ao longo do tempo">
      {[6,30,54].map(h=><path key={h} d={'M4 '+h+'H296'} stroke="#c8dfdd" strokeDasharray="3 4"/>)}
      {ref && <path d={'M'+x(ref)+' 4v52'} stroke="#b37a17" strokeWidth="2"/>}
      <path d={graph} stroke="#007668" fill="none" strokeWidth="2"/>
      {rows.map((p,i)=>p.battery_v!==undefined && <circle key={i} cx={x(p)} cy={y(p.battery_v)} r="1.7" fill="#007668"/>)}
    </svg>}
    <div className="rpm-values">{[['Mínima',volt(min)],['Máxima',volt(max)],['Variação',volt(delta,true)]].map(([label,v])=>
      <div key={label}><small>{label}</small><strong>{v}</strong></div>)}</div>
    {ref && <p>Variação desde {(elapsed(ref)/1000).toFixed(1).replace('.',',')} s · {volt(ref.battery_v)}. A tensão não identifica uma lâmpada queimada.</p>}
    {live && <button className="electric-mark" disabled={current===undefined} onClick={()=>setRefAt(latest?.voltageAt)}>Marcar referência antes de ligar uma carga</button>}
    {bcm && <div className="electric-bcm"><strong>BCM · {bcm.state==='read'?'Respondeu':bcm.state==='refused'?'Resposta negativa':'Indisponível'}</strong>
      <p>{bcm.message} Consulta no início da leitura. Não identifica a peça.</p></div>}
    {!live && rows.length>0 && <details><summary>Ver medições elétricas</summary><table>
      <thead><tr><th>Tempo</th><th>Tensão</th><th>Referência</th></tr></thead>
      <tbody>{rows.map((p,i)=><tr key={i}><td>{(elapsed(p)/1000).toFixed(2).replace('.',',')} s</td><td>{volt(p.battery_v)}</td>
        <td><button disabled={p.battery_v===undefined} aria-pressed={p===ref} onClick={()=>setRefAt(p.voltageAt)}>{p===ref?'Marcada':'Usar'}</button></td></tr>)}</tbody>
    </table></details>}
  </section>
}

function Mixture({points, live, stale}: {points: Sample[]; live: boolean; stale: boolean}) {
  const measured = points.filter(p=>p.fuelRead)
  const first = points[0]
  return <section className="card rpm-fuel mixture">
    <div className="row"><h2><Fuel size={18}/> Combustível</h2>
      <small>{!points.length?'OBD2':live?'Última resposta':'Registro'}{first?.rpmSource && ' · CAN '+first.rpmSource}</small>
    </div>
    <div className="rpm-values">{fuelSignals.map(([key,label,code])=>{
      const point = measured.filter(p=>p.fuelRead?.key===key).at(-1)
      const age = point?.fuelRead ? Date.now()-Date.parse(point.fuelRead.timestamp) : Infinity
      const v = live && (stale || age>6000) ? undefined : point?.[key]
      const value = v === undefined ? (!points.length ? '—' : !point && live ? 'Aguardando' : 'Indisponível')
        : key==='coolant_c' ? v+' °C' : v.toLocaleString('pt-BR',{maximumFractionDigits:2,signDisplay:'exceptZero'})+'%'
      return <div key={key}><small>{code}</small><strong className={v===undefined?'rpm-na':''}>{value}</strong>
        <small>{label}</small></div>
    })}</div>
    <p>STFT e LTFT mostram correções da mistura. O OBD2 não determina a qualidade do combustível nem confirma adulteração.</p>
    {!live && first && measured.length>0 && <details><summary>Ver medições da mistura</summary>
      <table><thead><tr><th>Tempo</th><th>PID</th><th>Resposta</th></tr></thead>
      <tbody>{measured.map((p,i)=>{
        const {key,timestamp}=p.fuelRead!
        const sec=(Date.parse(timestamp)-Date.parse(first.timestamp))/1000
        return <tr key={i}><td>{sec.toFixed(2).replace('.',',')} s</td>
          <td>{key==='coolant_c'?'Líquido':key==='ltft_pct'?'LTFT':'STFT'}</td>
          <td>{p[key]===undefined?'Indisponível':p[key].toLocaleString('pt-BR',{maximumFractionDigits:5})+(key==='coolant_c'?' °C':'%')}</td>
        </tr>
      })}</tbody></table>
    </details>}
  </section>
}

type Props={ vehicle:Vehicle;onBack:()=>void;ref:Ref<{back:()=>void}> }
export function RpmPanel({vehicle,onBack,ref}:Props) {
  const [mac,setMac]=useState(false)
  const [parked,setParked]=useState(false)
  const [sensor,setSensor]=useState(false)
  const [bcm,setBcm]=useState(false)
  const canProbe=/\bpolo\b/i.test(vehicle.model) && vehicle.year===2026 && /volkswagen|\bvw\b/i.test(vehicle.make)
  const [readers,setReaders]=useState<Adapter[]>([])
  const [phase,setPhase]=useState('Pronto')
  const [points,setPoints]=useState<Sample[]>([])
  const [runs,setRuns]=useState<Session[]>([])
  const [error,setError]=useState('')
  const [stale,setStale]=useState(false)
  const [unsaved,setUnsaved]=useState<Session>()
  const task=useRef<AbortController|null>(null)
  const [busy,setBusy]=useState(false)
  const [saving,setSaving]=useState(false)
  const live=phase==='Ao vivo'
  useImperativeHandle(ref,()=>({back(){
    if(task.current) task.current.abort()
    else if(!saving && (!unsaved || confirm('Sair sem salvar este registro?'))) onBack()
  }}))
  useEffect(()=>{
    let active=true
    loadRuns(vehicle.id).then(list=>{if(active)setRuns(list)}).catch(()=>setError('Não foi possível abrir o histórico.'))
    environment.then(async env=>{
      if(!active)return
      setMac(env.simulator)
      if(!env.simulator)return
      try {
        const state=await hostState()
        if(!active)return
        setReaders(state.readers)
      }catch(e){setError((e as Error).message)}
    })
    function visibility(){if(document.hidden)task.current?.abort()}
    document.addEventListener('visibilitychange',visibility)
    return ()=>{active=false;task.current?.abort();document.removeEventListener('visibilitychange',visibility)}
  },[])
  useEffect(()=>{
    if(!live)return
    const timeout=setTimeout(()=>setStale(true),2400)
    return ()=>clearTimeout(timeout)
  },[live,points])
  async function persist(session:Session){
    setSaving(true)
    try{
      await saveRun(session)
      setRuns(list=>[session,...list.filter(s=>s.id!==session.id)])
      setUnsaved(undefined)
      setError(session.notes??'')
      setPhase(session.status==='interrupted'?'Parcial salvo':'Registro salvo')
    }catch{setUnsaved(session);setPhase('Não salvo');setError('Erro ao salvar no aparelho. Tente novamente.')}
    finally{setSaving(false)}
  }
  async function begin(reader?:Adapter){
    if(task.current||saving||unsaved||!parked||document.hidden)return
    const controller=new AbortController()
    const {signal}=controller
    task.current=controller
    setBusy(true);setError('');setStale(false);setPoints([])
    try{
      if(!reader){
        setPhase('Buscando');setReaders([])
        const found=await findReaders(mac,signal)
        if(!signal.aborted){
          setReaders(found)
          if(!found.length)setError('Nenhum leitor encontrado. Confira a alimentação e feche outras conexões.')
        }
        setPhase('Pronto')
      }else{
        setPhase('Conectando')
        const session=await recordRpm(reader,mac,{signal,vehicleId:vehicle.id,onConnection:()=>{},
          progress:({sample})=>{
            if(!sample)return
            setPhase('Ao vivo');setStale(false);setPoints(prev=>[...prev,sample])
          }},sensor,canProbe && bcm)
        setStale(false)
        await persist(session)
      }
    }catch(e){setPhase('Pronto');if(!signal.aborted)setError((e as Error).message)}
    finally{task.current=null;setBusy(false);if(reader)setParked(false)}
  }
  return <div className="rpm-panel">
    <div className="row"><h1>Conta-giros</h1><span className="rpm-source"><Bluetooth size={15}/>{mac?'BLE do Mac':'OBD2 BLE'}</span></div>
    <Meter samples={points} phase={phase} stale={stale}/>
    <Electrical key={points[0]?.timestamp??'none'} points={points} live={live} stale={stale}/>
    <Mixture points={points} live={live} stale={stale}/>
    {error && <p className="form-error" role="alert">{error}</p>}
    {saving?<p role="status">Salvando…</p>:busy?<button className="btn primary" onClick={()=>task.current?.abort()}><CircleStop/>{points.length?'Parar e salvar':'Cancelar'}</button>
    :unsaved?<button className="btn primary" onClick={()=>void persist(unsaved)}>Tentar salvar novamente</button>:<>
      <label className="rpm-check"><input type="checkbox" checked={parked} onChange={e=>setParked(e.target.checked)}/>Veículo estacionado ao ar livre, com freio de estacionamento acionado.</label>
      {canProbe && <label className="rpm-check"><input type="checkbox" checked={bcm} onChange={e=>setBcm(e.target.checked)}/>Consultar BCM do Polo ao iniciar · contar falhas sem apagar</label>}
      {!mac && <label className="rpm-check"><input type="checkbox" checked={sensor} onChange={e=>setSensor(e.target.checked)}/>Registrar acelerômetro do iPhone</label>}
      {readers.map(d=><button key={d.id} className="btn primary" disabled={!parked} onClick={()=>void begin(d)}>
        <Radio size={19}/>Iniciar · {d.name} {readers.length>1 && d.id.slice(-5)}</button>)}
      <button className={'btn '+(readers.length?'secondary':'primary')} disabled={!parked} onClick={()=>void begin()}><RotateCcw size={17}/>{readers.length?'Buscar novamente':'Buscar leitor BLE'}</button>
    </>}
    <p className="muted">Até 90 s por registro. A leitura para ao detectar movimento do carro. {mac?'O acelerômetro exige o iPhone físico.':'O acelerômetro mede o movimento do aparelho. Fixe o iPhone antes de iniciar.'}</p>
    {/\bpolo\b/i.test(vehicle.model) && vehicle.year === 2026 && <p className="muted">No Polo 2026, a Volkswagen orienta que a concessionária faça a leitura da tomada OBD2.</p>}
    {runs.length>0 && !busy && !unsaved && <section className="card"><h2>Registros de rotação</h2>
      {runs.map(s=><button key={s.id} className="rpm-item" onClick={()=>{setPoints(s.samples);setPhase('Histórico');setError(s.notes??'');window.scrollTo(0,0)}}>
        <Activity size={18}/><span>{time(s)}<small>{s.samples.length} amostras · Pico {num(Math.max(...s.samples.map(p=>p.rpm!)))} rpm</small></span>
        {s.status==='complete'?<Check size={16}/>:<span>Parcial</span>}<ChevronRight size={16}/></button>)}
    </section>}
  </div>
}
