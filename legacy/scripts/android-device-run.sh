#!/usr/bin/env bash
set -euo pipefail
check_only=false
case "${1:-}" in
  '') ;;
  --check-device) check_only=true ;;
  *) echo "Usage: npm run android:run -- [--check-device]" >&2; exit 2 ;;
esac
project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
sdk_dir="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
adb_bin="$sdk_dir/platform-tools/adb"
serial="${ANDROID_SERIAL:-}"
if [[ -z "$serial" ]]; then
  device_list="$("$adb_bin" devices -l)"
  wireless_devices=()
  while read -r candidate device_state device_details; do
    [[ "$device_state" == device ]] || continue
    [[ "$candidate" != emulator-* && " $device_details" != *" usb:"* ]] || continue
    wireless_devices+=("$candidate")
  done <<< "$device_list"
  case "${#wireless_devices[@]}" in
    0)
      echo "未找到在线的无线真机。请开启无线调试，完成 adb pair / adb connect 后重试。" >&2
      echo "可用 adb devices -l 查看连接；显式指定设备时设置 ANDROID_SERIAL。" >&2
      exit 1 ;;
    1) serial="${wireless_devices[0]}" ;;
    *)
      echo "发现多台无线设备，请用 ANDROID_SERIAL 指定本次调试的设备：" >&2
      printf '  %s\n' "${wireless_devices[@]}" >&2
      exit 1 ;;
  esac
  if [[ "$("$adb_bin" -s "$serial" shell getprop ro.kernel.qemu | tr -d '\r')" == 1 ]]; then
    echo "检测到网络连接的模拟器，请连接无线真机，或用 ANDROID_SERIAL 显式选择设备。" >&2
    exit 1
  fi
fi
if [[ "$("$adb_bin" -s "$serial" get-state)" != device ]]; then
  echo "设备 $serial 尚未就绪，请检查无线连接和调试授权。" >&2
  exit 1
fi
abi="$("$adb_bin" -s "$serial" shell getprop ro.product.cpu.abi | tr -d '\r')"
case "$abi" in
  arm64-v8a) rust_target=aarch64-linux-android ;;
  armeabi-v7a) rust_target=armv7-linux-androideabi ;;
  x86_64) rust_target=x86_64-linux-android ;;
  x86) rust_target=i686-linux-android ;;
  *) echo "Unsupported device ABI: $abi" >&2; exit 1 ;;
esac
printf '调试设备：%s（%s）\n' "$serial" "$abi"
if [[ "$check_only" == true ]]; then exit 0; fi
gradle_bin="${GRADLE:-$(command -v gradle || true)}"
if [[ -z "$gradle_bin" ]]; then
  for candidate in "$HOME"/.gradle/wrapper/dists/gradle-8.9-bin/*/gradle-8.9/bin/gradle; do
    if [[ -x "$candidate" ]]; then gradle_bin="$candidate"; break; fi
  done
fi
if [[ ! -x "$gradle_bin" ]]; then echo "Gradle 8.9 is required. Set GRADLE to its executable." >&2; exit 1; fi
cd "$project_dir"
rustup target add "$rust_target" --toolchain 1.91.0
ANDROID_HOME="$sdk_dir" ANDROID_SDK_ROOT="$sdk_dir" cargo ndk -t "$abi" -o android/app/src/main/jniLibs build -p android_bridge --release --locked
ANDROID_HOME="$sdk_dir" ANDROID_SDK_ROOT="$sdk_dir" "$gradle_bin" -p android "-PmobaAbis=$abi" assembleDebug
"$adb_bin" -s "$serial" install -r android/app/build/outputs/apk/debug/app-debug.apk
"$adb_bin" -s "$serial" shell am start -S -W -n com.originalmoba/.MainActivity
