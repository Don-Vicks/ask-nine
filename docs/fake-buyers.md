# Fake buyers

The short version is in the [README](../README.md#the-weak-point-fake-buyers).

This is the weak point, so here it is plainly. A seller can order from themselves with other accounts. It costs almost nothing, because if the cheat works the held money comes back to them, and the fakes can also fill the minimum.

What limits it:
- **Fakes have to be a big share.** The nine are drawn from every buyer, so a few fakes rarely land on the jury. To be paid for nothing, a seller needs a lot of them, and quiet buyers too. With 200 orders and only 3 in 10 real buyers answering, 40 fakes win 7.5% of the time. With half answering, 80 fakes win 31% ([the odds table](#chance-a-cheat-is-paid)).
- **One "no" round isn't the end.** Four to six yes votes brings in 12 more jurors, and seven answers is the least that can ever pay a seller.
- **Losing costs the seller.** With a bond, a seller who tries fakes and is refunded anyway pays every real buyer their share of it.
- **Silence is the real risk, so the app fights it.** Real preorders give buyers 1 to 7 days, the app puts the question in front of each picked buyer, and the seller gets a reminder to send to all buyers.

**The app warns buyers when the shop's money could have paid for orders.** Fake buyers need money, and the easy place to get it is the seller. On every preorder page the app follows each payment the seller made, then each payment those people made, three steps out, and flags any buyer that money reached before they ordered, if it adds up to at least a tenth of the price. If we can't tell which came first, it's flagged, and the page says so. Buyers see "3 of 9 orders came from accounts the shop's money reached" and the places, before they order and while the nine answer. `cd app && npm run fakes` plays it on the live site's network: the seller pays two accounts directly and one through an account in between, all three order, and the check flags exactly those three. The code is `app/lib/trail.ts`, with tests in `trail.test.ts`.

**Waiting a week doesn't hide it.** The network only keeps about 7 days of payments, so a check that reads the network can be beaten by funding the fakes early. The site keeps its own record instead: it reads every payment in the preorders' money as it happens (on every check, and every morning and evening) into its database, and follows the seller's money through that record. On the live site the record reaches back to 14 Dec, before this test money was made on 20 Dec, so it holds every payment of it. If the site went more than about 7 days without a check, the record would start again after the gap, and the page says from when. The code is `app/lib/server/payments.ts`; `payments.test.ts` funds a fake, lets the network forget, and checks it's still flagged.

**Going round through the market doesn't hide it either.** Money paid into the market isn't followed out of it, or every refund would look like a fake. So a shop could pay a helper, have the helper order from a preorder the fake account is selling, and let the market pay the fake. The check closes that: an account the shop's money reached that ordered from another preorder counts as paying that preorder's seller, if that preorder went ahead (when the market pays its seller). The account's last 400 orders are read, and if it has that many the page says the check wasn't complete. Buyers see these as "through an order in another preorder".

**Nor does paying fakes with a bond.** The contract allows a bond as big as the price. So a shop, or a helper it paid, could open a second preorder like that, let the fakes fill it, and give up: each fake gets back more than it paid, out of the shop's bond. The check looks at what each account the shop's money reached has sold, and if buyers were refunded more than the price, counts them as paid by that seller. An ordinary refund doesn't count, even with a bond: in the app a bond is the same as the upfront part, so a refunded buyer only gets back what they paid.

What it can't see: it only follows money *out of* the shop's account. If the shop's owner pays the fakes from a second wallet, nothing links the two and nothing is flagged. A shop that pays a fake back after it has ordered, or pays back a go-between who paid the fake first, isn't flagged either. The page does say how many buyers its money reached too late, because that could be a refund or a payback. Under a tenth of the price isn't mentioned at all. Money passed through an exchange, or through three or more accounts in between, isn't followed either. Nor is a shop paying its fakes in a different money from the one its preorder is in: each preorder is checked in its own, practice dollars or Circle's test USDC. In USDC the check stops at exchanges and other busy accounts (over 100 different people paid, or over 1,000 payments in a day or so). Otherwise it would accuse strangers who got their USDC from the same place. A shop could hide behind that, but the page says when the money went somewhere it can't follow, and paying a crowd later doesn't wipe a warning already found. On the test network anyone can get free practice money, so fakes there don't need the shop's money at all; with real money there's no free source. If our server doesn't answer, the browser reads the network's last 7 days itself, two steps out. It does that for practice dollars only: for USDC the page says it couldn't check. A clean result means nothing was found, not that there are no fakes.

What doesn't stop it:
- Nothing on chain can tell a fake buyer from a real one without identity checks, which we've left out on purpose.
- A bond doesn't stop a cheat that wins. Fakes still cost almost nothing when it works.

## Chance a cheat is paid

The seller delivers nothing, and some of the 200 buyers are fakes who say it came. How well the nine protect you depends on how many of the real buyers answer "no":

| Fake buyers | All answer | Half answer | 3 in 10 answer | Nobody answers |
|---|---|---|---|---|
| 20 | under 0.1% | under 0.1% | 0.3% | 15% |
| 40 | under 0.1% | 0.8% | 7.5% | 85% |
| 80 | 3% | 31% | 71% | nearly always |
| 100 | 13% | 65% | 93% | nearly always |

Most first preorders will be small, so here's the same thing when half of the real buyers answer:

| Share that are fake | 20 buyers | 50 buyers | 100 buyers | 200 buyers |
|---|---|---|---|---|
| 1 in 5 | under 0.1% | 0.3% | 0.6% | 0.8% |
| 35% | 7% | 15% | 16% | 17% |
| Half | 68% | 68% | 66% | 65% |

And with 40 orders, where the form starts:

| Fake buyers | All answer | Half answer | 3 in 10 answer |
|---|---|---|---|
| 5 | never | under 0.1% | 0.1% |
| 7 | under 0.1% | under 0.1% | 2% |
| 10 | under 0.1% | 1% | 14% |
| 14 | 0.4% | 10% | 56% |
| 20 | 8% | 70% | 97% |

With 20 orders and only 3 in 10 answering, 5 fakes win 9% of the time, 7 win 46% and 10 win 96%. `node --experimental-strip-types scripts/odds.ts`, in `app`, plays every table here out again in about a minute.

## Small preorders and silence

Small preorders are easier to cheat: 7 fakes of 20 win 7% of the time when half the rest answer. The rules are in [odds.ts](../app/lib/odds.ts), and **Try to cheat it** (`/cheat`) runs them in front of you.

Silence hurts honest sellers too. If everything came but only 3 in 10 of the people asked reply, a seller with 20 buyers is paid 39% of the time, with 30 buyers 84%, and with 40 buyers 97%. So the form starts at 40 places and goes ahead at 30, real preorders give people days to answer, and the app gives the seller a reminder to send to everyone.

## When buyers lie

The other way round: the shop sent everything, and some buyers say theirs never came. They have a reason to. A refund gives them the held part back, and with a full bond all of it, and they keep the clothes. Lying costs nothing. Anyone can look up which account said no, but nothing shows it was a lie.

One person can hold several places. The contract gives one place to each account, not to each person, and an account is free to open.

How often an honest shop is paid with 20 orders:

| Buyers who lie | All the others answer | 7 in 10 of the others | Half of the others |
|---|---|---|---|
| None | always | nearly always | 94% |
| 3 | always | nearly always | 93% |
| 4 | always | 98% | 62% |
| 5 | always | 76% | 21% |
| 7 | 27% | 9% | 2% |
| 10 | 3% | 0.5% | under 0.1% |

And with 40, the size we suggest:

| Buyers who lie | All the others answer | 7 in 10 of the others | Half of the others |
|---|---|---|---|
| 5 | always | nearly always | 99% |
| 7 | nearly always | nearly always | 84% |
| 10 | 96% | 73% | 31% |
| 13 | 72% | 31% | 8% |

With more orders it takes more of them. If everyone answers, the shop is still paid 99% of the time when 10 of 50 lie, and 97% when 40 of 200 do.

What limits it: no buyer knows if they'll be asked, one lie alone changes nothing, and it only pays if enough strangers tell the same lie at the same time. What doesn't: a group that agrees to lie beforehand, or one person with seven accounts. A shop is safer with more orders, with buyers it knows, and with more of them answering. **Try to cheat it** (`/cheat`) plays this too, under "Real buyers".
