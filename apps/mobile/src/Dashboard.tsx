import {
  Activity, AudioLines, ArrowRight, Bell, Bluetooth, BookOpen, Box, CarFront, ChevronDown,
  ChevronRight, Clock3, Droplet, Gauge, History as HistoryIcon, LockKeyhole, Pencil,
  Play, Route, ScanLine, Settings2, Wrench,
} from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import type { Finding, Maintenance, Session, Vehicle } from './types'
import { VehiclePhoto } from './Garage'
import { displayDay, getMaintenanceAlerts, localDay, serviceNames } from './monitoring/maintenance'
import { checkupFindings, sessionsFor } from './monitoring/analysis'

export function Brand() {
  return <div className="brand" aria-label="CarScan VIGIA">
    <span className="emblem"><ScanLine size={33} strokeWidth={1.5}/><b>V</b></span>
    <span>CARSCAN <b>VIGIA</b></span>
  </div>
}

export function Welcome({ add, travel }: { add: () => void; travel: () => void }) {
  return <section className="welcome">
    <div className="intro-art">
      <img alt="Automóvel prateado em uma garagem" src="./vigia.webp"/>
      <Brand/>
    </div>
    <div className="intro-copy">
      <div className="intro-content">
        <h1>Acompanhe a saúde<br/>do seu carro<span>.</span></h1>
        <p>Faça check-ups guiados, organize as revisões e veja o que mudou entre uma leitura e outra.</p>
        <button className="btn primary" onClick={add}>Adicionar veículo <ArrowRight size={21}/></button>
        <button className="btn secondary" onClick={travel}><Route size={20}/>Modo viagem</button>
        <small><LockKeyhole size={14}/>Dados salvos {Capacitor.isNativePlatform() ? 'neste iPhone' : 'neste navegador'}</small>
      </div>
    </div>
  </section>
}

export type Page = 'home' | 'garage' | 'new' | 'edit' | 'guide' | 'tutorial' | 'alerts' | 'history'
  | 'demo' | 'demoAlerts' | 'profile' | 'checkup' | 'report' | 'parts' | 'rpm' | 'belt' | 'trip'

type Navigation = { vehicle: Vehicle; go: (page: Page) => void }

