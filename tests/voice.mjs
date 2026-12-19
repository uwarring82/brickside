// Run with node --test tests/voice.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { localSpeech, macSpeech } from '../03/voice.js'

globalThis.isSecureContext = true

test('No microphone for a missing API, a legacy engine or a blocked language', async () => {
  let starts = 0
  class Legacy {
    static available() {
      return 'available'
    }
    start() {
      starts++
    }
  }
  class Blocked extends Legacy {
    processLocally = false
    static available() {
      throw new Error('not allowed')
    }
  }
  class RefusesLocal extends Legacy {
    get processLocally() {
      return false
    }
    set processLocally(_) {}
  }
  for (const api of [undefined, Legacy, Blocked, RefusesLocal]) {
    globalThis.SpeechRecognition = api
    const speech = localSpeech('en')
    assert.equal(await speech.available(), 'unavailable')
    assert.equal(await speech.listen(), '')
    assert.equal(await speech.install(), false)
  }
  assert.equal(starts, 0)
})

test('Pack installation is separate, recording is one-shot and always local', async () => {
  const options = { langs: ['de-DE'], processLocally: true }
  let installed = false,
    started = 0,
    aborted = 0,
    config,
    settings,
    last
  globalThis.SpeechRecognition = class {
    processLocally = false
    static available(o) {
      config = o
      return installed ? 'available' : 'downloadable'
    }
    static install(o) {
      settings = o
      return (installed = true)
    }
    start() {
      started++
      last = this
      this.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: ' Baumhaus! ' } }] })
    }
    abort() {
      aborted++
      this.onend()
    }
  }
  const speech = localSpeech('de')
  assert.equal(await speech.available(), 'downloadable')
  assert.equal(await speech.listen(), '')
  assert.equal(installed, false)
  assert.equal(started, 0)
  assert.equal(await speech.install(), true)
  assert.deepEqual(settings, options)
  assert.deepEqual(config, options)
  assert.equal(await speech.listen(), 'Baumhaus!')
  assert.equal(last.lang, 'de-DE')
  assert.equal(last.processLocally, true)
  assert.equal(last.continuous, false)
  assert.equal(started, 1)
  assert.equal(aborted, 1)
})

test('Closing a dialogue cancels pending and active recognition', async () => {
  let starts = 0,
    aborts = 0,
    active
  const started = new Promise((resolve) => {
    active = resolve
  })
  globalThis.SpeechRecognition = class {
    processLocally = false
    static available() {
      return 'available'
    }
    start() {
      starts++
      active()
    }
    abort() {
      aborts++
    }
  }
  const speech = localSpeech('en')
  const pending = speech.listen()
  speech.stop()
  assert.equal(await pending, '')
  assert.equal(starts, 0)
  const listening = speech.listen()
  await started
  speech.stop()
  assert.equal(await listening, '')
  assert.equal(aborts, 1)
  assert.equal(starts, 1)
})

test('Only an explicitly local output voice matching the language is used', () => {
  const voices = [
    { lang: 'de-DE', localService: false },
    { lang: 'en-US', localService: true },
  ]
  let spoken
  globalThis.SpeechSynthesisUtterance = class {}
  globalThis.speechSynthesis = {
    getVoices: () => voices,
    speak: (line) => {
      spoken = line
    },
    cancel: () => {
      spoken = null
    },
  }
  const speech = localSpeech('de')
  assert.equal(speech.speak('Hallo'), false)
  assert.equal(spoken, undefined)
  voices.push({ lang: 'de-AT', localService: true })
  assert.equal(speech.speak('Hallo'), true)
  assert.equal(spoken.voice, voices[2])
  speech.stop()
  assert.equal(spoken, null)
})

test('Mac speech cannot be activated from GitHub Pages', async () => {
  globalThis.location = { origin: 'https://uwarring82.github.io' }
  const speech = macSpeech('de')
  assert.equal(await speech.available(), 'unavailable')
  assert.equal(await speech.listen(), '')
  speech.stop()
  speech.finish()
})

test('Mac notes are discarded on cancel and sent only as bounded mono PCM to loopback', async () => {
  const local = 'http://127.0.0.1:8765'
  globalThis.location = { origin: local }
  globalThis.top = globalThis
  globalThis.document = new EventTarget()
  const page = new EventTarget()
  globalThis.addEventListener = page.addEventListener.bind(page)
  globalThis.removeEventListener = page.removeEventListener.bind(page)

  let stopped = 0,
    closed = 0,
    ready,
    request
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      mediaDevices: {
        getUserMedia: async () => ({
          getTracks: () => [
            {
              stop() {
                stopped++
              },
            },
          ],
        }),
      },
    },
  })
  globalThis.AudioContext = class {
    constructor(options) {
      this.sampleRate = options.sampleRate
    }
    audioWorklet = { addModule() {} }
    resume() {}
    async close() {
      closed++
    }
    createMediaStreamSource() {
      return { connect: (n) => n, disconnect() {} }
    }
  }
  globalThis.AudioWorkletNode = class {
    port = { close() {} }
    connect() {
      ready(this.port)
    }
    disconnect() {}
  }
  globalThis.fetch = async (url, opts) => {
    request = { url, opts }
    return { ok: true, json: async () => ({ text: ' Baumhaus! ' }) }
  }
  const speech = macSpeech('de')
  assert.equal(await speech.available(), 'available')
  for (const action of ['cancel', 'finish', 'full']) {
    const started = new Promise((resolve) => {
      ready = resolve
    })
    const listening = speech.listen()
    const port = await started
    port.onmessage({ data: Float32Array.of(-1, 0, 1) })
    if (action === 'cancel') {
      speech.stop()
      assert.equal(await listening, '')
      assert.equal(request, undefined)
      continue
    }
    if (action === 'full') port.onmessage({ data: new Float32Array(20 * 16000) })
    else speech.finish()
    assert.equal(await listening, 'Baumhaus!')
    const { url, opts } = request
    assert.equal(url, local + '/api/listen')
    assert.equal(opts.mode, 'same-origin')
    assert.equal(opts.redirect, 'error')
    assert.equal(opts.method, 'POST')
    const { lang, audio } = JSON.parse(opts.body)
    assert.equal(lang, 'de')
    const wav = Buffer.from(audio, 'base64')
    assert.equal(wav.length, action === 'full' ? 384044 : 50)
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
    assert.equal(wav.readUInt16LE(22), 1)
    assert.equal(wav.readUInt32LE(24), 16000)
    assert.equal(wav.readUInt16LE(34), 16)
    assert.equal(wav.readUInt32LE(40), wav.length - 44)
    assert.deepEqual(
      [44, 46, 48].map((i) => wav.readInt16LE(i)),
      [-32768, 0, 32767],
    )
  }
  assert.equal(stopped, 3)
  assert.equal(closed, 3)
})
