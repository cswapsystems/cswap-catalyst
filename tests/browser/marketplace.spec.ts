import { expect, test } from "@playwright/test";
import * as tools from "@lucid-evolution/lucid";
import deployment from "../../marketplace-deployment.preprod.json";
import { listingAssets, listingDatum, type Settlement } from "../../src/lib/marketplace";

const sellerKey = "ab".repeat(28);
const seller = tools.credentialToAddress("Preprod", { type: "Key", hash: sellerKey });
const asset = (unit: string) => ({ policyId: unit.slice(0, 56), assetName: unit.slice(56) });
const poolToken = asset(deployment.pool.token);
const inventoryToken = asset(deployment.pool.inventoryToken);

function listing(name: string, index: number, price: number, settlement: Settlement) {
  const item = {
    seller, sellerKey, settlement, quantity: BigInt(1), price: BigInt(price * 1_000_000),
    rwa: { policyId: "cc".repeat(28), assetName: tools.fromText(name) },
    priceAsset: { policyId: "", assetName: "" }, lockedLovelace: BigInt(3_000_000),
  };
  return {
    address: deployment.orderbookAddress, tx_hash: "dd".repeat(32), output_index: index,
    inline_datum: tools.Data.to(listingDatum(tools, item)),
    amount: Object.entries(listingAssets(item)).map(([unit, q]) => ({ unit, quantity: String(q) })),
  };
}

test("public marketplace shows purchasable listings and filters without a wallet", async ({ page }) => {
  const items = [
    listing("Cedar Cabin", 0, 90, { kind: "direct" }),
    listing("Solar Farm", 1, 50, { kind: "pool", poolToken, inventoryToken, cost: BigInt(1) }),
    listing("Pending sale", 2, 25, { kind: "instant", poolToken }),
  ];
  await page.route("**/api/blockfrost/**", route => route.fulfill({
    json: route.request().url().includes(deployment.orderbookAddress + "/utxos?page=1") ? items : [],
  }));
  await page.goto("/marketplace");
  const cards = page.locator("main article");
  await expect(cards).toHaveCount(2);
  await expect(cards.first().getByRole("button", { name: "Connect to buy" })).toBeEnabled();
  await page.getByLabel("Sort listings").selectOption("low");
  await expect(cards.first()).toContainText("Solar Farm");
  await page.getByRole("button", { name: "P2P", exact: true }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Cedar Cabin");
  await page.getByRole("searchbox").fill("Solar");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(cards).toHaveCount(2);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.getByRole("button", { name: "List view" }).click();
  await cards.first().locator("summary").click();
  await expect(cards.first()).toContainText(seller);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("searchbox").fill("cabin");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("90 tADA");
});
