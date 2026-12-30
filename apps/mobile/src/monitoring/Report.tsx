import { ChevronDown, CircleCheck, CircleHelp, CircleAlert } from 'lucide-react'
import type { Session, TrackingProps } from '../types'
import { checkupFindings, number, sessionsFor, sessionTime, signalKeys, signals, statuses, values } from './analysis'
import { FindingCard, originFor } from './Findings'
import { SampleTrend } from './Trend'
import { EngineSound } from '../diagnostics/EngineSound'
import { BeltReview } from '../diagnostics/BeltReview'
import { PartsMap } from '../parts/PartsMap'

function TechnicalDetails({ session }: { session: Session }) {
  const regimes = {
    warm_idle: 'Marcha lenta aquecida',
    cold_idle: 'Marcha lenta fria',
    other: 'Outro regime',
  }
  const ac = session.acOn === null ? 'Não informado' : session.acOn ? 'Ligado' : 'Desligado'
  return (
    <details className="card mon-tech">
      <summary><h2>Detalhes técnicos</h2><ChevronDown className="mon-caret" size={19} /></summary>
      <dl className="mon-list">
        <div><dt>Condição</dt><dd>{regimes[session.regime]}</dd></div>
        <div><dt>Ar-condicionado</dt><dd>{ac}</dd></div>
        <div><dt>Amostras</dt><dd>{session.samples.length}</dd></div>
        <div><dt>Códigos (DTC)</dt><dd>{session.dtcs === null ? 'Indisponível' : session.dtcs.join(', ') || 'Nenhum registrado'}</dd></div>
      </dl>
      <p className="eyebrow">Último valor disponível</p>
      <dl className="mon-list">
        {signalKeys.map(key => {
          const sample = values(session.samples, key).slice(-1)[0]
          return <div key={key}>
            <dt>{signals[key].label}{signals[key].unit === '%' && ' (' + signals[key].code + ')'}</dt>
            <dd>{sample === undefined ? 'Indisponível' : number(sample, key) + ' ' + signals[key].unit}</dd>
          </div>
        })}
        <div><dt>Som do motor</dt><dd>{session.mode === 'real' && session.audio
          ? session.audio.interrupted ? 'Trecho parcial' : 'Gravado' : 'Sem gravação'}</dd></div>
        <div><dt>Vibração</dt><dd>Indisponível</dd></div>
      </dl>
    </details>
  )
}

export function Report({ vehicle, sessions, session, mode, onCheckup, onPart }: TrackingProps & {
  session: Session; onPart?: (id: string) => void
}) {
  if (session.vehicleId !== vehicle.id || mode !== session.mode) {
    return <p className="card">Selecione o veículo e o modo deste relatório para consultá-lo.</p>
  }
  const older = sessionsFor(sessions, vehicle.id, mode)
    .filter(s => Date.parse(s.startedAt) < Date.parse(session.startedAt))
  const alerts = checkupFindings([session, ...older])
  const incomplete = session.status !== 'complete'
  const demo = session.mode === 'demo'
  const summary = alerts.length ? 'Pontos de atenção' : incomplete ? 'Leitura incompleta' : 'Sem alertas nas leituras'
  const StatusIcon = alerts.length ? CircleAlert : incomplete ? CircleHelp : CircleCheck

  return (
    <div className="stack mon-view">
      <div>
        <h1>Relatório do check-up</h1>
        <p className="mon-date">{sessionTime(session)}</p>
      </div>
      <section className={'card mon-summary' + (alerts.length ? ' mon-watch' : '')}>
        <div className="mon-inline">
          <span className="eyebrow">{demo ? 'Simulação' : 'Leitura OBD2'}</span>
          <small>{statuses[session.status]}</small>
        </div>
        <h2><StatusIcon size={24} />{summary}</h2>
        {demo && <p>Os dados são fictícios. O histórico real de {vehicle.model} fica separado desta demonstração.</p>}
        {!demo && session.notes && <p>{session.notes}</p>}
        {!alerts.length && !incomplete && <p>Repita a leitura nas mesmas condições para acompanhar mudanças no veículo.</p>}
        {incomplete && <p>Verifique a conexão antes de repetir o teste. Consulte abaixo quais sinais responderam.</p>}
      </section>
      <EngineSound session={session}/>
      {!demo && session.audio && <BeltReview key={session.id} id={session.id}/>}
      {alerts.map(finding =>
        <FindingCard key={finding.id} finding={finding} origin={originFor(finding, demo)} expanded />)}
      {demo && session.dtcs?.includes('P0171') && <PartsMap onPart={onPart}/>}
      <SampleTrend session={session} />
      <TechnicalDetails session={session} />
      <button className="btn primary" onClick={onCheckup}>{demo ? 'Outra demonstração' : 'Novo check-up'}</button>
    </div>
  )
}
