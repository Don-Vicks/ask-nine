<div align="center">

<img src="app/app/icon.svg" alt="Ask Nine" width="84" height="84" />

# Ask Nine

### Pay part now. The rest waits until it comes.

Preorders where the shop is paid only when nine buyers, picked at random, say theirs came.<br/>
The money waits in a [Stellar](https://stellar.org) contract that nobody, not the shop and not us, can touch.

[![Check](https://github.com/Don-Vicks/ask-nine/actions/workflows/check.yml/badge.svg)](https://github.com/Don-Vicks/ask-nine/actions/workflows/check.yml)
[![Contracts on testnet](https://img.shields.io/badge/contracts-testnet-111110)](https://stellar.expert/explorer/testnet/contract/CA4HENZ23OL72QZ2B2WZJUNVG3HJCSSZPK6ZESA7UTKG7ODTS4BBNNWR)
[![Live app on futurenet](https://img.shields.io/badge/live%20app-futurenet-111110)](https://asknine.vercel.app)
[![Stellar Soroban](https://img.shields.io/badge/Stellar-Soroban-111110?logo=stellar&logoColor=white)](https://stellar.org/soroban)
[![drand](https://img.shields.io/badge/randomness-drand-B93C12)](https://drand.love)
![Contract tests](https://img.shields.io/badge/contract%20tests-58%20passing-111110)
![App tests](https://img.shields.io/badge/app%20tests-48%20passing-111110)
[![Attacks checked](https://img.shields.io/badge/attacks%20checked-41-B93C12)](attacks)

**[Live app (test network)](https://asknine.vercel.app)** · [Try it in 60 seconds](#try-it-in-60-seconds) · [How to run](#how-to-run) · [41 attacks, and what happens to each](attacks) · [Every transaction](#every-step-of-the-three-examples-on-stellar) · [AGENTS.md](AGENTS.md)

<img src="docs/images/home.png" alt="The Ask Nine home page" width="880" />

</div>

---

## Try it in 60 seconds

No wallet, no account, no install. These are finished or open preorders on the live site.

| Open this | See this |
|---|---|
| **[A shop that sent nothing](https://asknine.vercel.app/p/2)** | Nine buyers said no. Every buyer got $50 back: the $35 that was held and the shop's $15 bond |
| **[The check on who was picked](https://asknine.vercel.app/p/1/draw)** | Your browser fetches the public random number, picks the nine again, opens their sealed answers and gets the same result as the contract |
| **[A shop ordering from itself](https://asknine.vercel.app/p/11)** | A warning before you pay: 3 of 9 orders were paid for with the shop's own money |

Got five minutes? Tap **Try buying** on the [home page](https://asknine.vercel.app) and take a preorder from your order to the vote and the result. To check the code instead, [AGENTS.md](AGENTS.md) has a command for each claim.

## The idea

When you preorder from a small shop, you pay first and hope. When a shop takes preorders, it hopes buyers still pay when it's made. Ask Nine sits in the middle:

1. **The shop gets part of the price up front, to make it,** never more than half. The app offers a bond the same size, ticked by default, so a buyer who's refunded loses nothing.
2. **The rest is held in a Stellar contract.** Not the shop, not us: no one can move it outside the rules.
3. **When the shop says it's delivered, nine buyers are picked at random** with a public random number the contract checks itself, and asked one question: did yours come? Answers stay sealed until asking closes, so nobody can follow the crowd.
4. **Seven yes and the shop is paid. Three or fewer and buyers get the held money back.** Four to six asks 12 more.

| Of the nine | What happens |
|---|---|
| 7 or more say yes | The seller is paid |
| 3 or fewer say yes | Every buyer gets their held money back |
| 4 to 6 say yes | 12 more are asked, and 14 of 21 decides |

Someone who doesn't answer is replaced by another buyer picked at random. If everyone's been asked, or eight groups have, two in three of the answers decides. With fewer than seven answers, buyers are always refunded.

The seller can't choose who's asked, because the pick uses a public random number that doesn't exist until after they say "delivered".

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
| **For the shop** | Buyers who've been burned before won't pay. | A way to be trusted on day one, and paid without chasing anyone. |

## Who it's for first

Small shops in Lagos that sell on Instagram and WhatsApp and take preorders: custom furniture, tailored clothes, hair, imported phones. Over half of Nigerian small businesses surveyed by the GSMA sell only through Facebook, Instagram and WhatsApp ([GSMA, October 2023](https://www.gsma.com/mobilefordevelopment/resources/webinar-e-commerce-in-nigeria-unleashing-the-opportunity-for-msmes/)). Both ways of paying fail them today:

- **Pay first, and buyers get burned.** Fact-checkers at Dubawa found vendors who take full payment, then block the buyer. Nigeria had the most posts on X about such marketplace scams, and Instagram was the main channel ([Dubawa, August 2025](https://dubawa.org/fake-sellers-real-losses-how-marketplace-sellers-scam-nigerians-through-declutter-groups/)). In November 2026 Lagos's consumer agency opened complaint channels for providers who abandon work after collecting payment, citing tailors who take clothes to sew and never deliver ([MSME Africa, November 2026](https://msmeafricaonline.com/lagos-residents-can-now-report-tailors-plumbers-mechanics-over-poor-services-see-complaint-channels/)).
- **Pay on delivery, and sellers get burned.** At a Lagos Business School forum, Konga's COO said pay-on-delivery doesn't work in Nigeria, because buyers may not have the money on the day ([Nairametrics, June 2025](https://nairametrics.com/2025/06/10/pay-on-delivery-hurting-nigerias-e-commerce-growth-stakeholders-warn/)). Yet that is what a zonal official of the federal consumer regulator, the FCCPC, advised buyers to prefer ([Guardian Nigeria](https://guardian.ng/?p=2952171)): a made-to-order shop can't afford to work that way.

Ask Nine is the middle: every order is paid for before the seller makes anything, and the buyers as a group decide whether the seller gets the rest. We haven't run it with a real shop yet.

### Beyond Lagos

Anywhere people pay for something that doesn't exist yet has the same problem. Kickstarter's own commissioned study found about 9% of funded projects never delivered ([Mollick, Wharton, 2015](https://repository.upenn.edu/mgmt_papers/210); [Fast Company](https://www.fastcompany.com/3055140/how-often-do-kickstarter-projects-fail-to-deliver)). The US FTC's first crowdfunding case was a creator who delivered neither the rewards nor refunds ([FTC, June 2015](https://ftc.gov/news-events/press-releases/2015/06/crowdfunding-project-creator-settles-ftc-charges-deception)), and in another it banned a founder who spent backers' money on himself ([FTC v. iBackPack, 2020](https://www.ftc.gov/enforcement/cases-proceedings/1723115/ibackpack-texas-llc-et-al)). In both FTC cases, backers got their remedy from a regulator, years later. With Ask Nine, the held part never leaves the contract unless buyers say it came.

### How buyers would pay for real

Buyers pay in a dollar token on Stellar. On the test network the app gives out practice money. For real use, a Lagos buyer needs a way from naira to that token, and **we couldn't confirm a Stellar service that does this for Nigeria today**. Onafriq announced a Stellar USDC link for African payouts in December 2026, with first transactions planned for early 2027 ([BrandSpur, 16 Dec 2026](https://brandspurng.com/2026/12/16/onafriq-stellar-usdc-cash-out-nigeria/)). The demand is there: Nigeria ranks 3rd in Chainalysis's 2026 crypto adoption index ([Chainalysis](https://www.chainalysis.com/blog/2026-global-crypto-adoption-index/)), and the IMF puts it at about 60% of sub-Saharan Africa's stablecoin inflows since 2019 ([IMF, June 2026](https://www.imf.org/en/news/articles/2026/06/16/stablecoins-in-nigeria)). Ask Nine works with any Stellar token, so it can take whichever dollar or naira token gets a working on-ramp first.

### How it would make money

Not built yet. The plan is a small fee on the money released to the shop, around 1.5%, and nothing on refunds, so Ask Nine only earns when a buyer says their order came. Escrow.com charges 2.6% with a $50 minimum ([fee calculator](https://www.escrow.com/fee-calculator)), which rules it out for a $50 jacket; Nigeria's Vesicash charged local customers 2.5% ([Techpoint, 2021](https://techpoint.africa/2021/03/23/vesicash-escrow-services/)).

### What makes it hard for small shops

A preorder needs at least 20 places, and at least 7 of the picked buyers must answer. A shop with a handful of customers can't use it yet, and a shop whose buyers don't reply is paid less often (see [Chance a cheat is paid](#chance-a-cheat-is-paid)). Both numbers are fixed in the contract.

## How to run

Open **https://asknine.vercel.app**. It's all practice money, and you don't need a wallet or an account.

To run it yourself, you need Node 22 or later. The contracts are already on Stellar, and everything about money happens there, straight from your browser. Photos and delivery addresses use the app's own small server, which keeps them in a folder on your computer when you run it this way. There's nothing to set up.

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
| **[/cheat](https://asknine.vercel.app/cheat), Test the protection** (not linked from the site) | Set how many of 200 buyers lie for a shop that sent nothing and how many of the rest answer, then see how often buyers are protected |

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

Each claim, with the command that checks it, is in [AGENTS.md](AGENTS.md).

| Part | State |
|---|---|
| Contracts | On testnet since 20 December 2026, and the same code on futurenet since 22 December ([why](#where-it-runs)). 58 tests |
| App | Every screen works against a Stellar test network. 48 tests (one more runs against a real database when given one) |
| Attacks | 41 ways to cheat, each with what happens and the test that checks it: 30 refused outright, 6 only flagged to buyers, 2 refunded, 1 costs the bond, 1 settles anyway, 1 down to odds. `cd app && npm run attacks` runs them, and CI on every push. See [attacks](attacks) |
| All three endings | Played on testnet, below. `npm run check` works them out again from what's on Stellar |
| Photos, descriptions and delivery addresses | Built, and tested against the test network. On the live site since 21 Dec, now it has a database. The database code is tested with a stand-in and against a real Neon database (`DATABASE_URL=… npm test`). No real seller has saved one there yet |
| Email when you're picked, paid or refunded | Built, but no real email has been sent yet |
| Real phones | 21 Dec: signed up with a fingerprint on a real phone and listed a preorder from it on the live site, which was on testnet then (preorder #12). Adding a photo from a phone isn't tested yet |
| The live site | Has a database since 21 Dec (Neon Postgres): photos, descriptions and delivery addresses are on, and a daily server check moves preorders on too. No emails: there's no email service set up |
| Warning when a seller pays for their own orders | Live. The site keeps its own record of every payment in the preorders' money (on the live site, since it moved to futurenet on 22 Dec), follows the seller's money three steps, and follows orders through the market too. Without a database the browser falls back to the network's last 7 days, two steps. `npm run fakes` plays it on the live site's network |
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

**Why two.** On 22 December the live app couldn't open new preorders on testnet. Storing one would have cost about 610 XLM, and a transaction's fee field can't hold more than about 429. Stellar charges more for storage as the network's stored data grows, and testnet's price had jumped. Everything already there can still be read and checked. So the live app moved to futurenet, Stellar's other public test network, where uploading the preorder contract cost about 2 XLM instead of thousands. The same built files are on both: `preorder` is `f1990586b61c45d832078d93e4536a375c0aab63a59bb42a2ada3719ed9e8956` on each. Stellar can wipe futurenet without notice. If that happens, `npm run deploy` puts it all back.

### Every step of the three examples, on Stellar

Each link is one transaction. The buyers here are practice buyers run by one contract, so each group's answers land in a single transaction. All of it is on testnet. `cd app && npm run check` reads these three from testnet and works them out again: the drand numbers, the picks and the sealed answers. `npm run play` makes a new set on futurenet, and **Questions > Who picks the nine? > Check a draw** checks those in the browser.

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

Small preorders are easier to cheat: 7 fakes of 20 win 7% of the time when half the rest answer. The rules are in [odds.ts](app/lib/odds.ts), and **Test the protection** (`/cheat`) runs them in front of you.

Silence hurts honest sellers too. If everything came but only 3 in 10 of the people asked reply, a seller with 20 buyers is paid 39% of the time, with 30 buyers 84%, and with 40 buyers 97%. So real preorders give people days to answer, and the app gives the seller a reminder to send to everyone.

## The seller's bond

A seller can lock a bond for every place when they open a preorder. The app offers one the same size as the upfront part, and ticks it by default, so a buyer who's refunded loses nothing.

| What happens | The bond |
|---|---|
| The seller is paid | All of it goes back to the seller |
| Buyers are refunded after it went ahead: most said no, too few answered, it wasn't delivered in time, or the seller gave up | Each buyer gets their place's share on top of the held part |
| It never went ahead (too few orders), or no random number came for two weeks | All of it goes back to the seller |
| Places nobody ordered | Back to the seller |

It costs honest sellers something too: if everything came but too few buyers answer, the bond still goes to buyers. Every preorder shows buyers whether it has a bond and what it covers. The rules are `give_back` and `bond_back` in [lib.rs](contracts/preorder/src/lib.rs), with 5 tests of their own.

## Fake buyers

This is the weak point, so here it is plainly. A seller can order from themselves with other accounts. It costs almost nothing, because if the cheat works the held money comes back to them, and the fakes can also fill the minimum.

What limits it:
- **Fakes have to be a big share.** The nine are drawn from every buyer, so a few fakes rarely land on the jury. To be paid for nothing, a seller with 200 real buyers needs about 40 fakes *and* most real buyers staying silent (table above).
- **One "no" round isn't the end.** Four to six yes votes brings in 12 more jurors, and seven answers is the least that can ever pay a seller.
- **Losing costs the seller.** With a bond, a seller who tries fakes and is refunded anyway pays every real buyer their share of it.
- **Silence is the real risk, so the app fights it.** Real preorders give buyers 1 to 7 days, the app puts the question in front of each picked buyer, and the seller gets a reminder to send to all buyers.

**The app warns buyers when the shop's money paid for orders.** Fake buyers need money, and the easy place to get it is the seller. On every preorder page the app follows each payment the seller made, then each payment those people made, three steps out, and flags any buyer that money reached. Buyers see "3 of 9 orders were paid for with money from the shop's own account" and the places, before they order and while the nine answer. `cd app && npm run fakes` plays it on the live site's network: the seller pays two accounts directly and one through an account in between, all three order, and the check flags exactly those three. The code is `app/lib/trail.ts`, with tests in `trail.test.ts`.

**Waiting a week doesn't hide it.** The network only keeps about 7 days of payments, so a check that reads the network can be beaten by funding the fakes early. The site keeps its own record instead: it reads every payment in the preorders' money as it happens (on every check, and once a day) into its database, and follows the seller's money through that record. On the live site the record reaches back to 15 Dec, before this test money was made on 22 Dec, so it holds every payment of it. If the site went more than about 7 days without a check, the record would start again after the gap, and the page says from when. The code is `app/lib/server/payments.ts`; `payments.test.ts` funds a fake, lets the network forget, and checks it's still flagged.

**Going round through the market doesn't hide it either.** Money paid into the market isn't followed out of it, or every refund would look like a fake. So a shop could pay a helper, have the helper order from a preorder the fake account is selling, and let the market pay the fake. The check closes that: an account the shop's money reached that ordered from another preorder counts as paying that preorder's seller, if that preorder went ahead (when the market pays its seller). Every one of the account's orders is read, not just the newest, and buyers see these as "through an order in another preorder".

What it can't see: money passed through an exchange, or through four or more accounts in a row, isn't followed. On the test network anyone can get free practice money, so fakes there don't need the shop's money at all; with real money there's no free source. Without a database the browser reads the network's last 7 days, two steps out. A clean result means nothing was found, not that there are no fakes.

What doesn't stop it:
- Nothing on chain can tell a fake buyer from a real one without identity checks, which we've left out on purpose.
- A bond doesn't stop a cheat that wins. Fakes still cost almost nothing when it works.

## What it doesn't do

- **Without a bond, it doesn't cover the upfront part.** Once enough people order, that money is the seller's.
- **It doesn't judge quality.** Buyers are asked if it came, not if it's good.
- **It doesn't cover one lost parcel.** If yours is one of a few that never came, the seller is still paid.
- **It can't always spot fake buyers.** See [Fake buyers](#fake-buyers) above.
- **Who was picked is public, by place number.** The app must never show the seller which number belongs to whom, or they could pressure the people being asked.
- **Somebody has to start each step.** Any browser with the preorder open does the next one when it's due. With a database set up, our server does it too, once a day, for preorders with a photo, description or address saved. The live site has had one since 21 Dec. If nobody does, the money stays held until someone looks.
- **It doesn't get you dollars.** Buyers pay in a dollar token on Stellar. On the test network the app hands out practice money; for real use, buyers in Nigeria would need a way in from naira, such as a Stellar anchor or an exchange. That isn't built.
- **Buyers can lie.** Saying "no" gets a buyer their held money back even if it came, if enough others do the same. One lie rarely changes the result, but if 4 in 10 of 25 buyers lie, an honest seller is paid about 41% of the time.
- **The seller can stop after it goes ahead.** Buyers get the held part back plus any bond, and the seller keeps the upfront part.
- **An account is one fingerprint key.** It moves to your other devices if your phone syncs its keys. Lose the key and the account is gone, because there's no second one to add.

There's no admin and no way to upgrade the contract. Nobody can change an offer, or move held money, outside these rules.

## Built with

Stellar smart contracts (soroban-sdk 26), Stellar passkey signatures, the Stellar asset contract, stellar-sdk, drand quicknet, noble-curves and Next.js. Written with Claude Code.

The example product photos are from [Unsplash](https://unsplash.com), under the Unsplash licence. They only appear on our own examples and practice runs and the landing page's examples, always labelled; a real seller's preorder shows the seller's photo or a drawing ([lib/photos.ts](app/lib/photos.ts)). Northgate Goods is a made-up shop.

MIT licence.
