// This URL stays server-side. Never put an API key in the URL or a NEXT_PUBLIC_ variable.
export const DEFAULT_PREPROD_BLOCKFROST_URL = "https://cardano-preprod.blockfrost.io/api/v0";

export function blockfrostBaseUrl(configured, fallback = DEFAULT_PREPROD_BLOCKFROST_URL) {
  const raw = (configured || fallback).trim();
  let url;
  try { url = new URL(raw); }
  catch { throw new Error("BLOCKFROST_API_URL must be an absolute HTTPS URL."); }
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password || url.search || url.hash) {
    throw new Error("BLOCKFROST_API_URL must be an HTTPS base URL without credentials, query, or fragment.");
  }
  return url.href.replace(/\/+$/, "");
}


export function networkProviderUrl(configured, network) {
  if (network !== "preprod" && network !== "mainnet") throw new Error("Unsupported provider network.");
  if (network === "mainnet" && !configured) throw new Error("Mainnet requires BLOCKFROST_API_URL.");
  const base = blockfrostBaseUrl(configured);
  const host = "https://cardano-" + network;
  if (![host + ".blockfrost.io/api/v0", host + ".blockfrost-m1.dmtr.host/api/v0"].includes(base)) {
    throw new Error("Unrecognized provider for the selected Cardano network.");
  }
  return base;
}
