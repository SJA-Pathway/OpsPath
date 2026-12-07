import test from "node:test";
import assert from "node:assert/strict";
import { compatibilityDateWarning, deployChecklist, generateVerifyScript, generateWrangler, todayUTC, validateOptions } from "../lib/wrangler.js";

const base = { name: "orders-api", type: "hybrid", domain: "orders.example.com", compatibilityDate: "2026-05-01", kv: ["CACHE"], d1: ["DB"], r2: [], crons: ["*/30 * * * *"] };
const parseJsonc = (s) => JSON.parse(s.replace(/^\s*\/\/.*$/gm, ""));

test("generates valid JSONC with bindings, routes and crons", () => {
  const cfg = parseJsonc(generateWrangler(base));
  assert.equal(cfg.name, "orders-api");
  assert.equal(cfg.main, "src/index.ts");
  assert.equal(cfg.assets.binding, "ASSETS");
  assert.deepEqual(cfg.routes, [{ pattern: "orders.example.com", custom_domain: true }]);
  assert.equal(cfg.kv_namespaces[0].binding, "CACHE");
  assert.equal(cfg.d1_databases[0].database_name, "orders-api-db");
  assert.deepEqual(cfg.triggers.crons, ["*/30 * * * *"]);
  assert.equal(cfg.workers_dev, false);
});

test("static assets config has no main", () => {
  const cfg = parseJsonc(generateWrangler({ name: "docs", type: "assets", compatibilityDate: "2026-05-01" }));
  assert.equal(cfg.main, undefined);
  assert.equal(cfg.assets.directory, "./dist");
});

test("validation catches bad names, domains, bindings and crons", () => {
  const errs = validateOptions({ name: "Bad_Name", type: "assets", domain: "nope", compatibilityDate: "2026-5-1", kv: ["cache"], crons: ["* *"] });
  assert.equal(errs.length, 6);
  assert.deepEqual(validateOptions(base), []);
});

test("verify script is local and never a hosted workflow", () => {
  const s = generateVerifyScript(base);
  assert.match(s, /^#!\/bin\/sh/);
  assert.match(s, /wrangler deploy --dry-run/);
  assert.match(s, /d1 migrations apply orders-api-db --local/);
  assert.doesNotMatch(s, /github|workflow/i);
});

test("checklist mentions zone and rollback", () => {
  const items = deployChecklist(base).join(" ");
  assert.match(items, /example\.com/);
  assert.match(items, /rollback/);
});

test("todayUTC uses the UTC date, not the local one", () => {
  const oneAmInIndia = new Date("2026-12-07T01:00:00+05:30");
  assert.equal(todayUTC(oneAmInIndia), "2026-12-06");
});

test("compatibility dates warn only when future or older than 365 days", () => {
  const now = new Date("2026-12-07T12:00:00Z");

  assert.equal(compatibilityDateWarning("2026-12-07", now), null);
  assert.equal(compatibilityDateWarning("2025-12-07", now), null);
  assert.match(compatibilityDateWarning("2026-12-08", now), /future/);
  assert.match(compatibilityDateWarning("2025-12-06", now), /365 days old/);
  assert.equal(compatibilityDateWarning("", now), null);
  assert.equal(compatibilityDateWarning("invalid", now), null);
  assert.equal(compatibilityDateWarning("2026-02-30", now), null);
});
