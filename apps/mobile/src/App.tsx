import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, Bell, CarFront, ChevronRight, CircleUserRound, House, ScanLine, X } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { Brand, Dashboard, Profile, Welcome, type Page } from './Dashboard'
import { GarageList, VehicleForm } from './Garage'
import { Onboarding } from './onboarding/Onboarding'
import { Checkup } from './diagnostics/Checkup'
import { RpmPanel } from './diagnostics/RpmPanel'
import { environment } from './diagnostics/rpm'
import { available as hasTrip, native as trip } from './trip/native'
import { Alerts, History, Report, getAlerts } from './monitoring'
import { applyChange, loadGarage, saveChange, type Change, type Garage } from './data/storage'
import { releasePhoto, storePhoto } from './data/photos'
import { removeOrphans } from './data/engineAudio'
import type { Mode, Session, TrackingProps, Vehicle } from './types'

const Acervo = lazy(() => import('../polo-3d/Acervo'))
const BeltRecorder = lazy(() => import('./diagnostics/BeltRecorder'))
const TripPanel = lazy(() => import('./trip/TripPanel'))
const tabs = [
  { id: 'home', title: 'Início', icon: House },
  { id: 'garage', title: 'Garagem', icon: CarFront },
  { id: 'checkup', title: 'Check-up', icon: ScanLine },
  { id: 'alerts', title: 'Avisos', icon: Bell },
  { id: 'profile', title: 'Perfil', icon: CircleUserRound },
] as const

function tap() {
  if (Capacitor.isNativePlatform()) void Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined)
}

