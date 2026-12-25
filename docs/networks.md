# Testnet, and the spare

The live app, the examples and the proof are all on testnet. The addresses are in the [README](../README.md#where-it-stands). From 22 to 23 December the app ran on futurenet instead. This is why it moved, and why it moved back.

| Futurenet, the spare | |
|---|---|
| Preorder contract | [`CC6GYMA3UBUTY5ZN4JJSQU2G5FXMBDFAHKJPEGDNXPOLH642KJG3RS7H`](https://lab.stellar.org/r/futurenet/contract/CC6GYMA3UBUTY5ZN4JJSQU2G5FXMBDFAHKJPEGDNXPOLH642KJG3RS7H) |
| Practice contract | [`CCWKLBUWTLEB3Z2FAZLWOIQLZCBLLIS3P62NFFEWYKILBWXZW2N75S44`](https://lab.stellar.org/r/futurenet/contract/CCWKLBUWTLEB3Z2FAZLWOIQLZCBLLIS3P62NFFEWYKILBWXZW2N75S44) |

To use it, copy `app/lib/network.futurenet.json` over `app/lib/network.json`.

## 22 December: the move to futurenet

On 22 December the live app couldn't open new preorders on testnet. Storing one would have cost about 610 XLM, and a transaction's fee field can't hold more than about 429. Stellar charges more for storage as the network's stored data grows, and testnet's price had jumped. Everything already there can still be read and checked. So the live app moved to futurenet, Stellar's other public test network, where uploading the preorder contract cost about 2 XLM instead of thousands. The same built files are on both: `preorder` is `f1990586b61c45d832078d93e4536a375c0aab63a59bb42a2ada3719ed9e8956` on each. Stellar can wipe futurenet without notice. If that happens, `npm run deploy` puts it all back.

## 23 December: back to testnet

Testnet raised the size at which its steep price starts from 11 GB of stored data to 13 GB. It held about 7.9 GB that evening and was growing by about half a gigabyte a day, which left about ten days of room. On the evening of 25 December it held 8.5 GB and had stopped growing. Opening a preorder costs 0.3 to 1.4 XLM again. Stellar says no more testnet resets are planned for 2026. So the app went back to where its proof is. The three endings and the fakes demo were played again there, and all four came out as they should.
