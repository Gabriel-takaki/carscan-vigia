import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizePlate, validPlate } from './photos'
import { applyChange, type Garage } from './storage'
import type { Vehicle, Maintenance } from '../types'

test('placas antigas e Mercosul passam pela mesma validação na foto e no teclado', () => {
  assert.equal(normalizePlate(' abc-1D23 '), 'ABC1D23')
  assert.ok(validPlate('abc 1234'))
  assert.ok(validPlate('ABC1d23'))
  for (const text of ['ABC123', 'AB11234', 'ABCA123', 'ABC12345', 'Placa ABC1234', '']) {
    assert.equal(validPlate(text), false)
  }
})

test('registrar e reenviar o serviço atualiza apenas o carro indicado, uma vez', () => {
  const car: Vehicle = {
    id: 'a', make: 'Volkswagen', model: 'Polo', fuel: 'Flex', year: 2026, engine: '1.0',
    createdAt: '2026-08-05T00:00:00Z', usage: 'unknown', onboardingStep: 1, survey: { symptoms: [] }, mileage: 10,
  }
  const before: Garage = { selectedId: car.id, vehicles: [car, { ...car, id: 'b' }], sessions: [], services: [] }
  const service: Maintenance = { id: 's', type: 'oil', date: '2026-08-06', vehicleId: car.id, description: 'Óleo', mileage: 20 }
  const change = { vehicle: { ...car, mileage: 20 }, service }
  const after = applyChange(applyChange(before, change), change)
  assert.equal(after.services.length, 1)
  assert.deepEqual(after.vehicles.map(v => v.mileage), [20, 10])
  assert.equal(before.vehicles[0].mileage, 10)
  assert.equal(applyChange(after, { selectedId: 'b' }).selectedId, 'b')
})
