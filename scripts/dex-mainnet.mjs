import { access, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import {
  assertDexDeployment,
  dexBootstrapBuilder,
  initialMainnetDexDeployment,
} from './lib/dex-deployment.mjs';
import {
  attachMainnetAdminSigner,
  loadMainnetProvider,
  loadMainnetWallets,
  parseOutputRef,
} from './lib/mainnet-env.mjs';

const DEPLOYMENT_FILE = new URL('../dex-deployment.mainnet.json', import.meta.url);
const PENDING_FILE = new URL('../dex-deployment.mainnet.pending.json', import.meta.url);
const USAGE =
  'Usage: npm run dex:mainnet -- plan <tx-hash>#<output-index> | deploy <tx-hash>#<output-index> --confirm-mainnet | confirm-deployment | verify-deployment | status';

async function loadDexBlueprint() {
  const raw = JSON.parse(await readFile(new URL('../contracts/dex/plutus.json', import.meta.url), 'utf8'));
  return Object.fromEntries(raw.validators.map(validator => [validator.title, validator.compiledCode]));
}

async function saveAtomically(file, value) {
  const temporary = new URL(file.href + '.tmp');
  await writeFile(temporary, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  await rename(temporary, file);
}

async function exists(file) {
  return access(file).then(() => true, () => false);
}

async function plan(seedArg) {
  const seedRef = parseOutputRef(seedArg, 'Usage: npm run dex:mainnet -- plan <confirmed-admin-tx-hash>#<output-index>');
  const { wallets, roles } = await loadMainnetWallets();
  const { lucid } = await loadMainnetProvider();
  const [seed] = await lucid.utxosByOutRef([seedRef]);
  if (!seed || seed.address !== wallets.admin || Object.keys(seed.assets).length !== 1 || seed.assets.lovelace < 20_000_000n) {
    throw new Error('DEX bootstrap output must be an unspent Admin ADA-only UTxO with at least 20 ADA.');
  }
  const code = await loadDexBlueprint();
  const { deployment } = initialMainnetDexDeployment(code, seedRef, roles.admin);
  const adminUtxos = await lucid.utxosAt(wallets.admin);
  const availableLovelace = adminUtxos.reduce((sum, utxo) => sum + utxo.assets.lovelace, 0n);
  const factoryDeposit = 5_000_000n;
  console.log(
    JSON.stringify(
      {
        mode: 'read-only Mainnet DEX plan',
        network: deployment.network,
        bootstrap: `${seedRef.txHash}#${seedRef.outputIndex}`,
        adminAddress: wallets.admin,
        adminKeyHash: roles.admin,
        blueprintDigest: deployment.blueprintDigest,
        factoryToken: deployment.factoryToken,
        factoryAddress: deployment.factoryAddress,
        bootstrapOfferAddress: deployment.bootstrapOfferAddress,
        ammAddress: deployment.ammAddress,
        lpPolicyId: deployment.lpPolicyId,
        poolPolicyId: deployment.poolPolicyId,
        factoryDepositLovelace: factoryDeposit.toString(),
        adminAvailableLovelace: availableLovelace.toString(),
        minimumBeforeFeesFunded: availableLovelace >= 20_000_000n,
        note: 'Fee, collateral and initial pool liquidity are additional. No transaction was signed or submitted.',
      },
      null,
      2,
    ),
  );
}

async function deploy(seedArg) {
  if (!process.argv.includes('--confirm-mainnet')) {
    throw new Error(
      'Run `npm run dex:mainnet -- plan <tx-hash>#<output-index>` first. Mainnet deployment spends real ADA and requires explicit --confirm-mainnet approval.',
    );
  }
  if (await exists(PENDING_FILE)) {
    throw new Error(
      'A pending Mainnet DEX deployment exists. Run `npm run dex:mainnet -- confirm-deployment` first; never deploy a second factory before resolving the pending transaction.',
    );
  }
  if (await exists(DEPLOYMENT_FILE)) {
    throw new Error(
      'dex-deployment.mainnet.json already exists. Run `npm run dex:mainnet -- verify-deployment` instead of creating a second Mainnet factory.',
    );
  }
  const seedRef = parseOutputRef(
    seedArg,
    'Usage: npm run dex:mainnet -- deploy <confirmed-admin-tx-hash>#<output-index> --confirm-mainnet',
  );
  const { wallets, roles } = await loadMainnetWallets();
  const { lucid } = await loadMainnetProvider();
  const { address } = await attachMainnetAdminSigner(lucid, wallets, roles);
  const [seed] = await lucid.utxosByOutRef([seedRef]);
  if (!seed || seed.address !== wallets.admin || Object.keys(seed.assets).length !== 1 || seed.assets.lovelace < 20_000_000n) {
    throw new Error('DEX bootstrap output must be an unspent Admin ADA-only UTxO with at least 20 ADA.');
  }
  const code = await loadDexBlueprint();
  const { deployment, bootstrap, datum } = initialMainnetDexDeployment(code, seedRef, roles.admin);
  console.log('Building Mainnet DEX factory bootstrap transaction...');
  const tx = await dexBootstrapBuilder(lucid, address, deployment, bootstrap, seed, datum).complete();
  const signed = await tx.sign.withWallet().complete();
  deployment.transaction = signed.toHash();
  const pendingRecord = { ...deployment, cbor: signed.toCBOR() };
  await writeFile(PENDING_FILE, JSON.stringify(pendingRecord, null, 2) + '\n', { encoding: 'utf8', flag: 'wx', mode: 0o600 });
  console.log(`Prepared Mainnet DEX deployment: ${deployment.transaction}. Recovery record: dex-deployment.mainnet.pending.json`);
  const hash = await signed.submit();
  if (hash !== deployment.transaction) throw new Error('Submitted DEX bootstrap transaction hash mismatch.');
  console.log(`Submitted: ${hash}`);
  const confirmed = await lucid.awaitTxConfirmation(hash, { timeout: 120_000, checkInterval: 3_000 });
  if (!confirmed) throw new Error(`Mainnet DEX factory bootstrap was submitted but not confirmed yet: ${hash}. Run confirm-deployment once confirmed.`);
  const factoryUtxo = await lucid.utxoByUnit(deployment.factoryToken);
  assertDexDeployment(code, deployment, factoryUtxo, 'mainnet');
  await saveAtomically(DEPLOYMENT_FILE, deployment);
  await unlink(PENDING_FILE);
  console.log('Mainnet DEX factory verified and recorded in dex-deployment.mainnet.json.');
  console.log(JSON.stringify(deployment, null, 2));
}

async function confirmDeployment() {
  const pending = JSON.parse(await readFile(PENDING_FILE, 'utf8'));
  const { roles } = await loadMainnetWallets();
  const { lucid } = await loadMainnetProvider();
  const code = await loadDexBlueprint();
  if (pending.network !== 'mainnet' || pending.admin !== roles.admin || !pending.transaction) {
    throw new Error('Pending Mainnet DEX deployment does not match .data/mainnet-wallets.json admin.');
  }
  const confirmed = await lucid.awaitTxConfirmation(pending.transaction, { timeout: 120_000, checkInterval: 3_000 });
  if (!confirmed) {
    throw new Error(`Pending Mainnet DEX deployment is not confirmed: ${pending.transaction}. Inspect on Cardanoscan before taking any other action.`);
  }
  const deployment = { ...pending };
  delete deployment.cbor;
  const factoryUtxo = await lucid.utxoByUnit(deployment.factoryToken);
  assertDexDeployment(code, deployment, factoryUtxo, 'mainnet');
  await saveAtomically(DEPLOYMENT_FILE, deployment);
  await unlink(PENDING_FILE);
  console.log(`Mainnet DEX deployment confirmed and recorded: ${deployment.transaction}`);
}

async function verifyDeployment() {
  const deployment = JSON.parse(await readFile(DEPLOYMENT_FILE, 'utf8'));
  const { roles } = await loadMainnetWallets();
  const { lucid } = await loadMainnetProvider();
  const code = await loadDexBlueprint();
  if (deployment.admin !== roles.admin) {
    throw new Error('dex-deployment.mainnet.json admin does not match .data/mainnet-wallets.json.');
  }
  const [factoryUtxo, offers, pools] = await Promise.all([
    lucid.utxoByUnit(deployment.factoryToken),
    lucid.utxosAt(deployment.bootstrapOfferAddress),
    lucid.utxosAt(deployment.ammAddress),
  ]);
  const verified = assertDexDeployment(code, deployment, factoryUtxo, 'mainnet');
  console.log(
    JSON.stringify(
      {
        verified: true,
        network: deployment.network,
        transaction: deployment.transaction,
        factoryOutput: `${factoryUtxo.txHash}#${factoryUtxo.outputIndex}`,
        factoryAddress: deployment.factoryAddress,
        bootstrapOfferAddress: deployment.bootstrapOfferAddress,
        ammAddress: deployment.ammAddress,
        nextPoolId: verified.nextPoolId.toString(),
        activeOffers: offers.length,
        activePools: pools.length,
      },
      null,
      2,
    ),
  );
}

async function main() {
  const command = process.argv[2];
  if (command === 'plan') return plan(process.argv[3]);
  if (command === 'deploy') return deploy(process.argv[3]);
  if (command === 'confirm-deployment') return confirmDeployment();
  if (command === 'verify-deployment' || command === 'status') return verifyDeployment();
  throw new Error(USAGE);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
