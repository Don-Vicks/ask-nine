extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, EnvTestConfig, IssuerFlags, Ledger},
    token::StellarAssetClient,
    vec, String,
};
use std::vec::Vec as StdVec;

const PRICE: i128 = 500;
const UPFRONT: i128 = 150;
const LOCKED: i128 = PRICE - UPFRONT;
const ANSWER_SECS: u64 = 1200;
/// The longest Stellar keeps an entry without it being renewed: 180 days of
/// ledgers, 5 seconds each.
const MAX_TTL: u32 = 3_110_400;

/// Real random numbers from drand quicknet, an hour apart: round, signature
/// (uncompressed), and the random number drand published for it.
const BEACONS: [(u64, &str, &str); 10] = [
    (
        20000000,
        "16892582a33552a7b67ba44ef09c3ccd535bbebe760c93ecf45be8958d0c0f06390c6d19d7bf492eb806af7eef6b125c0a37c6379b6195ff2eecdcd2c96be15f7660c663d1263b1ae5da70b6f1052bcddd07e01e6cad165d3ef383334c0ff765",
        "f39c98df5525968e6622e0c63edb3d1f9c5607cf780db78abdded36e4b3dba95",
    ),
    (
        20001200,
        "01dbddc43c5f98bea7ae6926b37a9f46968f6cca976d7c26093527272b074cf32c9704bc007dce02b97003c36c2b4cd20968d601370a919d5cc5a2f245dbe977099f124416bd044add27b91490bd5cceff60e4414504ce95ce0c7504a6cb0098",
        "7646c9936bc90e79b4fb313fcf2680a73339b8e809c0d62e6115e7ea3a0bc4c5",
    ),
    (
        20002400,
        "01b3d109e347fdb0152f86d6d4255a0f503ce1481d918627efed3351642c9840b5ab78b7d47e18b58421450a5430a574026077dddf544827b3768a89e212bb81fce6a02af82efe3b9fbcf8380e59e9de85a8aeb93b3b56423de5afafaed9df30",
        "252b3497e3fc6575c25614c449fee1613b52a24e7f1bedfc3e7083e1ed59c829",
    ),
    (
        20003600,
        "06a54471497593ec927bf6bb5b81079af6866c084b0e0b646d0c3fc7d35c529f03137a812d1c4abba451cac4fea31ec2086d241a2a976c5c474eacaac88e70bd559811add0c6f99af111530c741539c8d4fed69def58d099386eb36dc5394bbe",
        "2fa19a2c8e5184e64a966f7a1af9b2c0fae5fa19ec08d30163a41db24428e533",
    ),
    (
        20004800,
        "0c512f03aac4674c55796640920764b1e360cb9f6c3338a9e824cc0c9250998f7819e16d0f11de1686ddce90a18f6cff172954ae5718da7e675cb99455d49c38337dad7038aa1c8124a0040e5533aee9e3e35455309927b5fe0b9cb1ba12c44a",
        "223546e324a600ea57e0542d946bef84e8f9f14620fd1c6ef66aaa0c1be5ef66",
    ),
    (
        20006000,
        "0135f71b5147d330ffa1e19171ba68fe35e87b853d9c12680f986070158847870b73e47ed78c9ed64614b18a95433f8c023bd41335df334305f887a63da0833ee86866c04ca06ecb46bbcf7b75338c075fd71865dc73002ce71d9e2d25dd13c2",
        "d5e823042c8cf48dfc38f128a3631c721bc421fa6642823560894b4d20a2dbe6",
    ),
    (
        20007200,
        "033ed3f7f309b11095042a21655382000ea28b7d6e33caaba42b251275321976bb734b5497340394aff63ae114d8c8af100442281d29c3ea5d23d63556c885a5e1bef155289c83dfb987dc515c72db49793b9affba5e139638f9f4716ff501bf",
        "240fcb8819040eaac85b9fb30e113c70ce1f0e5f6335427ab0daac88174b0dd8",
    ),
    (
        20008400,
        "1074d838f97d0c6a5b216f396894e671a3565f75f0e369a31e65393c08db05091d435c87abb2ba9884446a379e397ea603e41f96259b7b2ea66ac23c065fcb3fcdedcc3256f05fd79abf445efbedacaaff047412ed39102bde8826550d8f3d7a",
        "d2f07d7042096a3edbe06512e98dcceca388f41a63a6772ad08fa77a433df286",
    ),
    (
        20009600,
        "01bab86f78676b573820a8c490da75570113babe5d4e498740aa57f1905a31cc826999df05084452a27bfa9d49e997850b846369fc476c23983328200ba0dcd4e86fc9f826006788d8769b57456d5a4ca0739d57634b33f70db924212b028aa2",
        "acbac790815b439325fa0a5766a0af74ebaab4a639a8502bb73265c7aae92b87",
    ),
    (
        20010800,
        "06e7b5e931be4a3ff97e706e8cd9a2779525caab84b5db28c85fe9b54fdf6a2c5839ee5eb7208acc5129ae191a77f3a211a73defdccb933fa1e3ad79f1ba73b5b6dc27dd38433f8aa2c8b28a0c3bee0d983a7c2104dbdd640b67c571861c7296",
        "21755fa190231a0e2ac782be5d71ee0e4d8824d59f704bd0d2bce6c442d54f3d",
    ),
];

fn hex<const N: usize>(env: &Env, s: &str) -> BytesN<N> {
    let mut out = [0u8; N];
    for (i, b) in out.iter_mut().enumerate() {
        *b = u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap();
    }
    BytesN::from_array(env, &out)
}

struct World {
    env: Env,
    id: Address,
    token: Address,
    seller: Address,
    p: u64,
    buyers: StdVec<Address>,
}

impl World {
    fn new(places: u32, minimum: u32) -> World {
        World::with(Env::default(), places, minimum)
    }

    fn with(env: Env, places: u32, minimum: u32) -> World {
        env.cost_estimate().disable_resource_limits();
        let id = env.register(PreorderContract, ());
        World::start(env, id, places, minimum)
    }

