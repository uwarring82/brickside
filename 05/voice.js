// One short, editable note per tap. Only an explicit install() may download
// a language pack. A browser without confirmed on-device recognition stays
// in text mode. Never retry with the default (potentially remote) recognizer.
// https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally
// https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService
export function localSpeech(lang) {
  const locale = lang === 'de' ? 'de-DE' : 'en-US'
  const options = { langs: [locale], processLocally: true }
  const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition
  const synth = globalThis.speechSynthesis
  let cancel = null
  let submit = null
  let speaking = null
  // Some browsers populate the voice list asynchronously after the first query.
  try {
    synth?.getVoices()
  } catch {}

  function localRecognizer() {
    // Headless Chromium exposes the API without the platform service. Calling available() terminates its renderer.
    if (/HeadlessChrome/.test(globalThis.navigator?.userAgent || '')) return null
    if (!Recognition?.available || !globalThis.isSecureContext) return null
    const input = new Recognition()
    // Assigning an unknown JS property would appear to succeed in older browsers.
    if (!('processLocally' in input)) return null
    input.processLocally = true
    input.lang = locale
    return input.processLocally === true ? input : null
  }

  async function available() {
    try {
      if (localRecognizer()) {
        const status = await Recognition.available(options)
        if (status === 'available') return status
        if (
          (status === 'downloadable' || status === 'downloading') &&
          typeof Recognition.install === 'function'
        )
          return 'downloadable'
      }
    } catch {}
    return 'unavailable'
  }

  // Call directly from the separate download button so user activation is live.
  async function install() {
    try {
      if (localRecognizer() && (await Recognition.install(options)) === true)
        return (await available()) === 'available'
    } catch {}
    return false
  }

  function stop() {
    cancel?.()
    if (speaking) {
      speaking = null
      try {
        synth.cancel()
      } catch {}
    }
  }

  function listen() {
    stop()
    return new Promise((resolve) => {
      let input
      let done = false
      const doc = globalThis.document
      const hidden = () => {
        if (doc?.hidden) finish()
      }
      const timer = setTimeout(() => finish(), 12000)
      function finish(text = '') {
        if (done) return
        done = true
        cancel = submit = null
        clearTimeout(timer)
        doc?.removeEventListener('visibilitychange', hidden)
        globalThis.removeEventListener?.('pagehide', finishPage)
        try {
          input?.abort()
        } catch {}
        resolve(text.trim().slice(0, 240))
      }
      const finishPage = () => finish()
      cancel = finishPage
      submit = () => {
        if (!input) return finish()
        try {
          input.stop()
        } catch {
          finish()
        }
      }
      doc?.addEventListener('visibilitychange', hidden)
      globalThis.addEventListener?.('pagehide', finishPage)
      available()
        .then((status) => {
          if (done || doc?.hidden || status !== 'available') return finish()
          input = localRecognizer()
          if (!input) return finish()
          input.continuous = false
          input.interimResults = false
          input.maxAlternatives = 1
          input.onresult = (e) => {
            const result = e.results[e.resultIndex]
            if (result?.isFinal) finish(result[0]?.transcript ?? '')
          }
          input.onend = input.onerror = input.onnomatch = finishPage
          if (input.processLocally !== true) return finish()
          input.start()
        })
        .catch(finishPage)
    })
  }

  // Only for the characters' prepared lines. A true result means queued,
  // not that the OS successfully played the audio.
  function speak(text) {
    stop()
    try {
      const voices = synth
        .getVoices()
        .filter((v) => v.localService === true && v.lang.toLowerCase().split(/[-_]/)[0] === lang)
      const voice = voices.find((v) => v.lang === locale) ?? voices[0]
      if (!voice || !text) return false
      const line = new SpeechSynthesisUtterance(text)
      line.lang = voice.lang
      line.voice = voice
      if (line.voice?.localService !== true) return false
      line.rate = 0.95
      line.onend = line.onerror = () => {
        if (speaking === line) speaking = null
      }
      speaking = line
      synth.speak(line)
      return true
    } catch {
      speaking = null
      return false
    }
  }

  return { available, install, listen, stop, finish: () => submit?.(), speak }
}

// The Mac companion serves this module both to the page and to an isolated
// audio worklet. Only a listening session creates a microphone stream. Its
// output is silence, never a loop of the microphone through the speakers.
if (typeof AudioWorkletProcessor !== 'undefined') {
  registerProcessor(
    'brickside-mic',
    class extends AudioWorkletProcessor {
      process(inputs) {
        const samples = inputs[0]?.[0]
        if (samples?.length) this.port.postMessage(samples)
        return true
      }
    },
  )
}

const rate = 16000,
  seconds = 12
