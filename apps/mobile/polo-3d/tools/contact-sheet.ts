import { studio } from '../studio'
import { catalog } from '../catalog'

export function sheet() {
  const resolution = 192
  const columns = 12
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = resolution
  const view = studio(canvas, true)
  const all = document.createElement('canvas')
  all.width = resolution * columns
  all.height = resolution * Math.ceil(catalog.length / columns)
  const ctx = all.getContext('2d', { willReadFrequently: true })!
  const ids = catalog.map(p => p.id)
  if (new Set(ids).size !== ids.length) throw Error('IDs duplicados no acervo')
  try {
    catalog.forEach((piece, i) => {
      view.show(piece)
      const x = i % columns * resolution
      const y = Math.floor(i / columns) * resolution
      ctx.drawImage(canvas, x, y)
      const pixels = ctx.getImageData(x, y, resolution, resolution).data
      let count = 0
      for (let offset = 3; offset < pixels.length; offset += 4) if (pixels[offset] > 64) count++
      if (count < 100) throw Error('Peça sem imagem: ' + piece.id)
    })
    return { image: all.toDataURL('image/webp', .86), index: { columns, ids } }
  } finally {
    view.dispose()
  }
}
