import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import {
  Activity, BatteryMedium, Bluetooth, ChartNoAxesCombined, Check, Mic,
  ChevronRight, CircleAlert, CircleGauge, ClipboardList, Fuel, LoaderCircle, Radio,
  ShieldCheck, SlidersHorizontal, Thermometer, TriangleAlert, Waves,
} from 'lucide-react'
import type { Mode, Session, Vehicle } from '../types'
import { scenarios, simulator } from './acquisition'
import type { Acquisition, Progress, Scenario } from './acquisition'
import { bluetooth, scanAdapters } from './bluetooth'
import type { Adapter } from './bluetooth'
import { authorizeMic, beginRecording, discardAudio, hasMicrophone } from '../data/engineAudio'
import { MicSetup } from './EngineSound'
import './checkup.css'

interface Props {
  ref?: Ref<{ back: () => void }>
  vehicle: Vehicle
  initialMode: Mode | null
  simulatorRpm?: () => void
  onComplete: (session: Session) => Promise<void>
  onCancel: () => void
  onConnection: (connected: boolean) => void
}

const scenarioOptions = [
  { id: 'normal', icon: Activity, hint: 'Motor estável, sem alertas nas regras avaliadas.' },
  { id: 'degradacao', icon: ChartNoAxesCombined, hint: 'A correção de combustível aumenta durante a leitura.' },
  { id: 'falha', icon: TriangleAlert, hint: 'Veja como interpretar o aviso de mistura pobre (P0171).' },
] as const

const measurements = [
  { key: 'rpm', label: 'Rotação', unit: 'rpm', icon: CircleGauge },
  { key: 'speed_kmh', label: 'Velocidade', unit: 'km/h', icon: Activity },
  { key: 'coolant_c', label: 'Temperatura', unit: '°C', icon: Thermometer },
  { key: 'battery_v', label: 'Tensão da central', unit: 'V', icon: BatteryMedium },
  { key: 'ltft_pct', label: 'Ajuste de longo prazo', unit: '%', icon: Fuel },
  { key: 'stft_pct', label: 'Ajuste de curto prazo', unit: '%', icon: SlidersHorizontal },
] as const

type SoundState = 'Desligado' | 'Aguardando' | 'Gravando' | 'Interrompido' | 'Indisponível' | 'Finalizado'
function Running({ update, demo, vehicle, sound }: { update: Progress; demo: boolean; vehicle: Vehicle; sound: SoundState }) {
  const { stage, percent, count, sample, dtcs } = update
  const status = {
    connecting: demo ? 'Preparando o exemplo' : 'Conectando ao adaptador',
    adapter: demo ? 'Simulando a conexão' : 'Adaptador conectado',
    ecu: demo ? 'Simulando a central' : 'Central do veículo respondeu',
    samples: demo ? 'Simulando leituras' : 'Coletando leituras',
    codes: 'Verificando códigos',
    analysis: 'Preparando o relatório',
  }
  const codeMessage = dtcs === undefined ? 'Aguardando' : dtcs === null ? 'Indisponível' : dtcs.join(', ') || 'Nenhum'
  const hasSurvey = vehicle.survey.oil || vehicle.survey.review || vehicle.survey.symptoms.length > 0
  return <>
    <div className="ck-progress card">
      <div className="ck-ring" role="progressbar" aria-label="Progresso do check-up" aria-valuenow={percent}
        style={{ background: 'conic-gradient(var(--teal) ' + percent + '%, #e8f1ed 0)' }}>
        <strong>{percent}%</strong>
      </div>
      <div>
        <h1 aria-live="polite">{status[stage]}</h1>
        <p className="muted">{count ? count + (count === 1 ? ' leitura' : ' leituras') : 'Aguarde um instante'}</p>
      </div>
    </div>
    <section className="card ck-measures">
      <div className="ck-row"><Bluetooth/><span>Scanner OBD2</span>
        <b>{demo ? 'Simulado' : count ? 'Central respondeu' : stage === 'adapter' ? 'Conectado' : 'Conectando'}</b>
      </div>
      {measurements.map(({ key, label, icon: Icon, unit }) => {
        const value = sample?.[key]
        const text = value === undefined
          ? (count && stage !== 'ecu' ? 'Indisponível' : 'Aguardando')
          : value.toLocaleString('pt-BR', { maximumFractionDigits: key === 'battery_v' ? 2 : 1 }) + ' ' + unit
        return <div key={key} className="ck-row"><Icon/><span>{label}</span><b>{text}</b></div>
      })}
      <div className="ck-row"><CircleAlert/><span>Códigos de falha</span><b>{codeMessage}</b></div>
      <div className="ck-row"><ClipboardList/><span>Histórico informado</span>
        <b>{demo ? 'Fora do exemplo' : hasSurvey ? 'Pelo motorista' : 'Indisponível'}</b></div>
      {!demo && <div className="ck-row" role="status"><Mic/><span>Som do motor</span>
        <b className={sound === 'Gravando' ? 'mic-live' : ''}>{sound}</b></div>}
      <div className="ck-row"><Waves/><span>Vibração</span><b>Indisponível</b></div>
    </section>
  </>
}