const macOrigin = 'http://127.0.0.1:8765'

// 16-bit little-endian PCM. The audio context has already resampled to mono
// at 16 kHz. A full note is at most 384044 bytes before base64 encoding.
function encodeWav(samples) {
  const size = samples.length * 2
  const bytes = new Uint8Array(44 + size)
  const data = new DataView(bytes.buffer)
  const str = (offset, text) => bytes.set(new TextEncoder().encode(text), offset)
  const u32 = (offset, n) => data.setUint32(offset, n, true)
  const u16 = (offset, n) => data.setUint16(offset, n, true)
  str(0, 'RIFF')
  u32(4, 36 + size)
  str(8, 'WAVEfmt ')
  u32(16, 16)
  u16(20, 1)
  u16(22, 1)
  u32(24, rate)
  u32(28, 2 * rate)
  u16(32, 2)
  u16(34, 16)
  str(36, 'data')
  u32(40, size)
  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i]))
    data.setInt16(44 + 2 * i, Math.round(value * (value < 0 ? 32768 : 32767)), true)
  }
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(binary)
}

export function macSpeech(lang) {
  const output = localSpeech(lang)
  const usable = () =>
    globalThis.location?.origin === macOrigin &&
    globalThis.isSecureContext &&
    globalThis.top === globalThis &&
    !!(navigator.mediaDevices?.getUserMedia && globalThis.AudioContext && globalThis.AudioWorkletNode)
  let cancel, submit

  function stop() {
    cancel?.()
    output.stop()
  }

  function listen() {
    stop()
    if (!usable() || document.hidden) return Promise.resolve('')
    return new Promise((resolve) => {
      const signal = new AbortController()
      const samples = new Float32Array(rate * seconds)
      let context,
        stream,
        node,
        source,
        timer,
        count = 0
      let done = false,
        sending = false
      const hidden = () => {
        if (document.hidden) discard()
      }
      const closeTracks = (media) => media?.getTracks().forEach((track) => track.stop())

      function release() {
        clearTimeout(timer)
        closeTracks(stream)
        stream = null
        source?.disconnect()
        if (node) {
          node.port.onmessage = null
          node.port.close()
          node.disconnect()
          node = null
        }
        context?.close().catch(() => {})
        context = null
      }

      function settle(text = '') {
        if (done) return
        done = true
        release()
        signal.abort()
        samples.fill(0)
        document.removeEventListener('visibilitychange', hidden)
        globalThis.removeEventListener('pagehide', discard)
        cancel = submit = null
        resolve(text.trim().slice(0, 240))
      }
      const discard = () => settle()
      async function finish() {
        if (done || sending) return
        if (!count || !usable() || document.hidden) return discard()
        sending = true
        release()
        timer = setTimeout(discard, 60000)
        try {
          const audio = encodeWav(samples.subarray(0, count))
          samples.fill(0)
          const res = await fetch(macOrigin + '/api/listen', {
            method: 'POST',
            mode: 'same-origin',
            redirect: 'error',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            signal: signal.signal,
            body: JSON.stringify({ lang, audio }),
          })
          const result = res.ok && (await res.json())
          settle(typeof result?.text === 'string' ? result.text : '')
        } catch {
          discard()
        }
      }

      async function begin() {
        context = new AudioContext({ sampleRate: rate })
        if (context.sampleRate !== rate || !context.audioWorklet) return discard()
        await context.resume()
        if (done) return
        await context.audioWorklet.addModule(import.meta.url)
        if (done) return
        const media = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } })
        // A permission prompt can outlast the dialog that opened it.
        if (done) return closeTracks(media)
        stream = media
        if (document.hidden) return discard()
        source = context.createMediaStreamSource(stream)
        node = new AudioWorkletNode(context, 'brickside-mic', {
          channelCount: 1,
          channelCountMode: 'explicit',
        })
        node.onprocessorerror = discard
        node.port.onmessage = ({ data }) => {
          if (done || sending) return
          const chunk = data.subarray(0, samples.length - count)
          samples.set(chunk, count)
          count += chunk.length
          if (count === samples.length) finish()
        }
        source.connect(node).connect(context.destination)
        clearTimeout(timer)
        timer = setTimeout(finish, seconds * 1000)
      }

      cancel = discard
      submit = finish
      document.addEventListener('visibilitychange', hidden)
      globalThis.addEventListener('pagehide', discard)
      timer = setTimeout(discard, 30000)
      begin().catch(discard)
    })
  }
  return {
    listen,
    stop,
    finish: () => submit?.(),
    speak(text) {
      stop()
      return output.speak(text)
    },
    available: async () => (usable() ? 'available' : 'unavailable'),
    install: async () => false,
  }
}
