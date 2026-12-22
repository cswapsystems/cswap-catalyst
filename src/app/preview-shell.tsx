"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { availableCardanoWallets, getCardanoWallet, type AvailableWallet } from "../lib/cardano-wallets";
import { decodeBalance, mainnetAddress } from "../lib/preview-balance";
import { formatWalletAda } from "../lib/wallet-assets";

import type { WalletApi } from "@lucid-evolution/lucid";

type Reader = Pick<WalletApi, "getNetworkId" | "getChangeAddress" | "getBalance">;
type Snapshot = ReturnType<typeof decodeBalance> & { address: string, wallet: AvailableWallet };

const Session = createContext<{ account?: Snapshot; connect: () => void } | null>(null);
const routes = [
  ["/marketplace", "Marketplace"], ["/my-assets", "My Assets"], ["/portfolio", "Portfolio"],
  ["/dex", "Swap"], ["/dex/pools", "Pools"], ["/fractionalize", "Fractionalize"], ["/vault", "Vault"],
];

export default function PreviewShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const picker = useRef<HTMLDialogElement>(null);
  const connect = () => {
    setWallets(availableCardanoWallets());
    setMessage("");
    picker.current?.showModal();
  };
  const [wallets, setWallets] = useState<AvailableWallet[]>([]);
  const [account, setAccount] = useState<Snapshot>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const request = useRef(0);
  const reader = useRef<Reader | undefined>(undefined);
  function disconnect(reason = "") {
    request.current++;
    reader.current = undefined;
    setAccount(undefined);
    setMessage(reason);
    setBusy(false);
  }

  async function read(wallet: AvailableWallet, current?: Reader) {
    const id = ++request.current;
    setMessage("");
    setBusy(true);
    try {
      const api = current ?? await getCardanoWallet(wallet.key)?.enable();
      if (!api) throw Error();
      if (await api.getNetworkId() !== 1) {
        if (id === request.current) disconnect("Switch your wallet to Cardano Mainnet and reconnect.");
        return;
      }
      const address = mainnetAddress(await api.getChangeAddress());
      const balance = decodeBalance(await api.getBalance());
      if (await api.getNetworkId() !== 1 || mainnetAddress(await api.getChangeAddress()) !== address) throw Error();
      if (id !== request.current) return;
      reader.current = api;
      setAccount({ wallet, address, ...balance });
      picker.current?.close();
      setBusy(false);
    } catch {
      if (id === request.current) disconnect("Could not read this wallet. Check the active account and connection permission, then retry.");
    }
  }

  useEffect(() => {
    const scan = () => setWallets(availableCardanoWallets());
    scan();
    const timer = setTimeout(scan, 1200);
    window.addEventListener("focus", scan);
    return () => { clearTimeout(timer); window.removeEventListener("focus", scan); };
  }, []);

  useEffect(() => {
    if (!account || busy) return;
    let active = true;
    const check = async () => {
      const api = reader.current;
      try {
        if (api && await api.getNetworkId() === 1 && mainnetAddress(await api.getChangeAddress()) === account.address) return;
      } catch { /* The wallet may have revoked account access. */ }
      if (active) disconnect("Wallet or network changed. Reconnect to refresh your holdings.");
    };
    const timer = setInterval(check, 5000);
    window.addEventListener("focus", check);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", check); };
  }, [account, busy]);

  const current = path === "/" ? "/marketplace" : path;
  return <>
    <header>
      <strong><span aria-hidden="true">❖</span> CSWAP RWA - Catalyst</strong>
      <small>● Cardano Mainnet · Read-only preview</small>
      <button className="primary" onClick={connect}>{account ? account.wallet.name + " · " + formatWalletAda(account.lovelace) + " ADA" : "Connect wallet"}</button>
    </header>
    <nav aria-label="Main navigation">{routes.map(([href, label]) =>
      <Link key={href} href={href} aria-current={current === href ? "page" : undefined}>{label}</Link>)}</nav>
    <dialog ref={picker} aria-label="Wallet" onCancel={() => { if (busy) disconnect(); }}>
      {account && <>
        <h2>{account.wallet.name}</h2>
        <p>{formatWalletAda(account.lovelace)} ADA</p>
        <button disabled={busy} onClick={() => read(account.wallet, reader.current)}>Refresh</button>
        <button onClick={() => { disconnect(); picker.current?.close(); }}>Disconnect</button>
      </>}
      <h2>{account ? "Switch wallet" : "Connect a wallet"}</h2>
        <p>Choose an installed Cardano wallet set to Mainnet.</p>
        {message && <p role="alert">{message}</p>}
        {wallets.map(wallet => <button className="choice" key={wallet.key} disabled={busy} onClick={() => read(wallet)}>
          {wallet.name} <span aria-hidden="true">↗</span></button>)}
        {!wallets.length && <p>No wallet detected. Enable a Cardano browser extension such as Lace or Eternl.</p>}
        {busy ? <button onClick={() => disconnect()}>Cancel connection</button> : <>
          <button onClick={() => setWallets(availableCardanoWallets())}>Scan again</button>
          <button onClick={() => picker.current?.close()}>Close</button></>}
    </dialog>
    <main>
      {message && <p role="alert">{message}</p>}
      <Session.Provider value={{ account, connect }}>{children}</Session.Provider>
    </main>
  </>;
}

export function usePreview() {
  return useContext(Session)!;
}

export function Holdings({ account }: { account: Snapshot }) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const assets = account.assets.filter(a => a.name.toLowerCase().includes(term) || a.unit.includes(term));
  return <>
        <section className="balance">
          <strong>{account.wallet.name}</strong>
          <p>Wallet balance</p>
          <h2>{formatWalletAda(account.lovelace)} ADA</h2>
          <details><summary>Change address</summary><code>{account.address}</code></details>
        </section>
        <div className="row"><h2>Native assets ({account.assets.length})</h2>
          <input type="search" aria-label="Search assets" placeholder="Search by name or policy ID" value={query} onChange={e => setQuery(e.target.value)} /></div>
        <p>Quantities are shown in base units. Verify the policy ID before identifying an asset.</p>
        {assets.map(a => <details className="asset" key={a.unit}>
          <summary><bdi>{a.name}</bdi> <strong>{a.quantity.toLocaleString("en-US")}</strong></summary>
          <p>Policy ID</p><code>{a.policyId}</code><p>Asset name in hex</p><code>{a.nameHex || "Empty"}</code>
        </details>)}
        {!assets.length && <p>{account.assets.length ? "No matching assets." : "This wallet has no native assets."}</p>}
  </>;
}
