import preprodMarket from "../../marketplace-deployment.preprod.json" with { type: "json" };
import preprodDex from "../../dex-deployment.preprod.json" with { type: "json" };
import { chain, paymentPrefix } from "./cardano-network.ts";

// Add a Mainnet entry only after reviewing both sets of on-chain identities.
type DeploymentSet = { market: typeof preprodMarket; dex: typeof preprodDex };
const deployments: Partial<Record<"mainnet" | "preprod", DeploymentSet>> = {
  preprod: { market: preprodMarket, dex: preprodDex },
};
const active = deployments[chain];
if (!active) throw new Error("No reviewed deployment manifests for " + chain);
const { market, dex } = active;
const addresses = [
  market.orderbookAddress, market.registry.address, market.pool.address,
  market.referenceCustody.address, dex.ammAddress, dex.factoryAddress, dex.bootstrapOfferAddress,
];
if (market.network !== chain || dex.network !== chain ||
    market.schemaVersion !== 14 || market.referenceScripts.length !== 4 ||
    addresses.some(address => !address?.startsWith(paymentPrefix))) {
  throw new Error("Deployment manifests do not match the selected Cardano network or schema.");
}
export { market as marketDeployment, dex as dexDeployment };
