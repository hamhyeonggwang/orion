"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Core, { type CoreHandle } from "@/components/Core";
import CommandBar from "@/components/CommandBar";
import GestureHUD from "@/components/GestureHUD";
import SummonLayer from "@/components/SummonLayer";
import { demoStep, route } from "@/lib/commandRouter";
import { HAND_CONTROL_DEFAULT } from "@/lib/handGestures";
import type { HandControlState } from "@/lib/handGestures";
import { useHandControl } from "@/lib/useHandControl";
import type { ModuleKey } from "@/lib/modules";

const IDLE_STATUS = "ORION · ONLINE";

export default function Home() {
  const coreRef = useRef<CoreHandle>(null);
  const [active, setActive] = useState<ModuleKey | null>(null);
  const [status, setStatus] = useState(IDLE_STATUS);
  const [statusActive, setStatusActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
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

  // ?demo=1 → 고정 시나리오 · ?gesture=1 → MediaPipe 손 제어
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setDemoMode(params.get("demo") === "1");
    setGestureMode(params.get("gesture") === "1");
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const summon = useCallback((key: ModuleKey) => {
    coreRef.current?.pulse();
    setStatus(`${key} 호출 중...`);
    setStatusActive(true);
    setActive(key);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setStatus(key);
      setBusy(false);
    }, 520);
  }, []);

  const dismiss = useCallback(() => {
    coreRef.current?.pulse();
    setActive(null);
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
    (text: string) => {
      if (busy) return;
      setBusy(true);
      coreRef.current?.pulse();

      const mod = demoMode ? demoStep(demoIdx.current++) : route(text);

      if (mod === "DISMISS") {
        dismiss();
      } else if (mod) {
        summon(mod);
      } else {
        setStatus("UNRECOGNIZED");
        setStatusActive(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          setStatus(active ?? IDLE_STATUS);
          setStatusActive(!!active);
          setBusy(false);
        }, 900);
      }
    },
    [busy, demoMode, active, summon, dismiss],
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

      <SummonLayer active={active} />

      <div
        className={`pointer-events-none fixed inset-x-0 bottom-[calc(6vh+150px)] z-[4] text-center font-mono text-[13px] uppercase tracking-[0.5px] transition-[color,opacity] duration-300 ${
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
