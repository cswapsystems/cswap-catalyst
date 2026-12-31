import assert from "node:assert/strict";
import test from "node:test";
import { assetDetailHref, catalystOrigin, createEmbeddedRwaRoutes, cswapTradeBaseUrl, defaultCatalystRoutes, isExternalHref, marketplaceSearchHref } from "../src/lib/rwa-routes.ts";

test("default Catalyst routes preserve standalone root paths and remain JSON-serializable", () => {
  assert.equal(defaultCatalystRoutes.embedded, false);
  assert.equal(defaultCatalystRoutes.marketplace, "/marketplace");
  assert.equal(defaultCatalystRoutes.sell, "/my-assets");
  assert.equal(defaultCatalystRoutes.orders, "/portfolio/orders");
  assert.equal(assetDetailHref(defaultCatalystRoutes, "abc123"), "/assets?asset=abc123");
  assert.equal(marketplaceSearchHref(defaultCatalystRoutes, "abc123"), "/marketplace?q=abc123");
  assert.equal(defaultCatalystRoutes.assetRequests, "/portfolio/asset-requests");
  assert.equal(isExternalHref(defaultCatalystRoutes.assetRequests), false);
  assert.deepEqual(JSON.parse(JSON.stringify(defaultCatalystRoutes)), defaultCatalystRoutes);
});

test("embedded RWA routes scope marketplace flows under /rwa and link out to the network Catalyst origin", () => {
  assert.equal(catalystOrigin("mainnet"), "https://catalyst.cswap.fi");
  assert.equal(catalystOrigin("preprod"), "https://preprod.catalyst.cswap.fi");

  const mainnetRoutes = createEmbeddedRwaRoutes("mainnet");
  assert.equal(mainnetRoutes.embedded, true);
  assert.equal(mainnetRoutes.marketplace, "/rwa");
  assert.equal(marketplaceSearchHref(mainnetRoutes, "unit1"), "/rwa?q=unit1");
  assert.equal(mainnetRoutes.sell, "/rwa/sell");
  assert.equal(mainnetRoutes.orders, "/rwa/orders");
  assert.equal(assetDetailHref(mainnetRoutes, "unit1"), "/rwa/assets?asset=unit1");
  assert.equal(mainnetRoutes.catalystHome, "https://catalyst.cswap.fi");
  assert.equal(mainnetRoutes.assetRequests, "https://catalyst.cswap.fi/portfolio/asset-requests");
  assert.equal(mainnetRoutes.assetRegistry, "https://catalyst.cswap.fi/asset-registry");
  assert.equal(mainnetRoutes.dexPools, "https://catalyst.cswap.fi/dex/pools");
  assert.equal(isExternalHref(mainnetRoutes.assetRequests), true);
  assert.equal(isExternalHref(mainnetRoutes.marketplace), false);
  assert.deepEqual(JSON.parse(JSON.stringify(mainnetRoutes)), mainnetRoutes);

  const preprodRoutes = createEmbeddedRwaRoutes("preprod");
  assert.equal(preprodRoutes.catalystHome, "https://preprod.catalyst.cswap.fi");
  assert.equal(preprodRoutes.assetRegistry, "https://preprod.catalyst.cswap.fi/asset-registry");
  assert.equal(cswapTradeBaseUrl("mainnet"), "");
  assert.equal(cswapTradeBaseUrl("preprod"), "https://preprod.cswap.market");
});
