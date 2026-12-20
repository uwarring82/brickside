// npm i --no-save playwright && npx playwright install chromium
// node --test tests/play.mjs
// To use a local browser, set CHROMIUM_PATH to its executable.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const mime = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  woff2: 'font/woff2',
  json: 'application/json',
  mp3: 'audio/mpeg',
  png: 'image/png',
}
const server = createServer(async (req, res) => {
  // Serve just the static game files, even when invoked from outside the repo.
  const path = req.url.replace(/\/$/, '/index.html')
  const match = /^\/(?:01|02|03|04\/audio|05|06|07|08|lib)\/[\w.-]+\.(html|js|css|woff2|json|mp3|png)$/.exec(
    path,
  )
  if (match) {
    try {
      const file = await readFile(new URL('..' + path, import.meta.url))
      res.writeHead(200, { 'Content-Type': mime[match[1]] }).end(file)
      return
    } catch (e) {
      console.error(e.message)
    }
  }
  res.writeHead(404).end()
})

let browser, origin
before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  origin = 'http://127.0.0.1:' + server.address().port
})
after(async () => {
  await browser?.close()
  server.close()
})

for (const mobile of [false, true]) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1100, height: 720 }
  test(mobile ? 'Phone · touch and joystick' : 'Desktop · buttons and keyboard', async (t) => {
    const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile })
    t.after(() => page.close())
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('response', (r) => {
      if (!r.ok()) errors.push(r.status() + ' ' + r.url())
    })
    const button = (name) => page.getByRole('button', { name, exact: true })
    const choose = (name) => (mobile ? button(name).tap() : button(name).click())
    const arrive = (name) => page.locator('#location').getByText(name, { exact: true }).waitFor()
    const ready = (lang) => page.locator('html[lang="' + lang + '"] #world[data-ready="true"]').waitFor()
    const cdp = mobile ? await page.context().newCDPSession(page) : null

    // Hold actual input until the scene responds. The joystick works by pointer capture.
    async function forward(until) {
      if (mobile) {
        const { x, y, width, height } = await page.locator('#pad').boundingBox()
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: x + width / 2, y: y + height * 0.18 }],
        })
      } else await page.keyboard.down('w')
      try {
        await until()
      } finally {
        if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        else await page.keyboard.up('w')
      }
    }

    await page.goto(origin + '/01/')
    await ready('de')
    await choose('Hilfe')
    await choose('English')
    await ready('en')
    if (mobile) await choose('Town map')
    else await page.keyboard.press('m')
    await choose('Duck pond')
    await arrive('Duck pond')
    await choose('Town map')
    await choose('Bakery')
    await arrive('High Street')
    await forward(() => arrive('Bakery'))

    await page.goto(origin + '/02/')
    await ready('en')
    const portrait = page.locator('nav img')
    const beforeStyle = await portrait.getAttribute('src')
    await choose('My look')
    const style = ['Curls', 'Hair 4', 'Skin 3', 'Top 2', 'Pants 6']
    for (const option of style) await choose(option)
    await choose('That’s me!')
    assert.notEqual(await portrait.getAttribute('src'), beforeStyle)
    await page.reload()
    await ready('en')
    await choose('My look')
    for (const option of style) assert.equal(await button(option).getAttribute('aria-pressed'), 'true')
    await choose('That’s me!')

    for (const ride of ['Bicycle', 'Scooter', 'Car']) {
      await choose('Garage')
      await choose(ride)
      await choose('Gold')
      await choose('Take a ride')
      await button('Park').waitFor()
      if (mobile) await choose('Park')
      else await page.keyboard.press('p')
      await button('Get on').waitFor()
      if (mobile) await choose('Get on')
      else await page.keyboard.press('p')
      await button('Park').waitFor()
      if (ride === 'Car') {
        // Heading west from High Street, the car must reach the pond under its own power.
        await forward(() => arrive('Duck pond'))
      }
      await choose('Park')
    }
    await choose('Town map')
    await choose('Playground')
    await arrive('City park')
    assert.equal(await button('Get on').isVisible(), false)
    assert.deepEqual(errors, [])
  })
}

