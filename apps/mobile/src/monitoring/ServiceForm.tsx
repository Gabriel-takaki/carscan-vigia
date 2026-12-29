import { newId } from '../data/id'
import { useRef, useState, type FormEvent } from 'react'
import { Check, Plus, Wrench } from 'lucide-react'
import type { Maintenance, TrackingProps } from '../types'
import { localDay, serviceNames, validateService } from './maintenance'

export function ServiceForm({ vehicle, services, onService, mode }: TrackingProps) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState('')
  const [type, setType] = useState<Maintenance['type']>('oil')
  const inFlight = useRef(false)

  if (mode !== 'real') return null

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    const data = new FormData(event.currentTarget)
    const mileage = String(data.get('mileage')).trim()
    const description = String(data.get('description')).trim()
    const item: Maintenance = {
      id: newId(),
      type,
      vehicleId: vehicle.id,
      date: String(data.get('date')),
      mileage: mileage ? Number(mileage) : undefined,
      description: description || (type === 'other' ? '' : serviceNames[type]),
    }
    const issue = validateService(vehicle, services, item)
    if (issue) {
      setError(issue)
      return
    }
    inFlight.current = true
    setSaving(true)
    setError('')
    try {
      await onService(item)
      setSaved('Manutenção registrada no histórico de ' + vehicle.model + '.')
      setOpen(false)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Falha ao salvar. Confira o espaço disponível e tente novamente.')
    } finally {
      setSaving(false)
      inFlight.current = false
    }
  }

  if (!open) {
    return (
      <div className="mon-service">
        <button className="btn secondary" onClick={() => {
          setType('oil')
          setSaved('')
          setError('')
          setOpen(true)
        }}><Plus size={18} /> Registrar manutenção</button>
        {saved && <p className="mon-confirm" role="status"><Check size={16} /> {saved}</p>}
      </div>
    )
  }

  return (
    <form className="card stack mon-service" onSubmit={submit}>
      <h2><Wrench size={19} /> Serviço realizado</h2>
      <label className="field">Tipo de manutenção
        <select value={type} onChange={event => setType(event.target.value as Maintenance['type'])}>
          {Object.entries(serviceNames).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      <label className="field">Data do serviço
        <input type="date" name="date" required max={localDay()} defaultValue={localDay()} />
      </label>
      <label className="field">Quilometragem no serviço (opcional)
        <input name="mileage" inputMode="numeric" maxLength={8} pattern="[0-9]*" placeholder="Em km" />
      </label>
      <label className="field">{type === 'other' ? 'Serviço realizado' : 'Observações (opcional)'}
        <input name="description" maxLength={180} required={type === 'other'} placeholder={type === 'other' ? 'Ex. troca das pastilhas' : 'Ex. nome da oficina'} />
      </label>
      {error && <p role="alert" className="mon-error">{error}</p>}
      <div className="mon-actions">
        <button type="button" className="btn secondary" onClick={() => setOpen(false)} disabled={saving}>Cancelar</button>
        <button className="btn primary" type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar serviço'}</button>
      </div>
    </form>
  )
}
