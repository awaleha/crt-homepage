"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { setCrtFavicon } from "@/lib/favicon";
import { storiesFromTicker, type StoryItem, type StoryView } from "@/lib/status";
import { BootstrapPanel, OfflinePanel, useSystemStatus } from "@/components/status";
import { PongGame } from "@/components/PongGame";
import {
  about,
  friends,
  gallery,
  projects,
  type GalleryPhoto,
  type Project,
} from "@/resources/content";
import { POWER_VIDEOS } from "@/resources/videos";

const NOISE_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;
const SCANLINES_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='3'%3E%3Crect width='4' height='1' fill='%23000000' fill-opacity='0.4'/%3E%3C/svg%3E")`;

const CLIP_COUNT = 3;
const CLIP_MS = 150;
const COLLAPSE_MS = 520;
const SLIDE_MS = 340;
const SNAP_RADIUS = 72;
const PLUG_START_DROP = 150;

function plugDims(sockW: number, sockH: number) {
  const fit = sockW > 42 ? 1.2 : 1;
  return {
    fit,
    w: Math.round((sockW + 4 * fit) * 0.92),
    h: Math.round((sockH + 4 * fit) * 0.92),
  };
}
const IDLE_MS = 45000;
const PIXEL_DEAD_MS = 12000;
const CHECKS_VISITS_KEY = "crt-checks-visits";
const SAVER_SEEN_KEY = "crt-saver-seen";
const SAVER_KEYS = ["stygai", "oldtown", "logo"] as const;
type SaverKey = (typeof SAVER_KEYS)[number];
const SAVER_IMAGES: Record<Exclude<SaverKey, "logo">, { src: string; copies: number }> = {
  // tall-ish images need more copies so one half of the loop still spans the 4:3 tube
  stygai: { src: "/images/gallery/stygai-tower.jpg", copies: 4 },
  oldtown: { src: "/images/gallery/oldtown.jpg", copies: 6 },
};
const IDLE_WORDS = ["awale", "hassan", "him"];
const LOGO_COLORS = [
  "var(--color-cyan)",
  "var(--color-green)",
  "var(--color-amber)",
  "var(--color-violet)",
  "var(--color-warn)",
];

// unseen savers first; once all three have been shown, start a fresh cycle and
// avoid repeating the one that just played
function pickSaver(): SaverKey {
  let seen: SaverKey[] = [];
  try {
    const raw = window.localStorage.getItem(SAVER_SEEN_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        seen = parsed.filter((k): k is SaverKey =>
          (SAVER_KEYS as readonly unknown[]).includes(k),
        );
      }
    }
  } catch {
    seen = [];
  }
  const last = seen.length > 0 ? seen[seen.length - 1] : null;
  let unseen = SAVER_KEYS.filter((k) => !seen.includes(k));
  if (unseen.length === 0) {
    seen = [];
    unseen = SAVER_KEYS.filter((k) => k !== last);
  }
  const pick = unseen[Math.floor(Math.random() * unseen.length)];
  seen.push(pick);
  try {
    window.localStorage.setItem(SAVER_SEEN_KEY, JSON.stringify(seen));
  } catch {
    // storage unavailable; the pick still works for this activation
  }
  return pick;
}

const UPDATE_BLINK_MS = 5000;
const UPDATE_MESSAGE_MS = 3600;
const POWER_MUSIC_VOLUME = 0.08;
const BREAKER_WINDOW_MS = 4000;
const BREAKER_EVENTS = 5;
const OUTLETS = [
  { key: "home", label: "stygai" },
  { key: "work", label: "work" },
  { key: "about", label: "about" },
  { key: "friends", label: "friends" },
  { key: "gallery", label: "gallery" },
] as const;
type OutletKey = (typeof OUTLETS)[number]["key"];

const WORK_COLORS = [
  "var(--color-cyan)",
  "var(--color-green)",
  "var(--color-amber)",
  "var(--color-violet)",
  "var(--color-warn)",
];

const CHANNEL_POD_CLASS =
  "crt-channel-pod flex shrink-0 items-center justify-center rounded-[1.5rem] border border-line bg-[linear-gradient(180deg,#1a212b,#0b1016)] p-3 shadow-[0_20px_40px_-18px_rgba(0,0,0,.9),inset_0_1px_0_rgba(255,255,255,.07)]";

function channelCount(source: OutletKey, stories: StoryView[], galleryCount: number) {
  switch (source) {
    case "home":
      return Math.max(stories.length, 1);
    case "work":
      return projects.length;
    case "about":
      return 3;
    case "friends":
      return friends.apps.length;
    case "gallery":
      return Math.max(galleryCount, 1);
  }
}

const GALLERY_PICKS = 5;
const GALLERY_DECK_KEY = "crt-gallery-deck";

