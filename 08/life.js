import * as T from 'three'
import { doll, rider, vehicle } from './models.js'
import { piece } from './ldraw.js'
import { bake } from './bake.js'

const tau = 2 * Math.PI
const looks = [
  ['#622819', '#e34a54', '#164568', '#ffcd97'],
  ['#18162c', '#2ca999', '#572974', '#8c5134'],
  ['#df9f49', '#ab3c81', '#14274c', '#f0b588'],
  ['#4e272a', '#346ab2', '#572d39', '#b9764e'],
  ['#17111c', '#e38718', '#354760', '#f7c195'],
  ['#f5c46a', '#197949', '#253452', '#693528'],
  ['#cfccba', '#4e3393', '#274d69', '#e9a364'],
  ['#43242d', '#faaf17', '#147071', '#8d5741'],
  ['#ad5239', '#7b2643', '#1c324f', '#ffd7ae'],
].map(([hair, shirt, pants, skin], i) => ({
  hair,
  shirt,
  pants,
  skin,
  style: i % 7,
  face: i % 4,
  top: i % 3,
  accent: ['#c92a32', '#e47121', '#164a76', '#05886e', '#913a97'][i % 5],
  hat: ['knit', 'elf', 'ears'][i % 3],
}))

// Rounded rectangular circuits with constant arc-length parameterization.
// Sidewalks and road lanes use disjoint corridors.
export function circuit(left, right, top, bottom, r) {
  const path = new T.CurvePath()
  const v = (x, z) => new T.Vector3(x, 0, z)
  let last = v(left + r, top)
  for (const [x, z, cx, cz, ex, ez] of [
    [right - r, top, right, top, right, top + r],
    [right, bottom - r, right, bottom, right - r, bottom],
    [left + r, bottom, left, bottom, left, bottom - r],
    [left, top + r, left, top, left + r, top],
  ]) {
    const a = v(x, z),
      b = v(ex, ez)
    path.add(new T.LineCurve3(last, a))
    path.add(new T.QuadraticBezierCurve3(a, v(cx, cz), b))
    last = b
  }
  const length = path.getLength()
  return { length, point: (d) => path.getPoint((((d % length) + length) % length) / length) }
}

export function approach(p, dir, other, margin) {
  const x = other.x - p.x,
    z = other.z - p.z
  const forward = x * dir.x + z * dir.z
  if (forward < 0 || Math.abs(x * dir.z - z * dir.x) > margin) return Infinity
  return forward
}
function shade(parent, w, d) {
  const m = new T.Mesh(
    new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 coord;void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 coord;void main(){gl_FragColor=vec4(.04,.04,.12,.38*(1.-smoothstep(.0,1.,dot(coord,coord))));}',
    }),
  )
  m.position.y = 0.019
  m.raycast = () => {}
  parent.add(m)
}

function walkingFigure(look, scale) {
  const model = new T.Group()
  const person = doll({ ...look, walk: true })
  model.add(person)
  person.scale.setScalar(scale)
  shade(model, 0.85 * scale, 1.12 * scale)
  model.userData.stride = (distance, speed) => {
    const phase = (distance * 5.7) / scale
    person.userData.gait(phase, speed)
    person.position.y = 0.045 * scale * speed * Math.sin(phase) ** 2
    person.rotation.z = 0.034 * Math.sin(phase) * speed
  }
  return model
}

