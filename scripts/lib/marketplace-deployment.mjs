import * as t from '@lucid-evolution/lucid';
import { createHash } from 'node:crypto';
import { decodeSharedPool, marketAddressData, marketAssetData, marketUnit } from '../../src/lib/marketplace.ts';

function decodeRegistryDatum(raw) {
  const root = t.Data.from(raw);
  if (!(root instanceof t.Constr) || root.index !== 0 || root.fields.length !== 2) throw new Error('Invalid registry datum.');
  const [version, values] = root.fields;
  if (typeof version !== 'bigint' || version < 0n || !Array.isArray(values) || values.length > 50) throw new Error('Invalid registry state.');
  const entries = values.map(value => {
    if (!(value instanceof t.Constr) || value.index !== 0 || value.fields.length !== 2) throw new Error('Invalid registry entry.');
    const [policy, name] = value.fields;
    if (typeof policy !== 'string' || typeof name !== 'string' || !/^[0-9a-f]{56}$/.test(policy) || !/^(?:[0-9a-f]{2}){0,32}$/.test(name)) {
      throw new Error('Invalid registry asset.');
    }
    return policy + name;
  });
  if (new Set(entries).size !== entries.length) throw new Error('Duplicate registry entries.');
  return { version, entries };
}

export const referenceNames = ['orderbook', 'pool', 'lp', 'inventory'];
function lucidNetwork(network) {
  if (network === 'preprod') return 'Preprod';
  if (network === 'mainnet') return 'Mainnet';
  throw new Error('Unsupported Cardano deployment network.');
}
const asset = unit => ({ policyId: unit.slice(0, 56), assetName: unit.slice(56) });
const data = unit => marketAssetData(t, asset(unit));
const script = (code, title, params = []) => {
  if (!code[title]) throw new Error(`Missing blueprint validator: ${title}`);
  return { type: 'PlutusV3', script: params.length ? t.applyParamsToScript(code[title], params) : code[title] };
};
export const blueprintDigest = code => createHash('sha256').update(JSON.stringify(Object.entries(code).sort(([a], [b]) => a.localeCompare(b)))).digest('hex');

export function deploymentScripts(code, deployment) {
  const network = lucidNetwork(deployment.network);
  const expectedNetworkId = deployment.network === 'mainnet' ? 1 : 0;
  const orderbook = script(code, 'marketplace_listing_escrow.marketplace_listing_escrow.spend');
  const orderbookAddress = t.validatorToAddress(network, orderbook);
  const pool = script(code, 'shared_reserve_pool.shared_reserve_pool.spend', [marketAddressData(t, orderbookAddress, expectedNetworkId)]);
  const lp = script(code, 'pool_share_policy.pool_share_policy.mint', [data(deployment.pool.token), deployment.pool.lpToken.slice(56)]);
  const inventory = script(code, 'pool_inventory_receipt_policy.pool_inventory_receipt_policy.mint', [data(deployment.pool.token), deployment.pool.inventoryToken.slice(56), deployment.batcher]);
  const registry = script(code, 'asset_registry.asset_registry.spend', [data(deployment.registry.token), deployment.registry.issuer]);
  return { orderbook, orderbookAddress, pool, poolAddress: t.validatorToAddress(network, pool), lp, inventory, registry, registryAddress: t.validatorToAddress(network, registry) };
}

export function poolIdentityScript(code, seed, name, team, batcher, deploymentNetwork = 'preprod') {
  const network = lucidNetwork(deploymentNetwork);
  const expectedNetworkId = deploymentNetwork === 'mainnet' ? 1 : 0;
  const orderbook = script(code, 'marketplace_listing_escrow.marketplace_listing_escrow.spend');
  const pool = script(code, 'shared_reserve_pool.shared_reserve_pool.spend', [marketAddressData(t, t.validatorToAddress(network, orderbook), expectedNetworkId)]);
  return script(code, 'pool_identity.pool_identity.mint', [
    new t.Constr(0, [seed.txHash, BigInt(seed.outputIndex)]), name,
    marketAddressData(t, t.validatorToAddress(network, pool), expectedNetworkId), team, batcher,
  ]);
}

