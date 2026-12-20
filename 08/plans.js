import { unpack } from './grid.js'
import { sites } from './layout.js'
export { sites }
// Only these data choices can ever become meshes or go into a save.
// Free text can suggest changes. It cannot grant approval.
export const friends = [
  '3183',
  '3186',
  '3187',
  '3933',
  '3934',
  '3935',
  '3936',
  '3937',
  '3938',
  '3939',
  '3942',
  '3316',
  '3188',
  '3063',
  '3061',
  '3315',
  '3932',
  '41092',
  '3189',
  '3185',
  '3930',
  '3931',
]
export const seasonal = ['40138', '561412']
export const numbered = [...friends, ...seasonal]
export const kinds = ['treehouse', 'ice', 'stage', 'garden', 'beacon', 'lodge', 'rescue', ...numbered]
export const paints = {
  pink: '#fa4776',
  teal: '#10bca9',
  gold: '#ffbc16',
  purple: '#9661d7',
  blue: '#367edd',
}
function validLot(i) {
  return Number.isInteger(i) && i >= 0 && i < sites.length
}

export function choices(input) {
  return {
    kind: kinds.includes(input?.kind) ? input.kind : null,
    color: numbered.includes(input?.kind)
      ? 'original'
      : Object.keys(paints).includes(input?.color)
        ? input.color
        : null,
    lot: validLot(input?.lot) ? input.lot : null,
  }
}
export function ready(p) {
  return Object.values(choices(p)).every((v) => v !== null)
}
export function revise(previous, patch) {
  const next = choices(previous)
  for (const [key, value] of Object.entries(choices(patch))) if (value !== null) next[key] = value
  return choices(next)
}
export function parse(text) {
  const find = (patterns) => patterns.find(([re]) => re.test(text))?.[1] ?? null
  text = text.replace(/city park caf/gi, 'parkcaf')
  const number = text.match(/\b(?:bauplatz|platz|plot|lot)\s*(\d+)\b/i)
  const maple = text.match(/\b(?:ahornweg|maple way)\s*([1-4])\b/i)
  const forest = text.match(/\b(?:waldweg|forest lane)\s*([1-5])\b/i)
  return {
    kind:
      numbered.find((id) => new RegExp('\\b' + id + '\\b').test(text)) ??
      find([
        [/advent|weihnachtskalender|christmas calendar/i, '3316'],
        [/tierarzt|tierklinik|heartlake vet|veterinary/i, '3188'],
        [/flying club|flugclub|fliegerclub|seaplane/i, '3063'],
        [/leuchtturm|lighthouse/i, 'beacon'],
        [/waldhütte|forest lodge/i, 'lodge'],
        [/tierrettung|pet rescue/i, 'rescue'],
        [/Cabrio|Cool convertible/i, '3183'],
        [/Pferdeanhänger|Horse trailer/i, '3186'],
        [/Schönheitssalon|Beauty shop/i, '3187'],
        [/Erfinderwerkstatt|Invention workshop/i, '3933'],
        [/Welpenhaus|Puppy house/i, '3934'],
        [/Tierpatrouille|Pet patrol/i, '3935'],
        [/Modestudio|Fashion design studio/i, '3936'],
        [/Motorboot|Speedboat/i, '3937'],
        [/Kaninchenhaus|Bunny house/i, '3938'],
        [/Musikzimmer|Music bedroom/i, '3939'],
        [/Hundeschau|Dog show/i, '3942'],
        [/Weihnachtszug|Christmas train/i, '40138'],
        [/Weihnachtsbaum|Christmas tree/i, '561412'],
        [/stadtpark.?caf|city park caf|parkcaf|friends.?caf/i, '3061'],
        [/olivias? (?:haus|house)|friends.?haus|familienhaus/i, '3315'],
        [/friends.?bühne|andrea.{0,4}(?:bühne|stage)/i, '3932'],
        [/pizzeria|pizza/i, '41092'],
        [/pferdestall|reiterhof|stables/i, '3189'],
        [/reitcamp|reiterferien|riding camp/i, '3185'],
        [/gartenbäckerei|gartenbaeckerei|outdoor bakery/i, '3930'],
        [/pool|planschbecken/i, '3931'],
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
    lot: number
      ? validLot(+number[1] - 1)
        ? +number[1] - 1
        : null
      : maple
        ? +maple[1] + 2
        : forest
          ? +forest[1] + 6
          : find([
              [/west/i, 0],
              [/ostplatz|osten|east/i, 1],
              [/\bpark\b/i, 2],
            ]),
  }
}
function saved(p, i) {
  if (p?.lot !== i) return null
  if (p.kind === 'manual')
    return unpack(p.bricks)?.length ? { kind: 'manual', lot: i, color: 'teal', bricks: p.bricks } : null
  return ready(p) ? choices(p) : null
}
export function restore(record) {
  const clean = { plots: sites.map(() => null), history: [], draft: choices(record?.draft) }
  clean.plots = clean.plots.map((_, i) => {
    return saved(record?.plots?.[i], i)
  })
  if (Array.isArray(record?.history))
    for (const item of record.history.slice(-24)) {
      if (validLot(item?.lot) && (item.before === null || saved(item.before, item.lot))) {
        clean.history.push({ lot: item.lot, before: saved(item.before, item.lot) })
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
