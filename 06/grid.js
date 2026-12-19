// One course is 24 LDraw units, stud pitch 20. A bridge needs at least
// one engaged stud. With append/undo only, no remaining piece can float.
export const sizes = [
  [1, 1, 3005],
  [2, 1, 3004],
  [4, 1, 3010],
  [4, 2, 3001],
  [8, 1, 3008],
]
export const colors = ['#e8446a', '#11b4a9', '#ffc234', '#8757c9', '#387edb', '#fff7dd', '#334057', '#9cd752']
export function drop(stack, spec) {
  if (stack.length >= 256 || !Array.isArray(spec) || spec.length !== 5 || !spec.every(Number.isInteger))
    return null
  const [x, z, id, r, c] = spec
  if (!sizes[id] || !colors[c] || r < 0 || r > 1 || x < 0 || z < 0) return null
  const [w, d] = [sizes[id][r], sizes[id][1 - r]]
  if (x + w > 16 || z + d > 12) return null
  let y = 0
  for (const a of stack)
    if (x < a.x + a.w && x + w > a.x && z < a.z + a.d && z + d > a.z) y = Math.max(y, a.y + 1)
  return y < 10 ? { x, z, y, w, d, id, r, c } : null
}
export function unpack(data) {
  if (!Array.isArray(data) || data.length > 256) return null
  const stack = []
  for (const s of data) {
    const b = drop(stack, s)
    if (!b) return null
    stack.push(b)
  }
  return stack
}
