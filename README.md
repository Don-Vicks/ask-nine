<div align="center">

<img src="app/app/icon.svg" alt="Ask Nine" width="84" height="84" />

# Ask Nine

### Pay now. Most of it waits until your clothes come.

Pay a small shop you don't know, and your clothes might never come. On Ask Nine, nine buyers picked at random say if theirs came. Only then does the shop get the rest.<br/>
Until then the money waits in a [Stellar](https://stellar.org) contract that nobody, not the shop and not us, can touch.

[![Check](https://github.com/Don-Vicks/ask-nine/actions/workflows/check.yml/badge.svg)](https://github.com/Don-Vicks/ask-nine/actions/workflows/check.yml)
[![Contracts on testnet](https://img.shields.io/badge/contracts-testnet-111110)](https://stellar.expert/explorer/testnet/contract/CA4HENZ23OL72QZ2B2WZJUNVG3HJCSSZPK6ZESA7UTKG7ODTS4BBNNWR)
[![Live app on testnet](https://img.shields.io/badge/live%20app-testnet-111110)](https://asknine.vercel.app)
[![Stellar Soroban](https://img.shields.io/badge/Stellar-Soroban-111110?logo=stellar&logoColor=white)](https://stellar.org/soroban)
[![drand](https://img.shields.io/badge/randomness-drand-B93C12)](https://drand.love)
[![Attacks checked](https://img.shields.io/badge/attacks%20checked-39-B93C12)](attacks)

**[Live app (test network)](https://asknine.vercel.app)** · **[Watch a preorder in 30 seconds](https://asknine.vercel.app/watch)** · [Try it in 60 seconds](#try-it-in-60-seconds) · [How to run](#how-to-run) · [39 attacks, and what happens to each](attacks) · [Every transaction](#every-step-of-the-three-examples-on-stellar) · [AGENTS.md](AGENTS.md)

<img src="docs/images/home.png" alt="The Ask Nine home page" width="880" />

</div>

---

## The problem

A small shop posts a design on Instagram. It can't sew 20 of them without money, and you don't know if it'll send yours. So one side has to take the risk:

- **If you pay first, it might never come.** In November 2026 Lagos's consumer agency told residents they can report tailors who collect clothes to sew and don't deliver them as agreed ([MSME Africa](https://msmeafricaonline.com/lagos-residents-can-now-report-tailors-plumbers-mechanics-over-poor-services-see-complaint-channels/)). Online it's the same: three Lagos buyers told fact-checkers they lost ₦850,000 between them, for a laptop and two sofas that never came ([Dubawa, August 2025](https://dubawa.org/fake-sellers-real-losses-how-marketplace-sellers-scam-nigerians-through-declutter-groups/)).
- **If you pay on delivery, the shop might sew for nothing.** Konga's chief operating officer says it isn't working in Nigeria: on the day, buyers say their salary hasn't come ([Nairametrics, June 2025](https://nairametrics.com/2025/06/10/pay-on-delivery-hurting-nigerias-e-commerce-growth-stakeholders-warn/)).

**Ask Nine's answer:** everyone pays in full, the shop gets part of it to start, and the buyers themselves decide whether it gets the rest. **[Watch a shop send nothing](https://asknine.vercel.app/watch?nothing)**, and every buyer get their money back.

## Try it in 60 seconds

No wallet, no account, no install. These are finished or open preorders on the live site.

| Open this | See this |
|---|---|
| **[A preorder in 30 seconds](https://asknine.vercel.app/watch)** | Three finished preorders played back from Stellar: all came, nothing came, and too close to call. Each step links to its transaction |
| **[A shop that sent nothing](https://asknine.vercel.app/p/21)** | Nine buyers said no. Every buyer got $50 back: the $35 that was held and the shop's $15 bond |
| **[The check on who was picked](https://asknine.vercel.app/p/20/draw)** | Your browser fetches the public random number, picks the nine again, opens their sealed answers and gets the same result as the contract |
| **[A shop ordering from itself](https://asknine.vercel.app/p/24)** | A warning before you pay: 3 of 9 orders were paid for with the shop's own money |

Got five minutes? Tap **Try it with practice money** on the [home page](https://asknine.vercel.app) and take a preorder from your order to the result. The switch at the top shows the same preorder on **the shop's phone**. To check the code instead, [AGENTS.md](AGENTS.md) has a command for each claim.

## How it works

1. **The shop gets part of the price up front, to make it,** never more than half. It can put up a bond the same size, so a buyer who's refunded loses nothing. The shop chooses, and buyers see which it chose.
2. **The rest is held in a Stellar contract.** Not the shop, not us: no one can move it outside the rules.
3. **When the shop says it's delivered, nine buyers are picked at random** with a public random number that doesn't exist until then, and asked one question: did yours come? Answers stay sealed until asking closes, so nobody can follow the crowd.
4. **Seven yes and the shop is paid. Three or fewer and buyers get the held money back.** Four to six asks up to 12 more.

| Of the nine | What happens |
|---|---|
| 7 or more say yes | The seller is paid |
| 3 or fewer say yes | Every buyer gets their held money back |
| 4 to 6 say yes | Up to 12 more are asked, and two in three decide: 14 of 21, or 14 of 20 in a 20-order preorder |

Someone who doesn't answer is replaced by another buyer picked at random. If everyone's been asked, or eight groups have, two in three of the answers decides. With fewer than seven answers, buyers are always refunded.

## Status

| Part | State |
|---|---|
| Contracts | On testnet since 20 December 2026. 60 tests, one of which plays 80 made-up preorders and checks that every dollar in comes out again |
| App | Every screen works against a Stellar test network. 71 tests (one more runs against a real database when given one) |
| Running a shop | Since 24 Dec: sizes, a count of each size to cut, a list to tick off as parcels go out, a spreadsheet, and updates for buyers. The list goes by name, never by buyer number, so it can't show who was picked. To see it with made-up buyers, [open a practice shop](https://asknine.vercel.app/sell?practice), send in the buyers, then tap **See who to send them to** |
| Attacks | 39 ways to cheat, each with a test: 27 refused outright, 6 only flagged to buyers, 2 refunded, 1 costs the bond, 1 settles anyway, 1 down to odds, 1 stopped only if somebody's watching. `cd app && npm run attacks` runs them, and CI on every push. See [attacks](attacks) |
| All three endings | Played on testnet, below. `npm run check` works them out again from what's on Stellar |
| Photos, descriptions and delivery addresses | On the live site since 21 Dec, in a Neon Postgres database. No real seller has saved one there yet |
| Notifications | A shop hears when people order, when it goes ahead, when orders close, before it's due, and when it's paid. A buyer hears when it goes ahead, when theirs is sent, when the shop posts an update, if they're picked, and how it ends. The site sends them itself, sealed so only that browser can read them. Tested in real Chrome on 24 Dec, not on a real phone. An iPhone needs the site on its Home Screen first |
| Both sides in one place | [For shops](https://asknine.vercel.app/shop) says how selling works, and becomes **My shop** once you've opened a preorder: the money paid and held, and what each one needs next. In practice, a switch shows your phone or the shop's |
| Email when you're picked, paid or refunded | Built, but there's no email service set up, so no real email has been sent |
| Real phones | 21 Dec: signed up with a fingerprint on a real phone and listed a preorder from it on the live site. Buying, and adding a photo, from a phone aren't tested yet |
| Test orders | 23 and 24 Dec: 49 orders from separate accounts, all ours, in Chrome and on an iPhone simulator. [Every transaction, and what broke](evidence/README.md#test-orders-on-testnet-one-transaction-each) |
| The live site | On testnet, with practice money. Our server also looks at every preorder that's safe to buy, morning and evening, and does any step that's due |
| Warning when a seller pays for their own orders | Live, from the site's own record of payments. `npm run fakes` plays it. [What it can't see](docs/fake-buyers.md) |
| Real money | No. Not audited |

### Where it runs

Everything's on Stellar's testnet: the live app, the examples and the proof.

| | |
|---|---|
| Preorder contract | [`CA4HENZ23OL72QZ2B2WZJUNVG3HJCSSZPK6ZESA7UTKG7ODTS4BBNNWR`](https://stellar.expert/explorer/testnet/contract/CA4HENZ23OL72QZ2B2WZJUNVG3HJCSSZPK6ZESA7UTKG7ODTS4BBNNWR) |
| Practice contract | [`CCFPPNHBBCD452TYTEGJFIEPDZKPXCCTPNPZSXXEZPOTFLKUPNR6M6T4`](https://stellar.expert/explorer/testnet/contract/CCFPPNHBBCD452TYTEGJFIEPDZKPXCCTPNPZSXXEZPOTFLKUPNR6M6T4) |

The same built files are on futurenet too, as a spare. The app ran there on 22 and 23 December, while testnet's storage price was too high to open a preorder. The addresses, and what happened, are in [docs/networks.md](docs/networks.md).

### Every step of the three examples, on Stellar

Each link is one transaction, for an Ankara two-piece from a made-up shop. We ran the shop and the buyers: practice buyers are run by one contract, so each group's answers land in a single transaction. `cd app && npm run check` reads all three from Stellar and works them out again: the drand numbers, the picks and the sealed answers.

| Step | [1: all came](https://asknine.vercel.app/p/22) | [2: nothing came](https://asknine.vercel.app/p/21) | [3: split](https://asknine.vercel.app/p/20) |
|---|---|---|---|
| Opened, seller locks a $15 bond a place | [tx](https://stellar.expert/explorer/testnet/tx/b948fc8cdd967e48ba3ab964eb304575e40d20d7cc241acb18e44a69a553ec97) | [tx](https://stellar.expert/explorer/testnet/tx/f5311a7217c3848ce5187505d43a6f0289e01e8c500d5f9ac7002f11a2eb0a47) | [tx](https://stellar.expert/explorer/testnet/tx/21f2389e572c349d286ed50c106fc0ad1b19b6a33081aa9d0c6c4b64e18af598) |
| 20th order: minimum reached, the shop gets $15 each | [tx](https://stellar.expert/explorer/testnet/tx/22c59ae6e36de5d51d91a10753579dd281506b1a8a14cdbaeaa043129dc446fd) | [tx](https://stellar.expert/explorer/testnet/tx/096d4726beb27e40d576aefd1fd4d56a5e09906b2dcaf208c757c3393494e84d) | [tx](https://stellar.expert/explorer/testnet/tx/a14c5f72a611dbe8ebbbb03b518d29f677ba7967d0a4898fdfaca53f43907d5c) |
| Seller says delivered; the draw is fixed to a future drand round | [tx](https://stellar.expert/explorer/testnet/tx/fc634a642356360d3cbffc87c2e8ce67233ceac5d79c42c6a0a6c15904d9b62b) | [tx](https://stellar.expert/explorer/testnet/tx/66251d260b6ffe386d7ecc75db58d07b904dea7cd49dd953df8de2ea3f66c9d6) | [tx](https://stellar.expert/explorer/testnet/tx/4019ba055025ea739f26a5892aac5f123bcc6a0db8cbfd4657723ef86d59c2ff) |
| Nine drawn, drand signature checked by the contract | [tx](https://stellar.expert/explorer/testnet/tx/e893436326451305a9eebb83296d7dffd14224e3511324f593c0acd3591d6d0d) | [tx](https://stellar.expert/explorer/testnet/tx/e39acde0f743796eaa9991884dab2c785d3df7f3948a623a142583c960989dd7) | [tx](https://stellar.expert/explorer/testnet/tx/5a189f0de728c1ae230d4be7da382266a8e24c094fb78f4383b08f735801da9a) |
| Answers sent, sealed | [tx](https://stellar.expert/explorer/testnet/tx/9db7a6a5bedaa81fed6db9187cd6048e2d0e7739a40769c03030379d8869b1a4) | [tx](https://stellar.expert/explorer/testnet/tx/99b7e85b6fbbf19b3571362c414bbd3bcdd6247b94830bb8167f3ee7245cfb07) | [tx](https://stellar.expert/explorer/testnet/tx/51b726ea063b15c5cc039c9c8cece2252245b6fab78307836c25c3d9780e694b) |
| Answers opened and matched to their hashes | [tx](https://stellar.expert/explorer/testnet/tx/56dca5ffd64083577dcca75b8cc460ac08ac16ba73df0c6f85f80e243f121338) | [tx](https://stellar.expert/explorer/testnet/tx/9b9db04fca86421c525f131aa7418695b29aaa50a96bd8307d8ec5a5d0c817ac) | [tx](https://stellar.expert/explorer/testnet/tx/779ce4e37fea5125e2cc9ae9f47c55067c895140df13d560c9b37e0f94aa3a7d) |
| Four to six said yes: 12 more to be drawn | — | — | [tx](https://stellar.expert/explorer/testnet/tx/387efb240c84193ac833c3251fa1ac1e33a1563ca7eb96542126f9213c56c54c) |
| 12 more drawn, signature checked | — | — | [tx](https://stellar.expert/explorer/testnet/tx/26dbfd52b95c191b8e4a9bbd18c4e893252194212f72881b9ed499017746ddbb) |
| 12 more answers sent, sealed | — | — | [tx](https://stellar.expert/explorer/testnet/tx/02e1b3a4e551e3e442361459fb873426be37b27cdff9f3ac202146e15b98b5b5) |
| 12 more opened | — | — | [tx](https://stellar.expert/explorer/testnet/tx/49b9746bd55c0d9c0d481988c0b0192233b4edc017ca3d5133e1d01180b9f5c9) |
| Counted | [paid, bond back](https://stellar.expert/explorer/testnet/tx/60f9a01b19d6f44ecf41a2a884ccde9d4949d67b03aa12c0a6275d0245e1730f) | [refund set: $50 each](https://stellar.expert/explorer/testnet/tx/4d9fce37838570d28cb93783b774aa320907e80f716c7b244d80c3e79f303829) | [paid, bond back](https://stellar.expert/explorer/testnet/tx/be609b38c1e15a94b7e55829398d37d77de71acb48dd3e16fb5a283cf062f420) |
| Refunds sent, $50 a buyer: $35 held + $15 bond | — | [tx](https://stellar.expert/explorer/testnet/tx/a6fd7dd88271626b49c22b45e02c2e42dfc37927631ed89119f968c3de9616c5) | — |

Network fees for a whole 20-order preorder, from opening to the last payment, came to about 5 XLM on testnet, around $0.60. The app's throwaway accounts pay them now. With real money the site would pay them out of its fee.

## See it

<div align="center">
<a href="https://asknine.vercel.app/watch"><img src="docs/images/watch.png" alt="A finished preorder played back, with the nine buyers who were picked" width="880" /></a><br/>
<sub><b><a href="https://asknine.vercel.app/watch">Watch a preorder in 30 seconds</a>.</b> Played back from what happened on Stellar.</sub>
</div>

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
| **If the orders never come** | You chase the shop, or your bank. | Buyers say so, and everyone gets the held money back, plus the shop's bond if it put one up. |
| **Who says it came** | The shop. | Nine buyers, picked at random after the shop says "delivered". |
| **Who holds the money** | The shop, from day one. | A Stellar contract, until buyers say it came. |
| **What the shop gets first** | Everything. | Part of it, to make it: never more than half. |
| **For the shop** | Strangers won't pay in full, or drop out while it sews. | Every order is paid for before it cuts the fabric. |

## Why not half now, half later?

It's the usual answer for made-to-order clothes, and if you already know each other it's simpler. Between strangers, the buyer's first half has no protection, and the shop is stuck with a sewn two-piece if the second half never comes. Here both halves are paid before it cuts the cloth, and the second one moves only when buyers say theirs came. That's our reasoning, not a figure.

## What exists already, and what's new here

- **Escrow services** hold the money too, but a company decides who's right, one buyer at a time, and a minimum fee can be as much as the whole two-piece.
- **Random juries on other blockchains** aren't new either: they draw jurors who stake a token and rule on disputes from evidence.
- **What's new here is who's on the jury.** The jurors are the buyers themselves. They don't weigh evidence: each knows if their own parcel came. Nobody has to open a dispute, because every preorder ends with the question.
- **Two things make that hold up on Stellar.** The contract checks drand's signature itself (BLS12-381, on chain), so nobody can steer the pick. And answers are sealed to a future drand round, so buyers answer once and nobody sees a vote early.

## Who it's for first

**The shop:** a small clothing label in Lagos that sells on Instagram and WhatsApp. It posts one design, takes 20 to 200 orders, then sews them all. People like the clothes, but strangers won't pay it in full yet.

**The buyer:** someone who saw the post, wants the piece, and has never bought from that shop.

Some Lagos labels already sell in limited, made-to-order runs ([Zikoko](https://www.zikoko.com/pop/nigerian-fashion-brands-sell-out/)). Those are the well-known ones. This is for the ones that aren't yet.

With Ask Nine every order is paid for before the shop cuts the fabric, and buyers can't back out while it sews.

It doesn't suit one-off tailoring or furniture, which never reach 20 orders of the same thing, or resellers who need more than half the price up front.

Anywhere people pay for something that doesn't exist yet has the same problem: about 9% of funded Kickstarter projects never delivered ([Mollick, Wharton, 2015](https://repository.upenn.edu/mgmt_papers/210)).

**What's still open:**

- No real shop has used it yet.
- A bond wins buyers' trust, but the shop has to put up as much as it gets at the start, before anyone orders. That's no help to a shop short of cash. It can choose no bond, and buyers then see that the upfront part isn't covered.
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
| **For shops > Open a preorder** | Open a real preorder, then open its link in another browser and order from it |
| **For shops > Practise with pretend buyers** | The seller's side, with practice buyers who order and answer |
| **Questions > Who picks the nine? > Check a draw** | Your browser picks the buyers again and opens the answers, then compares them with what's on Stellar |
| **[/cheat](https://asknine.vercel.app/cheat)** | Set how many of 200 buyers lie for a shop that sent nothing, and see how often buyers are protected |

Or play a whole preorder from the command line. It checks the draw and prints each transaction:

```bash
npm run play          # they all came: the seller is paid
npm run play none     # nothing came: buyers are refunded
npm run play split    # the first nine are split: 12 more are asked
npm run fakes         # a shop orders from itself, and the check catches it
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
| [app/lib/server](app/lib/server), [app/app/api](app/app/api) | Photos, encrypted addresses, the payment record, notifications and email. It never touches money. [.env.example](app/.env.example) lists what it needs |
| [attacks](attacks) | 39 ways to cheat, what happens to each, and the test. `npm run attacks` |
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

Most first preorders will be small, so here's the same thing when half of the real buyers answer:

| Share that are fake | 20 buyers | 50 buyers | 100 buyers | 200 buyers |
|---|---|---|---|---|
| 1 in 5 | under 0.1% | 0.3% | 0.6% | 0.8% |
| About 1 in 3 | 7% | 15% | 15% | 17% |
| Half | 68% | 69% | 67% | 65% |

 Silence hurts honest sellers too: with 20 buyers and only 3 in 10 replying, a seller who delivered everything is paid 39% of the time. The rules are in [odds.ts](app/lib/odds.ts), and [docs/fake-buyers.md](docs/fake-buyers.md#small-preorders-and-silence) has more.

## The seller's bond

A seller can lock a bond for every place when they open a preorder. The app asks the shop to choose: a bond the same size as the upfront part, or none. If buyers are refunded after it went ahead, each gets their place's share on top of the held part. If the seller is paid, or it never went ahead, the bond goes back to the seller.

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
- **Buyers can lie.** If 10 of 25 buyers falsely say no, an honest seller is paid about 28% of the time. With 5 of 25, always.
- **Silence counts against the shop.** With fewer than seven answers buyers are refunded, bond included, even if everything came.
- **The seller can stop after it goes ahead.** Buyers get the held part and any bond; the seller keeps the upfront part.
- **Who was picked is public, by place number and Stellar account.** The app never shows the seller which number is whose, but a shop that works it out could bribe or pressure them before asking closes. Nothing on chain stops that.
- **Somebody has to be watching.** Any browser with the preorder open does each step when it's due, and our server does morning and evening. If nobody does, the money stays held, and answers nobody opened are dropped after a second answering time. A shop could use that to leave out the real ones; one person opening the page stops it ([the test](attacks/README.md), A09).
- **It doesn't get you dollars.** The way in from naira isn't built.
- **An account is one fingerprint key.** Lose the key and the account is gone.
- **Reminders about dates come twice a day.** Our server looks morning and evening, so a message like "due in two days" can be up to half a day late. The rest go out as things happen, if somebody has the preorder open.

The detail on each is in [docs/limits.md](docs/limits.md). There's no admin and no way to upgrade the contract: nobody can change an offer, or move held money, outside these rules.

## Built with

Stellar smart contracts (soroban-sdk 26), Stellar passkey signatures, the Stellar asset contract, stellar-sdk, drand quicknet, noble-curves and Next.js. Written with Claude Code.

The example product photos are from [Unsplash](https://unsplash.com), under the Unsplash licence. They only appear on our own examples and practice runs and the landing page's examples, always labelled; a real seller's preorder shows the seller's photo or a drawing ([lib/photos.ts](app/lib/photos.ts)). Palmgrove Studio is a made-up shop.

MIT licence.
