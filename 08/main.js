import { neighbourhood } from './life.js'
import { christmas } from './christmas.js'
import { footprints } from './snow.js'
import { bench } from './bench.js'
import { outings } from './outings.js'
import { townMap } from './map.js'
import { workshop } from './workshop.js'
import { sites } from './plans.js'
import { studio, dispose } from './studio.js'
import { vehicle, rider } from './models.js'
import { drive } from './driving.js'
import { ambience } from './ambience.js'
import * as T from 'three'
import { town } from './town.js'
import { clearAt, junctions, landmarkNames, streets, streetNames, siteNames } from './layout.js'
import { landscape } from './landscape.js'
import { weatherControls } from './weather.js'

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
  camera = new T.PerspectiveCamera(60, 1, 0.06, 9800)
const renderer = new T.WebGLRenderer({ canvas: world, antialias: true, alpha: false })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.needsUpdate = true
notice.textContent = t('Deep Cove · Lade LEGO Friends …', 'Deep Cove · Loading LEGO Friends …')
const { pivot, launch, fleet, ground, walls, places, inside: sheltered, signs } = await town(scene)
const environment = landscape(scene, renderer, sheltered)
const waterfront = { x: -28.15, z: 18.1, yaw: 0.015, pitch: -0.025 }
const spawn = { x: 0, z: 19.4, yaw: 0, pitch: 0.225 }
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
    'Brickside · 08',
    '<p>' +
      t(
        'Mit dem Daumen links laufen, rechts über das Bild wischen und dich umsehen. Mit der Tastatur gehen W A S D oder die Pfeiltasten. Ziehe die Maus zum Umsehen.',
        'Move with the left stick and swipe the scene to look around. Use WASD or the arrow keys and drag with the mouse.',
      ) +
      '</p><p>' +
      t(
        'Besuche das Friends-Café und folge dem Ahornweg bis zum Reitcamp. Tippe auf ein nummeriertes Schild, um auf diesem Grundstück zu bauen. Der Stadtplan zeigt die freien Plätze.',
        'Visit the Friends café and follow Maple Way to the riding camp. Tap a numbered sign to build on that plot. The map shows available plots.',
      ) +
      '</p><div class="row"></div>',
  )
  body.firstChild.textContent += t(
    ' Stadtplan → Spielplatz oder Kajaksteg. Auf einem freien Bauplatz kannst du selbst bauen.',
    ' Map → Playground or Kayak dock. Visit an open plot to build by hand.',
  )
  body.firstChild.textContent += t(
    ' Hole die Geschenke am Weihnachtsbaum. Tippe auf den Pfeil für das nächste Ziel oder laufe selbst. Am Zedernweg kannst du ausreiten.',
    ' Collect gifts by the Christmas tree. Follow the arrow to jump to the next stop or walk there yourself. Ride the pony on Cedar Drive.',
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
        'Tippe auf das Bauteam oder auf Bo und Mila am Steg. Erst wenn du den Bauplan bestätigst, wird gebaut. Deine Stadt bleibt in diesem Browser, deine Worte nur bis zum Neuladen.',
        'Tap Builders or Bo and Mila by the pier. Nothing is built until you approve the plan. Your town stays in this browser. Your words are forgotten on reload.',
      ) +
      '</p><p>' +
      t(
        'Wähle deinen Look über das Porträt. In der Garage wählst du dein Fahrzeug. Mit W gibst du Gas. Mit S bremst du und fährst rückwärts. Mit A und D lenkst du. Wechsle mit C oder dem Kamerasymbol die Ansicht. P parkt dein Fahrzeug oder lässt dich wieder einsteigen.',
        'Choose your look with the portrait. Pick a ride from the garage. Use W and S to accelerate, brake and reverse. Steer with A and D. Switch views with C or the camera button. Use P to park and get back on.',
      ) +
      '</p><a href="../01/">01 · ' +
      t('Zu Fuß', 'On foot') +
      '</a> · <a href="../02/">02 · Garage</a> · <a href="../03/">03 · ' +
      t('Bauteam', 'Builders') +
      '</a> · <a href="../04/">04 · ' +
      t('Stimmen', 'Voices') +
      '</a>',
  )
  body.insertAdjacentHTML(
    'beforeend',
    '<p>' +
      t(
        'Bo und Mila sprechen mit den synthetischen Stimmen Henrik und Runa von Speechify. Der Lautsprecher im Gespräch schaltet die Stimmen um. Der Lautsprecher neben der Wetteranzeige steuert die Umgebungsgeräusche. Der runde Pfeil wiederholt den Satz.',
        'Bo and Mila have German voice recordings by Speechify. English read-aloud uses an available local device voice. The speaker by the weather display controls ambient sound separately.',
      ) +
      '</p>',
  )
  body.insertAdjacentHTML(
    'beforeend',
    '<p><a href="./trails-credits.txt">08 · LDraw</a> · <a href="./winter-credits.txt">07 · LDraw</a> · <a href="./credits.txt">LDraw.org · ' +
      t('Teile & Mitwirkende', 'Parts & contributors') +
      '</a></p>',
  )
  if (location.origin === 'http://127.0.0.1:8765')
    body.querySelectorAll('a[href^="../0"]').forEach((a) => a.remove())
}
function jump(dest, lot) {
  renderer.shadowMap.needsUpdate = true
  if (driving) {
    parked = { ...player }
    driving = false
    ride.gear.speed = 0
  }
  if (
    parked &&
    (Math.hypot(parked.x - dest.x, parked.z - dest.z) < ride.r + 0.35 ||
      (sites[lot] &&
        Math.abs(parked.x - sites[lot][0]) < 4 + ride.r &&
        Math.abs(parked.z - sites[lot][1]) < 3 + ride.r))
  )
    parked = { x: 20, z: 0, yaw: Math.PI / 2 }
  player = { ...spawn, ...dest, lot }
  actions()
  close()
}
const names = landmarkNames(t),
  addresses = siteNames(t)
