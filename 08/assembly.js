import * as T from 'three'
import { piece, registerParts } from './ldraw.js'
import { numbered as friends } from './plans.js'
import { kit } from './kits.js'

// All filenames come from the local export of the LDraw repository.
async function data(name) {
  const url = new URL('./' + name + '.json', import.meta.url)
  // Retry a dropped local connection once. Missing files and invalid
  // geometry should still fail immediately.
  const request = await fetch(url).catch(async () => {
    await new Promise((resolve) => setTimeout(resolve, 150))
    return fetch(url)
  })
  if (!request.ok) throw new Error('Missing local model data: ' + name)
  return request.json()
}
const { kits, materials } = await data('kits')
const groups = new Map()
const palette = Object.fromEntries(Object.entries(materials).map(([code, m]) => [code, m.hex]))
export async function prepare(kind) {
  if (!friends.includes(kind)) return
  await Promise.all(kits[kind].groups.map(loadGroup))
}
function loadGroup(group) {
  if (!groups.has(group)) {
    const job = data('kit-' + group).then((batch) => registerParts(batch, palette))
    groups.set(group, job)
    job.catch(() => groups.delete(group))
  }
  return groups.get(group)
}
export { palette as fleetPalette }
export const fleet = await data('fleet')
await Promise.all(['fleet', 'winter', '3185', '3315', 'shared'].map(loadGroup))

export function fromArchive(id, scale) {
  const root = new T.Group()
  // LDraw uses Y down. Most of the archives show the front at -Z.
  root.scale.set(1, -1, -1)
  if (id === '3930' || id === '41092') root.rotation.y = Math.PI / 2
  const glass = new Map()
  for (const [part, code, x, y, z, ...r] of kits[id].placements) {
    const m = piece(root, part, palette[code], x, y, z)
    m.matrixAutoUpdate = false
    m.matrix.set(...r.slice(0, 3), x, ...r.slice(3, 6), y, ...r.slice(6), z, 0, 0, 0, 1)
    if (materials[code].alpha < 1 && !m.material.vertexColors) {
      if (!glass.has(code)) {
        const mat = m.material.clone()
        mat.transparent = true
        mat.opacity = code === 47 ? 0.32 : 0.68
        mat.depthWrite = false
        glass.set(code, mat)
      }
      m.material = glass.get(code)
    }
  }
  const bounds = new T.Box3().setFromObject(root, true)
  const size = bounds.getSize(new T.Vector3())
  const unit = scale ?? Math.min(7.86 / size.x, 5.92 / size.z, 6.85 / size.y)
  root.scale.multiplyScalar(unit)
  root.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-unit)
  root.position.y = -bounds.min.y * unit
  return root
}

// Batch repeated bricks while keeping one visible-instance boundary per part.
// The catalog geometry is shared across plans, garage, town and building sites.
export function assembly(kind, paint) {
  const catalog = friends.includes(kind)
  const raw = catalog ? fromArchive(kind) : kit(kind, paint)
  return batchModel(raw, kind)
}

export function batchModel(raw, kind) {
  const model = new T.Group(),
    batches = new Map(),
    pieces = []
  raw.updateMatrixWorld(true)
  raw.traverse((m) => {
    if (!m.isMesh) return
    const key = m.geometry.uuid + '/' + m.material.uuid
    if (!batches.has(key)) batches.set(key, { geometry: m.geometry, material: m.material, size: 0 })
    const batch = batches.get(key)
    batch.size++
    const matrix = m.matrixWorld.clone()
    const bounds = new T.Box3().setFromObject(m, true)
    pieces.push({ matrix, batch, base: Math.round(bounds.min.y * 1000), name: m.name })
  })
  // Preserve archive order among pieces resting at the same elevation.
  pieces.sort((a, b) => a.base - b.base)
  for (const batch of batches.values()) {
    const mesh = new T.InstancedMesh(batch.geometry, batch.material, batch.size)
    mesh.castShadow = mesh.receiveShadow = !batch.material.transparent
    mesh.count = 0
    batch.mesh = mesh
    model.add(mesh)
  }
  for (const part of pieces) {
    const mesh = part.batch.mesh
    part.index = mesh.count++
    mesh.setMatrixAt(part.index, part.matrix)
  }
  // Compute final bounds before hiding any instances so frustum culling
  // continues to work while the site grows.
  for (const { mesh } of batches.values()) mesh.computeBoundingSphere()
  model.name = kind
  const total = pieces.length
  function begin(start = 0) {
    for (const { mesh } of batches.values()) mesh.count = 0
    for (let i = 0; i < start; i++) pieces[i].batch.mesh.count++
  }
  const offset = new T.Matrix4()
  function place(index, height = 0) {
    const part = pieces[index],
      mesh = part.batch.mesh
    mesh.count = part.index + 1
    mesh.setMatrixAt(part.index, offset.makeTranslation(0, height, 0).multiply(part.matrix))
    mesh.instanceMatrix.needsUpdate = true
    return part.name
  }
  return { model, total, begin, place }
}
