import { Capacitor } from '@capacitor/core'
import type { Vehicle, Maintenance, Session, EngineClip } from '../types'

export interface Garage {
  vehicles: Vehicle[]
  selectedId: string | null
  sessions: Session[]
  services: Maintenance[]
}

export type Change = {
  vehicle?: Vehicle
  selectedId?: string
  session?: Session
  service?: Maintenance
}

type Row = { key: string; payload: string }
interface Records {
  all: () => Promise<Row[]>
  put: (rows: Row[]) => Promise<void>
}

async function nativeRecords(): Promise<Records> {
  const { CapacitorSQLite, SQLiteConnection } = await import('@capacitor-community/sqlite')
  const connection = new SQLiteConnection(CapacitorSQLite)
  await connection.checkConnectionsConsistency()
  const db = await connection.createConnection(garageDatabase, false, 'no-encryption', 1, false)
  await db.open()
  await db.execute('CREATE TABLE IF NOT EXISTS garage (key TEXT PRIMARY KEY, payload TEXT NOT NULL);')
  return {
    async all() {
      const result = await db.query('SELECT key, payload FROM garage;')
      return result.values ?? []
    },
    async put(rows) {
      // One transaction, including the odometer change for a newly recorded service.
      await db.executeSet(rows.map(row => ({
        statement: 'INSERT OR REPLACE INTO garage (key,payload) VALUES (?,?)',
        values: [row.key, row.payload],
      })), true)
    },
  }
}

// The Mac preview exercises the same record format without a native bridge.
function browserRecords(): Promise<Records> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('vigia', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('garage', { keyPath: 'key' })
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      db.onversionchange = () => db.close()
      resolve({
        all: () => new Promise((done, fail) => {
          const request = db.transaction('garage').objectStore('garage').getAll()
          request.onsuccess = () => done(request.result)
          request.onerror = () => fail(request.error)
        }),
        put: rows => new Promise((done, fail) => {
          const tx = db.transaction('garage', 'readwrite')
          tx.oncomplete = () => done()
          tx.onabort = () => fail(tx.error)
          const store = tx.objectStore('garage')
          rows.forEach(row => store.put(row))
        }),
      })
    }
  })
}

function upsert<T extends { id: string }>(items: T[], item?: T) {
  if (!item) return items
  if (items.some(row => row.id === item.id)) return items.map(row => row.id === item.id ? item : row)
  return [item, ...items]
}

export function applyChange(garage: Garage, change: Change): Garage {
  return {
    selectedId: change.selectedId ?? garage.selectedId,
    vehicles: upsert(garage.vehicles, change.vehicle),
    sessions: upsert(garage.sessions, change.session),
    services: upsert(garage.services, change.service),
  }
}

// The separate on-device test bundle never opens the driver's garage.
export const garageDatabase = import.meta.env?.MODE === 'device-test' ? 'vigiatest' : 'vigia'
let database: Promise<Records> | undefined
function openDatabase() {
  return database ??= Capacitor.isNativePlatform() ? nativeRecords() : browserRecords()
}

export async function loadGarage(): Promise<Garage> {
  const records = await openDatabase()
  const garage: Garage = { selectedId: null, vehicles: [], sessions: [], services: [] }
  for (const row of await records.all()) {
    const value = JSON.parse(row.payload)
    switch (row.key.split(':')[0]) {
      case 'selectedId': garage.selectedId = value; break
      case 'vehicle': garage.vehicles.push(value); break
      case 'session': garage.sessions.push(value); break
      case 'service': garage.services.push(value); break
    }
  }
  garage.vehicles.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  garage.sessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  garage.services.sort((a, b) => b.date.localeCompare(a.date))
  return garage
}

export async function saveChange(change: Change) {
  const rows = Object.entries(change).map(([kind, value]) => ({
    key: typeof value === 'string' ? kind : kind + ':' + value.id,
    payload: JSON.stringify(value),
  }))
  const records = await openDatabase()
  await records.put(rows)
}

// Audio-only captures and inspection notes never enter OBD comparisons.
export type SoundRecord = { id:string;vehicleId:string;audio:EngineClip }
export async function saveSound(record:SoundRecord) {
  const db=await openDatabase()
  await db.put([{key:'sound:'+record.id,payload:JSON.stringify(record)}])
}
export async function loadSounds() {
  const db=await openDatabase()
  return (await db.all()).filter(r=>r.key.startsWith('sound:')).map(r=>JSON.parse(r.payload) as SoundRecord)
    .sort((a,b)=>b.audio.startedMs-a.audio.startedMs)
}
export async function loadBeltMark(id:string) {
  const row=(await (await openDatabase()).all()).find(r=>r.key==='belt:'+id)
  const mark=row?JSON.parse(row.payload):undefined
  return typeof mark==='number' && mark>=0 && mark<=100 ? mark : undefined
}
export async function saveBeltMark(id:string,mark?:number) {
  await (await openDatabase()).put([{key:'belt:'+id,payload:JSON.stringify(mark??null)}])
}

// RPM-only captures never enter the diagnostic comparisons or maintenance rules.
export async function saveRun(session: Session) {
  const records = await openDatabase()
  await records.put([{ key: 'rpm:' + session.id, payload: JSON.stringify(session) }])
}

export async function loadRuns(vehicleId: string): Promise<Session[]> {
  const records = await (await openDatabase()).all()
  return records.filter(r => r.key.startsWith('rpm:')).map(r => JSON.parse(r.payload) as Session)
    .filter(s => s.vehicleId === vehicleId).sort((a,b) => b.startedAt.localeCompare(a.startedAt))
}