export default function App() {
  const [garage, setGarage] = useState<Garage>()
  const [error, setError] = useState('')
  const [trail, setTrail] = useState<Page[]>(['home'])
  const [editId, setEditId] = useState<string>()
  const [report, setReport] = useState<Session>()
  const [partId, setPartId] = useState<string>()
  const [isSim, setIsSim] = useState(false)
  const [initialMode, setInitialMode] = useState<Mode | null>(null)
  const [connected, setConnected] = useState(false)
  const saving = useRef(false)
  const savingVehicle = useRef(false)
  const checkup = useRef<{ back: () => void }>(null)
  const page = trail[trail.length - 1]

  useEffect(() => {
    loadGarage().then(async data => {
      const env = await environment
      setIsSim(env.simulator)
      const journey = hasTrip && await trip.state().catch(() => undefined)
      if (journey && (journey.busy || journey.open)) {
        setTrail(['home','trip'])
      } else if (env.simulator && env.openPanel && data.vehicles.length > 0) {
        setTrail(['home','rpm'])
      }
      await removeOrphans(data.sessions).catch(() => {})
      setGarage(data)
    }).catch(() => setError('Não foi possível abrir a garagem. Verifique o espaço disponível e tente novamente.'))
  }, [])
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    setError('')
  }, [page])

  if (!garage) return <div className="splash">
    <Brand/>
    {error && <><p role="alert">{error}</p><button className="btn secondary" onClick={() => location.reload()}>Tentar novamente</button></>}
  </div>

  async function persist(change: Change) {
    if (saving.current) throw Error('Aguarde o fim do salvamento.')
    saving.current = true
    try {
      await saveChange(change)
      setGarage(previous => previous && applyChange(previous, change))
    } catch {
      throw Error('Não foi possível salvar. Confira o espaço no dispositivo e tente de novo.')
    } finally {
      saving.current = false
    }
  }

  const vehicle = garage.vehicles.find(v => v.id === garage.selectedId) ?? garage.vehicles[0]
  const go = (destination: Page, mode: Mode | null = null) => {
    if (destination === 'checkup') setInitialMode(mode)
    if (destination === 'edit') setEditId(vehicle.id)
    if (destination === 'parts') setPartId(undefined)
    setTrail(prev => destination === 'home' ? ['home'] : [...prev, destination])
    tap()
  }
  const back = () => {
    if (!saving.current && !savingVehicle.current) setTrail(prev => prev.length > 1 ? prev.slice(0, -1) : ['home'])
  }
  const select = async (id: string) => {
    try {
      await persist({ selectedId: id })
      go('home')
    } catch {
      setError('Falha ao selecionar o veículo. Tente novamente.')
    }
  }
  if (!vehicle && page !== 'new' && page !== 'trip') return <Welcome add={() => go('new')} travel={() => go('trip')}/>

  const editing = page === 'edit' ? garage.vehicles.find(v => v.id === editId) : undefined
  async function saveVehicle(car: Vehicle) {
    savingVehicle.current = true
    try {
      const photo = await storePhoto(car.photo)
      try {
        await persist({ vehicle: { ...car, photo }, selectedId: car.id })
      } catch (problem) {
        if (photo !== editing?.photo) await releasePhoto(photo)
        throw problem
      }
      if (editing?.photo !== photo) await releasePhoto(editing?.photo)
      setTrail(editing ? ['home'] : ['home', 'guide'])
      tap()
    } finally {
      savingVehicle.current = false
    }
  }

  const allSessions = garage.sessions.filter(s => s.vehicleId === vehicle?.id)
  const realSessions = allSessions.filter(s => s.mode === 'real')
  const services = garage.services.filter(s => s.vehicleId === vehicle?.id).sort((a,b) => b.date.localeCompare(a.date))
  const alerts = vehicle ? getAlerts(vehicle, 'real', realSessions, services) : []
  const demo = page === 'demo' || page === 'demoAlerts' || (page === 'report' && report?.mode === 'demo')
  const mode: Mode = demo ? 'demo' : 'real'
  const tracking: TrackingProps = {
    vehicle, mode, sessions: demo ? allSessions.filter(s => s.mode === 'demo') : realSessions,
    services: demo ? [] : services,
    onReport: session => {
      setReport(session)
      go('report')
    },
    onService: async service => {
      if (demo || service.vehicleId !== vehicle.id) throw Error('Selecione o veículo correto.')
      const km = service.mileage ?? 0
      await persist(km > vehicle.mileage ? { service, vehicle: { ...vehicle, mileage: km } } : { service })
      tap()
    },
    onCheckup: () => go('checkup', mode),
  }

  function view() {
    switch (page) {
      case 'new':
      case 'edit':
        return <VehicleForm vehicle={editing} vehicles={garage!.vehicles} save={saveVehicle}
          minimumKm={garage!.services.reduce((km, s) => s.vehicleId === editing?.id ? Math.max(km, s.mileage ?? 0) : km, 0)}/>
      case 'garage': return <GarageList vehicles={garage!.vehicles} selectedId={vehicle.id}
        select={select} edit={id => { go('edit'); setEditId(id) }} add={() => go('new')}/>
      case 'profile': return <Profile vehicle={vehicle} go={go}/>
      case 'parts': return <Suspense fallback={<p role="status">Abrindo o acervo…</p>}>
        <Acervo embedded start={partId}/>
      </Suspense>
      case 'tutorial':
      case 'guide':
        return <Onboarding vehicle={vehicle} tutorialOnly={page === 'tutorial'}
          onProgress={(survey, step) => persist({ vehicle: { ...vehicle, survey, onboardingStep: step } })}
          onFinish={async start => {
            if (page === 'tutorial') return back()
            await persist({ vehicle: { ...vehicle, onboardingStep: -1 } })
            setInitialMode(null)
            setTrail(start ? ['home', 'checkup'] : ['home'])
          }}/>
      case 'rpm': return <RpmPanel ref={checkup} vehicle={vehicle} onBack={back}/>
      case 'trip': return <Suspense fallback={<p role="status">Abrindo viagens…</p>}>
        <TripPanel ref={checkup} vehicles={garage!.vehicles} onBack={back}/>
      </Suspense>
      case 'belt': return <Suspense fallback={<p role="status">Abrindo microfone…</p>}>
        <BeltRecorder ref={checkup} vehicleId={vehicle.id} onBack={back} sessions={realSessions}/>
      </Suspense>
      case 'checkup': return <Checkup ref={checkup} vehicle={vehicle} initialMode={initialMode} onCancel={back}
        simulatorRpm={isSim ? () => go('rpm') : undefined}
        onConnection={setConnected} onComplete={async session => {
          if (session.vehicleId !== vehicle.id) throw Error('Confira o veículo selecionado.')
          await persist({ session })
          setReport(session)
          setTrail(['home', session.mode === 'demo' ? 'demo' : 'history', 'report'])
          tap()
        }}/>
      case 'demo':
      case 'demoAlerts': return <>
        <div className="segments" aria-label="Demonstração">
          {(['demo', 'demoAlerts'] as const).map(id =>
            <button key={id} aria-pressed={id === page} onClick={() => setTrail([...trail.slice(0,-1), id])}>
              {id === 'demo' ? 'Histórico' : 'Avisos'}
            </button>)}
        </div>
        {page === 'demo' ? <History {...tracking}/> : <Alerts {...tracking}/>}
      </>
      case 'alerts': return <Alerts {...tracking}/>
      case 'history': return <History {...tracking}/>
      case 'report': return report && <>
        <Report {...tracking} session={report} onPart={id => { go('parts'); setPartId(id) }}/>
        {demo && <button className="btn secondary report-return" onClick={() => setTrail(['home','demo'])}>
          Ver demonstrações <ChevronRight size={18}/></button>}
      </>
      case 'home': return <Dashboard vehicle={vehicle} go={go} services={services}
        sessions={realSessions} alerts={alerts} connected={connected} report={tracking.onReport}/>
    }
  }

  const focused = ['new','edit','guide','tutorial','checkup','parts','rpm','belt','trip'].includes(page)
  const showBack = focused || ['demo','demoAlerts','report','history'].includes(page)
  const title = page === 'trip' ? 'Modo viagem' : page === 'parts' ? 'Polo 2026 · Acervo 3D' : page === 'new' ? 'Minha garagem' : (editing ?? vehicle)?.model
  return <div className={'app-shell' + (focused ? ' focused' : '') + (page === 'trip' ? ' trip-shell' : '')}>
    <header className="app-bar">
      {showBack ? <>
        <button aria-label="Voltar" className="icon-btn" onClick={() => checkup.current ? checkup.current.back() : back()}><ArrowLeft size={21}/></button>
        <strong>{title}</strong>
        {demo ? <span className="demo-indicator">Demonstração</span> : <span className="bar-space"/>}
      </> : <>
        <Brand/>
        {page === 'home'
          ? <button aria-label="Abrir avisos" className="icon-btn top-alert" onClick={() => go('alerts')}><Bell size={20}/>{alerts.length > 0 && <i/>}</button>
          : <button className="vehicle-pill" onClick={() => page === 'garage' ? go('home') : go('garage')}><CarFront size={17}/><span>{vehicle.model}</span></button>}
      </>}
    </header>
    <main key={page + vehicle?.id}>
      {error && <p className="form-error row" role="alert">{error}<button aria-label="Fechar" onClick={() => setError('')}><X/></button></p>}
      {view()}
    </main>
    {!focused && <nav aria-label="Navegação principal" className="tabs">
      {tabs.map(({ id, title, icon: Icon }) =>
        <button key={id} aria-current={page === id ? 'page' : undefined} onClick={() => {
          if (id === 'checkup') return go('checkup')
          tap()
          setTrail([id])
        }}>
          <span><Icon size={id === 'checkup' ? 27 : 22} strokeWidth={page === id ? 2.4 : 1.9}/></span>
          {title}
        </button>
      )}
    </nav>}
  </div>
}
