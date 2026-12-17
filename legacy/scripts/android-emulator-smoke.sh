#!/usr/bin/env bash
set -euo pipefail
project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
serial="${ANDROID_SERIAL:-${1:-emulator-5554}}"
if [[ "$serial" != emulator-* ]]; then
  echo "This entry point only accepts an emulator serial." >&2; exit 2
fi
ANDROID_SERIAL="$serial" bash "$project_dir/scripts/android-device-run.sh"
cd "$project_dir"
python3 scripts/android-visual-smoke.py --serial "$serial"