    /// The contract as it's built for Stellar, held to the real network's
    /// limits. Run `stellar contract build` first.
    fn built(places: u32, minimum: u32) -> World {
        let path = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../target/wasm32v1-none/release/preorder.wasm"
        );
        let wasm = std::fs::read(path).expect("run `stellar contract build` first");
        let env = Env::default();
        env.ledger().set_max_entry_ttl(MAX_TTL);
        let id = env.register(wasm.as_slice(), ());
        World::start(env, id, places, minimum)
    }

    fn start(env: Env, id: Address, places: u32, minimum: u32) -> World {
        env.mock_all_auths();
        let asset = env.register_stellar_asset_contract_v2(Address::generate(&env));
        asset.issuer().set_flag(IssuerFlags::RevocableFlag);
        let mut w = World {
            id,
            token: asset.address(),
            seller: Address::generate(&env),
            p: 0,
            buyers: StdVec::new(),
            env,
        };
        w.at(first_draw() - 30 * DAY);
        w.p = w.client().create(&w.terms(places, minimum));
        w
    }

    fn terms(&self, places: u32, minimum: u32) -> Terms {
        Terms {
            seller: self.seller.clone(),
            token: self.token.clone(),
            item: String::from_str(&self.env, "Harbour rain jacket"),
            shop: String::from_str(&self.env, "Northgate Goods"),
            price: PRICE,
            upfront: UPFRONT,
            bond: 0,
            places,
            minimum,
            order_by: first_draw() - 20 * DAY,
            deliver_by: first_draw() + DAY,
            grace: 14 * DAY,
            answer_secs: ANSWER_SECS,
        }
    }

    /// A second preorder from the same seller, with a bond for each place.
    fn bonded(places: u32, minimum: u32, bond: i128) -> World {
        let mut w = World::new(places, minimum);
        StellarAssetClient::new(&w.env, &w.token).mint(&w.seller, &(bond * places as i128));
        let mut t = w.terms(places, minimum);
        t.bond = bond;
        w.p = w.client().create(&t);
        w
    }

    /// Everyone has ordered.
    fn sold(places: u32) -> World {
        let mut w = World::new(places, MIN_PLACES);
        w.order_many(places);
        w
    }

    /// Delivered, and the first group is being asked.
    fn asking(places: u32) -> World {
        let w = World::sold(places);
        w.deliver();
        w.draw();
        w
    }

    fn client(&self) -> PreorderContractClient<'_> {
        PreorderContractClient::new(&self.env, &self.id)
    }

    fn at(&self, time: u64) {
        self.env.ledger().set_timestamp(time);
    }

    fn get(&self) -> Preorder {
        self.client().get_preorder(&self.p).unwrap()
    }

    fn balance(&self, who: &Address) -> i128 {
        TokenClient::new(&self.env, &self.token).balance(who)
    }

    fn held(&self) -> i128 {
        self.balance(&self.id)
    }

    fn rich(&self) -> Address {
        let a = Address::generate(&self.env);
        StellarAssetClient::new(&self.env, &self.token).mint(&a, &PRICE);
        a
    }

    fn order(&mut self) -> u32 {
        let buyer = self.rich();
        let place = self.client().order(&self.p, &buyer);
        self.buyers.push(buyer);
        place
    }

    fn order_many(&mut self, n: u32) {
        for _ in 0..n {
            self.order();
        }
    }

    fn deliver(&self) {
        self.at(first_draw() - DRAW_DELAY);
        self.client().delivered(&self.p);
    }

    /// Hands in the real random number for the round the contract asked for.
    fn draw(&self) -> Vec<u32> {
        let round = self.get().round;
        let b = BEACONS.iter().find(|b| b.0 == round).expect("no beacon");
        self.at(drand::time_of(round));
        self.client().draw(&self.p, &hex(&self.env, b.1))
    }

    fn batch(&self) -> Vec<u32> {
        self.client()
            .get_batch(&self.p, &self.get().batches)
            .unwrap()
            .places
    }

    fn salt(&self, place: u32) -> BytesN<32> {
        BytesN::from_array(&self.env, &[place as u8; 32])
    }

    fn answer(&self, place: u32, came: bool) {
        let c = self.env.as_contract(&self.id, || {
            commitment(&self.env, self.p, place, came, &self.salt(place))
        });
        let buyer = &self.buyers[place as usize - 1];
        self.client()
            .answer(&self.p, buyer, &c, &Bytes::from_array(&self.env, &[1; 160]));
    }

    fn opened(&self, place: u32, came: bool) -> Opened {
        Opened {
            place,
            came,
            salt: self.salt(place),
        }
    }

    /// The current group answers: this many yes, this many no, the rest silent.
    /// Then asking closes, the answers are opened, and they're counted.
    fn reply(&self, yes: u32, no: u32) -> Status {
        let batch = self.batch();
        let mut list = vec![&self.env];
        for (i, place) in batch.iter().enumerate() {
            let i = i as u32;
            if i < yes + no {
                self.answer(place, i < yes);
                list.push_back(self.opened(place, i < yes));
            }
        }
        // Lands the next draw, if there is one, on the next saved beacon.
        let n = self.get().batches as usize;
        self.at(drand::time_of(BEACONS[n].0) - DRAW_DELAY);
        self.client().open(&self.p, &list);
        self.client().settle(&self.p)
    }

    fn refund_all(&self) {
        let n = self.get().orders;
        let mut from = 1;
        while from <= n {
            let mut list = vec![&self.env];
            for place in from..=n.min(from + MAX_REFUNDS_PER_CALL - 1) {
                list.push_back(place);
            }
            self.client().refund(&self.p, &list);
            from += MAX_REFUNDS_PER_CALL;
        }
    }
}

fn first_draw() -> u64 {
    drand::time_of(BEACONS[0].0)
}

/// Asserts that a call is refused with this exact error.
macro_rules! refused {
    ($call:expr, $error:expr) => {
        match $call {
            Err(Ok(e)) => assert_eq!(e, $error.into()),
            other => panic!("expected {:?}, got {:?}", $error, other.is_ok()),
        }
    };
}

// --- The random number ---

