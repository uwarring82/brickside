"""Bake the small subset used by stage 05. Pass a local ldraw-prototype checkout."""
from collections import defaultdict
from pathlib import Path
from hashlib import sha256
import json
import math
import sys

source = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(source / 'src'))
from ldraw_prototype.dashboard import PartLibrary
from ldraw_prototype.ldraw import loads

out = Path(__file__).resolve().parents[1] / '05'


class Library(PartLibrary):
    files = set()

    def resolve(self, name, parent=None):
        path = super().resolve(name, parent)
        self.files.add(path)
        return path


models = source / 'models/modified/brickside'
library = Library(source / '.cache/library/ldraw', models)
parts = set('''92248 92253p06 100937p06 11391p01 92244p06 92245p06 92241p0h 92241p0m 92244 92245
92198p16 92198p10 92198p11 92259 92257 93352 3833 94725 3828 3829a
3471 2435 3005 3004 3622 3010 3009 3008 3034 3020 3022 3024 6141
29110 31990 30374 3062b 3001 3742 4727 2335 4079'''.split())

# Include attachment templates in the attribution record.
for template in ['92198c01.dat', '3829c01.dat']:
    library.resolve(template)

# Keep the two-wheelers as assemblies so that the wheels, fork and
# handlebar can pivot independently. The source shortcuts use rear hubs.
rides = {}
for kind, shortcut in [('bike', '4719c01'), ('scooter', '15396c01')]:
    rows = []
    for line in library.resolve(shortcut + '.dat').read_text().splitlines():
        if line.startswith('1 '):
            fields = line.split()
            name = fields[-1].split('.')[0]
            if name == '95344':  # centre stand removed for riding
                continue
            parts.add(name)
            rows.append([name, int(fields[1]), *map(float, fields[2:-1])])
    rides[kind] = rows


# Remove the pillars, glazing and roof of the prototype. Keep seats, chassis and axles.
car = []
for row in (source / 'models/generated/beetle-leopard.ldr').read_text().splitlines():
    if row.startswith('1 '):
        fields = row.split()
        name = fields[-1].split('.')[0]
        if float(fields[3]) < -88:
            continue
        parts.add(name)
        car.append([name, *map(int, fields[1:-1])])


def unit(v):
    length = math.hypot(*v)
    return tuple(i / length for i in v) if length else (0, 0, 0)


def normal(a, b, c):
    x, y, z = (j - i for i, j in zip(a, b))
    u, v, w = (j - i for i, j in zip(a, c))
    return unit((y*w - z*v, z*u - x*w, x*v - y*u))


def pack(name):
    # The gallery returns triangles with mixed winding. Average neighbouring
    # normals within 36 degrees, preserving creases and each face's orientation.
    faces, adjacent = [], defaultdict(set)
    for code, coords in library.surfaces(library.resolve(name + '.dat')):
        tri = [tuple(round(x * 1000) for x in coords[i:i+3]) for i in (0, 3, 6)]
        n = normal(*tri)
        if not any(n):
            continue
        faces.append((code, tri, n))
        for p in tri:
            adjacent[p].add(n)
    vertices, indices = {}, []
    for code, tri, n in faces:
        for p in tri:
            near = [a for a in adjacent[p] if sum(i*j for i, j in zip(n, a)) > 0.81]
            smooth = unit([sum(axis) for axis in zip(*near)])
            key = (*p, *(round(a * 127) for a in smooth), code)
            indices.append(vertices.setdefault(key, len(vertices)))
    print(name, len(faces), [tuple(round(f(v[i] for v in vertices)/1000, 1)
                                   for f in (min, max)) for i in range(3)])
    return [[x for row in vertices for x in row], indices]


shapes = {name: pack(name) for name in sorted(parts)}
colors = {code for vertices, _ in shapes.values() for code in vertices[6::7]}
colors.update(row[1] for group in [car, *rides.values()] for row in group)
palette = {c: library.palette[c]['hex'] for c in sorted(colors - {16})}
data = dict(parts=shapes, palette=palette, car=car, rides=rides)
(out / 'parts.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
# Split shared geometry from the per-set parts for reuse. Every model
# refers to a numbered source in ldraw-prototype, never to a user-supplied path.
kits, users = {}, defaultdict(set)
for number in ('3061', '3185', '3189', '3315', '3930', '3931', '3932', '41092'):
    file = models / f'{number}.ldr'
    raw = file.read_bytes()
    placements = loads(raw.decode('utf-8-sig'))
    rows = []
    for p in placements:
        name = p.part[:-4]
        if name not in parts:
            users[name].add(number)
        rows.append([name, p.color, p.x, p.y, p.z, *(round(a, 8) for a in p.matrix)])
    kits[number] = dict(source=str(file.relative_to(source)), sha256=sha256(raw).hexdigest(),
                        placements=rows)
    library.files.add(file)
groups = defaultdict(dict)
for name, used in sorted(users.items()):
    group = 'shared' if len(used) > 1 else next(iter(used))
    groups[group][name] = pack(name)
    colors.update(groups[group][name][0][6::7])
for group, meshes in groups.items():
    (out / f'kit-{group}.json').write_text(json.dumps(meshes, separators=(',', ':')) + '\n')
for number, entry in kits.items():
    colors.update(row[1] for row in entry['placements'])
    entry['groups'] = [key for key in ('shared', number) if key in groups]
materials = {c: library.palette[c] for c in sorted(colors - {16})}
(out / 'kits.json').write_text(json.dumps(dict(kits=kits, materials=materials), separators=(',', ':')) + '\n')
with (out / 'credits.txt').open('w') as f:
    print('Brickside 05 | LDraw.org Parts Library | https://library.ldraw.org/', file=f)
    print('Meshes derived from release 2026-09. Triangulated, smoothed, rounded, recoloured and assembled for play.', file=f)
    print('CC BY 4.0 https://creativecommons.org/licenses/by/4.0/', file=f)
    print('CC BY 2.0 https://creativecommons.org/licenses/by/2.0/', file=f)
    print('LDraw.org and the authors below. Original file history and credit lines follow.', file=f)
    for path in sorted(library.files | {library.directory / 'LDConfig.ldr'}):
        lines = path.read_text(encoding='utf-8-sig', errors='replace').splitlines()
        filename = path.relative_to(source if path.is_relative_to(models) else library.directory)
        print(file=f)
        print(filename, lines[0][2:], file=f)
        for line in lines:
            if line.startswith(('0 Author:', '0 !LICENSE', '0 !HISTORY', '0 !HELP Credit', '0 // Source:', '0 // Original MPD', '0 // Adapted from')):
                print(line[2:].rstrip(), file=f)
