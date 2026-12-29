import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Box3 } from 'three'
import { catalog, numberOf } from '../catalog.ts'
import { systems, variants } from '../kit.ts'
import { glb } from '../glb.ts'

// GLTFExporter uses this browser API for packing binary buffers without textures.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(buffer => { this.result = buffer; this.onloadend() })
  }
}
const output = resolve('dist-polo')
const modelPath = resolve(output, 'modelos')
await mkdir(modelPath, { recursive: true })
const csv = [['Nº', 'Sistema', 'Peça ou conjunto', 'Aplicação', 'Localização típica', 'Função', 'Modelo 3D']]
const intro = [
  '# Polo brasileiro 2026 · Acervo de peças 3D', '',
  'Este guia reúne ' + catalog.length + ' peças e conjuntos em ' + Object.keys(systems).length + ' sistemas. Cada item tem uma ilustração 3D original, sem escala de fabricação. Os números servem para navegação interna.',
  '',
  'A versão, o motor, o câmbio e os opcionais mudam a aplicação e o desenho das peças. As posições são aproximadas. Confirme a configuração pelo manual e pelo chassi antes de comprar peças. Uma ilustração sozinha não identifica a causa de uma falha.',
  '',
  'O recorte considera os motores brasileiros 1.0 MPI e TSI, com as combinações de câmbio do ano-modelo 2026. [Manual Volkswagen do Polo 2026, dados técnicos](https://www.vw.com.br/idhub/content/dam/onehub_pkw/importers/br/literatura-de-bordo/manual-novo-polo/my26/26A_5B1_POL_66_Manual_de_instrucoes.pdf#page=251) · [Polo Track MPI](https://www.vw.com.br/pt/carros/polo-track.html)',
  '',
  'A representação do intercooler e dos canais de escape usa a arquitetura da família EA211 como referência. [Volkswagen, motor 1.0 TSI](https://www.volkswagen-newsroom.com/en/the-new-up-gti-2465/the-gti-engine-2481)',
]
const doc = [...intro]
const loader = new GLTFLoader()
const seen = new Set()
const metadata = []
for (const [id, title] of Object.entries(systems)) {
  const selection = catalog.filter(p => p.system === id)
  doc.push('', '## ' + title + ' (' + selection.length + ')', '', '| Nº | Componente | Aplicação | Localização típica | Função |', '|---|---|---|---|---|')
  await mkdir(resolve(modelPath, id), { recursive: true })
  for (const p of selection) {
    const num = numberOf(p)
    const path = 'modelos/' + id + '/' + p.id + '.glb'
    assert(!seen.has(p.id) && /^[a-z0-9-]+$/.test(p.id), p.id)
    seen.add(p.id)
    const row = [num, title, p.name, variants[p.variant], p.location, p.description, path]
    doc.push('| ' + [num, ...row.slice(2,6)].join(' | ') + ' |')
    csv.push(row)
    const binary = await glb(p)
    const { scene } = await loader.parseAsync(binary, '')
    const bounds = new Box3().setFromObject(scene, true)
    assert(!bounds.isEmpty() && [...bounds.min.toArray(), ...bounds.max.toArray()].every(Number.isFinite), p.id)
    const loaded = scene.children[0]
    assert.equal(loaded.userData.id, p.id)
    metadata.push({ ...p, number: num, path })
    await writeFile(resolve(output, path), new Uint8Array(binary))
  }
}
await writeFile(resolve(output, 'pecas.csv'), '\ufeff' + csv.map(row => row.map(s => '"' + s.replaceAll('"','""') + '"').join(';')).join('\r\n') + '\r\n')
await writeFile(resolve(output, 'pecas.json'), JSON.stringify(metadata, null, 2) + '\n')
await writeFile(resolve(output, 'PECAS.md'), doc.join('\n') + '\n')
console.log('Modelos exportados e reabertos com GLTFLoader:', seen.size)
