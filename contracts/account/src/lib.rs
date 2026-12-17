#![no_std]
//! An account that opens with a fingerprint or face, through a passkey.
//!
//! The phone keeps the secret key and never shows it to anyone. This contract
//! holds the matching public key, and checks that each action was signed by it.
//! There's no way to change the key or add another one.

#[cfg(test)]
mod test;

use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractimpl, contracttype,
    crypto::Hash,
    Bytes, BytesN, Env, Vec,
};

#[contract]
pub struct Account;

/// What the phone returns when someone uses their passkey.
#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Passkey {
    pub authenticator_data: Bytes,
    pub client_data: Bytes,
    pub signature: BytesN<64>,
}

#[contracttype]
enum Key {
    PublicKey,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    BadPasskey = 1,
    WrongAction = 2,
    NotConfirmed = 3,
}

/// Every passkey signature's client data starts with exactly this.
const PREFIX: &[u8] = b"{\"type\":\"webauthn.get\",\"challenge\":\"";
/// A 32-byte challenge in base64url, and the quote after it.
const CHALLENGE: usize = 43;
/// Where the flags are in the authenticator data: after a 32-byte site hash.
const FLAGS: u32 = 32;
/// The person was there, and the phone checked who they are.
const PRESENT_AND_VERIFIED: u8 = 0x01 | 0x04;

#[contractimpl]
impl Account {
    pub fn __constructor(env: Env, public_key: BytesN<65>) {
        env.storage().instance().set(&Key::PublicKey, &public_key);
        stay_alive(&env);
    }

    pub fn public_key(env: Env) -> BytesN<65> {
        env.storage().instance().get(&Key::PublicKey).unwrap()
    }
}

#[contractimpl]
impl CustomAccountInterface for Account {
    type Signature = Passkey;
    type Error = Error;

    fn __check_auth(
        env: Env,
        payload: Hash<32>,
        passkey: Passkey,
        _contexts: Vec<Context>,
    ) -> Result<(), Error> {
        let flags = passkey
            .authenticator_data
            .get(FLAGS)
            .ok_or(Error::BadPasskey)?;
        if flags & PRESENT_AND_VERIFIED != PRESENT_AND_VERIFIED {
            return Err(Error::NotConfirmed);
        }

        // The signed challenge has to be this exact action.
        let mut expected = [0u8; PREFIX.len() + CHALLENGE + 1];
        expected[..PREFIX.len()].copy_from_slice(PREFIX);
        base64url(
            &payload.to_array(),
            &mut expected[PREFIX.len()..PREFIX.len() + CHALLENGE],
        );
        expected[PREFIX.len() + CHALLENGE] = b'"';
        let expected = Bytes::from_array(&env, &expected);
        if passkey.client_data.len() < expected.len() {
            return Err(Error::BadPasskey);
        }
        if passkey.client_data.slice(..expected.len()) != expected {
            return Err(Error::WrongAction);
        }

        let mut signed = passkey.authenticator_data;
        signed.append(&env.crypto().sha256(&passkey.client_data).into());
        let digest = env.crypto().sha256(&signed);
        // Stops everything if the signature is wrong.
        env.crypto()
            .secp256r1_verify(&Self::public_key(env.clone()), &digest, &passkey.signature);
        stay_alive(&env);
        Ok(())
    }
}

fn stay_alive(env: &Env) {
    let max = env.storage().max_ttl();
    env.storage().instance().extend_ttl(max / 2, max);
}

/// Base64url without padding.
fn base64url(input: &[u8; 32], out: &mut [u8]) {
    const LETTERS: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    for (i, letter) in out.iter_mut().enumerate() {
        let bit = i * 6;
        let (byte, shift) = (bit / 8, bit % 8);
        let next = *input.get(byte + 1).unwrap_or(&0) as u16;
        let pair = (input[byte] as u16) << 8 | next;
        *letter = LETTERS[(pair >> (10 - shift) & 63) as usize];
    }
}
