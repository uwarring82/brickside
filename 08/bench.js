import * as T from 'three'
import { piece } from './ldraw.js'
import { bake } from './bake.js'
import { sites } from './layout.js'
import { drop, unpack, sizes, colors } from './grid.js'
import { dispose } from './studio.js'

function brick(group, b) {
  const m = piece(
    group,
    sizes[b.id][2],
    colors[b.c],
    (b.x + b.w / 2 - 8) * 0.48,
    0.192 + (b.y + 1) * 0.576,
    (b.z + b.d / 2 - 6) * 0.48,
    0.024,
  )
  m.rotation.y = (b.r * Math.PI) / 2
  m.scale.x *= 1 - 0.018 / sizes[b.id][0]
  m.scale.z *= 1 - 0.018 / sizes[b.id][1]
  return m
}
export function manualModel(data) {
  const raw = new T.Group()
  raw.userData.outdoors = true
  for (let z = -5; z <= 5; z += 2)
    for (const x of [-1.92, 1.92]) piece(raw, 3034, 0x90cbae, x, 0.192, 0.48 * z, 0.024)
  for (const b of unpack(data)) brick(raw, b)
  return bake(raw)
}

export function bench({ scene, camera, world, button, t, say, crew, refresh, done }) {
  const bar = document.createElement('section')
  bar.id = 'bench'
  document.body.append(bar)
  let lot,
    stack,
    id = 1,
    r = 0,
    c = 0,
    spec,
    angle,
    ghost,
    base,
    aim
  const ray = new T.Raycaster()
  const status = document.createElement('output')
  const row = document.createElement('div')
  const palette = document.createElement('div')
  bar.append(status, palette, row)
  const names = t(
    ['Rot', 'Türkis', 'Gelb', 'Lila', 'Blau', 'Creme', 'Nachtblau', 'Grün'],
    ['Red', 'Teal', 'Gold', 'Purple', 'Blue', 'Cream', 'Navy', 'Green'],
  )
  colors.forEach((color, i) => {
    const b = button(palette, names[i], () => {
      c = i
      preview()
    })
    b.style.background = color
    b.textContent = ''
  })
  const size = button(row, '', () => {
    id = (id + 1) % sizes.length
    preview()
  })
  button(row, t('Drehen', 'Rotate'), () => {
    r = 1 - r
    preview()
  })
  button(row, t('Ansicht', 'View'), () => {
    angle += Math.PI / 2
    view()
  })
  const undo = button(row, t('Zurück', 'Undo'), () => {
    data.pop()
    commit()
  })
  const place = button(row, t('Setzen', 'Place'), () => {
    if (aim) {
      data.push(spec)
      commit()
    }
  })
  button(row, t('Fertig', 'Done'), exit)
  let data
  function view() {
    const [x, z] = sites[lot]
    const h = Math.max(0, ...stack.map((b) => b.y + 1)) * 0.576
    const dist = Math.max(7.5, 5.24 / camera.aspect) / Math.tan((camera.fov * Math.PI) / 360) + h * 0.65
    camera.position.set(
      x + Math.sin(angle) * dist * 0.52,
      h * 0.5 + dist * 0.86,
      z + Math.cos(angle) * dist * 0.52,
    )
    camera.lookAt(x, h * 0.5, z)
    const side = innerHeight <= 500
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      side ? Math.min(innerWidth * 0.12, 92) : 0,
      side ? 0 : Math.min(innerHeight * 0.12, bar.offsetHeight * 0.47),
      innerWidth,
      innerHeight,
    )
    camera.updateMatrixWorld()
    refresh()
  }
  function commit() {
    crew.hand(lot, data)
    rebuild()
  }
  function rebuild() {
    stack = unpack(data)
    if (base) {
      scene.remove(base)
      dispose(base)
    }
    if (!data.length) {
      base = manualModel([])
      base.position.copy(ghost.position)
      scene.add(base)
    } else base = null
    view()
    preview()
  }
  function preview() {
    const [w, d] = [sizes[id][r], sizes[id][1 - r]]
    size.textContent = w + ' × ' + d + ' ▸'
    Array.from(palette.children).forEach((el, i) => el.setAttribute('aria-pressed', i === c))
    undo.disabled = !data.length
    spec = [Math.min(spec[0], 16 - w), Math.min(spec[1], 12 - d), id, r, c]
    aim = drop(stack, spec)
    place.disabled = !aim
    ghost.clear()
    if (aim) {
      const b = brick(ghost, aim)
      b.material = glass
      glass.color.set(colors[c])
    }
    status.textContent = aim
      ? t('Noppe antippen · Ebene ', 'Tap a stud · Layer ') + (aim.y + 1) + '   ·   ' + data.length + '/256'
      : t('Limit erreicht · Zurück', 'Limit reached · Undo')
    refresh()
  }
  const glass = new T.MeshStandardMaterial({ transparent: true, opacity: 0.67, depthWrite: false })
  function point(e) {
    ray.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }, camera)
    const hit = ray.intersectObject(base || crew.model(lot))[0]
    if (!hit) return
    const p = hit.point.sub(ghost.position)
    spec = [Math.max(0, Math.floor(p.x / 0.48 + 8)), Math.max(0, Math.floor(p.z / 0.48 + 6))]
    preview()
  }
  function enter(i) {
    lot = i
    data = crew.bricks(i).slice()
    document.body.classList.add('building')
    const [x, z, face] = sites[i]
    angle = face < 0 ? Math.PI : 0
    ghost = new T.Group()
    ghost.userData.mobile = true
    ghost.position.set(x, 0.04, z)
    scene.add(ghost)
    spec = [7, 5]
    rebuild()
    world.addEventListener('pointerdown', point)
    addEventListener('resize', view)
  }
  function exit() {
    camera.clearViewOffset()
    world.removeEventListener('pointerdown', point)
    removeEventListener('resize', view)
    document.body.classList.remove('building')
    scene.remove(ghost)
    if (base) {
      scene.remove(base)
      dispose(base)
      base = null
    }
    ghost = null
    done(lot)
  }
  return {
    enter,
    exit,
    get active() {
      return !!ghost
    },
  }
}
