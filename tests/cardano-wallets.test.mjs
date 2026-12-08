import assert from "node:assert/strict";
import test from "node:test";
import { availableCardanoWallets, getCardanoWallet, preferredCardanoWallet } from "../src/lib/cardano-wallets.ts";

test("discovers only injected CIP-30 wallets and keeps a stable provider key", () => {
  const previous = globalThis.window;
  try {
    globalThis.window = { cardano: {
      eternl: { name: "Eternl", enable: async () => ({}), isEnabled: async () => true },
      lace: { name: "Lace", enable: async () => ({}), isEnabled: async () => true },
      incomplete: { name: "Incomplete", enable: async () => ({}) },
    } };
    assert.deepEqual(availableCardanoWallets(), [{ key: "eternl", name: "Eternl" }, { key: "lace", name: "Lace" }]);
    assert.equal(preferredCardanoWallet(), "eternl");
    assert.equal(getCardanoWallet("incomplete"), undefined);
    assert.equal(getCardanoWallet("toString"), undefined);
  } finally { globalThis.window = previous; }
});
