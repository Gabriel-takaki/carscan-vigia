import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Bluetooth, Check, ChevronRight, CircleStop, Clock3, LocateFixed, Navigation, Play, Radio, Smartphone } from 'lucide-react'
import type { Vehicle } from '../types'
import { scanAdapters, type Adapter } from '../diagnostics/bluetooth'
import { clock, fmt, keys, metrics, type Key, type Series, type Trip } from './analysis'
import { available, native, readTrip, type TripState } from './native'
import Report, { freshFor, stamp, Trend } from './Report'
import './trip.css'

const toyota = { id:'travel:toyota-corolla-cross:conventional', label:'Toyota Corolla Cross · Convencional' }

function Tile({ k, state }: { k:Key; state:TripState }) {
  const points = state.recent[k] ?? []
  const latest = points[points.length-1]
  const live = latest && state.elapsed - latest[0] <= freshFor(k) &&
    (['gps','altitude','motion'].includes(k) || !state.message.includes('sem sinal'))
  const [label, unit, decimals] = metrics[k]
  return <div className={'trip-tile'+(live?'':' stale')}>
    <span>{label}</span>
    <div><strong>{live ? fmt(latest[1],decimals) : '—'}</strong> {unit}</div>
    {live ? <Trend points={points.map(([ms,v])=>[ms,v,0])} gap={freshFor(k)}/>
      : <small>{latest ? 'Sem sinal recente' : 'Sem leitura'}</small>}
  </div>
}

function Live({state,finish,saving}:{state:TripState;finish:()=>void;saving:boolean}) {
  const trip = state.trip
  const lead = state.obd ? 'speed' : 'gps'
  const tiles = keys.filter(k=>k!==lead && (k==='motion' || (k==='gps' || k==='altitude' ? state.gps : state.obd)))
  return <div className="trip-stack">
    <div className="trip-running">
      <div className="row"><span className="trip-kicker"><i/>{trip ? 'Gravando' : 'Preparando'}</span>
        <b>{clock(state.elapsed)}</b></div>
      <h2>{state.label}</h2>
      <p>{state.message}</p>
      {trip && <Tile k={lead} state={state}/>}
      {trip && <div className="row trip-count"><span>{fmt(trip.count)} valores</span><span>{fmt(trip.background)} em segundo plano</span></div>}
    </div>
    <button className="btn secondary" disabled={saving} onClick={finish}><CircleStop size={19}/>{trip?'Encerrar e analisar':'Cancelar'}</button>
    {trip && <div className="trip-grid">
      {tiles.map(k=><Tile k={k} key={k} state={state}/>)}
    </div>}
    <p className="trip-note">Use o celular apenas com o carro estacionado. A aceleração medida é a do iPhone. Mantenha o aparelho fixo e deixe o VIGIA aberto em segundo plano.</p>
  </div>
}

