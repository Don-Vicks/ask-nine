// Where the server keeps things: Upstash Redis when it's live, and plain files
// when someone's working on it.
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Times to forget things at are in seconds since 1970. */
export type Store = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  /** Saves it only if nothing's there. Says whether it did. */
  claim(key: string, value: string, secs?: number): Promise<boolean>;
  remove(key: string): Promise<void>;
  /** Adds one, and says what it comes to. Starts again after `secs`. */
  count(key: string, secs: number): Promise<number>;
  forgetAt(key: string, time: number): Promise<void>;

  // A key can hold a set of named values instead.
  getIn(key: string, name: string): Promise<string | null>;
  setIn(key: string, name: string, value: string, forgetAt?: number): Promise<void>;
  claimIn(key: string, name: string, value: string, forgetAt?: number): Promise<boolean>;
  removeIn(key: string, name: string): Promise<void>;
  all(key: string): Promise<Record<string, string>>;
};

type Command = (string | number)[];

export function redisStore(url: string, token: string): Store {
  /** All of them happen, or none do. */
  async function together(...commands: Command[]) {
    const answer = await fetch(`${url.replace(/\/$/, "")}/multi-exec`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(commands),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const said = await answer.json().catch(() => null);
    // What it says can quote what we sent, so only the number goes in the error.
    if (!answer.ok || !Array.isArray(said) || said.some((s) => s.error)) {
      throw new Error(`The store answered ${answer.status}`);
    }
    return said.map((s) => s.result);
  }
  const then = (key: string, set: Command, forgetAt?: number) =>
    together(...(forgetAt ? [set, ["EXPIREAT", key, forgetAt]] : [set]));
  const run = async (...command: Command) => (await together(command))[0];

  return {
    get: (key) => run("GET", key),
    set: (key, value) => run("SET", key, value),
    claim: async (key, value, secs) =>
      (await run("SET", key, value, "NX", ...(secs ? ["EX", secs] : []))) === "OK",
    remove: (key) => run("DEL", key),
    count: async (key, secs) => (await together(["SET", key, 0, "EX", secs, "NX"], ["INCR", key]))[1],
    forgetAt: (key, time) => run("EXPIREAT", key, time),
    getIn: (key, name) => run("HGET", key, name),
    setIn: async (key, name, value, forgetAt) => void (await then(key, ["HSET", key, name, value], forgetAt)),
    claimIn: async (key, name, value, forgetAt) =>
      (await then(key, ["HSETNX", key, name, value], forgetAt))[0] === 1,
    removeIn: (key, name) => run("HDEL", key, name),
    async all(key) {
      const flat: string[] = await run("HGETALL", key);
      return Object.fromEntries(Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]));
    },
  };
}

type Kept = { value: string | Record<string, string>; until?: number };

/** One file for each key. Never waits partway, so two requests can't get mixed up. */
export function fileStore(folder: string, now = () => Date.now() / 1000): Store {
  const at = (key: string) => join(folder, `${encodeURIComponent(key)}.json`);
  function read(key: string): Kept | null {
    try {
      const kept: Kept = JSON.parse(readFileSync(at(key), "utf8"));
      return kept.until && kept.until <= now() ? null : kept;
    } catch {
      return null;
    }
  }
  function write(key: string, kept: Kept) {
    mkdirSync(folder, { recursive: true });
    writeFileSync(`${at(key)}.new`, JSON.stringify(kept));
    renameSync(`${at(key)}.new`, at(key));
  }
  const named = (key: string) => (read(key)?.value ?? {}) as Record<string, string>;

  return {
    get: async (key) => (read(key)?.value as string | undefined) ?? null,
    set: async (key, value) => write(key, { value }),
    async claim(key, value, secs) {
      if (read(key)) return false;
      write(key, { value, until: secs && now() + secs });
      return true;
    },
    remove: async (key) => rmSync(at(key), { force: true }),
    async count(key, secs) {
      const { value, until } = read(key) ?? { value: "0", until: now() + secs };
      write(key, { value: String(Number(value) + 1), until });
      return Number(value) + 1;
    },
    async forgetAt(key, until) {
      const kept = read(key);
      if (kept) write(key, { ...kept, until });
    },
    getIn: async (key, name) => named(key)[name] ?? null,
    async setIn(key, name, value, forgetAt) {
      write(key, { value: { ...named(key), [name]: value }, until: forgetAt ?? read(key)?.until });
    },
    async claimIn(key, name, value, forgetAt) {
      if (name in named(key)) return false;
      write(key, { value: { ...named(key), [name]: value }, until: forgetAt ?? read(key)?.until });
      return true;
    },
    async removeIn(key, name) {
      const rest = named(key);
      delete rest[name];
      write(key, { value: rest, until: read(key)?.until });
    },
    all: async (key) => named(key),
  };
}
