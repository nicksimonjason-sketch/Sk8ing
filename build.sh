#!/usr/bin/env bash
# Gera o APK assinado sem Gradle. Requer JDK 17+ e Android SDK (platform 35, build-tools 35).
set -euo pipefail
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-/root/android-sdk}"; BT="$SDK/build-tools/35.0.0"; JAR="$SDK/platforms/android-35/android.jar"
VC="${VERSION_CODE:-4}"; VN="${VERSION_NAME:-1.3}"
KEY="${KEYSTORE:-chave-assinatura.jks}"; PASS="${KEYSTORE_PASS:-espacoskate}"
rm -rf build; mkdir -p build/{gen,classes,dex}
"$BT/aapt2" compile --dir app/res -o build/res.zip
"$BT/aapt2" link -o build/base.apk -I "$JAR" --manifest app/AndroidManifest.xml -A app/assets --java build/gen \
  --min-sdk-version 26 --target-sdk-version 35 --version-code "$VC" --version-name "$VN" build/res.zip
javac -nowarn -Xlint:-options -source 11 -target 11 -encoding UTF-8 -cp "$JAR" -d build/classes $(find app/src build/gen -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$JAR" --output build/dex $(find build/classes -name '*.class')
(cd build/dex && zip -q ../base.apk classes.dex)
"$BT/zipalign" -f 4 build/base.apk build/alinhado.apk
[ -f "$KEY" ] || keytool -genkeypair -keystore "$KEY" -storepass "$PASS" -alias app -keyalg RSA -keysize 2048 -validity 10950 -dname "CN=Espaco Skate"
"$BT/apksigner" sign --ks "$KEY" --ks-pass "pass:$PASS" --out Sk8ing.apk build/alinhado.apk
"$BT/apksigner" verify --verbose Sk8ing.apk | head -4
ls -lh Sk8ing.apk
