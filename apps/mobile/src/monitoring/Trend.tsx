import { useId, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import type { Session } from '../types'
import { compare, mean, number, signalKeys, signals, values, type Metric, type Signal } from './analysis'

function Curve({ points, metric }: { points: number[]; metric: Signal }) {
  const fillId = useId()
  const min = Math.min(...points)
  const max = Math.max(...points)
  const x = (index: number) => 5 + 310 * index / (points.length - 1)
  const y = (value: number) => max === min ? 54 : 96 - 84 * (value - min) / (max - min)
  const path = points.map((value, i) => (i ? 'L' : 'M') + x(i) + ',' + y(value)).join(' ')
  const range = number(min, metric) + ' – ' + number(max, metric) + ' ' + signals[metric].unit
  return (
    <svg viewBox="0 0 320 108" className="mon-plot" role="img"
      aria-label={signals[metric].label + ', ' + points.length + ' valores de ' + range}>
      <defs>
        <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".17" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[12, 54, 96].map(h => <path key={h} d={'M5 ' + h + ' h310'} stroke="currentColor" strokeOpacity=".15" strokeDasharray="3 5" />)}
      <path d={path + 'L315 108H5Z'} fill={'url(#' + fillId + ')'} />
      <path d={path} stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" fill="none" />
      {points.map((value, i) => (points.length < 15 || i === points.length - 1) &&
        <circle key={i} cx={x(i)} cy={y(value)} r="4" fill="currentColor" stroke="white" strokeWidth="1.5" />)}
    </svg>
  )
}

function MetricPicker({ options, metric, onPick }: {
  options: Signal[]; metric: Signal; onPick: (key: Signal) => void
}) {
  return (
    <select aria-label="Parâmetro do gráfico" value={metric}
      onChange={e => onPick(e.target.value as Signal)}>
      {options.map(key => <option value={key} key={key}>{signals[key].label}</option>)}
    </select>
  )
}

export function SampleTrend({ session }: { session: Session }) {
  const [selected, setSelected] = useState<Signal>('ltft_pct')
  const options = signalKeys.filter(key => values(session.samples, key).length >= 2)
  if (!options.length) return null
  const key = options.includes(selected) ? selected : options[0]
  const points = values(session.samples, key)
  const { unit } = signals[key]
  return (
    <section className="card mon-chart">
      <h2>Durante a leitura</h2>
      <MetricPicker options={options} metric={key} onPick={setSelected} />
      <div className="mon-inline">
        <strong>{number(mean(points), key)} {unit}</strong>
        <small>Média de {points.length} valores</small>
      </div>
      <Curve points={points} metric={key} />
      <div className="mon-inline">
        <small>Início · {number(points[0], key)} {unit}</small>
        <small>Fim · {number(points[points.length - 1], key)} {unit}</small>
      </div>
    </section>
  )
}

export function CompareSessions({ sessions }: { sessions: Session[] }) {
  const [first, setFirst] = useState(sessions[1].id)
  const [second, setSecond] = useState(sessions[0].id)
  const [selected, setSelected] = useState<Signal>('ltft_pct')

  const left = sessions.find(s => s.id === first) ?? sessions[1]
  const right = sessions.find(s => s.id === second) ?? sessions[0]
  // Sessions arrive in reverse chronological order, including same-time ties.
  const [before, after] = sessions.indexOf(left) < sessions.indexOf(right) ? [right, left] : [left, right]
  const { reason, metrics } = compare(before, after)
  const current = metrics.find(m => m.key === selected) ?? metrics[0]
  const options = sessions.map((s, index) => {
    const time = new Date(s.startedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
    return <option value={s.id} key={s.id}>{sessions.length - index}. {time}{s.mode === 'demo' && ' · ' + s.name}</option>
  })
  return (
    <section className="card mon-chart">
      <h2>Comparar check-ups</h2>
      <label className="field">Primeiro check-up
        <select value={left.id} onChange={e => setFirst(e.target.value)}>{options}</select>
      </label>
      <label className="field">Segundo check-up
        <select value={right.id} onChange={e => setSecond(e.target.value)}>{options}</select>
      </label>
      {reason ? <p role="status">{reason}</p> : (
        <>
          <MetricPicker metric={current.key} options={metrics.map(m => m.key)} onPick={setSelected} />
          <Evolution sessions={sessions} before={before} after={after} selected={current} />
        </>
      )}
    </section>
  )
}

function Evolution({ sessions, before, after, selected }: {
  sessions: Session[]; before: Session; after: Session; selected: Metric
}) {
  const metric = selected.key
  const between = sessions.slice(sessions.indexOf(after) + 1, sessions.indexOf(before)).reverse()
  const intermediate = between.flatMap(s => {
    const stat = compare(before, s).metrics.find(m => m.key === metric)
    return stat ? [stat.after] : []
  })
  const means = [selected.before, ...intermediate, selected.after]
  const delta = selected.after - selected.before
  const { unit } = signals[metric]
  const change = number(Math.abs(delta), metric)
  const Change = change === '0' ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <div className="mon-evolution">
      <div className="mon-inline">
        <strong>{number(selected.after, metric)} {unit}</strong>
        <span><Change size={18} /> {change} {unit === '%' ? 'p.p.' : unit}</span>
      </div>
      <Curve points={means} metric={metric} />
      <div className="mon-inline">
        <small>Antes · {number(selected.before, metric)} {unit}</small>
        <small>Depois · {number(selected.after, metric)} {unit}</small>
      </div>
      <p>Médias de {means.length} check-ups compatíveis no período, do mais antigo ao mais recente.</p>
    </div>
  )
}
