// Demeter's Blockfrost-compatible port does not serve /txs/{hash}/mints.
// The proxy derives that response from the same port's transaction CBOR.
export function isTransactionMintsRequest(path: readonly string[], method: string): boolean {
  return method === "GET" && path.length === 3 && path[0] === "txs" && path[2] === "mints";
}
