# Running and checking Ask Nine

Ask Nine is a preorder app on Stellar. A random jury of nine buyers decides whether the seller is paid. The [README](README.md) explains it. This file lists the commands to run, what each should print, and what isn't finished.

## Run the demo

The live site is https://asknine.vercel.app. It runs on Stellar's testnet with practice money, and needs no wallet app: a passkey opens a Stellar account of the person's own (`contracts/account`), shown under My orders. Practising without signing in, or carrying on without a fingerprint, keeps the key in the browser instead. The fastest look is https://asknine.vercel.app/watch: five finished preorders played back from Stellar, 20 to 45 seconds each.

To run it locally (Node 22.15+, no environment variables needed):

```bash
cd app && npm install && npm run dev    # then open http://localhost:3000
```

## Check each claim

| Claim | Command | Expect |
|---|---|---|
| The contracts work as described | `stellar contract build && cargo test` (repo root; needs the `wasm32v1-none` target) | 60 tests pass: 53 in `preorder`, 6 in `account`, 1 in `practice` |
| The app logic matches the contract | `cd app && npm test && npx tsc --noEmit` | 225 tests pass (1 skipped without DATABASE_URL), no type errors |
| Private pages on the server refuse everyone but the right person, and signing out ends the session on every device | `cd app && node --test --experimental-strip-types lib/server/routes.test.ts` | Each private route refuses a missing, made-up, changed, expired or signed-out token, and the wrong person's. The shop's parcel list never carries a buyer's number or account, and it opens only once every address is in, or an hour after orders close, so a late one can't be tied to the last order |
| No money is lost or made, however a preorder goes | `cargo test money_in_equals_money_out` | 80 made-up preorders with random sizes (20 to 200 places), prices, bonds, answers and endings. After every step the contract holds exactly what it owes, and nothing at the end |
| The shop and its buyers are notified, and the app never tells the shop who was picked (their numbers and accounts are public on Stellar) | `cd app && node --test --experimental-strip-types lib/server/push.test.ts lib/server/follow.test.ts` | Each message goes once to whoever asked for it; messages are sealed as in RFC 8291's own example; the server only calls browsers' own notification services |
| The app signs only the call it's making | `cd app && node --test --experimental-strip-types lib/chain.test.ts` | A permission for another preorder, a bigger payment, another receiver or a hidden extra payment is refused before anything is signed |
| Each known attack is checked | `cd app && npm run attacks` (needs cargo and the `wasm32v1-none` target) | One line per attack with what happens (REFUSED, FLAGGED, …), ending `39 of 39 checked by a passing test`. The list is `attacks/attacks.json` |
| The live contract has the hash saved in this repo, every linked transaction went through, and the finished examples are real | `cd app && npm run check` (reads only, about a minute) | Compares the contract's code hash, looks up every testnet transaction linked in the docs, fetches drand's numbers, picks the buyers again, opens every sealed answer, and ends `Everything matches.` |
| That hash is what the code builds to | `stellar contract build --out-dir built && shasum -a 256 built/preorder.wasm` | `f1990586b61c45d832078d93e4536a375c0aab63a59bb42a2ada3719ed9e8956`, the `marketCode` in `app/lib/network.json`. Built with Rust 1.98.1 and Stellar CLI 27.0.0; other versions can give another hash |
| It works with 20 separate buyers | `cd app && npm run crowd` (or `none`; about 7 minutes. `quiet` has 40 buyers, most silent, and can take 35; `nobond` has 40, no bond, and takes 9) | A transaction for each buyer's own order, `8 yes, 1 no: Paid` (or `0 yes, 9 no: Refunded`), and what each account has at the end |
| It works in a token we didn't make | `cd app && npm run check testnet 215` (reads only), or play another with `npm run dollars` (about 7 minutes) | #215 was paid in Circle's test USDC by 20 accounts of ours: `8 yes, 1 no: Paid, in Circle's test USDC`. The live site shows it at https://asknine.vercel.app/p/215 |
| Buyers can pay, and shops can be paid, in Circle's test USDC | Open https://asknine.vercel.app/p/249 and order. To sell in it, choose it under **Paid in** at https://asknine.vercel.app/sell. If the account is short, the app buys some on Stellar's test exchange or shows an address to send it to (`app/lib/usdc.ts`). `app/lib/chain.ts` refuses to sign for any other token or amount, with tests in `chain.test.ts` | The order paid for in USDC. **Send test USDC**, under Your Stellar account, moves it to another wallet (`app/lib/send.ts`). A shop's bond is bought once, however many times it tries (`app/app/sell/opening.test.ts`) |
| A whole preorder runs on Stellar | `cd app && npm run play` (or `none`, or `split`) | Prints each step as it happens, with links to the first transactions, then `Paid` (or `Refunded`) and what everyone has at the end. It also re-computes the draw and prints "Worked out again here: the same" |
| The main pages work on a phone | `cd app && npm run pages https://asknine.vercel.app` (needs Chrome; about a minute, reads only) | One `ok` line per page, ending `All 9 pages work.` |
| The nine are picked from a public random number | On the live site: **Questions > Who picks the nine? > Check a draw** | Your browser fetches the drand round, re-picks the buyers, and matches them with what's on Stellar |
| The contract checks drand's signature itself | Read `contracts/preorder/src/drand.rs`; the test `refuses_the_random_number_from_another_round` | A BLS12-381 pairing check on chain. A wrong round's signature is refused |
| The seller's bond goes to refunded buyers | The tests under `// --- The seller's bond ---` in `contracts/preorder/src/test.rs`; [#195](https://asknine.vercel.app/p/195) | In #195, each buyer gets $50 back: $35 locked plus the $15 bond |
| Buyers are warned when orders came from accounts the seller's money reached | `cd app && npm run fakes` | Opens a preorder, has the seller fund three accounts (one through a middle account) that order beside six others it didn't pay, then prints "the check flags 3 of 9 orders" and "it caught exactly the fakes", with a link to the warning on the live site |
| The app never shows a shop which buyer has which place | With `npm run dev` running: `cd app && node --experimental-strip-types lib/server/try.ts http://localhost:3000` (about 5 minutes, 20 real testnet orders) | One `ok` line per check: sizes, sent parcels, updates, addresses, contact details and notification sign-ups, and each refusal when the wrong person asks |
| Nothing has an admin key | Read the header of `contracts/preorder/src/lib.rs` | No admin and no upgrade function. Nobody can move the money outside the rules |

