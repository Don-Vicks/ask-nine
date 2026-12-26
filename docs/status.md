# What's built, and what's been tried

The short version is in the [README](../README.md#where-it-stands).

| Part | State |
|---|---|
| Contracts | On testnet since 20 December 2026. 60 tests, one of which plays 80 made-up preorders and checks that every dollar in comes out again |
| App | Every screen works against a Stellar test network. 225 tests (one more runs against a real database when given one), including who each private page on the server refuses |
| Running a shop | Since 24 Dec: sizes and what they measure, who pays for delivery, prices typed in naira, a count of each size to cut, a list to tick off as parcels go out, a spreadsheet, and updates for buyers with a photo. A buyer can say theirs has come, or hasn't yet, before anyone is asked. The list goes by name, never by buyer number, so it can't show who was picked. It opens once every buyer has given an address, or an hour after orders close. To see it with made-up buyers, [open a practice shop](https://asknine.vercel.app/sell?practice), send in the buyers, then tap **Sizes and addresses** |
| Attacks | 39 ways to cheat, each with a test: 27 refused outright, 6 only flagged to buyers, 2 refunded, 1 costs the bond, 1 settles anyway, 1 down to odds, 1 stopped only if somebody's watching. `cd app && npm run attacks` runs them, and CI on every push. See [attacks](../attacks) |
| All three endings | Played on testnet, twice with 20 separate accounts and twice with 40, once with most of them silent and once with no bond: [every step](proof.md). `npm run check` works them out again from what's on Stellar |
| In a dollar we didn't make | 25 Dec: a whole preorder in Circle's test USDC, 20 accounts of ours, ending with the shop paid. [Every step](proof.md#paid-in-a-dollar-we-didnt-make). Buyers can also pay in it in the app, on [#249](https://asknine.vercel.app/p/249), and since 26 Dec a shop can choose it when it opens a preorder, and anyone can send theirs to another wallet ([the first, on the live site](https://stellar.expert/explorer/testnet/tx/149979ea5a1d8ce160c8c6654f7aed68c017a4591916b76bb678abde0e611211)) |
| Photos, descriptions and delivery addresses | On the live site since 21 Dec, in a Neon Postgres database. No real seller has saved one there yet |
| Notifications | A shop hears when people order, when it goes ahead, when orders close, when the addresses are ready, before it's due, and when it's paid. A buyer hears when it goes ahead, when theirs is sent, when the shop posts an update, if they're picked, and how it ends. The site sends them itself, sealed so only that browser can read them. Tested in real Chrome on 24 Dec and on one real phone on 25 Dec. An iPhone needs the site on its Home Screen first |
| Both sides in one place | [For shops](https://asknine.vercel.app/shop) says how selling works, and becomes **My shop** once you've opened a preorder: the money paid and held, and what each one needs next. In practice, a switch shows your phone or the shop's |
| Email when you're picked, paid or refunded | Built, but there's no email service set up, so no real email has been sent |
| Real phones | 21 Dec: signed up with a fingerprint on a real phone and listed a preorder from it on the live site. 25 Dec: ordered from [#198](https://asknine.vercel.app/p/198) on a real phone, and its notifications arrived. Answering, and adding a photo, from a phone aren't tested yet |
| Test orders | 23 and 24 Dec: 49 orders from separate accounts, all ours, in Chrome and on an iPhone simulator. [Every transaction, and what broke](../evidence/README.md#test-orders-on-testnet-one-transaction-each) |
| The live site | On testnet, with practice money or Circle's test USDC. Our server also looks at every preorder that's safe to buy, morning and evening, and does any step that's due |
| Warning when orders came from accounts the seller's money reached | Live, from the site's own record of payments. `npm run fakes` plays it. [What it can't see](fake-buyers.md) |
| Real money | No. Not audited. [What it needs](market.md#what-real-money-needs) |
