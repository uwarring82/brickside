import { townMap } from './map.js'
import { workshop } from './workshop.js'
import { sites } from './plans.js'
import { studio, dispose } from './studio.js'
import { vehicle } from './models.js'
import * as T from 'three'
import { town, lights, plots } from './town.js'

const $ = (q) => document.querySelector(q),
  world = $('#world'),
  notice = $('#notice'),
  panel = $('#panel'),
  body = $('#body'),
  pad = $('#pad')
const langKey = 'brickside.language'
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
let lang = read(langKey, 'de')
const t = (de, en) => (lang === 'en' ? en : de)
document.documentElement.lang = lang
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(60, 1, 0.04, 250)
const renderer = new T.WebGLRenderer({ canvas: world, antialias: true, alpha: false })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.needsUpdate = true
const dome = lights(scene),
  walls = town(scene)
const spawn = { x: 2, z: 5.2, yaw: 0.15, pitch: 0.107 }
let player = { ...spawn },
  keys = {},
  joy = [0, 0],
  drag = null,
  thumb = null,
  noteTimer = 0,
  dirty = true,
  last = performance.now()
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.fov = camera.aspect < 0.82 ? 80 : 63
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65))
  renderer.setSize(innerWidth, innerHeight, false)
  dirty = true
}
resize()
addEventListener('resize', resize)
const icons = {
  map: 'M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3z M9 2v17 M15 5v17',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2 M12 17v.1',
}
function icon(name) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[name] +
    '"/></svg>'
  )
}
function button(parent, label, fn, symbol = '', cls = '') {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = cls
  b.title = label
  b.setAttribute('aria-label', label)
  if (symbol) b.innerHTML = icon(symbol)
  else b.textContent = label
  b.onclick = fn
  parent.append(b)
  return b
}
function say(text, ms = 3800) {
  clearTimeout(noteTimer)
  notice.textContent = text
  notice.hidden = false
  noteTimer = setTimeout(() => (notice.hidden = true), ms)
}
function reset() {
  keys = {}
  drag = null
  thumb = null
  joy = [0, 0]
  pad.firstElementChild.style.transform = ''
}
function open(title, html = '') {
  if (!panel.open) crew.interrupt()
  reset()
  notice.hidden = true
  panel.querySelector('h1').textContent = title
  body.innerHTML = html
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
  $('#close').setAttribute('aria-label', t('Schließen', 'Close'))
}
function close() {
  crew.interrupt()
  panel.close()
  dirty = true
}
$('#close').onclick = close
panel.addEventListener('cancel', (e) => {
  e.preventDefault()
  close()
})
panel.onclick = (e) => {
  const r = panel.getBoundingClientRect()
  if (
    e.target === panel &&
    (e.clientX < r.x || e.clientX > r.right || e.clientY < r.y || e.clientY > r.bottom)
  )
    close()
}
function help() {
  open(
    'Brickside · 04',
    '<p>' +
      t(
        'Mit dem Daumen links laufen, rechts über das Bild wischen und dich umsehen. Mit der Tastatur gehen W A S D oder die Pfeiltasten. Ziehe die Maus zum Umsehen.',
        'Move with the left stick and swipe the scene to look around. Use WASD or the arrow keys and drag with the mouse.',
      ) +
      '</p><p>' +
      t(
        'Geh in die Bäckerei, suche die Enten am Teich und besuche dein blaues Haus. Die Karte bringt dich direkt zu jedem Ziel.',
        'Step into the bakery, find the ducks and visit your blue house. The map can take you to any stop.',
      ) +
      '</p><div class="row"></div>',
  )
  button(body.lastChild, t('English', 'Deutsch'), () => {
    lang = t('en', 'de')
    save(langKey, lang)
    location.reload()
  })
  button(body.lastChild, t('Zum Start', 'Start over'), () => jump(spawn))
  body.insertAdjacentHTML(
    'beforeend',
    '<p>' +
      t(
        'Tippe auf das Bauteam oder auf Bo und Mila vor der Bäckerei. Erst wenn du den Bauplan bestätigst, wird gebaut. Deine Stadt bleibt in diesem Browser, deine Worte nur bis zum Neuladen.',
        'Tap Builders or Bo and Mila outside the bakery. Nothing is built until you approve the plan. Your town stays in this browser. Your words are forgotten on reload.',
      ) +
      '</p><p>' +
      t(
        'Wähle deinen Look über das Porträt. In der Garage wählst du dein Fahrzeug. Mit P kannst du parken und wieder einsteigen.',
        'Choose your look with the portrait. Pick a ride from the garage. Use P to park and get back on.',
      ) +
      '</p><a href="../01/">01 · ' +
      t('Zu Fuß', 'On foot') +
      '</a> · <a href="../02/">02 · Garage</a> · <a href="../03/">03 · ' +
      t('Bauteam', 'Builders') +
      '</a>',
  )
  body.insertAdjacentHTML(
    'beforeend',
    '<p>' +
      t(
        'Bo und Mila sprechen mit den synthetischen Stimmen Henrik und Runa von Speechify. Der Lautsprecher schaltet den Ton um. Der runde Pfeil wiederholt den Satz.',
        'Bo and Mila have German voice recordings by Speechify. English read-aloud uses an available local device voice.',
      ) +
      '</p>',
  )
  if (location.origin === 'http://127.0.0.1:8765')
    body.querySelectorAll('a').forEach((a) => a.parentElement.removeChild(a))
}
function jump(dest, lot) {
  if (driving) {
    parked = { ...player }
    driving = false
    speed = 0
  }
  if (
    parked &&
    (Math.hypot(parked.x - dest.x, parked.z - dest.z) < ride.r + 0.35 ||
      (sites[lot] &&
        Math.abs(parked.x - sites[lot][0]) < 4 + ride.r &&
        Math.abs(parked.z - sites[lot][1]) < 3 + ride.r))
  )
    parked = { x: 20, z: 0, yaw: Math.PI / 2 }
  player = { ...spawn, ...dest }
  actions()
  close()
}
const names = {
  home: t('Mein Haus', 'My house'),
  loft: 'Loft',
  villa: 'Villa',
  bakery: t('Bäckerei', 'Bakery'),
  market: t('Markt', 'Market'),
  cafe: 'Café',
}
function map() {
  open(t('Stadtplan', 'Town map'), '<div class="grid"></div>')
  const places = plots.map(([k, x, z, f]) => [names[k], { x, z: z + f * 7.7, yaw: f > 0 ? 0 : Math.PI }])
  places.push(
    [t('Brunnen', 'Fountain'), { x: -5, z: 7, yaw: -2.2 }],
    [t('Spielplatz', 'Playground'), { x: 36, z: 15, yaw: -0.56 }],
    [t('Ententeich', 'Duck pond'), { x: -38, z: 11, yaw: 1.04 }],
    [t('Hauptstraße', 'High Street'), spawn],
  )
  places.push(...crew.destinations())
  for (const [name, dest] of places) button(body.firstChild, name, () => jump(dest))
  body.prepend(townMap(player, parked, t, crew.occupied()))
}
$('#brand').onclick = help
button($('#nav'), t('Stadtplan', 'Town map'), map, 'map')
button($('#nav'), t('Hilfe', 'Help'), help, 'help')
function title() {
  const { x, z } = player
  const shop = plots.find(([, a, b]) => Math.abs(x - a) < 5 && Math.abs(z - b) < 4.4)
  return shop
    ? names[shop[0]]
    : x < -28
      ? t('Ententeich', 'Duck pond')
      : x > 28
        ? t('Stadtpark', 'City park')
        : z > 17
          ? t('Blumenweg', 'Flower Lane')
          : z > 6
            ? t('Brunnenplatz', 'Fountain Sq.')
            : t('Hauptstraße', 'High Street')
}
let ride = null,
  speed = 0,
  driving = false,
  parked = null
