import { readFile } from 'node:fs/promises';
import { Blockfrost, Lucid, getAddressDetails } from '@lucid-evolution/lucid';
import { networkProviderUrl } from '../src/lib/blockfrost-endpoint.mjs';
import { initialMainnetDeployment, referenceNames, referenceOutput } from './lib/marketplace-deployment.mjs';

async function main() {
  const input = process.argv[2];
  const match = /^([0-9a-f]{64})#(0|[1-9][0-9]*)$/.exec(input ?? '');
  if (!match || !Number.isSafeInteger(Number(match[2]))) {
    throw new Error('Usage: npm run marketplace:mainnet:plan -- <confirmed-admin-tx-hash>#<output-index>');
  }
  const seedRef = { txHash: match[1], outputIndex: Number(match[2]) };
  let wallets;
  try { wallets = JSON.parse(await readFile(new URL('../.data/mainnet-wallets.json', import.meta.url), 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT') throw new Error('Create ignored .data/mainnet-wallets.json with public admin, batcher and treasury Mainnet addresses.');
    throw error;
  }
  if (wallets.network !== 'mainnet') throw new Error('Expected Mainnet public wallet configuration.');
  const roles = Object.fromEntries(['admin', 'batcher', 'treasury'].map(role => {
    const details = getAddressDetails(wallets[role]);
    if (details.networkId !== 1 || details.type !== 'Base' || details.paymentCredential?.type !== 'Key') {
      throw new Error(`Expected a Mainnet base payment-key address for ${role}.`);
    }
    return [role, details.paymentCredential.hash];
  }));
  if (new Set(Object.values(roles)).size !== 3) throw new Error('Admin, Batcher and Treasury must use distinct payment keys.');
  try { process.loadEnvFile(new URL('../.env.mainnet.local', import.meta.url)); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const url = networkProviderUrl(process.env.BLOCKFROST_API_URL, 'mainnet');
  const key = process.env.BLOCKFROST_PROJECT_ID;
  if (!key) throw new Error('BLOCKFROST_PROJECT_ID is required for read-only Mainnet verification.');
  const genesis = await fetch(url + '/genesis', { headers: { project_id: key }, redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (!genesis.ok || (await genesis.json()).network_magic !== 764824073) throw new Error('Mainnet genesis verification failed.');
  const lucid = await Lucid(new Blockfrost(url, key), 'Mainnet');
  const [seed] = await lucid.utxosByOutRef([seedRef]);
  if (!seed || seed.address !== wallets.admin || Object.keys(seed.assets).length !== 1 || seed.assets.lovelace < 30_000_000n) {
    throw new Error('Bootstrap output must be an unspent Admin ADA-only UTxO with at least 30 ADA.');
  }
  const blueprint = JSON.parse(await readFile(new URL('../contracts/marketplace/plutus.json', import.meta.url), 'utf8'));
  const code = Object.fromEntries(blueprint.validators.map(validator => [validator.title, validator.compiledCode]));
  const { deployment, scripts } = initialMainnetDeployment(code, seedRef, roles.admin, roles.batcher);
  const references = referenceNames.map(name => referenceOutput(lucid, deployment, scripts[name]));
  const referenceDeposits = references.reduce((sum, output) => sum + output.assets.lovelace, 0n);
  const minimumBeforeFees = BigInt(deployment.pool.minCashReserve) + 5_000_000n + referenceDeposits;
  const adminUtxos = await lucid.utxosAt(wallets.admin);
  const availableLovelace = adminUtxos.reduce((sum, utxo) => sum + utxo.assets.lovelace, 0n);
  console.log(JSON.stringify({
    mode: 'read-only Mainnet Marketplace plan', network: deployment.network,
    bootstrap: `${seedRef.txHash}#${seedRef.outputIndex}`, roles,
    blueprintDigest: deployment.blueprintDigest,
    orderbookAddress: deployment.orderbookAddress,
    poolAddress: deployment.pool.address,
    registryAddress: deployment.registry.address,
    referenceCustodyAddress: deployment.referenceCustody.address,
    poolToken: deployment.pool.token, registryToken: deployment.registry.token,
    lpToken: deployment.pool.lpToken, inventoryToken: deployment.pool.inventoryToken,
    poolReserveLovelace: deployment.pool.minCashReserve,
    registryDepositLovelace: '5000000',
    referenceDepositsLovelace: referenceDeposits.toString(),
    minimumBeforeFeesLovelace: minimumBeforeFees.toString(),
    adminAvailableLovelace: availableLovelace.toString(),
    minimumBeforeFeesFunded: availableLovelace >= minimumBeforeFees,
    note: 'Fee, collateral and operating balances are additional. No transaction was signed or submitted.',
  }, null, 2));
}

await main();
