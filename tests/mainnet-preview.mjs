// Run after a Mainnet build. Only simulated extensions are used.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";

const url = process.argv[2] || "http://127.0.0.1:3169";
const server = process.argv[2] ? null : spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3169"], {
  env: { ...process.env, NEXT_PUBLIC_CARDANO_NETWORK: "mainnet" }, stdio: "inherit",
});
let browser;
try {
  if (server) for (let i = 0; i < 40; i++) {
    if (await fetch(url).then(r => r.ok).catch(() => false)) break;
    await wait(250);
  }
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => {
    if (r.method() !== "GET" || r.url().includes("/api/") || r.url().includes("ab".repeat(28))) errors.push("Unexpected request");
  });
  await page.addInitScript(() => {
    window.network = 1;
    window.cardano = Object.fromEntries(["Lace", "Eternl"].map(name => [name.toLowerCase(), {
      name, isEnabled: async () => false,
      enable: async () => ({
        getNetworkId: async () => window.network,
        getChangeAddress: async () => "01" + "ab".repeat(56),
        getBalance: async () => name === "Lace" ? "821a001312d0a1581c" + "ab".repeat(28) + "a14341424303" : "00",
      }),
    }]));
  });
  assert.equal((await page.goto(url)).status(), 200);
  const click = name => page.getByRole("button", {name}).click();
  const see = text => page.locator("main").getByText(text, {exact:true}).waitFor();
  const visit = async name => {
    await page.getByRole("navigation").getByRole("link",{name,exact:true}).click();
    await page.getByRole("heading",{level:1,name:name === "Pools" ? "Liquidity pools" : name,exact:true}).waitFor();
  };
  await see("Mainnet listings are coming soon");
  await click("Connect wallet");
  await click("Lace");
  await page.getByRole("combobox").selectOption({index:1});
  await page.getByLabel("Asking price (ADA)").fill("12");
  await see("12 ADA");
  assert.ok(await page.getByRole("button",{name:"Buy",exact:true}).isDisabled());
  await visit("My Assets");
  await see("1.25 ADA");
  await see("ABC");
  await click("Lace");
  await click("Refresh");
  await page.getByRole("dialog").waitFor({state:"hidden"});
  await page.getByRole("searchbox").fill("XYZ");
  await see("No matching assets.");
  await page.setViewportSize({width:320,height:720});
  await page.locator("summary").first().click();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  for (const name of ["Portfolio","Swap","Pools","Fractionalize","Vault","Marketplace"]) {
    await visit(name);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),name);
    if (name === "Swap") {
      await page.getByRole("combobox").selectOption({index:1});
      await click("Reverse pair");
      await see("Available · 3");
    }
  }
  await click("Lace");
  await click("Eternl");
  await visit("My Assets");
  await see("0 ADA");
  await see("This wallet has no native assets.");
  await page.evaluate(() => { window.network = 0; window.dispatchEvent(new Event("focus")); });
  await page.locator("main [role=alert]").waitFor();
  await click("Connect wallet");
  await click("Lace");
  await page.getByRole("dialog").getByText("Switch your wallet to Cardano Mainnet and reconnect.").waitFor();
  assert.deepEqual(errors, []);
  for (const path of ["/marketplace","/my-assets","/portfolio","/dex","/dex/pools","/fractionalize","/vault"]) {
    assert.equal((await page.request.get(url + path)).status(),200,path);
  }
  for (const path of ["/mint", "/api/blockfrost/blocks/latest", "/api/blockfrost/tx/submit"]) {
    const response = await page.request.get(url + path);
    assert.ok([403,404].includes(response.status()), path + " returned " + response.status());
  }
  console.log("Mainnet preview checks passed");
} finally {
  await browser?.close();
  server?.kill();
}
