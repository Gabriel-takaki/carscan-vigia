import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import type { EngineClip, Session } from '../types'
import { loadSounds } from './storage'

interface Microphone {
  authorize(): Promise<{ allowed: boolean }>
  begin(options: { id: string; preview: boolean }): Promise<void>
  finish(options: { id: string; keep: boolean }): Promise<EngineClip | undefined>
  addListener(event: 'stopped', handler: (event: { id: string }) => void): Promise<PluginListenerHandle>
}

const microphone = registerPlugin<Microphone>('EngineAudio')
export const hasMicrophone = Capacitor.getPlatform() === 'ios' && import.meta.env?.MODE !== 'device-test'
const folder = 'VigiaAudio'
const directory = Directory.LibraryNoCloud
const validName = /^[a-f0-9-]{32,36}\.m4a$/i
function location(id: string) {
  if (!validName.test(id + '.m4a')) throw new Error('Identificador de áudio inválido.')
  return { path: folder + '/' + id + '.m4a', directory }
}

export async function authorizeMic() {
  if (!hasMicrophone) throw new Error('O microfone está disponível no app instalado no iPhone.')
  if (!(await microphone.authorize()).allowed) {
    throw new Error('Permita o microfone em Ajustes → Privacidade e Segurança → Microfone ou desmarque “Gravar som do motor” para ler só o OBD2.')
  }
}

export async function beginRecording(id: string, preview: boolean, onStopped: () => void) {
  const listener = await microphone.addListener('stopped', event => {
    if (event.id === id) onStopped()
  })
  try {
    await microphone.begin({ id, preview })
  } catch (error) {
    await listener.remove().catch(() => {})
    throw error
  }
  return async (keep: boolean) => {
    try {
      return await microphone.finish({ id, keep })
    } finally {
      await listener.remove().catch(() => {})
    }
  }
}

export async function recordingURL(id: string) {
  const { uri } = await Filesystem.getUri(location(id))
  return Capacitor.convertFileSrc(uri)
}

export async function recordingBytes(id: string) {
  const {data}=await Filesystem.readFile(location(id))
  if(typeof data!=='string')return data.arrayBuffer()
  const decoded=atob(data)
  return Uint8Array.from(decoded,c=>c.charCodeAt(0)).buffer
}

export async function discardAudio(id: string) {
  await Filesystem.deleteFile(location(id)).catch(() => {})
}

// Run once, only after a successful read of the driver's database. If iOS killed
// the process mid-recording, the uncommitted file will have no matching session.
export async function removeOrphans(sessions: Session[]) {
  if (!hasMicrophone) return
  const known = new Set(sessions.filter(s => s.mode === 'real' && s.audio).map(s => s.id + '.m4a'))
  for (const record of await loadSounds()) known.add(record.id+'.m4a')
  const { files } = await Filesystem.readdir({ directory, path: folder })
  for (const file of files) {
    if (file.type === 'file' && validName.test(file.name) && !known.has(file.name)) {
      await discardAudio(file.name.slice(0, -4))
    }
  }
}
