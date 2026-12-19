import { sites } from './plans.js'

// Same coordinate system as the 3D streets. The camera looks north at yaw zero.
export function townMap(player, parked, t, occupied) {
  const map = document.createElement('div')
  map.className = 'townmap'
  let art =
    '<svg viewBox="-58 -30 116 80" aria-hidden="true"><rect x="-58" y="-30" width="116" height="80" fill="#abe08d"/>'
  function rect(x, y, w, h, r, c) {
    art +=
      '<rect x="' +
      (x - w / 2) +
      '" y="' +
      (y - h / 2) +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="' +
      r +
      '" fill="' +
      c +
      '"/>'
  }
  function label(x, y, name) {
    art +=
      '<text x="' +
      x +
      '" y="' +
      y +
      '" text-anchor="middle" fill="#193451" font-size="4.3" font-family="Round">' +
      name +
      '</text>'
  }
  rect(0, 11, 55, 33, 3, '#ebcca1')
  rect(-40, 11, 32, 4, 0, '#ffdea8')
  rect(-42, 11, 20, 23, 2, '#4ab7df')
  rect(-42, 11, 21, 3.8, 0.6, '#a87149')
  rect(39, 11, 15, 14, 2, '#fadb85')
  for (const x of [-22, 22]) rect(x, 11, 7, 29, 1, '#7684a2')
  for (const z of [0, 22]) {
    rect(0, z, 51, 7, 1, '#7684a2')
    for (let i = -16; i <= 16; i += 4) rect(i, z, 2, 0.48, 0, 'white')
  }
  for (const [i, x] of [-1, 0, 1].entries()) {
    rect(x * 12, -11, 10, 9, 1, ['#25a396', '#f9657b', '#fca32d'][i])
    rect(x * 14, 33, 10, 9, 1, ['#ac80cc', '#58b9d1', '#f38361'][i])
  }
  for (const [i, [x, z]] of sites.entries()) {
    rect(x, z, 9, 7, 1, 'white')
    rect(x, z, 7.5, 5.5, 0.5, occupied[i] || '#fff3cb')
    label(x, z + 1.35, ['W', t('O', 'E'), 'P'][i])
  }
  rect(0, 11, 7, 7, 3.5, 'white')
  rect(0, 11, 5.8, 5.8, 2.9, '#31c8e8')
  label(0, -19, t('Läden', 'Shops'))
  label(0, 43, t('Blumenweg', 'Flower Lane'))
  label(-42, -4, t('Teich', 'Pond'))
  label(39, 23, t('Spielplatz', 'Playground'))
  label(38, -14, 'Park')
  if (parked) rect(parked.x, parked.z, 4, 4, 0.8, '#ffca3b')
  art +=
    '<g transform="translate(' +
    player.x +
    ' ' +
    player.z +
    ') rotate(' +
    (-player.yaw * 180) / Math.PI +
    ')"><circle r="4.6" fill="white"/><path d="M0 -4 L3 3 L0 1.6 L-3 3 Z" fill="#bd1a49"/></g></svg>'
  map.innerHTML = art
  return map
}
