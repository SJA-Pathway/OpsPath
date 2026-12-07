// Deploy config generator for Cloudflare Workers. Produces a commented
// wrangler.jsonc, a matching local verify script and a deploy checklist.
// CI is deliberately framed as local scripts: run them before you push.

import { parseCron } from "./cron.js";

const NAME = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const DOMAIN = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;
const BINDING = /^[A-Z][A-Z0-9_]*$/;

/**
 * Validates options and returns a list of plain-language problems (empty when valid).
 * @param {object} o see generateWrangler
 */
export function validateOptions(o) {
  const errs = [];
  if (!NAME.test(o.name || "")) errs.push("Worker name must be 1-63 lowercase letters, numbers or hyphens, and can't start or end with a hyphen.");
  if (o.domain && !DOMAIN.test(o.domain)) errs.push(`"${o.domain}" doesn't look like a hostname, e.g. app.example.com.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.compatibilityDate || "")) errs.push("Compatibility date must look like 2026-05-01.");
  for (const b of o.kv || []) if (!BINDING.test(b)) errs.push(`KV binding "${b}" should be UPPER_SNAKE_CASE.`);
  for (const b of o.d1 || []) if (!BINDING.test(b)) errs.push(`D1 binding "${b}" should be UPPER_SNAKE_CASE.`);
  for (const b of o.r2 || []) if (!BINDING.test(b)) errs.push(`R2 binding "${b}" should be UPPER_SNAKE_CASE.`);
  for (const c of o.crons || []) {
    try { parseCron(c); } catch (e) { errs.push(`Cron "${c}": ${e.message}`); }
  }
  if (o.type === "assets" && (o.crons || []).length) errs.push("Cron triggers need a Worker script; pick \"Worker\" or \"Worker + static assets\".");
  return errs;
}

const snake = (s) => s.toLowerCase().replace(/_/g, "-");

/**
 * Builds a wrangler.jsonc string.
 * @param {{ name: string, type: "assets"|"worker"|"hybrid", domain?: string, compatibilityDate: string,
 *   kv?: string[], d1?: string[], r2?: string[], crons?: string[], observability?: boolean, spa?: boolean }} o
 */
export function generateWrangler(o) {
  const lines = ["{", `  "$schema": "node_modules/wrangler/config-schema.json",`];
  const desc = { assets: "Static assets only: no Worker script.", worker: "A Worker script with no static assets.", hybrid: "A Worker script that also serves static assets." }[o.type];
  lines.push(`  // ${desc} Deploy with \`npm run deploy\` after \`npm run verify\` passes locally.`);
  lines.push(`  "name": "${o.name}",`);
  if (o.type !== "assets") lines.push(`  "main": "src/index.ts",`);
  lines.push(`  "compatibility_date": "${o.compatibilityDate}",`);
  if (o.type !== "assets") lines.push(`  "compatibility_flags": ["nodejs_compat"],`);
  if (o.type !== "worker") {
    lines.push(`  "assets": {`, `    "directory": "./dist",`);
    if (o.type === "hybrid") lines.push(`    "binding": "ASSETS",`);
    lines.push(`    "not_found_handling": "${o.spa ? "single-page-application" : "404-page"}"`, `  },`);
  }
  if (o.domain) lines.push(`  "routes": [{ "pattern": "${o.domain}", "custom_domain": true }],`);
  if (o.kv?.length) lines.push(`  "kv_namespaces": [`, o.kv.map((b) => `    { "binding": "${b}", "id": "<run: wrangler kv namespace create ${snake(b)}>" }`).join(",\n"), `  ],`);
  if (o.d1?.length) lines.push(`  "d1_databases": [`, o.d1.map((b) => `    { "binding": "${b}", "database_name": "${o.name}-${snake(b)}", "database_id": "<run: wrangler d1 create ${o.name}-${snake(b)}>", "migrations_dir": "migrations" }`).join(",\n"), `  ],`);
  if (o.r2?.length) lines.push(`  "r2_buckets": [`, o.r2.map((b) => `    { "binding": "${b}", "bucket_name": "${o.name}-${snake(b)}" }`).join(",\n"), `  ],`);
  if (o.crons?.length) lines.push(`  "triggers": { "crons": [${o.crons.map((c) => `"${c}"`).join(", ")}] },`);
  lines.push(`  "workers_dev": ${o.domain ? "false" : "true"},`);
  lines.push(`  "observability": { "enabled": ${o.observability !== false} }`);
  lines.push("}");
  return lines.join("\n");
}

/** A POSIX shell script that verifies the project locally before deploying. */
export function generateVerifyScript(o) {
  const steps = [
    ["Install exact dependencies", "npm ci"],
    ["Type-check and lint", "npm run lint --if-present"],
    ["Unit tests", "npm test --if-present"],
    ["Build", "npm run build --if-present"],
  ];
  if (o.d1?.length) steps.push(["Apply D1 migrations to the local database", `npx wrangler d1 migrations apply ${o.name}-${snake(o.d1[0])} --local`]);
  steps.push(["Dry-run the deploy bundle", "npx wrangler deploy --dry-run --outdir .wrangler/dry-run"]);
  return [
    "#!/bin/sh",
    `# Local verify for ${o.name}. Run before every push and deploy; there is no hosted CI.`,
    "set -eu",
    'cd "$(dirname "$0")/.."',
    ...steps.flatMap(([label, cmd], i) => [`echo "${i + 1}/${steps.length} ${label}"`, cmd]),
    'echo "All checks passed. Deploy with: npm run deploy"',
  ].join("\n");
}

/** Short, ordered deploy checklist tailored to the options. */
export function deployChecklist(o) {
  const items = ["Run scripts/verify-local.sh and make sure it passes", "Confirm CLOUDFLARE_ACCOUNT_ID is set in your shell, not committed"];
  if (o.kv?.length) items.push(`Create KV namespaces (${o.kv.join(", ")}) and paste their ids`);
  if (o.d1?.length) items.push("Create the D1 database, then apply migrations with --remote after a backup");
  if (o.r2?.length) items.push(`Create R2 buckets (${o.r2.map((b) => `${o.name}-${snake(b)}`).join(", ")})`);
  if (o.domain) items.push(`Check the zone for ${o.domain.split(".").slice(-2).join(".")} is on the same Cloudflare account`);
  if (o.crons?.length) items.push("Test scheduled handlers locally with wrangler dev --test-scheduled");
  items.push("Deploy with npm run deploy, then curl the URL and check the status code and page title");
  items.push("Keep the previous version id so you can roll back with wrangler rollback");
  return items;
}

/** Returns today's date in UTC (YYYY-MM-DD). */
export function todayUTC(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/** Returns a warning for future or outdated compatibility dates. */
export function compatibilityDateWarning(date, now = new Date()) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }

  const selectedDate = Date.parse(date);

  if (
    !Number.isFinite(selectedDate) ||
    new Date(selectedDate).toISOString().slice(0, 10) !== date
  ) {
    return null;
  }

  const today = Date.parse(todayUTC(now));
  const ageDays = (today - selectedDate) / (24 * 60 * 60 * 1000);

  if (ageDays < 0) {
    return "Compatibility date is in the future (UTC).";
  }

  if (ageDays > 365) {
    return "Compatibility date is more than 365 days old.";
  }

  return null;
}
