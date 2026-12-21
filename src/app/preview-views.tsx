"use client";

import Link from "next/link";
import { useState } from "react";
import { formatWalletAda, type WalletAsset } from "../lib/wallet-assets";
import { Holdings, usePreview } from "./preview-shell";

function ChooseAsset({ assets, value, onChange }: {
  assets: WalletAsset[]; value: string; onChange: (unit: string) => void;
}) {
  return <label>Wallet asset
    <select value={value} onChange={e => onChange(e.target.value)} disabled={!assets.length}>
      <option value="">{assets.length ? "Select an asset" : "No assets available"}</option>
      {assets.map(a => <option key={a.unit} value={a.unit}>{a.name} · {a.policyId.slice(0,8)}… · {a.quantity.toLocaleString("en-US")} units</option>)}
    </select>
  </label>;
}

function Empty({ title, children }: { title: string; children: string }) {
  return <section className="empty">
    <svg width="112" height="88" viewBox="0 0 112 88" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <ellipse cx="56" cy="77" rx="48" ry="5" fill="#254133" stroke="none"/>
      <path d="M24 38v36h64V38M18 74h76M37 74V49h15v25M62 49h16v13H62z"/>
      <path d="M16 32l12-20h56l12 20q-8 16-16 0-8 16-16 0-8 16-16 0-8 16-16 0-8 16-16 0Z" fill="#244f37"/>
      <path d="M32 32l7-20M48 32l2-20m14 20-2-20m18 20-7-20M4 50h10M9 45v10m87-42h10m-5-5v10"/>
    </svg>
    <h2>{title}</h2><p>{children}</p>
  </section>;
}

export function Marketplace() {
  const { account, connect } = usePreview();
  const [source, setSource] = useState("All listings");
  const [unit, setUnit] = useState("");
  const [price, setPrice] = useState("");
  const selected = account?.assets.find(a => a.unit === unit);
  return <>
    <div className="row"><h1>Marketplace</h1><Link className="action" href="/my-assets">My Assets ↗</Link></div>
    <p>Browse real-world assets and fractional tokens on Cardano.</p>
    <div className="tabs">{["All listings","P2P","Pool inventory"].map(label =>
      <button key={label} aria-pressed={source === label} onClick={() => setSource(label)}>{label}</button>)}</div>
    <Empty title={source === "All listings" ? "Mainnet listings are coming soon" : source === "P2P" ? "P2P trading is offline" : "Pool inventory is offline"}>
      The Marketplace contracts have not been deployed. Listings and prices will appear here once trading opens.
    </Empty>
    <section>
      <h2>Preview a listing</h2>
      <p>Try a price for one base unit. This draft stays in your browser and does not check listing eligibility.</p>
      {account ? <>
        <div className="fields"><ChooseAsset assets={account.assets} value={selected ? unit : ""} onChange={setUnit}/>
          <label>Asking price (ADA)<input type="number" min="0" step="0.000001" placeholder="0.00" value={price} onChange={e => setPrice(e.target.value)} /></label></div>
        {selected && <article><small>Draft · 1 base unit</small><h2>{selected.name}</h2><code>{selected.unit}</code>
          <div className="row"><strong>{Number(price) > 0 ? price + " ADA" : "Enter a price"}</strong><button disabled>Buy</button></div></article>}
        <button disabled>List asset</button>
      </> : <button className="primary" onClick={connect}>Choose a wallet</button>}
    </section>
  </>;
}

export function Assets() {
  const { account, connect } = usePreview();
  return <><h1>My Assets</h1><p>Balances come directly from your wallet. Wallet details stay in this browser.</p>
    {account ? <Holdings key={account.address} account={account}/> : <button className="primary" onClick={connect}>Choose a wallet</button>}</>;
}

