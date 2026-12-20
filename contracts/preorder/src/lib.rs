#![no_std]
//! Ask Nine.
//!
//! People preorder together. The seller gets a small part up front and the
//! rest stays locked here. Once the seller says it's delivered, nine buyers
//! picked at random are asked if theirs came. If seven say yes the seller is
//! paid. If three or fewer do, every buyer gets their locked money back. In
//! between, 12 more are asked.
//!
//! A seller can also put up a bond. If buyers are refunded after it went
//! ahead, they share it, so failing them costs the seller real money.
//!
//! There is no admin and no upgrade function. Nobody can change an offer once
//! it's made, or move locked money any other way.

mod drand;
mod types;

#[cfg(test)]
mod test;

pub use types::*;

use soroban_sdk::{
    contract, contractimpl, panic_with_error, token::TokenClient, xdr::ToXdr, Address, Bytes,
    BytesN, Env, Vec,
};

#[contract]
pub struct PreorderContract;

#[contractimpl]
impl PreorderContract {
    /// Seller: open a preorder.
    pub fn create(env: Env, terms: Terms) -> u64 {
        terms.seller.require_auth();
        check_terms(&env, &terms);
        if terms.bond > 0 {
            take(&env, &terms.token, &terms.seller, bond_total(&terms));
        }
        let id: u64 = env.storage().instance().get(&Key::NextId).unwrap_or(1);
        env.storage().instance().set(&Key::NextId, &(id + 1));
        let seller = terms.seller.clone();
        let preorder = Preorder {
            terms,
            status: Status::Open,
            orders: 0,
            round: 0,
            batches: 0,
            asked: Vec::new(&env),
            closes: 0,
            sealed: 0,
            yes: 0,
            no: 0,
            split: false,
            refund: 0,
        };
        save(&env, id, &preorder);
        add_to(&env, List::Sales, &seller, id);
        Created {
            preorder: id,
            seller,
        }
        .publish(&env);
        id
    }

    /// Buyer: pay, and get a place number. One place each.
    ///
    /// The upfront part stays here until enough people have ordered.
    pub fn order(env: Env, id: u64, buyer: Address) -> u32 {
        buyer.require_auth();
        let mut p = load(&env, id);
        need_status(&env, &p, Status::Open);
        if p.orders >= p.terms.places {
            panic_with_error!(&env, Error::SoldOut);
        }
        if now(&env) >= p.terms.order_by {
            panic_with_error!(&env, Error::OrdersClosed);
        }
        let place_of = Key::PlaceOf(id, buyer.clone());
        if buyer == p.terms.seller || env.storage().persistent().has(&place_of) {
            panic_with_error!(&env, Error::AlreadyOrdered);
        }
        take(&env, &p.terms.token, &buyer, p.terms.price);

        p.orders += 1;
        let place = p.orders;
        put(&env, &place_of, &place);
        put(
            &env,
            &Key::Place(id, place),
            &Place {
                buyer: buyer.clone(),
                refunded: false,
            },
        );
        add_to(&env, List::Orders, &buyer, id);
        save(&env, id, &p);
        Ordered {
            preorder: id,
            place,
            buyer,
        }
        .publish(&env);

        let ready = match place {
            n if n < p.terms.minimum => 0,
            n if n == p.terms.minimum => {
                let upfront = p.terms.upfront * n as i128;
                GoingAhead {
                    preorder: id,
                    upfront,
                }
                .publish(&env);
                upfront
            }
            _ => p.terms.upfront,
        };
        pay(&env, &p.terms.token, &p.terms.seller, ready);
        place
    }

    /// Seller: say everyone's has been delivered. This can only be done once.
    pub fn delivered(env: Env, id: u64) {
        let mut p = load(&env, id);
        p.terms.seller.require_auth();
        need_status(&env, &p, Status::Open);
        let time = now(&env);
        if p.orders < p.terms.places && time < p.terms.order_by {
            panic_with_error!(&env, Error::StillTakingOrders);
        }
        if !goes_ahead(&p) {
            panic_with_error!(&env, Error::NotGoingAhead);
        }
        if time >= p.terms.deliver_by + p.terms.grace {
            panic_with_error!(&env, Error::TooLate);
        }
        set_draw(&env, id, &mut p);
        save(&env, id, &p);
    }