export default forwardRef<{back:()=>void},{vehicles:Vehicle[];onBack:()=>void}>(function TripPanel({vehicles,onBack},ref) {
  const cars = [toyota,...vehicles.map(v=>({id:v.id,label:v.make+' '+v.model+' · '+v.year}))]
  const [selected,select] = useState(toyota.id)
  const [obd,setObd] = useState(true)
  const [gps,setGps] = useState(true)
  const [parked,setParked] = useState(false)
  const [readers,setReaders] = useState<Adapter[]>([])
  const [reader,pick] = useState('')
  const [state,update] = useState<TripState>()
  const [history,setHistory] = useState<Trip[]>([])
  const [report,show] = useState<{trip:Trip;series:Series}>()
  const [error,fail] = useState('')
  const [working,setWorking] = useState(available?'Abrindo viagens…':'')
  const controller = useRef<AbortController | undefined>(undefined)
  const lock = useRef(false)
  const busy = !!state?.busy
  const enabled = available && state && !state.simulator
  const trips = history.filter(t=>t.vehicle===selected)
  const refresh = async () => setHistory((await native.history()).trips)
  function close() { show(undefined); window.scrollTo(0,0) }

  useImperativeHandle(ref,()=>({back(){
    if (busy || lock.current) return
    if (report) close()
    else onBack()
  }}))
  useEffect(()=>{
    if (available) {
      native.state().then(s=>{
        update(s)
        if(s.busy) select(s.vehicle)
        else return refresh()
      }).catch(e=>fail(e.message)).finally(()=>setWorking(''))
    }
    return ()=>controller.current?.abort()
  },[])
  useEffect(()=>{
    if (!busy) return
    let stopped=false, waiting=false
    async function poll(){
      if (waiting || document.hidden || lock.current) return
      waiting=true
      try {
        const current = await native.state()
        if (stopped || lock.current) return
        update(current)
        fail(current.busy ? '' : current.message)
        if (!current.busy) { setParked(false); await refresh() }
      } catch { fail('Não foi possível atualizar o painel. Confira a conexão ao estacionar.') }
      finally { waiting=false }
    }
    document.addEventListener('visibilitychange',poll)
    const timer = setInterval(poll,750)
    return ()=>{ stopped=true; clearInterval(timer); document.removeEventListener('visibilitychange',poll) }
  },[busy])

  async function run(status:string, fn:()=>Promise<void>){
    if(lock.current) return
    lock.current=true
    fail('')
    setWorking(status)
    try { await fn() }
    catch(e) { fail(e instanceof Error ? e.message : 'Não foi possível concluir. Tente novamente.') }
    finally { setWorking(''); lock.current=false }
  }
  function scan(){
    void run('Buscando leitores…',async()=>{
      controller.current = new AbortController()
      setReaders([]); pick('')
      const list = await scanAdapters(controller.current.signal)
      setReaders(list)
      if (!list.length) fail('Leitor não encontrado. Confira o encaixe, a ignição e o Bluetooth. Feche outros apps OBD2 e repita a busca.')
    })
  }
  function start(){
    if (!parked || (obd && !reader)) return
    void run('Abrindo conexão…', async()=>{
      const car = cars.find(c=>c.id===selected)!
      const current = await native.begin({vehicle:car.id,label:car.label,parked,adapter:obd?reader:undefined,gps:!obd||gps})
      update(current)
      if (!current.busy) fail(current.message)
      window.scrollTo(0,0)
    })
  }
  async function open(trip:Trip){
    show({trip,series:await readTrip(trip.id)})
    window.scrollTo(0,0)
  }
  function finish(){
    if (state?.trip && !window.confirm('Já estacionou e quer encerrar a gravação para analisar a viagem?')) return
    void run('Analisando leituras…',async()=>{
      const result = await native.finish()
      update(result)
      setParked(false)
      await refresh()
      if(result.message) fail(result.message)
      if(result.trip?.count) await open(result.trip)
    })
  }
  if(report) return <Report {...report} close={close}/>
  if(state?.busy) return <><Live state={state} saving={!!working} finish={finish}/>{error && <p role="alert">{error}</p>}</>
  return <div className="trip-stack">
    <section className="trip-card trip-car">
      <div className="row"><span className="trip-kicker"><Navigation size={15}/> Veículo da viagem</span><span className="trip-tag">Local</span></div>
      <select aria-label="Veículo da viagem" disabled={!!working} value={selected} onChange={e=>{select(e.target.value);setParked(false);pick('');setReaders([])}}>
        {cars.map(c=><option value={c.id} key={c.id}>{c.id === toyota.id ? 'Toyota Corolla Cross' : c.label}</option>)}
      </select>
      <p className="trip-note">{selected === toyota.id ? 'Versão convencional · ' : ''}Histórico separado por veículo.</p>
    </section>
    <section className="trip-card">
      <h2>Como quer gravar?</h2>
      <div className="trip-mode">{[true,false].map(v=><button key={String(v)} disabled={!!working} aria-pressed={obd===v}
        onClick={()=>{setObd(v);fail('')}}>{v?<><Bluetooth size={18}/> OBD2</>:<><Smartphone size={17}/> Só iPhone</>}</button>)}</div>
      {obd ? <>
        <p>Velocidade, rotação, carga, temperatura e outros sinais que a central informar.</p>
        <button className="btn secondary" disabled={!enabled || !!working} onClick={scan}><Radio size={18}/>{working.startsWith('Buscando')?working:readers.length?'Buscar novamente':'Buscar leitor OBD2'}</button>
        {readers.map(r=><button className="trip-reader row" key={r.id} disabled={!!working} aria-pressed={reader===r.id} onClick={()=>pick(r.id)}>
          <Bluetooth size={17}/><span>{r.name} · {r.id.slice(-4)}</span>{reader===r.id?<Check size={18}/>:<ChevronRight size={18}/>}
        </button>)}
        <label className="trip-check"><input type="checkbox" checked={gps} disabled={!!working} onChange={e=>setGps(e.target.checked)}/>Incluir velocidade e altitude do GPS</label>
      </> : <p>Velocidade e altitude por GPS, mais o movimento do aparelho. Sem leituras do motor.</p>}
      <p className="trip-note"><LocateFixed size={15}/> {gps || !obd ? 'Permita a localização durante o uso para medir com a tela bloqueada. As coordenadas ficam fora do registro.' : 'Só Bluetooth e movimento. O iOS pode interromper a leitura em segundo plano.'}</p>
    </section>
    <label className="trip-check"><input type="checkbox" checked={parked} disabled={!enabled || !!working} onChange={e=>setParked(e.target.checked)}/>
      Estou estacionado. Fixei o iPhone e vou usar a tela apenas com o carro parado.</label>
    {(!available || state?.simulator) && <p className="trip-note">A gravação exige o VIGIA instalado em um iPhone físico.</p>}
    {error && <p role="alert" className="form-error">{error}</p>}
    <button className="btn primary" disabled={!enabled || !!working || !parked || (obd && !reader)} onClick={start}><Play size={17}/>{working || 'Iniciar viagem'}</button>
    <section className="trip-card">
      <h2><Clock3 size={19}/> Histórico de viagens</h2>
      {!trips.length && <p className="trip-note">Nenhuma viagem registrada para este veículo.</p>}
      {trips.map(t=><button key={t.id} disabled={!!working} className="trip-item row" onClick={()=>run('Analisando…',()=>open(t))}>
        <span><strong>{stamp(t.start)} · {clock(t.duration)}</strong>
          <small>{t.obd?'OBD2':'iPhone'} · {fmt(t.count)} valores{t.status==='interrupted'?' · Interrompida':''}</small></span><ChevronRight size={19}/>
      </button>)}
    </section>
  </div>
})
