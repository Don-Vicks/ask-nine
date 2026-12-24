// Where the server keeps things: Upstash Redis or Neon Postgres when it's live, and plain files
// when someone's working on it.
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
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
  /** Deletes everything that's due to be forgotten, so nothing stays just because nobody asked for it again. */
  sweep(): Promise<void>;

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
    // Redis does this by itself.
    sweep: async () => {},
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

/** Postgres on Neon, over its HTTPS endpoint, so there's no driver to install. Three small tables:
 * plain values, named values, and when a key is forgotten. A forgotten key is cleared the next time
 * anything touches it, or by `sweep`. */
export function postgresStore(connection: string): Store {
  const host = new URL(connection.replace(/^postgres(ql)?:/, "https:")).hostname;
  type Query = { query: string; params: (string | number | null)[] };
  const q = (query: string, ...params: (string | number | null)[]): Query => ({ query, params });

  async function send(queries: Query[]): Promise<(string | null)[][][]> {
    const answer = await fetch(`https://${host}/sql`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "neon-connection-string": connection,
        "neon-raw-text-output": "true",
        "neon-array-mode": "true",
        "neon-batch-isolation-level": "ReadCommitted",
      },
      body: JSON.stringify({ queries }),
      cache: "no-store",
      // Neon's free database sleeps when nobody's used it for a while, and takes a few seconds to wake.
      signal: AbortSignal.timeout(20_000),
    });
    const said = await answer.json().catch(() => null);
    // What it says can quote what we sent, so only the number goes in the error.
    if (!answer.ok || !Array.isArray(said?.results)) throw new Error(`The store answered ${answer.status}`);
    return said.results.map((r: { rows: (string | null)[][] }) => r.rows);
  }

  const NOW = "extract(epoch from now())";
  let made: Promise<unknown> | null = null;
  const make = () =>
    (made ??= send([
      q("CREATE TABLE IF NOT EXISTS ask_values (k text PRIMARY KEY, v text NOT NULL)"),
      q("CREATE TABLE IF NOT EXISTS ask_named (k text, name text, v text NOT NULL, PRIMARY KEY (k, name))"),
      q("CREATE TABLE IF NOT EXISTS ask_forget (k text PRIMARY KEY, until bigint NOT NULL)"),
    ]).catch((e) => {
      made = null;
      throw e;
    }));

  const clear = (key: string) => [
    q(`DELETE FROM ask_values WHERE k = $1 AND EXISTS (SELECT 1 FROM ask_forget WHERE k = $1 AND until <= ${NOW})`, key),
    q(`DELETE FROM ask_named WHERE k = $1 AND EXISTS (SELECT 1 FROM ask_forget WHERE k = $1 AND until <= ${NOW})`, key),
    q(`DELETE FROM ask_forget WHERE k = $1 AND until <= ${NOW}`, key),
  ];
  const forget = (key: string, until: number) =>
    q("INSERT INTO ask_forget VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET until = excluded.until", key, until);
  /** Runs these on the key, after clearing it if it's due, and gives what the last one found. */
  async function on(key: string, ...queries: Query[]) {
    await make();
    const results = await send([...clear(key), ...queries]);
    return results[results.length - 1];
  }
  const inserted = (rows: unknown[][]) => rows.length > 0;

  return {
    get: async (key) => (await on(key, q("SELECT v FROM ask_values WHERE k = $1", key)))[0]?.[0] ?? null,
    async set(key, value) {
      await on(
        key,
        q("DELETE FROM ask_forget WHERE k = $1", key),
        q("INSERT INTO ask_values VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = excluded.v", key, value),
      );
    },
    async claim(key, value, secs) {
      const rows = await on(
        key,
        q(
          `WITH won AS (INSERT INTO ask_values VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING k),
           timed AS (INSERT INTO ask_forget SELECT k, ${NOW}::bigint + $3 FROM won WHERE $3 > 0
                     ON CONFLICT (k) DO UPDATE SET until = excluded.until)
           SELECT k FROM won`,
          key,
          value,
          secs ?? 0,
        ),
      );
      return inserted(rows);
    },
    async remove(key) {
      await on(
        key,
        q("DELETE FROM ask_values WHERE k = $1", key),
        q("DELETE FROM ask_named WHERE k = $1", key),
        q("DELETE FROM ask_forget WHERE k = $1", key),
      );
    },
    async count(key, secs) {
      const rows = await on(
        key,
        q(
          `WITH won AS (INSERT INTO ask_values VALUES ($1, '0') ON CONFLICT DO NOTHING RETURNING k)
           INSERT INTO ask_forget SELECT k, ${NOW}::bigint + $2 FROM won ON CONFLICT (k) DO UPDATE SET until = excluded.until`,
          key,
          secs,
        ),
        q("UPDATE ask_values SET v = (v::bigint + 1)::text WHERE k = $1 RETURNING v", key),
      );
      return Number(rows[0][0]);
    },
    async forgetAt(key, time) {
      await on(
        key,
        q(
          `INSERT INTO ask_forget SELECT $1, $2 WHERE EXISTS (SELECT 1 FROM ask_values WHERE k = $1)
             OR EXISTS (SELECT 1 FROM ask_named WHERE k = $1)
           ON CONFLICT (k) DO UPDATE SET until = excluded.until`,
          key,
          time,
        ),
      );
    },
    async sweep() {
      await make();
      await send([
        q(
          `WITH due AS (DELETE FROM ask_forget WHERE until <= ${NOW} RETURNING k),
           plain AS (DELETE FROM ask_values USING due WHERE ask_values.k = due.k)
           DELETE FROM ask_named USING due WHERE ask_named.k = due.k`,
        ),
      ]);
    },
    getIn: async (key, name) =>
      (await on(key, q("SELECT v FROM ask_named WHERE k = $1 AND name = $2", key, name)))[0]?.[0] ?? null,
    async setIn(key, name, value, forgetAt) {
      await on(
        key,
        q(
          "INSERT INTO ask_named VALUES ($1, $2, $3) ON CONFLICT (k, name) DO UPDATE SET v = excluded.v",
          key,
          name,
          value,
        ),
        ...(forgetAt ? [forget(key, forgetAt)] : []),
      );
    },
    async claimIn(key, name, value, forgetAt) {
      await make();
      const results = await send([
        ...clear(key),
        q("INSERT INTO ask_named VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING k", key, name, value),
        ...(forgetAt ? [forget(key, forgetAt)] : []),
      ]);
      return inserted(results[3]);
    },
    async removeIn(key, name) {
      await on(
        key,
        q("DELETE FROM ask_named WHERE k = $1 AND name = $2", key, name),
        q(
          `DELETE FROM ask_forget WHERE k = $1 AND NOT EXISTS (SELECT 1 FROM ask_named WHERE k = $1)
             AND NOT EXISTS (SELECT 1 FROM ask_values WHERE k = $1)`,
          key,
        ),
      );
    },
    all: async (key) =>
      Object.fromEntries(
        (await on(key, q("SELECT name, v FROM ask_named WHERE k = $1", key))).map(([n, v]) => [n, v ?? ""]),
      ),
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
    async sweep() {
      let files: string[] = [];
      try {
        files = readdirSync(folder).filter((name) => name.endsWith(".json"));
      } catch {
        // Nothing's been kept yet.
      }
      for (const name of files) {
        const key = decodeURIComponent(name.slice(0, -5));
        if (!read(key)) rmSync(at(key), { force: true });
      }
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