const [maple, forest] = streetNames(t)
function map() {
  open(t('Stadtplan', 'Town map'), '<div class="grid"></div>')
  const grid = body.firstChild
  const portrait = innerWidth / innerHeight < 0.82
  const destinations = places.map(({ id, x, z, yaw, width, depth, height }) => {
    const distance = Math.max(width, depth) * (portrait ? 1.52 : 1.04) + 1
    const radius = Math.min(id === '3185' ? 33 : portrait ? 20 : 17, distance)
    return [
      names[id],
      {
        label: names[id],
        x: x + Math.sin(yaw) * radius,
        z: z + Math.cos(yaw) * radius,
        yaw,
        pitch: -0.14,
        height: height * 0.46 + radius * 0.14,
      },
    ]
  })
  destinations.push(
    holiday.tree,
    [t('Spielplatz', 'Playground'), { x: 36, z: 15, yaw: -0.56 }],
    ['Gallant Wharf', { x: -44, z: 11, yaw: 1.79, pitch: -0.04 }],
    [t('Kajaksteg', 'Kayak dock'), { x: -38, z: 28, yaw: 0.87, pitch: -0.39 }],
    ['Panorama Park', { x: -26.8, z: 35.9, yaw: 1.96, pitch: -0.1 }],
    [t('Uferweg', 'Waterfront'), waterfront],
    [t('Hauptstraße', 'High Street'), { x: 2, z: 5.2, yaw: 0.15, pitch: 0.107 }],
  )
  destinations.push(
    [t('Zedernweg', 'Cedar Drive'), { x: 104, z: -6, yaw: 0, pitch: -0.1 }],
    [maple, { x: 30, z: 0, yaw: -Math.PI / 2, pitch: -0.05 }],
    [forest, { x: 97, z: 22, yaw: Math.PI / 2, pitch: -0.05 }],
  )
  for (const [name, dest] of destinations) button(grid, name, () => jump(dest))
  const occupied = crew.occupied()
  const lots = crew.destinations()
  const goLot = (i) => jump(lots[i][1], i)
  const art = townMap(player, parked, t, occupied, places, goLot)
  const label = document.createElement('h2')
  label.textContent =
    t('Bauplätze', 'Building plots') + ' · ' + occupied.filter((c) => !c).length + ' ' + t('frei', 'open')
  const listing = document.createElement('div')
  listing.className = 'grid lot-list'
  for (const [i, [name]] of lots.entries()) {
    const b = button(listing, name, () => goLot(i))
    b.dataset.lot = i + 1
    b.classList.toggle('taken', !!occupied[i])
  }
  body.prepend(art, label, listing)
}
$('#brand').onclick = help
button($('#nav'), t('Stadtplan', 'Town map'), map, 'map')
button($('#nav'), t('Hilfe', 'Help'), help, 'help')
function title() {
  if (player.label) return player.label
  if (Math.hypot(player.x, player.z - 11) < 9.7) return t('Festplatz', 'Tree Square')
  if (player.lot != null) return addresses[player.lot]
  const { x, z } = player
  const lot = sites.findIndex(([a, b]) => Math.abs(x - a) < 5.2 && Math.abs(z - b) < 4.2)
  if (lot >= 0) return addresses[lot]
  const shop = places.find(
    (p) => Math.abs(x - p.x) < p.width / 2 + 0.5 && Math.abs(z - p.z) < p.depth / 2 + 0.5,
  )
  if (shop) return names[shop.id]
  if (x < -19 && z > 31) return 'Panorama Park'
  if (x < -25) return 'Deep Cove'
  if (z < -5 && Math.abs(x - 104) < 13) return t('Zedernweg', 'Cedar Drive')
  if (x > 108) return names['3185']
  if (x > 25) return z < 5 ? maple : z > 17 ? forest : t('Stadtpark', 'City park')
  return z > 17
    ? t('Blumenweg', 'Flower Lane')
    : z > 6
      ? t('Weihnachtsplatz', 'Christmas Square')
      : t('Hauptstraße', 'High Street')
}
let ride = null,
  outside = read('brickside.05.outside', true),
  lookYaw = 0,
  orbiting = false,
  driving = false,
  parked = null
