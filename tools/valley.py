"""Extract Deep Cove's Skadi grid, OSM coastal water spans and a local forecast day."""
import gzip
import hashlib
import json
from pathlib import Path
from statistics import median
import struct
import sys
import xml.etree.ElementTree as ET

tile, forecast, cove, arm = map(Path, sys.argv[1:])
assert hashlib.sha256(tile.read_bytes()).hexdigest() == 'c841ab4fd8c0afe440c076d6f4f0becce362bf96679bace1194c2325316a1227'
hgt = gzip.decompress(tile.read_bytes())
assert len(hgt) == 3601 * 3601 * 2
lat, lon = 49.3267, -122.949
# North-up crop of N49W123, with the origin near Gallant Wharf between posts.
row, col = 2224, 8
heights = [list(struct.unpack_from('>481h', hgt, 2 * (r*3601 + col)))
           for r in range(row, row+401)]
# Remove isolated spikes in the source tile, retaining the steep forest slopes.
for r in range(1, len(heights)-1):
    for c in range(1, len(heights[r])-1):
        if not -200 <= heights[r][c] <= 1400:
            heights[r][c] = median(heights[i][j] for i in range(r-1, r+2)
                                   for j in range(c-1, c+2))
assert all(-200 <= min(a) <= max(a) < 1400 for a in heights)

# Deduplicate complete ways in the two overlapping extracts. Coastlines
# are directed with land on the left. Only fill closed east-west intervals.
coast = {}
for path in (cove, arm):
    root = ET.parse(path).getroot()
    nodes = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.findall('node')}
    for w in root.findall('way'):
        if w.find("tag[@k='natural'][@v='coastline']") is not None:
            coast[w.get('id')] = [nodes[n.get('ref')] for n in w.findall('nd')]

def spans(y):
    crossings = sorted(
        ((a + (b-a)*(y-u)/(v-u) + 123)*3600-col, v > u)
        for pts in coast.values() for (u, a), (v, b) in zip(pts, pts[1:])
        if min(u, v) <= y < max(u, v))
    return [[round(left, 3), round(right, 3)]
            for (left, start), (right, end) in zip(crossings, crossings[1:])
            if start and not end]

water = [spans(50-(row+r)/3600) for r in range(len(heights))]
assert len(water[200]) >= 2
model = json.loads(forecast.read_text())
assert model['utc_offset_seconds'] == 0
assert abs(model['latitude'] - lat) < .02 and abs(model['longitude'] - lon) < .02
h = model['hourly']
first = h['time'].index('2026-07-14T07:00')  # Midnight in North Vancouver, UTC-7
replay = [dict(time=h['time'][i]+':00Z', temperature=h['temperature_2m'][i],
               wind=h['wind_speed_10m'][i], clouds=h['cloud_cover'][i],
               precipitation=h['precipitation'][i], snow=h['snowfall'][i] > 0,
               fog=h['weather_code'][i] in (45, 48)) for i in range(first, first+24)]
data = dict(lat=lat, lon=lon, row0=round((50-lat)*3600-row, 6), col0=round((lon+123)*3600-col, 6),
            heights=heights, provider='gem_hrdps_continental', replay=replay)
shore = dict(attribution='© OpenStreetMap contributors', license='https://opendatacommons.org/licenses/odbl/1-0/',
             tile='N49W123', row=row, col=col, water=water)
for name, obj in [('valley', data), ('shoreline', shore)]:
    (Path(__file__).resolve().parents[1] / '05' / (name+'.json')).write_text(
        json.dumps(obj, separators=(',', ':'), ensure_ascii=False) + '\n')
