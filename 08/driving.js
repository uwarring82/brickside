// Axle dimensions in LDraw units. The vehicle origin is halfway between axles.
const specs = {
  roadster: { unit: 0.0132, base: 160, track: 132, radius: 25, lift: 21, offset: 0, top: 11, lock: 0.55 },
  pickup: { unit: 0.014, base: 120, track: 124, radius: 25, lift: 20, offset: 0, top: 8, lock: 0.49 },
  atv: { unit: 0.014, base: 80, track: 80, radius: 30, lift: 44, offset: 0, top: 7, lock: 0.65 },
  car: { unit: 0.0092, base: 200, track: 156, radius: 30, lift: -5, offset: 0, top: 10, lock: 0.51 },
  bike: { unit: 0.014, base: 86, track: 0, radius: 21.3, lift: 51.3, offset: 43, top: 5.7, lock: 0.64 },
  scooter: { unit: 0.0135, base: 85, track: 0, radius: 18, lift: 0, offset: 27.5, top: 8, lock: 0.59 },
}

export function runningGear(kind) {
  const spec = specs[kind]
  const { unit, base, track, radius } = spec
  const wheels = []
  for (const front of [true, false]) {
    for (const x of track ? [-track / 2, track / 2] : [0]) {
      wheels.push({ front, x: x * unit, z: ((front ? -1 : 1) * base * unit) / 2, roll: 0, steer: 0 })
    }
  }
  return { ...spec, length: base * unit, radius: radius * unit, wheels, speed: 0, steering: 0 }
}

// Integrate the rear axle along a circular arc. Positive steering turns left
// in the game's -Z forward frame. Each front wheel aims at the same turn centre.
export function drive(gear, pose, dt, throttle, turn, clear) {
  const { length, top, lock, wheels } = gear
  const limit = lock / (1 + 0.021 * gear.speed ** 2)
  const target = Math.max(-1, Math.min(1, turn)) * limit
  gear.steering += (target - gear.steering) * (1 - Math.exp(-dt * (turn ? 8 : 11)))
  if (Math.abs(gear.steering) < 0.0001) gear.steering = 0
  const tangent = Math.tan(gear.steering)
  const k = tangent / length
  for (const w of wheels) w.steer = w.front ? Math.atan2(tangent, 1 + k * w.x) : 0

  const previous = gear.speed
  const speed = top * Math.max(-0.45, Math.min(1, throttle))
  const acceleration = speed * previous < 0 ? 13 : throttle ? 5.2 : 6
  const change = acceleration * dt
  gear.speed += Math.min(change, Math.max(-change, speed - previous))
  const distance = ((previous + gear.speed) * dt) / 2
  const steps = Math.ceil(Math.abs(distance) / 0.09)
  if (!steps) return
  const ds = distance / steps
  const angle = ds * k
  const chord = angle ? (2 * Math.sin(angle / 2)) / k : ds
  for (let i = 0; i < steps; i++) {
    const yaw = pose.yaw + angle
    const x =
      pose.x - chord * Math.sin(pose.yaw + angle / 2) - (length / 2) * (Math.sin(yaw) - Math.sin(pose.yaw))
    const z =
      pose.z - chord * Math.cos(pose.yaw + angle / 2) - (length / 2) * (Math.cos(yaw) - Math.cos(pose.yaw))
    if (!clear(x, z, yaw)) {
      gear.speed = 0
      break
    }
    Object.assign(pose, { x, z, yaw })
    for (const w of wheels) {
      const travel = ds * Math.hypot(1 + k * w.x, w.front ? tangent : 0)
      w.roll = (w.roll - travel / gear.radius) % (2 * Math.PI)
    }
  }
}
