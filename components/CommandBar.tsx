"use client";

import { useState, type FormEvent } from "react";

/**
 * 하단 명령 입력선. Summon, not navigate — 유일한 진입점.
 * Enter/전송 버튼으로 명령을 올려보낸다.
 */
export default function CommandBar({
  onSubmit,
  disabled,
}: {
  onSubmit: (text: string) => void;
  disabled?: boolean;
}) {
  const [value, setValue] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (!v || disabled) return;
    onSubmit(v);
    setValue("");
  };

  return (
    <div className="fixed inset-x-0 bottom-[6vh] z-[4] flex justify-center px-5">
      <form
        onSubmit={submit}
        className="module-card group flex w-[min(520px,92vw)] items-center gap-2.5 rounded-pill py-3.5 pl-[22px] pr-4 transition-[width,border-color,box-shadow] duration-[350ms] ease-apple focus-within:w-[min(640px,94vw)] focus-within:border-[rgba(94,158,255,.4)]"
      >
        <span className="h-2 w-2 flex-none rounded-full bg-accent-ok shadow-[0_0_8px_var(--accent-ok)]" />
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="오리온에게 말하세요"
          autoComplete="off"
          aria-label="오리온 명령 입력"
          className="flex-1 bg-transparent text-[15px] text-text-primary outline-none placeholder:text-text-tertiary"
        />
        <button
          type="submit"
          aria-label="전송"
          className="grid h-[34px] w-[34px] flex-none place-items-center rounded-full border-none bg-[linear-gradient(135deg,var(--core-from),var(--core-to))] text-[15px] text-white transition-transform duration-200 ease-apple hover:scale-110 active:scale-95"
        >
          ↑
        </button>
      </form>
    </div>
  );
}
