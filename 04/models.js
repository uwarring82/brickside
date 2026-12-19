// Original toy figures and rides. Dimensions in metres. Bake each rigid model
// into a single draw call, retaining its plastic colours as vertex attributes.
import * as T from 'three'

const pi = Math.PI
const milk = '#fffbee',
  ink = '#302842',
  rubber = '#302e47'
const trim = '#b2c2d6',
  gold = '#ffb225',
  red = '#f54364',
  aqua = '#57e4da'
const v = (x, y, z) => new T.Vector3(x, y, z)

function workshop() {
  const pos = [],
    normals = [],
    colors = [],
    indices = []
  function add(g, color, x, y, z, rotation) {
    if (rotation)
      g.applyQuaternion(
        rotation.isQuaternion ? rotation : new T.Quaternion().setFromEuler(new T.Euler(...rotation)),
      )
    const rgb = new T.Color(color)
    const start = pos.length / 3,
      { position: p, normal: n } = g.attributes
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z)
      normals.push(n.getX(i), n.getY(i), n.getZ(i))
      colors.push(rgb.r, rgb.g, rgb.b)
    }
    for (const i of g.index.array) indices.push(start + i)
    g.dispose()
  }
  function finish() {
    const g = new T.BufferGeometry()
    for (const [k, d] of [
      ['position', pos],
      ['normal', normals],
      ['color', colors],
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(d, 3))
    g.setIndex(indices)
    const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.37 }))
    return new T.Group().add(mesh)
  }
  function oval(c, x, y, z, w, h, d, r, n = 16) {
    add(new T.SphereGeometry(1, n, Math.ceil(n * 0.7)).scale(w, h, d), c, x, y, z, r)
  }
  function block(c, x, y, z, w, h, d, b = 0.02, r) {
    // Stretch a segmented cube around a smaller core to give parts rounded edges.
    const g = new T.BoxGeometry(w, h, d, 4, 4, 4)
    const { position: p, normal: n } = g.attributes
    b = Math.min(b, w * 0.49, h * 0.49, d * 0.49)
    const m = v(w / 2 - b, h / 2 - b, d / 2 - b)
    const a = v(0, 0, 0),
      q = v(0, 0, 0)
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i)
      for (const k of ['x', 'y', 'z'])
        if (a[k]) a[k] = Math.sign(a[k]) * (Math.abs(a[k]) > m[k] * 0.5 + b * 0.75 ? m[k] + b : m[k])
      q.copy(a).clamp(m.clone().negate(), m)
      a.sub(q).normalize()
      n.setXYZ(i, a.x, a.y, a.z)
      q.addScaledVector(a, b)
      p.setXYZ(i, q.x, q.y, q.z)
    }
    add(g, c, x, y, z, r)
  }
  function rod(c, a, b, r, t = r, n = 12) {
    const u = v(...a),
      l = v(...b).sub(u)
    const g = new T.CylinderGeometry(t, r, l.length(), n)
    const mid = u.addScaledVector(l, 0.5)
    add(g, c, mid.x, mid.y, mid.z, new T.Quaternion().setFromUnitVectors(v(0, 1, 0), l.normalize()))
  }
  function ring(c, x, y, z, r, t, rot, a = 2 * pi) {
    add(new T.TorusGeometry(r, t, 8, 28, a), c, x, y, z, rot)
  }
  function curve(c, r, points) {
    const path = new T.CatmullRomCurve3(points.map((p) => v(...p)))
    add(new T.TubeGeometry(path, 16, r, 7, false), c, 0, 0, 0)
  }
  function flower(x, y, z, c, size = 1) {
    for (let i = 0; i < 5; i++) {
      const a = (i * pi * 2) / 5
      oval(
        c,
        x + Math.sin(a) * 0.046 * size,
        y + Math.cos(a) * 0.046 * size,
        z,
        0.029 * size,
        0.04 * size,
        0.024 * size,
        [0, 0, -a],
        9,
      )
    }
    oval(gold, x, y, z, 0.03 * size, 0.03 * size, 0.037 * size, null, 10)
  }
  return { oval, block, rod, ring, curve, flower, finish }
}

