import {
  ACESFilmicToneMapping, Box3, DirectionalLight, Group, HemisphereLight, OrthographicCamera, PMREMGenerator,
  Scene, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { disposeModel, modelFor, type Part } from './kit'

export function studio(canvas: HTMLCanvasElement, thumbnail = false) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: thumbnail })
  if (!context) throw Error('WebGL 2 indisponível')
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = .92
  renderer.setPixelRatio(thumbnail ? 1 : Math.min(devicePixelRatio, 2))
  const scene = new Scene()
  const camera = new OrthographicCamera(-2, 2, 2, -2, .01, 90)
  const orbit = new OrbitControls(camera, canvas)
  orbit.enablePan = false
  orbit.minZoom = .6
  orbit.maxZoom = 4
  orbit.autoRotateSpeed = 1.85
  const room = new RoomEnvironment()
  const generator = new PMREMGenerator(renderer)
  const env = generator.fromScene(room, .025)
  generator.dispose()
  room.dispose()
  scene.environment = env.texture
  scene.environmentIntensity = .9
  const key = new DirectionalLight(0xfffaf1, 2)
  const contour = new DirectionalLight(0xc0e9ff, 2.5)
  key.position.set(-3, 7, 6)
  contour.position.set(4, 2, -7)
  scene.add(key, contour, new HemisphereLight(0xddecff, 0x839da7, .83))
  const stage = new Group()
  scene.add(stage)
  const center = new Vector3()
  let current: Group | undefined
  let frame = 0
  let last = 0
  const draw = () => renderer.render(scene, camera)
  function animate(now: number) {
    if (!orbit.autoRotate) return
    orbit.update(Math.min((now - last) / 1000, .1))
    last = now
    frame = requestAnimationFrame(animate)
  }
  function spin(value: boolean) {
    cancelAnimationFrame(frame)
    orbit.autoRotate = value
    last = performance.now()
    if (value) frame = requestAnimationFrame(animate)
  }
  function reset() {
    camera.position.set(3.4, 2.6, 6)
    camera.zoom = 1
    orbit.target.set(0, 0, 0)
    camera.updateProjectionMatrix()
    orbit.update()
    draw()
  }
  function resize() {
    const w = thumbnail ? canvas.width : canvas.clientWidth
    const h = thumbnail ? canvas.height : canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    const half = thumbnail ? 1.36 : 1.41
    camera.right = half * Math.max(1, w / h)
    camera.left = -camera.right
    camera.top = half * Math.max(1, h / w)
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    draw()
  }
  function show(piece: Part) {
    spin(false)
    if (current) { stage.remove(current); disposeModel(current) }
    current = modelFor(piece)
    const bounds = new Box3().setFromObject(current, true)
    const size = bounds.getSize(new Vector3())
    bounds.getCenter(center)
    stage.scale.setScalar(2 / Math.max(size.x, size.y, size.z))
    stage.position.copy(center).multiplyScalar(-stage.scale.x)
    stage.add(current)
    reset()
  }
  const observer = new ResizeObserver(resize)
  if (!thumbnail) observer.observe(canvas)
  resize()
  orbit.addEventListener('change', draw)
  return {
    show, reset, spin, draw,
    zoom(factor: number) {
      camera.zoom = Math.min(orbit.maxZoom, Math.max(orbit.minZoom, camera.zoom * factor))
      camera.updateProjectionMatrix()
      draw()
    },
    dispose() {
      spin(false)
      observer.disconnect()
      orbit.dispose()
      if (current) disposeModel(current)
      env.dispose()
      renderer.dispose()
    },
  }
}
