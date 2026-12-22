import assert from "node:assert/strict";
import test from "node:test";
import { networkProviderUrl } from "../src/lib/blockfrost-endpoint.mjs";

// Node's test runner isolates each file. Set the network before loading the app.
process.env.NEXT_PUBLIC_CARDANO_NETWORK = "mainnet";
const network = await import("../src/lib/cardano-network.ts");

test("Mainnet loads verified Mainnet manifests and never inherits Preprod or an implicit provider", async () => {
  assert.throws(() => network.cardanoNetwork("preview"));
  const { marketDeployment, dexDeployment } = await import("../src/lib/deployments.ts");
  assert.equal(marketDeployment.network, "mainnet");
  assert.equal(dexDeployment.network, "mainnet");
  assert.equal(marketDeployment.schemaVersion, 14);
  assert.equal(marketDeployment.referenceScripts.length, 4);
  assert.notEqual(marketDeployment.team, marketDeployment.batcher);
  for (const address of [
    marketDeployment.orderbookAddress,
    marketDeployment.pool.address,
    marketDeployment.registry.address,
    marketDeployment.referenceCustody.address,
    dexDeployment.factoryAddress,
    dexDeployment.ammAddress,
    dexDeployment.bootstrapOfferAddress,
  ]) {
    assert.ok(address.startsWith("addr1"), `Expected Mainnet address, got ${address}`);
    assert.ok(!address.startsWith("addr_test1"));
  }
  const url = "https://cardano-mainnet.blockfrost-m1.dmtr.host/api/v0";
  assert.equal(networkProviderUrl(url + "/", "mainnet"), url);
  assert.throws(() => networkProviderUrl(undefined, "mainnet"));
  assert.throws(() => networkProviderUrl(url, "preprod"));
  assert.throws(() => networkProviderUrl(networkProviderUrl(undefined, "preprod"), "mainnet"));
  assert.throws(() => networkProviderUrl("https://example.com/api/v0", "mainnet"));
});

test("Mainnet wallet connection and signing reject testnet accounts", async () => {
  const { createWalletSession, WALLET_STORAGE_KEY } = await import("../src/lib/wallet-session.ts");
  const { assertWalletSession } = await import("../src/lib/wallet-guard.ts");
  assert.equal(WALLET_STORAGE_KEY, "cswap.wallet.mainnet");
  let id = 0;
  const lucid = {
    config: () => ({ network: "Mainnet" }),
    wallet: () => ({ address: async () => id ? "addr1abc" : "addr_test1abc" }),
  };
  const session = createWalletSession({
    storage: () => ({ getItem: () => null, setItem() {}, removeItem() {} }),
    extension: () => ({ enable: async () => ({ getNetworkId: async () => id }) }),
    initialize: async () => ({ lucid, address: await lucid.wallet().address() }),
  });
  await session.connect("mock");
  assert.equal(session.getSnapshot().status, "error");
  await assert.rejects(assertWalletSession(lucid, "addr_test1abc"));
  id = 1;
  await session.connect("mock");
  assert.equal(session.getSnapshot().status, "connected");
  await assertWalletSession(lucid, "addr1abc");
});

test("operator identity, datum decoding and pending transactions use Mainnet", async () => {
  const { isOperatorIdentity } = await import("../src/lib/operator-access.ts");
  const { decodeCardanoAddress } = await import("../src/lib/address-codec.ts");
  const { pendingMarketKey, savePendingMarket } = await import("../src/lib/pending-market-transaction.ts");
  const hash = "ab".repeat(28);
  const paymentCredential = { type: "Key", hash };
  assert.ok(isOperatorIdentity({ networkId: 1, paymentCredential }, [hash]));
  assert.ok(!isOperatorIdentity({ networkId: 0, paymentCredential }, [hash]));
  assert.equal(decodeCardanoAddress({ index: 0, fields: [{ index: 0, fields: [hash] }, null] },
    { credentialToAddress: selected => selected }), "Mainnet");
  assert.match(pendingMarketKey("addr1abc"), /\.mainnet\./);
  assert.throws(() => savePendingMarket({}, { network: "preprod" }), /network mismatch/);
  assert.equal(network.adaUnit, "ADA");
  assert.equal(network.cardanoscan, "https://cardanoscan.io");
});
