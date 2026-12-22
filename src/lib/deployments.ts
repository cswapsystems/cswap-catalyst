import preprodMarket from "../../marketplace-deployment.preprod.json" with { type: "json" };
import preprodDex from "../../dex-deployment.preprod.json" with { type: "json" };
import mainnetMarket from "../../marketplace-deployment.mainnet.json" with { type: "json" };
import mainnetDex from "../../dex-deployment.mainnet.json" with { type: "json" };
import { chain, paymentPrefix } from "./cardano-network.ts";

type OutRef = { txHash: string; outputIndex: number };
type MarketManifest = {
  schemaVersion: number;
  network: string;
  team: string;
  batcher: string;
  blueprintDigest: string;
  registry: {
    token: string;
    issuer: string;
    initialDatum: string;
    copiedFrom?: OutRef;
    address: string;
    transaction: string;
  };
  pool: {
    token: string;
    identitySeed: OutRef;
    lpToken: string;
    inventoryToken: string;
    quoteUnit: string;
    minCashReserve: string;
    address: string;
    transaction: string;
  };
  referenceScripts: OutRef[];
  orderbookAddress: string;
  referenceCustody: {
    address: string;
    script: { type: string; script: string };
  };
  supersedes?: unknown;
};
type DexManifest = {
  network: string;
  admin: string;
  blueprintDigest?: string;
  factoryToken: string;
  factoryAddress: string;
  ammAddress: string;
  lpPolicyId: string;
  poolPolicyId: string;
  bootstrapOfferAddress: string;
  transaction: string;
  supersedes?: unknown;
};
type DeploymentSet = { market: MarketManifest; dex: DexManifest };

const deployments: Record<"mainnet" | "preprod", DeploymentSet> = {
  preprod: { market: preprodMarket, dex: preprodDex },
  mainnet: { market: mainnetMarket, dex: mainnetDex },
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
    market.team === market.batcher ||
    addresses.some(address => !address?.startsWith(paymentPrefix))) {
  throw new Error("Deployment manifests do not match the selected Cardano network or schema.");
}
export { market as marketDeployment, dex as dexDeployment };
