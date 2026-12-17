import type { TickerStory } from "@/components/ticker";

/** Empty-data mock for the frontend preview. Values land in M6. */
export const TICKER_MOCK: TickerStory[] = [
  {
    key: "machine",
    label: "machine",
    items: [
      { key: "temp", label: "temp", value: "--", unit: "°C" },
      { key: "load", label: "load", value: "--" },
      { key: "cpu", label: "cpu", value: "--", unit: "%" },
      { key: "ram", label: "ram", value: "--", unit: "%" },
      { key: "psi", label: "psi", value: "--", unit: "%" },
    ],
  },
  {
    key: "hoard",
    label: "hoard",
    items: [
      { key: "pool", label: "pool", value: "--", unit: "%" },
      { key: "free", label: "free", value: "--", unit: "TB" },
      { key: "arc", label: "arc", value: "--", unit: "%" },
    ],
  },
  {
    key: "care",
    label: "care",
    items: [
      { key: "backup", label: "backup", value: "--" },
      { key: "scrub", label: "scrub", value: "--" },
      { key: "cert", label: "cert", value: "--", unit: "d" },
      { key: "containers", label: "containers", value: "--" },
      { key: "failed", label: "failed", value: "--" },
    ],
  },
  {
    key: "lore",
    label: "lore",
    items: [
      { key: "up", label: "up", value: "--" },
      { key: "boot", label: "boot", value: "--" },
      { key: "restarts", label: "restarts", value: "--" },
    ],
  },
];
