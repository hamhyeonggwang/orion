/**
 * MediaPipe Hand 제스처 → ORION 코어 조작 매핑
 *
 * | 제스처              | 동작        | 효과                         | 효율적인 이유                          |
 * |---------------------|-------------|------------------------------|----------------------------------------|
 * | 양손 벌리기/오므리기 | 두 손 감지  | 구체 scale (0.65× ~ 1.55×)   | 단일 손과 충돌 없음, 직관적 확대/축소   |
 * | 엄지·검지 집게       | pinch       | camera zoom (줌인/줌아웃)    | 모바일 pinch 줌과 동일한 mental model  |
 * | 손바닥 펼친 채 이동  | 4指 extended | 구체 yaw/pitch 회전         | 1:1 드래그, 물체를 돌리는 느낌         |
 * | 손 없음 / 이탈       | —           | idle 복귀 (부드럽게 감쇠)    | Calm until called 철학 유지            |
 *
 * 우선순위: scale(양손) > zoom(집게) > rotate(손바닥)
 */

export type HandMode = "idle" | "rotate" | "zoom" | "scale";

export interface Landmark {
  x: number;
  y: number;
  z: number;
}

export interface HandControlState {
  active: boolean;
  mode: HandMode;
  /** 누적 yaw 오프셋 (rad) */
  rotY: number;
  /** 누적 pitch 오프셋 (rad) */
  rotX: number;
  /** camera.position.z 목표 */
  zoom: number;
  /** group scale 배율 (호흡 scale 위에 곱함) */
  scale: number;
}

export const HAND_CONTROL_DEFAULT: HandControlState = {
  active: false,
  mode: "idle",
  rotY: 0,
  rotX: 0,
  zoom: 5.4,
  scale: 1,
};

const LM = {
  WRIST: 0,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_TIP: 12,
  RING_TIP: 16,
  PINKY_TIP: 20,
  INDEX_PIP: 6,
  MIDDLE_PIP: 10,
  RING_PIP: 14,
  PINKY_PIP: 18,
} as const;

function dist(a: Landmark, b: Landmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function handSize(lm: Landmark[]): number {
  return Math.max(dist(lm[LM.WRIST], lm[LM.MIDDLE_MCP]), 0.04);
}

function isFingerExtended(lm: Landmark[], tip: number, pip: number): boolean {
  const w = lm[LM.WRIST];
  return dist(lm[tip], w) > dist(lm[pip], w) * 0.88;
}

function countExtendedFingers(lm: Landmark[]): number {
  let n = 0;
  if (isFingerExtended(lm, LM.INDEX_TIP, LM.INDEX_PIP)) n++;
  if (isFingerExtended(lm, LM.MIDDLE_TIP, LM.MIDDLE_PIP)) n++;
  if (isFingerExtended(lm, LM.RING_TIP, LM.RING_PIP)) n++;
  if (isFingerExtended(lm, LM.PINKY_TIP, LM.PINKY_PIP)) n++;
  return n;
}

function pinchRatio(lm: Landmark[]): number {
  return dist(lm[LM.THUMB_TIP], lm[LM.INDEX_TIP]) / handSize(lm);
}

function mapClamp(v: number, inMin: number, inMax: number, outMin: number, outMax: number): number {
  const t = Math.max(0, Math.min(1, (v - inMin) / (inMax - inMin)));
  return outMin + t * (outMax - outMin);
}

export interface GestureFrameInput {
  landmarks: Landmark[][];
  prevPalm: { x: number; y: number } | null;
  state: HandControlState;
}

export interface GestureFrameOutput {
  state: HandControlState;
  palm: { x: number; y: number } | null;
}

/** 한 프레임의 랜드마크 → 다음 control state */
export function processHandGestures(input: GestureFrameInput): GestureFrameOutput {
  const { landmarks, prevPalm, state } = input;
  const next: HandControlState = { ...state };

  if (landmarks.length === 0) {
    next.active = false;
    next.mode = "idle";
    return { state: decayTowardIdle(next), palm: null };
  }

  // ── 1) 양손: 손목 간 거리 → scale ──
  if (landmarks.length >= 2) {
    const spread = dist(landmarks[0][LM.WRIST], landmarks[1][LM.WRIST]);
    next.active = true;
    next.mode = "scale";
    next.scale = mapClamp(spread, 0.1, 0.52, 0.65, 1.55);
    return { state: next, palm: null };
  }

  const lm = landmarks[0];
  const palm = { x: lm[LM.MIDDLE_MCP].x, y: lm[LM.MIDDLE_MCP].y };
  const extended = countExtendedFingers(lm);
  const pinch = pinchRatio(lm);

  // ── 2) 집게: 엄지·검지 거리 → camera zoom ──
  //    검지·중지·약지 중 2개 이하만 펴짐 = 집게 자세
  if (pinch < 0.72 && extended <= 2) {
    next.active = true;
    next.mode = "zoom";
    // 집게 좁힘(0.18) → 멀리(zoom out), 벌림(0.65) → 가까이(zoom in)
    next.zoom = mapClamp(pinch, 0.18, 0.65, 7.8, 3.4);
    return { state: next, palm };
  }

  // ── 3) 손바닥: 3指 이상 펴고 이동 → rotate ──
  if (extended >= 3 && prevPalm) {
    const dx = palm.x - prevPalm.x;
    const dy = palm.y - prevPalm.y;
    if (Math.abs(dx) > 0.0004 || Math.abs(dy) > 0.0004) {
      next.active = true;
      next.mode = "rotate";
      next.rotY = clamp(state.rotY + dx * 5.2, -1.4, 1.4);
      next.rotX = clamp(state.rotX - dy * 3.8, -0.9, 0.9);
    }
    return { state: next, palm };
  }

  next.active = extended >= 2;
  next.mode = next.active ? "rotate" : "idle";
  return { state: decayTowardIdle(next), palm };
}

function decayTowardIdle(s: HandControlState): HandControlState {
  return {
    ...s,
    rotY: s.rotY * 0.96,
    rotX: s.rotX * 0.96,
    zoom: s.zoom + (5.4 - s.zoom) * 0.04,
    scale: s.scale + (1 - s.scale) * 0.05,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
