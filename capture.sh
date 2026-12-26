#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

: "${CAPTURE_URL:?Set CAPTURE_URL to the preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR for screenshots}"

run_timed() {
  /usr/bin/time -p "$@"
}

mkdir_status=0
run_timed mkdir -p "$CAPTURE_DIR" || mkdir_status=$?
if [[ "$mkdir_status" -ne 0 ]]; then
  echo "Could not create capture directory: $CAPTURE_DIR" >&2
  exit 1
fi

export CAPTURE_READY_SELECTOR="#game canvas"
export CAPTURE_AUTO_START="true"
export CAPTURE_STRICT="1"

if [[ -z "${RUNTIME_DIR:-}" ]]; then
  echo "RUNTIME_DIR is not set; browser infrastructure is unavailable." >&2
  exit 75
fi

set +e
run_timed node "$RUNTIME_DIR/scripts/default-capture.mjs"
status=$?
set -e

if [[ "$status" -ne 0 ]]; then
  exit "$status"
fi

for image in final-desktop.png final-mobile.png; do
  if [[ ! -s "$CAPTURE_DIR/$image" ]]; then
    echo "Capture rendering defect: missing or empty $CAPTURE_DIR/$image" >&2
    exit 1
  fi
done

printf 'Captured desktop and mobile views in %s\n' "$CAPTURE_DIR"
