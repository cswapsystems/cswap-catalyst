import { createBrowserChainProvider } from "../browser-chain-provider";
import { lucidNetwork } from "../cardano-network";
import { decodePool, isAuthenticatedPool, loadDex, type Pool } from "./dex-client";

// Keep public reads separate from the wallet session used for submission.
export async function readPublicDex() {
  const tools = await import("@lucid-evolution/lucid");
  const [loaded, reader] = await Promise.all([
    loadDex(tools),
    tools.Lucid(createBrowserChainProvider(tools), lucidNetwork, {
      presetProtocolParameters: tools.PROTOCOL_PARAMETERS_DEFAULT,
    }),
  ]);
  const pools: Pool[] = [];
  for (const utxo of await reader.utxosAt(loaded.deployment.ammAddress)) {
    try {
      const pool = decodePool(tools, utxo);
      if (isAuthenticatedPool(pool, loaded.deployment)) pools.push(pool);
    } catch { /* Ignore unrelated or malformed outputs at the DEX address. */ }
  }
  pools.sort((left, right) => left.id.localeCompare(right.id));
  return { ...loaded, pools, reader };
}
