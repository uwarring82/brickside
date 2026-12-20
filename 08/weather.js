import { lat, lon, replay } from './landscape.js'

// BC has stayed on UTC-7 since March 2026. A fixed zone keeps the clock
// correct even on systems whose Vancouver rules still include a fall change.
const zone = 'Etc/GMT+7'
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: zone,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const scenes = {
  christmas: {
    time: '2026-12-24T23:55:00Z',
    temperature: -3,
    wind: 4,
    clouds: 49,
    precipitation: 0.92,
    snow: true,
    christmas: true,
  },
  sun: { time: '2026-07-14T20:00:00Z', temperature: 23, wind: 9, clouds: 21, precipitation: 0 },
  dusk: { time: '2026-07-15T03:56:00Z', temperature: 18, wind: 5, clouds: 27, precipitation: 0 },
  night: { time: '2026-07-15T06:35:00Z', temperature: 16, wind: 3, clouds: 10, precipitation: 0 },
  rain: { time: '2026-11-18T19:00:00Z', temperature: 9, wind: 24, clouds: 98, precipitation: 2.3 },
  snow: {
    time: '2026-12-19T20:00:00Z',
    temperature: -2,
    wind: 8,
    clouds: 91,
    precipitation: 1.6,
    snow: true,
  },
}

// Continuous, deterministic coastal weather for offline play. The seasonal
// curve and slowly passing fronts are illustrative. No location access.
function localWeather(now) {
  const local = new Date(now - 7 * 3600000)
  const day = local.getTime() / 86400000
  const summer = 0.5 + 0.5 * Math.cos(((day - 204) * 2 * Math.PI) / 365.2425)
  const warm = Math.cos((day - 15 / 24) * 2 * Math.PI)
  const front = 0.5 + 0.32 * Math.sin(day * 1.72) + 0.18 * Math.cos(day * 4.86)
  const clouds = Math.round(Math.min(100, 8 + 30 * (1 - summer) + front * 78))
  const temperature = Math.round(4 + 14 * summer + warm * (2 + summer * 3) + 3 * Math.sin(day * 0.54))
  const precipitation = Math.max(0, (clouds - 88) / 5)
  return {
    time: new Date(now).toISOString(),
    temperature,
    wind: Math.round(4 + front * 16),
    clouds,
    precipitation,
    snow: precipitation > 0 && temperature <= 0,
  }
}

const symbols = {
  local: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18M12 7v5l3 2',
  night: 'M20.5 14.5A9 9 0 1 1 9.5 3.5a8 8 0 0 0 11 11Z',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  dusk: 'M2 16h20M6 20h12M6 16a6 6 0 0 1 12 0M12 3v3M4 7l2 2m14-2-2 2',
  rain: 'M6 15a4 4 0 0 1 0-8 6 6 0 0 1 11.6 1A4 4 0 0 1 19 16M8 17l-1 3m6-4-1 3m5-1-1 3',
  snow: 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4 0-1-4M20 14l-4 0 1 4M7 18l1-4-4 0M17 6l-1 4 4 0',
  cloud: 'M6 18a5 5 0 0 1 0-10 6 6 0 0 1 11.6 1A4.5 4.5 0 0 1 18 18Z',
}
function glyph(id) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85"><path d="' +
    symbols[id] +
    '"/></svg>'
  )
}

async function current() {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    timeformat: 'unixtime',
    current: 'temperature_2m,precipitation,wind_speed_10m,cloud_cover,snowfall,weather_code',
  })
  const result = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(8000),
  })
  if (!result.ok) throw new Error('Weather unavailable')
  const { current: w } = await result.json()
  if (
    ![
      w.time,
      w.temperature_2m,
      w.cloud_cover,
      w.wind_speed_10m,
      w.precipitation,
      w.snowfall,
      w.weather_code,
    ].every(Number.isFinite) ||
    Math.abs(Date.now() - w.time * 1000) > 3600000 ||
    w.cloud_cover < 0 ||
    w.cloud_cover > 100 ||
    w.wind_speed_10m < 0 ||
    w.wind_speed_10m > 300 ||
    w.precipitation < 0
  )
    throw new Error('Invalid weather')
  return {
    time: new Date(w.time * 1000).toISOString(),
    temperature: w.temperature_2m,
    clouds: w.cloud_cover,
    wind: w.wind_speed_10m,
    precipitation: w.precipitation,
    snow: w.snowfall > 0,
    fog: [45, 48].includes(w.weather_code),
  }
}