    /// Anyone: hand in the random number that was asked for. It picks who's
    /// asked next. Only the right one is accepted, so it doesn't matter who.
    pub fn draw(env: Env, id: u64, signature: BytesN<96>) -> Vec<u32> {
        let mut p = load(&env, id);
        need_status(&env, &p, Status::Drawing);
        let randomness = drand::randomness(&env, p.round, &signature)
            .unwrap_or_else(|| panic_with_error!(&env, Error::BadRandomNumber));

        let missing = target(&p) - (p.yes + p.no);
        let places = pick(
            &env,
            &seed(&env, id, p.batches, &randomness),
            p.orders,
            &p.asked,
            missing,
        );
        p.asked.append(&places);
        p.batches += 1;
        p.status = Status::Asking;
        p.closes = now(&env) + p.terms.answer_secs;
        p.sealed = 0;
        put(
            &env,
            &Key::Batch(id, p.batches),
            &Batch {
                round: p.round,
                randomness,
                places: places.clone(),
                closes: p.closes,
            },
        );
        save(&env, id, &p);
        Drawn {
            preorder: id,
            places: places.clone(),
            closes: p.closes,
        }
        .publish(&env);
        places
    }

    /// Buyer who's been asked: answer, or change an answer, until asking
    /// closes. `commitment` is the hash of the answer and a secret.
    pub fn answer(env: Env, id: u64, buyer: Address, commitment: BytesN<32>, sealed: Bytes) {
        buyer.require_auth();
        let mut p = load(&env, id);
        need_status(&env, &p, Status::Asking);
        if now(&env) >= p.closes {
            panic_with_error!(&env, Error::AskingClosed);
        }
        if sealed.len() > MAX_SEALED {
            panic_with_error!(&env, Error::TooMany);
        }
        let place: u32 = get(&env, &Key::PlaceOf(id, buyer))
            .unwrap_or_else(|| panic_with_error!(&env, Error::NotABuyer));
        let batch: Batch = get(&env, &Key::Batch(id, p.batches))
            .unwrap_or_else(|| panic_with_error!(&env, Error::NotFound));
        if !batch.places.contains(place) {
            panic_with_error!(&env, Error::NotAsked);
        }
        let key = Key::Answer(id, place);
        if !env.storage().persistent().has(&key) {
            p.sealed += 1;
            save(&env, id, &p);
        }
        put(
            &env,
            &key,
            &Answer {
                commitment,
                sealed,
                came: None,
            },
        );
        Answered {
            preorder: id,
            place,
        }
        .publish(&env);
    }

    /// Anyone: open answers once asking has closed.
    pub fn open(env: Env, id: u64, answers: Vec<Opened>) {
        let mut p = load(&env, id);
        need_status(&env, &p, Status::Asking);
        if now(&env) < p.closes {
            panic_with_error!(&env, Error::StillAsking);
        }
        let batch: Batch = get(&env, &Key::Batch(id, p.batches))
            .unwrap_or_else(|| panic_with_error!(&env, Error::NotFound));
        for opened in answers.iter() {
            let key = Key::Answer(id, opened.place);
            let mut answer: Answer =
                get(&env, &key).unwrap_or_else(|| panic_with_error!(&env, Error::BadAnswer));
            if answer.came.is_some() {
                panic_with_error!(&env, Error::AlreadyOpened);
            }
            // One from an earlier group that nobody opened in time is too late.
            if !batch.places.contains(opened.place) {
                panic_with_error!(&env, Error::NotAsked);
            }
            if commitment(&env, id, opened.place, opened.came, &opened.salt) != answer.commitment {
                panic_with_error!(&env, Error::BadAnswer);
            }
            answer.came = Some(opened.came);
            put(&env, &key, &answer);
            p.sealed -= 1;
            if opened.came {
                p.yes += 1;
            } else {
                p.no += 1;
            }
            AnswerOpened {
                preorder: id,
                place: opened.place,
                came: opened.came,
            }
            .publish(&env);
        }
        save(&env, id, &p);
    }

    /// Anyone: count the answers. Pays the seller, refunds the buyers, or sets
    /// another draw if more answers are needed.
    ///
    /// Waits for every answer to be opened, but not for longer than people had
    /// to answer. One that can't be opened counts as no answer.
    pub fn settle(env: Env, id: u64) -> Status {
        let mut p = load(&env, id);
        need_status(&env, &p, Status::Asking);
        let time = now(&env);
        if time < p.closes {
            panic_with_error!(&env, Error::StillAsking);
        }
        if p.sealed > 0 && time < p.closes + p.terms.answer_secs {
            panic_with_error!(&env, Error::AnswersStillSealed);
        }
        match verdict(&mut p) {
            Some(true) => {
                p.status = Status::Paid;
                save(&env, id, &p);
                let amount = locked(&p.terms) * p.orders as i128;
                SellerPaid {
                    preorder: id,
                    yes: p.yes,
                    no: p.no,
                    amount,
                }
                .publish(&env);
                pay(&env, &p.terms.token, &p.terms.seller, amount);
                bond_back(&env, id, &p.terms, bond_total(&p.terms));
            }
            Some(false) => give_back(&env, id, &mut p, true),
            None => {
                set_draw(&env, id, &mut p);
                save(&env, id, &p);
            }
        }
        p.status
    }

