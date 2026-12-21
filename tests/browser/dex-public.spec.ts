import { expect, test } from "@playwright/test";
import { Constr, Data, fromText } from "@lucid-evolution/lucid";
import deployment from "../../dex-deployment.preprod.json";

function output(index: number) {
  const name = index.toString(16).padStart(16, "0");
  const policy = "ab".repeat(28);
  const token = fromText("Fraction" + index);
  const asset = (id: string, hex: string) => new Constr(0, [id, hex]);
  const datum = new Constr(0, [
    asset(deployment.poolPolicyId, name), asset("", ""), asset(policy, token),
    asset(deployment.lpPolicyId, name),
    ...[997, 1000, 100000000, 10000, 100000, 100000000].map(BigInt),
  ]);
  return {
    address: deployment.ammAddress, tx_hash: "aa".repeat(32), output_index: index,
    inline_datum: Data.to(datum),
    amount: [
      { unit: "lovelace", quantity: "100000000" },
      { unit: policy + token, quantity: "10000" },
      { unit: deployment.poolPolicyId + name, quantity: "1" },
    ],
  };
}

test("public DEX pages share verified pools and quote swaps and LP actions without a wallet", async ({ page }) => {
  const pools = [1, 2, 3, 4].map(output);
  const invalid = output(5);
  invalid.amount.pop();
  const writes: string[] = [];
  await page.route("**/api/blockfrost/**", route => {
    const request = route.request();
    if (request.method() !== "GET") writes.push(request.url());
    const match = request.url().includes(deployment.ammAddress + "/utxos?page=1");
    return route.fulfill({ json: match ? [...pools, invalid] : [] });
  });
  await page.goto("/dex/pools");
  await expect(page.locator(".pool-directory-row")).toHaveCount(4);
  await page.locator(".pool-directory-trade").nth(2).click();
  await expect(page.getByLabel("To token")).toHaveValue(pools[2].amount[1].unit);
  await expect(page.locator(".dex-pool")).toHaveCount(4);
  await page.getByLabel("From amount").fill("1");
  await expect(page.getByLabel("To amount")).toHaveValue("98");
  await expect(page.getByText(/Price impact including fee/)).toBeVisible();
  await page.getByRole("button", { name: "Reverse swap direction" }).click();
  await page.getByLabel("From amount").fill("100");
  await expect(page.getByLabel("To amount")).toHaveValue(/0\.98/);
  const form = page.locator(".dex-card form");
  await expect(form.getByRole("button", { name: "Connect wallet" })).toBeEnabled();
  await expect(form.getByText(/Insufficient wallet balance/)).toHaveCount(0);
  await page.goto("/dex/liquidity");
  await expect(page.locator(".dex-pool")).toHaveCount(4);
  await expect(form.getByText("4 active pools")).toBeVisible();
  await form.getByRole("combobox").selectOption({ index: 1 });
  await form.getByRole("textbox").fill("5");
  await expect(form.getByText("LP minted: 5,000")).toBeVisible();
  await page.getByRole("button", { name: "Remove liquidity" }).click();
  await form.getByRole("spinbutton").fill("1000");
  await expect(form.getByText("LP burned: 1,000")).toBeVisible();
  await expect(form.getByText(/Receive: 1 tADA/)).toBeVisible();
  await expect(form.getByText(/Your LP balance|Insufficient wallet balance/)).toHaveCount(0);
  await expect(form.getByRole("button", { name: "Connect wallet" })).toBeEnabled();
  expect(writes).toEqual([]);
});
