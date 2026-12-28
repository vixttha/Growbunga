import * as T from 'three'
import { roof } from '../game/arena.ts'

const mint = 0x27ffdf,
  pink = 0xff347a,
  gold = 0xffdf36,
  navy = 0x201637
const cube = new T.BoxGeometry()
const colors = new Map<number, T.Material>()
function paint(hex: number) {
  if (!colors.has(hex)) colors.set(hex, new T.MeshBasicMaterial({ color: hex }))
  return colors.get(hex)!
}
function block(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  hex: number,
) {
  const m = new T.Mesh(cube, paint(hex))
  m.scale.set(w, h, d)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
function texture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function sign(
  parent: T.Object3D,
  label: string,
  hex: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
) {
  const map = texture(512, 128, (c) => {
    c.fillStyle = '#190e31'
    c.fillRect(0, 0, 512, 128)
    c.strokeStyle = hex
    c.lineWidth = 8
    c.strokeRect(5, 5, 502, 118)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = hex
    c.font = 'italic 1000 83px Arial Black, Arial'
    c.fillText(label, 256, 68, 470)
  })
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
  m.position.set(x, y, z)
  parent.add(m)
}
/** Batch only direct, opaque, non-interactive static meshes sharing mesh resources. */
export function batchOpaqueMeshes(parent: T.Group) {
  const grouped = new Map<T.BufferGeometry, Map<T.Material, T.Mesh[]>>()
  for (const node of parent.children) {
    if (!(node instanceof T.Mesh) || node instanceof T.InstancedMesh || Array.isArray(node.material) ||
        node.material.transparent || !node.visible || node.children.length || node.renderOrder !== 0) continue
    let byMat = grouped.get(node.geometry)
    if (!byMat) grouped.set(node.geometry, byMat = new Map())
    let meshes = byMat.get(node.material)
    if (!meshes) byMat.set(node.material, meshes = [])
    meshes.push(node)
  }
  let batches = 0
  for (const [geometry, byMat] of grouped) for (const [material, meshes] of byMat) {
    if (meshes.length < 2) continue
    const batch = new T.InstancedMesh(geometry, material, meshes.length)
    for (let i=0;i<meshes.length;i++) {
      meshes[i].updateMatrix()
      batch.setMatrixAt(i,meshes[i].matrix)
    }
    batch.instanceMatrix.needsUpdate = true
    batch.computeBoundingBox()
    batch.computeBoundingSphere()
    parent.remove(...meshes)
    parent.add(batch)
    batches++
  }
  return batches
}

export function createCity(scene: T.Scene) {
  scene.background = texture(4, 512, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 512)
    sky.addColorStop(0, '#221151')
    sky.addColorStop(0.34, '#6425c9')
    sky.addColorStop(0.61, '#fc457c')
    sky.addColorStop(1, '#ffb542')
    c.fillStyle = sky
    c.fillRect(0, 0, 4, 512)
  })
  scene.fog = new T.FogExp2(0x9347ce, 0.019)
  scene.add(new T.HemisphereLight(0xfff1fe, 0xd29cf9, 2.1))
  const sun = new T.DirectionalLight(0xfff3ce, 2.65)
  sun.position.set(-4, 9, 3)
  const rim = new T.DirectionalLight(0x5aedff, 2.8)
  rim.position.set(4, 5, -4)
  scene.add(sun, rim)
  const floor = texture(2048, 2048, (c) => {
    c.fillStyle = '#39335c'
    c.fillRect(0, 0, 2048, 2048)
    for (let i = 0; i < 2048; i += 128) {
      c.fillStyle = '#272444'
      c.fillRect(0, i, 2048, 4)
      c.fillRect(i, 0, 4, 2048)
      c.fillStyle = '#504979'
      c.fillRect(0, i + 4, 2048, 2)
      c.fillRect(i + 4, 0, 2, 2048)
    }
    c.translate(1024, 1024)
    for (const [r, width, color] of [
      [520, 9, '#68618f'],
      [538, 3, '#8376a5'],
      [840, 12, '#ffcc41'],
    ] as const) {
      c.beginPath()
      c.arc(0, 0, r, 0, Math.PI * 2)
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    }
    for (let i = 0; i < 32; i++) {
      c.rotate(Math.PI / 16)
      c.fillStyle = i % 4 === 0 ? '#ffce48' : '#9b92c1'
      c.fillRect(-5, 493, 10, 32)
      c.fillRect(-32, 873, 64, 12)
    }
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      c.fillStyle = '#201737'
      c.fillRect(-1024, 894, 2048, 130)
      for (let j = -960; j < 950; j += 54) {
        c.fillStyle = '#ffb731'
        c.beginPath()
        c.moveTo(j, 894)
        c.lineTo(j + 32, 894)
        c.lineTo(j + 6, 938)
        c.lineTo(j - 26, 938)
        c.fill()
      }
      c.fillStyle = '#e1d9ff'
      for (let j = -240; j < 240; j += 70) c.fillRect(j, 730, 43, 93)
    }
    c.fillStyle = '#292445'
    c.font = 'italic 1000 255px Arial Black, Arial'
    c.textAlign = 'center'
    c.fillText('GB', 0, 86)
  })
  const ground = new T.Mesh(new T.PlaneGeometry(32, 32), new T.MeshBasicMaterial({ map: floor }))
  ground.rotation.x = -Math.PI / 2
  scene.add(ground)
  const windows = texture(256, 256, (c) => {
    c.fillStyle = '#2b1c55'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 8; j++) {
        c.fillStyle = (i * 7 + j * 3) % 5 === 0 ? '#ff96b1' : (i + j) % 3 === 0 ? '#754dbd' : '#18132e'
        c.fillRect(10 + i * 41, 8 + j * 32, 31, 17)
      }
  })
  const glass = new T.MeshBasicMaterial({ map: windows })
  const panels = ['BURGER!', 'BONK!', 'SODA', 'SMASH', 'HOT DOG', 'FIZZ!']
  const face = new T.PlaneGeometry(1, 1)
  for (let side = 0; side < 4; side++) {
    const row = new T.Group()
    row.rotation.y = (side * Math.PI) / 2
    scene.add(row)
    block(row, 0, 0.32, -15.3, 31, 0.64, 0.5, navy)
    block(row, 0, 0.65, -15.26, 31, 0.085, 0.55, mint)
    for (let i = -3; i <= 3; i++) {
      const x = i * 4.55
      const h = i === 0 ? roof : 3.6 + (((i + 3) * 3 + side) % 5) * 0.47
      const light = (i + side) % 2 ? pink : mint
      block(row, x, h / 2, -19, 4.42, h, 5, 0x302050)
      const window = new T.Mesh(face, glass)
      window.scale.set(4.19, h - 1.1, 1)
      window.position.set(x, h / 2 + 0.51, -16.49)
      row.add(window)
      block(row, x, h, -19, 4.5, 0.14, 5.1, light)
      block(row, x, 0.8, -16.38, 4.34, 1.6, 0.2, navy)
      block(row, x, 1.51, -16.25, 4.29, 0.09, 0.14, light)
      block(row, x - 0.98, 0.87, -16.22, 1.41, 1.05, 0.1, 0x593890)
      block(row, x + 0.98, 0.87, -16.22, 1.41, 1.05, 0.1, 0x593890)
      if (i === 0) sign(row, '6.00 M', '#ffe536', x, h - 0.46, -16.37, 3.55, 0.88)
      else if (i % 2)
        sign(
          row,
          panels[(i + side + 6) % 6],
          light === pink ? '#ff5386' : '#43ffe2',
          x,
          2.16,
          -16.21,
          3.97,
          1,
        )
      const far = 10 + ((i + 4 + side * 4) % 5) * 3.2
      block(row, x, far / 2, -29, 4.5, far, 5, 0x2f1b62)
      const pane = new T.Mesh(face, glass)
      pane.scale.set(4.1, far - 0.25, 1)
      pane.position.set(x, far / 2, -26.45)
      row.add(pane)
      block(row, x, far, -29, 4.6, 0.15, 5.1, light)
      block(row, x - 1.88, far / 2, -26.34, 0.1, far, 0.2, light)
    }
    for (let x = -12; x <= 12; x += 6) {
      block(row, x, 1.1, -15.35, 0.24, 2.2, 0.28, navy)
      block(row, x, 1.91, -15.35, 0.27, 0.32, 0.3, gold)
      block(row, x, 2.2, -15.35, 0.56, 0.21, 0.58, pink)
    }
    batchOpaqueMeshes(row)
  }
  const disk = new T.Mesh(
    new T.CircleGeometry(6.3, 64),
    new T.MeshBasicMaterial({ color: 0xffcf5a, fog: false }),
  )
  disk.position.set(6, 13, -43)
  scene.add(disk)
}
