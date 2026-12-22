import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from 'node:child_process';
import { amplifyTarget } from './lib/amplify-target.mjs';

function blueprintDigest(relativePath) {
  const blueprint = JSON.parse(readFileSync(new URL(relativePath, import.meta.url)));
  const scripts = blueprint.validators.map(v => [v.title, v.compiledCode]).sort(([a], [b]) => a.localeCompare(b));
  return createHash('sha256').update(JSON.stringify(scripts)).digest('hex');
}

const target = amplifyTarget(process.env.AWS_BRANCH, process.env.NEXT_PUBLIC_CARDANO_NETWORK);
if (target === 'preprod' || target === 'mainnet') {
  const market = JSON.parse(readFileSync(new URL(`../marketplace-deployment.${target}.json`, import.meta.url)));
  const marketDigest = blueprintDigest('../contracts/marketplace/plutus.json');
  if (market.network !== target || market.team === market.batcher || market.blueprintDigest !== marketDigest) {
    throw new Error(`${target} publication requires a matching Marketplace deployment with distinct admin and batcher keys.`);
  }
}
if (target === 'mainnet') {
  const dex = JSON.parse(readFileSync(new URL('../dex-deployment.mainnet.json', import.meta.url)));
  const dexDigest = blueprintDigest('../contracts/dex/plutus.json');
  if (dex.network !== 'mainnet' || dex.blueprintDigest !== dexDigest) {
    throw new Error('Mainnet publication requires a verified DEX deployment matching contracts/dex/plutus.json.');
  }
}
const result = spawnSync(process.execPath, [`scripts/build-${target}.mjs`], { stdio: 'inherit', env: process.env });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
