<div align="center">

<img src="app/app/icon.svg" alt="Ask Nine" width="84" height="84" />

# Ask Nine

### Pay part now. The rest waits until it comes.

Preorder clothes from a small shop you don't know yet. It gets the rest of the money only when nine buyers, picked at random, say theirs came.<br/>
The money waits in a [Stellar](https://stellar.org) contract that nobody, not the shop and not us, can touch.

[![Check](https://github.com/Don-Vicks/ask-nine/actions/workflows/check.yml/badge.svg)](https://github.com/Don-Vicks/ask-nine/actions/workflows/check.yml)
[![Contracts on testnet](https://img.shields.io/badge/contracts-testnet-111110)](https://stellar.expert/explorer/testnet/contract/CA4HENZ23OL72QZ2B2WZJUNVG3HJCSSZPK6ZESA7UTKG7ODTS4BBNNWR)
[![Live app on futurenet](https://img.shields.io/badge/live%20app-futurenet-111110)](https://asknine.vercel.app)
[![Stellar Soroban](https://img.shields.io/badge/Stellar-Soroban-111110?logo=stellar&logoColor=white)](https://stellar.org/soroban)
[![drand](https://img.shields.io/badge/randomness-drand-B93C12)](https://drand.love)
![Contract tests](https://img.shields.io/badge/contract%20tests-58%20passing-111110)
![App tests](https://img.shields.io/badge/app%20tests-49%20passing-111110)
[![Attacks checked](https://img.shields.io/badge/attacks%20checked-41-B93C12)](attacks)

**[Live app (test network)](https://asknine.vercel.app)** · [Try it in 60 seconds](#try-it-in-60-seconds) · [How to run](#how-to-run) · [41 attacks, and what happens to each](attacks) · [Every transaction](#every-step-of-the-three-examples-on-stellar) · [AGENTS.md](AGENTS.md)

<img src="docs/images/home.png" alt="The Ask Nine home page" width="880" />

</div>

---

## Try it in 60 seconds

No wallet, no account, no install. These are finished or open preorders on the live site.

| Open this | See this |
|---|---|
| **[A shop that sent nothing](https://asknine.vercel.app/p/32)** | Nine buyers said no. Every buyer got $50 back: the $35 that was held and the shop's $15 bond |
| **[The check on who was picked](https://asknine.vercel.app/p/34/draw)** | Your browser fetches the public random number, picks the nine again, opens their sealed answers and gets the same result as the contract |
| **[A shop ordering from itself](https://asknine.vercel.app/p/31)** | A warning before you pay: 3 of 9 orders were paid for with the shop's own money |

Got five minutes? Tap **Try it with practice money** on the [home page](https://asknine.vercel.app) and take a preorder from your order to the result. To check the code instead, [AGENTS.md](AGENTS.md) has a command for each claim.

## The idea

When you preorder from a small shop, you pay first and hope. When a shop takes preorders, it hopes buyers still pay when it's made. Ask Nine sits in the middle:

1. **The shop gets part of the price up front, to make it,** never more than half. The app offers a bond the same size, ticked by default, so a buyer who's refunded loses nothing.
2. **The rest is held in a Stellar contract.** Not the shop, not us: no one can move it outside the rules.
3. **When the shop says it's delivered, nine buyers are picked at random** with a public random number that doesn't exist until then, and asked one question: did yours come? Answers stay sealed until asking closes, so nobody can follow the crowd.
4. **Seven yes and the shop is paid. Three or fewer and buyers get the held money back.** Four to six asks 12 more.

| Of the nine | What happens |
|---|---|
| 7 or more say yes | The seller is paid |
| 3 or fewer say yes | Every buyer gets their held money back |
| 4 to 6 say yes | 12 more are asked, and 14 of 21 decides |

Someone who doesn't answer is replaced by another buyer picked at random. If everyone's been asked, or eight groups have, two in three of the answers decides. With fewer than seven answers, buyers are always refunded.

## Status

| Part | State |
|---|---|
| Contracts | On testnet since 20 December 2026, and the same code on futurenet since 22 December ([why](#where-it-runs)). 58 tests |
| App | Every screen works against a Stellar test network. 49 tests (one more runs against a real database when given one) |
| Attacks | 41 ways to cheat, each with a test: 30 refused outright, 6 only flagged to buyers, 2 refunded, 1 costs the bond, 1 settles anyway, 1 down to odds. `cd app && npm run attacks` runs them, and CI on every push. See [attacks](attacks) |
| All three endings | Played on testnet, below. `npm run check` works them out again from what's on Stellar |
| Photos, descriptions and delivery addresses | On the live site since 21 Dec, in a Neon Postgres database. No real seller has saved one there yet |
| Email when you're picked, paid or refunded | Built, but there's no email service set up, so no real email has been sent |
| Real phones | 21 Dec: signed up with a fingerprint on a real phone and listed a preorder from it on the live site (on testnet then). Buying, and adding a photo, from a phone aren't tested yet |
| The live site | On futurenet since 22 Dec. A daily server check moves preorders on too |
| Warning when a seller pays for their own orders | Live, from the site's own record of payments. `npm run fakes` plays it on the live site's network. [What it can't see](docs/fake-buyers.md) |
| Real money | No. Not audited |

### Where it runs

| Testnet, where the examples below were played | |
|---|---|
| Preorder contract | [`CA4HENZ23OL72QZ2B2WZJUNVG3HJCSSZPK6ZESA7UTKG7ODTS4BBNNWR`](https://stellar.expert/explorer/testnet/contract/CA4HENZ23OL72QZ2B2WZJUNVG3HJCSSZPK6ZESA7UTKG7ODTS4BBNNWR) |
| Practice contract | [`CCFPPNHBBCD452TYTEGJFIEPDZKPXCCTPNPZSXXEZPOTFLKUPNR6M6T4`](https://stellar.expert/explorer/testnet/contract/CCFPPNHBBCD452TYTEGJFIEPDZKPXCCTPNPZSXXEZPOTFLKUPNR6M6T4) |

| Futurenet, where the live app runs | |
|---|---|
| Preorder contract | [`CC6GYMA3UBUTY5ZN4JJSQU2G5FXMBDFAHKJPEGDNXPOLH642KJG3RS7H`](https://lab.stellar.org/r/futurenet/contract/CC6GYMA3UBUTY5ZN4JJSQU2G5FXMBDFAHKJPEGDNXPOLH642KJG3RS7H) |
| Practice contract | [`CCWKLBUWTLEB3Z2FAZLWOIQLZCBLLIS3P62NFFEWYKILBWXZW2N75S44`](https://lab.stellar.org/r/futurenet/contract/CCWKLBUWTLEB3Z2FAZLWOIQLZCBLLIS3P62NFFEWYKILBWXZW2N75S44) |

**Why two.** On 22 December testnet's storage price jumped, and a new preorder would have cost about 610 XLM, more than a transaction's fee field can hold. So the live app moved to futurenet, Stellar's other public test network. The same built files are on both, and everything on testnet can still be read and checked. Stellar can wipe futurenet without notice; if it does, `npm run deploy` puts it all back. More in [docs/networks.md](docs/networks.md).

### Every step of the three examples, on Stellar

Each link is one transaction, for a rain jacket from a made-up shop. The buyers here are practice buyers run by one contract, so each group's answers land in a single transaction. All of it is on testnet. `cd app && npm run check` reads these three from testnet and works them out again: the drand numbers, the picks and the sealed answers.

| Step | 1: all came | 2: nothing came | 3: split |
|---|---|---|---|
| Opened, seller locks a $15 bond a place | [tx](https://stellar.expert/explorer/testnet/tx/84e49dc073d8045c046d1a36245d534228f1282db89775dc32c32a86605f3119) | [tx](https://stellar.expert/explorer/testnet/tx/1a488af0a99bcce272de08bdbb574686c49646ead4f7ff78b3ab6453618874b0) | [tx](https://stellar.expert/explorer/testnet/tx/52505db2d164d96859f351a5adcf0511c2168003d84040c2c37e803c574f996a) |
| 20th order: minimum reached | [tx](https://stellar.expert/explorer/testnet/tx/28f12711c9ce0807e7230ad6a86fdde70109b62135f2878a1aefef05f1ded644) | [tx](https://stellar.expert/explorer/testnet/tx/c13fbcd8a0a165b0ea187eb66a38f30879a3705f48c9f12ceb361a15a845431d) | [tx](https://stellar.expert/explorer/testnet/tx/ce3e9c7ef9dfe62f5367ce84add5b4f4cda4f7f36578ce21a6c82d4d22ae71f5) |
| Seller says delivered; the draw is fixed to a future drand round | [tx](https://stellar.expert/explorer/testnet/tx/82dc91fba7acf4188f8f173703143eba52f93dcdabf7a39e219d44a4cff290d7) | [tx](https://stellar.expert/explorer/testnet/tx/e7e25b48d3560267ec5d419c6543d03a7216616a48b0fb49d1b3161ed037a572) | [tx](https://stellar.expert/explorer/testnet/tx/67a8b93cfcaeeba0cd92283cab454988c8ef430409d0737f5fcf911401b8d846) |
| Nine drawn, drand signature checked by the contract | [tx](https://stellar.expert/explorer/testnet/tx/effdaa9477e7a43f858f7a05286cf82dc05b2690bb55ed8a53c2beafb6b54393) | [tx](https://stellar.expert/explorer/testnet/tx/07595a1bda1f5f7492f8e63e9bf17642b732af715a0a9771c8ccd41490f7ba98) | [tx](https://stellar.expert/explorer/testnet/tx/534f13e689cd096064e5f20f53ed001e40fa5b840e22401e19fca9c352be112a) |
| Answers sent, sealed | [tx](https://stellar.expert/explorer/testnet/tx/b4664b4aed263a0aac89f1df5bece28b2f919fc0d09c34393ac601f632e6c5da) | [tx](https://stellar.expert/explorer/testnet/tx/d9c85021b40f63af1766f46ee4a0c34c0d2e0434b7bdbb78d3ff4dae0bb21253) | [tx](https://stellar.expert/explorer/testnet/tx/8659d150764adb7cb97b471c6d322d8969584def09de0f4cb8ce03c2632da5c1) |
| Answers opened and matched to their hashes | [tx](https://stellar.expert/explorer/testnet/tx/2975367e76cf4ee0f287a46a5904da9b2a8ba44270ba48d54f692aadea88547a) | [tx](https://stellar.expert/explorer/testnet/tx/8f01db0e1eb853ca24b22f122e3763fb5ca4118d9b8385d80647b12a30e9bee4) | [tx](https://stellar.expert/explorer/testnet/tx/47f1f7015d435c9aabec698c327e293fa982eef0b799a5393526e805f631db80) |
| Four to six said yes: 12 more to be drawn | — | — | [tx](https://stellar.expert/explorer/testnet/tx/c38f9f7a63dcb1446b5a13ee6512a3156f0508438082bf259dc3dfee77ae78b1) |
| 12 more drawn, signature checked | — | — | [tx](https://stellar.expert/explorer/testnet/tx/03f3dba298a6bb273f3527fc6ab1f0d44f41c613b850c7d0302bcd30e98fb379) |
| 12 more answers sent, sealed | — | — | [tx](https://stellar.expert/explorer/testnet/tx/22a2d06125f19006d4133add825462109908a7e7037ea7aefd8565d4bcca56bc) |
| 12 more opened | — | — | [tx](https://stellar.expert/explorer/testnet/tx/8b99b9bd3895b36ce7c8274b970af3fa0d98c09dbc712556c0a15bc9e2fdefc9) |
| Ended | [paid, bond back](https://stellar.expert/explorer/testnet/tx/5874d8ad52eca8efb32096d2b0998fafd1bfd09b3b4662b62d56fe4753601642) | [refunded, $50 each: $35 held + $15 bond](https://stellar.expert/explorer/testnet/tx/3e542e00189938e4e2279f4c8accd3850d88cafab82f1ae7c3d08e90377dcdae) | [paid, bond back](https://stellar.expert/explorer/testnet/tx/82c1ac69ce2cd0be4ddc2ce066665100dd0def963c7151a13cce43102044a80e) |

## See it

<table>
  <tr>
    <td width="50%"><img src="docs/images/preorder.png" alt="A preorder page with the price split, progress and the shop's terms" /><br/><sub><b>A preorder.</b> What goes to the shop now, what's held, and a warning when the shop's own money paid for orders.</sub></td>
    <td width="50%"><img src="docs/images/paid.png" alt="A preorder that ended with the shop paid" /><br/><sub><b>Paid.</b> The nine who were asked, the count, and where the money went.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/refunded.png" alt="A preorder that ended with buyers refunded" /><br/><sub><b>Refunded.</b> Nothing came, so every buyer gets the held money and a share of the shop's bond.</sub></td>
    <td width="50%"><img src="docs/images/draw.png" alt="The draw check, run in the browser" /><br/><sub><b>Check it yourself.</b> Your browser fetches the random number, picks the nine again and opens the answers.</sub></td>
  </tr>
</table>

<div align="center">
<img src="docs/images/phone.png" alt="A refunded preorder on a phone" width="260" /><br/>
<sub>Made for a phone first.</sub>
</div>

## Why not just pay the shop?

| | Pay the shop up front | Ask Nine |
|---|---|---|
| **If it never comes** | You chase the shop, or your bank. | You get the held money back, plus the shop's bond if it put one up. |
| **Who says it came** | The shop. | Nine buyers, picked at random after the shop says "delivered". |
| **Who holds the money** | The shop, from day one. | A Stellar contract, until buyers say it came. |
| **What the shop gets first** | Everything. | Part of it, to make it: never more than half. |
| **For the shop** | Strangers won't pay in full, or drop out while it sews. | Every order is paid for before it cuts the fabric. |

## Who it's for first

**The shop:** a small clothing label in Lagos that sells on Instagram and WhatsApp. It posts one design, takes 20 to 200 orders, then sews them all. People like the clothes, but strangers won't pay it in full yet.

**The buyer:** someone who saw the post, wants the piece, and has never bought from that shop.

Some Lagos labels already sell in limited, made-to-order runs ([Zikoko](https://www.zikoko.com/pop/nigerian-fashion-brands-sell-out/)). Those are the well-known ones. This is for the ones that aren't yet. Both usual ways of paying fail them:

- **Pay first, and buyers get burned.** In November 2026 Lagos's consumer agency opened complaint channels, citing tailors who take clothes to sew and never deliver ([MSME Africa](https://msmeafricaonline.com/lagos-residents-can-now-report-tailors-plumbers-mechanics-over-poor-services-see-complaint-channels/)). Fact-checkers found vendors who take full payment, then block the buyer ([Dubawa, August 2025](https://dubawa.org/fake-sellers-real-losses-how-marketplace-sellers-scam-nigerians-through-declutter-groups/)).
- **Pay on delivery, and sellers get burned.** Konga's COO said it doesn't work in Nigeria, because buyers may not have the money on the day ([Nairametrics, June 2025](https://nairametrics.com/2025/06/10/pay-on-delivery-hurting-nigerias-e-commerce-growth-stakeholders-warn/)).

With Ask Nine every order is paid for before the shop cuts the fabric, and buyers can't back out while it sews.

It doesn't suit one-off tailoring or furniture, which never reach 20 orders of the same thing, or resellers who need more than half the price up front.

Anywhere people pay for something that doesn't exist yet has the same problem: about 9% of funded Kickstarter projects never delivered ([Mollick, Wharton, 2015](https://repository.upenn.edu/mgmt_papers/210)).

**What's still open:**

- No real shop has used it yet.
- With the bond on, a shop has to put up as much as it gets at the start, before anyone orders. It wins buyers' trust, but it's no help to a shop short of cash. The bond can be turned off, and buyers then see that the upfront part isn't covered.
- We couldn't confirm a Stellar service that takes a Lagos buyer from naira to a dollar token today.
- A preorder needs at least 20 places and 7 answers, so a shop with a handful of customers can't use it.
- The plan to earn, a fee of around 1.5% on money released to the shop and nothing on refunds, isn't built.

Every source, and more on each of these, is in [docs/market.md](docs/market.md).

## How to run

Open **https://asknine.vercel.app**. It's all practice money, and you don't need a wallet or an account. To run it yourself, you need Node 22 or later and nothing else: the contracts are already on Stellar.

```bash
cd app && npm install && npm run dev
```

Then open http://localhost:3000.

| Do this | See this |
|---|---|
| **Try it with practice money** | Your own practice preorder. Order, choose how many really arrive, and watch it end. About 5 minutes |
| **Sell something** | Open a real preorder, then open its link in another browser and order from it |
| **Sell something > Practise first** | The seller's side, with practice buyers who order and answer |
| **Questions > Who picks the nine? > Check a draw** | Your browser picks the buyers again and opens the answers, then compares them with what's on Stellar |
| **[/cheat](https://asknine.vercel.app/cheat)** (not linked from the site) | Set how many of 200 buyers lie for a shop that sent nothing, and see how often buyers are protected |

Or play a whole preorder from the command line. It checks the draw and prints each transaction:

```bash
npm run play          # they all came: the seller is paid
npm run play none     # nothing came: buyers are refunded
npm run play split    # the first nine are split: 12 more are asked
```

The contract tests need Rust, the `wasm32v1-none` target and the Stellar CLI. Build first:

```bash
stellar contract build && cargo test
```

## What's where

| | |
|---|---|
| [contracts/preorder](contracts/preorder/src/lib.rs) | The rules: orders, held money, the draw, answers, payment and refunds |
| [contracts/account](contracts/account/src/lib.rs) | An account whose only key is your fingerprint or face (a passkey) |
| [contracts/practice](contracts/practice/src/lib.rs), [bot](contracts/bot/src/lib.rs) | Practice money and practice buyers. Test network only |
| [app/lib/rules.ts](app/lib/rules.ts), [drand.ts](app/lib/drand.ts) | The draw and the sealing, written again in the browser |
| [app/lib/check.ts](app/lib/check.ts) | Works a finished preorder out again from scratch |
| [app/lib/live.ts](app/lib/live.ts) | Does the next step when it's due, from any browser that's looking |
| [app/lib/trail.ts](app/lib/trail.ts), [server/payments.ts](app/lib/server/payments.ts) | Follows the seller's money to spot fake buyers, from the site's own record of payments |
| [app/lib/server](app/lib/server), [app/app/api](app/app/api) | Photos, encrypted addresses, the payment record and email. It never touches money. [.env.example](app/.env.example) lists what it needs |
| [attacks](attacks) | 41 ways to cheat, what happens to each, and the test. `npm run attacks` |
| [tools/pick.py](tools/pick.py) | The pick written a third time, in plain Python. The tests check the browser against it |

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

Small preorders are easier to cheat: 7 fakes of 20 win 7% of the time when half the rest answer. Silence hurts honest sellers too: with 20 buyers and only 3 in 10 replying, a seller who delivered everything is paid 39% of the time. The rules are in [odds.ts](app/lib/odds.ts), and [docs/fake-buyers.md](docs/fake-buyers.md#small-preorders-and-silence) has more.

## The seller's bond

A seller can lock a bond for every place when they open a preorder. The app offers one the same size as the upfront part, ticked by default. If buyers are refunded after it went ahead, each gets their place's share on top of the held part. If the seller is paid, or it never went ahead, the bond goes back to the seller.

It costs honest sellers something too: if everything came but too few buyers answer, the bond still goes to buyers. Every case is in [docs/bond.md](docs/bond.md).

## Fake buyers

This is the weak point, so here it is plainly. A seller can order from themselves with other accounts, and it costs almost nothing when it works. Nothing on chain can tell a fake buyer from a real one without identity checks, which we've left out on purpose.

- **Fakes have to be a big share.** With 200 orders, a seller needs about 40 fakes *and* most real buyers staying silent.
- **Losing costs the seller the bond,** if they put one up. A bond doesn't stop a cheat that wins.
- **Buyers are warned when the shop's money paid for orders.** The site follows the seller's payments three steps out, and through our own market, and shows the flagged places before anyone orders. `cd app && npm run fakes` plays it.
- **What the warning can't see:** money through an exchange, or through four or more accounts in a row. On the test network fakes can use free practice money instead. A clean result means nothing was found, not that there are no fakes.

How the check works, and what doesn't stop a cheat, is in [docs/fake-buyers.md](docs/fake-buyers.md).

## What it doesn't do

- **Without a bond, it doesn't cover the upfront part.** Once enough people order, that money is the seller's.
- **It doesn't judge quality.** Buyers are asked if it came, not if it's good.
- **It doesn't cover one lost parcel.** If yours is one of a few that never came, the seller is still paid.
- **It can't always spot [fake buyers](#fake-buyers).**
- **Buyers can lie.** If 4 in 10 of 25 buyers lie, an honest seller is paid about 41% of the time.
- **The seller can stop after it goes ahead.** Buyers get the held part and any bond; the seller keeps the upfront part.
- **Who was picked is public, by place number.** The app never shows the seller which number is whose.
- **Somebody has to start each step.** Any browser with the preorder open does, and our server once a day for some. If nobody does, the money stays held.
- **It doesn't get you dollars.** The way in from naira isn't built.
- **An account is one fingerprint key.** Lose the key and the account is gone.

The detail on each is in [docs/limits.md](docs/limits.md). There's no admin and no way to upgrade the contract: nobody can change an offer, or move held money, outside these rules.

## Built with

Stellar smart contracts (soroban-sdk 26), Stellar passkey signatures, the Stellar asset contract, stellar-sdk, drand quicknet, noble-curves and Next.js. Written with Claude Code.

The example product photos are from [Unsplash](https://unsplash.com), under the Unsplash licence. They only appear on our own examples and practice runs and the landing page's examples, always labelled; a real seller's preorder shows the seller's photo or a drawing ([lib/photos.ts](app/lib/photos.ts)). Palmgrove Studio, and Northgate Goods in the older examples, are made-up shops.

MIT licence.
