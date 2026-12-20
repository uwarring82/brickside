// The soundscape uses no samples or downloads. Build one graph on the first
// gesture and leave browser, device and crew voice volume settings alone.
export function ambience({ button, icon, read, save, t, panel, sheltered }) {
  const Audio = window.AudioContext || window.webkitAudioContext
  const key = 'brickside.05.ambience'
  let enabled = read(key, read('brickside.crewSound', true)) !== false
  let ctx, sound
  const control = button(
    document.querySelector('#conditions'),
    t('Umgebungsgeräusche', 'Ambient sound'),
    toggle,
    '',
    'round',
  )
  control.hidden = !Audio
  function reflect() {
    control.innerHTML = icon(enabled ? 'sound' : 'quiet')
    control.setAttribute('aria-pressed', String(enabled))
    control.title = enabled
      ? t('Umgebungsgeräusche ausschalten', 'Mute ambient sound')
      : t('Umgebungsgeräusche einschalten', 'Enable ambient sound')
  }
  function toggle() {
    enabled = !enabled
    reflect()
    save(key, enabled)
    if (enabled) unlock()
    else if (ctx) ctx.suspend().catch(() => {})
  }
  function unlock(e) {
    if (!enabled || !Audio || document.hidden || control.contains(e?.target)) return
    try {
      if (!ctx) {
        ctx = new Audio()
        sound = mix(ctx)
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
    } catch {
      control.hidden = true
      enabled = false
    }
  }
  reflect()
  for (const event of ['pointerdown', 'pointerup', 'keydown']) addEventListener(event, unlock)
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !enabled) return
    if (document.hidden) ctx.suspend().catch(() => {})
    else unlock()
  })
  let last = -1
  function listen(player, weather, altitude, speed) {
    if (!sound || !enabled || ctx.state !== 'running' || ctx.currentTime - last < 0.075) return
    last = ctx.currentTime
    const inside = sheltered(player.x, player.z)
    sound(player, weather, altitude, speed, inside, panel.open)
  }
  listen.brick = () => {
    if (enabled && ctx?.state === 'running') sound.brick()
  }
  listen.bells = (final) => {
    if (enabled && ctx?.state === 'running') sound.bells(final)
  }
  return listen
}

function mix(ctx) {
  const output = ctx.createGain()
  output.gain.value = 0
  output.connect(ctx.destination)
  const shelter = ctx.createBiquadFilter()
  shelter.type = 'lowpass'
  shelter.connect(output)
  const buffer = ctx.createBuffer(2, ctx.sampleRate * 6, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  function fade(param, value, seconds = 0.16) {
    param.setTargetAtTime(value, ctx.currentTime, seconds)
  }
  function layer(q) {
    const source = ctx.createBufferSource(),
      tone = ctx.createBiquadFilter(),
      level = ctx.createGain()
    source.buffer = buffer
    source.loop = true
    tone.type = 'bandpass'
    tone.Q.value = q
    level.gain.value = 0
    source.connect(tone).connect(level).connect(shelter)
    source.start(0, Math.random() * 6)
    return (gain, hz) => {
      fade(level.gain, gain)
      fade(tone.frequency, hz)
    }
  }
  const wind = layer(0.7),
    water = layer(1.1),
    rain = layer(0.58),
    tyres = layer(1.4)
  // Shape individual droplets, bird phrases and insect pulses. The short
  // sources detach automatically after the envelope has decayed.
  function note(at, from, to, length, gain, pan) {
    const osc = ctx.createOscillator(),
      envelope = ctx.createGain()
    const position = ctx.createStereoPanner()
    position.pan.value = pan
    osc.frequency.setValueAtTime(from, at)
    osc.frequency.exponentialRampToValueAtTime(to, at + length)
    envelope.gain.setValueAtTime(0, at)
    envelope.gain.linearRampToValueAtTime(gain, at + length * 0.17)
    envelope.gain.exponentialRampToValueAtTime(0.00001, at + length)
    osc.connect(envelope).connect(position).connect(shelter)
    osc.start(at)
    osc.stop(at + length)
  }
  let call = 0.5
  function scene({ x, z }, w, altitude, speed, inside, paused) {
    const now = ctx.currentTime
    fade(output.gain, paused ? 0 : inside ? 0.2 : 0.75, 0.055)
    if (paused) return
    fade(shelter.frequency, inside ? 820 : 12000)
    const wet = w.snow ? 0 : Math.min(1, Math.sqrt(w.precipitation / 3))
    const breeze = Math.min(1, w.wind / 36)
    const gust = 0.62 + 0.22 * Math.sin(now * 0.81) + 0.16 * Math.sin(now * 1.72)
    wind(0.08 + gust * (0.14 + 0.26 * breeze), 180 + 380 * gust + 230 * breeze)
    const shore = Math.max(0, Math.min(1, (-x - 16) / 18))
    const lap = (0.5 + 0.5 * Math.sin(2.45 * now + Math.sin(1.03 * now))) ** 2
    water(shore * (0.065 + 0.13 * lap), 770 + 530 * lap)
    rain(0.18 * wet, 2800)
    tyres(0.018 * Math.abs(speed), 300 + Math.abs(speed) * 75)
    if (inside) return

    const splash = wet + 0.2 * lap * shore
    if (Math.random() < splash * 0.7) {
      const hz = 650 + Math.random() * 1600
      note(
        now,
        hz,
        hz * 1.6,
        0.025 + 0.055 * Math.random(),
        0.012 + Math.random() * 0.02,
        Math.random() * 2 - 1,
      )
    }
    if (now < call || wet > 0.3 || w.snow) return
    const side = Math.random() * 1.8 - 0.9
    if (altitude > 3) {
      const pitch = 1350 + Math.random() * 830
      const count = 2 + Math.floor(Math.random() * 3)
      for (let i = 0; i < count; i++) {
        const f = pitch * (1 + 0.14 * Math.sin(i * 2))
        note(now + i * 0.185, f, f * 1.42, 0.095, 0.031, side)
        note(now + i * 0.185 + 0.067, f * 1.4, f * 0.88, 0.095, 0.022, side)
      }
      call = now + 3 + Math.random() * 7
    } else if (w.temperature > 10) {
      for (let i = 0; i < 5; i++) note(now + i * 0.058, 3830, 3920, 0.048, 0.009, side)
      call = now + 0.85 + 1.5 * Math.random()
    }
  }
  scene.bells = (final) => {
    const notes = final ? [523, 659, 784, 1047, 988, 784, 1047] : [659, 880]
    notes.forEach((f, i) => {
      const at = ctx.currentTime + 0.17 * i
      note(at, f, f, 0.68, 0.076, 0)
      note(at, 2.01 * f, 2.01 * f, 0.28, 0.019, 0.24)
    })
  }
  let lastClick = -1
  scene.brick = () => {
    const now = ctx.currentTime
    if (now - lastClick < 0.075) return
    lastClick = now
    const pitch = 800 + Math.random() * 180
    note(now, pitch * 3, pitch * 1.7, 0.018, 0.055, 0)
    note(now + 0.006, pitch, pitch * 0.57, 0.044, 0.066, 0)
  }
  return scene
}
