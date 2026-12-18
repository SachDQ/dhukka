#!/usr/bin/env python3
"""Small stops and places to visit along the roads, for search and the map. Writes web/places.js.
   Usage: python3 -I tools/make_stops.py [OSMNames Nepal extract .tsv]
   Without the extract it reuses tools/roads/stops_osmnames.tsv (already cut down to the roads).
   The extract: the OSMNames world file (github.com/OSMNames/OSMNames/releases, planet-latest_geonames.tsv.gz),
   keeping rows whose country_code column is np. Run tools/make_data.py first if the roads changed."""
import json, math, os, re, sys, unicodedata

home = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); R = os.path.join(home, 'tools', 'roads')
t = open(os.path.join(home, 'web', 'data.js'), encoding='utf-8').read(); D = json.loads(t[t.index('{'):t.index(';\nif')])
def dec(s):
    out, i, la, lo = [], 0, 0, 0
    while i < len(s):
        r = []
        for _ in range(2):
            v = sh = 0
            while True:
                b = ord(s[i]) - 63; i += 1; v |= (b & 31) << sh; sh += 5
                if b < 32: break
            r.append(~(v >> 1) if v & 1 else v >> 1)
        la += r[0]; lo += r[1]; out.append((la / 1e4, lo / 1e4))
    return out
def km(a, b, c, d):
    h = math.sin(math.radians(c - a) / 2) ** 2 + math.cos(math.radians(a)) * math.cos(math.radians(c)) * math.sin(math.radians(d - b) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))
P = D['places']; roads = []
for a, b, k, slow, shape in D['roads']:
    pts = [(P[a][3], P[a][4])] + dec(shape) + [(P[b][3], P[b][4])]; cum = [0]
    for j in range(1, len(pts)): cum.append(cum[-1] + km(*pts[j - 1], *pts[j]))
    f = k / cum[-1]; roads.append((pts, [c * f for c in cum], k))
# a coarse grid of road pieces, so each look-up only checks the roads nearby
G = {}
for ri, (pts, cum, k) in enumerate(roads):
    for j in range(1, len(pts)):
        for gy in range(int(min(pts[j - 1][0], pts[j][0]) * 20) - 1, int(max(pts[j - 1][0], pts[j][0]) * 20) + 2):
            for gx in range(int(min(pts[j - 1][1], pts[j][1]) * 20) - 1, int(max(pts[j - 1][1], pts[j][1]) * 20) + 2): G.setdefault((gy, gx), set()).add((ri, j))
def snap(la, lo, reach=0):
    kx, ky = math.cos(math.radians(la)) * 111.32, 111.32; best = None; cells = set()
    for dy in range(-1 - reach, 2 + reach):
        for dx in range(-1 - reach, 2 + reach): cells |= G.get((int(la * 20) + dy, int(lo * 20) + dx), set())
    for ri, j in cells:
        pts, cum, k = roads[ri]; (y0, x0), (y1, x1) = pts[j - 1], pts[j]
        ax, ay, ux, uy = (x0 - lo) * kx, (y0 - la) * ky, (x1 - x0) * kx, (y1 - y0) * ky; L = ux * ux + uy * uy
        tt = max(0, min(1, -(ax * ux + ay * uy) / L)) if L else 0; off = math.hypot(ax + tt * ux, ay + tt * uy)
        if not best or off < best[0]: best = (off, ri, cum[j - 1] + tt * (cum[j] - cum[j - 1]))
    return best
deva = lambda s: any('\u0900' <= c <= '\u097f' for c in s)
latin = lambda s: s and all(ord(c) < 0x250 or not c.isalpha() for c in s)
def key(s): return re.sub(r'[^a-z]', '', unicodedata.normalize('NFKD', s.lower()).encode('ascii', 'ignore').decode()).replace('aa', 'a').replace('ee', 'i').replace('oo', 'u').replace('w', 'v')
known = {}
for p in P:
    for n in [p[1].split(' (')[0]] + [x for x in p[5].split() if x]: known.setdefault(key(n), []).append((p[3], p[4]))
def dup(en, la, lo, far=6):
    return any(km(la, lo, a, b) < far for a, b in known.get(key(en), [])) or any(km(la, lo, q[3], q[4]) < 0.35 for q in P)

