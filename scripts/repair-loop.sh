#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT="$(cd "${SCRIPT_DIR}/.." && pwd)"
LOG="${PROJECT}/meta/repair-log.md"
INTERVAL=600  # 10 minutes between runs
MAX_RUNS=50

cd "$PROJECT"

mkdir -p "$PROJECT/meta"

echo "# Codex Repair Log" > "$LOG"
echo "" >> "$LOG"
echo "Started: $(date '+%Y-%m-%d %H:%M:%S %Z')" >> "$LOG"
echo "" >> "$LOG"

for i in $(seq 1 $MAX_RUNS); do
  echo "--- Run $i ---"
  echo "## Run $i — $(date '+%H:%M:%S %Z')" >> "$LOG"
  echo "" >> "$LOG"

  # Quick snapshot
  BEFORE=$(npx vitest run 2>&1 | grep -E "Tests|Test Files" | tail -2 || true)
  echo "**Before:** $BEFORE" >> "$LOG"

  # Let Codex loose
  PROMPT="You are maintaining a React/TypeScript dashboard app. Run the test suite with 'npx vitest run' and fix as many failing tests as you can. Read the failing test files and their source components, understand the intent, and fix whatever is wrong — source code, test code, or both. After fixing, run the tests again to verify. If all tests pass, look for code quality improvements: unused imports, type safety, dead code, performance. Ship clean code."

  echo "Launching Codex (run $i)..."
  codex exec --full-auto "$PROMPT" 2>&1 || true

  # Snapshot after
  AFTER=$(npx vitest run 2>&1 | grep -E "Tests|Test Files" | tail -2 || true)
  echo "**After:** $AFTER" >> "$LOG"
  echo "" >> "$LOG"

  # Commit if changes
  if ! git diff --quiet 2>/dev/null || ! git diff --cached --quiet 2>/dev/null; then
    git add -A
    git commit -m "repair(codex): run $i" 2>&1
    CHANGED=$(git diff --stat HEAD~1 2>/dev/null | tail -1 || echo "unknown")
    echo "**Committed:** $CHANGED" >> "$LOG"
  else
    echo "**Committed:** No changes" >> "$LOG"
  fi

  echo "---" >> "$LOG"
  echo "" >> "$LOG"

  # Wake every 5 runs
  if [ $((i % 5)) -eq 0 ]; then
    openclaw gateway wake --text "Codex repair run $i done. $AFTER" --mode now 2>/dev/null || true
  fi

  echo "Run $i complete. Sleeping ${INTERVAL}s..."
  sleep "$INTERVAL"
done

openclaw gateway wake --text "Codex repair loop finished. Check meta/repair-log.md" --mode now 2>/dev/null || true