test('Public workshop · tap the worker, change the design and build only on approval', async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 812 },
    hasTouch: true,
    isMobile: true,
  })
  t.after(() => page.close())
  const requests = [],
    errors = []
  page.on('request', (req) => requests.push([req.method(), req.url()]))
  page.on('pageerror', (err) => errors.push(err.message))
  const tap = async (name) => page.getByRole('button', { name, exact: true }).tap()
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('brickside.03.town')))
  await page.goto(origin + '/03/')
  await page.waitForSelector('[data-ready]')
  await page.touchscreen.tap(84, 472)
  await page.getByText('Bo · Baumeister').waitFor({ timeout: 5000 })
  await page.locator('textarea').fill('Ich möchte einen gelben Blumengarten im Park. Ja, so bauen!')
  await tap('Idee notieren')
  await tap('Notizbuch')
  assert.match(await page.locator('.memo').textContent(), /Blumengarten/)
  await tap('Zum Bauteam')
  await tap('Bauplan ansehen')
  assert.deepEqual((await state()).draft, { kind: 'garden', color: 'gold', lot: 2 })
  assert.deepEqual((await state()).plots, [null, null, null])
  await tap('Verwerfen')
  await tap('Musikbühne')
  await tap('Bauplan ansehen')
  await tap('Pink')
  await tap('Ostplatz')
  assert.deepEqual((await state()).plots, [null, null, null])
  await tap('Ja, so bauen!')
  assert.deepEqual((await state()).plots[1], { kind: 'stage', color: 'pink', lot: 1 })
  await page.reload()
  await page.waitForSelector('[data-ready]')
  await tap('Stadtplan')
  await tap('Musikbühne · Ostplatz')
  await tap('Hilfe')
  await tap('English')
  await page.waitForSelector('[lang="en"] [data-ready]')
  await tap('Builders')
  await tap('Talk to Mila')
  await tap('Notebook')
  assert.equal(await page.locator('.memo').count(), 0)
  assert.equal(await page.getByText('Music stage · Pink · East Square').count(), 1)
  assert.ok(
    requests.every(([m, url]) => m === 'GET' && url.startsWith(origin + '/') && !url.includes('/api/')),
  )
  assert.deepEqual(errors, [])
})

