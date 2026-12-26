import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import type { Person } from "../../lib/chain.ts";
import type { Preorder, Terms } from "../../lib/market.ts";
import { remember } from "./draft.ts";
import { EMPTY, termsOf } from "./form.ts";
import { openOnce, type Step, type Try } from "./opening.ts";

const ME = { address: "me" } as Person;
const LOST = "Stellar is slow right now, so we don’t know if that worked. Check before you try again.";
const terms: Terms = { ...termsOf({ ...EMPTY, item: "Print shirt", shop: "Palmgrove", currency: "$", price: "50", bonded: "yes" }, false), seller: "me", token: "usdc" };
const BOND = terms.bond * BigInt(terms.places);

/** A shop with one old preorder, and Stellar behind it. `money` is what's in the shop's account. */
function set() {
  const kept = new Map<string, string>();
  const storage = {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
  const s = {
    open: [{ id: 1n, status: "Open", orders: 0, terms: { ...terms, item: "Old one" } }] as Preorder[],
    money: 0n,
    bought: 0n,
    steps: [] as Step[],
    waits: 0,
    /** What goes wrong the next time, and whether it lands anyway. */
    fails: null as { with: Error; lands: boolean } | null,
    last: remember<Try>("last", () => storage),
    land(t: Terms) {
      s.money -= t.bond * BigInt(t.places);
      s.open.unshift({ id: BigInt(s.open.length + 1), status: "Open", orders: 0, terms: t } as Preorder);
      return s.open[0].id;
    },
    bond: async (amount: bigint) => {
      if (s.money >= amount) return;
      s.bought += amount - s.money;
      s.money = amount;
    },
    wait: async () => void s.waits++,
  };
  const market = {
    sales: async () => s.open.map((p) => p.id),
    preorder: async (id: bigint) => s.open.find((p) => p.id === id) ?? null,
    create: async (_: Person, t: Omit<Terms, "seller" | "token">, token?: string) => {
      assert.ok(s.money >= t.bond * BigInt(t.places), "there's enough for the bond");
      const { fails } = s;
      s.fails = null;
      if (fails && !fails.lands) throw fails.with;
      const id = s.land({ ...t, seller: ME.address, token: token! });
      if (fails) throw fails.with;
      return { id, hash: "" };
    },
  };
  // One at a time, like the browser's own locks.
  let queue: Promise<unknown> = Promise.resolve();
  const alone = <T>(job: () => Promise<T>) => {
    const next = queue.then(job);
    queue = next.catch(() => {});
    return next;
  };
  const go = (t = terms, tab: { after?: string } = {}) =>
    openOnce(ME, t, { market, last: s.last, bond: s.bond, wait: s.wait, alone, tab, reached: (step) => s.steps.push(step) });
  return Object.assign(s, { go });
}
/** Moves the clock on whenever it waits, so nothing really has to. */
function clock(t: TestContext, s: ReturnType<typeof set>, secs: number, then: () => void = () => {}) {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  s.wait = async () => {
    s.waits++;
    t.mock.timers.setTime(Date.now() + secs * 1000);
    then();
  };
}

test("it opens in the money that was chosen, with the bond there first", async () => {
  const s = set();
  assert.deepEqual(await s.go(), { id: 2n, before: null });
  assert.equal(s.open[0].terms.token, "usdc");
  assert.deepEqual([s.bought, s.steps], [BOND, ["getting", "opening"]]);
  assert.deepEqual(s.last.read(), {});
  // With no bond there's nothing to get.
  const none = set();
  await none.go({ ...terms, bond: 0n });
  assert.deepEqual([none.bought, none.steps], [0n, ["opening"]]);
});

test("a try that opened without saying so is found, before any more money is got", async () => {
  const s = set();
  s.fails = { with: new Error(LOST), lands: true };
  await assert.rejects(s.go(), /slow right now/);
  assert.equal(s.money, 0n);
  // Even with a new price: a second one would hold a second bond.
  const { id, before } = await s.go({ ...terms, price: terms.price + 1n });
  assert.deepEqual([id, before?.terms.price], [2n, terms.price]);
  assert.deepEqual([s.open.length, s.bought], [2, BOND]);
  // They know about it now, so the next one is new.
  assert.equal((await s.go()).id, 3n);
});

test("one that could still land is waited for", async (t) => {
  const s = set();
  s.fails = { with: new Error("Network Error"), lands: false };
  await assert.rejects(s.go(), /Network Error/);
  clock(t, s, 3, () => s.waits === 2 && s.land(terms));
  const { id, before } = await s.go();
  assert.deepEqual([id, !!before, s.waits], [2n, true, 2]);
  assert.deepEqual([s.open.length, s.bought, s.steps.at(-1)], [2, BOND, "looking"]);
});

test("one that never landed is given up on, and the bond that's there already is used", async (t) => {
  const s = set();
  s.fails = { with: new Error("Network Error"), lands: false };
  await assert.rejects(s.go(), /Network Error/);
  clock(t, s, 30);
  assert.deepEqual(await s.go(), { id: 2n, before: null });
  assert.deepEqual([s.open.length, s.bought, s.waits], [2, BOND, 3]);
});

test("a fingerprint that wasn't given can be tried again straight away", async () => {
  const s = set();
  s.fails = { with: new DOMException("No", "NotAllowedError"), lands: false };
  await assert.rejects(s.go());
  assert.equal((await s.go()).before, null);
  assert.deepEqual([s.open.length, s.bought, s.waits], [2, BOND, 0]);
});

test("money that couldn't be got opens nothing, and trying again carries on", async () => {
  const s = set();
  const { bond } = s;
  s.bond = async () => {
    throw new Error("The exchange didn’t answer.");
  };
  await assert.rejects(s.go(), /exchange/);
  assert.deepEqual([s.open.length, s.last.read()], [1, {}]);
  s.bond = bond;
  assert.equal((await s.go()).id, 2n);
  assert.deepEqual([s.bought, s.waits], [BOND, 0]);
});

test("one that has landed, but whose tab hasn't heard yet, is found by another tab", async () => {
  const s = set();
  s.last.write({ me: ME.address, after: "1", at: Date.now() / 1000 });
  s.land(terms);
  // The first tab hears that it opened just after the second one is pressed, and forgets about it.
  const second = s.go();
  s.last.clear();
  assert.deepEqual(await second.then(({ id, before }) => [id, !!before]), [2n, true]);
  assert.deepEqual([s.open.length, s.bought], [2, 0n]);
});

test("a tab that lost its own try still finds it after another tab has cleared the note", async () => {
  const s = set();
  const tab = {};
  s.fails = { with: new Error(LOST), lands: true };
  await assert.rejects(s.go(terms, tab), /slow right now/);
  // Another tab opens something else, and is told about this one.
  const dress = { ...terms, item: "Wax-print dress" };
  assert.equal((await s.go(dress)).id, 2n);
  assert.equal((await s.go(dress)).id, 3n);
  assert.deepEqual(await s.go(terms, tab).then(({ id, before }) => [id, !!before]), [2n, true]);
  assert.equal(s.open.length, 3);
});

test("a clock that was fast doesn't leave it waiting for hours", async (t) => {
  const s = set();
  s.last.write({ me: ME.address, after: "1", at: Date.now() / 1000 + 7200 });
  clock(t, s, 30);
  assert.equal((await s.go()).before, null);
  assert.equal(s.waits, 3);
});

test("two tabs opening the same thing make one, and two different things make two", async () => {
  const s = set();
  const [a, b] = await Promise.all([s.go(), s.go()]);
  assert.deepEqual([a.id, b.id, !!b.before], [2n, 2n, true]);
  assert.deepEqual([s.open.length, s.bought], [2, BOND]);
  const other = set();
  const [c, d] = await Promise.all([other.go(), other.go({ ...terms, item: "Wax-print dress" })]);
  assert.deepEqual([c.id, d.id, d.before], [2n, 3n, null]);
  // Each has its own bond: the second can't count the first's.
  assert.equal(other.bought, BOND * 2n);
  // The same thing in the other money isn't the same deal.
  const money = set();
  await Promise.all([money.go(), money.go({ ...terms, token: "dollar" })]);
  assert.equal(money.open.length, 3);
});
