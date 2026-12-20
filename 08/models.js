import { fleet, fleetPalette } from './assembly.js'
import { winter } from './winter.js'
const sets = { roadster: ['3183', [30, 322]], pickup: ['3186', [320]], atv: ['3935', [27, 323]] }
import * as T from 'three'
import { piece, car, rides, palette } from './ldraw.js'
import { bake } from './bake.js'
import { runningGear } from './driving.js'

// Shoulder, hip and wig attachment points from LDraw 92198c01. +Z faces the viewer.
export function doll({
  skin = '#f7bf90',
  shirt = '#00a2a3',
  pants = '#2454a2',
  hair = '#70372b',
  style = 0,
  face = 0,
  top = 0,
  hat = 'knit',
  scarf = true,
  accent = '#bb1833',
  role,
  walk = false,
  seated,
} = {}) {
  const root = new T.Group()
  const u = 0.0161
  const add = (id, paint, x, y, z, dyes) => piece(root, id, paint, x * u, y * u, z * u, u, false, dyes)
  const bo = role === 'builder',
    mila = role === 'architect'
  const legs = add(mila ? '100937p06' : '92253p06', pants, 0, 0, 0)
  const hip = add('92248', pants, 0, 47.4, -2.7)
  const dyes = { [bo ? 212 : mila ? 30 : [31, 323, 4][top]]: shirt }
  add(
    bo ? '11391p01' : mila ? '92241p0h' : ['92241p0m', '92241p0c', '92241p0d'][top],
    skin,
    0,
    76.8,
    -3.9,
    dyes,
  )
  const twoWheeler = seated === 'bike' || seated === 'scooter'
  const arms = []
  for (const s of [-1, 1]) {
    const id = (s > 0 ? '92244' : '92245') + (bo ? 'p06' : '')
    const arm = add(id, skin, 11 * s, 76.8, -3.9, dyes)
    const hand = new T.Vector3(s * 15, -27.5, -1.6).normalize()
    if (walk) {
      const offset = arm.position.clone()
      arm.removeFromParent()
      arm.position.set(0, 0, 0)
      const part = bake(arm)
      part.position.copy(offset)
      arms.push({ part, s })
    } else if (twoWheeler || seated === 'paddle' || seated === 'climb') {
      // Keep the shoulder as the local origin for aiming each rigid arm.
      const shoulder = arm.position.clone().sub(hip.position)
      arm.removeFromParent()
      arm.position.set(0, 0, 0)
      const mesh = rigid(arm)
      mesh.position.copy(shoulder)
      const grip =
        seated === 'bike' ? new T.Vector3(-s * 0.29, 1.02, -0.312) : new T.Vector3(-s * 0.28, 1.04, -0.255)
      arms.push({ mesh, hand, grip, s })
    } else if (seated === 'swing') {
      arm.quaternion.setFromUnitVectors(hand, new T.Vector3(s * 0.23, 0.43, 0.09).normalize())
    } else if (seated === 'slide') {
      arm.quaternion.setFromUnitVectors(hand, new T.Vector3(s * 0.12, -0.16, 0.46).normalize())
    } else if (seated === 'car' || seated === 'horse') {
      arm.quaternion.setFromUnitVectors(hand, new T.Vector3(3 * s, -13, 28).normalize())
    }
  }
  const head = [
    add(
      bo ? '92198p10' : mila ? '92198p11' : ['92198p16', '92198p15', '92198p11', '92198p10'][face],
      skin,
      0,
      110,
      -3.9,
    ),
    add(
      seated === 'horse'
        ? '92254p01'
        : bo
          ? '3833'
          : ['92259', '92257', '93352', '92255', '92256', '15673', '15677'][style] || '92259',
      bo ? '#ffb600' : hair,
      0,
      110,
      -0.9,
    ),
  ]
  winter(root, head, bo || seated === 'horse' ? null : hat, scarf, accent)
  if (!hat && style === 1 && !bo && seated !== 'horse') head.push(add('94725', shirt, 0, 114.5, -1.85))
  if (walk) {
    // Separate left and right triangles of the one-piece leg mould at
    // the centreline. Rotate each about the waist, leaving the hips fixed.
    legs.removeFromParent()
    const figure = bake(root)
    const shape = legs.geometry
    const index = shape.index.array,
      coords = shape.attributes.position
    for (const a of arms) {
      const triangles = []
      for (let i = 0; i < index.length; i += 3) {
        const x = coords.getX(index[i]) + coords.getX(index[i + 1]) + coords.getX(index[i + 2])
        if ((x >= 0 ? 1 : -1) === a.s) triangles.push(index[i], index[i + 1], index[i + 2])
      }
      const half = legs.clone()
      half.geometry = shape.clone()
      half.geometry.setIndex(triangles)
      half.position.sub(hip.position)
      a.leg = bake(half)
      a.leg.position.copy(hip.position)
      figure.add(a.leg, a.part)
    }
    figure.userData.gait = (phase, pace) => {
      for (const a of arms) {
        const swing = Math.sin(phase) * a.s * pace
        a.leg.rotation.x = 0.4 * swing
        a.part.rotation.x = -0.48 * swing
      }
    }
    return figure
  }
  if (!seated) return bake(root)

  // The mini-doll has a single leg mould hinged at the waist.
  legs.position.sub(hip.position)
  legs.rotation.x = {
    horse: -1.12,
    climb: 0,
    swing: -1.22,
    slide: -1.49,
    paddle: -1.47,
    car: -0.67,
    bike: -0.86,
    scooter: -0.96,
  }[seated]
  legs.position.applyQuaternion(legs.quaternion).add(hip.position)
  root.position.copy(hip.position).negate()
  if (seated === 'paddle' || seated === 'climb') {
    const figure = bake(root)
    const target = new T.Vector3()
    for (const a of arms) figure.add(a.mesh)
    figure.userData.reach = (blade, phase) => {
      for (const { mesh, hand, s } of arms) {
        if (blade) {
          target
            .set(-s * 0.27, 0, 0)
            .applyQuaternion(blade.quaternion)
            .add(blade.position)
          figure.worldToLocal(figure.parent.localToWorld(target))
        } else target.set(0.47 * s, 0.54 + 0.29 * s * Math.sin(phase), 0.39)
        mesh.quaternion.setFromUnitVectors(hand, target.sub(mesh.position).normalize())
      }
    }
    return figure
  }
  if (!twoWheeler) return bake(root)

  const neck = new T.Vector3(0, 87 * u, -3.9 * u)
  for (const part of head) {
    part.rotation.x = seated === 'bike' ? -0.27 : -0.09
    part.position.sub(neck).applyQuaternion(part.quaternion).add(neck)
  }
  const lower = new T.Group()
  lower.position.copy(root.position)
  lower.add(legs, hip)
  const model = new T.Group(),
    torso = new T.Group()
  torso.add(rigid(root), ...arms.map((a) => a.mesh))
  model.add(rigid(lower), torso)
  const target = new T.Vector3()
  model.userData.follow = (bars, turn) => {
    torso.rotation.y = turn
    for (const { mesh, hand, grip } of arms) {
      // Move the grip along the same inclined axis as the fork, then aim
      // from the shoulder in torso space without stretching the mould.
      target.copy(grip).sub(bars.position).applyQuaternion(bars.quaternion).add(bars.position)
      torso.worldToLocal(model.parent.localToWorld(target))
      mesh.quaternion.setFromUnitVectors(hand, target.sub(mesh.position).normalize())
    }
  }
  return model
}