export function Checkup({ ref, vehicle, initialMode, onComplete, onCancel, onConnection, simulatorRpm }: Props) {
  const [mode, setMode] = useState(initialMode)
  const [scenario, setScenario] = useState<Scenario>('falha')
  const [parked, setParked] = useState(false)
  const [regime, setRegime] = useState<Session['regime']>('other')
  const [air, setAir] = useState('unknown')
  const [scanning, setScanning] = useState(false)
  const [audioEnabled, setAudioEnabled] = useState(hasMicrophone)
  const [testing, setTesting] = useState(false)
  const [authorizing, setAuthorizing] = useState(false)
  const [sound, setSound] = useState<SoundState>('Desligado')
  const [adapters, setAdapters] = useState<Adapter[]>([])
  const [update, setUpdate] = useState<Progress | null>(null)
  const [pending, setPending] = useState<Session | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const active = useRef<AbortController | null>(null)

  useImperativeHandle(ref, () => ({
    back() {
      if (saving || testing) return
      if (active.current) return active.current.abort()
      if (pending && !window.confirm('Sair e descartar a leitura que ainda não foi salva?')) return
      if (pending?.audio) void discardAudio(pending.id)
      if (!pending && mode) return back()
      onCancel()
    },
  }))

  useEffect(() => () => {
    active.current?.abort()
    active.current = null
  }, [])

  useEffect(() => {
    if (!update || mode !== 'real') return
    function visibility() {
      if (document.hidden) active.current?.abort()
    }
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [!!update, mode])

  async function search() {
    if (active.current || !parked) return
    const task = new AbortController()
    active.current = task
    setError('')
    setAdapters([])
    setScanning(true)
    try {
      const devices = await scanAdapters(task.signal)
      if (task.signal.aborted) return
      setAdapters(devices)
      if (!devices.length) setError('Nenhum adaptador reconhecido. Confira a alimentação, a compatibilidade BLE e se outro app está conectado.')
    } catch (cause) {
      if (!task.signal.aborted) setError(cause instanceof Error ? cause.message : 'Falha na busca Bluetooth.')
    } finally {
      if (active.current === task) {
        active.current = null
        setScanning(false)
      }
    }
  }

  async function save(session: Session) {
    setPending(session)
    setSaving(true)
    setError('')
    try {
      await onComplete(session)
    } catch {
      setError('Falha ao salvar no aparelho. Libere espaço se necessário e tente salvar novamente antes de sair.')
      setSaving(false)
    }
  }

  async function run(acquire: Acquisition) {
    if (active.current || saving || testing) return
    const task = new AbortController()
    active.current = task
    setError('')
    const withSound = mode === 'real' && audioEnabled
    setSound(withSound ? 'Aguardando' : 'Desligado')
    try {
      if (withSound) {
        setAuthorizing(true)
        await authorizeMic()
        setAuthorizing(false)
        if (task.signal.aborted || document.hidden) return
      }
      setUpdate({ stage: 'connecting', count: 0, percent: 0 })
      const session = await acquire({
        vehicleId: vehicle.id, signal: task.signal, onConnection,
        record: withSound ? async id => {
          try {
            const finish = await beginRecording(id, false, () => setSound('Interrompido'))
            setSound('Gravando')
            return async keep => {
              try {
                return await finish(keep)
              } finally {
                setSound('Finalizado')
              }
            }
          } catch (error) {
            setSound('Indisponível')
            throw error
          }
        } : undefined,
        progress: latest => { if (active.current === task) setUpdate(latest) },
      })
      if (active.current !== task) {
        if (session.audio) void discardAudio(session.id)
        return
      }
      if (session.status === 'interrupted') {
        setPending(session)
      } else {
        await save(session)
      }
    } catch (cause) {
      if (!task.signal.aborted) setError(cause instanceof Error ? cause.message : 'Falha durante a coleta. Tente novamente.')
    } finally {
      if (active.current === task) {
        active.current = null
        setAuthorizing(false)
        setUpdate(null)
        setAdapters([])
      }
    }
  }

  function back() {
    if (initialMode) return onCancel()
    setError('')
    setAdapters([])
    setMode(null)
  }

  const demo = mode === 'demo'
  const vehicleName = vehicle.make + ' ' + vehicle.model
  const title = <h1>Vamos fazer um pequeno check-up do seu veículo?</h1>
  const notice = error && <div className="ck-warning" role="alert"><CircleAlert size={19}/><span>{error}</span></div>
  const modeLabel = demo ? 'Demonstração' : 'Leitura OBD2'
  const backAction = <button className="ck-back" onClick={back}>{initialMode ? 'Voltar' : 'Trocar modo'}</button>

  if (authorizing) return <p role="status" className="ck-saving">Verificando acesso ao microfone…</p>

  if (pending) return <div className="ck stack">
    <p className="eyebrow">{modeLabel} · {vehicleName}</p>
    {saving ? <p role="status" className="ck-saving"><LoaderCircle className="ck-spin"/> Salvando check-up…</p> : <>
      <h1>{pending.status === 'interrupted' ? 'Leitura interrompida' : 'Relatório pronto para salvar'}</h1>
      <div className="card stack">
        <strong>{pending.samples.length} {pending.samples.length === 1 ? 'leitura disponível' : 'leituras disponíveis'}</strong>
        <p>{pending.notes}</p>
        {pending.audio && <p>O áudio será salvo junto com as leituras disponíveis.</p>}
      </div>
      {notice}
      <button className="btn primary" onClick={() => save(pending)}>
        {pending.status === 'interrupted' ? 'Salvar leitura parcial' : 'Tentar salvar novamente'}
      </button>
      {pending.status === 'interrupted' && <button className="btn secondary" onClick={() => {
        if (pending.audio) void discardAudio(pending.id)
        setPending(null)
        setParked(false)
        setError('')
      }}>Descartar e tentar de novo</button>}
    </>}
  </div>

  if (update) return <div className="ck stack">
    <p className="eyebrow">{modeLabel} · {vehicleName}</p>
    {demo && <p className="ck-mint">Dados simulados para demonstração</p>}
    <Running update={update} vehicle={vehicle} demo={demo} sound={sound}/>
    <button className="btn secondary" onClick={() => active.current?.abort()}>
      {demo ? 'Cancelar demonstração' : 'Interromper leitura'}
    </button>
  </div>

  if (!mode) return <div className="ck stack">
    <p className="eyebrow">{vehicleName} · {vehicle.year}</p>
    {title}
    <p className="muted">Como você quer começar?</p>
    <button className="ck-choice card" onClick={() => setMode('demo')}>
      <span className="ck-icon"><Activity/></span>
      <span><strong>Demonstração</strong><small>Explore um relatório com dados fictícios, sem adaptador.</small></span>
      <ChevronRight/>
    </button>
    <button className="ck-choice card" onClick={() => setMode('real')}>
      <span className="ck-icon"><Bluetooth/></span>
      <span><strong>Leitura OBD2</strong><small>Conecte o iPhone ao adaptador Bluetooth LE do veículo.</small></span>
      <ChevronRight/>
    </button>
  </div>

  if (demo) return <div className="ck stack">
    <p className="eyebrow">{modeLabel} · {vehicleName}</p>
    {initialMode ? title : <h1>Escolha um cenário</h1>}
    <p className="muted">As leituras e os avisos são fictícios e ficam na área de demonstração deste carro.</p>
    <div className="ck-options" role="group" aria-label="Cenário de demonstração">
      {scenarioOptions.map(({ id, icon: Icon, hint }) =>
        <button key={id} className="ck-choice card" aria-pressed={scenario === id} onClick={() => setScenario(id)}>
          <span className="ck-icon"><Icon/></span>
          <span><strong>{scenarios[id]}</strong><small>{hint}</small></span>
          <span className="ck-select">{scenario === id && <Check size={15} strokeWidth={3}/>}</span>
        </button>)}
    </div>
    {notice}
    <button className="btn primary" onClick={() => run(simulator(scenario))}>
      <Activity size={20}/> Iniciar demonstração
    </button>
    {backAction}
  </div>

  if (simulatorRpm) return <div className="ck stack">
    <h1>Bluetooth do Mac</h1>
    <p>Use o conta-giros para registrar a rotação e a velocidade pelo VIGIA BLE. O check-up completo com áudio usa o iPhone físico.</p>
    <button className="btn primary" onClick={simulatorRpm}>Abrir conta-giros</button>
    {backAction}
  </div>
  return <div className="ck stack">
    <p className="eyebrow">{modeLabel} · {vehicleName}</p>
    {initialMode ? title : <h1>Prepare o veículo</h1>}
    <section className="card stack ck-prep">
      <div className="ck-inline"><ShieldCheck size={23}/><h2>Antes de conectar</h2></div>
      <p>Consulte o manual para usar a tomada OBD2. Mantenha a ignição ligada e o celular próximo ao adaptador. Se o motor estiver ligado, fique ao ar livre.</p>
      {vehicle.model.toLowerCase().includes('polo') && vehicle.year === 2026 &&
        <p>Para o Polo 2026, a Volkswagen orienta que a concessionária faça a leitura da tomada.</p>}
      <label className="ck-confirm">
        <input type="checkbox" checked={parked} disabled={scanning}
          onChange={e => { setParked(e.target.checked); setAdapters([]) }}/>
        <span>O veículo está estacionado, com o freio de estacionamento acionado.</span>
      </label>
    </section>
    <div className="ck-context">
      <label className="field">Motor
        <select value={regime} disabled={scanning} onChange={e => setRegime(e.target.value as Session['regime'])}>
          <option value="other">Outro / não sei</option>
          <option value="warm_idle">Aquecido em marcha lenta</option>
          <option value="cold_idle">Frio em marcha lenta</option>
        </select>
      </label>
      <label className="field">Ar-condicionado
        <select value={air} disabled={scanning} onChange={e => setAir(e.target.value)}>
          <option value="unknown">Não sei</option>
          <option value="off">Desligado</option>
          <option value="on">Ligado</option>
        </select>
      </label>
    </div>
    {hasMicrophone && <MicSetup enabled={audioEnabled} disabled={scanning || testing}
      onEnable={value => { setAudioEnabled(value); setError('') }} onTesting={setTesting}/>}
    {notice}
    {adapters.length > 0 && <section className="ck-options">
      <h2>{adapters.length === 1 ? 'Adaptador encontrado' : 'Adaptadores encontrados'}</h2>
      <p className="muted">Toque apenas no seu adaptador para iniciar a leitura.</p>
      {adapters.map(adapter => <button key={adapter.id} className="ck-choice card" disabled={!parked || testing}
        onClick={() => run(bluetooth(adapter, { regime, acOn: air === 'unknown' ? null : air === 'on' }))}>
        <span className="ck-icon"><Radio/></span>
        <span><strong>{adapter.name}</strong><small>Identificador final {adapter.id.slice(-5)}</small></span>
        <ChevronRight/>
      </button>)}
    </section>}
    {scanning ? <>
      <p role="status" className="ck-saving"><LoaderCircle className="ck-spin"/> Buscando adaptadores…</p>
      <button className="btn secondary" onClick={() => active.current?.abort()}>Cancelar busca</button>
    </> : <>
      <button className={adapters.length ? 'btn secondary' : 'btn primary'} disabled={!parked || testing} onClick={search}>
        <Bluetooth size={19}/>{adapters.length ? 'Buscar novamente' : 'Buscar adaptador BLE'}
      </button>
      {!testing && backAction}
    </>}
  </div>
}
