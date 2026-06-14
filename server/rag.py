"""지식·기억 계층 (#6/#1/#5) — OTwiki RAG(:8001) 검색 클라이언트.

RESEARCH 명령일 때 vault 의미검색 결과(hits)를 가져온다.
RAG 서버가 꺼져 있거나 실패하면 빈 리스트를 돌려준다
→ RESEARCH 모듈은 폴백으로 기존 목 지표를 보여준다 (무대 안정성).
"""

from __future__ import annotations

import os

import httpx

RAG_URL = os.environ.get("ORION_RAG_URL", "http://localhost:8001")
# 답변 생성 모델 교체용. 미지정이면 RAG 서버 기본(config.LLM_MODEL) 사용.
RAG_ANSWER_MODEL = os.environ.get("ORION_RAG_MODEL")
# 로컬 생성은 느릴 수 있어 답변 타임아웃은 넉넉히.
ANSWER_TIMEOUT = float(os.environ.get("ORION_RAG_ANSWER_TIMEOUT", "120"))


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


async def answer(query: str, top_k: int = 3) -> dict:
    """OTwiki RAG에 검색+생성을 요청한다. 실패 시 {answer:"", hits:[]}."""
    payload: dict = {"query": query, "top_k": top_k}
    if RAG_ANSWER_MODEL:
        payload["model"] = RAG_ANSWER_MODEL
    try:
        async with httpx.AsyncClient(timeout=ANSWER_TIMEOUT) as client:
            r = await client.post(f"{RAG_URL}/api/answer", json=payload)
            r.raise_for_status()
            data = r.json()
            return {"answer": data.get("answer", ""), "hits": data.get("hits", [])}
    except Exception:  # noqa: BLE001 — 실패는 빈 답변으로 흡수
        return {"answer": "", "hits": []}