const eyes = {
  roadster: [-0.26, 1.55, 0.14],
  pickup: [-0.28, 1.61, 0.14],
  atv: [0, 1.64, 0.15],
  bike: [0, 1.52, 0.27],
  scooter: [0, 1.48, 0.3],
  car: [-0.19, 1.48, 0.08],
}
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
  onLook: updateRider,
})
function updateRider() {
  if (!ride) return
  if (ride.driver) {
    ride.model.remove(ride.driver)
    dispose(ride.driver)
  }
  ride.driver = rider(config, ride.type)
  ride.model.add(ride.driver)
  dirty = true
}
icons.camera = 'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0'
const viewButton = button(
  $('#conditions'),
  t('Kamera wechseln', 'Switch camera'),
  switchCamera,
  'camera',
  'round',
)
function viewDefault() {
  orbiting = false
  lookYaw = outside ? -0.55 : 0
  player.pitch = outside ? -0.31 : -0.18
  dirty = true
}
function switchCamera() {
  outside = !outside
  save('brickside.05.outside', outside)
  viewDefault()
}
icons.car = 'M4 10l2-6h12l2 6 M2 17v-5l2-2h16l2 2v5H2z M5 17v3 M19 17v3 M6 13h2 M16 13h2'
icons.park = 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M10 17V7h3a3 3 0 0 1 0 6h-3'
const rideButton = button($('#actions'), t('Garage', 'Garage'), () => (driving ? park() : garage()))
const resumeButton = button($('#actions'), t('Einsteigen', 'Get on'), () => mount(), '', 'alt')
function actions() {
  viewButton.hidden = !driving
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
  model.userData.mobile = true
  scene.add(model)
  ride = { type, model, gear: model.userData.gear, r: model.userData.gear.track ? 2.03 : 1.04 }
  updateRider()
  const z = streets[player.z < 11 ? 0 : 1]
  const x = T.MathUtils.clamp(player.x, junctions[0] + 2, junctions.at(-1) - 2)
  const outward = x < 0 || (z === 0 && x < junctions.at(-1) - 6)
  parked = { x, z, yaw: outward ? -Math.PI / 2 : Math.PI / 2 }
  mount()
}
function mount() {
  renderer.shadowMap.needsUpdate = true
  if (!parked) return
  player = { ...parked }
  viewDefault()
  parked = null
  driving = true
  ride.gear.speed = 0
  dirty = true
  actions()
  say(
    t(
      'Mit dem Stick lenken · Ansicht per Kamerasymbol wechseln',
      'Drive with the stick · Tap the camera to switch views',
    ),
  )
}
function park() {
  renderer.shadowMap.needsUpdate = true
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
  notice.hidden = true
  parked = { x, z, yaw }
  player = landing
  ride.gear.speed = 0
  driving = false
  dirty = true
  actions()
}
// A short row of overlapping discs follows the vehicle orientation.
function clearRoad(x, z, yaw) {
  const size = ride.gear.track > 0 ? 0.96 : 0.48
  const dx = (Math.sin(yaw) * ride.gear.length) / 2
  const dz = (Math.cos(yaw) * ride.gear.length) / 2
  return free(x, z, size) && free(x + dx, z + dz, size) && free(x - dx, z - dz, size)
}
actions()