const eyes = { bike: [0, 1.52, 0.27], scooter: [0, 1.48, 0.3], car: [-0.36, 1.26, 0.34] }
const { garage, config } = studio({
  open,
  button,
  body,
  close,
  t,
  save,
  read,
  icons,
  nav: $('#nav'),
  say,
  startRide,
})
icons.car = 'M4 10l2-6h12l2 6 M2 17v-5l2-2h16l2 2v5H2z M5 17v3 M19 17v3 M6 13h2 M16 13h2'
icons.park = 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M10 17V7h3a3 3 0 0 1 0 6h-3'
const rideButton = button($('#actions'), t('Garage', 'Garage'), () => (driving ? park() : garage()))
const resumeButton = button($('#actions'), t('Einsteigen', 'Get on'), () => mount(), '', 'alt')
function actions() {
  rideButton.innerHTML = icon(driving ? 'park' : 'car') + (driving ? t('Parken', 'Park') : 'Garage')
  rideButton.title = driving ? t('Parken', 'Park') : 'Garage'
  rideButton.setAttribute('aria-label', rideButton.title)
  resumeButton.hidden = !parked || Math.hypot(player.x - parked.x, player.z - parked.z) > 4.4
}
function startRide({ type, color }) {
  // A new ride always starts parallel to the street, away from buildings.
  if (ride) {
    scene.remove(ride.model)
    dispose(ride.model)
  }
  const model = vehicle(type, color)
  model.children[0].receiveShadow = true
  scene.add(model)
  ride = { type, model, r: type === 'car' ? 1.86 : 1.04 }
  const z = player.z < 11 ? 0 : 22
  const x = T.MathUtils.clamp(player.x, -20, 20)
  parked = { x, z, yaw: x < 0 ? -Math.PI / 2 : Math.PI / 2 }
  mount()
}
function mount() {
  if (!parked) return
  player = { ...parked, pitch: -0.18 }
  parked = null
  driving = true
  speed = 0
  dirty = true
  actions()
  say(
    t(
      'Links lenken und Gas geben · Parken zum Aussteigen',
      'Use the stick to steer and drive · Park to get off',
    ),
  )
}
function park() {
  if (!driving) return
  const { x, z, yaw } = player
  let landing
  for (const dist of [ride.r + 0.65, ride.r + 1.4, ride.r + 2.4]) {
    for (let i = 0; i < 16; i++) {
      const a = yaw + Math.PI * (0.5 + i / 8),
        px = x + Math.sin(a) * dist,
        pz = z + Math.cos(a) * dist
      if (free(px, pz)) {
        landing = { x: px, z: pz, yaw: a, pitch: -0.21 }
        break
      }
    }
    if (landing) break
  }
  if (!landing) {
    say(t('Hier ist es eng. Fahr ein Stück weiter.', 'Too tight here. Try a little farther on.'))
    return
  }
  parked = { x, z, yaw }
  player = landing
  speed = 0
  driving = false
  dirty = true
  actions()
}
function drive(dt, throttle, steer) {
  const max = { bike: 5.7, scooter: 8, car: 10 }[ride.type]
  speed = T.MathUtils.damp(speed, T.MathUtils.clamp(throttle, -0.45, 1) * max, throttle ? 3.5 : 7, dt)
  if (Math.abs(speed) < 0.03) speed = 0
  const { x, z } = player
  player.yaw += steer * dt * (ride.type === 'car' ? 1.6 : 2.1)
  const nx = x - Math.sin(player.yaw) * speed * dt,
    nz = z - Math.cos(player.yaw) * speed * dt
  if (free(nx, nz, ride.r)) {
    player.x = nx
    player.z = nz
  } else speed = 0
  dirty = true
}
actions()

