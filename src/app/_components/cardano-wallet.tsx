"use client";
import { lucidNetwork } from "@/lib/cardano-network";

import { useWallet } from "./wallet-context";
import Link from "next/link";
import HeaderDisclosure from "./header-disclosure";
import { useState } from "react";
import { catalystOrigin } from "@/lib/rwa-routes";

function FallbackWalletSvg({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect x="1.75" y="3.25" width="12.5" height="9.5" rx="2" stroke="currentColor" strokeWidth="1.4" />
    <path d="M10.75 7.25H14.25V9.75H10.75C10.06 9.75 9.5 9.19 9.5 8.5C9.5 7.81 10.06 7.25 10.75 7.25Z" stroke="currentColor" strokeWidth="1.3" />
  </svg>;
}

function WalletBrandIcon({ icon, compact = false }: { icon?: string; compact?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (compact) {
    if (!icon || failed) return null;
    // eslint-disable-next-line @next/next/no-img-element -- CIP-30 wallet icons are browser-injected data URIs.
    return <img src={icon} alt="" width={16} height={16} className="header-wallet-pill-icon" onError={() => setFailed(true)} />;
  }
  return <span className="header-wallet-icon-box" aria-hidden="true">
    {icon && !failed
      // eslint-disable-next-line @next/next/no-img-element -- CIP-30 wallet icons are browser-injected data URIs.
      ? <img src={icon} alt="" width={20} height={20} className="header-wallet-icon" onError={() => setFailed(true)} />
      : <FallbackWalletSvg size={15} />}
  </span>;
}

function RecentWallets() {
  const { rememberedWallets, memoryStatus, wallets, connect, forgetWallet } = useWallet();
  const [error, setError] = useState("");
  if (memoryStatus === "loading" || memoryStatus === "unconfigured") return null;
  return <><div className="header-menu-divider" /><span className="header-menu-label">Recently connected on this browser</span>
    {memoryStatus === "unavailable" ? <p className="header-wallet-empty">Wallet history is unavailable. You can still connect an installed wallet.</p> : rememberedWallets.length === 0 ? <p className="header-wallet-empty">No wallets saved yet.</p> : rememberedWallets.map((wallet) => {
      const installed = wallets.find((item) => item.key === wallet.key);
      return <div className="header-wallet-recent" key={`${wallet.key}:${wallet.address}`}><button type="button" disabled={!installed} onClick={() => void connect(wallet.key)}><WalletBrandIcon key={installed?.icon ?? wallet.key} icon={installed?.icon} /><span className="header-wallet-option-copy"><strong>{wallet.name}</strong><small>{wallet.address.slice(0, 12)}…{wallet.address.slice(-8)}</small></span></button><button type="button" className="header-wallet-forget" aria-label={`Forget ${wallet.name} ${wallet.address.slice(-8)}`} onClick={() => { setError(""); void forgetWallet(wallet).catch((cause) => setError(cause instanceof Error ? cause.message : "Unable to forget wallet.")); }}>Forget</button></div>;
    })}
    {error && <p className="header-wallet-error" role="alert">{error}</p>}</>;
}

export default function CardanoWalletButton({ embedded = false }: { embedded?: boolean }) {
  const { address, walletKey, walletName, wallets, status, error, connect, disconnect } = useWallet();
  const connectedWallet = wallets.find((wallet) => wallet.key === walletKey);
  const fullPlatformOrigin = catalystOrigin();

  if (status === "connected") return <HeaderDisclosure label={<><span className="wallet-status-dot" aria-hidden="true" /><WalletBrandIcon key={connectedWallet?.icon ?? walletKey ?? "connected"} icon={connectedWallet?.icon} compact /><span className="header-wallet-label">Wallet</span><span className="header-wallet-address">{address.slice(0, 9)}…{address.slice(-5)}</span></>}>
    <span className="header-menu-label">Connected with {walletName}</span>
    <code className="header-wallet-full-address">{address}</code>
    {embedded ? <>
      <Link href="/rwa/orders">My listings &amp; requests<small>Manage active RWA sales</small></Link>
      <a href={`${fullPlatformOrigin}/wallet`} target="_blank" rel="noreferrer">Wallet details ↗<small>Opens on full Catalyst platform</small></a>
      <a href={`${fullPlatformOrigin}/history`} target="_blank" rel="noreferrer">Transaction activity ↗</a>
    </> : <>
      <Link href="/wallet">Wallet details<small>Address and connection information</small></Link>
      <Link href="/history">Transaction activity</Link>
    </>}
    <div className="header-menu-divider" />
    <span className="header-menu-label">Switch wallet</span>
    {wallets.filter((wallet) => wallet.key !== walletKey).map((wallet) => <button key={wallet.key} type="button" className="header-wallet-option" onClick={() => void connect(wallet.key)}><WalletBrandIcon key={wallet.icon ?? wallet.key} icon={wallet.icon} /><span className="header-wallet-option-copy"><span>{wallet.name}</span><small>Use this installed wallet</small></span></button>)}
    <RecentWallets />
    <button type="button" className="header-disconnect" onClick={disconnect}>Disconnect wallet</button>
  </HeaderDisclosure>;

  return <span className="wallet-connect-wrap"><HeaderDisclosure label={<><span className="wallet-glyph" aria-hidden="true"><FallbackWalletSvg size={14} /></span>{status === "connecting" ? "Connecting…" : "Connect wallet"}</>}>
    <span className="header-menu-label">Installed Cardano wallets</span>
    {wallets.length ? wallets.map((wallet) => <button key={wallet.key} type="button" className="header-wallet-option" disabled={status === "connecting"} onClick={() => void connect(wallet.key)}><WalletBrandIcon key={wallet.icon ?? wallet.key} icon={wallet.icon} /><span className="header-wallet-option-copy"><span>{wallet.name}</span><small>Cardano {lucidNetwork}</small></span></button>) : <p className="header-wallet-empty">No CIP-30 wallet detected. Install a Cardano browser wallet, then reload this page.</p>}
    <RecentWallets />
    {status === "error" && <p className="header-wallet-error" role="alert">{error}</p>}
  </HeaderDisclosure></span>;
}
