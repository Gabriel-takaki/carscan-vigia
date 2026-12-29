import { motor } from './motor'
import { chassi } from './chassi'
import { sistemas } from './sistemas'
import { carroceria } from './carroceria'
import { systems, variants, type Part, type System, type Variant } from './kit'

const order = Object.keys(systems)
export const catalog: Part[] = [...motor, ...sistemas, ...chassi, ...carroceria]
  .sort((a, b) => order.indexOf(a.system) - order.indexOf(b.system))

export const configurations = {
  all: 'Todas as versões', mpi: 'MPI · manual', tsi: 'TSI · manual', auto: 'TSI · automático',
}
export type Config = keyof typeof configurations
const includes: Record<Config, Variant[]> = {
  all: [], mpi: ['mpi', 'manual'], tsi: ['tsi', 'manual'], auto: ['tsi', 'auto'],
}
export function matchesConfig(variant: Variant, config: Config) {
  return config === 'all' || variant === 'geral' || variant === 'opcional' || includes[config].includes(variant)
}
export const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim()
const keywords = new Map(catalog.map(p => [p.id, normalize(
  [p.name, p.id, systems[p.system], variants[p.variant], p.location, p.description].join(' '))]))
export function filterCatalog(query: string, system: System | 'all', config: Config) {
  const terms = normalize(query).split(' ')
  return catalog.filter(p => (system === 'all' || p.system === system)
    && matchesConfig(p.variant, config) && terms.every(term => keywords.get(p.id)!.includes(term)))
}

export function numberOf(p: Part) {
  return String(catalog.indexOf(p) + 1).padStart(3, '0')
}
export function displayVariant(p: Part) {
  if (p.variant === 'geral') return 'Uso geral'
  if (p.variant === 'opcional') return 'Varia por versão'
  return variants[p.variant]
}
