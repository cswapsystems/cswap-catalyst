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
