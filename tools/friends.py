"""Prepare the LDraw workshop models from the OMR and Brickroom gallery.

python3 -B tools/friends.py ~/dev/ldraw-prototype /path/to/omr-cache /path/to/output
No network access is needed if the six numbered MPDs are in the cache.
"""
from pathlib import Path
from hashlib import sha256
from urllib.request import urlopen
from dataclasses import replace
import sys

repo, cache, out = (Path(s).resolve() for s in sys.argv[1:])
sys.path.insert(0, str(repo / 'src'))
from ldraw_prototype.gallery_mpd import parse_sections, flatten, _rewrite_custom
from ldraw_prototype.ldraw import loads

# The game has its own crew. Omit the separate mini-dolls and the cake in hand.
models = {
    3930: ('Outdoor Bakery', 94, 108, {'stephanie', 'cake2'}),
    3931: ('Splash Pool', 95, 109, {'emma'}),
    3932: ('Stage', 1319, 1633, {'andrea'}),
    41092: ('Pizzeria', 324, 351, {'stephanie'}),
    3315: ('House', 314, 1100, {'olivia', 'peter', 'anna'}),
    3189: ('Heartlake Stables', 1317, 1631, {'mia', 'katharina'}),
}
# The two existing local reference files already resolve archive stickers.
gallery = {
    3061: ('3061-city-park-cafe', {27, 28}),
    3185: ('3185-summer-riding-camp', {32, 33, 34, 35}),
}
out.mkdir(parents=True, exist_ok=True)
digests = {
    3061: '6700fa704df3d21bb24d742e1d9c3445d7ddecf8194d5e8993cf9890ef18b9e3',
    3185: '5b8b4215a40e8f317fc139c97ebc2bdc46f40233d52209f41c50799824527300',
    3189: '91030edd5d4313c2d8cd915cf2cac5dedd06e91aeac40033b20787d98eb10446',
    3315: '3469ce2ffe72df817fdc00dbb8ebe2934ea0fc96dd5eac8041a0b2a7be997209',
    3930: '9c739a6154f599e7941e16b994c23f96c80f588b9dab2746fef2e4bcd0c2117f',
    3931: '4470b47b74e9cf60bac55f63cba94c2dfd01774c083761f99106c95d3a317251',
    3932: '95fffdf0b6ddf0862b280a29c0c4c822f95ad2ada5036e132b2b417b2d733a67',
    41092: 'ed9dc89d2c6ed98833c1ef4eca90fa30cfdb66e49ce883cfbff1f0838b46b192',
}


def write(number, header, placements, embedded):
    # Prefer present-day official parts. Some old MPDs embed pre-release
    # copies under the same ID with different redistribution terms.
    resolved = []
    written = set()
    def keep(name):
        if name in written:
            return
        text = embedded[name]
        if '!LICENSE Redistributable under CCAL version 2.0' not in text:
            raise ValueError(f'Check licence of {name}')
        written.add(name)
        (out / name).write_bytes(text.encode())
        for line in text.splitlines():
            if line.startswith('1 ') and line.split()[-1] in embedded:
                keep(line.split()[-1])
    for p in placements:
        if p.part in embedded:
            official = p.part.rsplit('-', 1)[-1]
            if (repo / '.cache/library/ldraw/parts' / official).is_file():
                p = replace(p, part=official)
            else:
                keep(p.part)
        resolved.append(p)
    placements = resolved
    rows = [header[0], f'0 Name: {number}.ldr', '0 !LDRAW_ORG Unofficial_Model', *header[1:],
            '0 // Brickside adaptation. Submodels flattened and character assemblies omitted.',
            '0 // Model licence https://creativecommons.org/licenses/by/2.0/']
    last = None
    for p in placements:
        if last is not None and last != p.step:
            rows.append('0 STEP')
        rows.append(p.line())
        last = p.step
    (out / f'{number}.ldr').write_bytes(('\r\n'.join(rows)+'\r\n').encode())
    print(number, len(placements), 'parts')


for number, (name, excluded) in gallery.items():
    if sha256((repo/'data/gallery'/(name+'.mpd')).read_bytes()).hexdigest() != digests[number]:
        raise ValueError(f'Check the source of {number}')
    text = (repo / 'models/reference' / (name + '.ldr')).read_text()
    header = [text.splitlines()[0], *(line for line in text.splitlines() if line.startswith(
        ('0 Author:', '0 !LICENSE ', '0 // Source:', '0 // Original MPD')))]
    header.append('0 // Adapted from models/reference/' + name + '.ldr in ldraw-prototype.')
    embedded = {p.name: p.read_text() for p in (repo/'models/reference').glob(f'br{number}-*.dat')}
    write(number, header, [p for p in loads(text) if p.step not in excluded], embedded)

for number, (name, page, asset, omit) in models.items():
    url = f'https://library.ldraw.org/media/omr_models/{asset}/{number}-1.mpd'
    path = cache / str(asset) / f'{number}-1.mpd'
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        with urlopen(url, timeout=30) as response:
            raw = response.read()
    else:
        raw = path.read_bytes()
    if sha256(raw).hexdigest() != digests[number]:
        raise ValueError(f'Check the source of {number}')
    if not path.exists():
        path.write_bytes(raw)
    sections = parse_sections(raw.decode('utf-8-sig'))
    root = next(iter(sections.values()))
    ignored = {f'{number} - {label}.ldr' for label in omit}
    assert ignored <= {p.name for step in root.steps for p in step}
    root.steps = [[p for p in step if p.name not in ignored] for step in root.steps]
    header = [f'0 {name} (LEGO Friends {number})', *(line for line in root.lines
               if line.startswith(('0 Author:', '0 !LICENSE ', '0 !HISTORY '))),
              f'0 // Source: https://library.ldraw.org/omr/sets/{page}',
              '0 // Original MPD: ' + url, '0 // Original MPD SHA-256: ' + sha256(raw).hexdigest(),
              '0 // Rounded rotations normalized. Archive parts retained where needed.']
    if not any('!LICENSE Redistributable under CCAL version 2.0' in line for line in header):
        raise ValueError(f'Check the licence of {number}')
    parts, custom = flatten(sections, str(number))
    embedded = {filename: _rewrite_custom(sections[section], custom) for section, filename in custom.items()}
    write(number, header, parts, embedded)
