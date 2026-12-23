# Why there are two networks

The addresses are in the [README](../README.md#where-it-runs).

On 22 December the live app couldn't open new preorders on testnet. Storing one would have cost about 610 XLM, and a transaction's fee field can't hold more than about 429. Stellar charges more for storage as the network's stored data grows, and testnet's price had jumped. Everything already there can still be read and checked. So the live app moved to futurenet, Stellar's other public test network, where uploading the preorder contract cost about 2 XLM instead of thousands. The same built files are on both: `preorder` is `f1990586b61c45d832078d93e4536a375c0aab63a59bb42a2ada3719ed9e8956` on each. Stellar can wipe futurenet without notice. If that happens, `npm run deploy` puts it all back.

**23 December: testnet's price is back down, for now.** Simulating a new preorder there costs about 1.4 XLM (0.4 on futurenet). Testnet now charges its steep price above 11 GB of stored data. It held about 7.7 GB, and grew by about 0.1 GB in under three hours. At that pace it reaches the limit again in days, so the live app stays on futurenet.
