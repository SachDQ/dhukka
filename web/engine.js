/* Dhukka trip engine. No screen, no phone code: give it GPS fixes, it decides when to ring.
   The Android service runs the same rules in TripEngine.java; tests/parity.js keeps the two in step.

   The idea that matters: the alarm is booked FIRST, for the earliest time the bus could possibly be close,
   and every GPS fix only pushes that booking later. If GPS or the app dies, the booking still rings. */
(function (root) {
'use strict';
const rad = Math.PI / 180;
function dist(a, b, c, d) { // km between two points
  const h = Math.sin((c - a) * rad / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin((d - b) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
function decode(s) {
  const out = []; let i = 0, la = 0, lo = 0;
  while (i < s.length) {
    const r = [0, 0];
    for (let k = 0; k < 2; k++) { let v = 0, sh = 0, b; do { b = s.charCodeAt(i++) - 63; v |= (b & 31) << sh; sh += 5; } while (b >= 32); r[k] = v & 1 ? ~(v >> 1) : v >> 1; }
    la += r[0]; lo += r[1]; out.push([la / 1e4, lo / 1e4]);
  }
  return out;
}

class Net {
  constructor(data) {
    this.places = data.places.map(([id, en, ne, lat, lon, alias], i) => ({ i, id, en, ne, lat, lon, alias }));
    this.adj = this.places.map(() => []);
    this.roads = data.roads.map(([a, b, km, slow, shape], i) => {
      const A = this.places[a], B = this.places[b], pts = [[A.lat, A.lon], ...decode(shape), [B.lat, B.lon]], cum = [0];
      for (let j = 1; j < pts.length; j++) cum.push(cum[j - 1] + dist(...pts[j - 1], ...pts[j]));
      const f = km / cum[cum.length - 1]; for (let j = 0; j < cum.length; j++) cum[j] *= f;
      const twist = km / dist(A.lat, A.lon, B.lat, B.lon);
      const r = { i, a, b, km, slow, pts, cum, typ: twist >= 1.6 ? 24 : twist >= 1.25 ? 32 : 42,
        y0: Math.min(...pts.map(p => p[0])), y1: Math.max(...pts.map(p => p[0])), x0: Math.min(...pts.map(p => p[1])), x1: Math.max(...pts.map(p => p[1])) };
      this.adj[a].push(r); this.adj[b].push(r); return r;
    });
    this.byId = Object.fromEntries(this.places.map(p => [p.id, p]));
  }
  /* Nearest point on a known road. prev keeps us on the same road when two run side by side. */
  snap(lat, lon, prev) {
    const kx = Math.cos(lat * rad) * 111.32, ky = 111.32; let best = null;
    for (const r of this.roads) {
      const dx = Math.max(r.x0 - lon, 0, lon - r.x1) * kx, dy = Math.max(r.y0 - lat, 0, lat - r.y1) * ky;
      const near = prev && (r === prev || r.a === prev.a || r.a === prev.b || r.b === prev.a || r.b === prev.b);
      const extra = !prev || r === prev ? 0 : near ? 0.05 : 0.6;
      if (best && Math.hypot(dx, dy) + extra >= best.score) continue;
      const p = r.pts;
      for (let j = 1; j < p.length; j++) {
        const ax = (p[j - 1][1] - lon) * kx, ay = (p[j - 1][0] - lat) * ky, ux = (p[j][1] - p[j - 1][1]) * kx, uy = (p[j][0] - p[j - 1][0]) * ky;
        const L = ux * ux + uy * uy, t = L ? Math.max(0, Math.min(1, -(ax * ux + ay * uy) / L)) : 0;
        const off = Math.hypot(ax + t * ux, ay + t * uy), score = off + extra;
        if (!best || score < best.score) best = { r, s: r.cum[j - 1] + t * (r.cum[j] - r.cum[j - 1]), off, score };
      }
    }
    return best;
  }
  at(r, s) { // point on road r, s km from its a end
    const c = r.cum; let j = 1; while (j < c.length - 1 && c[j] < s) j++;
    const t = Math.max(0, Math.min(1, (s - c[j - 1]) / ((c[j] - c[j - 1]) || 1)));
    return [r.pts[j - 1][0] + t * (r.pts[j][0] - r.pts[j - 1][0]), r.pts[j - 1][1] + t * (r.pts[j][1] - r.pts[j - 1][1])];
  }
  /* Best way from every place to the destination. big = guess the way a big bus goes. */
  plan(dest, big) {
    const n = this.places.length, w = new Array(n).fill(Infinity), km = new Array(n).fill(0), hr = new Array(n).fill(0), next = new Array(n).fill(-1), done = new Array(n).fill(false);
    const cost = r => big ? r.slow : 1; let pin = null;
    if (typeof dest === 'number') w[dest] = 0;
    else { pin = this.snap(dest.lat, dest.lon); const { r, s } = pin; w[r.a] = s * cost(r); km[r.a] = s; hr[r.a] = s / r.typ; w[r.b] = (r.km - s) * cost(r); km[r.b] = r.km - s; hr[r.b] = (r.km - s) / r.typ; }
    for (;;) {
      let u = -1; for (let i = 0; i < n; i++) if (!done[i] && w[i] < Infinity && (u < 0 || w[i] < w[u])) u = i;
      if (u < 0) break; done[u] = true;
      for (const r of this.adj[u]) { const v = r.a === u ? r.b : r.a, c = w[u] + r.km * cost(r); if (c < w[v]) { w[v] = c; km[v] = km[u] + r.km; hr[v] = hr[u] + r.km / r.typ; next[v] = u; } }
    }
    const p = typeof dest === 'number' ? this.places[dest] : null;
    return { w, km, hr, next, pin, cost, dest: p ? p.i : -1, lat: p ? p.lat : dest.lat, lon: p ? p.lon : dest.lon };
  }
  /* What is left from a spot on a road: real km, typical hours, route cost, and which end we are heading for. */
  left(plan, r, s) {
    const c = plan.cost(r), viaA = plan.w[r.a] + s * c, viaB = plan.w[r.b] + (r.km - s) * c;
    let o = viaA <= viaB ? { w: viaA, km: plan.km[r.a] + s, hr: plan.hr[r.a] + s / r.typ, to: r.a } : { w: viaB, km: plan.km[r.b] + r.km - s, hr: plan.hr[r.b] + (r.km - s) / r.typ, to: r.b };
    if (plan.pin && plan.pin.r === r) { const d = Math.abs(s - plan.pin.s); if (d * c <= o.w) o = { w: d * c, km: d, hr: d / r.typ, to: -1 }; }
    return o;
  }
  ahead(plan, i) { const out = []; while (i >= 0) { out.push(i); i = plan.next[i]; } return out; }
}

const MIN = 60000, SLOWEST = 0.9, FASTEST = 1.7, MARGIN = 0.85;
class Trip {
  /* dest: place index or {lat,lon,name}; lead: minutes of warning; big: big-bus route guess (the other way is kept too, so a detour is not mistaken for a wrong bus) */
  constructor(net, { dest, lead = 20, big = true, now, remind = true }) {
    this.net = net; this.lead = lead; this.remind = remind; this.plan = net.plan(dest, big); this.other = net.plan(dest, !big); this.started = now;
    this.tFix = 0; this.snapR = null; this.km = this.hr = this.hrMin = this.w = NaN; this.to = -1; this.lat = this.lon = NaN; this.off = 0;
    this.hist = []; this.pace = 1.15; this.wMin = this.oMin = Infinity; this.tMin = now; this.hr0 = NaN; this.t0 = now; this.kmMin = Infinity; this.over = 0; this.still = 0;
    this.passed = []; this.rung = {}; this.acked = false; this.ended = false; this.events = []; this.book = now + 30 * MIN; this.moving = false;
  }
  ring(kind, t) { if (this.rung[kind] || this.ended) return; this.rung[kind] = t; this.events.push({ kind, t, km: this.km }); }
  etaLikely() { return this.hr / Math.max(0.6, this.pace) * 60; }                 // minutes, shown on screen
  etaSafe() { return this.hrMin / Math.min(FASTEST, Math.max(SLOWEST, this.pace)) * 60 * MARGIN; } // minutes, used to ring
  /* Minutes, the soonest the bus could be there. The last hour is taken at top speed; before that a night bus,
     stops included, has never been seen to beat its own average so far by more than about half. */
  etaFast() {
    const avg = this.tFix - this.t0 > 20 * MIN ? (this.hr0 - this.hr) / ((this.tFix - this.t0) / 60 / MIN) : 1.15;
    return (Math.min(1, this.hrMin) / FASTEST + Math.max(0, this.hrMin - 1) / Math.min(FASTEST, Math.max(1.45, 1.45 * avg))) * 60;
  }
  fix(t, lat, lon, acc) {
    if (this.ended || acc > 1500 || (acc > 200 && t - this.tFix < 3 * MIN)) return;
    if (this.rung.lost && !this.rung.near) delete this.rung.lost;                  // GPS is back: the lost-GPS alarm may be needed again
    const s = this.net.snap(lat, lon, this.snapR), L = this.net.left(this.plan, s.r, s.s), O = this.net.left(this.other, s.r, s.s), direct = dist(lat, lon, this.plan.lat, this.plan.lon);
    let { km, hr, w } = L, hrMin = Math.min(hr, O.hr); this.offRoad = s.off > 3;
    if (this.offRoad) { km = Math.min(km + s.off, direct * 1.3); hr = hrMin = km / 30; }     // unknown road: fall back to straight line
    if (this.to >= 0 && L.to !== this.to && !this.offRoad) { const p = this.net.places[this.to]; if (dist(lat, lon, p.lat, p.lon) < 25 && this.passed[this.passed.length - 1] !== this.to) this.passed.push(this.to); }
    // pace: typical hours covered per real hour while moving, over the last 25 minutes
    const last = this.hist[this.hist.length - 1];
    if (last) { const dt = t - last.t, moved = dist(lat, lon, last.lat, last.lon); this.moving = moved / (dt / 3600000) > 5; last.stop = this.moving ? 0 : dt; }
    this.hist.push({ t, hr, lat, lon, stop: 0 }); while (this.hist.length > 2 && t - this.hist[0].t > 25 * MIN) this.hist.shift();
    let go = 0; for (const h of this.hist) go -= h.stop; go += t - this.hist[0].t;
    const got = (this.hist[0].hr - hr) * 60 * MIN;
    if (go > 4 * MIN && got > 0) this.pace = (got + 1.15 * 5 * MIN) / (go + 5 * MIN);
    Object.assign(this, { tFix: t, snapR: s.r, snapS: s.s, km, hr, hrMin, w, to: L.to, lat, lon, off: s.off, direct });
    if (isNaN(this.hr0)) { this.hr0 = hr; this.t0 = t; }
    this.book = t + Math.max(0, this.etaFast() - this.lead) * MIN;
    const o = O.w; if (w < this.wMin || o < this.oMin) { this.wMin = Math.min(w, this.wMin); this.oMin = Math.min(o, this.oMin); this.tMin = t; }
    if (km < this.kmMin) { this.kmMin = km; this.over = 0; } else if (this.kmMin < 4 && km > this.kmMin + 1.5) this.over++;
    if (this.etaSafe() <= this.lead || direct < 1.5) this.ring('near', t);
    // After the wake-up alarm: reminders at about 7 and 5 minutes, then 'your stop is next' at about 2. Each waits a minute after the last.
    const nr = this.rung.near;
    if (nr) {
      const soon = this.etaSafe(), gap = t - Math.max(nr, this.rung.soon7 || 0, this.rung.soon5 || 0) >= MIN;
      if (soon <= 2 || km < 1) { if (gap) this.ring('soon2', t); }
      else if (this.remind && !this.rung.soon2 && soon <= 5) { if (gap) this.ring('soon5', t); }
      else if (this.remind && !this.rung.soon2 && !this.rung.soon5 && soon <= 7) { if (gap) this.ring('soon7', t); }
    }
    if (this.over >= 2 && this.moving) this.ring('passed', t);
    if (!this.rung.near && w > this.wMin + 25 && o > this.oMin + 25 && t - this.tMin > 30 * MIN) this.ring('wrong', t);
    if (km < 0.8 && !this.moving) { this.still = this.still || t; if (t - this.still > 6 * MIN && this.rung.near) this.arrived = true; } else this.still = 0;
  }
  /* The person changed how early to be woken: move the booking now, not at the next fix. */
  rebook() { if (this.tFix) this.book = this.tFix + Math.max(0, this.etaFast() - this.lead) * MIN; }
  /* Call about twice a minute, GPS or not. */
  tick(t, battery = 100, charging = true) {
    if (this.ended) return;
    if (t >= this.book && t - Math.max(this.tFix, this.started) > 4 * MIN && !this.rung.near) this.ring('lost', t);
    if (!charging && !this.rung.near) { if (battery <= 15) this.ring('battery', t); if (battery <= 6) this.ring('dying', t); }
  }
  /* Seconds until the next GPS fix is worth paying for. */
  nextIn() { if (!this.tFix || this.rung.near) return 5; const m = this.etaFast() - this.lead; return m > 60 ? 120 : m > 25 ? 60 : m > 8 ? 20 : 8; }
  ahead() { if (this.plan.dest < 0 && this.to < 0) return []; return this.net.ahead(this.plan, this.to); }
}
root.Dhukka = { Net, Trip, dist, decode };
if (typeof module !== 'undefined') module.exports = root.Dhukka;
})(typeof window !== 'undefined' ? window : globalThis);
