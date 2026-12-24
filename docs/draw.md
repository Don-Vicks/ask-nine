# The draw and the sealed answers

The short version is in the [README](../README.md#how-the-pick-stays-fair-and-the-answers-secret).

## How the pick works

1. The seller calls `delivered`. The contract picks a round of [drand](https://drand.love) at least 60 seconds away. drand is a public random number made by many organisations together, every 3 seconds.
2. Anyone calls `draw` with that round's signature. The contract checks it against drand's public key, so a wrong or made-up number is refused. It then works out the same random number drand shows on its site.
3. That number, with the preorder's own id, picks nine places. The rule is in `pick` in [lib.rs](../contracts/preorder/src/lib.rs), and anyone can repeat it.
4. If more people need asking, the contract waits for a new number. Nobody can work out early who's next.

## How answers stay secret

A buyer sends a hash of their answer, and the answer itself sealed so it can be opened only after asking closes. After that, anyone can open it, so buyers only act once. The contract checks each opened answer against its hash. The seal is encryption to a future drand round: the round's signature is the missing half of the key, and it doesn't exist yet. Sealing is the app's job. The contract can't tell whether it was done properly, and an answer nobody can open counts as silence.
