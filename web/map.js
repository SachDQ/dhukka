/* Dhukka map. Draws Nepal, the roads, the route, stops, places to visit, the destination and the bus, all offline, on one canvas.
   Pan with one finger, pinch or scroll to zoom, double-tap to zoom in, tap a symbol to pick it, hold to drop a pin. */
{
const KX = 111.32 * Math.cos(28.2 * Math.PI / 180), KY = 110.9, MINZ = 0.28, MAXZ = 90;
const C = { bg: '#0a1029', near: '#0e1634', land: '#121c41', edge: '#2a3b78', lake: '#1a3170', river: '#1f3b7c', road: '#283a77', main: '#364c92',
  glow: 'rgba(122,162,255,.28)', route: '#e4ecff', done: 'rgba(170,186,235,.38)', text: '#d4ddfa', small: '#9aa9da', halo: '#0b1330', pin: '#e8364f', you: '#ffd166' };
const TINT = { 1: '#ff9d6c', 2: '#ffb86b', 4: '#6cb8ff', 5: '#6cb8ff', 6: '#5fd39b', 7: '#ffd166', 8: '#ffd166', 9: '#ffd166', 10: '#c3a6ff', 11: '#6cb8ff', 12: '#5fd39b', 13: '#c3a6ff', 14: '#5fd39b' };
const ICON = { 1: 'temple_hindu', 2: 'temple_buddhist', 4: 'water', 5: 'waves', 6: 'forest', 7: 'museum', 8: 'castle', 9: 'fort', 10: 'landscape', 11: 'hot_tub', 12: 'landscape', 13: 'attractions', 14: 'park' };
const BIG = ['pokhara', 'butwal', 'narayangadh', 'biratnagar', 'birgunj', 'nepalgunj', 'dhangadhi', 'itahari', 'hetauda', 'janakpur', 'bhairahawa', 'mahendranagar', 'surkhet', 'ghorahi', 'kakarbhitta', 'dharan', 'damak', 'lahan', 'bardibas', 'kohalpur', 'tansen', 'baglung', 'gorkha', 'ilam', 'jumla', 'dadeldhura', 'tulsipur', 'birtamod', 'mugling', 'dhulikhel'];
const dec = s => window.Dhukka.decode(s);

window.DhukkaMap = function (canvas, opt) {
  const { net, geo, more } = opt, ctx = canvas.getContext('2d'), wrap = canvas.parentElement, me = opt.me;
  const big = new Set(BIG.map(id => net.byId[id] && net.byId[id].i));
  const xy = (la, lo) => [lo * KX, -la * KY];
  const shapes = { land: geo.land.map(dec), near: geo.near.map(dec), lakes: geo.lakes.map(dec), rivers: geo.rivers.map(r => ({ rank: r[0], pts: dec(r[2]) })) };
  const paths = {}; const icon = n => paths[n] || (paths[n] = new Path2D(ICONS[n]));
  let W = 0, H = 0, dpr = 1, cx = 84.1 * KX, cy = -28.25 * KY, z = 1, inset = { t: 0, r: 0, b: 0, l: 0 }, data = {}, hits = [], queued = 0, anim = 0, lang = 'en';
  const view = { follow: false };
  /* ---------- view ---------- */
  function size() { const r = wrap.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2.5); W = r.width; H = r.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; draw(); }
  const focus = () => [inset.l + (W - inset.l - inset.r) / 2, inset.t + (H - inset.t - inset.b) / 2];
  const toScreen = (la, lo) => { const [x, y] = xy(la, lo), [fx, fy] = focus(); return [fx + (x - cx) * z, fy + (y - cy) * z]; };
  const toWorld = (sx, sy) => { const [fx, fy] = focus(); const x = cx + (sx - fx) / z, y = cy + (sy - fy) / z; return [-y / KY, x / KX]; };
  function go(nx, ny, nz, ms) {
    nz = Math.max(MINZ, Math.min(MAXZ, nz)); cancelAnimationFrame(anim);
    if (!ms || matchMedia('(prefers-reduced-motion: reduce)').matches) { cx = nx; cy = ny; z = nz; return draw(); }
    const a = { x: cx, y: cy, z }, t0 = performance.now();
    const step = n => { const k = Math.min(1, (n - t0) / ms), e = 1 - Math.pow(1 - k, 3), lz = Math.log(a.z) + (Math.log(nz) - Math.log(a.z)) * e; z = Math.exp(lz); cx = a.x + (nx - a.x) * e; cy = a.y + (ny - a.y) * e; paint(); if (k < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  }
  function fit(pts, ms, most = 60) { // zoom so all points show in the free part of the screen
    if (!pts.length) return; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [la, lo] of pts) { const [x, y] = xy(la, lo); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const fw = Math.max(40, W - inset.l - inset.r - 56), fh = Math.max(40, H - inset.t - inset.b - 56), nz = Math.min(most, fw / Math.max(.5, x1 - x0), fh / Math.max(.5, y1 - y0));
    go((x0 + x1) / 2, (y0 + y1) / 2, nz, ms);
  }
  const center = (la, lo, nz, ms) => { const [x, y] = xy(la, lo); go(x, y, nz || z, ms); };
  /* ---------- drawing ---------- */
  function draw() { if (!queued) queued = requestAnimationFrame(paint); }
  function line(pts, close) { ctx.beginPath(); let k = 0; for (const [la, lo] of pts) { const [x, y] = toScreen(la, lo); if (k++) ctx.lineTo(x, y); else ctx.moveTo(x, y); } if (close) ctx.closePath(); }
  function inView(la, lo, m = 40) { const [x, y] = toScreen(la, lo); return x > -m && y > -m && x < W + m && y < H + m ? [x, y] : null; }
  function paint() {
    queued = 0; if (!W) return; hits = []; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineJoin = ctx.lineCap = 'round';
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = C.near; for (const r of shapes.near) { line(r, 1); ctx.fill(); }
    ctx.fillStyle = C.land; ctx.strokeStyle = C.edge; ctx.lineWidth = 1.2; for (const r of shapes.land) { line(r, 1); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = C.lake; for (const r of shapes.lakes) { line(r, 1); ctx.fill(); }
    ctx.strokeStyle = C.river; for (const r of shapes.rivers) { ctx.lineWidth = Math.max(1, Math.min(3, z * .9)) * (r.rank < 8 ? 1.3 : 1); line(r.pts); ctx.stroke(); }
    const w = Math.max(1, Math.min(4.5, 1 + Math.log2(1 + z) * .7));
    for (const main of [false, true]) { ctx.strokeStyle = main ? C.main : C.road; ctx.lineWidth = main ? w + .5 : w; ctx.beginPath(); for (const r of net.roads) { if ((r.slow === 1) !== main) continue; let k = 0; for (const [la, lo] of r.pts) { const [x, y] = toScreen(la, lo); if (k++) ctx.lineTo(x, y); else ctx.moveTo(x, y); } } ctx.stroke(); }
    if (data.done && data.done.length > 1) { ctx.strokeStyle = C.done; ctx.lineWidth = w + 1; ctx.setLineDash([2, 6]); line(data.done); ctx.stroke(); ctx.setLineDash([]); }
    if (data.route && data.route.length > 1) { ctx.strokeStyle = C.glow; ctx.lineWidth = w + 9; line(data.route); ctx.stroke(); ctx.strokeStyle = C.route; ctx.lineWidth = w + 2; line(data.route); ctx.stroke(); }
    const labels = [];
    const name = p => (lang === 'ne' && p.ne ? p.ne : p.en).replace(/ \(.*/, '');
    // small stops: only close in, and those on the route a little earlier
    const on = data.stops || new Set();
    if (z >= 2.5) more.stops.forEach((s, i) => {
      const tier = s[4], ahead = on.has(i); if (!(ahead ? z >= 2.5 + tier * 2 : z >= 5 + tier * 4.5)) return; const p = inView(s[2], s[3]); if (!p) return;
      ctx.fillStyle = ahead ? C.route : C.small; ctx.strokeStyle = C.halo; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], ahead ? 3.2 : 2.4, 0, 7); ctx.stroke(); ctx.fill();
      hits.push({ x: p[0], y: p[1], r: 12, kind: 'stop', i }); labels.push({ x: p[0], y: p[1], t: lang === 'ne' && s[1] ? s[1] : s[0], pr: 3 + tier - (ahead ? 1.5 : 0), sz: 11.5, c: ahead ? C.text : C.small, w: 500 });
    });
    const dp = data.dest && toScreen(data.dest.lat, data.dest.lon);
    for (const p of net.places) {
      const isBig = big.has(p.i), ahead = data.towns && data.towns.has(p.i); if (!isBig && !ahead && z < 1.1) continue; const s = inView(p.lat, p.lon); if (!s) continue;
      if (dp && Math.hypot(dp[0] - s[0], dp[1] - s[1]) < 3) continue; // the destination pin already names it
      ctx.fillStyle = ahead ? C.route : C.text; ctx.strokeStyle = C.halo; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(s[0], s[1], isBig ? 4 : 3.2, 0, 7); ctx.stroke(); ctx.fill();
      hits.push({ x: s[0], y: s[1], r: 14, kind: 'town', i: p.i }); labels.push({ x: s[0], y: s[1], t: name(p), pr: isBig ? 1 : ahead ? 1.6 : 2.2, sz: isBig ? 13.5 : 12.5, c: C.text, w: 600 });
    }
    if (z < 1.6) labels.push({ x: toScreen(27.7088, 85.3206)[0], y: toScreen(27.7088, 85.3206)[1], t: lang === 'ne' ? 'काठमाडौं' : 'Kathmandu', pr: .5, sz: 14, c: C.text, w: 700, dot: 1 });
    // places to visit: famous ones from afar, the rest close in, those along the route earlier; a badge that would sit on another is left out
    const vis = data.visit || new Set(), cand = [], put = [];
    more.visit.forEach((v, i) => {
      const fame = v[8], near = vis.has(i), sel = data.sel && data.sel.kind === 'visit' && data.sel.i === i;
      if (!sel && !(z >= (near ? (fame >= 5 ? 2.5 : 4) : fame >= 15 ? 3.5 : fame >= 5 ? 7 : 12))) return; const p = inView(v[2], v[3]); if (p) cand.push({ v, i, p, sel, pr: sel ? -1 : (near ? 0 : 1) - fame / 100 });
    });
    cand.sort((a, b) => a.pr - b.pr);
    for (const { v, i, p, sel } of cand) {
      const r = sel ? 15 : 11.5, tint = TINT[v[4]] || '#ffd166'; if (put.some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < o[2] + r + 3)) continue; put.push([p[0], p[1], r]);
      ctx.fillStyle = sel ? tint : '#16214a'; ctx.strokeStyle = tint; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.translate(p[0] - r * .62, p[1] + r * .62); ctx.scale(r * 1.24 / 960, r * 1.24 / 960); ctx.fillStyle = sel ? '#16214a' : tint; ctx.fill(icon(ICON[v[4]] || 'kid_star')); ctx.restore();
      hits.push({ x: p[0], y: p[1], r: r + 6, kind: 'visit', i }); if (z >= 6 || sel) labels.push({ x: p[0], y: p[1] + r - 4, t: lang === 'ne' && v[1] ? v[1] : v[0], pr: sel ? 0 : 2.6, sz: 11.5, c: tint, w: 600 });
    }
    if (data.pin) { // a dropped pin that is not the destination yet
      const p = toScreen(data.pin.lat, data.pin.lon); drawPin(p[0], p[1], '#8fb3ff');
    }
    if (data.dest) { const p = toScreen(data.dest.lat, data.dest.lon); drawPin(p[0], p[1], C.pin); labels.push({ x: p[0], y: p[1] - 34, t: data.dest.label, pr: -1, sz: 14, c: '#fff', w: 700, above: 1 }); }
    // the person: a moon-yellow dot with a soft circle for how sure GPS is
    let mp = null;
    if (data.you) {
      const p = toScreen(data.you.lat, data.you.lon); mp = p;
      const acc = (data.you.acc || 0) / 1000 * z; if (acc > 9) { ctx.fillStyle = 'rgba(255,209,102,.12)'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.min(acc, 400), 0, 7); ctx.fill(); }
    }
    place(labels, mp, dp);
    if (me) { if (mp && mp[0] > -30 && mp[1] > -30 && mp[0] < W + 30 && mp[1] < H + 30) { me.style.transform = `translate(${mp[0]}px,${mp[1]}px)`; me.hidden = false; me.classList.toggle('stale', !!data.you.stale); } else me.hidden = true; }
    opt.onDraw && opt.onDraw();
  }
  function drawPin(x, y, color) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, 1, 6, 2.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-4, -9, -12, -14, -12, -23); ctx.arc(0, -23, 12, Math.PI, 0); ctx.bezierCurveTo(12, -14, 4, -9, 0, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -23, 4.5, 0, 7); ctx.fill(); ctx.restore();
  }
  function place(labels, mp, dp) { // biggest first; a label that would sit on another is left out
    labels.sort((a, b) => a.pr - b.pr); const box = mp ? [[mp[0] - 12, mp[1] - 12, mp[0] + 12, mp[1] + 12]] : []; if (dp) box.push([dp[0] - 13, dp[1] - 37, dp[0] + 13, dp[1] + 2]);
    for (const l of labels) {
      ctx.font = `${l.w} ${l.sz}px system-ui, Mukta, sans-serif`; const tw = ctx.measureText(l.t).width, h = l.sz + 2;
      const spots = l.above ? [[l.x - tw / 2, l.y - h]] : [[l.x + 8, l.y - h / 2], [l.x - 8 - tw, l.y - h / 2], [l.x - tw / 2, l.y + 6], [l.x - tw / 2, l.y - 6 - h]];
      for (const [x, y] of spots) {
        const b = [x - 2, y - 1, x + tw + 2, y + h + 1]; if (b[0] < 2 || b[2] > W - 2 || b[1] < inset.t * .4 || b[3] > H) continue;
        if (!l.above && box.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
        box.push(b); ctx.textBaseline = 'top'; ctx.lineWidth = 3.5; ctx.strokeStyle = C.halo; ctx.strokeText(l.t, x, y + 1); ctx.fillStyle = l.c; ctx.fillText(l.t, x, y + 1);
        if (l.dot) { ctx.fillStyle = C.text; ctx.beginPath(); ctx.arc(l.x, l.y, 4, 0, 7); ctx.fill(); }
        break;
      }
    }
  }
  /* ---------- touch ---------- */
  const pts = new Map(); let start = null, moved = false, press = 0, lastTap = 0;
  const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const user = () => { if (view.follow) { view.follow = false; opt.onFollow && opt.onFollow(false); } };
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, local(e)); moved = false; cancelAnimationFrame(anim);
    if (pts.size === 1) { const [x, y] = local(e); start = { x, y, cx, cy, z, t: performance.now() }; clearTimeout(press); press = setTimeout(() => { if (!moved && pts.size === 1) { moved = true; const [la, lo] = toWorld(x, y); opt.onLong && opt.onLong(la, lo); } }, 600); }
    else { clearTimeout(press); const [a, b] = [...pts.values()]; start = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], cx, cy, z }; moved = true; }
  });
  canvas.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !start) return; pts.set(e.pointerId, local(e)); const [fx, fy] = focus();
    if (pts.size === 1 && start.x !== undefined) { const [x, y] = local(e); if (!moved && Math.hypot(x - start.x, y - start.y) < 7) return; moved = true; clearTimeout(press); user(); cx = start.cx - (x - start.x) / z; cy = start.cy - (y - start.y) / z; draw(); }
    else if (pts.size === 2 && start.d) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; user();
      const nz = Math.max(MINZ, Math.min(MAXZ, start.z * d / start.d)), wx = start.cx + (start.m[0] - fx) / start.z, wy = start.cy + (start.m[1] - fy) / start.z;
      z = nz; cx = wx - (m[0] - fx) / z; cy = wy - (m[1] - fy) / z; draw();
    }
  });
  const end = e => {
    if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); clearTimeout(press);
    if (!moved && start && start.x !== undefined && e.type === 'pointerup') {
      const [x, y] = local(e), now = performance.now();
      if (now - lastTap < 300) { lastTap = 0; user(); zoomAt(x, y, 2); return; } lastTap = now;
      let best = null; for (const h of hits) { const d = Math.hypot(h.x - x, h.y - y); if (d < h.r && (!best || d < best.d)) best = { ...h, d }; }
      setTimeout(() => { if (lastTap === now) { const [la, lo] = toWorld(x, y); opt.onTap && opt.onTap(best, la, lo); } }, best ? 0 : 280);
    }
    if (pts.size === 1) { const [p] = [...pts.values()]; start = { x: p[0], y: p[1], cx, cy, z }; moved = true; } else if (!pts.size) start = null;
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  function zoomAt(x, y, k) { const [fx, fy] = focus(), wx = cx + (x - fx) / z, wy = cy + (y - fy) / z, nz = Math.max(MINZ, Math.min(MAXZ, z * k)); go(wx - (x - fx) / nz, wy - (y - fy) / nz, nz, 250); }
  canvas.addEventListener('wheel', e => { e.preventDefault(); user(); const [x, y] = local(e); const k = Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0025)); const [fx, fy] = focus(), wx = cx + (x - fx) / z, wy = cy + (y - fy) / z; z = Math.max(MINZ, Math.min(MAXZ, z * k)); cx = wx - (x - fx) / z; cy = wy - (y - fy) / z; draw(); }, { passive: false });
  new ResizeObserver(size).observe(wrap); size();
  return Object.assign(view, {
    set(d) { Object.assign(data, d); draw(); }, get data() { return data; }, lang(l) { lang = l; draw(); }, inset(i) { inset = i; draw(); },
    fit, center, draw, zoom: () => z, zoomBy: k => zoomAt(...focus(), k), here: () => toWorld(...focus()), screen: toScreen
  });
};
}
