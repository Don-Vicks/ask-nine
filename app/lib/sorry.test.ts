import assert from "node:assert/strict";
import { test } from "node:test";
import { ContractError } from "./chain.ts";
import { sorry } from "./sorry.ts";

test("a refusal is put in plain words, and never in Stellar's", () => {
  assert.equal(sorry(new ContractError(6, "HostError: Error(Contract, #6)")), "The last place just went.");
  const other = "That can’t be done right now. Try again.";
  assert.equal(sorry(new ContractError(99, "HostError: Error(Contract, #99)")), other);
  assert.equal(sorry(new Error("HostError: Error(Auth, InvalidAction)")), other);
});

test("our own messages are shown as they are, and a dropped connection's isn't", () => {
  assert.equal(sorry(new Error("Stellar didn’t take it. Try again.")), "Stellar didn’t take it. Try again.");
  const dropped = Object.assign(new Error("Network Error"), { isAxiosError: true });
  assert.equal(sorry(dropped), "The connection dropped. Try again.");
  assert.equal(sorry(new DOMException("The operation was aborted.", "AbortError")), "Your phone didn’t finish that. Try again.");
});
