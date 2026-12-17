// Puts the contracts on Stellar's test network and writes lib/network.json.
//
//   stellar contract build && npm run deploy
//
// Makes two throwaway test accounts, used once and not saved: one pays the
// fees, the other issues practice dollars and then hands that job to the
// practice contract. Nothing here works on the real network.
import { readFileSync, writeFileSync } from "node:fs";
import { Address, Asset, Keypair, nativeToScVal, Networks, Operation, xdr } from "@stellar/stellar-sdk";
import { toHex } from "../lib/bytes.ts";
import { Chain } from "../lib/chain.ts";

const network = {
  rpc: "https://soroban-testnet.stellar.org",
  passphrase: Networks.TESTNET as string,
  market: "",
  practice: "",
  token: "",
  accountCode: "",
};
const payer = Keypair.random();
const issuer = Keypair.random();
const chain = new Chain(network, payer.secret());
const issuing = new Chain(network, issuer.secret());

async function upload(name: string) {
  const path = new URL(`../../target/wasm32v1-none/release/${name}.wasm`, import.meta.url);
  const { result, hash } = await chain.run(Operation.uploadContractWasm({ wasm: readFileSync(path) }));
  console.log(`uploaded ${name}  ${hash}`);
  return new Uint8Array(result as Uint8Array);
}

async function deploy(name: string, code: Uint8Array, args: xdr.ScVal[] = []) {
  const { result, hash } = await chain.run(
    Operation.createCustomContract({
      address: new Address(payer.publicKey()),
      wasmHash: code,
      constructorArgs: args,
    }),
  );
  console.log(`deployed ${name}  ${result}  ${hash}`);
  return result as string;
}

network.market = await deploy("preorder", await upload("preorder"));
network.accountCode = toHex(await upload("account"));
const bot = await upload("bot");

const asset = new Asset("USD", issuer.publicKey());
const { result } = await issuing.run(Operation.createStellarAssetContract({ asset }));
network.token = result as string;
console.log(`practice dollars  ${network.token}`);

const setup = nativeToScVal(
  { market: network.market, token: network.token, bot },
  {
    type: {
      market: ["symbol", "address"],
      token: ["symbol", "address"],
      bot: ["symbol", "bytes"],
    },
  },
);
network.practice = await deploy("practice", await upload("practice"), [setup]);
await issuing.send(network.token, "set_admin", [
  nativeToScVal(network.practice, { type: "address" }),
]);

writeFileSync(new URL("../lib/network.json", import.meta.url), `${JSON.stringify(network, null, 2)}\n`);
console.log("wrote lib/network.json");
