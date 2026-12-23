"use client";
import { lucidNetwork } from "@/lib/cardano-network";

import { useWallet } from "./wallet-context";
import Link from "next/link";
import HeaderDisclosure from "./header-disclosure";
import { useState } from "react";

function RecentWallets() {
  const { rememberedWallets, memoryStatus, wallets, connect, forgetWallet } = useWallet();
  const [error, setError] = useState("");
  if (memoryStatus === "loading" || memoryStatus === "unconfigured") return null;
  return <><div className="header-menu-divider" /><span className="header-menu-label">Recently connected on this browser</span>
    {memoryStatus === "unavailable" ? <p className="header-wallet-empty">Wallet history is unavailable. You can still connect an installed wallet.</p> : rememberedWallets.length === 0 ? <p className="header-wallet-empty">No wallets saved yet.</p> : rememberedWallets.map((wallet) => <div className="header-wallet-recent" key={`${wallet.key}:${wallet.address}`}><button type="button" disabled={!wallets.some((installed) => installed.key === wallet.key)} onClick={() => void connect(wallet.key)}><strong>{wallet.name}</strong><small>{wallet.address.slice(0, 12)}…{wallet.address.slice(-8)}</small></button><button type="button" className="header-wallet-forget" aria-label={`Forget ${wallet.name} ${wallet.address.slice(-8)}`} onClick={() => { setError(""); void forgetWallet(wallet).catch((cause) => setError(cause instanceof Error ? cause.message : "Unable to forget wallet.")); }}>Forget</button></div>)}
    {error && <p className="header-wallet-error" role="alert">{error}</p>}</>;
}

export default function CardanoWalletButton() {
  const { address, walletKey, walletName, wallets, status, error, connect, disconnect } = useWallet();

  if (status === "connected") return <HeaderDisclosure label={<><span className="wallet-status-dot" aria-hidden="true" /><span className="header-wallet-label">Wallet</span><span className="header-wallet-address">{address.slice(0, 9)}…{address.slice(-5)}</span></>}>
    <span className="header-menu-label">Connected with {walletName}</span>
    <code className="header-wallet-full-address">{address}</code>
    <Link href="/wallet">Wallet details<small>Address and connection information</small></Link>
    <Link href="/history">Transaction activity</Link>
    <div className="header-menu-divider" />
    <span className="header-menu-label">Switch wallet</span>
    {wallets.filter((wallet) => wallet.key !== walletKey).map((wallet) => <button key={wallet.key} type="button" className="header-wallet-option" onClick={() => void connect(wallet.key)}>{wallet.name}<small>Use this installed wallet</small></button>)}
    <RecentWallets />
    <button type="button" className="header-disconnect" onClick={disconnect}>Disconnect wallet</button>
  </HeaderDisclosure>;

  return <span className="wallet-connect-wrap"><HeaderDisclosure label={<><span className="wallet-glyph" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 16 16" fill="none"><rect x="1.75" y="3.25" width="12.5" height="9.5" rx="2" stroke="currentColor" strokeWidth="1.4" /><path d="M10.75 7.25H14.25V9.75H10.75C10.06 9.75 9.5 9.19 9.5 8.5C9.5 7.81 10.06 7.25 10.75 7.25Z" stroke="currentColor" strokeWidth="1.3" /></svg></span>{status === "connecting" ? "Connecting…" : "Connect wallet"}</>}>
    <span className="header-menu-label">Installed Cardano wallets</span>
    {wallets.length ? wallets.map((wallet) => <button key={wallet.key} type="button" className="header-wallet-option" disabled={status === "connecting"} onClick={() => void connect(wallet.key)}>{wallet.name}<small>Cardano {lucidNetwork}</small></button>) : <p className="header-wallet-empty">No CIP-30 wallet detected. Install a Cardano browser wallet, then reload this page.</p>}
    <RecentWallets />
    {status === "error" && <p className="header-wallet-error" role="alert">{error}</p>}
  </HeaderDisclosure></span>;
}
