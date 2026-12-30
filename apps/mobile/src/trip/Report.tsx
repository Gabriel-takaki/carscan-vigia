import { useMemo, useState } from 'react'
import { BrainCircuit, ChartNoAxesCombined, Share, Timer, Waypoints } from 'lucide-react'
import { analyze, clock, fmt, keys, limits, metrics, valueText, type Key, type Point, type Series, type Trip } from './analysis'
import { native } from './native'

export function Trend({ points, duration, gap }: {points: Point[]; duration?: number; gap: number}) {
  if (points.length < 2) return null
  const {min,max} = limits(points)
  const start = duration ? 0 : points[0][0]
  const range = (duration || points[points.length-1][0]) - start
  if (range <= 0) return null
  const h = duration ? 112 : 26
  let path = ''
  for (let i=0; i<points.length; i++) {
    const [ms,v,segment] = points[i]
    const prev = points[i-1]
    const move = !prev || prev[2] !== segment || ms-prev[0] > gap
    const y = max === min ? h/2 : 2+(max-v)*(h-4)/(max-min)
    path += (move ? 'M' : 'L') + ((ms-start)*320/range).toFixed(1) + ' ' + y.toFixed(1)
  }
  return <svg viewBox={'0 0 320 '+h} width="100%" height={h} preserveAspectRatio="none" aria-hidden>
    <path d={path} vectorEffect="non-scaling-stroke" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round"/>
  </svg>
}

export const freshFor = (key: Key) => ['speed','rpm','gps','motion','altitude'].includes(key) ? 4000 : 14000
export const stamp = (ms:number) => new Date(ms).toLocaleString('pt-BR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})

export default function Report({trip,series,close}:{trip:Trip;series:Series;close:()=>void}) {
  const result = useMemo(()=>analyze(series,trip.obd),[series,trip.obd])
  const measured = keys.filter(k=>series[k]?.length)
  const [key,choose] = useState<Key>(measured[0])
  const [error,setError] = useState(false)
  if (!key) return <p role="alert">Sem leituras válidas no arquivo. Volte ao histórico para tentar novamente.</p>
  const rows = series[key]!
  const summary = limits(rows)
  const count = measured.reduce((n,k)=>n+series[k]!.length,0)
  const covered = trip.duration > 0 ? Math.floor(result.covered*100/trip.duration) : 0
  return <div className="trip-stack">
    <div>
      <span className="trip-kicker">{stamp(trip.start)} · {trip.status === 'interrupted' ? 'Interrompida' : 'Concluída'}</span>
      <h1>{trip.label}</h1>
    </div>
    <div className="trip-summary">
      <div><Timer size={18}/>Duração<strong>{clock(trip.duration)}</strong></div>
      <div><Waypoints size={18}/>Distância est.<strong>{result.km == null ? '—' : fmt(result.km,2)+' km'}</strong></div>
      <div>Velocidade média<strong>{result.mean == null ? '—' : fmt(result.mean,1)+' km/h'}</strong></div>
      <div>Máxima<strong>{series[result.speed]?.length ? valueText(result.speed,limits(series[result.speed]!).max) : '—'}</strong></div>
    </div>
    <p className="trip-note">Velocidade via {trip.obd?'OBD2':'GPS'} em {covered}% do tempo. Média e distância usam apenas intervalos contínuos de até 4 s.</p>
    <section className="trip-card">
      <h2><BrainCircuit size={21}/> Análise local por IA</h2>
      {!result.comparisons ? <p>Dados insuficientes para comparar trechos. São necessárias pelo menos 12 janelas de 20 s e condições semelhantes de condução.</p>
        : <>
          <p>{fmt(result.comparisons)} comparações em {result.windows} trechos com velocidade medida. O modelo k-NN busca padrões parecidos nesta viagem.</p>
          {!result.findings.length && <p>Nenhuma variação se destacou nas comparações realizadas.</p>}
          {result.findings.map(f=><div key={f.key} className="trip-insight">
            <strong>{metrics[f.key][0]} · {clock(f.ms)} a {clock(f.ms+20000)}</strong>
            <p>Mediana de {valueText(f.key,f.measured)}. Em trechos parecidos, {valueText(f.key,f.expected)}. {f.note}</p>
          </div>)}
        </>}
      <p className="trip-note">{trip.obd ? 'Variações podem refletir a condução. O resultado não confirma nem exclui defeitos.' : 'Apenas sensores do iPhone. Sem avaliação do motor.'}</p>
    </section>
    <section className="trip-card">
      <h2><ChartNoAxesCombined size={21}/> Variações</h2>
      <select aria-label="Sinal no gráfico" value={key} onChange={e=>choose(e.target.value as Key)}>
        {measured.map(k=><option value={k} key={k}>{metrics[k][0]} · {metrics[k][1]}</option>)}
      </select>
      <div className="trip-plot">
        <div className="row"><span>Mín. {valueText(key,summary.min)}</span><span>Máx. {valueText(key,summary.max)}</span></div>
        {rows.length>1 ? <Trend points={rows} duration={trip.duration} gap={freshFor(key)}/> : <p>Apenas uma leitura.</p>}
        <div className="row"><span>00:00:00</span><span>{clock(trip.duration)}</span></div>
      </div>
      <p className="trip-note">{fmt(rows.length)} leituras · Primeiro pico em {clock(summary.peak)}. Os espaços no gráfico indicam intervalos sem medição.</p>
    </section>
    <section className="trip-card">
      <h2>Qualidade da gravação</h2>
      <div className="row"><span>Valores registrados</span><b>{fmt(count)}</b></div>
      <div className="row"><span>Em segundo plano</span><b>{fmt(trip.background)}</b></div>
      <div className="row"><span>Intervalos sem velocidade entre leituras</span><b>{result.gaps}</b></div>
      {trip.obd && <div className="row"><span>Quedas de conexão</span><b>{trip.drops}</b></div>}
      {trip.count !== count && <p role="alert">Arquivo parcial. Apenas os valores válidos foram usados.</p>}
      <button className="btn secondary" onClick={()=>native.share({id:trip.id}).catch(()=>setError(true))}><Share size={17}/>Exportar CSV</button>
      {error && <p role="alert">Falha ao abrir o arquivo para exportação.</p>}
    </section>
    <button className="btn primary" onClick={close}>Voltar às viagens</button>
  </div>
}
