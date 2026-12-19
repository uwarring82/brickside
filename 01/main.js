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
  reset()
  notice.hidden = true
  panel.querySelector('h1').textContent = title
  body.innerHTML = html
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
}
function close() {
  panel.close()
  dirty = true
}
$('#close').onclick = close
panel.addEventListener('cancel', (e) => {
  e.preventDefault()
  close()
})
panel.onclick = (e) => {
  if (e.target === panel && !panel.matches(':hover')) close()
}
function help() {
  open(
    'Brickside · 01',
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
}
function jump(dest) {
  player = { ...spawn, ...dest }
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
  for (const [name, dest] of places) button(body.firstChild, name, () => jump(dest))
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
function down(...names) {
  return names.some((n) => keys[n]) ? 1 : 0
}
addEventListener('keydown', (e) => {
  if (panel.open || e.altKey || e.ctrlKey || e.metaKey) return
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
draw()
world.dataset.ready = 'true'
say(t('Links laufen · Zum Umsehen wischen', 'Use the stick to move · Drag to look'), 6500)
requestAnimationFrame(tick)
