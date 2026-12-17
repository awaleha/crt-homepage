"use client";

import { Ticker } from "@/components/ticker";
import { fmtUptime } from "@/lib/format";
import { TICKER_MOCK } from "@/lib/ticker-mock";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export type DockerSummary = {
  total: number | null;
  running: number | null;
  unhealthy: number | null;
};

export type StatusData = {
  generatedAt: string;
  source?: "live" | "snapshot";
  system: {
    hostname: string;
    uptime: number;
    cpu_pct: number;
    mem_used: number;
    mem_total: number;
  } | null;
  zfs: { name: string; health: string; next_scrub: string } | null;
  backups: { name: string; status: string; last_success: string } | null;
  docker: DockerSummary | null;
};

export type StatusState =
  | { kind: "loading" }
  | { kind: "live"; data: StatusData }
  | { kind: "snapshot"; data: StatusData }
  | { kind: "offline" };

/**
 * Live first, snapshot second. In the dev preview /api/status is proxied to
 * the real stygai-status API; in the static export it 404s and the strip
 * falls back to the committed snapshot. If both fail, the strip goes red —
 * red is reserved for alarm states.
 */
export function useSystemStatus(): StatusState {
  const [state, setState] = useState<StatusState>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;

    const live = fetch("/api/status", {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    }).then((r) => {
      if (!r.ok) throw new Error(`status ${r.status}`);
      return r.json();
    });

    const snapshot = fetch("/status.json", { cache: "no-store" }).then((r) => {
      if (!r.ok) throw new Error(`snapshot ${r.status}`);
      return r.json();
    });

    live
      .then((data) => {
        if (cancelled) return;
        if (data?.source === "live") setState({ kind: "live", data });
        else setState({ kind: "snapshot", data });
      })
      .catch(() =>
        snapshot
          .then((data) => {
            if (!cancelled) setState({ kind: "snapshot", data });
          })
          .catch(() => {
            if (!cancelled) setState({ kind: "offline" });
          }),
      );

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}

function SourceChip({ state }: { state: StatusState }) {
  if (state.kind === "live") {
    return <span className="mono-label text-cyan">live · tailnet</span>;
  }
  if (state.kind === "snapshot") {
    const day = new Date(state.data.generatedAt).toLocaleDateString("en-CA");
    return <span className="mono-label">snapshot · {day}</span>;
  }
  return <span className="mono-label">reading…</span>;
}

export function StatusStrip() {
  const state = useSystemStatus();

  if (state.kind === "offline") {
    return (
      <div className="rounded-lg border border-alarm/30 bg-alarm/5 px-4 py-3 backdrop-blur-md sm:px-5">
        <p className="font-mono text-[0.9375rem] text-alarm">
          status unreachable: no live link, no snapshot
        </p>
      </div>
    );
  }

  return (
    <Ticker stories={TICKER_MOCK}>
      <SourceChip state={state} />
    </Ticker>
  );
}

/** One-line machine register for the footer, on every page but home. */
export function StatusLine() {
  const state = useSystemStatus();
  const pathname = usePathname() ?? "";

  if (pathname === "/") return null;

  if (state.kind === "offline") {
    return <span className="font-mono text-[0.8125rem] text-alarm">status offline</span>;
  }

  if (state.kind === "loading") {
    return <span className="font-mono text-[0.8125rem] text-mute">reading status…</span>;
  }

  const data = state.data;
  const parts: string[] = [];
  const alarm =
    (!!data.zfs && data.zfs.health !== "ONLINE") ||
    (!!data.backups && data.backups.status !== "up");

  if (data.system) parts.push(`stygai up ${fmtUptime(data.system.uptime)}`);
  if (data.zfs) parts.push(`pool ${data.zfs.health.toLowerCase()}`);
  if (data.backups) parts.push(`backup ${data.backups.last_success}`);

  return (
    <span
      className={`font-mono text-[0.8125rem] tabular-nums ${alarm ? "text-alarm" : "text-mute"}`}
    >
      {parts.join(" · ")}{" "}
      <span className="text-cyan">{state.kind === "live" ? "live" : "snapshot"}</span>
    </span>
  );
}
