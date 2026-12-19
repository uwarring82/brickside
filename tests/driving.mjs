import { test } from 'node:test'
import assert from 'node:assert/strict'
import { drive, runningGear } from '../05/driving.js'

const open = () => true
const start = () => ({ x: 0, z: 0, yaw: 0 })
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b)

for (const kind of ['bike', 'scooter', 'car']) {
  test('05 · ' + kind + ' rolls the exact distance, reverses and stops at obstacles', () => {
    const gear = runningGear(kind),
      pos = start()
    drive(gear, pos, 0.1, 1, 0, open)
    near(pos.x, 0)
    assert.ok(pos.z < 0)
    for (const w of gear.wheels) near(w.roll * gear.radius, pos.z)
    const before = { ...pos }
    const rolls = gear.wheels.map((w) => w.roll)
    drive(gear, pos, 0.1, 1, 1, () => false)
    assert.deepEqual(pos, before)
    assert.equal(gear.speed, 0)
    assert.deepEqual(
      gear.wheels.map((w) => w.roll),
      rolls,
    )
    drive(gear, pos, 0.1, -1, 1, open)
    assert.ok(pos.yaw < 0 && pos.z > before.z)
    assert.ok(gear.wheels.every((w, i) => w.roll > rolls[i]))
  })

  test('05 · ' + kind + ' steers at rest, follows an arc and self-centres', () => {
    const gear = runningGear(kind),
      pos = start()
    for (let i = 0; i < 10; i++) drive(gear, pos, 0.1, 0, 1, open)
    assert.deepEqual(pos, start())
    for (const w of gear.wheels) {
      assert.equal(w.roll, 0)
      assert.equal(w.steer > 0, w.front)
    }
    drive(gear, pos, 0.1, 1, 1, open)
    assert.ok(pos.yaw > 0 && pos.x < 0 && pos.z < 0)
    const radius = gear.length / Math.tan(gear.steering)
    for (const w of gear.wheels) {
      const r = Math.hypot(radius + w.x, w.front ? gear.length : 0)
      near(-w.roll * gear.radius, r * pos.yaw)
      near(Math.tan(w.steer), w.front ? gear.length / (radius + w.x) : 0)
    }
    if (kind === 'car') {
      const [left, right] = gear.wheels
      assert.ok(left.steer > right.steer && Math.abs(left.roll) < Math.abs(right.roll))
    }
    for (let i = 0; i < 12; i++) drive(gear, pos, 0.1, 0, 0, open)
    assert.equal(gear.speed, 0)
    assert.equal(gear.steering, 0)
    assert.ok(gear.wheels.every((w) => !w.steer))
  })
}