test('05 · Deep Cove crew, map, weather, rides and independent save', async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  t.after(() => page.close())
  const errors = [],
    external = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('request', (r) => {
    if (!r.url().startsWith(origin + '/')) external.push(r.url())
  })
  const tap = (name) => page.getByRole('button', { name, exact: true }).tap()
  const old = JSON.stringify({ plots: [null, null, { kind: 'garden', color: 'pink', lot: 2 }] })
  await page.addInitScript((record) => {
    // Listen only to this page's graph, without changing device volume.
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (...args) {
      if (args[0] === this.context.destination) {
        window.meter = this.context.createAnalyser()
        connect.call(this, window.meter)
      }
      return connect.apply(this, args)
    }
    if (!localStorage.getItem('brickside.04.town')) localStorage.setItem('brickside.04.town', record)
  }, old)
  await page.goto(origin + '/05/')
  await page.waitForSelector('[data-ready]')
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('brickside.05.town')))
  assert.equal((await state()).plots[2].kind, 'garden')
  await page.touchscreen.tap(141, 453)
  await page.getByText('Bo · Baumeister').waitFor({ timeout: 6000 })
  await tap('Musikbühne')
  await tap('Bauplan ansehen')
  await tap('Ostplatz')
  await tap('Ja, so bauen!')
  assert.equal((await state()).plots[1].kind, 'stage')
  assert.equal(await page.evaluate(() => localStorage.getItem('brickside.04.town')), old)
  await tap('Stadtplan')
  await tap('Panorama Park')
  await page.locator('#location').getByText('Panorama Park').waitFor()
  await tap('Stadtplan')
  await tap('Kajaksteg')
  await page.locator('#location').getByText('Deep Cove').waitFor()
  await tap('Stadtplan')
  await tap('Gallant Wharf')
  await page.locator('#location').getByText('Deep Cove').waitFor()
  await page.waitForFunction(
    () => {
      if (!window.meter) return false
      const signal = new Float32Array(window.meter.fftSize)
      window.meter.getFloatTimeDomainData(signal)
      return signal.some((sample) => Math.abs(sample) > 0.001)
    },
    null,
    { timeout: 8000 },
  )
  await tap('Umgebungsgeräusche')
  await page.waitForFunction(() => window.meter.context.state === 'suspended')
  assert.equal(await page.evaluate(() => localStorage.getItem('brickside.05.ambience')), 'false')
  await tap('Umgebungsgeräusche')
  await page.waitForFunction(() => window.meter.context.state === 'running')
  assert.equal(await page.locator('#weather').getAttribute('data-mode'), 'local')
  for (const [label, mode, time] of [
    ['Regen', 'rain', '12:00'],
    ['Schnee', 'snow', '13:00'],
    ['Abendrot', 'dusk', '20:56'],
    ['Nacht', 'night', '23:35'],
    ['Sonne', 'sun', '13:00'],
  ]) {
    await tap('Wetter in Deep Cove')
    await tap(label)
    assert.equal(await page.locator('#weather').getAttribute('data-mode'), mode)
    assert.equal(await page.locator('#weather time').textContent(), time)
  }
  await tap('Wetter in Deep Cove')
  await page.getByRole('slider').fill('0')
  assert.match(await page.locator('.conditions').textContent(), /14.*2026.*00:00.*Sonnenhöhe -/)
  await page.getByRole('slider').fill('13')
  assert.match(await page.locator('.conditions').textContent(), /13:00.*Sonnenhöhe 6[0-9]°/)
  await page.getByRole('slider').fill('8')
  await page.locator('.archive button').tap()
  assert.match(await page.locator('#weather').textContent(), /18 °C.*08:00.*Archiv/)
  assert.deepEqual(external, [])
  // A stale response must leave the archive intact. No location permission or network required.
  let stamp = 0
  await page.route('https://api.open-meteo.com/**', (r) =>
    r.fulfill({
      json: {
        current: {
          time: stamp,
          temperature_2m: 14,
          cloud_cover: 30,
          wind_speed_10m: 7,
          precipitation: 0,
          snowfall: 0,
          weather_code: 2,
        },
      },
    }),
  )
  await tap('Wetter in Deep Cove')
  await tap('Wetter jetzt laden')
  await page.getByText(/Kein aktuelles Wetter/).waitFor()
  assert.equal(await page.locator('#weather').getAttribute('data-mode'), 'replay')
  stamp = Math.floor(Date.now() / 1000)
  await tap('Wetter jetzt laden')
  await page.locator('#weather[data-mode="now"]').waitFor()
  assert.match(await page.locator('#weather').textContent(), /14 °C/)
  assert.equal(external.length, 2)
  assert.equal(new URL(external[0]).searchParams.get('latitude'), '49.3267')
  assert.equal(new URL(external[0]).searchParams.get('longitude'), '-122.949')
  await tap('Wetter in Deep Cove')
  await tap('Ortszeit')
  assert.equal(await page.locator('#weather').getAttribute('data-mode'), 'local')
  for (const ride of ['Fahrrad', 'Roller', 'Cabrio']) {
    await tap('Garage')
    await tap(ride)
    await tap('Losfahren')
    if (ride === 'Fahrrad') {
      await tap('Kamera wechseln')
      assert.equal(await page.evaluate(() => localStorage.getItem('brickside.05.outside')), 'false')
      await page.keyboard.press('c')
      assert.equal(await page.evaluate(() => localStorage.getItem('brickside.05.outside')), 'true')
    }
    await tap('Parken')
    await tap('Einsteigen')
    await tap('Parken')
  }
  assert.deepEqual(errors, [])
})

test('05 · indexed part geometry, elevation tile and weather coverage', async () => {
  const load = async (name) => JSON.parse(await readFile(new URL('../05/' + name + '.json', import.meta.url)))
  const { parts, car, palette, rides } = await load('parts')
  for (const name of [
    '92198p16',
    '92198p10',
    '92198p11',
    '92253p06',
    '100937p06',
    '92241p0m',
    '4719',
    '15396',
    '2807',
    '59895',
    '18977',
    '3828',
    '3471',
    '3034',
    '29110',
    '31990',
    '30374',
  ])
    assert.ok(parts[name])
  for (const [name, color, ...transform] of [...car, ...rides.bike, ...rides.scooter]) {
    assert.ok(parts[name] && (color === 16 || palette[color]))
    assert.equal(transform.length, 12)
  }
  for (const [vertices, indices] of Object.values(parts)) {
    assert.equal(vertices.length % 7, 0)
    assert.equal(indices.length % 3, 0)
    assert.ok(vertices.every(Number.isFinite))
    assert.ok(indices.every((i) => i >= 0 && i < vertices.length / 7))
  }
  const { heights, replay, lat, lon, row0, col0, provider } = await load('valley')
  const { water, row, col } = await load('shoreline')
  assert.equal(lat, 49.3267)
  assert.equal(lon, -122.949)
  assert.equal(heights.length, 401)
  assert.ok(heights.every((line) => line.length === 481 && line.every((v) => v > -200 && v < 1400)))
  assert.ok(
    Math.abs((50 - lat) * 3600 - row - row0) < 1e-6 && Math.abs((lon + 123) * 3600 - col - col0) < 1e-6,
  )
  assert.equal(water.length, heights.length)
  const [cove, arm] = water[Math.round(row0)]
  assert.ok(cove[0] > col0 && cove[0] < col0 + 5 && cove[1] > col0 + 95 && arm[0] > cove[1])
  assert.equal(provider, 'gem_hrdps_continental')
  assert.equal(replay.length, 24)
  for (const [i, sample] of replay.entries()) {
    assert.equal(Date.parse(sample.time), Date.UTC(2026, 6, 14, i + 7))
    assert.ok([sample.wind, sample.temperature, sample.clouds, sample.precipitation].every(Number.isFinite))
  }
})

