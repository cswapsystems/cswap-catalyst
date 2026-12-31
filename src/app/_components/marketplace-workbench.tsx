"use client";
import { lucidNetwork } from "@/lib/cardano-network";
import { assetMediaUrl } from "@/lib/asset-uri";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { createBrowserChainProvider } from "@/lib/browser-chain-provider";
import MarketCatalog from "./market-catalog";
import Link from "next/link";
import { useWallet } from "./wallet-context";
import { marketplaceOrderbookAddress } from "@/lib/protocol/marketplace-deployment";
import { formatAda } from "@/lib/ada";
import { decodeMarketListing, buildMarketAction, type MarketListing, type MarketScripts } from "@/lib/marketplace";
import { assertFreshPool, reviewedOrderbook, readSharedPool } from "@/lib/protocol/shared-pool-client";
import { useMarketTransaction } from "./use-market-transaction";
import { assetDisplayName, cachedAssetName, loadAssetNames, rememberAssetName } from "@/lib/asset-display-name";
import MarketTransactionStatus from "./market-transaction-status";
import LegacyRequestRecovery from "./legacy-request-recovery";
import { assetDetailHref, defaultCatalystRoutes, type MarketRouteMap } from "@/lib/rwa-routes";


type ListingLayout = "card" | "list";
type AssetClass = { policyId: string; assetName: string };
type Constr = { index: number; fields: unknown[] };
type FractionInfo = { fraction: AssetClass; original: AssetClass; totalFractions: bigint };
export type Listing = { id: string; utxo: import("@lucid-evolution/lucid").UTxO; seller: string; sellerKey: string; managed: boolean; decoded: MarketListing; settlement: "direct" | "instant" | "pool"; poolToken?: AssetClass; inventoryToken?: AssetClass; fraction?: FractionInfo; rwa: AssetClass; quantity: bigint; priceAsset: AssetClass; price: bigint; lockedLovelace: bigint };


