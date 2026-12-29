import { useState } from 'react'
import { Activity, ChevronDown, ChevronRight, Clock3, Droplet, Wrench } from 'lucide-react'
import type { Session, Survey, TrackingProps } from '../types'
import { displayDay, localDay, serviceNames } from './maintenance'
import { checkupFindings, sessionsFor, sessionTime, statuses } from './analysis'
import { CompareSessions } from './Trend'
import { ServiceForm } from './ServiceForm'

function SurveySummary({ survey }: { survey: Survey }) {
  if (!survey.oil && !survey.review && !survey.symptoms.length && !survey.noSymptoms) return null
  const periods = {
    recent: 'Menos de 6 meses', sixToTwelve: 'De 6 meses a 1 ano',
    older: 'Mais de 1 ano', unknown: 'Sem estimativa',
  }
  return <details className="card mon-tech">
    <summary><h2>Respostas do guia</h2><ChevronDown className="mon-caret" size={19}/></summary>
    <p>Estimativas de quando você respondeu. Atualize em Perfil.</p>
    <dl className="mon-list">
      {survey.oil && <div><dt>Troca de óleo</dt><dd>{periods[survey.oil]}</dd></div>}
      {survey.review && <div><dt>Revisão</dt><dd>{periods[survey.review]}</dd></div>}
    </dl>
    {survey.noSymptoms && <p>Nenhum comportamento diferente relatado.</p>}
    {!!survey.symptoms.length && <p>{survey.symptoms.join(' · ')}</p>}
  </details>
}

function SessionItem({ session, count, onReport }: { session: Session; count: number; onReport: TrackingProps['onReport'] }) {
  return (
    <button className="mon-event" onClick={() => onReport(session)}>
      <span className="mon-mark"><Activity size={18} /></span>
      <span className="mon-eventtext">
        <small>{sessionTime(session)}</small>
        <strong>{session.name}</strong>
        <span>{session.mode === 'demo' ? 'Simulação · ' : ''}{statuses[session.status]}
          {session.mode === 'real' && session.audio && ' · Com áudio'}
          {count > 0 && (count === 1 ? ' · 1 aviso' : ' · ' + count + ' avisos')}
        </span>
      </span>
      <ChevronRight className="mon-forward" size={18} />
    </button>
  )
}

export function History(props: TrackingProps) {
  const { vehicle, mode, onReport, onCheckup } = props
  const demo = mode === 'demo'
  const sessions = sessionsFor(props.sessions, vehicle.id, mode)
  const services = demo ? [] : props.services.filter(s => s.vehicleId === vehicle.id)
  const [comparing, setComparing] = useState(false)
  const timeline = [
    ...sessions.map((session, index) => ({
      key: session.id,
      day: localDay(new Date(session.startedAt)),
      event: <SessionItem session={session} count={checkupFindings(sessions, index).length} onReport={onReport} />,
    })),
    ...services.map(service => ({
      key: service.id,
      day: service.date,
      event: (
        <div className="mon-event">
          <span className="mon-mark mon-mark-service">
            {service.type === 'oil' ? <Droplet size={18} /> : <Wrench size={18} />}
          </span>
          <span className="mon-eventtext">
            <small>{displayDay(service.date)}
              {service.mileage !== undefined && ' · ' + service.mileage.toLocaleString('pt-BR') + ' km'}
            </small>
            <strong>{service.type === 'other' ? service.description : serviceNames[service.type]}</strong>
            {service.type !== 'other' && service.description !== serviceNames[service.type] &&
              <span>{service.description}</span>}
            <span>Manutenção realizada</span>
          </span>
        </div>
      ),
    })),
  ].sort((a, b) => b.day.localeCompare(a.day))

  return (
    <div className="stack mon-view">
      <h1>{demo ? 'Demonstrações' : 'Histórico'}</h1>
      <ServiceForm {...props} key={vehicle.id} />
      {!demo && <SurveySummary survey={vehicle.survey} />}
      {sessions.length > 1 && (
        <>
          <button className="btn secondary" aria-expanded={comparing} onClick={() => setComparing(!comparing)}>
            <Activity size={18} /> {comparing ? 'Fechar comparação' : 'Comparar check-ups'}
          </button>
          {comparing && <CompareSessions key={vehicle.id + mode} sessions={sessions} />}
        </>
      )}
      {timeline.length === 0 ? (
        <div className="card mon-empty">
          <Clock3 size={30} />
          <h2>{demo ? 'Nenhuma demonstração ainda' : 'Seu histórico começa aqui'}</h2>
          <p>{demo
            ? 'Faça uma simulação para explorar o relatório do veículo.'
            : 'Ao registrar um serviço ou fazer um check-up real, você poderá consultá-lo aqui.'}</p>
        </div>
      ) : (
        <section className="card mon-timeline">
          <h2>Atividade recente</h2>
          {timeline.map(t => <div key={t.key}>{t.event}</div>)}
        </section>
      )}
      <button className="btn primary" onClick={onCheckup}>
        {demo ? 'Iniciar demonstração' : 'Fazer check-up'}
      </button>
    </div>
  )
}