test('05 · Friends gallery, one brick at a time, pause, reload, replacement and undo', async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  t.after(() => page.close())
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  const tap = (name) => page.getByRole('button', { name, exact: true }).tap()
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('brickside.05.town')))
  const progress = () => page.locator('.build progress').evaluate((m) => m.value)
  await page.goto(origin + '/05/')
  await page.waitForSelector('[data-ready]')
  await tap('Bauteam')
  await tap('LEGO Friends')
  await page.waitForFunction(
    () =>
      document.querySelectorAll('.kits img').length === 8 &&
      Array.from(document.querySelectorAll('.kits img')).every((img) => img.naturalWidth > 0),
  )
  await tap('Planschbecken 3931')
  await tap('Bauplan ansehen')
  await page.getByText('39 Teile · Stein für Stein').waitFor()
  assert.equal((await state()).plots[0], null)
  await tap('Ja, so bauen!')
  await tap('Pause')
  const before = await progress()
  await tap('Ein Stein')
  assert.equal(await progress(), before + 1)
  await tap('Bautempo')
  await page.reload()
  await page.waitForSelector('[data-ready]')
  await page.getByRole('button', { name: 'Weiter', exact: true }).waitFor()
  assert.equal(await progress(), before + 1)
  assert.equal(await page.getByRole('button', { name: 'Bautempo' }).textContent(), '4×')
  assert.deepEqual((await state()).plots[0], { kind: '3931', color: 'original', lot: 0 })
  await tap('Bauteam')
  await tap('LEGO Friends')
  await tap('City Park Café 3061')
  await tap('Bauplan ansehen')
  await tap('Westplatz')
  await tap('Ja, ersetzen und bauen')
  await tap('Pause')
  assert.equal(await page.locator('.build').count(), 1)
  assert.equal(await page.locator('.build progress').getAttribute('max'), '244')
  await tap('Bauteam')
  await tap('Rückgängig')
  await tap('Ja, rückgängig machen')
  assert.equal((await state()).plots[0].kind, '3931')
  assert.equal(await page.locator('.build').count(), 0)
  assert.deepEqual(errors, [])
})

test('05 · Deep Cove follows a winter midnight in BC regardless of device zone', async (t) => {
  const page = await browser.newPage({ timezoneId: 'Europe/Berlin', reducedMotion: 'reduce' })
  t.after(() => page.close())
  await page.clock.setFixedTime(new Date('2026-12-19T06:59:30Z'))
  await page.goto(origin + '/05/')
  await page.waitForSelector('[data-ready]')
  const clock = page.locator('#weather time')
  assert.equal(await clock.textContent(), '23:59')
  await page.locator('#weather').click()
  assert.match(await page.locator('.conditions').textContent(), /18.*2026.*23:59.*Sonnenhöhe -/)
  await page.clock.setFixedTime(new Date('2026-12-19T07:00:10Z'))
  await page.waitForFunction(() => document.querySelector('#weather time').textContent === '00:00')
  assert.match(await page.locator('.conditions').textContent(), /19.*2026.*00:00.*Sonnenhöhe -/)
  await page.clock.setFixedTime(new Date('2026-12-19T20:00:00Z'))
  await page.waitForFunction(() => document.querySelector('#weather time').textContent === '13:00')
  assert.match(await page.locator('.conditions').textContent(), /Sonnenhöhe 1[0-9]°/)
})

