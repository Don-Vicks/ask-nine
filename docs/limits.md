# What it doesn't do

The short version is in the [README](../README.md#what-it-doesnt-do).

- **Without a bond, it doesn't cover the upfront part.** Once enough people order, that money is the seller's.
- **It doesn't judge quality.** Buyers are asked if it came, not if it's good.
- **It doesn't cover one lost parcel.** If yours is one of a few that never came, the seller is still paid.
- **It can't always spot fake buyers.** See [Fake buyers](fake-buyers.md).
- **Who was picked is public, by place number and Stellar account.** The app never shows the seller which number belongs to whom. But a shop that recognises an account could bribe or pressure that buyer before asking closes, and a buyer could prove how they voted by sharing the secret part of their sealed answer. The random draw stops a shop choosing its friends beforehand. It doesn't stop this.
- **Somebody has to start each step.** Any browser with the preorder open does the next one when it's due. With a database set up, our server does it too, once a day, for preorders with a photo, description or address saved. The live site has had one since 21 Dec. If nobody does, the money stays held until someone looks.
- **It doesn't get you dollars.** Buyers pay in a dollar token on Stellar. On the test network the app hands out practice money; for real use, buyers in Nigeria would need a way in from naira, such as a Stellar anchor or an exchange. That isn't built.
- **Buyers can lie.** Saying "no" gets a buyer their held money back even if it came, if enough others do the same. With a bond the size of the upfront part, they'd get everything back and keep the item. One lie rarely changes the result: if 5 of 25 buyers lie, an honest seller is still always paid. If 10 of 25 do, it's about 28% of the time.
- **Silence counts against the shop.** Silent buyers are replaced, but if fewer than seven answer in the end, buyers are refunded, bond included, even if everything came. So a shop has to remind its buyers.
- **The contract allows a very short time to answer.** A shop could open a preorder that gives buyers one minute, so most miss it and its fakes decide. The app won't let you buy from one that gives less than a day, but someone calling the contract directly gets no such warning.
- **The seller can stop after it goes ahead.** Buyers get the held part back plus any bond, and the seller keeps the upfront part.
- **Anyone can type any shop name.** A preorder page shows how the same account's other preorders went, read from Stellar. That's a record, not a check on who they are: a shop could also build one up with its own accounts.
- **Reminders about dates come once a day.** Our server looks each morning, so "due in two days" can be up to a day late. The other messages go out as things happen, when someone's browser or our server notices.
- **Notifications depend on the browser.** Some have none, and an iPhone needs the site on its Home Screen. Browsers inside apps like Instagram may not have fingerprints either. If they don't, we ask people to open the link in their own browser.
- **An account is one fingerprint key.** It moves to your other devices if your phone syncs its keys. Lose the key and the account is gone, because there's no second one to add.

There's no admin and no way to upgrade the contract. Nobody can change an offer, or move held money, outside these rules.
