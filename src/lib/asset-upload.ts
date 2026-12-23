export type UploadKind = "image" | "proof" | "metadata";
export type MediaType = "image/png" | "image/jpeg" | "image/webp" | "application/pdf" | "application/json";

const BASE32_ALPHABET = "abcdefghijklmnopqrstuvwxyz234567";
export const IPFS_CID_PATTERN = /^(?:Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{20,120})$/;

// Only the hosted Preprod branch has a provisioned public-origin default.
export function uploadDefaults(network: "preprod" | "mainnet", branch?: string) {
  if (network !== "preprod" || branch !== "preprod") return undefined;
  return {
    origin: "https://preprod.d1g3uigoyq3hsb.amplifyapp.com",
  };
}

export function isIpfsCid(value: string): boolean {
  return IPFS_CID_PATTERN.test(value);
}

export function isIpfsUri(value: string): boolean {
  return value.startsWith("ipfs://") && isIpfsCid(value.slice(7));
}

function encodeBase32Lower(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      output += BASE32_ALPHABET[(value >>> bits) & 31];
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

// Encodes a 32-byte SHA-256 hex digest as a standards-compliant CIDv1 (raw codec 0x55, sha2-256 0x12, base32lower).
export function sha256ToIpfsCid(sha256: string): string {
  if (!/^[0-9a-f]{64}$/.test(sha256)) throw new Error("Invalid SHA-256 digest.");
  const raw = new Uint8Array(36);
  raw[0] = 0x01; // CIDv1
  raw[1] = 0x55; // raw codec
  raw[2] = 0x12; // sha2-256 multihash code
  raw[3] = 0x20; // 32-byte digest length
  for (let index = 0; index < 32; index++) {
    raw[4 + index] = Number.parseInt(sha256.slice(index * 2, index * 2 + 2), 16);
  }
  return "b" + encodeBase32Lower(raw);
}

export function ipfsUriFromSha256(sha256: string): string {
  return `ipfs://${sha256ToIpfsCid(sha256)}`;
}

export function ipfsGatewayPath(cid: string): string {
  if (!isIpfsCid(cid)) throw new Error("Invalid IPFS content identifier.");
  return `/api/ipfs/gateway/${cid}`;
}

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
// One file plus the "kind" field; the overhead covers multipart boundaries, headers and the filename.
export const MAX_UPLOAD_FIELDS = 6;
export const MAX_UPLOAD_BYTES = MAX_FILE_BYTES + 16 * 1024;

export function uploadOriginIsAllowed(origin: string | null, requestUrl: string, production: boolean, hostedOrigin: string | undefined): boolean {
  if (!origin) return false;
  if (!production) return origin === new URL(requestUrl).origin;
  if (!hostedOrigin) return false;
  return hostedOrigin
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .includes(origin);
}

export function isUploadKind(value: unknown): value is UploadKind {
  return value === "image" || value === "proof" || value === "metadata";
}

// Checked before request.formData() so oversized or unsized bodies are never buffered.
export function uploadLengthError(contentLength: string | null): { error: string; status: number } | null {
  if (contentLength === null || !/^\d+$/.test(contentLength)) return { error: "Content-Length is required.", status: 411 };
  if (Number(contentLength) > MAX_UPLOAD_BYTES) return { error: "Each file must be between 1 byte and 5 MB.", status: 413 };
  return null;
}

export function hasAllowedUploadFields(form: FormData): boolean {
  const allowed = new Set(["file", "kind", "address", "expires", "signature", "key"]);
  const seen = new Set<string>();
  for (const [name] of form) {
    if (!allowed.has(name) || seen.has(name)) return false;
    seen.add(name);
  }
  return seen.size <= MAX_UPLOAD_FIELDS;
}

export function uploadAuthorizationPayload(network: "preprod" | "mainnet", origin: string, address: string, kind: UploadKind, sha256: string, expires: number): string {
  const message = ["cswap.asset-upload.v1", network, origin, address, kind, sha256, String(expires)].join("\n");
  return Array.from(new TextEncoder().encode(message), byte => byte.toString(16).padStart(2, "0")).join("");
}

function detectImageMediaType(bytes: Uint8Array): MediaType | null {
  const isPng = bytes.length >= 8 && bytes.slice(0, 8).every((byte, index) => byte === [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a][index]);
  if (isPng) return "image/png";

  const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (isJpeg) return "image/jpeg";

  const webpHeader = new TextDecoder().decode(bytes.slice(0, 12));
  if (webpHeader.startsWith("RIFF") && webpHeader.slice(8, 12) === "WEBP") return "image/webp";

  return null;
}

export function detectMediaType(kind: UploadKind, bytes: Uint8Array, isManifest: (value: unknown) => boolean): MediaType | null {
  if (kind === "image") return detectImageMediaType(bytes);
  if (kind === "proof") return bytes.length >= 5 && new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-" ? "application/pdf" : null;

  try {
    const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
    return isManifest(value) ? "application/json" : null;
  } catch {
    return null;
  }
}

export function safeFilename(name: string, mediaType: MediaType): string {
  const extension = mediaType === "image/png" ? "png" : mediaType === "image/jpeg" ? "jpg" : mediaType === "image/webp" ? "webp" : mediaType === "application/pdf" ? "pdf" : "json";
  const stem = name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "-").replace(/-+/g, "-").slice(0, 80) || "asset-file";
  return `${stem}.${extension}`;
}
