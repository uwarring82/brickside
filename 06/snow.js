import * as T from 'three'

// Sample the actual deck, pavement or road height at heel strike.
// Reuse a ring of sole impressions. Drifting powder fills them over time.
export function footprints(scene, ground, sheltered) {
  const mesh = new T.InstancedMesh(
    new T.CircleGeometry(1, 14).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }),
    144,
  )
  mesh.receiveShadow = true
  mesh.count = 0
  mesh.frustumCulled = false
  scene.add(mesh)
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.46)
  const buried = new T.Matrix4().makeTranslation(0, -100, 0),
    powder = new T.Color(0.85, 0.91, 1)
  const shoe = new T.Object3D(),
    color = new T.Color(),
    times = []
  let snow = false,
    clock = 0,
    distance = 0,
    n = 0
  function step({ x, z }, d, yaw) {
    if (!snow || sheltered(x, z) || (x < -32.5 && Math.abs(z - 11) > 2 && Math.abs(z - 28) > 1.3)) return
    distance += d
    if (distance < 0.64) return
    distance -= 0.64
    const side = n % 2 ? -0.12 : 0.12
    const X = x + Math.cos(yaw) * side,
      Z = z - Math.sin(yaw) * side
    ray.ray.origin.set(X, 0.32, Z)
    const y = ray.intersectObject(ground)[0]?.point.y ?? -0.075
    const j = n++ % 72
    times[j] = clock
    for (let i = 0; i < 2; i++) {
      const off = i ? 0.104 : -0.066
      shoe.position.set(X + off * Math.sin(yaw), y + 0.006, Z + off * Math.cos(yaw))
      shoe.rotation.y = yaw - side * 0.8
      shoe.scale.set(i ? 0.071 : 0.084, 1, i ? 0.066 : 0.115)
      shoe.updateMatrix()
      mesh.setMatrixAt(j * 2 + i, shoe.matrix)
    }
    mesh.count = 2 * times.length
    mesh.instanceMatrix.needsUpdate = true
  }
  function update(dt, on) {
    snow = on
    clock += dt
    if (!on) {
      mesh.count = times.length = n = 0
      return
    }
    for (let j = 0; j < times.length; j++) {
      const age = (clock - times[j]) / 32
      color.set(0x6485a6).lerp(powder, Math.min(1, age))
      for (let i = 0; i < 2; i++) {
        if (age >= 1) mesh.setMatrixAt(j * 2 + i, buried)
        mesh.setColorAt(j * 2 + i, color)
      }
    }
    if (mesh.count) {
      mesh.instanceColor.needsUpdate = true
      mesh.instanceMatrix.needsUpdate = true
    }
  }
  return { step, update }
}