export function poolIdentity(code, deployment) {
  const seed = deployment.pool.identitySeed;
  if (!seed) return undefined;
  const identity = poolIdentityScript(code, seed, deployment.pool.token.slice(56), deployment.team, deployment.batcher, deployment.network);
  return t.mintingPolicyToId(identity) === deployment.pool.token.slice(0, 56) ? { script: identity, redeemer: t.Data.to(new t.Constr(0, [])) } : undefined;
}

function assertRoles({ team, batcher }) {
  if (![team, batcher].every(key => /^[0-9a-f]{56}$/.test(key)) || team === batcher) {
    throw new Error('Administrator and batcher must have distinct payment key hashes.');
  }
}

export function initialPoolDatum(deployment) {
  assertRoles(deployment);
  return t.Data.to(new t.Constr(0, [deployment.team, deployment.batcher,
    data(deployment.pool.token), data(deployment.pool.lpToken), data(deployment.pool.inventoryToken), new t.Constr(0, ['', '']),
    [], 0n, BigInt(deployment.pool.minCashReserve), new t.Constr(0, []), 0n, 0n, 0n, new t.Constr(1, []),
  ]));
}

// Construct the first Mainnet identities from one reviewed, unspent Admin UTxO.
// This is pure planning; bootstrapBuilder signs nothing and submits nothing.
export function initialMainnetDeployment(code, seed, admin, batcher) {
  assertRoles({ team: admin, batcher });
  if (!/^[0-9a-f]{64}$/.test(seed?.txHash) || !Number.isSafeInteger(seed.outputIndex) || seed.outputIndex < 0) {
    throw new Error('A valid Mainnet bootstrap output reference is required.');
  }
  const poolName = t.fromText('CSWAP_QUOTE_POOL');
  const registryName = t.fromText('CSWAP_REGISTRY');
  const lpName = t.fromText('CSWAP_POOL_LP');
  const inventoryName = t.fromText('CSWAP_INVENTORY');
  const outRef = new t.Constr(0, [seed.txHash, BigInt(seed.outputIndex)]);
  const identity = poolIdentityScript(code, seed, poolName, admin, batcher, 'mainnet');
  const registryIdentity = script(code, 'one_shot.one_shot.mint', [outRef, registryName]);
  const deployment = {
    schemaVersion: 14, network: 'mainnet', team: admin, batcher,
    blueprintDigest: blueprintDigest(code),
    registry: { token: t.mintingPolicyToId(registryIdentity) + registryName, issuer: admin,
      initialDatum: t.Data.to(new t.Constr(0, [0n, []])) },
    pool: { token: t.mintingPolicyToId(identity) + poolName,
      identitySeed: { txHash: seed.txHash, outputIndex: seed.outputIndex },
      lpToken: '0'.repeat(56) + lpName, inventoryToken: '0'.repeat(56) + inventoryName,
      quoteUnit: 'lovelace', minCashReserve: '20000000' },
    referenceScripts: [],
  };
  const derived = deploymentScripts(code, deployment);
  deployment.orderbookAddress = derived.orderbookAddress;
  deployment.pool.address = derived.poolAddress;
  deployment.registry.address = derived.registryAddress;
  deployment.pool.lpToken = t.mintingPolicyToId(derived.lp) + lpName;
  deployment.pool.inventoryToken = t.mintingPolicyToId(derived.inventory) + inventoryName;
  const custody = t.scriptFromNative({ type: 'sig', keyHash: admin });
  deployment.referenceCustody = { address: t.validatorToAddress('Mainnet', custody), script: custody };
  return { deployment, identity, registryIdentity, scripts: derived };
}

