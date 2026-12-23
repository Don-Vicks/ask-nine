# What it doesn't do

The short version is in the [README](../README.md#what-it-doesnt-do).

- **Without a bond, it doesn't cover the upfront part.** Once enough people order, that money is the seller's.
- **It doesn't judge quality.** Buyers are asked if it came, not if it's good.
- **It doesn't cover one lost parcel.** If yours is one of a few that never came, the seller is still paid.
- **It can't always spot fake buyers.** See [Fake buyers](fake-buyers.md).
- **Who was picked is public, by place number.** The app must never show the seller which number belongs to whom, or they could pressure the people being asked.
- **Somebody has to start each step.** Any browser with the preorder open does the next one when it's due. With a database set up, our server does it too, once a day, for preorders with a photo, description or address saved. The live site has had one since 21 Dec. If nobody does, the money stays held until someone looks.
- **It doesn't get you dollars.** Buyers pay in a dollar token on Stellar. On the test network the app hands out practice money; for real use, buyers in Nigeria would need a way in from naira, such as a Stellar anchor or an exchange. That isn't built.
- **Buyers can lie.** Saying "no" gets a buyer their held money back even if it came, if enough others do the same. One lie rarely changes the result, but if 4 in 10 of 25 buyers lie, an honest seller is paid about 41% of the time.
- **The seller can stop after it goes ahead.** Buyers get the held part back plus any bond, and the seller keeps the upfront part.
- **An account is one fingerprint key.** It moves to your other devices if your phone syncs its keys. Lose the key and the account is gone, because there's no second one to add.

There's no admin and no way to upgrade the contract. Nobody can change an offer, or move held money, outside these rules.
