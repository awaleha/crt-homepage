/** Sample data for the homepage mocks only. Shape matches the M2.5 story contract. */
export type MockItem = { label: string; value: string; unit?: string; note?: string };

export type MockStory = {
  key: string;
  label: string;
  color: string;
  sentence: string;
  headline: MockItem;
  items: MockItem[];
};

export const MOCK_STORIES: MockStory[] = [
  {
    key: "machine",
    label: "machine",
    color: "var(--color-green)",
    sentence: "stygai is cool and bored: 41°C, load 0.38, 4% cpu.",
    headline: { label: "temp", value: "41", unit: "°C" },
    items: [
      {
        label: "temp",
        value: "41",
        unit: "°C",
        note: "cool and bored: 41°C at idle, the fan barely turns.",
      },
      {
        label: "pressure",
        value: "0.42",
        note: "psi stall pressure is 0.42. nothing is waiting on io.",
      },
      { label: "load", value: "0.38", note: "load average 0.38 across the four cores." },
      { label: "ram", value: "61", unit: "%", note: "61% of ram in use. the rest is page cache and zfs arc." },
      { label: "cpu", value: "4", unit: "%", note: "4% cpu busy, mostly the status collector itself." },
    ],
  },
  {
    key: "hoard",
    label: "hoard",
    color: "var(--color-amber)",
    sentence: "the pool is 78% full with 2.4 tb free; 21,482 photos live on it.",
    headline: { label: "pool", value: "78", unit: "%" },
    items: [
      { label: "pool", value: "78", unit: "%", note: "the zfs pool is 78% full. there is still room to breathe." },
      { label: "free", value: "2.4", unit: "TB", note: "2.4 tb free on the pool before the next drive." },
      {
        label: "arc",
        value: "74",
        unit: "%",
        note: "the zfs arc sits at 74% of its cap, caching hot photos and configs.",
      },
      { label: "photos", value: "21,482", note: "21,482 photos in immich, synced from icloud and the phone." },
      { label: "containers", value: "13", note: "13 containers running. the whole stack fits on one n100." },
    ],
  },
  {
    key: "care",
    label: "care",
    color: "var(--color-cyan)",
    sentence: "last backup 6h ago, certificates 54 and 39 days out, all 14 checks green.",
    headline: { label: "last backup", value: "6", unit: "h ago" },
    items: [
      { label: "backup", value: "6", unit: "h ago", note: "the last restic backup finished 6h ago, snapshot on stag." },
      { label: "scrub", value: "12", unit: "d", note: "the last zfs scrub passed 12 days ago with zero errors." },
      { label: "g_cert", value: "54", unit: "d", note: "the grey-cloud wildcard cert expires in 54 days." },
      { label: "o_cert", value: "39", unit: "d", note: "the orange-cloud edge cert expires in 39 days." },
      { label: "checks", value: "14/14", note: "all 14 healthchecks pings are green." },
    ],
  },
  {
    key: "lore",
    label: "lore",
    color: "var(--color-violet)",
    sentence: "up 41 days, 38 backups, a 22-day streak, 16 builds shipped.",
    headline: { label: "up", value: "41", unit: "d" },
    items: [
      { label: "up", value: "41", unit: "d", note: "stygai has been up 41 days since the last reboot." },
      { label: "epoch", value: "mar 2025", note: "install epoch is mar 2025, same machine-id since then." },
      { label: "backups", value: "38", note: "38 scheduled backups have run since january." },
      { label: "streak", value: "22", unit: "d", note: "22 days in a row with a successful backup." },
      { label: "builds", value: "16", note: "16 production pages builds this year, each one a push to main." },
    ],
  },
];
