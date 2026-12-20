use soroban_sdk::{
    contracterror, contractevent, contracttype, Address, Bytes, BytesN, String, Vec,
};

pub const MIN_PLACES: u32 = 20;
pub const MAX_PLACES: u32 = 200;
/// Buyers asked at first, and how many must say yes or at most say yes.
pub const FIRST_ASK: u32 = 9;
pub const FIRST_PAID: u32 = 7;
pub const FIRST_REFUNDED: u32 = 3;
/// Answers needed when the first nine are split: 12 more, 14 of 21 decides.
pub const FULL_ASK: u32 = 21;
/// Draws before the answers so far have to do.
pub const MAX_BATCHES: u32 = 8;
/// The seller is never paid on fewer answers than this. Otherwise a few fake
/// buyers could win when real ones stay silent.
pub const MIN_ANSWERS: u32 = 7;
/// The random number comes out this long after it's asked for. Longer than a
/// ledger's clock can be off, so nobody can have seen it.
pub const DRAW_DELAY: u64 = 60;
/// Buyers get their money back if no random number arrives for this long.
pub const DRAW_STUCK: u64 = 14 * DAY;
pub const MIN_ANSWER_SECS: u64 = 60;
pub const MAX_ANSWER_SECS: u64 = 7 * DAY;
pub const MAX_SALE: u64 = 90 * DAY;
pub const MAX_DELIVERY: u64 = 180 * DAY;
pub const MAX_GRACE: u64 = 60 * DAY;
pub const MAX_REFUNDS_PER_CALL: u32 = 20;
/// Most ids that `get_orders` and `get_sales` return at once.
pub const PAGE: u32 = 20;
pub const MAX_SEALED: u32 = 1024;
pub const MAX_NAME: u32 = 64;
pub const DAY: u64 = 86_400;

/// What the seller offers. Nothing here can change after `create`.
#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Terms {
    pub seller: Address,
    pub token: Address,
    pub item: String,
    pub shop: String,
    /// What each buyer pays.
    pub price: i128,
    /// The part of `price` the seller gets once it goes ahead. Not covered,
    /// unless the seller puts up a bond.
    pub upfront: i128,
    /// What the seller puts up for each place when opening the preorder. If
    /// buyers are refunded after it went ahead, each one also gets this. It
    /// comes back to the seller if they're paid, if it never goes ahead, and
    /// for places nobody ordered. Zero for no bond.
    pub bond: i128,
    pub places: u32,
    /// Orders needed for it to go ahead.
    pub minimum: u32,
    pub order_by: u64,
    pub deliver_by: u64,
    /// Extra time after `deliver_by` before buyers are refunded.
    pub grace: u64,
    /// How long each group of buyers has to answer.
    pub answer_secs: u64,
}

#[contracttype]
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Status {
    /// Taking orders, or making and delivering.
    Open,
    /// Waiting for the random number that picks who to ask.
    Drawing,
    /// Buyers are answering.
    Asking,
    Paid,
    Refunded,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Preorder {
    pub terms: Terms,
    pub status: Status,
    pub orders: u32,
    /// Random number round that picks the next group. Set while Drawing.
    pub round: u64,
    /// Groups drawn so far.
    pub batches: u32,
    /// Everyone asked so far, in the order they were drawn.
    pub asked: Vec<u32>,
    /// When the current group's answers close.
    pub closes: u64,
    /// Answers sent by the current group and not opened yet.
    pub sealed: u32,
    pub yes: u32,
    pub no: u32,
    /// The first nine were split, so 12 more are being asked.
    pub split: bool,
    /// What each buyer gets back. Set when Refunded.
    pub refund: i128,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Place {
    pub buyer: Address,
    pub refunded: bool,
}

/// One group of buyers, and the random number that picked them.
#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Batch {
    pub round: u64,
    pub randomness: BytesN<32>,
    pub places: Vec<u32>,
    pub closes: u64,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Answer {
    pub commitment: BytesN<32>,
    /// The answer, locked with a future random number. Anyone can open it once
    /// asking closes, so the buyer only has to act once.
    pub sealed: Bytes,
    pub came: Option<bool>,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Opened {
    pub place: u32,
    pub came: bool,
    pub salt: BytesN<32>,
}

/// What we list for each person.
#[contracttype]
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum List {
    /// Preorders they've bought into.
    Orders,
    /// Preorders they're selling.
    Sales,
}

#[contracttype]
pub enum Key {
    NextId,
    Preorder(u64),
    /// (preorder, place). Places count from 1.
    Place(u64, u32),
    /// (preorder, buyer) -> place
    PlaceOf(u64, Address),
    /// (preorder, group)
    Batch(u64, u32),
    /// (preorder, place)
    Answer(u64, u32),
    /// (token, person) -> money that couldn't be delivered
    Owed(Address, Address),
    /// (list, person) -> how many are in it
    Count(List, Address),
    /// (list, person, number) -> preorder. Numbers count from 1, oldest first.
    /// One entry each, so adding to a long list costs the same as a short one.
    Listed(List, Address, u32),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    NotFound = 1,
    BadTerms = 2,
    BadDates = 3,
    WrongStatus = 4,
    OrdersClosed = 5,
    SoldOut = 6,
    AlreadyOrdered = 7,
    ShortTransfer = 8,
    StillTakingOrders = 9,
    NotGoingAhead = 10,
    TooLate = 11,
    CannotCallOffYet = 12,
    BadRandomNumber = 13,
    NotABuyer = 14,
    NotAsked = 15,
    AskingClosed = 16,
    StillAsking = 17,
    BadAnswer = 18,
    AlreadyOpened = 19,
    AnswersStillSealed = 20,
    TooMany = 21,
    AlreadyRefunded = 22,
    NothingOwed = 23,
}

#[contractevent]
pub struct Created {
    #[topic]
    pub preorder: u64,
    pub seller: Address,
}

#[contractevent]
pub struct Ordered {
    #[topic]
    pub preorder: u64,
    pub place: u32,
    pub buyer: Address,
}

/// The minimum was reached and the seller got the upfront part so far.
#[contractevent]
pub struct GoingAhead {
    #[topic]
    pub preorder: u64,
    pub upfront: i128,
}

/// A group will be picked by this round of the public random number.
#[contractevent]
pub struct DrawSet {
    #[topic]
    pub preorder: u64,
    pub round: u64,
}

#[contractevent]
pub struct Drawn {
    #[topic]
    pub preorder: u64,
    pub places: Vec<u32>,
    pub closes: u64,
}

#[contractevent]
pub struct Answered {
    #[topic]
    pub preorder: u64,
    pub place: u32,
}

#[contractevent]
pub struct AnswerOpened {
    #[topic]
    pub preorder: u64,
    pub place: u32,
    pub came: bool,
}

#[contractevent]
pub struct SellerPaid {
    #[topic]
    pub preorder: u64,
    pub yes: u32,
    pub no: u32,
    pub amount: i128,
}

#[contractevent]
pub struct BuyersRefunded {
    #[topic]
    pub preorder: u64,
    pub yes: u32,
    pub no: u32,
    pub each: i128,
}

/// The seller's bond, or what's left of it, went back to them.
#[contractevent]
pub struct BondBack {
    #[topic]
    pub preorder: u64,
    pub amount: i128,
}

/// A payment couldn't be delivered and is waiting to be claimed.
#[contractevent]
pub struct SetAside {
    #[topic]
    pub person: Address,
    pub token: Address,
    pub amount: i128,
}
