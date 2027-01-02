#!/bin/bash
# test-apk.sh <apk>: the signed app as people get it is installed, opened, killed and opened again. The release build
# allows no debugger, so this looks from the outside; what the app can do is tested on the debug build (test-android.mjs).
set -euo pipefail
adb install -r "$1"
adb shell settings put global hide_error_dialogs 1
adb logcat -c
buka() {
  adb shell am start -W -n "$(adb shell cmd package resolve-activity --brief app.kinotura | tail -1 | tr -d '\r')" | grep -E 'Status|TotalTime'
  sleep "$1"
  adb shell pidof app.kinotura > /dev/null || { echo "GAGAL aplikasinya tidak jalan"; adb logcat -d -b crash | tail -30; exit 1; }
  adb shell dumpsys activity activities | grep -m1 -E 'ResumedActivity.*app\.kinotura' || { echo "GAGAL aplikasinya tidak di depan"; exit 1; }
}
buka 20
adb exec-out screencap -p > layar.png
adb shell am force-stop app.kinotura
buka 8
adb install -r "$1" > /dev/null
buka 8
if adb logcat -d -b crash | grep -q app.kinotura; then echo "GAGAL mogok"; adb logcat -d -b crash | tail -30; exit 1; fi
if adb logcat -d | grep 'ANR in app.kinotura'; then echo "GAGAL macet"; exit 1; fi
adb shell dumpsys package app.kinotura | grep -m2 -E 'versionName|versionCode'
pip install --quiet --break-system-packages pillow
python3 -c "
import base64,io
from PIL import Image
im=Image.open('layar.png').convert('RGB'); im=im.resize((360,round(im.height*360/im.width))); b=io.BytesIO(); im.save(b,'JPEG',quality=60); print('GAMBAR layar.png',base64.b64encode(b.getvalue()).decode())"
echo "OK   terpasang, terbuka, terbuka lagi sesudah dimatikan dan dipasang ulang"
