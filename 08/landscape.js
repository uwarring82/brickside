import * as T from 'three'
import './solar.js'
import { air } from './bake.js'
import { bounds } from './layout.js'

const [data, coast] = await Promise.all(
  ['valley', 'shoreline'].map(async (name) =>
    (await fetch(new URL('./' + name + '.json', import.meta.url))).json(),
  ),
)
export const { lat, lon, replay } = data
export const waterLevel = -0.46
const { clamp, lerp, smoothstep, degToRad } = T.MathUtils
const dx = (111320 * Math.cos(degToRad(lat))) / 3600,
  dz = 111132 / 3600

// A radar elevation grid can put islands of noise on open water. Cut the
// inlet at the coastline and keep the forested headlands and real islands.
for (const [r, spans] of coast.water.entries()) {
  const row = data.heights[r]
  for (const [left, right] of spans)
    for (let c = Math.max(0, Math.ceil(left)); c <= right && c < row.length; c++) row[c] = -8
}

// The wharf projects east into Indian Arm. +Z points north and -X east.
// Blend the level play area and quay into the surveyed terrain in metres.
function height(x, z) {
  const col = clamp(data.col0 - x / dx, 0, data.heights[0].length - 1.001)
  const row = clamp(data.row0 - z / dz, 0, data.heights.length - 1.001)
  const c = Math.floor(col),
    r = Math.floor(row)
  const line = (i) => lerp(data.heights[i][c], data.heights[i][c + 1], col - c)
  const h = lerp(line(r), line(r + 1), row - r)
  const d = Math.hypot(Math.min(x, 0) + Math.max(0, x - bounds.right + 50), z - 11)
  const bank = -0.075 + Math.min(0, x + 32.5) * 0.64
  return lerp(Math.max(-8, bank), h, smoothstep(d, 88, 162))
}

