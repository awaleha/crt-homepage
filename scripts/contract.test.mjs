import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { isStatusPayload } from "../src/lib/status-contract.mjs";

const readJson = (rel) => JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), "utf8"));

test("golden fixture passes the validator", () => {
  const fixture = readJson("../src/lib/status-fixture.json");
  assert.equal(isStatusPayload(fixture), true);
  assert.equal(fixture.ticker.length, 4);
});

test("committed bootstrap passes the validator", () => {
  const bootstrap = readJson("../public/status.json");
  assert.equal(isStatusPayload(bootstrap), true);
  assert.equal(bootstrap.schema, 2);
});

test("malformed payloads fail the validator", () => {
  const base = readJson("../src/lib/status-fixture.json");
  const clone = () => JSON.parse(JSON.stringify(base));

  const cases = [
    null,
    {},
    { ...clone(), schema: 1 },
    { ...clone(), seq: "7" },
    { ...clone(), generated_at: "" },
    { ...clone(), generated_at: 12 },
    { ...clone(), version: null },
    { ...clone(), ticker: "nope" },
    { ...clone(), ticker: [{ key: "machine", label: "machine", items: "nope" }] },
    { ...clone(), ticker: [{ key: "machine", label: "machine", items: [{ key: "cpu" }] }] },
    {
      ...clone(),
      ticker: [
        {
          key: "machine",
          label: "machine",
          items: [{ key: "cpu", label: "cpu", value: "4", tone: "purple" }],
        },
      ],
    },
  ];

  for (const bad of cases) {
    assert.equal(isStatusPayload(bad), false, JSON.stringify(bad));
  }
});
