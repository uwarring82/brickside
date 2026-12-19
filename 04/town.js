import * as T from 'three'
import { building } from './buildings.js'
import { prop } from './props.js'

// Rigid toys share one draw per object. Keep lettering on separate UV-mapped planes.
export function bake(root) {
  const xyz = [],
    normal = [],
    rgb = [],
    faces = [],
    group = new T.Group()
  root.updateMatrixWorld(true)
  const v = new T.Vector3(),
    mat = new T.Matrix3()
  root.traverse((m) => {
    if (!m.isMesh) return
    if (m.material.map || m.material.transparent) {
      const copy = m.clone()
      m.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale)
      group.add(copy)
      return
    }
    const { position: p, normal: n, color: c } = m.geometry.attributes,
      base = xyz.length / 3,
      index = m.geometry.index
    const color = m.material.color
    mat.getNormalMatrix(m.matrixWorld)
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)
      xyz.push(v.x, v.y, v.z)
      v.fromBufferAttribute(n, i).applyNormalMatrix(mat)
      normal.push(v.x, v.y, v.z)
      if (c) rgb.push(c.getX(i), c.getY(i), c.getZ(i))
      else rgb.push(color.r, color.g, color.b)
    }
    for (let i = 0; i < (index?.count ?? p.count); i++) faces.push(base + (index ? index.getX(i) : i))
  })
  const geo = new T.BufferGeometry()
  for (const [k, d] of Object.entries({ position: xyz, normal, color: rgb }))
    geo.setAttribute(k, new T.Float32BufferAttribute(d, 3))
  geo.setIndex(faces)
  const model = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.48 }))
  model.castShadow = model.receiveShadow = true
  group.add(model)
  return group
}
export const plots = [
  ['cafe', -12, -11, 1],
  ['bakery', 0, -11, 1],
  ['market', 12, -11, 1],
  ['home', 0, 33, -1],
  ['villa', -14, 33, -1],
  ['loft', 14, 33, -1],
]
export function town(scene) {
  const walls = [],
    street = new T.Group(),
    props = new Map(),
    grass = new T.Group()
  function obstacle(x, z, w, d) {
    walls.push({ x, z, w: w / 2, d: d / 2 })
  }
  function place(model, x, z, angle = 0, y = 0) {
    model.position.set(x, y, z)
    model.rotation.y = angle
    scene.add(model)
    return model
  }
  const cube = new T.BoxGeometry()
  function block(x, z, w, d, color, top = 0, h = 0.12, parent = street) {
    const m = new T.Mesh(cube, new T.MeshBasicMaterial({ color }))
    m.position.set(x, top - h / 2, z)
    m.scale.set(w, h, d)
    parent.add(m)
    return m
  }
  function add(kind, x, z, angle = 0, variant = 0) {
    const k = kind + variant
    if (!props.has(k)) props.set(k, bake(prop(kind, variant)))
    const sz = {
      tree: [0.84, 0.84],
      lamp: [0.44, 0.44],
      bench: [2.24, 0.75],
      flowers: [1.82, 0.67],
      slide: [1.16, 4.64],
      swing: [4.35, 2.4],
      fountain: [5.55, 5.55],
      fence: [3, 0.16],
      mailbox: [0.6, 0.7],
    }[kind]
    if (sz) obstacle(x, z, ...(Math.abs(Math.sin(angle)) > 0.7 ? [...sz].reverse() : sz))
    return place(props.get(k).clone(), x, z, angle)
  }
  // Base plates and connected ring road. In the town coordinate system north is -Z.
  block(0, 0, 500, 500, 0x93d453, -0.078, 0.1, grass)
  function surface(x, z, w, d, color, top) {
    block(x, z, w, d, color, top)
  }
  const pave = 0xeed6ba,
    road = 0x5c6781,
    line = 0xffefcb
  surface(0, 11, 54, 33, pave, -0.045)
  for (const x of [-22, 22]) {
    surface(x, 11, 11.4, 33.3, pave, -0.042)
    surface(x, 11, 7, 29, road, -0.023)
    for (let z = 6; z < 18; z += 3) block(x, z, 0.13, 1.42, line, -0.01)
  }
  for (const z of [0, 22]) {
    surface(0, z, 35.8, 12.5, pave, -0.04)
    surface(0, z, 51, 7, road, -0.02)
    for (let x = -15; x <= 15; x += 3) block(x, z, 1.52, 0.13, line, -0.01)
    for (let j = -17; j <= 17; j++)
      for (const side of [-1, 1]) {
        block(j, z + 3.59 * side, 0.977, 0.25, 0xffefd7, 0.045)
        block(j, z + 5.25 * side, 0.024, 2.93, 0xd3b89e, -0.025)
      }
    for (const x of [-17, 17]) for (let i = -3; i <= 3; i++) block(x, z + i, 1.6, 0.49, 0xfff8dc, -0.009)
  }
  for (const [kind, x, z, face] of plots) {
    const angle = face === 1 ? 0 : Math.PI
    place(bake(building(kind)), x, z, angle)
    for (const side of [-1, 1]) {
      obstacle(x + side * 3.54, z, 3.28, 8.35)
      obstacle(x + side * 3.02, z + face * 4, 4, 0.58)
      add('flowers', x + side * 3.4, z + face * 4.86, angle, side + 1)
    }
    obstacle(x, z - face * 3.72, 10, 0.89)
    block(x, z + face * 4.6, 10.8, 3.5, pave, -0.035)
    if (face < 0) {
      add('mailbox', x + 2.35, z - 6, angle)
      for (const i of [-4, 4]) add('fence', x + i, z - 6.15)
    }
  }
  for (const x of [-18, -6, 6, 18]) {
    add('tree', x, -6, 0, x === -6 || x === 18 ? 2 : 0)
    add('tree', x, 27, 0, x < 0 ? 1 : 2)
    add('lamp', x + 1.25, -4.05)
    add('lamp', x - 1, 26.24)
  }
  // Fountain square and the promenade
  block(0, 11, 34, 13, 0xf5c49e, -0.03)
  for (let i = -8; i <= 8; i++)
    for (let j = -3; j <= 3; j++)
      block(i * 2, 11 + j * 1.74, 1.967, 1.707, (i + j) % 2 ? 0xffd9b4 : 0xffe6c6, -0.015)
  add('fountain', 0, 11)
  for (const s of [-1, 1]) {
    add('bench', s * 6, 11, (-s * Math.PI) / 2)
    for (const t of [-1, 1]) {
      add('flowers', s * 6, 11 + 2.5 * t, Math.PI / 2, 1)
      add('tree', s * (t > 0 ? 5.4 : 9), 11 + t * 5, 0, t + 1)
      add('lamp', s * 16.4, 11 + t * 5)
    }
  }
  // East playground, west duck pond with a traversable boardwalk
  block(37, 11, 19, 4, 0xffdfa1, -0.04)
  block(39, 11, 14, 13, 0xf4ca75, -0.018)
  add('swing', 38, 8.5)
  add('slide', 42, 13)
  add('bench', 34, 11, Math.PI / 2)
  block(-37, 11, 19, 4, 0xf3da9f, -0.04)
  block(-42, 11, 19, 22, 0x2cbfd6, -0.016)
  for (const z of [4.67, 17.33]) obstacle(-42, z, 19, 9.34)
  for (let i = 0; i < 34; i++) block(-51.5 + i * 0.58, 11, 0.545, 3.1, i % 2 ? 0xb3623b : 0xcd7744, 0.055)
  for (const z of [9.47, 12.53]) {
    obstacle(-42, z, 19, 0.16)
    block(-42, z, 19, 0.15, 0x99512e, 0.84, 0.15)
    for (let x = -51; x <= -33; x += 2) block(x, z, 0.23, 0.23, 0xf4a156, 1.02, 1.03)
  }
  for (let i = 0; i < 5; i++) add('duck', -45 + i * 1.8, i % 2 ? 6.65 : 15, i * 2)
  let seed = 2305
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 115; i++) {
    const x = rand() * 112 - 56,
      z = rand() * 82 - 30
    if (
      (x > 30 && x < 46 && z > -13 && z < 4) ||
      (Math.abs(x) < 29 && z > -20 && z < 40) ||
      (Math.abs(x) > 28 && z > -2 && z < 24)
    )
      continue
    add('tree', x, z, rand() * 5, i % 3)
  }
  // Distant green hills with a block-built town skyline
  for (let i = 0; i < 52; i++) {
    const t = i * 0.53,
      r = 80 + rand() * 22,
      x = Math.cos(t) * r,
      z = Math.sin(t) * r
    const hill = new T.Mesh(
      new T.IcosahedronGeometry(1, 1),
      new T.MeshStandardMaterial({ color: i % 2 ? 0x55b99c : 0x8bc677, flatShading: true }),
    )
    hill.scale.set(23, rand() * 16 + 8, 23)
    hill.position.set(x, -3, z)
    scene.add(hill)
    if (i < 30) {
      const height = 6 + rand() * 18
      block(
        x * 0.78,
        z * 0.78,
        8,
        7,
        [0x81b9d1, 0xed9b99, 0xffcf8a, 0xa094cd][i % 4],
        height,
        height + 1,
        grass,
      )
      for (let j = 2; j < height; j += 2) block(x * 0.78, z * 0.78, 8.1, 7.1, 0xe3f6e8, j, 0.35, grass)
    }
  }
  const ground = bake(grass)
  ground.children[0].castShadow = false
  scene.add(ground)
  scene.add(bake(street))
  return walls
}

