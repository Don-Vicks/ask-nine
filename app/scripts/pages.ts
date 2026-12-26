// Opens the main pages in Chrome at phone width and checks that what a visitor needs to
// read is there once the page has worked it out, that nothing is wider than the phone,
// and that the page logged no error of its own. It only looks, so it orders nothing and pays nothing.
//
//   npm run pages                               a site running on this computer, at http://localhost:3000
//   npm run pages https://asknine.vercel.app    the live one
//   CHROME=/path/to/chrome npm run pages        if Chrome isn't in its usual place
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type Page = {
  path: string;
  /** What has to be on the screen, all at once. */
  says: (string | RegExp)[];
  /** A button to press until it is. */
  press?: string;
  status?: number;
};
const PAGES: Page[] = [
  // The nine on the front page answer one by one, so this is there only if the page is running.
  { path: "/", says: ["Pay now. Most of it waits until your clothes come.", "8 of 9 said yes", "Shop paid"] },
  { path: "/shop", says: ["Every order paid before you cut the fabric.", "Open a preorder"] },
  { path: "/watch", press: "Next", says: ["The shop gets the rest", "8 of 9 said it came"] },
  { path: "/watch?few", press: "Next", says: ["9 answers from 31 people asked"] },
  { path: "/watch?nobond", press: "Next", says: ["Every buyer gets $35 back"] },
  { path: "/cheat", press: "Try 1,000 times", says: [/Buyers protected [\d,]+ of [\d,]+,000 times \([\d.]+%\)/] },
  // Our server knows some of this one straight away. These are only there once the browser has read it from Stellar.
  { path: "/p/196", says: ["The shop’s been paid", "8 of 9 said it came", "got the held $700"] },
  // The browser picks the nine again and opens their answers. If either came out different, it wouldn't say this.
  { path: "/p/196/draw", says: ["8 of 9 said it came, so the shop is paid", "The nine were picked fairly", "got the same buyers", "The answers add up", "8 yes, 1 no"] },
  { path: "/no-such-page", says: ["There’s nothing here", "Check the link you were sent."], status: 404 },
];

/** A small Android phone. */
const PHONE = { width: 360, height: 780, deviceScaleFactor: 1, mobile: true };
const TRIES = 3;
/** The slowest page reads Stellar and drand, and the test network can take its time. */
const PATIENCE_MS = 40_000;

const site = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// --- Chrome, with a folder of its own that goes when we do

