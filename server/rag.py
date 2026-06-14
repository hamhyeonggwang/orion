"""지식·기억 계층 (#6/#1/#5) — OTwiki RAG(:8001) 검색 클라이언트.

RESEARCH 명령일 때 vault 의미검색 결과(hits)를 가져온다.
RAG 서버가 꺼져 있거나 실패하면 빈 리스트를 돌려준다
→ RESEARCH 모듈은 폴백으로 기존 목 지표를 보여준다 (무대 안정성).
"""

from __future__ import annotations

import json
import os
from typing import AsyncIterator

import httpx

RAG_URL = os.environ.get("ORION_RAG_URL", "http://localhost:8001")
# 기본 모델 선택. "auto"면 질문 복잡도로 자동 선택. ORION_RAG_MODEL로 고정 가능.
DEFAULT_MODEL = os.environ.get("ORION_RAG_MODEL", "auto")
ANSWER_TIMEOUT = float(os.environ.get("ORION_RAG_ANSWER_TIMEOUT", "120"))

# 답변 모델 카탈로그 (프론트 셀렉터가 /models로 가져감)
ANSWER_MODELS: list[dict] = [
    {"id": "auto", "label": "AUTO", "desc": "질문에 맞춰 자동 선택"},
    {"id": "claude-opus-4-8", "label": "Opus", "desc": "가장 정밀 · Claude"},
    {"id": "claude-sonnet-4-6", "label": "Sonnet", "desc": "균형 · Claude"},
    {"id": "claude-haiku-4-5", "label": "Haiku", "desc": "신속 · Claude"},
    {"id": "qwen2.5:7b", "label": "Local", "desc": "오프라인 · 로컬"},
]
_VALID = {m["id"] for m in ANSWER_MODELS}

# 자동 선택 휴리스틱 키워드
_DEEP = ("설명", "분석", "비교", "정리", "왜", "어떻게", "차이", "평가", "제안", "방법")
_QUICK = ("뭐", "무엇", "란", "알려", "목록", "리스트", "정의", "이름")


def resolve_model(model: str | None, query: str) -> str:
    """model이 auto면 질문 복잡도로 구체 모델을 고른다."""
    m = model if model in _VALID else DEFAULT_MODEL
    if m != "auto":
        return m
    if len(query) >= 25 or any(k in query for k in _DEEP):
        return "claude-opus-4-8"
    if any(k in query for k in _QUICK):
        return "claude-haiku-4-5"
    return "claude-sonnet-4-6"


async def search(query: str, top_k: int = 4) -> list[dict]:
    """OTwiki RAG에 의미검색을 요청한다. 실패 시 빈 리스트."""
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            r = await client.post(
                f"{RAG_URL}/api/search",
                json={"query": query, "top_k": top_k},
            )
            r.raise_for_status()
            return r.json().get("hits", [])
    except Exception:  # noqa: BLE001 — RAG 부재/실패는 폴백으로 흡수
        return []


async def answer(query: str, model: str | None = None, top_k: int = 3) -> dict:
    """OTwiki RAG에 검색+생성을 요청한다. 실패 시 {answer:"", hits:[], model}."""
    resolved = resolve_model(model, query)
    payload = {"query": query, "top_k": top_k, "model": resolved}
    try:
        async with httpx.AsyncClient(timeout=ANSWER_TIMEOUT) as client:
            r = await client.post(f"{RAG_URL}/api/answer", json=payload)
            r.raise_for_status()
            data = r.json()
            return {
                "answer": data.get("answer", ""),
                "hits": data.get("hits", []),
                "model": resolved,
            }
    except Exception:  # noqa: BLE001 — 실패는 빈 답변으로 흡수
        return {"answer": "", "hits": [], "model": resolved}


def stream_answer(query: str, model: str | None = None) -> AsyncIterator[bytes]:
    """RAG /api/chat(SSE)을 프록시 스트리밍한다. 첫 이벤트로 사용 모델을 알린다."""
    resolved = resolve_model(model, query)

    async def gen() -> AsyncIterator[bytes]:
        yield f"data: {json.dumps({'model': resolved})}\n\n".encode()
        try:
            async with httpx.AsyncClient(timeout=ANSWER_TIMEOUT) as client:
                async with client.stream(
                    "POST",
                    f"{RAG_URL}/api/chat",
                    json={"query": query, "model": resolved, "top_k": 3},
                ) as r:
                    async for chunk in r.aiter_bytes():
                        yield chunk
        except Exception:  # noqa: BLE001 — 실패는 done으로 마감
            yield b'data: {"done": true, "sources": []}\n\n'

    return gen()


async def create_note(title: str, content: str) -> dict:
    """vault에 노트를 저장한다. 실패 시 {saved:False}."""
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            r = await client.post(
                f"{RAG_URL}/api/note",
                json={"title": title, "content": content},
            )
            r.raise_for_status()
            return r.json()
    except Exception:  # noqa: BLE001
        return {"saved": False, "path": "", "filename": ""}
