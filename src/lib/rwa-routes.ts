import { chain } from "./cardano-network.ts";

export type MarketRouteMap = {
  embedded: boolean;
  marketplace: string;
  sell: string;
  orders: string;
  assetBase: string;
  assetRequests: string;
  assetRegistry: string;
  dexPools: string;
  catalystHome: string;
};

export function catalystOrigin(network: "mainnet" | "preprod" = chain): string {
  return network === "mainnet" ? "https://catalyst.cswap.fi" : "https://preprod.catalyst.cswap.fi";
}

export function cswapTradeBaseUrl(network: "mainnet" | "preprod" = chain): string {
  // Mainnet /rwa runs behind cswap.market's same-origin Amplify 200 proxy (relative links keep cswap.market / www.cswap.market).
  // Preprod /rwa is linked directly on preprod.catalyst.cswap.fi, so section links return explicitly to preprod.cswap.market.
  return network === "preprod" ? "https://preprod.cswap.market" : "";
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

export function marketplaceSearchHref(routes: MarketRouteMap, query: string): string {
  return `${routes.marketplace}?q=${encodeURIComponent(query)}`;
}

export function assetDetailHref(routes: MarketRouteMap, unit: string): string {
  return `${routes.assetBase}?asset=${encodeURIComponent(unit)}`;
}

export const defaultCatalystRoutes: MarketRouteMap = {
  embedded: false,
  marketplace: "/marketplace",
  sell: "/my-assets",
  orders: "/portfolio/orders",
  assetBase: "/assets",
  assetRequests: "/portfolio/asset-requests",
  assetRegistry: "/asset-registry",
  dexPools: "/dex/pools",
  catalystHome: "/",
};

export function createEmbeddedRwaRoutes(network: "mainnet" | "preprod" = chain): MarketRouteMap {
  const origin = catalystOrigin(network);
  return {
    embedded: true,
    marketplace: "/rwa",
    sell: "/rwa/sell",
    orders: "/rwa/orders",
    assetBase: "/rwa/assets",
    assetRequests: `${origin}/portfolio/asset-requests`,
    assetRegistry: `${origin}/asset-registry`,
    dexPools: `${origin}/dex/pools`,
    catalystHome: origin,
  };
}

export const embeddedRwaRoutes: MarketRouteMap = createEmbeddedRwaRoutes(chain);