function down(...names) {
  return names.some((n) => keys[n]) ? 1 : 0
}
addEventListener('keydown', (e) => {
  if (panel.open || e.altKey || e.ctrlKey || e.metaKey) return
  if (editor.active) {
    if (e.code === 'Escape') editor.exit()
    return
  }
  if (trip.mode) {
    if (e.code === 'Escape') return trip.exit()
    keys[e.code] = true
    return
  }
  if (e.code === 'KeyC' && driving && !e.repeat) return switchCamera()
  if (e.code === 'KeyB') return crew.talk()
  if (e.code === 'KeyG') return garage()
  if (e.code === 'KeyP' && !e.repeat) return driving ? park() : !resumeButton.hidden ? mount() : undefined
  if (e.code === 'KeyT') return weather()
  if (e.code === 'KeyM') return map()
  if (e.code === 'KeyH') return help()
  if (e.code.startsWith('Arrow')) e.preventDefault()
  keys[e.code] = true
})
addEventListener('keyup', (e) => delete keys[e.code])
addEventListener('blur', reset)
document.addEventListener('visibilitychange', reset)
world.onpointerdown = (e) => {
  if (editor.active || trip.mode || drag || e.button !== 0) return
  world.setPointerCapture(e.pointerId)
  drag = e
}
world.onpointermove = (e) => {
  if (e.pointerId !== drag?.pointerId) return
  const dx = (e.clientX - drag.clientX) * 0.005
  if (driving) {
    lookYaw -= dx
    orbiting = true
  } else player.yaw -= dx
  player.pitch = T.MathUtils.clamp(player.pitch - (e.clientY - drag.clientY) * 0.004, -1.23, 1.23)
  if (driving && outside) player.pitch = Math.min(-0.06, player.pitch)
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
  return (!parked || Math.hypot(parked.x - x, parked.z - z) > ride.r + 0.06) && clearAt(walls, x, z, r)
}
let walking = 0,
  stride = 0