function shufflePhotos(pool: string[]): string[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function channelColor(source: OutletKey, index: number, stories: StoryView[]) {
  switch (source) {
    case "home":
      return stories[index]?.color ?? "var(--color-cyan)";
    case "work":
      return WORK_COLORS[index % WORK_COLORS.length];
    case "about":
      return (
        ["var(--color-violet)", "var(--color-cyan)", "var(--color-amber)"][index] ??
        "var(--color-violet)"
      );
    case "friends":
      return "var(--color-cyan)";
    case "gallery":
      return "var(--color-amber)";
  }
}

type Broken = { x: number; y: number; arms: string[]; ring: string; facets: string[] };

const SMOKE = [
  { ox: -4, oy: 0, dx: -46, dy: -150, dur: 2.8, delay: 0, size: 54, op: 0.45 },
  { ox: 2, oy: -2, dx: 30, dy: -180, dur: 3.2, delay: 0.4, size: 66, op: 0.5 },
  { ox: 5, oy: 1, dx: 62, dy: -140, dur: 2.6, delay: 0.9, size: 48, op: 0.4 },
  { ox: -2, oy: -4, dx: -18, dy: -210, dur: 3.8, delay: 1.2, size: 78, op: 0.42 },
  { ox: 1, oy: 2, dx: 18, dy: -170, dur: 3.0, delay: 0.2, size: 60, op: 0.48 },
  { ox: -6, oy: -1, dx: -72, dy: -120, dur: 2.4, delay: 1.5, size: 44, op: 0.35 },
  { ox: 3, oy: 3, dx: 44, dy: -200, dur: 3.5, delay: 0.7, size: 72, op: 0.44 },
];

function buildBreak(cx: number, cy: number): Omit<Broken, "x" | "y"> {
  const armCount = 9;
  const base = Math.random() * Math.PI * 2;
  const arms: string[] = [];
  const mids: Array<[number, number]> = [];

  for (let i = 0; i < armCount; i += 1) {
    const angle = base + (i / armCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
    const length = 26 + Math.random() * 24;
    let x = cx;
    let y = cy;
    let d = `M ${cx.toFixed(1)} ${cy.toFixed(1)}`;
    let travelled = 0;
    let midSet = false;

    while (travelled < length) {
      const step = 5 + Math.random() * 6;
      travelled += step;
      const jitter = (Math.random() - 0.5) * 0.8;
      x += Math.cos(angle + jitter) * step;
      y += Math.sin(angle + jitter) * step * 0.75;
      d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
      if (!midSet && travelled >= length * 0.5) {
        mids.push([x, y]);
        midSet = true;
      }
    }

    arms.push(d);
  }

  const ring = `M ${mids.map(([mx, my]) => `${mx.toFixed(1)} ${my.toFixed(1)}`).join(" L ")} Z`;
  const facets: string[] = [];
  for (let i = 0; i < armCount; i += 1) {
    const a = mids[i];
    const b = mids[(i + 1) % armCount];
    facets.push(
      `M ${cx.toFixed(1)} ${cy.toFixed(1)} L ${a[0].toFixed(1)} ${a[1].toFixed(1)} L ${b[0].toFixed(1)} ${b[1].toFixed(1)} Z`,
    );
  }
  return { arms, ring, facets };
}

function BrokenInternals({ broken }: { broken: Broken }) {
  return (
    <>
      <div
        aria-hidden
        className="absolute inset-0 z-10"
        style={{
          background:
            "radial-gradient(120% 120% at 50% 38%, #0e141b 0%, #070b10 62%, #030508 100%)",
        }}
      />
      <svg
        aria-hidden
        viewBox="0 0 100 75"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 z-30 h-full w-full"
      >
        {broken.facets.map((d, i) => (
          <path
            key={`f-${i}`}
            d={d}
            fill={i % 2 ? "rgba(190,225,245,.10)" : "rgba(215,240,255,.16)"}
            stroke="rgba(225,246,255,.5)"
            strokeWidth="0.35"
          />
        ))}
        <path d={broken.ring} fill="none" stroke="rgba(230,248,255,.75)" strokeWidth="0.5" />
        {broken.arms.map((d, i) => (
          <g key={`a-${i}`}>
            <path
              d={d}
              fill="none"
              stroke="rgba(0,0,0,.5)"
              strokeWidth="0.9"
              transform="translate(0.25,0.25)"
            />
            <path d={d} fill="none" stroke="rgba(232,248,255,.8)" strokeWidth="0.45" />
          </g>
        ))}
      </svg>
    </>
  );
}

type Slide = { id: number; dir: 1 | -1; storyIndex: number; itemIndex: number };
type Transition = { id: number; clip: number; to: number };
type WirePaths = {
  w: number;
  h: number;
  wire: string;
  plug: { x: number; y: number; w: number; h: number };
};

/** Orthogonal cable route: straight runs, rounded 90-degree corners. */
function routedPath(pts: Array<[number, number]>, radius: number) {
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const prev = pts[i - 1];
    const cur = pts[i];
    const next = pts[i + 1];
    const v1x = cur[0] - prev[0];
    const v1y = cur[1] - prev[1];
    const v2x = next[0] - cur[0];
    const v2y = next[1] - cur[1];
    const l1 = Math.hypot(v1x, v1y) || 1;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const r = Math.min(radius, l1 / 2, l2 / 2);
    const inX = cur[0] - (v1x / l1) * r;
    const inY = cur[1] - (v1y / l1) * r;
    const outX = cur[0] + (v2x / l2) * r;
    const outY = cur[1] + (v2y / l2) * r;
    d += ` L ${inX.toFixed(1)} ${inY.toFixed(1)} Q ${cur[0].toFixed(1)} ${cur[1].toFixed(1)} ${outX.toFixed(1)} ${outY.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
  return d;
}

type WireLayout = {
  tvRight: number;
  tvTop: number;
  rootW: number;
  rootH: number;
  plugW: number;
  plugH: number;
};

function buildWirePaths(plugLeft: number, plugTop: number, layout: WireLayout): WirePaths {
  const { tvRight, tvTop, rootW, rootH, plugW, plugH } = layout;
  const centerX = plugLeft + plugW / 2;
  const plugBottom = plugTop + plugH;
  const lane = tvRight + 26;
  const runY = plugBottom + 28;
  const exitY = tvTop + 34;
  const radius = 6;
  return {
    w: rootW,
    h: rootH,
    wire: routedPath(
      [
        [tvRight - 4, exitY],
        [lane, exitY],
        [lane, runY],
        [centerX, runY],
        [centerX, plugBottom - 1],
      ],
      radius,
    ),
    plug: { x: plugLeft, y: plugTop, w: plugW, h: plugH },
  };
}

// the failing pixel on the care checks page. it only starts showing from the
// second visit to the page, blinks in and out while alive, dies black on its
// own if you stick around, and falls away when clicked to uncover the p button
function ChecksGlitch({ onPlay }: { onPlay: () => void }) {
  const [shown, setShown] = useState(false);
  const [dead, setDead] = useState(false);
  const [phase, setPhase] = useState<"pixel" | "falling" | "revealed">("pixel");

  useEffect(() => {
    if (phase !== "pixel" || dead) return;
    const id = window.setTimeout(() => setDead(true), PIXEL_DEAD_MS);
    return () => window.clearTimeout(id);
  }, [phase, dead]);

  useEffect(() => {
    if (dead) setShown(true);
  }, [dead]);

  // blink in and out so catching it takes a little patience
  useEffect(() => {
    if (phase !== "pixel" || dead) return;
    let id = 0;
    const schedule = (next: boolean, delay: number) => {
      id = window.setTimeout(() => {
        setShown(next);
        if (next) schedule(false, 900 + Math.random() * 1100);
        else schedule(true, 1100 + Math.random() * 2100);
      }, delay);
    };
    schedule(true, 700 + Math.random() * 1300);
    return () => window.clearTimeout(id);
  }, [phase, dead]);

  useEffect(() => {
    if (phase !== "falling") return;
    const id = window.setTimeout(() => setPhase("revealed"), 640);
    return () => window.clearTimeout(id);
  }, [phase]);

  const state = phase !== "pixel" ? phase : dead ? "dead" : shown ? "flicker" : "hidden";

  return (
    <span
      data-crt-dead-pixel
      data-state={state}
      className="relative inline-block h-[35px] w-[35px] shrink-0"
    >
      {phase !== "pixel" ? (
        <button
          type="button"
          data-crt-p-button
          aria-label="p, play pong"
          title="play pong"
          onClick={(e) => {
            e.stopPropagation();
            (document.activeElement as HTMLElement | null)?.blur();
            onPlay();
          }}
          className="crt-p-reveal absolute inset-0 z-0 flex cursor-pointer items-center justify-center rounded-[2px] border-2 border-black bg-[#f2f5f6] font-mono text-[1.3rem] font-extrabold leading-none text-black shadow-[0_1px_0_#04070a,0_0_0_2px_rgba(255,255,255,.35)] transition-[filter,transform] hover:brightness-105 active:translate-y-[1px]"
        >
          P
        </button>
      ) : null}
      {phase !== "revealed" && (dead || shown) ? (
        <button
          type="button"
          data-crt-pixel-square
          aria-label={dead ? "dead pixel" : "flickering pixel"}
          title={dead ? "dead pixel" : "flickering pixel"}
          onClick={(e) => {
            e.stopPropagation();
            if (phase === "pixel") setPhase("falling");
          }}
          className={`absolute inset-0 z-10 grid cursor-pointer grid-cols-5 grid-rows-5 overflow-hidden bg-black p-0 ${
            dead ? "" : "crt-pixel-flash"
          } ${phase === "falling" ? "crt-pixel-fall pointer-events-none" : ""}`}
        >
          {dead
            ? null
            : Array.from({ length: 25 }).map((_, i) => (
                <span
                  key={i}
                  aria-hidden
                  className="crt-pixel-cell block"
                  style={{
                    background: i % 4 === 0 ? "var(--color-cyan)" : "#f4feff",
                    animationDelay: `${(((i * 7) % 13) / 13).toFixed(3)}s`,
                    animationDuration: `${(0.55 + ((i * 5) % 7) / 10).toFixed(2)}s`,
                  }}
                />
              ))}
        </button>
      ) : null}
    </span>
  );
}

function StatFace({
  story,
  item,
  onPlayPong,
  checksEligible = false,
}: {
  story: StoryView;
  item: StoryItem;
  onPlayPong?: () => void;
  checksEligible?: boolean;
}) {
  const eff = item.value.length + (item.unit ? item.unit.length * 0.34 + 0.4 : 0);
  const size = Math.min(26, 84 / (eff * 0.62));
  const isChecks =
    story.key === "care" && item.key === "checks" && Boolean(onPlayPong) && checksEligible;

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
        <div className="flex items-center justify-center gap-[2cqw]">
          <div
            className="font-mono leading-none tabular-nums tracking-tight"
            style={{ fontSize: `${size}cqw`, textShadow: "0 0 0.12em rgba(255,255,255,.45)" }}
          >
            {item.value}
            {item.unit ? <span className="text-[0.32em] text-ink/65">{item.unit}</span> : null}
          </div>
          {isChecks && onPlayPong ? <ChecksGlitch onPlay={onPlayPong} /> : null}
        </div>
        <div className="mono-label mt-[1.2cqw] text-[0.78rem] font-extrabold uppercase tracking-[0.2em] text-ink sm:text-[0.82rem]">
          {item.label}
        </div>
      </div>
      <p className="max-w-[85%] border-l-2 border-ink/50 pl-[1.6cqw] text-left text-[0.78rem] font-semibold leading-snug text-ink sm:text-[0.95rem]">
        {item.note ?? story.sentence}
      </p>
    </div>
  );
}

const PROJECT_REPOS: Record<string, string> = {
  "stygai-status-a-homelab-status-service": "https://github.com/awaleha/stygai-status",
  "crt-homepage": "https://github.com/awaleha/crt-homepage",
  "wg-messenger": "https://github.com/awaleha/wg-messenger",
  "lol-match-data-app": "https://github.com/awaleha/LoLMatchDataApp",
};

function ProjectFace({ project, page }: { project: Project; page: number }) {
  const size = Math.min(19, 84 / (project.title.length * 0.55));
  const repo = PROJECT_REPOS[project.slug];
  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col justify-center">
        {page === 0 ? (
          <div className="flex flex-col items-center justify-center">
            <div
              className="font-display font-semibold leading-none tracking-tight"
              style={{ fontSize: `${size}cqw`, textShadow: "0 0 0.12em rgba(255,255,255,.45)" }}
            >
              {project.title}
            </div>
            <div className="mono-label mt-[1.2cqw] font-bold uppercase tracking-[0.2em] text-ink">
              {project.status}
            </div>
          </div>
        ) : null}
        {page === 1 ? (
          <div className="max-w-[92%]">
            <div className="font-display text-[1.2rem] font-bold tracking-tight sm:text-[1.45rem]">
              {project.title}
            </div>
            <p className="mt-[1.2cqw] text-[0.9rem] font-semibold leading-relaxed text-ink sm:text-[1.08rem]">
              {project.summary}
            </p>
          </div>
        ) : null}
        {page === 2 ? (
          <div className="flex flex-col items-center justify-center text-center">
            <div className="font-display text-[1.2rem] font-bold tracking-tight sm:text-[1.45rem]">
              {project.title}
            </div>
            <div className="mt-[2cqw] flex flex-wrap items-center justify-center gap-2">
              {repo ? (
                <a
                  href={repo}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex max-w-full items-center gap-2 break-all rounded-[6px] border-2 border-ink/70 bg-ink/10 px-3 py-2 font-mono text-[0.68rem] font-bold tracking-[0.01em] text-ink underline decoration-ink/50 underline-offset-4 transition-colors hover:bg-ink/20 sm:px-4 sm:text-[0.88rem]"
                >
                  {repo.replace("https://", "")}
                  <span aria-hidden>↗</span>
                </a>
              ) : null}
              <a
                href={`/work/${project.slug}`}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-2 rounded-[6px] border-2 border-ink/50 bg-ink/5 px-3 py-2 font-mono text-[0.68rem] font-bold tracking-[0.02em] text-ink underline decoration-ink/40 underline-offset-4 transition-colors hover:bg-ink/15 sm:px-4 sm:text-[0.88rem]"
              >
                case study
                <span aria-hidden>→</span>
              </a>
            </div>
          </div>
        ) : null}
      </div>
      <div className="border-l-2 border-ink/40 pl-[1.4cqw] font-mono text-[0.6rem] font-bold uppercase tracking-[0.12em] text-ink/70 sm:text-[0.7rem]">
        stack · {project.stack.join(" · ")}
      </div>
    </div>
  );
}

function FriendFace({ app }: { app: (typeof friends.apps)[number] }) {
  const size = Math.min(22, 84 / (Math.max(1, app.name.length) * 0.62));
  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
        <div
          className="font-display font-semibold leading-none tracking-tight"
          style={{ fontSize: `${size}cqw`, textShadow: "0 0 0.12em rgba(255,255,255,.45)" }}
        >
          {app.name}
        </div>
        <div className="mono-label mt-[1.2cqw] font-bold uppercase tracking-[0.2em] text-ink">
          status · {app.status}
        </div>
      </div>
      <div className="space-y-[0.6cqw]">
        <p className="max-w-[90%] border-l-2 border-ink/50 pl-[1.6cqw] text-left text-[0.78rem] font-semibold leading-snug text-ink sm:text-[0.95rem]">
          {app.description}
        </p>
        <div className="font-mono text-[0.65rem] font-bold tracking-[0.06em] text-ink/75 sm:text-[0.78rem]">
          {app.host}
        </div>
      </div>
    </div>
  );
}

function AboutCredits({ paused }: { paused: boolean }) {
  return (
    <div
      className="mock-credits absolute inset-x-0 top-0 animate-[mock-credits_80s_linear_infinite] space-y-[2.4cqw]"
      style={{ animationPlayState: paused ? "paused" : "running" }}
    >
      <div>
        <div className="font-display text-[1.15rem] font-bold tracking-tight sm:text-[1.35rem]">
          about
        </div>
        {about.intro.map((p, i) => (
          <p
            key={i}
            className="mt-[1.2cqw] text-[0.78rem] font-medium leading-relaxed text-ink/90 sm:text-[0.92rem]"
          >
            {p}
          </p>
        ))}
      </div>
      <div>
        <div className="font-display text-[1.15rem] font-bold tracking-tight sm:text-[1.35rem]">
          technical skills
        </div>
        {about.skills.map((skill) => (
          <div key={skill.name} className="mt-[1.4cqw] border-l-2 border-ink/40 pl-[1.4cqw]">
            <div className="font-mono text-[0.62rem] font-bold uppercase tracking-[0.14em] text-ink sm:text-[0.7rem]">
              {skill.name}
            </div>
            <div className="mt-0.5 text-[0.72rem] font-medium leading-snug text-ink/85 sm:text-[0.85rem]">
              {skill.detail}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AboutResume() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-[1.6cqw] text-center">
      <div className="font-display text-[2rem] font-semibold leading-none tracking-tight sm:text-[2.6rem]">
        resume
      </div>
      <a
        href="/resume.html"
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="mt-[1cqw] inline-flex max-w-full items-center gap-2 break-all rounded-[6px] border-2 border-ink/70 bg-ink/10 px-3 py-2 font-mono text-[0.72rem] font-bold tracking-[0.01em] text-ink underline decoration-ink/50 underline-offset-4 transition-colors hover:bg-ink/20 sm:px-4 sm:text-[0.9rem]"
      >
        awale-hassan-resume.html
        <span aria-hidden>↗</span>
      </a>
    </div>
  );
}

const CONTACT_LINKS = [
  {
    label: "email",
    value: "him@awalehassan.com",
    href: "mailto:him@awalehassan.com",
    copy: "him@awalehassan.com",
  },
  {
    label: "linkedin",
    value: "in/awale-hassan-a50a59228",
    href: "https://www.linkedin.com/in/awale-hassan-a50a59228",
    copy: "https://www.linkedin.com/in/awale-hassan-a50a59228",
  },
  {
    label: "github",
    value: "github.com/awaleha",
    href: "https://github.com/awaleha",
    copy: "https://github.com/awaleha",
  },
];

function AboutContact({ onCopy }: { onCopy: (label: string, value: string) => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-[1.3cqw] text-center">
      <div className="font-display text-[2rem] font-semibold leading-none tracking-tight sm:text-[2.6rem]">
        contact
      </div>
      <div className="mt-[1cqw] flex flex-col items-center gap-[0.9cqw]">
        {CONTACT_LINKS.map((link) => (
          <a
            key={link.label}
            href={link.href}
            target={link.href.startsWith("mailto:") ? undefined : "_blank"}
            rel="noopener noreferrer"
            onClick={(e) => {
              e.stopPropagation();
              if (window.matchMedia("(max-width: 639px)").matches) {
                e.preventDefault();
                onCopy(link.label, link.copy);
              }
            }}
            className="inline-flex max-w-full items-center gap-2 rounded-[6px] border-2 border-ink/60 bg-ink/10 px-2.5 py-1.5 text-ink transition-colors hover:bg-ink/20 sm:gap-2.5 sm:px-4"
          >
            <span className="mono-label w-16 text-right font-bold uppercase tracking-[0.04em] text-ink/70">
              {link.label}
            </span>
            <span className="break-all font-mono text-[0.68rem] font-bold tracking-[0.01em] sm:text-[0.88rem]">
              {link.value}
            </span>
          </a>
        ))}
      </div>
      <div className="font-mono text-[0.58rem] font-bold uppercase tracking-[0.12em] text-ink/65 sm:hidden">
        tap a link to copy
      </div>
    </div>
  );
}

function StickyNote({
  color,
  compact = false,
  burning = false,
}: {
  color: string;
  compact?: boolean;
  burning?: boolean;
}) {
  const hand = {
    fontFamily: "'Caveat', 'Segoe Print', 'Bradley Hand', cursive",
    textShadow: "0 0 0.6px rgba(185,28,28,.6)",
  };
  return (
    <div
      data-sticky-note="1"
      className={`relative select-none -rotate-[5deg] ${compact ? "w-32" : "w-44"}`}
    >
      <div className={burning ? "crt-note-burn" : ""}>
        <div
          className="relative"
          style={{
            filter:
              "drop-shadow(0 18px 24px rgba(0,0,0,.6)) drop-shadow(0 3px 4px rgba(0,0,0,.35))",
          }}
        >
          <div
            className={`relative ${compact ? "p-2.5 pb-6" : "p-4 pb-9"}`}
            style={{
              clipPath:
                "polygon(0% 1.6%, 9% 0.2%, 23% 1.4%, 39% 0.3%, 55% 1.5%, 72% 0.4%, 88% 1.6%, 100% 0.7%, 99.3% 22%, 100% 44%, 99.2% 66%, 100% 84%, 99.7% 100%, 90% 97.2%, 76% 98.9%, 61% 96.4%, 45% 99.2%, 30% 96.6%, 15% 99.4%, 2.2% 97.6%, 0.7% 78%, 0% 55%, 0.8% 32%)",
              background: `linear-gradient(168deg, color-mix(in srgb, ${color} 38%, #fffdf0) 0%, color-mix(in srgb, ${color} 58%, #f6efcf) 52%, color-mix(in srgb, ${color} 46%, #d2caa0) 100%)`,
            }}
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.18] mix-blend-multiply"
              style={{ backgroundImage: NOISE_BG, backgroundSize: "120px 90px" }}
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-3 bg-[linear-gradient(180deg,rgba(255,255,255,.45),transparent)]" />
            <div className="pointer-events-none absolute inset-x-1 top-[30%] h-px -rotate-[1.2deg] bg-black/10 shadow-[0_1px_0_rgba(255,255,255,.4)]" />
            <div className="relative">
              <span
                className={`-ml-1 block -rotate-2 font-bold leading-[0.78] text-[#b91c1c] ${compact ? "text-[1.55rem]" : "text-[2.2rem]"}`}
                style={hand}
              >
                Give it a
              </span>
              <span
                className={`-ml-1 block rotate-[1.5deg] font-bold leading-[0.9] text-[#b91c1c] ${compact ? "text-[1.55rem]" : "text-[2.2rem]"}`}
                style={hand}
              >
                whack!!
              </span>
              <svg
                viewBox="0 0 120 10"
                className={`-rotate-1 ${compact ? "mt-0.5 h-2 w-16" : "mt-0.5 h-2.5 w-28"}`}
                fill="none"
                aria-hidden
              >
                <path
                  d="M 3 6 C 22 1.5, 42 8.5, 62 4.5 C 80 1.5, 100 7, 117 4"
                  stroke="#b91c1c"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  opacity="0.75"
                />
              </svg>
              <span
                className={`mt-0.5 block -rotate-2 pr-1 text-right font-bold leading-none text-[#b91c1c] ${compact ? "text-[1.3rem]" : "text-[1.9rem]"}`}
                style={hand}
              >
                -Awale
              </span>
            </div>
            <span
              className={`pointer-events-none absolute bottom-0 right-0 ${compact ? "size-5" : "size-7"}`}
              style={{
                clipPath: "polygon(100% 0, 100% 100%, 0 100%)",
                background: `linear-gradient(135deg, color-mix(in srgb, ${color} 30%, #fffdf0) 0%, color-mix(in srgb, ${color} 62%, #b6ad7c) 60%, color-mix(in srgb, ${color} 40%, #6f6748) 100%)`,
                boxShadow: "-3px -3px 6px rgba(0,0,0,.25)",
              }}
            />
          </div>
        </div>
      </div>
      {burning ? <div aria-hidden className="crt-note-flame" /> : null}
    </div>
  );
}

const PLASMA_T_PATH =
  "M30 51.2 Q30 50 31.2 50 H67 V45 Q67 43 69 43 H76 Q78 43 78 45 V63 Q78 65 76 65 H69 Q67 65 67 63 V58 H31.2 Q30 58 30 56.8 Z";

const LEVER_THROW_MS = 650;
const LEVER_POWER_AT_MS = 360;

type LeverAnim = "crt-lever-anim-down" | "crt-lever-anim-up";

type BoltGeo = {
  main: string;
  branches: string[];
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  w: number;
  h: number;
};

function buildBolt(x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const steps = 15;
  const jitter = Math.max(9, Math.min(42, len * 0.065));
  const points: Array<[number, number]> = [[x1, y1]];
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const taper = Math.sin(Math.PI * t);
    const off = (Math.random() * 2 - 1) * jitter * taper;
    const along = (Math.random() - 0.5) * len * 0.025;
    points.push([x1 + dx * t + nx * off + ux * along, y1 + dy * t + ny * off + uy * along]);
  }
  points.push([x2, y2]);
  const toPath = (pts: Array<[number, number]>) =>
    pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const baseAngle = Math.atan2(dy, dx);
  const branches: string[] = [];
  for (let b = 0; b < 3; b += 1) {
    const idx = 3 + Math.floor(Math.random() * Math.max(1, steps - 7));
    const [sx, sy] = points[idx];
    const angle = baseAngle + (b % 2 === 0 ? -1 : 1) * (0.5 + Math.random() * 0.7);
    const blen = len * (0.14 + Math.random() * 0.15);
    const bpts: Array<[number, number]> = [[sx, sy]];
    for (let j = 1; j <= 5; j += 1) {
      const bt = j / 5;
      const bj = Math.max(4, jitter * 0.55) * (1 - bt * 0.25);
      bpts.push([
        sx + Math.cos(angle) * blen * bt + (Math.random() - 0.5) * bj * 2,
        sy + Math.sin(angle) * blen * bt + (Math.random() - 0.5) * bj * 2,
      ]);
    }
    branches.push(toPath(bpts));
  }
  return { main: toPath(points), branches };
}

type ButtonArc = {
  id: number;
  paths: string[];
  x: number;
  y: number;
  w: number;
  h: number;
};

function buildSparkPaths(x: number, y: number, w: number, h: number) {
  const paths: string[] = [];
  const count = 6;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
    const len = 55 + Math.random() * 75;
    let ex = x + Math.cos(angle) * len;
    let ey = y + Math.sin(angle) * len;
    ex = Math.min(w - 8, Math.max(8, ex));
    ey = Math.min(h - 8, Math.max(8, ey));
    const dx = ex - x;
    const dy = ey - y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;
    const steps = 6;
    const jitter = Math.min(16, dist * 0.16);
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      const off = s === steps ? 0 : (Math.random() * 2 - 1) * jitter * Math.sin(Math.PI * t);
      d += ` L${(x + dx * t + nx * off).toFixed(1)} ${(y + dy * t + ny * off).toFixed(1)}`;
    }
    paths.push(d);
  }
  return paths;
}

