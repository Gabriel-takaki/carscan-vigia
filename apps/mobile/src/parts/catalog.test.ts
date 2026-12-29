import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Mesh } from 'three'
import { catalog, filterCatalog } from '../../polo-3d/catalog'
import { disposeModel, modelFor, systems, variants } from '../../polo-3d/kit'
import index from '../../polo-3d/pecas.json'

test('todas as peças têm uma miniatura, um ID único e informações de localização e função', () => {
  const ids = catalog.map(p => p.id)
  assert.deepEqual(ids, index.ids)
  assert.equal(new Set(ids).size, ids.length)
  assert.deepEqual(new Set(catalog.map(p => p.system)), new Set(Object.keys(systems)))
  for (const p of catalog) {
    assert.match(p.id, /^[a-z0-9-]+$/)
    assert.ok(p.name && p.location && p.description && variants[p.variant])
  }
  for (const id of ['bloco-motor', 'coletor-admissao', 'caixa-filtro-ar', 'bico-injetor']) assert.ok(ids.includes(id))
})

test('cada modelo possui geometria tridimensional válida, com custo limitado no iPhone', () => {
  for (const p of catalog) {
    const group = modelFor(p)
    let count = 0
    group.traverse(node => {
      if (!(node instanceof Mesh)) return
      count++
      for (const key of ['position','normal']) {
        const values = node.geometry.getAttribute(key).array
        assert.ok(values.length && values.every(Number.isFinite), p.id)
      }
      const normals = node.geometry.getAttribute('normal').array
      for (let i = 0; i < normals.length; i += 3) {
        const length = Math.hypot(normals[i], normals[i+1], normals[i+2])
        assert.ok(Math.abs(length - 1) < 0.0005, p.id)
      }
    })
    assert.ok(count > 0 && count <= 150, p.id)
    const bounds = new Box3().setFromObject(group, true)
    assert.ok(bounds.max.toArray().every((v,i) => Number.isFinite(v) && v > bounds.min.getComponent(i)), p.id)
    disposeModel(group)
    assert.equal(group.children.length, 0)
  }
})

test('busca sem acento e filtros distinguem motor, transmissão e opcionais', () => {
  assert.ok(filterCatalog('oleo', 'lubrificacao', 'all').some(p => p.id === 'filtro-oleo'))
  assert.ok(filterCatalog('coletor admissao', 'admissao', 'all').some(p => p.id === 'coletor-admissao'))
  assert.ok(!filterCatalog('turbocompressor','all','mpi').length)
  assert.ok(filterCatalog('intercooler', 'admissao', 'tsi').length)
  assert.ok(filterCatalog('cambio automatico', 'transmissao', 'auto').length)
  assert.ok(!filterCatalog('disco embreagem', 'transmissao', 'auto').length)
  assert.ok(!filterCatalog('conversor torque', 'transmissao', 'tsi').length)
  assert.ok(!filterCatalog('naoexistente','all','all').length)
})
