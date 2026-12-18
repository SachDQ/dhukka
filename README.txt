Dhukka: sleep on the night bus, wake before your stop.

web/      the screens (ui.js), the offline map (map.js) and the alarm rules (engine.js). Open web/index.html in a browser to try it.
          data.js: 158 towns and 164 roads. places.js: about 1,000 small stops and villages, and 150 places to visit.
          geo.js: Nepal's outline, big rivers and lakes for the map. icons.js: the icons.
shared/   roads.txt, the same roads for the Android service. Made by tools/make_data.py.
android/  the Android app. It shows web/ and runs the alarm in TripService.java with the screen off.
site/     the landing page.
tests/    sim.js (simulated night buses), parity.sh (web and Android rules agree), fake_android/ (the real service on a computer).
tools/    build_apk.sh makes dist/Dhukka.apk. GitHub does this on every push.
          make_data.py rebuilds the roads from tools/roads/. make_stops.py rebuilds places.js (see the top of the file for the data).
          make_geo.py rebuilds geo.js from Natural Earth files.

How the alarm wakes you: the main alarm at the time you chose (10 to 45 minutes before the stop), then, if reminders are on,
a chime at about 7 and 5 minutes, and the alarm again at about 2 minutes ("your stop is next"). The 2-minute alarm always rings.

No GitHub? Open the android folder in Android Studio, plug in a phone and press Run.

android/test-signing.jks signs test builds only, and anyone can read it here. Before strangers install the app, make a private key:
  keytool -genkeypair -keystore dhukka.jks -alias dhukka -keyalg RSA -keysize 3072 -validity 10000
Keep dhukka.jks somewhere safe, never in this repository. Put its base64 text in the repository secret SIGNING_KEY and its
password in SIGNING_PASS, and the next build uses it. People who had the test build must uninstall it once.

Data and parts made by others:
  Roads, towns and small stops (c) OpenStreetMap contributors, ODbL. Small stops came through OSMNames (2017) plus names checked by hand.
  Places to visit: Wikidata, CC0. Outline, rivers and lakes: Natural Earth, public domain.
  Icons: Material Symbols by Google, Apache License 2.0 (web/LICENSE-icons.txt).
  Fonts Baloo 2 and Mukta by Ek Type, SIL Open Font License (web/fonts/OFL-*.txt).
