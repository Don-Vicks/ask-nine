# Attacks

Every way we know to cheat Ask Nine, what happens when someone tries, and the test that checks it. One command runs them all:

```bash
cd app && npm run attacks
```

It runs each test by name (the contracts with `cargo test`, the app with `node --test`), prints what happens to each attack, and fails if any test fails. CI runs it on every push. The list is [attacks.json](attacks.json).

What happens is one of:

- **Refused**: the contract or the app won't do it. Nothing moves.
- **Refunded**: it fails, and buyers take back the held part. The upfront part comes back only if the shop put up a bond.
- **Bond only**: costs the shop its bond, if it put one up. Without a bond, nothing stops it.
- **Flagged**: buyers see a warning before they order. The flagged orders still count if picked: nothing on chain can tell a fake buyer from a real one.
- **Unlikely**: it can work, and the odds are in [docs/fake-buyers.md](../docs/fake-buyers.md#chance-a-cheat-is-paid).
- **Watched**: it works only if nobody else opens the page, and our server doesn't look, for a whole extra answering time.
- **Settles anyway**: it can't hold the result up for ever.

Not on this list because nothing stops them, see the README under [What it doesn't do](../README.md#what-it-doesnt-do):

- Funding fake buyers from a second wallet. The money check only follows money out of the shop's own account.
- Paying fake buyers back after they've ordered, or paying back a go-between who paid them first. The page says how many buyers the shop's money reached too late, but doesn't call them fakes.
- Saying it's delivered weeks early, when buyers aren't looking. The app tells buyers how early it is.
- Funding fake buyers through an exchange, or through three or more accounts in between. The money check can't follow that.
- Paying fake buyers in a different money from the one the preorder takes, straight or through a preorder's bond. Each preorder is checked only in its own.
- On the test network, fakes can use the free practice money and need nothing from the shop at all. With real money there's no free source.
- A shop skipping the app and giving buyers a minute to answer. The contract allows that; the app won't let anyone buy from a preorder with less than a day.
- Real buyers lying, or staying silent. One person can hold several places by ordering from several accounts. [What it takes](../docs/fake-buyers.md#when-buyers-lie).
- A shop that sent nothing getting its bond back, if nobody at all opens the page or checks for two weeks after it says "delivered" ([why](../docs/bond.md)).
- A shop bribing or pressuring the picked buyers after the draw. Their places and Stellar accounts are public, and a buyer can prove how they voted.

<!-- table -->
| # | Who | Tries to | What happens | How | Test |
|---|---|---|---|---|---|
| A01 | Shop | Orders from its own shop to get a vote | **Refused** | The contract refuses the seller's own order, and gives each account one place | `one_place_each_and_none_for_the_seller` |
| A02 | Shop | Funds fake buyers straight from its account | **Flagged** | The money check flags every buyer the shop paid a tenth of the price or more before they ordered. Buyers see the warning before they order; the flagged orders still count if picked | `a buyer the seller paid directly is flagged` |
| A03 | Shop | Funds fake buyers through a go-between account | **Flagged** | The money check follows two steps in the browser. Buyers see the warning before they order; the flagged orders still count if picked | `a buyer paid through one account in between is flagged, with that account` |
| A04 | Shop | Funds fake buyers through two go-betweens | **Flagged** | The site's own record of payments follows three steps. Buyers see the warning before they order; the flagged orders still count if picked | `the browser stops at two steps; the site's own record follows three, and no further` |
| A05 | Shop | Funds fakes a week early, so the network has forgotten the payment | **Flagged** | The site keeps every payment from the day its record started (live: 14 Dec), not just the network's 7 days. Buyers see the warning before they order; the flagged orders still count if picked | `the record keeps payments the network has forgotten` |
| A06 | Shop | Routes money in a loop back through itself to confuse the check | **Flagged** | Loops are followed once and the fake is still found. Buyers see the warning before they order; the flagged orders still count if picked | `a loop back through the seller doesn't hide anyone or run forever` |
| A07 | Shop | Pays its fakes through our own market: a helper orders from a preorder the fake sells, or the fakes are refunded with a bond bigger than the upfront part | **Flagged** | An order in a preorder that went ahead counts as paying that preorder's seller, and a refund bigger than the price counts as its seller paying the buyer. An ordinary refund doesn't. Buyers see the warning; the flagged orders still count if picked | `money sent round through the market to a fake seller is still followed`<br>`fakes paid through a refund bigger than their price are followed, and ordinary refunds aren't` |
| A08 | Shop | Fills 80 of 200 places with fakes and hopes they're picked | **Unlikely** | With everyone answering, 80 fakes of 200 are paid about 1.5 to 4% of the time. With half answering it is about 30%: see the odds table in docs/fake-buyers.md | `80 fake buyers of 200 rarely win when everyone answers` |
| A09 | Shop | Opens only its fakes' yes answers, and waits for the real ones to be dropped | **Watched** | Answers nobody opens are dropped after a second answering time. Anyone can open the rest, and one person is enough: every browser on the page does it, and our server looks morning and evening at every preorder the app lets people buy from, starting with those about to have answers dropped. If nobody at all looks in that time, or it's lost in a big enough crowd of decoys, it works | `leaving_out_the_real_answers_fails_if_one_person_opens_them`<br>`every preorder is followed, not just ones with something saved here`<br>`a hundred decoys can't crowd out a preorder whose real answers are about to be dropped` |
| A10 | Shop | Gets paid before enough people have ordered | **Refused** | Nothing goes to the shop until the preorder reaches its minimum; the held part waits for 7 yes | `the_seller_gets_nothing_until_enough_people_order` |
| A11 | Shop | Says delivered while orders are still open, or after the deadline | **Refused** | The contract refuses both | `delivered_needs_orders_closed_and_enough_of_them` |
| A12 | Shop | Says delivered after the extra time has run out | **Refused** | Refused with TooLate; buyers can then take the held part back | `delivered_is_refused_once_the_extra_time_is_up` |
| A13 | Shop | Never delivers and walks away | **Refunded** | After the deadline every buyer takes back the held part. The upfront part is lost unless the shop put up a bond, which buyers then share | `never_delivered_gives_the_locked_part_back` |
| A14 | Shop | Gives up after it was paid upfront, to keep the upfront money | **Bond only** | If the shop put up a bond, giving up after going ahead costs it the bond. Without one, it keeps the upfront part | `not_delivering_or_giving_up_after_going_ahead_costs_the_bond` |
| A15 | Shop | Pays with a token that delivers less than it says | **Refused** | The contract checks what actually arrived | `a_token_that_delivers_less_than_it_says_is_refused` |
| A16 | Shop | Offers terms that take more than half upfront, or impossible dates | **Refused** | Refused when the preorder is made | `bad_offers_are_refused` |
| A17 | Anyone | Hands in a forged random number to choose the nine | **Refused** | One bit changed in drand's signature and the draw fails; nothing moves | `a_forged_random_number_is_refused` |
| A18 | Anyone | Hands in a real random number from a different round | **Refused** | Only the round fixed when the shop said delivered is accepted | `refuses_the_random_number_from_another_round` |
| A19 | Anyone | Draws before the round exists, when its number could be guessed | **Refused** | The round is in the future when it's fixed; earlier numbers are refused | `the_draw_waits_for_a_number_that_does_not_exist_yet` |
| A20 | Anyone | Draws again for a better nine | **Refused** | One draw per group; the pick can't be redone | `the_nine_cannot_be_drawn_again_for_a_better_pick` |
| A21 | Buyer | Answers without being picked | **Refused** | Only people being asked can answer | `only_people_being_asked_can_answer` |
| A22 | Buyer | Copies another juror's sealed answer | **Refused** | Each answer is bound to its buyer and salt; a copy opens to nothing | `a_copied_answer_is_useless` |
| A23 | Anyone | Reads answers before asking closes, to vote last | **Refused** | Answers are sealed to a drand round that doesn't exist yet, and the contract won't open them early | `answers_stay_shut_until_asking_closes`<br>`a sealed message opens with its own round and no other` |
| A24 | Anyone | Tampers with a sealed answer | **Refused** | A tampered answer opens as silence | `answers open after closing, and tampering makes them silence` |
| A25 | Buyer | Answers for an earlier group after it closed | **Refused** | Too late is refused | `an_answer_from_an_earlier_group_is_too_late` |
| A26 | Buyers | Stay silent to stall the result | **Settles anyway** | Silent ones are replaced; after eight groups it settles | `silent_buyers_are_replaced_by_new_ones`<br>`asking_stops_after_eight_groups` |
| A27 | Anyone | Holds the money hostage by never handing in the random number | **Refunded** | After 14 days the preorder can be called off and everyone refunded | `money_is_not_stuck_if_the_random_number_never_comes` |
| A28 | Buyer | Takes a refund twice, or before it's due | **Refused** | Refused | `nobody_is_refunded_twice_or_before_time` |
| A29 | Anyone | Blocks refunds, with an account that can't receive or by sending them in a way that's bound to fail | **Refused** | One blocked buyer doesn't stop the others. What couldn't be delivered is kept for its owner, and our server and their browser send it on | `a_blocked_buyer_does_not_stop_the_others`<br>`a refund the contract couldn't deliver is found and sent on` |
| A30 | Anyone | Reopens a finished preorder | **Refused** | Every action is refused once it's paid or refunded | `a_finished_preorder_cannot_be_reopened` |
| A31 | Anyone | Calls the shop's or a buyer's actions for them | **Refused** | Each action needs the right person's signature | `each_action_needs_the_right_person` |
| A32 | Shop | Moves money between its own preorders | **Refused** | Each preorder's money is kept apart | `preorders_do_not_touch_each_others_money` |
| A33 | Anyone | Reuses a fingerprint signature for a different action | **Refused** | A passkey signature is bound to one action | `a_passkey_used_for_one_action_does_not_allow_another` |
| A34 | Anyone | Signs with someone else's passkey | **Refused** | Refused | `someone_elses_passkey_is_refused` |
| A35 | Anyone | Hides a different action elsewhere in the signed data | **Refused** | Refused | `the_action_cannot_be_hidden_elsewhere_in_the_data` |
| A36 | Anyone | Uses a passkey without the phone checking the person | **Refused** | Refused unless the phone verified the user | `the_phone_must_have_checked_the_person` |
| A37 | Anyone | Changes a sign-in token to become someone else | **Refused** | Tokens are signed; a changed one is refused | `a session token works for a month, and can't be changed` |
| A38 | Anyone | Replays a fingerprint from another site or message, or a copied sign-in | **Refused** | Counts only on this site, for this message. Each sign-in works once, and not after signing out | `a fingerprint counts only on this site, for this message`<br>`a copied sign-in can't be used again, and a new fingerprint always can` |
| A39 | Someone with the database | Reads buyers' delivery addresses | **Refused** | Addresses are encrypted with a key the database never sees | `what's locked away opens only with the secret, in its own place` |
<!-- /table -->
