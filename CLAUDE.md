# Dhukka: notes for whoever picks this up next (a person, or Claude in a new chat or in Claude Code)

A free app that lets people sleep on Nepal's night buses and wakes them before their stop. Android app and web version,
built and published by GitHub Actions on every push: https://sachdq.github.io/dhukka (APK, web app at /app/).
Brief and demo with the reasoning behind the plan: a private Claude artifact, "Dhukka night bus app".

## How it fits together
- `web/` is every screen, for both platforms. `ui.js` screens, `map.js` offline map (canvas), `engine.js` alarm rules,
  `driver.js` picks one of three drivers: native (Android, `window.DhukkaNative`), web (browser GPS, screen must stay on)
  or demo (simulated bus inside an iframe). Data: `data.js` 158 towns and 164 roads, `places.js` ~1,000 small stops and
  150 places to visit, `geo.js` outline and rivers, `icons.js` Material Symbols.
- `android/` wraps `web/` in a WebView. `TripService.java` runs `TripEngine.java` (a copy of `engine.js`) with the screen off.
- The two rule copies must give the same answer on every GPS fix: `tests/parity.sh 60`. `tests/fake_android/run.sh <android.jar> 45`
  runs the real service code on a computer against stand-ins for Android. `tests/sim.js` simulates night buses.
- Data is rebuilt with `tools/make_data.py` (roads), `tools/make_stops.py` (stops, places to visit), `tools/make_geo.py` (map background).

## Decisions that matter (and why)
- Warn by minutes, not distance: hill roads are 2 to 4 times longer than the straight line.
- Book the alarm with Android first, for the earliest the bus could arrive; every GPS fix only moves it later.
  If GPS or the app dies, it rings early rather than never.
- Alarms: the main one 10 to 45 min before (the rider picks), a chime at about 7 and 5 min (can be switched off),
  the full alarm again at about 2 min ("your stop is next", always on).
- No internet permission, no account, no server. Maps and places are inside the app.
- Every screen has a way back; the Android back button calls `window.dhukkaBack()`. During a trip back only hides the app.
- Small stops come from a 2017 OpenStreetMap copy (OSMNames) plus names checked by hand around Butwal
  (`tools/roads/stops_extra.txt`). Newer stops are missing and most have no Nepali name yet.

## Where things stand (18 Dec 2026)
Version 0.1.3 builds and passes the computer tests. It has not yet run on a real phone or a real bus.

## Next
1. Two Android phones (one Xiaomi, Oppo, Vivo or Realme), the phone check and the 10-second test, then a real bus ride.
2. Lock-screen trip progress (Android 16 `Notification.ProgressStyle`), stops-left counts in reminders, speed warning, road notices.
3. Fresher OpenStreetMap stops with Nepali names.
4. iPhone: a separate Swift app that reuses `web/` in a web view and `engine.js` through JavaScriptCore, with AlarmKit
   (iOS 26) for the alarm and a Live Activity for progress. Needs Xcode on a Mac; sharing it needs the Apple Developer Program.
