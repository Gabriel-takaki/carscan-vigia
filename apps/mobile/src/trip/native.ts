import { Capacitor, registerPlugin } from '@capacitor/core'
import { parseChunk, type Key, type Series, type Trip } from './analysis'

export interface TripState {
  busy: boolean; message: string; vehicle: string; label: string
  elapsed: number; gps: boolean; obd: boolean; trip?: Trip; open?: boolean; simulator?: boolean
  recent: Partial<Record<Key, [number,number][]>>
}
export const available = Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('VigiaTrip')
export const native = registerPlugin<{
  state(): Promise<TripState>
  begin(options: { vehicle: string; label: string; gps: boolean; adapter?: string; parked: boolean }): Promise<TripState>
  finish(): Promise<TripState>
  history(): Promise<{ trips: Trip[] }>
  read(options: { id: string; offset: number }): Promise<{csv: string; next: number}>
  share(options:{ id: string }): Promise<void>
}>('VigiaTrip')

export async function readTrip(id: string) {
  const series: Series = {}
  let offset = 0
  do {
    const page = await native.read({ id, offset })
    parseChunk(series, page.csv)
    if (page.next && page.next <= offset) throw Error('O arquivo de viagem está incompleto.')
    offset = page.next
  } while (offset)
  return series
}
