import * as T from 'three'
import { doll } from './models.js'
import { dispose } from './studio.js'
import { waterLevel } from './landscape.js'

export function outings({ scene, camera, launch, pivot, fleet, config, t, say, leave, life }) {
  const home = launch.position.clone()
  const target = new T.Vector3()
  const wake = new T.InstancedMesh(
    new T.RingGeometry(0.83, 1, 18).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xd9fff9, transparent: true, opacity: 0.48, depthWrite: false }),
    40,
  )
  scene.add(wake)
  wake.count = 0
  wake.frustumCulled = false
  const stamp = new T.Object3D()
  let mode,
    avatar,
    elapsed,
    angle,
    speed,
    phase,
    yaw,
    clock = 0,
    windTime = 0,
    next = 0
  function water(dt, wind) {
    clock += dt
    windTime += dt * (0.55 + Math.min(10, wind) * 0.09)
    for (const [i, m] of fleet.entries()) {
      const a = windTime * [0.075, -0.061, 0.04][i] + i * 2
      const [x, z, w, h] = [
        [-59, -12, 14, 12],
        [-82, 18, 16, 19],
        [-116, -58, 17, 14],
      ][i]
      m.position.set(x + w * Math.cos(a), waterLevel + 0.055 * Math.sin(2 * clock + i), z + h * Math.sin(a))
      m.rotation.set(
        0.055 * Math.sin(clock + i),
        Math.atan2(-h * Math.cos(a), -w * Math.sin(a)) + (i === 1 ? Math.PI : 0),
        0.026 * Math.cos(clock * 2 + i),
        'YXZ',
      )
    }
    if (mode !== 'paddle') launch.position.y = home.y + 0.026 * Math.sin(clock * 2)
  }
  function enter(kind) {
    mode = kind
    elapsed = phase = speed = angle = 0
    yaw = Math.PI / 2
    avatar = doll({ ...config, seated: kind })
    avatar.scale.setScalar(0.81)
    document.body.classList.add('playing')
    if (kind === 'horse') {
      life.mount(avatar)
      say(t('Zedernweg · Vor zum Trab, zurück zum Anhalten', 'Cedar Drive · Forward to trot, back to stop'))
    } else if (kind === 'swing') {
      pivot.add(avatar)
      avatar.position.set(0, -2.45, 0)
      speed = 0.95
      say(t('Stick vor und zurück · Schwung holen', 'Rock the stick forward and back to pump'))
    } else if (kind === 'slide') {
      scene.add(avatar)
      // Climb in the standing pose, then hinge the legs at the platform.
      avatar.visible = false
      avatar.climber = doll({ ...config, seated: 'climb' })
      avatar.climber.scale.setScalar(0.81)
      scene.add(avatar.climber)
    } else {
      launch.add(avatar)
      avatar.rotation.y = Math.PI
      avatar.position.set(0, 0.39, 0.14)
      say(t('Vorwärts paddeln · Seitlich lenken', 'Paddle forward · Steer left or right'))
    }
  }
  function exit() {
    const old = mode
    if (!old) return
    if (old === 'horse') life.mount(null)
    mode = null
    document.body.classList.remove('playing')
    for (const m of [avatar, avatar.climber])
      if (m) {
        m.removeFromParent()
        dispose(m)
      }
    pivot.rotation.x = 0
    launch.position.copy(home)
    launch.rotation.set(0, Math.PI / 2, 0)
    launch.userData.paddle.rotation.set(0, 0, 0)
    launch.userData.paddle.position.set(0, 0.42, 0.1)
    wake.count = 0
    leave(old)
  }
  function move(dt, f, turn) {
    elapsed += dt
    if (mode === 'horse') return life.ride(camera, avatar, dt, f)
    if (mode === 'swing') {
      // Symplectic integration of a driven, damped pendulum.
      for (let i = 0; i < 5; i++) {
        speed += (dt / 5) * ((-9.81 / 2.645) * Math.sin(angle) - 0.24 * speed + 1.6 * f)
        angle += (speed * dt) / 5
        if (Math.abs(angle) > 1.05) {
          angle = Math.sign(angle) * 1.05
          speed *= -0.2
        }
      }
      pivot.rotation.x = angle
      avatar.rotation.x = -angle * 0.46
      avatar.getWorldPosition(target)
      camera.position.set(37.45, 2.12, camera.aspect < 0.82 ? 15.85 : 14.2)
      camera.lookAt(38.82, 1.64, target.z * 0.55 + 8.5 * 0.45)
    } else if (mode === 'slide') {
      const climb = Math.min(1, elapsed / 2.1)
      const m = avatar.climber
      m.visible = climb < 1
      avatar.visible = !m.visible
      m.position.set(
        42 + 0.055 * Math.sin(climb * 6 * Math.PI),
        0.62 + 1.95 * climb - 0.032 * Math.sin(climb * 12 * Math.PI),
        10.57 + 1.68 * climb ** 2,
      )
      m.userData.reach(null, climb * 6 * Math.PI)
      m.rotation.x = 0.24 * (1 - climb)
      const path = [
        [-0.78, 1.95],
        [-0.452, 1.894],
        [-0.086, 1.81],
        [1.68, 0.38],
        [2.035, 0.292],
        [2.4, 0.292],
        [3, 0.02],
      ]
      if (climb === 1) {
        const [[z0, y0], [z1, y1]] = path.slice(phase)
        const length = Math.hypot(z1 - z0, y1 - y0)
        speed = Math.max(0.56, speed + dt * ((9.81 * (y0 - y1)) / length - 0.65))
        angle += (speed * dt) / length
        const u = Math.min(angle, 1)
        avatar.position.set(42, T.MathUtils.lerp(y0, y1, u) + 0.19, 13 + T.MathUtils.lerp(z0, z1, u))
        avatar.rotation.x = T.MathUtils.damp(avatar.rotation.x, Math.atan2(y0 - y1, z1 - z0) * 0.68, 9, dt)
        if (angle >= 1) {
          angle = 0
          if (++phase === path.length - 1) return exit()
        }
      }
      camera.position.set(camera.aspect < 0.82 ? 49.1 : 47.2, 3.3, 14.4)
      camera.lookAt(
        42,
        m.visible ? m.position.y + 0.9 : avatar.position.y + 0.48,
        m.visible ? m.position.z : avatar.position.z,
      )
    } else {
      speed += dt * (3.25 * f - 0.54 * speed - 0.12 * speed * Math.abs(speed))
      // The dock is just one hull wide. Keep the bow aligned until clear.
      if (launch.position.x <= -51) yaw += turn * dt * 1.65
      else yaw = Math.PI / 2
      const p = launch.position
      const x = p.x - Math.sin(yaw) * speed * dt,
        z = p.z - Math.cos(yaw) * speed * dt
      const lane = x <= -51 || (p.x > -51 && x <= -45.3 && Math.abs(z - 30) < 0.22)
      const clear =
        lane &&
        x >= -99 &&
        z >= -34 &&
        z <= 50 &&
        !(x > -55 && Math.abs(z - 11) < 4.4) &&
        fleet.every((m) => Math.hypot(x - m.position.x, z - m.position.z) > 5)
      if (clear) {
        p.x = x
        p.z = z
      } else {
        speed = 0
        if (clock > next) {
          next = clock + 2
          say(t('Ins freie Wasser lenken', 'Steer toward open water'), 1400)
        }
      }
      p.y = home.y + 0.043 * Math.sin(2 * clock)
      phase += dt * (2 + Math.abs(speed))
      const stroke = Math.sin(phase) * Math.min(1, Math.abs(speed))
      launch.rotation.set(0.019 * Math.sin(clock * 2), yaw, 0.052 * stroke, 'YXZ')
      const blade = launch.userData.paddle
      blade.position.set(0, 0.65, -0.25)
      blade.rotation.set(0, -0.52 + 0.39 * Math.cos(phase), 0.62 * stroke, 'YXZ')
      avatar.rotation.y = Math.PI + 0.15 * Math.cos(phase)
      avatar.userData.reach(blade)
      if (Math.abs(speed) > 0.15) {
        wake.count = 40
        for (let i = 0; i < 40; i++) {
          const u = (((i >> 1) + phase * 2) % 20) / 20
          stamp.position
            .set((i % 2 ? 1 : -1) * (0.39 + u * 1.1), 0, Math.sign(speed) * (0.9 + u * 4))
            .applyAxisAngle(T.Object3D.DEFAULT_UP, yaw)
            .add(p)
          stamp.position.y = waterLevel + 0.017
          stamp.scale.set(0.12 * (1 - u), 1, 0.25 * (1 - u))
          stamp.rotation.y = yaw
          stamp.updateMatrix()
          wake.setMatrixAt(i, stamp.matrix)
        }
        wake.instanceMatrix.needsUpdate = true
      } else wake.count = 0
      camera.position.set(p.x + Math.sin(yaw) * 6.8, 3.52, p.z + Math.cos(yaw) * 6.8)
      camera.lookAt(p.x - Math.sin(yaw) * 1.4, 0.27, p.z - Math.cos(yaw) * 1.4)
    }
  }
  return {
    enter,
    move,
    exit,
    water,
    get mode() {
      return mode
    },
  }
}
