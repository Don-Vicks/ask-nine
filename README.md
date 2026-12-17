# Ask Nine

**Preorder together. The seller is paid when buyers say it came.**

When you preorder from a small shop, you pay first and hope. With Ask Nine, the seller gets a small part up front to make it, and the rest stays locked on Stellar. Once the seller says it's delivered, nine buyers picked at random are asked one question: did yours come?

| Of the nine | What happens |
|---|---|
| 7 or more say yes | The seller is paid |
| 3 or fewer say yes | Every buyer gets their locked money back |
| 4 to 6 say yes | 12 more are asked, and 14 of 21 decides |

The seller can't choose who's asked, because the pick uses a public random number that doesn't exist until after they say "delivered".

## Status

| Part | State |
|---|---|
| Contract | Written, with 35 passing tests. Not deployed yet |
| App | Not built yet |

## Run it

You need Rust with the `wasm32v1-none` target, and the Stellar CLI to build the contract.

```bash
cargo test
```

```bash
stellar contract build
```

## How the pick works

1. The seller calls `delivered`. The contract picks a round of [drand](https://drand.love) at least 60 seconds away. drand is a public random number made by many organisations together, every 3 seconds.
2. Anyone calls `draw` with that round's signature. The contract checks it against drand's public key, so a wrong or made-up number is refused. It then works out the same random number drand shows on its site.
3. That number, with the preorder's own id, picks nine places. The rule is in `pick` in [lib.rs](contracts/preorder/src/lib.rs), and anyone can repeat it.
4. If more people need asking, the contract waits for a new number. Nobody can work out early who's next.

## How answers stay secret

A buyer sends a hash of their answer, and the answer itself sealed so it can be opened only after asking closes. After that, anyone can open it, so buyers only act once. The contract checks each opened answer against its hash. Sealing is the app's job. The contract can't tell whether it was done properly, and an answer nobody can open counts as silence.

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
- **Buyers can lie.** The second group of 12 makes that matter less.

There's no admin and no way to upgrade the contract. Nobody can change an offer, or move locked money, outside these rules.

## Built with

Stellar smart contracts (soroban-sdk 26) and drand quicknet. Written with Claude Code.

MIT licence.