export function doll({
  skin = '#efae81',
  shirt = '#f2517c',
  pants = '#527bcc',
  hair = '#5b3246',
  style = 0,
} = {}) {
  const { oval, block, rod, ring, curve, flower, finish } = workshop()
  const tone = (c, l) => new T.Color(c).offsetHSL(0, 0, l)
  const lock = tone(hair, -0.056),
    accent = tone(hair, 0.068)
  for (const s of [-1, 1]) {
    const x = s * 0.133
    // Two-tone trainers, socks and trouser cuffs.
    block(milk, x, 0.046, 0.039, 0.235, 0.085, 0.35, 0.041)
    block(shirt, x, 0.111, 0.032, 0.221, 0.128, 0.33, 0.06)
    oval(milk, x, 0.12, 0.17, 0.106, 0.056, 0.054)
    for (const z of [0.054, 0.099]) rod(milk, [x - 0.056, 0.177, z], [x + 0.056, 0.177, z], 0.01)
    rod(milk, [x, 0.138, 0], [x, 0.32, 0], 0.078)
    rod(pants, [x, 0.254, 0], [s * 0.104, 0.628, 0], 0.108, 0.118)
    rod(tone(pants, 0.081), [x, 0.24, 0], [x, 0.302, 0], 0.116)
    // Tapered arms with cuff and curved, open toy grips.
    rod(skin, [s * 0.233, 0.938, 0], [s * 0.366, 0.59, 0.056], 0.078, 0.064)
    oval(shirt, s * 0.244, 0.941, 0, 0.117, 0.11, 0.124)
    rod(shirt, [s * 0.245, 0.95, 0], [s * 0.305, 0.807, 0.022], 0.106, 0.102)
    rod(milk, [s * 0.295, 0.83, 0.021], [s * 0.309, 0.8, 0.024], 0.108)
    if (s === 1) rod(gold, [0.344, 0.645, 0.05], [0.357, 0.612, 0.056], 0.076)
    ring(skin, s * 0.374, 0.545, 0.066, 0.059, 0.042, [0, s * 0.49, -pi * 0.28], 1.61 * pi)
    oval(skin, s * 0.374, 0.579, 0.081, 0.072, 0.054, 0.054)
  }
  oval(pants, 0, 0.58, 0, 0.245, 0.136, 0.152)
  rod(shirt, [0, 0.611, 0], [0, 0.981, 0], 0.236, 0.214, 24)
  oval(shirt, 0, 0.97, 0, 0.257, 0.081, 0.21)
  rod(milk, [0, 0.613, 0], [0, 0.649, 0], 0.239, 0.235, 24)
  rod(skin, [0, 0.985, 0], [0, 1.215, 0], 0.12)
  ring(milk, 0, 1.022, 0, 0.136, 0.027, [pi * 0.5, 0, 0])
  flower(0, 0.841, 0.222, milk, 1.23)
  // Wide face, bead eyes and a painted smile.
  oval(skin, 0, 1.401, 0, 0.364, 0.36, 0.33, null, 40)
  const face = (x, y) => 0.33 * Math.sqrt(1 - (x / 0.364) ** 2 - ((y - 1.401) / 0.36) ** 2)
  const blush = new T.Color(skin).lerp(new T.Color('#ff7188'), 0.35)
  for (const s of [-1, 1]) {
    oval(skin, s * 0.35, 1.366, 0, 0.056, 0.075, 0.05)
    oval(gold, s * 0.366, 1.316, 0.033, 0.026, 0.026, 0.026)
    const x = s * 0.134,
      y = 1.392,
      z = face(x, y),
      tilt = [0.03, s * 0.37, 0]
    oval(ink, x, y, z, 0.05, 0.069, 0.018, tilt, 22)
    oval('#6f464d', x, y - 0.024, z + 0.009, 0.039, 0.037, 0.014, tilt)
    oval('#1d1930', x, y + 0.003, z + 0.012, 0.039, 0.05, 0.013, tilt)
    oval('#ffffff', x - 0.013, y + 0.028, z + 0.026, 0.016, 0.018, 0.008, tilt)
    oval('#ffffff', x + 0.014, y - 0.026, z + 0.025, 0.007, 0.007, 0.006, tilt, 10)
    for (const [a, b] of [
      [0.171, 1.434],
      [0.179, 1.412],
    ])
      rod(
        ink,
        [s * a, b, face(a, b)],
        [s * (a + 0.028), b + 0.017, face(a + 0.028, b + 0.017)],
        0.009,
        0.004,
      )
    oval(blush, s * 0.206, 1.304, face(0.206, 1.304) - 0.003, 0.061, 0.029, 0.012, [0.29, s * 0.59, 0])
    curve(lock, 0.011, [
      [s * 0.083, 1.493, face(0.083, 1.493)],
      [s * 0.141, 1.518, face(0.141, 1.518)],
      [s * 0.19, 1.5, face(0.19, 1.5)],
    ])
  }
  oval(skin, 0, 1.337, 0.319, 0.035, 0.025, 0.025)
  curve(
    '#8c3d53',
    0.011,
    [-0.077, -0.04, 0, 0.04, 0.077].map((x) => {
      const y = 1.245 + 5 * x * x
      return [x, y, face(x, y) + 0.002]
    }),
  )
  // Sculpted hair. Three distinct silhouettes, all with a removable flower clip.
  oval(hair, 0, 1.518, -0.078, 0.401, 0.319, 0.378, null, 28)
  if (+style === 2) {
    for (let i = 0; i < 12; i++) {
      const a = (i * pi) / 6
      oval(
        i % 3 ? hair : lock,
        0.346 * Math.cos(a),
        1.396 + 0.342 * Math.sin(a),
        -0.104,
        0.165,
        0.16,
        0.194,
      )
    }
    for (let i = -3; i <= 3; i++)
      oval(
        i % 2 ? hair : accent,
        0.12 * i,
        1.696 - 0.021 * i * i,
        0.234 - 0.014 * i * i,
        0.12,
        0.129,
        0.135,
      )
    flower(0.315, 1.576, 0.254, milk, 1.12)
  } else {
    if (+style === 1) {
      oval(shirt, 0.125, 1.75, -0.276, 0.14, 0.142, 0.133)
      oval(hair, 0.22, 1.691, -0.426, 0.217, 0.227, 0.221)
      oval(hair, 0.379, 1.448, -0.388, 0.196, 0.352, 0.223, [0, 0, 0.29])
      oval(lock, 0.44, 1.213, -0.368, 0.161, 0.182, 0.199)
      for (const s of [-1, 1]) oval(hair, 0.343 * s, 1.528, 0.06, 0.062, 0.157, 0.16, [0.48, 0, 0.16 * s])
    } else {
      block(lock, 0, 1.345, -0.172, 0.794, 0.648, 0.412, 0.194)
      for (const s of [-1, 1]) {
        oval(hair, s * 0.337, 1.381, 0.085, 0.083, 0.301, 0.157, [0.17, 0, 0.157 * s])
        oval(hair, s * 0.367, 1.153, 0.032, 0.08, 0.102, 0.164)
      }
    }
    oval(hair, -0.122, 1.663, 0.224, 0.247, 0.118, 0.121, [0, 0, 0.39])
    oval(hair, 0.228, 1.617, 0.187, 0.17, 0.103, 0.111, [0, 0, -0.8])
    flower(0.282, 1.596, 0.298, milk)
  }
  return finish()
}

