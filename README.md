<div align="center">

<img src="app/app/icon.svg" alt="Ask Nine" width="84" height="84" />

# Ask Nine

### Pay now. Most of it waits until your clothes come.

Pay a small shop you don't know, and your clothes might never come. On Ask Nine, nine buyers picked at random say if theirs came. If seven or more say yes, the shop gets the rest.<br/>
The shop gets part of the price to start sewing, never more than half. The rest waits in a [Stellar](https://stellar.org) contract that nobody, not the shop and not us, can touch.

[![Check](https://github.com/Don-Vicks/ask-nine/actions/workflows/check.yml/badge.svg)](https://github.com/Don-Vicks/ask-nine/actions/workflows/check.yml)
[![Contracts on testnet](https://img.shields.io/badge/contracts-testnet-111110)](https://stellar.expert/explorer/testnet/contract/CA4HENZ23OL72QZ2B2WZJUNVG3HJCSSZPK6ZESA7UTKG7ODTS4BBNNWR)
[![Live app on testnet](https://img.shields.io/badge/live%20app-testnet-111110)](https://asknine.vercel.app)
[![Stellar Soroban](https://img.shields.io/badge/Stellar-Soroban-111110?logo=stellar&logoColor=white)](https://stellar.org/soroban)
[![drand](https://img.shields.io/badge/randomness-drand-B93C12)](https://drand.love)
[![39 attacks, each with a test](https://img.shields.io/badge/attacks-39%2C%20each%20with%20a%20test-B93C12)](attacks)

**[Live app (test network)](https://asknine.vercel.app)** · **[Watch a whole preorder](https://asknine.vercel.app/watch)** · [Try it in 60 seconds](#try-it-in-60-seconds) · [How to run](#how-to-run) · [39 attacks, and what happens to each](attacks) · [Every transaction](docs/proof.md) · [AGENTS.md](AGENTS.md)

<img src="docs/images/home.png" alt="The Ask Nine home page" width="880" />

</div>

---

## The problem

A small shop posts a design on Instagram. It can't sew 20 of them without money, and you don't know if it'll send yours. So one side has to take the risk:

- **If you pay first, it might never come.** A Nigerian mother told a newspaper she paid an online seller about ₦2 million for fabrics for her daughter's wedding, and they never came ([Daily Trust, November 2025](https://dailytrust.com/how-nigerians-lose-fortunes-to-online-scams/)).
- **If you pay on delivery, the shop might sew for nothing.** Konga's chief operating officer says it isn't working in Nigeria: on the day, buyers say their salary hasn't come ([Nairametrics, June 2025](https://nairametrics.com/2025/06/10/pay-on-delivery-hurting-nigerias-e-commerce-growth-stakeholders-warn/)).

**Ask Nine's answer:** everyone pays in full, the shop gets part of it to start, and the buyers decide whether it gets the rest. If nothing comes, buyers get the held part back, or all of it if the shop put down a deposit of its own. **[Watch a shop send nothing](https://asknine.vercel.app/watch?nothing)**: that one had, so every buyer got all $50 back. [With no deposit](https://asknine.vercel.app/watch?nobond), they get $35.

## Try it in 60 seconds

No wallet app and no install. We played every shop and buyer in these: no real shop has used it yet.

| Open this | See this |
|---|---|
| **[A whole preorder, in under a minute](https://asknine.vercel.app/watch)** | Five finished ones played back from Stellar, with a link for every step |
| **[40 orders where few reply](https://asknine.vercel.app/watch?few)** | Only 12 of 40 would ever answer, and one of them lied. The honest shop was still paid |
| **[A shop that sent nothing](https://asknine.vercel.app/p/195)** | 20 accounts paid $50 each and nine were asked. All nine said no, so everyone got $50 back: the $35 still held, and $15 from a deposit the shop had put down (its bond) |
| **[The check on who was picked](https://asknine.vercel.app/p/196/draw)** | Your browser fetches the public random number, picks the nine again, opens their answers, which were locked until asking closed, and gets the same result as the contract |
| **[A shop ordering from itself](https://asknine.vercel.app/p/24)** | A warning before you pay: 3 of 9 orders were paid for with the shop's own money |
| **[Your own Stellar account](https://asknine.vercel.app/me)** | Tap **Use my fingerprint**. About 20 seconds later you have an account that only your fingerprint or face can sign for. **See it on Stellar** shows the contract |

Got five minutes? Tap **Try it with practice money** on the [home page](https://asknine.vercel.app) and take a preorder from your order to the result. Or [order with Circle's test USDC](https://asknine.vercel.app/p/249): the app gets you some, or you send it from your own wallet. Shops can [sell in it](https://asknine.vercel.app/sell) too, and anyone can send theirs on to another Stellar wallet.

## How it works

1. **The shop gets part of the price up front, to make it,** never more than half. It can put up a bond the same size (a deposit of its own), so a buyer who's refunded loses nothing. Buyers see which it chose.
2. **The rest is held in a Stellar contract.** Not the shop, not us: no one can move it outside the rules.
3. **When the shop says it's delivered, nine buyers are picked at random** with a public random number that doesn't exist until then, and asked one question: did yours come? Answers stay sealed until asking closes, so nobody in a group can see how the others answered.
4. **Their answers decide who gets the money:**

| Of the nine | What happens |
|---|---|
| 7 or more say yes | The shop is paid |
| 3 or fewer say yes | Every buyer gets their held money back |
| 4 to 6 say yes | Up to 12 more are asked, and two in three decide: 14 of 21, or 14 of 20 in a 20-order preorder |

Someone who doesn't answer is replaced by another random buyer, for up to eight rounds in all. After that, two in three of the answers that came must be yes. With fewer than seven, buyers are always refunded. More on each part: [fake-buyers.md](docs/fake-buyers.md#chance-a-cheat-is-paid), [draw.md](docs/draw.md), [bond.md](docs/bond.md).

## What's new here

**Nine buyers, picked at random, answer in secret.** Escrow services hold money too, but usually the shop gets nothing until the end, and a company decides who's right, one dispute at a time. Random juries on other blockchains draw outsiders, who stake a token and weigh evidence. Here the people asked are the ones who paid. Each knows if their own parcel came, so there's no evidence, no arbiter and no dispute to open: whenever a shop says it delivered, the question is asked.

**The closest idea is backers voting on a project's money.** In [Pledgecamp](https://www.financemagnates.com/cryptocurrency/news/meet-pledgecamp-the-blockchain-platform-thats-coming-for-kickstarter/) (2020), part of a campaign's money was held, and most backers could vote to take it back. Here a few are picked at random and asked every time, in secret, about their own parcel.

**The catch:** a buyer can gain by saying no, because a refund is worth more to them than the shop being paid. So start with 40 orders or more. If ten of the 40 lie, an honest shop is still paid 96% of the time when everyone else answers, but only 31% when half of them stay silent. [How many liars it takes](docs/fake-buyers.md#when-buyers-lie).

Two things on Stellar make that hold up:

- **Nobody can steer the pick.** The contract checks [drand](https://drand.love)'s signature itself (BLS12-381, on chain), on a number that doesn't exist when the shop says "delivered".
- **Nobody can read a vote early.** Answers are encrypted to a later drand number, so a buyer answers once, without seeing how the others in their group did. Not even we can. If more buyers are asked, they can see how the first nine answered.

There's no admin key and no way to upgrade the contract.

### What it uses on Stellar

| Part of Stellar | What for |
|---|---|
| BLS12-381 functions in the contract | [drand.rs](contracts/preorder/src/drand.rs) checks drand's signature on chain, so the pick can't be made up |
| secp256r1 signatures in an account contract | [contracts/account](contracts/account/src/lib.rs): a person's fingerprint or face is the only key to their Stellar account. We wrote a small one, with no second key or recovery. [Signed on a real phone](https://stellar.expert/explorer/testnet/tx/16044ac80c43e198459cb44c481b23a9da6906bef9c259058eaf00392ec403b0). Real money needs an audited one: [what exists, and why we didn't use it](docs/our-own.md) |
| Signed permissions, with someone else paying the fee | [chain.ts](app/lib/chain.ts): a buyer signs their own order and answer without holding XLM. The app checks each permission is for that call and that payment only, before asking for a fingerprint |
| The Stellar asset contract | Orders, the held money, bonds and refunds work with any Stellar token. The app takes our practice dollar and [Circle's test USDC](docs/proof.md#paid-in-a-dollar-we-didnt-make) |
| Contract events and transaction history | [check.ts](app/lib/check.ts) works a finished preorder out again, and [payments.ts](app/lib/server/payments.ts) follows the shop's money |

## Check it yourself

| What we say | How to check |
|---|---|
| The live contract has the hash saved in this repo, every transaction we link went through, and the examples ended as we say | `cd app && npm install && npm run check` (about a minute, reads only) |
| The contracts do what's described | `stellar contract build && cargo test`: 60 tests. One plays 80 made-up preorders and accounts for every dollar |
| 39 ways to cheat are each covered by a test | `cd app && npm run attacks` (needs Rust). 27 are refused, 6 flagged to buyers, 6 limited some other way. [Each one, and the cheats nothing stops](attacks) |
| It works when every buyer is a separate account that signs its own order and answer (all ours) | [#231](https://asknine.vercel.app/p/231) and [#246](https://asknine.vercel.app/p/246): 40 accounts each. [#196](https://asknine.vercel.app/p/196) and [#195](https://asknine.vercel.app/p/195): 20 each, [every transaction linked](docs/proof.md). `npm run crowd` plays another |
| It works in a dollar we didn't make | [#215](https://asknine.vercel.app/p/215): 20 accounts of ours paid $50 each in Circle's test USDC, and the shop was paid. `npm run check testnet 215` works it out again, and `npm run dollars` plays another |

[AGENTS.md](AGENTS.md) has a command for every claim, and what each should print. [evidence](evidence/README.md) is the log of what we tested, what broke and what we fixed.

## Who it's for first

**The shop:** a small clothing label in Lagos that sells on Instagram and WhatsApp. It posts one design, takes 20 to 200 orders, then sews them all. People like the clothes, but strangers won't pay it in full yet. **The buyer** saw the post, wants the piece, and has never bought from that shop.

**Who could pay first:** people who already hold digital dollars, in Lagos or abroad. They can [send USDC from their own wallet](https://asknine.vercel.app/p/249), and shops can choose to be paid in it, on testnet today. Naira [needs work we haven't done](docs/market.md#what-real-money-needs).

**How many to offer:** 40 or more. [We played one](docs/proof.md#40-buyers-and-most-of-them-never-answer) where only 12 of 40 would reply and one of them lied, and the shop was still paid. The form starts there, going ahead at 30. The least is 20, the weakest size, which most of our examples use because it's quicker.

With Ask Nine every order is paid for before the shop cuts the fabric, and buyers can't back out while it sews. If you know each other, half now, half later is simpler.

**Which shop should pick the bond?** One with some savings and no name yet. It locks $300 to sell 20 pieces at $50, and gets $300 at the 20th order, so nothing extra for cloth. A shop that needs its buyers' money for cloth should pick no bond, and sell to people who know its work.

It doesn't suit one-off tailoring, which never reaches 20 orders of the same thing. [docs/market.md](docs/market.md) has the sources, how it compares with deposits, pay on delivery and escrow, the shop's cash at each step, and how it would earn (about 1.5% of what's released, not built).

## The weak point: fake buyers

A shop can order from itself with other accounts, and it costs almost nothing when it works. Nothing on chain can tell a fake buyer from a real one without identity checks, which we left out.

- **Fakes have to be a big share.** If half the real buyers answer, a shop that sent nothing and faked 40 of 200 orders is paid under 1% of the time, and with 80 about 31%. In a 40-order one, 10 fakes win 1% of the time, or 14% if only 3 in 10 answer. Small ones are weaker: 10 fakes of 20 win 68%. [All the odds](docs/fake-buyers.md#chance-a-cheat-is-paid), or [try to cheat it](https://asknine.vercel.app/cheat).
- **Buyers are warned.** The site follows the shop's payments three steps out and flags orders from accounts that money reached first. It can't see through an exchange or into a second wallet, so a clean result doesn't mean there are no fakes.
- **Losing costs the shop its bond,** if it put one up.

## Where it stands

Everything runs on Stellar's testnet, with practice money or Circle's test USDC. It isn't audited.

| | |
|---|---|
| Preorder contract | [`CA4HENZ23OL72QZ2B2WZJUNVG3HJCSSZPK6ZESA7UTKG7ODTS4BBNNWR`](https://stellar.expert/explorer/testnet/contract/CA4HENZ23OL72QZ2B2WZJUNVG3HJCSSZPK6ZESA7UTKG7ODTS4BBNNWR) |
| Practice contract | [`CCFPPNHBBCD452TYTEGJFIEPDZKPXCCTPNPZSXXEZPOTFLKUPNR6M6T4`](https://stellar.expert/explorer/testnet/contract/CCFPPNHBBCD452TYTEGJFIEPDZKPXCCTPNPZSXXEZPOTFLKUPNR6M6T4) |

**Working and live:** opening a preorder, ordering, sizes and addresses, updates, notifications, the draw, sealed answers, payment and refunds, for both sides. [What's been tried, and when](docs/status.md).

**Not there yet:**

- No real shop has used it. We played every buyer in the finished examples.
- Nobody has paid with naira. A Nigerian exchange lists naira to USDC on Stellar and back. We haven't tried it.
- A real phone has signed up, listed a preorder, ordered and got notifications. That account [answered](https://asknine.vercel.app/p/198) from a computer. Answers and photos by phone aren't tested yet.
- Email is built but not switched on.
- A throwaway test account in each browser pays Stellar's fees, about 5 XLM (around $0.60) for 20 orders. With real money the site would, out of its own fee. That isn't built.

## What it doesn't do

- **Without a bond, it doesn't cover the upfront part.** Once enough people order, that money is the shop's.
- **It doesn't judge quality, or cover one lost parcel.** Buyers are asked if it came, and most have to say it did.
- **Buyers can lie.** A false "no" can get them money back, all of it if there's a bond, and they keep the clothes. With 20 orders and everyone answering, seven liars usually stop an honest shop being paid. If half the others stay silent, five do. [The odds](docs/fake-buyers.md#when-buyers-lie).
- **Silence counts against the shop.** With fewer than seven answers buyers are refunded, bond included, even if everything came. If only 3 in 10 reply, a shop that delivered is paid 39% of the time with 20 orders, and 97% with 40.
- **Somebody has to be watching.** Any browser with the preorder open does each step when it's due, and our server does morning and evening. If only the shop looks, it could open just its fakes' answers and wait for the rest to be dropped. One other visitor stops that ([A09](attacks/README.md)).
- **Your fingerprint is the only key to your account.** If your phone doesn't sync its passkeys and you lose it, the account is gone, with any refund in it. Real money needs a second key.
- **Who was picked is public,** by buyer number and account. The app never shows the shop whose number is whose, but nothing on chain stops a shop that works it out from leaning on them.

The rest, with the detail on each, is in [docs/limits.md](docs/limits.md).

## See it

<table>
  <tr>
    <td width="50%"><img src="docs/images/preorder.png" alt="A preorder page with the price split, progress and the shop's terms" /><br/><sub><b>A preorder.</b> What goes to the shop now, and what's held.</sub></td>
    <td width="50%"><img src="docs/images/paid.png" alt="A preorder that ended with the shop paid" /><br/><sub><b>Paid.</b> The nine who were asked, the count, and where the money went.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/refunded.png" alt="A preorder that ended with buyers refunded" /><br/><sub><b>Refunded.</b> Each buyer gets the held money and a share of the shop's bond.</sub></td>
    <td width="50%"><img src="docs/images/draw.png" alt="The draw check, run in the browser" /><br/><sub><b>Check it yourself.</b> Your browser works the result out again.</sub></td>
  </tr>
</table>

## How to run

Open **https://asknine.vercel.app**. There's no wallet app to connect: your fingerprint opens a Stellar account of your own ([contracts/account](contracts/account/src/lib.rs)), and only you can sign with it. To run it yourself you need Node 22.15+ and no environment variables, because the contracts are already on Stellar:

```bash
git clone https://github.com/Don-Vicks/ask-nine && cd ask-nine
cd app && npm install && npm run dev    # then open http://localhost:3000
```

Or play whole preorders from the command line, in `app`. Their buyers sign with keys the script holds, not fingerprints ([more](docs/our-own.md#keys-in-the-test-runs)). `npm run check testnet <number>` works any result out again:

```bash
npm run crowd         # 20 separate accounts, and it came: the shop is paid
npm run crowd none    # 20 separate accounts, and nothing came: all refunded
npm run crowd quiet   # 40 separate accounts, and few ever reply
npm run crowd nobond  # 40 separate accounts, no bond, and nothing came: $35 back each
npm run play split    # the first nine are split: 12 more are asked
npm run fakes         # a shop orders from itself, and the check catches it
npm run dollars       # 20 separate accounts, paid in Circle's test USDC
```

The contract tests run from the top folder and need Rust, the `wasm32v1-none` target and the Stellar CLI.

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
| [tools/pick.py](tools/pick.py) | The pick written a third time, in plain Python, for the tests |

## Built with

Built from 17 December 2026 with Stellar smart contracts (soroban-sdk 26), Stellar passkey signatures, the Stellar asset contract, stellar-sdk, drand quicknet, noble-curves and Next.js. Written with Claude Code.

The example photos are from [Unsplash](https://unsplash.com), under its licence, and only appear on our own examples and pages ([lib/photos.ts](app/lib/photos.ts)). A real seller's preorder shows the seller's photo or a drawing. Palmgrove Studio is a made-up shop.

Made by Victor Shallangwa. MIT licence.
