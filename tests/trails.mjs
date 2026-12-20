import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { numbered as friends, parse, approve, restore, undo, choices } from '../08/plans.js'

const load = async (file) => JSON.parse(await readFile(new URL('../08/' + file + '.json', import.meta.url)))
test('08 · new scenery comes from 13 more credited models with fully resolved placements', async () => {
  const { kits, materials } = await load('kits')
  assert.equal(friends.length, 24)
  assert.deepEqual(Object.keys(kits).sort(), [...friends].sort())
  const { parts } = await load('parts')
  const loaded = {}
  for (const [id, count, page] of [
    ['3183', 122, 1312],
    ['3186', 214, 1314],
    ['3187', 238, 1315],
    ['3933', 85, 1320],
    ['3934', 71, 1321],
    ['3935', 62, 1322],
    ['3936', 74, 1323],
    ['3937', 61, 1324],
    ['3938', 56, 1325],
    ['3939', 80, 1326],
    ['3942', 185, 1327],
    ['40138', 227, 62],
    ['561412', 34, 1472],
  ]) {
    const k = kits[id]
    assert.equal(k.source, 'https://library.ldraw.org/omr/sets/' + page)
    assert.match(k.sha256, /^[a-f0-9]{64}$/)
    assert.equal(k.placements.length, count)
    for (const name of k.groups) loaded[name] ??= await load('kit-' + name)
    for (const [part, code, ...m] of k.placements) {
      assert.ok(parts[part] || k.groups.some((g) => loaded[g][part]))
      assert.ok(materials[code] && m.length === 12 && m.every(Number.isFinite))
      // The train compounds several three-decimal rotations in its nested MPDs.
      const [a, b, c, d, e, f, g, h, i] = m.slice(3)
      assert.ok(
        Math.abs(Math.abs(a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)) - 1) < 0.002,
      )
    }
  }
  for (const [v, idx] of Object.values({ ...loaded.fleet, ...loaded.trails })) {
    assert.ok(v.length > 0 && v.length % 7 === 0 && v.every(Number.isFinite))
    assert.ok(
      idx.length > 0 &&
        idx.length % 3 === 0 &&
        idx.every((i) => Number.isInteger(i) && i >= 0 && i < v.length / 7),
    )
    for (let i = 6; i < v.length; i += 7) assert.ok(v[i] === 16 || materials[v[i]])
  }
})
test('08 · seasonal set names, approval, save and undo', () => {
  for (const [name, id] of [
    ['Adventskalender', '3316'],
    ['Heartlake Vet', '3188'],
    ['Christmas train', '40138'],
    ['Weihnachtsbaum', '561412'],
    ['Pet patrol', '3935'],
    ['Pferdeanhänger', '3186'],
  ]) {
    const book = restore(null)
    book.draft = choices(parse(name + ' am Westplatz'))
    assert.equal(book.draft.kind, id)
    assert.ok(approve(book, book.draft))
    const loaded = restore(book)
    assert.equal(loaded.plots[0].kind, id)
    assert.ok(undo(loaded))
    assert.equal(loaded.plots[0], null)
  }
})
