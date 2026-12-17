import { readFileSync } from "node:fs";
import { getAddressDetails } from "@lucid-evolution/lucid";

const wallets = JSON.parse(readFileSync(new URL("../.data/mainnet-wallets.json", import.meta.url), "utf8"));
if (wallets.network !== "mainnet") throw new Error("Expected Mainnet wallet configuration.");

const keys = new Map();
for (const role of ["admin", "batcher", "treasury"]) {
  const address = wallets[role];
  const details = getAddressDetails(address);
  if (details.networkId !== 1 || details.address.bech32 !== address ||
      details.type !== "Base" || details.paymentCredential?.type !== "Key") {
    throw new Error(`Expected a Mainnet base address with a payment key for ${role}.`);
  }
  const hash = details.paymentCredential.hash;
  if (keys.has(hash)) throw new Error(`${role} shares a payment key with ${keys.get(hash)}.`);
  keys.set(hash, role);
}

const { admin, batcher, treasury } = Object.fromEntries([...keys].map(([hash, role]) => [role, hash]));
console.log(JSON.stringify({
  network: wallets.network,
  marketplace: { team: admin, batcher, registry: { issuer: admin } },
  dex: { admin },
  treasury: { address: wallets.treasury, paymentKeyHash: treasury },
}, null, 2));
