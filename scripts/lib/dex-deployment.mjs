import { createHash } from 'node:crypto';
import {
  AddressSchema,
  Constr,
  Data,
  applyParamsToScript,
  fromText,
  getAddressDetails,
  mintingPolicyToId,
  validatorToAddress,
} from '@lucid-evolution/lucid';

function lucidNetwork(network) {
  if (network === 'preprod') return 'Preprod';
  if (network === 'mainnet') return 'Mainnet';
  throw new Error('Unsupported Cardano deployment network.');
}

function asset(policyId, assetName = '') {
  return { policyId, assetName };
}

function assetFromUnit(value) {
  if (typeof value === 'object' && value !== null) return value;
  return asset(value.slice(0, 56), value.slice(56));
}

function assetData(value) {
  return new Constr(0, [value.policyId, value.assetName]);
}

function unit(value) {
  return value.policyId ? value.policyId + value.assetName : 'lovelace';
}

function addressData(address, expectedNetworkId) {
  const details = getAddressDetails(address);
  if (!details.paymentCredential || details.networkId !== expectedNetworkId) {
    throw new Error(`Expected a ${expectedNetworkId === 1 ? 'Mainnet' : 'Preprod'} payment address.`);
  }
  const credential = item => (item.type === 'Key' ? { PubKeyCredential: [item.hash] } : { ScriptCredential: [item.hash] });
  return Data.from(
    Data.to(
      {
        addressCredential: credential(details.paymentCredential),
        addressStakingCredential: details.stakeCredential ? { StakingHash: [credential(details.stakeCredential)] } : null,
      },
      AddressSchema,
    ),
  );
}

function compiledValidator(code, title, params = []) {
  if (!code[title]) throw new Error(`Missing DEX blueprint validator: ${title}`);
  return {
    type: 'PlutusV3',
    script: params.length ? applyParamsToScript(code[title], params) : code[title],
  };
}

export function dexBlueprintDigest(code) {
  return createHash('sha256')
    .update(JSON.stringify(Object.entries(code).sort(([a], [b]) => a.localeCompare(b))))
    .digest('hex');
}

export function dexScripts(code, admin, factoryToken, deploymentNetwork = 'preprod') {
  if (!/^[0-9a-f]{56}$/.test(admin ?? '')) {
    throw new Error('A valid 56-character hex DEX administrator payment key hash is required.');
  }
  const network = lucidNetwork(deploymentNetwork);
  const expectedNetworkId = deploymentNetwork === 'mainnet' ? 1 : 0;
  const bootstrapOffer = compiledValidator(code, 'bootstrap_offer.bootstrap_offer.spend');
  const bootstrapOfferAddress = validatorToAddress(network, bootstrapOffer);
  const factoryState = compiledValidator(code, 'factory_state.factory_state.spend', [
    admin,
    addressData(bootstrapOfferAddress, expectedNetworkId),
  ]);
  const factoryAddress = validatorToAddress(network, factoryState);
  if (!factoryToken) {
    return { factoryState, factoryAddress, bootstrapOffer, bootstrapOfferAddress };
  }
  const token = assetFromUnit(factoryToken);
  const amm = compiledValidator(code, 'amm_pool.amm_pool.spend', [assetData(token)]);
  const ammAddress = validatorToAddress(network, amm);
  const lp = compiledValidator(code, 'lp_policy.lp_policy.mint', [
    assetData(token),
    addressData(ammAddress, expectedNetworkId),
  ]);
  const lpPolicyId = mintingPolicyToId(lp);
  const poolFactory = compiledValidator(code, 'pool_factory.pool_factory.mint', [
    assetData(token),
    addressData(ammAddress, expectedNetworkId),
    lpPolicyId,
  ]);
  return {
    factoryState,
    factoryAddress,
    bootstrapOffer,
    bootstrapOfferAddress,
    amm,
    ammAddress,
    lp,
    lpPolicyId,
    poolFactory,
    poolPolicyId: mintingPolicyToId(poolFactory),
  };
}

