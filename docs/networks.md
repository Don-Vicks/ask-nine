# Why there are two networks

The addresses are in the [README](../README.md#where-it-runs).

On 22 December the live app couldn't open new preorders on testnet. Storing one would have cost about 610 XLM, and a transaction's fee field can't hold more than about 429. Stellar charges more for storage as the network's stored data grows, and testnet's price had jumped. Everything already there can still be read and checked. So the live app moved to futurenet, Stellar's other public test network, where uploading the preorder contract cost about 2 XLM instead of thousands. The same built files are on both: `preorder` is `f1990586b61c45d832078d93e4536a375c0aab63a59bb42a2ada3719ed9e8956` on each. Stellar can wipe futurenet without notice. If that happens, `npm run deploy` puts it all back.
