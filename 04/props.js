import * as T from 'three'

// Dimensions in metres. The front of a bench or mailbox faces local +Z.
const colors = new Map(),
  cube = new T.BoxGeometry(),
  up = new T.Vector3(0, 1, 0)
const pearl = 0xfff5dc,
  navy = 0x25445d,
  ink = 0x192d48,
  gold = 0xffb629
const coral = 0xff5d70,
  mint = 0x42dbc5,
  teal = 0x108894,
  plum = 0x883e82
const turquoise = 0x17becd,
  aqua = 0x63e6f4,
  ice = 0xcdf9fc
const shades = (n, arr) => arr[((n % arr.length) + arr.length) % arr.length]
const tau = 2 * Math.PI
const vec = (x, y, z) => new T.Vector3(x, y, z)

function kit(group) {
  function add(shape, color, x, y, z) {
    if (!colors.has(color)) colors.set(color, new T.MeshStandardMaterial({ color, roughness: 0.39 }))
    const mesh = new T.Mesh(shape, colors.get(color))
    mesh.position.set(x, y, z)
    group.add(mesh)
    return mesh
  }
  function box(color, x, y, z, w, h, d) {
    const mesh = add(cube, color, x, y, z)
    mesh.scale.set(w, h, d)
    return mesh
  }
  function drum(color, x, y, z, r, h, sides = 10, top = r) {
    return add(new T.CylinderGeometry(top, r, h, sides), color, x, y, z)
  }
  function rod(color, from, to, r, sides = 8, end = r) {
    const a = vec(...from),
      b = vec(...to),
      mid = a.clone().lerp(b, 0.5)
    const mesh = drum(color, mid.x, mid.y, mid.z, r, a.distanceTo(b), sides, end)
    mesh.quaternion.setFromUnitVectors(up, b.sub(a).normalize())
    return mesh
  }
  function stud(color, x, y, z, r = 0.098) {
    return drum(color, x, y + 0.29 * r, z, r, 0.58 * r, 8)
  }
  function gem(color, x, y, z, r, h = r, d = r) {
    const mesh = add(new T.DodecahedronGeometry(1), color, x, y, z)
    mesh.scale.set(r, h, d)
    return mesh
  }
  function floret(x, y, z, color, size, angle) {
    const shape = new T.Shape()
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 + Math.PI / 2,
        r = i % 2 ? size * 0.61 : size
      shape[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a))
    }
    shape.closePath()
    const flower = add(
      new T.ExtrudeGeometry(shape, { depth: size * 0.3, bevelEnabled: false }),
      color,
      x,
      y,
      z,
    )
    flower.rotation.x = angle
    const center = drum(
      gold,
      x,
      y - size * 0.35 * Math.sin(angle),
      z + size * 0.35 * Math.cos(angle),
      size * 0.34,
      size * 0.27,
      6,
    )
    center.rotation.x = Math.PI / 2 + angle
  }
  return { add, box, drum, rod, stud, gem, floret }
}

function tree({ drum, rod, stud, gem, floret }, variant) {
  const blossom = variant === 2,
    bark = 0x91512f,
    lightBark = 0xaf683e
  const leaves = blossom
    ? [0xd8538e, 0xf489b1, 0xffa4c4, 0xffbdd3]
    : variant % 2
      ? [0x087d65, 0x10a572, 0x47c379, 0x77d771]
      : [0x3e913d, 0x62b942, 0x90d441, 0xb1e657]
  const height = blossom ? 3.2 : variant % 2 ? 3.7 : 3.15
  drum(bark, 0, 0.19, 0, 0.47, 0.38, 8, 0.32)
  drum(lightBark, 0, 0.44, 0, 0.32, 0.12, 8)
  drum(bark, 0, (height + 0.5) / 2, 0, 0.28, height - 0.5, 8, 0.19)
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5 + variant * 0.44,
      x = Math.sin(a),
      z = Math.cos(a)
    const y = height - (i % 2 ? 0.4 : 0.15)
    rod(lightBark, [0, y - 0.96, 0], [1.12 * x, y + 0.14, 1.12 * z], 0.155, 7, 0.116)
    drum(leaves[0], x, y + 0.12, z, 0.6, 0.36, 8, 0.89)
    gem(shades(i, leaves.slice(1, 3)), x, y + 0.6, z, 1.07, 0.88, 1.04)
    drum(leaves[2], x * 1.32, y + 1.09, z * 1.32, 0.56, 0.22, 8, 0.454)
    stud(leaves[2], x * 1.51, y + 1.2, z * 1.51, 0.134)
    if (blossom) {
      floret(x * 1.49, y + 1.25, z * 1.49, pearl, 0.25, -1.32)
      floret(x, y + 0.64, z + 0.93, pearl, 0.2, -0.45)
    }
  }
  gem(leaves[2], 0, height + 1.13, 0, 1.26, 1.12, 1.26)
  drum(leaves[3], 0, height + 1.94, 0, 0.86, 0.36, 10, 0.63)
  for (const x of [-0.24, 0.24]) for (const z of [-0.24, 0.24]) stud(leaves[3], x, height + 2.12, z, 0.16)
}