// Construct the first Mainnet DEX factory identities from one reviewed, unspent Admin UTxO.
// Pure planning; signs nothing and submits nothing.
export function initialMainnetDexDeployment(code, seed, admin) {
  if (!/^[0-9a-f]{56}$/.test(admin ?? '')) {
    throw new Error('A valid Mainnet DEX administrator payment key hash is required.');
  }
  if (!/^[0-9a-f]{64}$/.test(seed?.txHash) || !Number.isSafeInteger(seed.outputIndex) || seed.outputIndex < 0) {
    throw new Error('A valid Mainnet DEX bootstrap output reference is required.');
  }
  const state = dexScripts(code, admin, undefined, 'mainnet');
  const tokenName = fromText('CSWAP_DEX_FACTORY');
  const bootstrap = compiledValidator(code, 'factory_bootstrap.factory_bootstrap.mint', [
    new Constr(0, [seed.txHash, BigInt(seed.outputIndex)]),
    addressData(state.factoryAddress, 1),
    tokenName,
  ]);
  const factoryToken = asset(mintingPolicyToId(bootstrap), tokenName);
  const derived = dexScripts(code, admin, factoryToken, 'mainnet');
  const datum = new Constr(0, [assetData(factoryToken), admin, derived.poolPolicyId, 0n, new Constr(0, [])]);
  const deployment = {
    network: 'mainnet',
    admin,
    blueprintDigest: dexBlueprintDigest(code),
    factoryToken: unit(factoryToken),
    factoryAddress: derived.factoryAddress,
    ammAddress: derived.ammAddress,
    lpPolicyId: derived.lpPolicyId,
    poolPolicyId: derived.poolPolicyId,
    bootstrapOfferAddress: derived.bootstrapOfferAddress,
    transaction: null,
  };
  return { deployment, bootstrap, factoryToken, datum, scripts: derived };
}

export function dexBootstrapBuilder(lucid, walletAddress, deployment, bootstrap, seed, datum) {
  return lucid
    .newTx()
    .collectFrom([seed])
    .mintAssets({ [deployment.factoryToken]: 1n }, Data.to(new Constr(0, [])))
    .attach.MintingPolicy(bootstrap)
    .pay.ToContract(
      deployment.factoryAddress,
      { kind: 'inline', value: Data.to(datum) },
      { lovelace: 5_000_000n, [deployment.factoryToken]: 1n },
    )
    .addSigner(walletAddress);
}

export function assertDexDeployment(code, deployment, factoryUtxo, expectedNetwork = deployment.network) {
  if (expectedNetwork !== 'preprod' && expectedNetwork !== 'mainnet') {
    throw new Error('Unsupported Cardano deployment network.');
  }
  if (deployment.network !== expectedNetwork) {
    throw new Error(`Expected ${expectedNetwork} DEX deployment manifest, found ${deployment.network}.`);
  }
  if (deployment.blueprintDigest && deployment.blueprintDigest !== dexBlueprintDigest(code)) {
    throw new Error('DEX deployment blueprint digest does not match contracts/dex/plutus.json.');
  }
  const derived = dexScripts(code, deployment.admin, deployment.factoryToken, deployment.network);
  if (
    deployment.bootstrapOfferAddress !== derived.bootstrapOfferAddress ||
    deployment.factoryAddress !== derived.factoryAddress ||
    deployment.ammAddress !== derived.ammAddress ||
    deployment.lpPolicyId !== derived.lpPolicyId ||
    deployment.poolPolicyId !== derived.poolPolicyId
  ) {
    throw new Error('DEX deployment manifest does not match the compiled validators and administrator key.');
  }
  if (
    !factoryUtxo ||
    factoryUtxo.address !== deployment.factoryAddress ||
    factoryUtxo.assets[deployment.factoryToken] !== 1n ||
    !factoryUtxo.datum
  ) {
    throw new Error('DEX factory NFT is missing or at the wrong address.');
  }
  const datum = Data.from(factoryUtxo.datum);
  if (
    !(datum instanceof Constr) ||
    datum.index !== 0 ||
    datum.fields.length !== 5 ||
    unit({ policyId: datum.fields[0].fields[0], assetName: datum.fields[0].fields[1] }) !== deployment.factoryToken ||
    datum.fields[1] !== deployment.admin ||
    datum.fields[2] !== deployment.poolPolicyId ||
    typeof datum.fields[3] !== 'bigint' ||
    datum.fields[3] < 0n ||
    !(datum.fields[4] instanceof Constr) ||
    datum.fields[4].index !== 0
  ) {
    throw new Error('DEX factory datum does not match the deployment manifest or is paused.');
  }
  return { derived, nextPoolId: datum.fields[3], paused: false };
}
