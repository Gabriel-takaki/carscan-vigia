import {
  BoxGeometry, CatmullRomCurve3, CylinderGeometry, Group, Mesh, MeshStandardMaterial,
  SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type BufferGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const systems = {
  motor: 'Motor', lubrificacao: 'Lubrificação', admissao: 'Admissão de ar',
  combustivel: 'Combustível', escape: 'Escapamento', arrefecimento: 'Arrefecimento',
  eletrica: 'Elétrica e ignição', sensores: 'Sensores', transmissao: 'Transmissão',
  suspensao: 'Suspensão', direcao: 'Direção', freios: 'Freios', rodas: 'Rodas e pneus',
  climatizacao: 'Climatização', iluminacao: 'Iluminação', carroceria: 'Carroceria',
  cabine: 'Cabine e segurança',
}
export const variants = {
  geral: 'Referência geral', tsi: 'TSI', mpi: 'MPI', manual: 'Câmbio manual',
  auto: 'Câmbio automático', opcional: 'Conforme a versão',
}

export type System = keyof typeof systems
export type Variant = keyof typeof variants
export type Point = [number, number, number]
export type Axis = 'x' | 'y' | 'z'

const finishes = {
  metal: [0x8a9ba7, .63, .34], light: [0xd6e0e4, .64, .29], dark: [0x354752, .46, .42],
  black: [0x1d292f, .05, .73], teal: [0x0cb899, .36, .32], gold: [0xc2904c, .68, .34],
  red: [0xe35340, .26, .31], blue: [0x4685c3, .34, .31], white: [0xf2f6f6, .09, .36],
  glass: [0x70bbc6, .33, .15],
} as const
export type Color = keyof typeof finishes | number

export class Kit {
  readonly root = new Group()
  private materials = new Map<Color, MeshStandardMaterial>()
  mat(name: Color) {
    let material = this.materials.get(name)
    if (!material) {
      const [color, metalness, roughness] = typeof name === 'number' ? [name, .27, .4] : finishes[name]
      material = new MeshStandardMaterial({ color, metalness, roughness })
      material.name = String(name)
      if (name === 'glass') {
        material.transparent = true
        material.opacity = .63
        material.depthWrite = false
      }
      this.materials.set(name, material)
    }
    return material
  }
  private put<T extends BufferGeometry>(geo: T, color: Color, at: Point) {
    const mesh = new Mesh(geo, this.mat(color))
    mesh.position.fromArray(at)
    this.root.add(mesh)
    return mesh
  }
  box(color: Color, size: Point, at: Point, radius = 0) {
    return this.put(radius ? new RoundedBoxGeometry(...size, 2, radius) : new BoxGeometry(...size), color, at)
  }
  cyl(color: Color, radius: number, length: number, at: Point, axis: Axis = 'y', sides = 32, top = radius) {
    const mesh = this.put(new CylinderGeometry(top, radius, length, sides), color, at)
    if (axis === 'x') mesh.rotation.z = -Math.PI / 2
    if (axis === 'z') mesh.rotation.x = Math.PI / 2
    return mesh
  }
  ring(color: Color, radius: number, tube: number, at: Point, axis: Axis = 'z') {
    const mesh = this.put(new TorusGeometry(radius, tube, 10, 48), color, at)
    if (axis === 'x') mesh.rotation.y = Math.PI / 2
    if (axis === 'y') mesh.rotation.x = Math.PI / 2
    return mesh
  }
  pipe(color: Color, radius: number, path: Point[]) {
    const spline = new CatmullRomCurve3(path.map(v => new Vector3(...v)))
    return this.put(new TubeGeometry(spline, Math.min(180, Math.max(16, path.length * 5)), radius, 12, false), color, [0, 0, 0])
  }
  ball(color: Color, radius: number, at: Point) {
    return this.put(new SphereGeometry(radius, 32, 20), color, at)
  }
  bolt(at: Point, axis: Axis = 'y', radius = .06) {
    return this.cyl('light', radius, radius * .98, at, axis, 6)
  }
}

export function part(id: string, name: string, system: System, location: string, description: string,
                     variant: Variant, build: (kit: Kit) => void) {
  return { id, name, system, location, description, variant, build }
}
export type Part = ReturnType<typeof part>
export function modelFor(piece: Part) {
  const kit = new Kit()
  kit.root.name = piece.name
  kit.root.userData = { id: piece.id, system: systems[piece.system], applicability: variants[piece.variant],
    note: 'Modelo didático sem escala. Confira a configuração do veículo.' }
  piece.build(kit)
  kit.root.updateMatrixWorld(true)
  return kit.root
}
export function disposeModel(root: Group) {
  const materials = new Set<MeshStandardMaterial>()
  root.traverse(node => {
    if (!(node instanceof Mesh)) return
    node.geometry.dispose()
    for (const material of [node.material].flat()) materials.add(material)
  })
  for (const material of materials) material.dispose()
  root.clear()
}
