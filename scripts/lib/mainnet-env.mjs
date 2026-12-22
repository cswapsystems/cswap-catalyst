import { readFile } from 'node:fs/promises';
import { Blockfrost, Lucid, getAddressDetails } from '@lucid-evolution/lucid';
import { networkProviderUrl } from '../../src/lib/blockfrost-endpoint.mjs';

export const MAINNET_NETWORK_MAGIC = 764824073;

export function parseOutputRef(input, usage) {
  const match = /^([0-9a-f]{64})#(0|[1-9][0-9]*)$/.exec(input ?? '');
  if (!match || !Number.isSafeInteger(Number(match[2]))) {
    throw new Error(usage || 'Expected an output reference formatted as <64-hex-tx-hash>#<output-index>.');
  }
  return { txHash: match[1], outputIndex: Number(match[2]) };
}

export function validateMainnetWallets(wallets) {
  if (!wallets || wallets.network !== 'mainnet') {
    throw new Error('Expected Mainnet public wallet configuration (network: "mainnet").');
  }
  const roles = {};
  for (const role of ['admin', 'batcher', 'treasury']) {
    const address = wallets[role];
    if (typeof address !== 'string' || !address) {
      throw new Error(`Missing Mainnet public address for ${role}.`);
    }
    const details = getAddressDetails(address);
    if (details.networkId !== 1 || details.address.bech32 !== address ||
        details.type !== 'Base' || details.paymentCredential?.type !== 'Key') {
      throw new Error(`Expected a Mainnet base payment-key address for ${role}.`);
    }
    roles[role] = details.paymentCredential.hash;
  }
  if (new Set(Object.values(roles)).size !== 3) {
    throw new Error('Admin, Batcher and Treasury must use distinct payment keys.');
  }
  return { wallets, roles };
}

export async function loadMainnetWallets(fileUrl = new URL('../../.data/mainnet-wallets.json', import.meta.url)) {
  let raw;
  try {
    raw = JSON.parse(await readFile(fileUrl, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error('Create ignored .data/mainnet-wallets.json with public admin, batcher and treasury Mainnet addresses.');
    }
    throw error;
  }
  return validateMainnetWallets(raw);
}

export async function loadMainnetProvider(envUrl = new URL('../../.env.mainnet.local', import.meta.url)) {
  try {
    process.loadEnvFile(envUrl);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (process.env.NEXT_PUBLIC_CARDANO_NETWORK && process.env.NEXT_PUBLIC_CARDANO_NETWORK !== 'mainnet') {
    throw new Error('Expected NEXT_PUBLIC_CARDANO_NETWORK=mainnet (or unset) for Mainnet scripts.');
  }
  const url = networkProviderUrl(process.env.BLOCKFROST_API_URL, 'mainnet');
  const key = process.env.BLOCKFROST_PROJECT_ID;
  if (!key) throw new Error('BLOCKFROST_PROJECT_ID is required in .env.mainnet.local for Mainnet operations.');
  const genesis = await fetch(url + '/genesis', {
    headers: { project_id: key },
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  });
  if (!genesis.ok || (await genesis.json()).network_magic !== MAINNET_NETWORK_MAGIC) {
    throw new Error('Mainnet genesis verification failed.');
  }
  const lucid = await Lucid(new Blockfrost(url, key), 'Mainnet');
  return { url, key, lucid };
}

export async function attachMainnetAdminSigner(lucid, wallets, roles) {
  const seed = process.env.CARDANO_WALLET_SEED;
  if (!seed) throw new Error('CARDANO_WALLET_SEED for the Mainnet Admin wallet is required for signing.');
  lucid.selectWallet.fromSeed(seed);
  const address = await lucid.wallet().address();
  const details = getAddressDetails(address);
  if (details.networkId !== 1 || details.paymentCredential?.type !== 'Key') {
    throw new Error('Configured signer is not a Mainnet payment-key wallet.');
  }
  if (address !== wallets.admin || details.paymentCredential.hash !== roles.admin) {
    throw new Error('CARDANO_WALLET_SEED does not match the reviewed admin address in .data/mainnet-wallets.json.');
  }
  return { address, adminKey: details.paymentCredential.hash };
}
