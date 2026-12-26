// Puts the server together from its settings. .env.example says what each one is.
import { join } from "node:path";
import { Keypair } from "@stellar/stellar-sdk";
import { Chain } from "../chain.ts";
import { Market } from "../market.ts";
import network from "../network.json";
import { Refused } from "./forms.ts";
import { resend } from "./mail.ts";
import { Bell } from "./push.ts";
import { Secrets } from "./secrets.ts";
import { Shelf } from "./shelf.ts";
import { fileStore, postgresStore, redisStore, type Store } from "./store.ts";

const env = process.env;

let kept: Shelf | null | undefined;
function open(): Shelf | null {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  const shelf = (store: Store, secret: string) => new Shelf(store, new Secrets(secret), network.market);
  // Live, the secret has to be its own setting: if it came from the database password, changing
  // that password would leave every saved address unreadable.
  const secret = env.SESSION_SECRET;
  const live = env.NODE_ENV === "production";
  if (live && !secret) return null;
  if (url && token) return shelf(redisStore(url, token), secret || token);
  const postgres = env.DATABASE_URL || env.POSTGRES_URL;
  if (postgres) return shelf(postgresStore(postgres), secret || postgres);
  if (live) return null;
  return shelf(fileStore(join(/* turbopackIgnore: true */ process.cwd(), ".data")), env.SESSION_SECRET || "only for development");
}
const find = () => (kept === undefined ? (kept = open()) : kept);

/** For notifications. Needs nothing set up beyond the server's own secret. */
export const bell = () => new Bell(shelf().secrets.bell(), home() ?? "https://asknine.vercel.app");

export const ready = () => ({ store: !!find(), email: !!find() && !!sender(), bell: find() ? bell().publicKey : null });

export function shelf() {
  const found = find();
  if (!found) throw new Refused(503, "This site can’t save that yet.");
  return found;
}

export const sender = () => (env.RESEND_API_KEY && env.EMAIL_FROM ? resend(env.RESEND_API_KEY, env.EMAIL_FROM) : null);

let looking: Market | null = null;
/** For looking things up. Its fee account is never opened. */
export const market = () => (looking ??= new Market(new Chain(network, Keypair.random().secret())));

let moving: { secret: string; market: Market } | null = null;
/** Looks up which account it is each time: the regular check may have swapped it, from another copy of this server. */
async function payer() {
  const secret = await shelf().feeAccount(Keypair.random().secret());
  if (moving?.secret !== secret) moving = { secret, market: new Market(new Chain(network, secret)) };
  return moving;
}
/** For moving preorders on. Pays the fees from an account of its own. */
export const mover = async () => (await payer()).market;

/** An account starts with 10,000 test XLM, and all the fees of a preorder come to about 5. */
const LOW_XLM = 1000n;
const XLM = 10_000_000n;

/**
 * Swaps the account that pays the fees for a new one with money in it, if it's running out. With an empty
 * one, every step would fail.
 */
export async function checkFees() {
  const { secret, market } = await payer();
  const left = await market.chain.lumens();
  if (left >= LOW_XLM * XLM) return;
  console.error(`The fee account is down to ${left / XLM} XLM. Swapping it for a new one.`);
  const fresh = Keypair.random().secret();
  // Asking what it has also gets it its money, before anything depends on it.
  if ((await new Chain(network, fresh).lumens()) < LOW_XLM * XLM) throw new Error("The new fee account got no money.");
  if (!(await shelf().swapFeeAccount(secret, fresh))) throw new Error("The fee account stayed busy, so it wasn’t swapped.");
}

const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function home() {
  if (env.SITE_URL) return env.SITE_URL.replace(/\/$/, "");
  return env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : null;
}
/** Where links in emails go. */
export const site = (request: Request) => home() ?? new URL(request.url).origin;

/** The addresses this site really has. What a request says about itself doesn't count, except on your own computer. */
export function origins(request: Request) {
  const here = new URL(request.url).origin;
  const hosts = [env.VERCEL_PROJECT_PRODUCTION_URL, env.VERCEL_BRANCH_URL, env.VERCEL_URL];
  return [
    ...(env.SITE_URL ? [new URL(env.SITE_URL).origin] : []),
    ...hosts.flatMap((host) => (host ? [`https://${host}`] : [])),
    ...(!env.VERCEL && LOCAL.test(here) ? [here] : []),
  ];
}
