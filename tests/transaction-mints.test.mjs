import assert from "node:assert/strict";
import test from "node:test";
import * as CML from "@anastasia-labs/cardano-multiplatform-lib-nodejs";
import { transactionMintsFromCbor } from "../src/lib/transaction-mints.ts";

const policy = "ab".repeat(28);
const asset = "4353574150";

function transaction(mints, valid = true) {
  const body = CML.TransactionBody.new(CML.TransactionInputList.new(), CML.TransactionOutputList.new(), 0n);
  if (mints.length) {
    const mint = CML.Mint.new();
    for (const [name, quantity] of mints) mint.set(CML.ScriptHash.from_hex(policy), CML.AssetName.from_hex(name), quantity);
    body.set_mint(mint);
  }
  return CML.Transaction.new(body, CML.TransactionWitnessSet.new(), valid).to_cbor_hex();
}

test("decodes minted and burned assets with exact signed quantities", () => {
  const cbor = transaction([[asset, 123n], ["", -2n]]);
  assert.deepEqual(transactionMintsFromCbor(cbor), [
    { asset: policy, quantity: "-2" },
    { asset: policy + asset, quantity: "123" },
  ]);
});

test("returns no mints for ordinary or invalid transactions", () => {
  assert.deepEqual(transactionMintsFromCbor(transaction([])), []);
  assert.deepEqual(transactionMintsFromCbor(transaction([[asset, 1n]], false)), []);
});

test("rejects malformed or excessive upstream CBOR", () => {
  for (const cbor of [undefined, "", "0", "zz", "00".repeat(32_769)]) assert.throws(() => transactionMintsFromCbor(cbor), /Invalid transaction CBOR/);
});
