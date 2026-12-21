# Evidence

What was checked, when, and what it found. Newest first. Every entry links to something you can open or run.

## 21 December 2026

### The fake-buyer check, on the live site, from its own record of payments

- The site now keeps every payment in the preorders' money in its database, read from Stellar as it happens. On the live site the record starts on 14 Dec 2026.
- [Preorder #6](https://asknine.vercel.app/p/6) is the fakes demo (`npm run fakes`): the seller paid two accounts directly and a third through an account in between, and all three ordered beside six real buyers. The live check flags exactly places #4, #5 and #6, the third "through 1 other account".
- To see it yourself: `curl https://asknine.vercel.app/api/preorders/6/trail` returns the three flagged places, `"depth":3` and `"kept":true`.
- [Preorder #1](https://asknine.vercel.app/p/1), with 20 honest practice buyers, flags none.

### Attack suite

- 41 ways to cheat, each with what happens and the test that checks it: [attacks](../attacks). 30 are refused outright; the fake-buyer ones are only flagged to buyers, and the table says so. `cd app && npm run attacks` runs them, and CI on every push.
- Writing it found one thing worth knowing. A drand signature with one bit changed is refused by the network's own BLS12-381 check ("point not on curve") before the contract's own check gets to it. The draw still fails and nothing moves, so it's safe, but the error is the network's, not `BadRandomNumber`. The test `a_forged_random_number_is_refused` checks that the draw fails and the preorder is unchanged.

### First real phone

- A seller signed up with a fingerprint on a real phone and listed [preorder #12](https://asknine.vercel.app/p/12) ("Wool Scarf") on the live site. No photo was added, so photo upload from a phone is still untested.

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
