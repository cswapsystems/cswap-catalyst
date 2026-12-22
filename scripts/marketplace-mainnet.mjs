import { access, open, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import * as t from '@lucid-evolution/lucid';
import {
  attachMainnetAdminSigner,
  loadMainnetProvider,
  loadMainnetWallets,
  parseOutputRef,
} from './lib/mainnet-env.mjs';

if (process.env.NEXT_PUBLIC_CARDANO_NETWORK && process.env.NEXT_PUBLIC_CARDANO_NETWORK !== 'mainnet') {
  throw new Error('scripts/marketplace-mainnet.mjs requires NEXT_PUBLIC_CARDANO_NETWORK=mainnet (or unset).');
}
process.env.NEXT_PUBLIC_CARDANO_NETWORK = 'mainnet';

const { buildMarketAction } = await import('../src/lib/marketplace.ts');
const {
  assertDeployment,
  blueprintDigest,
  bootstrapBuilder,
  deploymentScripts,
  initialMainnetDeployment,
  journaledSubmit,
  referenceNames,
  referenceOutput,
} = await import('./lib/marketplace-deployment.mjs');

const DEPLOYMENT = new URL('../marketplace-deployment.mainnet.json', import.meta.url);
const PENDING = new URL('../marketplace-deployment.mainnet.pending.json', import.meta.url);
const USAGE =
  'Usage: npm run marketplace:mainnet -- plan <tx-hash>#<output-index> | deploy <tx-hash>#<output-index> --confirm-mainnet | status | fund <lovelace> --confirm-mainnet | register <asset-unit> --confirm-mainnet';

const readJson = file => readFile(file, 'utf8').then(JSON.parse);
async function optionalRead(file) {
  try {
    return await readJson(file);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}
async function exists(file) {
  return access(file).then(() => true, () => false);
}
async function save(file, value) {
  const temporary = new URL(file.href + '.tmp');
  await writeFile(temporary, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  await rename(temporary, file);
}
async function loadMarketplaceBlueprint() {
  const blueprint = await readJson(new URL('../contracts/marketplace/plutus.json', import.meta.url));
  return Object.fromEntries(blueprint.validators.map(v => [v.title, v.compiledCode]));
}

async function verify(lucid, code, deployment, roles) {
  if (deployment.network !== 'mainnet') throw new Error('Expected Mainnet marketplace deployment manifest.');
  if (deployment.team !== roles.admin || deployment.batcher !== roles.batcher || deployment.registry.issuer !== roles.admin) {
    throw new Error('Deployment role hashes do not match .data/mainnet-wallets.json.');
  }
  const [pool, references, registry] = await Promise.all([
    lucid.utxoByUnit(deployment.pool.token),
    lucid.utxosByOutRef(deployment.referenceScripts || []),
    lucid.utxoByUnit(deployment.registry.token),
  ]);
  if (registry.address !== deployment.registry.address || registry.assets[deployment.registry.token] !== 1n) {
    throw new Error('Mainnet registry identity/address mismatch.');
  }
  return assertDeployment(code, deployment, pool, references, 'mainnet');
}

async function plan(seedArg) {
  const seedRef = parseOutputRef(seedArg, 'Usage: npm run marketplace:mainnet -- plan <confirmed-admin-tx-hash>#<output-index>');
  const { wallets, roles } = await loadMainnetWallets();
  const { lucid } = await loadMainnetProvider();
  const [seed] = await lucid.utxosByOutRef([seedRef]);
  if (!seed || seed.address !== wallets.admin || Object.keys(seed.assets).length !== 1 || seed.assets.lovelace < 30_000_000n) {
    throw new Error('Bootstrap output must be an unspent Admin ADA-only UTxO with at least 30 ADA.');
  }
  const code = await loadMarketplaceBlueprint();
  const { deployment, scripts, identity, registryIdentity } = initialMainnetDeployment(code, seedRef, roles.admin, roles.batcher);
  const references = referenceNames.map(name => referenceOutput(lucid, deployment, scripts[name]));
  const referenceDeposits = references.reduce((sum, output) => sum + output.assets.lovelace, 0n);
  const minimumBeforeFees = BigInt(deployment.pool.minCashReserve) + 5_000_000n + referenceDeposits;
  const minimumWithBuffer = minimumBeforeFees + 10_000_000n;
  const adminUtxos = await lucid.utxosAt(wallets.admin);
  const availableLovelace = adminUtxos.filter(u => !u.scriptRef).reduce((sum, utxo) => sum + utxo.assets.lovelace, 0n);
  console.log(
    JSON.stringify(
      {
        mode: 'read-only Mainnet Marketplace plan',
        network: deployment.network,
        bootstrap: `${seedRef.txHash}#${seedRef.outputIndex}`,
        roles,
        blueprintDigest: deployment.blueprintDigest,
        orderbookAddress: deployment.orderbookAddress,
        poolAddress: deployment.pool.address,
        registryAddress: deployment.registry.address,
        referenceCustodyAddress: deployment.referenceCustody.address,
        poolToken: deployment.pool.token,
        registryToken: deployment.registry.token,
        lpToken: deployment.pool.lpToken,
        inventoryToken: deployment.pool.inventoryToken,
        poolReserveLovelace: deployment.pool.minCashReserve,
        registryDepositLovelace: '5000000',
        referenceDepositsLovelace: referenceDeposits.toString(),
        minimumBeforeFeesLovelace: minimumBeforeFees.toString(),
        recommendedMinimumWithBufferLovelace: minimumWithBuffer.toString(),
        adminAvailableLovelace: availableLovelace.toString(),
        minimumBeforeFeesFunded: availableLovelace >= minimumBeforeFees,
        recommendedBufferFunded: availableLovelace >= minimumWithBuffer,
        note: 'Fee, collateral, operating balances and initial liquidity are additional. No transaction was signed or submitted.',
      },
      null,
      2,
    ),
  );
  return { deployment, scripts, identity, registryIdentity, seed, minimumWithBuffer, availableLovelace };
}

async function deploy(seedArg) {
  if (!process.argv.includes('--confirm-mainnet')) {
    throw new Error(
      'Run `npm run marketplace:mainnet -- plan <tx-hash>#<output-index>` first. Mainnet deployment spends real ADA and requires explicit --confirm-mainnet approval.',
    );
  }
  const { wallets, roles } = await loadMainnetWallets();
  const { lucid } = await loadMainnetProvider();
  const { address, adminKey } = await attachMainnetAdminSigner(lucid, wallets, roles);
  const code = await loadMarketplaceBlueprint();
  const ctx = { lucid, address, teamKey: adminKey, code };

  let journal = await optionalRead(PENDING);
  const existing = await optionalRead(DEPLOYMENT);
  if (journal?.published && existing && journal.deployment.pool.token === existing.pool.token) {
    await verify(lucid, code, existing, roles);
    console.log('Mainnet Marketplace deployment is already published and verified. No transactions submitted.');
    return;
  }
  if (!journal) {
    if (existing) {
      throw new Error(
        'marketplace-deployment.mainnet.json already exists. Run `npm run marketplace:mainnet -- status` instead of deploying a second Mainnet Marketplace.',
      );
    }
    const planned = await plan(seedArg);
    if (planned.availableLovelace < planned.minimumWithBuffer) {
      throw new Error(
        `Insufficient Mainnet ADA in Admin wallet: need at least ${planned.minimumWithBuffer} lovelace including 10 ADA fee/collateral buffer, have ${planned.availableLovelace}.`,
      );
    }
    journal = {
      deployment: planned.deployment,
      seed: { txHash: planned.seed.txHash, outputIndex: planned.seed.outputIndex },
      identity: planned.identity,
      registryIdentity: planned.registryIdentity,
      transactions: {},
    };
    await writeFile(PENDING, JSON.stringify(journal, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  }

  const deployment = journal.deployment;
  if (
    deployment.network !== 'mainnet' ||
    deployment.blueprintDigest !== blueprintDigest(code) ||
    deployment.team !== roles.admin ||
    deployment.batcher !== roles.batcher
  ) {
    throw new Error('Pending Mainnet deployment/blueprint/roles differ from current configuration. Review the pending journal; do not discard it.');
  }

  const persist = () => save(PENDING, journal);
  const scripts = deploymentScripts(code, deployment);
  const [seed] = journal.transactions.bootstrap ? [] : await lucid.utxosByOutRef([journal.seed]);

  deployment.pool.transaction = await journaledSubmit(
    ctx,
    journal,
    'bootstrap',
    () => {
      if (!seed) throw new Error('Bootstrap seed unavailable. Review the pending journal.');
      return bootstrapBuilder(lucid, deployment, journal.identity, seed, journal.registryIdentity);
    },
    persist,
  );
  deployment.registry.transaction = deployment.pool.transaction;
  await persist();

  deployment.referenceScripts = [];
  for (const name of referenceNames) {
    const output = referenceOutput(lucid, deployment, scripts[name]);
    const hash = await journaledSubmit(
      ctx,
      journal,
      `reference-${name}`,
      () => lucid.newTx().pay.ToAddressWithData(output.address, { kind: 'inline', value: output.datum }, output.assets, output.scriptRef),
      persist,
    );
    let ref;
    for (let attempt = 0; attempt < 12 && !ref; attempt++) {
      const outputs = await lucid.utxosAt(output.address);
      ref = outputs.find(
        u => u.txHash === hash && u.scriptRef && t.validatorToScriptHash(u.scriptRef) === t.validatorToScriptHash(scripts[name]),
      );
      if (!ref) await new Promise(resolve => setTimeout(resolve, 2500));
    }
    if (!ref) throw new Error(`Confirmed Mainnet ${name} reference is missing. Do not publish this manifest.`);
    deployment.referenceScripts.push({ txHash: ref.txHash, outputIndex: ref.outputIndex });
    await persist();
  }

  await verify(lucid, code, deployment, roles);
  await save(DEPLOYMENT, deployment);
  journal.published = true;
  await persist();
  console.log('Mainnet Marketplace verified and recorded in marketplace-deployment.mainnet.json.');
}

async function status() {
  if (!(await exists(DEPLOYMENT))) {
    throw new Error('marketplace-deployment.mainnet.json does not exist yet.');
  }
  const { roles } = await loadMainnetWallets();
  const { lucid } = await loadMainnetProvider();
  const code = await loadMarketplaceBlueprint();
  const deployment = await readJson(DEPLOYMENT);
  const { pool } = await verify(lucid, code, deployment, roles);
  console.log(
    JSON.stringify(
      {
        compatible: true,
        network: deployment.network,
        pool: `${pool.utxo.txHash}#${pool.utxo.outputIndex}`,
        cash: pool.cash.toString(),
        supply: pool.supply.toString(),
        minimumReserve: pool.minimum.toString(),
        paused: pool.paused,
        referenceScripts: 4,
      },
      null,
      2,
    ),
  );
}

async function fundOrRegister(command, arg) {
  if (!process.argv.includes('--confirm-mainnet')) {
    throw new Error(`Mainnet ${command} spends real ADA and requires explicit --confirm-mainnet approval.`);
  }
  const { wallets, roles } = await loadMainnetWallets();
  const { lucid } = await loadMainnetProvider();
  const { address, adminKey } = await attachMainnetAdminSigner(lucid, wallets, roles);
  const code = await loadMarketplaceBlueprint();
  const deployment = await readJson(DEPLOYMENT);
  let builder;
  if (command === 'fund') {
    if (!/^[1-9][0-9]*$/.test(arg || '')) throw new Error('A positive integer lovelace amount is required.');
    const { pool, scripts } = await verify(lucid, code, deployment, roles);
    builder = buildMarketAction(lucid, t, scripts, address, { kind: 'deposit', amount: BigInt(arg) }, pool);
  } else {
    const unit = arg;
    if (!/^[0-9a-f]{56}(?:[0-9a-f]{2}){0,32}$/.test(unit || '')) throw new Error('A valid exact asset unit is required.');
    if (adminKey !== deployment.registry.issuer) throw new Error('Registry issuer wallet required.');
    const scripts = deploymentScripts(code, deployment);
    const state = await lucid.utxoByUnit(deployment.registry.token);
    if (state.address !== scripts.registryAddress || state.address !== deployment.registry.address || !state.datum) {
      throw new Error('Mainnet registry deployment mismatch.');
    }
    const before = t.Data.from(state.datum);
    if (!(before instanceof t.Constr) || before.index !== 0 || before.fields.length !== 2 || !Array.isArray(before.fields[1])) {
      throw new Error('Invalid registry datum.');
    }
    const item = new t.Constr(0, [unit.slice(0, 56), unit.slice(56)]);
    if (before.fields[1].some(entry => t.Data.to(entry) === t.Data.to(item))) throw new Error('Asset is already registered.');
    const next = new t.Constr(0, [before.fields[0] + 1n, [item, ...before.fields[1]]]);
    builder = lucid
      .newTx()
      .collectFrom([state], t.Data.to(new t.Constr(0, [item])))
      .attach.SpendingValidator(scripts.registry)
      .pay.ToContract(state.address, { kind: 'inline', value: t.Data.to(next) }, state.assets)
      .addSigner(address);
  }
  const signed = await (await builder.complete()).sign.withWallet().complete();
  console.log(`${command}: ${signed.toHash()}`);
  await signed.submit();
  await lucid.awaitTxConfirmation(signed.toHash(), { timeout: 120_000, checkInterval: 3_000 });
}

async function main() {
  const command = process.argv[2];
  if (command === 'plan') return plan(process.argv[3]);
  if (command === 'deploy') {
    const lock = new URL(PENDING.href + '.lock');
    const handle = await open(lock, 'wx');
    try {
      return await deploy(process.argv[3]);
    } finally {
      await handle.close();
      await unlink(lock);
    }
  }
  if (command === 'status') return status();
  if (command === 'fund' || command === 'register') return fundOrRegister(command, process.argv[3]);
  throw new Error(USAGE);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
