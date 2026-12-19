import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { friends, parse, restore, choices, approve, undo, revise } from '../05/plans.js'

const totals = { 3061: 244, 3185: 1145, 3189: 419, 3315: 707, 3930: 37, 3931: 39, 3932: 83, 41092: 83 }
const load = async (name) => JSON.parse(await readFile(new URL('../05/' + name + '.json', import.meta.url)))
test('05 · numbered models are allowlisted and preserve original colours through undo', () => {
  assert.equal(parse('City Park Café').lot, null)
  assert.equal(parse('Reiterhof im Park').kind, '3189')
  assert.equal(parse('Eine Pizzeria am Westplatz').kind, '41092')
  const book = restore(null)
  for (const kind of friends) {
    const patch = parse('Friends ' + kind + ' am Ostplatz')
    book.draft = revise(book.draft, patch)
    assert.deepEqual(book.draft, { kind, lot: 1, color: 'original' })
    assert.ok(approve(book, book.draft))
    assert.deepEqual(restore(book).plots, book.plots)
    assert.ok(undo(book))
    assert.equal(book.plots[1], null)
  }
  assert.equal(choices({ kind: '../3061.ldr' }).kind, null)
  assert.equal(revise({ kind: '3061' }, { kind: 'stage' }).color, null)
})

test('05 · every Friends brick resolves to local indexed geometry and an LDraw colour', async () => {
  const { kits, materials } = await load('kits')
  assert.deepEqual(Object.keys(kits).sort(), [...friends].sort())
  const { parts } = await load('parts')
  for (const file of ['shared', ...friends]) {
    const shapes = await load('kit-' + file)
    for (const [name, [v, indices]] of Object.entries(shapes)) {
      assert.ok(!parts[name])
      assert.ok(v.length > 0 && v.length % 7 === 0 && v.every(Number.isFinite))
      assert.ok(
        indices.length > 0 && indices.length % 3 === 0 && indices.every((i) => i >= 0 && i < v.length / 7),
      )
      for (let i = 6; i < v.length; i += 7) assert.ok(v[i] === 16 || materials[v[i]])
      parts[name] = file
    }
  }
  for (const [id, model] of Object.entries(kits)) {
    assert.equal(model.source, 'models/modified/brickside/' + id + '.ldr')
    assert.match(model.sha256, /^[a-f0-9]{64}$/)
    assert.equal(model.placements.length, totals[id])
    for (const [name, code, ...values] of model.placements) {
      assert.ok(parts[name] && materials[code])
      if (typeof parts[name] === 'string') assert.ok(model.groups.includes(parts[name]))
      assert.ok(values.length === 12 && values.every(Number.isFinite))
      const [a, b, c, d, e, f, g, h, i] = values.slice(3)
      const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)
      assert.ok(Math.abs(Math.abs(det) - 1) < 1e-5)
    }
  }
})

test('05 · legacy builds keep their lot numbers and all nine new addresses survive undo and reload', async () => {
  const { sites, siteNames, landmarks } = await import('../05/layout.js')
  const old = { kind: 'garden', color: 'pink', lot: 2 }
  const book = restore({ plots: [null, null, old] })
  assert.equal(book.plots.length, 12)
  assert.deepEqual(book.plots.slice(0, 3), [null, null, old])
  assert.ok(book.plots.slice(3).every((p) => p === null))
  assert.deepEqual(landmarks.map(([id]) => id).sort(), [...friends].sort())
  for (const t of [(de, en) => de, (de, en) => en]) {
    const names = siteNames(t)
    assert.equal(new Set(names).size, sites.length)
    for (const [lot, name] of names.entries()) {
      assert.equal(parse('3061 ' + name).lot, lot)
      assert.equal(parse('Bauplatz ' + (lot + 1)).lot, lot)
      assert.equal(parse('Plot ' + (lot + 1)).lot, lot)
    }
  }
  assert.equal(parse('Bauplatz 13').lot, null)
  for (const lot of [true, '10', 12, -1, 1.3]) assert.equal(choices({ lot }).lot, null)
  for (let lot = 3; lot < 12; lot++) {
    book.draft = choices({ kind: '3315', lot })
    assert.ok(approve(book, book.draft))
  }
  const reloaded = restore(book)
  assert.deepEqual(reloaded.plots, book.plots)
  for (let i = 11; i >= 3; i--) {
    assert.ok(undo(reloaded))
    assert.equal(reloaded.plots[i], null)
  }
  assert.deepEqual(reloaded.plots[2], old)
})