#[test]
fn accepts_real_random_numbers_and_matches_what_drand_shows() {
    for (round, signature, randomness) in BEACONS {
        let env = Env::default();
        let got = drand::randomness(&env, round, &hex(&env, signature));
        assert_eq!(got, Some(hex(&env, randomness)));
    }
}

#[test]
fn refuses_the_random_number_from_another_round() {
    let env = Env::default();
    let signature = hex(&env, BEACONS[1].1);
    assert_eq!(drand::randomness(&env, BEACONS[0].0, &signature), None);
    assert_eq!(drand::randomness(&env, BEACONS[1].0 + 1, &signature), None);
}

#[test]
fn rounds_come_out_at_or_after_the_time_asked_for() {
    let t = drand::time_of(500);
    assert_eq!(drand::round_at(t), 500);
    assert_eq!(drand::round_at(t + 1), 501);
    assert_eq!(drand::round_at(t + 3), 501);
}

#[test]
fn the_draw_waits_for_a_number_that_does_not_exist_yet() {
    let w = World::sold(20);
    w.deliver();
    let p = w.get();
    assert_eq!(p.status, Status::Drawing);
    assert!(drand::time_of(p.round) >= w.env.ledger().timestamp() + DRAW_DELAY);
    refused!(
        w.client().try_draw(&w.p, &hex(&w.env, BEACONS[1].1)),
        Error::BadRandomNumber
    );
    w.draw();
    assert_eq!(w.get().status, Status::Asking);
    let batch = w.client().get_batch(&w.p, &1).unwrap();
    assert_eq!(batch.randomness, hex(&w.env, BEACONS[0].2));
}

#[test]
fn a_forged_random_number_is_refused() {
    // One bit changed anywhere in drand's signature, and the draw is refused. A changed
    // signature is no longer a point on the curve, so the network's own BLS check stops
    // it before the contract's does: the call fails either way and nothing moves.
    let w = World::sold(20);
    w.deliver();
    let round = w.get().round;
    let real = BEACONS.iter().find(|b| b.0 == round).unwrap().1;
    w.at(drand::time_of(round));
    for at in [0usize, 47, 48, 95] {
        let mut bytes = hex::<96>(&w.env, real).to_array();
        bytes[at] ^= 1;
        let forged = BytesN::from_array(&w.env, &bytes);
        assert!(w.client().try_draw(&w.p, &forged).is_err());
        assert_eq!(w.get().status, Status::Drawing);
        assert_eq!(w.get().batches, 0);
    }
}

#[test]
fn the_nine_cannot_be_drawn_again_for_a_better_pick() {
    // Whoever hands in the number, the pick is fixed, and it can't be handed in twice.
    let w = World::sold(20);
    w.deliver();
    let picked = w.draw();
    let round = BEACONS[0].0;
    refused!(
        w.client().try_draw(
            &w.p,
            &hex(&w.env, BEACONS.iter().find(|b| b.0 == round).unwrap().1)
        ),
        Error::WrongStatus
    );
    assert_eq!(w.batch(), picked);
}

// --- The pick ---

#[test]
fn the_pick_matches_one_worked_out_separately() {
    // Expected values came from tools/pick.py, a Python copy of the rule. The app's
    // rules.test.ts checks the browser's pick against that script for random seeds.
    let env = Env::default();
    let seed = BytesN::from_array(&env, &[42; 32]);
    let first = pick(&env, &seed, 200, &vec![&env], 9);
    assert_eq!(first, vec![&env, 156, 158, 10, 6, 151, 25, 180, 101, 39]);
    let more = pick(&env, &seed, 200, &first, 12);
    assert_eq!(
        more,
        vec![&env, 199, 118, 162, 117, 160, 123, 11, 161, 116, 163, 146, 136]
    );
}

#[test]
fn every_place_is_equally_likely() {
    let env = Env::default();
    env.cost_estimate().budget().reset_unlimited();
    let mut counts = [0u32; 21];
    for n in 0..2000u32 {
        let seed = env
            .crypto()
            .sha256(&Bytes::from_array(&env, &n.to_be_bytes()));
        for place in pick(&env, &seed.into(), 20, &vec![&env], 9).iter() {
            counts[place as usize] += 1;
        }
    }
    // 900 expected each, with a standard deviation of 22.
    assert_eq!(counts[0], 0);
    assert!(
        counts[1..].iter().all(|c| (790..=1010).contains(c)),
        "{counts:?}"
    );
}

#[test]
fn nobody_is_asked_twice() {
    let w = World::asking(30);
    w.reply(0, 0);
    w.draw();
    w.reply(0, 0);
    w.draw();
    let mut asked: StdVec<u32> = w.get().asked.iter().collect();
    assert_eq!(asked.len(), 27);
    asked.sort();
    asked.dedup();
    assert_eq!(asked.len(), 27);
    assert!(asked.iter().all(|p| (1..=30).contains(p)));
}

// --- Ordering ---

#[test]
fn the_seller_gets_nothing_until_enough_people_order() {
    let mut w = World::new(40, 25);
    w.order_many(24);
    assert_eq!(w.balance(&w.seller), 0);
    assert_eq!(w.held(), 24 * PRICE);
    assert_eq!(w.order(), 25);
    assert_eq!(w.balance(&w.seller), 25 * UPFRONT);
    w.order();
    assert_eq!(w.balance(&w.seller), 26 * UPFRONT);
    assert_eq!(w.held(), 26 * LOCKED);
}

#[test]
fn orders_stop_when_sold_out_or_on_the_last_day() {
    let mut w = World::sold(20);
    let late = w.rich();
    refused!(w.client().try_order(&w.p, &late), Error::SoldOut);
    w = World::new(21, 20);
    w.order_many(20);
    w.at(w.get().terms.order_by);
    let late = w.rich();
    refused!(w.client().try_order(&w.p, &late), Error::OrdersClosed);
}

#[test]
fn one_place_each_and_none_for_the_seller() {
    let mut w = World::new(20, 20);
    w.order();
    let buyer = w.buyers[0].clone();
    StellarAssetClient::new(&w.env, &w.token).mint(&buyer, &PRICE);
    StellarAssetClient::new(&w.env, &w.token).mint(&w.seller, &PRICE);
    refused!(w.client().try_order(&w.p, &buyer), Error::AlreadyOrdered);
    refused!(w.client().try_order(&w.p, &w.seller), Error::AlreadyOrdered);
    assert_eq!(w.client().get_place_of(&w.p, &buyer), Some(1));
}

