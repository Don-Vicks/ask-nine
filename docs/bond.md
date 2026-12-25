# The seller's bond

The short version is in the [README](../README.md#how-it-works).

A seller can lock a bond for every place when they open a preorder. The app asks the shop to choose: a bond the same size as the upfront part, so a buyer who's refunded loses nothing, or no bond. The contract itself allows any bond from nothing up to the full price.

| What happens | The bond |
|---|---|
| The seller is paid | All of it goes back to the seller |
| Buyers are refunded after it went ahead: most said no, too few answered, it wasn't delivered in time, or the seller gave up | Each buyer gets their place's share on top of the held part |
| It never went ahead (too few orders), or no random number came for two weeks | All of it goes back to the seller |
| Places nobody ordered | Back to the seller |

**A gap:** the contract can't tell "drand never published the number" from "nobody handed it in". If a shop that sent nothing says it's delivered, and nobody at all opens the page for two weeks, it can call the preorder off and get its bond back. Buyers still get the held part. One open page, or one of our server's twice-daily checks, stops it by handing the number in.

It costs honest sellers something too: if everything came but too few buyers answer, the bond still goes to buyers. Every preorder shows buyers whether it has a bond and what it covers. The rules are `give_back` and `bond_back` in [lib.rs](../contracts/preorder/src/lib.rs), with 5 tests of their own.