function lamp({ box, drum, gem }) {
  drum(navy, 0, 0.08, 0, 0.305, 0.16, 8)
  drum(ink, 0, 0.39, 0, 0.215, 0.48, 8, 0.159)
  drum(gold, 0, 0.656, 0, 0.171, 0.058)
  drum(navy, 0, 1.88, 0, 0.106, 2.41, 10, 0.077)
  drum(gold, 0, 3.03, 0, 0.148, 0.085)
  drum(ink, 0, 3.145, 0, 0.135, 0.165, 8, 0.338)
  box(0xffe6a1, 0, 3.52, 0, 0.43, 0.6, 0.43)
  for (const x of [-0.222, 0.222])
    for (const z of [-0.222, 0.222]) box(navy, x, 3.52, z, 0.044, 0.622, 0.044)
  box(navy, 0, 3.835, 0, 0.68, 0.087, 0.68)
  drum(ink, 0, 3.998, 0, 0.47, 0.24, 4, 0.104).rotation.y = Math.PI / 4
  gem(gold, 0, 4.197, 0, 0.102)
}

function bench({ box, stud }, variant) {
  const seat = shades(variant, [0xe78640, mint, coral])
  for (const x of [-0.87, 0.87]) {
    for (const z of [-0.237, 0.237]) box(navy, x, 0.243, z, 0.128, 0.486, 0.118)
    box(navy, x, 0.747, -0.318, 0.118, 0.938, 0.092)
    box(navy, x, 0.667, 0.205, 0.1, 0.331, 0.107)
    box(navy, x, 0.81, -0.018, 0.157, 0.092, 0.742)
    box(navy, x, 0.414, 0, 0.158, 0.118, 0.714)
    stud(gold, x, 0.856, 0.215, 0.061)
  }
  for (const z of [-0.24, 0, 0.24]) box(seat, 0, 0.51, z, 2.24, 0.1, 0.217)
  for (const y of [0.84, 1.1]) box(seat, 0, y, -0.219, 2.24, 0.218, 0.103)
}

function flowers({ box, stud, rod, gem, floret }, variant) {
  const pot = shades(variant, [0xdd7554, teal, plum]),
    green = 0x22844c
  box(pot, 0, 0.216, 0, 1.7, 0.432, 0.573)
  box(pearl, 0, 0.447, 0, 1.814, 0.12, 0.656)
  box(0x714026, 0, 0.513, 0, 1.595, 0.05, 0.505)
  for (const x of [-0.824, 0.824]) for (const z of [-0.18, 0.18]) stud(pearl, x, 0.508, z, 0.063)
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.277,
      y = 0.904 + Math.sin(i * 4 + variant) * 0.104
    rod(green, [x, 0.52, 0], [x, y, -0.102], 0.028, 5)
    gem(0x61b834, x, 0.66, 0.005, 0.205, 0.17, 0.31)
    floret(x, y, -0.103, shades(i + variant, [coral, pearl, 0xff921b, 0xf63887]), 0.193, -1.03)
    floret(x, 0.738, 0.225, shades(i + variant, [0xffd849, 0xf63379, pearl]), 0.162, -0.6)
  }
}