#[test]
fn a_buyer_without_the_money_gets_no_place() {
    let w = World::new(20, 20);
    let poor = Address::generate(&w.env);
    assert!(w.client().try_order(&w.p, &poor).is_err());
    assert_eq!(w.get().orders, 0);
    assert_eq!(w.client().get_place_of(&w.p, &poor), None);
}

#[test]
fn bad_offers_are_refused() {
    let w = World::new(20, 20);
    let good = w.terms(20, 20);
    let now = w.env.ledger().timestamp();
    let check = |change: &dyn Fn(&mut Terms), error: Error| {
        let mut t = good.clone();
        change(&mut t);
        refused!(w.client().try_create(&t), error);
    };
    check(&|t| t.price = 0, Error::BadTerms);
    check(&|t| t.price = i128::MAX, Error::BadTerms);
    check(&|t| t.upfront = -1, Error::BadTerms);
    check(&|t| t.upfront = PRICE / 2 + 1, Error::BadTerms);
    check(&|t| t.bond = -1, Error::BadTerms);
    check(&|t| t.bond = PRICE + 1, Error::BadTerms);
    check(&|t| t.places = 19, Error::BadTerms);
    check(&|t| t.places = 201, Error::BadTerms);
    check(&|t| t.minimum = 19, Error::BadTerms);
    check(&|t| t.minimum = 21, Error::BadTerms);
    check(&|t| t.answer_secs = 59, Error::BadTerms);
    check(&|t| t.answer_secs = MAX_ANSWER_SECS + 1, Error::BadTerms);
    check(&|t| t.item = String::from_str(&w.env, ""), Error::BadTerms);
    check(
        &|t| t.shop = String::from_bytes(&w.env, &[b'a'; 65]),
        Error::BadTerms,
    );
    check(&|t| t.order_by = now, Error::BadDates);
    check(&|t| t.order_by = now + MAX_SALE + 1, Error::BadDates);
    check(&|t| t.deliver_by = t.order_by, Error::BadDates);
    check(
        &|t| t.deliver_by = t.order_by + MAX_DELIVERY + 1,
        Error::BadDates,
    );
    check(&|t| t.grace = MAX_GRACE + 1, Error::BadDates);
    w.client().create(&good);
}

// --- Delivered ---

#[test]
fn delivered_needs_orders_closed_and_enough_of_them() {
    let mut w = World::new(40, 25);
    w.order_many(24);
    refused!(w.client().try_delivered(&w.p), Error::StillTakingOrders);
    w.at(w.get().terms.order_by);
    refused!(w.client().try_delivered(&w.p), Error::NotGoingAhead);

    let mut w = World::new(40, 25);
    w.order_many(25);
    refused!(w.client().try_delivered(&w.p), Error::StillTakingOrders);
    w.at(w.get().terms.order_by);
    w.client().delivered(&w.p);
    refused!(w.client().try_delivered(&w.p), Error::WrongStatus);
}

#[test]
fn delivered_is_refused_once_the_extra_time_is_up() {
    let w = World::sold(20);
    let t = w.get().terms;
    w.at(t.deliver_by + t.grace);
    refused!(w.client().try_delivered(&w.p), Error::TooLate);
    w.at(t.deliver_by + t.grace - 1);
    w.client().delivered(&w.p);
}

// --- Who wins ---

#[test]
fn seven_yes_pays_the_seller_everything_locked() {
    for yes in 7..=9 {
        let w = World::asking(40);
        assert_eq!(w.reply(yes, 9 - yes), Status::Paid);
        assert_eq!(w.balance(&w.seller), 40 * PRICE);
        assert_eq!(w.held(), 0);
    }
}

#[test]
fn three_yes_or_fewer_refunds_every_buyer() {
    for yes in 0..=3 {
        let w = World::asking(40);
        assert_eq!(w.reply(yes, 9 - yes), Status::Refunded);
        w.refund_all();
        assert!(w.buyers.iter().all(|b| w.balance(b) == LOCKED));
        assert_eq!(w.balance(&w.seller), 40 * UPFRONT);
        assert_eq!(w.held(), 0);
    }
}

#[test]
fn a_split_asks_twelve_more_and_fourteen_of_21_decides() {
    for first in 4..=6 {
        for (total, end) in [(13, Status::Refunded), (14, Status::Paid)] {
            let w = World::asking(40);
            assert_eq!(w.reply(first, 9 - first), Status::Drawing);
            assert_eq!(w.draw().len(), 12);
            let yes = total - first;
            assert_eq!(w.reply(yes, 12 - yes), end);
        }
    }
}

#[test]
fn silent_buyers_are_replaced_by_new_ones() {
    let w = World::asking(40);
    assert_eq!(w.reply(5, 0), Status::Drawing);
    assert_eq!(w.draw().len(), 4);
    assert_eq!(w.reply(2, 1), Status::Drawing);
    assert_eq!(w.draw().len(), 1);
    assert_eq!(w.reply(0, 1), Status::Paid);
    assert_eq!((w.get().yes, w.get().no), (7, 2));
}

#[test]
fn when_everyone_has_been_asked_two_in_three_answers_decides() {
    for (yes, no, end) in [
        (5, 2, Status::Paid),
        (4, 3, Status::Refunded),
        (7, 0, Status::Paid),
        (6, 0, Status::Refunded), // too few answers to pay on
        (0, 0, Status::Refunded),
    ] {
        let w = World::asking(20);
        assert_eq!(w.reply(yes, no), Status::Drawing);
        loop {
            w.draw();
            let status = w.reply(0, 0);
            if status != Status::Drawing {
                assert_eq!(status, end);
                break;
            }
        }
        assert_eq!(w.get().asked.len(), 20);
    }
}