Every transaction of the finished examples is linked in [docs/proof.md](docs/proof.md). Contract IDs are in `app/lib/network.json` (testnet, the live site) and `app/lib/network.futurenet.json` (the spare).

## Not finished

- **The live site's database is new.** Since 21 Dec, asknine.vercel.app keeps photos, descriptions and delivery addresses in Neon Postgres (`postgresStore` in `app/lib/server/store.ts`), and a check every morning and evening moves preorders on, and changes the account that pays its fees when it runs low. No real seller has used it yet, and no emails are sent (no email service). Locally, `npm run dev` keeps the data in `app/.data`.
- **No real email has been sent.** The code is written and tested with a stub.
- **Little testing on real phones.** On 21 Dec we signed up with a fingerprint on one and listed preorder #12 on the live site. On 25 Dec we ordered from preorder #198 on one and its notifications arrived. On 26 Dec the same account [answered](https://stellar.expert/explorer/testnet/tx/eb7f4975a3fd09708f6bff80a426282cb166cd131ac76da061d16f12041d7494) from a computer, with its passkey. Answering, and photo upload, from a phone aren't tested yet.
- **The bond doesn't stop a cheat that wins.** If a seller's fake buyers are paid out, the fakes cost almost nothing. The warning for orders from accounts the seller's money reached follows three steps through the site's own record of payments (on the live site); it follows orders through the market too, but can't follow money through an exchange, and on the test network fakes can use free practice money instead.
- **Test networks only.** Nothing is audited and there's no real money. [What real money needs](docs/market.md#what-real-money-needs) lists the gaps.

## Repo map

- `contracts/preorder`: the market (orders, draw, sealed answers, settle, refunds, bond)
- `contracts/account`: a passkey-only account
- `contracts/practice`, `contracts/bot`: practice money and practice buyers for the demo
- `app`: the Next.js app. `app/lib/market.ts` is the contract client, `app/lib/rules.ts` re-computes the draw, `app/lib/trail.ts` and `app/lib/server/payments.ts` follow the seller's money, and `app/scripts/play.ts`, `crowd.ts`, `fakes.ts` and `dollars.ts` are the command-line demos