export function Portfolio() {
  const { account, connect } = usePreview();
  return <><h1>Portfolio</h1>
    <section className="balance">
      {account ? <><small>{account.wallet.name} · Wallet balance</small><h2>{formatWalletAda(account.lovelace)} ADA</h2>
        <Link href="/my-assets">Native assets ({account.assets.length}) ↗</Link></> :
        <button className="primary" onClick={connect}>Choose a wallet</button>}
    </section>
    <h2>Positions</h2><p>Contract positions will be available after Mainnet deployment.</p>
    <div className="cards">{[["Listings","/marketplace"],["Liquidity","/dex/pools"],["Locked assets","/vault"]].map(([title, href]) =>
      <Link key={href} href={href}><small>Unavailable</small><div>{title} ↗</div></Link>)}</div>
  </>;
}

export function Exchange({ pool = false }: { pool?: boolean }) {
  const { account, connect } = usePreview();
  const [unit, setUnit] = useState("");
  const [reverse, setReverse] = useState(false);
  const [amount, setAmount] = useState("");
  const asset = account?.assets.find(a => a.unit === unit);
  const token = asset?.name || "Token";
  return <>
    <h1>{pool ? "Liquidity pools" : "Swap"}</h1>
    <p>DEX · Mainnet pools have not been deployed. Quotes, liquidity and LP positions are unavailable.</p>
    <section className="form">
      <h2>{pool ? "Add liquidity" : "Swap preview"}</h2>
      {!account && <button onClick={connect}>Choose a wallet</button>}
      <ChooseAsset assets={account?.assets ?? []} value={asset ? unit : ""} onChange={setUnit}/>
      {asset && <code>{asset.unit}</code>}
      <label>{pool ? "Deposit" : "You pay"} · {reverse ? token + " (base units)" : "ADA"}
        <input type="number" min="0" value={amount} placeholder="0.00" onChange={e => setAmount(e.target.value)}/></label>
      {account && <small>Available · {reverse ? asset?.quantity.toLocaleString("en-US") ?? "—" : formatWalletAda(account.lovelace)}</small>}
      {!pool && <div><button aria-label="Reverse pair" onClick={() => {setReverse(!reverse);setAmount("");}}>⇅ Reverse pair</button></div>}
      <label>{pool ? "Required deposit" : "You receive"} · {reverse ? "ADA" : token}<input disabled placeholder="No pool quote"/></label>
      <button className="choice" disabled>{pool ? "Add liquidity" : "Swap"}</button>
      {pool && <button disabled>Remove liquidity</button>}
    </section>
    {pool && <Empty title="Pool directory">Trading pairs and reserve balances will appear when pools are available.</Empty>}
  </>;
}

export function Fractionalize() {
  const { account, connect } = usePreview();
  const [unit, setUnit] = useState("");
  const [count, setCount] = useState("");
  const assets = account?.assets.filter(a => a.quantity === BigInt(1)) ?? [];
  const selected = assets.find(a => a.unit === unit);
  return <><h1>Fractionalize</h1>
    <p>Explore a split without locking an asset. Mainnet vaults are offline.</p>
    <section className="form"><h2>Split preview</h2>
      <p>Only assets with a wallet balance of one base unit appear here. Eligibility is unverified.</p>
      {!account && <button onClick={connect}>Choose a wallet</button>}
      <ChooseAsset assets={assets} value={selected ? unit : ""} onChange={setUnit}/>
      {selected && <code>{selected.unit}</code>}
      <label>Number of fractions<input type="number" min="2" step="1" value={count} placeholder="100" onChange={e => setCount(e.target.value)}/></label>
      <p>{Number.isSafeInteger(Number(count)) && Number(count) >= 2 ? "All " + count + " fractions" : "All fractions"} would be required to redeem the asset. Losing any fraction could lock it permanently.</p>
      <button className="choice" disabled>Lock and mint fractions</button>
    </section></>;
}

export function Vault() {
  return <><h1>Vault</h1><p>Track locked assets and the fractions needed for redemption.</p>
    <Empty title="Vaults are offline">Mainnet custody and redemption will be available after deployment. No assets can be locked in this preview.</Empty>
    <div className="row"><Link href="/fractionalize">Preview a split ↗</Link><button disabled>Redeem asset</button></div></>;
}