export function Dashboard({ vehicle, go, sessions, services, alerts, connected, report }: Navigation & {
  sessions: Session[]
  services: Maintenance[]
  alerts: Finding[]
  connected: boolean
  report: (session: Session) => void
}) {
  const history = sessionsFor(sessions, vehicle.id, 'real')
  const latest = history[0]
  const reminders = getMaintenanceAlerts(vehicle, services)
  const notice = alerts.find(item => !item.id.startsWith('maintenance-') && item.id !== 'initial')
  const last = latest && localDay(new Date(latest.startedAt))
  const service = services[0]
  const showService = service && (!last || service.date >= last)
  const latestTitle = showService ? serviceNames[service.type] : latest?.name
  const headline = !latest ? 'Primeiro check-up pendente'
    : latest.status !== 'complete' ? 'Leitura incompleta'
    : checkupFindings(history).length ? 'Há sinais para conferir' : 'Sem alertas na última leitura'
  return <div className="stack dashboard">
    <div className="row car-heading">
      <button onClick={() => go('garage')} aria-label="Trocar de veículo">
        <span className="eyebrow">{vehicle.make} · {vehicle.year}</span>
        <h1>{vehicle.model} <ChevronDown size={22}/></h1>
      </button>
      <span className="odometer"><Gauge size={16}/>{vehicle.mileage.toLocaleString('pt-BR')} km</span>
    </div>
    <div className="car-hero">
      <VehiclePhoto photo={vehicle.photo}/>
      <span className="obd-state"><Bluetooth size={15}/> OBD2 {connected ? 'conectado' : 'desconectado'}</span>
      <div className="hero-info">
        <strong>{headline}</strong>
        {last && <small>Último check-up em {displayDay(last)}</small>}
      </div>
    </div>
    <button className="btn primary" style={{background:'#282c32'}} onClick={() => go('trip')}><Route size={22}/>Modo viagem</button>
    <button className="btn primary" onClick={() => go('checkup')}><ScanLine size={22}/>{latest ? 'Novo check-up' : 'Fazer check-up'}</button>
    <button className="btn secondary" onClick={() => go('rpm')}><Gauge size={22}/>Conta-giros ao vivo</button>
    <button className="btn secondary" onClick={() => go('belt')}><AudioLines size={22}/>Analisar som da correia</button>
    {vehicle.onboardingStep >= 0 && <button className="row resume" onClick={() => go('guide')}>
      <BookOpen size={21}/> Continuar o guia inicial <ArrowRight size={18}/>
    </button>}
    <div className="home-links">
      <button onClick={() => go('history')}><HistoryIcon/> Histórico<ChevronRight/></button>
      <button onClick={() => go('alerts')}><Bell/> {alerts.length} {alerts.length === 1 ? 'aviso' : 'avisos'}<ChevronRight/></button>
    </div>
    {notice && <button className="card home-notice" onClick={() => go('alerts')}>
      <span className="eyebrow">{notice.id === 'reported' ? 'Seu relato' : 'Acompanhamento'}</span>
      <strong>{notice.title}</strong>
      <span className="muted">{notice.detail}</span>
    </button>}
    <section>
      <div className="row section-title">
        <h2>Manutenções</h2>
        <button className="text-btn" onClick={() => go('history')}>Registrar <ChevronRight size={16}/></button>
      </div>
      <div className="list card">
        {reminders.map(item => <button className="link-row" key={item.id} onClick={() => go('alerts')}>
          {item.id === 'maintenance-oil' ? <Droplet/> : <Wrench/>}
          <span>{item.title}
            {item.detail.startsWith('Último serviço') && <small>{item.detail}</small>}
          </span>
          <ChevronRight/>
        </button>)}
        {!reminders.length && <button className="link-row" onClick={() => go('history')}>
          <Wrench/><span>Serviços registrados<small>Consulte os próximos prazos no manual.</small></span><ChevronRight/>
        </button>}
      </div>
    </section>
    {latestTitle && <section>
      <div className="row section-title"><h2>Atividade recente</h2></div>
      <button className="card link-row" onClick={() => showService ? go('history') : report(latest)}>
        <Clock3/><span>{latestTitle}<small>{displayDay(showService ? service.date : last)}</small></span><ChevronRight/>
      </button>
    </section>}
    {/\bpolo\b/i.test(vehicle.model) && <button className="link-row card" onClick={() => go('parts')}>
      <Box/><span>Acervo 3D do Polo<small>Explore as peças e os sistemas do Polo 2026</small></span><ChevronRight/>
    </button>}
    <button className="link-row demo-link" onClick={() => go('demo')}>
      <Play/><span>Ver demonstrações<small>Simulações de check-up deste veículo</small></span><ChevronRight/>
    </button>
  </div>
}

export function Profile({ vehicle, go }: Navigation) {
  return <div className="stack">
    <h1>Perfil</h1>
    <div className="card profile-info">
      <span className="eyebrow">Veículo selecionado</span>
      <h2>{vehicle.make} {vehicle.model}</h2>
      <p>{[vehicle.year, vehicle.engine, vehicle.fuel, vehicle.plate].filter(Boolean).join(' · ')}</p>
      <button className="text-btn" onClick={() => go('edit')}><Pencil size={15}/> Editar veículo</button>
    </div>
    <div className="list card">
      <button className="link-row" onClick={() => go('garage')}><CarFront/><span>Minha garagem</span><ChevronRight/></button>
      <button className="link-row" onClick={() => go('guide')}><Settings2/><span>Atualizar respostas iniciais</span><ChevronRight/></button>
      <button className="link-row" onClick={() => go('tutorial')}><BookOpen/><span>Como instalar o OBD2</span><ChevronRight/></button>
      <button className="link-row" onClick={() => go('parts')}><Box/><span>Acervo 3D do Polo</span><ChevronRight/></button>
      <button className="link-row" onClick={() => go('demo')}><Activity/><span>Ver demonstrações</span><ChevronRight/></button>
    </div>
    <div className="card profile-info">
      <h2><LockKeyhole size={19}/> Dados locais</h2>
      <p className="muted">Sua garagem fica {Capacitor.isNativePlatform() ? 'neste iPhone' : 'neste navegador'}. Apagar os dados {Capacitor.isNativePlatform() ? 'do aplicativo' : 'do site'} remove o histórico local.</p>
    </div>
    <p className="muted version">CarScan VIGIA · 0.6.0</p>
  </div>
}
