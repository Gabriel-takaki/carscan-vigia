import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  Shape,
  SRGBColorSpace,
  TorusGeometry,
  type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

type Position = [number, number, number]

export function finish(color: number, roughness = .52, metalness = .1) {
  return new MeshStandardMaterial({ color, roughness, metalness })
}

export function block(parent: Group, material: Material, size: Position, at: Position, radius = 0) {
  const geometry = radius ? new RoundedBoxGeometry(...size, 2, radius) : new BoxGeometry(...size)
  const mesh = new Mesh(geometry, material)
  mesh.position.set(...at)
  parent.add(mesh)
  return mesh
}

function disc(parent: Group, material: Material, radius: number, at: Position, depth = .04) {
  const mesh = new Mesh(new CylinderGeometry(radius, radius, depth, 48), material)
  mesh.rotation.x = Math.PI / 2
  mesh.position.set(...at)
  parent.add(mesh)
  return mesh
}

function ring(parent: Group, material: Material, radius: number, tube: number, at: Position) {
  const mesh = new Mesh(new TorusGeometry(radius, tube, 12, 80), material)
  mesh.position.set(...at)
  parent.add(mesh)
  return mesh
}

function print(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d')!
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  draw(pen)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return new MeshBasicMaterial({ map, transparent: true })
}

function roundedRect(pen: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  pen.beginPath()
  if (pen.roundRect) pen.roundRect(x, y, w, h, r)
  else pen.rect(x, y, w, h)
}

// Both halves share the same keying and contact spacing. The wider edge is on top.
function outline(path: Path, width: number, height: number) {
  const x = width / 2
  const y = height / 2
  path.moveTo(-x + .09, y)
  path.lineTo(x - .09, y)
  path.quadraticCurveTo(x, y, x - .01, y - .09)
  path.lineTo(x - .17, -y + .09)
  path.quadraticCurveTo(x - .19, -y, x - .27, -y)
  path.lineTo(-x + .27, -y)
  path.quadraticCurveTo(-x + .19, -y, -x + .17, -y + .09)
  path.lineTo(-x + .01, y - .09)
  path.quadraticCurveTo(-x, y, -x + .09, y)
}

function socketShape(parent: Group, material: Material, size: Position, z: number, wall = 0) {
  const [width, height, depth] = size
  const profile = new Shape()
  outline(profile, width, height)
  if (wall) {
    const inside = new Path()
    outline(inside, width - wall * 2, height - wall * 2)
    profile.holes.push(inside)
  }
  const shape = new ExtrudeGeometry(profile, {
    depth, curveSegments: 4, bevelThickness: .014, bevelSize: .015, bevelSegments: 2,
  })
  const mesh = new Mesh(shape, material)
  mesh.position.z = z
  parent.add(mesh)
  return mesh
}

export function adapter(labelOnTop = false) {
  const body = new Group()
  const blue = finish(0x1155ae, .28, .22)
  const trim = finish(0x0b3372, .3, .32)
  const jacket = finish(0x151e2a, .42)
  const contact = finish(0xffc56d, .22, .7)
  block(body, blue, [3.7, 1.83, 1.84], [0, 0, -1], .23)
  block(body, trim, [3.71, 1.84, .05], [0, 0, -1.43], .024)
  block(body, jacket, [3.63, 1.72, .2], [0, 0, -.08], .095)
  for (const side of [-1, 1]) {
    for (let ridge = 0; ridge < 5; ridge++) {
      block(body, blue, [.09, 1.18, .105], [1.85 * side, 0, -.47 - ridge * .19], .035)
    }
  }
  const label = print(640, 280, pen => {
    pen.fillStyle = '#092148'
    roundedRect(pen, 0, 0, 640, 280, 30)
    pen.fill()
    pen.strokeStyle = '#476996'
    pen.lineWidth = 3
    pen.stroke()
    pen.fillStyle = '#fafefe'
    pen.font = 'bold 116px Arial'
    pen.fillText('ELM327', 320, 107)
    pen.fillStyle = '#78defb'
    pen.font = 'bold 46px Arial'
    pen.fillText('O B D   I I', 320, 220)
    for (const x of [60, 438]) pen.fillRect(x, 218, 142, 4)
  })
  const sticker = new Mesh(new PlaneGeometry(2.46, 1.07), label)
  if (labelOnTop) {
    sticker.position.set(0, .919, -.99)
    sticker.rotation.x = -Math.PI / 2
  } else {
    sticker.position.set(0, .12, -1.925)
    sticker.rotation.y = Math.PI
    for (let i = 0; i < 10; i++) {
      block(body, trim, [.094, .026, .63], [(i - 4.5) * .21, .914, -.94], .013)
    }
  }
  body.add(sticker)
  const indicator = new MeshBasicMaterial({ color: 0x41e7b2 })
  disc(body, indicator, .06, [-.24, -.56, -1.92])
  disc(body, new MeshBasicMaterial({ color: 0xffc16a }), .06, [0, -.56, -1.92])
  disc(body, trim, .06, [.24, -.56, -1.92])
  socketShape(body, jacket, [3.31, 1.43, .77], .015, .11)
  block(body, jacket, [2.94, .098, .68], [0, 0, .344], .02)
  for (const y of [-.306, .306]) {
    for (let i = 0; i < 8; i++) {
      block(body, contact, [.155, .072, .59], [(i - 3.5) * .343, y, .32], .012)
    }
  }
  return body
}

