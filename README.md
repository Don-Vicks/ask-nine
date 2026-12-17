# Ask Nine

**Preorder together. The seller is paid when buyers say it came.**

When you preorder from a small shop, you pay first and hope. With Ask Nine, the seller gets a small part up front to make it, and the rest stays locked on Stellar. Once the seller says it's delivered, nine buyers picked at random are asked one question: did yours come?

| Of the nine | What happens |
|---|---|
| 7 or more say yes | The seller is paid |
| 3 or fewer say yes | Every buyer gets their locked money back |
| 4 to 6 say yes | 12 more are asked, and 14 of 21 decides |

The seller can't choose who's asked, because the pick uses a public random number that doesn't exist until after they say "delivered".

## Try it

Open **https://ask-nine-blue.vercel.app**. It's all practice money, and you don't need a wallet or an account.

To run it yourself, you need Node 22 or later. The contracts are already on Stellar's test network, and the app talks to them directly. There's no server and nothing to set up.

```bash
cd app && npm install && npm run dev
```

Then open http://localhost:3000.

| Do this | See this |
|---|---|
| **Try buying** | Your own practice preorder. Order, choose how many really arrive, and watch it end. About 5 minutes |
| **Try selling** | The seller's side. Practice buyers order and answer |
| **Questions > Who picks the nine? > Check a draw** | Your browser fetches the random number from drand, picks the buyers again and opens the answers, then compares them with what's on Stellar |
| **Questions > Can the shop cheat? > Try to cheat it** | Bribe some of the 200 buyers and see how often you get away with it |

Or play a whole preorder from the command line. It checks the draw and prints each transaction:

```bash
npm run play          # they all came: the seller is paid
npm run play none     # nothing came: buyers are refunded
npm run play split    # the first nine are split: 12 more are asked
```

Run the contract tests with Rust, the `wasm32v1-none` target and the Stellar CLI. Build first, because the practice test uses the built files:

```bash
stellar contract build && cargo test
```

## Status

| Part | State |
|---|---|
| Contracts | On the test network since 17 December 2026. 44 tests |
| App | Every screen works against the test network. 7 tests |
| All three endings | Played on the test network, below |
| Delivery addresses and email | Not built. The app never asks for them, and a real shop would need both |
| Real money | No. Not audited |

| On the test network | |
|---|---|
| Preorder contract | [`CDLEIP7BNQW5QJVLHFRHUPF74B2X355RMQWJ6N5JBM6FEB4DUNLE346I`](https://stellar.expert/explorer/testnet/contract/CDLEIP7BNQW5QJVLHFRHUPF74B2X355RMQWJ6N5JBM6FEB4DUNLE346I) |
| Practice contract | [`CCX33ZYN5ZIORZ35DFCQYLI6VSTRP6XAZSZNJQ24V6GA7S4JGPPXYAER`](https://stellar.expert/explorer/testnet/contract/CCX33ZYN5ZIORZ35DFCQYLI6VSTRP6XAZSZNJQ24V6GA7S4JGPPXYAER) |
| Number 3: all came, seller paid | [opened](https://stellar.expert/explorer/testnet/tx/be10bf3ec92005ff8aacd87cf15392f431d0217ebe7c099f8d7a96b2f62a8a14), [delivered](https://stellar.expert/explorer/testnet/tx/a6d55908a779ca1f4391938f24c164c12e1b7b49fcd2449aa590efe9e5c35d7d) |
| Number 2: nothing came, buyers refunded | [opened](https://stellar.expert/explorer/testnet/tx/6c44b15312d7f55463e2e7111bae2851408279d337671ea6af9cc660c77d18a6), [delivered](https://stellar.expert/explorer/testnet/tx/d74b606c021f7d2e487ea14c141e5038b6410e22ccf3cbf19a9326f3303766c5) |
| Number 1: split, 12 more asked, seller paid | [opened](https://stellar.expert/explorer/testnet/tx/8ae7350a057379c9cb36c75f4a2efd9a1a4360201b70058d40b7d21b83774974), [delivered](https://stellar.expert/explorer/testnet/tx/82eaacf7857be9eb8e55a84cee88a98d9508c839c072cabf7b4c0fda7894f80b) |

## What's where

| | |
|---|---|
| [contracts/preorder](contracts/preorder/src/lib.rs) | The rules: orders, locked money, the draw, answers, payment and refunds |
| [contracts/account](contracts/account/src/lib.rs) | An account whose only key is your fingerprint or face (a passkey) |
| [contracts/practice](contracts/practice/src/lib.rs), [bot](contracts/bot/src/lib.rs) | Practice money and practice buyers. Test network only |
| [app/lib/rules.ts](app/lib/rules.ts), [drand.ts](app/lib/drand.ts) | The draw and the sealing, written again in the browser |
| [app/lib/check.ts](app/lib/check.ts) | Works a finished preorder out again from scratch |
| [app/lib/live.ts](app/lib/live.ts) | Does the next step when it's due, from any browser that's looking |

## How the pick works

1. The seller calls `delivered`. The contract picks a round of [drand](https://drand.love) at least 60 seconds away. drand is a public random number made by many organisations together, every 3 seconds.
2. Anyone calls `draw` with that round's signature. The contract checks it against drand's public key, so a wrong or made-up number is refused. It then works out the same random number drand shows on its site.
3. That number, with the preorder's own id, picks nine places. The rule is in `pick` in [lib.rs](contracts/preorder/src/lib.rs), and anyone can repeat it.
4. If more people need asking, the contract waits for a new number. Nobody can work out early who's next.

## How answers stay secret

A buyer sends a hash of their answer, and the answer itself sealed so it can be opened only after asking closes. After that, anyone can open it, so buyers only act once. The contract checks each opened answer against its hash. The seal is encryption to a future drand round: the round's signature is the missing half of the key, and it doesn't exist yet. Sealing is the app's job. The contract can't tell whether it was done properly, and an answer nobody can open counts as silence.

## Chance the seller is paid

Out of 200 buyers, if this many would say yes:

| Would say yes | Chance |
|---|---|
| 80 | 2.8% |
| 100 | 13.3% |
| 160 | 97.1% |
| 180 | over 99.9% |

## What it doesn't do

- **It doesn't cover the upfront part.** Once enough people order, that money is the seller's.
- **It doesn't judge quality.** Buyers are asked if it came, not if it's good.
- **It can't spot fake buyers.** A seller can order from themselves. That locks up their own money, but isn't blocked.
- **Who was picked is public, by place number.** The app must never show the seller which number belongs to whom, or they could pressure the people being asked.
- **Somebody has to be looking.** Each step happens when any browser has the preorder open. If nobody looks, it waits, and the money stays locked.
- **Buyers can lie.** The second group of 12 makes that matter less.

There's no admin and no way to upgrade the contract. Nobody can change an offer, or move locked money, outside these rules.

## Built with

Stellar smart contracts (soroban-sdk 26), Stellar passkey signatures, the Stellar asset contract, stellar-sdk, drand quicknet, noble-curves and Next.js. Written with Claude Code.

MIT licence.
