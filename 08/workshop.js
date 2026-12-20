import { unpack } from './grid.js'
import { manualModel } from './bench.js'
import { outdoors } from './bake.js'
import * as T from 'three'
import { crewAudio, german } from './dialogue.js'
import { doll } from './models.js'
import { assembly, prepare } from './assembly.js'
import { landmarkNames, siteNames, siteView } from './layout.js'
import { construct } from './construction.js'
import { preview, dispose } from './studio.js'
import { localSpeech, macSpeech } from './voice.js'
import {
  kinds,
  numbered as friends,
  friends as collectionIds,
  seasonal,
  paints,
  sites,
  choices,
  revise,
  parse,
  restore,
  approve,
  undo,
} from './plans.js'

const mac = location.origin === 'http://127.0.0.1:8765'
const key = 'brickside.08.town'

export function workshop({
  scene,
  camera,
  world,
  walls,
  signs,
  currentLot,
  selectPlot,
  render,
  visit,
  brickSound,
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
  const book = restore(
      read(
        key,
        read(
          'brickside.07.town',
          read(
            'brickside.06.town',
            read('brickside.05.town', read('brickside.04.town', read('brickside.03.town', null))),
          ),
        ),
      ),
    ),
    placed = [],
    notes = [],
    helpers = []
  const title = {
    manual: t('Eigener Bau', 'Custom build'),
    beacon: t('Leuchtturm', 'Lighthouse'),
    lodge: t('Waldhütte', 'Forest lodge'),
    rescue: t('Tierrettung', 'Pet rescue'),
    treehouse: t('Baumhaus', 'Treehouse'),
    stage: t('Musikbühne', 'Music stage'),
    ice: t('Eisdiele', 'Ice cream shop'),
    garden: t('Blumengarten', 'Flower garden'),
    ...landmarkNames(t),
  }
  const colors = t(['Pink', 'Türkis', 'Gelb', 'Lila', 'Blau'], ['Pink', 'Teal', 'Gold', 'Purple', 'Blue'])
  const names = siteNames(t)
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
  let currentClip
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
    { shirt: '#ff8613', pants: '#145688', skin: '#bd7955', style: 0, hair: '#482338' },
    { shirt: '#9849bb', pants: '#354762', skin: '#f6b483', hair: '#783729', style: 1 },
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
    return doll({ ...figures[i], hat: 'ears', accent: i ? '#146b76' : '#ac1f39', role: role(i) })
  }
  for (let i = 0; i < 2; i++) {
    const m = figure(i),
      x = i ? -27.54 : -28.87
    m.position.set(x, 0, 12.6)
    m.rotation.y = i ? -0.26 : 0.32
    m.traverse((p) => {
      if (p.isMesh) p.castShadow = p.receiveShadow = true
    })
    scene.add(m)
    const shade = new T.Mesh(
      new T.PlaneGeometry(1.47, 0.87),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec2 v; void main(){gl_FragColor=vec4(.04,.06,.10,.38*(1.-smoothstep(.0,.5,length(v-.5))));}',
      }),
    )
    shade.rotation.x = -Math.PI / 2
    shade.position.set(x, -0.017, m.position.z)
    shade.raycast = () => {}
    scene.add(shade)
    helpers.push(m)
    walls.push({ x, z: 12.6, w: 0.37, d: 0.32 })
  }
  const ray = new T.Raycaster()
  ray.far = 16
  let pointer
  world.addEventListener('pointerdown', (e) => (pointer = [e.clientX, e.clientY]))
  world.addEventListener('pointerup', (e) => {
    if (document.body.matches('.building,.playing')) return
    if (!pointer || Math.hypot(e.clientX - pointer[0], e.clientY - pointer[1]) > 9) return
    ray.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }, camera)
    if (!ray.intersectObjects([...helpers, ...signs], true).length) return
    const hit = ray.intersectObjects(scene.children, true)[0]
    if (!hit || hit.distance > 16) return
    if (signs.includes(hit.object)) {
      const i = hit.object.userData.lot
      reviseTo({ lot: i })
      return selectPlot(i)
    }
    for (let m = hit.object; m; m = m.parent)
      if (helpers.includes(m)) {
        talk(helpers.indexOf(m))
        break
      }
  })
  function view(lot) {
    return siteView(lot, innerWidth / innerHeight < 0.82)
  }
  async function install(lot, animate = false, restoreSite = false) {
    const progressKey = key + '.work.' + lot
    const saved = restoreSite && read(progressKey, null)
    if (!restoreSite) save(progressKey, null)
    const old = placed[lot],
      p = book.plots[lot]
    if (old) {
      old.stop?.()
      scene.remove(old.model)
      dispose(old.model)
      for (const wall of old.boxes) walls.splice(walls.indexOf(wall), 1)
      placed[lot] = null
    }
    render(true)
    if (!p) return
    const ticket = session
    // Saved plots and undo may need geometry that wasn't previewed this session.
    if (!animate && friends.includes(p.kind)) {
      try {
        await prepare(p.kind)
      } catch {
        if (book.plots[lot] === p) say(t('Modell konnte nicht geladen werden.', 'Unable to load model.'))
        return
      }
      if (book.plots[lot] !== p) return
    }
    const build = p.kind === 'manual' ? { model: manualModel(p.bricks) } : assembly(p.kind, paints[p.color])
    if (p.kind !== 'manual')
      build.model.traverse((m) => {
        if (!m.isMesh || m.material.transparent) return
        m.material = m.material.clone()
        m.material.userData.site = true
        outdoors(m.material, null, 0)
      })
    const [x, z, face] = sites[lot],
      model = build.model
    model.position.set(x, 0.04, z)
    if (face < 0 && p.kind !== 'manual') model.rotation.y = Math.PI
    scene.add(model)
    const boxes =
      p.kind === 'manual'
        ? unpack(p.bricks)
            .filter((b) => b.y < 3)
            .map((b) => ({
              x: x + (b.x + b.w / 2 - 8) * 0.48,
              z: z + (b.z + b.d / 2 - 6) * 0.48,
              w: b.w * 0.24,
              d: b.d * 0.24,
            }))
        : [{ x, z, w: 4, d: 3 }]
    walls.push(...boxes)
    placed[lot] = { model, boxes }
    const resume =
      saved &&
      saved.kind === p.kind &&
      saved.color === p.color &&
      Number.isInteger(saved.index) &&
      saved.index >= 0 &&
      saved.index < build.total
        ? saved
        : null
    if (animate || resume) {
      placed[lot].stop = construct({
        build,
        resume,
        checkpoint: (progress) => save(progressKey, progress && { ...p, ...progress }),
        title: title[p.kind],
        button,
        t,
        render,
        click: brickSound,
        finish() {
          if (ticket !== session || panel.open || document.hidden) return
          if (de) {
            say('Bo · ' + german['bo-fertig'], 4900)
            voices.play('bo-fertig')
          } else say('All done! Take a look.')
        },
      })
    }
    render(true)
  }
  book.plots.forEach((p, i) => {
    if (p) install(i, false, true)
  })
  function destinations() {
    return book.plots.map((p, i) => [
      p ? title[p.kind] + ' · ' + names[i] : names[i] + t(' · frei', ' · open'),
      view(i),
    ])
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
  function titleFor(p) {
    return [
      title[p.kind],
      friends.includes(p.kind)
        ? (seasonal.includes(p.kind) ? 'LEGO ' : 'LEGO Friends ') + p.kind
        : colorName(p.color),
      names[p.lot],
    ]
      .filter(Boolean)
      .join(' · ')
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
        availability === 'available' ? t('Mikro lokal', 'Local mic') : t('Tippen oder wählen', 'Type or tap'),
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
        : t('Nichts verstanden. Tippe oder versuche es noch einmal.', 'Try speaking again or type your idea.')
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
              'Ich habe deine Idee notiert. Such dir einen Bausatz aus.',
              'I wrote your idea down. Pick a kit below.',
            )
      talk(i, answer, responseId)
    }
    const tabs = add(body, 'div', 'choice kitTabs')
    const pad = add(body, 'div', 'grid kits')
    const ownTab = button(tabs, 'Brickside', () => catalog(false))
    const friendsTab = button(tabs, 'LEGO Friends', () => catalog(true))
    const holidayTab = button(tabs, t('Weihnachten', 'Christmas'), () => catalog(2))
    function catalog(collection) {
      ownTab.setAttribute('aria-pressed', !collection)
      friendsTab.setAttribute('aria-pressed', collection === true)
      holidayTab.setAttribute('aria-pressed', collection === 2)
      pad.replaceChildren()
      for (const kind of collection === 2
        ? seasonal
        : collection
          ? collectionIds
          : kinds.filter((k) => !friends.includes(k))) {
        const b = button(pad, title[kind], () => {
          reviseTo({ kind })
          talk(
            1,
            t('Gute Wahl. Sollen wir den Plan zusammen ansehen?', 'Great choice! Shall we look at the plan?'),
            collection || ['lodge', 'rescue', 'beacon'].includes(kind) ? 'mila-notiert' : 'mila-' + kind,
          )
        })
        if (collection) {
          b.replaceChildren()
          const image = add(b, 'img')
          image.src = './kit-' + kind + '.png'
          image.alt = ''
          const label = add(b, 'span', '', title[kind])
          add(label, 'small', '', kind)
          b.setAttribute('aria-label', title[kind] + ' ' + kind)
        }
        b.setAttribute('aria-pressed', book.draft.kind === kind)
      }
    }
    catalog(seasonal.includes(book.draft.kind) ? 2 : friends.includes(book.draft.kind))
    const summary = titleFor(book.draft)
    if (summary) {
      const draft = add(body, 'div', 'draft', summary)
      if (book.draft.kind) {
        const review = button(body, t('Bauplan ansehen', 'See the plan'), plan, '', 'primary')
        if (friends.includes(book.draft.kind)) tabs.before(draft, review)
      }
    }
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
  async function plan() {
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
    const catalog = friends.includes(p.kind)
    if (catalog) {
      const pending = add(host, 'div', 'loading', t('LDraw-Modell wird geladen …', 'Loading LDraw model …'))
      try {
        await prepare(p.kind)
      } catch {
        if (!host.isConnected || !panel.open) return
        pending.textContent = t('Modell konnte nicht geladen werden.', 'Unable to load model.')
        button(body, t('Erneut versuchen', 'Retry'), plan)
        return
      }
      if (!host.isConnected || !panel.open) return
    }
    const build = assembly(p.kind, paints[p.color])
    sketch = build.model
    preview(host, sketch, 'kit')
    add(body, 'h2', 'planTitle', titleFor(p))
    add(body, 'div', 'partCount', build.total + t(' Teile · Stein für Stein', ' pieces · Brick by brick'))
    const swatches = !catalog && add(body, 'div', 'choice paints')
    if (!catalog)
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
    const lots = add(body, 'div', 'choice lot-choice')
    for (const [lot, name] of names.entries()) {
      const b = button(lots, name, () => {
        reviseTo({ lot })
        plan()
      })
      b.setAttribute('aria-pressed', p.lot === lot)
      b.dataset.lot = lot + 1
      b.classList.toggle('taken', !!book.plots[lot])
      b.title = name + ' · ' + (book.plots[lot] ? title[book.plots[lot].kind] : t('frei', 'open'))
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
  function meet() {
    // When visiting a vacant plot via the map, offer that site by default.
    const lot = currentLot()
    if (lot >= 0 && !book.plots[lot]) reviseTo({ lot })
    talk(0)
  }
  const b = button(actions, text, meet, '', 'team')
  b.innerHTML = icon('chat') + text
  actions.prepend(b)
  return {
    helpers,
    model: (i) => placed[i]?.model,
    bricks: (i) => book.plots[i]?.bricks || [],
    editable: (i) => i >= 0 && (!book.plots[i] || book.plots[i].kind === 'manual'),
    hand(i, data) {
      if (book.plots[i] && book.plots[i].kind !== 'manual') return
      book.history = book.history.filter((h) => h.lot !== i)
      book.plots[i] = data.length ? { kind: 'manual', color: 'teal', lot: i, bricks: data.slice() } : null
      persist()
      install(i)
      brickSound()
    },
    destinations,
    talk: meet,
    interrupt: clear,
    occupied: () => book.plots.map((p) => p && (paints[p.color] || '#c779b8')),
  }
}
