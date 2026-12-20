// Coordinates stay in LDraw units until the parent assembly is placed.
// A single indexed mesh is reused for every instance of each plain part.
import * as T from 'three'
const response = await fetch(new URL('./parts.json', import.meta.url))
if (!response.ok) throw new Error('Missing LDraw parts')
const { parts, palette, car, rides } = await response.json()
export { palette, car, rides }
const cache = new Map(),
  paints = new Map()

const patternedParts = new Set()
export function registerParts(batch, colors = {}) {
  Object.assign(palette, colors)
  for (const [id, geometry] of Object.entries(batch)) {
    if (geometry[0].some((code, i) => i % 7 === 6 && code !== 16)) patternedParts.add(id)
    parts[id] = geometry
  }
}
registerParts(parts)

function shape(id, color, covered, dyes) {
  const [v, indices] = parts[id]
  const patterned = patternedParts.has(String(id))
  const key = id + '/' + covered + (patterned ? color + JSON.stringify(dyes) : '')
  if (cache.has(key)) return cache.get(key)
  const p = [],
    n = [],
    c = [],
    remap = new Map(),
    index = []
  const tint = new T.Color(color)
  const rgb = new T.Color()
  for (let i = 0; i < indices.length; i += 3) {
    // Inside a coursed wall only the four outer faces of a brick can be seen.
    if (covered) {
      const k = indices[i] * 7
      if (Math.abs(v[k + 4]) > 1) continue
      const x = v[k],
        z = v[k + 2]
      const outer = [1, 2].every((j) => v[indices[i + j] * 7 + 2] === z) && Math.abs(z) === 10000
      const end = [1, 2].every((j) => v[indices[i + j] * 7] === x) && Math.abs(x) === lengths[id] * 10000
      if (!outer && !end) continue
    }
    for (let j = i; j < i + 3; j++) {
      const k = indices[j] * 7
      if (!remap.has(k)) {
        remap.set(k, p.length / 3)
        p.push(v[k] / 1000, v[k + 1] / 1000, v[k + 2] / 1000)
        n.push(v[k + 3] / 127, v[k + 4] / 127, v[k + 5] / 127)
        if (patterned) {
          const col = v[k + 6] === 16 ? tint : rgb.set(dyes?.[v[k + 6]] ?? palette[v[k + 6]])
          c.push(col.r, col.g, col.b)
        }
      }
      index.push(remap.get(k))
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
  if (patterned) geo.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  geo.setIndex(index)
  geo.userData.catalog = true
  cache.set(key, geo)
  return geo
}

export function piece(parent, id, color, x, y, z, unit = 1, covered = false, dyes) {
  const geometry = shape(id, color, covered, dyes)
  const key = geometry.attributes.color ? null : color
  if (!paints.has(key))
    paints.set(
      key,
      new T.MeshStandardMaterial({
        color: key ?? 0xffffff,
        vertexColors: key === null,
        side: T.DoubleSide,
        roughness: 0.32,
      }),
    )
  const part = new T.Mesh(geometry, paints.get(key))
  part.name = id + '.dat'
  part.position.set(x, y, z)
  part.scale.set(unit, -unit, -unit)
  parent.add(part)
  return part
}

const lengths = { 3005: 1, 3004: 2, 3622: 3, 3010: 4, 3009: 6, 3008: 8 }
// Bond the courses alternately. The caller supplies the pitch of the studs.
export function course(group, color, x, y, z, count, pitch, stagger, alongZ = false, exposed = false) {
  let left = count
  while (left) {
    const n = stagger && left === count && left > 2 ? 2 : [8, 6, 4, 3, 2, 1].find((i) => i <= left)
    const offset = (count / 2 - left + n / 2) * pitch
    const id = { 1: 3005, 2: 3004, 3: 3622, 4: 3010, 6: 3009, 8: 3008 }[n]
    const b = piece(
      group,
      id,
      color,
      x + (alongZ ? 0 : offset),
      y,
      z + (alongZ ? offset : 0),
      pitch / 20,
      !exposed,
    )
    if (alongZ) b.rotation.y = Math.PI / 2
    b.scale.x *= 1 - 0.025 / n
    b.scale.y *= 0.982
    left -= n
  }
}
