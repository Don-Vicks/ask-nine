extern crate std;

use super::*;
use p256::ecdsa::{signature::hazmat::PrehashSigner, Signature, SigningKey};
use soroban_sdk::{vec, IntoVal, InvokeError};

struct World {
    env: Env,
    id: soroban_sdk::Address,
    key: SigningKey,
}

fn world() -> World {
    let env = Env::default();
    let key = SigningKey::from_bytes(&[7u8; 32].into()).unwrap();
    let point = key.verifying_key().to_encoded_point(false);
    let public: BytesN<65> = BytesN::from_array(&env, point.as_bytes().try_into().unwrap());
    let id = env.register(Account, (public,));
    World { env, id, key }
}

fn client_data(challenge: &[u8; 32]) -> std::string::String {
    let mut out = [0u8; 43];
    base64url(challenge, &mut out);
    std::format!(
        "{{\"type\":\"webauthn.get\",\"challenge\":\"{}\",\"origin\":\"http://localhost:3000\",\"crossOrigin\":false}}",
        std::str::from_utf8(&out).unwrap()
    )
}

impl World {
    fn passkey(&self, client_data: &str, flags: u8, key: &SigningKey) -> Passkey {
        let env = &self.env;
        let mut auth = Bytes::from_array(env, &[9; 32]);
        auth.push_back(flags);
        auth.extend_from_array(&[0, 0, 0, 1]);
        let client_data = Bytes::from_slice(env, client_data.as_bytes());
        let mut signed = auth.clone();
        signed.append(&env.crypto().sha256(&client_data).into());
        let digest = env.crypto().sha256(&signed).to_array();
        let signature: Signature = key.sign_prehash(&digest).unwrap();
        let signature = signature.normalize_s().unwrap_or(signature);
        Passkey {
            authenticator_data: auth,
            client_data,
            signature: BytesN::from_array(env, &signature.to_bytes().into()),
        }
    }

    fn check(
        &self,
        payload: &[u8; 32],
        passkey: Passkey,
    ) -> Result<(), Result<Error, InvokeError>> {
        self.env.try_invoke_contract_check_auth::<Error>(
            &self.id,
            &BytesN::from_array(&self.env, payload),
            passkey.into_val(&self.env),
            &vec![&self.env],
        )
    }
}

const ACTION: [u8; 32] = [0xfb; 32];

#[test]
fn base64url_matches_known_values() {
    let encode = |input: [u8; 32]| {
        let mut out = [0u8; 43];
        base64url(&input, &mut out);
        std::string::String::from_utf8(out.to_vec()).unwrap()
    };
    // From Python's base64.urlsafe_b64encode.
    assert_eq!(
        encode([0xfb; 32]),
        "-_v7-_v7-_v7-_v7-_v7-_v7-_v7-_v7-_v7-_v7-_s"
    );
    let counting: [u8; 32] = core::array::from_fn(|i| i as u8 * 8);
    assert_eq!(
        encode(counting),
        "AAgQGCAoMDhASFBYYGhweICIkJigqLC4wMjQ2ODo8Pg"
    );
}

#[test]
fn the_right_passkey_opens_it() {
    let w = world();
    let good = w.passkey(&client_data(&ACTION), 0x05, &w.key);
    assert_eq!(w.check(&ACTION, good), Ok(()));
}

#[test]
fn a_passkey_used_for_one_action_does_not_allow_another() {
    let w = world();
    let good = w.passkey(&client_data(&ACTION), 0x05, &w.key);
    assert_eq!(w.check(&[1; 32], good), Err(Ok(Error::WrongAction)));
}

#[test]
fn someone_elses_passkey_is_refused() {
    let w = world();
    let other = SigningKey::from_bytes(&[8u8; 32].into()).unwrap();
    let bad = w.passkey(&client_data(&ACTION), 0x05, &other);
    assert!(w.check(&ACTION, bad).is_err());
}

#[test]
fn the_phone_must_have_checked_the_person() {
    let w = world();
    for flags in [0x00, 0x01, 0x04] {
        let weak = w.passkey(&client_data(&ACTION), flags, &w.key);
        assert_eq!(w.check(&ACTION, weak), Err(Ok(Error::NotConfirmed)));
    }
}

#[test]
fn the_action_cannot_be_hidden_elsewhere_in_the_data() {
    let w = world();
    let real = client_data(&ACTION);
    let moved = std::format!("{}{}", client_data(&[1; 32]), real);
    let bad = w.passkey(&moved, 0x05, &w.key);
    assert_eq!(w.check(&ACTION, bad), Err(Ok(Error::WrongAction)));
    let created = real.replace("webauthn.get", "webauthn.new");
    let bad = w.passkey(&created, 0x05, &w.key);
    assert_eq!(w.check(&ACTION, bad), Err(Ok(Error::WrongAction)));
    let bad = w.passkey("{}", 0x05, &w.key);
    assert_eq!(w.check(&ACTION, bad), Err(Ok(Error::BadPasskey)));
}
