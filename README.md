# Ask Nine

**A random jury of nine buyers decides whether a preorder's seller is paid.**

When you preorder from a small shop, you pay first and hope. With Ask Nine, the seller gets a small part up front to make it, and the rest stays locked in a Stellar contract. Once the seller says it's delivered, the contract draws nine buyers with a public random number it checks itself, and asks them one question: did yours come? Their answers stay sealed until asking closes, so nobody can follow the crowd or be pressured by what others said.

| Of the nine | What happens |
|---|---|
| 7 or more say yes | The seller is paid |
| 3 or fewer say yes | Every buyer gets their locked money back |
| 4 to 6 say yes | 12 more are asked, and 14 of 21 decides |

Someone who doesn't answer is replaced by another buyer picked at random. If everyone's been asked, or eight groups have, two in three of the answers decides. With fewer than seven answers, buyers are always refunded.

The seller can't choose who's asked, because the pick uses a public random number that doesn't exist until after they say "delivered".

## Who it's for first

Small shops in Lagos that sell on Instagram and WhatsApp and take preorders: custom furniture, tailored clothes, hair, imported phones. Both ways of paying fail them today:

- **Pay first, and buyers get burned.** Fact-checkers at Dubawa found vendors who take full payment, then block the buyer. Nigeria had the most posts on X about such marketplace scams, and Instagram was the main channel ([Dubawa, August 2025](https://dubawa.org/fake-sellers-real-losses-how-marketplace-sellers-scam-nigerians-through-declutter-groups/)).
- **Pay on delivery, and sellers get burned.** At a Lagos Business School forum, Konga's COO said pay-on-delivery doesn't work in Nigeria, because buyers may not have the money on the day ([Nairametrics, June 2025](https://nairametrics.com/2025/06/10/pay-on-delivery-hurting-nigerias-e-commerce-growth-stakeholders-warn/)).

Ask Nine is the middle: every order is paid for before the seller makes anything, and the buyers as a group decide whether the seller gets the rest. We haven't run it with a real shop yet.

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
| Contracts | On the test network since 17 December 2026. 56 tests |
| App | Every screen works against the test network. 35 tests |
| All three endings | Played on the test network, below |
| Photos, descriptions and delivery addresses | Built, and tested against the test network. They need a database, and are hidden without one |
| Email when you're picked, paid or refunded | Built, but no real email has been sent yet |
| Real phones | Fingerprint sign-in is tested with Chrome's simulated reader, not on a phone yet |
| Real money | No. Not audited |

| On the test network | |
|---|---|
| Preorder contract | [`CAJAZMXZG2OWME7OX3D3EDAIWD7CKJ2UCT55VAK36C2WDADMUWTTU3VN`](https://stellar.expert/explorer/testnet/contract/CAJAZMXZG2OWME7OX3D3EDAIWD7CKJ2UCT55VAK36C2WDADMUWTTU3VN) |
| Practice contract | [`CDKHM6EJLKTTQV2LAZ2TBFOEYENH32EABTPJ5PTGBCLPAMYKS5TAN7G6`](https://stellar.expert/explorer/testnet/contract/CDKHM6EJLKTTQV2LAZ2TBFOEYENH32EABTPJ5PTGBCLPAMYKS5TAN7G6) |

### Every step of the three examples, on Stellar

Each link is one transaction. The buyers here are practice buyers run by one contract, so each group's answers land in a single transaction. `npm run play` makes a new set like this, and **Questions > Who picks the nine? > Check a draw** checks any of them in the browser.

| Step | 1: all came | 2: nothing came | 3: split |
|---|---|---|---|
| Opened | [tx](https://stellar.expert/explorer/testnet/tx/a75e5ddd8040378a245fdd0672eb8dba5b6a90c3f435c82f126266b73cdc4603) | [tx](https://stellar.expert/explorer/testnet/tx/884a528899c12a7926f19acab50b677c2da43394cb7250b6d469b58d96360c86) | [tx](https://stellar.expert/explorer/testnet/tx/04dd28e065e5a9ef0937221c422ff4bff19205d1ed50fb62bc830ca06da45e4e) |
| 20th order: minimum reached | [tx](https://stellar.expert/explorer/testnet/tx/4a0480243b174d554984f73fdac167891dbd86046e2f16196e80bc514674b733) | [tx](https://stellar.expert/explorer/testnet/tx/3ec8f9644e26ca9c6bedc2cac5ae991bed1fa4453d8339be020236952476ad54) | [tx](https://stellar.expert/explorer/testnet/tx/063744d6db3c46925e6243e92735c31d02121e09f9853363bdfc18d7cc256603) |
| Seller says delivered; the draw is fixed to a future drand round | [tx](https://stellar.expert/explorer/testnet/tx/ee2fc636b9c1a2435f28f01572d7e4040edcc283cad700fbd1f9fac880dbca08) | [tx](https://stellar.expert/explorer/testnet/tx/0571e8a345558820e338431f6bbdbf396ab0fe0905952303ad4481d4a059a34b) | [tx](https://stellar.expert/explorer/testnet/tx/da3aa9da9fa1eee840d0d4d3756b1c8171ee1511dd1eeb391df4edd686d13a47) |
| Nine drawn, drand signature checked by the contract | [tx](https://stellar.expert/explorer/testnet/tx/081c857b93be4ef50c381c25cd4671ddc44624923fd2c3c5e773f381f762962f) | [tx](https://stellar.expert/explorer/testnet/tx/ed218ad3b8d880a46cbeab2fc8b7bbad20da5a199003567477b3b9e17f79fcde) | [tx](https://stellar.expert/explorer/testnet/tx/523c2255d0a83d666b85012ae787e01d0a4d77f646812061fb8f1b2fe83ee654) |
| Answers sent, sealed | [tx](https://stellar.expert/explorer/testnet/tx/ec88be90e3dce82a18e06a3f0125d68c4c3bae9fecf698421c29bc00392b382d) | [tx](https://stellar.expert/explorer/testnet/tx/8a3ca5155277f92d0becb6d993f9a1d5c2da836b52791f4abde6f520f42c884b) | [tx](https://stellar.expert/explorer/testnet/tx/9003a7a09c517319198422ba7a205fc918be1319dde856ab019be464918e8a27) |
| Answers opened and matched to their hashes | [tx](https://stellar.expert/explorer/testnet/tx/af8b402ae592b5a934230808fe9b6024edb961851933f2adbc1b19bde093daf3) | [tx](https://stellar.expert/explorer/testnet/tx/76c327c64c9baf74838aeb769b0ae6831913920459de0c1808ff0f493b17f0e5) | [tx](https://stellar.expert/explorer/testnet/tx/a10c3f902ef6b6fc09843310dd3f0863897c73c536273835811778b2a874181d) |
| Four to six said yes: 12 more to be drawn | — | — | [tx](https://stellar.expert/explorer/testnet/tx/9b17c34302ed5b6d925b16bda80b60c0827a6fbe1b47b20c6f59a01ae21878ef) |
| 12 more drawn, signature checked | — | — | [tx](https://stellar.expert/explorer/testnet/tx/4e69e939a5d2939ecd626f5e227ca98d0636e37b4aa7290eb55f8918ecd6975e) |
| 12 more answers sent, sealed | — | — | [tx](https://stellar.expert/explorer/testnet/tx/9ee50c2824e83af4d7d6cfa529cff708491502c9fd9bfae6fc49d01fd0d550b5) |
| 12 more opened | — | — | [tx](https://stellar.expert/explorer/testnet/tx/c1739297318786794be18eeb9a921cf05da7d8ca3fb8e17a811f6cac32168d28) |
| Ended | [paid](https://stellar.expert/explorer/testnet/tx/74394e40761d5d01fbacb09a129e1e7af6ae2b533ad3e2149e696d796ef4bebb) | [refunded](https://stellar.expert/explorer/testnet/tx/feeca3433f5caed71b5807676898e08225d001205e0ae3ba09e9e52b04f7d269) | [paid](https://stellar.expert/explorer/testnet/tx/f8f8412458c2a33ff1d088ea1bcaafaa93f4fb1f8789fd27b126b9d56df3c3da) |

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

## The seller's bond

A seller can lock a bond for every place when they open a preorder. The app offers one the same size as the upfront part, and ticks it by default, so a buyer who's refunded loses nothing.

| What happens | The bond |
|---|---|
| The seller is paid | All of it goes back to the seller |
| Buyers are refunded after it went ahead: most said no, too few answered, it wasn't delivered in time, or the seller gave up | Each buyer gets their place's share on top of the locked part |
| It never went ahead (too few orders), or no random number came for two weeks | All of it goes back to the seller |
| Places nobody ordered | Back to the seller |

It costs honest sellers something too: if everything came but too few buyers answer, the bond still goes to buyers. Every preorder shows buyers whether it has a bond and what it covers. The rules are `give_back` and `bond_back` in [lib.rs](contracts/preorder/src/lib.rs), with 5 tests of their own.

## Fake buyers

This is the weak point, so here it is plainly. A seller can order from themselves with other accounts. It costs almost nothing, because if the cheat works the locked money comes back to them, and the fakes can also fill the minimum.

What limits it:
- **Fakes have to be a big share.** The nine are drawn from every buyer, so a few fakes rarely land on the jury. To be paid for nothing, a seller with 200 real buyers needs about 40 fakes *and* most real buyers staying silent (table above).
- **One "no" round isn't the end.** Four to six yes votes brings in 12 more jurors, and seven answers is the least that can ever pay a seller.
- **Losing costs the seller.** With a bond, a seller who tries fakes and is refunded anyway pays every real buyer their share of it.
- **Silence is the real risk, so the app fights it.** Real preorders give buyers 1 to 7 days, the app puts the question in front of each picked buyer, and the seller gets a reminder to send to all buyers.

What doesn't stop it, and what we'd add next:
- Nothing on chain can tell a fake buyer from a real one without identity checks, which we've left out on purpose.
- A bond doesn't stop a cheat that wins. Fakes still cost almost nothing when it works.
- Next: a warning on the preorder when many orders are paid from money that came from the seller's own account, which anyone can see on Stellar.

## What it doesn't do

- **Without a bond, it doesn't cover the upfront part.** Once enough people order, that money is the seller's.
- **It doesn't judge quality.** Buyers are asked if it came, not if it's good.
- **It doesn't cover one lost parcel.** If yours is one of a few that never came, the seller is still paid.
- **It can't spot fake buyers.** See below.
- **Who was picked is public, by place number.** The app must never show the seller which number belongs to whom, or they could pressure the people being asked.
- **Somebody has to start each step.** Any browser with the preorder open does the next one when it's due. With the database set up, our server does it too, for preorders with a photo, description or address saved. If nobody does, the money stays locked until someone looks.
- **Buyers can lie.** Saying "no" gets a buyer their locked money back even if it came, if enough others do the same. One lie rarely changes the result, but if 4 in 10 of 25 buyers lie, an honest seller is paid about 41% of the time.
- **The seller can stop after it goes ahead.** Buyers get the locked part back plus any bond, and the seller keeps the upfront part.
- **An account is one fingerprint key.** It moves to your other devices if your phone syncs its keys. Lose the key and the account is gone, because there's no second one to add.

There's no admin and no way to upgrade the contract. Nobody can change an offer, or move locked money, outside these rules.

## Built with

Stellar smart contracts (soroban-sdk 26), Stellar passkey signatures, the Stellar asset contract, stellar-sdk, drand quicknet, noble-curves and Next.js. Written with Claude Code.

MIT licence.
