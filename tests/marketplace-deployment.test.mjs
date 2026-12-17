import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as t from '@lucid-evolution/lucid';
import { assertDeployment, bootstrapBuilder, deploymentScripts, freshDeployment, initialMainnetDeployment, initialPoolDatum, poolIdentity, poolIdentityScript, referenceNames, referenceOutput } from '../scripts/lib/marketplace-deployment.mjs';
import { journaledSubmit } from '../scripts/marketplace-preprod.mjs';
import { buildMarketAction, decodeSharedPool } from '../src/lib/marketplace.ts';
const blueprint = JSON.parse(await readFile(new URL('../contracts/marketplace/plutus.json', import.meta.url), 'utf8'));
const code = Object.fromEntries(blueprint.validators.map(v => [v.title, v.compiledCode]));
const previous = JSON.parse(await readFile(new URL('../marketplace-deployment.preprod.json', import.meta.url), 'utf8'));

test('deployment derivation uses the selected Cardano address network', () => {
  const mainnetDeployment = { ...previous, network: 'mainnet' };
  const mainnetScripts = deploymentScripts(code, mainnetDeployment);
  for (const address of [mainnetScripts.orderbookAddress, mainnetScripts.poolAddress, mainnetScripts.registryAddress]) {
    assert.match(address, /^addr1/);
    assert.equal(t.getAddressDetails(address).networkId, 1);
  }
  const preprodScripts = deploymentScripts(code, previous);
  assert.match(preprodScripts.orderbookAddress, /^addr_test1/);
  assert.equal(t.getAddressDetails(preprodScripts.orderbookAddress).networkId, 0);
  assert.throws(() => deploymentScripts(code, { ...previous, network: 'preview' }), /Unsupported Cardano deployment network/);
});

test('initial Mainnet plan binds distinct roles, registry and pool to one seed', () => {
  const seed = { txHash: 'ab'.repeat(32), outputIndex: 2 };
  const admin = 'cd'.repeat(28), batcher = 'ef'.repeat(28);
  const { deployment, scripts, identity, registryIdentity } = initialMainnetDeployment(code, seed, admin, batcher);
  assert.equal(deployment.network, 'mainnet');
  assert.equal(deployment.team, admin);
  assert.equal(deployment.batcher, batcher);
  assert.equal(deployment.pool.quoteUnit, 'lovelace');
  assert.equal(deployment.pool.identitySeed.txHash, seed.txHash);
  assert.equal(deployment.registry.token.slice(0, 56), t.mintingPolicyToId(registryIdentity));
  assert.equal(deployment.pool.token.slice(0, 56), t.mintingPolicyToId(identity));
  assert.equal(t.Data.from(deployment.registry.initialDatum).fields[0], 0n);
  assert.deepEqual(t.Data.from(deployment.registry.initialDatum).fields[1], []);
  assert.ok(poolIdentity(code, deployment));
  assert.equal(scripts.orderbookAddress, deployment.orderbookAddress);
  for (const address of [deployment.orderbookAddress, deployment.pool.address, deployment.registry.address, deployment.referenceCustody.address]) {
    assert.equal(t.getAddressDetails(address).networkId, 1);
  }
  assert.throws(() => initialMainnetDeployment(code, seed, admin, admin), /distinct/);
  assert.throws(() => initialMainnetDeployment(code, { ...seed, txHash: 'zz' }, admin, batcher), /valid Mainnet bootstrap/);
});

