// Public stage 04, real Chromium MP3 playback. No provider, mic, or accounts required.
// Run with node --test tests/dialogue.mjs after installing Playwright and Chromium.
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
  mp3: 'audio/mpeg',
  json: 'application/json',
}
const resource = /^\/(?:04|04\/audio|lib)\/[\w-]+(?:\.[\w-]+)*\.(html|js|css|woff2|mp3|json)$/
const server = createServer(async (req, res) => {
  const path = req.url.replace(/\/$/, '/index.html')
  const ext = path.match(resource)?.[1]
  if (!ext || req.method !== 'GET') return res.writeHead(404).end()
  try {
    const data = await readFile(new URL('..' + path, import.meta.url))
    const headers = { 'Content-Type': mime[ext], 'Accept-Ranges': 'bytes' }
    const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
    if (!range) return res.writeHead(200, { ...headers, 'Content-Length': data.length }).end(data)
    const start = Number(range[1]),
      end = Math.min(Number(range[2] || data.length - 1), data.length - 1)
    if (start > end) return res.writeHead(416).end()
    res
      .writeHead(206, {
        ...headers,
        'Content-Range': `bytes ${start}-${end}/${data.length}`,
        'Content-Length': end + 1 - start,
      })
      .end(data.subarray(start, end + 1))
  } catch {
    res.writeHead(404).end()
  }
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

const marker = 'Testidee462718'
async function game(t, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 812 } : { width: 1100, height: 720 },
    hasTouch: mobile,
    isMobile: mobile,
    reducedMotion: 'no-preference',
    serviceWorkers: 'block',
  })
  const problems = [],
    audio = new Set()
  t.after(async () => {
    await page.close()
    assert.deepEqual(problems, [])
  })
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('websocket', () => problems.push('Unexpected WebSocket'))
  page.on('response', (r) => {
    if (!r.ok()) problems.push(r.status() + ' ' + r.url())
    if (r.url().endsWith('.mp3') && r.headers()['content-type'] === 'audio/mpeg')
      audio.add(new URL(r.url()).pathname)
  })
  // Block unexpected requests before they leave the browser. The only allowed reads are
  // same-origin static resources without a query string, body, or our synthetic note.
  await page.route('**/*', (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (
      url.origin !== origin ||
      !resource.test(url.pathname.replace(/\/$/, '/index.html')) ||
      url.search ||
      request.method() !== 'GET' ||
      request.postData() !== null ||
      (request.url() + JSON.stringify(request.headers())).includes(marker)
    ) {
      problems.push('Unexpected request ' + request.method() + ' ' + url.pathname)
      return route.abort()
    }
    return route.continue()
  })
  // The crew player is attached to the document. Capture real, non-bubbling events
  // without substituting a player, patching play(), or dispatching synthetic events.
  await page.addInitScript(() => {
    window.audioLog = []
    for (const event of ['play', 'playing', 'ended', 'error']) {
      document.addEventListener(
        event,
        ({ target }) => {
          if (target instanceof HTMLAudioElement) {
            window.audioLog.push({
              event,
              src: new URL(target.src || target.currentSrc, location.href).pathname,
              position: target.currentTime,
            })
          }
        },
        true,
      )
    }
    window.audioIdle = () => [...document.querySelectorAll('audio')].every((el) => el.paused || el.ended)
  })
  const ready = () => page.waitForSelector('html[lang=de] #world[data-ready=true]')
  await page.goto(origin + '/04/')
  await ready()
  const button = (name) => page.getByRole('button', { name, exact: true })
  const choose = (name) => (mobile ? button(name).tap() : button(name).click())
  const wait = async (id, event = 'playing', count = 1) => {
    const src = '/04/audio/' + id + '.mp3'
    await page.waitForFunction(
      ({ event, src, count }) =>
        window.audioLog.filter((e) => e.src === src && e.event === event).length >= count,
      { event, src, count },
      { timeout: 18000 },
    )
    const events = await page.evaluate(() => window.audioLog)
    assert.ok(audio.has(src), 'served as MP3: ' + src)
    assert.ok(events.some((e) => e.src === src && e.event === 'play'))
    assert.ok(!events.some((e) => e.event === 'error'))
    if (event === 'ended')
      assert.ok(events.some((e) => e.event === 'ended' && e.src === src && e.position > 0.1))
  }
  return { page, button, choose, ready, wait }
}