#[test]
fn asking_stops_after_eight_groups() {
    let w = World::asking(200);
    assert_eq!(w.reply(7, 0), Status::Drawing);
    for _ in 2..MAX_BATCHES {
        w.draw();
        assert_eq!(w.reply(0, 0), Status::Drawing);
    }
    w.draw();
    assert_eq!(w.reply(0, 0), Status::Paid);
    assert_eq!(w.get().batches, MAX_BATCHES);
}

#[test]
fn a_few_yes_answers_and_silence_refunds_every_buyer() {
    let w = World::asking(200);
    // One yes from each of the first six groups, and nobody else answers.
    for group in 1..MAX_BATCHES {
        assert_eq!(w.reply((group <= 6) as u32, 0), Status::Drawing);
        w.draw();
    }
    assert_eq!(w.reply(0, 0), Status::Refunded);
    assert_eq!((w.get().yes, w.get().no), (MIN_ANSWERS - 1, 0));
    w.refund_all();
    assert!(w.buyers.iter().all(|b| w.balance(b) == LOCKED));
    assert_eq!(w.held(), 0);
}

// --- Answers ---

#[test]
fn only_people_being_asked_can_answer() {
    let w = World::asking(40);
    let batch = w.batch();
    let other = (1..=40).find(|p| !batch.contains(p)).unwrap();
    let c = BytesN::from_array(&w.env, &[0; 32]);
    let sealed = Bytes::new(&w.env);
    let try_as = |who: &Address| w.client().try_answer(&w.p, who, &c, &sealed);
    refused!(try_as(&w.buyers[other as usize - 1]), Error::NotAsked);
    refused!(try_as(&w.seller), Error::NotABuyer);
    let first = batch.get_unchecked(0);
    let big = Bytes::from_slice(&w.env, &[0; MAX_SEALED as usize + 1]);
    refused!(
        w.client()
            .try_answer(&w.p, &w.buyers[first as usize - 1], &c, &big),
        Error::TooMany
    );
    w.at(w.get().closes);
    refused!(try_as(&w.buyers[first as usize - 1]), Error::AskingClosed);
}

#[test]
fn an_answer_can_be_changed_and_only_the_last_one_counts() {
    let w = World::asking(40);
    let place = w.batch().get_unchecked(0);
    w.answer(place, false);
    w.answer(place, true);
    assert_eq!(w.get().sealed, 1);
    w.at(w.get().closes);
    let one = |came| vec![&w.env, w.opened(place, came)];
    refused!(w.client().try_open(&w.p, &one(false)), Error::BadAnswer);
    w.client().open(&w.p, &one(true));
    assert_eq!((w.get().yes, w.get().no, w.get().sealed), (1, 0, 0));
    refused!(w.client().try_open(&w.p, &one(true)), Error::AlreadyOpened);
}

#[test]
fn answers_stay_shut_until_asking_closes() {
    let w = World::asking(40);
    let place = w.batch().get_unchecked(0);
    w.answer(place, true);
    let list = vec![&w.env, w.opened(place, true)];
    w.at(w.get().closes - 1);
    refused!(w.client().try_open(&w.p, &list), Error::StillAsking);
    refused!(w.client().try_settle(&w.p), Error::StillAsking);
    w.at(w.get().closes);
    w.client().open(&w.p, &list);
}

#[test]
fn a_copied_answer_is_useless() {
    let w = World::asking(40);
    let (a, b) = (w.batch().get_unchecked(0), w.batch().get_unchecked(1));
    w.answer(a, true);
    let copied = w.client().get_answer(&w.p, &a).unwrap().commitment;
    let buyer = &w.buyers[b as usize - 1];
    w.client().answer(&w.p, buyer, &copied, &Bytes::new(&w.env));
    w.at(w.get().closes);
    let mut stolen = w.opened(a, true);
    stolen.place = b;
    refused!(
        w.client().try_open(&w.p, &vec![&w.env, stolen]),
        Error::BadAnswer
    );
}

#[test]
fn counting_waits_for_unopened_answers_but_not_for_ever() {
    let w = World::asking(40);
    let place = w.batch().get_unchecked(0);
    w.answer(place, true);
    let closes = w.get().closes;
    w.at(closes + ANSWER_SECS - 1);
    refused!(w.client().try_settle(&w.p), Error::AnswersStillSealed);
    w.at(closes + ANSWER_SECS);
    assert_eq!(w.client().settle(&w.p), Status::Drawing);
    assert_eq!(w.get().yes, 0);
}

/// A shop with three fakes picked opens their answers and leaves the six real ones shut.
#[test]
fn leaving_out_the_real_answers_fails_if_one_person_opens_them() {
    for watched in [false, true] {
        let w = World::asking(40);
        let places = w.batch();
        let mut shops = vec![&w.env];
        let mut real = vec![&w.env];
        for (i, place) in places.iter().enumerate() {
            let fake = i < 3;
            w.answer(place, fake);
            if fake { &mut shops } else { &mut real }.push_back(w.opened(place, fake));
        }
        let closes = w.get().closes;
        w.at(closes);
        w.client().open(&w.p, &shops);
        refused!(w.client().try_settle(&w.p), Error::AnswersStillSealed);
        if watched {
            // Anyone can: it takes no signature.
            w.client().open(&w.p, &real);
            assert_eq!(w.client().settle(&w.p), Status::Refunded);
        } else {
            // Nobody looked for a whole extra answering time, so six others get asked instead.
            w.at(closes + ANSWER_SECS);
            assert_eq!(w.client().settle(&w.p), Status::Drawing);
            assert_eq!((w.get().yes, w.get().no), (3, 0));
        }
    }
}

#[test]
fn an_answer_from_an_earlier_group_is_too_late() {
    let w = World::asking(40);
    let place = w.batch().get_unchecked(0);
    w.answer(place, true);
    w.at(drand::time_of(BEACONS[1].0) - DRAW_DELAY);
    w.client().settle(&w.p);
    w.draw();
    w.at(w.get().closes);
    refused!(
        w.client()
            .try_open(&w.p, &vec![&w.env, w.opened(place, true)]),
        Error::NotAsked
    );
}

// --- Money back ---

