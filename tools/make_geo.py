#!/usr/bin/env python3
"""Background for the offline map: Nepal's outline, its big rivers and lakes, from Natural Earth (public domain).
   Usage: python3 -I tools/make_geo.py <folder with ne_10m_admin_0_countries.geojson, ne_10m_rivers_lake_centerlines.geojson, ne_10m_lakes.geojson>
   Get them from https://github.com/nvkelso/natural-earth-vector/tree/master/geojson . Writes web/geo.js. Needs: pip install shapely"""
import json, os, sys
from shapely.geometry import shape, mapping, box
from shapely.ops import unary_union

src = sys.argv[1]; home = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def enc(pts):  # same packing as the roads (Google polyline, 4 decimals)
    out = ''; la = lo = 0
    for x, y in pts:
        for v, o in ((round(y * 1e4), la), (round(x * 1e4), lo)):
            n = v - o; n = ~(n << 1) if n < 0 else n << 1
            while n >= 32: out += chr((32 | (n & 31)) + 63); n >>= 5
            out += chr(n + 63)
        la, lo = round(y * 1e4), round(x * 1e4)
    return out
def lines(g):
    if g.is_empty: return []
    if g.geom_type == 'LineString': return [list(g.coords)]
    if g.geom_type in ('MultiLineString', 'GeometryCollection'): return [c for p in g.geoms for c in lines(p)]
    return []
def rings(g):
    if g.geom_type == 'Polygon': return [list(g.exterior.coords)]
    return [list(p.exterior.coords) for p in g.geoms]

feats = lambda f: json.load(open(os.path.join(src, f), encoding='utf-8'))['features']
nepal = next(shape(f['geometry']) for f in feats('ne_10m_admin_0_countries.geojson') if f['properties'].get('ADM0_A3') == 'NPL')
land = nepal.simplify(0.004, preserve_topology=True); wide = nepal.buffer(0.03)
neighbours = []  # the bits of India and China next to Nepal, so the edge of the map is not a void
frame = box(*nepal.bounds).buffer(1.2)
for f in feats('ne_10m_admin_0_countries.geojson'):
    if f['properties'].get('ADM0_A3') in ('IND', 'CHN', 'BGD', 'BTN'):
        g = shape(f['geometry']).intersection(frame).simplify(0.01, preserve_topology=True)
        if not g.is_empty: neighbours += [enc(r) for r in rings(g) if len(r) > 3]
rivers = []
for f in feats('ne_10m_rivers_lake_centerlines.geojson'):
    g = shape(f['geometry'])
    if not g.intersects(wide): continue
    for c in lines(g.intersection(frame).simplify(0.004)):
        if len(c) > 1: rivers.append([int(f['properties'].get('scalerank') or 9), f['properties'].get('name_en') or f['properties'].get('name') or '', enc(c)])
lakes = []
for f in feats('ne_10m_lakes.geojson'):
    g = shape(f['geometry'])
    if g.intersects(frame): lakes += [enc(r) for r in rings(g.intersection(frame).simplify(0.003)) if len(r) > 3]
out = {'land': [enc(r) for r in rings(land)], 'near': neighbours, 'rivers': sorted(rivers), 'lakes': lakes}
with open(os.path.join(home, 'web', 'geo.js'), 'w', encoding='utf-8') as f:
    f.write('// Outline, rivers and lakes: Natural Earth (public domain), simplified for a phone\nconst GEO=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\nif(typeof module!=="undefined")module.exports=GEO;\n')
print(sum(len(r) for r in rings(land)), 'outline points,', len(rivers), 'river lines,', len(lakes), 'lakes,', len(neighbours), 'neighbour shapes,', os.path.getsize(os.path.join(home, 'web', 'geo.js')), 'bytes')
