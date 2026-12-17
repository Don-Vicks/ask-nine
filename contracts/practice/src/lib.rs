#![no_std]
//! Practice money and practice buyers. Test network only.
//!
//! A preorder needs at least 20 buyers, and someone trying this out is one
//! person. This makes the rest. They get no special treatment: the preorder
//! contract can't tell them from anyone else.

#[cfg(test)]
mod test;

use soroban_sdk::{
    contract, contractclient, contracterror, contractimpl, contracttype, panic_with_error,
    token::StellarAssetClient, Address, Bytes, BytesN, Env, Vec,
};

/// The most practice money anyone can ask for at once: $10,000.
pub const MOST_MONEY: i128 = 10_000 * 10_000_000;
pub const MAX_BOTS_PER_CALL: u32 = 5;

#[contractclient(name = "BotClient")]
pub trait Bot {
    fn order(env: Env, market: Address, token: Address, price: i128, id: u64) -> u32;
    fn answer(env: Env, market: Address, id: u64, commitment: BytesN<32>, sealed: Bytes);
}

#[contract]
pub struct Practice;

#[contracttype]
#[derive(Clone)]
pub struct Setup {
    /// The preorder contract.
    pub market: Address,
    /// Practice dollars. This contract is allowed to make more.
    pub token: Address,
    pub bot: BytesN<32>,
}

#[contracttype]
#[derive(Clone)]
pub struct BotAnswer {
    pub buyer: Address,
    pub commitment: BytesN<32>,
    pub sealed: Bytes,
}

#[contracttype]
enum Key {
    Setup,
    /// Practice buyers made so far for one preorder. Counted separately for
    /// each, so people trying different preorders never get in each other's way.
    Bots(u64),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    TooMany = 1,
}

#[contractimpl]
impl Practice {
    pub fn __constructor(env: Env, setup: Setup) {
        env.storage().instance().set(&Key::Setup, &setup);
    }

    /// Anyone: get practice money.
    pub fn money(env: Env, to: Address, amount: i128) {
        if amount > MOST_MONEY {
            panic_with_error!(&env, Error::TooMany);
        }
        StellarAssetClient::new(&env, &setup(&env).token).mint(&to, &amount);
    }

    /// Anyone: add practice buyers to a preorder.
    pub fn fill(env: Env, id: u64, price: i128, count: u32) {
        if count > MAX_BOTS_PER_CALL {
            panic_with_error!(&env, Error::TooMany);
        }
        let s = setup(&env);
        let store = env.storage().persistent();
        let mut made: u64 = store.get(&Key::Bots(id)).unwrap_or(0);
        for _ in 0..count {
            made += 1;
            let mut salt = [0u8; 32];
            salt[16..24].copy_from_slice(&id.to_be_bytes());
            salt[24..].copy_from_slice(&made.to_be_bytes());
            let bot = env
                .deployer()
                .with_current_contract(BytesN::from_array(&env, &salt))
                .deploy_v2(s.bot.clone(), (env.current_contract_address(),));
            StellarAssetClient::new(&env, &s.token).mint(&bot, &price);
            BotClient::new(&env, &bot).order(&s.market, &s.token, &price, &id);
        }
        store.set(&Key::Bots(id), &made);
        let max = env.storage().max_ttl();
        env.storage().instance().extend_ttl(max / 2, max);
    }

    /// Anyone: have practice buyers answer.
    pub fn answer(env: Env, id: u64, answers: Vec<BotAnswer>) {
        let market = setup(&env).market;
        for a in answers.iter() {
            BotClient::new(&env, &a.buyer).answer(&market, &id, &a.commitment, &a.sealed);
        }
    }

    pub fn setup(env: Env) -> Setup {
        setup(&env)
    }
}

fn setup(env: &Env) -> Setup {
    env.storage().instance().get(&Key::Setup).unwrap()
}
