import * as T from 'three'

// Coordinates relative to the head attachment. These pieces are merged
// into the torso during baking so each outfit costs no extra draw calls.
export function winter(root, head, hat, scarf, accent) {
  const cream = 0xfff5dc
  function put(parent, shape, color, x, y, z) {
    const m = new T.Mesh(shape, new T.MeshStandardMaterial({ color }))
    m.position.set(x, y, z)
    parent.add(m)
    return m
  }
  function ball(x, y, z, r, color) {
    return put(root, new T.SphereGeometry(r, 20, 12), color, x, y, z)
  }
  if (scarf) {
    for (let i = 0; i < 3; i++) {
      const ring = put(
        root,
        new T.TorusGeometry(0.197, i === 1 ? 0.036 : 0.048, 8, 32),
        i === 1 ? cream : accent,
        0,
        1.276 + i * 0.048,
        -0.055,
      )
      ring.rotation.set(Math.PI / 2, 0, 0.1)
      ring.scale.y = 0.94
    }
    const end = new T.Group()
    root.add(end)
    end.position.set(0.1, 1.33, 0.16)
    end.rotation.z = 0.19
    for (let i = 0; i < 6; i++)
      put(end, new T.BoxGeometry(0.139, 0.061, 0.059), i === 4 ? cream : accent, 0, -0.06 * i, 0)
    for (let i = -2; i <= 2; i++)
      put(end, new T.BoxGeometry(0.019, 0.059, 0.034), cream, i * 0.028, -0.352, 0)
  }
  if (!hat) return
  const start = root.children.length
  if (hat === 'ears') {
    put(root, new T.TorusGeometry(0.319, 0.027, 8, 32, Math.PI), cream, 0, 1.6, -0.046)
    for (const s of [-1, 1]) ball(0.317 * s, 1.6, -0.046, 0.125, accent).scale.x = 0.68
  } else {
    const elf = hat === 'elf'
    const cap = ball(0, 1.792, -0.056, 0.344, accent)
    cap.scale.set(1, elf ? 0.75 : 0.84, 1.04)
    const rim = put(
      root,
      new T.CylinderGeometry(0.353, 0.356, 0.108, 36),
      elf ? cream : accent,
      0,
      1.773,
      -0.05,
    )
    rim.scale.z = 1.04
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18
      ball(0.351 * Math.sin(a), 1.775, 0.366 * Math.cos(a) - 0.05, 0.014, elf ? cream : accent).scale.y = 3.7
    }
    if (elf) {
      const tip = put(root, new T.ConeGeometry(0.257, 0.47, 24), accent, 0.16, 2, -0.057)
      tip.rotation.z = -1.05
      ball(0.39, 2.095, -0.057, 0.095, cream)
    } else ball(0, 2.1, -0.06, 0.107, cream)
  }
  for (const m of root.children.slice(start)) {
    if (hat !== 'ears') m.position.y += 0.072
    head.push(m)
  }
}