function fountain({ add, drum, stud, gem }) {
  const stone = 0xacc7d7,
    blue = 0x307baf
  // Individual masonry coping stones around the circular rims.
  function rim(radius, depth, y, h, count) {
    const a = Math.PI / count - 0.005
    const block = new T.Shape()
    for (const [i, r, sign] of [
      [0, radius, 1],
      [1, radius, -1],
      [2, radius - depth, -1],
      [3, radius - depth, 1],
    ]) {
      block[i ? 'lineTo' : 'moveTo'](r * Math.sin(a) * sign, r * Math.cos(a))
    }
    block.closePath()
    const shape = new T.ExtrudeGeometry(block, { depth: h, bevelEnabled: false })
    shape.rotateX(-Math.PI / 2)
    for (let i = 0; i < count; i++) {
      let theta = (i * tau) / count
      add(shape, i % 2 ? pearl : 0xf6e6c8, 0, y, 0).rotation.y = theta
      const x = (radius - depth / 2) * Math.sin(theta),
        z = -(radius - depth / 2) * Math.cos(theta)
      stud(i % 2 ? pearl : gold, x, y + h, z, depth * 0.275)
    }
  }
  function jets(n, from, base, crest, to, floor, r) {
    for (let i = 0; i < n; i++) {
      const a = (tau * (i + 0.5)) / n
      const point = (radius, height) => vec(radius * Math.sin(a), height, radius * Math.cos(a))
      const path = new T.QuadraticBezierCurve3(
        point(from, base),
        point(from * 0.45 + to * 0.55, crest),
        point(to, floor),
      )
      add(new T.TubeGeometry(path, 9, r, 6, false), i % 2 ? ice : aqua, 0, 0, 0)
      for (let j = -1; j <= 1; j++) {
        const p = point(to + j * r * 2.21, floor + Math.abs(j) * 0.175)
        gem(j ? ice : aqua, p.x, p.y, p.z, r * (j ? 0.92 : 3), r * 1.55, r * (j ? 0.92 : 3))
      }
    }
  }
  drum(stone, 0, 0.095, 0, 3, 0.19, 32)
  drum(blue, 0, 0.286, 0, 2.91, 0.21, 32)
  drum(gold, 0, 0.389, 0, 2.932, 0.06, 32)
  drum(turquoise, 0, 0.467, 0, 2.785, 0.117, 32)
  rim(3, 0.425, 0.418, 0.173, 28)
  drum(stone, 0, 0.692, 0, 0.93, 0.38, 16, 0.699)
  drum(pearl, 0, 0.958, 0, 0.771, 0.162, 16)
  drum(blue, 0, 1.338, 0, 0.543, 0.601, 12, 0.395)
  drum(gold, 0, 1.596, 0, 0.548, 0.102, 16)
  drum(stone, 0, 1.844, 0, 0.566, 0.393, 20, 1.338)
  drum(aqua, 0, 2.103, 0, 1.257, 0.153, 20)
  rim(1.405, 0.286, 2.037, 0.172, 16)
  drum(pearl, 0, 2.457, 0, 0.422, 0.569, 12, 0.297)
  drum(gold, 0, 2.755, 0, 0.378, 0.11, 12)
  drum(blue, 0, 2.942, 0, 0.347, 0.28, 16, 0.765)
  drum(pearl, 0, 3.121, 0, 0.78, 0.114, 16)
  drum(turquoise, 0, 3.19, 0, 0.68, 0.069, 16)
  jets(8, 1, 2.168, 2.964, 2.076, 0.541, 0.083)
  jets(6, 0.49, 3.17, 3.71, 0.941, 2.192, 0.06)
  gem(aqua, 0, 3.512, 0, 0.337, 0.512, 0.337)
  const star = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.287 : 0.52
    star[i ? 'lineTo' : 'moveTo'](r * Math.sin(a), r * Math.cos(a))
  }
  star.closePath()
  add(
    new T.ExtrudeGeometry(star, { depth: 0.212, bevelThickness: 0.06, bevelSize: 0.045, bevelSegments: 1 }),
    gold,
    0,
    4.04,
    -0.106,
  )
  gem(0xffdd52, 0, 4.04, 0.173, 0.183, 0.183, 0.091)
}

