export type UploadKind = "image" | "proof" | "metadata";
export type MediaType = "image/png" | "image/jpeg" | "image/webp" | "application/pdf" | "application/json";

// Only the hosted Preprod branch has provisioned defaults.
export function uploadDefaults(network: "preprod" | "mainnet", branch?: string) {
  if (network !== "preprod" || branch !== "preprod") return undefined;
  return {
    bucket: "cswap-rwa-assets-preprod-515048575435",
    region: "us-west-1",
    publicBase: "https://d28l3jttcey18e.cloudfront.net",
    origin: "https://preprod.d1g3uigoyq3hsb.amplifyapp.com",
  };
}

export function storageBaseUrl(value: string | undefined): string {
  if (!value) throw new Error("ASSET_FILES_PUBLIC_BASE_URL is required.");
  const url = new URL(value);
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password || url.search || url.hash) {
    throw new Error("ASSET_FILES_PUBLIC_BASE_URL must be a credential-free HTTPS URL.");
  }
  return url.href.replace(/\/+$/, "");
}

export function storageObjectKey(kind: UploadKind, sha256: string, mediaType: MediaType): string {
  if (!isUploadKind(kind) || !/^[0-9a-f]{64}$/.test(sha256)) throw new Error("Invalid asset file identity.");
  const extension = mediaType === "image/png" ? "png" : mediaType === "image/jpeg" ? "jpg" : mediaType === "image/webp" ? "webp" : mediaType === "application/pdf" ? "pdf" : "json";
  return `assets/${kind}/${sha256}.${extension}`;
}

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
// One file plus the "kind" field; the overhead covers multipart boundaries, headers and the filename.
export const MAX_UPLOAD_FIELDS = 6;
export const MAX_UPLOAD_BYTES = MAX_FILE_BYTES + 16 * 1024;

export function uploadOriginIsAllowed(origin: string | null, requestUrl: string, production: boolean, hostedOrigin: string | undefined): boolean {
  return Boolean(origin && origin === (production ? hostedOrigin : new URL(requestUrl).origin));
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