test('05 · Friends streets, walkable doors and numbered plots through the far end of the loop', async (t) => {
  const page = await browser.newPage({ viewport: { width: 1250, height: 755 }, reducedMotion: 'reduce' })
  t.after(() => page.close())
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const tap = (name) => page.getByRole('button', { name, exact: true }).click()
  await page.goto(origin + '/05/')
  await page.waitForSelector('[data-ready]')
  const scene = await page.evaluate(async () => {
    const T = await import('three')
    const { town } = await import('./town.js')
    const { sites, clearAt, siteView, junctions, streets } = await import('./layout.js')
    const scene = new T.Scene()
    const { walls, places, signs } = await town(scene)
    const blocked = []
    const check = (x, z, r = 0.29) => {
      if (!clearAt(walls, x, z, r)) blocked.push([x, z])
    }
    // Clear the entire centreline, including the two new junctions,
    // with an envelope covering a car at any steering angle.
    for (const z of streets) for (let x = junctions[0]; x <= junctions.at(-1); x += 0.5) check(x, z, 1.9)
    for (const x of junctions) for (let z = 0; z <= 22; z += 0.5) check(x, z, 1.9)
    for (const [i, [x, z, face]] of sites.entries()) {
      for (const portrait of [true, false]) {
        const v = siteView(i, portrait)
        check(v.x, v.z)
      }
      for (let g = 0; g <= 11; g += 0.5) check(x, z + g * face)
    }
    // Paths through the house and café thresholds, including the door handles.
    for (const [x, z] of [
      [-19.503, -11.686],
      [-8.496, -11.095],
    ]) {
      for (let offset = -0.3; offset < 7; offset += 0.1) check(x, z + offset)
    }
    const models = places.map((p) => scene.getObjectByName('LEGO Friends ' + p.id).levels[0].object)
    const pieces = models.flatMap((m) => m.children).reduce((sum, m) => sum + m.count, 0)
    return { blocked, pieces, signs: signs.length }
  })
  assert.deepEqual(scene, { blocked: [], pieces: 2757, signs: 12 })
  await tap('Stadtplan')
  await page.getByText('Bauplätze · 12 frei').waitFor()
  await tap('Reitcamp')
  await page.locator('#location').getByText('Reitcamp').waitFor()
  await tap('Stadtplan')
  await tap('Waldweg 5 · frei')
  await page.locator('#location').getByText('Waldweg 5').waitFor()
  await page.mouse.click(1000, 505)
  await page.locator('.draft').getByText('Waldweg 5').waitFor({ timeout: 6000 })
  await tap('Eisdiele')
  await tap('Bauplan ansehen')
  assert.equal(await page.locator('.lot-choice button').count(), 12)
  assert.equal(await page.locator('.lot-choice [aria-pressed=true]').textContent(), 'Waldweg 5')
  await tap('Ja, so bauen!')
  await tap('Pause')
  await page.reload()
  await page.waitForSelector('[data-ready]')
  await tap('Stadtplan')
  await page.getByText('Bauplätze · 11 frei').waitFor()
  await tap('Eisdiele · Waldweg 5')
  await tap('Bauteam')
  await tap('Rückgängig')
  await tap('Ja, rückgängig machen')
  await tap('Stadtplan')
  await page.getByText('Bauplätze · 12 frei').waitFor()
  await tap('Ahornweg 3 · frei')
  await tap('Bauteam')
  await page.locator('.draft').getByText('Ahornweg 3').waitFor({ timeout: 6000 })
  assert.deepEqual(errors, [])
})

test('06 · touch building, separate saves, weather, playground and launch', async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  t.after(() => page.close())
  page.setDefaultTimeout(75000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const tap = (name) => page.getByRole('button', { name, exact: true }).tap()
  const ready = () => page.waitForSelector('[data-ready]')
  const lot = async () => {
    await tap('Stadtplan')
    await page.locator('button[data-lot="12"]').tap()
    await tap('Selbst bauen')
  }
  const state = () => page.evaluate(() => JSON.parse(localStorage['brickside.06.town']).plots)
  await page.addInitScript(() => {
    localStorage['brickside.05.town'] = JSON.stringify({ plots: [{ lot: 0, kind: 'garden', color: 'pink' }] })
  })
  await page.goto(origin + '/06/')
  await ready()
  await lot()
  await tap('Blau')
  await page.touchscreen.tap(155, 348)
  await tap('Setzen')
  await tap('Drehen')
  await tap('Setzen')
  const plots = await state()
  assert.equal(plots[0].kind, 'garden')
  assert.equal(plots[11].bricks.length, 2)
  assert.equal(plots[11].bricks[0][4], 4)
  assert.notEqual(plots[11].bricks[0][0], 7)
  assert.equal(plots[11].bricks[1][3], 1)
  await tap('Fertig')
  await page.reload()
  await ready()
  assert.deepEqual(await state(), plots)
  await lot()
  await tap('Zurück')
  assert.equal((await state())[11].bricks.length, 1)
  await tap('Fertig')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage['brickside.05.town']).plots.length), 1)
  await page.keyboard.press('t')
  await tap('Schnee')
  for (const [where, action, leave] of [
    ['Zedernweg'],
    ['Spielplatz', 'Schaukeln', 'Absteigen'],
    ['Spielplatz', 'Rutschen', 'Absteigen'],
    ['Kajaksteg', 'Kajak fahren', 'Zum Steg'],
  ]) {
    await tap('Stadtplan')
    await tap(where)
    if (action) {
      await tap(action)
      await page.waitForSelector('.playing', { state: 'attached' })
      await tap(leave)
      await page.waitForSelector('.playing', { state: 'detached' })
    }
  }
  await tap('Bauteam')
  await tap('Leuchtturm')
  await tap('Bauplan ansehen')
  await page.waitForSelector('.partCount')
  assert.deepEqual(errors, [])
})