test('fresh deployment uses real one-shot identities, preserves registry entries and supports funded pool transactions', async () => {
  const account = t.generateEmulatorAccount({ lovelace: 2_000_000_000n });
  const emulator = new t.Emulator([account]), lucid = await t.Lucid(emulator, 'Preprod');
  lucid.selectWallet.fromSeed(account.seedPhrase);
  const team = t.getAddressDetails(account.address).paymentCredential.hash;
  const old = { ...previous, team, batcher: "ab".repeat(28), registry: { ...previous.registry, issuer: team } };
  const snapshot = { txHash: 'ab'.repeat(32), outputIndex: 0, address: old.registry.address,
    assets: { lovelace: 5_000_000n, [old.registry.token]: 1n },
    datum: t.Data.to(new t.Constr(0, [7n, [new t.Constr(0, ['cd'.repeat(28), '01'])]])) };
  const [seed] = await lucid.wallet().getUtxos();
  assert.throws(() => freshDeployment(code, old, seed, 'ff'.repeat(28), snapshot), /Team wallet/);
  assert.throws(() => freshDeployment(code, old, seed, team), /Registry blueprint/);
  assert.throws(() => freshDeployment(code, old, seed, team, snapshot, team), /distinct/);
  const f = freshDeployment(code, old, seed, team, snapshot);
  assert.equal(f.deployment.registry.initialDatum, snapshot.datum);
  assert.equal(f.deployment.supersedes, old);
  assert.equal(t.Data.from(initialPoolDatum(f.deployment)).fields.length, 14);
  const submit = async builder => { const signed = await (await builder.complete()).sign.withWallet().complete(); await signed.submit(); emulator.awaitBlock(1); };
  // Bypass the builder's role checks and try to issue a same-key pool.
  const invalidPolicy = poolIdentityScript(code, seed, f.deployment.pool.token.slice(56), team, team);
  const invalidUnit = t.mintingPolicyToId(invalidPolicy) + f.deployment.pool.token.slice(56);
  const invalidDatum = t.Data.from(initialPoolDatum(f.deployment));
  invalidDatum.fields[1] = team;
  invalidDatum.fields[2].fields[0] = invalidUnit.slice(0, 56);
  await assert.rejects(() => lucid.newTx().collectFrom([seed]).addSignerKey(team)
    .mintAssets({ [invalidUnit]: 1n }, t.Data.to(new t.Constr(0, [])))
    .attach.MintingPolicy(invalidPolicy)
    .pay.ToContract(f.deployment.pool.address, { kind: 'inline', value: t.Data.to(invalidDatum) },
      { lovelace: 20_000_000n, [invalidUnit]: 1n }).complete());
  await submit(bootstrapBuilder(lucid, f.deployment, f.identity, seed, f.registryIdentity));
  const registry = await lucid.utxoByUnit(f.deployment.registry.token);
  assert.equal(registry.datum, snapshot.datum);
  for (const name of referenceNames) {
    const o = referenceOutput(lucid, f.deployment, f.scripts[name]);
    await submit(lucid.newTx().pay.ToAddressWithData(o.address, { kind: 'inline', value: o.datum }, o.assets, o.scriptRef));
  }
  const refs = await lucid.utxosAt(f.deployment.referenceCustody.address);
  assert.equal(refs.length, 4);
  assert.equal((await lucid.wallet().getUtxos()).some(u => u.scriptRef), false);
  let poolUtxo = await lucid.utxoByUnit(f.deployment.pool.token);
  const verified = assertDeployment(code, f.deployment, poolUtxo, refs);
  assert.throws(() => assertDeployment(code, f.deployment, poolUtxo, [refs[0], refs[0], refs[0], refs[0]]), /four distinct/);
  assert.throws(() => assertDeployment(code, { ...f.deployment, orderbookAddress: account.address }, poolUtxo, refs), /addresses/);
  await submit(buildMarketAction(lucid, t, verified.scripts, account.address, { kind: 'deposit', amount: 30_000_000n }, verified.pool));
  poolUtxo = await lucid.utxoByUnit(f.deployment.pool.token);
  const pool = decodeSharedPool(t, poolUtxo);
  assert.equal(pool.supply, 50_000_000n);
  assert.ok(verified.scripts.identity, 'fresh deployments record a burn-capable identity');
  assert.equal(assertDeployment(code, { ...f.deployment, pool: { ...f.deployment.pool, identitySeed: undefined } }, poolUtxo, refs).scripts.identity, undefined);
  await submit(buildMarketAction(lucid, t, verified.scripts, account.address, { kind: 'withdraw', burned: pool.supply, acceptZero: true }, pool));
  const closing = decodeSharedPool(t, await lucid.utxoByUnit(f.deployment.pool.token));
  assert.equal(closing.supply, 0n);
  await submit(buildMarketAction(lucid, t, verified.scripts, account.address, { kind: 'complete' }, closing));
  assert.equal((await lucid.utxosAt(f.deployment.pool.address)).length, 0);
  assert.equal((await lucid.wallet().getUtxos()).some(u => u.assets[f.deployment.pool.token]), false);
});

