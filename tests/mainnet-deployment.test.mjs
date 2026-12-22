import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as t from '@lucid-evolution/lucid';

// Node's test runner isolates each file. Run this entire suite in Mainnet mode.
process.env.NEXT_PUBLIC_CARDANO_NETWORK = 'mainnet';

const { buildMarketAction, decodeSharedPool } = await import('../src/lib/marketplace.ts');
const {
  assertDeployment,
  bootstrapBuilder,
  initialMainnetDeployment,
  referenceNames,
  referenceOutput,
} = await import('../scripts/lib/marketplace-deployment.mjs');
const {
  assertDexDeployment,
  dexBootstrapBuilder,
  dexScripts,
  initialMainnetDexDeployment,
} = await import('../scripts/lib/dex-deployment.mjs');
const { parseOutputRef, validateMainnetWallets } = await import('../scripts/lib/mainnet-env.mjs');

const marketBlueprint = JSON.parse(await readFile(new URL('../contracts/marketplace/plutus.json', import.meta.url), 'utf8'));
const marketCode = Object.fromEntries(marketBlueprint.validators.map(v => [v.title, v.compiledCode]));
const dexBlueprint = JSON.parse(await readFile(new URL('../contracts/dex/plutus.json', import.meta.url), 'utf8'));
const dexCode = Object.fromEntries(dexBlueprint.validators.map(v => [v.title, v.compiledCode]));

function mainnetAccount(assets) {
  const seedPhrase = t.generateSeedPhrase();
  return {
    seedPhrase,
    address: t.walletFromSeed(seedPhrase, {
      addressType: 'Base',
      accountIndex: 0,
      network: 'Mainnet',
    }).address,
    assets,
    privateKey: '',
  };
}

test('validateMainnetWallets and parseOutputRef enforce Mainnet Base distinct keys', () => {
  const admin = mainnetAccount({ lovelace: 10_000_000n });
  const batcher = mainnetAccount({ lovelace: 10_000_000n });
  const treasury = mainnetAccount({ lovelace: 10_000_000n });
  const testnet = t.generateEmulatorAccount({ lovelace: 10_000_000n });

  const { roles } = validateMainnetWallets({
    network: 'mainnet',
    admin: admin.address,
    batcher: batcher.address,
    treasury: treasury.address,
  });
  assert.equal(new Set(Object.values(roles)).size, 3);
  assert.match(admin.address, /^addr1/);

  assert.throws(
    () => validateMainnetWallets({ network: 'preprod', admin: admin.address, batcher: batcher.address, treasury: treasury.address }),
    /Expected Mainnet/,
  );
  assert.throws(
    () => validateMainnetWallets({ network: 'mainnet', admin: testnet.address, batcher: batcher.address, treasury: treasury.address }),
    /Mainnet base payment-key/,
  );
  assert.throws(
    () => validateMainnetWallets({ network: 'mainnet', admin: admin.address, batcher: admin.address, treasury: treasury.address }),
    /distinct payment keys/,
  );

  assert.deepEqual(parseOutputRef('ab'.repeat(32) + '#3'), { txHash: 'ab'.repeat(32), outputIndex: 3 });
  assert.throws(() => parseOutputRef('not-a-ref'), /output reference/i);
  assert.throws(() => parseOutputRef('ab'.repeat(32) + '#01'), /output reference/i);
});