test('06 · complete slide, swing damping, steering, return, hull motion, snow prints and kit bounds', async (t) => {
  const page = await browser.newPage()
  t.after(() => page.close())
  // A small same-origin page supplies the import map without a rendering loop.
  await page.route('**/06/fixture.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<script type="importmap">{"imports":{"three":"../lib/three-r160.js"}}</script><body></body>',
    }),
  )
  await page.goto(origin + '/06/fixture.html')
  const result = await page.evaluate(async () => {
    const T = await import('three')
    const { outings } = await import('./outings.js')
    const { kayak } = await import('./marina.js')
    const { kit } = await import('./kits.js')
    const { footprints } = await import('./snow.js')
    const camera = new T.PerspectiveCamera(),
      scene = new T.Scene(),
      pivot = new T.Group(),
      launch = kayak(0xaabb00, true),
      fleet = [new T.Group()]
    launch.position.set(-45.4, -0.424, 29.95)
    scene.add(pivot, launch, ...fleet)
    const exits = []
    const trip = outings({
      scene,
      camera,
      launch,
      pivot,
      fleet,
      config: {},
      t: (de) => de,
      say() {},
      leave: (id) => exits.push(id),
    })
    const advance = (n, f = 0, s = 0) => {
      while (n-- && trip.mode) {
        trip.water(1 / 60, 8)
        trip.move(1 / 60, f, s)
      }
    }
    trip.enter('slide')
    advance(480)
    trip.enter('swing')
    advance(45)
    const peak = Math.abs(pivot.rotation.x)
    advance(1200)
    const residual = Math.abs(pivot.rotation.x)
    trip.exit()
    trip.enter('paddle')
    const before = fleet[0].position.clone()
    advance(240, 1)
    const x = launch.position.x
    advance(48, 1, -1)
    const z = launch.position.z
    const sail = fleet[0].position.distanceTo(before)
    trip.exit()
    const ground = new T.Group()
    const prints = footprints(scene, ground, () => false)
    prints.update(0.1, true)
    prints.step({ x: 0, z: 0 }, 0.68, 0)
    const count = scene.children.at(-1).count
    prints.update(0.1, false)
    const clear = scene.children.at(-1).count
    const bounds = ['beacon', 'lodge', 'rescue'].map((k) =>
      new T.Box3().setFromObject(kit(k), true).getSize(new T.Vector3()).toArray(),
    )
    return { bounds, peak, residual, exits, x, z, sail, home: launch.position.x, count, clear }
  })
  assert.deepEqual(result.exits, ['slide', 'swing', 'paddle'])
  assert.ok(result.peak > 0.38 && result.residual < 0.08)
  assert.ok(result.x < -52 && result.z < 29 && result.sail > 1)
  assert.equal(result.home, -45.4)
  assert.equal(result.count, 2)
  assert.equal(result.clear, 0)
  for (const [w, h, d] of result.bounds) assert.ok(w <= 8 && d <= 6 && h > 3, JSON.stringify(result.bounds))
})