function isConstr(value: unknown): value is Constr {
  return typeof value === "object" && value !== null && "index" in value && "fields" in value &&
    typeof (value as { index: unknown }).index === "number" &&
    Array.isArray((value as { fields: unknown }).fields);
}
function getConstr(value: unknown, label: string): Constr {
  if (!isConstr(value)) throw new Error("Malformed " + label + " datum.");
  return value;
}
function decodeListing(utxo: import("@lucid-evolution/lucid").UTxO, tools: typeof import("@lucid-evolution/lucid")): Listing {
  const decoded = decodeMarketListing(tools, utxo), settlement = decoded.settlement;
  return { ...decoded, decoded, managed: false, settlement: settlement.kind, poolToken: settlement.kind !== "direct" ? settlement.poolToken : undefined, inventoryToken: settlement.kind === "pool" ? settlement.inventoryToken : undefined };
}
function unit(asset: AssetClass): string { return asset.policyId + asset.assetName; }
function assetNameText(assetName: string): string {
  if (!assetName) return "Unnamed asset";
  try {
    const bytes = Uint8Array.from(assetName.match(/.{2}/g) ?? [], (byte) => Number.parseInt(byte, 16));
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return text || "Unnamed asset";
  } catch {
    return "Binary asset";
  }
}
async function loadFractionIndex(lucid: import("@lucid-evolution/lucid").LucidEvolution): Promise<Map<string, FractionInfo>> {
  const response = await fetch("/api/fractionalize-blueprint", { cache: "no-store" });
  const blueprint = await response.json() as { vaultCompiledCode?: string; error?: string };
  if (!response.ok || !blueprint.vaultCompiledCode) throw new Error(blueprint.error ?? "Fractionalization validator unavailable.");
  const tools = await import("@lucid-evolution/lucid");
  const network = lucidNetwork;
  const vaultAddress = tools.validatorToAddress(network, { type: "PlutusV3", script: blueprint.vaultCompiledCode });
  const index = new Map<string, FractionInfo>();
  for (const utxo of await lucid.utxosAt(vaultAddress)) {
    if (!utxo.datum) continue;
    try {
      const root = getConstr(tools.Data.from(utxo.datum), "vault");
      if (root.index !== 0 || root.fields.length !== 7 || typeof root.fields[1] !== "string" || typeof root.fields[2] !== "string" || typeof root.fields[3] !== "string" || typeof root.fields[4] !== "string" || typeof root.fields[5] !== "bigint") continue;
      const original = { policyId: root.fields[1], assetName: root.fields[2] };
      const fraction = { policyId: root.fields[3], assetName: root.fields[4] };
      if (utxo.assets[unit(original)] !== BigInt(1)) continue;
      index.set(unit(fraction), { fraction, original, totalFractions: root.fields[5] });
    } catch {
      // Ignore unrelated or legacy vault outputs.
    }
  }
  return index;
}
export default function MarketplaceWorkbench({ ownerOnly = false, routes = defaultCatalystRoutes }: { ownerOnly?: boolean; routes?: MarketRouteMap }) {
  const { address, lucid, connect, status } = useWallet();
  const [listingLayout, setListingLayout] = useState<ListingLayout>("card");
  const [listings, setListings] = useState<Listing[]>([]);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [assetNames, setAssetNames] = useState<Record<string, string>>({});
  const [purchasedListingIds, setPurchasedListingIds] = useState<Set<string>>(() => new Set());
  const [confirmedListingIds, setConfirmedListingIds] = useState<Set<string>>(() => new Set());
  const [buyingListingId, setBuyingListingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Listing | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [marketplaceToast, setMarketplaceToast] = useState<{ title: string; text: string } | null>(null);
  const orderbookAddress = marketplaceOrderbookAddress;

  useEffect(() => {
    if (!marketplaceToast) return;
    const timer = window.setTimeout(() => setMarketplaceToast(null), 8_000);
    return () => window.clearTimeout(timer);
  }, [marketplaceToast]);
  useEffect(() => { setPurchasedListingIds(new Set()); setConfirmedListingIds(new Set()); setBuyingListingId(null); }, [address]);


  const request = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++request.current;
    setMessage(null);
    if ((ownerOnly && !lucid) || !orderbookAddress) { setListings([]); setLoaded(true); setLoading(false); return; }
    setLoading(true);
    try {
      const tools = await import("@lucid-evolution/lucid");
      await reviewedOrderbook(tools);
      const reader = lucid ?? await tools.Lucid(createBrowserChainProvider(tools), lucidNetwork, { presetProtocolParameters: tools.PROTOCOL_PARAMETERS_DEFAULT });
      const [orderbookUtxos, fractions] = await Promise.all([
        reader.utxosAt(orderbookAddress),
        loadFractionIndex(reader).catch(() => new Map<string, FractionInfo>()),
      ]);
      if (id !== request.current) return;
      const found: Listing[] = [];
      for (const utxo of orderbookUtxos) {
        if (!utxo.datum) continue;
        try {
          const listing = decodeListing(utxo, tools);
          const details = address ? tools.getAddressDetails(address) : undefined;
          const managed = listing.settlement !== "pool" && details?.paymentCredential?.type === "Key" && details.paymentCredential.hash === listing.sellerKey;
          if (!ownerOnly && listing.settlement === "instant") continue;
          found.push({ ...listing, managed, fraction: fractions.get(unit(listing.rwa)) });
        } catch { /* skip unrelated script UTxOs */ }
      }
      setListings(ownerOnly ? found.filter((listing) => listing.managed && listing.settlement !== "pool") : found);
      setPurchasedListingIds((current) => new Set([...current].filter((id) => found.some((listing) => listing.id === id))));
      setConfirmedListingIds((current) => new Set([...current].filter((id) => found.some((listing) => listing.id === id))));
      setLoaded(true);
    } catch (cause) {
      if (id !== request.current) return;
      setListings([]);
      setMessage({ kind: "error", text: cause instanceof Error ? cause.message : "Unable to read orderbook listings." });
    } finally { if (id === request.current) setLoading(false); }
  }, [address, lucid, orderbookAddress, ownerOnly]);

  useEffect(() => {
    const generation = request;
    const timer = window.setTimeout(() => { void refresh(); }, 0);
    return () => { window.clearTimeout(timer); generation.current++; };
  }, [refresh]);
  useEffect(() => {
    let cancelled = false;
    const units = [...new Set(listings.map((listing) => unit(listing.rwa)))];
    const originalUnits = [...new Set(listings.flatMap((listing) => listing.fraction ? [unit(listing.fraction.original)] : []))];
    const quoteUnits = [...new Set(listings.flatMap((listing) => listing.priceAsset.policyId ? [unit(listing.priceAsset)] : []))];
    if (units.length === 0) { setThumbnails({}); return; }
    setAssetNames((current) => ({ ...current, ...Object.fromEntries([...units, ...originalUnits, ...quoteUnits].map((assetUnit) => [assetUnit, cachedAssetName(assetUnit)]).filter(([, name]) => Boolean(name))) }));
    void loadAssetNames(quoteUnits).then((names) => { if (!cancelled) setAssetNames((current) => ({ ...current, ...names })); });
    void Promise.all([...new Set([...units, ...originalUnits])].map(async (assetUnit) => {
      try {
        const response = await fetch("/api/blockfrost/assets/" + encodeURIComponent(assetUnit), { cache: "force-cache" });
        if (!response.ok) return null;
        const asset = await response.json() as { onchain_metadata?: { image?: unknown; name?: unknown } };
        const name = rememberAssetName(assetUnit, asset.onchain_metadata);
        const thumbnail = assetMediaUrl(asset.onchain_metadata?.image);
        return [assetUnit, thumbnail, name] as const;
      } catch { return null; }
    })).then((results) => {
      if (!cancelled) {
        setThumbnails(Object.fromEntries(results.flatMap((result) => result?.[1] ? [[result[0], result[1]] as const] : [])));
        setAssetNames((current) => ({ ...current, ...Object.fromEntries(results.filter((result): result is readonly [string, string | null, string] => result !== null && Boolean(result[2])).map(([assetUnit, , name]) => [assetUnit, name])) }));
      }
    });
    return () => { cancelled = true; };
  }, [listings]);
  const p2pListings = useMemo(() => listings.filter((listing) => listing.settlement === "direct"), [listings]);

  const transaction = useMarketTransaction(refresh, "marketplace listing or purchase", (confirmed) => {
    if (confirmed.operation === "instant sell cancellation") {
      setMarketplaceToast({ title: "Order cancelled", text: "Instant Sell order cancelled. Transaction " + confirmed.hash });
      return true;
    }
    if (confirmed.operation === "marketplace purchase") {
      const listingId = confirmed.listingId;
      if (listingId) setConfirmedListingIds((current) => new Set(current).add(listingId));
      setMarketplaceToast({ title: "Purchase successful", text: "Your Marketplace purchase is confirmed. Transaction " + confirmed.hash });
      return true;
    }
    return false;
  });
  const pendingListings = useMemo(() => listings.filter((listing) => listing.settlement === "instant"), [listings]);
  async function execute(listing: Listing, kind: "buy" | "cancel" | "update", price?: bigint) {
    if (!lucid || !address) return;
    let expectedPool: Awaited<ReturnType<typeof readSharedPool>> | undefined;
    await transaction.run(async () => {
      const tools = await import("@lucid-evolution/lucid");
      const orderbook = await reviewedOrderbook(tools);
      const current = (await lucid.utxosByOutRef([listing.utxo]))[0];
      if (!current || current.datum !== listing.utxo.datum) throw new Error("Listing changed or was spent. Refresh the orderbook.");
      const decoded = decodeMarketListing(tools, current);
      const pool = decoded.settlement.kind === "pool" ? await readSharedPool(lucid, tools) : undefined;
      expectedPool = pool;
      const scripts: MarketScripts = pool?.scripts || { orderbook, pool: orderbook, lp: orderbook, inventory: orderbook, orderbookAddress, poolAddress: "" };
      const action = kind === "update" ? { kind, listing: decoded, price: price! } as const : { kind, listing: decoded };
      return buildMarketAction(lucid, tools, scripts, address, action, pool);
    }, async () => {
      if (expectedPool) await assertFreshPool(lucid, await import("@lucid-evolution/lucid"), expectedPool);
      if (!(await lucid.utxosByOutRef([listing.utxo])).length) throw new Error("Listing was spent. Refresh before signing.");
    }, kind === "buy" ? () => setPurchasedListingIds((current) => new Set(current).add(listing.id)) : undefined,
      kind === "buy" ? "marketplace purchase" : kind === "cancel" && listing.settlement === "instant" ? "instant sell cancellation" : undefined,
      kind === "buy" ? listing.id : undefined);
    setEditing(null);
  }
  async function buyListing(listing: Listing) {
    setBuyingListingId(listing.id);
    try { await execute(listing, "buy"); }
    finally { setBuyingListingId(null); }
  }
  async function cancelListing(listing: Listing) { await execute(listing, "cancel"); }
  function beginEdit(listing: Listing) { setEditing(listing); setEditPrice(listing.price.toString()); }
  async function updateListing(listing: Listing) {
    try { if (!/^[1-9][0-9]*$/.test(editPrice)) throw new Error("Enter a positive whole price in quote base units."); await execute(listing, "update", BigInt(editPrice)); }
    catch (error) { setMessage({ kind: "error", text: error instanceof Error ? error.message : "Invalid price." }); }
  }

  function purchaseState(listing: Listing) {
    const owned = listing.managed;
    const purchaseConfirmed = confirmedListingIds.has(listing.id);
    const purchaseSubmitted = !purchaseConfirmed && (purchasedListingIds.has(listing.id) || (transaction.pendingOperation === "marketplace purchase" && transaction.pendingListingId === listing.id));
    const buying = buyingListingId === listing.id && !purchaseSubmitted && !purchaseConfirmed;
    return { owned, purchaseConfirmed, purchaseSubmitted, buying };
  }
  function renderActions(listing: Listing) {
    const { owned, purchaseConfirmed, purchaseSubmitted, buying } = purchaseState(listing);
    const blocked = loading || transaction.busy || Boolean(transaction.hash);
    if (purchaseConfirmed || purchaseSubmitted || buying) {
      return <button type="button" className="primary" disabled>{purchaseConfirmed ? "Purchased" : purchaseSubmitted ? "Purchase submitted" : "Buying..."}</button>;
    }
    if (owned) return <>
      <button type="button" className="primary" disabled>Your listing</button>
      <button type="button" onClick={() => beginEdit(listing)} disabled={blocked}>Edit</button>
      <button type="button" onClick={() => void cancelListing(listing)} disabled={blocked}>Cancel</button>
    </>;
    if (listing.settlement === "instant") return null;
    if (!lucid || !address) return <button type="button" className="primary" onClick={() => void connect()} disabled={loading || status === "connecting"}>Connect to buy</button>;
    return <button type="button" className="primary" onClick={() => void buyListing(listing)} disabled={blocked}>Buy</button>;
  }
  const renderListing = (listing: Listing) => {
    const { purchaseConfirmed, purchaseSubmitted, buying } = purchaseState(listing);
    const tokenName = assetDisplayName(unit(listing.rwa), assetNameText(listing.rwa.assetName), assetNames, listing.fraction ? unit(listing.fraction.original) : undefined);
    const originalName = listing.fraction ? assetDisplayName(unit(listing.fraction.original), assetNameText(listing.fraction.original.assetName), assetNames) : "";
    return <article className={"marketplace-listing " + (listingLayout === "card" ? "marketplace-trading-card " : "") + (purchaseConfirmed ? "marketplace-purchased" : buying || purchaseSubmitted ? "marketplace-buying" : "")} key={listing.id} aria-busy={buying || purchaseSubmitted}>
      <div className="marketplace-asset">
        <>{thumbnails[unit(listing.rwa)] ? <Image className="marketplace-thumbnail" src={thumbnails[unit(listing.rwa)]} alt={tokenName + " thumbnail"} width={56} height={56} unoptimized /> : <span className={"marketplace-asset-mark " + (listing.fraction ? "fraction" : "")}>{listing.fraction ? "ƒ" : "RWA"}</span>}</>
        <div>
          <strong>{tokenName} × {listing.quantity.toString()}</strong>
          <code>{listing.rwa.policyId}{listing.rwa.assetName}</code>
          {listing.fraction && <span className="marketplace-fraction-detail">Fraction of {originalName} · total supply {listing.fraction.totalFractions.toString()}</span>}
          {listing.settlement === "direct" && <Link className="marketplace-asset-details-link" href={assetDetailHref(routes, unit(listing.fraction?.original ?? listing.rwa))}>View metadata &amp; attestation ↗</Link>}
          <span className={listing.settlement === "pool" ? "marketplace-badge pool" : "marketplace-badge"}>{listing.settlement === "pool" ? "Pool owned" : listing.settlement === "instant" ? "Instant Sell · pending" : "P2P seller"}</span>
          {(buying || purchaseSubmitted || purchaseConfirmed) && <span className={"marketplace-badge " + (purchaseConfirmed ? "purchased" : "buying")}>{purchaseConfirmed ? "Purchased · updating orderbook" : purchaseSubmitted ? "Purchase submitted · awaiting confirmation" : "Buying · awaiting wallet"}</span>}
        </div>
      </div>
      <div>
        <span className="marketplace-listing-label">Price</span>
        <strong className="marketplace-listing-value">{listing.priceAsset.policyId ? listing.price.toString() : formatAda(listing.price)} <small>{listing.priceAsset.policyId ? assetDisplayName(unit(listing.priceAsset), assetNameText(listing.priceAsset.assetName), assetNames) : "ADA"}</small></strong>
      </div>
      <div className="marketplace-actions">
        {renderActions(listing)}
      </div>
    </article>;
  };

  const renderSection = (title: string, kicker: string, items: Listing[], empty: string) => {
    const isListedTokens = kicker === "P2P orderbook";
    return <section className="marketplace-book">
      <div className="marketplace-book-head"><div><span className="section-kicker">{kicker}</span><h3>{title}</h3></div><div className="marketplace-book-controls">{isListedTokens && <div className="marketplace-layout-toggle" role="group" aria-label="Listed token layout"><button type="button" className={listingLayout === "card" ? "selected" : ""} onClick={() => setListingLayout("card")}>Card view</button><button type="button" className={listingLayout === "list" ? "selected" : ""} onClick={() => setListingLayout("list")}>List view</button></div>}<span className="marketplace-count">{loaded ? items.length + " available" : "Connect to load"}</span></div></div>
      {!orderbookAddress && <p className="marketplace-empty">Set <code>NEXT_PUBLIC_SIMPLE_ORDERBOOK_ADDRESS</code> to discover this book.</p>}
      {orderbookAddress && !lucid && <p className="marketplace-empty">Connect wallet to inspect the orderbook.</p>}
      {orderbookAddress && lucid && loaded && items.length === 0 && <p className="marketplace-empty">{empty}</p>}
      {orderbookAddress && lucid && items.length > 0 && <div className={"marketplace-list " + (isListedTokens && listingLayout === "card" ? "marketplace-card-grid" : "")}>{items.map(renderListing)}</div>}
    </section>;
  };
  return <div className="marketplace-workbench">
    {!ownerOnly ? <MarketCatalog listings={listings} thumbnails={thumbnails} names={assetNames}
      loading={loading || (!loaded && !message)} error={!orderbookAddress ? "Marketplace deployment is not configured." : message?.kind === "error" ? message.text : ""}
      refresh={refresh} renderActions={renderActions} purchaseState={purchaseState} routes={routes} /> : (
    <section className="marketplace-card">
      <div className="section-heading"><div><span className="section-kicker">Your marketplace activity</span><h2>Manage your listings</h2></div><span className="step-badge">{orderbookAddress ? "Contract configured" : "Address needed"}</span></div>
      <p className="marketplace-intro">{"Update listing prices, cancel open listings and track requests awaiting operator settlement."}</p>
      <div className="marketplace-toolbar">
        <span className="wallet-assets-note">Only listings and requests owned by the connected wallet appear here.</span>
        <div className="marketplace-toolbar-actions">{!lucid && <button className="primary-button" type="button" onClick={() => void connect()} disabled={status === "connecting"}>{status === "connecting" ? "Connecting…" : "Connect wallet"}</button>}<button className="marketplace-refresh" type="button" onClick={() => void refresh()} disabled={!lucid || loading} title={!lucid ? "Connect a wallet to refresh the orderbook" : undefined}>{loading ? "Loading…" : "Refresh"}</button></div>
      </div>
      {message && <p className={message.kind === "error" ? "marketplace-message marketplace-error" : "marketplace-message marketplace-success"} role={message.kind === "error" ? "alert" : "status"}>{message.text}</p>}
      <div className="marketplace-market-summary"><div><span>Your direct listings</span><strong>{lucid && loaded && !loading && message?.kind !== "error" ? p2pListings.length : "—"}</strong></div><div><span>Your Instant Sell requests</span><strong>{lucid && loaded && !loading && message?.kind !== "error" ? pendingListings.length : "—"}</strong></div></div>
    </section>
    )}
    {marketplaceToast && <div className="marketplace-toast" role="status"><strong>{marketplaceToast.title}</strong><span>{marketplaceToast.text}</span><button type="button" onClick={() => setMarketplaceToast(null)} aria-label="Dismiss Marketplace notification">×</button></div>}
    {editing && <div className="marketplace-edit-backdrop" role="presentation" onMouseDown={() => !loading && setEditing(null)}><section className="marketplace-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="marketplace-edit-title" onMouseDown={(event) => event.stopPropagation()}><div className="listing-dialog-heading"><div><span className="section-kicker">Marketplace listing</span><h2 id="marketplace-edit-title">Edit price</h2></div><button type="button" className="listing-dialog-close" onClick={() => setEditing(null)} disabled={loading || transaction.busy || Boolean(transaction.hash)} aria-label="Close edit dialog">×</button></div><p>Update the price for {assetDisplayName(unit(editing.rwa), assetNameText(editing.rwa.assetName), assetNames, editing.fraction ? unit(editing.fraction.original) : undefined)}. The listed quantity remains {editing.quantity.toString()}.</p><label className="field"><span className="field-label">Price in base units</span><input autoFocus inputMode="numeric" pattern="[0-9]+" min="1" value={editPrice} onChange={(event) => setEditPrice(event.target.value)} /></label><div className="marketplace-edit-dialog-actions"><button type="button" onClick={() => setEditing(null)} disabled={loading || transaction.busy || Boolean(transaction.hash)}>Cancel</button><button type="button" className="primary-button" onClick={() => void updateListing(editing)} disabled={loading || transaction.busy || Boolean(transaction.hash)}>{loading ? "Awaiting wallet…" : "Save price"}</button></div></section></div>}
    <MarketTransactionStatus {...transaction} />
    {ownerOnly && <LegacyRequestRecovery />}
    {ownerOnly && <section className="marketplace-listings">
      {pendingListings.length > 0 && renderSection("Pending Instant Sell", "Seller-owned escrow", pendingListings, "No pending Instant Sell listings.")}
      {renderSection("Your direct listings", "P2P orderbook", p2pListings, routes.embedded ? "You have no open direct listings. Open Sell / List to create one." : "You have no open direct listings. Select an asset in Portfolio to create one.")}
    </section>}
  </div>;

}
