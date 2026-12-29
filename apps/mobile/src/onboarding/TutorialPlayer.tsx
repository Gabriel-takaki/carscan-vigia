import { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import reader from './reader.webp'
import location from './location.webp'
import align from './align.webp'
import ignition from './ignition.webp'
import phone from './phone.webp'

export const chapters = [
  {
    title: 'Conheça o leitor OBD2',
    caption: 'O adaptador leva informações da central do motor ao celular. Ele tem duas fileiras de oito pinos. Você também pode testar a demonstração sem o leitor.',
    alt: 'Leitor azul ELM327 com a abertura mais larga em cima e 16 pinos metálicos.',
    image: reader,
  },
  {
    title: 'Encontre a tomada',
    caption: 'Olhe abaixo do volante, perto dos pés do motorista. A tomada tem o mesmo formato do leitor. Se precisar, consulte o manual do carro.',
    alt: 'Painel visto do banco do motorista. A tomada em destaque fica à esquerda dos pedais.',
    image: location,
  },
  {
    title: 'Alinhe o conector',
    caption: 'Estacione, acione o freio de estacionamento e desligue a ignição. O lado mais largo da tomada deve coincidir com o do leitor. Encaixe em linha reta, sem forçar.',
    alt: 'O lado largo do leitor alinhado ao lado largo da tomada antes do encaixe.',
    image: align,
  },
  {
    title: 'Prepare a leitura',
    caption: 'Ligue a ignição conforme o manual. O motor pode ficar desligado para testar a conexão. Se precisar ligar o motor, mantenha o veículo parado ao ar livre.',
    alt: 'O anel do botão de partida no painel se ilumina com a ignição ligada.',
    image: ignition,
  },
  {
    title: 'Conecte ao iPhone',
    caption: 'Ative o Bluetooth do iPhone. No app VIGIA para iOS, abra Check-up → Leitura OBD2. Siga as instruções e toque em Buscar adaptador BLE. Selecione seu leitor e aguarde a resposta da central do motor.',
    alt: 'Leitor ELM327 e celular com a opção Bluetooth LE na tela.',
    image: phone,
  },
]

type Viewer = ReturnType<typeof import('./workshop').workshop>
const chapterTime = 6200

export function TutorialPlayer({ chapter }: { chapter: number }) {
  const scene = chapters[chapter]
  const canvas = useRef<HTMLCanvasElement>(null)
  const progress = useRef<HTMLProgressElement>(null)
  const [viewer, setViewer] = useState<Viewer>()
  const [fallback, setFallback] = useState(false)
  const [playing, setPlaying] = useState(false)
  const position = useRef(0)

  useEffect(() => {
    const surface = canvas.current!
    let closed = false
    let current: Viewer | undefined
    const showPoster = () => {
      if (!closed) {
        setFallback(true)
        setViewer(undefined)
        setPlaying(false)
      }
    }
    surface.addEventListener('webglcontextlost', showPoster)
    import('./workshop').then(({ workshop }) => {
      if (closed) return
      current = workshop(surface)
      setViewer(current)
    }).catch(showPoster)
    return () => {
      closed = true
      surface.removeEventListener('webglcontextlost', showPoster)
      current?.dispose()
    }
  }, [])

  useEffect(() => {
    if (!viewer) return
    position.current = 0
    setPlaying(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    const resize = new ResizeObserver(() => {
      viewer.resize()
      viewer.draw(chapter, position.current)
    })
    resize.observe(canvas.current!)
    return () => resize.disconnect()
  }, [viewer, chapter])

  useEffect(() => {
    if (!viewer) return
    const active = viewer
    let frame = 0
    let last = 0
    function render(now: number) {
      if (playing && last) {
        // Returning from the background should resume here, not skip the demonstration.
        position.current = Math.min(1, position.current + Math.min(now - last, 100) / chapterTime)
      }
      last = now
      active.draw(chapter, position.current)
      if (progress.current) progress.current.value = position.current
      if (position.current === 1) setPlaying(false)
      else if (playing) frame = requestAnimationFrame(render)
    }
    render(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [chapter, viewer, playing])

  function replay() {
    position.current = 0
    setPlaying(true)
  }

  const action = playing ? 'Pausar' : 'Reproduzir'
  return (
    <div className="guide-player">
      <div className="guide-screen" role="img" aria-label={scene.alt}>
        <canvas ref={canvas} />
        {!viewer && <img src={scene.image} alt="" />}
      </div>
      {fallback ? <p className="guide-still">Ilustração da etapa</p> : (
        <div className="guide-controls">
          <button type="button" disabled={!viewer} aria-label={action}
            onClick={() => position.current === 1 ? replay() : setPlaying(!playing)}>
            {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
          </button>
          <progress ref={progress} max={1} aria-label="Reprodução da animação" />
          <button type="button" disabled={!viewer} onClick={replay}>
            <RotateCcw size={16} /> Repetir
          </button>
        </div>
      )}
    </div>
  )
}
