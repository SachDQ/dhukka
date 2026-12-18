/* Three ways to run the same screens. */
{
const { Trip, dist } = window.Dhukka, MIN = 60000, SOFT = { soon7: 1, soon5: 1 };
/* 7 and 5 minutes before: a short chime and a note on screen, not a full alarm. */
function chime(ac) {
  if (navigator.vibrate) navigator.vibrate([220, 120, 220]); if (!ac) return;
  try { const t = ac.currentTime; [0, .28].forEach((d, k) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = k ? 1318 : 988; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.35, t + d + .02); g.gain.exponentialRampToValueAtTime(.001, t + d + .9); o.connect(g).connect(ac.destination); o.start(t + d); o.stop(t + d + 1); }); } catch {}
}
/* What every screen needs to know about a running trip. */
const look = (trip, x) => ({ now: x.now, remind: trip.remind, nudge: x.nudge, dest: x.dest, lead: trip.lead, big: x.big, km: trip.km, eta: trip.etaLikely(), alarm: trip.tFix + Math.max(0, trip.etaLikely() * .85 - trip.lead) * MIN, book: trip.book, fixAge: (x.now - trip.tFix) / 1000, to: trip.to, passed: trip.passed, total: x.total, lat: trip.lat, lon: trip.lon, offRoad: trip.offRoad, battery: x.battery, phase: x.phase, reason: x.reason });

/* ---------- inside the Android app: the phone service does the work ---------- */
function native(ui) {
  const N = window.DhukkaNative, J = s => { try { return JSON.parse(s); } catch { return null; } };
  window.onDhukka = () => { ui.refreshChecks(); const w = J(N.where()); if (w) ui.setHere(w); };
  setTimeout(() => { N.locate(); window.onDhukka(); }, 0);
  return { kind: 'native', clock: ms => { const d = new Date(ms); return [d.getHours(), d.getMinutes()]; },
    state() { const s = J(N.state()); if (!s || !s.phase) return null; s.dest = s.destI >= 0 ? ui.P[s.destI] : { lat: s.dLat, lon: s.dLon, en: s.dEn, ne: s.dNe }; s.nudge = s.nudge ? { kind: s.nudge, at: s.nudgeAt, real: s.nudgeAt } : null; return s; },
    checks: async () => J(N.checks()) || [], fix: async id => N.fix(id), start: async o => N.start(JSON.stringify({ i: o.dest.i ?? -1, lat: o.dest.lat, lon: o.dest.lon, en: o.dest.en, ne: o.dest.ne, lead: o.lead, big: o.big, lang: o.lang, remind: o.remind !== false })),
    stop: () => N.stop(), ack: () => N.ack(), test: () => N.test(10), share: s => N.share(s), lang: l => N.lang(l), locate: () => N.locate(),
    alarm: o => N.alarm && N.alarm(JSON.stringify(o)), call: n => N.call ? N.call(String(n)) : (location.href = 'tel:' + n) };
}

