import { AlertCircle, ChevronDown, ChevronRight, CircleCheck, Info, ShieldAlert, TriangleAlert } from 'lucide-react'
import type { Finding, Level, TrackingProps } from '../types'
import { getAlerts, sessionsFor } from './analysis'
import { isPolo2026, poloManual } from './maintenance'
import { ServiceForm } from './ServiceForm'

const levelStyle = {
  info: { label: 'Informativo', icon: Info },
  preventive: { label: 'Preventivo', icon: AlertCircle },
  attention: { label: 'Atenção', icon: TriangleAlert },
  priority: { label: 'Prioritário', icon: ShieldAlert },
}

export function LevelLabel({ level }: { level: Level }) {
  const { label, icon: Icon } = levelStyle[level]
  return <span className={'mon-level mon-' + level}><Icon size={16} /> {label}</span>
}

export function FindingCard({ finding, origin, expanded }: {
  finding: Finding
  origin: string
  expanded: boolean
}) {
  return (
    <details className="card mon-finding" open={expanded}>
      <summary>
        <div className="mon-inline">
          <LevelLabel level={finding.level} />
          <span className="mon-source">{origin}</span>
        </div>
        <div className="mon-inline">
          <h3>{finding.title}</h3>
          <ChevronDown size={18} className="mon-caret" />
        </div>
      </summary>
      <p>{finding.detail}</p>
      <p className="mon-advice">{finding.action}</p>
    </details>
  )
}

export function originFor(finding: Finding, demo: boolean) {
  if (demo) return 'Simulação'
  if (finding.id === 'reported') return 'Seu relato'
  if (finding.id.startsWith('maintenance-')) return 'Manutenção'
  if (finding.id.startsWith('change-')) return 'Comparação'
  if (finding.id === 'initial' || finding.id === 'follow-up' || finding.id.startsWith('previous-DTC-')) return 'Histórico'
  return 'OBD2'
}

export function Alerts(props: TrackingProps) {
  const { vehicle, mode, sessions, services, onReport, onCheckup } = props
  const alerts = getAlerts(vehicle, mode, sessions, services)
  const latest = sessionsFor(sessions, vehicle.id, mode)[0]
  const demo = mode === 'demo'
  const hasManual = !demo && isPolo2026(vehicle) && alerts.some(a => a.id.startsWith('maintenance-'))

  return (
    <div className="stack mon-view">
      <h1>Avisos</h1>
      <ServiceForm {...props} key={vehicle.id} />
      {alerts.length === 0 && (
        <div className="card mon-empty">
          <CircleCheck size={30} />
          <h2>{latest ? 'Nenhum aviso ativo' : 'Experimente um check-up'}</h2>
          <p>{latest ? 'As regras avaliadas na última sessão não apontaram alterações.' :
            'Os avisos fictícios deste veículo ficam aqui depois da simulação.'}</p>
        </div>
      )}
      {alerts.map((finding, i) => (
        <FindingCard key={finding.id} finding={finding} origin={originFor(finding, demo)}
          expanded={i === 0 || finding.level === 'priority'} />
      ))}
      {hasManual && <a href={poloManual} target="_blank" rel="noopener noreferrer" className="mon-link">
        Manual do Polo 2026 · p. 222–223 <ChevronRight size={16} />
      </a>}
      {latest && (
        <button className="btn secondary" onClick={() => onReport(latest)}>Ver último relatório <ChevronRight size={16} /></button>
      )}
      {(!latest || latest.status !== 'complete') && (
        <button className="btn primary" onClick={onCheckup}>{demo ? 'Iniciar demonstração' : 'Fazer check-up'}</button>
      )}
    </div>
  )
}
