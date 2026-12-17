"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { MOCK_STORIES, type MockItem, type MockStory } from "@/lib/mock-stories";
import {
  about,
  friends,
  gallery,
  projects,
  type Project,
} from "@/resources/content";

const NOISE_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

const CLIP_COUNT = 3;
const SLIDE_MS = 340;

const OUTLETS = [
  { key: "home", label: "home" },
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

function channelCount(source: OutletKey) {
  switch (source) {
    case "home":
      return MOCK_STORIES.length;
    case "work":
      return projects.length;
    case "about":
      return 3;
    case "friends":
      return friends.apps.length;
    case "gallery":
      return gallery.images.length;
  }
}

function channelColor(source: OutletKey, index: number) {
  switch (source) {
    case "home":
      return MOCK_STORIES[index].color;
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
  black: string;
  cyan: string;
  merged: string;
  junction: { x: number; y: number };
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
  const laneCyan = tvRight + 22;
  const laneBlack = tvRight + 36;
  const mergeX = laneBlack + 16;
  const mergeY = plugBottom + 28;
  const exitCyan = tvTop + 28;
  const exitBlack = tvTop + 42;
  const radius = 6;
  return {
    w: rootW,
    h: rootH,
    cyan: routedPath(
      [
        [tvRight - 4, exitCyan],
        [laneCyan, exitCyan],
        [laneCyan, mergeY - 3],
        [mergeX, mergeY - 3],
        [mergeX, mergeY],
      ],
      radius,
    ),
    black: routedPath(
      [
        [tvRight - 4, exitBlack],
        [laneBlack, exitBlack],
        [laneBlack, mergeY + 3],
        [mergeX, mergeY + 3],
        [mergeX, mergeY],
      ],
      radius,
    ),
    merged: routedPath(
      [
        [mergeX, mergeY],
        [centerX, mergeY],
        [centerX, plugBottom - 1],
      ],
      radius,
    ),
    junction: { x: mergeX, y: mergeY },
    plug: { x: plugLeft, y: plugTop, w: plugW, h: plugH },
  };
}

function StatFace({ story, item }: { story: MockStory; item: MockItem }) {
  const eff = item.value.length + (item.unit ? item.unit.length * 0.34 + 0.4 : 0);
  const size = Math.min(26, 84 / (eff * 0.62));

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
        <div
          className="font-mono leading-none tabular-nums tracking-tight"
          style={{ fontSize: `${size}cqw`, textShadow: "0 0 0.12em rgba(255,255,255,.45)" }}
        >
          {item.value}
          {item.unit ? <span className="text-[0.32em] text-ink/65">{item.unit}</span> : null}
        </div>
        <div className="mono-label mt-[1.2cqw] font-bold uppercase tracking-[0.2em] text-ink">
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
  "personal-website": "https://github.com/awaleha/personal-website",
  "wg-messenger": "https://github.com/awaleha/wg-messenger",
  "finance-dashboard": "https://github.com/awaleha/finance-dashboard",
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
              status · {project.status}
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
            {repo ? (
              <a
                href={repo}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="mt-[2cqw] inline-flex max-w-full items-center gap-2 break-all rounded-[6px] border-2 border-ink/70 bg-ink/10 px-3 py-2 font-mono text-[0.72rem] font-bold tracking-[0.01em] text-ink underline decoration-ink/50 underline-offset-4 transition-colors hover:bg-ink/20 sm:px-4 sm:text-[0.9rem]"
              >
                {repo.replace("https://", "")}
                <span aria-hidden>↗</span>
              </a>
            ) : (
              <div className="mt-[2cqw] font-mono text-[0.8rem] font-bold text-ink/70">
                no public repo
              </div>
            )}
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

function AboutCredits() {
  return (
    <div className="mock-credits absolute inset-x-0 top-0 animate-[mock-credits_80s_linear_infinite] space-y-[2.4cqw]">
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
        href="/mock/resume.html"
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="mt-[1cqw] inline-flex max-w-full items-center gap-2 break-all rounded-[6px] border-2 border-ink/70 bg-ink/10 px-3 py-2 font-mono text-[0.72rem] font-bold tracking-[0.01em] text-ink underline decoration-ink/50 underline-offset-4 transition-colors hover:bg-ink/20 sm:px-4 sm:text-[0.9rem]"
      >
        awale-hassan-resume.html
        <span aria-hidden>↗</span>
      </a>
      <div className="mono-label font-bold uppercase tracking-[0.18em] text-ink/70">
        machine-room cv · html
      </div>
    </div>
  );
}

const CONTACT_LINKS = [
  {
    label: "email",
    value: "him@awalehassan.com",
    href: "mailto:him@awalehassan.com",
  },
  {
    label: "linkedin",
    value: "in/awale-hassan-a50a59228",
    href: "https://www.linkedin.com/in/awale-hassan-a50a59228",
  },
  {
    label: "github",
    value: "github.com/awaleha",
    href: "https://github.com/awaleha",
  },
];

function AboutContact() {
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
            onClick={(e) => e.stopPropagation()}
            className="inline-flex max-w-full items-center gap-2.5 rounded-[6px] border-2 border-ink/60 bg-ink/10 px-3 py-1.5 text-ink transition-colors hover:bg-ink/20 sm:px-4"
          >
            <span className="mono-label w-[4.4rem] text-right font-bold uppercase tracking-[0.08em] text-ink/70">
              {link.label}
            </span>
            <span className="break-all font-mono text-[0.72rem] font-bold tracking-[0.01em] sm:text-[0.88rem]">
              {link.value}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}

export default function CrtMock() {
  const [channelIndex, setChannelIndex] = useState(0);
  const [channelEpoch, setChannelEpoch] = useState(0);
  const [itemIndex, setItemIndex] = useState(0);
  const [workPage, setWorkPage] = useState(0);
  const [aboutFlipped, setAboutFlipped] = useState(false);
  const [slide, setSlide] = useState<Slide | null>(null);
  const [transition, setTransition] = useState<Transition | null>(null);
  const [powered, setPowered] = useState(true);
  const [plugOutlet, setPlugOutlet] = useState<number | null>(0);
  const [plugFree, setPlugFree] = useState<{ x: number; y: number } | null>(null);
  const [broken, setBroken] = useState<Broken | null>(null);
  const [showReset, setShowReset] = useState(false);
  const [wires, setWires] = useState<WirePaths | null>(null);
  const clipRef = useRef(0);
  const idRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const tvRef = useRef<HTMLDivElement>(null);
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
  } | null>(null);
  const suppressClickRef = useRef(false);
  const tiltRef = useRef<Animation | null>(null);
  const freeHitsRef = useRef(10);
  const resetBtnRef = useRef<HTMLButtonElement>(null);
  const slapAudiosRef = useRef<HTMLAudioElement[]>([]);
  const staticAudioRef = useRef<HTMLAudioElement | null>(null);
  const breakAudiosRef = useRef<HTMLAudioElement[]>([]);

  const activeOutlet = plugOutlet ?? lastOutletRef.current;
  const source = OUTLETS[activeOutlet].key;
  const totalChannels = channelCount(source);
  const channel = Math.min(channelIndex, totalChannels - 1);
  const story = source === "home" ? MOCK_STORIES[channel] : null;
  const item = story ? story.items[Math.min(itemIndex, story.items.length - 1)] : null;
  const project = source === "work" ? projects[channel] : null;
  const friendApp = source === "friends" ? friends.apps[channel] : null;
  const photo = source === "gallery" ? gallery.images[channel] : null;
  const ch = String(channel + 1).padStart(2, "0");
  const accent = channelColor(source, channel);
  const nextIdx = transition ? transition.to : (channel + 1) % totalChannels;
  const nextColor = channelColor(source, nextIdx);
  const plugged = plugOutlet !== null;
  const on = powered && plugged;
  const osdLabel =
    source === "home" && story
      ? story.label
      : source === "about"
        ? (["about", "resume", "contact"][channel] ?? "about")
        : OUTLETS[activeOutlet].label;

  const playSlap = useCallback(() => {
    const list = slapAudiosRef.current;
    if (list.length === 0) return;
    const audio = list[Math.floor(Math.random() * list.length)];
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const playStatic = useCallback(() => {
    const audio = staticAudioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const playBreak = useCallback(() => {
    const list = breakAudiosRef.current;
    if (list.length === 0) return;
    const audio = list[Math.floor(Math.random() * list.length)];
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {}
  }, []);

  const completeTransition = useCallback(
    (id: number) => {
      if (!transition || transition.id !== id) return;
      setChannelIndex(transition.to);
      setItemIndex(0);
      setWorkPage(0);
      setAboutFlipped(false);
      setSlide(null);
      setTransition(null);
      setChannelEpoch((e) => e + 1);
    },
    [transition],
  );

  const changeChannel = useCallback(
    (delta: number) => {
      if (transition || !on || broken) return;
      const to = (channel + delta + totalChannels) % totalChannels;
      const clip = clipRef.current;
      clipRef.current = (clip + 1) % CLIP_COUNT;
      idRef.current += 1;
      playStatic();
      freeHitsRef.current = 10;
      setSlide(null);
      setTransition({ id: idRef.current, clip, to });
    },
    [channel, totalChannels, transition, on, broken, playStatic],
  );

  const changeItem = useCallback(
    (delta: 1 | -1) => {
      if (transition || !on || broken || source !== "home" || !story) return;
      const items = story.items;
      if (items.length <= 1) return;
      const next = (itemIndex + delta + items.length) % items.length;
      idRef.current += 1;
      setSlide({ id: idRef.current, dir: delta, storyIndex: channel, itemIndex });
      setItemIndex(next);
    },
    [source, story, channel, itemIndex, transition, on, broken],
  );

  const slapTV = useCallback(
    (point?: { clientX: number; clientY: number }) => {
      if (transition || !on || broken) return;
      if (source === "home") {
        changeItem(1);
        setSlide(null);
      } else if (source === "work") {
        setWorkPage((p) => (p + 1) % 3);
      } else if (source === "about") {
        if (Math.random() < 1 / 3) setAboutFlipped((f) => !f);
      }
      playSlap();
      const el = tvRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        let frac = 0.5;
        let fracY = 0.4;
        if (point) {
          frac = Math.min(1, Math.max(0, (point.clientX - rect.left) / rect.width));
          fracY = Math.min(1, Math.max(0, (point.clientY - rect.top) / rect.height));
        }
        // slap left side -> tilt right, slap right side -> tilt left; harder toward the edges
        const side = frac < 0.5 ? 1 : -1;
        const deg = side * (1.4 + Math.abs(frac - 0.5) * 2 * 1.6);
        tiltRef.current?.cancel();
        tiltRef.current = el.animate(
          [
            { transform: "rotate(0deg)" },
            { transform: `rotate(${deg.toFixed(2)}deg)`, offset: 0.4 },
            { transform: "rotate(0deg)" },
          ],
          { duration: 100, easing: "ease-out" },
        );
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
    [source, changeItem, transition, on, broken, playSlap, playBreak],
  );

  const togglePower = () => {
    if (broken) return;
    if (powered) {
      setTransition(null);
      setSlide(null);
    }
    setPowered(!powered);
  };

  const findOutlet = (clientX: number, clientY: number) => {
    const root = rootRef.current?.getBoundingClientRect();
    if (!root) return -1;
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
    if (best >= 0 && OUTLETS[best].key === "friends") return -1;
    return bestD <= 54 ? best : -1;
  };

  const settleOnOutlet = (target: number) => {
    const prev = lastOutletRef.current;
    lastOutletRef.current = target;
    setPlugOutlet(target);
    setPlugFree(null);
    dragPosRef.current = null;
    if (target !== prev) {
      setChannelIndex(0);
      setItemIndex(0);
      setWorkPage(0);
      setAboutFlipped(false);
      setSlide(null);
      setTransition(null);
      setChannelEpoch((e) => e + 1);
      playStatic();
    }
    freeHitsRef.current = 10;
  };

  const plugClickToggle = () => {
    if (plugOutlet !== null) {
      lastOutletRef.current = plugOutlet;
      const p = wires?.plug;
      setPlugOutlet(null);
      setPlugFree(p ? { x: p.x, y: p.y + 26 } : null);
    } else {
      setPlugOutlet(lastOutletRef.current);
      setPlugFree(null);
    }
  };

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
    };
  };

  const onPlugPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    if (!meta.moved) {
      if (Math.hypot(e.clientX - meta.startX, e.clientY - meta.startY) < 5) return;
      meta.moved = true;
      if (plugOutlet !== null) lastOutletRef.current = plugOutlet;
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
    const x = e.clientX - root.left - meta.grabX;
    const y = e.clientY - root.top - meta.grabY;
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
    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);
    if (!meta.moved) {
      plugClickToggle();
      return;
    }
    const root = rootRef.current?.getBoundingClientRect();
    const x = root ? e.clientX - root.left - meta.grabX : (dragPosRef.current?.x ?? 0);
    const y = root ? e.clientY - root.top - meta.grabY : (dragPosRef.current?.y ?? 0);
    const target = cancelled ? -1 : findOutlet(e.clientX, e.clientY);
    dragPosRef.current = null;
    if (target >= 0) {
      settleOnOutlet(target);
    } else {
      setPlugOutlet(null);
      setPlugFree({ x, y });
    }
  };

  const resetTV = () => {
    setBroken(null);
    setShowReset(false);
    setPowered(true);
    setPlugOutlet(lastOutletRef.current);
    setPlugFree(null);
    dragPosRef.current = null;
    setChannelIndex(0);
    setItemIndex(0);
    setWorkPage(0);
    setAboutFlipped(false);
    setChannelEpoch((e) => e + 1);
    setTransition(null);
    setSlide(null);
    freeHitsRef.current = 10;
  };

  // warm the glitch clips so they start instantly on the first channel change
  useEffect(() => {
    for (let i = 1; i <= CLIP_COUNT; i += 1) {
      const v = document.createElement("video");
      v.preload = "auto";
      v.muted = true;
      v.src = `/mock/glitch-${i}.mp4`;
      v.load();
    }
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
    breakAudiosRef.current = [1, 2, 3].map((n) => {
      const bk = new Audio(`/mock/sounds/break-mc-${n}.mp3`);
      bk.preload = "auto";
      bk.volume = 0.85;
      return bk;
    });
  }, []);

  // route the two wires: out the tv's east face, north to outlet height, east into a plug on "work"
  useEffect(() => {
    const measure = () => {
      const tv = tvRef.current?.getBoundingClientRect();
      const root = rootRef.current?.getBoundingClientRect();
      if (!tv || !root) return;
      const sizeIndex = plugOutlet ?? lastOutletRef.current;
      const sizeSock = socketRefs.current[sizeIndex]?.getBoundingClientRect();
      const sock = plugOutlet !== null ? socketRefs.current[plugOutlet]?.getBoundingClientRect() : sizeSock;
      if (!sizeSock || !sock) return;
      const layout: WireLayout = {
        tvRight: tv.right - root.left,
        tvTop: tv.top - root.top,
        rootW: root.width,
        rootH: root.height,
        plugW: sizeSock.width + 4,
        plugH: sizeSock.height + 4,
      };
      layoutRef.current = layout;
      let plugLeft: number;
      let plugTop: number;
      if (plugOutlet !== null) {
        plugLeft = sock.left - root.left - 2;
        plugTop = sock.top - root.top + 3;
      } else if (dragPosRef.current) {
        plugLeft = dragPosRef.current.x;
        plugTop = dragPosRef.current.y;
      } else if (plugFree) {
        plugLeft = plugFree.x;
        plugTop = plugFree.y;
      } else {
        plugLeft = sizeSock.left - root.left - 2;
        plugTop = sizeSock.top - root.top + 3 + 26;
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
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(settle);
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [plugOutlet, plugFree]);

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
    if (!showReset) return;
    resetBtnRef.current?.animate(
      [
        { transform: "translateY(38px)", opacity: 0 },
        { transform: "translateY(0)", opacity: 1 },
      ],
      { duration: 420, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.15)" },
    );
  }, [showReset]);

  useEffect(() => {
    if (!slide) return;
    const id = window.setTimeout(() => setSlide(null), SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [slide]);

  useEffect(() => {
    if (!transition) return;
    const id = window.setTimeout(() => completeTransition(transition.id), 800);
    return () => window.clearTimeout(id);
  }, [transition, completeTransition]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === " " || event.key === "Spacebar") {
        const target = event.target as HTMLElement | null;
        if (target?.closest("button, a")) return;
        event.preventDefault();
        changeChannel(1);
        return;
      }
      if (event.key === "ArrowUp" || event.key === "ArrowDown" || event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
      }
      if (event.key === "ArrowUp") changeChannel(-1);
      if (event.key === "ArrowDown") changeChannel(1);
      if (event.key === "ArrowLeft") changeItem(-1);
      if (event.key === "ArrowRight") changeItem(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [changeChannel, changeItem]);

  const incomingAnim = slide
    ? slide.dir === 1
      ? "animate-[mock-slide-in-right_.34s_ease-out_both]"
      : "animate-[mock-slide-in-left_.34s_ease-out_both]"
    : "";

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[100] flex select-none flex-col overflow-y-auto bg-ink text-text"
    >
      {/* ambient room glow from the current channel; fades out when the tv is off or broken */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-500"
        style={{
          opacity: on && !broken ? 1 : 0,
          background: `radial-gradient(58% 52% at 50% 54%, color-mix(in srgb, ${accent} 32%, transparent) 0%, color-mix(in srgb, ${accent} 12%, transparent) 42%, transparent 74%), radial-gradient(90% 85% at 50% 50%, color-mix(in srgb, ${accent} 8%, transparent) 0%, transparent 70%)`,
        }}
      />

      <header className="relative z-20 flex shrink-0 justify-end px-4 pt-5 sm:px-8">
        <nav
          ref={cordRef}
          aria-label="site"
          className="ml-auto flex items-center gap-1.5 rounded-[0.75rem] border border-line bg-[linear-gradient(180deg,#2c3542_0%,#1a212b_45%,#0e131a_100%)] p-1.5 shadow-[0_3px_0_#04070a,0_16px_34px_-14px_rgba(0,0,0,.9),inset_0_1px_0_rgba(255,255,255,.14),inset_0_-2px_4px_rgba(0,0,0,.5)]"
        >
          {OUTLETS.map((item, i) => {
            const blocked = item.key === "friends";
            return (
              <div
                key={item.key}
                className={`group relative flex flex-col items-center gap-1 rounded-[0.45rem] px-1.5 pb-1 pt-0.5 transition-colors hover:bg-white/[0.06] sm:px-2.5 ${
                  blocked ? "cursor-not-allowed" : ""
                }`}
              >
                <span className="font-mono text-[0.52rem] font-bold tracking-[0.07em] text-mute transition-colors group-hover:text-text sm:text-[0.62rem]">
                  {item.label}
                </span>
                <span
                  ref={(el) => {
                    socketRefs.current[i] = el;
                  }}
                  className="relative h-7 w-9 rounded-[6px] border border-line/80 bg-[linear-gradient(180deg,#161e28,#070b10)] shadow-[inset_0_2px_6px_rgba(0,0,0,.9),0_1px_0_rgba(255,255,255,.08)] transition-shadow group-hover:shadow-[inset_0_2px_6px_rgba(0,0,0,.9),0_0_0_1.5px_rgba(34,211,238,.5)] sm:h-8 sm:w-10"
                >
                  <span
                    aria-hidden
                    className="absolute inset-[3px] rounded-[4px] border border-white/[0.06] bg-[linear-gradient(180deg,#1b2430,#0c1118)] shadow-[inset_0_1px_2px_rgba(0,0,0,.6)]"
                  />
                  {/* neutral slot (left, longer) */}
                  <span
                    aria-hidden
                    className="absolute left-[0.72rem] top-[0.38rem] h-[9px] w-[3px] rounded-[1px] bg-[#010305] shadow-[inset_0_1px_0_rgba(255,255,255,.08),0_0_0_0.5px_rgba(255,255,255,.14)] sm:left-[0.78rem] sm:top-[0.46rem] sm:h-[10.5px] sm:w-[3.5px]"
                  />
                  {/* hot slot (right, shorter) */}
                  <span
                    aria-hidden
                    className="absolute right-[0.72rem] top-[0.5rem] h-[7px] w-[3px] rounded-[1px] bg-[#010305] shadow-[inset_0_1px_0_rgba(255,255,255,.08),0_0_0_0.5px_rgba(255,255,255,.14)] sm:right-[0.78rem] sm:top-[0.6rem] sm:h-[8.5px] sm:w-[3.5px]"
                  />
                  {/* ground hole */}
                  <span
                    aria-hidden
                    className="absolute bottom-[0.34rem] left-1/2 size-[4.5px] -translate-x-1/2 rounded-full bg-[#010305] shadow-[inset_0_1px_0_rgba(255,255,255,.08),0_0_0_0.5px_rgba(255,255,255,.14)] sm:bottom-[0.4rem]"
                  />
                </span>
                {blocked ? (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute left-1/2 top-1/2 z-20 flex h-[118%] w-[64%] -translate-x-1/2 -translate-y-1/2 items-center justify-center overflow-hidden rounded-[1px] border-x-2 border-black/85 shadow-[0_2px_6px_rgba(0,0,0,.6)]"
                    style={{
                      background:
                        "repeating-linear-gradient(-45deg, rgba(0,0,0,.9) 0 3px, transparent 3px 7px) top / 100% 22% no-repeat, repeating-linear-gradient(-45deg, rgba(0,0,0,.9) 0 3px, transparent 3px 7px) bottom / 100% 22% no-repeat, #facc15",
                    }}
                  >
                    <span className="font-mono text-[0.38rem] font-bold tracking-[0.1em] text-black [writing-mode:vertical-rl] sm:text-[0.42rem]">
                      CAUTION
                    </span>
                  </span>
                ) : null}
              </div>
            );
          })}

          <button
            type="button"
            onClick={togglePower}
            aria-label={powered ? "turn tv off" : "turn tv on"}
            aria-pressed={powered}
            title="power"
            className="flex h-9 w-6 shrink-0 items-center justify-center rounded-[5px] border border-[#3f3d38] bg-[linear-gradient(180deg,#3a3936,#1d1c1a)] p-[2px] shadow-[inset_0_2px_3px_rgba(0,0,0,.8),0_1px_0_rgba(255,255,255,.2)] sm:h-11 sm:w-7"
          >
            <span
              className={`grid h-full w-full place-items-center rounded-[4px] font-mono text-[0.55rem] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,.45),inset_0_-1px_1px_rgba(0,0,0,.35),0_1px_2px_rgba(0,0,0,.5)] transition-all sm:text-[0.62rem] ${
                powered
                  ? "bg-[linear-gradient(180deg,#ff6b5e_0%,#e02424_55%,#a80f0f_100%)] text-white"
                  : "bg-[linear-gradient(180deg,#7a1c1c,#3a0b0b)] text-red-200/40"
              }`}
            >
              {powered ? "I" : "O"}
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
          className="pointer-events-none absolute inset-0 z-0 h-full w-full"
        >
          <path d={wires.black} stroke="#3c4a5c" strokeWidth="5.5" strokeLinecap="round" />
          <path d={wires.black} stroke="#05080c" strokeWidth="4.2" strokeLinecap="round" />
          <path
            d={wires.black}
            stroke="#5d6f84"
            strokeWidth="0.9"
            strokeLinecap="round"
            strokeOpacity="0.7"
          />
          <path d={wires.cyan} stroke="var(--color-cyan)" strokeWidth="3.2" strokeLinecap="round" />
          <path d={wires.cyan} stroke="rgba(255,255,255,.35)" strokeWidth="0.9" strokeLinecap="round" />
          {/* merged two-tone cable into the plug */}
          <path d={wires.merged} stroke="#2d3846" strokeWidth="6.5" strokeLinecap="round" />
          <path d={wires.merged} stroke="#05080c" strokeWidth="5.2" strokeLinecap="round" />
          <path d={wires.merged} stroke="var(--color-cyan)" strokeWidth="2.1" strokeLinecap="round" />
          <path d={wires.merged} stroke="rgba(255,255,255,.35)" strokeWidth="0.7" strokeLinecap="round" />
          <rect
            x={wires.junction.x - 4.5}
            y={wires.junction.y - 7}
            width="9"
            height="14"
            rx="3"
            fill="#0d131a"
            stroke="#48566a"
            strokeWidth="1"
          />
          <rect
            x={wires.junction.x - 3}
            y={wires.junction.y - 3.5}
            width="1.2"
            height="7"
            rx="0.6"
            fill="rgba(255,255,255,.14)"
          />
        </svg>
      ) : null}

      {wires ? (
        <button
          type="button"
          onClick={() => {
            if (suppressClickRef.current) return;
            plugClickToggle();
          }}
          onPointerDown={onPlugPointerDown}
          onPointerMove={onPlugPointerMove}
          onPointerUp={(e) => finishPlugDrag(e, false)}
          onPointerCancel={(e) => finishPlugDrag(e, true)}
          aria-label={plugged ? "drag to another outlet, or click to unplug" : "plug in the tv"}
          title={plugged ? "drag to move, click to unplug" : "click to plug in"}
          className="absolute z-30 touch-none cursor-grab border-0 bg-transparent p-0 transition-[filter] duration-150 hover:brightness-110 active:cursor-grabbing"
          style={{
            left: wires.plug.x,
            top: wires.plug.y,
            width: wires.plug.w,
            height: wires.plug.h,
          }}
        >
          {!plugged ? (
            <>
              <span className="pointer-events-none absolute left-1/4 -top-[6px] h-[7px] w-[3px] rounded-t-[1px] bg-[linear-gradient(180deg,#f0d79c,#8a713e)] shadow-[inset_0_1px_0_rgba(255,255,255,.5)]" />
              <span className="pointer-events-none absolute right-1/4 -top-[6px] h-[7px] w-[3px] rounded-t-[1px] bg-[linear-gradient(180deg,#f0d79c,#8a713e)] shadow-[inset_0_1px_0_rgba(255,255,255,.5)]" />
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

      <div className="relative z-10 flex flex-1 px-4 py-6 sm:px-8">
        <div className="relative m-auto flex w-full max-w-[54rem] flex-col items-center gap-6 sm:flex-row sm:items-end sm:justify-center sm:gap-3">
          {/* sticky note on the wall to the left of the tv, tinted to the channel color */}
          <div className="pointer-events-none absolute right-full top-16 z-20 mr-8 hidden w-44 -rotate-[5deg] select-none xl:block">
            <div
              className="relative"
              style={{
                filter:
                  "drop-shadow(0 18px 24px rgba(0,0,0,.6)) drop-shadow(0 3px 4px rgba(0,0,0,.35))",
              }}
            >
              <div
                className="relative p-4 pb-9"
                style={{
                  clipPath:
                    "polygon(0% 1.6%, 9% 0.2%, 23% 1.4%, 39% 0.3%, 55% 1.5%, 72% 0.4%, 88% 1.6%, 100% 0.7%, 99.3% 22%, 100% 44%, 99.2% 66%, 100% 84%, 99.7% 100%, 90% 97.2%, 76% 98.9%, 61% 96.4%, 45% 99.2%, 30% 96.6%, 15% 99.4%, 2.2% 97.6%, 0.7% 78%, 0% 55%, 0.8% 32%)",
                  background: `linear-gradient(168deg, color-mix(in srgb, ${accent} 38%, #fffdf0) 0%, color-mix(in srgb, ${accent} 58%, #f6efcf) 52%, color-mix(in srgb, ${accent} 46%, #d2caa0) 100%)`,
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
                    className="-ml-1 block -rotate-2 text-[2.2rem] font-bold leading-[0.78] text-[#b91c1c]"
                    style={{
                      fontFamily: "'Caveat', 'Segoe Print', 'Bradley Hand', cursive",
                      textShadow: "0 0 0.6px rgba(185,28,28,.6)",
                    }}
                  >
                    Give it a
                  </span>
                  <span
                    className="-ml-1 block rotate-[1.5deg] text-[2.2rem] font-bold leading-[0.9] text-[#b91c1c]"
                    style={{
                      fontFamily: "'Caveat', 'Segoe Print', 'Bradley Hand', cursive",
                      textShadow: "0 0 0.6px rgba(185,28,28,.6)",
                    }}
                  >
                    whack!!
                  </span>
                  <svg
                    viewBox="0 0 120 10"
                    className="mt-0.5 h-2.5 w-28 -rotate-1"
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
                    className="mt-0.5 block -rotate-2 pr-1 text-right text-[1.9rem] font-bold leading-none text-[#b91c1c]"
                    style={{
                      fontFamily: "'Caveat', 'Segoe Print', 'Bradley Hand', cursive",
                      textShadow: "0 0 0.6px rgba(185,28,28,.6)",
                    }}
                  >
                    -Awale
                  </span>
                </div>
                <span
                  className="pointer-events-none absolute bottom-0 right-0 size-7"
                  style={{
                    clipPath: "polygon(100% 0, 100% 100%, 0 100%)",
                    background: `linear-gradient(135deg, color-mix(in srgb, ${accent} 30%, #fffdf0) 0%, color-mix(in srgb, ${accent} 62%, #b6ad7c) 60%, color-mix(in srgb, ${accent} 40%, #6f6748) 100%)`,
                    boxShadow: "-3px -3px 6px rgba(0,0,0,.25)",
                  }}
                />
              </div>
            </div>
          </div>

          {/* TV set */}
          <div
            ref={tvRef}
            onClick={(e) => slapTV(e)}
            title="slap it"
            className="relative z-10 w-full max-w-[calc(100%-3rem)] origin-bottom cursor-pointer rounded-[1.8rem] border border-line bg-[linear-gradient(180deg,#1c232d_0%,#11161e_45%,#0a0e14_100%)] p-2.5 shadow-[0_40px_90px_-24px_rgba(0,0,0,.9),inset_0_1px_0_rgba(255,255,255,.07)] sm:max-w-[46rem] sm:rounded-[2.2rem] sm:p-4"
          >
            <div
              onClick={(e) => {
                e.stopPropagation();
                slapTV(e);
              }}
              title="slap it"
              className="relative aspect-[4/3] cursor-pointer overflow-hidden rounded-[1.5rem] border-[5px] border-[#04070a] bg-[radial-gradient(120%_120%_at_50%_38%,#0d141c_0%,#070b10_68%,#030508_100%)] shadow-[inset_0_0_60px_18px_rgba(0,0,0,.75)] [container-type:inline-size] animate-[mock-crt-on_.7s_ease-out_both] sm:rounded-[1.9rem] sm:border-[7px]"
            >
              {/* picture: starting channel stays up until the glitch clip ends */}
              <div
                key={`${source}-${channel}-${channelEpoch}`}
                className={`absolute inset-0 z-10 flex flex-col p-[5.5%] ${
                  source === "gallery" ? "text-white" : "text-ink"
                } ${on && !broken ? "" : "hidden"}`}
                style={
                  source === "gallery"
                    ? { background: "#04070a" }
                    : {
                        background: `radial-gradient(120% 120% at 50% 38%, color-mix(in srgb, ${accent} 88%, white) 0%, ${accent} 55%, color-mix(in srgb, ${accent} 76%, black) 100%)`,
                      }
                }
              >
                {photo ? (
                  <>
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.55)_0%,transparent_30%,transparent_68%,rgba(0,0,0,.62)_100%)]" />
                  </>
                ) : null}

                <div
                  className={`relative z-10 flex items-center justify-between font-mono text-[0.6rem] font-bold uppercase tracking-[0.16em] sm:text-[0.72rem] ${
                    photo ? "text-white" : ""
                  }`}
                >
                  <span
                    style={photo ? undefined : { textShadow: "0 0 8px rgba(255,255,255,.35)" }}
                  >
                    ch {ch}
                  </span>
                  <span
                    className={`flex items-center gap-2 ${photo ? "text-white/90" : "text-ink/90"}`}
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
                      {slide ? (
                        <div
                          key={`out-${slide.id}`}
                          aria-hidden
                          className={`absolute inset-0 ${
                            slide.dir === 1
                              ? "animate-[mock-slide-out-left_.34s_ease-out_both]"
                              : "animate-[mock-slide-out-right_.34s_ease-out_both]"
                          }`}
                        >
                          <StatFace
                            story={MOCK_STORIES[slide.storyIndex]}
                            item={MOCK_STORIES[slide.storyIndex].items[slide.itemIndex]}
                          />
                        </div>
                      ) : null}
                      <div
                        key={`in-${channel}-${itemIndex}-${slide ? slide.id : "idle"}`}
                        className={`absolute inset-0 ${incomingAnim}`}
                      >
                        <StatFace story={story} item={item} />
                      </div>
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
                          <AboutCredits />
                        </div>
                      ) : null}
                      {channel === 1 ? <AboutResume /> : null}
                      {channel === 2 ? <AboutContact /> : null}
                    </div>
                  ) : null}

                  {source === "friends" && friendApp ? <FriendFace app={friendApp} /> : null}

                  {source === "gallery" && photo ? (
                    <div className="flex min-h-0 flex-1 flex-col justify-end">
                      <div className="flex items-end justify-between gap-3 font-mono text-[0.6rem] font-bold uppercase tracking-[0.1em] text-white/95 sm:text-[0.72rem]">
                        <span className="rounded-[3px] bg-black/45 px-2 py-1 backdrop-blur-[2px]">
                          {photo.caption}
                        </span>
                        <span className="rounded-[3px] bg-black/45 px-2 py-1 tabular-nums backdrop-blur-[2px]">
                          {channel + 1} / {totalChannels}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              {broken && on ? <BrokenInternals broken={broken} /> : null}

              {/* darken the tube when the tv is off, unplugged or broken */}
              <div
                aria-hidden
                className={`pointer-events-none absolute inset-0 z-20 bg-black transition-opacity duration-300 ${
                  on && !broken ? "opacity-0" : "opacity-100"
                }`}
              />

              {/* CRT overlays */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-20 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.24)_0px,rgba(0,0,0,0.24)_1px,transparent_1px,transparent_3px)]"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-20 bg-[radial-gradient(110%_90%_at_50%_45%,transparent_55%,rgba(0,0,0,.5)_100%)] shadow-[inset_0_0_70px_22px_rgba(0,0,0,.8)]"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-20 opacity-[0.12] mix-blend-multiply grayscale"
                style={{ backgroundImage: NOISE_BG, backgroundSize: "160px 120px" }}
              />
              <div
                aria-hidden
                className="pointer-events-none absolute -left-10 -top-1/3 z-20 h-[55%] w-[65%] -rotate-12 rounded-full bg-white/[0.05] blur-2xl"
              />

              {/* 0.5s glitch clip, then the ending channel appears */}
              {transition ? (
                <video
                  key={transition.id}
                  src={`/mock/glitch-${transition.clip + 1}.mp4`}
                  autoPlay
                  muted
                  playsInline
                  onEnded={() => completeTransition(transition.id)}
                  onError={() => completeTransition(transition.id)}
                  ref={(el) => {
                    if (el) {
                      el.muted = true;
                      void el.play().catch(() => completeTransition(transition.id));
                    }
                  }}
                  className="pointer-events-none absolute inset-0 z-30 h-full w-full object-cover"
                />
              ) : null}
            </div>

            {/* bottom casing: not a slap trigger */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex cursor-default items-center justify-between gap-3 px-2 pb-0.5 pt-3 sm:px-3 sm:pt-4"
            >
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden
                  className={`size-1.5 rounded-full ${
                    on && !broken ? "bg-green shadow-[0_0_8px_var(--color-green)]" : "bg-line"
                  }`}
                />
                <span
                  className={`rounded-[3px] border border-line/80 bg-black/30 px-2 py-0.5 font-display text-[0.72rem] font-bold tracking-tight sm:text-[0.85rem] ${
                    on && !broken ? "text-text/85" : "text-mute/60"
                  }`}
                >
                  stygai status
                </span>
              </div>
              <div
                aria-hidden
                className="hidden h-4 w-20 rounded-[2px] bg-[repeating-linear-gradient(0deg,var(--color-line)_0px,var(--color-line)_1px,transparent_1px,transparent_4px)] opacity-70 sm:block"
              />
            </div>

            {broken && on ? (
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

            {showReset ? (
              <button
                ref={resetBtnRef}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  resetTV();
                }}
                aria-label="reset tv"
                title="reset tv"
                className="absolute bottom-full left-1/2 z-40 mb-2 flex size-12 -translate-x-1/2 cursor-pointer items-center justify-center rounded-full border border-[#7f1d1d] bg-[radial-gradient(circle_at_35%_28%,#ff6b5e_0%,#e02424_55%,#991b1b_100%)] text-white shadow-[0_3px_0_#450a0a,0_0_22px_rgba(248,113,113,.55),inset_0_1px_0_rgba(255,255,255,.4)] transition-transform hover:scale-105 active:translate-y-[2px] sm:size-14"
              >
                <svg viewBox="0 0 24 24" className="size-6 sm:size-7" fill="currentColor" aria-hidden>
                  <path d="M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.75 10h-2.1A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" />
                </svg>
              </button>
            ) : null}
          </div>

          {/* one-button remote */}
          <div className="flex shrink-0 items-center justify-center rounded-[1.5rem] border border-line bg-[linear-gradient(180deg,#1a212b,#0b1016)] p-3 shadow-[0_20px_40px_-18px_rgba(0,0,0,.9),inset_0_1px_0_rgba(255,255,255,.07)]">
            <button
              type="button"
              onClick={() => changeChannel(1)}
              disabled={transition !== null || !on || broken !== null}
              aria-label="next channel"
              className="size-[3.92rem] rounded-full border border-black/20 transition-[filter,transform] duration-150 hover:brightness-110 active:translate-y-[2px] disabled:cursor-default disabled:opacity-40 disabled:hover:brightness-100"
              style={{
                background: `radial-gradient(circle at 35% 28%, color-mix(in srgb, ${nextColor} 82%, white) 0%, ${nextColor} 55%, color-mix(in srgb, ${nextColor} 80%, black) 100%)`,
                boxShadow: `inset 0 2px 0 rgba(255,255,255,.25), 0 4px 0 #04070a, 0 0 26px color-mix(in srgb, ${nextColor} 65%, transparent)`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
