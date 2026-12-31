import { chain, lucidNetwork, networkId } from "./cardano-network.ts";
import type { LucidEvolution, WalletApi } from "@lucid-evolution/lucid";

export const WALLET_STORAGE_KEY = "cswap.wallet." + chain;
const CSWAP_TRADE_PERSIST_KEY = "persist:root";
const KNOWN_TRADE_WALLET_KEYS = new Set(["lace", "eternl", "flint", "yoroi", "gerowallet", "vespr", "tokeo", "nami"]);

export function readCswapTradeWalletHint(storage: Pick<Storage, "getItem">): string | null {
  try {
    const rawRoot = storage.getItem(CSWAP_TRADE_PERSIST_KEY);
    if (!rawRoot) return null;
    const root = JSON.parse(rawRoot) as { wallet?: unknown };
    const walletNode = typeof root.wallet === "string" ? (JSON.parse(root.wallet) as { walletName?: unknown }) : (root.wallet as { walletName?: unknown } | undefined);
    const walletName = typeof walletNode?.walletName === "string" ? walletNode.walletName.trim().toLowerCase() : "";
    return KNOWN_TRADE_WALLET_KEYS.has(walletName) ? walletName : null;
  } catch {
    return null;
  }
}
export type WalletSnapshot = {
  address: string;
  lucid: LucidEvolution | null;
  walletKey: string;
  walletName: string;
  status: "idle" | "connecting" | "connected" | "error";
  error: string;
};
const initialSnapshot: WalletSnapshot = { address: "", lucid: null, walletKey: "", walletName: "", status: "idle", error: "" };

type Dependencies = {
  storage: () => Pick<Storage, "getItem" | "setItem" | "removeItem">;
  extension: (key: string) => { name?: string; isEnabled: () => Promise<boolean>; enable: () => Promise<WalletApi> } | undefined;
  defaultWallet: () => string | undefined;
  initialize: (api: WalletApi) => Promise<{ address: string; lucid: LucidEvolution }>;
};

// Storage remembers a preference, never a wallet API or an authenticated address.
export function createWalletSession(dependencies: Dependencies) {
  let snapshot = initialSnapshot;
  let generation = 0;
  let pending: Promise<LucidEvolution | null> | null = null;
  const listeners = new Set<() => void>();
  function publish(next: WalletSnapshot) {
    snapshot = next;
    listeners.forEach((listener) => listener());
  }
  function remember(key: string | null) {
    try {
      const storage = dependencies.storage();
      if (key) storage.setItem(WALLET_STORAGE_KEY, key);
      else storage.removeItem(WALLET_STORAGE_KEY);
    } catch { /* Storage restrictions must not prevent a wallet connection. */ }
  }
  function remembered() {
    try { return dependencies.storage().getItem(WALLET_STORAGE_KEY) || null; }
    catch { return null; }
  }
  function connect(key?: string, automatic = false): Promise<LucidEvolution | null> {
    if (pending) return pending;
    const selectedKey = key ?? remembered() ?? dependencies.defaultWallet();
    const attempt = ++generation;
    publish({ ...initialSnapshot, walletKey: selectedKey ?? "", status: "connecting" });
    pending = Promise.resolve().then(async () => {
      try {
        if (attempt !== generation) return null;
        const extension = selectedKey ? dependencies.extension(selectedKey) : undefined;
        if (!extension) {
          if (automatic) { publish(initialSnapshot); return null; }
          throw new Error(selectedKey ? `${selectedKey} is not available. Choose an installed Cardano wallet.` : `Install a CIP-30 Cardano wallet and switch it to ${lucidNetwork}.`);
        }
        if (automatic && !await extension.isEnabled()) {
          if (attempt !== generation) return null;
          remember(null);
          publish(initialSnapshot);
          return null;
        }
        if (attempt !== generation) return null;
        const api = await extension.enable();
        if (attempt !== generation) return null;
        if (await api.getNetworkId() !== networkId) throw new Error(`${extension.name || selectedKey} must be set to Cardano ${lucidNetwork}.`);
        if (attempt !== generation) return null;
        const connection = await dependencies.initialize(api);
        if (attempt !== generation) return null;
        remember(selectedKey!);
        publish({ ...connection, walletKey: selectedKey!, walletName: extension.name || selectedKey!, status: "connected", error: "" });
        return connection.lucid;
      } catch (cause) {
        if (attempt !== generation) return null;
        remember(null);
        publish({ ...initialSnapshot, status: "error", error: cause instanceof Error ? cause.message : "Wallet connection was declined." });
        return null;
      } finally {
        if (attempt === generation) pending = null;
      }
    });
    return pending;
  }
  function reset() {
    generation++;
    pending = null;
    publish(initialSnapshot);
  }
  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => initialSnapshot,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    connect: (key?: string) => connect(key),
    restore: () => {
      const key = remembered();
      if (key) return connect(key, true);
      try {
        const hint = readCswapTradeWalletHint(dependencies.storage());
        return hint ? connect(hint, true) : Promise.resolve(null);
      } catch {
        return Promise.resolve(null);
      }
    },
    disconnect() { reset(); remember(null); },
    cancel: reset,
  };
}
