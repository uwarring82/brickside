// Each plot uses a 10 × 8 footprint. Local +Z faces the street.
// The ground-floor centre aisle stays clear through the entire building.
import * as T from 'three'

const cream = 0xfff6d9,
  white = 0xfffdf6,
  ink = 0x34304c,
  wood = 0xc07b53
const gold = 0xffbc41,
  leaf = 0x409368,
  lime = 0x8ac854,
  pink = 0xf55c86
const themes = {
  // Ground brick, upper brick, contrasting trim, roof
  bakery: [0xffaf92, 0xffc7b5, 0xec4566, 0x9b3655, 'Bakery'],
  cafe: [0x73cbbb, 0xa2e1cf, 0x196578, 0x225064, 'Café'],
  market: [0xffc04b, 0xffdc83, 0x318e61, 0x23575d, 'Market'],
  home: [0x72b9d1, 0xabe1ea, 0xe75d4e, 0xad4740],
  villa: [0xc0a1e2, 0xe2cafa, 0x8761ba, 0x65488f],
  loft: [0xd17859, 0xf39976, 0x23516a, 0x343652],
}

const cube = new T.BoxGeometry()
const orb = new T.SphereGeometry(1, 10, 6)
const drums = new Map(),
  paints = new Map()
function paint(color) {
  if (!paints.has(color)) paints.set(color, new T.MeshStandardMaterial({ color, roughness: 0.42 }))
  return paints.get(color)
}

function shopSign(title, color) {
  const panel = document.createElement('canvas')
  panel.width = 1024
  panel.height = 256
  const p = panel.getContext('2d')
  p.fillStyle = '#' + color.toString(16).padStart(6, '0')
  p.fillRect(0, 0, 1024, 256)
  p.fillStyle = '#fff6da'
  p.font = 'italic 900 196px Georgia, serif'
  p.textAlign = 'center'
  if (document.documentElement.lang === 'de')
    title = { Bakery: 'Bäckerei', Market: 'Markt' }[title] || title
  p.fillText(title, 512, 188, 730)
  for (const x of [80, 944]) {
    p.beginPath()
    for (let i = 0; i < 8; i++) {
      const t = (i * Math.PI) / 4,
        w = i % 2 ? 15 : 36
      p.lineTo(x + w * Math.cos(t), 128 + w * Math.sin(t))
    }
    p.fill()
  }
  const map = new T.CanvasTexture(panel)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshBasicMaterial({ map })
}

