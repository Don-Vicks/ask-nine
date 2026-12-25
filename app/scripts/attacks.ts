// Runs every attack in attacks/attacks.json against the tests that check it, and prints what happens to each.
//   npm run attacks            all of them
//   npm run attacks -- --md    also rewrites attacks/README.md's table
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Attack = { id: string; who: string; tries: string; stopped: string; test: string | string[]; outcome: string };
const tests = (a: Attack) => (Array.isArray(a.test) ? a.test : [a.test]);
const root = join(import.meta.dirname, "..", "..");
const attacks: Attack[] = JSON.parse(readFileSync(join(root, "attacks", "attacks.json"), "utf8"));
const all = attacks.flatMap(tests);
const contract = all.filter((t) => t.startsWith("contract:")).map((t) => t.slice(9));
const app = new Set(all.filter((t) => t.startsWith("app:")).map((t) => t.slice(4)));

console.log(`Running ${contract.length} contract tests and ${app.size} app tests…`);
const passed = new Set<string>();

// The contract tests, by their exact names, across every contract.
const cargo = spawnSync("cargo", ["test", "--locked", "--workspace", "--", "--exact", ...contract], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 64 << 20,
});
if (cargo.error) {
  console.error("The contract tests need Rust, and `cargo` isn't here. See https://rustup.rs");
  process.exit(1);
}
for (const m of cargo.stdout.matchAll(/^test (\S+) \.\.\. ok$/gm)) passed.add(`contract:${m[1]}`);

// The app tests, read from the TAP report.
const tap = (() => {
  try {
    return execFileSync(
      "node",
      ["--test", "--experimental-strip-types", "--test-reporter=tap", "lib/**/*.test.ts"],
      { cwd: join(root, "app"), encoding: "utf8", maxBuffer: 64 << 20, stdio: ["ignore", "pipe", "ignore"] },
    );
  } catch (e) {
    return (e as { stdout: string }).stdout;
  }
})();
for (const m of tap.matchAll(/^\s*ok \d+ - (.+?)(?: # .*)?$/gm)) if (app.has(m[1])) passed.add(`app:${m[1]}`);

let failed = 0;
const counts = new Map<string, number>();
for (const a of attacks) {
  const ok = tests(a).every((t) => passed.has(t));
  if (!ok) failed++;
  else counts.set(a.outcome, (counts.get(a.outcome) ?? 0) + 1);
  console.log(`${ok ? a.outcome.toUpperCase().padEnd(14) : "TEST FAILED   "}  ${a.id}  ${a.who}: ${a.tries}`);
}
const summary = [...counts].map(([o, n]) => `${n} ${o.toLowerCase()}`).join(", ");
console.log(`\n${attacks.length - failed} of ${attacks.length} checked by a passing test: ${summary}.`);

if (process.argv.includes("--md")) {
  const rows = attacks.map(
    (a) =>
      `| ${a.id} | ${a.who} | ${a.tries} | **${a.outcome}** | ${a.stopped} | ${tests(a)
        .map((t) => `\`${t.replace(/^contract:test::|^app:/, "")}\``)
        .join("<br>")} |`,
  );
  const file = join(root, "attacks", "README.md");
  const text = readFileSync(file, "utf8");
  const start = text.indexOf("<!-- table -->");
  const end = text.indexOf("<!-- /table -->");
  const table = ["| # | Who | Tries to | What happens | How | Test |", "|---|---|---|---|---|---|", ...rows].join("\n");
  writeFileSync(file, `${text.slice(0, start)}<!-- table -->\n${table}\n${text.slice(end)}`);
}
process.exit(failed ? 1 : 0);
