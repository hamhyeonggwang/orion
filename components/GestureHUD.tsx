"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { HandControlState, HandMode } from "@/lib/handGestures";

// 현재 인식된 제스처를 발표자·관객에게 보여주는 HUD.
const LABEL: Record<HandMode, string> = {
  idle: "",
  rotate: "ROTATE",
  zoom: "ZOOM",
  scale: "SCALE",
};

export default function GestureHUD({
  controlRef,
  enabled,
}: {
  controlRef: MutableRefObject<HandControlState>;
  enabled: boolean;
}) {
  const [mode, setMode] = useState<HandMode>("idle");
  const modeRef = useRef<HandMode>("idle");
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!enabled) {
      setMode("idle");
      modeRef.current = "idle";
      return;
    }
    let raf = 0;
    const tick = () => {
      const hc = controlRef.current;
      const m: HandMode = hc.active ? hc.mode : "idle";
      // 모드가 바뀔 때만 리렌더 (프레임마다 setState 하지 않음)
      if (m !== modeRef.current) {
        modeRef.current = m;
        setMode(m);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled, controlRef]);

  const label = LABEL[mode];

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[64px] z-[4] flex justify-center">
      <AnimatePresence>
        {label && (
          <motion.div
            key={label}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="module-card flex items-center gap-2 rounded-pill px-4 py-1.5"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-core-from shadow-[0_0_8px_var(--core-glow)]" />
            <span className="font-mono text-[12px] tracking-[1px] text-core-from">
              {label}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
