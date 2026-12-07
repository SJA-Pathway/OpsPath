import { describeCron, lintCron, nextRuns, parseCron } from "./lib/cron.js";
import { compatibilityDateWarning, deployChecklist, generateVerifyScript, generateWrangler, todayUTC, validateOptions } from "./lib/wrangler.js";
import { lintMigration } from "./lib/migration.js";
import { errorBudget, formatMinutes, NINES, READINESS, readinessScore } from "./lib/slo.js";
import { esc, initBoard } from "./board.js";

const $ = (s) => document.querySelector(s);
const errorBox = (msg) => `<div class="err"><p>${esc(msg)}</p></div>`;
const findings = (list) => `<ul class="findings">${list.map((f) => `<li class="${f.level}">${esc(f.message)}</li>`).join("")}</ul>`;
const copyBlock = (title, text) => `<div class="result-head"><h4>${esc(title)}</h4><button class="btn small copy-out" type="button">Copy</button></div><pre class="result">${esc(text)}</pre>`;
document.addEventListener("click", async (e) => {
  const b = e.target.closest(".copy-out");
  if (!b) return;
  try { await navigator.clipboard.writeText(b.closest(".result-head").nextElementSibling.textContent); b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1500); } catch { b.textContent = "Select and copy"; }
});

// ------------------------------------------------------------ Tabs
document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".tabs button").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
  document.querySelectorAll(".panel").forEach((p) => (p.hidden = p.id !== `panel-${b.dataset.tool}`));
}));

