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

export type StatusData = {
  schema: 2;
  seq: number;
  generated_at: string;
  version: string;
  ticker?: TickerStory[];
  source?: "live" | "snapshot";
  bootstrap?: boolean;
};

export type StatusState =
  | { kind: "loading" }
  | { kind: "live"; data: StatusData }
  | { kind: "snapshot"; data: StatusData }
  | { kind: "offline" };

export type StoryItem = {
  key: string;
  label: string;
  value: string;
  unit?: string;
  note?: string;
};

export type StoryView = {
  key: string;
  label: string;
  color: string;
  sentence: string;
  items: StoryItem[];
};

const STORY_COLORS: Record<string, string> = {
  machine: "var(--color-green)",
  hoard: "var(--color-amber)",
  care: "var(--color-cyan)",
  lore: "var(--color-violet)",
};

const FALLBACK_COLORS = [
  "var(--color-cyan)",
  "var(--color-green)",
  "var(--color-amber)",
  "var(--color-violet)",
  "var(--color-warn)",
];

export function fmtAgo(iso: string, nowMs: number = Date.now()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "n/a";
  const s = Math.max(0, Math.floor((nowMs - then) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

/** Adapt the server-preformatted ticker stories to the CRT story view. */
export function storiesFromTicker(ticker: TickerStory[] | undefined): StoryView[] {
  if (!ticker) return [];
  return ticker.map((story, index) => {
    const items: StoryItem[] = story.items.map((item) => ({
      key: item.key,
      label: item.label,
      value: item.value,
      unit: item.unit,
    }));
    const summary = items
      .map((item) => `${item.label} ${item.value}${item.unit ? ` ${item.unit}` : ""}`)
      .join(", ");
    return {
      key: story.key,
      label: story.label,
      color: STORY_COLORS[story.key] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length],
      sentence: `${summary}.`,
      items,
    };
  });
}