export function rider(config, kind) {
  const model = doll({ ...config, seated: sets[kind] ? 'car' : kind })
  if (sets[kind]) {
    model.rotation.y = Math.PI
    model.position.set(
      ...{ roadster: [-0.26, 0.93, 0.14], pickup: [-0.28, 0.98, 0.14], atv: [0, 1, 0.15] }[kind],
    )
    model.scale.setScalar(kind === 'atv' ? 0.77 : 0.72)
    return model
  }
  model.children[0].castShadow = false
  model.rotation.set({ car: 0, bike: -0.42, scooter: -0.24 }[kind], Math.PI, 0, 'XYZ')
  model.position.set(...{ car: [-0.19, 0.85, 0.03], bike: [0, 0.785, 0.205], scooter: [0, 0.79, 0.21] }[kind])
  model.scale.setScalar(kind === 'car' ? 0.75 : 0.84)
  return model
}

// These two LDraw frames include the front fork and handlebar in the same
// mould. Partition the original triangles at the steering tube, keeping the
// shared part geometry intact for garage previews.
function separateFork(frame, fork, bike) {
  const g = frame.geometry,
    p = g.attributes.position
  const still = [],
    turning = []
  for (let i = 0; i < g.index.count; i += 3) {
    const tri = [g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2)]
    const y = tri.reduce((a, j) => a + p.getY(j), 0) / 3
    const z = Math.max(...tri.map((j) => p.getZ(j)))
    const moves = bike
      ? (z < -67 && y > 5) || (z < -52 && y < -12)
      : (z < -61 && y > 5) || (z < -44 && y < -6)
    const target = moves ? turning : still
    target.push(...tri)
  }
  const moving = frame.clone()
  moving.geometry = g.clone().setIndex(turning)
  frame.geometry = g.clone().setIndex(still)
  fork.add(moving)
}

