# Ask Nine

**Preorder together. The seller is paid when buyers say it came.**

When you preorder from a small shop, you pay first and hope. With Ask Nine, the seller gets a small part up front to make it, and the rest stays locked on Stellar. Once the seller says it's delivered, nine buyers picked at random are asked one question: did yours come?

| Of the nine | What happens |
|---|---|
| 7 or more say yes | The seller is paid |
| 3 or fewer say yes | Every buyer gets their locked money back |
| 4 to 6 say yes | 12 more are asked, and 14 of 21 decides |

Someone who doesn't answer is replaced by another buyer picked at random. If everyone's been asked, or eight groups have, two in three of the answers decides. With fewer than seven answers, buyers are always refunded.

The seller can't choose who's asked, because the pick uses a public random number that doesn't exist until after they say "delivered".

## How to run

Open **https://asknine.vercel.app**. It's all practice money, and you don't need a wallet or an account.

To run it yourself, you need Node 22 or later. The contracts are already on Stellar's test network, and everything about money happens there, straight from your browser. Photos and delivery addresses use the app's own small server, which keeps them in a folder on your computer when you run it this way. There's nothing to set up.

```bash
cd app && npm install && npm run dev
```

Then open http://localhost:3000.

| Do this | See this |
|---|---|
| **Try buying** | Your own practice preorder. Order, choose how many really arrive, and watch it end. About 5 minutes |
| **Sell something** | Open a real preorder, then open its link in another browser and order from it |
| **Sell something > Practise first** | The seller's side, with practice buyers who order and answer |
| **My orders** | Everything you've ordered and everything you're selling, on any device with your fingerprint |
| **Questions > Who picks the nine? > Check a draw** | Your browser fetches the random number from drand, picks the buyers again and opens the answers, then compares them with what's on Stellar |
| **Questions > Can the shop cheat? > Try to cheat it** | Bribe some of the 200 buyers and how many of the rest answer, then see how often you get away with it |

Or play a whole preorder from the command line. It checks the draw and prints each transaction:

```bash
npm run play          # they all came: the seller is paid
npm run play none     # nothing came: buyers are refunded
npm run play split    # the first nine are split: 12 more are asked
```

Run the contract tests with Rust, the `wasm32v1-none` target and the Stellar CLI. Build first, because some tests use the built files:

```bash
stellar contract build && cargo test
```

## Status

| Part | State |
|---|---|
| Contracts | On the test network since 17 December 2026. 51 tests |
| App | Every screen works against the test network. 35 tests |
| All three endings | Played on the test network, below |
| Photos, descriptions and delivery addresses | Built, and tested against the test network. They need a database, and are hidden without one |
| Email when you're picked, paid or refunded | Built, but no real email has been sent yet |
| Real phones | Fingerprint sign-in is tested with Chrome's simulated reader, not on a phone yet |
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
| [app/lib/server](app/lib/server), [app/app/api](app/app/api) | Photos, encrypted addresses and email. It never touches money. [.env.example](app/.env.example) lists what it needs |

## How the pick works

1. The seller calls `delivered`. The contract picks a round of [drand](https://drand.love) at least 60 seconds away. drand is a public random number made by many organisations together, every 3 seconds.
2. Anyone calls `draw` with that round's signature. The contract checks it against drand's public key, so a wrong or made-up number is refused. It then works out the same random number drand shows on its site.
3. That number, with the preorder's own id, picks nine places. The rule is in `pick` in [lib.rs](contracts/preorder/src/lib.rs), and anyone can repeat it.
4. If more people need asking, the contract waits for a new number. Nobody can work out early who's next.

## How answers stay secret

A buyer sends a hash of their answer, and the answer itself sealed so it can be opened only after asking closes. After that, anyone can open it, so buyers only act once. The contract checks each opened answer against its hash. The seal is encryption to a future drand round: the round's signature is the missing half of the key, and it doesn't exist yet. Sealing is the app's job. The contract can't tell whether it was done properly, and an answer nobody can open counts as silence.

## Chance a cheat is paid

The seller delivers nothing, and some of the 200 buyers are fakes who say it came. How well the nine protect you depends on how many of the real buyers answer "no":

| Fake buyers | All answer | Half answer | 3 in 10 answer | Nobody answers |
|---|---|---|---|---|
| 20 | under 0.1% | under 0.1% | 0.3% | 16% |
| 40 | under 0.1% | 0.8% | 7.5% | 85% |
| 80 | 3% | 30% | 71% | always |
| 100 | 13% | 65% | 93% | always |

Small preorders are easier to cheat: 7 fakes of 20 win 7% of the time when half the rest answer. The rules are in [odds.ts](app/lib/odds.ts), and **Try to cheat it** runs them in front of you.

Silence hurts honest sellers too. If everything came but only 3 in 10 of the people asked reply, a seller with 20 buyers is paid 39% of the time, with 30 buyers 84%, and with 40 buyers 97%. So real preorders give people days to answer, and the app gives the seller a reminder to send to everyone.

## What it doesn't do

- **It doesn't cover the upfront part.** Once enough people order, that money is the seller's.
- **It doesn't judge quality.** Buyers are asked if it came, not if it's good.
- **It doesn't cover one lost parcel.** If yours is one of a few that never came, the seller is still paid.
- **It can't spot fake buyers.** A seller can order from themselves with other accounts, and it costs them almost nothing: the money comes back either way. Fakes can also fill the minimum. The table above is what that buys them.
- **Who was picked is public, by place number.** The app must never show the seller which number belongs to whom, or they could pressure the people being asked.
- **Somebody has to start each step.** Any browser with the preorder open does the next one when it's due. With the database set up, our server does it too, for preorders with a photo, description or address saved. If nobody does, the money stays locked until someone looks.
- **Buyers can lie.** Saying "no" gets a buyer their locked money back even if it came, if enough others do the same. One lie rarely changes the result, but if 4 in 10 of 25 buyers lie, an honest seller is paid about 41% of the time.
- **The seller can stop after it goes ahead.** Buyers get the locked part back, and the seller keeps the upfront part.
- **An account is one fingerprint key.** It moves to your other devices if your phone syncs its keys. Lose the key and the account is gone, because there's no second one to add.

There's no admin and no way to upgrade the contract. Nobody can change an offer, or move locked money, outside these rules.

## Built with

Stellar smart contracts (soroban-sdk 26), Stellar passkey signatures, the Stellar asset contract, stellar-sdk, drand quicknet, noble-curves and Next.js. Written with Claude Code.

MIT licence.
