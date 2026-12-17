import { mainnet } from "../cardano-network.ts";
import { marketDeployment as deployment } from "../deployments.ts";

export const marketplaceDeployment = deployment;
export const marketplaceOrderbookAddress = (!mainnet && process.env.NEXT_PUBLIC_SIMPLE_ORDERBOOK_ADDRESS) || deployment.orderbookAddress;
export const marketplacePoolAddress = (!mainnet && process.env.NEXT_PUBLIC_QUOTE_POOL_ADDRESS) || deployment.pool.address;
export const marketplaceRegistryToken = (!mainnet && process.env.NEXT_PUBLIC_ASSET_REGISTRY_TOKEN) || deployment.registry.token;
export const marketplaceRegistryIssuer = (!mainnet && process.env.NEXT_PUBLIC_ASSET_REGISTRY_ISSUER) || deployment.registry.issuer;
export const marketplaceTeamKey = (!mainnet && process.env.NEXT_PUBLIC_TEAM_KEY_HASH) || deployment.team;
