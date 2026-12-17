import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from 'node:child_process';
import { amplifyTarget } from './lib/amplify-target.mjs';

const target = amplifyTarget(process.env.AWS_BRANCH, process.env.NEXT_PUBLIC_CARDANO_NETWORK);
if (target === 'preprod') {
  const manifest = JSON.parse(readFileSync(new URL('../marketplace-deployment.preprod.json', import.meta.url)));
  const blueprint = JSON.parse(readFileSync(new URL('../contracts/marketplace/plutus.json', import.meta.url)));
  const scripts = blueprint.validators.map(v => [v.title, v.compiledCode]).sort(([a], [b]) => a.localeCompare(b));
  const digest = createHash('sha256').update(JSON.stringify(scripts)).digest('hex');
  if (manifest.team === manifest.batcher || manifest.blueprintDigest !== digest) {
    throw new Error('Preprod publication requires a matching Marketplace deployment with distinct admin and batcher keys.');
  }
}
const result = spawnSync(process.execPath, [`scripts/build-${target}.mjs`], { stdio: 'inherit', env: process.env });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
