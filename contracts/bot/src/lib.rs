#![no_std]
//! A practice buyer. Test network only.
//!
//! It orders and answers like anyone else, through the same public calls, when
//! the practice contract that made it says so.

use soroban_sdk::{
    contract, contractclient, contractimpl, symbol_short, Address, Bytes, BytesN, Env,
};

#[contractclient(name = "MarketClient")]
pub trait Market {
    fn order(env: Env, id: u64, buyer: Address) -> u32;
    fn answer(env: Env, id: u64, buyer: Address, commitment: BytesN<32>, sealed: Bytes);
}

#[contract]
pub struct Bot;

#[contractimpl]
impl Bot {
    pub fn __constructor(env: Env, owner: Address) {
        env.storage()
            .instance()
            .set(&symbol_short!("owner"), &owner);
    }

    pub fn order(env: Env, market: Address, token: Address, price: i128, id: u64) -> u32 {
        owner(&env).require_auth();
        let me = env.current_contract_address();
        // Says yes in advance to the one transfer that ordering makes.
        env.authorize_as_current_contract(soroban_sdk::vec![
            &env,
            soroban_sdk::auth::InvokerContractAuthEntry::Contract(
                soroban_sdk::auth::SubContractInvocation {
                    context: soroban_sdk::auth::ContractContext {
                        contract: token,
                        fn_name: symbol_short!("transfer"),
                        args: soroban_sdk::IntoVal::into_val(
                            &(me.clone(), market.clone(), price),
                            &env
                        ),
                    },
                    sub_invocations: soroban_sdk::vec![&env],
                }
            )
        ]);
        MarketClient::new(&env, &market).order(&id, &me)
    }

    pub fn answer(env: Env, market: Address, id: u64, commitment: BytesN<32>, sealed: Bytes) {
        owner(&env).require_auth();
        let me = env.current_contract_address();
        MarketClient::new(&env, &market).answer(&id, &me, &commitment, &sealed);
    }
}

fn owner(env: &Env) -> Address {
    env.storage()
        .instance()
        .get(&symbol_short!("owner"))
        .unwrap()
}
