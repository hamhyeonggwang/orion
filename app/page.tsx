"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Core, { type CoreHandle } from "@/components/Core";
import CommandBar from "@/components/CommandBar";
import GestureHUD from "@/components/GestureHUD";
import SummonLayer from "@/components/SummonLayer";
import ModelSelector from "@/components/ModelSelector";
import { demoStep, route } from "@/lib/commandRouter";
import {
  sendCommand,
  requestAnswer,
  streamAnswer,
  listModels,
  saveNote,
  type RagHit,
  type ModelInfo,
} from "@/lib/orionClient";

type NoteState = "saving" | "done" | "error";
import { HAND_CONTROL_DEFAULT } from "@/lib/handGestures";
import type { HandControlState } from "@/lib/handGestures";
import { useHandControl } from "@/lib/useHandControl";
import type { ModuleKey } from "@/lib/modules";

const IDLE_STATUS = "ORION · ONLINE";

export default function Home() {
  const coreRef = useRef<CoreHandle>(null);
  const [active, setActive] = useState<ModuleKey | null>(null);
  const [hits, setHits] = useState<RagHit[]>([]);
  const [answer, setAnswer] = useState("");
  const [answerLoading, setAnswerLoading] = useState(false);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState("auto");
  const [usedModel, setUsedModel] = useState("");
  // NOTE 저장 + 직전 RESEARCH 맥락(노트로 기록할 내용)
  const [noteState, setNoteState] = useState<NoteState | undefined>(undefined);
  const [notePath, setNotePath] = useState("");
  const lastQuery = useRef("");
  const lastAnswer = useRef("");
  const [status, setStatus] = useState(IDLE_STATUS);
  const [statusActive, setStatusActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [realMode, setRealMode] = useState(false);
  const [gestureMode, setGestureMode] = useState(false);
  const [cameraStarted, setCameraStarted] = useState(false);
  const handControlRef = useRef<HandControlState>({ ...HAND_CONTROL_DEFAULT });
  const handControlEnabled = gestureMode && cameraStarted;
  const { ready: handReady, error: handError, phase: handPhase } = useHandControl(
    handControlRef,
    handControlEnabled,
  );

  const timer = useRef<ReturnType<typeof setTimeout>>();
  const demoIdx = useRef(0);

  // ?demo=1 → 고정 시나리오 · ?real=1 → 백엔드 LLM 라우팅 · ?gesture=1 → 손 제어
  // ?api=<주소> → 백엔드 주소를 저장(터널 URL 갱신용, 재배포 불필요)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setDemoMode(params.get("demo") === "1");
    setRealMode(params.get("real") === "1");
    setGestureMode(params.get("gesture") === "1");
    const api = params.get("api");
    if (api) localStorage.setItem("orion.api", api);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  // 실제 모드면 PIN 확인(터널 보호) + 답변 모델 목록 + 저장된 선택 복원
  useEffect(() => {
    if (!realMode) return;
    if (!localStorage.getItem("orion.pin")) {
      const p = window.prompt("ORION 접속 PIN을 입력하세요");
      if (p) localStorage.setItem("orion.pin", p);
    }
    listModels().then(setModels);
    const saved = localStorage.getItem("orion.model");
    if (saved) setSelectedModel(saved);
  }, [realMode]);

  const handleSelectModel = useCallback((id: string) => {
    setSelectedModel(id);
    try {
      localStorage.setItem("orion.model", id);
    } catch {
      /* localStorage 불가 시 메모리만 */
    }
  }, []);

  // summonStatus: 소환 중 문구 · restStatus: 안착 후 문구(실제 모드면 LLM/FALLBACK 태그)
  const summon = useCallback(
    (key: ModuleKey, summonStatus?: string, restStatus?: string) => {
      coreRef.current?.pulse();
      setStatus(summonStatus ?? `${key} 호출 중...`);
      setStatusActive(true);
      setActive(key);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setStatus(restStatus ?? key);
        setBusy(false);
      }, 520);
    },
    [],
  );

  const dismiss = useCallback(() => {
    coreRef.current?.pulse();
    setActive(null);
    setHits([]);
    setAnswer("");
    setUsedModel("");
    setAnswerLoading(false);
    setNoteState(undefined);
    setNotePath("");
    setStatus("RETURNING TO CALM");
    setStatusActive(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setStatus(IDLE_STATUS);
      setStatusActive(false);
      setBusy(false);
    }, 900);
  }, []);

  const handleCommand = useCallback(
    async (text: string) => {
      if (busy) return;
      setBusy(true);
      coreRef.current?.pulse();

      const showUnrecognized = (label = "UNRECOGNIZED") => {
        setStatus(label);
        setStatusActive(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          setStatus(active ?? IDLE_STATUS);
          setStatusActive(!!active);
          setBusy(false);
        }, 900);
      };

      // 실제 모드: 백엔드(#7)가 LLM(#8)으로 분류 · DB(#9) 기록.
      // 데모 고정 시나리오(?demo=1)가 아닐 때만. 도달 실패 시 아래 로컬 폴백.
      if (realMode && !demoMode) {
        const result = await sendCommand(text);
        if (result) {
          const tag =
            result.source === "llm" ? `LLM·${result.model ?? "?"}` : "FALLBACK";
          if (result.module === "DISMISS") dismiss();
          else if (result.module) {
            const isResearch = result.module === "RESEARCH";
            const isNote = result.module === "NOTE";
            setHits(isResearch ? (result.hits ?? []) : []);
            setAnswer("");
            setUsedModel("");
            setAnswerLoading(isResearch);
            setNoteState(isNote ? "saving" : undefined);
            setNotePath("");
            summon(result.module, result.reply, `${result.module} · ${tag}`);
            // 검색 카드는 즉시 뜨고, 답변은 스트리밍으로 토큰을 흘린다
            if (isResearch) {
              let acc = "";
              streamAnswer(
                text,
                selectedModel,
                (tok) => {
                  acc += tok;
                  setAnswer(acc);
                  setAnswerLoading(false);
                },
                (m) => setUsedModel(m),
              ).then((ok) => {
                setAnswerLoading(false);
                if (ok && acc) {
                  lastQuery.current = text;
                  lastAnswer.current = acc;
                } else if (!ok) {
                  // 스트리밍 실패 → 비스트리밍 폴백
                  requestAnswer(text, selectedModel).then((a) => {
                    setAnswer(a?.answer ?? "");
                    setUsedModel(a?.model ?? "");
                    if (a?.answer) {
                      lastQuery.current = text;
                      lastAnswer.current = a.answer;
                    }
                  });
                }
              });
            }
            // NOTE: 직전 RESEARCH 답변을 vault에 기록 (없으면 명령 자체를 메모로)
            if (isNote) {
              const hasCtx = !!lastAnswer.current;
              saveNote(
                hasCtx ? lastQuery.current : "메모",
                hasCtx ? lastAnswer.current : text,
              ).then((r) => {
                if (r?.saved) {
                  setNoteState("done");
                  setNotePath(r.path);
                } else setNoteState("error");
              });
            }
          } else showUnrecognized(result.reply || "UNRECOGNIZED");
          return;
        }
      }

      const mod = demoMode ? demoStep(demoIdx.current++) : route(text);
      if (mod === "DISMISS") dismiss();
      else if (mod) {
        setHits([]);
        setAnswer("");
        setUsedModel("");
        setAnswerLoading(false);
        setNoteState(undefined);
        setNotePath("");
        summon(mod);
      } else showUnrecognized();
    },
    [busy, demoMode, realMode, active, selectedModel, summon, dismiss],
  );

  return (
    <main className="h-full">
      <Core ref={coreRef} dimmed={active !== null} handControlRef={handControlRef} />

      {handControlEnabled && (
        <GestureHUD controlRef={handControlRef} enabled={handControlEnabled} />
      )}

      {/* 빈 곳 탭 → 해제 (active일 때만 클릭 수신) */}
      {active && (
        <button
          aria-label="모듈 닫기"
          onClick={dismiss}
          className="fixed inset-0 z-[2] cursor-default bg-transparent"
        />
      )}

      <div className="pointer-events-none fixed left-1/2 top-7 z-[4] -translate-x-1/2 font-display text-sm font-semibold tracking-[4px] text-text-tertiary">
        ORION
      </div>

      {realMode && (
        <ModelSelector
          models={models}
          selected={selectedModel}
          onSelect={handleSelectModel}
        />
      )}

      <SummonLayer
        active={active}
        hits={hits}
        answer={answer}
        answerLoading={answerLoading}
        modelLabel={models.find((m) => m.id === usedModel)?.label ?? usedModel}
        noteState={noteState}
        notePath={notePath}
      />

      {/* 고요할 땐 코어 아래, 모듈이 뜨면 카드와 겹치지 않게 입력선 바로 위로 */}
      <div
        className={`pointer-events-none fixed inset-x-0 z-[5] text-center font-mono text-[13px] uppercase tracking-[0.5px] transition-[color,opacity] duration-300 ${
          active ? "bottom-[calc(6vh+60px)]" : "bottom-[calc(6vh+150px)]"
        } ${
          statusActive
            ? "text-core-from opacity-100"
            : "text-text-secondary opacity-55"
        }`}
      >
        {status}
      </div>

      {!active && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(6vh+60px)] z-[4] text-center text-xs text-text-tertiary">
          {gestureMode ? (
            <>
              손바닥 이동 · 회전 · 집게 · 줌 · 양손 · 크기
              {!cameraStarted ? (
                <button
                  type="button"
                  onClick={() => setCameraStarted(true)}
                  className="module-card pointer-events-auto mx-auto mt-3 block rounded-pill px-5 py-2 text-sm text-text-primary transition-[border-color,box-shadow] duration-300 ease-apple hover:border-[rgba(94,158,255,.4)]"
                >
                  손 제어 시작 · 카메라 허용
                </button>
              ) : handPhase === "requesting" ? (
                <span className="mt-1 block text-text-secondary">
                  카메라 요청 중...
                </span>
              ) : handError ? (
                <span className="mt-1 block text-accent-warn">{handError}</span>
              ) : handReady ? (
                <span className="mt-1 block text-accent-ok opacity-70">
                  GESTURE · ONLINE
                </span>
              ) : null}
            </>
          ) : (
            <>
              예: &quot;오늘 임상 일정&quot; · &quot;연구 진행&quot; · &quot;다음 주
              일정&quot; · &quot;노션에 정리&quot;
            </>
          )}
        </div>
      )}

      <CommandBar onSubmit={handleCommand} disabled={busy} />
    </main>
  );
}
