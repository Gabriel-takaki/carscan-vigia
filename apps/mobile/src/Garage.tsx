import { newId } from './data/id'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Capacitor } from '@capacitor/core'
import { ArrowRight, Camera, Check, ChevronRight, CirclePlus, Pencil, ScanLine, X } from 'lucide-react'
import type { Vehicle } from './types'
import { isPolo2026 } from './monitoring/maintenance'
import { compressImage, getPhotoUrl, normalizePlate, recognizePlate, validPlate } from './data/photos'

export function VehiclePhoto({ photo }: { photo?: string }) {
  const [loaded, setLoaded] = useState<{ key: string; url: string }>()
  useEffect(() => {
    if (!photo) return
    let active = true
    getPhotoUrl(photo).then(url => {
      if (active) setLoaded({ key: photo, url })
    }).catch(() => setLoaded(undefined))
    return () => { active = false }
  }, [photo])
  const url = loaded && loaded.key === photo ? loaded.url : './vigia.webp'
  return <img src={url} onError={() => setLoaded(undefined)} alt={url === './vigia.webp' ? 'Ilustração de veículo' : 'Foto do veículo'} />
}

export function GarageList({ vehicles, selectedId, select, edit, add }: {
  vehicles: Vehicle[]
  selectedId: string
  select: (id: string) => void
  edit: (id: string) => void
  add: () => void
}) {
  return <div className="stack">
    <h1>Minha garagem</h1>
    {vehicles.map(car => <article className={'garage-car card' + (selectedId === car.id ? ' active' : '')} key={car.id}>
      <button className="select-car" onClick={() => select(car.id)}>
        <VehiclePhoto photo={car.photo} />
        <span>
          <small>{car.make} · {car.year}</small>
          <strong>{car.model}</strong>
          <small>{car.mileage.toLocaleString('pt-BR')} km{car.plate && ' · ' + car.plate}</small>
        </span>
        <ChevronRight size={20}/>
      </button>
      <div className="row">
        {selectedId === car.id ? <span className="chosen"><Check size={16}/> Selecionado</span> :
          <button className="text-btn" onClick={() => select(car.id)}>Selecionar</button>}
        <button className="text-btn" aria-label={'Editar ' + car.model} onClick={() => edit(car.id)}><Pencil size={15}/> Editar</button>
      </div>
    </article>)}
    <button className="btn primary" onClick={add}><CirclePlus size={20}/> Adicionar veículo</button>
  </div>
}

const fuels = ['Flex', 'Gasolina', 'Etanol', 'Diesel', 'Híbrido', 'Elétrico', 'GNV', 'Outro']
const makes = ['Volkswagen', 'Fiat', 'Chevrolet', 'Toyota', 'Honda', 'Hyundai', 'Renault', 'Jeep', 'BYD', 'Ford', 'Nissan', 'Peugeot', 'Citroën', 'Audi', 'BMW', 'Mitsubishi']
const maxYear = new Date().getFullYear() + 1

// Optional provider. The installed POC never sends a plate or image off-device.
export type PlateLookup = (plate: string) => Promise<Pick<Vehicle, 'make' | 'model' | 'year'> | null>

