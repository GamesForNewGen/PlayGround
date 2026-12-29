#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${PORT:-3000}"
OPENCODE_WEB_DIR="${OPENCODE_WEB_DIR:-${RUNNER_TEMP:-/home/runner/work/_temp}/omgithub-web}"
export PROJECT_DIR PORT OPENCODE_WEB_DIR

cd "$PROJECT_DIR"
/usr/bin/time -p mkdir -p "$PROJECT_DIR/dist" "$OPENCODE_WEB_DIR"
/usr/bin/time -p npm install --no-audit --no-fund
/usr/bin/time -p install -m 0644 "$PROJECT_DIR/index.html" "$PROJECT_DIR/dist/index.html"
/usr/bin/time -p install -m 0644 "$PROJECT_DIR/manifest.json" "$PROJECT_DIR/dist/manifest.json"
/usr/bin/time -p node -e 'const fs=require("node:fs"); const path=require("node:path"); const project=process.cwd(); const output={project,directory:path.join(project,"dist")}; fs.writeFileSync(path.join(process.env.OPENCODE_WEB_DIR,"deployment-output.json"), JSON.stringify(output));'
/usr/bin/time -p python3 -c 'import os; p=int(os.environ["PORT"]); from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer; os.chdir(os.path.join(os.environ["PROJECT_DIR"], "dist")); ThreadingHTTPServer(("0.0.0.0", p), SimpleHTTPRequestHandler).serve_forever()'
