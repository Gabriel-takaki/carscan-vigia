import { useEffect, useRef, useState } from 'react'
import { AudioLines, Mic, Square } from 'lucide-react'
import { authorizeMic, beginRecording, discardAudio, recordingURL } from '../data/engineAudio'
import { newId } from '../data/id'
import type { Session } from '../types'
import { pause } from './acquisition'

export function RecordingPlayer({ id, label }: { id: string; label: string }) {
  const player = useRef<HTMLAudioElement>(null)
  const [url, setURL] = useState('')
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    const element = player.current
    return () => { element?.pause() }
  }, [url])
  useEffect(() => {
    let current = true
    recordingURL(id).then(value => { if (current) setURL(value) })
      .catch(() => { if (current) setMissing(true) })
    return () => { current = false }
  }, [id])
  if (missing) return <p role="alert">O áudio não pôde ser aberto neste iPhone.</p>
  if (!url) return <p>Carregando áudio…</p>
  return <audio ref={player} aria-label={label} controls preload="metadata" src={url} onError={() => setMissing(true)} />
}

export function EngineSound({ session }: { session: Session }) {
  if (session.mode !== 'real') return null
  if (!session.audio) return session.audioUnavailable
    ? <p className="ck-warning">O áudio ficou indisponível. As leituras OBD2 foram salvas.</p>
    : null
  const { startedMs, durationMs, sampleRate, interrupted } = session.audio
  const time = new Date(startedMs).toLocaleTimeString('pt-BR', { hour12: false })
  const duration = (durationMs / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  return <section className="card engine-sound">
    <h2><AudioLines size={20} /> Som do motor</h2>
    <p>Microfone do iPhone · {time} · {duration} s</p>
    <RecordingPlayer key={session.id} id={session.id} label="Ouvir som do motor" />
    <small>M4A · {sampleRate.toLocaleString('pt-BR')} Hz · Somente neste iPhone</small>
    {interrupted && <p role="status">O microfone parou antes do fim da leitura. O trecho disponível foi salvo.</p>}
  </section>
}

interface MicOptions {
  enabled: boolean
  disabled: boolean
  onEnable: (enabled: boolean) => void
  onTesting: (active: boolean) => void
}

export function MicSetup({ enabled, disabled, onEnable, onTesting }: MicOptions) {
  const [preview, setPreview] = useState('')
  const [recording, setRecording] = useState(false)
  const [message, setMessage] = useState('')
  const task = useRef<AbortController | null>(null)
  useEffect(() => () => { task.current?.abort() }, [])
  useEffect(() => () => { if (preview) void discardAudio(preview) }, [preview])

  async function testMic() {
    if (task.current) return
    const current = new AbortController()
    const id = newId()
    task.current = current
    onTesting(true)
    setPreview('')
    setMessage('')
    try {
      await authorizeMic()
      if (current.signal.aborted || document.hidden) return
      const elapsed = new AbortController()
      const finish = await beginRecording(id, true, () => elapsed.abort())
      setRecording(true)
      if (!current.signal.aborted) {
        current.signal.addEventListener('abort', () => elapsed.abort(), { once: true })
        await pause(5000, elapsed.signal).catch(() => {})
      }
      const clip = await finish(!current.signal.aborted)
      if (current.signal.aborted) {
        if (clip) await discardAudio(id)
      } else if (clip) setPreview(id)
      else setMessage('Não foi possível gravar o teste.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível testar o microfone.')
    } finally {
      task.current = null
      setRecording(false)
      onTesting(false)
    }
  }

  return <section className="card engine-sound">
    <label className="ck-confirm">
      <input type="checkbox" checked={enabled} disabled={disabled || recording}
        onChange={e => { setPreview(''); setMessage(''); onEnable(e.target.checked) }} />
      <strong>Gravar som do motor</strong>
    </label>
    <p>{enabled
      ? 'O microfone do iPhone liga junto com a leitura e desliga ao terminar. O som fica neste check-up. Evite conversas na cabine.'
      : 'Este check-up vai registrar apenas os dados do OBD2.'}</p>
    {enabled && <>
      {recording
        ? <button className="mic-trial mic-live" onClick={() => task.current?.abort()}>
          <Square size={15} fill="currentColor" /> Gravando teste · Cancelar
        </button>
        : <button className="mic-trial" disabled={disabled} onClick={testMic}>
          <Mic size={17} /> Testar microfone por 5 s
        </button>}
      {preview && <>
        <RecordingPlayer key={preview} id={preview} label="Ouvir teste do microfone" />
        <small>O teste é temporário e será apagado ao sair desta tela.</small>
      </>}
      {message && <p role="alert">{message}</p>}
    </>}
  </section>
}
