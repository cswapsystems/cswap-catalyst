import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

if (process.env.NEXT_PUBLIC_CARDANO_NETWORK !== "mainnet") {
  throw new Error("Mainnet builds require NEXT_PUBLIC_CARDANO_NETWORK=mainnet.");
}
if (process.env.AWS_BRANCH && process.env.AWS_BRANCH !== "mainnet") {
  throw new Error("Mainnet builds require AWS_BRANCH=mainnet when running on Amplify.");
}

const market = JSON.parse(readFileSync(new URL("../marketplace-deployment.mainnet.json", import.meta.url), "utf8"));
const dex = JSON.parse(readFileSync(new URL("../dex-deployment.mainnet.json", import.meta.url), "utf8"));
const addresses = [
  market.orderbookAddress,
  market.registry?.address,
  market.pool?.address,
  market.referenceCustody?.address,
  dex.factoryAddress,
  dex.ammAddress,
  dex.bootstrapOfferAddress,
];
if (
  market.network !== "mainnet" ||
  dex.network !== "mainnet" ||
  market.schemaVersion !== 14 ||
  market.referenceScripts?.length !== 4 ||
  market.team === market.batcher ||
  addresses.some((address) => !address?.startsWith("addr1"))
) {
  throw new Error("Verified Mainnet Marketplace and DEX deployment manifests are required.");
}

const result = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], {
  stdio: "inherit",
  env: {
    ...process.env,
    NEXT_PUBLIC_CARDANO_NETWORK: "mainnet",
  },
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

const distDir = process.env.CSWAP_NEXT_DIST_DIR || ".next";
const appPaths = Object.keys(JSON.parse(readFileSync(`${distDir}/server/app-paths-manifest.json`, "utf8")));
const requiredRoutes = [
  "/page",
  "/marketplace/page",
  "/rwa/page",
  "/rwa/sell/page",
  "/rwa/orders/page",
  "/rwa/assets/page",
  "/my-assets/page",
  "/portfolio/positions/page",
  "/dex/page",
  "/dex/pools/page",
  "/fractionalize/page",
  "/vault/page",
  "/mint/page",
  "/team/page",
  "/api/blockfrost/[...path]/route",
  "/api/asset-files/upload/route",
  "/api/ipfs/gateway/[cid]/route",
];
const missing = requiredRoutes.filter((route) => !appPaths.includes(route));
if (missing.length > 0) {
  throw new Error(`Mainnet build is missing expected full-app routes: ${missing.join(", ")}`);
}
const indexHtmlPath = `${distDir}/server/app/index.html`;
try {
  if (readFileSync(indexHtmlPath, "utf8").includes("Read-only preview")) {
    throw new Error("Mainnet build unexpectedly emitted the read-only preview page.");
  }
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}
