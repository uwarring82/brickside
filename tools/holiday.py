"""For 08 run python tools/holiday.py CACHE 08 with the MPDs named by set number
and ldraw.zip as pinned in 08/trails-credits.txt. Start with a copy of 07.

Rebuild 07 from the 06 exports and locally cached OMR files.
Run python tools/holiday.py CACHE with ldraw.zip (LDraw complete.zip),
3316.mpd, 3188.mpd and 3063.mpd. See 07/winter-credits.txt for the source URLs and digests.
"""

import json, sys, zipfile, hashlib
from pathlib import Path
from collections import defaultdict
from functools import cache
import numpy as np

inputs = {
    "3316": (
        1318,
        1632,
        {"olivia", "christina"},
        "5ee9a79477e21dcaf6f5fb3b37ab28ea9a785f2d551c9afa7423a4442e61a57d",
    ),
    "3063": (
        93,
        107,
        {"stephanie"},
        "1a24dca296ebf6b831f91cfdd6f6eef449247630f4f3a12f2667a37c390077cf",
    ),
    "3188": (
        1316,
        1630,
        {"sophie", "mia"},
        "d8845cd5444d7f87ef2e7404b5d21a49e6348a82260f9b2b0c148106d8282093",
    ),
}
stage8 = sys.argv[2:] == ["08"]
if stage8:
    inputs = {
        "3183": (
            1312,
            1626,
            {"stephanie"},
            "37984ab50422e42fbc7d45dd62fb576966f0a1dc61e8b4fea792472c2f5a1cf7",
        ),
        "3186": (
            1314,
            1628,
            {"emma"},
            "9134c5ab57b945b87975df9c6e3a8afd0a3cd7b9745f8ae9f9455ad85979da82",
        ),
        "3187": (
            1315,
            1629,
            {"emma", "sarah"},
            "4e40738aab2a07cadb4545e3d6c5223719dfb81df6507cff50aa41f07a01dc0b",
        ),
        "3933": (
            1320,
            1634,
            {"olivia"},
            "b81ae8f6afa06bf2a07741163276dfafbba1375e043e086cde21ef86f88c5424",
        ),
        "3934": (
            1321,
            1635,
            {"mia"},
            "d5ef46fc830fdd68ac080bc7b5f499150603aa16e245f1a535f341a83865cf61",
        ),
        "3935": (
            1322,
            1636,
            {"stephanie"},
            "a12ece1e7d446f9e7b7496fde871d34cce53a2370655ae8195160dac2ad6a768",
        ),
        "3936": (
            1323,
            1637,
            {"emma"},
            "08fefab467134778087c403bd600c87556e3c4c3fb5a9122a10e298d81fc20d3",
        ),
        "3937": (
            1324,
            1638,
            {"olivia"},
            "455dbd99475a945f135f0db2b0256e323d60034dccd722e4ee10d9db525482d1",
        ),
        "3938": (
            1325,
            1639,
            {"andrea"},
            "d581344968a63584f4b9f3f24a0d6ab61897f36113c0ae8842a54b5a57b3545c",
        ),
        "3939": (
            1326,
            1640,
            {"mia"},
            "d8b98cec2d3643cedb34cc36692dd5804c645e361466ec33e31fdbd3709ed5d8",
        ),
        "3942": (
            1327,
            1641,
            {"mia"},
            "f515b24a8b3a8ab1b67422231124203cc2ec825cb9d0df167d7e023d1394b541",
        ),
        "40138": (
            62,
            68,
            set(),
            "d17f9e9b537902d3dff05275fb1061decece94212dbed16bca62b412f5b60ad7",
        ),
        "561412": (
            1472,
            1848,
            set(),
            "8c3a06b8ccb6a15f9ed0f80f4ae21ceda0e80fcefbf8d32f3d2688833ce1142d",
        ),
    }