test('07 · mobile Christmas route, pony ride, celebration, restore and actual Friends workshop', async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  t.after(() => page.close())
  page.setDefaultTimeout(75000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('request', (r) => {
    if (!r.url().startsWith(origin + '/')) errors.push(r.url())
  })
  const tap = (name) => page.getByRole('button', { name, exact: true }).tap()
  const ready = () => page.waitForSelector('[data-ready]')
  await page.addInitScript(() => {
    localStorage['brickside.06.town'] = JSON.stringify({
      plots: [{ lot: 0, kind: 'manual', color: 'teal', bricks: [[0, 1, 1, 0, 3]] }],
    })
  })
  await page.goto(origin + '/07/')
  await ready()
  assert.equal(await page.locator('#weather').getAttribute('data-mode'), 'christmas')
  for (const action of [
    'Geschenke holen',
    'City Park Café →',
    'Kakao bringen',
    'Kajaksteg →',
    'Paket abgeben',
    'Ponyhof am Zedernweg →',
    'Äpfel bringen',
    'Ausreiten',
    'Absteigen',
    'Weihnachtsbaum →',
    'Stern anzünden',
  ])
    await tap(action)
  await page.reload()
  await ready()
  await page.getByRole('button', { name: 'Noch eine Runde' }).waitFor()
  const town = () => page.evaluate(() => JSON.parse(localStorage['brickside.07.town']))
  assert.equal((await town()).plots[0].kind, 'manual')
  await tap('Bauteam')
  await tap('LEGO Friends')
  await page.waitForFunction(
    () =>
      document.querySelectorAll('.kits img').length === 11 &&
      [...document.querySelectorAll('.kits img')].every((m) => m.naturalWidth),
  )
  await tap('Adventskalender 2012 3316')
  await tap('Bauplan ansehen')
  await page.getByText('193 Teile · Stein für Stein').waitFor()
  assert.equal((await town()).plots[1], null)
  await tap('Ja, so bauen!')
  await tap('Pause')
  assert.equal((await town()).plots[1].kind, '3316')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage['brickside.06.town']).plots.length), 1)
  assert.deepEqual(errors, [])
})

test('07 · verify routes, traffic stopping and resumed travel, pony, walkers and all three kit bounds', async (t) => {
  const page = await browser.newPage()
  t.after(() => page.close())
  await page.route('**/07/fixture.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<script type="importmap">{"imports":{"three":"../lib/three-r160.js"}}</script><body></body>',
    }),
  )
  await page.goto(origin + '/07/fixture.html')
  const result = await page.evaluate(async () => {
    const T = await import('three')
    const { assembly, prepare } = await import('./assembly.js')
    const { neighbourhood } = await import('./life.js')
    const sets = []
    for (const id of ['3316', '3063', '3188']) {
      await prepare(id)
      const { model, total } = assembly(id)
      // InstancedMesh bounding boxes rotate the axis-aligned part boxes.
      // Check occupied space using actual transformed vertices instead.
      const bounds = new T.Box3(),
        m = new T.Matrix4(),
        p = new T.Vector3()
      for (const batch of model.children) {
        const attr = batch.geometry.attributes.position
        for (let i = 0; i < batch.count; i++) {
          batch.getMatrixAt(i, m)
          for (let j = 0; j < attr.count; j++)
            bounds.expandByPoint(p.fromBufferAttribute(attr, j).applyMatrix4(m))
        }
      }
      sets.push([total, ...bounds.getSize(new T.Vector3()).toArray()])
    }
    const life = neighbourhood(new T.Scene())
    const car = life.traffic[0],
      start = car.d
    const stop = car.lane.point(start + 7)
    const advance = (n, p) => {
      for (let i = 0; i < n; i++) life.update(0.05, p, null, false)
    }
    advance(120, stop)
    const delta = car.d - start,
      speed = car.speed,
      rider = life.stable.position.clone()
    advance(120, { x: 10, z: 8 })
    return {
      sets,
      delta,
      speed,
      resumed: car.d - start,
      rider: rider.distanceTo(life.stable.position),
      walk: life.walkers[0].clock,
      ball: life.kids[0].rotation.y,
    }
  })
  assert.deepEqual(
    result.sets.map((r) => r[0]),
    [193, 188, 373],
  )
  for (const [, w, h, d] of result.sets)
    assert.ok(w <= 7.861 && d <= 5.921 && h <= 6.851 && h > 0, JSON.stringify(result))
  assert.ok(
    result.delta <= 4.001 && result.delta >= 3.9 && result.speed < 0.01 && result.resumed > 10,
    JSON.stringify(result),
  )
  assert.ok(result.rider > 2 && result.walk > 10 && result.ball > 1)
})
test('08 · mobile Christmas route, pony ride, celebration, restore and actual Friends workshop', async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  t.after(() => page.close())
  page.setDefaultTimeout(75000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('request', (r) => {
    if (!r.url().startsWith(origin + '/')) errors.push(r.url())
  })
  const tap = (name) => page.getByRole('button', { name, exact: true }).tap()
  const ready = () => page.waitForSelector('[data-ready]')
  await page.addInitScript(() => {
    localStorage['brickside.07.town'] = JSON.stringify({
      plots: [{ lot: 0, kind: 'manual', color: 'teal', bricks: [[0, 1, 1, 0, 3]] }],
    })
  })
  await page.goto(origin + '/08/')
  await ready()
  assert.equal(await page.locator('#weather').getAttribute('data-mode'), 'christmas')
  for (const action of [
    'Geschenke holen',
    'City Park Café →',
    'Kakao bringen',
    'Kajaksteg →',
    'Paket abgeben',
    'Ponyhof am Zedernweg →',
    'Äpfel bringen',
    'Ausreiten',
    'Absteigen',
    'Weihnachtsbaum →',
    'Stern anzünden',
  ])
    await tap(action)
  await page.reload()
  await ready()
  await page.getByRole('button', { name: 'Noch eine Runde' }).waitFor()
  const town = () => page.evaluate(() => JSON.parse(localStorage['brickside.08.town']))
  assert.equal((await town()).plots[0].kind, 'manual')
  await tap('Bauteam')
  await tap('LEGO Friends')
  await page.waitForFunction(
    () =>
      document.querySelectorAll('.kits img').length === 22 &&
      [...document.querySelectorAll('.kits img')].every((m) => m.naturalWidth),
  )
  await tap('Weihnachten')
  await tap('Weihnachtszug 40138')
  await tap('Bauplan ansehen')
  await page.getByText('227 Teile · Stein für Stein').waitFor()
  assert.equal((await town()).plots[1], null)
  await tap('Ja, so bauen!')
  await tap('Pause')
  assert.equal((await town()).plots[1].kind, '40138')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage['brickside.07.town']).plots.length), 1)
  assert.deepEqual(errors, [])
})

