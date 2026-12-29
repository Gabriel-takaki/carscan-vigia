import {
  BufferGeometry,
  CircleGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Line,
  LineDashedMaterial,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { adapter, cockpit, phone, port } from './models'

function ease(t: number, from = 0, to = 1) {
  const x = Math.max(0, Math.min(1, (t - from) / (to - from)))
  return x * x * (3 - 2 * x)
}

function aim(camera: PerspectiveCamera, eye: number[], target: number[]) {
  camera.position.fromArray(eye)
  camera.lookAt(target[0], target[1], target[2])
}

function readerView(stage: Group, camera: PerspectiveCamera) {
  const reader = adapter(true)
  stage.add(reader)
  return (t: number) => {
    const angle = -.74 + ease(t) * 1.46
    reader.rotation.z = -.09 + .12 * ease(t)
    aim(camera, [5.75 * Math.sin(angle), 4.4 - 2.15 * Math.sin(t * Math.PI),
      5.85 * Math.cos(angle)], [0, 0, -.55])
  }
}

function cabinView(stage: Group, camera: PerspectiveCamera, ignition: boolean) {
  const cabin = cockpit()
  stage.add(cabin.interior)
  cabin.highlight.visible = !ignition
  return (t: number) => {
    const zoom = ease(t, .12, .87)
    if (ignition) {
      aim(camera, [4.2, 1.1, 7 - zoom * 3.4], [3.1 + zoom, .65, -.2])
      const press = ease(t, .46, .58) - ease(t, .6, .77)
      cabin.ignition.position.z = -.33 - press * .086
      cabin.light.color.setRGB(.04, .14 + .86 * ease(t, .52, .63), .12 + .55 * ease(t, .52, .63))
    } else {
      aim(camera, [-2.65 * zoom, -.16 - zoom, 12 - zoom * 7.74], [-2.52 * zoom, .12 - .68 * zoom, 0])
      cabin.highlight.opacity = .68 + .32 * Math.cos(6 * Math.PI * t)
      cabin.light.color.setHex(0x234140)
    }
  }
}

function insertionView(stage: Group, camera: PerspectiveCamera) {
  const { panel, highlight } = port()
  const reader = adapter()
  reader.rotation.y = Math.PI
  stage.add(panel, reader)
  const guide = new LineDashedMaterial({ color: 0x92e6d1, dashSize: .12, gapSize: .09, transparent: true })
  for (const x of [-1.53, 1.53]) {
    const path = new BufferGeometry().setFromPoints([new Vector3(x, .66, 0), new Vector3(x, .66, 3.9)])
    stage.add(new Line(path, guide).computeLineDistances())
  }
  return (t: number) => {
    const progress = ease(t, .14, .78)
    reader.position.z = 4.64 - progress * 4.53
    highlight.opacity = .88 - progress * .52
    guide.opacity = 1 - ease(t, .22, .48)
    aim(camera, [-10.4 + progress * 4.4, 4.58 - progress * 1.38, 8.35 - progress * 2.46],
      [0, 0, 2.14 - progress * 1.84])
  }
}

function linkView(stage: Group, camera: PerspectiveCamera) {
  const reader = adapter()
  reader.position.set(-2.4, -.08, 0)
  reader.scale.setScalar(.64)
  const handset = phone()
  handset.position.set(2.37, 0, 0)
  const signals = new Group()
  signals.position.set(-.85, 0, .2)
  const dot = new Mesh(new CircleGeometry(.068, 20), new MeshBasicMaterial({ color: 0x80ecd1 }))
  signals.add(dot)
  const waves = [.35, .62, .89].map(radius => {
    const arc = new Mesh(new TorusGeometry(radius, .033, 6, 28, 1.5),
      new MeshBasicMaterial({ color: 0x80ecd1, transparent: true }))
    arc.rotation.z = -.75
    signals.add(arc)
    return arc
  })
  stage.add(reader, handset, signals)
  aim(camera, [0, .28, 10.7], [.15, 0, 0])
  return (t: number) => {
    handset.rotation.y = -.58 + .44 * ease(t)
    reader.rotation.set(.32, Math.PI + .74 - ease(t) * .44, -.15)
    signals.position.y = .18 * Math.sin(t * Math.PI * 2)
    waves.forEach((wave, index) => {
      wave.material.opacity = .22 + .78 * Math.max(ease(t, .8, .98),
        .5 + .5 * Math.cos((t * 6 - index * .39) * Math.PI))
    })
  }
}

export function release(stage: Group) {
  const materials = new Set<Material>()
  stage.traverse(object => {
    if (!(object instanceof Mesh || object instanceof Line)) return
    object.geometry.dispose()
    materials.add(object.material)
  })
  for (const material of materials) {
    if (material instanceof MeshBasicMaterial || material instanceof MeshStandardMaterial) {
      material.map?.dispose()
    }
    material.dispose()
  }
  stage.clear()
}

export function workshop(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) throw new Error('WebGL 2 indisponível')
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  const scene = new Scene()
  const stage = new Group()
  const camera = new PerspectiveCamera(32, 1, .1, 60)
  const studio = new RoomEnvironment()
  const generator = new PMREMGenerator(renderer)
  const reflection = generator.fromScene(studio, .035)
  generator.dispose()
  studio.dispose()
  scene.environment = reflection.texture
  scene.environmentIntensity = .43
  const key = new DirectionalLight(0xfaffff, 2.12)
  key.position.set(-3, 8, 5)
  const edge = new DirectionalLight(0x80dcd5, 2.9)
  edge.position.set(4, 3, -6)
  scene.add(stage, key, edge, new HemisphereLight(0xdeeeff, 0x76a5b0, .91))

  let chapter = -1
  let animate: (time: number) => void
  function draw(index: number, time: number) {
    if (index !== chapter) {
      release(stage)
      chapter = index
      switch (index) {
        case 0: animate = readerView(stage, camera); break
        case 1: animate = cabinView(stage, camera, false); break
        case 2: animate = insertionView(stage, camera); break
        case 3: animate = cabinView(stage, camera, true); break
        default: animate = linkView(stage, camera)
      }
    }
    animate(time)
    renderer.render(scene, camera)
  }
  function resize() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  function dispose() {
    release(stage)
    reflection.dispose()
    renderer.dispose()
  }
  resize()
  return { draw, resize, dispose }
}