#[test]
fn too_few_orders_gives_everything_back() {
    let mut w = World::new(40, 25);
    w.order_many(24);
    let end = w.get().terms.order_by;
    w.at(end - 1);
    refused!(w.client().try_call_off(&w.p), Error::CannotCallOffYet);
    w.at(end);
    w.client().call_off(&w.p);
    w.refund_all();
    assert!(w.buyers.iter().all(|b| w.balance(b) == PRICE));
    assert_eq!(w.held(), 0);
}

#[test]
fn never_delivered_gives_the_locked_part_back() {
    let w = World::sold(20);
    let t = w.get().terms;
    w.at(t.deliver_by + t.grace - 1);
    refused!(w.client().try_call_off(&w.p), Error::CannotCallOffYet);
    w.at(t.deliver_by + t.grace);
    w.client().call_off(&w.p);
    w.refund_all();
    assert!(w.buyers.iter().all(|b| w.balance(b) == LOCKED));
    assert_eq!(w.held(), 0);
}

#[test]
fn money_is_not_stuck_if_the_random_number_never_comes() {
    let w = World::sold(20);
    w.deliver();
    let due = drand::time_of(w.get().round) + DRAW_STUCK;
    w.at(due - 1);
    refused!(w.client().try_call_off(&w.p), Error::CannotCallOffYet);
    w.at(due);
    w.client().call_off(&w.p);
    assert_eq!(w.get().refund, LOCKED);
}

#[test]
fn the_seller_can_give_up_early() {
    let mut w = World::new(40, 25);
    w.order_many(10);
    w.client().cancel(&w.p);
    assert_eq!(w.get().refund, PRICE);
    let w = World::sold(20);
    w.client().cancel(&w.p);
    assert_eq!(w.get().refund, LOCKED);
    let w = World::asking(20);
    refused!(w.client().try_cancel(&w.p), Error::WrongStatus);
}

#[test]
fn nobody_is_refunded_twice_or_before_time() {
    let w = World::asking(20);
    let one = vec![&w.env, 1u32];
    refused!(w.client().try_refund(&w.p, &one), Error::WrongStatus);
    w.reply(0, 9);
    w.client().refund(&w.p, &one);
    refused!(w.client().try_refund(&w.p, &one), Error::AlreadyRefunded);
    refused!(
        w.client().try_refund(&w.p, &vec![&w.env, 2u32, 2]),
        Error::AlreadyRefunded
    );
    refused!(
        w.client().try_refund(&w.p, &vec![&w.env, 21u32]),
        Error::NotFound
    );
    let mut many = vec![&w.env];
    for _ in 0..=MAX_REFUNDS_PER_CALL {
        many.push_back(3);
    }
    refused!(w.client().try_refund(&w.p, &many), Error::TooMany);
    // Place 2 was in a failed call, so it's still owed.
    w.client().refund(&w.p, &vec![&w.env, 2u32]);
}

#[test]
fn a_finished_preorder_cannot_be_reopened() {
    let w = World::asking(40);
    w.reply(9, 0);
    w.at(w.env.ledger().timestamp() + 365 * DAY);
    refused!(w.client().try_call_off(&w.p), Error::WrongStatus);
    refused!(w.client().try_cancel(&w.p), Error::WrongStatus);
    refused!(w.client().try_delivered(&w.p), Error::WrongStatus);
    refused!(w.client().try_settle(&w.p), Error::WrongStatus);
    refused!(
        w.client().try_draw(&w.p, &hex(&w.env, BEACONS[1].1)),
        Error::WrongStatus
    );
    refused!(
        w.client().try_refund(&w.p, &vec![&w.env, 1u32]),
        Error::WrongStatus
    );
}

#[test]
fn a_blocked_buyer_does_not_stop_the_others() {
    let w = World::asking(20);
    w.reply(0, 9);
    let asset = StellarAssetClient::new(&w.env, &w.token);
    asset.set_authorized(&w.buyers[0], &false);
    w.refund_all();
    assert_eq!(w.balance(&w.buyers[1]), LOCKED);
    assert_eq!(w.client().get_owed(&w.token, &w.buyers[0]), LOCKED);
    assert_eq!(w.held(), LOCKED);
    asset.set_authorized(&w.buyers[0], &true);
    w.client().claim(&w.token, &w.buyers[0]);
    assert_eq!(w.balance(&w.buyers[0]), LOCKED);
    refused!(
        w.client().try_claim(&w.token, &w.buyers[0]),
        Error::NothingOwed
    );
}

#[test]
fn preorders_do_not_touch_each_others_money() {
    let mut w = World::sold(20);
    let first = w.p;
    w.p = w.client().create(&w.terms(20, 20));
    w.buyers.clear();
    w.order_many(5);
    w.client().cancel(&first);
    w.env.cost_estimate().budget().reset_unlimited();
    for place in 1..=20u32 {
        w.client().refund(&first, &vec![&w.env, place]);
    }
    assert_eq!(w.held(), 5 * PRICE);
    w.client().cancel(&w.p);
    w.refund_all();
    assert_eq!(w.held(), 0);
}

// --- Each person's lists ---

#[test]
fn someone_new_has_no_orders_or_sales() {
    let w = World::new(20, 20);
    let new = Address::generate(&w.env);
    assert_eq!(w.client().get_orders(&new, &0), vec![&w.env]);
    assert_eq!(w.client().get_sales(&new, &0), vec![&w.env]);
    assert_eq!(w.client().get_orders(&new, &5), vec![&w.env]);
}

#[test]
fn orders_and_sales_are_listed_newest_first_20_at_a_time() {
    let w = World::new(20, 20);
    let c = w.client();
    let buyer = w.rich();
    StellarAssetClient::new(&w.env, &w.token).mint(&buyer, &(25 * PRICE));
    c.order(&w.p, &buyer);
    for id in 2..=25 {
        assert_eq!(c.create(&w.terms(20, 20)), id);
        c.order(&id, &buyer);
    }
    let ids = |from: u64, to: u64| Vec::from_iter(&w.env, (to..=from).rev());
    let same = |skip: u32, expected: Vec<u64>| {
        assert_eq!(c.get_orders(&buyer, &skip), expected);
        assert_eq!(c.get_sales(&w.seller, &skip), expected);
    };
    same(0, ids(25, 6));
    same(3, ids(22, 3));
    same(20, ids(5, 1));
    same(24, ids(1, 1));
    same(25, vec![&w.env]);
    same(u32::MAX, vec![&w.env]);
    assert_eq!(c.get_sales(&buyer, &0), vec![&w.env]);
    assert_eq!(c.get_orders(&w.seller, &0), vec![&w.env]);
}

