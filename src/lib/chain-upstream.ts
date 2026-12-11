// Mini Blockfrost does not implement transaction evaluation. Keep the existing
// provider for it until a Dolos evaluation adapter is available.
export function requiresBlockfrost(path: readonly string[], method: string): boolean {
  return method === "POST" && path[0] === "utils" && path[1] === "txs" && path[2] === "evaluate";
}

export function isTransactionMintsRequest(path: readonly string[], method: string): boolean {
  return method === "GET" && path.length === 3 && path[0] === "txs" && path[2] === "mints";
}

export const DEFAULT_DOLOS_MINIBF_URL = "https://preprod.cardano.cswap.fi";