function rng() {
  let seed = 8097
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

// A layered fir silhouette. Each branch has shaded undersides and sunlit tips.
function fir(rand) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 512
  const p = canvas.getContext('2d')
  p.fillStyle = '#58432d'
  p.fillRect(124, 54, 8, 458)
  for (let i = 0; i < 270; i++) {
    const t = 1 - i / 270,
      y = 8 + t * 407
    const width = (4 + 114 * t ** 0.81) * (0.32 + rand() * 0.67)
    const s = i % 2 ? 1 : -1
    const drop = width * (0.26 + rand() * 0.43)
    const tone = 23 + rand() * 26 + (1 - t) * 17
    p.lineWidth = 2 + t * 4
    p.beginPath()
    p.moveTo(128, y)
    p.lineTo(128 + s * width, y + drop)
    p.strokeStyle = '#273627'
    p.stroke()
    for (let j = 0; j < 38; j++) {
      const k = rand(),
        x = 128 + s * width * k,
        a = y + drop * k
      const len = (2 + 24 * t) * (0.32 + rand())
      p.fillStyle = 'hsl(' + (119 + rand() * 46) + ',30%,' + (tone + rand() * 13 - 14) + '%)'
      p.beginPath()
      p.moveTo(x, a + 3)
      p.lineTo(x + s * len, a - len * rand())
      p.lineTo(x - s * 3, a - len * 0.39)
      p.fill()
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// Follow the waterline on the actual terrain triangles. One instanced
// mesh supplies the broken rock fringe outside the town's level quay.
function shoreRocks(geo) {
  const rand = rng(),
    stones = []
  const a = new T.Vector3(),
    b = new T.Vector3()
  const at = geo.attributes.position,
    face = geo.index.array
  for (let i = 0; i < face.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      a.fromBufferAttribute(at, face[i + j])
      b.fromBufferAttribute(at, face[i + ((j + 1) % 3)])
      if (a.y > waterLevel || b.y <= waterLevel) continue
      a.lerp(b, (waterLevel - a.y) / (b.y - a.y))
      const d = a.length()
      if (d < 55 || d > 900) continue
      for (let k = 0; k < 5; k++) {
        const radius = Math.min(5, d * 0.023) * (0.3 + rand())
        const rock = new T.Object3D()
        rock.position.copy(a)
        rock.position.x += (rand() - 0.5) * radius * 2.7
        rock.position.z += (rand() - 0.5) * radius * 2.7
        rock.scale.set(radius, radius * (0.35 + rand() * 0.45), radius * 0.83)
        rock.rotation.set(rand() * 0.7, rand() * 6, rand() * 0.45)
        rock.updateMatrix()
        stones.push(rock.matrix)
      }
    }
  }
  const rocks = new T.InstancedMesh(new T.DodecahedronGeometry(1), new T.MeshLambertMaterial(), stones.length)
  stones.forEach((matrix, i) => {
    rocks.setMatrixAt(i, matrix)
    rocks.setColorAt(i, new T.Color(0x48525a).lerp(new T.Color(0xa19986), rand()))
  })
  return rocks
}

function hills(scene) {
  const rand = rng(),
    positions = [],
    colors = [],
    indices = []
  const xs = [],
    zs = []
  for (let x = -6000; x <= 3480;) {
    xs.push(x)
    x += Math.abs(x) <= 120 ? 4 : Math.abs(x) < 720 ? 20 : 60
  }
  for (let z = -6060; z <= 6060;) {
    zs.push(z)
    z += Math.abs(z) <= 120 ? 4 : Math.abs(z) < 720 ? 30 : 60
  }
  for (const [j, z] of zs.entries())
    for (const [i, x] of xs.entries()) {
      const y = height(x, z)
      positions.push(x, y, z)
      const d = Math.hypot(x, z - 11)
      const col = new T.Color(0x73954a).lerp(new T.Color(0x244d43), smoothstep(d, 44, 230))
      if (y < -0.08) col.set(0x585a54)
      col.multiplyScalar(0.82 + 0.22 * rand() + 0.09 * Math.sin(x * 0.02 + z * 0.03))
      colors.push(col.r, col.g, col.b)
      if (i && j) {
        const b = j * xs.length + i,
          a = b - xs.length
        indices.push(a - 1, b - 1, b, a - 1, b, a)
      }
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const soil = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true }))
  soil.receiveShadow = true
  const rocks = shoreRocks(geo)
  scene.add(soil, rocks)
  const trees = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshLambertMaterial({ map: fir(rand), alphaTest: 0.35, side: T.DoubleSide }),
    18000,
  )
  const obj = new T.Object3D()
  let count = 0
  for (let i = 0; i < trees.count; i++) {
    const a = rand() * Math.PI * 2,
      d = 57 + Math.pow(rand(), 1.38) * 2460
    const x = Math.sin(a) * d,
      z = 11 + Math.cos(a) * d,
      y = height(x, z)
    if (
      (z < -28 && z > -71 && Math.abs(x - 104) < 25) ||
      y < -0.1 ||
      (x > -61 && x < bounds.right + 14 && z > -40 && z < 58) ||
      (x < -32 && d < 115)
    )
      continue
    const size = (13 + rand() * 24) * (d < 120 ? 0.72 : 1)
    obj.position.set(x, y + size * 0.38, z)
    obj.scale.set(size * (0.39 + rand() * 0.33), size, 1)
    // Face the nearest stretch of town, including the new inland roads.
    const facing = Math.atan2(clamp(x, 0, bounds.right - 15) - x, 11 - z)
    obj.rotation.y = facing + rand() * 0.6 - 0.3
    obj.updateMatrix()
    trees.setMatrixAt(count, obj.matrix)
    trees.setColorAt(
      count++,
      new T.Color().setHSL(0.3 + rand() * 0.16, 0.22 + rand() * 0.27, 0.23 + rand() * 0.4),
    )
  }
  trees.count = count
  scene.add(trees)
  const frost = { value: 0 }
  for (const mesh of [trees, soil, rocks]) {
    mesh.raycast = () => {}
    mesh.material.onBeforeCompile = (shader) => {
      shader.uniforms.frost = frost
      shader.fragmentShader =
        'uniform float frost;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.78,.92),frost*${mesh !== trees ? '1.' : 'smoothstep(.012,.139,diffuseColor.g)'});`,
        )
    }
    mesh.material.customProgramCacheKey = () => (mesh !== trees ? 'soil' : 'trees')
  }
  return frost
}

