"use client";
import { lucidNetwork, networkId } from "@/lib/cardano-network";

import { createContext, ReactNode, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { LucidEvolution } from "@lucid-evolution/lucid";
import { createWalletSession, WALLET_STORAGE_KEY, type WalletSnapshot } from "@/lib/wallet-session";
import { createBrowserChainProvider } from "@/lib/browser-chain-provider";
import { isOperatorIdentity } from "@/lib/operator-access";
import { marketplaceDeployment, marketplaceTeamKey } from "@/lib/protocol/marketplace-deployment";
import { registryIssuer } from "@/lib/asset-registry";
import { dexDeployment } from "@/lib/deployments";
import { availableCardanoWallets, getCardanoWallet, preferredCardanoWallet, type AvailableWallet } from "@/lib/cardano-wallets";
import type { RememberedWallet } from "@/lib/wallet-memory";

type WalletContextValue = WalletSnapshot & {
  operatorAccess: "checking" | "allowed" | "denied";
  wallets: AvailableWallet[];
  rememberedWallets: RememberedWallet[];
  memoryStatus: "loading" | "ready" | "unconfigured" | "unavailable";
  refreshWallets: () => void;
  forgetWallet: (wallet: RememberedWallet) => Promise<void>;
  connect: (key?: string) => Promise<LucidEvolution | null>;
  disconnect: () => void;
};

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [session] = useState(() => createWalletSession({
    storage: () => window.localStorage,
    extension: getCardanoWallet,
    defaultWallet: preferredCardanoWallet,
    initialize: async (api) => {
      const tools = await import("@lucid-evolution/lucid");
      const lucid = await tools.Lucid(createBrowserChainProvider(tools), lucidNetwork);
      lucid.selectWallet.fromAPI(api);
      const address = await lucid.wallet().address();
      if (tools.getAddressDetails(address).networkId !== networkId) throw new Error("Wallet address network mismatch.");
      return { lucid, address };
    },
  }));
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getServerSnapshot);
  const [wallets, setWallets] = useState<AvailableWallet[]>([]);
  const [rememberedWallets, setRememberedWallets] = useState<RememberedWallet[]>([]);
  const [memoryStatus, setMemoryStatus] = useState<"loading" | "ready" | "unconfigured" | "unavailable">("loading");
  const memoryConfigured = useRef<boolean | null>(null);
  const refreshWallets = () => setWallets(availableCardanoWallets());
  useEffect(() => {
    let cancelled = false;
    const sync = async () => {
      try {
        if (memoryConfigured.current === false) return;
        let data: { configured?: boolean; wallets?: RememberedWallet[] } | null = null;
        if (memoryConfigured.current === null) {
          const probe = await fetch("/api/wallet-memory", { credentials: "same-origin", cache: "no-store" });
          if (!probe.ok) throw new Error("Wallet memory unavailable.");
          data = await probe.json() as { configured?: boolean; wallets?: RememberedWallet[] };
          memoryConfigured.current = data.configured !== false;
          if (!memoryConfigured.current) {
            if (!cancelled) { setRememberedWallets([]); setMemoryStatus("unconfigured"); }
            return;
          }
        }
        if (snapshot.status === "connected" && snapshot.address && snapshot.walletKey) {
          await fetch("/api/wallet-memory", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: snapshot.walletKey, name: snapshot.walletName, address: snapshot.address }) });
          data = null;
        }
        if (!data) {
          const response = await fetch("/api/wallet-memory", { credentials: "same-origin", cache: "no-store" });
          if (!response.ok) throw new Error("Wallet memory unavailable.");
          data = await response.json() as { configured?: boolean; wallets?: RememberedWallet[] };
          if (data.configured === false) {
            memoryConfigured.current = false;
            if (!cancelled) { setRememberedWallets([]); setMemoryStatus("unconfigured"); }
            return;
          }
        }
        if (!cancelled) { setRememberedWallets(data.wallets ?? []); setMemoryStatus("ready"); }
      } catch { if (!cancelled) setMemoryStatus("unavailable"); }
    };
    void sync();
    return () => { cancelled = true; };
  }, [snapshot.status, snapshot.address, snapshot.walletKey, snapshot.walletName]);
  async function forgetWallet(wallet: RememberedWallet) {
    const response = await fetch("/api/wallet-memory", { method: "DELETE", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(wallet) });
    if (!response.ok) throw new Error("Unable to forget this wallet right now.");
    const data = await response.json() as { wallets?: RememberedWallet[] };
    setRememberedWallets(data.wallets ?? []);
    if (snapshot.walletKey === wallet.key && snapshot.address === wallet.address) session.disconnect();
    else {
      try { if (window.localStorage.getItem(WALLET_STORAGE_KEY) === wallet.key) window.localStorage.removeItem(WALLET_STORAGE_KEY); } catch { /* Storage may be unavailable. */ }
    }
  }
  const [access, setAccess] = useState<{ wallet: LucidEvolution; address: string; allowed: boolean } | null>(null);
  useEffect(() => {
    const { lucid, address, status } = snapshot;
    if (!lucid || !address || status !== "connected") return;
    let cancelled = false, running = false;
    const inspect = async () => {
      if (running) return;
      running = true;
      let allowed = false;
      try {
        const tools = await import("@lucid-evolution/lucid");
        const currentAddress = await lucid.wallet().address();
        allowed = currentAddress === address && isOperatorIdentity(tools.getAddressDetails(currentAddress), [marketplaceDeployment.batcher, marketplaceTeamKey, dexDeployment.admin, registryIssuer]);
      } catch { /* A failed wallet check must never retain operator access. */ }
      if (!cancelled) setAccess(previous => previous?.wallet === lucid && previous.address === address && previous.allowed === allowed ? previous : { wallet: lucid, address, allowed });
      running = false;
    };
    void inspect();
    const timer = window.setInterval(() => void inspect(), 2000);
    const focused = () => void inspect();
    window.addEventListener("focus", focused);
    return () => { cancelled = true; clearInterval(timer); window.removeEventListener("focus", focused); };
  }, [snapshot]);
  const operatorAccess = snapshot.status !== "connected" ? "denied" : access?.wallet !== snapshot.lucid || access.address !== snapshot.address ? "checking" : access.allowed ? "allowed" : "denied";

  useEffect(() => {
    // Extensions can inject after hydration. Retry discovery briefly, without
    // opening a permission request or repeatedly reconnecting an existing wallet.
    let retries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const restore = () => {
      if (session.getSnapshot().status !== "idle") return;
      const detected = availableCardanoWallets();
      setWallets(detected);
      let saved: string | null = null;
      try { saved = window.localStorage.getItem(WALLET_STORAGE_KEY); } catch { /* Storage may be unavailable. */ }
      if ((detected.length === 0 || (saved && !getCardanoWallet(saved))) && retries++ < 10) { timer = setTimeout(restore, 200); return; }
      void session.restore();
    };
    timer = setTimeout(restore, 0);
    const storageChanged = (event: StorageEvent) => {
      if (event.key === null || (event.key === WALLET_STORAGE_KEY && event.newValue !== session.getSnapshot().walletKey)) session.cancel();
    };
    const focused = () => refreshWallets();
    window.addEventListener("storage", storageChanged);
    window.addEventListener("focus", focused);
    return () => { clearTimeout(timer); window.removeEventListener("storage", storageChanged); window.removeEventListener("focus", focused); session.cancel(); };
  }, [session]);

  return <WalletContext.Provider value={{ ...snapshot, operatorAccess, wallets, rememberedWallets, memoryStatus, refreshWallets, forgetWallet, connect: session.connect, disconnect: session.disconnect }}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) throw new Error("useWallet must be used inside WalletProvider.");
  return context;
}
