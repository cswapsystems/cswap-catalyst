import type { WalletApi } from "@lucid-evolution/lucid";

export type CardanoWalletExtension = {
  name?: string;
  icon?: string;
  apiVersion?: string;
  isEnabled: () => Promise<boolean>;
  enable: () => Promise<WalletApi>;
};

export type AvailableWallet = { key: string; name: string; icon?: string };

const SAFE_DATA_IMAGE_ICON = /^data:image\/(?:svg\+xml|png|webp|jpeg|gif|x-icon|vnd\.microsoft\.icon)(?:;[a-z0-9.+-]+(?:=[a-z0-9.+-]+)?)*,/i;

export function safeWalletIcon(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 250_000) return undefined;
  if (SAFE_DATA_IMAGE_ICON.test(trimmed)) return trimmed;
  if (/^https:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:") return parsed.toString();
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function extensions(): Record<string, unknown> {
  if (typeof window === "undefined") return {};
  const cardano = (window as Window & { cardano?: unknown }).cardano;
  return cardano && typeof cardano === "object" ? cardano as Record<string, unknown> : {};
}

export function getCardanoWallet(key: string): CardanoWalletExtension | undefined {
  const candidate = Object.hasOwn(extensions(), key) ? extensions()[key] : undefined;
  if (!candidate || typeof candidate !== "object") return undefined;
  const wallet = candidate as Partial<CardanoWalletExtension>;
  return typeof wallet.enable === "function" && typeof wallet.isEnabled === "function" ? wallet as CardanoWalletExtension : undefined;
}

export function availableCardanoWallets(): AvailableWallet[] {
  return Object.keys(extensions()).filter((key) => Boolean(getCardanoWallet(key))).map((key) => {
    const extension = getCardanoWallet(key);
    const name = extension?.name;
    const icon = safeWalletIcon(extension?.icon);
    const entry: AvailableWallet = { key, name: typeof name === "string" && name.trim() ? name.trim().slice(0, 60) : key };
    if (icon) entry.icon = icon;
    return entry;
  }).sort((a, b) => a.name.localeCompare(b.name));
}

export function preferredCardanoWallet(): string | undefined {
  const wallets = availableCardanoWallets();
  return wallets.find((wallet) => wallet.key === "eternl")?.key ?? wallets[0]?.key;
}
