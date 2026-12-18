/* Simulated night buses on the real road network. Run: node tests/sim.js [trips] [seed] */
const { Net, Trip, dist } = require('../web/engine.js'), DATA = require('../web/data.js');
const net = new Net(DATA), MIN = 60000;
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r());
/* The bus's true journey: a list of roads with direction, plus a speed for each kind of road. */
function route(from, to, big) {
  const p = net.plan(to, big), legs = []; let i = from, x = 0;
  while (i !== to) { const j = p.next[i], r = net.adj[i].find(r => (r.a === i && r.b === j) || (r.b === i && r.a === j)); legs.push({ r, fwd: r.a === i, x0: x }); x += r.km; i = j; }
  return { legs, km: x };
}
function where(rt, x) { let k = 0; while (k < rt.legs.length - 1 && rt.legs[k + 1].x0 <= x) k++; const l = rt.legs[k], s = Math.min(l.r.km, x - l.x0); return { r: l.r, p: net.at(l.r, l.fwd ? s : l.r.km - s) }; }
function oneTrip(R, o = {}) {
  let from, to, rt; do { from = R() * net.places.length | 0; to = R() * net.places.length | 0; if (from === to) continue; rt = route(from, to, o.real ?? R() < .7); } while (!rt || from === to || rt.km < 100 || rt.km > 720);
  const base = { 42: 36 + 27 * R(), 32: 27 + 19 * R(), 24: 18 + 18 * R() }, start = 19 * 60 * MIN, lead = o.lead ?? 20;
  const meal = 60 + 120 * R(), mealLen = 20 + 30 * R(), jams = [], gaps = []; let fastLast = R() < .3; // a driver making up time at the end
  for (let i = R() * 3 | 0; i > 0; i--) jams.push([30 + R() * 600, 10 + R() * 65]);
  for (let i = R() * 4 | 0; i > 0; i--) gaps.push([5 + R() * 700, 3 + R() * 42]);
  if (o.gapAtEnd) gaps.push([NaN, 0]);
  const killAt = o.kill ? start + (30 + R() * (rt.km / 40 * 60)) * MIN : Infinity;
  const trip = new Trip(net, { dest: to, lead, big: true, now: start });
  let t = start, x = 0, v = 1, hold = 0, nextFix = t, nextTick = t, rang = null, why = '', fixes = 0; const circ = { 2: null, 5: null, 10: null }, D = net.places[to];
  let nextStop = -Math.log(1 - R()) * 25;
  while (x < rt.km && t < start + 40 * 60 * MIN) {
    const el = (t - start) / MIN, w = where(rt, x); v += (1 - v) * .01 + gauss(R) * .02; v = Math.max(.7, Math.min(1.35, v));
    let kmh = base[w.r.typ] * v; if (fastLast && rt.km - x < 40) kmh *= 1.25;
    if (jams.some(j => el > j[0] && el < j[0] + j[1])) kmh = 2 + 5 * R();
    if (el > meal && el < meal + mealLen) kmh = 0;
    if (hold > 0) { hold -= 10; kmh = 0; } else if (x > nextStop) { hold = 30 + R() * 200; nextStop = x - Math.log(1 - R()) * 25; }
    const blind = gaps.some(g => el > g[0] && el < g[0] + g[1]);
    if (!blind) {
      let e = .008 + .017 * R(), acc = e * 1500; const q = R(); if (q < .03) { e = .1 + .5 * R(); acc = e * 1200; } else if (q < .035) { e = .5; acc = 30; }
      const la = w.p[0] + gauss(R) * e / 111.3, lo = w.p[1] + gauss(R) * e / 98.5;
      if (t >= nextFix && t < killAt) { trip.fix(t, la, lo, acc); fixes++; nextFix = t + trip.nextIn() * 1000; }
      if (t < killAt) for (const k of [2, 5, 10]) if (circ[k] === null && dist(la, lo, D.lat, D.lon) < k) circ[k] = t;
    }
    if (t >= nextTick && t < killAt) { trip.tick(t); nextTick = t + 30000; }
    if (rang === null) { const e = trip.events.find(e => e.kind === 'near' || e.kind === 'lost' || e.kind === 'passed'); if (e) { rang = t; why = e.kind; } else if (t >= killAt && t >= trip.book) { rang = t; why = 'booked'; } }
    x += kmh * 10 / 3600; t += 10000;
  }
  const notice = k => k === null ? -999 : (t - k) / MIN;
  return { km: rt.km, hours: (t - start) / 3600000, ours: notice(rang), why, fixes, c2: notice(circ[2]), c5: notice(circ[5]), c10: notice(circ[10]), from: net.places[from].id, to: net.places[to].id, typ: rt.legs[rt.legs.length - 1].r.typ, wrong: !!trip.rung.wrong, door: trip.rung.door };
}
function run(n, seed, o) { const R = rng(seed), out = []; for (let i = 0; i < n; i++) out.push(oneTrip(R, o)); return out; }
const q = (a, p) => { a = [...a].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; };
function report(name, a) {
  const pc = f => (100 * a.filter(f).length / a.length).toFixed(1).padStart(5) + '%';
  console.log(name.padEnd(26), 'under 5 min or never', pc(v => v < 5), '| 5 to 12', pc(v => v >= 5 && v < 12), '| 12 to 45', pc(v => v >= 12 && v <= 45), '| over 45', pc(v => v > 45), '| median', q(a, .5).toFixed(0), ' 1%', q(a, .01).toFixed(0), ' 99%', q(a, .99).toFixed(0));
}
module.exports = { net, rng, oneTrip, run, route, where, q };
if (require.main === module) {
  const n = +process.argv[2] || 2000, seed = +process.argv[3] || 7;
  for (const [title, o] of [['Phone behaves, GPS drops out now and then', {}], ['Phone kills the app part-way', { kill: true }]]) {
    console.time('took'); const r = run(n, seed, o); console.log('\n' + title + '  (' + n + ' trips, asked for 20 min warning)');
    report('Dhukka rule', r.map(x => x.ours)); report('Circle 2 km', r.map(x => x.c2)); report('Circle 5 km', r.map(x => x.c5)); report('Circle 10 km', r.map(x => x.c10));
    const why = {}; r.forEach(x => why[x.why] = (why[x.why] || 0) + 1); console.log('rang because', why, 'GPS fixes per trip', q(r.map(x => x.fixes), .5), 'false wrong-way', r.filter(x => x.wrong).length, 'hours median', q(r.map(x => x.hours), .5).toFixed(1));
    const bad = r.filter(x => x.ours < 12).slice(0, 8); if (bad.length) console.table(bad.map(b => ({ from: b.from, to: b.to, why: b.why, notice: +b.ours.toFixed(1), typ: b.typ }))); console.timeEnd('took');
  }
}
