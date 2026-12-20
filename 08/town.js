import * as T from 'three'
import { buildLandmarks } from './buildings.js'
import { junctions, streets, sites, bounds } from './layout.js'
import { prop } from './props.js'

import { bake } from './bake.js'
import { dinghy, kayak } from './marina.js'
import { vehicle } from './models.js'
import { waterLevel } from './landscape.js'
import { piece, course } from './ldraw.js'
function lotSign(lot) {
  const panel = document.createElement('canvas')
  panel.width = 256
  panel.height = 160
  const ctx = panel.getContext('2d')
  ctx.fillStyle = '#fffbec'
  ctx.beginPath()
  ctx.roundRect(0, 0, 256, 160, 29)
  ctx.fill()
  ctx.fillStyle = '#096e68'
  ctx.beginPath()
  ctx.roundRect(9, 9, 238, 142, 22)
  ctx.fill()
  ctx.fillStyle = '#fff5c3'
  ctx.font = 'bold 105px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(String(lot + 1).padStart(2, '0'), 128, 118)
  const map = new T.CanvasTexture(panel)
  map.colorSpace = T.SRGBColorSpace
  const sign = new T.Mesh(
    new T.BoxGeometry(1.38, 0.86, 0.08),
    new T.MeshBasicMaterial({ map, alphaTest: 0.5 }),
  )
  sign.userData.lot = lot
  return sign
}

