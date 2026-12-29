import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  ArrowLeft, ArrowRight, Box, CarFront, Check, ChevronDown, ChevronRight, Download,
  ListFilter, MapPin, Minus, Pause, Plus, RotateCcw, Rotate3D, ScanLine, Search, X,
} from 'lucide-react'
import { catalog, configurations, displayVariant, filterCatalog, numberOf, type Config } from './catalog'
import { systems, type Part, type System } from './kit'
import { studio } from './studio'
import index from './pecas.json'
import image from './pecas.webp'
import './acervo.css'

function Preview({ piece }: { piece: Part }) {
  const i = index.ids.indexOf(piece.id)
  const cols = index.columns
  const rows = Math.ceil(index.ids.length / cols)
  if (i < 0) return <Box aria-hidden size={28}/>
  return <span className="pc-thumb" aria-hidden style={{
    backgroundSize: cols * 100 + '% ' + rows * 100 + '%',
    backgroundPosition: (i % cols) / (cols - 1) * 100 + '% ' + Math.floor(i / cols) / (rows - 1) * 100 + '%',
  }} />
}

function ObjectView({ piece }: { piece: Part }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const viewer = useRef<ReturnType<typeof studio> | null>(null)
  const [spinning, setSpinning] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const target = canvas.current!
    function fallback() {
      setFailed(true)
      viewer.current?.dispose()
      viewer.current = null
    }
    target.addEventListener('webglcontextlost', fallback)
    try { viewer.current = studio(target) } catch { fallback() }
    return () => {
      target.removeEventListener('webglcontextlost', fallback)
      viewer.current?.dispose()
      viewer.current = null
    }
  }, [])
  useEffect(() => {
    setSpinning(false)
    viewer.current?.show(piece)
  }, [piece])

  function spin(active: boolean) {
    setSpinning(active)
    viewer.current?.spin(active)
  }
  return <div className="pc-scene">
    <div className="pc-stage">
      <canvas ref={canvas} role="img" aria-label={'Vista 3D de ' + piece.name} hidden={failed}
        onPointerDown={() => spin(false)}/>
      {failed && <Preview piece={piece}/>}
    </div>
    <div className="pc-scene-head">
      <span className="pc-number"><i/> {systems[piece.system]}</span>
      <span className="pc-code">Nº {numberOf(piece)}</span>
    </div>
    <div className="pc-tools" hidden={failed}>
      <button aria-label="Aproximar" title="Aproximar" onClick={() => viewer.current?.zoom(1.24)}><Plus/></button>
      <button aria-label="Afastar" title="Afastar" onClick={() => viewer.current?.zoom(1/1.24)}><Minus/></button>
      <button aria-label="Restaurar vista da peça" title="Restaurar vista" onClick={() => { spin(false); viewer.current?.reset() }}><RotateCcw/></button>
    </div>
    <div className="pc-scene-foot">
      <span>{failed ? 'Prévia estática · 3D indisponível' : 'Arraste para girar'}</span>
      {!failed && <button onClick={() => spin(!spinning)} aria-pressed={spinning}>
        {spinning ? <Pause size={16}/> : <Rotate3D size={17}/>} {spinning ? 'Pausar' : 'Giro automático'}</button>}
    </div>
  </div>
}

function DownloadModel({ piece }: { piece: Part }) {
  const [state, setState] = useState<'ready' | 'loading' | 'failed'>('ready')
  async function download() {
    setState('loading')
    try {
      const { glb } = await import('./glb')
      const url = URL.createObjectURL(new Blob([await glb(piece)], { type: 'model/gltf-binary' }))
      const link = document.createElement('a')
      link.href = url
      link.download = piece.id + '.glb'
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 30000)
      setState('ready')
    } catch { setState('failed') }
  }
  return <button className="pc-export" onClick={download} disabled={state === 'loading'}>
    <Download size={17}/>{state === 'loading' ? 'Preparando…' : state === 'failed' ? 'Tentar de novo' : 'Baixar GLB'}
  </button>
}

