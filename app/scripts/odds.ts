// Works out every chance in docs/fake-buyers.md again, by playing the rules in lib/odds.ts out
// with made-up buyers. Prints the tables, ready to paste. It asks Stellar nothing.
//
//   node --experimental-strip-types scripts/odds.ts                40,000 goes at each, about a minute
//   node --experimental-strip-types scripts/odds.ts 200000         more goes, for steadier numbers
//   node --experimental-strip-types scripts/odds.ts 40000 exact    with a decimal place
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { play } from "../lib/odds.ts";

/** `lie` is "yes" for fakes of a shop that sent nothing, "no" for buyers cheating one that sent everything. */
type Case = { orders: number; liars: number; replies: number; lie: "yes" | "no" };

if (!isMainThread) {
  const { cases, times } = workerData as { cases: Case[]; times: number };
  const paid = cases.map(({ orders, liars, replies, lie }) => {
    const lying = new Set(Array.from({ length: liars }, (_, i) => i + 1));
    let n = 0;
    for (let i = 0; i < times; i++) if (play(orders, lying, replies, lie).paid) n++;
    return n;
  });
  parentPort!.postMessage(paid);
} else {
  const times = Number(process.argv[2] ?? 40_000);
  if (!Number.isInteger(times) || times < 1) throw new Error("Say how many goes, like 40000.");
  const exact = process.argv[3] === "exact";

  const cases: Case[] = [];
  const add = (lie: Case["lie"], orders: number, liars: number, replies: number) => cases.push({ orders, liars, replies, lie }) - 1;
  type Table = { title: string; head: string[]; rows: [name: string, cells: number[]][] };
  const table = (title: string, first: string, names: string[], rows: [string, number[]][]): Table => ({ title, head: [first, ...names], rows });

  const fakes = (orders: number, counts: number[], shares: [string, number][]) =>
    table(`Fakes win, ${orders} orders`, "Fake buyers", shares.map(([name]) => name), counts.map((n) => [String(n), shares.map(([, r]) => add("yes", orders, n, r))]));
  const REAL: [string, number][] = [["All answer", 1], ["Half answer", 0.5], ["3 in 10 answer", 0.3]];
  const liars = (orders: number, counts: number[]) =>
    table(`An honest shop is paid, ${orders} orders`, "Buyers who lie", ["All the others answer", "7 in 10 of the others", "Half of the others"],
      counts.map((n) => [n ? String(n) : "None", [1, 0.7, 0.5].map((r) => add("no", orders, n, r))]));
  const sizes = [20, 50, 100, 200];

  const tables = [
    fakes(20, [5, 7, 8, 10, 14, 20], REAL),
    fakes(40, [5, 7, 8, 10, 14, 20], REAL),
    fakes(200, [20, 40, 80, 100], [...REAL, ["Nobody answers", 0]]),
    table("Fakes win, half the real buyers answer", "Share that are fake", sizes.map((n) => `${n} buyers`),
      ([["1 in 5", 0.2], ["35%", 0.35], ["Half", 0.5]] as const).map(([name, share]) => [name, sizes.map((n) => add("yes", n, Math.round(n * share), 0.5))])),
    table("An honest shop is paid, nobody lies", "Orders", ["3 in 10 answer"], [20, 30, 40].map((n) => [String(n), [add("no", n, 0, 0.3)]])),
    liars(20, [0, 3, 4, 5, 7, 10]),
    liars(40, [5, 7, 10, 13]),
    table("An honest shop is paid, everyone answers", "Buyers who lie", ["Paid"], [["10 of 50", [add("no", 50, 10, 1)]], ["40 of 200", [add("no", 200, 40, 1)]]]),
  ];

  // Everyone plays every number, a share of the goes each, so they all finish together.
  const hands = Math.min(times, Math.max(1, availableParallelism() - 2));
  const parts = await Promise.all(
    Array.from({ length: hands }, (_, i) => new Promise<number[]>((done, fail) => {
      const mine = Math.floor(times / hands) + Number(i < times % hands);
      new Worker(new URL(import.meta.url), { workerData: { cases, times: mine } }).once("message", done).once("error", fail);
    })),
  );
  const paid = cases.map((_, i) => parts.reduce((sum, part) => sum + part[i], 0));

  const show = (n: number) => {
    const p = (n / times) * 100;
    if (n === times) return "always";
    if (p < 0.1) return "under 0.1%";
    if (p >= (exact ? 99.95 : 99.5)) return "nearly always";
    if (exact) return `${p.toFixed(1)}%`;
    return `${p < 1 ? p.toFixed(1) : Math.round(p)}%`;
  };
  console.log(`${times.toLocaleString("en-GB")} goes at each`);
  for (const { title, head, rows } of tables) {
    console.log(`\n${title}\n\n| ${head.join(" | ")} |\n|${"---|".repeat(head.length)}`);
    for (const [name, cells] of rows) console.log(`| ${[name, ...cells.map((c) => show(paid[c]))].join(" | ")} |`);
  }
}