#[test]
fn each_person_sees_only_their_own() {
    let w = World::new(20, 20);
    let c = w.client();
    // A second shop, whose owner also buys from the first.
    let other = w.rich();
    let mut terms = w.terms(20, 20);
    terms.seller = other.clone();
    let second = c.create(&terms);
    let buyer = w.rich();
    c.order(&w.p, &other);
    c.order(&second, &buyer);
    assert_eq!(c.get_sales(&w.seller, &0), vec![&w.env, w.p]);
    assert_eq!(c.get_sales(&other, &0), vec![&w.env, second]);
    assert_eq!(c.get_orders(&other, &0), vec![&w.env, w.p]);
    assert_eq!(c.get_orders(&buyer, &0), vec![&w.env, second]);
}

#[test]
fn an_order_that_fails_is_not_listed() {
    let w = World::new(20, 20);
    let poor = Address::generate(&w.env);
    assert!(w.client().try_order(&w.p, &poor).is_err());
    assert_eq!(w.client().get_orders(&poor, &0), vec![&w.env]);
}

// --- The real build, with the real network's limits ---

#[test]
fn two_hundred_buyers_fit_the_networks_limits() {
    let mut w = World::built(200, 20);
    w.order_many(200);
    w.deliver();
    w.draw();
    assert_eq!(w.reply(5, 4), Status::Drawing);
    w.draw();
    assert_eq!(w.reply(0, 12), Status::Refunded);
    w.refund_all();
    assert!(w.buyers.iter().all(|b| w.balance(b) == LOCKED));
    assert_eq!(w.held(), 0);
}

/// Longer than Stellar keeps entries nobody touches, so most have been put
/// away by the end and have to be brought back.
#[test]
fn nothing_is_lost_over_the_longest_preorder() {
    let mut w = World::built(200, 20);
    let start = w.env.ledger().timestamp();
    let mut terms = w.terms(200, 20);
    terms.order_by = start + MAX_SALE;
    terms.deliver_by = terms.order_by + MAX_DELIVERY;
    terms.grace = MAX_GRACE;
    w.p = w.client().create(&terms);
    w.order_many(40);
    let end = terms.deliver_by + terms.grace;
    w.env
        .ledger()
        .set_sequence_number(((end - start) / 5) as u32);
    w.at(end);
    w.client().call_off(&w.p);
    w.refund_all();
    // They really had been put away, and came back within the limits.
    assert!(w.env.cost_estimate().resources().disk_read_entries > 0);
    assert!(w.buyers.iter().all(|b| w.balance(b) == LOCKED));
    assert_eq!(w.held(), 0);
    let last = &w.buyers[39];
    assert_eq!(w.client().get_orders(last, &0), vec![&w.env, w.p]);
    assert_eq!(w.client().get_sales(&w.seller, &0), vec![&w.env, w.p, 1]);
}

/// Small numbers that look random and are the same every run, so a failure can be repeated.
struct Dice(u64);

impl Dice {
    /// From `low` to `high`, both included.
    fn roll(&mut self, low: u32, high: u32) -> u32 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        low + (self.0 % (high - low + 1) as u64) as u32
    }
}

/// 80 made-up preorders, each with its own size, prices, answers and way of ending.
/// The contract always holds exactly what it owes, and nothing once everyone's paid.
#[test]
fn money_in_equals_money_out_however_it_goes() {
    let mut ended = [0; 2];
    for run in 1..=80u64 {
        let mut dice = Dice(run.wrapping_mul(0x9E37_79B9_7F4A_7C15));
        // One in ten is a big one, up to the most there can be.
        let most = if run % 10 == 0 { MAX_PLACES } else { 45 };
        let places = dice.roll(MIN_PLACES, most);
        let price = dice.roll(2, PRICE as u32) as i128;
        let minimum = dice.roll(MIN_PLACES, places);
        let upfront = dice.roll(0, price as u32 / 2) as i128;
        let bond = dice.roll(0, upfront as u32) as i128;

        // Too many to keep a record of each one.
        let env = Env::new_with_config(EnvTestConfig {
            capture_snapshot_at_drop: false,
        });
        let mut w = World::with(env, places, minimum);
        let staked = bond * places as i128;
        StellarAssetClient::new(&w.env, &w.token).mint(&w.seller, &staked);
        let mut t = w.terms(places, minimum);
        t.price = price;
        t.upfront = upfront;
        t.bond = bond;
        w.p = w.client().create(&t);

        for n in 1..=dice.roll(minimum * 3 / 4, places) as i128 {
            w.order();
            let kept = if n >= minimum as i128 {
                price - upfront
            } else {
                price
            };
            assert_eq!(w.held(), n * kept + staked, "run {run}, order {n}");
        }
        let orders = w.get().orders;
        let locked = orders as i128 * (price - upfront) + staked;

        if orders < minimum {
            w.at(t.order_by);
            w.client().call_off(&w.p);
        } else if dice.roll(1, 8) == 1 {
            w.client().cancel(&w.p);
        } else if dice.roll(1, 8) == 1 {
            w.at(t.deliver_by + t.grace);
            w.client().call_off(&w.p);
        } else {
            w.deliver();
            let honest = dice.roll(4, 11);
            loop {
                assert_eq!(w.held(), locked, "run {run}");
                let asked = w.draw().len();
                let answers = dice.roll(asked / 2, asked);
                let yes = (0..answers).filter(|_| dice.roll(1, 10) <= honest).count() as u32;
                if w.reply(yes, answers - yes) != Status::Drawing {
                    break;
                }
            }
        }

        let paid = w.get().status == Status::Paid;
        ended[paid as usize] += 1;
        if !paid {
            w.refund_all();
        }
        assert_eq!(w.held(), 0, "run {run}");
        let buyers: i128 = w.buyers.iter().map(|b| w.balance(b)).sum();
        let all = orders as i128 * PRICE + staked;
        assert_eq!(buyers + w.balance(&w.seller), all, "run {run}");
    }
    // Both endings were really tried.
    assert!(ended.iter().all(|&n| n > 15), "{ended:?}");
}

