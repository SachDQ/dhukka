Dhukka: sleep on the night bus, wake before your stop.

web/      the screens and the alarm rules (engine.js). Open web/index.html in a browser to try it.
shared/   roads.txt, Nepal's bus roads: 158 places, 164 roads. Made by tools/make_data.py.
android/  the Android app. It shows web/ and runs the alarm in TripService.java with the screen off.
site/     the landing page.
tests/    sim.js (simulated night buses), parity.sh (web and Android rules agree), fake_android/ (the real service on a computer).
tools/    build_apk.sh makes dist/Dhukka.apk. GitHub does this on every push. make_data.py rebuilds the roads from tools/roads/.

No GitHub? Open the android folder in Android Studio, plug in a phone and press Run.

android/test-signing.jks signs test builds only, and anyone can read it here. Before strangers install the app, make a private key:
  keytool -genkeypair -keystore dhukka.jks -alias dhukka -keyalg RSA -keysize 3072 -validity 10000
Keep dhukka.jks somewhere safe, never in this repository. Put its base64 text in the repository secret SIGNING_KEY and its
password in SIGNING_PASS, and the next build uses it. People who had the test build must uninstall it once.
Road data (c) OpenStreetMap contributors, ODbL. Fonts Baloo 2 and Mukta by Ek Type, SIL Open Font License (web/fonts/OFL-*.txt).
