// Independent toy building kits. Add direct children in order to build a plot.
// +Z is the front. Each footprint is at most 8 × 6 metres, including trim.
import * as T from 'three'
import { piece, course } from './ldraw.js'

const white = 0xfffcf0,
  vanilla = 0xffecb2,
  amber = 0xffb831,
  red = 0xf44257
const mint = 0x71e1cf,
  pool = 0x31cde2,
  pink = 0xff759b,
  violet = 0x9256cd
const leaf = 0x439948,
  grass = 0x8bc943,
  pine = 0x147457,
  plum = 0x513a60
const bark = 0x7d4639,
  wood = 0xba6a40,
  honey = 0xeca35b,
  ink = 0x24213d
const pi = Math.PI,
  sides = [-1, 1]

function parts() {
  const root = new T.Group(),
    materials = new Map()
  const cube = new T.BoxGeometry(),
    globe = new T.SphereGeometry(1, 8, 5)
  const cylinder = new T.CylinderGeometry(1, 1, 1, 10)
  let current = root
  function layer(name) {
    current = new T.Group()
    current.name = name
    root.add(current)
  }
  function put(shape, color, x, y, z, w, h, d, tilt = 0, roll = 0) {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.36 }))
    const part = new T.Mesh(shape, materials.get(color))
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    part.rotation.set(tilt, 0, roll)
    current.add(part)
    return part
  }
  const box = (...args) => put(cube, ...args)
  const ball = (...args) => put(globe, ...args)
  const disk = (c, x, y, z, r, h, tilt = 0) => put(cylinder, c, x, y, z, r, h, r, tilt)
  function studs(c, x, y, z, n, pitch = 0.5, r = 0.125) {
    for (let i = 0; i < n; i++) disk(c, x + pitch * (i - (n - 1) / 2), y + 0.038, z, r, 0.076)
  }
  const brick = (...args) => piece(current, ...args)
  const row = (...args) => course(current, ...args)
  return { root, layer, put, box, ball, disk, studs, brick, row }
}

