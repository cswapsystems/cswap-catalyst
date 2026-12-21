import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

if (process.env.NEXT_PUBLIC_CARDANO_NETWORK !== 'mainnet') throw new Error('Mainnet builds require NEXT_PUBLIC_CARDANO_NETWORK=mainnet.');
if (process.env.AWS_BRANCH && process.env.AWS_BRANCH !== "mainnet") throw Error("Wrong preview branch");
execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], { stdio: "inherit" });
const manifest = name => Object.keys(JSON.parse(readFileSync(".next/server/" + name + "-manifest.json", "utf8")));
const app = manifest("app-paths");
const screens = ["", "/marketplace", "/my-assets", "/portfolio", "/dex", "/dex/pools", "/fractionalize", "/vault"].map(path => path + "/page");
if (screens.some(path => !app.includes(path)) ||
    app.some(path => ![...screens, "/_not-found/page", "/favicon.ico/route"].includes(path)) ||
    manifest("pages").some(path => !["/_app", "/_document", "/_error", "/404", "/500"].includes(path)) ||
    !readFileSync(".next/server/app/index.html", "utf8").includes("Read-only preview")) {
  throw Error("Unexpected routes in read-only preview");
}