const folder = mkdtempSync(join(tmpdir(), "ask-nine-chrome-"));
const where = process.env.CHROME ?? (process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "google-chrome");
const chrome = spawn(where, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${folder}`, "--no-first-run", "--no-default-browser-check", "about:blank"], {
  stdio: ["ignore", "ignore", "pipe"],
});
const gone = new Promise<void>((done) => {
  chrome.once("exit", () => done());
  chrome.once("error", () => done());
});
let stopping = false;

/** Stops the Chrome we started, and no other, then takes its folder away. */
async function stop(code: number): Promise<never> {
  if (!stopping) {
    stopping = true;
    chrome.kill();
    const slow = setTimeout(() => chrome.kill("SIGKILL"), 5000);
    await gone;
    clearTimeout(slow);
    try {
      rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch {
      // Chrome's helpers can still be writing there. A folder left in /tmp says nothing about the pages.
    }
    process.exit(code);
  }
  return new Promise(() => {});
}
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => stop(1));

let heard = "";
/** Where Chrome listens. It says so once it's up. */
const address = new Promise<string>((found) => {
  chrome.stderr.setEncoding("utf8").on("data", (text: string) => {
    heard = (heard + text).slice(-4000);
    const at = /DevTools listening on (ws:\S+)/.exec(heard);
    if (at) found(at[1]);
  });
});
const failed = (why: string) => {
  if (stopping) return;
  console.error(`${why}\n${heard}`);
  stop(1);
};
chrome.once("error", (e) => failed(`Chrome didn’t start: ${e.message}. Set CHROME to where yours is.`));
chrome.once("exit", () => failed("Chrome stopped by itself."));
const starting = setTimeout(() => failed("Chrome didn’t start in 30 seconds."), 30_000);

// --- Talking to it

const socket = new WebSocket(await address);
await new Promise((open) => socket.addEventListener("open", open, { once: true }));
clearTimeout(starting);

type Told = { method: string; params: any; sessionId?: string };
const asked = new Map<number, (reply: { result?: any; error?: { message: string } }) => void>();
let listen: (told: Told) => void = () => {};
socket.addEventListener("message", ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) asked.get(m.id)?.(m);
  else listen(m);
});

let last = 0;
function ask(method: string, params: object = {}, sessionId?: string) {
  const id = ++last;
  return new Promise<any>((done, fail) => {
    const late = setTimeout(() => fail(new Error(`Chrome didn’t answer ${method}`)), 15_000);
    asked.set(id, ({ result, error }) => {
      clearTimeout(late);
      asked.delete(id);
      if (error) fail(new Error(error.message));
      else done(result);
    });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
}

// --- One page

/** What a page logged that's its own fault. Stellar or drand being slow isn't. */
function complaint({ method, params }: Told, url: string): string | null {
  if (method === "Runtime.exceptionThrown") {
    const { exception, text } = params.exceptionDetails;
    return exception?.description ?? text;
  }
  if (method === "Runtime.consoleAPICalled" && params.type === "error") {
    return params.args.map((a: any) => a.description ?? String(a.value)).join(" ");
  }
  if (method !== "Log.entryAdded" || params.entry.level !== "error") return null;
  const { source, text, url: from = "" } = params.entry;
  if (source !== "network") return text;
  // The page itself is checked by its status. A site with no database says 503, and its pages do without.
  const ours = from.startsWith(`${site}/`) && from !== url && !(from.startsWith(`${site}/api/`) && text.includes("503"));
  return ours ? `${text} ${from}` : null;
}

/** Runs in the page: what it says, how wide it is, and what sticks out furthest. */
const LOOK = `(() => {
  const wide = [...document.querySelectorAll("body *")].sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0];
  return {
    status: performance.getEntriesByType("navigation")[0]?.responseStatus,
    text: document.body.innerText.replace(/\\s+/g, " "),
    width: document.documentElement.scrollWidth,
    widest: wide?.outerHTML.slice(0, 120),
  };
})()`;
const press = (name: string) => `(() => {
  const is = (b) => [b.textContent.trim(), b.getAttribute("aria-label")].includes(${JSON.stringify(name)});
  [...document.querySelectorAll("button")].find(is)?.click();
})()`;

/** What a page said, or throws what's wrong with it. Each try is a visit by somebody new. */
async function visit(page: Page): Promise<string> {
  const url = site + page.path;
  const { browserContextId } = await ask("Target.createBrowserContext");
  try {
    const { targetId } = await ask("Target.createTarget", { url: "about:blank", browserContextId });
    const { sessionId } = await ask("Target.attachToTarget", { targetId, flatten: true });
    const errors: string[] = [];
    listen = (told) => {
      const bad = told.sessionId === sessionId && complaint(told, url);
      if (bad) errors.push(bad.split("\n")[0]);
    };
    const run = async (expression: string) => (await ask("Runtime.evaluate", { expression, returnByValue: true }, sessionId)).result.value;
    await Promise.all(["Page", "Runtime", "Log"].map((part) => ask(`${part}.enable`, {}, sessionId)));
    await ask("Emulation.setDeviceMetricsOverride", PHONE, sessionId);
    const { errorText } = await ask("Page.navigate", { url }, sessionId);
    if (errorText) throw new Error(`it didn’t open: ${errorText}`);

    const end = Date.now() + PATIENCE_MS;
    const find = (text: string, s: string | RegExp) => (typeof s === "string" ? text.includes(s) && s : text.match(s)?.[0]);
    let said = "";
    for (;;) {
      // There's nothing to read while the page is still arriving.
      const seen = await run(LOOK).catch(() => null);
      const text = seen?.text ?? "";
      const left = page.says.filter((s) => !find(text, s));
      if (!left.length) {
        said = page.says.map((s) => find(text, s)).join(" / ");
        break;
      }
      if (Date.now() > end) {
        const what = left.map((s) => (typeof s === "string" ? `“${s}”` : s)).join(" or ");
        throw new Error(`it never said ${what}${errors.length ? `. It logged: ${errors[0]}` : ""}`);
      }
      if (page.press) await run(press(page.press)).catch(() => null);
      await wait(250);
    }

    // Time for anything late to land.
    await wait(1000);
    const { status, width, widest } = await run(LOOK);
    if (status !== (page.status ?? 200)) throw new Error(`it answered ${status}, not ${page.status ?? 200}`);
    if (width > PHONE.width) throw new Error(`it’s ${width} wide on a phone that’s ${PHONE.width}: ${widest}`);
    if (errors.length) throw new Error(`it logged: ${errors[0]}`);
    return said;
  } finally {
    listen = () => {};
    await ask("Target.disposeBrowserContext", { browserContextId }).catch(() => {});
  }
}

// --- All of them

let broken = 0;
try {
  console.log(`${site}, ${PHONE.width} wide`);
  for (const page of PAGES) {
    for (let tries = 1; ; tries++) {
      const again = tries > 1 ? ` (${tries} tries)` : "";
      try {
        console.log(`  ok  ${page.path.padEnd(13)} ${await visit(page)}${again}`);
        break;
      } catch (e) {
        if (tries < TRIES) {
          await wait(2000);
          continue;
        }
        broken++;
        console.log(`  NO  ${page.path.padEnd(13)} ${(e as Error).message}${again}`);
        break;
      }
    }
  }
  console.log(broken ? `${broken} of ${PAGES.length} pages are broken.` : `All ${PAGES.length} pages work.`);
} catch (e) {
  broken++;
  console.error(e);
}
await stop(broken ? 1 : 0);
