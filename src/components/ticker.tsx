"use client";

import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { Card, CardSwap } from "@/components/CardSwap";

export type TickerItem = {
  key: string;
  label: string;
  value: string;
  unit?: string;
  tone?: "ok" | "warn" | "alarm";
};

export type TickerStory = {
  key: string;
  label: string;
  items: TickerItem[];
};

const STORY_COLOR: Record<string, string> = {
  machine: "var(--color-green)",
  hoard: "var(--color-amber)",
  care: "var(--color-cyan)",
  lore: "var(--color-violet)",
};

const TONE_CLASS: Record<string, string> = {
  ok: "text-text",
  warn: "text-warn",
  alarm: "text-alarm",
};

const ROTATE_MS = 6000;
/** Mock refresh cadence for the countdown dial; wire to the real poll later. */
const REFRESH_MS = 60_000;

/** Depth steps for the story stack: each card behind the front one sits lower, smaller and softer. */
const STACK_Y = 20;
const STACK_SCALE = 0.03;
const STACK_BLUR = 1.2;
const STACK_OPACITY = 0.08;
const SWAP_SECONDS = 0.9;

function storyColor(story: TickerStory): string {
  return STORY_COLOR[story.key] ?? "var(--color-mute)";
}

function panelStyle(accent: string): CSSProperties {
  return {
    backgroundColor: `color-mix(in srgb, ${accent} 10%, rgb(16 21 29))`,
    borderColor: `color-mix(in srgb, ${accent} 35%, var(--color-line))`,
  };
}

function StoryLabel({ story }: { story: TickerStory }) {
  const color = storyColor(story);
  return (
    <div className="flex min-w-[6rem] items-center gap-2 self-center sm:min-w-[7rem]">
      <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: color }} />
      <span className="mono-label" style={{ color }}>
        {story.label}
      </span>
    </div>
  );
}

function ItemCells({ story }: { story: TickerStory }) {
  return (
    <>
      {story.items.slice(0, 5).map((item) => (
        <div key={item.key} className="min-w-[5.5rem] sm:min-w-[6.5rem]">
          <div className="mono-label">{item.label}</div>
          <div
            className={`mt-1.5 font-mono text-[0.9375rem] tabular-nums ${
              TONE_CLASS[item.tone ?? "ok"] ?? "text-text"
            }`}
          >
            {item.value}
            {item.unit ? <span className="text-mute">{item.unit}</span> : null}
          </div>
        </div>
      ))}
    </>
  );
}

function useRefreshCountdown() {
  const [remaining, setRemaining] = useState(REFRESH_MS);

  useEffect(() => {
    const start = performance.now();
    const id = window.setInterval(() => {
      setRemaining(REFRESH_MS - ((performance.now() - start) % REFRESH_MS));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return remaining;
}

/** Stopwatch-style countdown to the next ticker refresh. */
function RefreshDial({ remaining }: { remaining: number }) {
  const radius = 8.5;
  const circumference = 2 * Math.PI * radius;
  const fraction = remaining / REFRESH_MS;
  const seconds = Math.ceil(remaining / 1000);

  return (
    <div
      className="flex items-center gap-2"
      role="timer"
      aria-label={`refresh in ${seconds} seconds`}
    >
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
        {/* crown, the stopwatch tell */}
        <rect x="10.6" y="0.8" width="2.8" height="2.2" rx="0.7" fill="var(--color-mute)" />
        <circle cx="12" cy="12" r={radius} fill="none" stroke="var(--color-line)" strokeWidth="2" />
        <circle
          cx="12"
          cy="12"
          r={radius}
          fill="none"
          stroke="var(--color-cyan)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          transform="rotate(-90 12 12)"
        />
        <line
          x1="12"
          y1="12"
          x2="12"
          y2="5.6"
          stroke="var(--color-mute)"
          strokeWidth="1.2"
          strokeLinecap="round"
          transform={`rotate(${(1 - fraction) * 360} 12 12)`}
        />
        <circle cx="12" cy="12" r="1" fill="var(--color-mute)" />
      </svg>
      <span className="font-mono text-[0.8125rem] tabular-nums text-mute">{seconds}s</span>
    </div>
  );
}

type TickerProps = {
  stories: TickerStory[];
  children?: ReactNode;
};

export function Ticker({ stories, children }: TickerProps) {
  const remaining = useRefreshCountdown();
  const alarm = stories.find((story) => story.items.some((item) => item.tone === "alarm"));
  const displayStories = alarm
    ? [alarm, ...stories.filter((story) => story.key !== alarm.key)]
    : stories;

  if (stories.length === 0) return null;

  return (
    <CardSwap
      verticalDistance={STACK_Y}
      scaleStep={STACK_SCALE}
      blurStep={STACK_BLUR}
      opacityStep={STACK_OPACITY}
      delay={ROTATE_MS}
      duration={SWAP_SECONDS}
      stagger={0.06}
      pauseOnHover
      autoplay={!alarm}
    >
      {displayStories.map((story) => {
        const accent = storyColor(story);
        return (
          <Card
            key={story.key}
            className="rounded-lg border px-4 py-2.5 sm:px-5"
            style={panelStyle(accent)}
          >
            <div className="flex flex-col gap-y-3 sm:flex-row sm:items-center sm:gap-x-6">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-6 gap-y-4">
                <StoryLabel story={story} />
                <ItemCells story={story} />
              </div>
              <div aria-hidden className="hidden w-px self-stretch bg-mute/50 sm:block" />
              <div className="flex w-full shrink-0 items-center justify-between gap-3 sm:w-auto sm:justify-start">
                <RefreshDial remaining={remaining} />
                {children}
              </div>
            </div>
          </Card>
        );
      })}
    </CardSwap>
  );
}
