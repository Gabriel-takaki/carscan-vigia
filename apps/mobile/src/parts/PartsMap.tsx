import { useEffect, useRef, useState } from 'react'
import { Box, RotateCcw } from 'lucide-react'
import type { Zone } from './engineView'

const zones: { id: Zone; label: string; part: string; text: string }[] = [
  { id: 'intake', label: 'Admissão', part: 'Caixa do filtro e duto de ar',
    text: 'O ar passa pelo filtro e segue pelo duto até o motor.' },
  { id: 'manifold', label: 'Coletor', part: 'Coletor de admissão',
    text: 'Os tubos distribuem o ar entre os cilindros. Uma entrada de ar inesperada pode alterar a mistura.' },
  { id: 'fuel', label: 'Combustível', part: 'Flauta e injetores',
    text: 'A flauta alimenta os injetores, que dosam o combustível. A oficina pode verificar se a alimentação está adequada.' },
]

type View = ReturnType<typeof import('./engineView').engineView>

type Props = { onPart?: (id: string) => void }
const detailIds = { intake: 'caixa-filtro-ar', manifold: 'coletor-admissao', fuel: 'bico-injetor' }

function Explorer({ onPart }: Props) {
  const [zone, setZone] = useState(zones[0])
  const canvas = useRef<HTMLCanvasElement>(null)
  const [view, setView] = useState<View>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const el = canvas.current!
    let disposed = false
    let scene: View | undefined
    const fallback = () => { if (!disposed) setFailed(true) }
    el.addEventListener('webglcontextlost', fallback)
    import('./engineView').then(({ engineView }) => {
      if (disposed) return
      scene = engineView(el)
      setView(scene)
    }).catch(fallback)
    return () => {
      disposed = true
      el.removeEventListener('webglcontextlost', fallback)
      scene?.dispose()
    }
  }, [])
  useEffect(() => { if (!failed) view?.select(zone.id) }, [view, zone, failed])
  return <>
    <div className="parts-view" hidden={failed}>
      <canvas ref={canvas} role="img" aria-label={'Motor ilustrativo com destaque para ' + zone.part.toLowerCase()} />
      <span>{view ? 'Arraste para girar' : 'Preparando 3D…'}</span>
      <button type="button" aria-label="Restaurar vista" onClick={() => view?.reset()}><RotateCcw size={18}/></button>
    </div>
    {failed && <small>Visualização 3D indisponível. Explore as áreas abaixo.</small>}
    <div className="parts-zones" role="group" aria-label="Áreas do motor">
      {zones.map(item => <button key={item.id} type="button" aria-pressed={zone.id === item.id}
        onClick={() => setZone(item)}>{item.label}</button>)}
    </div>
    <div aria-live="polite">
      <h3>{zone.part}</h3>
      <p>{zone.text}</p>
    </div>
    <small>Motor genérico. A posição das peças varia por versão. O P0171 indica mistura pobre e exige confirmação da causa.</small>
    {onPart && <button className="btn secondary" onClick={() => onPart(detailIds[zone.id])}>
      Explorar peça no acervo do Polo
    </button>}
  </>
}

export function PartsMap({ onPart }: Props) {
  const [open, setOpen] = useState(false)
  return <section className="card parts-map">
    <button type="button" className="parts-trigger" aria-expanded={open} onClick={() => setOpen(!open)}>
      <Box size={21} /> {open ? 'Fechar mapa 3D' : 'Ver áreas em 3D'} <span>P0171</span>
    </button>
    {open && <Explorer onPart={onPart} />}
  </section>
}
