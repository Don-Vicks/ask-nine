# Evidence

What was checked, when, and what it found. Newest first. Every entry links to something you can open or run.

## 23 December 2026

### Back on testnet, with the examples played again

- The live app moved back to testnet, so the app, the examples and the proof are in one place. Why: [docs/networks.md](../docs/networks.md).
- Preorders [#22](https://asknine.vercel.app/p/22) (9 of 9 yes, paid), [#21](https://asknine.vercel.app/p/21) (0 of 9, every buyer refunded $50), [#20](https://asknine.vercel.app/p/20) (5 of 9, then 15 of 21, paid) and [#24](https://asknine.vercel.app/p/24) (a shop ordering from itself: three fakes, all flagged). Every transaction is in the [README](../README.md#every-step-of-the-three-examples-on-stellar), including the one that sends the refunds.
- `/watch` plays the first three back. `npm run replays 22 21 20` reads them from Stellar into `app/lib/replays.json`; nothing in it is typed by hand.
- **Found while playing them:** one run stopped because Stellar's testnet server answered "queue full; retry later". The app now waits and asks again (`lib/chain.test.ts`).
- Preorder numbers in the entries below, up to 22 December, belong to futurenet.

### Notifications

- A buyer can tap **Notify me if I'm picked**. The site sends the notification itself through the browser's own service. The message is empty, so that service learns nothing about the order.
- Tested in real Chrome against the running app: a buyer signed up with a passkey (a simulated one), ordered from preorder #23 on testnet and turned notifications on. A notification signed by our server code reached Chrome through Google's service in 2.3 seconds. Not tested yet: a real phone, and an iPhone's Home Screen.

### Money in, money out

- A new contract test plays 80 made-up preorders with random sizes, prices, bonds, answers and endings: `cargo test money_in_equals_money_out`. After each step the contract holds exactly what it owes, and nothing once everyone's paid. It found no bugs.

### Another independent review

Three AI reviewers, each given only the repo and the live site. What they found, and what we did:

| Found | What we did |
|---|---|
| "Pay part now" was wrong: buyers pay it all when they order, and most of it is held | The headline is now "Pay now. Most of it waits until it comes." |
| My orders promised a late buyer only the held part, when they'd get the bond too | Fixed in `lib/words.ts` |
| The refund link showed the count, not the money moving | The table links both |
| The odds for lying buyers were for a different case than the text said | Worked out again: 28%, not 41% |
| The odds were only shown for 200 buyers | Added 20, 50 and 100 |
| The copy said a shop couldn't know whose word to buy, but the picked accounts are public | It now says a shop could try to win them over, and nothing on Stellar stops that |
| Nobody could tell a buyer they'd been picked | Notifications |

Still open: no outside shop has used it.

### The live examples, played again for a clothing shop (on futurenet)

- The examples on the live site were a rain jacket. They're now an Ankara two-piece from Palmgrove Studio, a made-up Lagos label, to match who Ask Nine is for first. Same contract, same prices.
- Preorders [#34](https://asknine.vercel.app/p/34) (9 of 9 yes, paid), [#32](https://asknine.vercel.app/p/32) (0 of 9, every buyer refunded $50), [#33](https://asknine.vercel.app/p/33) (split, so 12 more were asked) and [#31](https://asknine.vercel.app/p/31) (a shop ordering from itself: places 4, 5 and 6 of 9 flagged, the third through an account in between).
- Testnet's three proof preorders weren't replayed. They still say rain jacket, and `npm run check` still works them out.

### One of drand's sites was down

- `api.drand.sh` stopped answering: it took a request and returned an error 17 seconds later. The app asked it first and gave it 6 seconds each time, so every draw and every check was slow. `npm run check` took 72 seconds.
- The app now asks all three of drand's addresses at once and takes the first answer that passes the signature check. The same command took 10 seconds, with `api.drand.sh` still down. The test is `a random number site that never answers, or lies, doesn't hold up the others`.

### Testnet's storage price, checked again

- Simulated only, nothing sent. Opening a preorder on testnet costs about 1.44 XLM again, and adding a practice buyer 1.14. The same two cost 0.37 and 0.21 on futurenet.
- The price turns steep when testnet's stored data passes its limit, 11 GB today. It held about 7.7 GB and had grown by about 0.1 GB in the last three hours, so at that pace it gets there in days. The live site stayed on futurenet until that evening: see [docs/networks.md](../docs/networks.md).

### The fake-buyers example, with a longer window

- Preorder [#4](https://asknine.vercel.app/p/4) stops taking orders on 25 December, so `npm run fakes` now opens its preorder for 60 days and was played again on the live site's network: [#11](https://asknine.vercel.app/p/11). It flagged places 4, 5 and 6 of 9, the third through an account in between, and nobody else.

## 22 December 2026

### The live site moved to futurenet

- **What broke:** while recording the demo, opening a preorder on the live site failed. Testnet wanted about 610 XLM to store it, and a transaction's fee field can't hold more than about 429. Uploading the preorder contract again would have cost 3,285 XLM, and 6,947 an hour or so later. The same upload cost 2.07 XLM on futurenet.
- **What we did:** put the same built files on futurenet and pointed the live site there. The contracts didn't change: `preorder` is `f1990586…8956` and `practice` is `cb413a4a…ce66` on both networks. Addresses are in [Where it runs](../README.md#where-it-runs).
- **Testnet still checks out:** `cd app && npm run check` reads the README's three examples from testnet and works them out again. Every random number, pick, sealed answer and count matched.
- **On futurenet:** the three endings and the fakes demo were played again. Preorders [#1](https://asknine.vercel.app/p/1) (paid), [#2](https://asknine.vercel.app/p/2) (refunded), [#3](https://asknine.vercel.app/p/3) (split, then paid) and [#4](https://asknine.vercel.app/p/4) (three fakes, flagged).
- **The fakes check, live:** `curl https://asknine.vercel.app/api/preorders/4/trail` returns places 4, 5 and 6, the third through an account in between. Preorder #1, with honest practice buyers, flags none.
- **On the live site, in a browser:** opened a preorder as a seller (#6), and ordered from a practice one as a buyer (#5).

Entries below this one are from when the live site was on testnet, so their preorder numbers belong to the testnet contract.

## 21 December 2026

### The fake-buyer check, on the live site, from its own record of payments

- The site now keeps every payment in the preorders' money in its database, read from Stellar as it happens. On the live site the record starts on 14 Dec 2026.
- Preorder #6 was the fakes demo (`npm run fakes`; #4 on the live site now): the seller paid two accounts directly and a third through an account in between, and all three ordered beside six real buyers. The live check flagged exactly places #4, #5 and #6, the third "through 1 other account".
- Preorder #1, with 20 honest practice buyers, flagged none.

### Attack suite

- 41 ways to cheat, each with what happens and the test that checks it: [attacks](../attacks). 30 are refused outright; the fake-buyer ones are only flagged to buyers, and the table says so. `cd app && npm run attacks` runs them, and CI on every push.
- Writing it found one thing worth knowing. A drand signature with one bit changed is refused by the network's own BLS12-381 check ("point not on curve") before the contract's own check gets to it. The draw still fails and nothing moves, so it's safe, but the error is the network's, not `BadRandomNumber`. The test `a_forged_random_number_is_refused` checks that the draw fails and the preorder is unchanged.

### First real phone

- A seller signed up with a fingerprint on a real phone and listed preorder #12 ("Wool Scarf") on the live site. No photo was added, so photo upload from a phone is still untested.

### The live site's database

- Neon Postgres, connected 21 Dec. `curl https://asknine.vercel.app/api/ready` returns `{"store":true,...}`.
- The store code (`postgresStore`) was run against the real database with the same checks as the file store, including 10 counts and 8 claims at the same moment (exactly one claim wins). `DATABASE_URL=… npm test` runs that test.
- Email is off: no email service is set up.

### Independent reviews

Each review was done by a separate AI model given only the repo and the live site, asked to judge it strictly against the hackathon's criteria and to list overclaims with file and line. What they found, and what we did:

| Found | Fixed in |
|---|---|
| The headline promised money back, but the upfront part isn't covered without a bond | 43cb081, 49a59a4 |
| Copy implied the bond is always there, called the upfront part "small", and skipped the 4–6 yes case | 43cb081, 49a59a4 |
| Stock photos showed on real sellers' preorders, and the example shop wasn't labelled | 8b29983, 16ff53e, 1a9cad1 |
| If the session secret was missing, the database password became the key for saved addresses | 91bfdd2 |
| The Postgres store had no tests | 91bfdd2 |
| The fake-buyer check only saw 7 days and two steps | 3cf6dd8 |
| The attack table counted warnings and odds as "stopped" | relabelled: each row says what happens |
| Two buyer screens skipped the 4–6 yes case, and one promised all money back | fixed in the buyer screen and /try |
| A shop could route money to a fake through our own market | the check now follows orders through the market, with a test |
| A test cited a Python copy of the pick that wasn't in the repo | added tools/pick.py; the tests run it |
| The market route read only an account's newest 20 orders, counted orders in refunded preorders, and a check that stopped early didn't say so | reads every order, counts only preorders that went ahead, and the page says when the record is still catching up |
| No real phone had been tried | 6b32fcf (one phone; photo and buying from a phone still untested) |

Still open from the reviews: no outside shop has used it, and no email has been sent.

## 20 December 2026

- The three examples in the README were played end to end on the test network, with a transaction link for every step: paid, refunded with the bond shared, and a split vote that asked 12 more. See [Every step of the three examples](../README.md#every-step-of-the-three-examples-on-stellar).