export async function town(scene) {
  const walls = [],
    street = new T.Group(),
    props = new Map()
  street.userData.outdoors = true
  function obstacle(x, z, w, d) {
    walls.push({ x, z, w: w / 2, d: d / 2 })
  }
  function place(model, x, z, angle = 0, y = 0) {
    model.position.set(x, y, z)
    model.rotation.y = angle
    scene.add(model)
    return model
  }
  const cube = new T.BoxGeometry()
  const surfaces = []
  function block(x, z, w, d, color, top = 0, h = 0.12, parent = street) {
    if (parent === street && top >= -0.075 && top <= 0.08) surfaces.push({ x, z, w, d, top })
    const m = new T.Mesh(cube, new T.MeshBasicMaterial({ color }))
    m.position.set(x, top - h / 2, z)
    m.scale.set(w, h, d)
    parent.add(m)
    return m
  }
  function add(kind, x, z, angle = 0, variant = 0) {
    const k = kind + variant
    if (!props.has(k)) props.set(k, bake(prop(kind, variant)))
    const sz = {
      tree: [0.84, 0.84],
      lamp: [0.44, 0.44],
      bench: [2.24, 0.75],
      flowers: [1.82, 0.67],
      slide: [1.16, 4.64],
      swing: [4.35, 2.4],
      fountain: [5.55, 5.55],
      fence: [3, 0.16],
      mailbox: [0.6, 0.7],
    }[kind]
    if (sz) obstacle(x, z, ...(Math.abs(Math.sin(angle)) > 0.7 ? [...sz].reverse() : sz))
    return place(props.get(k).clone(), x, z, angle)
  }
  const { places, inside } = await buildLandmarks(scene, walls)
  const pave = 0xeed6ba,
    road = 0x5c6781,
    line = 0xffefcb
  const [first, centre, end] = junctions
  // Keep the kerbs open across all three cross streets. The outer
  // streets join the extension into a second drivable circuit.
  for (const x of junctions) {
    block(x, 11, 11.4, 33.3, pave, -0.042)
    block(x, 11, 7, 28.96, road, -0.023)
    for (let z = 6; z < 18; z += 3) block(x, z, 0.13, 1.42, line, -0.01)
    for (const side of [-1, 1]) {
      block(x + side * 3.59, 11, 0.25, 14.74, 0xffefd7, 0.045)
    }
  }
  for (const z of streets) {
    block((first + end) / 2, z, end - first + 11.5, 12, pave, -0.04)
    block((first + end) / 2, z, end - first + 7, 7, road, -0.02)
    for (const [a, b] of [
      [first, centre],
      [centre, end],
    ]) {
      for (let x = a + 7; x <= b - 7; x += 3) block(x, z, 1.52, 0.13, line, -0.01)
      for (const side of [-1, 1]) {
        block((a + b) / 2, z + side * 3.59, b - a - 7, 0.25, 0xffefd7, 0.045)
        for (let x = a + 4; x < b - 3; x += 2) block(x, z + side * 4.85, 0.024, 2.24, 0xd3b89e, -0.025)
      }
      for (const x of [a + 5, b - 5])
        for (let i = -3; i <= 3; i++) block(x, z + i, 1.6, 0.49, 0xfff8dc, -0.009)
    }
  }
  // Paths end at the actual model footprints, including the riding camp.
  for (const { id, x, z, width, depth } of places) {
    if (id === '3185') {
      block(110, 11, 7, 25, pave, -0.035)
      block(120, 11, 18, 26, 0x9ebb5f, -0.044)
    } else {
      const face = z < 0 ? 1 : -1
      const edge = z + (face * depth) / 2
      const kerb = (face > 0 ? 0 : 22) - face * 5.7
      block(x, (edge + kerb) / 2, Math.max(width, 6), Math.abs(edge - kerb) + 0.6, pave, -0.035)
      block(x, z, width + 0.7, depth + 0.5, id === '3932' ? 0xf2bc73 : 0x9ebb5f, -0.044)
    }
  }
  for (const x of [-16, -4, 7, 27]) {
    for (const [z, s] of [
      [-5, -1],
      [27, 1],
    ]) {
      add('lamp', x, z)
      add('flowers', x - 1.42, z, 0, 1)
      add('tree', x, z + s * 2, 0, x < 0 ? 1 : 0)
    }
  }
  for (const x of [31, 45, 59, 73, 87, 101]) {
    for (const [z, s] of [
      [-5, -1],
      [27, 1],
    ]) {
      add('lamp', x, z)
      if (x !== 101 || z > 0) add('tree', x, z + s * 4, 0, x % 3)
      if (x !== 101 || z > 0) add('flowers', x + 1.4, z, 0, 2)
    }
  }
  // A tree-lined footpath between the two roads, beyond the playground.
  block(73, 11, 55, 2.5, 0xf2d6ae, -0.04)
  for (const x of [51, 61, 71, 81, 91]) {
    for (const s of [-1, 1]) {
      add('tree', x, 11 + 4.3 * s, 0, x % 3)
      add('flowers', x - 1.6, 11 + 4.3 * s, 0, s + 1)
      add('bench', x + 2.2, 11 + 2.6 * s, s > 0 ? Math.PI : 0)
    }
  }
  for (const x of [56, 76, 96]) add('lamp', x, 9.3)
  // The ten-metre pads and number signs also mark vacant building lots.
  const signs = []
  for (const [i, [x, z, face]] of sites.entries()) {
    block(x, z, 10.4, 8.2, 0xf1dfbc, -0.009)
    block(x, z, 9.9, 7.7, 0xb7d880, 0.001)
    for (const s of [-1, 1]) {
      for (let j = -4; j <= 4; j++) block(x + j * 1.04, z + s * 3.62, 0.73, 0.11, 0xfff8e6, 0.016, 0.03)
      for (let j = -3; j <= 3; j++) block(x + s * 4.71, z + j, 0.11, 0.67, 0xfff8e6, 0.016, 0.03)
    }
    const a = x + 4.18 * face,
      b = z + 3.3 * face
    block(a, b, 0.15, 0.15, 0x674633, 1.01, 1.11)
    obstacle(a, b, 0.24, 0.24)
    const sign = lotSign(i)
    signs.push(place(sign, a, b, face > 0 ? 0 : Math.PI, 1.36))
  }
  // Fountain square and the promenade
  block(0, 11, 34, 13, 0xf5c49e, -0.03)
  for (let i = -8; i <= 8; i++)
    for (let j = -3; j <= 3; j++)
      block(i * 2, 11 + j * 1.74, 1.967, 1.707, (i + j) % 2 ? 0xffd9b4 : 0xffe6c6, -0.015)
  obstacle(0, 11, 5.55, 5.55)
  for (const s of [-1, 1]) {
    add('bench', s * 6, 11, (-s * Math.PI) / 2)
    for (const t of [-1, 1]) {
      add('flowers', s * 6, 11 + 2.5 * t, Math.PI / 2, 1)
      add('tree', s * (t > 0 ? 5.4 : 9), 11 + t * 5, 0, t + 1)
      add('lamp', s * 16.4, 11 + t * 5)
    }
  }
  // West playground, east promenade and pier
  block(37, 11, 19, 4, 0xffdfa1, -0.04)
  block(39, 11, 14, 13, 0xf4ca75, -0.018)
  add('swing', 38, 8.5)
  const pivot = place(bake(prop('seat')), 38.82, 8.5, 0, 3.231)
  add('slide', 42, 13)
  add('bench', 34, 11, Math.PI / 2)
  block(-29.95, 10, 5.3, 43, 0xb9a68b, -0.054)
  for (let j = -5; j <= 15; j++) {
    for (let i = 0; i < 3; i++)
      block(-31.66 + 1.72 * i, j * 2, 1.695, 1.976, (i + j) % 2 ? 0xead8b9 : 0xf2e5ce, -0.025)
  }
  for (let j = -4; j <= 14; j++) {
    if ((j >= 4 && j <= 7) || j === 14) continue
    course(street, 0xe9ebdb, -32.28, 0.21, j * 2, 4, 0.5, false, true, true)
  }
  for (const z of [2, 22, 30]) {
    add('lamp', -31.57, z)
    add('flowers', -31.58, z + 1.56, Math.PI / 2, z === 2 ? 1 : 0)
  }
  for (const z of [-5, 24]) add('bench', -30.7, z, -Math.PI / 2)
  // Leave two navigable decks in the collision strip along the quay.
  obstacle(-46, -12, 27, 43)
  obstacle(-46, 19.75, 27, 14.5)
  obstacle(-46, 39.5, 27, 21)
  obstacle(-52, 28, 9, 2.4)
  obstacle(-54, 11, 5, 3.2)
  for (let i = 0; i < 34; i++) block(-51.5 + i * 0.58, 11, 0.56, 3.1, i % 2 ? 0xa7653a : 0xb6744c, 0.055)
  for (const z of [9.47, 12.53]) {
    block(-42, z, 19.5, 0.13, 0x844732, 0.84, 0.14)
    for (let x = -51; x <= -33; x += 2) {
      block(x, z, 0.23, 0.23, 0xc17a45, 1.02, 1.6)
      const cap = piece(street, 6141, 0xf6e6bf, x, 1.1, z, 0.012)
      if (x === -51 || x === -43 || x === -35) cap.userData.glow = 1.1
    }
  }
  // The paddle dock is low enough to see the boats from the walkway.
  block(-40, 28, 15.6, 2.36, 0x30465a, -0.18, 0.47)
  for (let i = 0; i < 32; i++) {
    block(-32.68 - 0.48 * i, 28, 0.463, 2.4, i % 2 ? 0xb9804e : 0xc89260, -0.01, 0.19)
  }
  let launch
  const fleet = []
  const colors = [0xffab10, 0x04acb0, 0xff4846, 0x8060dd, 0xf85b88, 0xb7d336]
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = -32.9 - 5 * i
      block(x, 28 + side * 1.1, 0.22, 0.22, 0x364252, 0.5, 1.3)
      block(x, 28 + side * 1.1, 0.24, 0.24, 0xffe6a3, 0.54, 0.09).userData.glow = 0.8
      if (i === 2 && side === 1)
        launch = place(kayak(colors[5], true), -45.4, 29.95, Math.PI / 2, waterLevel + 0.036)
      else if (i < 3)
        place(
          kayak(colors[i + (side > 0 ? 3 : 0)]),
          x - 2.5,
          28 + side * 1.95,
          (side * Math.PI) / 2,
          waterLevel + 0.036,
        )
    }
  }
  for (let i = 0; i < 5; i++) add('duck', -45 + i * 1.8, i % 2 ? 6.65 : 15, i * 2).position.y = waterLevel
  for (const [x, z, r, c] of [
    [-44, -9, 0.32, 0xe33432],
    [-78, 19, 1.2, 0xffa51e],
    [-122, -72, 0.3, 0x1f76b9],
  ]) {
    fleet.push(place(dinghy(c), x, z, r, waterLevel))
  }
  // Display the open-top build beside the square.
  const showCar = place(vehicle('car', 0xd52f25), -18.25, 5.75, Math.PI - 0.6)
  showCar.children[0].castShadow = true
  obstacle(-18.25, 5.75, 3.22, 3.68)
  for (const z of [3.77, 7.73]) block(-18.25, z, 2.6, 0.09, 0xfff8dc, -0.009)
  add('tree', -31, -19, 0, 1)
  // Panorama Park. Leave a sightline from the picnic shelter to the inlet.
  block(-29.5, 37, 2.4, 12, 0xdcc9a5, -0.035)
  block(-26.75, 42, 7.6, 5.2, 0xdbb585, -0.02)
  for (const s of [-1, 1]) {
    for (const x of [-29.7, -23.8]) {
      const z = 42 + s * 2.15
      block(x, z, 0.29, 0.29, 0x9a5831, 3.2, 3.26)
      obstacle(x, z, 0.29, 0.29)
    }
    for (let i = 0; i < 6; i++) {
      const courseZ = 42 + s * (0.25 + i * 0.5)
      block(-26.75, courseZ, 7.9, 0.51, 0x315e51, 4.14 - i * 0.18, 0.24)
      course(street, 0x34766b, -26.75, 4.22 - i * 0.18, courseZ, 16, 0.5, i % 2, false, true)
    }
    add('bench', -26.75, 42 + s * 1.04, s > 0 ? Math.PI : 0)
    add('tree', -21, 40 + s * 2.7, 0, 1)
  }
  block(-26.75, 42, 3.1, 0.95, 0xb67848, 0.94, 0.18)
  for (const x of [-27.8, -25.7]) block(x, 42, 0.35, 0.72, 0x76412a, 0.82, 0.86)
  obstacle(-26.75, 42, 3.1, 0.95)
  add('bench', -24, 35.6, -Math.PI / 2)
  add('flowers', -24, 34, Math.PI / 2, 1)
  add('flowers', -24, 37.2, Math.PI / 2, 0)
  add('tree', -22, 32)
  add('tree', -31, 44, 0, 1)
  add('tree', -31, 32.6, 0, 2)
  let seed = 2305
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // The perimeter stays clear of all streets, building sites and map stops.
  for (let i = 0; i < 145; i++) {
    const x = rand() * (bounds.right + 26) - 26
    const z = i % 2 ? -27 + rand() * 5.5 : 42 + rand() * 5
    if ((z < 0 && Math.abs(x - 104) < 6) || (z > 0 && x < -18)) continue
    add('tree', x, z, rand() * 5, i % 3)
  }
  // Cedar Drive continues through the last junction towards a picnic loop.
  block(104, -29, 9, 53, pave, -0.038)
  block(104, -29, 7, 53, road, -0.019)
  for (let z = -6; z > -48; z -= 3) block(104, z, 0.14, 1.52, line, -0.009)
  block(104, -54, 16, 14, road, -0.017)
  block(104, -54, 4, 3.6, 0x88af54, 0.04)
  add('tree', 104, -54)
  obstacle(104, -54, 4, 3.6)
  add('bench', 104, -62.2)
  add('lamp', 100, -61.8)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 12; j++) {
      const z = -9 - 4.5 * j
      const x = 104 + s * ((z < -45 ? 10 : 6) + rand() * 1.6)
      add('tree', x, z, rand() * 6, j % 3).scale.setScalar(1 + rand() * 0.65)
      if (j % 3 === 0) add('flowers', x - s * 1.1, z - 1.6)
    }
    for (let j = 0; j < 25; j++)
      add('tree', 104 + s * (13 + rand() * 12), -31 - rand() * 34, rand() * 5, j % 3).scale.setScalar(
        1.3 + rand(),
      )
  }
  for (let i = 0; i < 9; i++) add('tree', 88 + i * 4, -66, 0, i % 3)
  const ground = bake(street)
  ground.userData.surfaces = surfaces
  scene.add(ground)
  return { pivot, launch, fleet, ground, walls, places, inside, signs }
}