export function lights(scene) {
  scene.background = new T.Color(0x99defe)
  scene.fog = new T.Fog(0xc5efff, 24, 112)
  scene.add(new T.HemisphereLight(0xfffaff, 0xffe4dd, 1.74))
  const sun = new T.DirectionalLight(0xfff3cf, 2.14)
  sun.position.set(-25, 47, 26)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 0.1, far: 138 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00015
  sun.shadow.normalBias = 0.021
  scene.add(sun)
  const dome = new T.Mesh(
    new T.SphereGeometry(160, 28, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 dir; void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec3 dir; void main(){ float h=normalize(dir).y;gl_FragColor=vec4(mix(vec3(.84,.966,1.),vec3(.21,.70,1.),smoothstep(-.1,.68,h)),1.); }',
    }),
  )
  scene.add(dome)
  const clouds = new T.Group()
  for (let n = 0; n < 18; n++)
    for (let i = -2; i <= 2; i++) {
      const a = n * 2.4,
        h = 17 + 15 * Math.abs(Math.sin(a * 7))
      const cloud = new T.Mesh(
        new T.DodecahedronGeometry(1),
        new T.MeshBasicMaterial({ color: 0xffffff, fog: false }),
      )
      cloud.scale.set(4, 4.55 - Math.abs(i) * 1.3, 4)
      cloud.position.set(65 * Math.cos(a) + i * 3.45, h, 65 * Math.sin(a) + i * 2.1)
      clouds.add(cloud)
    }
  const c = bake(clouds)
  c.children[0].material = new T.MeshBasicMaterial({ color: 0xfffdfb, fog: false })
  c.children[0].castShadow = false
  scene.add(c)
  return dome
}
