// Mini Blockfrost does not implement these three Blockfrost routes yet.
// Keep the existing provider for them until a Dolos evaluation adapter and
// equivalent metadata/history sources are available.
export function requiresBlockfrost(path: readonly string[], method: string): boolean {
  if (method === "POST") return path[0] === "utils" && path[1] === "txs" && path[2] === "evaluate";
  return method === "GET" && (
    (path.length === 3 && path[0] === "assets" && path[2] === "metadata") ||
    (path.length === 3 && path[0] === "txs" && path[2] === "mints")
  );
}

export const DEFAULT_DOLOS_MINIBF_URL = "https://preprod.cardano.cswap.fi";