export function port() {
  const panel = new Group()
  const surround = finish(0x233640)
  const plastic = finish(0x101921, .34)
  const dark = finish(0x01060b)
  const contact = finish(0xffce75, .3, .55)
  block(panel, surround, [5.7, 2.65, .56], [0, 0, -1.18], .21)
  socketShape(panel, dark, [3.95, 2, .39], -.89)
  socketShape(panel, plastic, [3.8, 1.9, .93], -.9, .122)
  // The solid section fits inside the blue adapter's plug.
  for (const y of [-.303, .303]) {
    socketShape(panel, finish(0x6c7d87), [2.93, .47, .85], -.88).position.y = y
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * .343
      block(panel, dark, [.211, .212, .035], [x, y, -.008])
      block(panel, contact, [.131, .032, .024], [x, y - .024, .009])
    }
  }
  for (const x of [-2.38, 2.38]) {
    disc(panel, finish(0x85979e, .36, .65), .145, [x, 0, -.9])
    block(panel, dark, [.16, .036, .018], [x, 0, -.87]).rotation.z = .5
  }
  const highlight = new MeshBasicMaterial({ color: 0x5bf7cd, transparent: true })
  socketShape(panel, highlight, [3.85, 1.95, .02], .041, .056)
  return { panel, highlight }
}

function instruments() {
  const face = print(512, 512, pen => {
    const bg = pen.createRadialGradient(256, 256, 20, 256, 256, 258)
    bg.addColorStop(0, '#1f303c')
    bg.addColorStop(1, '#050c15')
    pen.fillStyle = bg
    pen.fillRect(0, 0, 512, 512)
    pen.translate(256, 256)
    pen.rotate(-Math.PI * .76)
    for (let i = 0; i <= 50; i++) {
      pen.fillStyle = i > 43 ? '#ff9661' : '#caeaec'
      pen.fillRect(-3, -228, 6, i % 5 ? 14 : 38)
      pen.rotate(Math.PI * 1.52 / 50)
    }
    pen.rotate(-Math.PI * 1.55)
    pen.fillStyle = '#ff6c52'
    pen.fillRect(-5, -180, 10, 206)
    pen.beginPath()
    pen.arc(0, 0, 29, 0, Math.PI * 2)
    pen.fillStyle = '#647178'
    pen.fill()
  })
  const cluster = new Group()
  const chrome = finish(0x798e97, .32, .48)
  block(cluster, finish(0x101d25), [4, 1.89, .66], [0, 0, -.33], .33)
  for (const x of [-.99, .99]) {
    const dial = new Mesh(new CircleGeometry(.76, 48), face)
    dial.position.set(x, 0, .015)
    cluster.add(dial)
    ring(cluster, chrome, .76, .04, [x, 0, .02])
  }
  return cluster
}