function LeverSwitch({
  down,
  powered,
  anim,
  onToggle,
}: {
  down: boolean;
  powered: boolean;
  anim: LeverAnim | null;
  onToggle: () => void;
}) {
  return (
    <div
      data-crt-lever
      data-lever-powered={powered ? "true" : "false"}
      className={`crt-plasma-lever relative h-[108px] w-[98px] shrink-0 drop-shadow-[0_14px_28px_rgba(0,0,0,0.92)] ${
        down ? "crt-lever-down" : ""
      } ${powered ? "crt-lever-powered" : ""} ${anim ?? ""}`}
    >
      <svg
        viewBox="0 0 98 108"
        aria-hidden
        focusable="false"
        className="pointer-events-none block h-full w-full overflow-hidden"
      >
        <defs>
          <linearGradient id="lvp-shell" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1a2634" />
            <stop offset="0.45" stopColor="#0b1119" />
            <stop offset="1" stopColor="#04070b" />
          </linearGradient>
          <radialGradient id="lvp-halo" cx="0.28" cy="0.5" r="0.85">
            <stop offset="0" stopColor="#22d3ee" stopOpacity="0.4" />
            <stop offset="0.45" stopColor="#0e7490" stopOpacity="0.13" />
            <stop offset="1" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
          <linearGradient
            id="lvp-blade-off"
            x1="0"
            y1="43"
            x2="0"
            y2="65"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#243342" />
            <stop offset="0.5" stopColor="#131d28" />
            <stop offset="1" stopColor="#080e15" />
          </linearGradient>
          <linearGradient
            id="lvp-blade-on"
            x1="0"
            y1="43"
            x2="0"
            y2="65"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#a5f3fc" />
            <stop offset="0.36" stopColor="#22d3ee" />
            <stop offset="0.72" stopColor="#0891b2" />
            <stop offset="1" stopColor="#164e63" />
          </linearGradient>
          <linearGradient id="lvp-hub" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3c4b5c" />
            <stop offset="0.55" stopColor="#1a2430" />
            <stop offset="1" stopColor="#070b10" />
          </linearGradient>
          <filter id="lvp-blur" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="2.4" />
          </filter>
          <filter id="lvp-blur-sm" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="1.1" />
          </filter>
        </defs>

        <polygon
          points="1,12 12,1 86,1 97,12 97,96 86,107 12,107 1,96"
          fill="url(#lvp-shell)"
          className="crt-plasma-frame"
          strokeWidth="1"
        />
        <ellipse
          className="crt-plasma-halo"
          cx="38"
          cy="54"
          rx="40"
          ry="42"
          fill="url(#lvp-halo)"
        />

        <rect
          className="crt-plasma-pip"
          x="7.6"
          y="42"
          width="3"
          height="6"
          rx="1"
          fill="#22d3ee"
        />
        <rect
          className="crt-plasma-pip"
          x="7.6"
          y="50"
          width="3"
          height="6"
          rx="1"
          fill="#a78bfa"
        />
        <rect
          className="crt-plasma-pip"
          x="7.6"
          y="58"
          width="3"
          height="6"
          rx="1"
          fill="#22d3ee"
        />

        <g className="crt-lever-arm">
          <path
            className="crt-plasma-glow"
            d={PLASMA_T_PATH}
            fill="#22d3ee"
            filter="url(#lvp-blur)"
          />
          <rect
            x="24"
            y="45.5"
            width="11"
            height="17"
            rx="3.2"
            fill="url(#lvp-hub)"
            stroke="#05090d"
            strokeWidth="0.8"
          />
          <path
            d={PLASMA_T_PATH}
            fill="url(#lvp-blade-off)"
            stroke="#3a4e60"
            strokeWidth="0.65"
            strokeLinejoin="round"
          />
          <path
            className="crt-plasma-blade-on"
            d={PLASMA_T_PATH}
            fill="url(#lvp-blade-on)"
            stroke="#bdf3fb"
            strokeWidth="0.65"
            strokeLinejoin="round"
          />
          <g className="crt-plasma-core">
            <path
              d="M32 54 H71 M72.5 46 V62"
              fill="none"
              stroke="#22d3ee"
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.5"
              filter="url(#lvp-blur-sm)"
            />
            <path
              d="M32 54 H70 M72.5 46.5 V61.5"
              fill="none"
              stroke="#f2feff"
              strokeWidth="1.55"
              strokeLinecap="round"
            />
          </g>
        </g>

        <circle cx="26" cy="54" r="9.4" fill="url(#lvp-hub)" stroke="#060a0e" strokeWidth="0.9" />
        <circle
          className="crt-plasma-ring"
          cx="26"
          cy="54"
          r="7.2"
          fill="none"
          stroke="#22d3ee"
          strokeWidth="1"
        />
        <circle
          className="crt-plasma-ring-glow"
          cx="26"
          cy="54"
          r="7.2"
          fill="none"
          stroke="#67e8f9"
          strokeWidth="2.4"
          filter="url(#lvp-blur-sm)"
        />
        <circle cx="26" cy="54" r="3.6" fill="#09131c" stroke="#3d5a70" strokeWidth="0.6" />
        <circle className="crt-plasma-dot" cx="26" cy="54" r="1.6" fill="#a5f3fc" />
        <path
          d="M21.4 48.8 A7 7 0 0 1 30.2 48.2"
          fill="none"
          stroke="#e0fbff"
          strokeWidth="0.55"
          strokeLinecap="round"
          opacity="0.55"
        />
      </svg>
      <button
        type="button"
        role="switch"
        aria-checked={down}
        aria-label="plasma breaker lever"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        className="absolute inset-0 z-10 cursor-pointer rounded-[0.55rem]"
      />
    </div>
  );
}

function IdleLogo({
  hostRef,
  accent,
}: { hostRef: RefObject<HTMLDivElement | null>; accent: string }) {
  const logoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const logo = logoRef.current;
    const host = hostRef.current;
    if (!logo || !host) return;
    let colorIdx = Math.max(0, LOGO_COLORS.indexOf(accent));
    logo.style.color = LOGO_COLORS[colorIdx] ?? LOGO_COLORS[0];
    let wordIdx = 0;
    logo.textContent = IDLE_WORDS[wordIdx];
    let maxX = Math.max(0, host.clientWidth - logo.offsetWidth);
    let maxY = Math.max(0, host.clientHeight - logo.offsetHeight);
    let x = maxX / 2;
    let y = maxY / 2;
    const speed = 110;
    const ratio = 0.76;
    let vx = (Math.random() < 0.5 ? -1 : 1) * speed * ratio;
    let vy = (Math.random() < 0.5 ? -1 : 1) * speed * Math.sqrt(1 - ratio * ratio);
    logo.style.transform = `translate3d(${x}px, ${y}px, 0)`;

    const ro = new ResizeObserver(() => {
      maxX = Math.max(0, host.clientWidth - logo.offsetWidth);
      maxY = Math.max(0, host.clientHeight - logo.offsetHeight);
    });
    ro.observe(host);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      x += vx * dt;
      y += vy * dt;
      let hitX = false;
      let hitY = false;
      if (x <= 0) {
        x = 0;
        vx = Math.abs(vx);
        hitX = true;
      } else if (x >= maxX) {
        x = maxX;
        vx = -Math.abs(vx);
        hitX = true;
      }
      if (y <= 0) {
        y = 0;
        vy = Math.abs(vy);
        hitY = true;
      } else if (y >= maxY) {
        y = maxY;
        vy = -Math.abs(vy);
        hitY = true;
      }
      if (hitX || hitY) {
        wordIdx = (wordIdx + 1) % IDLE_WORDS.length;
        logo.textContent = IDLE_WORDS[wordIdx];
        maxX = Math.max(0, host.clientWidth - logo.offsetWidth);
        maxY = Math.max(0, host.clientHeight - logo.offsetHeight);
        x = Math.min(Math.max(x, 0), maxX);
        y = Math.min(Math.max(y, 0), maxY);
      }
      if (hitX && hitY) {
        colorIdx = (colorIdx + 1) % LOGO_COLORS.length;
        logo.style.color = LOGO_COLORS[colorIdx];
      }
      logo.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [hostRef, accent]);

  return (
    <div
      ref={logoRef}
      data-crt-saver="logo"
      aria-hidden
      className="pointer-events-none absolute left-0 top-0 z-[18] select-none whitespace-nowrap font-display text-[1.05rem] font-bold tracking-tight opacity-90 sm:text-2xl"
      style={{ textShadow: "0 0 16px currentColor", willChange: "transform" }}
    >
      awale
    </div>
  );
}