function rigid(parts) {
  parts.userData.outdoors = true
  const mesh = bake(parts).children[0]
  mesh.castShadow = true
  return mesh
}

// Short reflective inserts make spin legible even on a plain round hub.
function trimWheel(group, kind, w, u) {
  function insert(x, y, z, depth, height, width, angle, paint) {
    const m = new T.Mesh(
      new T.BoxGeometry(depth * u, height * u, width * u),
      new T.MeshBasicMaterial({ color: paint }),
    )
    m.position.set(x * u, y * u, z * u)
    m.rotation.x = angle
    group.add(m)
  }
  if (kind === 'car') {
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5
      insert(14 * Math.sign(w.x), 15 * Math.cos(a), 15 * Math.sin(a), 1.2, 9, 3.8, a, '#e1e9f4')
    }
  } else if (kind === 'bike') {
    insert(0, 12, 0, 4.4, 6, 3.8, 0, '#ff960e')
  } else {
    insert(0, 7.6, 0, 14, 4, 3.2, 0, '#f99e00')
  }
}

// A soft contact shadow travels with the model without refreshing the
// whole town's static shadow map at every steering input.
function contactShadow(car) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(...(car ? [2.65, 4.55] : [1.32, 2.52])),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 v; void main(){v=2.*uv-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 v; void main(){vec2 q=v*v; gl_FragColor=vec4(.02,.04,.08,.56*(1.-smoothstep(.0,.84,dot(q,q))));}',
    }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.024
  mesh.raycast = () => {}
  return mesh
}