function down(...names) {
  return names.some((n) => keys[n]) ? 1 : 0
}
addEventListener('keydown', (e) => {
  if (panel.open || e.altKey || e.ctrlKey || e.metaKey) return
  if (e.code === 'KeyB') return crew.talk()
  if (e.code === 'KeyG') return garage()
  if (e.code === 'KeyP' && !e.repeat) return driving ? park() : !resumeButton.hidden ? mount() : undefined
  if (e.code === 'KeyM') return map()
  if (e.code === 'KeyH') return help()
  if (e.code.startsWith('Arrow')) e.preventDefault()
  keys[e.code] = true
})
addEventListener('keyup', (e) => delete keys[e.code])
addEventListener('blur', reset)
document.addEventListener('visibilitychange', reset)
world.onpointerdown = (e) => {
  if (drag || e.button !== 0) return
  world.setPointerCapture(e.pointerId)
  drag = e
}
world.onpointermove = (e) => {
  if (e.pointerId !== drag?.pointerId) return
  player.yaw -= (e.clientX - drag.clientX) * 0.005
  player.pitch = T.MathUtils.clamp(player.pitch - (e.clientY - drag.clientY) * 0.004, -1.23, 1.23)
  dirty = true
  drag = e
}
world.onlostpointercapture = (e) => {
  if (e.pointerId === drag?.pointerId) drag = null
}
function stick(e) {
  if (e.pointerId !== thumb) return
  const r = pad.getBoundingClientRect(),
    x = e.clientX - r.left - r.width / 2,
    y = e.clientY - r.top - r.height / 2
  const dist = Math.max(r.width * 0.32, Math.hypot(x, y))
  joy = [x / dist, -y / dist]
  pad.firstElementChild.style.transform =
    'translate(' + joy[0] * r.width * 0.28 + 'px,' + -joy[1] * r.width * 0.28 + 'px)'
}
pad.onpointerdown = (e) => {
  if (thumb === null) {
    thumb = e.pointerId
    pad.setPointerCapture(thumb)
    stick(e)
  }
}
pad.onpointermove = stick
pad.onlostpointercapture = (e) => {
  if (e.pointerId === thumb) {
    thumb = null
    joy = [0, 0]
    pad.firstElementChild.style.transform = ''
  }
}
function free(x, z, r = 0.29) {
  return (
    (!parked || Math.hypot(parked.x - x, parked.z - z) > ride.r + 0.06) &&
    Math.abs(x) < 56 &&
    z > -28 &&
    z < 48 &&
    !walls.some((w) => Math.abs(w.x - x) < w.w + r && Math.abs(w.z - z) < w.d + r)
  )
}
function move(dt) {
  const f = joy[1] + down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown'),
    s = down('KeyD') - down('KeyA')
  const turn = down('ArrowLeft') - down('ArrowRight') - joy[0]
  if (driving) {
    if (speed || f || turn || s) drive(dt, f, turn - s)
    return
  }
  if (!f && !turn && !s) return
  player.yaw += turn * dt * 2
  const { x, z, yaw } = player,
    a = Math.cos(yaw),
    b = Math.sin(yaw)
  const step = (dt * (keys.ShiftLeft ? 6 : 3.75)) / Math.max(1, Math.hypot(f, s))
  const nx = x + (a * s - b * f) * step,
    nz = z - (a * f + b * s) * step
  if (free(nx, z)) player.x = nx
  if (free(player.x, nz)) player.z = nz
  dirty = true
}
function draw() {
  const { x, z, yaw, pitch } = player
  camera.position.set(x, 1.61, z)
  camera.rotation.set(pitch, yaw, 0, 'YXZ')
  if (ride) {
    const pos = driving ? player : parked
    ride.model.position.set(pos.x, 0.02, pos.z)
    ride.model.rotation.y = pos.yaw
    if (driving) camera.position.copy(ride.model.localToWorld(new T.Vector3(...eyes[ride.type])))
    resumeButton.hidden = !parked || Math.hypot(x - parked.x, z - parked.z) > 4.4
  }
  dome.position.copy(camera.position)
  renderer.render(scene, camera)
  $('#location').textContent = title()
  dirty = false
}
function tick(time) {
  const dt = Math.max(0, Math.min(0.1, (time - last) / 1000))
  last = time
  if (!panel.open) move(dt)
  if (dirty) draw()
  requestAnimationFrame(tick)
}
const crew = workshop({
  scene,
  camera,
  world,
  walls,
  render(shadows) {
    dirty = true
    if (shadows) renderer.shadowMap.needsUpdate = true
  },
  visit: jump,
  read,
  save,
  open,
  close,
  body,
  panel,
  button,
  actions: $('#actions'),
  icons,
  icon,
  t,
  lang,
  say,
})
draw()
world.dataset.ready = 'true'
say(t('Links laufen · Zum Umsehen wischen', 'Use the stick to move · Drag to look'), 6500)
requestAnimationFrame(tick)