export default function CrtHome() {
  const [channelIndex, setChannelIndex] = useState(0);
  const [channelEpoch, setChannelEpoch] = useState(0);
  const [itemIndex, setItemIndex] = useState(0);
  const [workPage, setWorkPage] = useState(0);
  const [aboutFlipped, setAboutFlipped] = useState(false);
  const [aboutPaused, setAboutPaused] = useState(false);
  const [slide, setSlide] = useState<Slide | null>(null);
  const [transition, setTransition] = useState<Transition | null>(null);
  const [stripOn, setStripOn] = useState(true);
  const [tvOn, setTvOn] = useState(true);
  const [plugOutlet, setPlugOutlet] = useState<number | null>(null);
  const [plugFree, setPlugFree] = useState<{ x: number; y: number } | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [tapeWiggle, setTapeWiggle] = useState(0);
  const [osd, setOsd] = useState<{ id: number; text: string } | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [muted, setMuted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [broken, setBroken] = useState<Broken | null>(null);
  const [showReset, setShowReset] = useState(false);
  const [tripped, setTripped] = useState(false);
  const [flash, setFlash] = useState(0);
  const [surge, setSurge] = useState(0);
  const [screensaver, setScreensaver] = useState<SaverKey | null>(null);
  const [pongActive, setPongActive] = useState(false);
  const [noteBurning, setNoteBurning] = useState(false);
  const [noteGone, setNoteGone] = useState(false);
  const [collapse, setCollapse] = useState(false);
  const [updateNotice, setUpdateNotice] = useState<"blink" | "message" | null>(null);
  const [wires, setWires] = useState<WirePaths | null>(null);
  const [leverDown, setLeverDown] = useState(false);
  const [leverAnim, setLeverAnim] = useState<LeverAnim | null>(null);
  const [powerMode, setPowerMode] = useState(false);
  const [powerPulse, setPowerPulse] = useState(0);
  const [powerShine, setPowerShine] = useState(0);
  const [exploded, setExploded] = useState(false);
  const [bolt, setBolt] = useState<BoltGeo | null>(null);
  const [videoMode, setVideoMode] = useState(false);
  const [videoIndex, setVideoIndex] = useState(0);
  const [videoPaused, setVideoPaused] = useState(false);
  const [galleryPicks, setGalleryPicks] = useState<string[]>([]);
  const [buttonArc, setButtonArc] = useState<ButtonArc | null>(null);
  const clipRef = useRef(0);
  const idRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const tvRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const cordRef = useRef<HTMLElement>(null);
  const socketRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const lastOutletRef = useRef(0);
  const dragPosRef = useRef<{ x: number; y: number } | null>(null);
  const layoutRef = useRef<WireLayout | null>(null);
  const dragMetaRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    grabX: number;
    grabY: number;
    moved: boolean;
    lastX: number;
    lastT: number;
    vx: number;
  } | null>(null);
  const tiltRef = useRef<Animation | null>(null);
  const freeHitsRef = useRef(10);
  const breakerEventsRef = useRef<number[]>([]);
  const prevOnRef = useRef(false);
  const slapAudiosRef = useRef<HTMLAudioElement[]>([]);
  const staticAudioRef = useRef<HTMLAudioElement | null>(null);
  const zapAudioRef = useRef<HTMLAudioElement | null>(null);
  const flameAudioRef = useRef<HTMLAudioElement | null>(null);
  const leverAudioRef = useRef<HTMLAudioElement | null>(null);
  const powerUpAudioRef = useRef<HTMLAudioElement | null>(null);
  const arcAudioRef = useRef<HTMLAudioElement | null>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const repelAudioRef = useRef<HTMLAudioElement | null>(null);
  const explosionAudioRef = useRef<HTMLAudioElement | null>(null);
  const leverBusyRef = useRef(false);
  const leverDownRef = useRef(false);
  const leverPowerTimerRef = useRef<number | null>(null);
  const leverFinishTimerRef = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastVideoSlapRef = useRef(0);
  const videoPositionsRef = useRef<Record<string, number>>({});
  const buttonArcTimerRef = useRef<number | null>(null);
  const noteBurnTimerRef = useRef<number | null>(null);
  const clickAudioRef = useRef<HTMLAudioElement | null>(null);
  const breakAudiosRef = useRef<HTMLAudioElement[]>([]);
  const plugAudiosRef = useRef<{ in: HTMLAudioElement; out: HTMLAudioElement } | null>(null);
  const mutedRef = useRef(false);
  const audioCutRef = useRef(false);
  const galleryPoolRef = useRef<string[]>(gallery.pool);
  const galleryDeckRef = useRef<string[]>([]);
  const reducedMotionRef = useRef(false);
  const osdTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const showUpdateNotice = useCallback(() => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    setUpdateNotice("blink");
    noticeTimerRef.current = window.setTimeout(() => {
      setUpdateNotice("message");
      noticeTimerRef.current = window.setTimeout(() => {
        setUpdateNotice(null);
        noticeTimerRef.current = null;
      }, UPDATE_MESSAGE_MS);
    }, UPDATE_BLINK_MS);
  }, []);
  const saveGalleryDeck = useCallback(() => {
    try {
      window.sessionStorage.setItem(GALLERY_DECK_KEY, JSON.stringify(galleryDeckRef.current));
    } catch {}
  }, []);
  // draw the next set of 5 from the visit's shuffled deck so no photo repeats
  // within a visit until the whole pool is used up (then a fresh deck starts)
  const rerollGallery = useCallback(() => {
    const pool = galleryPoolRef.current;
    if (pool.length === 0) return;
    const allowed = new Set(pool);
    let deck = galleryDeckRef.current.filter((n) => allowed.has(n));
    if (deck.length < GALLERY_PICKS) deck = shufflePhotos(pool);
    const picks = deck.slice(0, Math.min(GALLERY_PICKS, deck.length));
    galleryDeckRef.current = deck.slice(picks.length);
    saveGalleryDeck();
    setGalleryPicks(picks);
  }, [saveGalleryDeck]);
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(GALLERY_DECK_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          galleryDeckRef.current = parsed.filter((n): n is string => typeof n === "string");
        }
      }
    } catch {}
    let cancelled = false;
    fetch("/images/gallery/manifest.json", { cache: "no-cache" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`manifest ${res.status}`))))
      .then((data: unknown) => {
        if (cancelled || !Array.isArray(data)) return;
        const names = data.filter((n): n is string => typeof n === "string" && n.length > 0);
        if (names.length === 0) return;
        galleryPoolRef.current = names;
        const allowed = new Set(names);
        galleryDeckRef.current = galleryDeckRef.current.filter((n) => allowed.has(n));
        saveGalleryDeck();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [saveGalleryDeck]);
  const status = useSystemStatus(showUpdateNotice);
  const stories =
    status.kind === "live" || status.kind === "snapshot"
      ? storiesFromTicker(status.data.ticker)
      : [];
  const slideStory = slide ? (stories[slide.storyIndex] ?? null) : null;
  const slideItem = slide && slideStory ? (slideStory.items[slide.itemIndex] ?? null) : null;

  const activeOutlet = plugOutlet ?? lastOutletRef.current;
  const source = OUTLETS[activeOutlet].key;
  const galleryPhotos: GalleryPhoto[] = galleryPicks.map((name) => ({
    src: `/images/gallery/${name}`,
    alt: "photo",
  }));
  const totalChannels = channelCount(source, stories, galleryPhotos.length);
  const channel = Math.min(channelIndex, totalChannels - 1);
  const story = source === "home" ? (stories[channel] ?? null) : null;
  const item = story ? story.items[Math.min(itemIndex, story.items.length - 1)] : null;
  const project = source === "work" ? projects[channel] : null;
  const friendApp = source === "friends" ? friends.apps[channel] : null;
  const photo = source === "gallery" ? (galleryPhotos[channel] ?? null) : null;
  const accent = channelColor(source, channel, stories);
  const nextIdx = transition ? transition.to : (channel + 1) % totalChannels;
  const nextColor = channelColor(source, nextIdx, stories);
  const plugged = plugOutlet !== null;
  const energized = plugged && stripOn && !tripped;
  const powered = energized || powerMode;
  const on = tvOn && powered;
  const inVideoChannel = powerMode && videoMode;
  const activeVideo = POWER_VIDEOS[videoIndex] ?? POWER_VIDEOS[0];
  const lit = (on && !broken) || collapse;
  const resetReady = broken !== null && showReset;
  // count arrivals at the care checks page once per visit; the glitch only
  // unlocks from the second arrival onward
  const onChecksScreen = source === "home" && story?.key === "care" && item?.key === "checks";
  const checksArrivedRef = useRef(false);
  const [checksEligible, setChecksEligible] = useState(false);
  useEffect(() => {
    if (!onChecksScreen) {
      checksArrivedRef.current = false;
      return;
    }
    if (checksArrivedRef.current) return;
    checksArrivedRef.current = true;
    let visits = 0;
    try {
      visits = Number.parseInt(window.localStorage.getItem(CHECKS_VISITS_KEY) ?? "0", 10) || 0;
    } catch {
      visits = 0;
    }
    visits += 1;
    try {
      window.localStorage.setItem(CHECKS_VISITS_KEY, String(visits));
    } catch {
      // storage unavailable: treat as a first visit
    }
    setChecksEligible(visits >= 2);
  }, [onChecksScreen]);
  const osdLabel =
    source === "home" && story
      ? story.label
      : source === "about"
        ? (["about", "resume", "contact"][channel] ?? "about")
        : OUTLETS[activeOutlet].label;

  const playSlap = useCallback(() => {
    if (mutedRef.current || audioCutRef.current) return;
    const list = slapAudiosRef.current;
    if (list.length === 0) return;
    const audio = list[Math.floor(Math.random() * list.length)];
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const playRepel = useCallback(() => {
    if (mutedRef.current || audioCutRef.current) return;
    const audio = repelAudioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const playStatic = useCallback(() => {
    if (mutedRef.current || audioCutRef.current) return;
    const audio = staticAudioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const playZap = useCallback(() => {
    if (mutedRef.current || audioCutRef.current) return;
    const audio = zapAudioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const playFlame = useCallback(() => {
    if (mutedRef.current || audioCutRef.current) return;
    const audio = flameAudioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const playLever = useCallback(() => {
    if (mutedRef.current || audioCutRef.current) return;
    const audio = leverAudioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const playPowerUp = useCallback(() => {
    if (mutedRef.current || audioCutRef.current) return;
    const audio = powerUpAudioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const playArc = useCallback(() => {
    if (mutedRef.current || audioCutRef.current) return;
    const audio = arcAudioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const playBreak = useCallback(() => {
    if (mutedRef.current || audioCutRef.current) return;
    const list = breakAudiosRef.current;
    if (list.length === 0) return;
    const audio = list[Math.floor(Math.random() * list.length)];
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const playClick = useCallback(() => {
    if (mutedRef.current || audioCutRef.current) return;
    const audio = clickAudioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const playPlug = useCallback((kind: "in" | "out") => {
    if (mutedRef.current || audioCutRef.current) return;
    const audio = plugAudiosRef.current?.[kind];
    if (!audio) return;
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const showOsd = useCallback((text: string) => {
    idRef.current += 1;
    const id = idRef.current;
    setOsd({ id, text });
    if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
    osdTimerRef.current = window.setTimeout(() => {
      setOsd((cur) => (cur && cur.id === id ? null : cur));
    }, 1500);
  }, []);

  const rejectFriends = useCallback(() => {
    setTapeWiggle((n) => n + 1);
  }, []);

  const tripBreaker = useCallback(() => {
    if (tripped) return;
    breakerEventsRef.current = [];
    setTransition(null);
    setSlide(null);
    setTripped(true);
    setStripOn(false);
    playClick();
    playZap();
    showOsd("breaker tripped");
    if (on && !reducedMotionRef.current) {
      setSurge((n) => n + 1);
      const tv = tvRef.current;
      if (tv) {
        tiltRef.current?.cancel();
        tiltRef.current = tv.animate(
          [
            { transform: "translate(0px, 0px) rotate(0deg)" },
            { transform: "translate(-11px, 3px) rotate(-2.4deg)" },
            { transform: "translate(12px, -3px) rotate(2.6deg)" },
            { transform: "translate(-9px, -2px) rotate(-1.9deg)" },
            { transform: "translate(8px, 2px) rotate(1.6deg)" },
            { transform: "translate(-4px, 1px) rotate(-0.8deg)" },
            { transform: "translate(0px, 0px) rotate(0deg)" },
          ],
          { duration: 430, easing: "linear" },
        );
      }
    }
  }, [tripped, on, playClick, playZap, showOsd]);

  const registerPlugIn = useCallback(() => {
    const now = performance.now();
    const recent = breakerEventsRef.current.filter((t) => now - t <= BREAKER_WINDOW_MS);
    recent.push(now);
    breakerEventsRef.current = recent;
    if (recent.length >= BREAKER_EVENTS) tripBreaker();
  }, [tripBreaker]);

  const toggleMuted = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    try {
      window.localStorage.setItem("crt-muted", next ? "1" : "0");
    } catch {}
    if (next) {
      try {
        musicAudioRef.current?.pause();
      } catch {}
      const all = [
        ...slapAudiosRef.current,
        ...breakAudiosRef.current,
        staticAudioRef.current,
        zapAudioRef.current,
        clickAudioRef.current,
        flameAudioRef.current,
        leverAudioRef.current,
        powerUpAudioRef.current,
        arcAudioRef.current,
        repelAudioRef.current,
        explosionAudioRef.current,
        plugAudiosRef.current?.in ?? null,
        plugAudiosRef.current?.out ?? null,
      ];
      for (const audio of all) {
        if (!audio) continue;
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {}
      }
    }
  }, []);

  const silenceAudio = useCallback(() => {
    const all: Array<HTMLAudioElement | null> = [
      musicAudioRef.current,
      ...slapAudiosRef.current,
      ...breakAudiosRef.current,
      staticAudioRef.current,
      zapAudioRef.current,
      clickAudioRef.current,
      flameAudioRef.current,
      leverAudioRef.current,
      powerUpAudioRef.current,
      arcAudioRef.current,
      repelAudioRef.current,
      plugAudiosRef.current?.in ?? null,
      plugAudiosRef.current?.out ?? null,
    ];
    for (const audio of all) {
      if (!audio) continue;
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {}
    }
    const v = videoRef.current;
    if (v) {
      try {
        v.pause();
      } catch {}
    }
  }, []);

  const explodeTV = useCallback(() => {
    if (audioCutRef.current) return;
    audioCutRef.current = true;
    setExploded(true);
    setScreensaver(null);
    setPongActive(false);
    setTransition(null);
    setSlide(null);
    setOsd(null);
    setToast(null);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setUpdateNotice(null);
    setVideoPaused(true);
    silenceAudio();
    if (!mutedRef.current) {
      const boom = explosionAudioRef.current;
      if (boom) {
        try {
          boom.currentTime = 0;
          void boom.play().catch(() => {});
        } catch {}
      }
    }
  }, [silenceAudio]);

  const copyContact = useCallback(async (label: string, value: string) => {
    let ok = true;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const ta = document.createElement("textarea");
        ta.value = value;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        ta.remove();
      }
    } catch {
      ok = false;
    }
    const text = ok ? `copied ${label}` : "copy failed";
    idRef.current += 1;
    const id = idRef.current;
    setToast({ id, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((cur) => (cur && cur.id === id ? null : cur));
    }, 1800);
  }, []);

  const completeTransition = useCallback(
    (id: number) => {
      if (!transition || transition.id !== id) return;
      setChannelIndex(transition.to);
      setItemIndex(0);
      setWorkPage(0);
      setAboutFlipped(false);
      setAboutPaused(false);
      setSlide(null);
      setTransition(null);
      setChannelEpoch((e) => e + 1);
    },
    [transition],
  );

  const changeChannel = useCallback(
    (delta: number) => {
      if (transition || !on || broken) return;
      if (inVideoChannel) {
        playStatic();
        setVideoMode(false);
        setVideoPaused(false);
        lastVideoSlapRef.current = 0;
        return;
      }
      const isGallery = source === "gallery";
      if (isGallery) rerollGallery();
      const to = isGallery ? 0 : (channel + delta + totalChannels) % totalChannels;
      if (reducedMotionRef.current) {
        playStatic();
        freeHitsRef.current = 10;
        setSlide(null);
        setChannelIndex(to);
        setItemIndex(0);
        setWorkPage(0);
        setAboutFlipped(false);
        setAboutPaused(false);
        setTransition(null);
        setChannelEpoch((e) => e + 1);
        return;
      }
      const clip = clipRef.current;
      clipRef.current = (clip + 1) % CLIP_COUNT;
      idRef.current += 1;
      playStatic();
      freeHitsRef.current = 10;
      setSlide(null);
      setTransition({ id: idRef.current, clip, to });
    },
    [channel, totalChannels, transition, on, broken, inVideoChannel, source, rerollGallery, playStatic],
  );

  const changeItem = useCallback(
    (delta: 1 | -1) => {
      if (transition || !on || broken || inVideoChannel || source !== "home" || !story) return;
      const items = story.items;
      if (items.length <= 1) return;
      const next = (itemIndex + delta + items.length) % items.length;
      idRef.current += 1;
      setSlide({ id: idRef.current, dir: delta, storyIndex: channel, itemIndex });
      setItemIndex(next);
    },
    [source, story, channel, itemIndex, transition, on, broken, inVideoChannel],
  );

  const handleVideoSlap = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    const now = performance.now();
    const double = now - lastVideoSlapRef.current < 400;
    lastVideoSlapRef.current = double ? 0 : now;
    if (double) {
      try {
        v.currentTime = 0;
      } catch {}
      v.muted = mutedRef.current;
      void v.play().catch(() => {});
      setVideoPaused(false);
      showOsd("restarted");
      return;
    }
    if (v.paused) {
      v.muted = mutedRef.current;
      void v.play().catch(() => {});
      setVideoPaused(false);
      showOsd("playing");
    } else {
      v.pause();
      setVideoPaused(true);
      showOsd("paused");
    }
  }, [showOsd]);

  const slapTV = useCallback(
    (point?: { clientX: number; clientY: number }) => {
      if (transition || broken || !on || exploded || pongActive) return;
      if (powerMode) {
        // power mode: the slap bounces off — repel sound + a colourful shine, no tilt,
        // no channel change, and the glass can never break
        playRepel();
        setPowerShine((n) => n + 1);
        if (inVideoChannel) handleVideoSlap();
        return;
      }
      const el = tvRef.current;
      let frac = 0.5;
      let fracY = 0.4;
      if (el) {
        const rect = el.getBoundingClientRect();
        if (point) {
          frac = Math.min(1, Math.max(0, (point.clientX - rect.left) / rect.width));
          fracY = Math.min(1, Math.max(0, (point.clientY - rect.top) / rect.height));
        }
        if (!reducedMotionRef.current) {
          // slap left side -> shove and tilt right, slap right side -> left; harder toward the edges
          const side = frac < 0.5 ? 1 : -1;
          const edge = Math.abs(frac - 0.5) * 2;
          const deg = side * (2.4 + edge * 2.8);
          const shove = side * (5 + edge * 6);
          tiltRef.current?.cancel();
          tiltRef.current = el.animate(
            [
              { transform: "translate(0px, 0px) rotate(0deg)" },
              {
                transform: `translate(${(shove * 0.9).toFixed(1)}px, 2px) rotate(${(deg * 0.95).toFixed(2)}deg)`,
                offset: 0.18,
              },
              {
                transform: `translate(${(-shove * 0.4).toFixed(1)}px, -1px) rotate(${(-deg * 0.38).toFixed(2)}deg)`,
                offset: 0.44,
              },
              {
                transform: `translate(${(shove * 0.18).toFixed(1)}px, 1px) rotate(${(deg * 0.17).toFixed(2)}deg)`,
                offset: 0.64,
              },
              {
                transform: `translate(${(-shove * 0.06).toFixed(1)}px, 0px) rotate(${(-deg * 0.06).toFixed(2)}deg)`,
                offset: 0.82,
              },
              { transform: "translate(0px, 0px) rotate(0deg)" },
            ],
            { duration: 260, easing: "ease-out" },
          );
        }
      }
      if (inVideoChannel) {
        handleVideoSlap();
      } else if (source === "home") {
        changeItem(1);
        setSlide(null);
      } else if (source === "work") {
        setWorkPage((p) => (p + 1) % 3);
      } else if (source === "about") {
        if (channel === 0) setAboutPaused((p) => !p);
        if (Math.random() < 1 / 5) setAboutFlipped((f) => !f);
      } else if (source === "gallery") {
        setChannelIndex((channel + 1) % totalChannels);
      }
      playSlap();
      if (el) {
        // 10 free hits after each channel change; after that, 1 in 20 breaks the glass
        if (freeHitsRef.current > 0) {
          freeHitsRef.current -= 1;
        } else if (Math.random() < 1 / 20) {
          const bx = frac * 100;
          const by = fracY * 75;
          setBroken({ x: bx, y: by, ...buildBreak(bx, by) });
          playBreak();
        }
      }
    },
    [
      source,
      channel,
      changeItem,
      transition,
      broken,
      on,
      inVideoChannel,
      handleVideoSlap,
      totalChannels,
      playRepel,
      powerMode,
      exploded,
      pongActive,
      playSlap,
      playBreak,
    ],
  );

  const triggerButtonLightning = useCallback(
    (el: HTMLElement | null) => {
      if (!el) return;
      playArc();
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const w = window.innerWidth;
      const h = window.innerHeight;
      idRef.current += 1;
      const id = idRef.current;
      setButtonArc({ id, paths: buildSparkPaths(x, y, w, h), x, y, w, h });
      if (buttonArcTimerRef.current !== null) window.clearTimeout(buttonArcTimerRef.current);
      buttonArcTimerRef.current = window.setTimeout(() => {
        buttonArcTimerRef.current = null;
        setButtonArc((cur) => (cur && cur.id === id ? null : cur));
      }, 700);
    },
    [playArc],
  );

  const toggleStripPower = (button?: HTMLElement | null) => {
    if (powerMode) triggerButtonLightning(button ?? null);
    playClick();
    if (tripped) {
      // the breaker tripped the switch off; clicking it back on resets the strip
      breakerEventsRef.current = [];
      setTripped(false);
      setStripOn(true);
      if (plugged && tvOn && !broken) {
        idRef.current += 1;
        setFlash(idRef.current);
        playStatic();
        showOsd("power restored");
      }
      return;
    }
    if (stripOn) {
      setTransition(null);
      setSlide(null);
    }
    setStripOn(!stripOn);
  };

  const toggleTvPower = (button?: HTMLElement | null) => {
    // power mode keeps the set locked on: the casing button only throws sparks
    if (powerMode) {
      if (button) triggerButtonLightning(button);
      return;
    }
    // no mains, no button: the set is dead until the plug or strip gives it power
    if (broken || !powered) return;
    playClick();
    if (tvOn) {
      setTransition(null);
      setSlide(null);
    }
    setTvOn(!tvOn);
  };

  const toggleLever = useCallback(() => {
    if (leverBusyRef.current) return;
    const next = !leverDownRef.current;
    leverBusyRef.current = true;
    leverDownRef.current = next;
    setLeverDown(next);
    setLeverAnim(next ? "crt-lever-anim-down" : "crt-lever-anim-up");
    playLever();
    if (!next) {
      setPowerMode(false);
      setVideoMode(false);
      setVideoPaused(false);
      lastVideoSlapRef.current = 0;
      if (buttonArcTimerRef.current !== null) {
        window.clearTimeout(buttonArcTimerRef.current);
        buttonArcTimerRef.current = null;
      }
      setButtonArc(null);
    } else {
      leverPowerTimerRef.current = window.setTimeout(() => {
        leverPowerTimerRef.current = null;
        if (broken) {
          explodeTV();
          return;
        }
        setTvOn(true);
        setPowerPulse((n) => n + 1);
        setPongActive(false);
        setPowerMode(true);
        playPowerUp();
      }, LEVER_POWER_AT_MS);
    }
    leverFinishTimerRef.current = window.setTimeout(() => {
      leverFinishTimerRef.current = null;
      setLeverAnim(null);
      leverBusyRef.current = false;
    }, LEVER_THROW_MS);
  }, [broken, explodeTV, playLever, playPowerUp]);

  const burnNote = useCallback(() => {
    if (noteBurning || noteGone) return;
    setNoteBurning(true);
    playFlame();
    if (noteBurnTimerRef.current) window.clearTimeout(noteBurnTimerRef.current);
    noteBurnTimerRef.current = window.setTimeout(() => {
      setNoteBurning(false);
      setNoteGone(true);
    }, 600);
  }, [noteBurning, noteGone, playFlame]);

  const nearestOutlet = (clientX: number, clientY: number) => {
    const root = rootRef.current?.getBoundingClientRect();
    if (!root) return { index: -1, dist: Infinity };
    const px = clientX - root.left;
    const py = clientY - root.top;
    let best = -1;
    let bestD = Infinity;
    socketRefs.current.forEach((el, i) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const d = Math.hypot(
        px - (r.left - root.left + r.width / 2),
        py - (r.top - root.top + r.height / 2),
      );
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return { index: best, dist: bestD };
  };

  const settleOnOutlet = useCallback(
    (target: number) => {
      registerPlugIn();
      const prev = lastOutletRef.current;
      lastOutletRef.current = target;
      setPlugOutlet(target);
      setPlugFree(null);
      setDragOver(null);
      setDragging(false);
      dragPosRef.current = null;
      setVideoMode(false);
      setVideoPaused(false);
      setPongActive(false);
      lastVideoSlapRef.current = 0;
      if (OUTLETS[target].key === "gallery") rerollGallery();
      playPlug("in");
      try {
        window.localStorage.setItem("crt-outlet", OUTLETS[target].key);
      } catch {}
      if (target !== prev) {
        setChannelIndex(0);
        setItemIndex(0);
        setWorkPage(0);
        setAboutFlipped(false);
        setAboutPaused(false);
        setSlide(null);
        setTransition(null);
        setChannelEpoch((e) => e + 1);
      }
      freeHitsRef.current = 10;
    },
    [playPlug, registerPlugIn, rerollGallery],
  );

  const selectOutlet = useCallback(
    (index: number) => {
      if (index < 0 || index >= OUTLETS.length) return;
      if (OUTLETS[index].key === "friends") {
        rejectFriends();
        return;
      }
      if (plugOutlet !== null && plugOutlet === index) {
        if (inVideoChannel) {
          playStatic();
          setVideoMode(false);
          setVideoPaused(false);
          lastVideoSlapRef.current = 0;
        }
        return;
      }
      settleOnOutlet(index);
    },
    [plugOutlet, rejectFriends, settleOnOutlet, inVideoChannel, playStatic],
  );

  const onPlugPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const root = rootRef.current?.getBoundingClientRect();
    if (!root) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragMetaRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      grabX: e.clientX - rect.left,
      grabY: e.clientY - rect.top,
      moved: false,
      lastX: e.clientX,
      lastT: performance.now(),
      vx: 0,
    };
  };

  const onPlugPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    const now = performance.now();
    if (meta.moved && meta.lastT) {
      const dt = Math.max(0.008, (now - meta.lastT) / 1000);
      const inst = (e.clientX - meta.lastX) / dt;
      meta.vx = meta.vx * 0.7 + inst * 0.3;
    }
    meta.lastX = e.clientX;
    meta.lastT = now;
    if (!meta.moved) {
      if (Math.hypot(e.clientX - meta.startX, e.clientY - meta.startY) < 5) return;
      meta.moved = true;
      meta.vx = 0;
      meta.lastX = e.clientX;
      meta.lastT = now;
      setDragging(true);
      if (plugOutlet !== null) {
        lastOutletRef.current = plugOutlet;
        playPlug("out");
      }
      const root0 = rootRef.current?.getBoundingClientRect();
      if (root0) {
        const x0 = e.clientX - root0.left - meta.grabX;
        const y0 = e.clientY - root0.top - meta.grabY;
        dragPosRef.current = { x: x0, y: y0 };
        if (layoutRef.current) setWires(buildWirePaths(x0, y0, layoutRef.current));
      }
      setTransition(null);
      setSlide(null);
      setPlugOutlet(null);
      setPlugFree(null);
    }
    const root = rootRef.current?.getBoundingClientRect();
    if (!root) return;
    const rawX = e.clientX - root.left - meta.grabX;
    const rawY = e.clientY - root.top - meta.grabY;
    const near = nearestOutlet(e.clientX, e.clientY);
    const within = near.index >= 0 && near.dist <= SNAP_RADIUS;
    const blocked = within && OUTLETS[near.index].key === "friends";
    let x = rawX;
    let y = rawY;
    let over: number | null = null;
    if (within && !blocked) {
      over = near.index;
      const el = socketRefs.current[near.index];
      if (el) {
        const r = el.getBoundingClientRect();
        const dims = layoutRef.current
          ? { w: layoutRef.current.plugW, h: layoutRef.current.plugH }
          : plugDims(r.width, r.height);
        const tx = r.left - root.left + (r.width - dims.w) / 2;
        const ty = r.top - root.top + (r.height - dims.h) / 2;
        const pull = 0.65 * (1 - near.dist / SNAP_RADIUS);
        x = rawX + (tx - rawX) * pull;
        y = rawY + (ty - rawY) * pull;
      }
    }
    setDragOver(over);
    dragPosRef.current = { x, y };
    if (layoutRef.current) setWires(buildWirePaths(x, y, layoutRef.current));
  };

  const finishPlugDrag = (e: ReactPointerEvent<HTMLButtonElement>, cancelled = false) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    dragMetaRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    if (!meta.moved) return;
    const root = rootRef.current?.getBoundingClientRect();
    const x = root ? e.clientX - root.left - meta.grabX : (dragPosRef.current?.x ?? 0);
    const y = root ? e.clientY - root.top - meta.grabY : (dragPosRef.current?.y ?? 0);
    const near = cancelled ? { index: -1, dist: Infinity } : nearestOutlet(e.clientX, e.clientY);
    const within = near.index >= 0 && near.dist <= SNAP_RADIUS;
    dragPosRef.current = null;
    setDragging(false);
    setDragOver(null);
    if (!cancelled && !noteGone && !noteBurning) {
      const notes = [...document.querySelectorAll<HTMLElement>("[data-sticky-note]")];
      const hitNote = notes.some((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.height > 0 &&
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom
        );
      });
      if (hitNote) {
        burnNote();
        setPlugOutlet(null);
        setPlugFree({ x, y });
        return;
      }
    }
    if (within && OUTLETS[near.index].key === "friends") {
      rejectFriends();
      setPlugOutlet(null);
      setPlugFree({ x, y: y + 24 });
      playPlug("out");
      return;
    }
    if (within) {
      settleOnOutlet(near.index);
    } else {
      setPlugOutlet(null);
      setPlugFree({ x, y });
    }
  };

  const resetTV = () => {
    if (leverPowerTimerRef.current !== null) {
      window.clearTimeout(leverPowerTimerRef.current);
      leverPowerTimerRef.current = null;
    }
    if (leverFinishTimerRef.current !== null) {
      window.clearTimeout(leverFinishTimerRef.current);
      leverFinishTimerRef.current = null;
    }
    leverBusyRef.current = false;
    leverDownRef.current = false;
    setLeverDown(false);
    setLeverAnim(null);
    if (buttonArcTimerRef.current !== null) {
      window.clearTimeout(buttonArcTimerRef.current);
      buttonArcTimerRef.current = null;
    }
    setPowerMode(false);
    setPowerShine(0);
    setExploded(false);
    audioCutRef.current = false;
    setBolt(null);
    setButtonArc(null);
    setVideoMode(false);
    setVideoIndex(0);
    setVideoPaused(false);
    lastVideoSlapRef.current = 0;
    setBroken(null);
    setShowReset(false);
    setTvOn(true);
    setStripOn(true);
    setTripped(false);
    setScreensaver(null);
    setPongActive(false);
    breakerEventsRef.current = [];
    setPlugOutlet(lastOutletRef.current);
    setPlugFree(null);
    setDragOver(null);
    setDragging(false);
    dragPosRef.current = null;
    setChannelIndex(0);
    setItemIndex(0);
    setWorkPage(0);
    setAboutFlipped(false);
    setAboutPaused(false);
    setChannelEpoch((e) => e + 1);
    setTransition(null);
    setSlide(null);
    freeHitsRef.current = 10;
  };

  const onPrimaryButton = () => {
    if (resetReady) {
      resetTV();
      return;
    }
    if (pongActive) {
      setPongActive(false);
      return;
    }
    if (inVideoChannel) {
      playStatic();
      setVideoMode(false);
      setVideoPaused(false);
      lastVideoSlapRef.current = 0;
      return;
    }
    changeChannel(1);
  };

  const onWhiteButton = () => {
    if (resetReady) {
      resetTV();
      return;
    }
    if (broken || !on || transition) return;
    playStatic();
    if (!inVideoChannel) {
      setTransition(null);
      setSlide(null);
      setVideoPaused(false);
      lastVideoSlapRef.current = 0;
      setVideoMode(true);
      return;
    }
    setVideoIndex((i) => (i + 1) % POWER_VIDEOS.length);
    setVideoPaused(false);
    lastVideoSlapRef.current = 0;
  };

  // play the selected power-channel video, resuming where the visit left it
  useEffect(() => {
    if (!inVideoChannel) return;
    const v = videoRef.current;
    if (!v) return;
    const src = activeVideo.src;
    v.muted = mutedRef.current;
    const saved = videoPositionsRef.current[src] ?? 0;
    const restore = () => {
      if (saved <= 0) return;
      try {
        v.currentTime = saved;
      } catch {}
    };
    restore();
    let onMeta: (() => void) | null = null;
    if (saved > 0 && v.readyState < 1) {
      onMeta = () => {
        if (Math.abs(v.currentTime - saved) > 0.25) restore();
      };
      v.addEventListener("loadedmetadata", onMeta, { once: true });
    }
    setVideoPaused(false);
    void v.play().catch(() => setVideoPaused(true));
    return () => {
      if (onMeta) v.removeEventListener("loadedmetadata", onMeta);
      try {
        const t = v.currentTime;
        if (Number.isFinite(t) && t > 0) videoPositionsRef.current[src] = t;
      } catch {}
      try {
        v.pause();
      } catch {}
    };
  }, [inVideoChannel, videoIndex, activeVideo.src]);

  // kill video audio when the tube loses power or breaks
  useEffect(() => {
    const v = videoRef.current;
    if (v && (!on || broken)) {
      v.pause();
      setVideoPaused(true);
    }
  }, [on, broken, inVideoChannel]);

  // warm the glitch clips so they start instantly on the first channel change
  useEffect(() => {
    for (let i = 1; i <= CLIP_COUNT; i += 1) {
      const img = new Image();
      img.src = `/mock/glitch-${i}.webp`;
    }
    const cloud = new Image();
    cloud.src = "/mock/mushroom-cloud.jpg";
  }, []);

  // keep the favicon screen in step with the tv's current channel colour
  useEffect(() => {
    setCrtFavicon(on && !broken ? accent : null);
  }, [on, broken, accent]);

  useEffect(
    () => () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      if (leverPowerTimerRef.current !== null) window.clearTimeout(leverPowerTimerRef.current);
      if (leverFinishTimerRef.current !== null) window.clearTimeout(leverFinishTimerRef.current);
      if (buttonArcTimerRef.current !== null) window.clearTimeout(buttonArcTimerRef.current);
    },
    [],
  );

  // arc the lightning from the visible lever to the white channel button
  useLayoutEffect(() => {
    if (!powerMode) {
      setBolt(null);
      return;
    }
    const measure = () => {
      const lever = Array.from(document.querySelectorAll<HTMLElement>("[data-crt-lever]")).find(
        (el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        },
      );
      const target = document.querySelector<HTMLElement>("[data-crt-second-anchor]");
      if (!lever || !target) return;
      const lr = lever.getBoundingClientRect();
      const tr = target.getBoundingClientRect();
      if (tr.width <= 0 || tr.height <= 0) return;
      const x1 = lr.left + lr.width * 0.64;
      const y1 = lr.top + lr.height * 0.84;
      const x2 = tr.left + tr.width / 2;
      const y2 = tr.top + tr.height / 2;
      const { main, branches } = buildBolt(x1, y1, x2, y2);
      setBolt({ main, branches, x1, y1, x2, y2, w: window.innerWidth, h: window.innerHeight });
    };
    measure();
    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    rootRef.current?.addEventListener("scroll", measure, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      rootRef.current?.removeEventListener("scroll", measure);
    };
  }, [powerMode, powerPulse]);

  // restore mute, watch reduced-motion preference
  useEffect(() => {
    try {
      if (window.localStorage.getItem("crt-muted") === "1") {
        mutedRef.current = true;
        setMuted(true);
      }
    } catch {}
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      reducedMotionRef.current = media.matches;
      setReducedMotion(media.matches);
    };
    apply();
    media.addEventListener("change", apply);
    return () => {
      media.removeEventListener("change", apply);
      if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (noteBurnTimerRef.current) window.clearTimeout(noteBurnTimerRef.current);
    };
  }, []);

  // warm the sound effects too
  useEffect(() => {
    slapAudiosRef.current = [1, 2, 3].map((n) => {
      const a = new Audio(`/mock/sounds/slap-${n}.wav`);
      a.preload = "auto";
      a.volume = 0.85;
      return a;
    });
    const s = new Audio("/mock/sounds/static.wav");
    s.preload = "auto";
    s.volume = 0.6;
    staticAudioRef.current = s;
    const c = new Audio("/mock/sounds/click.wav");
    c.preload = "auto";
    c.volume = 0.8;
    clickAudioRef.current = c;
    const z = new Audio("/mock/sounds/zap.wav");
    z.preload = "auto";
    z.volume = 0.9;
    zapAudioRef.current = z;
    const fl = new Audio("/mock/sounds/flame.wav");
    fl.preload = "auto";
    fl.volume = 0.85;
    fl.playbackRate = 1.5;
    flameAudioRef.current = fl;
    const lv = new Audio("/mock/sounds/lever.wav");
    lv.preload = "auto";
    lv.volume = 0.95;
    leverAudioRef.current = lv;
    const pu = new Audio("/mock/sounds/power-up.wav");
    pu.preload = "auto";
    pu.volume = 0.25;
    powerUpAudioRef.current = pu;
    const arc = new Audio("/mock/sounds/arc-8bit.wav");
    arc.preload = "auto";
    arc.volume = 0.65;
    arcAudioRef.current = arc;
    const rp = new Audio("/mock/sounds/repel-physical.wav");
    rp.preload = "auto";
    rp.volume = 0.9;
    repelAudioRef.current = rp;
    const ex = new Audio("/mock/sounds/explosion.mp3");
    ex.preload = "auto";
    ex.volume = 0.95;
    explosionAudioRef.current = ex;
    const music = new Audio("/mock/sounds/power-mode.mp3");
    music.preload = "auto";
    music.loop = true;
    music.volume = 0;
    musicAudioRef.current = music;
    breakAudiosRef.current = [1, 2, 3].map((n) => {
      const bk = new Audio(`/mock/sounds/break-${n}.wav`);
      bk.preload = "auto";
      bk.volume = 0.85;
      return bk;
    });
    const pin = new Audio("/mock/sounds/plug-in.wav");
    pin.preload = "auto";
    pin.volume = 0.75;
    const pout = new Audio("/mock/sounds/plug-out.wav");
    pout.preload = "auto";
    pout.volume = 0.75;
    plugAudiosRef.current = { in: pin, out: pout };
  }, []);

  // loop a very quiet track while power mode is active
  useEffect(() => {
    const music = musicAudioRef.current;
    if (!music) return;
    if (!powerMode || muted) {
      try {
        music.pause();
        music.currentTime = 0;
        music.volume = 0;
      } catch {}
      return;
    }
    music.volume = 0;
    try {
      music.currentTime = 0;
    } catch {}
    void music.play().catch(() => {});
    let step = 0;
    const steps = 20;
    const fade = window.setInterval(() => {
      step += 1;
      music.volume = Math.min(POWER_MUSIC_VOLUME, POWER_MUSIC_VOLUME * (step / steps));
      if (step >= steps) window.clearInterval(fade);
    }, 60);
    return () => {
      window.clearInterval(fade);
      try {
        music.pause();
        music.currentTime = 0;
        music.volume = 0;
      } catch {}
    };
  }, [powerMode, muted]);

  // route the two wires: out the tv's east face, north to outlet height, east into a plug on "work"
  useEffect(() => {
    const measure = () => {
      const tv = tvRef.current?.getBoundingClientRect();
      const root = rootRef.current?.getBoundingClientRect();
      if (!tv || !root) return;
      const sizeIndex = plugOutlet ?? lastOutletRef.current;
      const sizeSock = socketRefs.current[sizeIndex]?.getBoundingClientRect();
      const sock =
        plugOutlet !== null ? socketRefs.current[plugOutlet]?.getBoundingClientRect() : sizeSock;
      if (!sizeSock || !sock) return;
      const dims = plugDims(sizeSock.width, sizeSock.height);
      const layout: WireLayout = {
        tvRight: tv.right - root.left,
        tvTop: tv.top - root.top,
        rootW: root.width,
        rootH: root.height,
        plugW: dims.w,
        plugH: dims.h,
      };
      layoutRef.current = layout;
      let plugLeft: number;
      let plugTop: number;
      if (plugOutlet !== null) {
        plugLeft = sock.left - root.left + (sock.width - dims.w) / 2;
        plugTop = sock.top - root.top + (sock.height - dims.h) / 2;
      } else if (dragPosRef.current) {
        plugLeft = dragPosRef.current.x;
        plugTop = dragPosRef.current.y;
      } else if (plugFree) {
        plugLeft = plugFree.x;
        plugTop = plugFree.y;
      } else {
        plugLeft = sizeSock.left - root.left + (sizeSock.width - dims.w) / 2;
        plugTop = sizeSock.top - root.top + (sizeSock.height - dims.h) / 2 + PLUG_START_DROP;
      }
      setWires(buildWirePaths(plugLeft, plugTop, layout));
    };
    measure();
    const raf = requestAnimationFrame(measure);
    const settle = window.setTimeout(measure, 350);
    const ro = new ResizeObserver(measure);
    if (rootRef.current) ro.observe(rootRef.current);
    if (tvRef.current) ro.observe(tvRef.current);
    if (cordRef.current) ro.observe(cordRef.current);
    for (const el of socketRefs.current) {
      if (el) ro.observe(el);
    }
    window.addEventListener("resize", measure);
    rootRef.current?.addEventListener("scroll", measure, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(settle);
      ro.disconnect();
      window.removeEventListener("resize", measure);
      rootRef.current?.removeEventListener("scroll", measure);
    };
  }, [plugOutlet, plugFree, dragging]);

  useEffect(() => {
    if (!broken) {
      setShowReset(false);
      return;
    }
    setShowReset(false);
    const id = window.setTimeout(() => setShowReset(true), 20000);
    return () => window.clearTimeout(id);
  }, [broken]);

  useEffect(() => {
    if (!slide) return;
    const id = window.setTimeout(() => setSlide(null), SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [slide]);

  useEffect(() => {
    if (!transition) return;
    const id = window.setTimeout(() => completeTransition(transition.id), CLIP_MS);
    return () => window.clearTimeout(id);
  }, [transition, completeTransition]);

  // cutting power collapses the picture to a line and a dot before the tube goes dark
  useEffect(() => {
    const prev = prevOnRef.current;
    prevOnRef.current = on;
    if (on) {
      setCollapse(false);
      return;
    }
    if (!prev || broken || reducedMotion) {
      setCollapse(false);
      return;
    }
    setCollapse(true);
    const id = window.setTimeout(() => setCollapse(false), COLLAPSE_MS);
    return () => window.clearTimeout(id);
  }, [on, broken, reducedMotion]);

  // idle screensaver: picks one of three savers after a quiet minute, any input wakes the tv
  useEffect(() => {
    if (!on || broken || reducedMotion || inVideoChannel || pongActive) {
      setScreensaver(null);
      return;
    }
    let timer: number | null = null;
    const arm = () => {
      setScreensaver(null);
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => setScreensaver(pickSaver()), IDLE_MS);
    };
    arm();
    const events: Array<keyof WindowEventMap> = [
      "pointermove",
      "pointerdown",
      "keydown",
      "wheel",
      "touchstart",
    ];
    for (const ev of events) window.addEventListener(ev, arm, { passive: true });
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      for (const ev of events) window.removeEventListener(ev, arm);
    };
  }, [on, broken, reducedMotion, inVideoChannel, pongActive]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (exploded && event.key !== "m" && event.key !== "M") return;
      if (pongActive) {
        if (event.key === "Escape") {
          event.preventDefault();
          setPongActive(false);
        } else if (event.key === "m" || event.key === "M") {
          event.preventDefault();
          toggleMuted();
        }
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          target.closest("input, textarea, select, [contenteditable='true']"))
      ) {
        return;
      }
      const focusedControl = Boolean(target?.closest("button, a, [role='button']"));
      if (event.key === " " || event.key === "Spacebar") {
        if (focusedControl) return;
        if (!on || broken || transition) return;
        event.preventDefault();
        changeChannel(1);
        return;
      }
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        if (!on || broken || transition) return;
        event.preventDefault();
        changeChannel(event.key === "ArrowUp" ? -1 : 1);
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        if (!on || broken || transition || inVideoChannel || source !== "home") return;
        event.preventDefault();
        changeItem(event.key === "ArrowLeft" ? -1 : 1);
        return;
      }
      if (event.key === "s" || event.key === "S") {
        if (!on || broken || transition) return;
        event.preventDefault();
        slapTV();
        return;
      }
      if (event.key === "m" || event.key === "M") {
        event.preventDefault();
        toggleMuted();
        return;
      }
      if (event.key >= "1" && event.key <= "5") {
        event.preventDefault();
        selectOutlet(Number(event.key) - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    changeChannel,
    changeItem,
    slapTV,
    selectOutlet,
    toggleMuted,
    on,
    broken,
    transition,
    source,
    inVideoChannel,
    exploded,
    pongActive,
  ]);

  const incomingAnim = slide
    ? slide.dir === 1
      ? "animate-[mock-slide-in-right_.34s_ease-out_both]"
      : "animate-[mock-slide-in-left_.34s_ease-out_both]"
    : "";

  const screenHasControls =
    (source === "about" && channel !== 0) || (source === "work" && workPage === 2);
  const screenButton = on && !broken && !transition && !screenHasControls && !pongActive;
  const channelText = pongActive
    ? "pong. move your paddle with the mouse or up and down arrows, space to serve, escape or the channel button to exit."
    : inVideoChannel
    ? `power channel, video ${videoIndex + 1} of ${POWER_VIDEOS.length}: ${activeVideo.title}, ${videoPaused ? "paused" : "playing"}. slap to ${videoPaused ? "play" : "pause"}, double slap to restart, white button for the next video.`
    : source === "home" && story && item
      ? `stygai, channel ${channel + 1} of ${totalChannels}, ${story.label}: ${item.label} ${item.value}${item.unit ?? ""}. ${item.note ?? story.sentence ?? ""}`
      : source === "home"
        ? status.kind === "offline"
          ? "status unreachable: no live link, no snapshot"
          : "stygai, status unavailable"
        : source === "work" && project
          ? `work, channel ${channel + 1} of ${totalChannels}, ${project.title}, screen ${workPage + 1} of 3: ${
              workPage === 0
                ? project.status
                : workPage === 1
                  ? project.summary
                  : "repo and case study links"
            }`
          : source === "about"
            ? `about, channel ${channel + 1} of 3: ${
                channel === 0
                  ? aboutPaused
                    ? "about, scroll paused"
                    : "about, scrolling"
                  : channel === 1
                    ? "resume"
                    : "contact"
              }`
            : source === "friends" && friendApp
              ? `friends, channel ${channel + 1} of ${totalChannels}, ${friendApp.name}, ${friendApp.status}. ${friendApp.description} hosted at ${friendApp.host}.`
              : source === "gallery" && photo
                ? `gallery, photo ${channel + 1} of ${totalChannels}`
                : "";
  const startPong = () => setPongActive(true);
  const liveText = exploded
    ? "the tv exploded. press reset to start over."
    : broken
    ? "tv broken. the channel button resets it after 20 seconds."
    : powerMode
      ? tvOn
        ? `power mode, running without mains. ${channelText}`
        : "power mode, tv off."
      : !plugged
        ? "tv unplugged. drag the plug to an outlet, or press 1 to 5 to tune in."
        : tripped
          ? "surge protector tripped. press the power switch to reset it."
          : !stripOn
            ? "strip power off."
            : !tvOn
              ? "tv off."
              : channelText;

  return (
    <div
      ref={rootRef}
      data-crt-power-mode={powerMode ? "true" : "false"}
      data-crt-exploded={exploded ? "true" : "false"}
      data-crt-pong-active={pongActive ? "true" : "false"}
      className="crt-root fixed inset-0 z-[100] flex select-none flex-col overflow-y-auto bg-ink text-text"
    >
      {/* ambient room glow from the current channel; fades out when the tv is off or broken */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-500"
        style={{
          opacity: on && !broken ? 1 : 0,
          background: `radial-gradient(58% 52% at 50% 54%, color-mix(in srgb, ${accent} 32%, transparent) 0%, color-mix(in srgb, ${accent} 12%, transparent) 42%, transparent 74%), radial-gradient(90% 85% at 50% 50%, color-mix(in srgb, ${accent} 8%, transparent) 0%, transparent 70%)`,
        }}
      />

      <p id="crt-help" className="sr-only">
        keyboard shortcuts: press 1 to 5 to plug the tv into an outlet, s to slap the tv, m to mute
        sound, space or up and down to change channel, and left or right for the home stats.
      </p>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveText}
      </div>
      <div role="status" aria-live="assertive" className="sr-only">
        {osd?.text ?? ""}
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {toast?.text ?? ""}
      </div>

      <button
        type="button"
        onClick={toggleMuted}
        aria-label={muted ? "unmute sound" : "mute sound"}
        aria-pressed={muted}
        aria-keyshortcuts="m"
        title={muted ? "unmute (m)" : "mute (m)"}
        className="fixed bottom-4 left-3 z-[70] flex size-9 items-center justify-center rounded-[8px] border border-line bg-[#11161e]/90 text-text/85 shadow-[0_2px_0_#04070a,inset_0_1px_0_rgba(255,255,255,.08)] backdrop-blur-sm transition-colors hover:border-cyan/60 hover:text-cyan sm:bottom-5 sm:left-5 sm:size-10"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M4 9.5h3l4-3.5v12l-4-3.5H4z" fill="currentColor" stroke="none" />
          {muted ? (
            <path d="M15 9.5l5 5M20 9.5l-5 5" />
          ) : (
            <>
              <path d="M14.5 9a4.2 4.2 0 0 1 0 6" />
              <path d="M17.2 6.5a7.5 7.5 0 0 1 0 11" />
            </>
          )}
        </svg>
      </button>

      <button
        type="button"
        onClick={() => {
          try {
            window.localStorage.removeItem("crt-muted");
            window.localStorage.removeItem("crt-outlet");
          } catch {}
          window.location.reload();
        }}
        aria-label="reset tv"
        title="reset tv"
        className="fixed bottom-4 left-[3.5rem] z-[70] flex size-9 items-center justify-center rounded-[8px] border border-[#7f1d1d] bg-[#1a0f10]/90 text-[#f87171] shadow-[0_2px_0_#04070a,inset_0_1px_0_rgba(255,255,255,.08)] backdrop-blur-sm transition-colors hover:border-[#f87171]/70 hover:text-[#ff9d92] sm:bottom-5 sm:left-[4.375rem] sm:size-10"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
          <path d="M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.75 10h-2.1A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" />
        </svg>
      </button>

      <header className="relative z-20 flex shrink-0 justify-end px-3 pt-5 sm:px-8">
        <nav
          ref={cordRef}
          aria-label="site"
          className="ml-auto flex items-center gap-1 rounded-[0.75rem] border border-line bg-[linear-gradient(180deg,#2c3542_0%,#1a212b_45%,#0e131a_100%)] p-1 shadow-[0_3px_0_#04070a,0_16px_34px_-14px_rgba(0,0,0,.9),inset_0_1px_0_rgba(255,255,255,.14),inset_0_-2px_4px_rgba(0,0,0,.5)] sm:gap-1 sm:p-1.5 xl:origin-top-right xl:scale-[1.2]"
        >
          {OUTLETS.map((item, i) => {
            const blocked = item.key === "friends";
            const active = plugged && plugOutlet === i;
            const over = dragOver === i;
            const socketShadow = over
              ? "shadow-[inset_0_2px_6px_rgba(0,0,0,.9),0_0_0_2px_var(--color-cyan),0_0_16px_rgba(34,211,238,.55)]"
              : "shadow-[inset_0_2px_6px_rgba(0,0,0,.9),0_1px_0_rgba(255,255,255,.08)] group-hover:shadow-[inset_0_2px_6px_rgba(0,0,0,.9),0_0_0_1.5px_rgba(34,211,238,.5)]";
            return (
              <button
                type="button"
                key={item.key}
                onClick={() => selectOutlet(i)}
                aria-label={
                  blocked
                    ? "friends outlet, taped off. keep out."
                    : `${item.label} outlet${active ? ", active" : ""}. plug the tv in here.`
                }
                aria-pressed={blocked ? undefined : active}
                aria-keyshortcuts={String(i + 1)}
                title={blocked ? "keep out" : `plug in ${item.label} (${i + 1})`}
                className={`group relative flex flex-col items-center gap-1 rounded-[0.45rem] px-1 pb-1 pt-0.5 transition-colors hover:bg-white/[0.06] sm:gap-0.5 sm:px-1.5 ${
                  blocked ? "cursor-not-allowed" : "cursor-pointer"
                }`}
              >
                <span
                  className={`font-mono text-[0.52rem] font-bold tracking-[0.07em] transition-colors sm:text-[0.72rem] ${
                    item.key === "home"
                      ? "text-green [text-shadow:0_0_8px_rgba(74,222,128,.9),0_0_16px_rgba(74,222,128,.55)] group-hover:text-green"
                      : active || over
                        ? "text-cyan"
                        : "text-mute group-hover:text-text"
                  }`}
                >
                  {item.label}
                </span>
                <span
                  ref={(el) => {
                    socketRefs.current[i] = el;
                  }}
                  className={`relative h-7 w-9 rounded-[6px] border border-line/80 bg-[linear-gradient(180deg,#161e28,#070b10)] transition-shadow sm:h-9 sm:w-11 ${socketShadow}`}
                >
                  <span
                    aria-hidden
                    className="absolute inset-[3px] rounded-[4px] border border-white/[0.06] bg-[linear-gradient(180deg,#1b2430,#0c1118)] shadow-[inset_0_1px_2px_rgba(0,0,0,.6)]"
                  />
                  {/* neutral slot (left, longer) */}
                  <span
                    aria-hidden
                    className="absolute left-[0.72rem] top-[0.38rem] h-[9px] w-[3px] rounded-[1px] bg-[#010305] shadow-[inset_0_1px_0_rgba(255,255,255,.08),0_0_0_0.5px_rgba(255,255,255,.14)] sm:left-[0.88rem] sm:top-[0.52rem] sm:h-[12px] sm:w-[3.5px]"
                  />
                  {/* hot slot (right, shorter) */}
                  <span
                    aria-hidden
                    className="absolute right-[0.72rem] top-[0.5rem] h-[7px] w-[3px] rounded-[1px] bg-[#010305] shadow-[inset_0_1px_0_rgba(255,255,255,.08),0_0_0_0.5px_rgba(255,255,255,.14)] sm:right-[0.88rem] sm:top-[0.62rem] sm:h-[10px] sm:w-[3.5px]"
                  />
                  {/* ground hole */}
                  <span
                    aria-hidden
                    className="absolute bottom-[0.34rem] left-1/2 size-[4.5px] -translate-x-1/2 rounded-full bg-[#010305] shadow-[inset_0_1px_0_rgba(255,255,255,.08),0_0_0_0.5px_rgba(255,255,255,.14)] sm:bottom-[0.45rem]"
                  />
                </span>
                {blocked ? (
                  <span
                    key={`tape-${tapeWiggle}`}
                    aria-hidden
                    className={`pointer-events-none absolute left-1/2 top-1/2 z-20 flex h-[118%] w-[108%] -translate-x-1/2 -translate-y-1/2 items-center justify-center overflow-hidden rounded-[1px] border-x-2 border-black/85 shadow-[0_2px_6px_rgba(0,0,0,.6)] ${
                      tapeWiggle > 0 ? "animate-[crt-tape-wiggle_.1s_linear]" : ""
                    }`}
                    style={{
                      background:
                        "repeating-linear-gradient(-45deg, rgba(0,0,0,.9) 0 3px, transparent 3px 7px) top / 100% 22% no-repeat, repeating-linear-gradient(-45deg, rgba(0,0,0,.9) 0 3px, transparent 3px 7px) bottom / 100% 22% no-repeat, #facc15",
                    }}
                  >
                    <img
                      src="/mock/men-at-work.png"
                      alt=""
                      aria-hidden
                      draggable={false}
                      className="size-6 shrink-0 select-none object-contain sm:size-9"
                    />
                  </span>
                ) : null}
              </button>
            );
          })}

          <button
            type="button"
            onClick={(e) => toggleStripPower(e.currentTarget)}
            aria-label={
              tripped
                ? "reset breaker and turn power on"
                : stripOn
                  ? "turn strip power off"
                  : "turn strip power on"
            }
            aria-pressed={stripOn}
            data-crt-strip-power
            title={tripped ? "reset breaker" : "power"}
            className={`flex h-9 w-6 shrink-0 items-center justify-center rounded-[5px] border border-[#3f3d38] bg-[linear-gradient(180deg,#3a3936,#1d1c1a)] p-[2px] shadow-[inset_0_2px_3px_rgba(0,0,0,.8),0_1px_0_rgba(255,255,255,.2)] sm:h-11 sm:w-7 ${
              powerMode ? "crt-rainbow crt-rainbow-strip" : ""
            }`}
          >
            <span
              className={`grid h-full w-full place-items-center rounded-[4px] font-mono text-[0.55rem] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,.45),inset_0_-1px_1px_rgba(0,0,0,.35),0_1px_2px_rgba(0,0,0,.5)] transition-all sm:text-[0.62rem] ${
                stripOn
                  ? "bg-[linear-gradient(180deg,#ff6b5e_0%,#e02424_55%,#a80f0f_100%)] text-white"
                  : "bg-[linear-gradient(180deg,#7a1c1c,#3a0b0b)] text-red-200/40"
              }`}
            >
              {stripOn ? "I" : "O"}
            </span>
          </button>
        </nav>
      </header>

      {wires ? (
        <svg
          aria-hidden
          viewBox={`0 0 ${wires.w} ${wires.h}`}
          preserveAspectRatio="none"
          fill="none"
          className="pointer-events-none fixed inset-0 z-[25] h-full w-full"
        >
          <path
            d={wires.wire}
            className={powerMode ? "crt-rainbow-wire" : undefined}
            stroke="var(--color-cyan)"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              filter:
                powerMode || !energized
                  ? undefined
                  : "drop-shadow(0 0 2px rgba(34,211,238,.95)) drop-shadow(0 0 7px rgba(34,211,238,.55))",
              opacity: powerMode ? 1 : energized ? 1 : 0.78,
              transition: "opacity 200ms ease, filter 200ms ease",
            }}
          />
          <path
            d={wires.wire}
            stroke="rgba(255,255,255,.32)"
            strokeWidth="0.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ opacity: powerMode ? 0.85 : energized ? 0.75 : 0.35 }}
          />
        </svg>
      ) : null}

      {powerMode && buttonArc ? (
        <svg
          aria-hidden
          data-crt-button-lightning
          viewBox={`0 0 ${buttonArc.w} ${buttonArc.h}`}
          preserveAspectRatio="none"
          className="pointer-events-none fixed inset-0 z-[62] h-full w-full"
        >
          <defs>
            <filter id="crt-arc-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
          </defs>
          <g key={buttonArc.id} className="crt-button-lightning">
            {buttonArc.paths.map((d, i) => (
              <g key={i}>
                <path
                  d={d}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.6"
                  filter="url(#crt-arc-glow)"
                />
                <path
                  d={d}
                  fill="none"
                  stroke="#a78bfa"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.55"
                />
                <path
                  d={d}
                  fill="none"
                  stroke="#f4fdff"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            ))}
            <circle cx={buttonArc.x} cy={buttonArc.y} r="5" fill="#ffffff" />
            <circle
              className="crt-button-lightning-ring"
              cx={buttonArc.x}
              cy={buttonArc.y}
              r="9"
              fill="none"
              stroke="#e0f7ff"
              strokeWidth="2.2"
            />
          </g>
        </svg>
      ) : null}

      {powerMode && bolt ? (
        <svg
          aria-hidden
          data-crt-lightning
          viewBox={`0 0 ${bolt.w} ${bolt.h}`}
          preserveAspectRatio="none"
          className="pointer-events-none fixed inset-0 z-[60] h-full w-full"
        >
          <defs>
            <filter id="crt-bolt-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="5" />
            </filter>
          </defs>
          <g key={powerPulse} className="crt-lightning">
            <path
              d={bolt.main}
              fill="none"
              stroke="#22d3ee"
              strokeWidth="11"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.55"
              filter="url(#crt-bolt-glow)"
            />
            <path
              d={bolt.main}
              fill="none"
              stroke="#a78bfa"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.5"
            />
            <path
              d={bolt.main}
              fill="none"
              stroke="#f4fdff"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {bolt.branches.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="none"
                stroke="#bdf3fb"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.85"
              />
            ))}
            <circle cx={bolt.x1} cy={bolt.y1} r="5.5" fill="#ffffff" />
            <circle
              className="crt-lightning-ring"
              cx={bolt.x2}
              cy={bolt.y2}
              r="10"
              fill="none"
              stroke="#e0f7ff"
              strokeWidth="2.5"
            />
            <circle cx={bolt.x2} cy={bolt.y2} r="5" fill="#ffffff" />
          </g>
        </svg>
      ) : null}

      {wires ? (
        <button
          type="button"
          onPointerDown={onPlugPointerDown}
          onPointerMove={onPlugPointerMove}
          onPointerUp={(e) => finishPlugDrag(e, false)}
          onPointerCancel={(e) => finishPlugDrag(e, true)}
          aria-label={
            plugged
              ? `tv plug on the ${OUTLETS[activeOutlet].label} outlet. drag to another outlet to move it.`
              : dragging
                ? "tv plug, dragging"
                : "tv plug, unplugged. drag to an outlet."
          }
          title={plugged ? "drag to move" : dragging ? "drag to an outlet" : "drag to an outlet"}
          className="fixed z-30 touch-none cursor-grab border-0 bg-transparent p-0 transition-[filter] duration-150 hover:brightness-110 active:cursor-grabbing"
          style={{
            left: wires.plug.x,
            top: wires.plug.y,
            width: wires.plug.w,
            height: wires.plug.h,
          }}
        >
          {!plugged ? (
            <>
              <span className="pointer-events-none absolute left-1/4 -top-[13px] h-[14px] w-[3px] rounded-t-[1.5px] bg-[linear-gradient(180deg,#f0d79c,#8a713e)] shadow-[inset_0_1px_0_rgba(255,255,255,.5)]" />
              <span className="pointer-events-none absolute right-1/4 -top-[13px] h-[14px] w-[3px] rounded-t-[1.5px] bg-[linear-gradient(180deg,#f0d79c,#8a713e)] shadow-[inset_0_1px_0_rgba(255,255,255,.5)]" />
            </>
          ) : null}
          <div className="pointer-events-none absolute inset-0 rounded-[6px] border border-[#4b5563] bg-[linear-gradient(180deg,#3d4754_0%,#202833_34%,#0d1218_100%)] shadow-[0_3px_0_#04070a,inset_0_1px_0_rgba(255,255,255,.22),inset_0_-2px_3px_rgba(0,0,0,.6)]">
            <span className="absolute inset-x-[5px] top-0 h-[3px] rounded-b-[2px] bg-[linear-gradient(90deg,#8a713e,#e6cb8a_45%,#a1813f)] opacity-90 shadow-[0_1px_1px_rgba(0,0,0,.6)]" />
            <span className="absolute inset-x-2 top-[0.6rem] h-[1.5px] rounded bg-white/10" />
            <span className="absolute inset-x-2 top-[0.85rem] h-[1.5px] rounded bg-white/10" />
            <span className="absolute inset-x-2 bottom-[0.35rem] h-px bg-black/70" />
          </div>
          <span className="pointer-events-none absolute -bottom-[0.45rem] left-1/2 flex h-[0.55rem] w-[1.15rem] -translate-x-1/2 flex-col items-center justify-end gap-[1px] rounded-b-[5px] border border-[#3f4956] border-t-0 bg-[linear-gradient(180deg,#1b222b,#0a0e14)] px-[2px] pb-[1px] shadow-[inset_0_-1px_0_rgba(255,255,255,.08),0_2px_0_#04070a]">
            <span className="h-[1.5px] w-full rounded bg-black/70" />
          </span>
        </button>
      ) : null}

      <div className="relative z-10 flex flex-1 px-4 py-6 sm:px-8 xl:py-4">
        <div className="relative m-auto flex w-full max-w-[54rem] flex-col items-center gap-6 sm:flex-row sm:items-end sm:justify-center sm:gap-3">
          {/* sticky note covering the keypad, docked beside the tv on desktop */}
          <div className="crt-note-dock absolute top-[48px] z-20 hidden xl:block">
            <div className="relative flex h-[156px] w-44 items-center justify-center">
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                <LeverSwitch
                  down={leverDown}
                  powered={powerMode}
                  anim={leverAnim}
                  onToggle={toggleLever}
                />
              </div>
              {!noteGone ? (
                <div className="relative z-10">
                  <StickyNote color={accent} burning={noteBurning} />
                </div>
              ) : null}
            </div>
          </div>

          {/* TV set */}
          <div
            ref={tvRef}
            data-crt-tv
            onClick={(e) => slapTV(e)}
            title={pongActive ? undefined : "slap it"}
            className="relative z-10 w-full max-w-[calc(100%-3rem)] origin-bottom cursor-pointer rounded-[1.8rem] border border-line bg-[linear-gradient(180deg,#1c232d_0%,#11161e_45%,#0a0e14_100%)] p-2.5 shadow-[0_40px_90px_-24px_rgba(0,0,0,.9),inset_0_1px_0_rgba(255,255,255,.07)] [container-type:inline-size] sm:max-w-[46rem] sm:rounded-[2.2rem] sm:p-4"
          >
            <div
              ref={screenRef}
              data-crt-screen
              onClick={(e) => {
                e.stopPropagation();
                slapTV(e);
              }}
              onKeyDown={(e) => {
                if (!screenButton || e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  slapTV();
                }
              }}
              role={screenButton ? "button" : undefined}
              tabIndex={screenButton ? 0 : undefined}
              aria-label={screenButton ? "slap the tv screen" : undefined}
              aria-keyshortcuts={screenButton ? "s" : undefined}
              title={pongActive ? undefined : "slap it"}
              className={`relative aspect-[4/3] cursor-pointer overflow-hidden rounded-[1.1125rem] border-[5px] border-[#04070a] bg-[radial-gradient(120%_120%_at_50%_38%,#0d141c_0%,#070b10_68%,#030508_100%)] shadow-[inset_0_0_60px_18px_rgba(0,0,0,.75)] [container-type:inline-size] sm:rounded-[1.1375rem] sm:border-[7px] ${
                powerMode ? "crt-power-screen" : ""
              }`}
            >
              <div className={`absolute inset-0 ${collapse ? "crt-collapse" : ""}`}>
                {pongActive ? (
                  <div
                    data-crt-pong-layer
                    className={`absolute inset-0 z-[11] bg-black ${lit ? "" : "hidden"}`}
                  >
                    <PongGame accent={accent} muted={muted} />
                  </div>
                ) : null}
                {photo && lit ? (
                  <>
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.55)_0%,transparent_30%,transparent_68%,rgba(0,0,0,.62)_100%)]" />
                  </>
                ) : null}

                {inVideoChannel ? (
                  <div
                    key={`video-${videoIndex}`}
                    data-crt-video-layer
                    className={`absolute inset-0 z-10 bg-black ${lit ? "" : "hidden"}`}
                  >
                    <video
                      ref={videoRef}
                      src={activeVideo.src}
                      data-crt-video
                      className="pointer-events-none absolute inset-0 h-full w-full select-none object-contain"
                      playsInline
                      preload="auto"
                      muted={muted}
                      loop
                    />
                    <div
                      className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 bg-[linear-gradient(180deg,rgba(0,0,0,.72),transparent)] p-[5.5%] pb-0 font-mono text-[0.6rem] font-bold uppercase tracking-[0.12em] text-white/90 sm:text-[0.72rem]"
                      style={{ textShadow: "0 1px 4px rgba(0,0,0,.9)" }}
                    >
                      <span className="shrink-0">
                        power {String(videoIndex + 1).padStart(2, "0")}/
                        {String(POWER_VIDEOS.length).padStart(2, "0")}
                      </span>
                      <span className="truncate text-right">{activeVideo.title}</span>
                    </div>
                    {videoPaused ? (
                      <span className="pointer-events-none absolute bottom-[5.5%] right-[5.5%] z-10 rounded-[3px] bg-black/70 px-2 py-0.5 font-mono text-[0.55rem] font-bold uppercase tracking-[0.12em] text-white/90">
                        paused
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {/* picture: starting channel stays up until the glitch clip ends */}
                <div
                  key={`${source}-${channel}-${channelEpoch}`}
                  className={`absolute inset-0 z-10 flex flex-col p-[5.5%] ${
                    source === "gallery" ? "text-white" : "text-ink"
                  } ${lit && !inVideoChannel && !pongActive ? "" : "hidden"}`}
                  style={
                    source === "gallery"
                      ? { background: "transparent" }
                      : {
                          background: `radial-gradient(120% 120% at 50% 38%, color-mix(in srgb, ${accent} 88%, white) 0%, ${accent} 55%, color-mix(in srgb, ${accent} 76%, black) 100%)`,
                        }
                  }
                >
                  <div
                    className={`relative z-10 flex items-center justify-start font-mono text-[0.6rem] font-bold uppercase tracking-[0.16em] sm:text-[0.72rem] ${
                      photo ? "text-white" : ""
                    }`}
                  >
                    <span
                      className={`flex items-center gap-2 ${photo ? "text-white/90" : "text-ink/90"}`}
                      style={photo ? undefined : { textShadow: "0 0 8px rgba(255,255,255,.35)" }}
                    >
                      <span
                        aria-hidden
                        className={`size-1.5 rounded-full ${photo ? "bg-white" : "bg-ink"}`}
                      />
                      {osdLabel}
                    </span>
                  </div>

                  <div className="relative z-10 flex min-h-0 flex-1 flex-col">
                    {source === "home" && story && item ? (
                      <div className="relative min-h-0 flex-1">
                        {slide && slideStory && slideItem ? (
                          <div
                            key={`out-${slide.id}`}
                            aria-hidden
                            className={`absolute inset-0 ${
                              slide.dir === 1
                                ? "animate-[mock-slide-out-left_.34s_ease-out_both]"
                                : "animate-[mock-slide-out-right_.34s_ease-out_both]"
                            }`}
                          >
                            <StatFace story={slideStory} item={slideItem} />
                          </div>
                        ) : null}
                        <div
                          key={`in-${channel}-${itemIndex}-${slide ? slide.id : "idle"}`}
                          className={`absolute inset-0 ${incomingAnim}`}
                        >
                          <StatFace
                            story={story}
                            item={item}
                            onPlayPong={startPong}
                            checksEligible={checksEligible}
                          />
                        </div>
                      </div>
                    ) : null}

                    {source === "home" && !(story && item) ? (
                      <div className="relative z-10 min-h-0 flex-1">
                        {status.kind === "offline" ? (
                          <OfflinePanel />
                        ) : (
                          <BootstrapPanel state={status} />
                        )}
                      </div>
                    ) : null}

                    {source === "work" && project ? (
                      <div
                        key={`work-${channel}-${workPage}`}
                        className="flex min-h-0 flex-1 flex-col animate-[mock-fade_.22s_ease]"
                      >
                        <ProjectFace project={project} page={workPage} />
                      </div>
                    ) : null}

                    {source === "about" ? (
                      <div
                        className={`relative flex min-h-0 flex-1 flex-col transition-transform duration-200 ${
                          aboutFlipped ? "rotate-180" : ""
                        }`}
                      >
                        {channel === 0 ? (
                          <div
                            className="relative min-h-0 flex-1 overflow-hidden"
                            style={{
                              maskImage:
                                "linear-gradient(180deg, transparent 0%, black 12%, black 88%, transparent 100%)",
                              WebkitMaskImage:
                                "linear-gradient(180deg, transparent 0%, black 12%, black 88%, transparent 100%)",
                            }}
                          >
                            <AboutCredits paused={aboutPaused} />
                            {aboutPaused ? (
                              <span className="pointer-events-none absolute bottom-2 right-2 rounded-[3px] bg-black/70 px-2 py-0.5 font-mono text-[0.55rem] font-bold uppercase tracking-[0.12em] text-white/90">
                                paused
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                        {channel === 1 ? <AboutResume /> : null}
                        {channel === 2 ? <AboutContact onCopy={copyContact} /> : null}
                      </div>
                    ) : null}

                    {source === "friends" && friendApp ? <FriendFace app={friendApp} /> : null}

                    {source === "gallery" && photo ? (
                      <div className="flex min-h-0 flex-1 flex-col justify-end">
                        <div className="flex items-end justify-end gap-3 font-mono text-[0.6rem] font-bold uppercase tracking-[0.1em] text-white/95 sm:text-[0.72rem]">
                          <span className="rounded-[3px] bg-black/45 px-2 py-1 tabular-nums backdrop-blur-[2px]">
                            {channel + 1} / {totalChannels}
                          </span>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>

              {screensaver && on && !broken && !transition ? (
                screensaver === "logo" ? (
                  <>
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-0 z-[17] bg-[#05080c]/90"
                    />
                    <IdleLogo hostRef={screenRef} accent={accent} />
                  </>
                ) : (
                  <div
                    aria-hidden
                    data-crt-saver={screensaver}
                    className="pointer-events-none absolute inset-0 z-[17] overflow-hidden bg-[#05080c]"
                  >
                    <div className="crt-saver-scroll-x absolute inset-y-0 left-0 flex w-max">
                      {Array.from({ length: SAVER_IMAGES[screensaver].copies }).map((_, i) => (
                        <img
                          key={i}
                          src={SAVER_IMAGES[screensaver].src}
                          alt=""
                          draggable={false}
                          className="block h-full w-auto max-w-none shrink-0 select-none"
                        />
                      ))}
                    </div>
                  </div>
                )
              ) : null}

              {broken ? <BrokenInternals broken={broken} /> : null}

              {/* darken the tube when the tv is off, unplugged or broken */}
              <div
                aria-hidden
                className={`pointer-events-none absolute inset-0 z-20 bg-black transition-opacity duration-300 ${
                  lit ? "opacity-0" : "opacity-100"
                }`}
              />

              {/* CRT overlays */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-20"
                style={{ backgroundImage: SCANLINES_BG, backgroundSize: "4px 3px" }}
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-20 bg-[radial-gradient(105%_85%_at_50%_45%,transparent_42%,rgba(0,0,0,.68)_100%)] shadow-[inset_0_0_95px_34px_rgba(0,0,0,.9)]"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-20 opacity-[0.2] mix-blend-multiply grayscale"
                style={{ backgroundImage: NOISE_BG, backgroundSize: "160px 120px" }}
              />

              {/* 0.15s glitch clip, then the ending channel appears */}
              {transition && !reducedMotion ? (
                <img
                  key={transition.id}
                  src={`/mock/glitch-${transition.clip + 1}.webp`}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="pointer-events-none absolute inset-0 z-30 h-full w-full select-none object-cover"
                />
              ) : null}

              {flash > 0 ? (
                <div
                  key={flash}
                  aria-hidden
                  className="pointer-events-none absolute inset-0 z-[35] animate-[mock-flicker_.4s_ease-out_both] bg-[#dff6ff]"
                />
              ) : null}

              {surge > 0 && !reducedMotion ? (
                <div
                  key={surge}
                  aria-hidden
                  className="crt-surge pointer-events-none absolute inset-0 z-[38]"
                />
              ) : null}

              {powerMode && powerShine > 0 ? (
                <div
                  key={`power-shine-${powerShine}`}
                  data-crt-power-shine
                  aria-hidden
                  className="crt-power-shine pointer-events-none absolute inset-0 z-[45]"
                />
              ) : null}

              {osd ? (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center"
                >
                  <div
                    key={osd.id}
                    className="animate-[mock-fade_.18s_ease] rounded-[4px] border-2 border-black/80 bg-black/75 px-4 py-2 font-mono text-[0.8rem] font-bold uppercase tracking-[0.22em] text-amber shadow-[0_0_20px_rgba(250,204,21,.35)] sm:text-[0.95rem]"
                  >
                    {osd.text}
                  </div>
                </div>
              ) : null}

              {powerMode && powerPulse > 0 ? (
                <div
                  key={`power-burst-${powerPulse}`}
                  aria-hidden
                  className="crt-power-burst pointer-events-none absolute inset-0 z-[46]"
                />
              ) : null}
            </div>

            {powerMode && lit ? (
              <div
                key={`power-banner-${powerPulse}`}
                data-crt-power-banner
                aria-hidden
                className="crt-power-banner pointer-events-none border-y-2 border-white/85 bg-black/70 py-[2.4cqw] text-center"
              >
                <span className="crt-power-banner-text block pl-[0.3em] font-mono text-[clamp(1.25rem,7.2cqw,3rem)] font-bold uppercase leading-none tracking-[0.3em] text-white">
                  POWER MODE
                </span>
              </div>
            ) : null}

            {/* bottom casing: not a slap trigger */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex cursor-default items-center justify-between gap-3 px-2 pb-0.5 pt-3 sm:px-3 sm:pt-4"
            >
              <div className="relative flex items-center gap-2.5">
                <span
                  aria-hidden
                  data-crt-light
                  className={`size-1.5 rounded-full ${
                    updateNotice === "blink"
                      ? reducedMotion
                        ? "bg-green shadow-[0_0_9px_var(--color-green)]"
                        : "crt-light-blink"
                      : powerMode
                        ? "crt-rainbow crt-rainbow-light bg-cyan"
                        : on && !broken
                          ? "bg-cyan shadow-[0_0_8px_var(--color-cyan)]"
                          : "bg-line"
                  }`}
                />
                {updateNotice === "message" ? (
                  <span
                    role="status"
                    className="crt-update-message pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 z-50 whitespace-nowrap font-mono text-[0.88rem] font-bold lowercase tracking-[0.05em] text-white"
                  >
                    update!
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-3">
                <div
                  aria-hidden
                  className="hidden h-4 w-20 rounded-[2px] bg-[repeating-linear-gradient(0deg,var(--color-line)_0px,var(--color-line)_1px,transparent_1px,transparent_4px)] opacity-70 sm:block"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleTvPower(e.currentTarget);
                  }}
                  aria-label={
                    powerMode
                      ? "power button, locked on in power mode"
                      : tvOn
                        ? "turn tv off"
                        : "turn tv on"
                  }
                  aria-pressed={tvOn}
                  data-crt-tv-power
                  title={
                    powerMode ? "power mode: tv stays on" : tvOn ? "turn tv off" : "turn tv on"
                  }
                  className={`grid size-6 shrink-0 cursor-pointer place-items-center rounded-full border border-[#3f3d38] bg-[linear-gradient(180deg,#34322f,#151413)] shadow-[inset_0_1px_2px_rgba(0,0,0,.75),0_1px_0_rgba(255,255,255,.14)] transition-colors hover:border-[#6b2b2b] active:translate-y-[1px] sm:size-7 ${
                    powerMode ? "crt-rainbow crt-rainbow-power" : ""
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden
                    className={`size-3.5 transition-colors sm:size-4 ${
                      powerMode
                        ? "text-[#ff6b5e] drop-shadow-[0_0_5px_rgba(255,107,94,.85)]"
                        : on && !broken
                          ? "text-[#ff6b5e] drop-shadow-[0_0_4px_rgba(255,107,94,.75)]"
                          : "text-mute/50"
                    }`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 3v9" />
                    <path d="M18.2 6.8a8.4 8.4 0 1 1-12.4 0" />
                  </svg>
                </button>
              </div>
            </div>

            {broken ? (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-40 overflow-visible"
              >
                {SMOKE.map((p, i) => (
                  <span
                    key={i}
                    className="absolute rounded-full bg-[radial-gradient(circle,rgba(235,238,242,.6)_0%,rgba(170,178,188,.28)_45%,transparent_72%)] blur-[6px]"
                    style={
                      {
                        left: `${4 + broken.x * 0.92 + p.ox}%`,
                        top: `${4 + broken.y * 0.9 + p.oy}%`,
                        width: p.size,
                        height: p.size,
                        opacity: 0,
                        animation: `mock-smoke ${p.dur}s linear ${p.delay}s infinite`,
                        "--dx": `${p.dx}px`,
                        "--dy": `${p.dy}px`,
                        "--smoke-opacity": String(p.op),
                      } as CSSProperties
                    }
                  />
                ))}
              </div>
            ) : null}
          </div>

          {/* one-button remote + compact sticky note on mobile */}
          <div className="crt-remote-row flex shrink-0 items-center justify-center gap-5 sm:contents">
            <div className="relative flex shrink-0 items-center justify-center sm:hidden">
              <LeverSwitch
                down={leverDown}
                powered={powerMode}
                anim={leverAnim}
                onToggle={toggleLever}
              />
              {!noteGone ? (
                <div className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
                  <StickyNote color={accent} compact burning={noteBurning} />
                </div>
              ) : null}
            </div>
            <div className="crt-channel-pods relative flex shrink-0 items-center justify-center gap-2 sm:gap-2.5">
              <div className={CHANNEL_POD_CLASS}>
                <button
                  type="button"
                  data-crt-channel-primary
                  onClick={onPrimaryButton}
                  disabled={!resetReady && (transition !== null || !on || broken !== null)}
                  aria-label={
                    resetReady
                      ? "reset tv"
                      : pongActive
                        ? "exit pong"
                        : inVideoChannel
                          ? "back to channel"
                          : "next channel"
                  }
                  aria-keyshortcuts={resetReady || pongActive ? undefined : "Space ArrowDown"}
                  title={
                    resetReady
                      ? "reset tv"
                      : pongActive
                        ? "exit pong"
                        : inVideoChannel
                          ? "back to channel"
                          : "next channel (space)"
                  }
                  className="flex size-[3.92rem] items-center justify-center rounded-full border border-black/20 transition-[filter,transform] duration-150 hover:brightness-110 active:translate-y-[2px] disabled:cursor-default disabled:opacity-40 disabled:hover:brightness-100 xl:size-[5.88rem]"
                  style={
                    resetReady
                      ? {
                          background:
                            "radial-gradient(circle at 35% 28%, #ff6b5e 0%, #e02424 55%, #991b1b 100%)",
                          boxShadow:
                            "inset 0 2px 0 rgba(255,255,255,.35), 0 4px 0 #450a0a, 0 0 26px rgba(248,113,113,.65)",
                        }
                      : {
                          background: `radial-gradient(circle at 35% 28%, color-mix(in srgb, ${nextColor} 82%, white) 0%, ${nextColor} 55%, color-mix(in srgb, ${nextColor} 80%, black) 100%)`,
                          boxShadow: `inset 0 2px 0 rgba(255,255,255,.25), 0 4px 0 #04070a, 0 0 26px color-mix(in srgb, ${nextColor} 65%, transparent)`,
                        }
                  }
                >
                  {resetReady ? (
                    <svg
                      viewBox="0 0 24 24"
                      aria-hidden
                      className="size-7 text-white sm:size-8 xl:size-12"
                      fill="currentColor"
                    >
                      <path d="M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.75 10h-2.1A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" />
                    </svg>
                  ) : null}
                </button>
              </div>
              <div
                aria-hidden={powerMode ? undefined : true}
                className={`${CHANNEL_POD_CLASS} crt-white-pod ${
                  powerMode ? "crt-second-pod" : "invisible"
                }`}
              >
                {powerMode ? (
                  <span data-crt-second-anchor data-crt-white-slot className="flex shrink-0">
                    <button
                      key={`white-${powerPulse}`}
                      type="button"
                      data-crt-second-btn
                      onClick={onWhiteButton}
                      disabled={!resetReady && (transition !== null || !on || broken !== null)}
                      aria-label={
                        resetReady ? "reset tv" : inVideoChannel ? "next video" : "power channel"
                      }
                      title={
                        resetReady ? "reset tv" : inVideoChannel ? "next video" : "power channel"
                      }
                      className="crt-second-btn flex size-[3.92rem] items-center justify-center rounded-full border border-black/20 transition-[filter,transform] duration-150 hover:brightness-110 active:translate-y-[2px] disabled:cursor-default disabled:opacity-40 disabled:hover:brightness-100 xl:size-[5.88rem]"
                      style={{
                        background:
                          "radial-gradient(circle at 35% 28%, #ffffff 0%, #f1f5f9 55%, #cbd5e1 100%)",
                        boxShadow:
                          "inset 0 2px 0 rgba(255,255,255,.9), 0 4px 0 #94a3b8, 0 0 28px rgba(255,255,255,.85)",
                      }}
                    >
                      {resetReady ? (
                        <svg
                          viewBox="0 0 24 24"
                          aria-hidden
                          className="size-7 text-ink/70 sm:size-8 xl:size-12"
                          fill="currentColor"
                        >
                          <path d="M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.75 10h-2.1A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" />
                        </svg>
                      ) : null}
                    </button>
                  </span>
                ) : (
                  <span
                    aria-hidden
                    data-crt-white-slot
                    className="block size-[3.92rem] shrink-0 xl:size-[5.88rem]"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {surge > 0 && !reducedMotion ? (
        <div
          key={`room-${surge}`}
          aria-hidden
          className="crt-surge-room pointer-events-none fixed inset-0 z-[55]"
        />
      ) : null}

      {toast ? (
        <div
          key={toast.id}
          aria-hidden
          className="pointer-events-none fixed bottom-5 left-1/2 z-[120] -translate-x-1/2 animate-[mock-fade_.18s_ease] rounded-full border border-line bg-panel/95 px-4 py-2 font-mono text-[0.68rem] font-bold uppercase tracking-[0.1em] text-text shadow-[0_10px_30px_-8px_rgba(0,0,0,.8)] backdrop-blur-sm"
        >
          {toast.text}
        </div>
      ) : null}

      {exploded ? (
        <div
          aria-hidden
          data-crt-explosion
          className="fixed inset-0 z-[65] overflow-hidden bg-black"
        >
          <div className="crt-explosion-cloud absolute inset-0 bg-black">
            <img
              src="/mock/mushroom-cloud.jpg"
              alt=""
              draggable={false}
              data-crt-explosion-cloud
              className="crt-explosion-cloud-img block h-full w-full select-none object-cover"
            />
          </div>
          <div className="crt-explosion-flash absolute inset-0 bg-white" />
        </div>
      ) : null}
    </div>
  );
}
