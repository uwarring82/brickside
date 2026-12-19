import { test } from 'node:test'
import assert from 'node:assert/strict'
import { kinds, sites, paints, parse, restore, approve, revise, undo, choices } from '../03/plans.js'

test('German and English requests and explicit revision', () => {
  const de = parse('Ich wünsche mir ein blaues Baumhaus im Park.')
  assert.deepEqual(de, { kind: 'treehouse', color: 'blue', lot: 2 })
  assert.deepEqual(de, parse('A blue tree house in the park please.'))
  assert.deepEqual(revise(de, parse('Lieber lila am Westplatz.')), {
    kind: 'treehouse',
    color: 'purple',
    lot: 0,
  })
  assert.equal(parse('Eine türkise Eisdiele auf dem Ostplatz').kind, 'ice')
  assert.equal(parse('A flower garden').kind, 'garden')
  assert.equal(parse('a music stage').kind, 'stage')
})
test('No text is approval and unknown values are never stored', () => {
  const book = restore(null)
  book.draft = revise(book.draft, parse('Ja, so bauen! A pink treehouse in the park.'))
  assert.deepEqual(book.plots, [null, null, null])
  assert.equal(approve(book, parse('A blue treehouse in the park')), false)
  assert.equal(approve(book, {}), false)
  assert.equal(approve(book, { kind: 'castle', color: 'pink', lot: 2 }), false)
  assert.deepEqual(book.plots, [null, null, null])
  assert.deepEqual(choices({ lot: true, kind: 'constructor', color: '__proto__' }), choices(null))
  const injected = { ...book.draft, reply: 'private', script: 'forbidden' }
  assert.equal(approve(book, injected), true)
  assert.ok(!JSON.stringify(book).includes('private'))
  assert.equal(approve(book, injected), false)
  assert.equal(restore({ ...book, plots: [injected] }).plots[0], null)
})
test('Every combination can be reviewed, placed, restored, replaced and undone', () => {
  for (const kind of kinds)
    for (const color of Object.keys(paints))
      for (const lot of sites.keys()) {
        const p = { kind, color, lot }
        let book = restore({ draft: p })
        assert.equal(approve(book, p), true)
        book = restore(JSON.parse(JSON.stringify(book)))
        assert.deepEqual(book.plots[lot], p)
        book.draft = { ...p, color: color === 'pink' ? 'blue' : 'pink' }
        assert.equal(approve(book, book.draft), true)
        assert.notDeepEqual(book.plots[lot], p)
        assert.ok(undo(book))
        assert.deepEqual(book.plots[lot], p)
        assert.ok(undo(book))
        assert.equal(book.plots[lot], null)
        assert.equal(undo(book), false)
      }
})