// Rides face -Z. Rotate the LDraw axes by 180 degrees about Z.
export function vehicle(kind, color = '#ea4672') {
  const model = new T.Group()
  const gear = runningGear(kind)
  if (sets[kind]) return fromSet(kind, color, gear)
  const { unit: u, lift, offset, radius, wheels } = gear
  const isCar = kind === 'car'
  function assembly(x = 0, y = 0, z = 0) {
    const group = new T.Group()
    group.scale.set(-u, -u, u)
    group.position.set(-x, lift * u - y, offset * u - z)
    return group
  }
  const chassis = assembly()
  const fork = assembly(0, radius, -gear.length / 2)
  const rolling = wheels.map((w) => assembly(w.x, radius, w.z))
  for (const [id, code, x, y, z, ...r] of isCar ? car : rides[kind]) {
    let parent = chassis
    if (
      ['2807', '4720', '3464', '59895', '18977', '66727'].includes(id) ||
      (id === '98138' && Math.abs(x) === 92 && y === -35)
    ) {
      const front = z < 0
      const i = wheels.findIndex((w) => w.front === front && Math.sign(w.x) === Math.sign(-x))
      parent = rolling[i]
    } else if (!isCar && (id === '6141' || id === '30031')) parent = fork
    const paint =
      code === 16 || (isCar && (code === 19 || code === 28))
        ? color
        : id === '4720'
          ? '#dfe7ea'
          : id === '66727'
            ? '#8096ac'
            : palette[code]
    const part = piece(parent, id, paint, x, y, z)
    part.scale.setScalar(1)
    part.setRotationFromMatrix(
      new T.Matrix4().set(...r.slice(0, 3), 0, ...r.slice(3, 6), 0, ...r.slice(6), 0, 0, 0, 0, 1),
    )
    if (id === '4719' || id === '15396') separateFork(part, fork, id === '4719')
  }
  // Part 3829c01 separates into a dashboard stand and the rotating wheel.
  let steeringWheel
  if (isCar) {
    const column = new T.Group()
    column.position.set(-0.19, 0.8, -0.34)
    const scale = 0.011
    piece(column, '3829a', '#29384a', 0, 0, 0, scale)
    model.add(rigid(chassis), rigid(column))
    const rim = new T.Group()
    piece(rim, '3828', '#151c29', 0, 0, 0, scale)
    steeringWheel = rigid(rim)
    steeringWheel.position.copy(column.position)
    steeringWheel.position.y += 26.32 * scale
    steeringWheel.position.z += 0.24 * scale
    steeringWheel.rotation.x = Math.atan2(0.8, 0.6)
    model.add(steeringWheel)
  } else model.add(rigid(chassis))
  const shadow = contactShadow(isCar)
  model.add(shadow)
  const pivots = wheels.map((w, i) => {
    const hub = new T.Group()
    hub.position.set(w.x, radius, w.z)
    const parts = new T.Group()
    parts.add(rolling[i])
    trimWheel(parts, kind, w, u)
    const wheel = rigid(parts)
    hub.add(wheel)
    model.add(hub)
    return hub
  })
  const bars = !isCar && rigid(fork)
  const axis = new T.Vector3(0, 1, kind === 'bike' ? 0.35 : 0.24).normalize()
  if (bars) {
    bars.position.copy(pivots[0].position)
    model.add(bars)
  }
  model.userData.gear = gear
  model.userData.updateWheels = (driver) => {
    pivots.forEach((pivot, i) => {
      pivot.rotation.y = wheels[i].steer
      pivot.children[0].rotation.x = wheels[i].roll
    })
    if (bars) {
      bars.setRotationFromAxisAngle(axis, gear.steering)
      if (driver?.visible) driver.userData.follow(bars, gear.steering)
      // Bank about the ground contact line in response to lateral acceleration.
      const lateral = (gear.speed ** 2 * Math.tan(gear.steering)) / gear.length
      const bank = 0.36 * Math.tanh(lateral / (0.36 * 9.81))
      model.rotation.z = bank
      shadow.rotation.set(-Math.PI / 2, 0, -bank, 'ZXY')
    }
    if (steeringWheel) steeringWheel.rotation.y = gear.steering * 3
  }
  return model
}

// The three MPD vehicle assemblies point along -X. Move each wheel into
// its own hub frame before merging the body so it can turn independently.
function fromSet(kind, color, gear) {
  const [id, dyes] = sets[kind]
  const model = new T.Group(),
    body = new T.Group()
  const { unit: u, lift, radius, wheels } = gear
  const hubs = wheels.map(() => new T.Group())
  const transform = new T.Matrix4().set(0, 0, u, 0, 0, -u, 0, lift * u, u, 0, 0, 0, 0, 0, 0, 1)
  for (const [part, code, x, y, z, ...r] of fleet[id]) {
    const i = part.startsWith('6014')
      ? wheels.findIndex((w) => w.front === x < 0 && Math.sign(w.x) === Math.sign(z))
      : -1
    const mesh = piece(
      i < 0 ? body : hubs[i],
      part,
      dyes.includes(code) ? color : fleetPalette[code],
      0,
      0,
      0,
    )
    mesh.matrixAutoUpdate = false
    mesh.matrix
      .set(...r.slice(0, 3), x, ...r.slice(3, 6), y, ...r.slice(6), z, 0, 0, 0, 1)
      .premultiply(transform)
    if (i >= 0) mesh.matrix.premultiply(new T.Matrix4().makeTranslation(-wheels[i].x, -radius, -wheels[i].z))
    if (code === 47)
      mesh.material = Object.assign(mesh.material.clone(), {
        transparent: true,
        opacity: 0.27,
        depthWrite: false,
      })
  }
  body.userData.outdoors = true
  model.add(bake(body), contactShadow(true))
  const pivots = hubs.map((h, i) => {
    const wheel = rigid(h)
    wheel.position.set(wheels[i].x, radius, wheels[i].z)
    model.add(wheel)
    return wheel
  })
  model.userData.gear = gear
  model.userData.updateWheels = () =>
    pivots.forEach((m, i) => m.rotation.set(wheels[i].roll, wheels[i].steer, 0, 'YXZ'))
  return model
}
