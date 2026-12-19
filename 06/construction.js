// Each visible frame can settle at most one placement. Slow devices never skip
// parts to catch up with the clock. Reduced motion removes the descent only.
export function construct({ build, title, button, t, render, finish, click, resume, checkpoint }) {
  const panel = document.querySelector('#panel')
  const host = document.querySelector('#construction')
  const hud = document.createElement('section')
  hud.className = 'build'
  hud.innerHTML = '<div><b></b><span></span></div><progress></progress><div class="buildControls"></div>'
  hud.querySelector('b').textContent = title
  const meter = hud.querySelector('progress'),
    count = hud.querySelector('span')
  meter.max = build.total
  meter.setAttribute('aria-label', title)
  const controls = hud.lastChild
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  let index = resume?.index ?? 0,
    progress = 0,
    paused = resume?.paused === true
  let speed = [4, 12].includes(resume?.speed) ? resume.speed : 1,
    last = performance.now(),
    frame
  function save() {
    checkpoint(index === build.total ? null : { index, paused, speed })
  }
  function report() {
    count.textContent = index + ' / ' + build.total
    meter.value = index
    save()
  }
  function stop() {
    cancelAnimationFrame(frame)
    hud.remove()
  }
  function settle() {
    build.place(index++)
    progress = 0
    report()
    click()
    render(index === build.total)
    if (index === build.total) {
      stop()
      finish()
    }
  }
  function update(now) {
    const delta = Math.max(0, Math.min(100, now - last))
    last = now
    if (!paused && !document.hidden && !panel.open) {
      progress += (delta * speed) / 190
      if (progress >= 1) settle()
      else if (!still.matches) {
        build.place(index, 0.84 * (1 - progress * progress))
        render(false)
      }
    }
    if (index < build.total) frame = requestAnimationFrame(update)
  }
  const pause = button(controls, 'Pause', () => {
    paused = !paused
    sync()
  })
  const step = button(controls, t('Ein Stein', 'One brick'), settle)
  const rate = button(controls, t('Bautempo', 'Build speed'), () => {
    speed = speed === 1 ? 4 : speed === 4 ? 12 : 1
    sync()
  })
  function sync() {
    pause.textContent = paused ? t('Weiter', 'Resume') : 'Pause'
    pause.setAttribute('aria-label', pause.textContent)
    pause.title = pause.textContent
    step.disabled = !paused
    last = performance.now()
    rate.textContent = speed + '×'
    rate.title = t('Bautempo', 'Build speed') + ' · ' + rate.textContent
    save()
  }
  sync()
  host.append(hud)
  build.begin(index)
  report()
  render(true)
  frame = requestAnimationFrame(update)
  return stop
}
