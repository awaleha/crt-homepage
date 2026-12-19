"use client";

import { type StatusData, type StatusState, fmtAgo } from "@/lib/status";
import { isStatusPayload } from "@/lib/status-contract.mjs";
import { useEffect, useRef, useState } from "react";

const POLL_MS = 30000;

function readStatus(url: string, cache: RequestCache = "default"): Promise<StatusData> {
  return fetch(url, { cache, signal: AbortSignal.timeout(3000) })
    .then((r) => {
      if (!r.ok) throw new Error(`${url} ${r.status}`);
      return r.json();
    })
    .then((data) => {
      if (!isStatusPayload(data)) throw new Error(`${url} bad payload`);
      return data as StatusData;
    });
}

export function useSystemStatus(onFresh?: (data: StatusData) => void): StatusState {
  const [state, setState] = useState<StatusState>({ kind: "loading" });
  const onFreshRef = useRef(onFresh);
  onFreshRef.current = onFresh;

  useEffect(() => {
    let cancelled = false;
    let baseline: string | null = null;

    readStatus("/api/status-live")
      .then((data) => {
        if (cancelled) return;
        baseline = data.generated_at;
        setState({ kind: "live", data });
      })
      .catch(() =>
        readStatus("/api/status", "no-store")
          .then((data) => {
            if (!cancelled) setState({ kind: "snapshot", data });
          })
          .catch(() => {
            if (!cancelled) setState({ kind: "offline" });
          }),
      );

    const checkLive = async () => {
      try {
        const data = await readStatus("/api/status-live");
        if (cancelled) return;
        if (baseline === null) {
          baseline = data.generated_at;
          setState({ kind: "live", data });
          return;
        }
        if (data.generated_at === baseline) return;
        baseline = data.generated_at;
        setState({ kind: "live", data });
        onFreshRef.current?.(data);
      } catch {}
    };

    const poll = window.setInterval(checkLive, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void checkLive();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  return state;
}

export function SourceChip({ state }: { state: StatusState }) {
  if (state.kind === "live") {
    return <span className="mono-label text-cyan">live · {fmtAgo(state.data.generated_at)}</span>;
  }
  if (state.kind === "snapshot") {
    const day = new Date(state.data.generated_at).toLocaleDateString("en-CA");
    return <span className="mono-label">snapshot · {day}</span>;
  }
  if (state.kind === "offline") {
    return <span className="mono-label text-alarm">status unreachable</span>;
  }
  return <span className="mono-label">reading…</span>;
}

export function OfflinePanel() {
  return (
    <div className="flex h-full items-center justify-center">
      <p className="rounded-[4px] border border-alarm/40 bg-black/75 px-4 py-3 text-center font-mono text-[0.82rem] font-bold leading-snug text-alarm sm:text-[0.95rem]">
        status unreachable: no live link, no snapshot
      </p>
    </div>
  );
}

export function BootstrapPanel({ state }: { state: StatusState }) {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="rounded-lg border border-ink/30 bg-ink/10 px-4 py-2.5 backdrop-blur-sm sm:px-5">
        <SourceChip state={state} />
      </div>
    </div>
  );
}