test('08 · snow under traffic, steering wheels, walkers, children and pony', async (t) => {
  const page = await browser.newPage()
  t.after(() => page.close())
  await page.route('**/08/fixture.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<script type="importmap">{"imports":{"three":"../lib/three-r160.js"}}</script><body></body>',
    }),
  )
  await page.goto(origin + '/08/fixture.html')
  const result = await page.evaluate(async () => {
    const T = await import('three')
    const { footprints } = await import('./snow.js')
    const { neighbourhood } = await import('./life.js')
    const { vehicle, rider, doll } = await import('./models.js')
    const { drive } = await import('./driving.js')
    const scene = new T.Scene()
    const life = neighbourhood(scene)
    const prints = footprints(
      scene,
      { userData: { surfaces: [{ x: 0, z: 0, w: 50, d: 50, top: 0 }] } },
      () => false,
    )
    const count = () => scene.children.map((m) => m.count).slice(-3)
    for (let i = 0; i < 60; i++) {
      life.update(0.05, { x: 0, z: 0 }, null, false)
      prints.update(0.05, true)
      prints.observe(life, null, [])
    }
    const town = count()
    prints.update(0.05, false)
    const clear = count()
    const empty = { traffic: [], kids: [], walkers: [], stable: life.stable }
    const paths = []
    for (const type of ['pickup', 'roadster', 'atv', 'car', 'bike', 'scooter']) {
      const m = vehicle(type)
      const g = m.userData.gear
      const driver = rider({}, type)
      m.add(driver)
      const pose = { x: 0, z: 0, yaw: 0 }
      prints.update(0, true)
      prints.observe(empty, m, [])
      for (let i = 0; i < 20; i++) {
        drive(g, pose, 0.05, 1, 0.6, () => true)
        m.position.set(pose.x, 0, pose.z)
        m.rotation.y = pose.yaw
        m.userData.updateWheels(driver)
        prints.observe(empty, m, [])
      }
      const n = count()[1]
      m.position.x += 20
      prints.observe(empty, m, [])
      // Measure clearance upright. Bicycles lean into the turn.
      g.speed = g.steering = 0
      for (const w of g.wheels) w.steer = w.roll = 0
      m.userData.updateWheels(driver)
      paths.push([n, count()[1], new T.Box3().setFromObject(m, true).min.y])
      prints.update(0, false)
    }
    const player = { x: 0, z: 0 }
    prints.update(0, true)
    prints.step(player, 1.2, 0)
    const feet = count()[0]
    for (let i = 0; i < 7; i++)
      doll({ style: i, face: i % 4, top: i % 3, hat: ['knit', 'elf', 'ears', null][i % 4] })
    return { town, clear, paths, feet }
  })
  assert.ok(result.town.every((n) => n > 0))
  assert.deepEqual(result.clear, [0, 0, 0])
  assert.equal(result.feet, 2)
  for (const [n, teleport, y] of result.paths) {
    assert.ok(n > 6)
    assert.equal(n, teleport)
    assert.ok(Math.abs(y) < 0.012, String(y))
  }
})
