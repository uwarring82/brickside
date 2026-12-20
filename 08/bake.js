import * as T from 'three'

// Shared weather inputs for static building materials. Values change only
// with the local clock or a different weather scene.
export const air = {
  grain: { value: null },
  roof: { value: null },
  lights: { value: 0 },
  powder: { value: 0 },
  wet: { value: 0 },
}

export function outdoors(material, geo, glow) {
  // Static town sets use the shared LDraw mesh and a per-material glow.
  // Baked street furniture stores its different light levels per vertex.
  if (geo) geo.setAttribute('litPane', new T.Float32BufferAttribute(glow, 1))
  material.customProgramCacheKey = () => (geo ? 'powder-baked' : 'powder-parts')
  material.onBeforeCompile = (shader) => {
    if (!geo) shader.uniforms.litPane = { value: glow }
    shader.uniforms.roofDepth = air.roof
    shader.uniforms.grain = air.grain
    shader.uniforms.streetLight = air.lights
    shader.uniforms.powder = air.powder
    shader.uniforms.rainFilm = air.wet
    const varyings = 'varying float vLitPane; varying float vUp; varying vec3 vSurface;\n'
    shader.vertexShader =
      varyings +
      (geo ? 'attribute float litPane;\n' : 'uniform float litPane;\n') +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLitPane=litPane;
        vec4 pt=vec4(position,1.);
        vec3 n=normal;
        #ifdef USE_INSTANCING
        pt=instanceMatrix*pt;
        n=mat3(instanceMatrix)*n;
        #endif
        vSurface=(modelMatrix*pt).xyz;
        vUp=normalize(mat3(modelMatrix)*n).y;`,
      )
    shader.fragmentShader =
      varyings +
      'uniform sampler2D roofDepth,grain; uniform float streetLight, powder, rainFilm;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        float upwards=smoothstep(.15,.83,vUp);
        if(powder>0. && upwards>0.){
          vec2 uvSnow=(vSurface.xz-vec2(40.,-8.))*vec2(1./208.,-1./128.)+.5;
          float roof=29.-40.*texture2D(roofDepth,uvSnow).r;
          float exposed=smoothstep(-.18,-.045,vSurface.y-roof);
          float drift=.6*texture2D(grain,vSurface.xz*.005).r+.28*texture2D(grain,vSurface.xz*.036).g+.12*texture2D(grain,vSurface.xz*.27).b;
          float coat=smoothstep(.0,.73,powder+.24*drift-.13)*upwards*exposed;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.88,1.)*(.87+.13*drift),coat*.96);
        }
        diffuseColor.rgb*=1.-rainFilm*upwards*.31;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(1.,.51,.13)*streetLight*vLitPane;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.21,rainFilm*upwards);
        roughnessFactor=mix(roughnessFactor,.87,powder*upwards);`,
        )
  }
}

// Rigid toys share one draw per object. Keep lettering on separate UV-mapped planes.
export function bake(root) {
  const xyz = [],
    normal = [],
    rgb = [],
    faces = [],
    glow = [],
    group = new T.Group()
  const exposed = root.userData.outdoors
  root.updateMatrixWorld(true)
  const v = new T.Vector3(),
    mat = new T.Matrix3()
  root.traverse((m) => {
    if (!m.isMesh) return
    if (m.material.map || m.material.transparent) {
      const copy = m.clone()
      m.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale)
      copy.matrixAutoUpdate = true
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
      if (exposed) glow.push(m.userData.glow || 0)
      if (c) rgb.push(c.getX(i), c.getY(i), c.getZ(i))
      else rgb.push(color.r, color.g, color.b)
    }
    for (let i = 0; i < (index?.count ?? p.count); i++) faces.push(base + (index ? index.getX(i) : i))
  })
  const geo = new T.BufferGeometry()
  for (const [k, d] of Object.entries({ position: xyz, normal, color: rgb }))
    geo.setAttribute(k, new T.Float32BufferAttribute(d, 3))
  geo.setIndex(faces)
  const model = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      side: T.DoubleSide,
      shadowSide: T.BackSide,
    }),
  )
  if (exposed) outdoors(model.material, geo, glow)
  model.castShadow = model.receiveShadow = true
  group.add(model)
  return group
}
