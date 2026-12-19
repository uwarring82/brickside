// npm i --no-save playwright && npx playwright install chromium
// node --test tests/play.mjs
// To use a local browser, set CHROMIUM_PATH to its executable.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2' }
const server = createServer(async (req, res) => {
  // Serve just the static game files, even when invoked from outside the repo.
  const path = req.url.replace(/\/$/, '/index.html')
  const match = /^\/(?:01|02|03|lib)\/[\w.-]+\.(html|js|css|woff2)$/.exec(path)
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