export function building(kind) {
  const [wall, upper, trim, roof, title] = themes[kind]
  const bakery = kind === 'bakery',
    cafe = kind === 'cafe',
    loft = kind === 'loft'
  const root = new T.Group()
  root.name = kind
  const sides = [-1, 1]
  function part(geometry, col, x, y, z, w, h, d, tilt = 0, turn = 0, spin = 0) {
    const m = new T.Mesh(geometry, typeof col === 'number' ? paint(col) : col)
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.rotation.set(tilt, turn, spin)
    root.add(m)
    return m
  }
  function box(col, ...xyz) {
    return part(cube, col, ...xyz)
  }
  function oval(col, x, y, z, w, h = w, d = w, spin = 0) {
    return part(orb, col, x, y, z, w, h, d, 0, 0, spin)
  }
  function cyl(col, x, y, z, r, h, tilt = 0, segments = 12) {
    if (!drums.has(segments)) drums.set(segments, new T.CylinderGeometry(1, 1, 1, segments))
    return part(drums.get(segments), col, x, y, z, r, h, r, tilt)
  }
  function studs(col, x, y, z, count, step = 0.5) {
    for (let i = 0; i < count; i++) cyl(col, x + i * step, y, z, 0.144, 0.103, 0, 8)
  }
  function flowers(x, y, z, w) {
    box(trim, x, y, z, w, 0.3, 0.38)
    box(cream, x, y + 0.14, z, w + 0.07, 0.09, 0.43)
    for (let j = -1; j <= 1; j++) {
      const u = x + j * w * 0.29
      oval(leaf, u - 0.11, y + 0.31, z, 0.24, 0.1, 0.13, -0.45)
      oval(lime, u + 0.13, y + 0.3, z, 0.21, 0.115, 0.124, 0.5)
      cyl(j === 0 ? gold : pink, u, y + 0.44, z + 0.1, 0.134, 0.12, Math.PI / 2, 8)
      cyl(cream, u, y + 0.44, z + 0.17, 0.06, 0.05, Math.PI / 2, 8)
    }
  }

  // Wall shells and the subtle joints between courses of masonry.
  box(cream, 0, 0.002, 0, 10, 0.065, 8)
  // Recessed mortar closes joints at eye level without losing the outline.
  box(roof, 0, 3.5, -3.84, 9.96, 7, 0.287)
  box(roof, 0, 5, 3.84, 9.96, 4, 0.287)
  for (const s of sides) {
    box(roof, s * 4.84, 3.5, 0, 0.287, 7, 7.44)
    box(roof, s * 3.05, 1.5, 3.84, 3.85, 3, 0.287)
    box(cream, s * 3.05, 0.145, 3.62, 3.74, 0.29, 0.12)
    box(cream, s * 4.63, 0.145, 0, 0.12, 0.29, 7.42)
  }
  box(cream, 0, 0.145, -3.62, 9.3, 0.29, 0.12)
  for (let j = 0; j < 14; j++) {
    const y = 0.25 + j * 0.5,
      c = j === 0 ? trim : j < 8 ? wall : upper
    box(c, 0, y, -3.84, 10, 0.493, 0.32)
    for (const s of sides) {
      box(c, s * 4.84, y, 0, 0.32, 0.493, 7.36)
      if (j < 6) box(c, s * 3.05, y, 3.84, 3.9, 0.493, 0.32)
    }
    if (j >= 6) box(c, 0, y, 3.84, 10, 0.493, 0.32)
  }
  box(cream, 0, 3.84, 0, 10.36, 0.28, 8.36)
  box(trim, 0, 3.63, 0, 10.2, 0.15, 8.2)
  for (const s of sides) {
    for (const t of sides) {
      // Alternating corner bricks.
      for (let j = 0; j < 14; j++)
        box(
          loft ? roof : cream,
          s * 4.82,
          0.25 + 0.5 * j,
          t * 3.82,
          j % 2 ? 0.54 : 0.45,
          0.488,
          j % 2 ? 0.45 : 0.54,
        )
    }
    box(trim, s * 1.204, 1.51, 3.84, 0.208, 3.02, 0.52)
    box(white, s * 1.26, 1.51, 4.14, 0.085, 3.02, 0.08)
    box(cream, s * 1.26, 0.25, 3.87, 0.31, 0.48, 0.58)
    box(ink, s * 1.52, 2.18, 4.15, 0.095, 0.46, 0.24)
    oval(0xffdf8f, s * 1.52, 2.35, 4.3, 0.14, 0.21, 0.14)
  }
  box(trim, 0, 2.855, 3.84, 2.62, 0.31, 0.52)

  // Framed glass, set into the facades. Lower shop bays have pastry / produce displays.
  function windowAt(x, y, z, w, h, angle, display = false) {
    function pane(color, u, v, out, a, b, c) {
      box(
        color,
        x + u * Math.cos(angle) + out * Math.sin(angle),
        y + v,
        z - u * Math.sin(angle) + out * Math.cos(angle),
        a,
        b,
        c,
        0,
        angle,
      )
    }
    pane(loft ? roof : cream, 0, 0, 0.044, w + 0.22, h + 0.22, 0.15)
    pane(display ? 0x325269 : 0x47718d, 0, 0, 0.124, w, h, 0.04)
    pane(display ? 0x527990 : 0x80bcd2, 0, 0.09, 0.159, w - 0.12, h - 0.24, 0.034)
    pane(display ? 0x3e6172 : 0x65a0bf, 0, -h * 0.23, 0.18, w - 0.12, h * 0.43, 0.02)
    pane(white, 0, h * 0.22, 0.204, w, 0.084, 0.084)
    pane(white, 0, 0, 0.204, 0.082, h, 0.084)
    pane(cream, 0, -h * 0.5 - 0.12, 0.15, w + 0.44, 0.158, 0.4)
    if (display) {
      pane(wood, 0, -0.55, 0.305, w, 0.105, 0.28)
      for (let i = 0; i < 4; i++) {
        const u = x + (i - 1.5) * 0.49
        if (bakery) {
          oval(0xe6973a, u, y - 0.385, z + 0.26, 0.215, 0.13, 0.16)
          oval(cream, u, y - 0.315, z + 0.26, 0.159, 0.094, 0.14)
          oval(pink, u, y - 0.205, z + 0.26, 0.056)
        } else if (cafe) {
          cyl(i % 2 ? cream : gold, u, y - 0.265, z + 0.25, 0.16, 0.41)
          cyl(0x71423b, u, y - 0.056, z + 0.25, 0.133, 0.026)
        } else oval(i % 2 ? 0xe63c4a : lime, u, y - 0.31, z + 0.26, 0.19)
      }
    }
  }
  for (const s of sides) {
    const x = 3.12 * s
    windowAt(x, 1.6, 4, 2.42, 1.98, 0, !!title)
    windowAt(x, 5.55, 4, 1.96, 2.05, 0)
    flowers(x, 4.43, 4.4, 2.33)
    if (!title) flowers(x, 0.58, 4.36, 2.47)
    for (const z of [-2, 1.8]) {
      windowAt(s * 5, 5.55, z, 1.7, 1.85, (s * Math.PI) / 2)
      windowAt(s * 5, 1.81, z, 1.7, 1.72, (s * Math.PI) / 2)
    }
    windowAt(s * 2.7, 5.55, -4, 2.36, 1.91, Math.PI)
    windowAt(s * 2.7, 1.8, -4, 2.36, 1.82, Math.PI)
  }

  if (title) {
    // Stripe widths align to the half-metre stud grid. A curved valance finishes each panel.
    for (let i = -9; i <= 9; i++) {
      const col = i % 2 ? trim : cream
      box(col, i * 0.5, 3.19, 4.55, 0.499, 0.13, 1.32, 0.42)
      box(col, i * 0.5, 2.9, 5.12, 0.496, 0.18, 0.13)
      cyl(col, i * 0.5, 2.904, 5.12, 0.248, 0.135, Math.PI / 2)
      cyl(col, i * 0.5, 3.178, 4.85, 0.137, 0.105, 0.42, 8)
    }
    box(roof, 0, 4.05, 4.31, 5.32, 1.55, 0.48)
    box(cream, 0, 4.09, 4.55, 5.24, 1.5, 0.105)
    part(new T.PlaneGeometry(1, 1), shopSign(title, trim), 0, 4.09, 4.61, 5, 1.25, 1)
    // Oversize mounted toy emblems, legible from either end of the square.
    cyl(roof, 0, 5.93, 4.12, 1.28, 0.35, Math.PI / 2, 32)
    cyl(cream, 0, 5.93, 4.31, 1.16, 0.145, Math.PI / 2, 32)
    if (bakery) {
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.47,
          r = 0.345 - 0.068 * Math.abs(i)
        oval(
          i % 2 ? 0xe99032 : gold,
          0.81 * Math.sin(a),
          5.46 + 0.76 * Math.cos(a),
          4.56,
          0.272,
          r * 1.28,
          r,
          -a,
        )
      }
    } else if (cafe) {
      cyl(trim, 0.56, 5.9, 4.55, 0.323, 0.15, Math.PI / 2, 16)
      cyl(cream, 0.56, 5.9, 4.65, 0.185, 0.07, Math.PI / 2, 16)
      cyl(trim, -0.1, 5.87, 4.57, 0.553, 0.693)
      cyl(0x693e35, -0.1, 6.23, 4.57, 0.471, 0.04)
      cyl(gold, 0, 5.48, 4.57, 0.833, 0.099)
      for (const s of sides) oval(trim, 0.2 * s, 6.55, 4.47, 0.05, 0.22, 0.07, -0.3)
    } else {
      for (const s of sides) oval(0xf34c46, s * 0.25, 5.81, 4.57, 0.503, 0.596, 0.35, -s * 0.2)
      box(wood, 0, 6.431, 4.54, 0.103, 0.44, 0.121, 0, 0, -0.27)
      oval(leaf, 0.308, 6.65, 4.54, 0.319, 0.14, 0.13, 0.37)
    }
  } else {
    windowAt(0, 5.37, 4, 2, 2.32, 0)
    box(cream, 0, 4, 4.63, 3.58, 0.22, 1.43)
    for (let i = -5; i <= 5; i++) box(roof, i * 0.32, 4.49, 5.21, 0.074, 0.92, 0.07)
    box(trim, 0, 4.99, 5.21, 3.48, 0.13, 0.13)
    studs(cream, -1.5, 4.159, 4.92, 7)
    for (const s of sides) box(trim, s * 1.67, 4.99, 4.63, 0.13, 0.13, 1.2)
    if (!loft) {
      for (let j = -3; j <= 3; j++) box(j % 2 ? cream : trim, 0.4 * j, 3.13, 4.43, 0.394, 0.19, 1.2, 0.25)
    }
  }

  // Roof silhouettes vary from a stepped gable to a city terrace.
  box(cream, 0, 7.01, 0, 10.54, 0.25, 8.54)
  if (kind === 'villa') {
    // Two capped turrets and a recessed roof terrace.
    box(roof, 0, 7.26, 0, 10.24, 0.27, 8.24)
    for (const s of sides) {
      cyl(upper, 3.12 * s, 7.59, 2.75, 1.47, 0.74, 0, 8)
      for (let j = 0; j < 4; j++)
        cyl(j % 2 ? trim : roof, 3.12 * s, 7.986 + j * 0.328, 2.75, 1.795 - 0.454 * j, 0.33, 0, 8)
      oval(gold, 3.12 * s, 9.34, 2.75, 0.234)
    }
    box(cream, 0, 7.547, 3.95, 3.21, 0.34, 0.49)
    studs(cream, -1.25, 7.76, 3.95, 6)
  } else if (kind === 'home' || cafe) {
    const steps = kind === 'home' ? 7 : 5
    for (let i = 0; i < steps; i++) {
      const w = 10.6 - i * (9.6 / steps)
      box(i % 2 ? trim : roof, 0, 7.25 + i * 0.32, 0, w, 0.32, 8.52 - i * 0.88)
    }
    box(cream, 3, 8.05, -1, 0.91, 2, 0.81)
    box(roof, 3, 9, -1, 1.07, 0.23, 0.96)
    studs(roof, 2.75, 9.16, -1, 2)
  } else {
    box(roof, 0, 7.24, 0, 10.26, 0.24, 8.26)
    for (const s of sides) {
      box(trim, 0, 7.515, s * 3.87, 10.12, 0.39, 0.45)
      box(trim, s * 4.81, 7.515, 0, 0.46, 0.39, 7.3)
      studs(trim, -4.75, 7.745, s * 3.87, 20)
    }
    if (bakery) {
      for (let i = -4; i <= 4; i++) oval(cream, i, 7.16, 4.187, 0.51, 0.31, 0.248)
      for (let i = -2; i <= 2; i++) {
        const x = i * 2
        cyl(cream, x, 7.82, 3.87, 0.399, 0.243)
        oval(trim, x, 8, 3.87, 0.27)
        oval(lime, x + 0.12, 8.26, 3.87, 0.17, 0.073, 0.085, 0.38)
      }
    } else {
      box(wall, 2, 7.91, -1, 3, 1.4, 3)
      box(roof, 2, 8.67, -1, 3.3, 0.21, 3.3)
      studs(roof, 0.75, 8.82, 0.13, 6)
    }
  }

  // Ground floors. The centre aisle never intersects counters or furniture.
  for (let x = -4; x < 4; x++)
    for (let z = -3; z < 3; z++) {
      if ((x + z) % 2 === 0) box(upper, x + 0.5, 0.039, z + 0.5, 0.986, 0.009, 0.986)
    }
  cyl(trim, 0, 0.054, 0.4, 1.67, 0.022, 0, 32)
  cyl(upper, 0, 0.069, 0.4, 1.51, 0.012, 0, 32)
  cyl(cream, 0, 0.08, 0.4, 1.17, 0.012, 0, 32)
  cyl(trim, 0, 2.33, -3.61, 0.68, 0.135, Math.PI / 2, 24)
  cyl(cream, 0, 2.33, -3.52, 0.605, 0.08, Math.PI / 2, 24)
  for (let i = 0; i < 12; i++) {
    const theta = (i * Math.PI) / 6
    cyl(
      i % 3 ? trim : ink,
      0.52 * Math.sin(theta),
      2.33 + 0.52 * Math.cos(theta),
      -3.464,
      i % 3 ? 0.023 : 0.041,
      0.04,
      Math.PI / 2,
      8,
    )
  }
  box(ink, 0.142, 2.41, -3.46, 0.061, 0.41, 0.068, 0, 0, -1.05)
  box(ink, -0.094, 2.53, -3.46, 0.059, 0.47, 0.063, 0, 0, 0.43)
  cyl(gold, 0, 2.33, -3.39, 0.082, 0.08, Math.PI / 2)
  for (const z of [-1.7, 1.7]) {
    cyl(ink, 0, 3.38, z, 0.035, 0.68)
    cyl(trim, 0, 3.016, z, 0.39, 0.21)
    oval(0xffdf88, 0, 2.92, z, 0.233, 0.156, 0.23)
  }
  for (const s of sides) {
    box(cream, s * 3.01, 1.6, -3.59, 2.55, 2.2, 0.081)
    box(trim, s * 3.01, 1.6, -3.53, 2.31, 1.98, 0.067)
    for (let i = 0; i < 3; i++) {
      box(wood, s * 3.01, 0.8 + i * 0.72, -3.37, 2.6, 0.105, 0.39)
      for (let j = -2; j <= 2; j++) {
        const c = [gold, roof, leaf, pink, upper][j + 2],
          h = j % 2 ? 0.47 : 0.345
        if (title) {
          cyl(c, s * 3.01 + j * 0.444, 0.86 + i * 0.72 + h / 2, -3.32, 0.149, h, 0, 8)
          cyl(cream, s * 3.01 + j * 0.444, 0.87 + i * 0.72 + h, -3.32, 0.125, 0.061, 0, 8)
        } else box(c, s * 3.01 + j * 0.407, 0.86 + i * 0.72 + h / 2, -3.32, 0.366, h, 0.18)
      }
    }
    if (title) {
      box(trim, s * 2.896, 0.61, 0.1, 1.267, 1.135, 4.65)
      box(cream, s * 2.896, 1.202, 0.1, 1.42, 0.14, 4.74)
      for (let j = -1; j <= 1; j++) {
        box(roof, s * 2.25, 0.618, 0.1 + 1.5 * j, 0.054, 0.83, 1.24)
        box(wall, s * 2.213, 0.618, 0.1 + 1.5 * j, 0.042, 0.665, 1.08)
        cyl(gold, s * 2.187, 0.812, 0.1 + 1.5 * j, 0.093, 0.092, 0, 8).rotation.z = Math.PI / 2
      }
      for (let i = -2; i <= 2; i++) {
        const x = 2.896 * s,
          z = 0.1 + i * 0.908
        cyl(white, x, 1.305, z, 0.411, 0.059)
        if (bakery) {
          if (i % 2) {
            cyl(0xbb653b, x, 1.474, z, 0.323, 0.295)
            cyl(cream, x, 1.605, z, 0.337, 0.099)
            oval(pink, x, 1.732, z, 0.112)
          } else {
            oval(0xf5a333, x, 1.467, z, 0.384, 0.168, 0.247)
            for (let j = -1; j <= 1; j++) oval(0xffdd97, x + 0.16 * j, 1.593, z, 0.034, 0.05, 0.108, -0.45)
          }
        } else if (cafe) {
          cyl(i % 2 ? gold : wall, x, 1.495, z, 0.239, 0.36)
          cyl(0x76402a, x, 1.68, z, 0.19, 0.02)
        } else {
          for (const d of sides) oval(i % 2 ? lime : 0xf13454, x + 0.172 * d, 1.495, z, 0.17)
          oval(i % 2 ? lime : 0xf13454, x, 1.7, z, 0.154)
        }
      }
    } else if (s < 0) {
      box(trim, -3.27, 0.38, 0.49, 1.81, 0.59, 3.62)
      box(trim, -4.11, 0.922, 0.49, 0.42, 1.25, 3.62)
      for (const d of sides) {
        box(upper, -3.17, 0.697, 0.49 + 0.83 * d, 1.49, 0.22, 1.53)
        box(gold, -3.7, 1.158, 0.49 + 0.99 * d, 0.46, 0.692, 0.681, 0, 0.08, -0.24)
      }
    } else {
      box(wood, 3.43, 0.35, 0.27, 2.07, 0.51, 3.75)
      box(white, 3.43, 0.649, 0.27, 2, 0.34, 3.74)
      box(upper, 3.43, 0.889, 0.57, 2.08, 0.242, 3.19)
      box(trim, 3.43, 1.03, -0.611, 2.083, 0.076, 0.4)
      oval(cream, 3.43, 0.959, -1.307, 0.827, 0.189, 0.381)
    }
  }
  return root
}
