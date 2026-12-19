import { readFileSync } from "node:fs";
import path from "node:path";
import { isStatusPayload } from "@/lib/status-contract.mjs";
import { NextResponse } from "next/server";

export const dynamic = "force-static";

const LIVE_URL = process.env.STATUS_LIVE_URL ?? "https://awalehassan.com/api/status-live";
const ALLOW_STALE = process.env.ALLOW_STALE_BUILD === "1";

function bootstrap() {
  const data = JSON.parse(readFileSync(path.join(process.cwd(), "public", "status.json"), "utf8"));
  if (!isStatusPayload(data)) throw new Error("bootstrap is not a v2 payload");
  return data;
}

async function loadFresh() {
  const res = await fetch(LIVE_URL, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`status-live ${res.status}`);
  const data = await res.json();
  if (!isStatusPayload(data)) throw new Error("status-live bad payload");
  return data;
}

export async function GET() {
  if (process.env.NODE_ENV === "development") {
    return NextResponse.json(
      { ...bootstrap(), source: "snapshot", bootstrap: true },
      { headers: { "cache-control": "no-store" } },
    );
  }

  try {
    return NextResponse.json({ ...(await loadFresh()), source: "snapshot" });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (ALLOW_STALE) {
      console.warn(`[status] ${msg}; using public/status.json (ALLOW_STALE_BUILD=1)`);
    } else {
      console.warn(`::warning title=stale status build::${msg}; using public/status.json`);
    }
    return NextResponse.json({
      ...bootstrap(),
      source: "snapshot",
      bootstrap: true,
    });
  }
}
