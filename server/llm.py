"""LLM 계층 (#8) — provider 추상화.

지금은 로컬 Ollama(Hermes/qwen)로 의도 분류를 한다.
ANTHROPIC_API_KEY가 있으면 Claude로 교체할 수 있도록 자리를 비워둔다.
모델이 느리거나 실패하면 키워드 폴백으로 떨어진다 (무대 안정성).
"""

from __future__ import annotations

import json
import os
from typing import Optional

import httpx

OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://localhost:11434")
# 기본 hermes3 (tool-use/JSON 분류에 튜닝). 환경변수로 교체 가능.
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "hermes3")

MODULES = ("CLINIC", "RESEARCH", "SCHEDULE", "NOTE")
VALID = set(MODULES) | {"DISMISS", "NONE"}

SYSTEM = (
    "너는 ORION의 의도 분류기다. 사용자의 한국어 명령을 다음 중 하나로 분류한다.\n"
    "- CLINIC: 임상, 오늘 세션, 환자, 진료, 평가\n"
    "- RESEARCH: 연구, 논문, sLLM, 학습 진행\n"
    "- SCHEDULE: 일정, 이번 주/다음 주, 미팅, 약속, 비는 시간\n"
    "- NOTE: 노션/정리/저장/문서로 기록\n"
    "- DISMISS: 고마워, 닫아, 그만 등 해제\n"
    "- NONE: 위 어디에도 해당 없음\n"
    '분류만 한다. JSON만 출력한다: {"module": "<KEY>"}'
)

# 상태줄 문구는 LLM이 아니라 여기서 결정적으로 만든다 (무대 안정성·데모 톤 일치).
STATUS: dict[Optional[str], str] = {
    "CLINIC": "CLINIC 호출 중…",
    "RESEARCH": "RESEARCH 호출 중…",
    "SCHEDULE": "SCHEDULE 호출 중…",
    "NOTE": "NOTE 호출 중…",
    "DISMISS": "해제합니다…",
    None: "이해하지 못했어요",
}


def status_for(module: Optional[str]) -> str:
    return STATUS.get(module, STATUS[None])

# 키워드 폴백 — lib/commandRouter.ts와 동일한 규칙
KEYWORDS: list[tuple[list[str], str]] = [
    (["임상", "세션", "환자", "오늘 일정", "진료"], "CLINIC"),
    (["연구", "논문", "sllm", "진행", "학습"], "RESEARCH"),
    (["스케줄", "다음 주", "이번 주", "미팅", "비는", "약속", "일정"], "SCHEDULE"),
    (["노션", "정리", "저장", "문서"], "NOTE"),
    (["고마워", "닫아", "됐어", "꺼", "그만"], "DISMISS"),
]


def keyword_route(text: str) -> Optional[str]:
    t = text.lower()
    for keys, mod in KEYWORDS:
        if any(k.lower() in t for k in keys):
            return mod
    return None


async def classify(text: str) -> dict:
    """명령 → {module, reply, source}. source는 llm 또는 fallback."""
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            r = await client.post(
                f"{OLLAMA_URL}/api/chat",
                json={
                    "model": OLLAMA_MODEL,
                    "messages": [
                        {"role": "system", "content": SYSTEM},
                        {"role": "user", "content": text},
                    ],
                    "stream": False,
                    "format": "json",
                    "think": False,
                    "options": {"temperature": 0},
                },
            )
            r.raise_for_status()
            content = r.json()["message"]["content"]
            parsed = json.loads(content)
            module = str(parsed.get("module", "NONE")).upper()
            if module not in VALID:
                module = "NONE"
            mod = None if module == "NONE" else module
            return {
                "module": mod,
                "reply": status_for(mod),
                "source": "llm",
                "model": OLLAMA_MODEL,
            }
    except Exception as e:  # noqa: BLE001 — 어떤 실패든 폴백
        mod = keyword_route(text)
        return {
            "module": mod,
            "reply": status_for(mod),
            "source": "fallback",
            "error": str(e),
        }
