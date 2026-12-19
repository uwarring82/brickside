// Only these data choices can ever become meshes or go into a save.
// Free text can suggest changes. It cannot grant approval.
export const kinds = ['treehouse', 'ice', 'stage', 'garden']
export const paints = {
  pink: '#fa4776',
  teal: '#10bca9',
  gold: '#ffbc16',
  purple: '#9661d7',
  blue: '#367edd',
}
export const sites = [
  [-11, 11],
  [11, 11],
  [38, -7],
]

export function choices(input) {
  return {
    kind: kinds.includes(input?.kind) ? input.kind : null,
    color: Object.keys(paints).includes(input?.color) ? input.color : null,
    lot: [0, 1, 2].includes(input?.lot) ? input.lot : null,
  }
}
export function ready(p) {
  return Object.values(choices(p)).every((v) => v !== null)
}
export function revise(previous, patch) {
  const next = choices(previous)
  for (const [key, value] of Object.entries(choices(patch))) if (value !== null) next[key] = value
  return next
}
export function parse(text) {
  const find = (patterns) => patterns.find(([re]) => re.test(text))?.[1] ?? null
  return {
    kind: find([
      [/baumhaus|tree.?house/i, 'treehouse'],
      [/eisdiele|eisladen|eisstand|\beis\b|ice.?cream|gelato|eiscaf/i, 'ice'],
      [/bühne|buehne|konzert|musik|music|stage/i, 'stage'],
      [/garten|blumen|schmetterling|garden|flower|butterfl/i, 'garden'],
    ]),
    color: find([
      [/rosa|pink/i, 'pink'],
      [/türkis|tuerkis|mint|teal|aqua/i, 'teal'],
      [/gelb|gold|yellow/i, 'gold'],
      [/lila|violett?|purple/i, 'purple'],
      [/blau|blue/i, 'blue'],
    ]),
    lot: find([
      [/west|platz 1|plot 1/i, 0],
      [/ostplatz|osten|east|platz 2|plot 2/i, 1],
      [/\bpark\b|platz 3|plot 3/i, 2],
    ]),
  }
}
export function restore(record) {
  const clean = { plots: [null, null, null], history: [], draft: choices(record?.draft) }
  clean.plots = clean.plots.map((_, i) => {
    const p = choices(record?.plots?.[i])
    return ready(p) && p.lot === i ? p : null
  })
  if (Array.isArray(record?.history))
    for (const item of record.history.slice(-24)) {
      if (
        [0, 1, 2].includes(item?.lot) &&
        (item.before === null || (ready(item.before) && item.before.lot === item.lot))
      ) {
        clean.history.push({ lot: item.lot, before: item.before === null ? null : choices(item.before) })
      }
    }
  return clean
}
export function approve(book, snapshot) {
  if (!ready(snapshot) || Object.keys(choices(snapshot)).some((k) => snapshot[k] !== book.draft[k]))
    return false
  const p = choices(snapshot)
  book.history.push({ lot: p.lot, before: book.plots[p.lot] })
  book.history = book.history.slice(-24)
  book.plots[p.lot] = p
  book.draft = choices(null)
  return true
}
export function undo(book) {
  const change = book.history.pop()
  if (!change) return false
  book.plots[change.lot] = change.before
  return true
}