const skyShader = `
  varying vec3 dir;
  uniform sampler2D noiseMap;
  uniform float t, cover, glow, daylight;
  uniform vec3 lightDir, horizon;
  float noise(vec2 p){return texture2D(noiseMap,p/256.).r;}
  void main(){
    vec3 n=normalize(dir);
    float h=max(.0,n.y);
    float l=max(0.,dot(n,lightDir));
    vec3 blue=mix(vec3(.39,.71,.95),vec3(.055,.285,.70),sqrt(h));
    vec3 sky=mix(vec3(.009,.021,.063),blue,daylight);
    sky=mix(sky, vec3(.91,.34,.12),glow*pow(1.-h,3.)*(.25+.75*l));
    // A fixed star field and stylised moon, behind the moving cloud layer.
    vec2 field=n.xz/(1.+h)*230.;
    vec2 cell=floor(field);
    float seed=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
    float star=smoothstep(.979,1.,seed)*(1.-smoothstep(.0,.21,length(fract(field)-.5)));
    float moon=distance(n,normalize(vec3(-1.,.345,.035)));
    sky+=(1.-daylight)*vec3(.77,.85,1.)*(star+.19*exp(-moon*10.)+1.-smoothstep(.020,.022,moon));
    vec2 p=n.xz/(h+.055)*1.8 + vec2(t*.012,0.);
    float f=.50*noise(p)+.25*noise(p*2.15)+.15*noise(p*4.86)+.07*noise(p*11.1)+.03*noise(p*24.3);
    float cloud=smoothstep(.66-.55*cover, .78-.48*cover,f);
    vec3 warm=mix(vec3(1.,.98,.93),vec3(1.,.57,.26),glow);
    vec3 clouds=mix(warm,vec3(.28,.37,.45),smoothstep(.40,.74,f)*.55+cover*.43);
    sky=mix(sky,clouds*(.07+.93*daylight),cloud);
    sky+=warm*(.34*pow(l,13.)+1.6*pow(l,410.)+5.*smoothstep(.99989,.99995,l))*(1.-cover)*daylight;
    sky=mix(horizon,sky,smoothstep(.0,.24,h));
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
  }`

const inletShader = `
  varying vec3 pos;
  varying vec4 clip;
  uniform sampler2D mirror, noiseMap;
  uniform float t, wind, daylight, cover;
  uniform vec3 lightDir, horizon;
  void main(){
    vec3 eye=normalize(cameraPosition-pos);
    float d=distance(cameraPosition,pos);
    vec2 q=pos.xz*.011;
    float wave=texture2D(noiseMap,q*vec2(.55,2.)+vec2(t*.013,.0)).r-.5;
    wave+=texture2D(noiseMap,q*vec2(2.2,5.3)-vec2(.01,t*.023)).g*.36-.18;
    wave*= (.44+wind*.04)/(1.+d*.009);
    vec2 uv=clip.xy/clip.w*.5+.5;
    uv.y=1.-uv.y;
    uv+=wave*vec2(.019,.10);
    vec3 reflection=texture2D(mirror,clamp(uv,.001,.999)).rgb;
    float fresnel=pow(1.-abs(eye.y),3.);
    vec3 base=mix(vec3(.016,.09,.13),vec3(.015,.245,.238),exp(-d*.037));
    vec3 water=mix(base*(.17+.83*daylight),reflection,.16+.66*fresnel);
    vec3 normal=normalize(vec3(wave*.37,1.,wave*.58));
    float spec=pow(max(0.,dot(reflect(-eye,normal),lightDir)),550.);
    water+=vec3(1.,.82,.48)*spec*daylight*(1.-cover)*3.;
    water+=vec3(.07,.14,.15)*wave*daylight;
    gl_FragColor=vec4(mix(water,horizon,smoothstep(280.,2700.,d)*.65),1.);
    #include <colorspace_fragment>
  }`

