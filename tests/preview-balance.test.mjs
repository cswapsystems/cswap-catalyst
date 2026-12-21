import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeBalance, mainnetAddress } from "../src/lib/preview-balance.ts";

test("Mainnet preview decodes ADA-only and native balances without rounding", () => {
  assert.deepEqual(decodeBalance("00"), { lovelace: 0n, assets: [] });
  const policy = "ab".repeat(28);
  const balance = decodeBalance("821a001312d0a1581c" + policy + "a1434142431b0020000000000001");
  assert.equal(balance.lovelace, 1250000n);
  assert.equal(balance.assets[0].quantity, 9007199254740993n);
  assert.equal(balance.assets[0].name, "ABC");
  assert.equal(balance.assets[0].policyId, policy);
  for (const data of ["", "20", "8200a140a0", "ff", "01ff"]) assert.throws(() => decodeBalance(data));
});

test("Mainnet preview rejects testnet, reward and truncated addresses", () => {
  assert.match(mainnetAddress("01" + "ab".repeat(56)), /^addr1/);
  for (const data of ["00" + "ab".repeat(56), "e1" + "ab".repeat(28), "01"]) assert.throws(() => mainnetAddress(data));
});
