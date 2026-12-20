import * as T from 'three'
import { piece } from './ldraw.js'
import { bake } from './bake.js'

const red = 0xc51e40,
  spruce = 0x066a51,
  amber = 0xffbb29,
  cream = 0xfff0cc
const tau = 2 * Math.PI
function present(color) {
  const raw = new T.Group()
  for (let j = 1; j <= 2; j++) piece(raw, 3001, color, 0, j * 0.24, 0, 0.01)
  piece(raw, 3020, cream, 0, 0.56, 0, 0.01)
  for (const s of [-1, 1]) piece(raw, 6141, amber, s * 0.096, 0.64, 0, 0.01)
  const box = new T.Mesh(new T.BoxGeometry(0.115, 0.56, 0.414), new T.MeshStandardMaterial({ color: amber }))
  box.position.y = 0.28
  raw.add(box)
  return bake(raw)
}

function townTree(scene) {
  const raw = new T.Group()
  raw.userData.outdoors = true
  const bulbs = [],
    baubles = []
  // Stack interlocking layers with snowy edges, then wrap the tree in two
  // strands. Use instancing so the strings cost only two draws.
  for (let i = 0; i < 5; i++) piece(raw, '3062b', 0x56352a, 0, 0.27 * (1 + i), 0, 0.022)
  for (let i = 0; i < 23; i++) {
    const y = 1 + i * 0.265,
      r = 2.2 * (1 - i / 25) - 0.084 * (i % 5)
    for (let j = 0; j < 12; j++) {
      const a = tau * (j / 12 + (i % 2) / 24)
      const m = piece(
        raw,
        3001,
        [0x075745, spruce, 0x138057][(j + i) % 3],
        Math.sin(a) * r * 0.58,
        y,
        Math.cos(a) * r * 0.58,
        0.011,
      )
      m.scale.x *= (r + 0.22) / 0.88
      m.scale.z *= 1 + r * 0.27
      m.rotation.y = a + Math.PI / 2
    }
    if (i % 5 === 0) {
      const count = 26 - i
      for (let j = 0; j < count; j++) {
        const a = (tau * (j + 0.5)) / count
        baubles.push([
          Math.sin(a) * (r + 0.14),
          y - 0.12,
          Math.cos(a) * (r + 0.14),
          [red, amber, 0x2fbacd, cream][j % 4],
        ])
      }
    }
    const n = 7 + Math.round(6 * r)
    for (let j = 0; j < n; j++) {
      if (i % 3 !== 0) continue
      const a = (tau * j) / n
      bulbs.push([
        Math.sin(a) * (r + 0.19),
        y + 0.08 * Math.sin(4 * a),
        Math.cos(a) * (r + 0.19),
        j % 3 === 0 ? 0xff6543 : 0xffe188,
      ])
    }
  }
  const tree = bake(raw)
  tree.position.z = 11
  scene.add(tree)
  for (const [items, size, material] of [
    [baubles, 0.139, new T.MeshStandardMaterial({ roughness: 0.19, metalness: 0.27 })],
    [bulbs, 0.061, new T.MeshBasicMaterial()],
  ]) {
    const chain = new T.InstancedMesh(new T.SphereGeometry(size, 10, 7), material, items.length)
    items.forEach(([x, y, z, c], i) => {
      chain.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, z))
      chain.setColorAt(i, new T.Color(c))
    })
    tree.add(chain)
  }
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.278 : 0.623,
      a = (tau * i) / 10
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r)
  }
  shape.closePath()
  const star = new T.Mesh(
    new T.ExtrudeGeometry(shape, { depth: 0.12, bevelThickness: 0.05, bevelSize: 0.045, bevelSegments: 2 }),
    new T.MeshStandardMaterial({ color: amber, metalness: 0.23, roughness: 0.33 }),
  )
  star.position.y = 7.51
  tree.add(star)
  for (let j = 0; j < 12; j++) {
    const m = present([red, 0x2886ab, 0x9a2966, amber][j % 4])
    m.rotation.y = (j * tau) / 12
    m.position.set(Math.sin(m.rotation.y) * 1.95, 0, Math.cos(m.rotation.y) * 1.95)
    tree.add(m)
  }
  const glow = new T.PointLight(0xffaf55, 36, 13)
  glow.position.set(0, 3.54, 14.4)
  scene.add(glow)
  const garland = new T.Group()
  garland.userData.outdoors = true
  for (const x of [-16, -4, 7, 27, 31, 45, 59, 73, 87, 101]) {
    for (const z of [-5, 27]) {
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8
        piece(
          garland,
          6141,
          j === 4 ? red : spruce,
          x + 0.221 * Math.cos(a),
          2.73 + 0.22 * Math.sin(a),
          z + (z < 0 ? 0.145 : -0.145),
          0.012,
        ).rotation.x = Math.PI / 2
      }
    }
  }
  scene.add(bake(garland))
  return (lit, time) => {
    glow.intensity = lit ? 82 + 8 * Math.sin(time * 2.7) : 30
    star.material.emissive.set(lit ? 0xffbd3c : 0x5c2a00)
    star.rotation.y = lit ? 0.55 * Math.sin(time * 1.6) : 0
  }
}

