# ORiON — Personal AI OS 아키텍처 & 로드맵

> 목적: 현재의 ORION 데모(웹앱)를 **상시 구동되는 개인 AI 운영체제**로 확장한다.
> 이 문서는 그 구상의 단일 출처(SSOT)다. 작업 전 반드시 여기서 결정·계약을 가져온다.

---

## 1. 한 줄 요약

지금의 ORION은 아래 10계층 중 **#10 (Web App UI) 한 칸**이다.
사용자가 명령하면 그 정문(#10)이 나머지 계층(#1~#9)을 불러 실제 일을 시킨다.
데모는 그대로 두고, 실제 모드(`?real=1`)에서만 백엔드에 연결한다.

---

## 2. 10계층 스택 ↔ 현재 매핑

| # | 역할 | 도구 | 현재 상태 |
|---|------|------|-----------|
| 1 | 지식 저장소 (Knowledge Base) | Obsidian | 미구축 |
| 2 | AI 개발 환경 | Claude Code | 사용 중 (빌드 타임, 런타임 아님) |
| 3 | AI 실행 서버 | Docker + Hermes | Docker 설치됨 · Hermes 미배치 |
| 4 | 워크플로우 자동화 | n8n | 미구축 |
| 5 | 장기 기억 (Memory) | Obsidian Vault | 미구축 (#1과 동일 vault) |
| 6 | MCP 허브 | Filesystem / Obsidian / GitHub / Google Workspace | **OTwiki RAG에 HTTP 연동 — vault 검색·답변·쓰기 (슬라이스 B) · 정식 MCP는 추후** |
| 7 | ORiON Agent Router | FastAPI | **구현·검증 완료 (슬라이스 A)** |
| 8 | LLM 계층 | Hermes + Claude + GPT | **hermes3 분류 + Claude 답변(AUTO/수동 모델 선택)** · GPT 추후 |
| 9 | 데이터베이스 | SQLite 또는 PostgreSQL | **SQLite 명령 로그 구현·검증** |
| 10 | 사용자 인터페이스 | ORiON Web App | **구현·배포 완료** (Next.js) |

---

## 3. 목표 아키텍처 (데이터 흐름)

```
[#10] ORiON Web App (Next.js)
        │  HTTP (POST /command)   ※ 실제 모드 ?real=1 에서만
        ▼
[#7]  ORiON Agent Router (FastAPI)
        ├──▶ [#8] LLM 계층        Hermes(로컬) · Claude · GPT
        │         └ [#3] Hermes 서빙 = Ollama(Mac) / Docker(리눅스+GPU)
        ├──▶ [#6] MCP 허브         Filesystem · Obsidian · GitHub · Google
        │         └ [#1/#5] Obsidian Vault (지식 + 장기기억)
        ├──▶ [#4] n8n             스케줄·트리거·외부 연동 자동화
        └──▶ [#9] DB              SQLite → (승격) PostgreSQL + pgvector
```

- `lib/commandRouter.ts`(클라이언트 키워드 매칭)는 **데모 폴백**으로 남고,
  실제 의도 분류는 #7 라우터가 #8 LLM으로 수행한다.

---

## 4. 확정 결정

| 항목 | 결정 | 이유 |
|------|------|------|
| 실행 위치 | **이 Mac 로컬** | 개인 용도엔 충분. 상시 구동은 Mac을 켜둬야 함 |
| 로컬 LLM(Hermes) | **Nous Hermes**, Ollama로 구동 | macOS Docker는 GPU 불가 → Ollama 네이티브(Metal) |
| 시작 범위 | **수직 슬라이스 1개** | 한 번에 10개는 무너짐. 왕복 골격부터 |
| 데모 보존 | 유지 (`?real=1` 분기) | 학술대회 데모를 깨지 않는다 (CLAUDE.md 원칙) |

### ⚠️ 알아둘 함정
- **macOS Docker = GPU 불가.** Hermes를 Docker 안에 넣으면 CPU-only로 느림.
  → 로컬 LLM은 Ollama로, Docker는 n8n·FastAPI·Postgres 등 비-GPU 서비스용.
- 진짜 GPU 서빙이 필요해지면 별도 리눅스+GPU 박스로 #3을 이전.

---

## 5. 환경 현황 (2026-06-14 기준)

| 도구 | 상태 |
|------|------|
| Python | 3.13.9 · venv 사용 가능 |
| Ollama | 0.30.8 가동 중 (`:11434` 200) |
| 보유 모델 | `qwen3:8b`, `qwen2.5:7b`, `nomic-embed-text`, `llama2`, `hermes3` |
| Hermes 모델 | **보유** (`hermes3:latest` 4.7GB · Ollama/Metal · 한국어 응답 확인) |
| Docker | 28.3.2 설치됨 |
| ANTHROPIC_API_KEY | **없음** (Claude 사용 시 필요) |
| 임베딩(RAG용) | `nomic-embed-text` 보유 → #6 vault 검색에 재사용 |

> 결론: 키 없이 **로컬 모델(`qwen3:8b` 또는 `hermes3`)로 슬라이스 A 즉시** 시작 가능.
> #8을 provider 추상화로 만들어 모델 선택을 한 줄로 교체(추후 Claude/GPT 추가).

---

## 6. 로드맵 (수직 슬라이스 → 확장)

- **A. 백엔드 골격** *(완료 2026-06-14)* — FastAPI 라우터(#7) + SQLite(#9) + Ollama
  `hermes3`(#8), 웹앱 `?real=1`로 연결해 명령을 LLM 라우팅으로 왕복.
- **B. 지식·기억** *(검색+답변+쓰기 완료 2026-06-14)* — OTwiki RAG(#6→#1/#5)에 HTTP 연동.
  RESEARCH → vault 의미검색(즉시)+LLM 답변(후속) · NOTE → 직전 답변을 vault에 저장 + 즉시 인덱싱(기억 루프).
- **C. 로컬 LLM 정식화** — `hermes3` 도입 완료(#8) · 모델 라우팅(싼 로컬 ↔ Claude/GPT)은 추후.
- **D. 자동화·패키징** — n8n(#4) + 전체 `docker-compose`로 한 번에 기동.

---

## 7. 슬라이스 A — 상세 설계

### 목표
웹앱 → FastAPI → Ollama(qwen3:8b) → SQLite → 웹앱.
키워드가 아니라 **LLM이 의도를 분류**하고, 모든 명령이 **DB에 기록**됨을 증명.

### API 계약
```
POST /command
  req:  { "text": string, "context"?: string }
  res:  { "module": "CLINIC|RESEARCH|SCHEDULE|NOTE"|null,
          "reply": string, "source": "llm"|"fallback",
          "model"?: string, "logId": number }

GET /health   → { ok, model }
GET /recent   → { commands: [...] }   # SQLite 로그 확인용
```
- `module`이 `DISMISS`면 해제, `null`이면 미인식.
- 모델 실패 시 `source:"fallback"`로 키워드 라우팅(무대 안정성).

### 파일 (server/)  *— 실행·검증 완료*
| 파일 | 책임 |
|------|------|
| `server/main.py` | FastAPI 앱 · `/command` `/health` `/recent` · CORS |
| `server/llm.py` | #8 provider 추상화 (hermes3 분류 + 키워드 폴백 · 상태문구는 `status_for()`로 결정적 생성) |
| `server/db.py` | #9 SQLite 명령 로그 (`commands` 테이블) |
| `server/requirements.txt` | fastapi · uvicorn · httpx |
| `server/.venv` | 파이썬 가상환경 (의존성 설치 완료) |

### 프론트 연결 (완료)
- `lib/orionClient.ts`: `?real=1`일 때 `POST /command` 호출, 실패 시 `null` → 로컬 폴백.
- `app/page.tsx`: `realMode`면 백엔드 결과로 소환/해제, 도달 실패 시 로컬 `route()` 폴백.
- 상태줄에 `source`+모델(`CLINIC · LLM·hermes3`) 노출해 "실제로 LLM이 라우팅함"을 시연.

### 실행 방법 (검증됨)
```bash
# 백엔드 (cwd 무관하게 절대 경로 권장)
server/.venv/bin/uvicorn main:app --app-dir server --port 8000
# 프론트
npm run dev          # http://localhost:3000/?real=1
```

---

## 7b. 슬라이스 B — 지식·기억 (검색)

### 목표
RESEARCH 명령 → OTwiki vault 의미검색(즉시) + LLM 답변(후속) → 모듈 카드에 표시.
"실제 지식 베이스에서 검색해 근거 기반으로 답한다"를 증명.

### 구성 (느슨한 결합 · 검색/답변 2단)
```
ORION 웹앱 → ORION 백엔드(:8000) ─[RESEARCH]─▶ OTwiki RAG(:8001) POST /api/search   (빠름)
                                  ◀── hits ──┘  → 카드 즉시 표시
            → (후속) POST /answer ─────────▶ OTwiki RAG POST /api/answer            (느림, 검색+생성)
                                  ◀ {answer,hits} ┘  → 카드 상단에 답변 표시
```
- OTwiki RAG는 기존 자산(`~/Documents/otwiki/OTwiki/rag`, ChromaDB+Ollama) 재사용.
  포트 충돌 회피 위해 **8001**로 기동. `POST /api/search`(검색) · `POST /api/answer`(검색+생성) 추가.
- ORION은 `server/rag.py`(httpx)로 호출. RAG 부재·실패 시 빈 hits/answer → 무대 안정.
- 검색은 즉시(<1s) 카드를 띄우고, 답변은 후속 호출로 채워 "분석 중…" 로딩을 보여줌.
- ⚠️ 로컬 답변 생성이 이 Mac에선 느림(~60s, qwen2.5:7b). **`ORION_RAG_MODEL` 환경변수로
  답변 모델 교체 예정** (빠른 모델 또는 Claude). 검색만으로도 데모는 성립.

### 파일
| 파일 | 책임 |
|------|------|
| `OTwiki/rag/server.py` | `POST /api/search`(검색) · `POST /api/answer`(검색+생성) 추가 |
| `OTwiki/rag/generator.py` | provider 분기: `claude-*`→Anthropic 스트리밍, 그 외→Ollama(`num_predict`) |
| `server/rag.py` | RAG 클라이언트 `search()`·`answer(model)` · `ANSWER_MODELS`·`resolve_model()`(AUTO) |
| `server/main.py` | `rag.search()`→`hits` · `POST /answer`·`/answer/stream`(SSE) · `POST /note` · `GET /models` |
| `lib/orionClient.ts` | `RagHit`·`AnswerResult`·`ModelInfo` · `requestAnswer(model)`·`listModels()` |
| `components/ModelSelector.tsx` | 우측 상단 모델 칩 셀렉터 (AUTO/Opus/Sonnet/Haiku/Local) |
| `components/modules/ResearchModule.tsx` | 답변/로딩 + 사용 모델(`⟢`) + 검색결과(출처) |
| `components/SummonLayer.tsx` | `hits`·`answer`·`answerLoading`·`modelLabel`를 RESEARCH로 전달 |
| `app/page.tsx` | 검색 즉시 소환 + 답변 후속 호출 + 모델 선택 상태(localStorage) |

### 실행 방법 (검증됨)
```bash
# 백엔드 둘 다 한 번에 (RAG :8001 + Agent Router :8000, 키 자동 로드, Ctrl-C로 종료)
./scripts/dev-backend.sh
# 프론트
npm run dev   # http://localhost:3000/?real=1
```
> Claude 답변은 `ANTHROPIC_API_KEY`(~/.zshrc)가 필요. 없으면 로컬 모델로 폴백되며
> `ORION_RAG_MODEL=qwen2.5:7b`로 띄우면 키 없이도 동작.
> 검증: "ICF 활동과 참여란?" → 카드에 vault 4건 즉시 표시(p.210 등) → "답변 생성 중…"
> → vault 근거 한국어 답변(ICF 정의·코드화 규칙) 표시 확인 (2026-06-14).
> 답변 생성 ~60s(로컬 qwen2.5:7b) → 모델 교체 시 단축 예정.

---

## 8. 미해결 / 다음 결정

- [x] 슬라이스 A 실행·검증 (uvicorn → `/command` 6/6 분류 정확 → 웹앱 `?real=1` 왕복·해제, 상태줄 `LLM·hermes3` 노출 확인 · 2026-06-14)
- [x] `hermes3` vs `qwen3:8b` → **hermes3 채택** (tool-use/JSON 분류 안정성, qwen3 thinking 누수 회피 · 2026-06-14)
- [x] RAG **답변 생성**(generator 연동, 검색/답변 2단) 완료 · 2026-06-14
- [x] **Claude API 답변 + 모델 선택** 완료 · 2026-06-14 — generator provider 분기(claude→Anthropic,
      그 외→Ollama), `/models`·`/answer`로 AUTO(질문 복잡도 자동) / 수동(Opus·Sonnet·Haiku·Local) 선택,
      우측 상단 셀렉터 + localStorage 저장 + 카드에 사용 모델 표시. `ANTHROPIC_API_KEY` 필요(~/.zshrc).
- [x] vault **쓰기**(NOTE→노트 생성) 완료 · 2026-06-14 — NOTE 명령이 직전 RESEARCH 답변을
      `00_Inbox/`에 `.md`로 저장(frontmatter `source: ORION`). 읽기·답변·쓰기 닫힘.
- [x] 두 백엔드 동시 기동 — `scripts/dev-backend.sh` (RAG :8001 + Agent Router :8000,
      `~/.zshrc`에서 `ANTHROPIC_API_KEY` 자동 로드, Ctrl-C로 둘 다 종료) · 2026-06-14
- [ ] Claude/GPT 키 확보 시 #8 모델 라우팅 정책 (로컬 우선 vs 난이도 기반)
- [x] Obsidian Vault 경로·구조 (#1/#5) — **`~/Documents/otwiki/OTwiki`** (OTwiki).
      이미 완성된 RAG 보유: `rag/`(ChromaDB+Ollama+FastAPI) · 컬렉션 `otwiki` **334청크**
      (ICF 310·MOC 7·Research 6·OT 5·AI_sLLM 5) · 임베딩 `nomic-embed-text` · 생성 `qwen2.5:7b`.
      점검 통과(검색·생성 호출 가능, 2026-06-14). ⚠️ 기존 RAG 서버 포트 8000 = ORION과 충돌 → 통합 시 분리.
- [ ] 상시 구동 방식 (launchd/pm2로 Mac 부팅 시 자동 기동할지)

---

## 9. 원칙 (불변)

1. **데모를 깨지 않는다.** 실제 모드는 `?real=1` 뒤에. 기본은 항상 목 데이터 데모.
2. **로컬 우선·오프라인 가능.** 무대/네트워크 사고 대비 (DEMO_SCRIPT 안정화 가이드).
3. **한 번에 하나의 슬라이스.** 수직으로 완성하고 옆으로 확장.
4. **보안:** 개인 vault·Google·GitHub를 에이전트에 열 때 인증·권한을 먼저 설계.
