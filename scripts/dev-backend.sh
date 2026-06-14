#!/usr/bin/env bash
# ORION 백엔드 동시 기동 — OTwiki RAG(:8001) + Agent Router(:8000)
# 사용: ./scripts/dev-backend.sh   (Ctrl-C 한 번으로 둘 다 종료)
#
# 프론트는 별도로:  npm run dev  → http://localhost:3000/?real=1
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RAG_DIR="${ORION_RAG_DIR:-$HOME/Documents/otwiki/OTwiki/rag}"

# Claude 답변용 API 키 로드 (없으면 로컬 모델로만 동작)
# shellcheck disable=SC1090
[ -f "$HOME/.zshrc" ] && source "$HOME/.zshrc" 2>/dev/null || true
if [ -z "${ANTHROPIC_API_KEY:-}" ]; then
  echo "⚠️  ANTHROPIC_API_KEY 없음 — Claude 답변 불가(로컬 모델로 폴백). ~/.zshrc 확인."
fi

pids=()
cleanup() {
  echo
  echo "종료 중..."
  kill "${pids[@]}" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

echo "▶ OTwiki RAG (:8001) — $RAG_DIR"
python3 -m uvicorn server:app --app-dir "$RAG_DIR" --port 8001 &
pids+=($!)

echo "▶ ORION Agent Router (:8000)"
"$ROOT/server/.venv/bin/uvicorn" main:app --app-dir "$ROOT/server" --port 8000 &
pids+=($!)

echo "✔ 백엔드 기동 완료. 프론트: npm run dev → http://localhost:3000/?real=1"
echo "  (Ctrl-C 로 둘 다 종료)"
wait
