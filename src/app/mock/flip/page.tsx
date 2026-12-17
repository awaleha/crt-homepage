"use client";

import { useCallback, useEffect, useState } from "react";
import { MockNav } from "@/components/MockNav";
import { MOCK_STORIES } from "@/lib/mock-stories";

const ROTATE_MS = 6000;

export default function FlipMock() {
  const [index, setIndex] = useState(0);
  const count = MOCK_STORIES.length;

  const go = useCallback(
    (delta: number) => {
      setIndex((i) => (i + delta + count) % count);
    },
    [count],
  );

  useEffect(() => {
    const id = window.setInterval(() => go(1), ROTATE_MS);
    return () => window.clearInterval(id);
  }, [go]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const story = MOCK_STORIES[index];

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col overflow-hidden text-text transition-colors duration-700"
      style={{ backgroundColor: `color-mix(in srgb, ${story.color} 8%, var(--color-ink))` }}
    >
      <div aria-hidden className="absolute inset-x-0 top-0 z-20 h-[2px] bg-line">
        <div
          key={index}
          className="h-full w-full origin-left"
          style={{
            backgroundColor: story.color,
            animation: `mock-progress ${ROTATE_MS}ms linear forwards`,
          }}
        />
      </div>

      <div
        key={`word-${index}`}
        aria-hidden
        className="pointer-events-none absolute right-[-0.06em] top-1/2 z-0 -translate-y-1/2 select-none whitespace-nowrap font-display text-[27vw] font-semibold leading-none tracking-tight opacity-40"
        style={{ color: "transparent", WebkitTextStroke: `1.5px ${story.color}` }}
      >
        {story.label}
      </div>

      <header className="relative z-10 flex shrink-0 items-baseline justify-between gap-4 px-5 pt-5 sm:px-10">
        <span className="font-display text-[1.05rem] font-semibold tracking-tight">
          internet, writ small.
        </span>
        <MockNav active="/mock/flip" />
      </header>

      <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-center px-5 sm:px-10">
        <div key={`body-${index}`} className="animate-[mock-fade_.45s_ease]">
          <div className="flex items-center gap-2">
            <span
              aria-hidden
              className="size-1.5 rounded-full"
              style={{ backgroundColor: story.color }}
            />
            <span className="mono-label" style={{ color: story.color }}>
              {story.label}
            </span>
          </div>
          <div className="mt-4 font-mono text-[19vw] leading-[0.85] tabular-nums tracking-tight sm:text-[15vw]">
            {story.headline.value}
            {story.headline.unit ? (
              <span className="text-[0.28em] text-mute">{story.headline.unit}</span>
            ) : null}
          </div>
          <div className="mono-label mt-4">{story.headline.label}</div>
          <p className="mt-3 max-w-xl text-base text-mute sm:text-lg">{story.sentence}</p>
        </div>
      </div>

      <footer className="relative z-10 flex shrink-0 flex-wrap items-end justify-between gap-x-8 gap-y-3 border-t border-line/70 px-5 py-5 sm:px-10">
        <div className="flex flex-wrap gap-x-7 gap-y-3">
          {story.items.map((item) => (
            <div key={item.label}>
              <div className="mono-label">{item.label}</div>
              <div className="mt-1 font-mono text-[0.9375rem] tabular-nums">
                {item.value}
                {item.unit ? <span className="text-mute">{item.unit}</span> : null}
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4 font-mono text-[0.8125rem] text-mute">
          <button
            type="button"
            onClick={() => go(-1)}
            className="px-1 transition-colors hover:text-text"
            aria-label="previous story"
          >
            ←
          </button>
          <span className="tabular-nums">
            {String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
          </span>
          <button
            type="button"
            onClick={() => go(1)}
            className="px-1 transition-colors hover:text-text"
            aria-label="next story"
          >
            →
          </button>
        </div>
      </footer>
    </div>
  );
}