export function kit(kind, color = '#ff699a') {
  const { root, layer, put, box, ball, disk, studs, brick, row } = parts()
  const light = new T.Color(color).lerp(new T.Color(white), 0.44)
  const dark = new T.Color(color).multiplyScalar(0.48)
  const green = kind === 'garden' || kind === 'treehouse'
  root.name = kind
  layer('Footings')
  // 16 × 12 stud foundation in interlocking two-wide plates.
  for (let z = -5; z <= 5; z += 2)
    for (const x of sides) brick(3034, green ? grass : light, x * 1.92, 0.17, z * 0.48, 0.024)

  function flower(x, y, z, c) {
    box(pine, x, y - 0.23, z, 0.06, 0.47, 0.06)
    brick(3742, c, x, y, z, 0.015).rotation.x = pi / 2
    disk(amber, x, y, z + 0.064, 0.083, 0.105, pi / 2)
  }
  function fence(x, y, z, w) {
    for (const offset of [-0.42, 0, 0.42]) box(wood, x + w * offset, y + 0.42, z, 0.148, 0.84, 0.16)
    box(honey, x, y + 0.31, z, w, 0.16, 0.12)
    box(honey, x, y + 0.82, z, w, 0.16, 0.23)
    studs(honey, x, y + 0.9, z, Math.round(w / 0.5), 0.5, 0.087)
  }
  if (kind === 'beacon') {
    layer('Tide pools')
    for (let i = 0; i < 16; i++) {
      const a = (2 * pi * i) / 16
      disk(i % 2 ? pool : mint, 2.95 * Math.cos(a), 0.28, 2.15 * Math.sin(a), 0.49, 0.22)
    }
    layer('Striped tower')
    for (let i = 0; i < 8; i++) {
      const radius = 1.48 - 0.076 * i,
        y = 0.55 + 0.56 * i
      disk(Math.floor(i / 2) % 2 ? color : white, 0, y, 0, radius, 0.56)
      if (i === 2 || i === 5) disk(ink, 0, y, radius, 0.21, 0.08, pi / 2)
    }
    layer('Lantern and gallery')
    disk(plum, 0, 4.87, 0, 1.51, 0.25)
    for (let i = 0; i < 12; i++) {
      const a = (i * pi) / 6,
        x = 1.32 * Math.cos(a),
        z = 1.32 * Math.sin(a)
      disk(white, x, 5.27, z, 0.06, 0.65)
      box(white, x, 5.6, z, 0.74, 0.1, 0.1).rotation.y = pi / 2 - a
    }
    disk(amber, 0, 5.56, 0, 0.68, 1.2)
    for (const s of sides) for (const j of sides) disk(ink, s * 0.53, 5.54, j * 0.53, 0.08, 1.15)
    for (let i = 0; i < 4; i++) disk(color, 0, 6.21 + i * 0.18, 0, 1.19 - 0.26 * i, 0.2)
    ball(amber, 0, 6.99, 0, 0.17, 0.22, 0.17)
  } else if (kind === 'lodge' || kind === 'rescue') {
    const clinic = kind === 'rescue'
    layer('Cabin')
    for (let i = 0; i < 5; i++) {
      const y = 0.74 + 0.576 * i
      row(clinic ? light : i % 2 ? wood : honey, 0, y, -1.89, 12, 0.48, i % 2, false, true)
      for (const s of sides) {
        row(clinic ? white : bark, 2.64 * s, y, 0.03, 7, 0.48, i % 2, true, true)
        if (i === 0 || i === 4) row(color, 1.68 * s, y, 1.95, 5, 0.48, false, false, true)
        else for (const j of [0.72, 2.64]) brick(3005, color, s * j, y, 1.95, 0.024)
      }
    }
    layer('Window boxes')
    for (const s of sides) {
      box(white, s * 1.68, 1.89, 1.95, 0.09, 1.72, 0.13)
      box(white, s * 1.68, 1.89, 1.95, 1.44, 0.09, 0.13)
      box(dark, s * 1.68, 0.78, 2.44, 1.68, 0.38, 0.45)
      for (let i = -1; i <= 1; i++) flower(s * 1.68 + i * 0.46, 1.3, 2.44, i ? pink : amber)
    }
    layer('Roof')
    for (const s of sides)
      for (let i = 0; i < 6; i++)
        row(clinic ? color : pine, 0, 3.54 + i * 0.32, s * (2.64 - i * 0.48), 14, 0.48, i % 2, false, true)
    if (clinic) {
      disk(white, 0, 4.13, 2.72, 0.79, 0.18, pi / 2)
      for (const s of sides) box(red, 0, 4.13, 2.83, s > 0 ? 0.36 : 1.04, s > 0 ? 1.04 : 0.36, 0.1)
      layer('Cat')
      ball(honey, 0, 0.55, 2.22, 0.36, 0.38, 0.36)
      ball(honey, 0, 1, 2.35, 0.41, 0.35, 0.32)
      for (const s of sides) {
        box(honey, s * 0.26, 1.28, 2.35, 0.18, 0.26, 0.15, 0, s * 0.32)
        ball(ink, s * 0.14, 1.04, 2.65, 0.045, 0.06, 0.04)
      }
      ball(pink, 0, 0.96, 2.68, 0.06, 0.04, 0.04)
    } else {
      box(bark, 1.98, 4.91, -0.8, 0.82, 1.88, 0.8)
      box(ink, 1.98, 5.83, -0.8, 1, 0.21, 1)
      disk(amber, 0, 3.12, 2.14, 0.28, 0.28)
    }
  } else if (kind === 'ice') {
    layer('Kiosk walls')
    for (let i = 0; i < 5; i++) row(color, 0, 0.73 + 0.56 * i, -1.85, 12, 0.467, i % 2, false, true)
    for (const s of sides) {
      box(light, 2.68 * s, 1.66, -0.16, 0.24, 2.98, 3.35)
      for (let j = 0; j < 4; j++) box(white, 2.68 * s, 0.46 + j * 0.78, -0.16, 0.255, 0.135, 3.36)
      box(color, 2.55 * s, 1.67, 1.46, 0.46, 3, 0.41)
      box(amber, 2.55 * s, 2.97, 1.46, 0.51, 0.19, 0.5)
    }
    layer('Counter')
    box(color, 0, 0.71, 1.52, 5.3, 1.07, 0.64)
    for (let i = -5; i <= 5; i++) box(i % 2 ? light : white, i * 0.46, 0.74, 1.856, 0.434, 0.85, 0.063)
    box(dark, 0, 0.26, 1.86, 5.5, 0.16, 0.14)
    box(white, 0, 1.274, 1.49, 5.86, 0.19, 1.19)
    box(amber, 0, 1.259, 2.09, 5.76, 0.075, 0.04)
    layer('Ice cream flavours')
    const flavors = [pink, vanilla, mint, wood, violet]
    for (let i = -2; i <= 2; i++) {
      box(plum, 0.68 * i, 1.462, 1.5, 0.65, 0.19, 0.72)
      ball(flavors[i + 2], 0.68 * i, 1.56, 1.51, 0.293, 0.218, 0.314)
    }
    for (const x of [-2.08, 2.08]) {
      disk(honey, x, 1.628, 1.53, 0.168, 0.52)
      for (let j = 0; j < 4; j++) disk(vanilla, x, 1.53 + j * 0.118, 1.53, 0.187, 0.063)
    }
    for (const y of [1.71, 2.39]) {
      box(white, 0, y, -1.48, 4.59, 0.094, 0.5)
      for (let i = -3; i <= 3; i++) {
        const c = flavors[(i + (y > 2 ? 4 : 3)) % 5]
        disk(c, i * 0.57, y + 0.224, -1.454, 0.156, 0.361)
        disk(white, i * 0.57, y + 0.408, -1.454, 0.178, 0.081)
      }
    }
    layer('Striped awning')
    box(dark, 0, 3.248, -0.13, 5.92, 0.226, 3.98)
    box(white, 0, 3.444, -0.13, 6.21, 0.17, 4.19)
    for (let i = -5; i <= 5; i++) {
      const c = i % 2 ? color : white
      box(c, i * 0.556, 3.217, 1.87, 0.55, 0.185, 1.406, 0.46)
      box(c, i * 0.556, 2.873, 2.477, 0.55, 0.206, 0.139)
      disk(c, i * 0.556, 2.8, 2.477, 0.272, 0.139, pi / 2)
    }
    layer('Rooftop sign')
    box(color, 0, 3.666, -0.173, 6.058, 0.27, 3.94)
    studs(color, 0, 3.801, 1.52, 11)
    put(new T.CylinderGeometry(0.755, 0.116, 1.43, 12), honey, 0, 4.515, 0.297, 1, 1, 1)
    for (let i = 0; i < 5; i++) disk(vanilla, 0, 4.206 + i * 0.215, 0.297, 0.337 + i * 0.097, 0.081)
    layer('Scoops and cherry')
    for (const s of sides) ball(s > 0 ? mint : vanilla, 0.478 * s, 5.275, 0.297, 0.685, 0.628, 0.739)
    ball(pink, 0, 5.886, 0.297, 0.787, 0.741, 0.795)
    for (let i = -2; i <= 2; i++)
      box(
        flavors[i + 2],
        0.25 * i,
        6.04 - 0.077 * (i % 2),
        1.063 - i * i * 0.046,
        0.055,
        0.191,
        0.047,
        0,
        i + 0.36,
      )
    ball(red, 0.179, 6.59, 0.321, 0.24, 0.244, 0.24)
    box(pine, 0.276, 6.842, 0.321, 0.068, 0.299, 0.069, 0, -0.52)
    layer('Flower boxes')
    for (const s of sides) {
      box(white, s * 3.18, 0.442, 1.432, 0.948, 0.543, 1.157)
      box(leaf, s * 3.18, 0.752, 1.432, 0.991, 0.126, 1.185)
      for (let j = -1; j <= 1; j++)
        flower(s * 3.18 + 0.296 * j, 1.239 - 0.086 * Math.abs(j), 1.628, j ? pink : vanilla)
    }
  } else if (kind === 'treehouse') {
    layer('Trunks')
    for (const s of sides) {
      const x = s * 1.78
      disk(bark, x, 1.372, -0.48, 0.526, 2.404)
      disk(wood, x, 0.331, -0.48, 0.69, 0.32)
      for (const d of sides) box(wood, x + 0.41 * d, 1.86, -0.42, 0.451, 1.656, 0.532, 0, -d * 0.61)
    }
    layer('Deck and ladder')
    box(bark, 0, 2.531, -0.04, 6.12, 0.279, 3.911)
    for (let j = -3; j <= 3; j++) box(honey, 0, 2.76, -0.04 + j * 0.562, 6.27, 0.18, 0.545)
    for (const x of [-1.76, -0.78]) box(wood, x, 1.561, 2.31, 0.148, 2.865, 0.166, -0.25)
    for (let i = 0; i < 7; i++) box(honey, -1.27, 0.421 + i * 0.376, 2.609 - 0.096 * i, 1.165, 0.134, 0.159)
    fence(1.251, 2.85, 1.8, 3.448)
    fence(-2.51, 2.85, 1.8, 1.07)
    layer('Boards')
    for (let i = 0; i < 6; i++) {
      const y = 3.04 + 0.383 * i
      box(wood, 0.12, y, -1.568, 3.972, 0.369, 0.217)
      for (const x of [-1.736, 1.976]) box(honey, x, y, -0.294, 0.213, 0.369, 2.56)
      row(color, 1.049, y + 0.191, 0.998, 6, 0.32, i % 2, false, true)
      box(color, -1.679, y, 0.998, 0.394, 0.369, 0.192)
    }
    layer('Front door and window')
    box(dark, -0.736, 3.87, 0.975, 1.449, 2.04, 0.151)
    box(white, -0.736, 4.995, 1.106, 1.762, 0.181, 0.121)
    for (const x of [-1.485, 0.012]) box(white, x, 3.906, 1.106, 0.151, 2.105, 0.121)
    disk(amber, -0.301, 3.715, 1.131, 0.09, 0.13, pi / 2)
    box(white, 1.082, 4.082, 1.12, 1.338, 1.346, 0.121)
    for (const s of sides)
      for (const d of sides) box(pool, 1.082 + s * 0.277, 4.082 + d * 0.277, 1.196, 0.476, 0.485, 0.053)
    box(wood, 1.082, 3.387, 1.228, 1.524, 0.182, 0.44)
    for (let i = -1; i <= 1; i++) flower(1.082 + 0.383 * i, 3.792, 1.436, i ? pink : amber)
    layer('Roof')
    for (let i = 0; i < 5; i++) {
      box(i % 2 ? dark : color, 0.12, 5.249 + 0.237 * i, -0.268, 4.689 - i * 0.836, 0.241, 3.518)
    }
    for (let i = -2; i <= 2; i++) disk(color, 0.12, 6.49, -0.268 + i * 0.633, 0.162, 0.126)
    layer('Leafy canopy')
    for (const s of sides) {
      box(wood, 2.621 * s, 3.496, -0.766, 0.458, 2.208, 0.479, 0, -s * 0.162)
      for (const [x, y, z, r, c] of [
        [2.974, 4.32, -0.641, 0.931, leaf],
        [2.708, 5.387, -0.716, 1.121, grass],
        [2.833, 4.859, 0.07, 0.921, leaf],
        [2.578, 6.034, -1.019, 0.765, leaf],
      ]) {
        box(c, x * s, y, z, r * 1.902, r * 0.991, r * 1.84)
        box(c, x * s, y + r * 0.607, z, r * 1.245, r * 0.365, r * 1.291)
        studs(c, x * s, y + r * 0.79, z, 2)
      }
    }
    layer('Swing and stepping stones')
    for (const x of [1.23, 2.24]) box(white, x, 1.478, 1.287, 0.043, 1.915, 0.043)
    box(color, 1.735, 0.531, 1.287, 1.315, 0.166, 0.698)
    for (let i = 0; i < 3; i++) disk(vanilla, -1.286 + i * 0.439, 0.212, 1.522 - 0.875 * i, 0.373, 0.083)
  } else if (kind === 'stage') {
    layer('Stage')
    box(plum, 0, 0.502, -0.392, 7.236, 0.672, 4.406)
    box(color, 0, 0.781, -0.392, 7.422, 0.183, 4.582)
    box(ink, 0, 0.922, -0.392, 7.348, 0.115, 4.461)
    for (let i = 0; i < 3; i++) {
      box(i % 2 ? color : white, 0, 0.278 + 0.251 * i, 2.216 - 0.258 * i, 2.86 - i * 0.25, 0.249, 0.757)
    }
    for (const s of sides) studs(plum, 2.458 * s, 0.979, 1.545, 4)
    layer('Back wall and towers')
    for (let i = 0; i < 8; i++) row(ink, 0, 1.48 + i * 0.5, -2.32, 15, 0.417, i % 2, false, true)
    for (let i = -7; i <= 7; i++) {
      const h = 2.19 + 0.78 * Math.cos(i * 1.428)
      box(i % 2 ? color : dark, i * 0.392, 0.977 + h / 2, -2.11, 0.321, h, 0.1)
    }
    for (const s of sides) {
      for (const z of [-1.879, 1.328]) box(color, 3.155 * s, 2.963, z, 0.435, 3.97, 0.46)
      for (const y of [1.25, 2.925, 4.615]) box(amber, 3.155 * s, y, 1.328, 0.491, 0.24, 0.518)
    }
    layer('Speakers')
    for (const s of sides) {
      const x = 2.362 * s
      box(plum, x, 1.958, 0.669, 1.206, 1.948, 0.822)
      for (const y of [1.486, 2.419]) {
        disk(ink, x, y, 1.123, 0.443, 0.126, pi / 2)
        disk(color, x, y, 1.197, 0.333, 0.04, pi / 2)
        disk(ink, x, y, 1.231, 0.266, 0.05, pi / 2)
        disk(white, x, y, 1.267, 0.101, 0.08, pi / 2)
      }
    }
    layer('Drum kit')
    disk(color, 0, 1.62, -0.683, 0.64, 0.812, pi / 2)
    disk(white, 0, 1.62, -0.238, 0.613, 0.08, pi / 2)
    disk(ink, 0, 1.62, -0.184, 0.292, 0.04, pi / 2)
    for (const s of sides) {
      disk(white, 0.527 * s, 1.764, -0.943, 0.044, 1.577)
      disk(color, 0.527 * s, 2.331, -0.943, 0.423, 0.466)
      disk(white, 0.527 * s, 2.56, -0.943, 0.447, 0.072)
      disk(white, 1.179 * s, 1.896, -1.233, 0.053, 1.841)
      disk(amber, 1.179 * s, 2.783, -1.233, 0.464, 0.08)
      disk(ink, 1.179 * s, 2.869, -1.233, 0.089, 0.092)
    }
    layer('Microphone and lights')
    disk(ink, -0.969, 1.057, 0.993, 0.317, 0.155)
    disk(white, -0.969, 1.81, 0.993, 0.041, 1.514)
    box(ink, -0.969, 2.536, 0.953, 0.111, 0.111, 0.441, 0.214)
    ball(plum, -0.969, 2.588, 0.712, 0.137, 0.137, 0.152)
    box(dark, 0, 4.981, -0.279, 7.516, 0.366, 4.799)
    for (let i = -4; i <= 4; i++) {
      box(ink, i * 0.794, 4.753, 1.852, 0.536, 0.555, 0.516)
      disk([amber, pink, mint][(i + 6) % 3], i * 0.794, 4.672, 2.148, 0.201, 0.17, pi / 2)
    }
    layer('Music sign')
    for (let i = 0; i < 3; i++)
      box(i % 2 ? light : color, 0, 5.26 + 0.218 * i, -0.279, 7.766 - i * 0.444, 0.222, 4.961 - i * 0.396)
    disk(white, 0, 5.777, 1.973, 1.107, 0.523, pi / 2)
    disk(plum, 0, 5.777, 2.274, 0.967, 0.113, pi / 2)
    for (const s of sides) {
      const y = 5.749 + s * 0.125
      ball(amber, s * 0.36 - 0.094, y - 0.351, 2.371, 0.225, 0.146, 0.11)
      box(amber, s * 0.36 + 0.052, y + 0.073, 2.375, 0.15, 0.944, 0.11)
    }
    box(amber, 0.049, 6.163, 2.375, 0.879, 0.224, 0.108, 0, 0.329)
    for (const s of sides) studs(color, 2.227 * s, 5.807, 1.036, 5)
  } else if (kind === 'garden') {
    layer('Lily pond')
    disk(vanilla, 0, 0.294, 0.015, 1.757, 0.253)
    disk(pool, 0, 0.429, 0.015, 1.574, 0.052)
    for (let i = 0; i < 12; i++) {
      const t = (pi * i) / 6
      disk(white, 1.699 * Math.sin(t), 0.443, 0.015 + 1.699 * Math.cos(t), 0.148, 0.106)
    }
    for (const [x, z] of [
      [-0.873, 0.519],
      [0.626, -0.614],
      [0.581, 0.792],
    ]) {
      disk(leaf, x, 0.498, z, 0.324, 0.097)
      for (let i = 0; i < 5; i++) {
        const t = (2 * pi * i) / 5
        box(pink, x + 0.116 * Math.cos(t), 0.584, z + 0.116 * Math.sin(t), 0.132, 0.112, 0.159)
      }
      disk(amber, x, 0.648, z, 0.083, 0.076)
    }
    layer('Raised beds')
    for (const s of sides) {
      const x = s * 2.761
      for (const side of sides) row(wood, x + side * 0.59, 0.706, 0, 10, 0.446, false, true, true)
      box(wood, x, 0.437, 0, 0.85, 0.537, 4.46)
      box(color, x, 0.726, 0, 1.833, 0.203, 4.649)
      box(leaf, x, 0.891, 0, 1.576, 0.151, 4.451)
      studs(leaf, x, 0.966, 2.051, 3)
      for (let i = -2; i <= 2; i++)
        for (const d of sides) {
          const h = 1.314 - 0.106 * i + 0.078 * d
          box(pine, x + 0.343 * d, h / 2 + 0.319, 0.821 * i, 0.089, h - 0.609, 0.088)
          box(grass, x + 0.478 * d, h - 0.15, 0.821 * i, 0.361, 0.129, 0.19, 0, 0.54 * d)
          flower(x + 0.343 * d, h + 0.281, 0.821 * i, [color, vanilla, pink, violet, amber][(i + d + 5) % 5])
        }
    }
    layer('Arbour')
    for (const s of sides) {
      const x = 2.311 * s
      box(white, x, 2.313, -1.888, 0.378, 3.724, 0.461)
      for (let i = 0; i < 6; i++)
        box(i % 2 ? grass : leaf, x, 1.351 + 0.463 * i, -1.632, 0.74, 0.233, 0.264, 0, s * 0.422)
      box(color, x, 4.113, -1.888, 0.681, 0.335, 0.864)
      box(white, 1.77 * s, 4.482, -1.888, 1.411, 0.389, 0.681)
    }
    box(white, 0, 4.883, -1.888, 3.246, 0.421, 0.683)
    box(color, 0, 5.194, -1.888, 3.652, 0.266, 0.944)
    studs(color, 0, 5.327, -1.888, 7)
    function butterfly(x, y, z, r, c) {
      for (const s of sides) {
        ball(c, x + s * 0.493 * r, y + 0.273 * r, z, 0.423 * r, 0.682 * r, 0.181 * r, 0, -s * 0.669)
        ball(c, x + s * 0.404 * r, y - 0.388 * r, z, 0.318 * r, 0.431 * r, 0.159 * r, 0, s * 0.741)
        disk(white, x + s * 0.597 * r, y + 0.446 * r, z + 0.161 * r, 0.164 * r, 0.072 * r, pi / 2)
        disk(amber, x + s * 0.439 * r, y - 0.404 * r, z + 0.133 * r, 0.106 * r, 0.068 * r, pi / 2)
        box(ink, x + s * 0.174 * r, y + 0.697 * r, z, 0.053 * r, 0.513 * r, 0.051 * r, 0, -0.491 * s)
        ball(amber, x + s * 0.291 * r, y + 0.907 * r, z, 0.087 * r, 0.082 * r, 0.087 * r)
      }
      ball(plum, x, y, z + 0.052 * r, 0.153 * r, 0.676 * r, 0.183 * r)
    }
    layer('Butterfly crest')
    butterfly(0, 5.001, -1.252, 1.454, color)
    layer('Butterfly friends')
    for (const s of sides) {
      const y = 2.73 + s * 0.239
      disk(pine, s * 2.741, (y + 0.921) / 2, 0.661, 0.049, y - 0.921)
      butterfly(s * 2.741, y, 0.661, 0.7, s > 0 ? pink : amber)
    }
  } else {
    throw new RangeError('Unknown building kit')
  }
  return root
}
