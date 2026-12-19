import * as T from 'three'
import { crewAudio, german } from './dialogue.js'
import { doll } from './models.js'
import { hardhat, kit } from './kits.js'
import { bake } from './town.js'
import { preview, dispose } from './studio.js'
import { localSpeech, macSpeech } from './voice.js'
import { kinds, paints, sites, choices, revise, parse, restore, approve, undo } from './plans.js'

const mac = location.origin === 'http://127.0.0.1:8765'
const key = 'brickside.04.town'

export function workshop({
  scene,
  camera,
  world,
  walls,
  render,
  visit,
  read,
  save,
  open,
  close,
  body,
  panel,
  button,
  actions,
  icons,
  icon,
  t,
  lang,
  say,
}) {
  const book = restore(read(key, read('brickside.03.town', null))),
    placed = [],
    notes = [],
    helpers = []
  const title = {
    treehouse: t('Baumhaus', 'Treehouse'),
    stage: t('Musikbühne', 'Music stage'),
    ice: t('Eisdiele', 'Ice cream shop'),
    garden: t('Blumengarten', 'Flower garden'),
  }
  const colors = t(['Pink', 'Türkis', 'Gelb', 'Lila', 'Blau'], ['Pink', 'Teal', 'Gold', 'Purple', 'Blue'])
  const names = t(['Westplatz', 'Ostplatz', 'Park'], ['West Square', 'East Square', 'Park'])
  const colorName = (c) => colors[Object.keys(paints).indexOf(c)]
  const crew = t(['Bo · Baumeister', 'Mila · Architektin'], ['Bo · Builder', 'Mila · Architect'])
  let speech = localSpeech(lang),
    availability = 'unknown',
    useModel = false,
    active = 0,
    reply = '',
    session = 0,
    cancel = null,
    recording = false,
    sketch
  if (read(key, null) === null) save(key, book)
  const de = lang === 'de'
  let afterBuild, currentClip
  const stopVoice = () => speech.stop()
  const voices = crewAudio({ read, save, stopVoice, speak: (line) => speech.speak(line), onState: reflect })
  icons.quiet = 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6 M16 15l6-6'
  icons.repeat = 'M3 10a9 9 0 1 1 1 7 M3 4v6h6 M10 9l5 3-5 3Z'
  const mute = button(panel.querySelector('.top'), 'Stumm schalten', () => voices.toggle(), '', 'mute')
  panel.querySelector('#close').before(mute)
  mute.hidden = true
  function reflect({ enabled, playing }) {
    mute.title = enabled ? 'Stumm schalten' : 'Ton einschalten'
    mute.setAttribute('aria-label', mute.title)
    mute.innerHTML = icon(enabled ? 'sound' : 'quiet')
    mute.dataset.muted = String(!enabled)
    panel.classList.toggle('speaking', !!playing)
    const replay = body.querySelector('.replay')
    if (de && replay) replay.disabled = !enabled || recording
  }
  function cue(id, autoplay = true) {
    currentClip = id
    if (!de || !id) return
    mute.hidden = false
    mute.disabled = false
    reflect(voices)
    if (autoplay) voices.play(id)
  }
  function caption(id, cls = '') {
    if (!de) return
    const row = add(body, 'div', 'cue ' + cls)
    add(row, 'span', '', german[id])
    button(row, 'Vorlesen', () => voices.play(id), 'repeat', 'replay')
  }
  const figures = [
    { shirt: '#159295', pants: '#145688', skin: '#bd7855', style: 0, hair: '#482338' },
    { shirt: '#9849bb', pants: '#354762', skin: '#f6ae7c', hair: '#783729', style: 1 },
  ]
  const role = (i) => (i === 0 ? 'builder' : 'architect')
  function add(parent, tag, cls = '', text = '') {
    const el = document.createElement(tag)
    el.className = cls
    el.textContent = text
    parent.append(el)
    return el
  }
  function persist() {
    const ok = save(key, book)
    if (!ok) say(t('Nur für dieses Spiel gespeichert.', 'Saved for this session only.'))
    return ok
  }
  function figure(i) {
    const person = doll(figures[i]),
      hat = bake(hardhat(i === 0 ? '#ffbd30' : '#fffdf2'))
    hat.position.y = 1.68
    person.add(hat)
    return person
  }
  for (let i = 0; i < 2; i++) {
    const m = figure(i),
      x = i ? 1.82 : -1.82
    m.position.set(x, 0, -4.55)
    m.rotation.y = i ? -0.26 : 0.32
    m.traverse((p) => {
      if (p.isMesh) p.castShadow = p.receiveShadow = true
    })
    scene.add(m)
    helpers.push(m)
    walls.push({ x, z: -4.55, w: 0.37, d: 0.32 })
  }
  const ray = new T.Raycaster()
  let pointer
  world.addEventListener('pointerdown', (e) => (pointer = [e.clientX, e.clientY]))
  world.addEventListener('pointerup', (e) => {
    if (!pointer || Math.hypot(e.clientX - pointer[0], e.clientY - pointer[1]) > 9) return
    ray.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }, camera)
    const hit = ray.intersectObjects(scene.children, true)[0]
    if (!hit || hit.distance > 16) return
    for (let m = hit.object; m; m = m.parent)
      if (helpers.includes(m)) {
        talk(helpers.indexOf(m))
        break
      }
  })
  function view(lot) {
    const [x, z] = sites[lot]
    return { x, z: z + 12.6, yaw: 0, pitch: 0.137 }
  }
  function install(lot, animate = false) {
    const old = placed[lot],
      p = book.plots[lot]
    if (old) {
      scene.remove(old.model)
      dispose(old.model)
      walls.splice(walls.indexOf(old.box), 1)
      placed[lot] = null
    }
    if (!p) {
      render(true)
      return
    }
    const [x, z] = sites[lot],
      model = new T.Group()
    const layers = kit(p.kind, paints[p.color]).children.map((g) => bake(g))
    model.position.set(x, 0.04, z)
    scene.add(model)
    const box = { x, z, w: 4, d: 3 }
    walls.push(box)
    placed[lot] = { model, box }
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      model.add(...layers)
      render(true)
      return
    }
    const start = performance.now()
    function frame(now) {
      if (placed[lot]?.model !== model) return
      const elapsed = (now - start) / 395
      for (let i = 0; i < layers.length; i++) {
        const layer = layers[i]
        if (i > elapsed) break
        if (!layer.parent) model.add(layer)
        layer.position.y = Math.max(0, 1 - (elapsed - i) * 1.25) ** 2 * 1.55
      }
      render(elapsed >= layers.length)
      if (elapsed < layers.length) requestAnimationFrame(frame)
      else if (!de && !panel.open) say('All done! Take a look.')
    }
    requestAnimationFrame(frame)
  }
  book.plots.forEach((p, i) => {
    if (p) install(i)
  })
  function destinations() {
    return book.plots.flatMap((p, i) => (p ? [[title[p.kind] + ' · ' + names[i], view(i)]] : []))
  }
  const intro = (i) =>
    i === 0
      ? t(
          'Hallo! Was fehlt in unserer Stadt? Erzähl mir deine Idee oder wähle einen Bausatz.',
          'Hi! What is our town missing? Tell me your idea or pick a kit.',
        )
      : t(
          'Ich zeichne deinen Plan. Welche Farbe und welcher Platz gefallen dir?',
          'I’ll draw your plan. What colour and location do you like?',
        )
  function clear() {
    clearTimeout(afterBuild)
    mute.hidden = true
    voices.forget()
    currentClip = null
    session++
    cancel?.abort()
    cancel = null
    recording = false
    if (sketch) {
      dispose(sketch)
      sketch = null
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(afterBuild)
  })
  function titleFor(p) {
    return [title[p.kind], colorName(p.color), names[p.lot]].filter(Boolean).join(' · ')
  }
  function proposed() {
    const empty = book.plots.findIndex((p) => !p)
    return revise({ color: 'teal', lot: Math.max(0, empty) }, book.draft)
  }
  function reviseTo(p) {
    book.draft = revise(book.draft, p)
    persist()
  }
  function remember(text) {
    if (text) {
      notes.push(text)
      if (notes.length > 10) notes.shift()
    }
  }
  function readOut(text, host) {
    if (!speech.speak(text))
      host.textContent = t(
        'Keine passende lokale Stimme gefunden.',
        'No local voice found for this language.',
      )
  }
  function talk(i = 0, line = '', id = null) {
    clear()
    active = i
    if (!id && !line) id = i ? 'mila-hallo' : 'bo-hallo'
    reply = de && id ? german[id] : line || intro(i)
    open(crew[i])
    const ticket = session
    const head = add(body, 'div', 'chat')
    const pic = add(head, 'div', 'face')
    sketch = figure(i)
    preview(pic, sketch, 'crew')
    const msg = add(head, 'div', 'bubble', reply)
    msg.setAttribute('aria-live', 'polite')
    const field = add(body, 'textarea')
    field.rows = 2
    field.maxLength = 480
    field.autocomplete = 'off'
    field.spellcheck = false
    field.placeholder = t('z. B. „Ein lila Baumhaus im Park“', 'e.g. “A purple treehouse in the park”')
    field.setAttribute('aria-label', t('Meine Idee', 'My idea'))
    const bar = add(body, 'div', 'row toolbar')
    const mic = button(bar, t('Sprechen', 'Speak'), listen, 'mic')
    const speaker = button(
      bar,
      t('Vorlesen', 'Read aloud'),
      () => {
        if (de && id)
          voices.play(id, () => {
            status.textContent = 'Ton nicht verfügbar. Du kannst den Text mitlesen.'
          })
        else readOut(reply, status)
      },
      'repeat',
      'replay',
    )
    const send = button(bar, t('Idee notieren', 'Take note'), submit)
    const status = add(body, 'div', 'status')
    status.setAttribute('role', 'status')
    const mode = () =>
      [
        useModel ? t('KI auf diesem Mac', 'AI on this Mac') : t('Baukasten', 'Guided choices'),
        availability === 'available'
          ? t('Mikro lokal', 'Local mic')
          : t('Tippen oder wählen', 'Type or tap'),
      ].join(' · ')
    status.textContent = mode()
    mic.hidden = true
    async function check() {
      let input = localSpeech(lang)
      if (mac) {
        try {
          const response = await fetch('/api/status', {
            mode: 'same-origin',
            cache: 'no-store',
            redirect: 'error',
          })
          const data = await response.json()
          if (ticket !== session) return
          useModel = data.model === true
          if (data.voice === true) input = macSpeech(lang)
        } catch {
          if (ticket === session) useModel = false
        }
      }
      const state = await input.available()
      if (ticket !== session || !panel.open) return
      speech = input
      availability = state
      mic.hidden = state === 'unavailable'
      if (state === 'downloadable') {
        mic.textContent = t('Sprachpaket laden', 'Get speech pack')
        mic.title = mic.textContent
        mic.setAttribute('aria-label', mic.title)
      }
      status.textContent = mode()
    }
    cue(id)
    check()
    async function listen() {
      if (!recording) voices.stop()
      if (recording) {
        speech.finish()
        status.textContent = t('Wird erkannt …', 'Transcribing …')
        return
      }
      if (availability === 'downloadable') {
        mic.disabled = true
        status.textContent = t('Sprachpaket wird geladen …', 'Downloading language pack …')
        if (await speech.install()) {
          if (session === ticket) talk(i, reply, id)
        } else {
          mic.disabled = false
          status.textContent = t('Sprachpaket nicht verfügbar.', 'Language pack unavailable.')
        }
        return
      }
      recording = true
      send.disabled = speaker.disabled = mute.disabled = true
      mic.textContent = t('Stopp', 'Stop')
      mic.classList.add('hot')
      status.textContent = t('Sprich kurz. Prüfe danach den Text.', 'Speak briefly, then check the text.')
      const text = await speech.listen()
      if (ticket !== session) return
      recording = false
      send.disabled = mute.disabled = false
      speaker.disabled = de && !!id && !voices.enabled
      mic.innerHTML = icon('mic')
      mic.classList.remove('hot')
      if (text) field.value = (field.value + ' ' + text).trim().slice(0, 480)
      status.textContent = text
        ? t('Stimmt das? Du kannst den Text ändern.', 'Does that look right? Edit if needed.')
        : t(
            'Nichts verstanden. Tippe oder versuche es noch einmal.',
            'Try speaking again or type your idea.',
          )
    }
    async function submit() {
      const text = field.value.trim()
      if (!text) {
        field.focus()
        status.textContent = t('Schreib eine Idee oder wähle unten.', 'Type an idea or choose below.')
        return
      }
      voices.stop()
      remember(text)
      let patch = parse(text),
        answer = ''
      if (mac && useModel) {
        send.disabled = true
        mic.disabled = true
        field.disabled = true
        status.textContent = t('Dein Mac denkt nach …', 'Your Mac is thinking …')
        cancel = new AbortController()
        const c = cancel,
          timer = setTimeout(() => c.abort(), 48000)
        try {
          const response = await fetch('/api/plan', {
            method: 'POST',
            mode: 'same-origin',
            redirect: 'error',
            headers: { 'Content-Type': 'application/json' },
            signal: c.signal,
            body: JSON.stringify({ lang, role: role(i), text, current: choices(book.draft) }),
          })
          if (response.ok) {
            const data = await response.json()
            if (typeof data.reply === 'string') {
              patch = revise(patch, data)
              answer = data.reply.slice(0, 180)
            }
          }
        } catch {
        } finally {
          clearTimeout(timer)
        }
        if (ticket !== session || !panel.open) return
        if (!answer)
          answer = t(
            'Die KI macht Pause. Wir nutzen die Bausätze.',
            'AI is taking a break. Let’s use the kits.',
          )
      }
      reviseTo(patch)
      const responseId = answer
        ? null
        : (i ? 'mila-' : 'bo-') + (Object.values(patch).some((v) => v !== null) ? 'notiert' : 'idee')
      if (!answer)
        answer = Object.values(patch).some((v) => v !== null)
          ? t(
              'Notiert! Schau dir meinen Vorschlag an. Du kannst alles ändern.',
              'Noted! Check the suggestion. You can change anything.',
            )
          : t(
              'Ich habe deine Idee notiert. Für heute haben wir diese vier Bausätze.',
              'I wrote your idea down. We have these four kits today.',
            )
      talk(i, answer, responseId)
    }
    const pad = add(body, 'div', 'grid kits')
    for (const kind of kinds) {
      const b = button(pad, title[kind], () => {
        reviseTo({ kind })
        talk(
          1,
          t('Gute Wahl. Sollen wir den Plan zusammen ansehen?', 'Great choice! Shall we look at the plan?'),
          'mila-' + kind,
        )
      })
      b.setAttribute('aria-pressed', book.draft.kind === kind)
    }
    const summary = titleFor(book.draft)
    if (summary) add(body, 'div', 'draft', summary)
    if (book.draft.kind) button(body, t('Bauplan ansehen', 'See the plan'), plan, '', 'primary')
    const foot = add(body, 'div', 'row footer')
    button(foot, i ? t('Mit Bo sprechen', 'Talk to Bo') : t('Mit Mila sprechen', 'Talk to Mila'), () =>
      talk(1 - i),
    )
    button(foot, t('Notizbuch', 'Notebook'), notebook)
    if (book.history.length) button(foot, t('Rückgängig', 'Undo'), reverse)
  }
  function notebook() {
    clear()
    open(t('Unser Notizbuch', 'Our notebook'))
    caption('bo-buch')
    cue('bo-buch')
    add(
      body,
      'p',
      '',
      t(
        'Deine Worte bleiben nur bis zum Neuladen hier. Bitte keine persönlichen Angaben.',
        'Your words stay here until you reload. Leave out personal details.',
      ),
    )
    for (const text of notes) add(body, 'p', 'memo', text)
    if (notes.length)
      button(body, t('Notizen löschen', 'Clear notes'), () => {
        notes.length = 0
        notebook()
      })
    add(body, 'h2', '', t('Deine Stadt', 'Your town'))
    for (const [i, p] of book.plots.entries()) {
      if (p) button(body, titleFor(p), () => visit(view(i)), '', 'visit')
      else add(body, 'p', '', names[i] + t(' · frei', ' · open'))
    }
    if (titleFor(book.draft)) {
      add(body, 'p', 'draft', t('Entwurf · ', 'Draft · ') + titleFor(book.draft))
      button(body, t('Entwurf verwerfen', 'Discard draft'), () => {
        book.draft = choices(null)
        persist()
        talk(0, '', 'bo-verwerfen')
      })
    }
    button(body, t('Zum Bauteam', 'Back to the crew'), () => talk(active), '', 'primary')
  }
  function reverse() {
    clear()
    const { lot, before } = book.history.at(-1)
    open(t('Bau rückgängig machen?', 'Undo this build?'))
    caption('bo-zurueck')
    cue('bo-zurueck')
    add(body, 'p', '', titleFor(book.plots[lot]))
    add(
      body,
      'p',
      '',
      before
        ? t('Vorheriger Bau · ', 'Restore · ') + title[before.kind]
        : t('Der Platz wird wieder frei.', 'The plot will be empty again.'),
    )
    button(
      body,
      t('Ja, rückgängig machen', 'Yes, undo'),
      () => {
        undo(book)
        persist()
        install(lot)
        visit(view(lot), lot)
      },
      '',
      'primary',
    )
    button(body, t('Behalten', 'Keep it'), () => talk())
  }
  function plan() {
    if (!book.draft.kind) return talk(0)
    const p = proposed()
    const planId = book.plots[p.lot] ? 'mila-ersetzen' : 'mila-plan'
    const changed = currentClip !== planId
    if (changed) clear()
    else if (sketch) {
      dispose(sketch)
      sketch = null
    }
    reviseTo(p)
    open(t('Milas Bauplan', 'Mila’s plan'))
    const host = add(body, 'div', 'preview')
    sketch = bake(kit(p.kind, paints[p.color]))
    preview(host, sketch, 'kit')
    add(body, 'h2', 'planTitle', titleFor(p))
    const swatches = add(body, 'div', 'choice paints')
    for (const [j, color] of Object.keys(paints).entries()) {
      const b = button(
        swatches,
        colors[j],
        () => {
          reviseTo({ color })
          plan()
        },
        '',
        'swatch',
      )
      b.textContent = ''
      b.style.background = paints[color]
      b.setAttribute('aria-pressed', color === p.color)
    }
    const lots = add(body, 'div', 'choice')
    for (const [lot, name] of names.entries()) {
      const b = button(lots, name, () => {
        reviseTo({ lot })
        plan()
      })
      b.setAttribute('aria-pressed', p.lot === lot)
    }
    const old = book.plots[p.lot]
    caption(planId, old ? 'warn' : '')
    cue(planId, changed)
    if (!de || old)
      add(
        body,
        'div',
        old ? 'warn' : 'status',
        old
          ? t('Ersetzt deinen bisherigen Bau · ', 'Replaces the current build · ') + title[old.kind]
          : t(
              'Der Platz ist frei. Zum Drehen über das Modell wischen.',
              'The plot is free. Drag the model to rotate it.',
            ),
      )
    // This is the only transition from a suggestion to a changed plot.
    const accept = button(
      body,
      old ? t('Ja, ersetzen und bauen', 'Yes, replace and build') : t('Ja, so bauen!', 'Yes, build it!'),
      () => {
        if (!approve(book, p)) return talk(1)
        const saved = persist()
        visit(view(p.lot), p.lot)
        install(p.lot, true)
        if (de) {
          voices.play('bo-bauen')
          say(saved ? 'Bo · ' + german['bo-bauen'] : 'Nur für dieses Spiel gespeichert.', 3000)
          const ticket = session
          afterBuild = setTimeout(() => {
            if (ticket !== session || panel.open || document.hidden) return
            say('Bo · ' + german['bo-fertig'], 4900)
            voices.play('bo-fertig')
          }, 3400)
        } else
          say(
            saved
              ? t('Los geht’s!', 'Here we go!')
              : t('Nur für dieses Spiel gespeichert.', 'Saved for this session only.'),
          )
      },
      '',
      'primary',
    )
    accept.id = 'approve'
    const edit = add(body, 'div', 'row footer')
    button(edit, t('Plan ändern', 'Revise plan'), () => talk(1, '', 'mila-aendern'))
    button(edit, t('Verwerfen', 'Discard'), () => {
      book.draft = choices(null)
      persist()
      talk(0, '', 'bo-verwerfen')
    })
  }
  icons.chat =
    'M20 3H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3v5l6-5h7a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z M7 10h.1 M12 10h.1 M17 10h.1'
  icons.mic = 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0Z M5 10a7 7 0 0 0 14 0 M12 17v4 M9 21h6'
  icons.sound = 'M3 9h4l5-5v16l-5-5H3z M16 9q3 3 0 6 M19 6q6 6 0 12'
  const text = t('Bauteam', 'Builders')
  const b = button(actions, text, () => talk(0), '', 'team')
  b.innerHTML = icon('chat') + text
  actions.prepend(b)
  return {
    destinations,
    talk,
    interrupt: clear,
    occupied: () => book.plots.map((p) => p && paints[p.color]),
  }
}
