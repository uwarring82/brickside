import * as T from 'three'
import { doll, vehicle } from './models.js'

const palette = ['#fa4776', '#1eb4ad', '#ffb416', '#9b6bd7', '#4572cc', '#263357']
const hair = ['#382639', '#733d25', '#c25934', '#f1ad47', '#ffe088', '#8e5cb9']
const skin = ['#ffce17', '#ffe2c3', '#f7bf90', '#e19965', '#c97848', '#8b4933', '#5b342b']
export const look = {
  hat: 'knit',
  scarf: true,
  accent: palette[0],
  face: 0,
  top: 0,
  skin: skin[2],
  hair: hair[1],
  style: 1,
  shirt: palette[0],
  pants: palette[4],
}
export function dispose(group) {
  group?.traverse((m) => {
    if (m.isInstancedMesh) {
      m.dispose()
      if (m.geometry.userData.catalog) {
        if (m.material.transparent || m.material.userData.site) m.material.dispose()
        return
      }
    }
    if (m.isMesh) {
      m.geometry.dispose()
      m.material.dispose()
    }
  })
}
let renderer
// Only render when the visitor changes the design or drags the model.
export function preview(host, model, type = 'doll') {
  if (!renderer) {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  }
  const canvas = renderer.domElement
  canvas.className = 'portrait'
  host.replaceChildren(canvas)
  const width = host.clientWidth || 96,
    height = host.clientHeight || 96
  renderer.setSize(width, height, false)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, width / height, 0.05, 60)
  const sun = new T.DirectionalLight(0xffefda, 2.25)
  sun.position.set(-4, 7, 5)
  scene.add(new T.HemisphereLight(0xfffaff, 0xffeee6, 1.9), sun, model)
  if (type === 'crew') {
    camera.position.set(0.12, 1.58, 1.96)
    camera.lookAt(0, 1.53, 0)
  } else if (type === 'portrait') {
    camera.position.set(0.12, 1.61, 1.98)
    camera.lookAt(0, 1.55, 0)
  } else if (type === 'doll') {
    camera.position.set(0.66, 1.14, 3.51)
    camera.lookAt(0, 1.095, 0)
  } else if (type === 'kit') {
    const box = new T.Box3().setFromObject(model)
    const size = box.getSize(new T.Vector3())
    const aim = box.getCenter(new T.Vector3())
    const elevation = size.y < 3.5 ? 0.53 : 0.32
    const radius = Math.hypot(size.x, size.z) / 2
    const frame = Math.max(
      radius / camera.aspect,
      (size.y / 2) * Math.cos(elevation) + radius * Math.sin(elevation),
    )
    const distance = frame / Math.tan(T.MathUtils.degToRad(camera.fov / 2)) + radius * 0.68
    camera.position.setFromSphericalCoords(distance, Math.PI / 2 - elevation, 0.34).add(aim)
    camera.lookAt(aim)
  } else {
    camera.position.set(-1.7, 1.35, -1.77).multiplyScalar(model.userData.gear?.track ? 2.25 : 1)
    camera.lookAt(0, 0.63, 0)
  }
  const draw = () => renderer.render(scene, camera)
  let start
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    start = e.clientX
  }
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) {
      model.rotation.y += (e.clientX - start) * 0.017
      start = e.clientX
      draw()
    }
  }
  draw()
}
export function studio({ button, open, body, close, t, save, read, icons, nav, say, startRide, onLook }) {
  const config = { ...look, ...read('brickside.08.look', read('brickside.look', {})) }
  const rideNames = {
    bike: t('Fahrrad', 'Bicycle'),
    scooter: t('Roller', 'Scooter'),
    car: t('Cabrio', 'Car'),
    roadster: 'Roadster 3183',
    pickup: 'Pickup 3186',
    atv: 'Quad 3935',
  }
  const paintNames = t(
    ['Pink', 'Türkis', 'Gelb', 'Lila', 'Blau', 'Nachtblau'],
    ['Pink', 'Teal', 'Gold', 'Purple', 'Blue', 'Navy'],
  )
  let model
  function show(vehicleMode) {
    open(
      vehicleMode ? t('Meine Garage', 'My garage') : t('Mein Look', 'My look'),
      '<div id="showcase"></div><div id="options"></div>',
    )
    const host = body.firstChild,
      options = body.lastChild
    let current = { ...config },
      ride = read('brickside.08.ride', read('brickside.ride', { type: 'bike', color: palette[1] }))
    function refresh() {
      dispose(model)
      model = vehicleMode ? vehicle(ride.type, ride.color) : doll(current)
      preview(host, model, vehicleMode ? ride.type : 'doll')
    }
    function optionsRow(name, values, labels, target, key, color = false) {
      const row = document.createElement('div')
      row.className = 'choice'
      if (name) {
        const text = document.createElement('span')
        text.textContent = name
        row.append(text)
      }
      options.append(row)
      const select = () =>
        row
          .querySelectorAll('button')
          .forEach((b, i) => b.setAttribute('aria-pressed', target[key] === values[i]))
      values.forEach((v, i) => {
        const label = labels?.[i] || name + ' ' + (i + 1)
        const b = button(row, label, () => {
          target[key] = v
          refresh()
          select()
        })
        if (color) {
          b.className = 'swatch'
          b.style.background = v
          b.textContent = ''
        }
      })
      select()
    }
    if (vehicleMode) {
      optionsRow('', Object.keys(rideNames), Object.values(rideNames), ride, 'type')
      optionsRow(t('Farbe', 'Colour'), palette, paintNames, ride, 'color', true)
    } else {
      optionsRow(
        '',
        ['knit', 'elf', 'ears', null],
        t(['Mütze', 'Wichtel', 'Ohrwärmer', 'Ohne'], ['Beanie', 'Elf hat', 'Earmuffs', 'Bare']),
        current,
        'hat',
      )
      optionsRow('', [true, false], t(['Mit Schal', 'Ohne Schal'], ['Scarf', 'No scarf']), current, 'scarf')
      optionsRow(t('Winter', 'Winter'), palette, paintNames, current, 'accent', true)
      optionsRow(
        t('Frisur', 'Haircut'),
        [0, 1, 2, 3, 4, 5, 6],
        ['1', '2', '3', '4', '5', '6', '7'],
        current,
        'style',
      )
      optionsRow(t('Gesicht', 'Face'), [0, 1, 2, 3], ['1', '2', '3', '4'], current, 'face')
      optionsRow(t('Muster', 'Pattern'), [0, 1, 2], ['1', '2', '3'], current, 'top')
      for (const [name, values, key] of [
        [t('Hautton', 'Skin'), skin, 'skin'],
        [t('Haare', 'Hair'), hair, 'hair'],
        [t('Oberteil', 'Top'), palette, 'shirt'],
        [t('Hose', 'Pants'), palette, 'pants'],
      ])
        optionsRow(name, values, null, current, key, true)
    }
    button(
      body,
      vehicleMode ? t('Losfahren', 'Take a ride') : t('Das bin ich!', 'That’s me!'),
      () => {
        if (vehicleMode) {
          save('brickside.08.ride', ride)
          close()
          startRide(ride)
        } else {
          Object.assign(config, current)
          save('brickside.08.look', config)
          portrait()
          onLook()
          close()
          say(t('Look gewählt!', 'Look selected!'))
        }
      },
      '',
      'primary',
    )
    refresh()
  }
  icons.person = 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2Z'
  const avatar = button(nav, t('Mein Look', 'My look'), () => show(false), 'person')
  nav.prepend(avatar)
  function portrait() {
    const m = doll(config),
      host = document.createElement('div')
    preview(host, m, 'portrait')
    const pic = document.createElement('img')
    pic.alt = ''
    pic.src = host.firstChild.toDataURL()
    avatar.replaceChildren(pic)
    dispose(m)
  }
  portrait()
  return { garage: () => show(true), config }
}
