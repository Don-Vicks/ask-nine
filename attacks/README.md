# Attacks

Every way we know to cheat Ask Nine, and the test that shows it's stopped. One command runs them all:

```bash
cd app && npm run attacks
```

It runs each test by name (the contracts with `cargo test`, the app with `node --test`) and prints `STOPPED` or `NOT CHECKED` for each. It fails if any attack isn't stopped. CI runs it on every push. The list is [attacks.json](attacks.json).

What isn't here, because it isn't stopped, is in the README under [What it doesn't do](../README.md#what-it-doesnt-do). The biggest is a shop that funds fake buyers through an exchange: the money check can't follow money through one.

<!-- table -->
| # | Who | Tries to | Stopped by | Test |
|---|---|---|---|---|
| A01 | Shop | Orders from its own shop to get a vote | The contract refuses the seller's own order, and one place per buyer | `one_place_each_and_none_for_the_seller` |
| A02 | Shop | Funds fake buyers straight from its account | The money check flags every buyer the shop paid | `a buyer the seller paid directly is flagged` |
| A03 | Shop | Funds fake buyers through a go-between account | The money check follows two steps in the browser | `a buyer paid through one account in between is flagged, with that account` |
| A04 | Shop | Funds fake buyers through two go-betweens | The site's own record of payments follows three steps | `the browser stops at two steps; the site's own record follows three, and no further` |
| A05 | Shop | Funds fakes a week early, so the network has forgotten the payment | The site keeps every payment from the day its record started (live: 14 Dec), not just the network's 7 days | `the record keeps payments the network has forgotten` |
| A06 | Shop | Routes money in a loop back through itself to confuse the check | Loops are followed once and the fake is still found | `a loop back through the seller doesn't hide anyone or run forever` |
| A07 | Shop | Fills 80 of 200 places with fakes and hopes they're picked | The odds: with everyone answering, 80 fakes of 200 rarely win | `80 fake buyers of 200 rarely win when everyone answers` |
| A08 | Shop | Gets paid before enough people have ordered | Nothing goes to the shop until the preorder reaches its minimum; the held part waits for 7 yes | `the_seller_gets_nothing_until_enough_people_order` |
| A09 | Shop | Says delivered while orders are still open, or after the deadline | The contract refuses both | `delivered_needs_orders_closed_and_enough_of_them` |
| A10 | Shop | Says delivered after the extra time has run out | Refused with TooLate; buyers can then take the held part back | `delivered_is_refused_once_the_extra_time_is_up` |
| A11 | Shop | Never delivers and walks away | After the deadline every buyer takes back the held part (and shares the bond, if one was put up) | `never_delivered_gives_the_locked_part_back` |
| A12 | Shop | Gives up after it was paid upfront, to keep the upfront money | Giving up after going ahead costs the shop its bond | `not_delivering_or_giving_up_after_going_ahead_costs_the_bond` |
| A13 | Shop | Pays with a token that delivers less than it says | The contract checks what actually arrived | `a_token_that_delivers_less_than_it_says_is_refused` |
| A14 | Shop | Offers terms that take more than half upfront, or impossible dates | Refused when the preorder is made | `bad_offers_are_refused` |
| A15 | Anyone | Hands in a forged random number to choose the nine | One bit changed in drand's signature and the draw fails; nothing moves | `a_forged_random_number_is_refused` |
| A16 | Anyone | Hands in a real random number from a different round | Only the round fixed when the shop said delivered is accepted | `refuses_the_random_number_from_another_round` |
| A17 | Anyone | Draws before the round exists, when its number could be guessed | The round is in the future when it's fixed; earlier numbers are refused | `the_draw_waits_for_a_number_that_does_not_exist_yet` |
| A18 | Anyone | Draws again for a better nine | One draw per group; the pick can't be redone | `the_nine_cannot_be_drawn_again_for_a_better_pick` |
| A19 | Anyone | Claims the pick was rigged after the fact | Anyone can re-run it: the browser, a separate Python copy and the contract pick the same nine | `the_pick_matches_one_worked_out_separately` |
| A20 | Buyer | Answers without being picked | Only people being asked can answer | `only_people_being_asked_can_answer` |
| A21 | Buyer | Copies another juror's sealed answer | Each answer is bound to its buyer and salt; a copy opens to nothing | `a_copied_answer_is_useless` |
| A22 | Anyone | Reads answers before asking closes, to vote last | Answers are sealed to a future drand round and stay shut | `answers_stay_shut_until_asking_closes` |
| A23 | Anyone | Tampers with a sealed answer | A tampered answer opens as silence | `answers open after closing, and tampering makes them silence` |
| A24 | Buyer | Answers for an earlier group after it closed | Too late is refused | `an_answer_from_an_earlier_group_is_too_late` |
| A25 | Buyers | Stay silent to stall the result | Silent ones are replaced; after eight groups it settles | `silent_buyers_are_replaced_by_new_ones` |
| A26 | Anyone | Holds the money hostage by never handing in the random number | After 14 days the preorder can be called off and everyone refunded | `money_is_not_stuck_if_the_random_number_never_comes` |
| A27 | Buyer | Takes a refund twice, or before it's due | Refused | `nobody_is_refunded_twice_or_before_time` |
| A28 | Buyer | Blocks everyone's refund with an account that can't receive | One blocked buyer doesn't stop the others | `a_blocked_buyer_does_not_stop_the_others` |
| A29 | Anyone | Reopens a finished preorder | Every action is refused once it's paid or refunded | `a_finished_preorder_cannot_be_reopened` |
| A30 | Anyone | Calls the shop's or a buyer's actions for them | Each action needs the right person's signature | `each_action_needs_the_right_person` |
| A31 | Shop | Moves money between its own preorders | Each preorder's money is kept apart | `preorders_do_not_touch_each_others_money` |
| A32 | Anyone | Reuses a fingerprint signature for a different action | A passkey signature is bound to one action | `a_passkey_used_for_one_action_does_not_allow_another` |
| A33 | Anyone | Signs with someone else's passkey | Refused | `someone_elses_passkey_is_refused` |
| A34 | Anyone | Hides a different action elsewhere in the signed data | Refused | `the_action_cannot_be_hidden_elsewhere_in_the_data` |
| A35 | Anyone | Uses a passkey without the phone checking the person | Refused unless the phone verified the user | `the_phone_must_have_checked_the_person` |
| A36 | Anyone | Changes a sign-in token to become someone else | Tokens are signed; a changed one is refused | `a session token works for a month, and can't be changed` |
| A37 | Anyone | Replays a fingerprint from another site or message | Counts only on this site, for this message | `a fingerprint counts only on this site, for this message` |
| A38 | Someone with the database | Reads buyers' delivery addresses | Addresses are encrypted with a key the database never sees | `what's locked away opens only with the secret, in its own place` |
| A39 | Anyone | Smuggles SQL in through a stored value | Every value is sent as a parameter, never as SQL | `Postgres is sent one transaction, with values as parameters, and its errors don't repeat what was sent` |
| A40 | Shop | Uploads a photo that isn't one, or leaks where it was taken | Checked as a real image; location data is stripped | `photos have to be real, and lose where they were taken` |
<!-- /table -->
