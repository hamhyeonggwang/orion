"""ORiON Agent Router (#7) — FastAPI.

웹앱(#10)의 명령을 받아 LLM 계층(#8)으로 의도 분류하고,
결과를 SQLite(#9)에 기록한 뒤 모듈 키를 돌려준다.
슬라이스 A의 단일 진입점.
"""

from __future__ import annotations

import os
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel

import db
import llm
import rag

# 인터넷 노출(터널) 시 인증용 PIN. 비어 있으면(로컬) 검증하지 않음.
ORION_PIN = os.environ.get("ORION_PIN", "")


class CommandIn(BaseModel):
    text: str
    context: Optional[str] = None


class CommandOut(BaseModel):
    module: Optional[str]
    reply: str
    source: str
    model: Optional[str] = None
    logId: int
    hits: list[dict] = []  # RESEARCH일 때 vault 의미검색 결과


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init()
    yield


app = FastAPI(title="ORiON Agent Router", version="0.1.0", lifespan=lifespan)


# PIN 인증 — ORION_PIN이 설정돼 있으면 /health 외 모든 요청에 헤더를 요구.
# (CORS preflight인 OPTIONS는 통과시켜 브라우저 사전요청이 막히지 않게 한다)
@app.middleware("http")
async def pin_guard(request: Request, call_next):
    if (
        ORION_PIN
        and request.method != "OPTIONS"
        and request.url.path != "/health"
    ):
        if request.headers.get("x-orion-pin") != ORION_PIN:
            return JSONResponse({"detail": "unauthorized"}, status_code=401)
    return await call_next(request)


# 로컬 dev + Vercel(*.vercel.app) 허용. PIN으로 보호되므로 origin은 넉넉히.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict:
    return {"ok": True, "model": llm.OLLAMA_MODEL}


@app.post("/command", response_model=CommandOut)
async def command(cmd: CommandIn) -> CommandOut:
    result = await llm.classify(cmd.text)

    # RESEARCH면 OTwiki RAG로 vault 의미검색 (실패 시 빈 리스트 → 폴백)
    hits: list[dict] = []
    if result["module"] == "RESEARCH":
        hits = await rag.search(cmd.text)

    log_id = db.log_command(
        text=cmd.text,
        module=result["module"],
        reply=result.get("reply", ""),
        source=result["source"],
    )
    return CommandOut(
        module=result["module"],
        reply=result.get("reply", ""),
        source=result["source"],
        model=result.get("model"),
        logId=log_id,
        hits=hits,
    )


class AnswerIn(BaseModel):
    text: str
    model: Optional[str] = None  # None/"auto"면 백엔드가 자동 선택


@app.get("/models")
async def models() -> dict:
    """답변 모델 카탈로그 (프론트 셀렉터용)."""
    return {"models": rag.ANSWER_MODELS, "default": rag.DEFAULT_MODEL}


@app.post("/answer")
async def answer(req: AnswerIn) -> dict:
    """RESEARCH 후속(비스트리밍) — vault 근거 LLM 답변 + 출처 hits + 사용 모델."""
    return await rag.answer(req.text, model=req.model)


@app.post("/answer/stream")
async def answer_stream(req: AnswerIn) -> StreamingResponse:
    """RESEARCH 후속(스트리밍) — 토큰을 SSE로 흘린다. 첫 이벤트는 사용 모델."""
    return StreamingResponse(
        rag.stream_answer(req.text, model=req.model),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


class NoteIn(BaseModel):
    title: str = ""
    content: str


@app.post("/note")
async def note(req: NoteIn) -> dict:
    """NOTE 후속 — vault에 노트 저장. (직전 RESEARCH 내용을 기록)"""
    return await rag.create_note(req.title, req.content)


@app.get("/recent")
async def recent(limit: int = 20) -> dict:
    return {"commands": db.recent(limit)}
