import { chain } from "./cardano-network.ts";
import { createHmac, randomBytes, createHash, timingSafeEqual } from "node:crypto";

export const WALLET_MEMORY_COOKIE = "cswap_wallet_memory";
export const WALLET_MEMORY_TTL_SECONDS = 90 * 24 * 60 * 60;
export const WALLET_MEMORY_LIMIT = 8;

export type RememberedWallet = { key: string; name: string; address: string; lastSeenAt: string };

export function walletMemoryNetwork(): "preprod" | "mainnet" {
  return chain;
}

export function walletMemoryInput(value: unknown, network: "preprod" | "mainnet") {
  if (!value || typeof value !== "object") return null;
  const { key, name, address } = value as Record<string, unknown>;
  if (typeof key !== "string" || !/^[a-zA-Z0-9_-]{1,40}$/.test(key)) return null;
  if (typeof name !== "string" || !name.trim() || name.length > 60 || /[\u0000-\u001f\u007f]/.test(name)) return null;
  const prefix = network === "preprod" ? "addr_test1" : "addr1";
  if (typeof address !== "string" || !address.startsWith(prefix) || !/^addr(?:_test)?1[023456789acdefghjklmnpqrstuvwxyz]{50,110}$/.test(address)) return null;
  return { key, name: name.trim(), address };
}

export function newWalletMemoryCookie(secret: string) {
  const id = randomBytes(24).toString("base64url");
  return `${id}.${sign(id, secret)}`;
}

function sign(id: string, secret: string) {
  return createHmac("sha256", secret).update(id).digest("base64url");
}

export function verifyWalletMemoryCookie(value: string | null, secret: string): string | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 2 || !/^[A-Za-z0-9_-]{32}$/.test(parts[0]) || !/^[A-Za-z0-9_-]{43}$/.test(parts[1])) return null;
  const expected = Buffer.from(sign(parts[0], secret));
  const supplied = Buffer.from(parts[1]);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied) ? parts[0] : null;
}

export function walletMemoryPartition(id: string, network: "preprod" | "mainnet") {
  return `WALLET#${network}#${createHash("sha256").update(id).digest("hex")}`;
}

export function walletMemorySortKey(key: string, address: string) {
  return `WALLET#${key}#${address}`;
}

export function isAllowedWalletMemoryOrigin(origin: string | null, requestUrl: string, configuredOrigins?: string): boolean {
  if (!origin) return false;
  try {
    if (origin === new URL(requestUrl).origin) return true;
  } catch {
    return false;
  }
  if (!configuredOrigins) return false;
  return configuredOrigins
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .includes(origin);
}