    /// Anyone: give buyers their money back when the time for it has come.
    /// Too few orders by the last day, nothing delivered in time, or no random
    /// number for two weeks.
    pub fn call_off(env: Env, id: u64) {
        let mut p = load(&env, id);
        // Not delivering in time is the seller's doing. A missing random
        // number isn't, so they keep their bond then.
        let (due, seller_failed) = match p.status {
            Status::Open if goes_ahead(&p) => (p.terms.deliver_by + p.terms.grace, true),
            Status::Open => (p.terms.order_by, false),
            Status::Drawing => (drand::time_of(p.round) + DRAW_STUCK, false),
            _ => panic_with_error!(&env, Error::WrongStatus),
        };
        if now(&env) < due {
            panic_with_error!(&env, Error::CannotCallOffYet);
        }
        give_back(&env, id, &mut p, seller_failed);
    }

    /// Seller: give up, and let buyers have their money back now.
    pub fn cancel(env: Env, id: u64) {
        let mut p = load(&env, id);
        p.terms.seller.require_auth();
        need_status(&env, &p, Status::Open);
        give_back(&env, id, &mut p, true);
    }

    /// Anyone: send refunds to these places. The money only goes to the buyer.
    pub fn refund(env: Env, id: u64, places: Vec<u32>) {
        let p = load(&env, id);
        need_status(&env, &p, Status::Refunded);
        if places.len() > MAX_REFUNDS_PER_CALL {
            panic_with_error!(&env, Error::TooMany);
        }
        for n in places.iter() {
            let key = Key::Place(id, n);
            let mut place: Place =
                get(&env, &key).unwrap_or_else(|| panic_with_error!(&env, Error::NotFound));
            if place.refunded {
                panic_with_error!(&env, Error::AlreadyRefunded);
            }
            place.refunded = true;
            put(&env, &key, &place);
            pay(&env, &p.terms.token, &place.buyer, p.refund);
        }
    }

    /// Anyone: deliver money that couldn't reach `person` earlier.
    pub fn claim(env: Env, token: Address, person: Address) {
        let key = Key::Owed(token.clone(), person.clone());
        let amount: i128 =
            get(&env, &key).unwrap_or_else(|| panic_with_error!(&env, Error::NothingOwed));
        env.storage().persistent().remove(&key);
        TokenClient::new(&env, &token).transfer(&env.current_contract_address(), &person, &amount);
    }

    pub fn get_preorder(env: Env, id: u64) -> Option<Preorder> {
        get(&env, &Key::Preorder(id))
    }

    pub fn get_place(env: Env, id: u64, place: u32) -> Option<Place> {
        get(&env, &Key::Place(id, place))
    }

    pub fn get_place_of(env: Env, id: u64, buyer: Address) -> Option<u32> {
        get(&env, &Key::PlaceOf(id, buyer))
    }

    pub fn get_batch(env: Env, id: u64, batch: u32) -> Option<Batch> {
        get(&env, &Key::Batch(id, batch))
    }

    pub fn get_answer(env: Env, id: u64, place: u32) -> Option<Answer> {
        get(&env, &Key::Answer(id, place))
    }

    pub fn get_owed(env: Env, token: Address, person: Address) -> i128 {
        get(&env, &Key::Owed(token, person)).unwrap_or(0)
    }

    /// Preorders this person has bought into, newest first. At most 20: pass
    /// how many you already have as `skip` to get the next ones.
    pub fn get_orders(env: Env, person: Address, skip: u32) -> Vec<u64> {
        page(&env, List::Orders, &person, skip)
    }

    /// Preorders this person is selling, newest first, in the same way.
    pub fn get_sales(env: Env, person: Address, skip: u32) -> Vec<u64> {
        page(&env, List::Sales, &person, skip)
    }
}

// --- Rules ---