test('German touch dialogue · role-specific clips, replay, plan edits, approval and completion', async (t) => {
  const { page, choose, wait } = await game(t, true)
  assert.deepEqual(await page.evaluate(() => window.audioLog), [])
  await choose('Bauteam')
  await wait('bo-hallo', 'ended')
  await choose('Vorlesen')
  await wait('bo-hallo', 'playing', 2)
  await choose('Mit Mila sprechen')
  await wait('mila-hallo')
  await choose('Baumhaus')
  await wait('mila-treehouse')
  await choose('Bauplan ansehen')
  await wait('mila-plan')
  await choose('Lila')
  await choose('Park')
  await choose('Ja, so bauen!')
  await wait('bo-bauen')
  await wait('bo-fertig', 'ended')
  const starts = await page.evaluate(() =>
    window.audioLog.filter((e) => e.event === 'play').map((e) => e.src),
  )
  assert.equal(starts.filter((s) => s === '/04/audio/mila-plan.mp3').length, 1)
  assert.ok(starts.indexOf('/04/audio/bo-bauen.mp3') > starts.indexOf('/04/audio/mila-plan.mp3'))
  assert.ok(starts.indexOf('/04/audio/bo-fertig.mp3') > starts.indexOf('/04/audio/bo-bauen.mp3'))
  await choose('Bauteam')
  await page.locator('textarea').fill(marker + ' Eine blaue Eisdiele im Park.')
  await choose('Idee notieren')
  await wait('bo-notiert')
  await choose('Notizbuch')
  await wait('bo-buch')
  assert.match(await page.locator('.memo').last().textContent(), new RegExp(marker))
})

test('Keyboard · mute persists, user can re-enable voices, closing stops playback', async (t) => {
  const { page, button, choose, ready, wait } = await game(t, false)
  await page.keyboard.press('b')
  await wait('bo-hallo')
  await choose('Stumm schalten')
  await page.waitForFunction(() => window.audioIdle())
  await page.reload()
  await ready()
  await page.keyboard.press('b')
  await button('Ton einschalten').waitFor()
  await choose('Mit Mila sprechen')
  await button('Ton einschalten').waitFor()
  assert.deepEqual(await page.evaluate(() => window.audioLog), [])
  await choose('Ton einschalten')
  await choose('Mit Bo sprechen')
  await wait('bo-hallo')
  await page.keyboard.press('Escape')
  await page.locator('#panel').waitFor({ state: 'hidden' })
  await page.waitForFunction(() => window.audioIdle())
  await page.keyboard.press('h')
  await page.locator('#panel').waitFor()
  assert.equal(await page.evaluate(() => window.audioIdle()), true)
})

test('All fixed German lines start decoding with the native browser player', async (t) => {
  const { page, wait } = await game(t, false)
  const ids = await page.evaluate(async () => {
    const { crewAudio, german } = await import('./dialogue.js')
    window.clipCheck = crewAudio({
      read: () => true,
      save: () => {},
      speak: () => false,
      stopVoice: () => {},
      onState: () => {},
    })
    return Object.keys(german)
  })
  assert.ok(ids.length >= 18)
  for (const id of ids) {
    await page.evaluate((clip) => window.clipCheck.play(clip), id)
    await wait(id)
  }
})

test('English mode uses no recordings and stage 04 keeps an independent copy of 03 builds', async (t) => {
  const { page, choose, ready } = await game(t, false)
  const old = JSON.stringify({ plots: [null, null, { kind: 'ice', lot: 2, color: 'gold' }], draft: null })
  await page.evaluate((value) => {
    localStorage.setItem('brickside.03.town', value)
    localStorage.removeItem('brickside.04.town')
  }, old)
  await page.reload()
  await ready()
  await choose('Hilfe')
  await choose('English')
  await page.waitForSelector('html[lang=en] #world[data-ready=true]')
  await choose('Builders')
  await choose('Treehouse')
  await choose('See the plan')
  await choose('Park')
  await choose('Yes, replace and build')
  assert.deepEqual(await page.evaluate(() => window.audioLog), [])
  assert.equal(await page.evaluate(() => localStorage.getItem('brickside.03.town')), old)
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('brickside.04.town')).plots[2].kind),
    'treehouse',
  )
})

test('Model text and unrecognised values never generate audio URLs', async (t) => {
  const { page } = await game(t, false)
  const count = await page.evaluate(async (marker) => {
    const { crewAudio } = await import('./dialogue.js')
    const bus = crewAudio({
      read: () => true,
      save: () => {},
      speak: () => false,
      stopVoice: () => {},
      onState: () => {},
    })
    for (const id of [marker, 'constructor', '../../other', 'mila-hallo?note=' + marker, null]) bus.play(id)
    return document.querySelectorAll('audio[src]').length
  }, marker)
  assert.equal(count, 0)
})
