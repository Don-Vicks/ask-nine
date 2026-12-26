# Evidence

What was checked, when, and what it found. Newest first. Most entries link to something you can open or run.

## 26 December 2026

### A fifth AI review, and the fixes

| Found | What we did |
|---|---|
| The shop's list opened the moment the last place sold, before that buyer's address arrived. A shop that looked twice could tell whose it was | The list opens once every address is in, or an hour after orders close (`routes.test.ts`) |
| Photos could keep where they were taken in a second, hidden copy inside the file | Everything but the picture is taken out, in the browser and again on the server |
| Shops couldn't sell in USDC from the app | They can choose it on the form. Tried on the live site: #247, with a $300 bond the app bought |
| Every finished example had a bond | Played [#246](../docs/proof.md#40-buyers-no-bond-and-nothing-came) without one: nothing came, and buyers got $35 of their $50 |
| The account that pays our server's fees was never topped up | It's checked twice a day, and changed when it runs low |
| Nothing checked the pages in a browser | `npm run pages` does, here and in CI |

The new code had its own review before we recorded any of this. It found that two tabs could still open a second preorder with a second bond, that phones could refuse the fingerprint after a long wait for USDC, that **My shop** added two kinds of money together, and that the photo cleaner broke some older photos. All four are fixed, and all but the fingerprint and the totals have tests.

### A sixth AI review, and the fixes

| Found | What we did |
|---|---|
| Money paid or refunded into an account couldn't be sent out of the app | **Send test USDC**, to another Stellar wallet. [The first on the live site](https://stellar.expert/explorer/testnet/tx/149979ea5a1d8ce160c8c6654f7aed68c017a4591916b76bb678abde0e611211), tapped twice and sent once |
| The fake-buyer check could accuse an honest buyer: over a crumb of money, or money that moved before the shop's got there | It counts only money that came before the order and adds up to a tenth of the price. What came later is mentioned, not called fake. We ran the old and new checks over 250 preorders, and the flags were the same |
| A shop can say "delivered" weeks early, when buyers aren't looking | The page, the notification and the email say how early it is |
| **Try to cheat it** didn't have 40 orders, the size we suggest, or 3 in 10 answering | It has both, and starts on 40 |
| The form suggested 40 places but went ahead at 20 | It goes ahead at 30 unless the shop changes it |

Two more reviewers read these changes before they went live. They found that a payment could be called lost when Stellar's server was only running behind, and that USDC could be sent to a token's own contract, where nobody could move it. Both are fixed and tested.

## 25 December 2026

### A fourth AI review

Again by separate AI models, given only the repo and the live site. One read the contracts and the server for security, one used the live site, and one checked every claim.

| Found | What we did |
|---|---|
| Anyone could send a refund, or the shop's payout, through about a hundred other contracts, so the last step failed. The contract keeps the money for its owner, but the app said it had landed and never sent it on | Our server and the browser now look for money kept this way and send it. The app only says a refund has landed when nothing is owed |
| "Nobody can follow the crowd" isn't true if more buyers are asked: by then the first answers are public | Reworded, and added to [limits](../docs/limits.md) |
| "A few can't change the result" was too strong: with half the others silent, four liars of 20 often do | "One or two rarely change the result" |
| `npm run check` stopped at one dropped connection, and counted a busy server as a failed transaction | It asks again, and says when it couldn't find out |
| Every example had 20 buyers, the weakest size | Played one with [40, most of them silent](../docs/proof.md#40-buyers-and-most-of-them-never-answer) |
| People who already hold digital dollars couldn't pay with them | Buyers can pay in Circle's test USDC, on [#238](https://asknine.vercel.app/p/238) then, and [#249](https://asknine.vercel.app/p/249) now |
| The docs didn't say why we wrote our own account and sealing code | [What we wrote ourselves, and why](../docs/our-own.md) |

The USDC work was then reviewed on its own, before it went live. That found the browser's own check would have accused strangers who used the same exchange as a shop, that a shop could wipe a warning by paying a crowd, and that one paying hundreds of helpers could keep the check from finishing. All three are fixed, with tests.

### A whole preorder in Circle's test USDC

Every preorder before this one used practice dollars we made ourselves. #215 used USDC from Circle's own testnet issuer, on the same live contract: 20 orders of $50, 8 yes and 1 no, and the shop paid. [Every step](../docs/proof.md#paid-in-a-dollar-we-didnt-make), or `npm run check testnet 215`. The accounts are ours, made by a script.

- **Found while playing it:** when buyers order together, some miss their place and try again. 11 of the 31 order attempts failed that way. All 20 got in, and a miss moves no money.

### A third AI review

Reviewers went through the code, the live site and the claims again, with more tests taken out to see what notices.

| Found | What we did |
|---|---|
| A crowd of decoy preorders could keep the morning and evening check from one whose real answers were about to be dropped | It starts with those, by how soon and how much money, and a miss no longer costs one its place. [Enough decoys could still use up its time](../docs/limits.md) |
| A copied sign-in worked again for five minutes, even after signing out | Each works once, and none from before signing out |
| A shop could pay its fakes through a second preorder's bond, and the check on its money wouldn't see it | It does now (`npm run attacks`, A07) |
| Typing 30.5 for the share, or anything that isn't a whole number, stopped the page for sellers | It shows what's wrong. A test types the odd ones |
| A shop that called off its own preorder was told too few people had ordered | It says "You called it off" |
| The live site hid the preorder paid in Circle's test USDC | [It shows it](https://asknine.vercel.app/p/215) |
| We told shops to offer 40, but the form started at 20 | It starts at 40, and says what 3 in 10 replying would mean |

### A review of the server

An AI reviewer took the server's guards out one at a time in a copy, to see if the tests noticed. This is what it and the review before it found:

| Found | What we did |
|---|---|
| Hundreds of empty preorders could use up the time of the morning and evening check, and one that was due could wait half a day | It does what's due first, skips empty ones with nothing to do, and still tries any it had no time to read |
| When Stellar was too busy to answer, the check on the shop's money could look clean, or drop a warning it had already found | It says it couldn't check everything, and a warning stays until a full check clears it |
| Signing out only cleared the browser. A copied session still worked | Signing out ends every session that account has, on the server |
| A shop could name itself Ask Nine and send buyers a link in a notification | Its updates start "Update from the shop", and web addresses are left out |
| No test ran the private pages the way a browser does | One does now, for each of them (`lib/server/routes.test.ts`) |

### Another AI review, and the fixes

Six AI reviewers, given a clean copy of the repo and the live site, looked for claims that don't hold and ways to break it. The tests, the contract hash and all 163 linked transactions held up. This is what didn't:

| Found | What we did |
|---|---|
| The app signed any permission Stellar's server asked for, checking only whose it was | It now refuses anything but the call being made and the one payment the person was shown. Tested with ten wrong ones (`lib/chain.test.ts`), then on testnet: a whole preorder ([#204](https://asknine.vercel.app/p/204)) and a shop funding fakes ([#203](https://asknine.vercel.app/p/203)) |
| One sealed answer that can't be opened made our server ask again and again without a pause | It waits, and the contract drops that answer in time (`lib/market.test.ts`) |
| A shop paying its fakes from a second wallet isn't seen, and a clean check showed a green tick | It can't be seen from the shop's account. The page says so now, without the tick, and so do the docs |
| We played down what false "no" answers can do | [The odds are worked out](../docs/fake-buyers.md#when-buyers-lie), the page for shops says it, and [Try to cheat it](https://asknine.vercel.app/cheat) plays it |
| "Try to cheat it" only had 200 orders, where cheating is hardest | It starts at 20 orders, with half the others answering |
| The Watch page gave the wrong date for two of its examples | Fixed |

### Ordering from a real phone

Our own phone, in an ordinary preorder on the live site: [#198](https://asknine.vercel.app/p/198), run by our own test shop. Asking closes on 27 December at 19:36 UTC, and its page shows how it ended.

- **Ordered from the phone:** [the order](https://stellar.expert/explorer/testnet/tx/16044ac80c43e198459cb44c481b23a9da6906bef9c259058eaf00392ec403b0), buyer 1, size M. It was signed with a real passkey: the signature in that transaction names `https://asknine.vercel.app` as its origin, and says the phone checked the person and that the passkey is backed up. Our scripts' keys say `browser-key` instead.
- **Notifications reached it:** first the shop's update, then more as the preorder moved on. We noted that they came, not how long each took.
- **Answered from a computer:** the first nine came out five yes and four no, so 11 more were asked, this buyer among them. [The answer](https://stellar.expert/explorer/testnet/tx/eb7f4975a3fd09708f6bff80a426282cb166cd131ac76da061d16f12041d7494) is signed by the same account with its passkey. The other 19 buyers are played by us.
- **One mix-up, fixed:** the notification for buyers who weren't picked began "Has your Ankara two-piece come?", too close to the question itself. It now says they weren't picked this time.
- The other 19 buyers are our practice contract, which filled the places and answers for them.
- [Nine were picked](https://stellar.expert/explorer/testnet/tx/3b3d19301aefb0c9484330a32c5a92d56529d95c2ef145291f8be038bd0d6342), and the phone's buyer wasn't one. We had the practice buyers answer 5 yes and 4 no, so that everyone left gets asked, the phone included. Answering from it isn't tested yet.

### Two whole preorders, 20 separate accounts each

Reviewers kept pointing out that one practice contract played the buyers in our examples, and that #33, the first try with 20 accounts, never ended. So `npm run crowd` plays one where every buyer has their own key, signs their own order and seals their own answer.

- [#196](https://asknine.vercel.app/p/196): 8 yes, 1 no. The shop was paid.
- [#195](https://asknine.vercel.app/p/195): 0 yes, 9 no. All 20 accounts got $50 back.
- [Every transaction](../docs/proof.md). All 40 accounts are ours, made by a script. None of them is a customer.
- **Found while playing them:** the script read 20 balances at once at the very end, and Stellar's test server stopped answering. The preorders themselves had finished. It reads five at a time now.

### One command for the claims

`npm run check` used to work out the three examples. It now also checks that the live contract's hash is the one saved in this repo (`f1990586…`), and that every testnet transaction linked in these docs went through.

## 24 December 2026

### A stranger's review of the code and the claims

We gave an AI reviewer, with no help from us, a clean copy of the repo and the live link, and asked it to prove us wrong. It built the contracts and got the same files as the ones on Stellar, ran every command in [AGENTS.md](../AGENTS.md) it could, worked out the odds table with code of its own, and looked up all 89 transaction links. Those held up. This is what didn't:

| What it found | What we did |
|---|---|
| A shop could open only the answers it likes, wait for the rest to be dropped, and be paid, if nobody else looked. Our server only followed preorders with something saved on our site | The server now looks at every preorder, morning and evening. It's in [attacks](../attacks) as A09, with a test of real answers being dropped and of one person stopping it. The contract is the same, so it still needs somebody watching: see [limits](../docs/limits.md) |
| Preorder pages said "One moment" to anything that doesn't run JavaScript | They say what the preorder is and how it ended straight away |
| The money test said "random prices" and always used the same one | It does now, and one in ten has up to 200 places |
| The attack list was padded | Three that weren't ways to cheat are gone |
| Some links here opened the wrong preorder, two sources had vanished, and one date was a day out | Fixed or removed |
| The bond cancels out the money a shop gets to start with | True, and it's the shop's choice. [What each way costs](../docs/market.md#what-makes-it-hard-for-small-shops) |

Its biggest doubt is still open: no real shop has used Ask Nine.

### Every step, from both sides

We walked the live site twice, once as a shop and once as a buyer, and wrote down every point where someone would be stuck or not know it was their turn. All the accounts were ours.

| What we found | What we did |
|---|---|
| A shop was never told about anything: orders, closing, or being paid | It's notified at each stage |
| A buyer only heard if they were picked | They also hear when it goes ahead, when theirs is sent, about updates, and how it ends |
| Nothing said how to start selling, or how to get back to your shop | [For shops](https://asknine.vercel.app/shop), which becomes My shop |
| A shop couldn't see its money added up | My shop shows what's been paid and what's held |
| Buyers were told to ask the shop, with no way to | The shop can add a WhatsApp number or an Instagram name |
| A buyer who wasn't picked and got nothing was told there was nothing to do | They're told to message the shop before it's settled |
| "On its way" vanished when a buyer changed phone | They can check again with their fingerprint |
| Opening the link inside an app like Instagram could leave an account behind there | If that browser has no fingerprint sign-in, we ask them to open the link in their own |
| Practice and the replays only showed the buyer | Practice has a switch between the two phones, and each replay step shows what both see |

The text of a notification is sealed for that one browser, so Google's or Apple's service can't read it. The ones for the shop never say who was picked.

### Running a shop

- A shop that sells clothes had no way to ask for a size. Now it lists its sizes, each buyer picks one, and once orders close the shop sees how many of each to cut.
- The shop ticks parcels off as they go out, and each buyer sees when theirs was sent. It can post updates until it says everything's delivered. After that it can't: buyers are being asked by then.
- None of this shows the shop which buyer number is whose. The list is in name order, and each line has a stand-in for the account.
- **Checked on testnet:** `lib/server/try.ts` against the running site, with every refusal ([#40](https://asknine.vercel.app/p/40)). In Chrome at phone size, one browser was the shop and another a buyer, and practice buyers filled the other 19 places ([#41](https://asknine.vercel.app/p/41)). All our own accounts. No real shop has used it.

### Test orders on testnet, one transaction each

These are our own test accounts, run by scripts and by hand. None of them is a customer. Unlike #20, #21 and #22, where one contract plays all but one of the buyers, each buyer here has their own account and signs their own order.

**A whole preorder with 20 separate accounts: [#33](https://asknine.vercel.app/p/33)**

20 browsers on the live site each signed up with a passkey (a simulated fingerprint) and ordered, four at a time, in 40 to 98 seconds each. Nine were picked. Eight answered and one stayed silent on purpose. The answers stayed sealed until 22:30 Lagos time on 24 December, then opened together: 7 yes and 1 no. The silent buyer was replaced by another random one. That buyer's test browser is gone, so they'll be silent too, and #33 will go on replacing them for some days before it ends.

| Step | On Stellar |
|---|---|
| Opened | [tx](https://stellar.expert/explorer/testnet/tx/ab7c02d2541e759d3966ad0f9943fdac6c9e5bf37bbed67f017531e94c5eb634) |
| 20 orders | [1](https://stellar.expert/explorer/testnet/tx/9779c924843b4a98d7cba24c185be390534136762fcf1f6ce7e557a7b4c07f7c) [2](https://stellar.expert/explorer/testnet/tx/ad5b9508f4c7f2ff8cbc27aeabfc824bd168cc21d5cef9def63e7b579039ef90) [3](https://stellar.expert/explorer/testnet/tx/456675dc3c86dfd5e88f90175934acae0b70d0bfd0fcf2b55dd12a6cbf3a3949) [4](https://stellar.expert/explorer/testnet/tx/1c7f5be43380b054d2c655a408fbb2b7c928439935bf11146b7f92eb142ae605) [5](https://stellar.expert/explorer/testnet/tx/dae29dca432c34b3b02c0efef48a6609941390dfdd98622e843f07a0d661fb3a) [6](https://stellar.expert/explorer/testnet/tx/1b72f2659d21ba03e0e7560ab2f93d571701882613625d548f663fdc4aba6f04) [7](https://stellar.expert/explorer/testnet/tx/c3d51fe6eb050bdf369d23c752a71d3e7b2cb0d2f5cd8a99b13178d4aa3bb11e) [8](https://stellar.expert/explorer/testnet/tx/9b429ebe1bcb27906fe9c81694a9e10256a930df8ce9b910913148e091029741) [9](https://stellar.expert/explorer/testnet/tx/eb9883fcb5bc7c469267674c0828f5bb773749929ea27651ef27f5083ccbfc43) [10](https://stellar.expert/explorer/testnet/tx/0ed64b09cbbe2f7154625cb6ad8b33ba49aceff2e7890ea1e3baf3df6cd09d43) [11](https://stellar.expert/explorer/testnet/tx/6afb4030926647aefd030a41b01d8f4098be61c8e92b0c74edfb521f08b0efbf) [12](https://stellar.expert/explorer/testnet/tx/f596453de15b1dc3cd67b99e16e56131b2b4427895291bc3769d8b64146a0ab9) [13](https://stellar.expert/explorer/testnet/tx/76dced8e9b9aa4d3be7478641cea106de2f9812768668b7cafcd8ae9273320cb) [14](https://stellar.expert/explorer/testnet/tx/1d559f1c7f7930175bf527370355b4fcd62deb1d35f74981298a07a0bec786ff) [15](https://stellar.expert/explorer/testnet/tx/8befeb9d0e5b9786418f85c828cff2e8de59240c98a603dee53b75af9a76ff3e) [16](https://stellar.expert/explorer/testnet/tx/c50dcaff671f7a64febfb679b534f9bca36bd10a9b44a4ae6bc9a1bca48311ad) [17](https://stellar.expert/explorer/testnet/tx/cf2213cbc1a851ae952400f4f7d01fad8caa0ce3a3400c73b2c442210e027ed8) [18](https://stellar.expert/explorer/testnet/tx/b1e93663b5e80f940ccb1419407c72ea3775bf8325ff92c06da19978318df154) [19](https://stellar.expert/explorer/testnet/tx/3ae7707217316749dfabd9e384b3497ccb533e2f98d823f3f94781bbd05a3990) [20](https://stellar.expert/explorer/testnet/tx/da97069bfe16789ceddff0c29c5194e2757ce5fd938c084388a589b333b42bc1) |
| Minimum reached, the shop gets its part | [tx](https://stellar.expert/explorer/testnet/tx/da97069bfe16789ceddff0c29c5194e2757ce5fd938c084388a589b333b42bc1) |
| Shop says delivered; the draw is fixed to a future drand round | [tx](https://stellar.expert/explorer/testnet/tx/f19e8d1732cc583104f839b79742ef1a371ebe45fdcc59058f44805b88a25341) |
| Nine drawn, drand signature checked by the contract | [tx](https://stellar.expert/explorer/testnet/tx/86542a9cbd042770ace546dd0a9f93ce70175f0e1cf4073511452de9969acef7) |
| Eight sealed answers | [1](https://stellar.expert/explorer/testnet/tx/c49d9738a099be1d2fb0c6271dd3d3b56d38ba7d30483df7cdc2bebcfead6046) [2](https://stellar.expert/explorer/testnet/tx/b874c26e8a588ef93bcf7a369f21d2a31b13605fc5b8b8e5ca289fb242e8cb71) [3](https://stellar.expert/explorer/testnet/tx/2f967976a79ce1a3a364976419bc1dcc24d632b2f1dae2d992f33b0fc56429d3) [4](https://stellar.expert/explorer/testnet/tx/ed784587a674fac83ec46161786002df8cce6b259802dc6616d3e3401ba2c400) [5](https://stellar.expert/explorer/testnet/tx/0375200070aae656a27a6df9896b749311aa56d7052ed662d06278f55075e7ed) [6](https://stellar.expert/explorer/testnet/tx/673377355374b2c73ec36edd039e3865e044b4a424f09f09375fcfc3f579a236) [7](https://stellar.expert/explorer/testnet/tx/a2502ae7717bc4677df41df5d8f4e2c1cd322bf3151390c2c47821e0f77daac6) [8](https://stellar.expert/explorer/testnet/tx/fcef740b26cd4ab05d568efbbf1292e3e0e731c4b06259417372d8a328fe359c) |
| Eight answers opened after time was up, checked by the contract | [tx](https://stellar.expert/explorer/testnet/tx/0ebe1dcc49410d47e3a12334c149dcd7dd0e2edea770c3dd8f2abe55d0fbef03) |
| One more buyer drawn, for the silent one | [tx](https://stellar.expert/explorer/testnet/tx/23f4d2c94b2d010624a938796545b16954a8a7ecc767d5777526ef4973681d16) |

**Phones and browsers: [#37](https://asknine.vercel.app/p/37)** ([opened](https://stellar.expert/explorer/testnet/tx/ce52111a0ad476195717d907873fddab0f45714e8990922a383cf091236c7723))

| Buyers | What was tried | Orders on Stellar |
|---|---|---|
| 1 | Safari on Apple's iPhone 17 Pro simulator, by hand, without Face ID | [1](https://stellar.expert/explorer/testnet/tx/695deecb9331a4b6d5f11363ad3342ba7aceaf9f7c9a59b5c9fe2394173f5a13) |
| 2 to 9 | Chrome: Galaxy size with a fingerprint, a 320px phone, slow 3G, no fingerprint, refresh while paying, connection lost while paying, back button, storage blocked | [2](https://stellar.expert/explorer/testnet/tx/0d32c612901ad15344625d68404306ff1640a969021713cfdb5eee11e1d2758a) [3](https://stellar.expert/explorer/testnet/tx/00f90357fc90947b22f9e4410c5b489ab1d6aed9322c6ef7fafef97a861b4f63) [4](https://stellar.expert/explorer/testnet/tx/a3d1c7a32d4740cf1643061da60c423568a75c53e87b2c0175a75fed61120cb4) [5](https://stellar.expert/explorer/testnet/tx/7336a5e02a7cac102981d352edcbb7adde9b6d94bec56d41b95c274a8a45b1f7) [6](https://stellar.expert/explorer/testnet/tx/3ddec4991810c5f4c01887e8ff238f06aebdbc0d5fb7f3810786cf164f0da12e) [7](https://stellar.expert/explorer/testnet/tx/72201a10476c486857400cfc0e471ad16ab92be985f8c6dfc2684008d6ba025d) [8](https://stellar.expert/explorer/testnet/tx/2f34e19ed85cf0f9d646b406518f87ab4133316d186283a29003c806a67b10b3) [9](https://stellar.expert/explorer/testnet/tx/7a97bbd0028cb439b5bdaa6deba2a169baf80e234cd218c31fd5ce07d8b241d4) |
| 10 to 12 | Three of those again, after the fixes below | [10](https://stellar.expert/explorer/testnet/tx/7b56fe4c4feac8180505275b62d87fd1a7c46e7105fca163c6763d89a5342e41) [11](https://stellar.expert/explorer/testnet/tx/3bc929f4b71f97a0fe71810a7f01058edf709bc0948733e038249c902a5359ba) [12](https://stellar.expert/explorer/testnet/tx/a3abab7000ad1e26bf7bd065ef0e826ed5242cbc2ee63ade3aed4dcc32b96183) |

It found three problems, all fixed the same day:

| Found | Fixed in |
|---|---|
| Safari's bottom bar covered the Pay button | 37294d8 |
| Tapping Preorder before the page was ready skipped the address | 6cd1eea |
| People without a fingerprint were told they might be asked for one | 74f6ed8 |

Not tested: Face ID, a real Android phone, or notifications on a real phone.

**Many buyers at once, on 23 December**

12 buyers paid at the same moment. On [#34](https://asknine.vercel.app/p/34) only 5 got in, and 7 were told Stellar didn't take it. The app now keeps trying for up to four minutes (7f06393). On [#35](https://asknine.vercel.app/p/35), 12 of 12 got in, the last after 65 seconds. Neither reached its minimum of 20, so every buyer got their $5 back.

| | Orders | Refunds |
|---|---|---|
| #34, before the fix | [1](https://stellar.expert/explorer/testnet/tx/294c6fa5d7457344cc2dfca91dd0a39d28d5898fda52e90b535a170cdace1f67) [2](https://stellar.expert/explorer/testnet/tx/d2bc169e727c7335d7fb475274ff850424a8cff646983b56ccf52c1a40974035) [3](https://stellar.expert/explorer/testnet/tx/2e0ea2f1f6b8886b1e93287b387435ff7454aed838951415957bbacfae9aa008) [4](https://stellar.expert/explorer/testnet/tx/5937cfe70062ca217107029700a94950572e40f2155105dda46d5928bdceca63) [5](https://stellar.expert/explorer/testnet/tx/b2d7c543ded51087174b42ff89c469de1f7c0485f8438f3124371c58f848d867) | [5 buyers, $5 each](https://stellar.expert/explorer/testnet/tx/7386a0fad3dd2de7ec51c54d7ba82bb3531ae2065ec4913e9f1b3ebe89a74a80) |
| #35, after the fix | [1](https://stellar.expert/explorer/testnet/tx/7f904b7a0b225139d172739ca49ee65b62c5317ef0c00b8bae34ed9724c3bed6) [2](https://stellar.expert/explorer/testnet/tx/394a0c67125c3426f4502376f2776f0d519faf778b19f9941d3c291ea4ca70b2) [3](https://stellar.expert/explorer/testnet/tx/25fe090b4350be1ce57eb9af2e543b6b790b0215a5d7436a6f02e9387d254195) [4](https://stellar.expert/explorer/testnet/tx/30378c463c75c09653708367070782039ee63c205697ca1cf1825a7794c75f0a) [5](https://stellar.expert/explorer/testnet/tx/48a6229c1f5fdf2e04850c5183a397e03a289b49210575c02c31dc5a5cd40175) [6](https://stellar.expert/explorer/testnet/tx/19d90931be631fb8a3ff24535945111aafa80a621c811ae71de71ae6952d136e) [7](https://stellar.expert/explorer/testnet/tx/69adc11c014ee3b8ab1e7ec0d92dffda8a37e411538dd8b21f1f2ed8b3cc11d0) [8](https://stellar.expert/explorer/testnet/tx/452dcca48c73f6b0ab1dd721966fcd1d037aa6cafd73e2f0a5539311db408e35) [9](https://stellar.expert/explorer/testnet/tx/66af05f54b233670c9ce7af0034d2d1219740b7e17aff1d8383b162cbb6ddbd3) [10](https://stellar.expert/explorer/testnet/tx/b1c22c6b2238361dfb6a5b8c50d5f489d17fa43da4e4f3bee17028a733264da3) [11](https://stellar.expert/explorer/testnet/tx/f83e84c1f47c4db1e2a705d48f0b748726afce7253496c274bcbb1f74e1589da) [12](https://stellar.expert/explorer/testnet/tx/2d71a2c81c3ad53ab0d72a7ae4cffd08f89a70af99a989d22d1554fba36e98b5) | [12 buyers, $5 each](https://stellar.expert/explorer/testnet/tx/30b7cb106e7fb12357915ea8a2a853a01fd5e9ffa2cb8831990f83df83c80eb3) |

## 23 December 2026

### Back on testnet, with the examples played again

- The live app moved back to testnet, so the app, the examples and the proof are in one place. Why: [docs/networks.md](../docs/networks.md).
- Preorders [#22](https://asknine.vercel.app/p/22) (9 of 9 yes, paid), [#21](https://asknine.vercel.app/p/21) (0 of 9, every buyer refunded $50), [#20](https://asknine.vercel.app/p/20) (5 of 9, then 15 of 21, paid) and [#24](https://asknine.vercel.app/p/24) (a shop ordering from itself: three fakes, all flagged). Every transaction of the first three is in [docs/proof.md](../docs/proof.md), including the one that sends the refunds.
- `/watch` played the first three back. It now plays #196, #195, #20, #231 and #246. `npm run replays` with those numbers reads them from Stellar into `app/lib/replays.json`; nothing in it is typed by hand.
- **Found while playing them:** one run stopped because Stellar's testnet server answered "queue full; retry later". The app now waits and asks again (`lib/chain.test.ts`).
- Preorder numbers in the entries below, up to 22 December, belong to futurenet.

### Notifications

- A buyer can tap **Notify me if I'm picked**. The site sends the notification itself through the browser's own service. The message is empty, so that service learns nothing about the order.
- Tested in real Chrome against the running app: a buyer signed up with a passkey (a simulated one), ordered from preorder #23 on testnet and turned notifications on. A notification signed by our server code reached Chrome through Google's service in 2.3 seconds. Not tested yet: a real phone, and an iPhone's Home Screen.

### Money in, money out

- A new contract test plays 80 made-up preorders with random sizes, up-front parts, bonds, answers and endings: `cargo test money_in_equals_money_out`. After each step the contract holds exactly what it owes, and nothing once everyone's paid. It found no bugs.

### Another AI review

Three AI reviewers, each given only the repo and the live site. What they found, and what we did:

| Found | What we did |
|---|---|
| "Pay part now" was wrong: buyers pay it all when they order, and most of it is held | The headline is now "Pay now. Most of it waits until your clothes come." |
| My orders promised a late buyer only the held part, when they'd get the bond too | Fixed in `lib/words.ts` |
| The refund link showed the count, not the money moving | The table links both |
| The odds for lying buyers were for a different case than the text said | Worked out again: 28%, not 41% |
| The odds were only shown for 200 buyers | Added 20, 50 and 100 |
| The copy said a shop couldn't know whose word to buy, but the picked accounts are public | It now says a shop could try to win them over, and nothing on Stellar stops that |
| Nobody could tell a buyer they'd been picked | Notifications |

Still open: no outside shop has used it.

### The live examples, played again for a clothing shop (on futurenet)

The live site has moved back to testnet since, so these numbers open different preorders there now.

- The examples on the live site were a rain jacket. They're now an Ankara two-piece from Palmgrove Studio, a made-up Lagos label, to match who Ask Nine is for first. Same contract, same prices.
- Preorders #34 (9 of 9 yes, paid), #32 (0 of 9, every buyer refunded $50), #33 (split, so 12 more were asked) and #31 (a shop ordering from itself: places 4, 5 and 6 of 9 flagged, the third through an account in between).
- Testnet's three proof preorders weren't replayed. They said rain jacket, and `npm run check` still worked them out. It checks newer ones now.

### One of drand's sites was down

- `api.drand.sh` stopped answering: it took a request and returned an error 17 seconds later. The app asked it first and gave it 6 seconds each time, so every draw and every check was slow. `npm run check` took 72 seconds.
- The app now asks all three of drand's addresses at once and takes the first answer that passes the signature check. The same command took 10 seconds, with `api.drand.sh` still down. The test is `a random number site that never answers, or lies, doesn't hold up the others`.

### Testnet's storage price, checked again

- Simulated only, nothing sent. Opening a preorder on testnet costs about 1.44 XLM again, and adding a practice buyer 1.14. The same two cost 0.37 and 0.21 on futurenet.
- The price turns steep when testnet's stored data passes its limit, 11 GB today. It held about 7.7 GB and had grown by about 0.1 GB in the last three hours, so at that pace it gets there in days. The live site stayed on futurenet until that evening: see [docs/networks.md](../docs/networks.md).

### The fake-buyers example, with a longer window (on futurenet)

- Preorder #4 stops taking orders on 25 December, so `npm run fakes` now opens its preorder for 60 days and was played again on the live site's network: #11. It flagged places 4, 5 and 6 of 9, the third through an account in between, and nobody else.

## 22 December 2026

### The live site moved to futurenet

It has moved back since, so the preorder numbers here open different ones on the live site now.

- **What broke:** while recording the demo, opening a preorder on the live site failed. Testnet wanted about 610 XLM to store it, and a transaction's fee field can't hold more than about 429. Uploading the preorder contract again would have cost 3,285 XLM, and 6,947 an hour or so later. The same upload cost 2.07 XLM on futurenet.
- **What we did:** put the same built files on futurenet and pointed the live site there. The contracts didn't change: `preorder` is `f1990586…8956` and `practice` is `cb413a4a…ce66` on both networks. Addresses are in [Where it runs](../README.md#where-it-stands).
- **Testnet still checks out:** `cd app && npm run check` reads the README's three examples from testnet and works them out again. Every random number, pick, sealed answer and count matched.
- **On futurenet:** the three endings and the fakes demo were played again. Preorders #1 (paid), #2 (refunded), #3 (split, then paid) and #4 (three fakes, flagged).
- **The fakes check, live:** the check returned places 4, 5 and 6, the third through an account in between. Preorder #1, with honest practice buyers, flagged none. The same demo on testnet, where the live site is now: `curl https://asknine.vercel.app/api/preorders/24/trail`.
- **On the live site, in a browser:** opened a preorder as a seller (#6), and ordered from a practice one as a buyer (#5).

Entries below this one are from when the live site was on testnet, so their preorder numbers belong to the testnet contract.

## 21 December 2026

### The fake-buyer check, on the live site, from its own record of payments

- The site now keeps every payment in the preorders' money in its database, read from Stellar as it happens. On the live site the record starts on 14 Dec 2026.
- Preorder #6 was the fakes demo (`npm run fakes`; [#24](https://asknine.vercel.app/p/24) on the live site now): the seller paid two accounts directly and a third through an account in between, and all three ordered beside six other test buyers it hadn't paid. The live check flagged exactly places #4, #5 and #6, the third "through 1 other account".
- Preorder #1, with 20 honest practice buyers, flagged none.

### Attack suite

- 41 ways to cheat, each with what happens and the test that checks it: [attacks](../attacks). 30 were refused outright (it's 39 and 27 now, see 24 December); the fake-buyer ones are only flagged to buyers, and the table says so. `cd app && npm run attacks` runs them, and CI on every push.
- Writing it found one thing worth knowing. A drand signature with one bit changed is refused by the network's own BLS12-381 check ("point not on curve") before the contract's own check gets to it. The draw still fails and nothing moves, so it's safe, but the error is the network's, not `BadRandomNumber`. The test `a_forged_random_number_is_refused` checks that the draw fails and the preorder is unchanged.

### First real phone

- A seller signed up with a fingerprint on a real phone and listed preorder [#12](https://asknine.vercel.app/p/12) ("Wool Scarf") on the live site. No photo was added, so photo upload from a phone is still untested.

### The live site's database

- Neon Postgres, connected 21 Dec. `curl https://asknine.vercel.app/api/ready` returns `{"store":true,...}`.
- The store code (`postgresStore`) was run against the real database with the same checks as the file store, including 10 counts and 8 claims at the same moment (exactly one claim wins). `DATABASE_URL=… npm test` runs that test.
- Email is off: no email service is set up.

### AI reviews

Each review was done by a separate AI model given only the repo and the live site, asked to review it strictly and list overclaims with file and line. What they found, and what we did:

| Found | Fixed in |
|---|---|
| The headline promised money back, but the upfront part isn't covered without a bond | 43cb081, 49a59a4 |
| Copy implied the bond is always there, called the upfront part "small", and skipped the 4–6 yes case | 43cb081, 49a59a4 |
| Stock photos showed on real sellers' preorders, and the example shop wasn't labelled | 8b29983, 16ff53e, 1a9cad1 |
| If the session secret was missing, the database password became the key for saved addresses | 91bfdd2 |
| The Postgres store had no tests | 91bfdd2 |
| The fake-buyer check only saw 7 days and two steps | 3cf6dd8 |
| The attack table counted warnings and odds as "stopped" | relabelled: each row says what happens |
| Two buyer screens skipped the 4–6 yes case, and one promised all money back | fixed in the buyer screen and /try |
| A shop could route money to a fake through our own market | the check now follows orders through the market, with a test |
| A test cited a Python copy of the pick that wasn't in the repo | added tools/pick.py; the tests run it |
| The market route read only an account's newest 20 orders, counted orders in refunded preorders, and a check that stopped early didn't say so | reads every order (the last 400 now, and the page says if there are more), counts only preorders that went ahead, and the page says when the record is still catching up |
| No real phone had been tried | 6b32fcf (one phone; photo and buying from a phone still untested) |

Still open from the reviews: no outside shop has used it, and no email has been sent.

## 20 December 2026

- The first three examples were played end to end on the test network, with a transaction link for every step: paid, refunded with the bond shared, and a split vote that asked 12 more. They were played again on 23 December, and those are the ones in [docs/proof.md](../docs/proof.md).