function move(dt) {
  if (editor.active) return
  const f = joy[1] + down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown'),
    s = down('KeyD') - down('KeyA')
  const turn = down('ArrowLeft') - down('ArrowRight') - joy[0]
  if (trip.mode) {
    trip.move(dt, T.MathUtils.clamp(f, -1, 1), T.MathUtils.clamp(turn - s, -1, 1))
    dirty = true
    return
  }
  if (driving) {
    if (ride.gear.speed || ride.gear.steering || f || turn || s) {
      drive(ride.gear, player, dt, f, turn - s, clearRoad)
      // Keep the road ahead in view as we pull away. Preserve a manual orbit.
      if (outside && !orbiting)
        lookYaw = T.MathUtils.damp(lookYaw, -0.55 / (1 + Math.abs(ride.gear.speed)), 4, dt)
      dirty = true
    }
    return
  }
  walking = T.MathUtils.damp(walking, f || s ? 1 : 0, 12, dt)
  if (!f && !turn && !s && walking < 0.001) return
  if (f || s) {
    player.height = 1.61
    delete player.lot
    delete player.label
  }
  player.yaw += turn * dt * 2
  const { x, z, yaw } = player,
    a = Math.cos(yaw),
    b = Math.sin(yaw)
  const step = (walking * dt * (keys.ShiftLeft ? 5.3 : 2.85)) / Math.max(1, Math.hypot(f, s))
  const nx = x + (a * s - b * f) * step,
    nz = z - (a * f + b * s) * step
  if (free(nx, z)) player.x = nx
  if (free(player.x, nz)) player.z = nz
  const travel = Math.hypot(player.x - x, player.z - z)
  stride += travel
  if (travel && !still.matches) player.height = 1.61 + 0.028 * walking * Math.sin(stride * 9.8)
  if (travel) tracks.step(player, travel, Math.atan2(player.x - x, player.z - z))
  else if (player.height < 1.7) player.height = 1.61
  dirty = true
}
function driveCamera() {
  const { x, z, yaw, pitch } = player
  if (!outside) {
    camera.position.copy(ride.model.localToWorld(new T.Vector3(...eyes[ride.type])))
    camera.rotation.set(pitch, yaw + lookYaw, 0, 'YXZ')
    return
  }
  const car = ride.gear.track > 0
  const distance = (car ? 5.3 : 3.9) * (camera.aspect < 0.82 ? 1.22 : 1)
  const dx = Math.sin(yaw + lookYaw) * Math.cos(pitch)
  const dz = Math.cos(yaw + lookYaw) * Math.cos(pitch)
  // Pull the orbit in before a wall can hide the rider.
  let d = 0
  while (d < distance && free(x + (d + 0.15) * dx, z + (d + 0.15) * dz, 0.18)) d += 0.15
  const target = new T.Vector3(x, 0.92, z)
  camera.position.set(x + dx * d, target.y - d * Math.sin(pitch) + (distance - d) * 0.78, z + dz * d)
  camera.lookAt(target)
}
function draw(dt = 0) {
  const { x, z, yaw, pitch } = player
  if (!editor.active && !trip.mode) {
    camera.position.set(x, player.height ?? 1.61, z)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
  }
  if (ride) {
    const pos = driving ? player : parked
    ride.model.position.set(pos.x, -0.018, pos.z)
    ride.model.rotation.y = pos.yaw
    ride.driver.visible = driving && outside
    ride.model.userData.updateWheels(ride.driver)
    if (driving) driveCamera()
    resumeButton.hidden = !parked || Math.hypot(x - parked.x, z - parked.z) > 4.4
  }
  const seconds = panel.open || editor.active ? 0 : dt
  life.update(seconds, player, parked, driving)
  holiday.update(seconds, player, !!(trip.mode || editor.active || driving))
  trip.water(seconds, conditions.wind)
  tracks.update(seconds, conditions.snow)
  tracks.observe(life, driving ? ride.model : null, crew.helpers)
  if (!panel.open) contextActions()
  environment.update(camera, dt, dirty, driving || trip.mode)
  renderer.render(scene, camera)
  $('#location').textContent = title()
  dirty = false
}
let elapsed = 0
const still = matchMedia('(prefers-reduced-motion: reduce)')
function tick(time) {
  const dt = Math.max(0, Math.min(0.1, (time - last) / 1000))
  last = time
  if (!panel.open) move(dt)
  listen(player, conditions, altitude, driving ? ride.gear.speed : 0)
  if (!panel.open) elapsed = Math.min(0.1, elapsed + dt)
  if (dirty || (!panel.open && !still.matches && elapsed >= 1 / 30)) {
    draw(elapsed)
    elapsed = 0
  }
  requestAnimationFrame(tick)
}
const crew = workshop({
  scene,
  camera,
  world,
  walls,
  signs,
  selectPlot: (i) => jump(crew.destinations()[i][1], i),
  currentLot: () =>
    player.lot ?? sites.findIndex(([x, z]) => Math.abs(player.x - x) < 5.2 && Math.abs(player.z - z) < 4.2),
  render(shadows) {
    dirty = true
    if (shadows) {
      renderer.shadowMap.needsUpdate = true
      environment.invalidate()
    }
  },
  visit: jump,
  brickSound: () => listen.brick(),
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
const listen = ambience({ button, icon, read, save, t, panel, sheltered })
let conditions, altitude
const weather = weatherControls({
  open,
  close,
  body,
  t,
  button,
  read,
  save,
  apply(w) {
    dirty = true
    conditions = w
    altitude = environment.apply(w)
    return altitude
  },
})
const editor = bench({
  scene,
  camera,
  world,
  button,
  t,
  say,
  crew,
  refresh() {
    dirty = true
    renderer.shadowMap.needsUpdate = true
  },
  done(i) {
    jump(crew.destinations()[i][1], i)
  },
})
const life = neighbourhood(scene)
const holiday = christmas({
  scene,
  button,
  t,
  jump,
  read,
  save,
  say,
  bells: listen.bells,
  refresh() {
    dirty = true
    renderer.shadowMap.needsUpdate = true
    environment.invalidate()
  },
})
const trip = outings({
  life,
  scene,
  camera,
  pivot,
  launch,
  fleet,
  config,
  t,
  say,
  leave(kind) {
    reset()
    notice.hidden = true
    if (kind === 'slide' && free(42, 16.55)) player = { x: 42, z: 16.55, yaw: 0, pitch: -0.15 }
    contextActions()
    dirty = true
    renderer.shadowMap.needsUpdate = true
  },
})
const play = document.createElement('div')
play.id = 'play'
document.body.append(play)
let previous
function contextActions() {
  const near = (x, z, r) => Math.hypot(player.x - x, player.z - z) < r
  const lot = player.lot ?? sites.findIndex(([x, z]) => near(x, z, 6.6))
  const mode =
    editor.active || driving
      ? ''
      : trip.mode
        ? 'exit'
        : near(104, -6, 5)
          ? 'pony'
          : near(38, 11, 8)
            ? 'park'
            : near(-41.5, 28, 6.8) && Math.abs(player.z - 28) < 1.1
              ? 'dock'
              : crew.editable(lot)
                ? 'lot' + lot
                : ''
  if (mode === previous) return
  previous = mode
  play.replaceChildren()
  const begin = (kind) => {
    reset()
    notice.hidden = true
    trip.enter(kind)
    dirty = true
    contextActions()
  }
  if (mode === 'exit')
    button(play, trip.mode === 'paddle' ? t('Zum Steg', 'Return to dock') : t('Absteigen', 'Get off'), () =>
      trip.exit(),
    )
  if (mode === 'park') {
    button(play, t('Schaukeln', 'Swing'), () => begin('swing'))
    button(play, t('Rutschen', 'Slide'), () => begin('slide'))
  }
  if (mode === 'pony') button(play, t('Ausreiten', 'Ride pony'), () => begin('horse'))
  if (mode === 'dock') button(play, t('Kajak fahren', 'Paddle'), () => begin('paddle'))
  if (mode.startsWith('lot'))
    button(play, t('Selbst bauen', 'Build by hand'), () => {
      reset()
      notice.hidden = true
      editor.enter(lot)
    })
}
const tracks = footprints(scene, ground, sheltered)
draw()
world.dataset.ready = 'true'
say(t('Frohe Weihnachten · Zum Umsehen wischen', 'Merry Christmas · Drag to look around'), 4500)
requestAnimationFrame(tick)
