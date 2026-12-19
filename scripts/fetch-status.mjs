/**
 * Refreshes the committed build bootstrap (public/status.json) from the live
 * Worker. Recovery tool only; deploys bake /api/status from the Worker.
 */

import fs from "node:fs";
import { isStatusPayload } from "../src/lib/status-contract.mjs";

const LIVE = process.env.STATUS_LIVE_URL ?? "https://awalehassan.com/api/status-live";
const OUT = process.argv[2] ?? "public/status.json";

const res = await fetch(LIVE, { signal: AbortSignal.timeout(5000) });
if (!res.ok) throw new Error(`status-live ${res.status}`);
const data = await res.json();
if (!isStatusPayload(data)) throw new Error("status-live bad payload");

fs.writeFileSync(OUT, `${JSON.stringify(data, null, 2)}\n`);
console.log(`wrote ${OUT}`);
