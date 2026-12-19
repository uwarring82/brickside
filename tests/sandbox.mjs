// Run without another copy of Brickside on port 8765. No real microphone or model.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')

test('Local Mac edition · voice draft, model suggestion, revision, approval and undo', async (t) => {
  const script = `
import sys
sys.path.insert(0,'mac')
import server, test_server
server.ollama=test_server.mock_ollama
server.voice_ready=lambda *_: True
def transcribe(data,*_):
    assert len(server.decode_wav(data))>44
    return {'text':'Ein Haus in den Bäumen'}
server.listen=transcribe
with server.LocalServer(test_server.MODEL) as app:
    print('ready',flush=True)
    app.serve_forever()
`
  const server = spawn('python3', ['-B', '-c', script], { stdio: ['ignore', 'pipe', 'inherit'] })
  t.after(() => server.kill())
  const ok = await Promise.race([
    once(server.stdout, 'data').then(([b]) => b.toString().trim()),
    once(server, 'exit').then(() => false),
  ])
  assert.equal(ok, 'ready', 'Start with port 8765 free')
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: [
      '--enable-unsafe-swiftshader',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 390, height: 812 }, hasTouch: true })
  const problems = [],
    sent = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('request', (r) => {
    if (r.method() === 'POST') sent.push(new URL(r.url()).pathname)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(r.status() + ' ' + r.url())
  })
  const tap = async (n) => page.getByRole('button', { name: n, exact: true }).tap()
  const ready = () => page.waitForSelector('[data-ready]')
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('brickside.04.town')))
  await page.goto('http://127.0.0.1:8765/')
  await ready()
  await tap('Bauteam')
  await page.getByText('KI auf diesem Mac · Mikro lokal').waitFor()
  await page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0)
  await tap('Sprechen')
  assert.ok(await page.evaluate(() => document.querySelector('audio').paused))
  await page.waitForTimeout(1200)
  await tap('Sprechen')
  await page.waitForFunction(() => document.querySelector('textarea').value.length > 0)
  assert.equal(await page.locator('textarea').inputValue(), 'Ein Haus in den Bäumen')
  assert.deepEqual(sent, ['/api/listen'])
  await tap('Idee notieren')
  await page.getByText('Welche Farbe gefällt dir?').waitFor()
  assert.ok(await page.evaluate(() => document.querySelector('audio').paused))
  assert.deepEqual(sent, ['/api/listen', '/api/plan'])
  assert.deepEqual((await state()).plots, [null, null, null])
  assert.ok(!JSON.stringify(await state()).includes('Bäumen'))
  await tap('Bauplan ansehen')
  await tap('Lila')
  await tap('Westplatz')
  await tap('Plan ändern')
  await tap('Bauplan ansehen')
  assert.deepEqual((await state()).plots, [null, null, null])
  await tap('Ja, so bauen!')
  assert.deepEqual((await state()).plots[0], { kind: 'treehouse', lot: 0, color: 'purple' })
  await page.reload()
  await ready()
  await tap('Bauteam')
  await tap('Notizbuch')
  assert.equal(await page.locator('.memo').count(), 0)
  await tap('Zum Bauteam')
  await tap('Eisdiele')
  await tap('Bauplan ansehen')
  await tap('Westplatz')
  await tap('Ja, ersetzen und bauen')
  assert.equal((await state()).plots[0].kind, 'ice')
  await tap('Bauteam')
  await tap('Rückgängig')
  await tap('Ja, rückgängig machen')
  assert.equal((await state()).plots[0].kind, 'treehouse')
  assert.deepEqual(problems, [])
})
