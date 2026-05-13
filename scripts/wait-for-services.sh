#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# wait-for-services.sh
# Wait until a URL returns HTTP 200, with a configurable timeout.
# Usage: ./wait-for-services.sh <url> <timeout_seconds>
# Example: ./wait-for-services.sh http://localhost:4000/api/v1/health 60
# ─────────────────────────────────────────────────────────────────────────────

set -e

URL=${1:?Usage: $0 <url> <timeout_seconds>}
TIMEOUT=${2:-60}
INTERVAL=3
ELAPSED=0

echo "⏳ Waiting for $URL to be healthy (timeout: ${TIMEOUT}s)..."

until curl -sf "$URL" > /dev/null 2>&1; do
  if [ $ELAPSED -ge $TIMEOUT ]; then
    echo "❌ Timeout after ${TIMEOUT}s waiting for $URL"
    exit 1
  fi

  echo "  ... not ready yet (${ELAPSED}s elapsed)"
  sleep $INTERVAL
  ELAPSED=$((ELAPSED + INTERVAL))
done

echo "✅ $URL is healthy (after ${ELAPSED}s)"