export function weatherControls({ open, close, body, t, button, apply, read, save }) {
  const hud = document.querySelector('#weather')
  const names = {
    christmas: t('Heiligabend', 'Christmas Eve'),
    local: t('Ortszeit', 'Local time'),
    night: t('Nacht', 'Night'),
    sun: t('Sonne', 'Sunny'),
    dusk: t('Abendrot', 'Sunset'),
    rain: t('Regen', 'Rain'),
    snow: t('Schnee', 'Snow'),
    replay: t('Archiv', 'Replay'),
    now: t('Abruf', 'Snapshot'),
  }
  let mode,
    values,
    altitude,
    hour = 12
  const fmt = new Intl.DateTimeFormat(document.documentElement.lang, {
    timeZone: zone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const title = t('Wetter in Deep Cove', 'Deep Cove weather')
  const key = 'brickside.08.deepCove.sky'
  let refreshInfo
  function change(id, data) {
    altitude = apply(data)
    mode = id
    values = data
    const icon = values.snow
      ? 'snow'
      : values.precipitation
        ? 'rain'
        : values.clouds > 60
          ? 'cloud'
          : altitude < -5
            ? 'night'
            : altitude < 15
              ? 'dusk'
              : 'sun'
    hud.innerHTML =
      glyph(icon) +
      '<span>' +
      Math.round(values.temperature) +
      ' °C</span><i></i><time>' +
      clock.format(new Date(values.time)) +
      '</time><b>' +
      names[id] +
      '</b>'
    hud.dataset.mode = id
    hud.title = title
    hud.setAttribute('aria-label', hud.title)
  }
  function archive() {
    change('replay', replay[hour])
  }
  function show() {
    open(
      title,
      '<section class="conditions"><strong>Deep Cove · Indian Arm</strong><span>North Vancouver · BC · UTC−7</span><p></p><small></small><small class="status"></small></section>' +
        '<div class="seasons"></div><div class="archive"></div><div class="sources"></div>',
    )
    const seasons = body.querySelector('.seasons'),
      sources = body.querySelector('.sources')
    const info = body.querySelector('.conditions')
    function describe() {
      info.querySelector('p').textContent =
        values.temperature +
        ' °C   ·   ' +
        Math.round(values.wind) +
        ' km/h   ·   ' +
        Math.round(values.clouds) +
        ' % ' +
        t('Wolken', 'cloud')
      info.querySelector('small').textContent =
        fmt.format(new Date(values.time)) +
        '  ·  ' +
        t('Sonnenhöhe ', 'Sun altitude ') +
        Math.round(altitude) +
        '°'
      info.querySelector('.status').textContent =
        mode === 'now'
          ? 'Open-Meteo · ' + t('Abruf um ', 'Snapshot at ') + clock.format(new Date(values.sampled))
          : mode === 'replay'
            ? t('Archiv · Modellvorhersage', 'Archive · Model forecast')
            : mode === 'local'
              ? t('Ortszeit · Simuliertes Wetter', 'Local time · Simulated weather')
              : t('Spielszene · ', 'Preset · ') + names[mode]
      seasons.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', mode === b.dataset.id))
    }
    refreshInfo = () => {
      if (info.isConnected && info.closest('dialog').open) describe()
    }
    for (const id of ['local', ...Object.keys(scenes)]) {
      const b = button(seasons, names[id], () => {
        change(id, scenes[id] ?? localWeather(Date.now()))
        save(key, id)
        close()
      })
      b.dataset.id = id
      b.innerHTML = glyph(id) + names[id]
    }
    const hist = body.querySelector('.archive')
    const replayButton = button(hist, names.replay, () => {
      archive()
      close()
    })
    const slider = document.createElement('input')
    slider.type = 'range'
    slider.setAttribute('aria-label', t('Archivstunde', 'Replay hour'))
    slider.min = 0
    slider.max = 23
    slider.value = hour
    slider.oninput = () => {
      hour = Number(slider.value)
      archive()
      describe()
      time()
    }
    function time() {
      replayButton.textContent = names.replay + ' · ' + fmt.format(new Date(replay[hour].time))
      replayButton.setAttribute('aria-label', replayButton.textContent)
      replayButton.title = replayButton.textContent
    }
    time()
    hist.append(slider)
    hist.insertAdjacentHTML(
      'beforeend',
      '<small>GEM HRDPS · Open-Meteo · ' + t('24 Stunden in Deep Cove', '24 hours in Deep Cove') + '</small>',
    )
    if (location.origin !== 'http://127.0.0.1:8765') {
      const live = button(sources, t('Wetter jetzt laden', 'Load current weather'), async () => {
        live.disabled = true
        const msg = sources.querySelector('small')
        msg.textContent = t('Wetter wird geladen …', 'Loading weather …')
        try {
          const snapshot = await current()
          if (!live.isConnected || !live.closest('dialog').open) return
          change('now', { ...snapshot, sampled: snapshot.time, time: new Date().toISOString() })
          close()
        } catch {
          msg.textContent = t(
            'Kein aktuelles Wetter verfügbar. Die Szene bleibt erhalten.',
            'No fresh weather available. Your scene is unchanged.',
          )
          live.disabled = false
        }
      })
      sources.insertAdjacentHTML(
        'beforeend',
        '<small>' +
          t(
            'Einmaliger Modellabruf bei Open-Meteo für Deep Cove. Dein Standort wird nicht abgefragt.',
            'One model snapshot from Open-Meteo for Deep Cove. Your location is never requested.',
          ) +
          '</small>',
      )
    }
    sources.insertAdjacentHTML(
      'beforeend',
      '<small>' +
        'Earth Twin · © OpenStreetMap contributors' +
        ' · <a href="./sources.txt">' +
        t('Quellen', 'Sources') +
        '</a></small>',
    )
    describe()
  }
  const id = read(key, 'christmas')
  if (Object.hasOwn(scenes, id)) change(id, scenes[id])
  else change('local', localWeather(Date.now()))

  // Only the sun and clock track real time after a one-off weather fetch.
  function tick() {
    if (mode !== 'local' && mode !== 'now') return
    const now = Date.now()
    if (Math.floor(now / 60000) === Math.floor(Date.parse(values.time) / 60000)) return
    change(mode, mode === 'local' ? localWeather(now) : { ...values, time: new Date(now).toISOString() })
    refreshInfo?.()
  }
  setInterval(tick, 1000)
  document.addEventListener('visibilitychange', tick)
  hud.onclick = show
  return show
}