test('Mainnet Marketplace deployment verifies on chain and supports deposit + final LP closure', async () => {
  const admin = mainnetAccount({ lovelace: 2_000_000_000n });
  const batcher = mainnetAccount({ lovelace: 50_000_000n });
  const emulator = new t.Emulator([admin, batcher]);
  const lucid = await t.Lucid(emulator, 'Mainnet');
  lucid.selectWallet.fromSeed(admin.seedPhrase);

  const adminKey = t.getAddressDetails(admin.address).paymentCredential.hash;
  const batcherKey = t.getAddressDetails(batcher.address).paymentCredential.hash;
  const [seed] = await lucid.wallet().getUtxos();
  const plan = initialMainnetDeployment(marketCode, seed, adminKey, batcherKey);

  const submit = async builder => {
    const signed = await (await builder.complete()).sign.withWallet().complete();
    const hash = await signed.submit();
    emulator.awaitBlock(1);
    return hash;
  };

  plan.deployment.pool.transaction = await submit(
    bootstrapBuilder(lucid, plan.deployment, plan.identity, seed, plan.registryIdentity),
  );
  plan.deployment.registry.transaction = plan.deployment.pool.transaction;

  const registryUtxo = await lucid.utxoByUnit(plan.deployment.registry.token);
  assert.equal(registryUtxo.address, plan.deployment.registry.address);
  assert.match(registryUtxo.address, /^addr1/);

  for (const name of referenceNames) {
    const output = referenceOutput(lucid, plan.deployment, plan.scripts[name]);
    await submit(
      lucid.newTx().pay.ToAddressWithData(output.address, { kind: 'inline', value: output.datum }, output.assets, output.scriptRef),
    );
  }
  const refs = await lucid.utxosAt(plan.deployment.referenceCustody.address);
  assert.equal(refs.length, 4);

  let poolUtxo = await lucid.utxoByUnit(plan.deployment.pool.token);
  const verified = assertDeployment(marketCode, plan.deployment, poolUtxo, refs, 'mainnet');
  assert.equal(verified.pool.admin, adminKey);
  assert.equal(verified.pool.batcher, batcherKey);
  assert.throws(() => assertDeployment(marketCode, plan.deployment, poolUtxo, refs, 'preprod'), /Expected preprod/);

  // Exercise Mainnet deposit, final LP withdrawal, and full pool closure.
  await submit(buildMarketAction(lucid, t, verified.scripts, admin.address, { kind: 'deposit', amount: 30_000_000n }, verified.pool));
  poolUtxo = await lucid.utxoByUnit(plan.deployment.pool.token);
  const fundedPool = decodeSharedPool(t, poolUtxo);
  assert.equal(fundedPool.supply, 50_000_000n);

  await submit(
    buildMarketAction(lucid, t, verified.scripts, admin.address, { kind: 'withdraw', burned: fundedPool.supply, acceptZero: true }, fundedPool),
  );
  const closingPool = decodeSharedPool(t, await lucid.utxoByUnit(plan.deployment.pool.token));
  assert.equal(closingPool.supply, 0n);

  await submit(buildMarketAction(lucid, t, verified.scripts, admin.address, { kind: 'complete' }, closingPool));
  assert.equal((await lucid.utxosAt(plan.deployment.pool.address)).length, 0);
});

test('Mainnet DEX deployment derives Mainnet addresses, bootstraps factory, and verifies on chain', async () => {
  const admin = mainnetAccount({ lovelace: 500_000_000n });
  const emulator = new t.Emulator([admin]);
  const lucid = await t.Lucid(emulator, 'Mainnet');
  lucid.selectWallet.fromSeed(admin.seedPhrase);

  const adminKey = t.getAddressDetails(admin.address).paymentCredential.hash;
  const [seed] = await lucid.wallet().getUtxos();
  const plan = initialMainnetDexDeployment(dexCode, seed, adminKey);

  for (const addr of [plan.deployment.factoryAddress, plan.deployment.ammAddress, plan.deployment.bootstrapOfferAddress]) {
    assert.match(addr, /^addr1/);
    assert.equal(t.getAddressDetails(addr).networkId, 1);
  }
  assert.throws(() => dexScripts(dexCode, adminKey, undefined, 'preview'), /Unsupported Cardano deployment network/);
  assert.throws(() => initialMainnetDexDeployment(dexCode, { txHash: 'zz', outputIndex: 0 }, adminKey), /valid Mainnet DEX bootstrap/);

  const signed = await (await dexBootstrapBuilder(lucid, admin.address, plan.deployment, plan.bootstrap, seed, plan.datum).complete())
    .sign.withWallet()
    .complete();
  plan.deployment.transaction = await signed.submit();
  emulator.awaitBlock(1);

  const factoryUtxo = await lucid.utxoByUnit(plan.deployment.factoryToken);
  const verified = assertDexDeployment(dexCode, plan.deployment, factoryUtxo, 'mainnet');
  assert.equal(verified.nextPoolId, 0n);
  assert.equal(verified.paused, false);

  assert.throws(() => assertDexDeployment(dexCode, plan.deployment, factoryUtxo, 'preprod'), /Expected preprod/);
  assert.throws(
    () => assertDexDeployment(dexCode, { ...plan.deployment, blueprintDigest: '0'.repeat(64) }, factoryUtxo, 'mainnet'),
    /blueprint digest/,
  );
  assert.throws(
    () => assertDexDeployment(dexCode, { ...plan.deployment, ammAddress: admin.address }, factoryUtxo, 'mainnet'),
    /compiled validators/,
  );
});