vehicles = {"3183": "Vehicle", "3186": "Pickup Truck", "3935": "ATV"} if stage8 else {}
rides = {}
wardrobe = (
    {"92255", "92256", "15673", "15677", "92198p15", "92241p0d", "92241p0c"}
    if stage8
    else set()
)
root = Path(__file__).resolve().parents[1]
src, out = root / "06", root / "07"
if stage8:
    src, out = root / "07", root / "08"
folder = Path(sys.argv[1])
archive = folder / "ldraw.zip"
library_hash = "5aa29ab0e89f8956922eb3ccee8bdc98b99c1b51f2766ca3419315b9ad210241"
if hashlib.sha256(archive.read_bytes()).hexdigest() != library_hash:
    raise ValueError("Check LDraw release")
zipdata = zipfile.ZipFile(archive)
files = {p[6:].lower(): p for p in zipdata.namelist()}
credit = {}


def attribute(name, lines):
    credit[name] = [lines[0]] + [
        s
        for s in lines
        if s.startswith(("0 Author:", "0 !LICENSE", "0 !HISTORY", "0 !HELP Credit"))
    ]


def line(s):
    row = s.split(maxsplit=14)
    return (
        int(row[1]),
        np.array(row[2:5], float),
        np.array(row[5:14], float).reshape(3, 3),
        row[14].lower().replace("\\", "/"),
    )


def expand(name, sections, base, rot, paint, omit):
    if name.endswith(".dat"):
        key = name.split(" - ")[-1][:-4]
        yield [key, paint, *np.round(base, 6), *np.round(rot.flatten(), 8)]
        return
    for s in sections[name]:
        if not s.startswith("1 "):
            continue
        c, x, R, sub = line(s)
        if sub.split(" - ")[-1][:-4] in omit:
            continue
        yield from expand(
            sub, sections, base + rot @ x, rot @ R, paint if c == 16 else c, omit
        )


@cache
def surfaces(name):
    path = next((k + name for k in ("parts/", "p/") if k + name in files), None)
    if path:
        lines = zipdata.read(files[path]).decode("utf-8-sig").splitlines()
    else:
        lines = embedded[name]
    attribute(path or name, lines)
    faces = []
    for s in lines:
        if s.startswith("1 "):
            c, x, R, sub = line(s)
            for paint, tri in surfaces(sub):
                faces.append((c if paint == 16 else paint, x + tri @ R.T))
        elif s.startswith(("3 ", "4 ")):
            row = s.split()
            pts = np.array(row[2:], float).reshape(-1, 3)
            faces.append((int(row[1]), pts[:3]))
            if len(pts) == 4:
                faces.append((int(row[1]), pts[[0, 2, 3]]))
    return faces


def pack(name):
    faces = surfaces(name + ".dat")
    tris = np.rint(np.array([tri for c, tri in faces]) * 1000).astype(int)
    normals = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
    lengths = np.linalg.norm(normals, axis=1)
    normals = normals / np.maximum(lengths[:, None], 1)
    adjacent = defaultdict(set)
    vertices, indices = {}, []
    for tri, n in zip(tris, normals):
        for p in tri:
            adjacent[tuple(p)].add(tuple(n))
    for tri, n, (paint, _), length in zip(tris, normals, faces, lengths):
        if length == 0:
            continue
        for p in tri:
            group = np.array(sorted(adjacent[tuple(p)]))
            a = group[group @ n > 0.81].sum(axis=0)
            key = (*p, *np.rint(a * 127 / np.linalg.norm(a)).astype(int), paint)
            indices.append(vertices.setdefault(key, len(vertices)))
    return [[int(v) for row in vertices for v in row], indices]


def write(name, data):
    (out / name).write_text(json.dumps(data, separators=(",", ":")) + "\n")


catalog = json.loads((src / "kits.json").read_text())
known = {part: "" for part in json.loads((src / "parts.json").read_text())["parts"]}
for f in sorted(src.glob("kit-*.json")):
    for p in json.loads(f.read_text()):
        known[p] = f.stem[4:]