fn check_terms(env: &Env, t: &Terms) {
    let name_ok = |n: u32| (1..=MAX_NAME).contains(&n);
    if t.price <= 0
        || t.price.checked_mul(MAX_PLACES as i128).is_none()
        || t.upfront < 0
        || t.upfront > t.price / 2
        || t.bond < 0
        || t.bond > t.price
        || !(MIN_PLACES..=MAX_PLACES).contains(&t.places)
        || !(MIN_PLACES..=t.places).contains(&t.minimum)
        || !(MIN_ANSWER_SECS..=MAX_ANSWER_SECS).contains(&t.answer_secs)
        || !name_ok(t.item.len())
        || !name_ok(t.shop.len())
    {
        panic_with_error!(env, Error::BadTerms);
    }
    let after = |later: u64, earlier: u64, max: u64| later > earlier && later - earlier <= max;
    if !after(t.order_by, now(env), MAX_SALE)
        || !after(t.deliver_by, t.order_by, MAX_DELIVERY)
        || t.grace > MAX_GRACE
    {
        panic_with_error!(env, Error::BadDates);
    }
}

/// The bond for every place. Can't overflow: `bond` is at most `price`.
fn bond_total(t: &Terms) -> i128 {
    t.bond * t.places as i128
}

fn locked(t: &Terms) -> i128 {
    t.price - t.upfront
}

fn goes_ahead(p: &Preorder) -> bool {
    p.orders >= p.terms.minimum
}

/// How many answers are needed at this stage.
fn target(p: &Preorder) -> u32 {
    if p.split {
        FULL_ASK
    } else {
        FIRST_ASK
    }
}

/// `true` pays the seller, `false` refunds buyers, `None` asks more people.
fn verdict(p: &mut Preorder) -> Option<bool> {
    let answers = p.yes + p.no;
    if !p.split && answers == FIRST_ASK {
        if p.yes >= FIRST_PAID {
            return Some(true);
        }
        if p.yes <= FIRST_REFUNDED {
            return Some(false);
        }
        p.split = true;
    }
    let nobody_left = p.asked.len() >= p.orders || p.batches >= MAX_BATCHES;
    if answers == target(p) || nobody_left {
        // Two in three, if enough people answered. With all 21, that's 14.
        return Some(answers >= MIN_ANSWERS && p.yes * 3 >= answers * 2);
    }
    None
}

// --- The draw ---

fn set_draw(env: &Env, id: u64, p: &mut Preorder) {
    p.status = Status::Drawing;
    p.round = drand::round_at(now(env) + DRAW_DELAY);
    DrawSet {
        preorder: id,
        round: p.round,
    }
    .publish(env);
}

/// Different for every preorder and group, even if they share a round.
fn seed(env: &Env, id: u64, batch: u32, randomness: &BytesN<32>) -> BytesN<32> {
    let mut m = Bytes::from_slice(env, b"ask-nine:draw");
    m.append(&env.current_contract_address().to_xdr(env));
    m.extend_from_array(&id.to_be_bytes());
    m.extend_from_array(&batch.to_be_bytes());
    m.append(&randomness.clone().into());
    env.crypto().sha256(&m).into()
}

/// Picks `count` places that haven't been asked, each equally likely.
///
/// Line up the places left, lowest first. For each pick, hash the seed with
/// the pick's number, use the first 8 bytes to choose one from the rest of the
/// line, and swap it to the front. Anyone can repeat this.
fn pick(env: &Env, seed: &BytesN<32>, orders: u32, asked: &Vec<u32>, count: u32) -> Vec<u32> {
    let mut used = [false; MAX_PLACES as usize + 1];
    for place in asked.iter() {
        used[place as usize] = true;
    }
    let mut line = [0u32; MAX_PLACES as usize];
    let mut len = 0usize;
    for place in 1..=orders {
        if !used[place as usize] {
            line[len] = place;
            len += 1;
        }
    }
    let mut picked = Vec::new(env);
    for i in 0..len.min(count as usize) {
        let mut m: Bytes = seed.clone().into();
        m.extend_from_array(&(i as u32).to_be_bytes());
        let hash = env.crypto().sha256(&m).to_array();
        let mut first = [0u8; 8];
        first.copy_from_slice(&hash[..8]);
        let j = i + (u64::from_be_bytes(first) % (len - i) as u64) as usize;
        line.swap(i, j);
        picked.push_back(line[i]);
    }
    picked
}

