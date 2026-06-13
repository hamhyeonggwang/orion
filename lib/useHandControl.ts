"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
// 런타임 클래스는 enabled일 때만 dynamic import (기본 번들 경량화).
// 여기서는 타입만 가져온다 — 타입 import는 번들에 포함되지 않는다.
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import {
  HAND_CONTROL_DEFAULT,
  processHandGestures,
  type HandControlState,
} from "./handGestures";

const WASM =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm";
const MODEL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task";

export type HandControlPhase = "idle" | "requesting" | "ready" | "error";

/**
 * MediaPipe HandLandmarker → handControlRef 갱신.
 * enabled=false면 카메라/모델을 올리지 않는다.
 * (브라우저 정책상 getUserMedia는 사용자 클릭 후 enabled=true 권장)
 */
export function useHandControl(
  handControlRef: MutableRefObject<HandControlState>,
  enabled: boolean,
): { ready: boolean; error: string | null; phase: HandControlPhase } {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<HandControlPhase>("idle");
  const prevPalmRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!enabled) {
      setReady(false);
      setError(null);
      setPhase("idle");
      return;
    }

    handControlRef.current = { ...HAND_CONTROL_DEFAULT };
    setPhase("requesting");
    setError(null);
    setReady(false);

    let cancelled = false;
    let raf = 0;
    let landmarker: HandLandmarker | null = null;
    let stream: MediaStream | null = null;
    const video = document.createElement("video");
    video.setAttribute("playsinline", "");
    video.muted = true;
    video.style.cssText =
      "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;";

    const tick = () => {
      if (cancelled || !landmarker) return;
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        const result = landmarker.detectForVideo(video, performance.now());
        const { state, palm } = processHandGestures({
          landmarks: result.landmarks,
          prevPalm: prevPalmRef.current,
          state: handControlRef.current ?? HAND_CONTROL_DEFAULT,
        });
        handControlRef.current = state;
        prevPalmRef.current = palm;
      }
      raf = requestAnimationFrame(tick);
    };

    (async () => {
      try {
        document.body.appendChild(video);
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: 640, height: 480 },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        video.srcObject = stream;
        await video.play();

        // 비전 모듈을 이 시점에 지연 로딩 (별도 청크)
        const { FilesetResolver, HandLandmarker } = await import(
          "@mediapipe/tasks-vision"
        );
        const vision = await FilesetResolver.forVisionTasks(WASM);
        landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL, delegate: "GPU" },
          runningMode: "VIDEO",
          numHands: 2,
        });

        if (cancelled) return;
        setReady(true);
        setError(null);
        setPhase("ready");
        raf = requestAnimationFrame(tick);
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "카메라 또는 손 인식 초기화 실패",
        );
        setPhase("error");
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      setReady(false);
      setPhase("idle");
      stream?.getTracks().forEach((t) => t.stop());
      video.remove();
      landmarker?.close();
      prevPalmRef.current = null;
      handControlRef.current = { ...HAND_CONTROL_DEFAULT };
    };
  }, [enabled, handControlRef]);

  return { ready, error, phase };
}
