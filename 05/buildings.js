import * as T from 'three'
import { prepare, fromArchive, batchModel } from './assembly.js'
import { bake, outdoors } from './bake.js'
import { landmarks } from './layout.js'

const cube = new T.BoxGeometry()
const lit = new Set(['57895.dat', '60608.dat', '60607.dat', '59349.dat', '30562.dat', '30562d01.dat'])
const doors = new Set(['60616b.dat', '60623.dat'])
const finishes = new Map()
function finish(m, glow) {
  const key = m.material.uuid + '/' + glow
  if (!finishes.has(key)) {
    const material = m.material.clone()
    outdoors(material, null, glow)
    finishes.set(key, material)
  }
  return finishes.get(key)
}

// Build the distant silhouette from the same placements. Each coloured
// brick keeps its orientation, dimensions and position, without studs or
// internal surfaces that are invisible from the other end of the road.
function distantBrick(parent, m, glow) {
  const box = m.geometry.boundingBox
  const size = box.getSize(new T.Vector3())
  if (Math.max(size.x, size.y, size.z) < 14) return
  const part = new T.Mesh(cube, m.material)
  const centre = box.getCenter(new T.Vector3())
  part.matrixAutoUpdate = false
  part.matrix.copy(m.matrixWorld).multiply(new T.Matrix4().setPosition(centre)).scale(size)
  part.userData.glow = glow
  parent.add(part)
}

// Aisles and open yards should stay walkable. Derive solid obstacles from
// bricks at body height and sheltered locations from overhead plates.
function occupancy(name, box, walls, roofs) {
  const { x, z } = box.getCenter(new T.Vector3())
  const w = (box.max.x - box.min.x) / 2,
    d = (box.max.z - box.min.z) / 2
  if (box.min.y > 2 && w > 0.15 && d > 0.15) roofs.push({ x, z, w, d })
  if (box.max.y < 0.46 || box.min.y > 1.82) return
  if (name === '60596.dat') {
    for (const edge of [x - w + 0.05, x + w - 0.05]) walls.push({ x: edge, z, w: 0.05, d })
  } else walls.push({ x, z, w, d })
}

export async function buildLandmarks(scene, walls) {
  const roofs = [],
    places = []
  // Small loopback servers can reset connections if all mesh archives
  // open at once. The shared mesh group is cached after the first pair.
  for (let i = 0; i < landmarks.length; i += 2)
    await Promise.all(landmarks.slice(i, i + 2).map(([id]) => prepare(id)))
  for (const [id, x, z, yaw] of landmarks) {
    const raw = fromArchive(id, 0.017)
    const distant = new T.Group()
    distant.userData.outdoors = true
    // Open the door around its hinge in the fixed scene only. The original
    // transforms are retained for the player's kit and its preview.
    const door = raw.children.find((m) => doors.has(m.name))
    if (door) {
      const hinge = new T.Vector3().setFromMatrixPosition(door.matrix)
      const open = new T.Matrix4().makeRotationY(Math.PI / 2)
      open.setPosition(hinge.clone().sub(hinge.clone().applyMatrix4(open)))
      // The knob and the café's OPEN sticker are separate placements.
      for (const m of raw.children) {
        const offset = new T.Vector3().setFromMatrixPosition(m.matrix).sub(hinge)
        const knob = m.name === '6141.dat' && Math.abs(offset.x - 58) < 2 && Math.abs(offset.z + 11) < 2
        if (m === door || knob || m.name === '4603014b.dat') m.matrix.premultiply(open)
      }
    }
    raw.updateMatrixWorld(true)
    const world = new T.Matrix4().makeRotationY(yaw).setPosition(x, 0, z)
    const bounds = new T.Box3()
    for (const m of raw.children) {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
      const glow = lit.has(m.name) ? (m.material.transparent ? 1.6 : 0.46) : 0
      distantBrick(distant, m, glow)
      m.material = finish(m, glow)
      const box = m.geometry.boundingBox
        .clone()
        .applyMatrix4(new T.Matrix4().multiplyMatrices(world, m.matrixWorld))
      occupancy(m.name, box, walls, roofs)
      bounds.union(box)
    }
    const model = new T.LOD()
    model.name = 'LEGO Friends ' + id
    model.position.set(x, 0, z)
    model.rotation.y = yaw
    model.addLevel(batchModel(raw, id).model, 0)
    model.addLevel(bake(distant), id === '3185' ? 44 : 35, 0.09)
    scene.add(model)
    const { x: width, y: height, z: depth } = bounds.getSize(new T.Vector3())
    places.push({ id, x, z, yaw, width, height, depth })
  }
  function inside(x, z) {
    return roofs.some((r) => Math.abs(x - r.x) < r.w && Math.abs(z - r.z) < r.d)
  }
  return { places, inside }
}
