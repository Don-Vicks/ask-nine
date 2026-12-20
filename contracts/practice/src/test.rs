extern crate std;

use super::*;
use preorder::{PreorderContract, PreorderContractClient, Status, Terms};
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token::TokenClient,
    String,
};

const PRICE: i128 = 50 * 10_000_000;

/// Uses the real bot build, because practice buyers are deployed on the fly.
/// Run `stellar contract build` first.
fn bot_wasm() -> std::vec::Vec<u8> {
    let path = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../target/wasm32v1-none/release/bot.wasm"
    );
    std::fs::read(path).expect("run `stellar contract build` first")
}

#[test]
fn practice_buyers_order_with_practice_money() {
    let env = Env::default();
    env.ledger().set_timestamp(1_800_000_000);
    env.mock_all_auths();
    let asset = env.register_stellar_asset_contract_v2(Address::generate(&env));
    let token = asset.address();
    let market = env.register(PreorderContract, ());
    let bot = env.deployer().upload_contract_wasm(bot_wasm().as_slice());
    let practice = env.register(
        Practice,
        (Setup {
            market: market.clone(),
            token: token.clone(),
            bot,
        },),
    );
    StellarAssetClient::new(&env, &token).set_admin(&practice);
    let shop = PreorderContractClient::new(&env, &market);
    let client = PracticeClient::new(&env, &practice);
    let seller = Address::generate(&env);
    let id = shop.create(&Terms {
        seller: seller.clone(),
        token: token.clone(),
        item: String::from_str(&env, "Rain jacket"),
        shop: String::from_str(&env, "Northgate"),
        price: PRICE,
        upfront: 15 * 10_000_000,
        bond: 0,
        places: 20,
        minimum: 20,
        order_by: 1_800_086_400,
        deliver_by: 1_800_172_800,
        grace: 86_400,
        answer_secs: 60,
    });
    // From here only real permissions count.
    env.set_auths(&[]);

    let person = Address::generate(&env);
    client.money(&person, &MOST_MONEY);
    assert_eq!(TokenClient::new(&env, &token).balance(&person), MOST_MONEY);
    assert!(client.try_money(&person, &(MOST_MONEY + 1)).is_err());

    for _ in 0..4 {
        client.fill(&id, &PRICE, &5);
    }
    let p = shop.get_preorder(&id).unwrap();
    assert_eq!((p.orders, p.status), (20, Status::Open));
    assert_eq!(
        TokenClient::new(&env, &token).balance(&seller),
        20 * 15 * 10_000_000
    );
    assert!(client.try_fill(&id, &PRICE, &1).is_err());
    assert!(client.try_fill(&id, &PRICE, &6).is_err());

    // Nobody else can make a practice buyer act.
    let buyer = shop.get_place(&id, &1).unwrap().buyer;
    let stranger = BotClient::new(&env, &buyer);
    let hash = BytesN::from_array(&env, &[0; 32]);
    assert!(stranger
        .try_answer(&market, &id, &hash, &Bytes::new(&env))
        .is_err());
}