test('submission recovery reuses persisted bytes and never rebuilds an ambiguous transaction', async () => {
  let builds = 0, persisted = false, submits = 0;
  const signed = { toHash: () => 'hash', toCBOR: () => 'cbor', toTransaction: () => ({ body: () => ({ inputs: () => ({ len: () => 0 }) }) }) };
  const ctx = { lucid: {
    wallet: () => ({ getUtxos: async () => [] }), overrideUTxOs() {}, clearUTxOOverride() {},
    fromTx: cbor => { assert.equal(cbor, 'cbor'); return signed; },
    transactionStatus: async () => ({ status: 'not_found' }),
    config: () => ({ provider: { submitTx: async cbor => { assert.ok(persisted); assert.equal(cbor, 'cbor'); submits++; if (submits === 1) throw new Error('Connection lost after submission'); return 'hash'; } } }),
    awaitTxConfirmation: async () => ({ txHash: 'hash' }),
  } };
  const journal = { transactions: {} };
  const builder = () => { builds++; return { complete: async () => ({ sign: { withWallet: () => ({ complete: async () => signed }) } }) }; };
  const persist = async () => { persisted = true; };
  await assert.rejects(journaledSubmit(ctx, journal, 'bootstrap', builder, persist), /Connection lost/);
  assert.equal(await journaledSubmit(ctx, journal, 'bootstrap', builder, persist), 'hash');
  assert.equal(builds, 1); assert.equal(submits, 2);
});

test('reference recovery rebuilds only a proven conflict and excludes stale spent wallet outputs', async () => {
  let builds = 0;
  const journal = { transactions: {
    bootstrap: { hash: 'confirmed', cbor: 'confirmed-cbor', inputs: ['spent#0'] },
    'reference-pool': { hash: 'rejected', cbor: 'rejected-cbor', inputs: ['spent#0'] },
  } };
  const signed = { toHash: () => 'replacement', toCBOR: () => 'replacement-cbor', toTransaction: () => ({ body: () => ({ inputs: () => ({ len: () => 0 }) }) }) };
  const ctx = { lucid: {
    wallet: () => ({ getUtxos: async () => [{ txHash: 'spent', outputIndex: 0 }, { txHash: 'available', outputIndex: 1 }] }),
    overrideUTxOs: outputs => assert.deepEqual(outputs, [{ txHash: 'available', outputIndex: 1 }]), clearUTxOOverride() {},
    fromTx: () => signed,
    transactionStatus: async hash => ({ status: hash === 'confirmed' ? 'confirmed' : 'not_found' }),
    config: () => ({ provider: { submitTx: async () => 'replacement' } }),
    awaitTxConfirmation: async () => ({ txHash: 'replacement' }),
  } };
  const builder = () => { builds++; return { complete: async () => ({ sign: { withWallet: () => ({ complete: async () => signed }) } }) }; };
  assert.equal(await journaledSubmit(ctx, journal, 'reference-pool', builder, async () => {}), 'replacement');
  assert.equal(builds, 1);
  assert.equal(journal.rejectedTransactions[0].hash, 'rejected');
  assert.equal(journal.rejectedTransactions[0].conflictsWith, 'confirmed');
});