type Props = { embedded?: boolean; start?: string }
export default function Acervo({ embedded = false, start }: Props) {
  const [chosen, setChosen] = useState(start ?? 'bloco-motor')
  const [system, setSystem] = useState<System | 'all'>('all')
  const [config, setConfig] = useState<Config>('all')
  const [query, setQuery] = useState('')
  const [picker, setPicker] = useState(false)
  const currentRow = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const items = filterCatalog(query, system, config)
  const selected = Math.max(0, items.findIndex(p => p.id === chosen))
  const piece = items[selected]
  const filtered = query || system !== 'all' || config !== 'all'
  function clear() {
    setQuery('')
    setSystem('all')
    setConfig('all')
  }
  function changeView(open: boolean) {
    setPicker(open)
    if (embedded || window.innerWidth <= 820) window.scrollTo(0, 0)
  }
  function select(p: Part) {
    setChosen(p.id)
    changeView(false)
  }
  useEffect(() => {
    const el = list.current, row = currentRow.current
    if (!el || !row) return
    const y = row.offsetTop
    if (el.scrollTop > y || el.scrollTop + el.clientHeight < y + row.offsetHeight) el.scrollTop = y - 1
  }, [piece, picker, query, system, config])

  const filters = <>
    <label className="pc-search"><Search size={18}/>
      <input type="search" placeholder="Buscar peça ou função" aria-label="Buscar peça ou função" value={query}
        onChange={event => setQuery(event.target.value)} />
    </label>
    <div className="pc-filters">
      <label><select aria-label="Filtrar por sistema" value={system} onChange={event => setSystem(event.target.value as typeof system)}>
        <option value="all">Todos os sistemas</option>
        {Object.entries(systems).map(([key, name]) => <option value={key} key={key}>{name}</option>)}
      </select><ChevronDown size={15}/></label>
      <label><select aria-label="Filtrar por versão" value={config} onChange={event => setConfig(event.target.value as Config)}>
        {Object.entries(configurations).map(([key, name]) => <option value={key} key={key}>{name}</option>)}
      </select><ChevronDown size={15}/></label>
    </div>
  </>
  const count = items.length + (items.length === 1 ? ' peça' : ' peças')
  return <section className={'pc' + (embedded ? ' pc-embedded' : '') + (picker ? ' pc-picking' : '')}
    style={{ '--pc-tiles': 'url("' + image + '")' } as CSSProperties}>
    {!embedded && <header className="pc-head">
      <div><ScanLine size={29}/><strong>VIGIA</strong><span/>Acervo 3D</div>
      <div><CarFront size={20}/> Volkswagen Polo <small>Brasil · 2026</small></div>
    </header>}
    <div className="pc-workspace">
      <aside className="pc-sidebar">
        <div className="pc-sidebar-top">
          <div className="pc-title"><h2>Peças do Polo</h2>
            <button className="pc-close" aria-label="Voltar à peça" onClick={() => changeView(false)}><X size={20}/></button>
          </div>
          <p>{catalog.length} peças e conjuntos · {Object.keys(systems).length} sistemas</p>
          {filters}
          <div className="pc-count">
            <strong aria-live="polite">{filtered ? count : 'Catálogo completo'}</strong>
            {filtered && <button onClick={clear}>Limpar filtros</button>}
          </div>
        </div>
        <div className="pc-list" ref={list} role="group" aria-label="Catálogo de peças">
          {items.map(p => <button key={p.id} className="pc-item" aria-pressed={p === piece}
            ref={p === piece ? currentRow : undefined} onClick={() => select(p)}>
            <Preview piece={p}/>
            <span><strong>{p.name}</strong><small>{systems[p.system]}{p.variant !== 'geral' ? ' · ' + displayVariant(p) : ''}</small></span>
            {p === piece ? <Check size={17}/> : <ChevronRight size={16}/>}
          </button>)}
          {!piece && <p className="pc-empty">Nenhuma peça encontrada. Experimente outro nome ou remova os filtros.</p>}
        </div>
      </aside>
      <div className="pc-detail">
        <button className="pc-pick" onClick={() => changeView(true)}><ListFilter size={18}/> Escolher peça <small>{count}</small></button>
        {piece ? <>
          <ObjectView piece={piece}/>
          <div className="pc-info">
            <div className="pc-info-head">
              <div><span className="pc-variant">{displayVariant(piece)}</span><h1>{piece.name}</h1></div>
              {!embedded && <DownloadModel piece={piece} key={piece.id}/>}
            </div>
            <p className="pc-description">{piece.description}</p>
            <div className="pc-location"><MapPin size={18}/><span>{piece.location}</span></div>
            <div className="pc-pages">
              <button aria-label="Peça anterior" disabled={selected === 0} onClick={() => select(items[selected-1])}><ArrowLeft size={17}/> Anterior</button>
              <span>{selected+1} de {items.length}</span>
              <button aria-label="Próxima peça" disabled={selected === items.length-1} onClick={() => select(items[selected+1])}>Próxima <ArrowRight size={17}/></button>
            </div>
          </div>
          <p className="pc-disclaimer">Modelo ilustrativo sem escala. A posição e a aplicação variam conforme a versão. Confirme pelo chassi antes de comprar uma peça.</p>
        </> : <div className="pc-blank"><Box size={40}/><p>Sem resultados para esses filtros.</p><button onClick={clear}>Ver todas as peças</button></div>}
      </div>
    </div>
  </section>
}