// Driver faces local -Z. Bike and scooter share the handlebar and bell tooling.
export function vehicle(kind, color = '#ea4672') {
  const { oval, block, rod, ring, curve, flower, finish } = workshop()
  const side = [0, pi / 2, 0],
    c = color
  const signs = [-1, 1]
  function wheel(x, z, r, w) {
    rod(rubber, [x - w / 2, r, z], [x + w / 2, r, z], r, r, 28)
    for (const s of signs) {
      const a = x + (s * w) / 2
      rod(milk, [a, r, z], [a + s * 0.014, r, z], r * 0.72, r * 0.72, 24)
      rod(c, [a + s * 0.014, r, z], [a + s * 0.028, r, z], r * 0.55, r * 0.55, 24)
      oval(trim, a + s * 0.03, r, z, 0.024, r * 0.33, r * 0.33)
    }
  }
  if (kind === 'car') {
    // Two-seater convertible. A half-height wind deflector leaves the horizon clear.
    for (const s of signs) for (const t of signs) wheel(s * 0.717, t * 0.924, 0.299, 0.227)
    block(ink, 0, 0.32, 0, 1.32, 0.19, 2.59, 0.08)
    block(c, 0, 0.43, 0, 1.516, 0.323, 2.87, 0.124)
    block(c, 0, 0.613, -0.976, 1.591, 0.404, 1.05, 0.154)
    block(c, 0, 0.622, 1.04, 1.59, 0.399, 0.921, 0.127)
    block(ink, 0, 0.751, -0.487, 1.358, 0.202, 0.234, 0.056)
    block(milk, 0, 0.386, -1.469, 1.409, 0.141, 0.132, 0.052)
    block(milk, 0, 0.386, 1.469, 1.409, 0.141, 0.132, 0.052)
    block(ink, 0, 0.536, -1.494, 0.628, 0.146, 0.039, 0.019)
    for (let i = 0; i < 2; i++) block(trim, 0, 0.508 + i * 0.047, -1.518, 0.549, 0.017, 0.021, 0.005)
    for (const s of signs) {
      block(c, s * 0.719, 0.613, 0.063, 0.151, 0.37, 1.414, 0.066)
      block(milk, s * 0.787, 0.644, 0.064, 0.023, 0.085, 1.281, 0.009)
      block(trim, s * 0.798, 0.727, 0.384, 0.029, 0.041, 0.201, 0.014)
      block(milk, s * 0.348, 0.592, 0.225, 0.549, 0.162, 0.584, 0.081)
      block(milk, s * 0.348, 0.809, 0.518, 0.562, 0.616, 0.168, 0.083, [0.13, 0, 0])
      block(aqua, s * 0.348, 1.114, 0.562, 0.322, 0.251, 0.161, 0.078)
      block(aqua, s * 0.348, 0.866, 0.428, 0.369, 0.302, 0.042, 0.019, [0.13, 0, 0])
      block(milk, s * 0.125, 0.821, -1.133, 0.118, 0.016, 0.537, 0.006)
      block(milk, s * 0.125, 0.826, 1.127, 0.118, 0.016, 0.483, 0.006)
      rod(trim, [s * 0.529, 0.622, -1.442], [s * 0.529, 0.622, -1.49], 0.144, 0.144, 20)
      oval('#fff1aa', s * 0.529, 0.622, -1.504, 0.109, 0.111, 0.032)
      block(red, s * 0.536, 0.65, 1.487, 0.294, 0.141, 0.039, 0.019)
      rod(trim, [s * 0.704, 0.77, -0.544], [s * 0.704, 0.942, -0.443], 0.034)
      rod(ink, [s * 0.753, 0.776, -0.365], [s * 0.891, 0.862, -0.387], 0.026)
      block(c, s * 0.943, 0.886, -0.385, 0.216, 0.139, 0.118, 0.055)
      block('#b0e2f5', s * 0.943, 0.886, -0.322, 0.158, 0.092, 0.012, 0.005)
      // Studs on the hood and trunk.
      for (const z of [-1.12, -0.866, 0.931, 1.193])
        rod(c, [s * 0.553, 0.803, z], [s * 0.553, 0.866, z], 0.086, 0.086, 16)
    }
    block('#88d8ec', 0, 0.871, -0.48, 1.382, 0.148, 0.038, 0.018, [0.51, 0, 0])
    rod(ink, [-0.36, 0.71, -0.647], [-0.36, 0.794, -0.296], 0.056)
    ring(ink, -0.36, 0.794, -0.296, 0.171, 0.025, [-0.42, 0, 0])
    rod(trim, [-0.534, 0.794, -0.296], [-0.186, 0.794, -0.296], 0.018)
    oval(c, -0.36, 0.794, -0.289, 0.063, 0.063, 0.034)
    for (let i = 0; i < 2; i++) {
      const x = -0.207 + 0.157 * i
      rod(milk, [x, 0.821, -0.385], [x, 0.821, -0.351], 0.069)
      rod(ink, [x, 0.821, -0.35], [x, 0.821, -0.344], 0.055)
      rod(red, [x, 0.821, -0.34], [x + 0.033, 0.851, -0.34], 0.007)
    }
    block(milk, 0, 0.55, 1.498, 0.391, 0.142, 0.037, 0.018)
    flower(0, 0.558, 1.522, c, 0.75)
    return finish()
  }
  const bike = kind === 'bike'
  const z = bike ? -0.479 : -0.458
  const h = bike ? 1.128 : 1.074
  if (bike) {
    for (const dir of signs) {
      const a = dir * 0.548
      ring(rubber, 0, 0.337, a, 0.299, 0.038, side)
      ring(milk, 0, 0.337, a, 0.265, 0.014, side)
      rod(trim, [-0.079, 0.337, a], [0.079, 0.337, a], 0.039)
      for (let i = 0; i < 6; i++) {
        const dy = Math.sin((i * pi) / 6) * 0.265,
          dz = Math.cos((i * pi) / 6) * 0.265
        rod(trim, [0, 0.337 - dy, a - dz], [0, 0.337 + dy, a + dz], 0.006, 0.006, 6)
      }
    }
    rod(c, [0, 0.317, 0.011], [0, 0.877, 0.211], 0.037)
    rod(trim, [0, 0.75, 0.178], [0, 0.937, 0.226], 0.025)
    oval('#88503c', 0, 0.942, 0.245, 0.134, 0.061, 0.17)
    oval('#88503c', 0, 0.937, 0.118, 0.071, 0.044, 0.14)
    oval(milk, 0, 0.924, 0.245, 0.134, 0.043, 0.168)
    rod(c, [0, 0.31, 0.011], [0, 0.741, -0.446], 0.043)
    curve(c, 0.024, [
      [0, 0.573, 0.105],
      [0, 0.556, -0.12],
      [0, 0.864, -0.436],
    ])
    for (const s of signs) {
      rod(c, [s * 0.061, 0.337, -0.548], [s * 0.042, 0.756, -0.459], 0.024)
      rod(c, [s * 0.061, 0.337, 0.548], [s * 0.042, 0.731, 0.157], 0.022)
      rod(c, [s * 0.061, 0.337, 0.548], [s * 0.042, 0.313, 0.01], 0.022)
      rod(trim, [s * 0.119, 0.311, 0.01], [s * 0.119, 0.311 + s * 0.128, 0.01], 0.016)
      block(ink, s * 0.163, 0.311 + s * 0.128, 0.01, 0.111, 0.033, 0.072, 0.014)
    }
    rod(trim, [-0.128, 0.311, 0.01], [0.128, 0.311, 0.01], 0.032)
    ring(milk, 0, 0.311, 0.01, 0.101, 0.015, side)
    rod(c, [0, 0.695, -0.474], [0, 0.947, -0.421], 0.047)
    rod(trim, [0, 0.94, -0.422], [0, h, z], 0.026)
    // Woven front basket with a handful of freshly cut flowers.
    block('#db9858', 0, 0.849, -0.699, 0.42, 0.242, 0.333, 0.04)
    for (let i = 0; i < 4; i++) block('#f9c678', 0, 0.766 + 0.065 * i, -0.699, 0.437, 0.027, 0.349, 0.013)
    for (let i = -2; i <= 2; i++) {
      const x = 0.079 * i,
        y = 1.055 + 0.064 * Math.cos(i * 2)
      rod('#419952', [x, 0.936, -0.699], [x, y, -0.699], 0.011)
      oval('#59b955', x + 0.028, y - 0.058, -0.721, 0.024, 0.061, 0.039, [0, 0, -0.8], 10)
      flower(x, y, -0.699, [milk, red, '#b760ee', milk, red][i + 2], 0.748)
    }
  } else {
    for (const s of signs) wheel(0, s * 0.608, 0.215, 0.131)
    block(ink, 0, 0.221, 0.021, 0.389, 0.072, 0.974, 0.033)
    block(c, 0, 0.269, 0.012, 0.419, 0.068, 0.867, 0.033)
    block(c, 0, 0.539, -0.427, 0.463, 0.695, 0.17, 0.078, [-0.144, 0, 0])
    block(milk, 0, 0.574, -0.526, 0.132, 0.55, 0.031, 0.013, [-0.144, 0, 0])
    oval(c, 0, 0.428, -0.637, 0.137, 0.095, 0.254)
    rod(trim, [0, 0.214, -0.608], [0, 0.856, -0.44], 0.076)
    rod(c, [0, 0.802, -0.445], [0, h, z], 0.109, 0.091)
    rod(c, [0, h, z + 0.095], [0, h, z - 0.14], 0.126, 0.133, 24)
    rod(milk, [0, h, z - 0.141], [0, h, z - 0.162], 0.112, 0.105, 24)
    oval('#fff2ad', 0, h, z - 0.167, 0.095, 0.095, 0.024)
    rod(ink, [0, h, z + 0.095], [0, h, z + 0.106], 0.084, 0.084, 24)
    rod(milk, [0, h, z + 0.107], [0, h, z + 0.111], 0.068, 0.068, 24)
    rod(red, [0, h, z + 0.117], [0.033, h + 0.031, z + 0.117], 0.007)
    block(c, 0, 0.516, 0.411, 0.519, 0.552, 0.652, 0.191)
    oval(c, 0, 0.507, 0.439, 0.311, 0.231, 0.391)
    block(milk, 0, 0.783, 0.356, 0.462, 0.153, 0.659, 0.076)
    block('#6b4256', 0, 0.817, 0.356, 0.479, 0.16, 0.677, 0.079)
    block(red, 0, 0.621, 0.795, 0.177, 0.067, 0.063, 0.028)
    for (const s of signs) {
      rod(trim, [s * 0.226, h, z], [s * 0.345, h + 0.176, z - 0.06], 0.014)
      oval(c, s * 0.345, h + 0.19, z - 0.064, 0.077, 0.074, 0.042)
      oval('#b3eaf1', s * 0.345, h + 0.19, z - 0.045, 0.062, 0.059, 0.034)
    }
  }
  for (const s of signs) {
    rod(trim, [0, h, z], [s * 0.307, h + 0.015, z + 0.078], 0.023)
    rod(rubber, [s * 0.232, h + 0.011, z + 0.059], [s * 0.379, h + 0.019, z + 0.097], 0.034)
    rod(c, [s * 0.218, h + 0.011, z + 0.055], [s * 0.242, h + 0.012, z + 0.061], 0.041)
    rod(ink, [s * 0.213, h, z + 0.054], [s * 0.33, h - 0.046, z + 0.009], 0.011)
  }
  if (bike) oval(gold, -0.167, h + 0.035, z + 0.041, 0.055, 0.046, 0.054)
  return finish()
}
