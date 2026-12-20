import * as T from 'three'
import { piece, course } from './ldraw.js'
import { bake } from './bake.js'

// Brick-built dinghy, stepped bow, two-tone cloth jib and mainsail.
export function dinghy(color) {
  const boat = new T.Group()
  const white = 0xfff6de,
    navy = 0x143050
  for (let i = 0; i < 3; i++) {
    for (let j = -1; j <= 1; j++)
      course(
        boat,
        [navy, color, white][i],
        0,
        (i + 1) * 0.36 - 0.44,
        j * 0.3,
        14 + i * 2,
        0.3,
        i % 2,
        false,
        i === 2,
      )
  }
  for (const s of [-1, 1]) {
    course(boat, color, 0, 1.0, s * 0.6, 16, 0.3, false, false, true)
    piece(boat, 3020, white, s * 2.08, 1.06, 0, 0.015).rotation.y = Math.PI / 2
  }
  for (let i = 0; i < 14; i++) piece(boat, '3062b', navy, 0, 1 + i * 0.36, 0, 0.015)
  piece(boat, 2335, color, 0, 6.08, 0, 0.016).rotation.y = -Math.PI / 2
  function sail(x, y, t, z) {
    const pos = [],
      rgb = []
    for (let i = 0; i <= 24; i++) {
      const k = i / 24
      const c = new T.Color((i >= 14 && i <= 16) || (i >= 19 && i <= 21) ? color : white)
      const b = 0.13 * Math.sign(x),
        a = y + k * t
      pos.push(b, a, 0, b + (x - b) * (1 - k), a, z * (1 - k))
      for (let j = 0; j < 2; j++) rgb.push(c.r, c.g, c.b)
    }
    const geo = new T.BufferGeometry(),
      index = []
    for (let i = 0; i < 48; i += 2) index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    geo.setIndex(index)
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    geo.computeVertexNormals()
    boat.add(new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide })))
  }
  sail(2.42, 1.32, 4.32, 0.47)
  sail(-2.01, 1.27, 3.54, -0.2)
  return bake(boat)
}

// Moulded kayak with a double-bladed paddle assembled from LDraw parts.
export function kayak(color, active = false) {
  const boat = new T.Group()
  const unit = 0.016
  piece(boat, 29110, color, 0, 0, 0, unit)
  const paddle = new T.Group()
  piece(paddle, 30374, 0x20344c, 0, 40 * unit, 0, unit)
  for (const sign of [-1, 1]) {
    const blade = piece(paddle, 31990, 0xfff3cf, 0, 32 * unit * sign, 0, unit)
    blade.rotation.y = Math.PI / 2
    if (sign < 0) blade.rotation.x = Math.PI
  }
  paddle.rotation.set(0, 0.52, Math.PI / 2)
  paddle.position.set(0, 0.42, 0.1)
  if (active) {
    boat.userData.outdoors = true
    const hull = bake(boat),
      blade = bake(paddle)
    // Keep the pivot centred on the shaft.
    const pivot = new T.Group()
    blade.position.set(0, -0.42, -0.1)
    pivot.add(blade)
    hull.add(pivot)
    pivot.position.set(0, 0.42, 0.1)
    hull.userData.paddle = pivot
    return hull
  }
  boat.add(paddle)
  return bake(boat)
}
