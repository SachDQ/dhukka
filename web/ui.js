/* Dhukka screens. The same file runs inside the Android app, as a web page, and as the demo.
   Only the driver at the bottom changes: native (Android service), web (browser GPS) or demo (simulated bus). */
{
const { Net, Trip, dist } = window.Dhukka, net = new Net(ROADS), P = net.places, app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('dhukka.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('dhukka.' + k, JSON.stringify(v)); } catch {} } };
let driver, lang = mem.get('lang', /^ne/.test(navigator.language) ? 'ne' : 'en'), view = 'set', q = '', dest = null, lead = mem.get('lead', 20), big = true, all = false, ticks = {}, last = '', holding = 0, here = null, checks = [], mine = mem.get('mine', []);

/* ---------- words ---------- */
const W = {
 where: ['Where do you get off?', 'कहाँ ओर्लने?'], find: ['Type a town, or paste a map pin', 'ठाउँको नाम लेख्नुहोस्'], near: ['You are near {0}', 'तपाईं {0} नजिक हुनुहुन्छ'], locating: ['Finding where you are', 'तपाईं कहाँ हुनुहुन्छ, खोज्दै'],
 change: ['Change', 'फेर्नुहोस्'], way: ['Which way does the bus go?', 'बस कुन बाटो जान्छ?'], via: ['Via {0}', '{0} भएर'], before: ['Wake me this many minutes before', 'कति मिनेट अगाडि उठाउने?'],
 check: ['Check my phone', 'फोन जाँच गर्नुहोस्'], start: ['Start, then sleep', 'सुरु गरेर सुत्नुहोस्'], back: ['Back', 'पछाडि'], ready: ['Is this phone ready?', 'फोन तयार छ?'], test: ['Lock the phone and ring in 10 seconds', 'फोन लक गर्नुहोस्, १० सेकेन्डमा बज्छ'], testweb: ['Ring in 10 seconds', '१० सेकेन्डमा बजाएर जाँच्नुहोस्'], fix: ['Fix', 'मिलाउनुहोस्'], ok: ['Ready', 'ठीक छ'],
 easy: ['Sleep easy', 'ढुक्कले सुत्नुहोस्'], plan: ['You will be woken about {0} min before {1}, around {2}.', '{1} आउनुभन्दा करिब {0} मिनेट अगाडि, {2} तिर उठाउँछु।'], booked: ['Even if the phone stops the app, the alarm is already booked for {0}.', 'फोनले एप बन्द गरे पनि अलार्म {0} मा बज्छ।'],
 km: ['km', 'किमी'], togo: ['to go, about {0}', 'बाँकी, करिब {0}'], passed: ['{0} towns behind you', '{0} ठाउँ पार भयो'], you: ['You are here', 'तपाईं यहाँ'], more: ['Show {0} more towns', 'अरू {0} ठाउँ हेर्नुहोस्'], off: ['I am off the bus', 'म ओर्लिएँ'], cancel: ['Stop the trip', 'यात्रा रोक्नुहोस्'],
 nogps: ['No GPS for {0} min. Put the phone near the window.', '{0} मिनेटदेखि GPS छैन। फोन झ्यालतिर राख्नुहोस्।'], offroad: ['The bus is on a road I do not know. Using straight-line distance.', 'बस नचिनेको बाटोमा छ। सिधा दूरी हेर्दैछु।'], screen: ['Keep this page open and the screen on. A locked phone stops a web page.', 'यो पेज खुला र स्क्रिन अन राख्नुहोस्। लक गरे बन्द हुन्छ।'], dark: ['Dim the screen', 'स्क्रिन मधुरो'],
 up: ['Wake up', 'उठ्नुहोस्'], r_near: ['{0} in about {1} min. {2} km to go.', '{0} करिब {1} मिनेटमा। {2} किमी बाँकी।'], r_door: ['This is your stop. {2} km to {0}. Take your bags to the door.', 'ओर्लने बेला भयो। {0} {2} किमी। झोला लिएर ढोकातिर जानुहोस्।'], r_lost: ['No GPS for a while, so {0} could be close. Look outside or ask.', 'केही बेरदेखि GPS छैन। {0} नजिक हुन सक्छ। बाहिर हेर्नुहोस् वा सोध्नुहोस्।'], r_stopped: ['Your phone closed the app {2} km before {0}. You could be close now.', '{0} भन्दा {2} किमी अगाडि फोनले एप बन्द गर्‍यो। नजिक पुगिसकेको हुन सक्छ।'],
 r_battery: ['Phone at {3}%. It may die before {0}. Plug in, or ask someone to wake you.', 'ब्याट्री {3}% मात्र छ। चार्ज गर्नुहोस् वा कसैलाई उठाइदिन भन्नुहोस्।'], r_dying: ['Phone at {3}% and about to die. {2} km to {0}. Ask the conductor to wake you.', 'ब्याट्री सकिन लाग्यो ({3}%)। {0} {2} किमी। सहचालकलाई उठाइदिन भन्नुहोस्।'], r_passed: ['You may have gone past {0}. Tell the driver now.', '{0} कटिसकेको हुन सक्छ। चालकलाई अहिल्यै भन्नुहोस्।'], r_wrong: ['The bus has been moving away from {0} for a while. Ask the conductor.', 'बस {0} भन्दा टाढा जाँदैछ। सहचालकलाई सोध्नुहोस्।'], r_test: ['This is how it will sound. Hold the button to stop.', 'अलार्म यसरी बज्छ। बन्द गर्न थिचिराख्नुहोस्।'],
 hold: ['Hold to stop', 'थिचिराख्नुहोस्'], get: ['Before you get off', 'ओर्लनु अगाडि'], t1: ['Phone', 'फोन'], t2: ['Bag', 'झोला'], t3: ['Charger', 'चार्जर'], t4: ['Shoes', 'जुत्ता'], tell: ['Tell someone', 'घरमा खबर'], msg: ['I am about {0} min from {1} ({2} km).', 'म {1} पुग्न करिब {0} मिनेट बाँकी छ ({2} किमी)।'], save: ['I am at my stop now. Save it.', 'म अहिले मेरो ठाउँमा छु, सेभ गर'], mine: ['My stop near {0}', 'मेरो ठाउँ, {0} नजिक'], pin: ['Map pin near {0}', 'नक्साको पिन, {0} नजिक'],
 c_loc: ['Location allowed', 'लोकेसन अनुमति'], c_gps: ['GPS found you', 'GPS ले भेट्यो'], c_note: ['Alarm can show on a locked screen', 'लक स्क्रिनमा अलार्म देखिन्छ'], c_vol: ['Alarm volume is up', 'अलार्मको आवाज ठूलो छ'], c_bat: ['Phone may not put this app to sleep', 'फोनले एपलाई सुताउँदैन'], c_saver: ['Battery saver is off', 'ब्याट्री सेभर बन्द छ'], c_pct: ['Enough battery', 'ब्याट्री पुग्छ'], c_brand: ['Extra setting on this phone brand', 'यो फोनको थप सेटिङ'],c_lock: ['Extra lock-screen permission', 'लक स्क्रिनको थप अनुमति'], c_crash: ['The app crashed last time. Send us the details.', 'पछिल्लो पटक एप बन्द भयो। विवरण पठाउनुहोस्।'], c_wake: ['Screen will stay on', 'स्क्रिन अन रहन्छ'], c_sound: ['Sound is allowed', 'आवाज बज्छ'],
 dead: ['The phone closed the app. Only the alarm booked for {0} is left.', 'फोनले एप बन्द गर्‍यो। अब {0} मा बुक गरेको अलार्म मात्र बाँकी छ।'], roads: ['Roads © OpenStreetMap contributors', 'बाटोको डाटा © OpenStreetMap contributors'], noplace: ['Not in the list. In Google Maps, hold your finger on the spot, copy the numbers and paste them here.', 'सूचीमा छैन। Google Maps मा ठाउँ थिचेर आएको नम्बर यहाँ टाँस्नुहोस्।']
};
const dig = s => lang === 'ne' ? String(s).replace(/\d/g, d => '०१२३४५६७८९'[d]) : String(s);
const t = (k, ...a) => W[k][lang === 'ne' ? 1 : 0].replace(/\{(\d)\}/g, (_, i) => dig(a[i]));
const nm = (p, short) => { const s = lang === 'ne' ? p.ne : p.en; return short ? s.replace(/ \(.*/, '') : s; };
const dur = m => { m = Math.max(1, Math.round(m)); const h = m / 60 | 0, r = m % 60; return dig(lang === 'ne' ? (h ? h + ' घण्टा ' : '') + (r || !h ? r + ' मिनेट' : '') : (h ? h + ' h ' : '') + (r || !h ? r + ' min' : '')).trim(); };
const clock = ms => { const d = driver.clock(ms), h = d[0], m = String(d[1]).padStart(2, '0'), x = h % 12 || 12; return lang === 'ne' ? (h < 4 || h >= 20 ? 'राति ' : h < 12 ? 'बिहान ' : h < 16 ? 'दिउँसो ' : 'साँझ ') + dig(x + ':' + m) : x + ':' + m + (h < 12 ? ' am' : ' pm'); };
const closest = (la, lo) => P.reduce((b, p) => { const d = dist(la, lo, p.lat, p.lon); return !b || d < b.d ? { p, d } : b; }, null).p;
const destArg = d => d.i !== undefined ? d.i : { lat: d.lat, lon: d.lon };

/* ---------- pictures ---------- */
const MOON = '<path d="M19 3a11 11 0 1 0 8 17A9 9 0 0 1 19 3z"/>', SUN = '<circle cx="14" cy="14" r="6"/><path d="M14 1l2 5h-4zM14 27l-2-5h4zM1 14l5-2v4zM27 14l-5 2v-4zM4.800 4.800l5 2-3 3zM23.200 23.200l-5-2 3-3zM4.800 23.200l2-5 3 3zM23.200 4.800l-2 5-3-3z"/>', BUS = '<path d="M3 8a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v12h-2a3 3 0 0 1-6 0H11a3 3 0 0 1-6 0H3zm3 0v5h5V8zm7 0v5h5V8zm7 0v5h6V8z" fill-rule="evenodd"/>';
const SCENE = '<svg class="scene" viewBox="0 0 390 150" aria-hidden="true"><path fill="#f7cdd5" d="M322 20a22 22 0 1 0 17 34 18 18 0 0 1-17-34z"/><path fill="#321221" d="M0 92l42-40 30 24 46-52 40 44 36-26 52 46 44-34 40 30 60-40v106H0z"/><path fill="#4a1a2e" d="M0 112c50-30 90-24 140-6s110 10 150-10 70-16 100-8v62H0z"/><path fill="#14050b" d="M0 128c80-14 150-6 230-2s120-4 160-8v32H0z"/><g fill="#e11d48"><rect x="64" y="88" width="104" height="36" rx="8"/></g><g fill="#f7cdd5"><rect x="72" y="95" width="16" height="13" rx="2"/><rect x="92" y="95" width="16" height="13" rx="2"/><rect x="112" y="95" width="16" height="13" rx="2"/><rect x="132" y="95" width="16" height="13" rx="2"/><path d="M154 95h8a6 6 0 0 1 6 6v7h-14z"/></g><path fill="#f7cdd5" opacity=".16" d="M168 108l96 6v18l-96-12z"/><g fill="#1d0810" stroke="#f7cdd5" stroke-width="3"><circle cx="86" cy="125" r="7"/><circle cx="146" cy="125" r="7"/></g><path fill="#f7cdd5" d="M286 132v-20a11 11 0 0 1 22 0v20z"/><path fill="#2a0a14" d="M291 114h12v3h-12zM291 120h12v3h-12z"/></svg>';
const strip = f => `<div class="strip" style="--f:${Math.max(0, Math.min(1, f)).toFixed(3)}"><i></i><i></i><svg class="m" viewBox="0 0 28 28" aria-hidden="true">${MOON}</svg><svg class="s" viewBox="0 0 28 28" aria-hidden="true">${SUN}</svg><svg class="b" viewBox="0 0 32 28" aria-hidden="true">${BUS}</svg></div>`;
const top = () => `<div class="top"><b>${lang === 'ne' ? 'ढुक्क' : 'Dhukka'}</b><button data-a="lang" lang="${lang === 'ne' ? 'en' : 'ne'}">${lang === 'ne' ? 'English' : 'नेपाली'}</button></div>`;

/* ---------- screens ---------- */
function ways() { // up to two ways the bus could go, named after the first town that differs
  if (!here || !dest) return null; const a = net.snap(here.lat, here.lon), out = [];
  for (const b of [true, false]) { const pl = net.plan(destArg(dest), b), l = net.left(pl, a.r, a.s); out.push({ big: b, km: l.km, hr: l.hr, towns: l.to < 0 ? [] : net.ahead(pl, l.to) }); }
  const [x, y] = out, same = x.towns.join() === y.towns.join(); if (same) return [x];
  const key = ['mugling', 'sindhuli', 'palung', 'pokhara', 'tansen', 'ghurmi'].map(k => net.byId[k].i), name = (m, o) => { const only = m.towns.filter(i => !o.towns.includes(i)); return P[key.find(i => only.includes(i)) ?? only[0] ?? m.towns[0]]; };
  x.via = name(x, y); y.via = name(y, x); return out;
}
function hits() {
  const pin = q.match(/(-?\d{1,2}\.\d{2,})[,\s]+(-?\d{1,3}\.\d{2,})/);
  if (pin) { const la = +pin[1], lo = +pin[2]; if (la > 26 && la < 31 && lo > 79.9 && lo < 88.4) { const p = closest(la, lo); return [{ lat: la, lon: lo, en: W.pin[0].replace('{0}', p.en), ne: W.pin[1].replace('{0}', p.ne) }]; } }
  const s = q.trim().toLowerCase(), d = p => here ? dist(here.lat, here.lon, p.lat, p.lon) : 0;
  const list = [...mine, ...P]; if (!s) return [...mine, ...['butwal', 'narayangadh', 'pokhara', 'itahari', 'kohalpur'].map(k => net.byId[k])].slice(0, 6);
  return list.map(p => { const n = (p.en + '|' + p.ne + '|' + (p.alias || '')).toLowerCase(), at = n.indexOf(s); return { p, r: at < 0 ? 99 : at === 0 || n.indexOf('|' + s) >= 0 ? 0 : 1 }; }).filter(x => x.r < 99).sort((a, b) => a.r - b.r || d(a.p) - d(b.p)).slice(0, 7).map(x => x.p);
}
function setView() {
  const w = ways(), one = w && (w.find(x => x.big === big) || w[0]);
  return top() + SCENE + (dest ? `<div class="pick"><h2>${esc(nm(dest, true))}</h2><p>${one ? `${dig(Math.round(one.km))} ${t('km')}, ${dur(one.hr / 1.0 * 60)}` : esc(lang === 'ne' ? dest.en : dest.ne)}</p></div>
  ${w && w.length > 1 ? `<div><p style="margin:0 0 6px">${t('way')}</p><div class="seg">${w.map(x => `<button data-a="big" data-v="${x.big ? 1 : 0}" aria-pressed="${x.big === big}">${esc(t('via', nm(x.via, true)))}<br><small>${dig(Math.round(x.km))} ${t('km')}</small></button>`).join('')}</div></div>` : ''}
  <div><p style="margin:0 0 6px">${t('before')}</p><div class="seg">${[10, 20, 30, 45].map(n => `<button data-a="lead" data-v="${n}" aria-pressed="${n === lead}">${dig(n)}</button>`).join('')}</div></div>
  <div class="foot"><button class="go" data-a="check">${t('check')}</button><button class="ghost" data-a="clear">${t('change')}</button></div>`
  : `<h1 style="font-size:34px">${t('where')}</h1><input class="find" id="find" autocomplete="off" spellcheck="false" placeholder="${t('find')}" aria-label="${t('where')}" value="${esc(q)}"><ul class="hits" id="hits"></ul>
  <div class="foot"><p class="dim" style="margin:0">${here ? esc(t('near', nm(closest(here.lat, here.lon), true))) : t('locating')}</p>${here ? `<button class="ghost" data-a="save" style="text-align:start;padding:0">${t('save')}</button>` : ''}<p class="dim" style="margin:0;font-size:14px">${t('roads')}</p></div>`);
}
let kmCache = {};
function roadKm(p) { const k = here.lat.toFixed(2) + here.lon.toFixed(2) + (p.i ?? p.lat + ',' + p.lon); if (!(k in kmCache)) { const a = net.snap(here.lat, here.lon); kmCache[k] = Math.round(net.left(net.plan(destArg(p), true), a.r, a.s).km); } return kmCache[k]; }
function drawHits() { const u = document.getElementById('hits'); if (!u) return; const h = hits(); u.innerHTML = h.map((p, n) => `<li><button data-a="pick" data-v="${n}"><span>${esc(nm(p))} <small>${esc(lang === 'ne' ? p.en.replace(/ \(.*/, '') : p.ne.replace(/ \(.*/, ''))}</small></span>${here ? `<small>${dig(roadKm(p))} ${t('km')}</small>` : ''}</button></li>`).join('') || `<li class="note">${t('noplace')}</li>`; u._h = h; }
function checkView() {
  return top() + `<h1 style="font-size:32px">${t('ready')}</h1><div>${checks.map(c => `<div class="row"><p>${t('c_' + c.id)}${c.note ? `<small>${esc(lang === 'ne' && c.noteNe ? c.noteNe : c.note)}</small>` : ''}</p>${c.ok ? `<span class="ok">${c.val ? esc(dig(c.val)) : t('ok')}</span>` : `<button data-a="fix" data-v="${c.id}">${t('fix')}</button>`}</div>`).join('')}</div>
  <button data-a="test">${t(driver.kind === 'web' ? 'testweb' : 'test')}</button>${driver.kind === 'web' ? `<p class="note">${t('screen')}</p>` : ''}
  <div class="foot"><button class="go" data-a="start" ${checks.some(c => c.must && !c.ok) ? 'disabled' : ''}>${t('start')}</button><button class="ghost" data-a="home">${t('back')}</button></div>`;
}
function roadList(s, d) {
  const pl = net.plan(destArg(d), s.big), ahead = s.to >= 0 ? net.ahead(pl, s.to) : [], li = [], n = ahead.length, pin = d.i === undefined;
  if (s.passed.length) li.push(`<li class="p"><span>${t('passed', s.passed.length)}</span><span>${esc(nm(P[s.passed[s.passed.length - 1]], true))}</span></li>`);
  li.push(`<li class="h"><span>${t('you')}</span></li>`);
  const row = (i, last) => `<li class="${last ? 'd' : ''}"><span>${esc(nm(P[i], true))} <small class="dim">${esc(lang === 'ne' ? P[i].en.replace(/ \(.*/, '') : P[i].ne.replace(/ \(.*/, ''))}</small></span><span class="dim">${dig(Math.max(0, Math.round(s.km - pl.km[i])))} ${t('km')}</span></li>`;
  const cut = !all && n > 7, show = cut ? [0, 1, 2, n - 2, n - 1] : ahead.map((_, k) => k);
  show.forEach((k, j) => { if (cut && j === 3) li.push(`<li class="m"><button data-a="all">${t('more', n - 5)}</button></li>`); li.push(row(ahead[k], !pin && k === n - 1)); });
  if (pin) li.push(`<li class="d"><span>${esc(nm(d))}</span><span class="dim">${dig(Math.round(s.km))} ${t('km')}</span></li>`);
  return `<ul class="road">${li.join('')}</ul>`;
}
function rideView(s) {
  const d = s.dest, stale = s.fixAge > 240;
  return top() + `<h1 style="font-size:32px;text-align:center">${t('easy')}</h1><div class="stone"><h2>${esc(nm(d, true))}</h2><span class="big">${dig(Math.round(s.km))} <small>${t('km')}</small></span><span>${t('togo', dur(s.eta))}</span></div>${strip(1 - s.km / s.total)}
  <p class="note">${t('plan', s.lead, esc(nm(d, true)), clock(s.alarm))} ${driver.kind === 'web' ? '' : t('booked', clock(s.book))}</p>${stale ? `<p class="note bad">${t('nogps', Math.round(s.fixAge / 60))}</p>` : s.offRoad ? `<p class="note">${t('offroad')}</p>` : ''}${driver.kind === 'web' ? `<p class="note">${t('screen')}</p>` : ''}
  ${roadList(s, d)}<div class="foot">${driver.kind === 'web' ? `<button data-a="dark">${t('dark')}</button>` : ''}<button class="ghost" data-a="stop">${t('cancel')}</button></div>`;
}
function ringView(s) {
  return `<div class="ringing"><h1 class="shake">${t('up')}</h1><p>${esc(t('r_' + s.reason, nm(s.dest, true), Math.max(1, Math.round(s.eta)), s.km < 10 ? s.km.toFixed(1) : Math.round(s.km), s.battery))}</p></div><button class="hold" data-a="hold"><span>${t('hold')}</span></button>`;
}
function awakeView(s) {
  return top() + `<div class="stone"><h2>${esc(nm(s.dest, true))}</h2><span class="big">${dig(s.km < 10 ? s.km.toFixed(1) : Math.round(s.km))} <small>${t('km')}</small></span><span>${t('togo', dur(s.eta))}</span></div>${strip(1 - s.km / s.total)}
  <div><p style="margin:0 0 8px">${t('get')}</p><div class="ticks">${['t1', 't2', 't3', 't4'].map(k => `<button data-a="tick" data-v="${k}" aria-pressed="${!!ticks[k]}">${t(k)}</button>`).join('')}</div></div>${roadList(s, s.dest)}
  <div class="foot"><button data-a="tell">${t('tell')}</button><button class="go" data-a="stop">${t('off')}</button></div>`;
}
function draw() {
  if (!driver) return;
  const s = driver.state(), p = s && s.phase; if (holding) return;
  const html = p === 'dead' ? `<div class="off"><p>${t('dead', clock(s.book))}</p></div>` : p === 'ring' ? ringView(s) : p === 'awake' ? awakeView(s) : p === 'ride' ? rideView(s) : view === 'check' ? checkView() : setView();
  document.body.className = p === 'ring' ? 'ring' : '';
  const focus = document.activeElement && document.activeElement.id; if (html !== last) { last = html; app.innerHTML = html; drawHits(); if (focus === 'find') { const f = document.getElementById('find'); if (f) { f.focus(); f.setSelectionRange(q.length, q.length); } } }
}

/* ---------- touch ---------- */
app.addEventListener('input', e => { if (e.target.id === 'find') { q = e.target.value; drawHits(); } });
app.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
  if (a === 'lang') { lang = lang === 'ne' ? 'en' : 'ne'; mem.set('lang', lang); document.documentElement.lang = lang; driver.lang && driver.lang(lang); }
  if (a === 'pick') { dest = document.getElementById('hits')._h[v]; big = true; q = ''; scrollTo(0, 0); }
  if (a === 'clear') dest = null; if (a === 'lead') { lead = +v; mem.set('lead', lead); } if (a === 'big') big = v === '1'; if (a === 'all') all = true; if (a === 'tick') ticks[v] = !ticks[v];
  if (a === 'save' && here) { const p = closest(here.lat, here.lon); mine = [{ lat: here.lat, lon: here.lon, en: W.mine[0].replace('{0}', p.en), ne: W.mine[1].replace('{0}', p.ne) }, ...mine].slice(0, 3); mem.set('mine', mine); dest = mine[0]; }
  if (a === 'check') { view = 'check'; checks = await driver.checks(); scrollTo(0, 0); } if (a === 'home') view = 'set'; if (a === 'fix') { await driver.fix(v); checks = await driver.checks(); } if (a === 'test') driver.test();
  if (a === 'start') { all = false; ticks = {}; await driver.start({ dest, lead, big, lang }); view = 'set'; scrollTo(0, 0); } if (a === 'stop') { driver.stop(); view = 'set'; dest = null; } if (a === 'dark') driver.dark && driver.dark();
  if (a === 'tell') { const s = driver.state(); driver.share(t('msg', Math.max(1, Math.round(s.eta)), nm(s.dest, true), Math.round(s.km)) + ' https://maps.google.com/?q=' + s.lat.toFixed(5) + ',' + s.lon.toFixed(5)); }
  draw();
});
const release = () => { const h = document.querySelector('.hold'); if (h) h.classList.remove('on'); clearTimeout(holding); holding = 0; };
app.addEventListener('pointerdown', e => { const h = e.target.closest('.hold'); if (!h) return; e.preventDefault(); h.classList.add('on'); holding = setTimeout(() => { holding = 0; driver.ack(); ticks = {}; draw(); scrollTo(0, 0); }, 1500); });
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) addEventListener(n, release);
app.addEventListener('keydown', e => { if (e.target.closest('.hold') && (e.key === 'Enter' || e.key === ' ')) { driver.ack(); draw(); } });
app.addEventListener('contextmenu', e => { if (e.target.closest('.hold')) e.preventDefault(); });

window.DhukkaUI = { draw, net, P, mem, t, nm, setHere(h) { here = h; draw(); }, refreshChecks: async () => { if (view === 'check') { checks = await driver.checks(); draw(); } } };
driver = window.DhukkaDriver(window.DhukkaUI);
document.documentElement.lang = lang; driver.lang && driver.lang(lang); draw(); setInterval(draw, 1000);
}