embedded = {}
needed = set()
for num, (page, asset, omit, digest) in inputs.items():
    raw = (folder / (num + ".mpd")).read_bytes()
    if hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError(num)
    sections = {}
    for s in raw.decode("utf-8-sig").splitlines():
        if s.startswith("0 FILE "):
            name = s[7:].lower().strip().replace("\\", "/")
            sections[name] = rows = []
        elif s.strip():
            rows.append(s.strip())
    first = next(iter(sections))
    if not any(
        "!LICENSE Redistributable under CCAL version 2.0" in s for s in sections[first]
    ):
        raise ValueError(first)
    attribute(first, sections[first])
    for k, v in sections.items():
        if k.endswith(".dat"):
            key = k.replace(num + " - ", "")
            if "parts/" + key not in files:
                if not any(
                    "!LICENSE Redistributable under CCAL version 2.0" in s for s in v
                ):
                    raise ValueError(key)
                embedded[key] = [s.replace(num + " - ", "") for s in v]
    rows = list(expand(first, sections, np.zeros(3), np.eye(3), 16, omit))
    if num in vehicles:
        rides[num] = list(
            expand(
                (num + " - " + vehicles[num] + ".ldr").lower(),
                sections,
                np.zeros(3),
                np.eye(3),
                16,
                omit,
            )
        )
    print(num, len(rows))
    needed.update(row[0] for row in rows if row[0] not in known)
    catalog["kits"][num] = dict(
        source=f"https://library.ldraw.org/omr/sets/{page}",
        mpd=f"https://library.ldraw.org/media/omr_models/{asset}/{num}-1.mpd",
        sha256=digest,
        placements=rows,
        groups=sorted(
            {known.get(r[0], "trails" if stage8 else "winter") for r in rows} - {""}
        ),
    )
if stage8:
    needed.update(wardrobe - set(known))
print("New parts", len(needed))
meshes = {p: pack(p) for p in sorted(needed)}
palette = zipdata.read(files["ldconfig.ldr"]).decode("utf-8-sig").splitlines()
attribute("LDConfig.ldr", palette)
codes = {r[1] for n in inputs for r in catalog["kits"][n]["placements"]}
for vertices, _ in meshes.values():
    codes.update(vertices[6::7])
for s in palette:
    if not s.startswith("0 !COLOUR "):
        continue
    a = s.split()
    if int(a[4]) in codes:
        catalog["materials"].setdefault(
            a[4],
            dict(
                name=a[2],
                hex=a[6],
                alpha=int(a[a.index("ALPHA") + 1]) / 255 if "ALPHA" in a else 1,
            ),
        )
assert not (codes - {16} - set(map(int, catalog["materials"]))), (
    codes - {16} - set(map(int, catalog["materials"]))
)
if stage8:
    fast = wardrobe | {r[0] for rows in rides.values() for r in rows}
    parts = {p: meshes.pop(p) for p in sorted(fast) if p in meshes}
    for num in inputs:
        entry = catalog["kits"][num]
        entry["groups"] = sorted(
            {
                known.get(r[0], "fleet" if r[0] in parts else "trails")
                for r in entry["placements"]
            }
            - {""}
        )
    write("kit-fleet.json", parts)
    write("fleet.json", rides)
    write("kit-trails.json", meshes)
else:
    write("kit-winter.json", meshes)
write("kits.json", catalog)
with (out / ("trails-credits.txt" if stage8 else "winter-credits.txt")).open("w") as f:
    print(
        f"Brickside {out.name} · Additional LDraw credits. See also credits.txt for shared geometry.",
        file=f,
    )
    print(
        "https://library.ldraw.org/library/updates/complete.zip", library_hash, file=f
    )
    print(
        "CC BY 2.0 https://creativecommons.org/licenses/by/2.0/ and CC BY 4.0 https://creativecommons.org/licenses/by/4.0/",
        file=f,
    )
    print(
        "Models flattened, mini-doll assemblies omitted, parts resolved against the pinned library, triangulated and smoothed.",
        file=f,
    )
    for n in inputs:
        item = catalog["kits"][n]
        print(item["source"], item["mpd"], item["sha256"], file=f)
    for name, lines in sorted(credit.items()):
        print("", name, *lines, sep="\n", file=f)
