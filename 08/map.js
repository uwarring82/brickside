import { sites, junctions, streets, streetNames } from './layout.js'

// Same coordinate system as the 3D streets. The camera looks south at yaw zero.
export function townMap(player, parked, t, occupied, places, goLot) {
  const map = document.createElement('div')
  map.className = 'townmap'
  let art =
    '<svg viewBox="-58 -69 194 119" aria-hidden="true"><rect x="-58" y="-69" width="194" height="119" fill="#abe08d"/>'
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
  rect(39, -49, 194, 40, 0, '#69ac75')
  rect(104, -27, 7, 55, 1, '#7684a2')
  rect(104, -54, 16, 14, 3, '#7684a2')
  rect(104, -54, 4, 4, 1, '#90cc77')
  label(79, -46, t('Zedernweg', 'Cedar Drive'))
  rect(41, 11, 138, 33, 3, '#ebcca1')
  rect(-30, 10, 6, 43, 0, '#f2e5ce')
  rect(-45.25, 10, 25.5, 80, 0, '#65c9d8')
  rect(-42, 11, 21, 3.8, 0.6, '#a87149')
  rect(-40, 28, 16, 2.5, 0.4, '#a87149')
  for (const side of [1, -1]) {
    for (const [i, c] of ['#ffb612', '#0a9994', '#ed4056'].entries())
      rect(-35.4 - i * 5, 28 + side * 2.15, 4.6, 1.4, 0.7, c)
  }
  rect(39, 11, 15, 14, 2, '#fadb85')
  rect(75, 11, 52, 10, 2, '#90cc77')
  rect(75, 11, 52, 2, 1, '#ffe7b5')
  for (const x of junctions) rect(x, 11, 7, 29, 1, '#7684a2')
  for (const z of streets) {
    rect(41, z, 133, 7, 1, '#7684a2')
    for (let i = -16; i <= 100; i += 4) if (Math.abs(i - 22) > 4) rect(i, z, 2, 0.48, 0, 'white')
  }
  for (const [i, p] of places.entries())
    rect(
      p.x,
      p.z,
      Math.max(6, p.width),
      Math.max(5, p.depth),
      1.2,
      ['#bd629c', '#f75673', '#e68a2d', '#ba6358', '#ed8898', '#329dc4', '#ab70c6', '#b96142'][i],
    )
  for (const [i, [x, z]] of sites.entries()) {
    art += '<g data-lot="' + i + '" style="cursor:pointer">'
    rect(x, z, 11.4, 9.3, 1.8, 'white')
    rect(x, z, 10.1, 8, 1.4, occupied[i] || '#c5fff3')
    label(x, z + 1.65, i + 1)
    art += '</g>'
  }
  rect(0, 11, 7, 7, 3.5, 'white')
  rect(0, 11, 5.8, 5.8, 2.9, '#087454')
  label(0, 12.5, '★')
  label(0, -24, 'LEGO Friends')
  const [maple, forest] = streetNames(t)
  label(66, -21, maple)
  label(66, 45, forest)
  label(119, 31, t('Reitcamp', 'Riding camp'))
  label(0, 43, t('Blumenweg', 'Flower Lane'))
  label(-45, -4, 'Deep Cove')
  rect(-26.75, 42, 8, 6, 0.5, '#34766b')
  label(-27, 36, 'Panorama')
  label(-45, 37, t('Kajaks', 'Kayaks'))
  label(-28, 15, t('Team', 'Crew'))
  label(39, 12.5, t('Spiel', 'Play'))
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
  map.querySelectorAll('g[data-lot]').forEach((g) => (g.onclick = () => goLot(Number(g.dataset.lot))))
  map.insertAdjacentHTML(
    'beforeend',
    '<small>Deep Cove · North Vancouver · <a href="./sources.txt">© OpenStreetMap contributors</a></small>',
  )
  return map
}
