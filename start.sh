#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
OUTPUT_DIR="$PROJECT_DIR/dist"

run_timed() {
  /usr/bin/time -p "$@"
}

run_timed test -d "$PROJECT_DIR"

if [[ -f "$PROJECT_DIR/package.json" ]]; then
  if [[ -f "$PROJECT_DIR/package-lock.json" ]]; then
    run_timed npm ci
  else
    run_timed npm install
  fi
  run_timed npm run build --if-present

  if [[ -f "$OUTPUT_DIR/index.html" ]]; then
    :
  elif [[ -f "$PROJECT_DIR/build/index.html" ]]; then
    OUTPUT_DIR="$PROJECT_DIR/build"
  else
    echo "Build did not create dist/index.html or build/index.html." >&2
    exit 1
  fi
else
  run_timed python3 - "$PROJECT_DIR" "$OUTPUT_DIR" <<'PY'
import shutil
import sys
from pathlib import Path

source = Path(sys.argv[1])
destination = Path(sys.argv[2])
if destination.exists():
    shutil.rmtree(destination)
destination.mkdir(parents=True)
ignored = {'.git', 'node_modules', 'dist', 'build', 'screenshots', '.agents', '.omgithub-runtime', '.opencode-ssh', '.opencode-web'}
for entry in source.iterdir():
    if entry.name in ignored or entry.name.startswith('.'):
        continue
    target = destination / entry.name
    if entry.is_dir():
        shutil.copytree(entry, target, ignore=shutil.ignore_patterns(*ignored, '*.log', '*.pid'))
    elif entry.name not in {'start.sh', 'capture.sh', 'startup.sh'}:
        shutil.copy2(entry, target)
if not (destination / 'index.html').is_file():
    raise SystemExit('Static build is missing index.html')
PY
fi

export OUTPUT_DIR
run_timed node -e 'const fs=require("node:fs"),path=require("node:path");const project=process.cwd(),temp=process.env.RUNNER_TEMP||"/home/runner/work/_temp",dir=path.resolve(process.env.OUTPUT_DIR);const out=path.join(temp,"omgithub-web","deployment-output.json");fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify({project,directory:dir},null,2)+"\n")'
run_timed test -f "$OUTPUT_DIR/index.html"
run_timed python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$OUTPUT_DIR"
