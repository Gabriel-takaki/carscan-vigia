import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { disposeModel, modelFor, type Part } from './kit'

export async function glb(piece: Part) {
  const model = modelFor(piece)
  try {
    const result = await new GLTFExporter().parseAsync(model, { binary: true })
    if (!(result instanceof ArrayBuffer)) throw Error('Falha na geração do modelo.')
    return result
  } finally {
    disposeModel(model)
  }
}
