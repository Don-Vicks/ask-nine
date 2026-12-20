# Running and checking Ask Nine

Ask Nine is a preorder app on Stellar. A random jury of nine buyers decides whether the seller is paid. The [README](README.md) explains it. This file lists the commands to run, what each should print, and what isn't finished.

## Run the demo

The live site is https://asknine.vercel.app. It uses the test network and practice money, and needs no wallet.

To run it locally (Node 22+, no environment variables needed):

```bash
cd app && npm install && npm run dev    # then open http://localhost:3000
```

## Check each claim

| Claim | Command | Expect |
|---|---|---|
| The contracts work as described | `stellar contract build && cargo test` (repo root; needs the `wasm32v1-none` target) | 56 tests pass: 49 in `preorder`, 6 in `account`, 1 in `practice` |
| The app logic matches the contract | `cd app && npm test && npx tsc --noEmit` | 35 tests pass, no type errors |
| A whole preorder runs on the test network | `cd app && npm run play` (or `none`, or `split`) | Prints a transaction link for each step and ends with `Paid` (or `Refunded`). It also re-computes the draw and prints "Worked out again here: the same" |
| The nine are picked from a public random number | On the live site: **Questions > Who picks the nine? > Check a draw** | Your browser fetches the drand round, re-picks the buyers, and matches them with what's on Stellar |
| The contract checks drand's signature itself | Read `contracts/preorder/src/drand.rs`; the test `refuses_the_random_number_from_another_round` | A BLS12-381 pairing check on chain. A wrong round's signature is refused |
| The seller's bond goes to refunded buyers | The tests under `// --- The seller's bond ---` in `contracts/preorder/src/test.rs`; README example 2 | In example 2, each buyer gets $50 back: $35 locked plus the $15 bond |
| Nothing has an admin key | Read the header of `contracts/preorder/src/lib.rs` | No admin and no upgrade function. Nobody can move the money outside the rules |

The transactions of three finished examples are linked in the README under "Every step of the three examples, on Stellar". Contract IDs are in `app/lib/network.json`.

## Not finished

- **The live site has no database.** On asknine.vercel.app, sellers can't add photos or collect delivery addresses, no emails are sent, and only browsers move a preorder to its next step. All of this works locally (`npm run dev` keeps the data in `app/.data`). The code is in `app/lib/server`.
- **No real email has been sent.** The code is written and tested with a stub.
- **Not tried on a real phone.** Passkey sign-in has only been tested with Chrome's simulated authenticator.
- **The bond doesn't stop a cheat that wins.** If a seller's fake buyers are paid out, the fakes cost almost nothing. A warning for orders paid with the seller's own money isn't built.
- **Test network only.** Nothing is audited and there's no real money.

## Repo map

- `contracts/preorder`: the market (orders, draw, sealed answers, settle, refunds, bond)
- `contracts/account`: a passkey-only account
- `contracts/practice`, `contracts/bot`: practice money and practice buyers for the demo
- `app`: the Next.js app. `app/lib/market.ts` is the contract client, `app/lib/rules.ts` re-computes the draw, and `app/scripts/play.ts` is the command-line demo