export function VehicleForm({ vehicle, vehicles, minimumKm, save, lookup }: {
  lookup?: PlateLookup
  vehicle?: Vehicle
  vehicles: Vehicle[]
  minimumKm: number
  save: (vehicle: Vehicle) => Promise<void>
}) {
  const [photo, setPhoto] = useState(vehicle?.photo)
  const [plate, setPlate] = useState(vehicle?.plate ?? '')
  const [suggestion, setSuggestion] = useState('')
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [make, setMake] = useState(vehicle?.make ?? '')
  const [model, setModel] = useState(vehicle?.model ?? '')
  const [year, setYear] = useState(vehicle?.year.toString() ?? '')
  const inFlight = useRef(false)
  const polo = isPolo2026({ make, model, year: Number(year) })

  async function prefill() {
    if (!lookup || inFlight.current || !validPlate(plate)) return
    inFlight.current = true
    setPending('Consultando placa…')
    setError('')
    try {
      const match = await lookup(normalizePlate(plate))
      if (!match) return setError('Veículo não localizado. Preencha os campos manualmente.')
      setMake(match.make)
      setModel(match.model)
      setYear(String(match.year))
    } catch {
      setError('Consulta indisponível. Continue o cadastro manual.')
    } finally {
      inFlight.current = false
      setPending('')
    }
  }

  async function pick(file?: File, readPlate = false) {
    if (!file || inFlight.current) return
    if (readPlate) setSuggestion('')
    inFlight.current = true
    setPending(readPlate ? 'Lendo placa…' : 'Preparando imagem…')
    setError('')
    try {
      if (readPlate) {
        const candidate = await recognizePlate(file)
        setSuggestion(candidate ?? '')
        if (!candidate) setError('A placa ficou ilegível. Digite os caracteres ou tente outra foto.')
      } else {
        setPhoto(await compressImage(file))
      }
    } catch {
      setError('Não foi possível abrir a imagem. Tente outra ou continue o cadastro manual.')
    } finally {
      inFlight.current = false
      setPending('')
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    const data = new FormData(event.currentTarget)
    const field = (name: string) => String(data.get(name) ?? '').trim()
    const mileage = Number(field('mileage'))
    const normalized = normalizePlate(plate)
    if (!make.trim() || !model.trim()) return setError('Preencha a marca e o modelo.')
    if (!/^\d{4}$/.test(year) || Number(year) < 1886 || Number(year) > maxYear) {
      return setError('Confira o ano do modelo.')
    }
    if (!Number.isSafeInteger(mileage) || mileage < minimumKm || !/^\d+$/.test(field('mileage'))) {
      return setError('Informe a quilometragem em números inteiros, a partir de ' + minimumKm.toLocaleString('pt-BR') + ' km.')
    }
    if (normalized && !validPlate(normalized)) return setError('Confira a placa. Use o formato ABC1234 ou ABC1D23.')
    if (normalized && vehicles.some(car => car.plate === normalized && car.id !== vehicle?.id)) {
      return setError('Esta placa já está na sua garagem.')
    }
    inFlight.current = true
    setError('')
    setPending('Salvando…')
    try {
      await save({
        id: vehicle?.id ?? newId(), createdAt: vehicle?.createdAt ?? new Date().toISOString(),
        make: make.trim(), model: model.trim(), year: Number(year),
        engine: field('engine'), mileage, plate: normalized || undefined, fuel: field('fuel'),
        photo, survey: vehicle?.survey ?? { symptoms: [] }, onboardingStep: vehicle?.onboardingStep ?? 0,
        usage: (field('usage') || 'unknown') as Vehicle['usage'],
      })
    } catch {
      setError('Não foi possível salvar o veículo. Confira o espaço disponível e tente de novo.')
    } finally {
      inFlight.current = false
      setPending('')
    }
  }

  return <form className="stack vehicle-form" onSubmit={submit}>
    <h1>{vehicle ? 'Editar veículo' : 'Adicionar veículo'}</h1>
    <div className="photo-picker">
      <label>
        <span>{photo ? <VehiclePhoto photo={photo}/> : <Camera size={25}/>}</span>
        <strong>{photo ? 'Trocar foto' : 'Foto do veículo'}<small>{photo ? 'Escolha outra imagem' : 'Opcional'}</small></strong>
        <input type="file" accept="image/*" disabled={!!pending} onChange={e => {
          void pick(e.target.files?.[0])
          e.target.value = ''
        }}/>
      </label>
      {photo && <button type="button" className="icon-btn" aria-label="Remover foto" disabled={!!pending} onClick={() => setPhoto(undefined)}><X size={20}/></button>}
    </div>
    <div className="field-pair">
      <label className="field">Marca
        <input list="makes" autoComplete="off" maxLength={50} placeholder="Volkswagen" required value={make} onChange={e => setMake(e.target.value)}/>
        <datalist id="makes">{makes.map(m => <option key={m} value={m}/>)}</datalist>
      </label>
      <label className="field">Modelo
        <input placeholder="Polo" maxLength={50} required value={model} onChange={e => setModel(e.target.value)}/>
      </label>
      <label className="field">Ano do modelo
        <input inputMode="numeric" maxLength={4} placeholder="2026" required value={year} onChange={e => setYear(e.target.value)}/>
      </label>
      <label className="field">Motorização
        <input name="engine" placeholder="Ex. 1.0 TSI" maxLength={60} defaultValue={vehicle?.engine}/>
      </label>
      <label className="field">Combustível
        <select name="fuel" required defaultValue={vehicle?.fuel || ''}>
          <option value="" disabled>Selecione</option>
          {fuels.map(f => <option key={f}>{f}</option>)}
        </select>
      </label>
      <label className="field">Quilometragem
        <span className="km-field"><input name="mileage" required inputMode="numeric" maxLength={8} placeholder="0" defaultValue={vehicle?.mileage}/><span>km</span></span>
      </label>
    </div>
    {polo && <label className="field">Uso segundo o manual
      <select name="usage" defaultValue={vehicle?.usage ?? 'unknown'}>
        <option value="unknown">Não sei informar</option>
        <option value="normal">Normal</option>
        <option value="severe">Severo</option>
      </select>
    </label>}
    <div className="plate-group">
      <label className="field">Placa (opcional)
        <input autoCapitalize="characters" autoComplete="off" maxLength={9} placeholder="ABC1D23" value={plate} disabled={!!pending} onChange={e => setPlate(e.target.value.toUpperCase())}/>
      </label>
      {Capacitor.getPlatform() === 'ios' && <label className="plate-scan btn secondary">
        <ScanLine size={19}/> Ler placa
        <input type="file" accept="image/*" capture="environment" disabled={!!pending} onChange={e => {
          void pick(e.target.files?.[0], true)
          e.target.value = ''
        }}/>
      </label>}
    </div>
    {suggestion && <div className="row card">
      <strong>{suggestion}</strong>
      <button className="text-btn" type="button" onClick={() => { setPlate(suggestion); setSuggestion('') }}>Usar placa</button>
      <button className="icon-btn" type="button" aria-label="Descartar leitura" onClick={() => setSuggestion('')}><X size={18}/></button>
    </div>}
    {lookup && <button className="btn secondary" type="button" onClick={prefill} disabled={!!pending || !validPlate(plate)}>
      Consultar placa e preencher marca, modelo e ano
    </button>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="btn primary" type="submit" disabled={!!pending}>
      {pending || (vehicle ? 'Salvar alterações' : 'Cadastrar veículo')} <ArrowRight size={18}/>
    </button>
  </form>
}
