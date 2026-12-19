const TONES = new Set(["ok", "warn", "alarm"]);

function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Runtime check for the v2 snapshot contract. Plain JS so the Next routes,
 * the status scripts, and the client can all share it.
 */
export function isStatusPayload(data) {
  if (!isObject(data)) return false;
  if (data.schema !== 2) return false;
  if (typeof data.seq !== "number" || !Number.isFinite(data.seq)) return false;
  if (typeof data.generated_at !== "string" || data.generated_at.length === 0) return false;
  if (typeof data.version !== "string" || data.version.length === 0) return false;
  if (data.ticker === undefined) return true;
  if (!Array.isArray(data.ticker)) return false;

  for (const story of data.ticker) {
    if (!isObject(story)) return false;
    if (typeof story.key !== "string" || typeof story.label !== "string") return false;
    if (!Array.isArray(story.items)) return false;
    for (const item of story.items) {
      if (!isObject(item)) return false;
      if (typeof item.key !== "string" || typeof item.label !== "string") return false;
      if (typeof item.value !== "string") return false;
      if (item.unit !== undefined && typeof item.unit !== "string") return false;
      if (item.tone !== undefined && !TONES.has(item.tone)) return false;
    }
  }

  return true;
}
