// Render the actual local models onto transparent button thumbnails.
// Run with the static Brickside server at the supplied loopback port.
const { chromium } = require('playwright')
const { writeFile } = require('node:fs/promises')
const { join } = require('node:path')
async function run() {
  const port = Number(process.argv[2] || 8125)
  const version = ['07', '08'].includes(process.argv[3]) ? process.argv[3] : '05'
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage()
    const base = 'http://127.0.0.1:' + port + '/' + version + '/'
    await page.route(base + 'render.html', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<script type="importmap">{"imports":{"three":"../lib/three-r160.js"}}</script><body></body>',
      }),
    )
    await page.goto(base + 'render.html')
    const images = await page.evaluate(async () => {
      const T = await import('three')
      const { friends, numbered } = await import('./plans.js')
      const { assembly, prepare } = await import('./assembly.js')
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
      renderer.setSize(180, 144)
      const scene = new T.Scene(),
        camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 100)
      const sun = new T.DirectionalLight(0xffefda, 2.1)
      sun.position.set(-4, 7, 5)
      scene.add(sun, new T.HemisphereLight(0xfffaff, 0xffeee6, 1.8))
      const results = {}
      for (const id of numbered ?? friends) {
        if (
          location.pathname.startsWith('/08/') &&
          ![
            '3183',
            '3186',
            '3187',
            '3933',
            '3934',
            '3935',
            '3936',
            '3937',
            '3938',
            '3939',
            '3942',
            '40138',
            '561412',
          ].includes(id)
        )
          continue

        if (location.pathname.startsWith('/07/') && !['3316', '3188', '3063'].includes(id)) continue
        await prepare(id)
        const { model } = assembly(id)
        scene.add(model)
        const centre = new T.Box3().setFromObject(model).getCenter(new T.Vector3())
        camera.position.set(6, 9, 18).add(centre)
        camera.lookAt(centre)
        camera.updateMatrixWorld()
        const bounds = new T.Box3(),
          matrix = new T.Matrix4(),
          point = new T.Vector3()
        for (const mesh of model.children) {
          const attr = mesh.geometry.attributes.position
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, matrix)
            matrix.premultiply(camera.matrixWorldInverse)
            for (let j = 0; j < attr.count; j++)
              bounds.expandByPoint(point.fromBufferAttribute(attr, j).applyMatrix4(matrix))
          }
        }
        const mid = bounds.getCenter(new T.Vector3()),
          span = bounds.getSize(new T.Vector3())
        const half = 0.52 * Math.max(span.x / 1.25, span.y)
        camera.left = mid.x - 1.25 * half
        camera.right = mid.x + 1.25 * half
        camera.top = mid.y + half
        camera.bottom = mid.y - half
        camera.updateProjectionMatrix()
        renderer.render(scene, camera)
        results[id] = renderer.domElement.toDataURL('image/png').split(',')[1]
        scene.remove(model)
      }
      return results
    })
    for (const [id, png] of Object.entries(images)) {
      if (!/^\d{4,6}$/.test(id)) throw Error('Invalid set number')
      await writeFile(join(__dirname, '..', version, 'kit-' + id + '.png'), Buffer.from(png, 'base64'))
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
