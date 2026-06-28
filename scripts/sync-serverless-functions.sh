#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cp "$ROOT_DIR/backend/server.js" "$ROOT_DIR/functions/server.js"
echo "Synced backend/server.js -> functions/server.js"
