import type { WalletApi } from "@lucid-evolution/lucid";

export type CardanoWalletExtension = {
  name?: string;
  apiVersion?: string;
  isEnabled: () => Promise<boolean>;
  enable: () => Promise<WalletApi>;
};

export type AvailableWallet = { key: string; name: string };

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
    const name = getCardanoWallet(key)?.name;
    return { key, name: typeof name === "string" && name.trim() ? name.trim().slice(0, 60) : key };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

export function preferredCardanoWallet(): string | undefined {
  const wallets = availableCardanoWallets();
  return wallets.find((wallet) => wallet.key === "eternl")?.key ?? wallets[0]?.key;
}
