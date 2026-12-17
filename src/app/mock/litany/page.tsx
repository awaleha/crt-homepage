"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MockNav } from "@/components/MockNav";
import { MOCK_STORIES } from "@/lib/mock-stories";
import { nav } from "@/resources/content";

const ROTATE_MS = 6000;

export default function LitanyMock() {
  const [active, setActive] = useState(0);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (held) return;
    const id = window.setInterval(() => {
      setActive((i) => (i + 1) % MOCK_STORIES.length);
    }, ROTATE_MS);
    return () => window.clearInterval(id);
  }, [held]);

  return (
    <div className="fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-ink text-text">
      <header className="flex shrink-0 items-baseline justify-between gap-4 px-5 pt-6 sm:px-8">
        <Link href="/" className="font-display text-[1.05rem] font-semibold tracking-tight">
          internet, writ small.
        </Link>
        <MockNav active="/mock/litany" />
      </header>

      <div className="flex min-h-0 flex-1 flex-col justify-center py-6">
        {MOCK_STORIES.map((story, i) => {
          const isActive = i === active;
          return (
            <button
              key={story.key}
              type="button"
              onClick={() => {
                setActive(i);
                setHeld((h) => (active === i ? !h : true));
              }}
              onMouseEnter={() => {
                setActive(i);
                setHeld(true);
              }}
              onMouseLeave={() => setHeld(false)}
              className="flex flex-1 flex-col justify-center border-t border-line px-5 py-5 text-left transition-colors duration-300 last:border-b sm:px-8 sm:py-6"
              style={{
                backgroundColor: isActive
                  ? `color-mix(in srgb, ${story.color} 5%, transparent)`
                  : "transparent",
              }}
            >
              <div className="grid gap-x-6 gap-y-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
                <div className="flex items-center gap-2 sm:items-start sm:pt-2">
                  <span
                    aria-hidden
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: story.color }}
                  />
                  <span className="mono-label" style={{ color: story.color }}>
                    {story.label}
                  </span>
                </div>
                {isActive ? (
                  <div className="animate-[mock-fade_.35s_ease]">
                    <div className="flex flex-wrap items-end gap-x-8 gap-y-3 sm:gap-x-12">
                      {story.items.map((item) => (
                        <div key={item.label}>
                          <div className="mono-label">{item.label}</div>
                          <div className="mt-1 font-mono text-[2.1rem] leading-none tabular-nums tracking-tight sm:text-[3.4rem]">
                            {item.value}
                            {item.unit ? (
                              <span className="text-[0.45em] text-mute">{item.unit}</span>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="mt-4 max-w-2xl text-[0.95rem] text-mute sm:text-base">
                      {story.sentence}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 font-mono text-[0.8125rem] text-mute">
                    {story.items.map((item) => (
                      <span key={item.label}>
                        <span className="opacity-60">{item.label} </span>
                        <span className="text-text/80">
                          {item.value}
                          {item.unit ?? ""}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line px-5 py-4 sm:px-8">
        <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[0.6875rem] tracking-[0.08em]">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-mute transition-colors hover:text-text"
            >
              {item.label}
            </Link>
          ))}
        </div>
        <span className="mono-label">
          stygai · Intel N100 · 16 gb · zfs 10.9 tb · {held ? "held" : "auto"}
        </span>
      </footer>
    </div>
  );
}