export function christmas({ scene, button, t, jump, read, save, say, bells, refresh }) {
  const shine = townTree(scene)
  const key = 'brickside.08.parcels'
  const progress = read(key, 0)
  let stage = Number.isInteger(progress) && progress >= 0 && progress <= 5 ? progress : 0,
    time = 0
  const tree = [t('Weihnachtsbaum', 'Christmas tree'), { x: 0, z: 19.4, yaw: 0, pitch: 0.225 }]
  const stops = [
    tree,
    ['City Park Café', { x: -10, z: -4.24, yaw: 0, pitch: -0.08 }],
    [t('Kajaksteg', 'Kayak dock'), { x: -38, z: 28, yaw: 1.55, pitch: -0.22 }],
    [t('Ponyhof am Zedernweg', 'Cedar Drive ponies'), { x: 104, z: -5.6, yaw: 0, pitch: -0.15 }],
    tree,
    tree,
  ]
  const verbs = t(
    [
      'Geschenke holen',
      'Kakao bringen',
      'Paket abgeben',
      'Äpfel bringen',
      'Stern anzünden',
      'Noch eine Runde',
    ],
    ['Collect gifts', 'Bring cocoa', 'Deliver parcel', 'Bring apples', 'Light the star', 'Play again'],
  )
  const gifts = [
    [-11.3, -5.45],
    [-39.5, 28.76],
    [102.57, -6.8],
  ].map(([x, z], i) => {
    const m = present([red, 0x1389ac, amber][i])
    m.position.set(x, 0, z)
    scene.add(m)
    return m
  })
  const hud = document.createElement('div')
  hud.id = 'parcel'
  document.body.append(hud)
  let local = false,
    previous = ''
  const action = button(hud, '', () => {
    if (!local) {
      jump(stops[stage][1])
      update(0, stops[stage][1], false)
      return
    }
    stage = (stage + 1) % 6
    bells(stage === 5)
    if (!save(key, stage)) say(t('Nur für diese Runde gespeichert', 'Saved for this session only'))
    else if (stage === 5) say(t('Frohe Weihnachten, Deep Cove!', 'Merry Christmas, Deep Cove!'), 5500)
    refresh()
  })
  function update(dt, player, inactive) {
    time += dt
    shine(stage === 5, time)
    gifts.forEach((g, i) => (g.visible = stage > i + 1))
    hud.hidden = inactive
    const [name, p] = stops[stage]
    local =
      stage === 0 || stage >= 4
        ? Math.hypot(player.x, player.z - 11) < 9.7
        : Math.hypot(player.x - p.x, player.z - p.z) < 3
    const label =
      (stage === 5 ? '★ ' : stage === 0 ? '✦ ' : Math.min(stage - 1, 3) + '/3  ·  ') +
      (local ? verbs[stage] : '→ ' + name)
    if (previous !== label) {
      previous = label
      action.textContent = label
      action.setAttribute('aria-label', local ? verbs[stage] : name + ' →')
      action.classList.toggle('here', local)
    }
  }
  return {
    update,
    tree,
    get stage() {
      return stage
    },
  }
}