export function freshDeployment(code, previous, seed, teamKey, registrySnapshot, batcher = previous.batcher) {
  if (previous.network !== 'preprod' || previous.team !== teamKey) throw new Error('Fresh deployment requires the configured Preprod Team wallet.');
  assertRoles({ team: teamKey, batcher });
  const name = t.fromText('CSWAP_QUOTE_POOL');
  const identity = poolIdentityScript(code, seed, name, teamKey, batcher);
  const token = t.mintingPolicyToId(identity) + name;
  const lpName = t.fromText('CSWAP_POOL_LP'), inventoryName = t.fromText('CSWAP_INVENTORY');
  const deployment = {
    schemaVersion: 14, network: 'preprod', team: previous.team, batcher,
    blueprintDigest: blueprintDigest(code), registry: { ...previous.registry },
    pool: { token, identitySeed: { txHash: seed.txHash, outputIndex: seed.outputIndex }, lpToken: '0'.repeat(56) + lpName, inventoryToken: '0'.repeat(56) + inventoryName, quoteUnit: 'lovelace', minCashReserve: '20000000' },
    referenceScripts: [], supersedes: previous,
  };
  let derived = deploymentScripts(code, deployment), registryIdentity;
  if (derived.registryAddress !== previous.registry.address) {
    if (!registrySnapshot) throw new Error('Registry blueprint has changed; review and authorize --replace-registry to copy its approved-asset list into a fresh registry.');
    if (previous.registry.issuer !== teamKey || registrySnapshot.address !== previous.registry.address || registrySnapshot.assets[previous.registry.token] !== 1n || !registrySnapshot.datum) throw new Error('Registry replacement requires its issuer and authenticated registry state.');
    decodeRegistryDatum(registrySnapshot.datum);
    const registryName = t.fromText('CSWAP_REGISTRY');
    registryIdentity = script(code, 'one_shot.one_shot.mint', [new t.Constr(0, [seed.txHash, BigInt(seed.outputIndex)]), registryName]);
    deployment.registry = { token: t.mintingPolicyToId(registryIdentity) + registryName, issuer: previous.registry.issuer,
      initialDatum: registrySnapshot.datum, copiedFrom: { txHash: registrySnapshot.txHash, outputIndex: registrySnapshot.outputIndex } };
    derived = deploymentScripts(code, deployment);
    deployment.registry.address = derived.registryAddress;
  }
  deployment.orderbookAddress = derived.orderbookAddress;
  deployment.pool.address = derived.poolAddress;
  deployment.pool.lpToken = t.mintingPolicyToId(derived.lp) + lpName;
  deployment.pool.inventoryToken = t.mintingPolicyToId(derived.inventory) + inventoryName;
  // Separate native-script address: ordinary wallet coin selection cannot spend references.
  // The Team retains recovery authority without locking deposits in the pool validator.
  const custody = t.scriptFromNative({ type: 'sig', keyHash: teamKey });
  deployment.referenceCustody = { address: t.validatorToAddress('Preprod', custody), script: custody };
  return { deployment, identity, registryIdentity, scripts: derived };
}

export function referenceOutput(lucid, deployment, reference) {
  const output = { address: deployment.referenceCustody.address, txHash: '00'.repeat(32), outputIndex: 0,
    datum: t.Data.to(0n), assets: { lovelace: 2_000_000n }, scriptRef: reference };
  const coins = lucid.config().protocolParameters?.coinsPerUtxoByte;
  if (!coins) throw new Error('Protocol parameters unavailable.');
  // Include a small buffer for differences in integer serialization size.
  output.assets.lovelace = t.calculateMinLovelaceFromUTxO(BigInt(coins), output) + 100_000n;
  return output;
}

export function bootstrapBuilder(lucid, deployment, identity, seed, registryIdentity) {
  let builder = lucid.newTx().collectFrom([seed])
    .mintAssets({ [deployment.pool.token]: 1n }, t.Data.to(new t.Constr(0, [])))
    .addSignerKey(deployment.team)
    .attach.MintingPolicy(identity)
    .pay.ToContract(deployment.pool.address, { kind: 'inline', value: initialPoolDatum(deployment) },
      { lovelace: BigInt(deployment.pool.minCashReserve), [deployment.pool.token]: 1n });
  if (registryIdentity) builder = builder.mintAssets({ [deployment.registry.token]: 1n }, t.Data.to(new t.Constr(0, [])))
    .attach.MintingPolicy(registryIdentity)
    .pay.ToContract(deployment.registry.address, { kind: 'inline', value: deployment.registry.initialDatum }, { lovelace: 5_000_000n, [deployment.registry.token]: 1n });
  return builder;
}