/* ---------- a plain web page: works while the screen stays on ---------- */
function web(ui) {
  let trip = null, x = null, watch = 0, lock = null, ac = null, siren = null, seen = 0, batt = null, err = '', veil = null;
  const now = () => Date.now();
  const locate = () => navigator.geolocation && navigator.geolocation.getCurrentPosition(p => { ui.setHere({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }); ui.refreshChecks(); }, e => { err = e.code === 1 ? 'denied' : 'none'; ui.refreshChecks(); }, { enableHighAccuracy: true, timeout: 60000, maximumAge: 60000 });
  const keepOn = async () => { try { lock = await navigator.wakeLock.request('screen'); } catch { lock = null; } };
  const unlock = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} /* iPhone: ring even with the silent switch on */ ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); };
  function sound(on, soft) {
    if (siren) { clearInterval(siren.t); try { siren.g.gain.value = 0; siren.o.stop(); } catch {} siren = null; navigator.vibrate && navigator.vibrate(0); } if (!on || !ac) return;
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; g.gain.value = .05; o.connect(g).connect(ac.destination); o.start(); let n = 0;
    siren = { o, g, t: setInterval(() => { n++; o.frequency.value = n % 4 < 2 ? 880 : 1175; g.gain.value = n % 8 > 5 ? 0 : Math.min(soft ? .2 : 1, .08 + n * .012); if (n % 4 === 0 && navigator.vibrate) navigator.vibrate([350, 120, 350]); }, 180) };
  }
  function pump() {
    if (!trip) return; trip.tick(now(), batt ? Math.round(batt.level * 100) : 100, batt ? batt.charging : true);
    while (seen < trip.events.length) { const e = trip.events[seen++]; if (SOFT[e.kind]) { if (!siren) { x.nudge = { kind: e.kind, at: e.t, real: Date.now() }; chime(ac); } continue; } x.phase = 'ring'; x.reason = e.kind; veil && veil.remove(); sound(true, e.kind === 'soon2'); }
    ui.draw();
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (navigator.getBattery) navigator.getBattery().then(b => batt = b); locate(); setInterval(pump, 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && trip) { keepOn(); pump(); } });
  return { kind: 'web', clock: ms => { const d = new Date(ms); return [d.getHours(), d.getMinutes()]; }, lang() {},
    state() { if (!trip) return null; x.now = now(); x.battery = batt ? Math.round(batt.level * 100) : 100; return isNaN(trip.km) ? null : look(trip, x); },
    async checks() { const p = batt ? Math.round(batt.level * 100) : null; return [{ id: 'loc', ok: err !== 'denied', must: true }, { id: 'gps', ok: !!ui.net && !!window.__here, must: true, val: window.__here ? '± ' + Math.round(window.__here.acc || 0) + ' m' : '' }, { id: 'sound', ok: !!ac, note: 'Press the test button once', noteNe: 'एक पटक जाँच बटन थिच्नुहोस्' }, { id: 'wake', ok: 'wakeLock' in navigator }].concat(p === null ? [] : [{ id: 'pct', ok: p >= 40 || batt.charging, val: p + '%', note: 'Bring a power bank. The screen stays on all night.', noteNe: 'पावर ब्यांक लिनुहोस्।' }]); },
    async fix(id) { if (id === 'loc' || id === 'gps') locate(); if (id === 'sound') unlock(); },
    async start(o) { unlock(); keepOn(); const h = window.__here; trip = new Trip(ui.net, { dest: o.dest.i ?? o.dest, lead: o.lead, big: o.big, now: now(), remind: o.remind !== false }); seen = 0; trip.fix(now(), h.lat, h.lon, 50); x = { dest: o.dest, big: o.big, total: trip.km, phase: 'ride' };
      watch = navigator.geolocation.watchPosition(p => { window.__here = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }; trip && trip.fix(now(), p.coords.latitude, p.coords.longitude, p.coords.accuracy); pump(); }, () => {}, { enableHighAccuracy: true, maximumAge: 5000 }); },
    alarm(o) { if (trip) { trip.lead = o.lead; trip.remind = o.remind; trip.rebook(); } }, call: n => { location.href = 'tel:' + n; }, locate,
    stop() { navigator.geolocation.clearWatch(watch); trip = null; sound(false); lock && lock.release(); locate(); },
    ack() { sound(false); if (x.reason === 'test') { trip = x.old || null; x = x.oldX || x; } else x.phase = trip.rung.near ? 'awake' : 'ride'; },
    test() { unlock(); setTimeout(() => { sound(true); setTimeout(() => sound(false), 5000); }, 10000); ui.refreshChecks(); },
    dark() { veil = document.createElement('div'); veil.className = 'off'; veil.style.color = '#3a2028'; const put = () => { const d = new Date(); veil.innerHTML = `<p style="transform:translate(${(Math.random() * 60 - 30) | 0}px,${(Math.random() * 300 - 150) | 0}px)">${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}</p>`; }; put(); const i = setInterval(put, 60000); veil.ondblclick = veil.onclick = () => { veil.remove(); clearInterval(i); }; document.body.append(veil); },
    share(s) { if (navigator.share) navigator.share({ text: s }).catch(() => {}); else navigator.clipboard && navigator.clipboard.writeText(s); } };
}

