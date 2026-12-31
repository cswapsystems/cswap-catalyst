import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { formatAda } from "@/lib/ada";
import { adaUnit } from "@/lib/cardano-network";
import { assetDisplayName } from "@/lib/asset-display-name";
import { marketUnit, type MarketAsset } from "@/lib/marketplace";
import type { Listing } from "./marketplace-workbench";
import { assetDetailHref, defaultCatalystRoutes, type MarketRouteMap } from "@/lib/rwa-routes";
import styles from "./market-catalog.module.css";

const paths = {
  search: "M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  list: "M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12",
  refresh: "M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 16.5 0M20 15a8.5 8.5 0 0 1-16.5 0",
  plus: "M12 4v16M4 12h16",
  tag: "M3 3h9l10 10-9 9L3 12ZM8 8h.1",
  arrow: "M6 18 18 6M6 6h12v12",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v6m0-10v.2",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

function Storefront() {
  return <svg className={styles.store} viewBox="0 0 180 112" aria-hidden="true" fill="none" strokeLinejoin="round" strokeWidth="1.6">
    <ellipse cx="90" cy="95" rx="73" ry="7" fill="#65ff8a" opacity=".08"/>
    <path d="M44 43h92v50H44z" fill="#152b20" stroke="#62b77c"/>
    <path d="M57 58h34v23H57zM102 58h21v35h-21z" fill="#0b1610" stroke="#78da96"/>
    <path d="M63 73l9-9m-5 12 12-12m29 10v5M38 94h104" stroke="#65c582" strokeLinecap="round"/>
    <path d="M50 19h80l12 21H38z" fill="#275138" stroke="#76ea97"/>
    {[0,1,2,3,4].map(i => <path key={i} d={`M${50+i*16} 19h16L${38+(i+1)*20.8} 40v3a10.4 10.4 0 0 1-20.8 0v-3z`} fill={i%2 ? "#29563b" : "#89f79e"} stroke="#90f9a8"/>)}
    <path d="M25 55v12m-6-6h12M145 9v12m-6-6h12M155 67v8m-4-4h8" stroke="#96ffaf" strokeLinecap="round"/>
  </svg>;
}

type Props = {
  listings: Listing[];
  names: Record<string, string>;
  thumbnails: Record<string, string>;
  loading: boolean;
  error: string;
  refresh: () => void;
  renderActions: (listing: Listing) => ReactNode;
  purchaseState: (listing: Listing) => { buying: boolean; purchaseSubmitted: boolean; purchaseConfirmed: boolean };
  routes?: MarketRouteMap;
};
const filters = [["all", "All listings"], ["direct", "P2P"], ["pool", "Pool inventory"]] as const;

export default function MarketCatalog({ listings, names, thumbnails, loading, error, refresh, renderActions, purchaseState, routes = defaultCatalystRoutes }: Props) {
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("all");
  const [sort, setSort] = useState("default");
  const [list, setList] = useState(false);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  async function copyValue(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((current) => current === key ? null : current), 1600);
    } catch { /* Clipboard may be unavailable in restricted contexts. */ }
  }
  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q")?.trim();
    if (initial) setQuery(initial);
  }, []);
  const needle = query.trim().toLowerCase();
  function label(asset: MarketAsset, original?: MarketAsset) {
    let fallback = "Unnamed asset";
    try {
      const bytes = Uint8Array.from(asset.assetName.match(/../g) ?? [], pair => parseInt(pair, 16));
      fallback = new TextDecoder("utf-8", { fatal: true }).decode(bytes) || fallback;
    } catch { fallback = "Binary asset"; }
    return assetDisplayName(marketUnit(asset), fallback, names, original && marketUnit(original));
  }
  const results = listings.filter(item => (source === "all" || source === item.settlement) &&
    (!needle || [label(item.rwa, item.fraction?.original), marketUnit(item.rwa), item.seller,
      item.fraction && label(item.fraction.original)].some(value => value?.toLowerCase().includes(needle))));
  if (sort !== "default") results.sort((a, b) => {
    if (sort === "name") return label(a.rwa, a.fraction?.original).localeCompare(label(b.rwa, b.fraction?.original));
    // Only compare prices within the same currency. ADA comes first.
    const group = (a.priceAsset.policyId ? marketUnit(a.priceAsset) : "").localeCompare(b.priceAsset.policyId ? marketUnit(b.priceAsset) : "");
    return group || (a.price === b.price ? 0 : (a.price < b.price ? -1 : 1) * (sort === "low" ? 1 : -1));
  });

  return <section className={styles.catalog} aria-labelledby="market-title">
    <div className={styles.heading}>
      <div><h1 id="market-title">Marketplace</h1><p>Discover real-world assets and fractional tokens.</p></div>
      <div className={styles.links}>
        <Link href={routes.orders}><Icon name="tag" />My listings</Link>
        <Link href={routes.sell}><Icon name="plus" />List an asset</Link>
      </div>
    </div>
    <div className={styles.controls}>
      <label className={styles.search}><Icon name="search" /><input aria-label="Search listings" type="search" placeholder="Search by asset name, ID or seller" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <select aria-label="Sort listings" value={sort} onChange={e => setSort(e.target.value)}>
        <option value="default">Default order</option><option value="low">Price low to high</option>
        <option value="high">Price high to low</option><option value="name">Name A–Z</option>
      </select>
      <div className={styles.views} role="group" aria-label="Listing layout">
        {(["grid","list"] as const).map((mode,i) => <button key={mode} aria-label={i ? "List view" : "Grid view"} aria-pressed={list === Boolean(i)} onClick={() => setList(Boolean(i))}><Icon name={mode}/></button>)}
      </div>
      <button className={styles.refresh} aria-label="Refresh listings" title="Refresh listings" onClick={refresh} disabled={loading}><Icon name="refresh" /></button>
    </div>
    <div className={styles.sources} role="group" aria-label="Listing source">
      {filters.map(([value,title]) => <button key={value} aria-pressed={source === value} onClick={() => setSource(value)}>{title}</button>)}
      <span role="status">{loading ? "Refreshing…" : error ? "" : results.length + (results.length === 1 ? " listing" : " listings")}</span>
    </div>
    {error || !results.length ? <div className={styles.empty} role={error ? "alert" : "status"}>
      {loading ? <p>Loading listings…</p> : <>
        <Storefront />
        <h2>{error ? "Listings are unavailable" : source === "pool" && !needle && listings.length ? "No pool inventory listed" : listings.length ? "No matching listings" : "No listings yet"}</h2>
        <p>{error ? "We couldn’t load the marketplace. Try refreshing in a moment." : source === "pool" && !needle && listings.length ? "Assets acquired through Instant Sell appear here once listed by the shared pool." : listings.length ? "Try another search or show all listings." : "Choose an asset in your portfolio to list it for sale."}</p>
        {error ? <button onClick={refresh}>Try again</button> : listings.length ? <button onClick={() => {setQuery(""); setSource("all");}}>Clear filters</button> : <Link href={routes.sell}>{routes.embedded ? "Sell / list an asset" : "Open portfolio"} <Icon name="arrow"/></Link>}
      </>}
    </div> : <div className={list ? styles.rows : styles.grid} aria-busy={loading}>
      {results.map(item => {
        const id = marketUnit(item.rwa);
        const original = item.fraction?.original;
        const name = label(item.rwa, original);
        const src = thumbnails[id] || (original && thumbnails[marketUnit(original)]);
        const href = assetDetailHref(routes, marketUnit(original ?? item.rwa));
        const { buying, purchaseSubmitted, purchaseConfirmed } = purchaseState(item);
        const pending = buying || purchaseSubmitted;
        return <article key={item.id} className={styles.card} aria-busy={pending}>
          <Link href={href} className={styles.art} aria-label={"Inspect " + name}>
            {src && !failed.has(src) ? <Image src={src} alt="" width={480} height={350} unoptimized onError={() => setFailed(prev => new Set(prev).add(src))} /> :
              <span className={styles.monogram} style={{ backgroundColor: "hsl(" + parseInt(id.slice(0,4),16)%360 + " 38% 20%)" }}>{name.slice(0,2).toUpperCase()}</span>}
          </Link>
          <div className={styles.details}>
            <span className={styles.source}>{item.settlement === "pool" ? "Pool inventory" : "P2P"} · {item.quantity.toLocaleString("en-US")} {item.quantity === BigInt(1) ? "unit" : "units"}</span>
            <h2><Link href={href}>{name} <Icon name="arrow"/></Link></h2>
            {original && <small>Fraction of {label(original)} · {item.fraction?.totalFractions.toString()} total</small>}
            <details><summary>Asset details</summary><small>Asset ID</small><div className={styles.detailRow}><code>{id}</code><button type="button" className={styles.copyButton} onClick={() => void copyValue(item.id + ":id", id)}>{copiedKey === item.id + ":id" ? "Copied" : "Copy"}</button></div><small>Seller</small><div className={styles.detailRow}><code>{item.seller}</code><button type="button" className={styles.copyButton} onClick={() => void copyValue(item.id + ":seller", item.seller)}>{copiedKey === item.id + ":seller" ? "Copied" : "Copy"}</button></div>
              {item.priceAsset.policyId && <><small>Payment asset</small><div className={styles.detailRow}><code>{marketUnit(item.priceAsset)}</code><button type="button" className={styles.copyButton} onClick={() => void copyValue(item.id + ":pay", marketUnit(item.priceAsset))}>{copiedKey === item.id + ":pay" ? "Copied" : "Copy"}</button></div></>}
              <Link href={href}>Metadata &amp; attestation ↗</Link></details>
          </div>
          <div className={styles.purchase}>
            <div><small>Total price</small><strong>{item.priceAsset.policyId ? item.price.toString() : formatAda(item.price)} {item.priceAsset.policyId ? label(item.priceAsset) + " (base units)" : adaUnit}</strong></div>
            <div className={styles.actions}>{renderActions(item)}</div>
          </div>
          {(pending || purchaseConfirmed) && <strong className={styles.state} role="status">{purchaseConfirmed ? "Purchased" : purchaseSubmitted ? "Awaiting confirmation" : "Awaiting wallet"}</strong>}
        </article>;
      })}
    </div>}
    <p className={styles.notice}><Icon name="info" />Review the asset ID, documents and issuer terms before buying. For newly issued assets, the issuer’s off-chain register is the legal ownership record.</p>
  </section>;
}