export function assertDeployment(code, deployment, poolUtxo, references, expectedNetwork = deployment.network) {
  assertRoles(deployment);
  if (expectedNetwork !== 'preprod' && expectedNetwork !== 'mainnet') throw new Error('Unsupported Cardano deployment network.');
  if (deployment.network !== expectedNetwork) throw new Error(`Expected ${expectedNetwork} deployment manifest, found ${deployment.network}.`);
  const derived = deploymentScripts(code, deployment);
  if (derived.orderbookAddress !== deployment.orderbookAddress || derived.poolAddress !== deployment.pool.address || derived.registryAddress !== deployment.registry.address) throw new Error('Deployment addresses do not match the blueprint.');
  if (t.mintingPolicyToId(derived.lp) !== deployment.pool.lpToken.slice(0, 56) || t.mintingPolicyToId(derived.inventory) !== deployment.pool.inventoryToken.slice(0, 56)) throw new Error('Deployment policies do not match the blueprint.');
  if (poolUtxo.address !== deployment.pool.address) throw new Error('Pool identity is not at its configured address.');
  const pool = decodeSharedPool(t, poolUtxo);
  if (marketUnit(pool.poolToken) !== deployment.pool.token || pool.lpUnit !== deployment.pool.lpToken || marketUnit(pool.inventoryToken) !== deployment.pool.inventoryToken || marketUnit(pool.quote) !== deployment.pool.quoteUnit || pool.admin !== deployment.team || pool.batcher !== deployment.batcher) throw new Error('Pool datum does not match deployment identities/roles.');
  const hashes = references.map(ref => ref.scriptRef && t.validatorToScriptHash(ref.scriptRef));
  if (references.length !== 4 || referenceNames.some(name => !hashes.includes(t.validatorToScriptHash(derived[name])))) throw new Error('All four distinct marketplace reference scripts must be present.');
  return { pool, scripts: { ...derived, references, identity: poolIdentity(code, deployment) } };
}

// Persist signed transactions before submission. Resuming rebroadcasts the same
// bytes/hash, never creates a second identity when confirmation is ambiguous.
function inputRefs(transaction) {
  const inputs = transaction.body().inputs();
  return Array.from({ length: inputs.len() }, (_, index) => {
    const input = inputs.get(index);
    return `${input.transaction_id().to_hex()}#${input.index()}`;
  });
}
const recordedInputs = entry => entry.inputs || inputRefs(t.CML.Transaction.from_cbor_hex(entry.cbor));
export async function journaledSubmit(ctx, journal, label, builder, persist) {
  let entry = journal.transactions[label];
  if (entry && label.startsWith('reference-') && (await ctx.lucid.transactionStatus(entry.hash)).status === 'not_found') {
    // Blockfrost can report confirmation before its address UTxO index catches up.
    // Rebuild ONLY when a different, confirmed journal transaction demonstrably
    // consumed an input. A timeout/not-found response alone is never sufficient.
    for (const [otherLabel, other] of Object.entries(journal.transactions)) {
      if (otherLabel === label || !recordedInputs(other).some(input => recordedInputs(entry).includes(input))) continue;
      if ((await ctx.lucid.transactionStatus(other.hash)).status !== 'confirmed') continue;
      (journal.rejectedTransactions ||= []).push({ label, ...entry, conflictsWith: other.hash });
      delete journal.transactions[label]; await persist(); entry = undefined;
      console.log(`Rebuilding ${label}: its input was consumed by confirmed ${other.hash}.`);
      break;
    }
  }
  if (!entry) {
    const utxos = await ctx.lucid.wallet().getUtxos();
    const spent = new Set(Object.values(journal.transactions).flatMap(recordedInputs));
    ctx.lucid.overrideUTxOs(utxos.filter(u => !u.scriptRef && !spent.has(`${u.txHash}#${u.outputIndex}`)));
    let signed;
    try { signed = await (await builder().complete()).sign.withWallet().complete(); }
    finally { ctx.lucid.clearUTxOOverride(); }
    entry = journal.transactions[label] = { hash: signed.toHash(), cbor: signed.toCBOR(), inputs: inputRefs(signed.toTransaction()) };
    await persist();
  }
  if (ctx.lucid.fromTx(entry.cbor).toHash() !== entry.hash) throw new Error('Pending transaction bytes/hash mismatch.');
  const status = await ctx.lucid.transactionStatus(entry.hash);
  if (status.status === 'failed') throw new Error(`Pending ${label} failed; inspect ${entry.hash} before any retry.`);
  if (status.status === 'not_found') {
    const submitted = await ctx.lucid.config().provider.submitTx(entry.cbor);
    if (submitted !== entry.hash) throw new Error('Submitted transaction hash mismatch.');
  }
  console.log(`${label}: ${entry.hash}`);
  await ctx.lucid.awaitTxConfirmation(entry.hash, { timeout: 120_000, checkInterval: 3_000 });
  return entry.hash;
}
