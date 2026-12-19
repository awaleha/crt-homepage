import { isStatusPayload } from "@/lib/status-contract.mjs";
import { NextResponse } from "next/server";

export const dynamic = "force-static";

const UPSTREAM = process.env.STATUS_API_URL ?? "http://stygai-status:9798";

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "worker owns /api/status-live in production" },
      { status: 404 },
    );
  }

  try {
    const res = await fetch(`${UPSTREAM}/api/status`, {
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`upstream ${res.status}`);
    const data = await res.json();
    if (!isStatusPayload(data)) throw new Error("upstream bad payload");
    return NextResponse.json(
      { ...data, source: "live" },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return NextResponse.json(
      { error: `status-live proxy: ${err instanceof Error ? err.message : String(err)}` },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}