// ------------------------------------------------------- Cron explainer
const LABELS = ["minute", "hour", "day", "month", "weekday"];
function runCron() {
  const expr = $("#cron").value;
  document.querySelectorAll("[data-cron]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cron === expr.trim())));
  if (!expr.trim()) { $("#cron-out").innerHTML = `<p class="empty">Type a cron expression or pick an example to see what it does.</p>`; return; }
  try {
    const c = parseCron(expr);
    const parts = c.expression.split(/\s+/);
    const runs = nextRuns(expr, 5);
    const local = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    $("#cron-out").innerHTML = `
      <p class="describe">${esc(describeCron(expr))}</p>
      <div class="fields">${parts.map((p, i) => `<div><b>${esc(p)}</b><small>${LABELS[i]}</small></div>`).join("")}</div>
      <h4>Next 5 runs</h4>
      <ol class="runs">${runs.map((d) => `<li><span>${d.toISOString().replace("T", " ").slice(0, 16)} UTC</span><span>${esc(local.format(d))} your time</span></li>`).join("")}</ol>
      <h4>Notes</h4>${findings(lintCron(expr))}`;
  } catch (e) {
    $("#cron-out").innerHTML = errorBox(e.message);
  }
}
$("#cron").addEventListener("input", runCron);
document.querySelectorAll("[data-cron]").forEach((b) => b.addEventListener("click", () => { $("#cron").value = b.dataset.cron; runCron(); }));

// ------------------------------------------------------- Deploy config
let file = "config";
const splitList = (v) => v.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
function deployOptions() {
  const f = new FormData($("#deploy-form"));
  return {
    name: f.get("name").trim(), type: f.get("type"), domain: f.get("domain").trim().toLowerCase(),
    compatibilityDate: f.get("compatibilityDate").trim(),
    kv: splitList(f.get("kv")), d1: splitList(f.get("d1")), r2: splitList(f.get("r2")),
    crons: f.get("crons").split("\n").map((s) => s.trim()).filter(Boolean),
    observability: f.get("observability") === "on", spa: f.get("spa") === "on",
  };
}
function runDeploy() {
  const o = deployOptions();
  const errs = validateOptions(o);
  if (errs.length) { $("#deploy-body").innerHTML = `<div class="err"><p>Fix these to generate the config:</p></div>${findings(errs.map((m) => ({ level: "bad", message: m })))}`; return; }
  if (file === "config") $("#deploy-body").innerHTML = copyBlock("wrangler.jsonc", generateWrangler(o));
  else if (file === "verify") $("#deploy-body").innerHTML = copyBlock("scripts/verify-local.sh", generateVerifyScript(o)) + `<p class="fine" style="margin-top:12px">Run it with <code>sh scripts/verify-local.sh</code> before every push, or install it as a git pre-push hook.</p>`;
  else $("#deploy-body").innerHTML = `<h4>Deploy checklist</h4><ul class="checklist">${deployChecklist(o).map((i) => `<li class="ok">${esc(i)}</li>`).join("")}</ul>`;
  const warning = compatibilityDateWarning(o.compatibilityDate);
  if (warning) {
    $("#deploy-body").insertAdjacentHTML(
      "afterbegin",
      findings([{ level: "warn", message: warning }])
    );
  }
}
$("#deploy-form").addEventListener("input", runDeploy);
$("#deploy-form").addEventListener("submit", (e) => e.preventDefault());
document.querySelectorAll(".seg button").forEach((b) => b.addEventListener("click", () => {
  file = b.dataset.file;
  document.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
  runDeploy();
}));

// ------------------------------------------------------- Migration linter
const RISKY = `-- 20261207_add_invoices.sql (fictional Larkspur billing app)
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null,
  total_cents integer not null
);

alter table public.customers add column region text not null;
alter table public.invoices alter column total_cents type bigint;

create policy "customers read own invoices" on public.invoices
  for select using (auth.uid() = customer_id);

create index invoices_customer_idx on public.invoices (customer_id);
drop table legacy_invoices;
update public.customers set region = 'eu';`;
const SAFE = `-- 20261207_add_invoices.sql (fictional Larkspur billing app)
begin;

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users (id),
  total_cents bigint not null default 0
);

alter table public.invoices enable row level security;

drop policy if exists "customers read own invoices" on public.invoices;
create policy "customers read own invoices" on public.invoices
  for select using ((select auth.uid()) = customer_id);

create index if not exists invoices_customer_idx on public.invoices (customer_id);
alter table public.customers add column if not exists region text not null default 'unassigned';

commit;`;
function runSql() {
  const sql = $("#sql").value;
  if (!sql.trim()) { $("#sql-out").innerHTML = `<p class="empty">Paste a migration, or load a sample to see what the linter catches.</p>`; return; }
  const r = lintMigration(sql);
  const bad = r.findings.filter((f) => f.level === "bad").length, warn = r.findings.filter((f) => f.level === "warn").length;
  const colour = r.score >= 90 ? "var(--good)" : r.score >= 60 ? "var(--warn)" : "var(--bad)";
  $("#sql-out").innerHTML = `
    <div class="verdict"><div class="grade" style="--p:${r.score}"><span style="color:${colour}">${r.score}</span></div><div><b style="color:${colour}">${bad ? `${bad} blocking issue${bad > 1 ? "s" : ""}` : warn ? `${warn} warning${warn > 1 ? "s" : ""}` : "Safe to ship"}</b><small>${r.statements} statements checked</small></div></div>
    <ul class="findings">${r.findings.map((f) => `<li class="${f.level}"><span class="line-no">line ${f.line}</span>${esc(f.message)}${f.fix ? `<span class="fixline">→ ${esc(f.fix)}</span>` : ""}</li>`).join("") || `<li class="good">No issues found.</li>`}</ul>`;
}
$("#sql-run").addEventListener("click", runSql);
$("#sql-risky").addEventListener("click", () => { $("#sql").value = RISKY; runSql(); });
$("#sql-safe").addEventListener("click", () => { $("#sql").value = SAFE; runSql(); });

// ------------------------------------------------------- Uptime & SLO
const KEY = "opspath-readiness";
let ready = {};
try { ready = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { ready = {}; }
if (!Object.keys(ready).length) ready = { uptime: true, verify: true, secrets: true, backups: true, logs: true };
$("#ready-list").innerHTML = READINESS.map((g) => `<fieldset><legend>${esc(g.group)}</legend>${g.items.map(([id, text]) => `<label class="check"><input type="checkbox" data-ready="${id}" ${ready[id] ? "checked" : ""}> ${esc(text)}</label>`).join("")}</fieldset>`).join("");
$("#ready-list").addEventListener("change", (e) => {
  const id = e.target.dataset.ready; if (!id) return;
  ready[id] = e.target.checked;
  try { localStorage.setItem(KEY, JSON.stringify(ready)); } catch { /* storage blocked: works for this visit */ }
  runSlo();
});
const STATUS = { healthy: ["Healthy", "var(--good)"], watch: ["Watch it", "var(--warn)"], burning: ["Burning fast", "var(--bad)"], exhausted: ["Budget spent", "var(--bad)"] };
function runSlo() {
  const target = Number($("#slo-target").value), win = Number($("#slo-window").value), down = Number($("#slo-down").value), el = Number($("#slo-elapsed").value);
  let r;
  try { r = errorBudget(target, win, down, el); } catch (e) { $("#slo-out").innerHTML = errorBox(e.message); return; }
  const [label, colour] = STATUS[r.status];
  const rs = readinessScore(ready);
  const md = `## Production readiness: ${rs.done}/${rs.total}\n\n${READINESS.map((g) => `### ${g.group}\n${g.items.map(([id, t]) => `- [${ready[id] ? "x" : " "}] ${t}`).join("\n")}`).join("\n\n")}`;
  $("#slo-out").innerHTML = `
    <div class="verdict"><div><b style="color:${colour}">${label}</b><small>${r.usedPct.toFixed(0)}% of the error budget used · burn rate ${r.burnRate.toFixed(2)}×</small></div></div>
    <div class="budget" role="img" aria-label="${r.usedPct.toFixed(0)}% of error budget used"><span style="width:${Math.min(100, r.usedPct)}%;--b:${colour}"></span></div>
    <dl class="kv">
      <dt>Budget for ${win} days</dt><dd>${formatMinutes(r.budgetMinutes)}</dd>
      <dt>Remaining</dt><dd style="color:${r.remainingMinutes < 0 ? "var(--bad)" : "inherit"}">${r.remainingMinutes < 0 ? "over by " + formatMinutes(-r.remainingMinutes) : formatMinutes(r.remainingMinutes)}</dd>
      <dt>Allowed per day / week</dt><dd>${formatMinutes(r.perDay)} / ${formatMinutes(r.perWeek)}</dd>
      <dt>Achieved so far</dt><dd>${r.achievedPct.toFixed(3)}%</dd>
    </dl>
    <h4>The nines</h4>
    <table class="nines"><thead><tr><th>Target</th><th>Per month</th><th>Per year</th></tr></thead><tbody>
      ${NINES.map((n) => `<tr class="${n.target === target ? "on" : ""}"><td>${n.target}%</td><td>${formatMinutes(n.perMonth)}</td><td>${formatMinutes(n.perYear)}</td></tr>`).join("")}
    </tbody></table>
    <h4>Readiness: ${rs.done} of ${rs.total} (${rs.pct}%)</h4>
    <div class="budget"><span style="width:${rs.pct}%;--b:var(--accent)"></span></div>
    ${copyBlock("Readiness as Markdown", md)}`;
}
["#slo-target", "#slo-window", "#slo-down", "#slo-elapsed"].forEach((id) => $(id).addEventListener("input", runSlo));

// ------------------------------------------------------- Init
initBoard({ repo: "https://github.com/SJA-Pathway/OpsPath", site: "opspath.sjapathway.com" });
$("#sql").value = RISKY;
$("#deploy-form").elements.compatibilityDate.value = todayUTC();
runCron(); runDeploy(); runSql(); runSlo();
