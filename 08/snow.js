import * as T from 'three'

// Index the horizontal faces of the street, pier and playground once.
// Checking only nearby rectangles avoids raycasting the town for each tyre.
function heights(surfaces) {
  const cells = new Map()
  const cell = (x, z) => Math.floor(x / 2) * 1000 + Math.floor(z / 2)
  for (const s of surfaces) {
    for (let x = Math.floor((s.x - s.w / 2) / 2); x <= Math.floor((s.x + s.w / 2) / 2); x++)
      for (let z = Math.floor((s.z - s.d / 2) / 2); z <= Math.floor((s.z + s.d / 2) / 2); z++) {
        const k = x * 1000 + z
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k).push(s)
      }
  }
  return (x, z) => {
    let y = -0.075
    for (const s of cells.get(cell(x, z)) || [])
      if (Math.abs(x - s.x) <= s.w / 2 && Math.abs(z - s.z) <= s.d / 2) y = Math.max(y, s.top)
    return y
  }
}

export function footprints(scene, ground, sheltered) {
  const height = heights(ground.userData.surfaces)
  const clock = { value: 0 },
    pose = new T.Object3D()
  let snow = false,
    history = new WeakMap()
  // One draw per kind. Birth times let the GPU fade old impressions.
  function pool(name, limit, pattern) {
    const shape = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    const born = new T.InstancedBufferAttribute(new Float32Array(limit), 1)
    shape.setAttribute('born', born)
    const mat = new T.MeshStandardMaterial({
      color: 0x53789a,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
    mat.customProgramCacheKey = () => name
    mat.onBeforeCompile = (s) => {
      s.uniforms.clock = clock
      const shared = 'varying vec2 mark;varying float fade;\n'
      s.vertexShader =
        shared +
        'attribute float born;uniform float clock;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
 mark=uv*2.-1.;fade=1.-smoothstep(3.,32.,clock-born);`,
        )
      s.fragmentShader =
        shared +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
 if(fade<=0.)discard;
 vec2 q=vec2(abs(mark.x),mark.y);
 diffuseColor.a*=fade;
 ${pattern}`,
        )
    }
    const mesh = new T.InstancedMesh(shape, mat, limit)
    mesh.name = name
    mesh.userData.mobile = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.count = 0
    scene.add(mesh)
    let next = 0
    function stamp(x, z, yaw, w, d) {
      if (sheltered(x, z) || (x < -32.5 && Math.abs(z - 11) > 2 && Math.abs(z - 28) > 1.3)) return
      pose.position.set(x, height(x, z) + 0.006, z)
      pose.rotation.y = yaw
      pose.scale.set(w, 1, d)
      pose.updateMatrix()
      mesh.setMatrixAt(next, pose.matrix)
      born.setX(next, clock.value)
      mesh.count = Math.min(limit, mesh.count + 1)
      next = (next + 1) % limit
      mesh.instanceMatrix.needsUpdate = born.needsUpdate = true
    }
    return {
      stamp,
      clear() {
        next = mesh.count = 0
      },
    }
  }
  const boot = pool(
    'soles',
    1600,
    `
 float heel=length(vec2(q.x*1.14,(q.y-.6)*2.55));
 float toe=length(vec2(q.x,(q.y+.36)*1.58));
 if(min(heel,toe)>1.)discard;
 if(q.x<.77&&cos(q.y*25.)>.58)diffuseColor.a*=.54;`,
  )
  const tire = pool(
    'treads',
    13500,
    `
 float strip=smoothstep(.86,1.,q.x);
 float tread=smoothstep(-.2,.35,cos(6.283*q.y+q.x*4.));
 diffuseColor.a*=(1.-strip)*(.32+.45*tread+.21*step(.74,q.x));`,
  )
  const hoof = pool('hooves', 440, 'float r=length(q);if(r>1.||r<.6||q.y>.53)discard;')
  function sole(x, z, yaw, side, size) {
    const offset = 0.12 * side * size
    boot.stamp(
      x + offset * Math.cos(yaw),
      z - offset * Math.sin(yaw),
      yaw + offset * 0.8,
      0.18 * size,
      0.36 * size,
    )
  }
  function step(key, d, yaw, size = 1, horse = false) {
    if (!snow) return
    const state = history.get(key) || { distance: 0, side: 1 }
    history.set(key, state)
    const stride = horse ? 0.71 : 0.55 * size
    state.distance += d
    while (state.distance >= stride) {
      state.distance -= stride
      state.side *= -1
      const x = key.x - state.distance * Math.sin(yaw),
        z = key.z - state.distance * Math.cos(yaw)
      if (!horse) sole(x, z, yaw, state.side, size)
      else
        for (const sign of [-1, 1]) {
          const a = 0.23 * state.side * sign,
            b = 0.64 * sign
          hoof.stamp(
            x + a * Math.cos(yaw) + b * Math.sin(yaw),
            z - a * Math.sin(yaw) + b * Math.cos(yaw),
            yaw,
            0.19,
            0.23,
          )
        }
    }
  }
  function walk(m, horse = false) {
    const p = m.position,
      prev = history.get(p)
    if (!prev) {
      history.set(p, { x: p.x, z: p.z, distance: 0, side: 1 })
      return
    }
    const d = Math.hypot(p.x - prev.x, p.z - prev.z)
    if (d > 0 && d < 1.6) step(p, d, m.rotation.y, m.children[0].scale.x, horse)
    prev.x = p.x
    prev.z = p.z
  }
  function roll(m) {
    const gear = m.userData.gear
    const c = Math.cos(m.rotation.y),
      s = Math.sin(m.rotation.y)
    for (const w of gear.wheels) {
      const x = m.position.x + w.x * c + w.z * s,
        z = m.position.z - w.x * s + w.z * c
      const prev = history.get(w)
      if (prev) {
        const dx = x - prev.x,
          dz = z - prev.z,
          d = Math.hypot(dx, dz)
        if (d < 0.19) continue
        if (d < 1.65) {
          const count = Math.ceil(d / 0.33)
          for (let i = 0; i < count; i++) {
            const a = (i + 0.5) / count
            tire.stamp(
              prev.x + a * dx,
              prev.z + a * dz,
              Math.atan2(dx, dz),
              gear.track ? 0.24 : 0.103,
              d / count + 0.012,
            )
          }
        }
      }
      history.set(w, { x, z })
    }
  }
  function observe(life, vehicle, helpers) {
    if (!snow) return
    for (const { body } of life.traffic) roll(body)
    if (vehicle) roll(vehicle)
    for (const { model } of life.walkers) walk(model)
    for (const child of life.kids) walk(child)
    walk(life.stable, true)
    for (const h of helpers) {
      if (clock.value - (history.get(h) ?? -Infinity) < 12) continue
      history.set(h, clock.value)
      for (const side of [-1, 1]) sole(h.position.x, h.position.z, h.rotation.y, side, 1)
    }
  }
  function update(dt, on) {
    clock.value += dt
    if (snow && !on) {
      history = new WeakMap()
      for (const p of [boot, tire, hoof]) p.clear()
    }
    snow = on
  }
  return { step, update, observe }
}