// --- Permission ---

#[test]
fn each_action_needs_the_right_person() {
    let w = World::asking(40);
    let auths = |who: &Address| w.env.auths().iter().any(|(a, _)| a == who);
    let place = w.batch().get_unchecked(0);
    w.answer(place, true);
    assert!(auths(&w.buyers[place as usize - 1]));

    w.env.set_auths(&[]);
    let c = w.client();
    let buyer = Address::generate(&w.env);
    assert!(c.try_create(&w.terms(20, 20)).is_err());
    assert!(c.try_order(&w.p, &buyer).is_err());
    let hash = BytesN::from_array(&w.env, &[0; 32]);
    let asked = &w.buyers[place as usize - 1];
    assert!(c
        .try_answer(&w.p, asked, &hash, &Bytes::new(&w.env))
        .is_err());

    let w = World::sold(20);
    w.env.set_auths(&[]);
    w.at(first_draw());
    assert!(w.client().try_delivered(&w.p).is_err());
    assert!(w.client().try_cancel(&w.p).is_err());
    assert_eq!(w.get().status, Status::Open);
}

// --- Safeguards that only matter when something else goes wrong ---

/// A token that keeps some of every transfer.
mod greedy {
    use soroban_sdk::{contract, contractimpl, symbol_short, Address, Env};

    #[contract]
    pub struct Greedy;

    #[contractimpl]
    impl Greedy {
        pub fn balance(env: Env, _id: Address) -> i128 {
            env.storage()
                .instance()
                .get(&symbol_short!("held"))
                .unwrap_or(0)
        }

        pub fn transfer(env: Env, _from: Address, _to: Address, amount: i128) {
            env.storage()
                .instance()
                .set(&symbol_short!("held"), &(amount - 1));
        }
    }
}

#[test]
fn a_token_that_delivers_less_than_it_says_is_refused() {
    let w = World::new(20, 20);
    let mut terms = w.terms(20, 20);
    terms.token = w.env.register(greedy::Greedy, ());
    let p = w.client().create(&terms);
    let buyer = Address::generate(&w.env);
    refused!(w.client().try_order(&p, &buyer), Error::ShortTransfer);
}

#[test]
fn each_preorder_and_group_gets_its_own_draw() {
    let w = World::new(20, 20);
    let same = hex(&w.env, BEACONS[0].2);
    let seed_of = |id, batch| w.env.as_contract(&w.id, || seed(&w.env, id, batch, &same));
    assert_eq!(seed_of(1, 0), seed_of(1, 0));
    assert_ne!(seed_of(1, 0), seed_of(1, 1));
    assert_ne!(seed_of(1, 0), seed_of(2, 0));
}

// --- The seller's bond ---

const BOND: i128 = UPFRONT;

#[test]
fn the_bond_is_locked_when_the_preorder_opens() {
    let w = World::bonded(40, 20, BOND);
    assert_eq!(w.balance(&w.seller), 0);
    assert_eq!(w.held(), 40 * BOND);
    // A seller without the money can't open one.
    let mut t = w.terms(40, 20);
    t.bond = BOND;
    assert!(w.client().try_create(&t).is_err());
}

#[test]
fn a_paid_seller_gets_the_whole_bond_back() {
    let mut w = World::bonded(40, 20, BOND);
    w.order_many(40);
    w.deliver();
    w.draw();
    assert_eq!(w.reply(9, 0), Status::Paid);
    assert_eq!(w.balance(&w.seller), 40 * PRICE + 40 * BOND);
    assert_eq!(w.held(), 0);
}

#[test]
fn refunded_buyers_share_the_bond_and_unsold_places_go_back() {
    let mut w = World::bonded(40, 20, BOND);
    w.order_many(30);
    w.deliver();
    w.draw();
    assert_eq!(w.reply(0, 9), Status::Refunded);
    assert_eq!(w.get().refund, LOCKED + BOND);
    w.refund_all();
    // With the bond as big as the upfront part, buyers lose nothing.
    assert!(w.buyers.iter().all(|b| w.balance(b) == PRICE));
    assert_eq!(w.balance(&w.seller), 30 * UPFRONT + 10 * BOND);
    assert_eq!(w.held(), 0);
}

#[test]
fn not_delivering_or_giving_up_after_going_ahead_costs_the_bond() {
    let w = World::bonded(20, 20, BOND);
    let mut w = w;
    w.order_many(20);
    let t = w.get().terms;
    w.at(t.deliver_by + t.grace);
    w.client().call_off(&w.p);
    assert_eq!(w.get().refund, LOCKED + BOND);
    w.refund_all();
    assert_eq!(w.held(), 0);

    let mut w = World::bonded(20, 20, BOND);
    w.order_many(20);
    w.client().cancel(&w.p);
    assert_eq!(w.get().refund, LOCKED + BOND);
}

#[test]
fn the_seller_keeps_the_bond_when_it_is_not_their_doing() {
    // Too few orders: buyers get everything back, the seller the whole bond.
    let mut w = World::bonded(40, 25, BOND);
    w.order_many(24);
    w.at(w.get().terms.order_by);
    w.client().call_off(&w.p);
    assert_eq!(w.get().refund, PRICE);
    assert_eq!(w.balance(&w.seller), 40 * BOND);
    w.refund_all();
    assert_eq!(w.held(), 0);

    // No random number for two weeks.
    let mut w = World::bonded(20, 20, BOND);
    w.order_many(20);
    w.deliver();
    w.at(drand::time_of(w.get().round) + DRAW_STUCK);
    w.client().call_off(&w.p);
    assert_eq!(w.get().refund, LOCKED);
    assert_eq!(w.balance(&w.seller), 20 * UPFRONT + 20 * BOND);
}
