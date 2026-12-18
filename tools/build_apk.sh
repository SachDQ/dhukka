#!/bin/sh
# Builds a signed app file you can install: dist/Dhukka.apk
# Needs a JDK (11 or newer) and the Android SDK. No Gradle and no downloads.
set -eu
cd "$(dirname "$0")/.."
SDK=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}
BT=$(ls -d "$SDK"/build-tools/*/ | grep -E '/[0-9]+\.[0-9]+\.[0-9]+/$' | sort -V | tail -1)
PLAT=$(ls -d "$SDK"/platforms/android-*/ | grep -E 'android-[0-9]+/$' | sort -V | tail -1)
JAR="${PLAT}android.jar"; API=$(basename "$PLAT" | sed 's/android-//'); TARGET=36; [ "$API" -lt 36 ] && TARGET=$API
O=build/apk; M=android/app/src/main; rm -rf "$O"; mkdir -p "$O/assets" "$O/gen" "$O/classes" dist
echo "Using $BT and $JAR (target $TARGET)"
cp -r web/. "$O/assets/"; cp shared/roads.txt "$O/assets/"; rm -f "$O/assets/sw.js"
sed 's/<manifest /<manifest package="com.dhukka.nightbus" /' "$M/AndroidManifest.xml" > "$O/AndroidManifest.xml"
"${BT}aapt2" compile --dir "$M/res" -o "$O/res.zip"
"${BT}aapt2" link -I "$JAR" --manifest "$O/AndroidManifest.xml" -A "$O/assets" --java "$O/gen" --min-sdk-version 24 --target-sdk-version "$TARGET" --version-code "${BUILD_NUMBER:-1}" --version-name "0.1.${BUILD_NUMBER:-1}" -0 wav -o "$O/base.apk" "$O/res.zip"
javac -nowarn -encoding UTF-8 -source 11 -target 11 -classpath "$JAR" -d "$O/classes" $(find "$M/java" "$O/gen" -name '*.java')
"${BT}d8" --release --min-api 24 --lib "$JAR" --output "$O" $(find "$O/classes" -name '*.class')
(cd "$O" && zip -q -j base.apk classes.dex)
"${BT}zipalign" -p -f 4 "$O/base.apk" "$O/aligned.apk"
# SIGNING_KEY (a private key file as base64) and SIGNING_PASS replace the test key, which anyone can read in this repository.
KS=android/test-signing.jks; KP=dhukka-test
if [ -n "${SIGNING_KEY:-}" ]; then KS="$O/private.jks"; KP=$SIGNING_PASS; printf %s "$SIGNING_KEY" | base64 -d > "$KS"; echo "Signing with the private key"; else echo "Signing with the test key"; fi
export KP; "${BT}apksigner" sign --ks "$KS" --ks-pass env:KP --ks-key-alias dhukka --out dist/Dhukka.apk "$O/aligned.apk"
rm -f "$O/private.jks"
"${BT}apksigner" verify --verbose dist/Dhukka.apk | head -5
"${BT}aapt2" dump badging dist/Dhukka.apk | grep -E "^package|targetSdk|launchable"
ls -la dist/Dhukka.apk
