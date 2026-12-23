import assert from "node:assert/strict";
import test from "node:test";
import { availableCardanoWallets, getCardanoWallet, preferredCardanoWallet, safeWalletIcon } from "../src/lib/cardano-wallets.ts";

test("discovers only injected CIP-30 wallets and keeps a stable provider key", () => {
  const previous = globalThis.window;
  try {
    globalThis.window = { cardano: {
      eternl: { name: "Eternl", icon: "data:image/png;base64,iVBORw0KGgo=", enable: async () => ({}), isEnabled: async () => true },
      lace: { name: "Lace", icon: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=", enable: async () => ({}), isEnabled: async () => true },
      unsafe: { name: "Unsafe", icon: "javascript:alert(1)", enable: async () => ({}), isEnabled: async () => true },
      incomplete: { name: "Incomplete", enable: async () => ({}) },
    } };
    assert.deepEqual(availableCardanoWallets(), [
      { key: "eternl", name: "Eternl", icon: "data:image/png;base64,iVBORw0KGgo=" },
      { key: "lace", name: "Lace", icon: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=" },
      { key: "unsafe", name: "Unsafe" },
    ]);
    assert.equal(preferredCardanoWallet(), "eternl");
    assert.equal(getCardanoWallet("incomplete"), undefined);
    assert.equal(getCardanoWallet("toString"), undefined);
  } finally { globalThis.window = previous; }
});

test("validates official CIP-30 wallet icon URIs and rejects unsafe schemes", () => {
  assert.equal(safeWalletIcon("data:image/svg+xml;utf8,<svg/>"), "data:image/svg+xml;utf8,<svg/>");
  assert.equal(safeWalletIcon("https://wallet.example/icon.png"), "https://wallet.example/icon.png");
  assert.equal(safeWalletIcon("http://wallet.example/icon.png"), undefined);
  assert.equal(safeWalletIcon("data:text/html,<script>alert(1)</script>"), undefined);
  assert.equal(safeWalletIcon("javascript:alert(1)"), undefined);
});
