// Runs every attack in attacks/attacks.json against the test that stops it, and prints the verdicts.
//   npm run attacks            all of them
//   npm run attacks -- --md    also rewrites attacks/README.md's table
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Attack = { id: string; who: string; tries: string; stopped: string; test: string };
const root = join(import.meta.dirname, "..", "..");
const attacks: Attack[] = JSON.parse(readFileSync(join(root, "attacks", "attacks.json"), "utf8"));
const contract = attacks.filter((a) => a.test.startsWith("contract:")).map((a) => a.test.slice(9));
const app = new Set(attacks.filter((a) => a.test.startsWith("app:")).map((a) => a.test.slice(4)));

console.log(`Running ${contract.length} contract tests and ${app.size} app tests…`);
const passed = new Set<string>();

// The contract tests, by their exact names, across every contract.
const cargo = spawnSync("cargo", ["test", "--locked", "--workspace", "--", "--exact", ...contract], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 64 << 20,
});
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
for (const a of attacks) {
  const ok = passed.has(a.test);
  if (!ok) failed++;
  console.log(`${ok ? "STOPPED" : "NOT CHECKED"}  ${a.id}  ${a.who}: ${a.tries}`);
}
console.log(`\n${attacks.length - failed} of ${attacks.length} attacks stopped.`);

if (process.argv.includes("--md")) {
  const rows = attacks.map(
    (a) => `| ${a.id} | ${a.who} | ${a.tries} | ${a.stopped} | \`${a.test.replace(/^contract:test::|^app:/, "")}\` |`,
  );
  const file = join(root, "attacks", "README.md");
  const text = readFileSync(file, "utf8");
  const start = text.indexOf("<!-- table -->");
  const end = text.indexOf("<!-- /table -->");
  const table = ["| # | Who | Tries to | Stopped by | Test |", "|---|---|---|---|---|", ...rows].join("\n");
  writeFileSync(file, `${text.slice(0, start)}<!-- table -->\n${table}\n${text.slice(end)}`);
}
process.exit(failed ? 1 : 0);
