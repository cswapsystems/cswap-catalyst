import { expect, test } from "@playwright/test";

test("embedded /rwa marketplace section renders CSWAP header, buy/sell sub-nav, and Catalyst landing CTA", async ({ page }) => {
  await page.route("**/api/blockfrost/**", (route) => route.fulfill({ json: [] }));

  await page.goto("/rwa");
  await expect(page.getByRole("navigation", { name: "CSWAP sections" })).toBeVisible();
  await expect(page.getByRole("link", { name: /REAL WORLD ASSETS/i })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "Buy Marketplace" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: /Explore Full Catalyst Platform/i })).toHaveAttribute("href", /^https:\/\/(preprod\.)?catalyst\.cswap\.fi$/);

  await page.getByRole("link", { name: "Sell / List" }).click();
  await expect(page).toHaveURL(/\/rwa\/sell$/);
  await expect(page.getByRole("heading", { name: "List or sell your assets" })).toBeVisible();

  await page.getByRole("link", { name: "My Listings & Requests" }).click();
  await expect(page).toHaveURL(/\/rwa\/orders$/);
  await expect(page.getByRole("heading", { name: "Your listings and requests" })).toBeVisible();

  await page.goto("/rwa/assets");
  await expect(page.getByRole("heading", { name: "Asset metadata & attestation" })).toBeVisible();
});
