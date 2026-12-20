// Coordinates in scene metres. The two parallel streets connect at all
// three junctions. +Z points north and the inlet lies to the east (-X).
export const junctions = [-22, 22, 104]
export const streets = [0, 22]
export const bounds = { left: -56, right: 133, top: -28, bottom: 48 }
export const streetNames = (t) => t(['Ahornweg', 'Waldweg'], ['Maple Way', 'Forest Lane'])

// A single scale keeps the Friends figures, doors, furniture and vehicles
// in proportion. The camp faces the far end of the new loop.
export const landmarks = [
  ['3315', -23.6, -12, 0],
  ['3061', -10, -11.8, 0],
  ['41092', 1, -10.2, 0],
  ['3189', 17, -13.6, 0],
  ['3930', -13, 31.7, Math.PI],
  ['3931', -1, 32, Math.PI],
  ['3932', 17, 32.5, Math.PI],
  ['3185', 119.5, 11, -Math.PI / 2],
]
export function landmarkNames(t) {
  return {
    3316: t('Adventskalender 2012', 'Advent Calendar 2012'),
    3188: t('Tierklinik', 'Heartlake Vet'),
    3063: t('Flugclub', 'Heartlake Flying Club'),
    3315: t('Familienhaus', 'Family house'),
    3061: 'City Park Café',
    41092: 'Pizzeria',
    3189: t('Reiterhof', 'Heartlake Stables'),
    3930: t('Gartenbäckerei', 'Outdoor bakery'),
    3931: t('Planschbecken', 'Splash pool'),
    3932: t('Konzertbühne', 'Concert stage'),
    3183: t('Cabrio', 'Cool convertible'),
    3186: t('Pferdeanhänger', 'Horse trailer'),
    3187: t('Schönheitssalon', 'Beauty shop'),
    3933: t('Erfinderwerkstatt', 'Invention workshop'),
    3934: t('Welpenhaus', 'Puppy house'),
    3935: t('Tierpatrouille', 'Pet patrol'),
    3936: t('Modestudio', 'Fashion design studio'),
    3937: t('Motorboot', 'Speedboat'),
    3938: t('Kaninchenhaus', 'Bunny house'),
    3939: t('Musikzimmer', 'Music bedroom'),
    3942: t('Hundeschau', 'Dog show'),
    40138: t('Weihnachtszug', 'Christmas train'),
    561412: t('Weihnachtsbaum', 'Christmas tree'),
    3185: t('Reitcamp', 'Riding camp'),
  }
}

// The first three indices are saved in previous games. The park lot
// moves back from the kerb. A negative sign faces the return street.
export const sites = [
  [11, 11, 1],
  [-11, 11, 1],
  [38, -11, 1],
  ...[52, 66, 80, 94].map((x) => [x, -11, 1]),
  ...[38, 52, 66, 80, 94].map((x) => [x, 33, -1]),
]
export function siteNames(t) {
  const [maple, forest] = streetNames(t)
  return [
    ...t(['Westplatz', 'Ostplatz', 'Park'], ['West Square', 'East Square', 'Park']),
    ...sites.slice(3).map(([, , face], i) => (face > 0 ? maple + ' ' + (i + 1) : forest + ' ' + (i - 3))),
  ]
}
export function siteView(lot, portrait) {
  const [x, z, face] = sites[lot]
  return { x, z: z + face * (portrait ? 15.5 : 9.6), yaw: face > 0 ? 0 : Math.PI, pitch: -0.22, height: 4.24 }
}

export function clearAt(walls, x, z, r = 0.29) {
  return (
    x > bounds.left &&
    x < bounds.right &&
    (z > bounds.top || (z > -65 && Math.abs(x - 104) < 14)) &&
    z < bounds.bottom &&
    !walls.some((w) => Math.abs(w.x - x) < w.w + r && Math.abs(w.z - z) < w.d + r)
  )
}