export function landscape(scene, renderer, sheltered) {
  const frost = hills(scene)
  const rand = rng()
  const pixels = Uint8Array.from({ length: 256 * 256 * 4 }, () => Math.floor(rand() * 256))
  const noise = new T.DataTexture(pixels, 256, 256)
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.generateMipmaps = true
  noise.minFilter = T.LinearMipmapLinearFilter
  noise.magFilter = T.LinearFilter
  noise.needsUpdate = true
  air.grain.value = noise
  scene.fog = new T.FogExp2(0xcfe3ef, 0.00087)
  const sun = new T.DirectionalLight(),
    ambient = new T.HemisphereLight()
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 260 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00012
  sun.shadow.normalBias = 0.022
  sun.target.position.set(44, 0, 11)
  scene.add(sun, sun.target, ambient)
  // The promenade lamp gives the team a little warm fill after sunset.
  const lantern = new T.PointLight(0xffcb7a, 0, 10)
  lantern.position.set(-30, 3.8, 15.2)
  const wharfLight = new T.PointLight(0xffc97a, 0, 9)
  wharfLight.position.set(-49, 2.4, 11)
  scene.add(lantern, wharfLight)
  const target = new T.WebGLRenderTarget(768, 448)
  const reflected = new T.PerspectiveCamera()
  const uniforms = {
    t: { value: 0 },
    wind: { value: 0 },
    cover: { value: 0 },
    glow: { value: 0 },
    daylight: { value: 1 },
    lightDir: { value: new T.Vector3() },
    horizon: { value: scene.fog.color },
    noiseMap: { value: noise },
    mirror: { value: target.texture },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(9100, 32, 20),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      fragmentShader: skyShader,
      vertexShader:
        'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    }),
  )
  const inlet = new T.Mesh(
    new T.PlaneGeometry(12600, 12600).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms,
      fragmentShader: inletShader,
      vertexShader: `varying vec3 pos; varying vec4 clip;
      void main(){pos=(modelMatrix*vec4(position,1.)).xyz; clip=projectionMatrix*viewMatrix*vec4(pos,1.);gl_Position=clip;}`,
    }),
  )
  inlet.position.y = waterLevel
  sky.renderOrder = 10
  // Keep the sky and weather out of the crew's picking ray.
  sky.raycast = () => {}
  scene.add(sky, inlet)
  const drops = new T.BufferGeometry()
  const coords = Float32Array.from({ length: 1600 * 6 }, () => rand() * 32 - 16)
  const positions = new T.BufferAttribute(coords, 3)
  drops.setAttribute('position', positions)
  const rain = new T.LineSegments(
    drops,
    new T.LineBasicMaterial({ color: 0xc2dcf6, transparent: true, opacity: 0.41, depthWrite: false }),
  )
  const snow = new T.Points(
    drops,
    new T.PointsMaterial({
      color: 0xffffff,
      size: 0.055,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    }),
  )
  snow.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_particle_fragment>',
      `diffuseColor.a*=1.-smoothstep(.20,.5,length(gl_PointCoord-vec2(.5)));`,
    )
  }
  for (const m of [rain, snow]) {
    m.raycast = () => {}
    m.frustumCulled = false
    scene.add(m)
  }
  // A top-down depth pass excludes covered studs and sheltered pavement.
  // Cache it between scene edits. Near plane is at world y=29.
  const overhead = new T.OrthographicCamera(-104, 104, 64, -64, 1, 41)
  overhead.position.set(40, 30, -8)
  overhead.rotation.x = -Math.PI / 2
  const depth = new T.MeshDepthMaterial({ side: T.DoubleSide })
  let roof,
    remap = true,
    shadowTime = 0
  function mapRoof() {
    if (!roof) {
      roof = new T.WebGLRenderTarget(2048, 1280)
      air.roof.value = roof.depthTexture = new T.DepthTexture(2048, 1280)
    }
    const hidden = scene.children.filter(
      (m) => m.visible && (m.userData.mobile || m === sky || m === snow || m === rain || m === inlet),
    )
    hidden.forEach((m) => (m.visible = false))
    scene.overrideMaterial = depth
    renderer.setRenderTarget(roof)
    renderer.render(scene, overhead)
    renderer.setRenderTarget(null)
    scene.overrideMaterial = null
    hidden.forEach((m) => (m.visible = true))
    remap = false
  }
  let weather,
    refresh = true,
    lastReflection = -10
  function apply(w) {
    weather = w
    const instant = new Date(w.time)
    // Keep an out-of-range system clock from breaking the game. Earth
    // Twin covers 2000–2030. Reuse a leap year's path outside that span.
    if (instant.getUTCFullYear() < 2000 || instant.getUTCFullYear() > 2030) instant.setUTCFullYear(2028)
    const { alt, az } = Solar.local(Solar.at(+instant), lat, lon)
    const angle = degToRad(alt),
      a = degToRad(az)
    const daylight = smoothstep(alt, -7, 8)
    const glow = (1 - smoothstep(alt, 1, 24)) * smoothstep(alt, -10, 0)
    const cover = w.clouds / 100
    uniforms.glow.value = glow
    uniforms.daylight.value = daylight
    uniforms.cover.value = cover
    uniforms.wind.value = w.wind
    uniforms.lightDir.value.set(
      -Math.sin(a) * Math.cos(angle),
      Math.sin(angle),
      Math.cos(a) * Math.cos(angle),
    )
    sun.position.copy(uniforms.lightDir.value).multiplyScalar(125).add(sun.target.position)
    sun.color.set(0xfff1d2).lerp(new T.Color(0xff9958), glow)
    sun.intensity = 2.47 * (1 - cover ** 2) * smoothstep(alt, -1, 9)
    ambient.color.set(0xc7e4ff).lerp(new T.Color(0x829adf), 1 - daylight)
    ambient.groundColor.set(0xffdfcb).lerp(new T.Color(0x7688bd), 1 - daylight)
    ambient.intensity = 1.02 + daylight * (0.76 + cover * 0.34)
    scene.fog.color
      .set(0xc4e4f2)
      .lerp(new T.Color(0xffbd89), glow)
      .lerp(new T.Color(0xb5c4d2), cover)
      .lerp(new T.Color(0x233555), 1 - daylight)
    scene.fog.density =
      0.00021 + 0.00047 * cover + 0.0015 * Math.min(2, w.precipitation) + (w.fog ? 0.013 : 0)
    if (!w.snow) frost.value = air.powder.value = 0
    else if (!air.powder.value) {
      air.powder.value = frost.value = 0.37
      remap = true
    }
    air.lights.value = w.christmas ? 1 : 1 - smoothstep(alt, 0, 13)
    lantern.intensity = air.lights.value * 23
    wharfLight.intensity = air.lights.value * 10
    air.wet.value = w.snow ? 0 : Math.min(1, w.precipitation)
    renderer.shadowMap.needsUpdate = true
    refresh = true
    return alt
  }
  function update(camera, dt, moved, dynamic) {
    if (weather.snow) {
      if (remap) mapRoof()
      frost.value = air.powder.value = Math.min(1, air.powder.value + dt * 0.058)
    }
    shadowTime += dt
    const focus = sun.target.position
    if (Math.hypot(focus.x - camera.position.x, focus.z - camera.position.z) > 11) {
      focus.set(Math.round(camera.position.x / 8) * 8, 0, Math.round(camera.position.z / 8) * 8)
      sun.position.copy(uniforms.lightDir.value).multiplyScalar(125).add(focus)
      renderer.shadowMap.needsUpdate = true
    }
    if (dynamic && shadowTime >= 1 / 15) {
      renderer.shadowMap.needsUpdate = true
      shadowTime = 0
    }
    dt = Math.min(0.1, dt)
    uniforms.t.value += dt * (0.5 + weather.wind * 0.07)
    sky.position.copy(camera.position)
    const inside = sheltered(camera.position.x, camera.position.z)
    const wet = weather.precipitation > 0 && !inside
    if (wet) {
      const count = Math.floor(320 + Math.min(1, weather.precipitation / 2) * 1280)
      drops.setDrawRange(0, 2 * count)
      const length = weather.snow ? 0.001 : 0.29
      const v = weather.snow ? 1.4 : 11
      for (let i = 0; i < count * 6; i += 6) {
        coords[i] += dt * weather.wind * 0.13
        if (coords[i] > 16) coords[i] -= 32
        coords[i + 1] -= dt * v
        if (coords[i + 1] < -2) coords[i + 1] += 17
        coords[i + 3] = coords[i] - length * weather.wind * 0.012
        coords[i + 4] = coords[i + 1] + length
        coords[i + 5] = coords[i + 2]
      }
      positions.needsUpdate = true
      rain.position.copy(camera.position)
      snow.position.copy(camera.position)
    }
    // Mirror the viewing direction about the inlet. Reverse vertical screen
    // coordinates in the water shader and skip recursive reflections.
    if (camera.position.x < 0 && (moved || refresh || uniforms.t.value - lastReflection > 0.15)) {
      reflected.copy(camera)
      reflected.position.y = 2 * waterLevel - camera.position.y
      reflected.rotation.set(-camera.rotation.x, camera.rotation.y, 0, 'YXZ')
      inlet.visible = rain.visible = snow.visible = false
      sky.position.copy(reflected.position)
      renderer.setRenderTarget(target)
      renderer.render(scene, reflected)
      renderer.setRenderTarget(null)
      inlet.visible = true
      sky.position.copy(camera.position)
      refresh = false
      lastReflection = uniforms.t.value
    }
    rain.visible = wet && !weather.snow
    snow.visible = wet && !!weather.snow
  }
  return {
    apply,
    update,
    invalidate() {
      remap = true
    },
  }
}