export function cockpit() {
  const interior = new Group()
  const graphite = finish(0x273640, .7)
  const leather = finish(0x142029, .63)
  const steel = finish(0x82939e, .32, .57)
  const rubber = finish(0x0a131b, .85)
  block(interior, leather, [13, 7.8, .36], [0, 0, -2.12], .13)
  block(interior, graphite, [13, 2.63, 1.6], [0, 2.63, -1.21], .27)
  block(interior, graphite, [12.9, 1.55, 1.38], [0, .48, -1.09], .18)
  block(interior, leather, [3.8, 1.13, .2], [-3.14, 2.41, -.39], .09)
  for (let i = 0; i < 4; i++) {
    block(interior, graphite, [3.53, .073, .19], [-3.14, 2.08 + i * .21, -.25], .025)
  }
  const cluster = instruments()
  cluster.position.set(1.04, 2.23, -.24)
  interior.add(cluster)
  const wheel = new Group()
  wheel.position.set(1.04, 1.39, 1.36)
  wheel.rotation.x = -.3
  disc(wheel, leather, .57, [0, 0, -.9], 1.91)
  ring(wheel, leather, 2.02, .212, [0, 0, 0])
  ring(wheel, steel, 1.84, .026, [0, 0, .052])
  block(wheel, leather, [3.93, .53, .32], [0, -.1, 0], .14)
  block(wheel, steel, [.47, 1.66, .22], [0, -1.08, .02], .102)
  block(wheel, leather, [.22, 1.52, .2], [0, -1.08, .051], .075)
  block(wheel, leather, [1.75, 1.24, .54], [0, -.15, .16], .265)
  for (const x of [-1.28, 1.28]) {
    block(wheel, steel, [.82, .1, .13], [x, -.32, .144], .045)
    for (const dx of [-.2, .018, .235]) {
      block(wheel, rubber, [.195, .24, .085], [x + dx, -.054, .175], .035)
    }
  }
  ring(wheel, steel, .22, .022, [0, -.1, .438])
  interior.add(wheel)
  for (const [x, y, w, h] of [[.46, -2.19, 1.34, .71], [2.12, -2.44, .57, 1.29]]) {
    block(interior, graphite, [.23, 2.43, .2], [x, y + 1.19, -1.3]).rotation.x = -.25
    block(interior, rubber, [w, h, .24], [x, y, -.88], .081)
    for (let i = 0; i < 4; i++) {
      block(interior, graphite, [w - .14, .052, .04], [x, y + (i - 1.5) * h / 4, -.75])
    }
  }
  const { panel, highlight } = port()
  panel.scale.setScalar(.466)
  panel.position.set(-2.57, -.56, .08)
  panel.rotation.x = .16
  interior.add(panel)
  const ignition = new Group()
  const light = new MeshBasicMaterial({ color: 0x71ffce })
  disc(ignition, steel, .64, [0, 0, -.055], .16)
  disc(ignition, leather, .569, [0, 0, .051], .12)
  ring(ignition, light, .498, .02, [0, 0, .116])
  const key = print(320, 320, pen => {
    pen.fillStyle = '#f0f9fa'
    pen.font = 'bold 56px Arial'
    pen.fillText('START', 160, 129)
    pen.fillText('STOP', 160, 194)
  })
  const face = new Mesh(new CircleGeometry(.463, 48), key)
  face.position.z = .119
  ignition.add(face)
  ignition.position.set(4.28, .49, -.33)
  interior.add(ignition)
  return { interior, highlight, light, ignition }
}

export function phone() {
  const handset = new Group()
  const rim = finish(0x9eb0b8, .26, .68)
  const graphite = finish(0x091118, .22)
  block(handset, rim, [2.38, 4.75, .25], [0, 0, 0], .125)
  block(handset, graphite, [2.34, 4.7, .16], [0, 0, .08], .08)
  block(handset, rim, [.042, .64, .1], [1.19, .56, 0], .017)
  const display = print(400, 820, pen => {
    const tint = pen.createLinearGradient(0, 0, 220, 820)
    tint.addColorStop(0, '#184745')
    tint.addColorStop(1, '#09202a')
    pen.fillStyle = tint
    roundedRect(pen, 0, 0, 400, 820, 36)
    pen.fill()
    pen.fillStyle = '#07121b'
    roundedRect(pen, 151, 18, 98, 22, 11)
    pen.fill()
    pen.strokeStyle = '#73f9cb'
    pen.lineWidth = 14
    pen.lineJoin = 'round'
    pen.lineCap = 'round'
    pen.beginPath()
    pen.moveTo(145, 261)
    pen.lineTo(260, 372)
    pen.lineTo(202, 429)
    pen.lineTo(202, 203)
    pen.lineTo(260, 261)
    pen.lineTo(145, 372)
    pen.stroke()
    pen.fillStyle = '#fff'
    pen.font = 'bold 40px Arial'
    pen.fillText('Bluetooth LE', 200, 502)
    pen.fillStyle = '#83e8d1'
    pen.font = '32px Arial'
    pen.fillText('ELM327', 200, 572)
    pen.fillStyle = '#fff'
    pen.fillRect(133, 789, 134, 6)
  })
  const screen = new Mesh(new PlaneGeometry(2.21, 4.53), display)
  screen.position.z = .166
  handset.add(screen)
  return handset
}