function pony(look) {
  const model = new T.Group(),
    raw = new T.Group()
  // 93085p03 has its origin in the saddle recess and hoof plane at +64 LDU.
  piece(raw, '93085p03', 0x95441c, 0, 1.152, 0, 0.018)
  piece(raw, '93086', 0x572c28, 0, 1.152, 0, 0.018)
  const horse = bake(raw)
  // The archive pony is a rigid mould. Animate the lower legs in diagonal
  // pairs while keeping the saddle and body fixed above the joint.
  const mesh = horse.children[0]
  const gait = { value: 0 }
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.gait = gait
    shader.vertexShader =
      'uniform float gait;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   float leg=1.-smoothstep(.48,.84,position.y);
   float swing=gait*leg*sign(position.x)*sign(position.z);
   transformed.z+=swing*.21;
   transformed.y+=abs(swing)*.105;`,
      )
  }
  mesh.castShadow = false
  const guest = doll({ ...look, seated: 'horse' })
  guest.scale.setScalar(0.81)
  guest.position.set(0, 1.72, -0.16)
  model.add(horse, guest)
  shade(model, 1.38, 3)
  model.userData.guest = guest
  model.userData.trot = (d) => {
    const phase = d * 4.4
    gait.value = Math.sin(phase)
    horse.position.y = 0.032 * Math.abs(Math.sin(phase))
    horse.rotation.x = 0.034 * Math.sin(phase)
    guest.position.y = 1.72 + 0.06 * Math.abs(Math.sin(phase + 0.3))
    guest.rotation.x = 0.08 + 0.05 * Math.sin(phase)
  }
  return model
}

export function neighbourhood(scene) {
  const mobile = new T.Group()
  mobile.userData.mobile = true
  scene.add(mobile)
  const outer = circuit(-23.56, 105.56, -1.56, 23.56, 5.5)
  const inner = circuit(-20.44, 102.44, 1.56, 20.44, 4)
  const traffic = []
  for (const [i, kind] of ['car', 'bike', 'scooter', 'pickup', 'roadster', 'atv'].entries()) {
    const lane = i % 2 ? inner : outer,
      sign = i % 2 ? -1 : 1
    const body = vehicle(kind, [0xac1739, 0x12837c, 0xfcb629, 0x145581, 0xc33669, 0x10abb5][i])
    const driver = rider(looks[i % looks.length], kind)
    body.add(driver)
    body.traverse((m) => (m.castShadow = false))
    mobile.add(body)
    const d = [10, 48, 102, 155, 192, 233][i]
    body.position.copy(lane.point(d))
    traffic.push({ body, driver, lane, sign, d, speed: 0, width: body.userData.gear.track ? 1 : 0.45 })
  }
  function drive(dt, player, parked, driving) {
    for (const a of traffic) {
      const { body, driver, lane, sign, d, width } = a
      const gear = body.userData.gear
      const p = lane.point(d)
      const dir = lane
        .point(d + sign * 0.16)
        .sub(p)
        .normalize()
      const ahead = lane
        .point(d + sign * 2)
        .sub(p)
        .normalize()
      const turn = dir.z * ahead.x - dir.x * ahead.z
      let gap = approach(p, dir, player, width + (driving ? 1.35 : 0.65)) - (driving ? 4.7 : 3)
      if (parked) gap = Math.min(gap, approach(p, dir, parked, width + 1.12) - 4.5)
      for (const b of traffic)
        if (b !== a && a.lane === b.lane) {
          gap = Math.min(gap, (((b.d - d) * sign + lane.length) % lane.length) - 5)
        }
      const max = width === 1 ? 4.65 : 3.72
      const wanted = Math.min(max / (1 + Math.abs(turn) * 2.6), Math.sqrt(7 * Math.max(0, gap)))
      a.speed = T.MathUtils.clamp(wanted, Math.max(0, a.speed - 6 * dt), a.speed + 2.6 * dt)
      const ds = Math.max(0, Math.min(a.speed * dt, gap))
      a.d = (d + sign * ds + lane.length) % lane.length
      body.position.copy(lane.point(a.d))
      body.position.y = -0.018
      body.rotation.y = Math.atan2(-dir.x, -dir.z)
      gear.speed = dt ? ds / dt : 0
      gear.steering = Math.atan(turn * gear.length)
      for (const w of gear.wheels) {
        w.roll -= ds / gear.radius
        if (w.front) w.steer = gear.steering
      }
      body.userData.updateWheels(driver)
    }
  }

  // Short delivery routes between real shopfronts. Residents wait to collect
  // parcels, turn, then walk back with them.
  const walkers = []
  for (const [i, [start, end, z]] of [
    [-20, -10, -4.05],
    [-8, 1, -4.35],
    [2, 17, -4.16],
    [-15, -2, 26.24],
    [0, 17, 26.02],
    [-15, -4, 17.1],
    [4, 16, 5.74],
    [48, 70, 26.17],
    [72, 98, -4.12],
  ].entries()) {
    const model = walkingFigure(looks[i % looks.length], 0.88 + (i % 3) * 0.045)
    const box = new T.Group()
    piece(box, 3001, i % 2 ? 0xb21d41 : 0x00746f, 0, 0.78, 0.38, 0.007)
    piece(box, 3020, 0xffcb43, 0, 0.836, 0.38, 0.007)
    const bag = bake(box)
    model.add(bag)
    mobile.add(model)
    walkers.push({ start, end, z, model, bag, clock: i * 3.47, pace: 1.04 + (i % 4) * 0.13 })
  }
  const kids = [0, 1].map((i) => {
    const m = walkingFigure(looks[i + 2], 0.64)
    mobile.add(m)
    return m
  })
  const ball = new T.Mesh(
    new T.SphereGeometry(0.21, 16, 10),
    new T.MeshStandardMaterial({ color: 0xd52849, roughness: 0.32 }),
  )
  ball.castShadow = true
  mobile.add(ball)
  // Give the central island of the turnaround a wider berth.
  const trail = new T.CatmullRomCurve3(
    [
      [102, -9],
      [102, -26],
      [102, -43],
      [99, -54],
      [101, -58.6],
      [107, -58.6],
      [109, -54],
      [106, -43],
      [106, -26],
      [106, -9],
      [104, -6],
    ].map(([x, z]) => new T.Vector3(x, 0, z)),
    true,
  )
  const length = trail.getLength()
  const stable = pony(looks[1])
  mobile.add(stable)
  const at = (d) => trail.getPointAt((((d % length) + length) % length) / length)
  mobile.traverse((m) => (m.castShadow = false))
  let progress = 0,
    mounted = false,
    pace = 0,
    time = 0
  function mount(avatar) {
    mounted = !!avatar
    stable.userData.guest.visible = !mounted
    if (avatar) {
      avatar.traverse((m) => (m.castShadow = false))
      avatar.position.set(0, 1.72, -0.16)
      stable.add(avatar)
      progress = 3
      stable.position.copy(at(progress))
      pace = 1.8
    }
  }
  function update(dt, player, parked, driving) {
    time += dt
    drive(dt, player, parked, driving)
    for (const w of walkers) {
      const { start, end, z, model, bag, pace } = w
      const duration = (end - start) / pace,
        half = duration + 2.4
      const phase = w.clock % (2 * half),
        back = phase >= half,
        u = phase % half
      const dist = Math.min(duration, u) * pace,
        wait = T.MathUtils.smoothstep(u - duration, 0.3, 2)
      const x = back ? end - dist : start + dist
      const paused = Math.hypot(player.x - x, player.z - z) < 0.88
      if (!paused) w.clock += dt
      model.position.set(x, 0, z)
      model.rotation.y = (back ? -1 : 1) * Math.PI * (0.5 - wait)
      model.userData.stride(dist, paused || u >= duration ? 0 : 0.8)
      bag.visible = back
    }
    const bounce = (time / 1.45) % 2,
      part = bounce % 1
    const x = bounce >= 1 ? 1 - part : part
    ball.position.set(35.9 + 4.1 * x, 0.21 + 3.1 * part * (1 - part), 14.18)
    for (const [i, m] of kids.entries()) {
      const reach = 0.26 * Math.cos((bounce - i) * Math.PI)
      m.position.set(i ? 40.35 + reach : 35.55 + reach, 0, 14.18)
      m.rotation.y = i ? -Math.PI / 2 : Math.PI / 2
      m.userData.stride(reach, 0.62)
    }
    if (!mounted) {
      const blocked = Math.hypot(stable.position.x - player.x, stable.position.z - player.z) < 2.8
      if (!blocked) progress += dt * 2.45
    }
    stable.position.copy(at(progress))
    const dir = at(progress + 0.4)
      .sub(at(progress - 0.4))
      .normalize()
    stable.rotation.y = Math.atan2(dir.x, dir.z)
    stable.userData.trot(progress)
  }
  function ride(camera, avatar, dt, f) {
    pace = T.MathUtils.damp(pace, f < -0.1 ? 0 : f > 0.1 ? 5 : 2, 3.8, dt)
    progress += dt * pace
    avatar.position.y = 1.72 + 0.06 * Math.abs(Math.sin(progress * 4.4 + 0.3))
    avatar.rotation.x = 0.12 + 0.05 * Math.sin(progress * 4.4)
    const pos = stable.position
    camera.position.copy(at(progress - 4.1))
    camera.position.y = 3.35
    camera.lookAt(pos.x, 1.6, pos.z)
  }
  return { update, mount, ride, traffic, walkers, kids, stable }
}
