# Who it's for, and the evidence

The short version is in the [README](../README.md#who-its-for-first).

## Small clothing labels in Lagos first

**The shop** posts one design on Instagram and WhatsApp, takes 20 to 200 orders, then sews them all. **The buyer** saw the post, wants the piece, and has never bought from that shop.

Why them:

- **Selling this way isn't new to them.** Zikoko's list of Nigerian brands that sell out describes limited runs, drops and pieces made to order ([Zikoko](https://www.zikoko.com/pop/nigerian-fashion-brands-sell-out/)). Those labels are already trusted. Ask Nine is for the ones that aren't yet.
- **It fits the rules.** A preorder needs at least 20 orders for the same thing and a day when orders close.
- **Cloth and sewing come before the money does,** so a part of the price up front helps.

Who it doesn't suit: one-off tailoring and furniture, which never reach 20 orders of the same thing, and resellers of imported goods, who usually have to pay their supplier more than the half we allow up front. That last point is our reading, not a measured figure.

Over half of Nigerian small businesses surveyed by the GSMA sell only through Facebook, Instagram and WhatsApp ([GSMA, October 2023](https://www.gsma.com/mobilefordevelopment/resources/webinar-e-commerce-in-nigeria-unleashing-the-opportunity-for-msmes/)). Both ways of paying fail them today:

- **Pay first, and buyers get burned.** Fact-checkers at Dubawa found vendors who take full payment, then block the buyer. Nigeria had the most posts on X about such marketplace scams, and Instagram was the platform those Nigerian posts named most ([Dubawa, August 2025](https://dubawa.org/fake-sellers-real-losses-how-marketplace-sellers-scam-nigerians-through-declutter-groups/)). In November 2026 Lagos's consumer agency told residents they can report tailors who collect clothes to sew and don't deliver them as agreed. That was about customers' own cloth, not prepaid orders ([MSME Africa, November 2026](https://msmeafricaonline.com/lagos-residents-can-now-report-tailors-plumbers-mechanics-over-poor-services-see-complaint-channels/)).
- **Pay on delivery, and sellers get burned.** At a Lagos Business School forum, Konga's COO said pay-on-delivery doesn't work in Nigeria, because buyers may not have the money on the day ([Nairametrics, June 2025](https://nairametrics.com/2025/06/10/pay-on-delivery-hurting-nigerias-e-commerce-growth-stakeholders-warn/)). Yet that is what a zonal official of the federal consumer regulator, the FCCPC, advised buyers to prefer ([Guardian Nigeria](https://guardian.ng/?p=2952171)): a made-to-order shop can't afford to work that way.

Ask Nine is the middle: every order is paid for before the seller makes anything, and the buyers as a group decide whether the seller gets the rest. Buyers can't back out while the shop sews. We haven't run it with a real shop yet.

## Beyond Lagos

Anywhere people pay for something that doesn't exist yet has the same problem. Kickstarter's own commissioned study found about 9% of funded projects never delivered ([Mollick, Wharton, 2015](https://repository.upenn.edu/mgmt_papers/210); [Fast Company](https://www.fastcompany.com/3055140/how-often-do-kickstarter-projects-fail-to-deliver)). With Ask Nine, the held part never goes to the shop unless enough of the buyers asked say it came. Otherwise it goes back to buyers.

## How buyers would pay for real

Buyers pay in a dollar token on Stellar. On the test network the app gives out practice money. For real use, a Lagos buyer needs a way from naira to that token, and **we couldn't confirm a Stellar service that does this for Nigeria today**. Onafriq announced a Stellar USDC link for African payouts in December 2026, with first transactions planned for around March or April 2027. It's for cashing out, so it wouldn't help a buyer pay in ([BrandSpur, 16 Dec 2026](https://brandspurng.com/2026/12/16/onafriq-stellar-usdc-cash-out-nigeria/)). The demand is there: Nigeria ranks 3rd in Chainalysis's 2026 crypto adoption index ([Chainalysis](https://www.chainalysis.com/blog/2026-global-crypto-adoption-index/)), and the IMF puts it at about 60% of sub-Saharan Africa's stablecoin inflows since 2019 ([IMF, June 2026](https://www.imf.org/en/news/articles/2026/06/16/stablecoins-in-nigeria)). Ask Nine works with any Stellar token, so it can take whichever dollar or naira token gets a working on-ramp first.

## How it would make money

Not built yet. The plan is a small fee on the money released to the shop, around 1.5%, and nothing on refunds, so Ask Nine only earns when buyers say their orders came. On 20 pieces at $50, $700 is released and the fee is $10.50. Stellar's own fees come out of that: running the whole preorder took about 5 XLM, around $0.60, on the test network.

## What makes it hard for small shops

A preorder needs at least 20 places, and at least 7 of the picked buyers must answer. A shop with a handful of customers can't use it yet, and a shop whose buyers don't reply is paid less often (see [Chance a cheat is paid](fake-buyers.md#chance-a-cheat-is-paid)). Both numbers are fixed in the contract.

The bond asks a lot of a small label too. It's locked when the preorder opens, for every place, and in the app it's as much as the upfront part: a shop selling 20 at $50 puts up $300, then gets $300 when the 20th person orders. It's back where it started until buyers confirm. So the app doesn't pick for them: the shop chooses a bond or no bond, and sees what cash it has either way. With no bond, buyers see that the upfront part isn't covered.

Here's that shop's money at each step, 20 pieces at $50. It's worked out from the rules, not from a real shop:

| | With the bond | Without it |
|---|---|---|
| Opens the preorder | Puts up $300 | Nothing |
| The 20th person orders | Gets $300 | Gets $300 |
| Has to buy cloth, compared with the day before it opened | $0 | $300 |
| Buyers say it came | Gets $1,000: the $700 held and its $300 back | Gets $700 |
| It never delivers | Loses its $300; buyers get all $50 back | Keeps $300; buyers get $35 back |

So the bond is for a shop that has some savings and no name yet. What it buys isn't cash: it's 20 orders already paid in full before any cloth is cut, from people who've never heard of the shop and can see they'd get everything back. A shop that needs its buyers' money to buy the cloth should choose no bond, and rely on its record or on people who know it.