function slide({ box, rod, stud }) {
  for (const x of [-0.48, 0.48]) {
    for (const z of [-1.34, -0.44]) rod(teal, [x, 0, z], [x, 2.576, z], 0.087)
    rod(mint, [x, 2.57, -1.34], [x, 2.57, -0.44], 0.096)
    rod(teal, [x, 0, -2.104], [x, 1.897, -1.357], 0.078)
  }
  box(gold, 0, 1.866, -0.89, 1.155, 0.17, 1.048)
  for (let i = 1; i < 6; i++) box(pearl, 0, i * 0.314, -2.104 + i * 0.124, 0.96, 0.09, 0.173)
  const strip = [
    [-0.452, 1.894],
    [-0.086, 1.81],
    [1.68, 0.38],
    [2.035, 0.292],
    [2.4, 0.292],
  ]
  strip.slice(1).forEach(([z, y], i) => {
    const [z0, y0] = strip[i],
      angle = Math.atan2(y0 - y, z - z0),
      d = Math.hypot(y0 - y, z - z0)
    box(coral, 0, (y0 + y) / 2, (z0 + z) / 2, 1, 0.125, d + 0.045).rotation.x = angle
    for (const x of [-0.48, 0.48])
      box(gold, x, (y0 + y) / 2 + 0.119, (z0 + z) / 2, 0.14, 0.317, d + 0.114).rotation.x = angle
  })
  for (const x of [-0.48, 0.48]) stud(gold, x, 0.57, 2.241, 0.057)
}

function swing({ box, rod, drum }) {
  for (const x of [-1.85, 1.85]) {
    for (const z of [-1.261, 1.261]) {
      rod(teal, [x, 0, z], [x, 3.282, 0], 0.121)
      drum(navy, x, 0.084, z, 0.228, 0.168)
    }
    rod(gold, [x, 1.224, -0.805], [x, 1.224, 0.805], 0.075)
    rod(coral, [x - 0.233, 3.231, 0], [x + 0.233, 3.231, 0], 0.219)
  }
  rod(gold, [-2.172, 3.231, 0], [2.172, 3.231, 0], 0.144)
  for (const x of [-0.82, 0.82]) {
    box(x < 0 ? coral : mint, x, 0.586, 0, 0.995, 0.143, 0.509)
    for (const dx of [-0.4, 0.4]) {
      rod(navy, [x + dx, 3.231, 0], [x + dx, 0.59, 0], 0.033)
      drum(gold, x + dx, 0.701, 0, 0.073, 0.082)
    }
  }
}

function duck({ box, gem }) {
  gem(0xffcd28, 0, 0.124, 0, 0.33, 0.237, 0.418)
  gem(gold, 0, 0.376, 0.198, 0.224)
  box(0xff6a24, 0, 0.343, 0.432, 0.197, 0.062, 0.159)
  for (const x of [-1, 1]) {
    gem(ink, x * 0.122, 0.403, 0.352, 0.031)
    gem(0xffe361, x * 0.241, 0.173, -0.035, 0.123, 0.14, 0.236)
  }
  box(gold, 0, 0.218, -0.365, 0.176, 0.099, 0.201).rotation.x = 0.55
}

function fence({ box, stud }) {
  for (const y of [0.313, 0.835]) box(pearl, 0, y, -0.047, 3, 0.146, 0.094)
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.336
    box(pearl, x, 0.547, 0.062, 0.209, 1.094, 0.119)
    stud(pearl, x, 1.094, 0.062, 0.059)
  }
}

function mailbox({ box, drum }) {
  drum(navy, 0, 0.085, 0, 0.252, 0.17)
  box(navy, 0, 0.58, 0, 0.151, 1.05, 0.151)
  box(coral, 0, 1.212, 0, 0.564, 0.416, 0.765)
  drum(coral, 0, 1.409, 0, 0.282, 0.765, 16).rotation.x = Math.PI / 2
  box(ink, 0, 1.393, 0.384, 0.394, 0.075, 0.016)
  box(pearl, 0, 1.22, 0.384, 0.247, 0.114, 0.016)
  box(gold, 0.304, 1.555, 0, 0.058, 0.497, 0.074)
  box(gold, 0.304, 1.74, 0.093, 0.058, 0.142, 0.198)
}

const library = { tree, lamp, bench, flowers, fountain, slide, swing, duck, fence, mailbox }
export function prop(kind, variant = 0) {
  const group = new T.Group()
  group.name = kind
  library[kind](kit(group), variant)
  return group
}
