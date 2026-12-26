# What we wrote ourselves, and why

Two parts of Ask Nine do jobs that existing Stellar and drand tools also do. Here is what's out there, why we wrote a smaller one, and what real money should use instead.

## The fingerprint account

[contracts/account](../contracts/account/src/lib.rs) is a contract with one passkey as its only owner. It checks that the fingerprint was asked for, that the phone checked the person, and that the signature is for this exact action.

- **What exists:** [passkey-kit](https://github.com/stellar/passkey-kit), its sibling smart-account-kit, and OpenZeppelin's [smart accounts for Stellar](https://developers.stellar.org/docs/tools/openzeppelin-contracts). Those can have several keys, spending rules and a way to change them.
- **Why ours:** a buyer signs two things, an order and an answer, and needs none of that. One key and one check is short enough to read in full. The app does the narrowing instead: before it asks for a fingerprint, it refuses anything but the call being made and the one payment the person was shown ([lib/chain.ts](../app/lib/chain.ts)).
- **What it lacks:** a second key, a way back in if the passkey is lost, and a check of which website asked. Nobody outside the project has audited it.
- **For real money:** OpenZeppelin's accounts, on a version that's been audited, with a second key added when someone signs up. The preorder contract wouldn't change: it takes any Stellar address.

## Paying Stellar's fees

The person signs what they agree to, and somebody else can send it and pay. On testnet that's a throwaway account in each browser, which gets free test money. With real money it would be our server, or a relayer such as OpenZeppelin's: it would take the signed permission, check that it's for an order, an answer or a payout on this contract, and send it from its own account, with a limit for each person. The signature is already separate from the fee, so only the sending part of [lib/chain.ts](../app/lib/chain.ts) would change. We haven't built it.

## The sealed answers

[lib/drand.ts](../app/lib/drand.ts) locks an answer so it opens only when drand publishes a later number. This is identity-based encryption (Boneh and Franklin's), with the round as the identity.

- **What exists:** drand's own [tlock-js](https://github.com/drand/tlock-js), made for locking files of any size. Kudelski Security [reviewed that work](https://docs.drand.love/blog/2023/05/26/tlock-security-assessment) in 2023.
- **Why ours:** an answer is a few bytes, and it's stored on Stellar, where every byte is paid for. Ours adds 96 bytes and nothing else. The curve arithmetic isn't ours: it's [noble-curves](https://github.com/paulmillr/noble-curves).
- **What it lacks:** the seal alone doesn't show if someone changed it. The contract covers that: it keeps a hash of each answer, tied to that preorder and place, and refuses one that doesn't match. Nobody outside the project has audited it.
- **For real money:** tlock-js, or a review of this one.

## Keys in the test runs

The preorders played by scripts (`npm run crowd` and `npm run dollars`) use the same account contract, but each key is made and held by the script, not by a phone. A browser that can't do passkeys can keep a key like that too. You can tell them apart on Stellar: a script's signature says its origin is `browser-key`. The order placed [from a real phone](../evidence/README.md#ordering-from-a-real-phone) says `https://asknine.vercel.app`, and carries the marks of a real passkey.
