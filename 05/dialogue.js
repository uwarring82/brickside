// The only allowed audio requests are these prerecorded, fixed German lines.
// Never construct a URL from player text or from a model response.
export const german = Object.freeze({
  'bo-hallo':
    'Hallo, ich bin Bo! Was fehlt in unserer Stadt? Erzähl mir deine Idee oder wähle einen Bausatz.',
  'mila-hallo':
    'Ich bin Mila, die Architektin. Ich zeichne deinen Plan. Welche Farbe und welcher Platz gefallen dir?',
  'bo-notiert': 'Hab ich notiert! Schau dir unseren Vorschlag an. Du kannst alles noch ändern.',
  'mila-notiert': 'Das habe ich mir aufgeschrieben. Schau dir den Plan an. Passt das so für dich?',
  'bo-idee': 'Ich habe deine Idee aufgeschrieben. Für heute haben wir diese vier Bausätze.',
  'mila-idee':
    'Deine Idee steht im Notizbuch. Welchen von unseren vier Bausätzen möchtest du ausprobieren?',
  'mila-treehouse': 'Ein Baumhaus! Ich plane eine Leiter und eine Schaukel für dich ein.',
  'mila-stage': 'Eine Musikbühne! Wie wäre es mit bunten Scheinwerfern über der Bühne?',
  'mila-garden': 'Ein Blumengarten! Ich zeichne dir einen Bogen mit einem großen Schmetterling.',
  'mila-ice': 'Eine Eisdiele! Was hältst du von einer riesigen Eistüte auf dem Dach?',
  'mila-plan':
    'Hier ist dein Bauplan. Dreh das Modell und schau es dir von allen Seiten an. Du entscheidest, wann wir bauen.',
  'mila-ersetzen': 'Hier steht schon etwas. Möchtest du es ersetzen oder einen anderen Platz aussuchen?',
  'mila-aendern': 'Klar, wir können den Plan ändern. Was wünschst du dir?',
  'bo-bauen': 'Los geht’s! Stein auf Stein.',
  'bo-fertig': 'Fertig! Schau dich um. Wie gefällt dir dein neues Bauwerk?',
  'bo-buch': 'Hier sind unsere Notizen. Was möchtest du dir noch einmal ansehen?',
  'bo-zurueck': 'Sollen wir den letzten Bau rückgängig machen?',
  'bo-verwerfen': 'Der Entwurf ist weg. Womit wollen wir weitermachen?',
})

export function crewAudio({ read, save, speak, stopVoice, onState }) {
  const player = new Audio()
  player.preload = 'none'
  player.setAttribute('playsinline', '')
  document.body.append(player)
  const preference = 'brickside.crewSound'
  let enabled = read(preference, true) !== false
  let serial = 0,
    playing = '',
    current = null
  function state(id) {
    playing = id
    onState({ enabled, playing })
  }
  function stop() {
    serial++
    player.onerror = player.onended = player.onplaying = null
    player.pause()
    stopVoice()
    state('')
  }
  function play(id, failed = () => {}) {
    if (!Object.hasOwn(german, id)) return
    stop()
    current = id
    if (!enabled || document.hidden) return
    const ticket = serial
    // An interrupted clip must never speak over a new line or microphone input.
    function fallback() {
      if (ticket !== serial) return
      stop()
      if (enabled && !document.hidden && !speak(german[id])) failed()
    }
    player.onended = () => {
      if (ticket === serial) state('')
    }
    player.onplaying = () => {
      if (ticket === serial) state(id)
    }
    player.onerror = fallback
    try {
      player.src = new URL('../04/audio/' + id + '.mp3', import.meta.url).href
      player.play()?.catch(fallback)
    } catch {
      fallback()
    }
  }
  function toggle() {
    enabled = !enabled
    save(preference, enabled)
    if (!enabled) stop()
    else if (current) play(current)
    else state('')
  }
  function forget() {
    current = null
    stop()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
  })
  window.addEventListener('pagehide', stop)
  return {
    play,
    stop,
    toggle,
    forget,
    get enabled() {
      return enabled
    },
    get playing() {
      return playing
    },
  }
}
