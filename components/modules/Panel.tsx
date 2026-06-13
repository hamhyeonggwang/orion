"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import type { ReactNode } from "react";
import type { ListRow, Metric } from "@/lib/modules";

// MOTION_SPEC 이징 (cubic-bezier 튜플)
const EASE_APPLE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EASE_IN: [number, number, number, number] = [0.4, 0, 1, 1];

/** 카드 소환/해제 — MOTION_SPEC §4, §5. reduce면 단순 페이드 */
function useCardVariants(): Variants {
  const reduce = useReducedMotion();
  if (reduce) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.2 } },
      exit: { opacity: 0, transition: { duration: 0.2 } },
    };
  }
  return {
    initial: { opacity: 0, scale: 0.92, filter: "blur(10px)", y: 12 },
    animate: {
      opacity: 1,
      scale: 1,
      filter: "blur(0px)",
      y: 0,
      transition: {
        duration: 0.5,
        ease: EASE_APPLE,
        staggerChildren: 0.06,
        delayChildren: 0.15,
      },
    },
    exit: {
      opacity: 0,
      scale: 0.6,
      filter: "blur(8px)",
      y: -40, // 코어 방향으로 수렴
      transition: { duration: 0.45, ease: EASE_IN },
    },
  };
}

/** 모듈 내부 항목 — staggerChildren으로 순차 등장 */
export function PanelItem({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const variants: Variants = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 } }
    : {
        initial: { opacity: 0, y: 8 },
        animate: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.35, ease: EASE_APPLE },
        },
      };
  return <motion.div variants={variants}>{children}</motion.div>;
}

/** 글래스 카드 + 헤더 + 구분선. 모든 모듈의 공통 껍데기 */
export function PanelShell({
  title,
  sub,
  children,
}: {
  title: string;
  sub: string;
  children: ReactNode;
}) {
  const variants = useCardVariants();
  return (
    <motion.div
      role="dialog"
      aria-label={`${title} 모듈`}
      variants={variants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="module-card pointer-events-auto max-h-[78vh] w-[min(520px,90vw)] overflow-y-auto px-7 pb-6 pt-[26px]"
    >
      <div className="mb-1 flex items-baseline gap-[10px]">
        <span className="font-display text-[22px] font-semibold tracking-[0.5px]">
          {title}
        </span>
        <span className="font-mono text-xs tracking-[0.3px] text-text-secondary">
          {sub}
        </span>
      </div>
      <div className="my-4 h-px bg-[var(--glass-border)]" />
      {children}
    </motion.div>
  );
}

/** 리스트 행 (CLINIC / SCHEDULE) */
export function Row({ t, label, tag, tagKind }: ListRow) {
  const tagColor =
    tagKind === "warn"
      ? "text-accent-warn border-[rgba(255,159,10,.35)]"
      : tagKind === "ok"
        ? "text-accent-ok border-[rgba(48,209,88,.35)]"
        : "text-text-secondary border-[var(--glass-border)]";
  return (
    <PanelItem>
      <div className="flex items-center gap-3 py-[9px]">
        <span className="min-w-[52px] font-mono text-[13px] tracking-[0.3px] text-text-secondary">
          {t}
        </span>
        <span className="flex-1 text-[15px] text-text-primary">{label}</span>
        {tag && (
          <span
            className={`rounded-pill border px-[9px] py-[3px] font-mono text-[11px] tracking-[0.3px] ${tagColor}`}
          >
            {tag}
          </span>
        )}
      </div>
    </PanelItem>
  );
}

/** 진행 지표 (RESEARCH) */
export function MetricRow({ name, val, w }: Metric) {
  const reduce = useReducedMotion();
  return (
    <PanelItem>
      <div className="flex flex-col gap-1.5 py-2.5">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-text-secondary">{name}</span>
          <span className="font-mono text-[18px] text-text-primary">{val}</span>
        </div>
        {w && (
          <div className="h-1.5 overflow-hidden rounded-pill bg-[rgba(255,255,255,.08)]">
            <motion.div
              className="h-full rounded-pill"
              style={{
                background:
                  "linear-gradient(90deg,var(--core-from),var(--core-to))",
              }}
              initial={{ width: reduce ? w : 0 }}
              animate={{ width: w }}
              transition={{ duration: 0.9, ease: EASE_APPLE, delay: 0.4 }}
            />
          </div>
        )}
      </div>
    </PanelItem>
  );
}
