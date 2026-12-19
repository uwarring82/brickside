import test from 'node:test'
import assert from 'node:assert/strict'
import { drop, unpack } from '../06/grid.js'
import { approve, parse, restore, undo, choices } from '../06/plans.js'
import { clearAt } from '../06/layout.js'

test('06 · support, overhang, rotation and the ten-course limit', () => {
  const data = [
    [2, 1, 1, 0, 0],
    [3, 1, 2, 1, 1],
  ]
  const stack = unpack(data)
  assert.equal(stack[1].y, 1)
  assert.equal(stack[1].d, 4)
  assert.equal(drop(stack, [4, 1, 1, 0, 0]).y, 0)
  assert.equal(drop(stack, [3, 4, 0, 0, 0]).y, 2)
  for (const bad of [
    [15, 0, 1, 0, 0],
    [1, 11, 1, 1, 0],
    [0, 0, 99, 0, 0],
    [0, 0, 1, -1, 0],
    [1, 1, 0, 0, 8],
    [0.2, 0, 0, 0, 1],
  ])
    assert.equal(drop(stack, bad), null)
  assert.equal(unpack(Array(11).fill(data[0])), null)
  assert.equal(unpack(Array(257).fill(data[0])), null)
})
test('06 · builders can replace a manual model and undo it after reload', () => {
  const manual = { kind: 'manual', lot: 0, color: 'teal', bricks: [[0, 0, 1, 1, 4]] }
  const book = restore({ plots: [manual] })
  assert.equal(choices(manual).kind, null)
  book.draft = parse('pink pet rescue lot 1')
  assert.ok(approve(book, book.draft))
  const after = restore(JSON.parse(JSON.stringify(book)))
  assert.ok(undo(after))
  assert.deepEqual(after.plots[0], manual)
  assert.equal(restore({ plots: [{ ...manual, bricks: [[1, 10, 3, 1, 0]] }] }).plots[0], null)
  assert.equal(parse('Leuchtturm').kind, 'beacon')
  assert.equal(parse('Waldhütte').kind, 'lodge')
})
test('06 · forest road continues through the old north-south limit', () => {
  for (let z = 0; z > -60; z--) assert.ok(clearAt([], 101, z, 1))
  assert.ok(!clearAt([], 104, -66))
  assert.ok(!clearAt([], 0, -32))
})
