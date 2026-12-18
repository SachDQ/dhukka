/* Dhukka screens: a map, a sheet of details under it, and the alarm. The same file runs inside the Android app, as a web page
   and as the demo; only the driver changes (driver.js). Every screen has a way back: the arrow, the phone's back button,
   or the browser's. Details sit in sections that open and close, so nothing is crowded. */
{
const { Net, dist } = window.Dhukka, net = new Net(ROADS), P = net.places, M = MORE, $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('dhukka.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('dhukka.' + k, JSON.stringify(v)); } catch {} } };
const ic = (n, c = '') => `<svg class="i ${c}" viewBox="0 -960 960 960" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
const LOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#e8364f" d="M24 46s-15-14.300-15-26a15 15 0 0 1 30 0c0 11.700-15 26-15 26z"/><circle cx="24" cy="20" r="9.500" fill="#0b1330"/><path fill="#ffd166" d="M26.600 13.400a7 7 0 1 0 4.400 9.700 5.600 5.600 0 0 1-4.400-9.700z"/></svg>';

/* ---------- words ---------- */
const W = {
 where: ['Where do you get off?', 'कहाँ ओर्लनुहुन्छ?'], find: ['Town, village or bus stop', 'शहर, गाउँ वा बस बिसौनी'], menu: ['More', 'थप'], back: ['Back', 'पछाडि'],
 recent: ['Recent', 'हालैका'], saved: ['Saved', 'सेभ गरिएका'], popular: ['Popular stops', 'धेरै जाने ठाउँ'], otherways: ['Other ways to set your stop', 'ठाउँ छान्ने अरू तरिका'],
 holdmap: ['Hold your finger on the map to drop a pin', 'नक्सामा औँलाले थिचिराखेर पिन राख्नुहोस्'], pastepin: ['Paste a pin from Google Maps', 'Google Maps को पिन टाँस्नुहोस्'],
 pastehow: ['In Google Maps, hold the spot, copy the numbers, paste them in search.', 'Google Maps मा ठाउँ थिचेर आएको नम्बर खोजमा टाँस्नुहोस्।'], savehere: ['Save where I am now', 'म अहिले भएको ठाउँ सेभ गर्नुहोस्'],
 credit: ['Map data: OpenStreetMap contributors, Natural Earth, Wikidata. No internet needed after install.', 'नक्सा: OpenStreetMap contributors, Natural Earth, Wikidata। इन्स्टल गरेपछि इन्टरनेट चाहिँदैन।'],
 nohits: ['Nothing found. Try another spelling, or hold your finger on the map to drop a pin.', 'केही भेटिएन। अर्को हिज्जे लेख्नुहोस्, वा नक्सामा थिचेर पिन राख्नुहोस्।'],
 near_t: ['near {0}', '{0} नजिक'], byroad: ['by road', 'सडकबाट'], km: ['km', 'किमी'], kmroad: ['{0} km', '{0} किमी'],
 k_town: ['Town', 'शहर'], k_stop: ['Bus stop', 'बस बिसौनी'], k_vill: ['Village', 'गाउँ'], k_small: ['Small place', 'सानो ठाउँ'], k_pin: ['Map pin', 'नक्साको पिन'],
 k1: ['Temple', 'मन्दिर'], k2: ['Monastery or stupa', 'गुम्बा वा स्तूप'], k4: ['Lake', 'ताल'], k5: ['Waterfall', 'झरना'], k6: ['Park or reserve', 'निकुञ्ज वा आरक्ष'], k7: ['Museum', 'संग्रहालय'], k8: ['Palace, fort or old square', 'दरबार, गढी वा चोक'], k9: ['Old site', 'पुरातात्विक स्थल'], k10: ['Cave', 'गुफा'], k11: ['Hot spring', 'तातोपानी'], k12: ['Viewpoint', 'दृश्य स्थल'], k13: ['Place to see', 'हेर्ने ठाउँ'], k14: ['Park', 'पार्क'],
 off: ['{0} km off the road', 'सडकबाट {0} किमी'], onroad: ['by the road', 'सडकमै'], getoff: ['Get off near here', 'यहीँ नजिक ओर्लने'], setstop: ['Make this my stop', 'यसलाई मेरो ठाउँ बनाउनुहोस्'], change: ['Change my stop to this', 'मेरो ठाउँ यही बनाउनुहोस्'],
 change_q: ['Change your stop to {0}?', 'तपाईंको ठाउँ {0} बनाउने?'], change_b: ['The alarm moves to the new stop.', 'अलार्म नयाँ ठाउँमा सर्छ।'], in_t: ['in about {0}', 'करिब {0} मा'],
 route: ['Route', 'बाटो'], via: ['Via {0}', '{0} भएर'], wake: ['Wake me', 'उठाउने'], wake_s: ['Before the stop, while you can still get ready', 'ठाउँ आउनुअघि, तयार हुने समय रहँदा'], before_v: ['{0} min before', '{0} मिनेट अगाडि'],
 remind_t: ['Reminders', 'फेरि सम्झाउने'], remind_v: ['Again at 7, 5 and 2 min', 'फेरि ७, ५ र २ मिनेटमा'], remind_off: ['Only once more, at 2 min', '२ मिनेटमा एक पटक मात्र'],
 phone: ['Phone check', 'फोन जाँच'], phone_ok: ['Ready', 'तयार'], phone_fix: ['{0} to fix', '{0} मिलाउनुपर्छ'], ready: ['Is this phone ready?', 'फोन तयार छ?'], fix: ['Fix', 'मिलाउनुहोस्'], ok: ['Ready', 'ठीक छ'],
 test: ['Lock the phone and ring in 10 seconds', 'फोन लक गर्नुहोस्, १० सेकेन्डमा बज्छ'], testweb: ['Ring in 10 seconds', '१० सेकेन्डमा बजाएर जाँच्नुहोस्'],
 startTrip: ['Start, then sleep', 'सुरु गरेर सुत्नुहोस्'], must: ['Allow location first. Open Phone check above.', 'पहिले लोकेसन दिनुहोस्। माथिको फोन जाँच खोल्नुहोस्।'], noloc: ['Finding where you are...', 'तपाईं कहाँ हुनुहुन्छ, खोज्दै...'],
 arrive: ['arrive around {0}', 'करिब {0} मा पुगिन्छ'], arrive2: ['Arrive around {0}', 'करिब {0} मा पुगिन्छ'], to_x: ['To {0}', '{0} तर्फ'], left: ['{0} km to {1}', '{1} सम्म {0} किमी'],
 alarm_h: ['Alarm', 'अलार्म'], alarm_s: ['Wakes you around {0}', 'करिब {0} मा उठाउँछ'], booked: ['Even if the phone closes the app, an alarm is booked for {0}.', 'फोनले एप बन्द गरे पनि {0} को अलार्म बुक छ।'],
 next: ['Stops on the way', 'बाटोका बिसौनी'], showall: ['Show all {0}', 'सबै {0} हेर्नुहोस्'], showless: ['Show fewer', 'थोरै देखाउनुहोस्'], you: ['You are here', 'तपाईं यहाँ'], passed: ['{0} places behind you', '{0} ठाउँ पार भयो'],
 along: ['Places near the road', 'बाटो नजिकका ठाउँ'], none_along: ['Nothing well known near the road ahead.', 'अगाडि बाटो नजिक चिनिएको ठाउँ छैन।'],
 safety: ['Safety', 'सुरक्षा'], unsafe: ['Driver going too fast, or something wrong? Call for help.', 'चालकले धेरै गति लिएको वा केही गडबड? मद्दत माग्नुहोस्।'], police: ['Police', 'प्रहरी'], traffic: ['Traffic police', 'ट्राफिक प्रहरी'], amb: ['Ambulance', 'एम्बुलेन्स'],
 share: ['Send my location home', 'घरमा मेरो लोकेसन पठाउनुहोस्'], card: ['Show a card to the conductor', 'सहचालकलाई कार्ड देखाउनुहोस्'], card_h: ['Please wake me at {0}', 'कृपया मलाई {0}मा उठाइदिनुहोला'], card_s: ['Around {0}. Thank you!', 'करिब {0} तिर। धन्यवाद!'],
 msg: ['I am about {0} min from {1} ({2} km).', 'म {1} पुग्न करिब {0} मिनेट बाँकी छ ({2} किमी)।'],
 end: ['End trip', 'यात्रा सकाउनुहोस्'], end_q: ['End this trip?', 'यो यात्रा सकाउने?'], end_b: ['The alarm will be cancelled.', 'अलार्म रद्द हुन्छ।'], keep: ['Keep going', 'जारी राख्नुहोस्'], cancel: ['Cancel', 'रद्द'], close: ['Close', 'बन्द'],
 about: ['About and data', 'एप र डाटाबारे'], about_b: ['Dhukka wakes you before your stop on a night bus. It books an alarm with the phone first, then moves it later as the bus goes, so it still rings if the app is closed. Maps and places work with no internet.', 'ढुक्कले राति बसमा तपाईंको ठाउँ आउनुअघि उठाउँछ। पहिले फोनमा अलार्म बुक गर्छ, बस अघि बढ्दा पछि सार्छ, त्यसैले एप बन्द भए पनि बज्छ। नक्सा र ठाउँ इन्टरनेटबिना चल्छन्।'],
 sources: ['Roads and stops: OpenStreetMap contributors (ODbL). Outline and rivers: Natural Earth. Places to visit: Wikidata. Icons: Material Symbols (Apache 2.0).', 'बाटो र बिसौनी: OpenStreetMap contributors (ODbL)। सीमा र नदी: Natural Earth। घुम्ने ठाउँ: Wikidata। आइकन: Material Symbols (Apache 2.0)।'],
 getready: ['Get ready', 'तयार हुनुहोस्'], soon_s: ['More reminders at 7, 5 and 2 min.', 'फेरि ७, ५ र २ मिनेटमा सम्झाउँछ।'], soon_s2: ['One more alarm at 2 min.', '२ मिनेटमा एक पटक फेरि बज्छ।'],
 soon7: ['{0} in about 7 min. Get ready.', '{0} करिब ७ मिनेटमा। तयार हुनुहोस्।'], soon5: ['{0} in about 5 min. Pack your things.', '{0} करिब ५ मिनेटमा। सामान मिलाउनुहोस्।'],
 t1: ['Phone', 'फोन'], t2: ['Bag', 'झोला'], t3: ['Charger', 'चार्जर'], t4: ['Shoes', 'जुत्ता'], offbus: ['I am off the bus', 'म ओर्लिएँ'], tell: ['Message home', 'घरमा खबर'],
 me: ['Show me', 'मलाई देखाउनुहोस्'], whole: ['Whole route', 'पूरा बाटो'], lang: ['नेपाली', 'English'], saved_t: ['Saved as a stop', 'ठाउँ सेभ भयो'],
 nogps: ['No GPS for {0} min. Put the phone near the window.', '{0} मिनेटदेखि GPS छैन। फोन झ्यालतिर राख्नुहोस्।'], offroad: ['The bus is on a road this map does not know. Using straight distance.', 'बस नक्सामा नभएको बाटोमा छ। सिधा दूरी हेर्दैछु।'],
 screen: ['Keep this page open and the screen on. A locked phone stops a web page. The Android app does not need this.', 'यो पेज खुला र स्क्रिन अन राख्नुहोस्। लक गरे पेज रोकिन्छ। एन्ड्रोइड एपलाई यो चाहिँदैन।'],
 up: ['Wake up', 'उठ्नुहोस्'], up2: ['Your stop is next', 'अब तपाईंको ठाउँ'], hold: ['Hold to stop', 'थिचिराख्नुहोस्'], min: ['min', 'मिनेट'],
 r_near: ['{0} in about {1} min. {2} km to go.', '{0} करिब {1} मिनेटमा। {2} किमी बाँकी।'], r_soon2: ['{2} km to {0}. Take your bags and go to the door.', '{0} {2} किमी। झोला लिएर ढोकातिर जानुहोस्।'],
 r_lost: ['No GPS for a while, so {0} could be close. Look outside or ask.', 'केही बेरदेखि GPS छैन। {0} नजिक हुन सक्छ। बाहिर हेर्नुहोस् वा सोध्नुहोस्।'], r_stopped: ['Your phone closed the app {2} km before {0}. You could be close now.', '{0} भन्दा {2} किमी अगाडि फोनले एप बन्द गर्‍यो। नजिक पुगिसकेको हुन सक्छ।'],
 r_battery: ['Phone at {3}%. It may die before {0}. Plug in, or ask someone to wake you.', 'ब्याट्री {3}% मात्र छ। चार्ज गर्नुहोस् वा कसैलाई उठाइदिन भन्नुहोस्।'], r_dying: ['Phone at {3}% and about to die. {2} km to {0}. Ask the conductor to wake you.', 'ब्याट्री सकिन लाग्यो ({3}%)। {0} {2} किमी। सहचालकलाई उठाइदिन भन्नुहोस्।'],
 r_passed: ['You may have gone past {0}. Tell the driver now.', '{0} कटिसकेको हुन सक्छ। चालकलाई अहिल्यै भन्नुहोस्।'], r_wrong: ['The bus has been moving away from {0} for a while. Ask the conductor.', 'बस {0} भन्दा टाढा जाँदैछ। सहचालकलाई सोध्नुहोस्।'], r_test: ['This is how it will sound. Hold the button to stop.', 'अलार्म यसरी बज्छ। बन्द गर्न थिचिराख्नुहोस्।'],
 dead: ['The phone closed the app. Only the alarm booked for {0} is left.', 'फोनले एप बन्द गर्‍यो। अब {0} मा बुक गरेको अलार्म मात्र बाँकी छ।'], pin: ['Map pin near {0}', 'नक्साको पिन, {0} नजिक'], mine: ['My stop near {0}', 'मेरो ठाउँ, {0} नजिक'],
 c_loc: ['Location allowed', 'लोकेसन अनुमति'], c_gps: ['GPS found you', 'GPS ले भेट्यो'], c_note: ['Alarm can show on a locked screen', 'लक स्क्रिनमा अलार्म देखिन्छ'], c_vol: ['Alarm volume is up', 'अलार्मको आवाज ठूलो छ'], c_bat: ['Phone may not put this app to sleep', 'फोनले एपलाई सुताउँदैन'], c_saver: ['Battery saver is off', 'ब्याट्री सेभर बन्द छ'], c_pct: ['Enough battery', 'ब्याट्री पुग्छ'], c_brand: ['Extra setting on this phone brand', 'यो फोनको थप सेटिङ'], c_lock: ['Extra lock-screen permission', 'लक स्क्रिनको थप अनुमति'], c_crash: ['The app crashed last time. Send us the details.', 'पछिल्लो पटक एप बन्द भयो। विवरण पठाउनुहोस्।'], c_wake: ['Screen will stay on', 'स्क्रिन अन रहन्छ'], c_sound: ['Sound is allowed', 'आवाज बज्छ']
};
let lang = mem.get('lang', /^ne/.test(navigator.language) ? 'ne' : 'en');
const dig = s => lang === 'ne' ? String(s).replace(/\d/g, d => '०१२३४५६७८९'[d]) : String(s);
const t = (k, ...a) => (W[k] ? W[k][lang === 'ne' ? 1 : 0] : k).replace(/\{(\d)\}/g, (_, i) => dig(a[i]));
const nm = (d, short) => { const s = (lang === 'ne' && d.ne ? d.ne : d.en) || ''; return short ? s.replace(/ \(.*/, '') : s; };
const other = d => { const o = (lang === 'ne' ? d.en : d.ne || '').replace(/ \(.*/, ''); return o === nm(d, 1) ? '' : o; };
const dur = m => { m = Math.max(1, Math.round(m)); const h = m / 60 | 0, r = m % 60; return dig(lang === 'ne' ? (h ? h + ' घण्टा ' : '') + (r || !h ? r + ' मिनेट' : '') : (h ? h + ' h ' : '') + (r || !h ? r + ' min' : '')).trim(); };
const kmS = k => dig(k < 10 ? (Math.round(k * 10) / 10).toFixed(1) : Math.round(k));
let driver;
const clock = ms => { const d = driver.clock(ms), h = d[0], m = String(d[1]).padStart(2, '0'), x = h % 12 || 12; return lang === 'ne' ? (h < 4 || h >= 20 ? 'राति ' : h < 12 ? 'बिहान ' : h < 16 ? 'दिउँसो ' : 'साँझ ') + dig(x + ':' + m) : x + ':' + m + (h < 12 ? ' am' : ' pm'); };

/* ---------- places ---------- */
const byRoad = { stops: net.roads.map(() => []), visit: net.roads.map(() => []) };
M.stops.forEach((s, i) => byRoad.stops[s[5]] && byRoad.stops[s[5]].push(i)); M.visit.forEach((v, i) => byRoad.visit[v[5]] && byRoad.visit[v[5]].push(i));
const town = i => P[i];
const stop = i => { const s = M.stops[i]; return { si: i, en: s[0], ne: s[1], lat: s[2], lon: s[3], tier: s[4], note: s[7] }; };
const visit = i => { const v = M.visit[i]; return { vi: i, en: v[0], ne: v[1], lat: v[2], lon: v[3], kind: v[4], off: v[7], fame: v[8], note: v[9] }; };
const kindOf = d => d.i !== undefined ? 'town' : d.si !== undefined ? 'stop' : d.vi !== undefined ? 'visit' : 'pin';
const closest = (la, lo) => P.reduce((b, p) => { const d = dist(la, lo, p.lat, p.lon); return !b || d < b.d ? { p, d } : b; }, null).p;
const VICON = { 1: 'temple_hindu', 2: 'temple_buddhist', 4: 'water', 5: 'waves', 6: 'forest', 7: 'museum', 8: 'castle', 9: 'fort', 10: 'landscape', 11: 'hot_tub', 12: 'landscape', 13: 'attractions', 14: 'park' };
const dotOf = d => { const k = kindOf(d); return k === 'town' ? `<span class="dot town">${ic('location_on')}</span>` : k === 'stop' ? `<span class="dot stop">${ic(d.tier === 1 ? 'directions_bus' : 'signpost')}</span>` : k === 'visit' ? `<span class="dot" style="color:${TINTS[d.kind] || '#ffd166'}">${ic(VICON[d.kind] || 'kid_star')}</span>` : `<span class="dot pin">${ic('pin_drop')}</span>`; };
const TINTS = { 1: '#ff9d6c', 2: '#ffb86b', 4: '#6cb8ff', 5: '#6cb8ff', 6: '#5fd39b', 7: '#ffd166', 8: '#ffd166', 9: '#ffd166', 10: '#c3a6ff', 11: '#6cb8ff', 12: '#5fd39b', 13: '#c3a6ff', 14: '#5fd39b' };
function describe(d) {
  const k = kindOf(d), near = nm(closest(d.lat, d.lon), 1);
  if (k === 'town') return other(d) || t('k_town');
  if (k === 'stop') return (lang === 'en' && d.note) || t(d.tier === 1 ? 'k_stop' : d.tier === 2 ? 'k_vill' : 'k_small') + ', ' + t('near_t', near);
  if (k === 'visit') return t('k' + d.kind) + ', ' + (d.off < 0.6 ? t('onroad') : t('off', kmS(d.off))) + ', ' + t('near_t', near);
  return dig(d.lat.toFixed(4) + ', ' + d.lon.toFixed(4));
}
/* Where the trip aims for. A place to visit off the road becomes the spot on the road nearest to it. */
function aim(d) {
  const k = kindOf(d); if (k === 'town') return d;
  if (k === 'visit') { const v = M.visit[d.vi], p = net.at(net.roads[v[5]], v[6]); return { lat: p[0], lon: p[1], en: d.en, ne: d.ne || d.en, vi: d.vi }; }
  return { lat: d.lat, lon: d.lon, en: d.en, ne: d.ne || d.en, si: d.si };
}
const destArg = d => d.i !== undefined ? d.i : { lat: d.lat, lon: d.lon };

/* ---------- the way ahead ---------- */
function legsFrom(plan, r, s) {
  const out = [], L = net.left(plan, r, s); if (L.to < 0) { out.push({ r, a: s, b: plan.pin.s }); return out; }
  out.push({ r, a: s, b: L.to === r.b ? r.km : 0 }); let i = L.to;
  for (let guard = 0; guard < 600; guard++) {
    const j = plan.next[i];
    if (j < 0) { const pr = plan.pin && plan.pin.r; if (pr && i !== plan.dest && (pr.a === i || pr.b === i)) out.push({ r: pr, a: pr.a === i ? 0 : pr.km, b: plan.pin.s }); break; }
    let best = null; for (const x of net.adj[i]) if (((x.a === i && x.b === j) || (x.b === i && x.a === j)) && (!best || x.km * plan.cost(x) < best.km * plan.cost(best))) best = x;
    out.push({ r: best, a: best.a === i ? 0 : best.km, b: best.a === i ? best.km : 0 }); i = j;
  }
  return out;
}
function slice(r, a, b) { const c = r.cum, out = [net.at(r, a)]; if (a < b) { for (let j = 0; j < c.length; j++) if (c[j] > a && c[j] < b) out.push(r.pts[j]); } else for (let j = c.length - 1; j >= 0; j--) if (c[j] < a && c[j] > b) out.push(r.pts[j]); out.push(net.at(r, b)); return out; }
const plans = {}; const planFor = (d, b) => { const k = (d.i ?? d.lat + ',' + d.lon) + (b ? 'B' : 'S'); return plans[k] || (plans[k] = net.plan(destArg(d), b)); };
let trailKey = '', trailVal = null;
function trail(la, lo, d, b) {
  const k = la.toFixed(3) + lo.toFixed(3) + (d.i ?? d.lat + ',' + d.lon) + b; if (k === trailKey) return trailVal;
  const plan = planFor(d, b), sp = net.snap(la, lo), legs = legsFrom(plan, sp.r, sp.s), pts = [[la, lo]], towns = [], stops = [], vis = []; let km = 0, hr = 0;
  legs.forEach((g, n) => {
    pts.push(...slice(g.r, g.a, g.b)); const len = Math.abs(g.b - g.a), dir = g.b >= g.a ? 1 : -1;
    for (const si of byRoad.stops[g.r.i]) { const x = (M.stops[si][6] - g.a) * dir; if (x > 0.05 && x <= len + 0.05) stops.push({ si, km: km + x, hr: hr + x / g.r.typ }); }
    for (const vi of byRoad.visit[g.r.i]) { const x = (M.visit[vi][6] - g.a) * dir; if (x > -0.5 && x <= len + 0.5) vis.push({ vi, km: km + Math.max(0, x), hr: hr + Math.max(0, x) / g.r.typ }); }
    km += len; hr += len / g.r.typ; const node = g.b === 0 ? g.r.a : g.b === g.r.km ? g.r.b : -1;
    if (node >= 0 && !(n === legs.length - 1 && plan.pin)) towns.push({ i: node, km, hr });
  });
  stops.sort((a, b) => a.km - b.km); vis.sort((a, b) => a.km - b.km);
  trailKey = k; trailVal = { pts, km, hr, towns, stops, vis, plan }; return trailVal;
}
function ways() { // up to two ways the bus could go, named after the first town that differs
  if (!here || !dest) return null; const a = net.snap(here.lat, here.lon), d = aim(dest), out = [];
  for (const b of [true, false]) { const pl = planFor(d, b), l = net.left(pl, a.r, a.s); out.push({ big: b, km: l.km, hr: l.hr, towns: l.to < 0 ? [] : net.ahead(pl, l.to) }); }
  const [x, y] = out; if (x.towns.join() === y.towns.join()) return [x];
  const key = ['mugling', 'sindhuli', 'palung', 'pokhara', 'tansen', 'ghurmi'].map(k => net.byId[k].i), name = (m, o) => { const only = m.towns.filter(i => !o.towns.includes(i)); return P[key.find(i => only.includes(i)) ?? only[0] ?? m.towns[0]]; };
  x.via = name(x, y); y.via = name(y, x); return out;
}
const kmCache = {};
function roadKm(d) { if (!here) return null; const a = aim(d), k = here.lat.toFixed(2) + here.lon.toFixed(2) + (a.i ?? a.lat + ',' + a.lon); if (!(k in kmCache)) { const s = net.snap(here.lat, here.lon); kmCache[k] = net.left(planFor(a, true), s.r, s.s).km; } return kmCache[k]; }

/* ---------- search ---------- */
const fold = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
const key = s => fold(s).replace(/[^a-z\u0900-\u097f]/g, '').replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/w/g, 'v').replace(/ph/g, 'f').replace(/chh/g, 'ch');
const INDEX = [...P.map(p => ({ d: p, rank: 0, k: [p.en, p.ne, ...(p.alias || '').split(' ')] })), ...M.stops.map((s, i) => ({ d: stop(i), rank: s[4], k: [s[0], s[1]] })), ...M.visit.map((v, i) => ({ d: visit(i), rank: v[8] >= 15 ? 1 : 2.5, k: [v[0], v[1]] }))].map(x => ({ ...x, k: x.k.filter(Boolean).map(key) }));
function search(q) {
  const pin = q.match(/(-?\d{1,2}\.\d{2,})[,\s]+(-?\d{1,3}\.\d{2,})/);
  if (pin) { const la = +pin[1], lo = +pin[2]; if (la > 26 && la < 31 && lo > 79.9 && lo < 88.4) { const p = closest(la, lo); return [{ lat: la, lon: lo, en: W.pin[0].replace('{0}', p.en), ne: W.pin[1].replace('{0}', p.ne) }]; } }
  const s = key(q); if (!s) return [];
  const near = d => here ? dist(here.lat, here.lon, d.lat, d.lon) : 0, out = [];
  for (const x of INDEX) { let best = 9; for (const k of x.k) { const at = k.indexOf(s); if (at === 0) best = Math.min(best, 0); else if (at > 0) best = Math.min(best, 2); } if (best < 9) out.push({ d: x.d, sc: best + x.rank * .6 + (x.d.i !== undefined ? 0 : .2) }); }
  return out.sort((a, b) => a.sc - b.sc || near(a.d) - near(b.d)).slice(0, 24).map(x => x.d);
}

/* ---------- state ---------- */
let here = null, checks = [], st = null, dest = null, lead = mem.get('lead', 20), remind = mem.get('remind', true), big = true, layers = [], stack = ['home'], sel = null, q = '';
let open = Object.assign({ stops: true, visit: false, alarm: false, safety: false, check: false, other: false }, mem.get('open', {})), allStops = false, ticks = {}, follow = true, framed = '', nudged = 0, toastT = 0;
const valid = d => d && typeof d.lat === 'number' && (d.i === undefined || (P[d.i] && P[d.i].en === d.en)) && (d.si === undefined || (M.stops[d.si] && M.stops[d.si][0] === d.en)) && (d.vi === undefined || (M.visit[d.vi] && M.visit[d.vi][0] === d.en));
let recent = mem.get('recent', []).filter(valid), mine = mem.get('mine', []).filter(valid), items = [], hitItems = [], depth = 0;
const trip = () => st && st.phase;
const top = () => stack[stack.length - 1];
const remember = d => { const a = aim(d), c = { ...d }; recent = [c, ...recent.filter(x => !(x.en === c.en && Math.abs(x.lat - c.lat) < 1e-3))].slice(0, 5); mem.set('recent', recent); return a; };

/* ---------- small pieces ---------- */
let live = {};
const L = (k, v) => { live[k] = v; return `<span data-l="${k}">${esc(v)}</span>`; };
const reg = (d, list = items) => { list.push(d); return (list === hitItems ? 'h' : '') + (list.length - 1); };
function row(d, iconName, meta, list) {
  const km = meta === undefined ? roadKm(d) : null, m = meta !== undefined ? meta : km != null ? t('kmroad', Math.round(km)) : '';
  return `<button class="row" data-a="choose" data-v="${reg(d, list)}">${iconName ? `<span class="dot hist">${ic(iconName)}</span>` : dotOf(d)}<span class="tx"><b>${esc(nm(d))}</b><small>${esc(describe(d))}</small></span><span class="meta num">${esc(m)}</span></button>`;
}
const group = (h, rows) => rows.length ? `<div class="grp"><h3>${h}</h3>${rows.join('')}</div>` : '';
const acc = (id, icon, title, meta, body) => `<section class="acc${open[id] ? ' on' : ''}"><button class="acc-h" data-a="acc" data-v="${id}" aria-expanded="${!!open[id]}">${ic(icon, 'chev')}<span class="acc-t">${title}</span>${meta ? `<span class="acc-m">${meta}</span>` : ''}${ic('keyboard_arrow_down', 'chev')}</button><div class="acc-b">${body}</div></section>`;
const setRow = (icon, title, sub, ctl) => `<div class="set">${ic(icon, 'chev')}<div class="tx"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${ctl}</div>`;
const pickBtn = (id, label) => `<button class="pick" data-a="pick" data-v="${id}">${esc(label)}${ic('keyboard_arrow_down')}</button>`;
const sw = (id, on, label) => `<button class="sw" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" data-a="sw" data-v="${id}"></button>`;
const bad = () => checks.filter(c => !c.ok);
function checkList() {
  return checks.map(c => `<div class="chk">${ic(c.ok ? 'check_circle_f' : 'error_f', c.ok ? 'ok' : 'no')}<div class="tx">${t('c_' + c.id)}${c.note ? `<small style="display:block">${esc(lang === 'ne' && c.noteNe ? c.noteNe : c.note)}</small>` : ''}</div>${c.ok ? `<span class="sub num">${c.val ? esc(dig(c.val)) : ''}</span>` : `<button class="btn2 sm" data-a="fix" data-v="${c.id}">${t('fix')}</button>`}</div>`).join('')
    + `<button class="btn2" style="width:100%;margin-top:10px" data-a="test">${ic('volume_up')}${t(driver.kind === 'web' ? 'testweb' : 'test')}</button>`;
}

/* ---------- the sheet ---------- */
function home() {
  let h = `<h1>${t('where')}</h1><button class="field" data-a="search">${ic('search')}<span>${t('find')}</span></button>`;
  h += group(t('recent'), recent.slice(0, 3).map(d => row(d, 'history')));
  h += group(t('saved'), mine.slice(0, 3).map(d => row(d, 'star_f')));
  const skip = here ? closest(here.lat, here.lon).i : -1;
  h += group(t('popular'), ['butwal', 'narayangadh', 'pokhara', 'itahari', 'kohalpur', 'birgunj', 'dhangadhi', 'janakpur'].map(k => net.byId[k]).filter(p => p.i !== skip).slice(0, 6).map(p => row(p)));
  h += `<div class="grp">${acc('other', 'add_location_alt', t('otherways'), '', `<div class="row">${ic('pin_drop', 'chev')}<span class="tx"><b>${t('holdmap')}</b></span></div><button class="row" data-a="search">${ic('content_paste' in ICONS ? 'content_paste' : 'map', 'chev')}<span class="tx"><b>${t('pastepin')}</b><small>${t('pastehow')}</small></span></button>${here ? `<button class="row" data-a="savehere">${ic('my_location', 'chev')}<span class="tx"><b>${t('savehere')}</b></span></button>` : ''}`)}</div>`;
  return h + `<p class="credit">${t('credit')}</p>`;
}
function setup() {
  const d = dest, w = ways(), one = w && (w.find(x => x.big === big) || w[0]), now = Date.now(), b = bad();
  let h = `<div class="dest">${dotOf(d)}<div class="tx"><h2>${esc(nm(d))}</h2><div class="sub">${esc(describe(d))}</div></div></div>`;
  h += one ? `<div class="stats"><div class="stat"><b class="num">${kmS(one.km)} ${t('km')}</b><small>${t('byroad')}</small></div><div class="stat"><b class="num">${dur(one.hr * 60 / 1.15)}</b><small>${t('arrive', clock(now + one.hr / 1.15 * 3600000))}</small></div></div>` : `<p class="sub" style="margin:6px 0 10px">${t('noloc')}</p>`;
  if (w && w.length > 1) h += setRow('alt_route', t('route'), '', pickBtn('route', t('via', nm(one.via, 1))));
  h += setRow('alarm', t('wake'), '', pickBtn('lead', t('before_v', lead)));
  h += setRow('notifications_active', t('remind_t'), remind ? t('remind_v') : t('remind_off'), sw('remind', remind, t('remind_t')));
  h += acc('check', 'checklist', t('phone'), checks.length ? b.length ? `<span style="color:var(--warn)">${t('phone_fix', b.length)}</span>` : `<span style="color:var(--good)">${t('phone_ok')}</span>` : '', checkList());
  const stopIt = checks.some(c => c.must && !c.ok) || (driver.kind === 'web' && !here);
  h += `<button class="go" data-a="start" ${stopIt ? 'disabled' : ''}>${ic('bedtime')}${t('startTrip')}</button>`;
  if (stopIt) h += `<p class="sub" style="text-align:center;margin-top:8px">${t('must')}</p>`;
  if (driver.kind === 'web') h += `<div class="note info" style="margin-top:12px">${ic('info')}<span>${t('screen')}</span></div>`;
  return h;
}
function ahead(s) { // the stops ahead with times, for the ride sheet
  const tr = trail(s.lat, s.lon, s.dest, s.big), ratio = s.eta / Math.max(1, tr.hr * 60), now = s.now || Date.now();
  const list = [...tr.towns.map(x => ({ ...x, d: town(x.i), town: 1 })), ...tr.stops.map(x => ({ ...x, d: stop(x.si), tier: M.stops[x.si][4] }))].sort((a, b) => a.km - b.km);
  const destIsTown = s.dest.i !== undefined, pin = !destIsTown;
  const shown = list.filter(x => x.town || x.tier <= 2 || allStops); if (destIsTown && shown.length && shown[shown.length - 1].d.i === s.dest.i) shown[shown.length - 1].end = 1;
  if (pin) shown.push({ d: s.dest, km: tr.km, hr: tr.hr, end: 1 });
  return { tr, ratio, now, shown };
}
function stopLine(s, A) {
  const cut = !allStops && A.shown.length > 6, rows = cut ? [...A.shown.slice(0, 4), A.shown[A.shown.length - 1]] : A.shown;
  let h = `<div class="line">${s.passed && s.passed.length ? `<div class="st"><div class="tx"><small>${t('passed', s.passed.length)}</small></div></div>` : ''}<div class="st now"><div class="tx"><b>${t('you')}</b></div></div>`;
  rows.forEach((x, n) => {
    if (cut && n === 4) h += `<div class="st"><button class="link" data-a="all">${t('showall', A.shown.length)}</button></div>`;
    const when = A.now + x.hr * 60 * A.ratio * 60000;
    h += `<div class="st${x.town ? ' town' : ''}${x.end ? ' end' : ''}"><div class="tx"><b>${esc(nm(x.d, 1))}</b>${other(x.d) ? `<small> ${esc(other(x.d))}</small>` : ''}</div><div class="meta num"><b>${L('w' + n, clock(when))}</b>${kmS(x.km)} ${t('km')}</div></div>`;
  });
  if (allStops && A.shown.length > 6) h += `<div class="st"><button class="link" data-a="all">${t('showless')}</button></div>`;
  return h + '</div>';
}
function alongList(s, A) {
  const v = A.tr.vis.filter(x => x.km > 2 && M.visit[x.vi][7] <= (M.visit[x.vi][8] >= 15 ? 25 : 12)).slice(0, 10);
  if (!v.length) return `<p class="sub" style="padding:4px 4px 8px">${t('none_along')}</p>`;
  return v.map(x => { const d = visit(x.vi), when = x.hr * 60 * A.ratio; return `<button class="row" data-a="see" data-v="${reg(d)}">${dotOf(d)}<span class="tx"><b>${esc(nm(d))}</b><small>${esc(t('k' + d.kind))}, ${d.off < .6 ? t('onroad') : t('off', kmS(d.off))}</small></span><span class="meta num">${L('v' + x.vi, t('in_t', dur(when)))}</span></button>`; }).join('');
}
function safety(s) {
  const n = (num, k, icon) => `<button class="call" data-a="call" data-v="${num}"><span class="n num">${dig(num)}</span><span class="tx" style="flex:1"><b>${t(k)}</b></span>${ic(icon, 'chev')}</button>`;
  return `<p class="sub" style="padding:0 4px 4px">${t('unsafe')}</p>${n(100, 'police', 'local_police')}${n(103, 'traffic', 'directions_bus')}${n(102, 'amb', 'local_hospital')}
  ${s ? `<div class="two"><button class="btn2" data-a="tell">${ic('share')}${t('share')}</button></div><div class="two"><button class="btn2" data-a="card">${ic('directions_bus')}${t('card')}</button></div>` : ''}`;
}
function ride(s) {
  const A = ahead(s), d = s.dest, pct = Math.max(2, Math.min(100, 100 - 100 * s.km / Math.max(s.total || s.km, .1)));
  let h = s.phase === 'awake' ? `<h2 style="margin-bottom:4px">${t('getready')}</h2>` : '';
  h += `<div class="peek"><div><div class="big num">${L('eta', dur(s.eta))}</div><div class="sub">${L('left', t('left', kmS(s.km), nm(d, 1)))}, ${L('arr', t('arrive', clock(A.now + s.eta * 60000)))}</div></div>${s.phase === 'awake' ? '' : `<button class="chip" data-a="acc" data-v="alarm">${ic('alarm_f')}${L('alc', clock(s.alarm))}</button>`}</div>`;
  h += `<div class="bar"><i id="pbar" style="width:${pct.toFixed(1)}%"></i></div>`;
  if (s.phase === 'awake') {
    h += `<p class="sub" style="margin-top:8px">${t(s.remind === false ? 'soon_s2' : 'soon_s')}</p><div class="ticks">${['t1', 't2', 't3', 't4'].map((k, n) => `<button class="tick" data-a="tick" data-v="${k}" aria-pressed="${!!ticks[k]}">${ic(ticks[k] ? 'check_circle_f' : ['mobile', 'backpack', 'power', 'footprint'][n])}${t(k)}</button>`).join('')}</div>
    <div class="two"><button class="btn2" data-a="tell">${ic('share')}${t('tell')}</button></div><button class="go" data-a="end" data-v="now">${ic('check')}${t('offbus')}</button>`;
  }
  if (driver.kind === 'web') h += `<div class="note info" style="margin-top:12px">${ic('info')}<span>${t('screen')}</span></div>`;
  h += `<div class="grp">${acc('stops', 'route', t('next'), '', stopLine(s, A))}${acc('visit', 'landscape', t('along'), '', alongList(s, A))}`;
  if (s.phase !== 'awake') h += acc('alarm', 'alarm', t('alarm_h'), L('ala', clock(s.alarm)), setRow('alarm', t('wake'), '', pickBtn('lead', t('before_v', s.lead))) + setRow('notifications_active', t('remind_t'), s.remind === false ? t('remind_off') : t('remind_v'), sw('remind', s.remind !== false, t('remind_t'))) + (driver.kind === 'web' ? '' : `<p class="sub" style="padding:6px 4px">${L('bk', t('booked', clock(s.book)))}</p>`));
  h += acc('safety', 'health_and_safety', t('safety'), '', safety(s)) + '</div>';
  return h + (s.phase === 'awake' ? '' : `<button class="quiet" data-a="end">${ic('logout')}${t('end')}</button>`);
}
function selCard() {
  const d = sel, k = kindOf(d), s = st; let extra = '';
  if (trip() && (k === 'visit' || k === 'stop' || k === 'town')) { const A = ahead(s), hit = k === 'visit' ? A.tr.vis.find(x => x.vi === d.vi) : k === 'stop' ? A.tr.stops.find(x => x.si === d.si) : A.tr.towns.find(x => x.i === d.i); if (hit) extra = `<small style="display:block">${t('in_t', dur(hit.hr * 60 * A.ratio))}, ${kmS(hit.km)} ${t('km')}</small>`; }
  return `<div class="card"><div class="hd">${dotOf(d)}<div class="tx"><b>${esc(nm(d))}</b><small style="display:block">${esc(describe(d))}</small>${d.note && k === 'visit' ? `<small style="display:block">${esc(d.note)}</small>` : ''}${extra}</div><button class="ib" data-a="unsel" aria-label="${t('close')}">${ic('close')}</button></div>
  <div class="two"><button class="btn2" data-a="${trip() ? 'swap' : 'choosesel'}">${ic('flag_f')}${trip() ? t('change') : k === 'visit' ? t('getoff') : t('setstop')}</button></div></div>`;
}
function sheet() {
  items = []; const s = st;
  if (trip() === 'ride' || trip() === 'awake') return (sel ? selCard() : '') + ride(s);
  if (trip()) return '';
  return (sel ? selCard() : '') + (top() === 'setup' && dest ? setup() : home());
}

/* ---------- top bar, buttons over the map, notes ---------- */
function bar() {
  const menu = `<button class="ib f" data-a="menu" aria-label="${t('menu')}">${ic('more_vert')}</button>`;
  if (trip() === 'ride' || trip() === 'awake') return `<div class="brand">${LOGO}<span style="font:650 16px/1.2 var(--font)">${esc(t('to_x', nm(st.dest, 1)))}</span></div><span class="sp"></span>${menu}`;
  if (top() === 'setup') return `<button class="ib f" data-a="back" aria-label="${t('back')}">${ic('arrow_back')}</button><span class="sp"></span>${menu}`;
  return `<div class="brand">${LOGO}<span>${lang === 'ne' ? 'ढुक्क' : 'Dhukka'}</span></div><span class="sp"></span>${menu}`;
}
function fabs() {
  if (trip() && trip() !== 'ride' && trip() !== 'awake') return '';
  const whole = trip() || (top() === 'setup' && here) ? `<button data-a="whole" aria-label="${t('whole')}" title="${t('whole')}">${ic('fit_screen')}</button>` : '';
  return whole + `<button data-a="mefab" class="${trip() && follow ? 'on' : ''}" aria-label="${t('me')}" title="${t('me')}">${ic('my_location')}</button>`;
}
function banner() {
  const s = st; if (!(trip() === 'ride' || trip() === 'awake')) return '';
  if (s.fixAge > 240) return `<div class="note bad">${ic('location_off')}<span>${L('ng', t('nogps', Math.round(s.fixAge / 60)))}</span></div>`;
  if (s.offRoad) return `<div class="note">${ic('warning')}<span>${t('offroad')}</span></div>`;
  return '';
}

/* ---------- layers: search, menus, dialogs, the alarm ---------- */
function layer() {
  const s = st;
  if (trip() === 'ring') return `<div class="ring" role="alertdialog" aria-label="${t('up')}"><div><div class="bell" style="margin:0 auto">${ic('alarm_f')}</div><h1>${s.reason === 'soon2' ? t('up2') : t('up')}</h1><p>${L('rm', t('r_' + s.reason, nm(s.dest, 1), Math.max(1, Math.round(s.eta)), kmS(s.km), s.battery))}</p>
    ${s.reason === 'test' ? '' : `<div class="nums"><div><b class="num">${L('rn', dig(Math.max(1, Math.round(s.eta))))}</b><small>${t('min')}</small></div><div><b class="num">${L('rk', kmS(s.km))}</b><small>${t('km')}</small></div></div>`}</div>
    <button class="hold" data-a="hold"><svg class="r" viewBox="0 0 132 132"><circle cx="66" cy="66" r="62"/></svg><span>${t('hold')}</span></button></div>`;
  if (trip() === 'dead') return `<div class="dead"><p>${t('dead', clock(s.book))}</p></div>`;
  let h = '';
  for (const x of layers) {
    if (x.k === 'search') h += `<div class="page" role="dialog" aria-label="${t('find')}"><div class="top"><button class="ib" data-a="back" aria-label="${t('back')}">${ic('arrow_back')}</button><input class="q" id="q" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="${t('find')}" value="${esc(q)}"><button class="ib" data-a="clearq" aria-label="${t('cancel')}">${ic('close')}</button></div><div class="scroll" id="hits"></div></div>`;
    if (x.k === 'check') h += `<div class="page" role="dialog"><div class="top"><button class="ib" data-a="back" aria-label="${t('back')}">${ic('arrow_back')}</button><b style="font-size:18px">${t('ready')}</b></div><div class="scroll">${checkList()}${driver.kind === 'web' ? `<div class="note info" style="margin-top:12px">${ic('info')}<span>${t('screen')}</span></div>` : ''}</div></div>`;
    if (x.k === 'card' && s && s.dest) h += `<div class="conductor" role="dialog"><button class="ib x" data-a="back" aria-label="${t('close')}">${ic('close')}</button><h1>${esc(W.card_h[1].replace('{0}', (s.dest.ne || s.dest.en).replace(/ \(.*/, '')))}</h1><p>${esc(W.card_h[0].replace('{0}', s.dest.en.replace(/ \(.*/, '')))}</p><small>${esc(t('card_s', clock((s.now || Date.now()) + s.eta * 60000)))}</small></div>`;
    if (x.k === 'menu') h += `<div class="scrim" data-a="back" style="background:#05081a66"></div><div class="menu" role="menu" style="right:max(10px,env(safe-area-inset-right));top:calc(env(safe-area-inset-top) + 58px)">
      <button role="menuitem" data-a="lang">${ic('translate')}${t('lang')}</button><button role="menuitem" data-a="check">${ic('checklist')}${t('phone')}</button>
      ${trip() ? `<button role="menuitem" data-a="card">${ic('directions_bus')}${t('card')}</button><button role="menuitem" data-a="tell">${ic('share')}${t('share')}</button>` : ''}
      <button role="menuitem" data-a="sos">${ic('sos')}${t('safety')}</button><button role="menuitem" data-a="about">${ic('info')}${t('about')}</button>
      ${trip() ? `<hr><button role="menuitem" class="red" data-a="end">${ic('logout')}${t('end')}</button>` : ''}</div>`;
    if (x.k === 'pick') { const r = x.rect, opts = x.id === 'lead' ? [10, 15, 20, 30, 45].map(n => ({ v: n, l: t('before_v', n), on: n === (trip() ? st.lead : lead) })) : (ways() || []).map(w => ({ v: w.big ? 1 : 0, l: t('via', nm(w.via, 1)) + ', ' + kmS(w.km) + ' ' + t('km'), on: w.big === big }));
      const below = r.bottom + 8 + opts.length * 50 < innerHeight; h += `<div class="scrim" data-a="back" style="background:#05081a40"></div><div class="menu" role="listbox" style="right:${Math.max(10, innerWidth - r.right)}px;${below ? `top:${r.bottom + 6}px` : `bottom:${innerHeight - r.top + 6}px`}">${opts.map(o => `<button role="option" aria-checked="${o.on}" data-a="opt" data-v="${o.v}">${o.on ? ic('check') : '<span style="width:24px;flex:none"></span>'}${esc(o.l)}</button>`).join('')}</div>`; }
    if (x.k === 'dlg') {
      const body = x.d === 'end' ? `<h2>${t('end_q')}</h2><p>${t('end_b')}</p><div class="acts"><button class="btn2" data-a="back">${t('keep')}</button><button class="btn2 red" data-a="endok">${t('end')}</button></div>`
        : x.d === 'swap' ? `<h2>${esc(t('change_q', nm(sel || {}, 1)))}</h2><p>${t('change_b')}</p><div class="acts"><button class="btn2" data-a="back">${t('cancel')}</button><button class="btn2" data-a="swapok">${t('change')}</button></div>`
        : x.d === 'sos' ? `<h2>${t('safety')}</h2><div style="margin-top:10px">${safety(null)}</div><div class="acts"><button class="btn2" data-a="back">${t('close')}</button></div>`
        : `<h2>${t('about')}</h2><p>${t('about_b')}</p><p style="font-size:14px">${t('sources')}</p><div class="acts"><button class="btn2" data-a="back">${t('close')}</button></div>`;
      h += `<div class="scrim" data-a="back"></div><div class="dlg" role="dialog">${body}</div>`;
    }
  }
  return h;
}
function drawHits() {
  const u = $('hits'); if (!u) return; hitItems = []; const list = q.trim() ? search(q) : null, H = hitItems;
  if (!list) { u.innerHTML = group(t('recent'), recent.slice(0, 4).map(d => row(d, 'history', undefined, H))) + group(t('saved'), mine.map(d => row(d, 'star_f', undefined, H))) + group(t('popular'), ['butwal', 'narayangadh', 'pokhara', 'itahari', 'kohalpur', 'hetauda', 'dharan', 'birgunj'].map(k => row(net.byId[k], null, undefined, H))); return; }
  u.innerHTML = list.length ? list.map((d, n) => row(d, null, n < 8 ? undefined : '', H)).join('') : `<p class="sub" style="padding:18px 4px">${t('nohits')}</p>`;
}

/* ---------- drawing it all ---------- */
const sigOf = h => h.replace(/<span data-l="(\w+)">[^<]*<\/span>/g, '<span data-l="$1"></span>');
function put(id, html) {
  const el = $(id), sig = sigOf(html);
  if (el.__sig !== sig) { el.__sig = sig; el.innerHTML = html; return true; }
  for (const x of el.querySelectorAll('[data-l]')) { const v = live[x.dataset.l]; if (v !== undefined && x.textContent !== String(v)) x.textContent = v; }
  return false;
}
let map;
function render() {
  if (!driver) return; st = driver.state(); live = {};
  if (holding) return;
  const ph = trip(); document.body.dataset.phase = ph || top();
  put('bar', bar()); put('banner', banner()); put('fabs', fabs());
  const layerHtml = layer(); if (put('layer', layerHtml)) { const qi = $('q'); if (qi) { drawHits(); if (layers[layers.length - 1].k === 'search') setTimeout(() => qi.focus(), 30); } }
  $('sheet').hidden = !!ph && ph !== 'ride' && ph !== 'awake';
  const scr = (trip() || top()) + (dest && dest.en) + (sel ? 1 : 0); if (put('body', sheet()) && scr !== render.scr) $('body').scrollTop = 0; render.scr = scr;
  const pb = $('pbar'); if (pb && st && st.km != null) pb.style.width = Math.max(2, Math.min(100, 100 - 100 * st.km / Math.max(st.total || st.km, .1))).toFixed(1) + '%';
  syncMap(); nudge(); if (ph === 'ring') $('toast').hidden = true;
}
function syncMap() {
  if (!map) return; const s = st, ph = trip(), riding = ph === 'ride' || ph === 'awake' || ph === 'ring';
  let route = null, stops = new Set(), towns = new Set(), vis = new Set(), you = here, d = null;
  if (riding && s && s.lat != null) {
    const tr = trail(s.lat, s.lon, s.dest, s.big); route = tr.pts; tr.stops.forEach(x => stops.add(x.si)); tr.towns.forEach(x => towns.add(x.i)); tr.vis.forEach(x => vis.add(x.vi));
    you = { lat: s.lat, lon: s.lon, stale: s.fixAge > 240 }; d = s.dest;
  } else if (top() === 'setup' && dest) {
    d = aim(dest); if (here) { const tr = trail(here.lat, here.lon, d, big); route = tr.pts; tr.stops.forEach(x => stops.add(x.si)); tr.towns.forEach(x => towns.add(x.i)); tr.vis.forEach(x => vis.add(x.vi)); }
  }
  map.set({ you, route, stops, towns, visit: vis, dest: d ? { lat: d.lat, lon: d.lon, label: nm(dest && !riding ? dest : d, 1) } : null, sel: sel && sel.vi !== undefined ? { kind: 'visit', i: sel.vi } : null, pin: sel && kindOf(sel) === 'pin' ? sel : null });
  // where the camera goes: once per new screen, then it follows the bus until the person moves the map
  const want = riding ? 'ride' + (d && d.en) : top() === 'setup' && dest ? 'setup' + dest.en + (here ? 1 : 0) + big : here ? 'home' : 'nepal';
  if (want !== framed) {
    framed = want;
    if (riding && route) { map.fit(route, 500); follow = true; map.follow = false; clearTimeout(syncMap.t); syncMap.t = setTimeout(() => { if (trip() && follow) map.follow = true; }, 3500); }
    else if (route) map.fit(route.concat([[d.lat, d.lon]]), 450);
    else if (d) map.center(d.lat, d.lon, 8, 450);
    else if (here) map.center(here.lat, here.lon, 2.4, 600);
    else map.fit([[26.35, 80.06], [30.45, 88.2]], 0);
  } else if (riding && map.follow && you) map.center(you.lat, you.lon, Math.max(map.zoom(), 4.5), 700);
}
function nudge() {
  const s = st; if (!s || !s.nudge || s.nudge.at === nudged) return; nudged = s.nudge.at;
  if (Date.now() - (s.nudge.real || Date.now()) < 5 * 60000) toast(t(s.nudge.kind, nm(s.dest, 1)), 'notifications_active', 9000);
}
function toast(text, icon = 'check_circle_f', ms = 3500) { const el = $('toast'); el.innerHTML = ic(icon) + `<span>${esc(text)}</span>`; el.hidden = false; el.style.bottom = (layers.some(x => ['search', 'check', 'card'].includes(x.k)) ? 24 : sheetH() + 16) + 'px'; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, ms); }
const sheetH = () => { const s = $('sheet'); return s.hidden || innerWidth >= 900 ? 0 : s.getBoundingClientRect().height; };
function layout() {
  const h = sheetH(), wide = innerWidth >= 900; $('fabs').style.bottom = (h + 14) + 'px';
  if (map) map.inset({ t: 72, r: 0, b: wide ? 0 : h, l: wide ? 432 : 0 });
}

/* ---------- going back ---------- */
const hist = () => driver && driver.kind === 'web';
function push() { if (hist()) { depth++; history.pushState({ dhukka: depth }, ''); } }
function back() { // returns what happened, so the Android back button knows whether to leave the app
  if (layers.length) { const x = layers.pop(); if (x.k === 'search') q = ''; render(); return 'done'; }
  if (sel) { sel = null; render(); return 'done'; }
  if (trip()) { if ($('sheet').classList.contains('high')) { $('sheet').classList.remove('high'); return 'done'; } return 'hide'; }
  if (stack.length > 1) { stack.pop(); render(); return 'done'; }
  return 'leave';
}
const goBack = () => { if (hist() && depth > 0) history.back(); else back(); };
addEventListener('popstate', () => { if (depth > 0) depth--; back(); });
window.dhukkaBack = () => back();
const openLayer = x => { layers.push(x); push(); render(); };

/* ---------- touch ---------- */
async function act(a, v, el) {
  if (a === 'back') return goBack();
  if (a === 'search') { q = ''; return openLayer({ k: 'search' }); }
  if (a === 'clearq') { q = ''; const qi = $('q'); if (qi) { qi.value = ''; qi.focus(); } return drawHits(); }
  if (a === 'choose') { const d = v[0] === 'h' ? hitItems[v.slice(1)] : items[v]; if (!d) return; return choose(d); }
  if (a === 'choosesel') return choose(sel);
  if (a === 'see') { const d = items[v]; if (!d) return; sel = d; render(); map.center(d.lat, d.lon, Math.max(map.zoom(), 6), 500); map.follow = false; follow = false; return; }
  if (a === 'unsel') { sel = null; return render(); }
  if (a === 'acc') { open[v] = !open[v]; mem.set('open', open); if (v === 'alarm' && open[v]) { const b = $('body'); setTimeout(() => { const e = b.querySelector('[data-v="alarm"]'); e && e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 50); } return render(); }
  if (a === 'pick') return openLayer({ k: 'pick', id: v, rect: el.getBoundingClientRect() });
  if (a === 'opt') { const x = layers[layers.length - 1]; if (x.id === 'lead') { const n = +v; if (trip()) driver.alarm({ lead: n, remind: st.remind !== false }); else { lead = n; mem.set('lead', n); } } else { big = v === '1'; trailKey = ''; } return goBack(); }
  if (a === 'sw' && v === 'remind') { if (trip()) driver.alarm({ lead: st.lead, remind: st.remind === false }); else { remind = !remind; mem.set('remind', remind); } return render(); }
  if (a === 'fix') { await driver.fix(v); checks = await driver.checks(); return render(); }
  if (a === 'test') { driver.test(); return; }
  if (a === 'check') { layers = layers.filter(x => x.k !== 'menu'); checks = await driver.checks(); return openLayer({ k: 'check' }); }
  if (a === 'start') return start();
  if (a === 'menu') return openLayer({ k: 'menu' });
  if (a === 'lang') { lang = lang === 'ne' ? 'en' : 'ne'; mem.set('lang', lang); document.documentElement.lang = lang; driver.lang && driver.lang(lang); map && map.lang(lang); layers = layers.filter(x => x.k !== 'menu'); return render(); }
  if (a === 'sos') { layers = layers.filter(x => x.k !== 'menu'); return openLayer({ k: 'dlg', d: 'sos' }); }
  if (a === 'about') { layers = layers.filter(x => x.k !== 'menu'); return openLayer({ k: 'dlg', d: 'about' }); }
  if (a === 'card') { layers = layers.filter(x => x.k !== 'menu'); return openLayer({ k: 'card' }); }
  if (a === 'call') { driver.call ? driver.call(v) : location.href = 'tel:' + v; return; }
  if (a === 'tell') { layers = layers.filter(x => x.k !== 'menu'); const s = st; if (s && s.lat != null) driver.share(t('msg', Math.max(1, Math.round(s.eta)), nm(s.dest, 1), Math.round(s.km)) + ' https://maps.google.com/?q=' + s.lat.toFixed(5) + ',' + s.lon.toFixed(5)); return render(); }
  if (a === 'end') { layers = layers.filter(x => x.k !== 'menu'); if (v === 'now') return finish(); return openLayer({ k: 'dlg', d: 'end' }); }
  if (a === 'endok') { layers = []; return finish(); }
  if (a === 'swap') return openLayer({ k: 'dlg', d: 'swap' });
  if (a === 'swapok') { const d = sel, s = st; layers = []; sel = null; driver.stop(); dest = d; await driver.start({ dest: remember(d), lead: s.lead, big: true, lang, remind: s.remind !== false }); framed = ''; return render(); }
  if (a === 'all') { allStops = !allStops; return render(); }
  if (a === 'tick') { ticks[v] = !ticks[v]; return render(); }
  if (a === 'savehere' && here) { const p = closest(here.lat, here.lon), d = { lat: here.lat, lon: here.lon, en: W.mine[0].replace('{0}', p.en), ne: W.mine[1].replace('{0}', p.ne) }; mine = [d, ...mine].slice(0, 4); mem.set('mine', mine); toast(t('saved_t')); return render(); }
  if (a === 'whole') { const r = map.data.route; if (r) { map.follow = false; follow = false; map.fit(r.concat(map.data.dest ? [[map.data.dest.lat, map.data.dest.lon]] : []), 450); } return render(); }
  if (a === 'mefab') { const y = map.data.you; if (trip()) { follow = true; map.follow = true; } if (y) map.center(y.lat, y.lon, Math.max(map.zoom(), trip() ? 4.5 : 6), 450); else driver.locate && driver.locate(); return render(); }
}
function choose(d) {
  const fromSearch = layers.some(x => x.k === 'search'); layers = []; q = ''; sel = null; dest = d; big = true; trailKey = '';
  if (!fromSearch) push(); stack = ['home', 'setup']; framed = '';
  driver.checks().then(c => { checks = c; if (c.some(x => !x.ok)) open.check = true; render(); }); render();
}
async function start() { const d = remember(dest); allStops = false; ticks = {}; sel = null; await driver.start({ dest: d, lead, big, lang, remind }); stack = ['home']; layers = []; framed = ''; render(); }
function finish() { driver.stop(); sel = null; layers = []; stack = ['home']; dest = null; framed = ''; render(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; act(b.dataset.a, b.dataset.v, b); });
document.addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value; drawHits(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') goBack(); if (e.key === 'Enter' && e.target.id === 'q') { const f = $('hits').querySelector('[data-a="choose"]'); f && f.click(); } });
// hold to stop the alarm
let holding = 0; const release = () => { const h = document.querySelector('.hold'); if (h) h.classList.remove('on'); clearTimeout(holding); holding = 0; };
document.addEventListener('pointerdown', e => { const h = e.target.closest('.hold'); if (!h) return; e.preventDefault(); h.classList.add('on'); holding = setTimeout(() => { holding = 0; driver.ack(); ticks = {}; render(); }, 1500); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, release);
document.addEventListener('contextmenu', e => { if (e.target.closest('.hold,#map')) e.preventDefault(); });
// the sheet: tap or drag the handle to make it taller or shorter
{ const g = $('grab'), sh = $('sheet'); let y0 = null; g.addEventListener('pointerdown', e => { y0 = e.clientY; g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointerup', e => { if (y0 === null) return; const dy = e.clientY - y0; y0 = null; if (Math.abs(dy) < 8) sh.classList.toggle('high'); else sh.classList.toggle('high', dy < 0); });
  new ResizeObserver(layout).observe(sh); addEventListener('resize', layout); }

/* ---------- start ---------- */
window.DhukkaUI = { render, draw: render, net, P, mem, t, nm, setHere(h) { const first = !here; here = h; if (first) framed = ''; render(); }, refreshChecks: async () => { checks = await driver.checks(); render(); } };
driver = window.DhukkaDriver(window.DhukkaUI);
map = window.DhukkaMap($('map'), { net, geo: GEO, more: M, me: $('me'),
  onTap(hit, la, lo) { if (trip() === 'ring') return; if (!hit) { if (sel) { sel = null; render(); } return; } sel = hit.kind === 'visit' ? visit(hit.i) : hit.kind === 'stop' ? stop(hit.i) : town(hit.i); if ($('sheet').classList.contains('high')) $('sheet').classList.remove('high'); render(); },
  onLong(la, lo) { if (trip()) return; const p = closest(la, lo); sel = { lat: la, lon: lo, en: W.pin[0].replace('{0}', p.en), ne: W.pin[1].replace('{0}', p.ne) }; navigator.vibrate && navigator.vibrate(30); render(); },
  onFollow(on) { follow = on; render(); } });
map.lang(lang); document.documentElement.lang = lang; driver.lang && driver.lang(lang);
driver.checks().then(c => { checks = c; render(); });
layout(); render(); setInterval(render, 1000);
}
