export function assetUriText(value: unknown): string {
  return Array.isArray(value) ? value.filter((part): part is string => typeof part === "string").join("") : typeof value === "string" ? value : "";
}

export function assetMediaUrl(value: unknown): string | null {
  const uri = assetUriText(value);
  if (uri.startsWith("ipfs://")) {
    const cid = uri.slice(7).replace(/^ipfs\//, "").split("/")[0];
    return /^(?:Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{20,120})$/.test(cid) ? "/api/ipfs/gateway/" + cid : null;
  }
  try {
    const url = new URL(uri);
    return url.protocol === "https:" && !url.username && !url.password ? uri : null;
  } catch { return null; }
}