/// What a buyer sends in place of their answer. Tied to their own place, so
/// nobody can copy someone else's.
fn commitment(env: &Env, id: u64, place: u32, came: bool, salt: &BytesN<32>) -> BytesN<32> {
    let mut m = Bytes::from_slice(env, b"ask-nine:answer");
    m.append(&env.current_contract_address().to_xdr(env));
    m.extend_from_array(&id.to_be_bytes());
    m.extend_from_array(&place.to_be_bytes());
    m.push_back(came as u8);
    m.append(&salt.clone().into());
    env.crypto().sha256(&m).into()
}

// --- Money ---

fn take(env: &Env, token: &Address, from: &Address, amount: i128) {
    let token = TokenClient::new(env, token);
    let here = env.current_contract_address();
    let before = token.balance(&here);
    token.transfer(from, &here, &amount);
    // Preorders share this contract's balance, so a token that delivers less
    // than it says must not be let in.
    if token.balance(&here) - before != amount {
        panic_with_error!(env, Error::ShortTransfer);
    }
}

/// Ends the preorder. Each buyer is owed the locked part, or everything if the
/// seller was never given the upfront part. If it went ahead and the seller
/// let buyers down, each buyer also gets the bond for their place.
fn give_back(env: &Env, id: u64, p: &mut Preorder, seller_failed: bool) {
    p.status = Status::Refunded;
    let ahead = goes_ahead(p);
    let shared = ahead && seller_failed;
    p.refund = if ahead {
        locked(&p.terms)
    } else {
        p.terms.price
    };
    if shared {
        p.refund += p.terms.bond;
    }
    save(env, id, p);
    let kept = if shared {
        p.terms.bond * p.orders as i128
    } else {
        0
    };
    bond_back(env, id, &p.terms, bond_total(&p.terms) - kept);
    BuyersRefunded {
        preorder: id,
        yes: p.yes,
        no: p.no,
        each: p.refund,
    }
    .publish(env);
}

fn bond_back(env: &Env, id: u64, t: &Terms, amount: i128) {
    if amount == 0 {
        return;
    }
    BondBack {
        preorder: id,
        amount,
    }
    .publish(env);
    pay(env, &t.token, &t.seller, amount);
}

/// Pays someone, or sets the money aside for them if it can't be delivered.
/// One blocked account must not stop everyone else's refund.
fn pay(env: &Env, token: &Address, to: &Address, amount: i128) {
    if amount == 0 {
        return;
    }
    let sent =
        TokenClient::new(env, token).try_transfer(&env.current_contract_address(), to, &amount);
    if !matches!(sent, Ok(Ok(()))) {
        let key = Key::Owed(token.clone(), to.clone());
        let owed = get::<i128>(env, &key).unwrap_or(0) + amount;
        put(env, &key, &owed);
        SetAside {
            person: to.clone(),
            token: token.clone(),
            amount,
        }
        .publish(env);
    }
}

// --- Each person's lists ---

fn count(env: &Env, list: List, person: &Address) -> u32 {
    get(env, &Key::Count(list, person.clone())).unwrap_or(0)
}

fn add_to(env: &Env, list: List, person: &Address, id: u64) {
    let n = count(env, list, person) + 1;
    put(env, &Key::Count(list, person.clone()), &n);
    put(env, &Key::Listed(list, person.clone(), n), &id);
}

fn page(env: &Env, list: List, person: &Address, skip: u32) -> Vec<u64> {
    let newest = count(env, list, person).saturating_sub(skip);
    let mut ids = Vec::new(env);
    for n in (1..=newest).rev().take(PAGE as usize) {
        if let Some(id) = get(env, &Key::Listed(list, person.clone(), n)) {
            ids.push_back(id);
        }
    }
    ids
}

// --- Storage ---

fn now(env: &Env) -> u64 {
    env.ledger().timestamp()
}

fn need_status(env: &Env, p: &Preorder, status: Status) {
    if p.status != status {
        panic_with_error!(env, Error::WrongStatus);
    }
}

fn get<V: soroban_sdk::TryFromVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key) -> Option<V> {
    env.storage().persistent().get(key)
}

/// Saves a record and keeps it alive for as long as the network allows.
fn put<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, value: &V) {
    let store = env.storage().persistent();
    store.set(key, value);
    let max = env.storage().max_ttl();
    store.extend_ttl(key, max, max);
}

fn load(env: &Env, id: u64) -> Preorder {
    get(env, &Key::Preorder(id)).unwrap_or_else(|| panic_with_error!(env, Error::NotFound))
}

fn save(env: &Env, id: u64, p: &Preorder) {
    put(env, &Key::Preorder(id), p);
    let max = env.storage().max_ttl();
    env.storage().instance().extend_ttl(max, max);
}