/* ---------- the demo: a simulated bus on the real roads, with the real alarm rules ---------- */
function demo(ui) {
  const { net, P } = ui, BASE = { 42: 47, 32: 34, 24: 25 };
  let trip, x, legs, total, pos, t, v, hold, meal, next, seen, gps = true, jam = 0, killed = 0, batt = 78, run = true, speed = 1, from = net.byId.kalanki.i, lastDraw = 0, noted = new Set(), fixT = 0, blind = 0;
  const say = (type, d) => { try { parent.postMessage({ dhukka: 1, type, ...d }, '*'); } catch {} };
  const clock = ms => { const m = Math.floor(ms / MIN) % 1440; return [m / 60 | 0, m % 60]; }, log = (kind, a = {}) => say('log', { kind, at: clock(t), ...a });
  const spot = d => { let k = 0; while (k < legs.length - 1 && legs[k + 1].x0 <= d) k++; const l = legs[k], s = Math.min(l.r.km, d - l.x0); return { r: l.r, p: net.at(l.r, l.fwd ? s : l.r.km - s), l }; };
  function begin(o) {
    const dest = o.dest, to = dest.i ?? net.snap(dest.lat, dest.lon).r.b; if (to === from) return; const pl = net.plan(to, o.big); legs = []; total = 0;
    for (let i = from; i !== to;) { const j = pl.next[i], r = net.adj[i].find(r => (r.a === i && r.b === j) || (r.b === i && r.a === j)); legs.push({ r, fwd: r.a === i, x0: total, to: j }); total += r.km; i = j; }
    t = 19 * 60 * MIN + 5 * MIN; pos = 0; v = 1; hold = 0; next = 12; seen = 0; gps = true; jam = 0; killed = 0; batt = 92; blind = 0; noted.clear(); meal = Math.min(total * .45, 95); trip = new Trip(net, { dest: dest.i ?? dest, lead: o.lead, big: o.big, now: t, remind: o.remind !== false }); x = { dest, big: o.big, phase: 'ride', lead: o.lead }; fixT = t; step(1000); x.total = trip.km; log('start', { a: P[from].en, b: dest.en }); say('gps', { on: true });
    const skip = o.skip || 0; while (pos < total * skip) step(10000, true);
  }
  function step(ms, quiet) {
    t += ms; v = Math.max(.75, Math.min(1.25, v + (1 - v) * .02 + (Math.random() - .5) * .05)); const s = spot(pos); let kmh = BASE[s.r.typ] * v;
    if (hold > 0) { hold -= ms; kmh = 0; } else if (meal && pos > meal) { meal = 0; hold = 35 * MIN; if (!quiet) log('meal', { a: P[s.l.to].en }); } else if (pos > next) { next = pos + 10 + Math.random() * 40; hold = (30 + Math.random() * 150) * 1000; }
    if (jam > t) kmh = Math.min(kmh, 5); pos = Math.min(total, pos + kmh * ms / 3600000); batt = Math.max(1, batt - ms / 3600000 * 3.1);
    const p = spot(pos); if (killed) { if (t >= trip.book && x.phase === 'dead') { x.phase = 'ring'; x.reason = 'stopped'; log('booked'); } return; }
    if (gps && t >= fixT) { trip.fix(t, p.p[0] + (Math.random() - .5) * 3e-4, p.p[1] + (Math.random() - .5) * 3e-4, 15); fixT = t + trip.nextIn() * 1000; }
    trip.tick(t, Math.round(batt), false); while (seen < trip.events.length) { const e = trip.events[seen++]; if (!quiet) log(e.kind, { km: trip.km, eta: trip.etaLikely() }); if (SOFT[e.kind]) { x.nudge = { kind: e.kind, at: e.t, real: Date.now() }; continue; } x.phase = 'ring'; x.reason = e.kind; }
  }
  let prev = performance.now(); (function loop(n) {
    requestAnimationFrame(loop); const real = Math.min(100, (n || prev) - prev); prev = n || prev; if (!trip || !run) return;
    const left = (trip.book - t) / MIN, f = x.phase === 'ring' ? 15 : x.phase === 'awake' ? 120 : x.phase === 'dead' ? Math.max(200, Math.min(1500, left * 30)) : Math.max(90, Math.min(1100, (trip.etaSafe() - trip.lead) * 14)); let ms = real * f * speed;
    while (ms > 0 && pos < total) { const d = Math.min(ms, 5000); step(d); ms -= d; } if (n - lastDraw > 160) { lastDraw = n; const p = spot(pos).p; say('state', { lat: p[0], lon: p[1], at: clock(t), phase: x.phase, reason: x.reason, km: total - pos, eta: trip.etaLikely(), alarm: clock(trip.tFix + Math.max(0, trip.etaLikely() * .85 - trip.lead) * MIN), book: clock(trip.book), gps, killed: !!killed, batt: Math.round(batt), dest: x.dest.en, legs: legs.map(l => l.r.i) }); ui.draw(); }
  })();
  addEventListener('message', e => {
    const m = e.data; if (!m || !m.dhukka || !m.cmd) return;
    if (m.cmd === 'begin') { from = m.from; ui.setHere({ lat: P[from].lat, lon: P[from].lon }); begin({ dest: P[m.to], lead: m.lead || 20, big: m.big !== false, skip: m.skip }); }
    if (!trip) return; if (m.cmd === 'gps') { gps = m.on; log(gps ? 'gpson' : 'gpsoff'); } if (m.cmd === 'kill' && !killed && x.phase === 'ride') { killed = t; x.phase = 'dead'; log('kill', { book: clock(trip.book) }); } if (m.cmd === 'jam') { jam = t + 50 * MIN; log('jam'); } if (m.cmd === 'battery') { batt = 15.4; log('drain'); } if (m.cmd === 'pause') run = !m.on; if (m.cmd === 'pace') speed = m.x;
  });
  ui.setHere({ lat: P[from].lat, lon: P[from].lon }); setTimeout(() => say('ready', {}), 0);
  return { kind: 'demo', clock, lang() {}, state() { if (!trip) return null; x.now = t; x.battery = Math.round(batt); return look(trip, x); },
    checks: async () => [{ id: 'loc', ok: true, must: true }, { id: 'gps', ok: true, must: true, val: '± 12 m' }, { id: 'note', ok: true }, { id: 'vol', ok: true, val: '100%' }, { id: 'bat', ok: true }, { id: 'saver', ok: true }, { id: 'pct', ok: true, val: '92%' }],
    fix: async () => {}, start: async o => begin(o), stop() { trip = null; say('idle', {}); }, test() {}, share(s) { log('tell', { text: s }); }, call(n) { log('tell', { text: 'Call ' + n }); }, locate() {},
    alarm(o) { if (trip) { trip.lead = o.lead; trip.remind = o.remind; trip.rebook(); } },
    ack() { log('ack'); if (x.reason === 'stopped') { killed = 0; fixT = 0; x.phase = 'ride'; } else x.phase = trip.rung.near ? 'awake' : 'ride'; } };
}
window.DhukkaDriver = ui => { const set = ui.setHere; ui.setHere = h => { window.__here = h; set(h); }; return window.DhukkaNative ? native(ui) : window.parent !== window ? demo(ui) : web(ui); };
}
