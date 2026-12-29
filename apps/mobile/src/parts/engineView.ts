import {
  CatmullRomCurve3, CylinderGeometry, DirectionalLight, Group, HemisphereLight, Mesh,
  OrthographicCamera, PMREMGenerator, Scene, TubeGeometry, Vector3, WebGLRenderer,
  type MeshStandardMaterial,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { block, finish } from '../onboarding/models'
import { release } from '../onboarding/workshop'

export type Zone = 'intake' | 'manifold' | 'fuel'
type Point = [number, number, number]

// Original schematic of a three-cylinder engine. One material per selectable assembly.
function assemblies(root: Group) {
  const dark = finish(0x223238, .56, .22)
  const rubber = finish(0x17242a, .73)
  const steel = finish(0x97a8ad, .34, .66)
  const cast = finish(0x63787f, .53, .54)
  const trim = finish(0xc2d1d4, .3, .74)
  const intake = finish(0x627980, .45, .28)
  const fuel = finish(0x627980, .34, .46)
  const manifold = finish(0x627980, .47, .27)

  function cylinder(mat: MeshStandardMaterial, radius: number, length: number, at: Point,
                    axis: 'x' | 'y' | 'z' = 'y', sides = 36) {
    const mesh = new Mesh(new CylinderGeometry(radius, radius, length, sides), mat)
    mesh.position.set(...at)
    if (axis === 'x') mesh.rotation.z = Math.PI / 2
    if (axis === 'z') mesh.rotation.x = Math.PI / 2
    root.add(mesh)
    return mesh
  }
  function hose(mat: MeshStandardMaterial, radius: number, path: Point[]) {
    const curve = new CatmullRomCurve3(path.map(p => new Vector3(...p)))
    root.add(new Mesh(new TubeGeometry(curve, 32, radius, 14, false), mat))
  }
  // Sump, casting, head gasket, valve cover and ignition coils.
  block(root, dark, [2.05, .49, 1.23], [.44, -.97, -.23], .16)
  block(root, steel, [2.35, .09, 1.43], [.44, -.74, -.23], .04)
  block(root, cast, [2.23, 1.06, 1.32], [.44, -.22, -.23], .12)
  for (let i = 0; i < 7; i++) {
    block(root, steel, [.055, .95, 1.42], [-.52 + i * .32, -.23, -.23], .02)
  }
  block(root, rubber, [2.43, .065, 1.51], [.44, .29, -.23], .032)
  block(root, steel, [2.4, .43, 1.49], [.44, .52, -.23], .09)
  block(root, dark, [2.42, .31, 1.36], [.44, .875, -.28], .13)
  for (const z of [-.77, .21]) {
    block(root, cast, [2.18, .065, .065], [.44, 1.023, z], .025)
    for (const x of [-.54, .07, .81, 1.42]) cylinder(trim, .051, .07, [x, 1.07, z], 'y', 6)
  }
  for (const x of [-.25, .44, 1.13]) {
    cylinder(rubber, .22, .14, [x, 1.04, -.28])
    block(root, cast, [.36, .14, .37], [x, 1.15, -.28], .05)
    block(root, dark, [.19, .11, .2], [x, 1.15, -.53], .022)
    hose(rubber, .035, [[x, 1.15, -.6], [x, 1.12, -.83], [x + .08, .92, -1.12]])
  }
  // Pulley stack and belt on the exposed end.
  for (const [y, z, r] of [[-.42, -.21, .44], [.47, -.64, .31], [.47, .18, .31]]) {
    for (const [x, radius, material] of [[1.69, r, rubber], [1.82, r * .84, cast],
      [1.86, r * .55, dark], [1.91, r * .21, trim]] as const) {
      cylinder(material, radius, x === 1.69 ? .25 : .08, [x, y, z], 'x')
    }
  }
  for (const sign of [-1, 1]) {
    block(root, rubber, [.2, 1.03, .052], [1.69, .08, -.22 + sign * .7]).rotation.x = sign * .27
  }
  block(root, rubber, [.2, .052, .82], [1.69, .76, -.23])
  // Filter housing, intake duct and the clamps at the throttle body.
  block(root, dark, [1.05, .87, 1.32], [-1.71, -.12, -.33], .13)
  block(root, intake, [1.14, .34, 1.43], [-1.71, .42, -.33], .1)
  for (let i = 0; i < 7; i++) {
    block(root, intake, [.066, .09, 1.14], [-2.14 + i * .14, .6, -.33], .03)
  }
  hose(intake, .216, [[-1.71, .25, .26], [-1.71, .23, .78], [-1.53, .08, 1.1],
    [-1.16, -.09, 1.17], [-.57, -.09, 1.17]])
  for (const z of [.44, .53, .62, .71]) cylinder(intake, .242, .045, [-1.71, .24, z], 'z')
  for (const x of [-1.1, -.76]) cylinder(trim, .243, .055, [x, -.09, 1.17], 'x')
  cylinder(cast, .286, .28, [-.56, -.09, 1.17], 'x')
  // Plenum, three separate runners and the port injection rail.
  block(root, manifold, [1.97, .47, .49], [.55, -.09, 1.17], .17)
  for (const x of [-.25, .44, 1.13]) {
    hose(manifold, .148, [[x, -.06, 1.2], [x, .36, 1.16], [x, .47, .88], [x, .47, .49]])
    cylinder(steel, .176, .084, [x, .47, .55], 'z')
    cylinder(fuel, .078, .44, [x, .78, .72])
    cylinder(fuel, .112, .19, [x, .79, .72])
    cylinder(dark, .09, .04, [x, .67, .72])
    block(root, fuel, [.15, .1, .2], [x, .8, .84], .022)
  }
  cylinder(fuel, .09, 2.14, [.44, 1.01, .72], 'x')
  for (const x of [-.62, 1.5]) cylinder(fuel, .118, .085, [x, 1.01, .72], 'x', 8)
  hose(fuel, .048, [[-.64, 1.01, .72], [-.91, .99, .69], [-1.01, .78, .34], [-1.03, .21, -.72]])
  return { intake, manifold, fuel }
}

export function engineView(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) throw Error('WebGL indisponível')
  const renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  const stage = new Group()
  const zones = assemblies(stage)
  const scene = new Scene()
  const light = new DirectionalLight(0xf4ffff, 2.4)
  light.position.set(-2, 6, 5)
  const rim = new DirectionalLight(0xafffee, 2.5)
  rim.position.set(4, 2, -4)
  const environment = new RoomEnvironment()
  const generator = new PMREMGenerator(renderer)
  const reflection = generator.fromScene(environment, .04)
  environment.dispose()
  generator.dispose()
  scene.environment = reflection.texture
  scene.environmentIntensity = .6
  scene.add(stage, light, rim, new HemisphereLight(0xe1f7ff, 0x9ab0bf, 1))
  const camera = new OrthographicCamera(-3, 3, 2, -2, .1, 50)
  camera.position.set(3.6, 4.4, 8.5)
  const orbit = new OrbitControls(camera, canvas)
  orbit.enablePan = false
  orbit.minZoom = .85
  orbit.maxZoom = 2.7
  orbit.minPolarAngle = .12
  orbit.maxPolarAngle = Math.PI * .75
  orbit.target.set(-.12, .06, .08)
  orbit.update()
  orbit.saveState()
  const draw = () => renderer.render(scene, camera)
  orbit.addEventListener('change', draw)
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.right = Math.max(2.78, 2.04 * w / h)
    camera.left = -camera.right
    camera.top = camera.right * h / w
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    draw()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  return {
    select(zone: Zone) {
      for (const [key, part] of Object.entries(zones)) {
        part.color.setHex(key === zone ? 0x13d9ae : 0x627980)
        part.emissive.setHex(key === zone ? 0x006354 : 0)
      }
      draw()
    },
    reset() { orbit.reset(); draw() },
    dispose() {
      observer.disconnect()
      orbit.dispose()
      release(stage)
      reflection.dispose()
      renderer.dispose()
    },
  }
}
