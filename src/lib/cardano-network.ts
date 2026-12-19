export function cardanoNetwork(value: string | undefined) {
  // Local tools and emulator tests default to Preprod. Reject unknown networks.
  if (value === undefined || value === "preprod") return "preprod";
  if (value === "mainnet") return "mainnet";
  throw new Error("Unsupported NEXT_PUBLIC_CARDANO_NETWORK.");
}

export const chain = cardanoNetwork(process.env.NEXT_PUBLIC_CARDANO_NETWORK);
export const mainnet = chain === "mainnet";
export const lucidNetwork = mainnet ? "Mainnet" : "Preprod";
export const networkId = mainnet ? 1 : 0;
export const paymentPrefix = mainnet ? "addr1" : "addr_test1";
export const adaUnit = mainnet ? "ADA" : "tADA";
export const cexplorer = mainnet ? "https://cexplorer.io" : "https://preprod.cexplorer.io";
export const cardanoscan = mainnet ? "https://cardanoscan.io" : "https://preprod.cardanoscan.io";
export const networkNotice = mainnet ? "Mainnet · Real assets" : "Preprod testnet · Test assets only";