# ---- small stops from OpenStreetMap (OSMNames) ----
cut = os.path.join(R, 'stops_osmnames.tsv')
if len(sys.argv) > 1:
    import csv; csv.field_size_limit(10 ** 8); rows = csv.reader(open(sys.argv[1], encoding='utf-8'), delimiter='\t', quoting=csv.QUOTE_NONE); h = next(rows); keep = []
    TIER = {'city': 1, 'town': 1, 'suburb': 2, 'village': 2, 'locality': 2, 'hamlet': 3, 'neighbourhood': 3, 'isolated_dwelling': 3}
    for x in rows:
        d = dict(zip(h, x)); ty = d['type'].split(',')[-1] if d['class'] in ('place', 'multiple') else ''
        if ty not in TIER or (d['class'] == 'multiple' and ty != 'locality'): continue
        names = [d['name']] + [n for n in d['alternative_names'].split(',') if n]; en = next((n for n in names if latin(n)), ''); ne = next((n for n in names if deva(n)), '')
        en = en.split(' (')[0].strip(); ne = ne.split(' (')[0].strip()
        if not en: continue
        la, lo = float(d['lat']), float(d['lon']); s = snap(la, lo, 2 if TIER[ty] == 1 else 0)
        if s and s[0] <= (3 if TIER[ty] == 1 else 1.2): keep.append([en, ne, round(la, 5), round(lo, 5), TIER[ty]])
    with open(cut, 'w', encoding='utf-8') as f:
        f.write('# Places within reach of the roads, from OpenStreetMap via OSMNames (2017), © OpenStreetMap contributors, ODbL\n')
        for k in keep: f.write('\t'.join(map(str, k)) + '\n')
osm = [l.rstrip('\n').split('\t') for l in open(cut, encoding='utf-8') if not l.startswith('#')]
stops = []; seen = {}
def plain(s):  # no accents, and a capital at the start of each word when the map had it all in small letters
    if not latin(s): return s
    s = ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.combining(c))
    return ' '.join(w[:1].upper() + w[1:] for w in s.split(' ')) if s == s.lower() else s
def add(en, ne, la, lo, tier, note=''):
    en = plain(en); s = snap(la, lo, 3)
    if not s or s[0] > 8: return
    k = key(en)
    for o in seen.get(k, []):
        if km(la, lo, o[2], o[3]) < 3: return
    row = [en, ne, la, lo, tier, s[1], round(s[2], 2)] + ([note] if note else []); stops.append(row); seen.setdefault(k, []).append(row)
pois = []
for l in open(os.path.join(R, 'stops_extra.txt'), encoding='utf-8'):
    if l.startswith('#') or not l.strip(): continue
    en, ne, at, kind, note = l.rstrip('\n').split('|'); la, lo = map(float, at.split())
    if kind in ('s', 'v'): add(en, ne, la, lo, 1 if kind == 's' else 2, note)
    else: pois.append([en, ne, la, lo, int(kind), 9, note])
for en, ne, la, lo, tier in osm:
    en = re.sub(r'\s+(Rural |Sub[ -]?)?(Metropolitan City|Municipality|Metro)$', '', en, flags=re.I)
    if key(en) in known and int(tier) > 1 or en == 'Catmandu': continue  # a village named like a big town far away only confuses search
    if int(tier) == 1 and any(km(float(la), float(lo), q[3], q[4]) < 5 for q in P): continue  # the same town under another name
    if not dup(en, float(la), float(lo)): add(en, ne, float(la), float(lo), int(tier))
# ---- places to visit (Wikidata), near enough to a road to get off for ----
names = set(); BAD = {'Parsa National Park'}  # its point sits inside Chitwan, far from the real park
for l in open(os.path.join(R, 'pois_wikidata.txt'), encoding='utf-8'):
    if l.startswith('#') or not l.strip(): continue
    en, ne, at, kind, links = l.rstrip('\n').split('|'); lo, la = map(float, at.split())
    if en in names or en in BAD: continue
    names.add(en); pois.append([en, ne, la, lo, int(kind), int(links), ''])
out = []
for en, ne, la, lo, kind, links, note in pois:
    s = snap(la, lo, 6)
    if not s: continue
    en = plain(en); reach = 12 if kind == 6 else 25 if links >= 15 else 12 if links >= 5 else 6
    if s[0] <= reach: out.append([en, ne, round(la, 5), round(lo, 5), kind, s[1], round(s[2], 2), round(s[0], 1), links] + ([note] if note else []))
out.sort(key=lambda r: -r[8])
src = '// Small stops: © OpenStreetMap contributors (ODbL), through OSMNames, plus names checked by hand. Places to visit: Wikidata (CC0).\n'
with open(os.path.join(home, 'web', 'places.js'), 'w', encoding='utf-8') as f:
    f.write(src + '// stops: name, Nepali, lat, lon, tier (1 stop or town, 2 village, 3 hamlet), road, km along road. visit: name, Nepali, lat, lon, kind, road, km along road, km off road, fame\n')
    f.write('const MORE=' + json.dumps({'stops': stops, 'visit': out}, ensure_ascii=False, separators=(',', ':')) + ';\nif(typeof module!=="undefined")module.exports=MORE;\n')
print(len(stops), 'stops,', len(out), 'places to visit,', os.path.getsize(os.path.join(home, 'web', 'places.js')), 'bytes')
