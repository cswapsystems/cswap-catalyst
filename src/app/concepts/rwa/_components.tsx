import Link from "next/link";

export const conceptRoot = "/concepts/rwa";

export const conceptAssets = [
  { name: "Harbor House No. 12", category: "Property", place: "Cebu, Philippines", symbol: "HH12", price: "2,450", unit: "ADA", status: "Available", art: "house", fraction: "Whole asset", seller: "Issuer direct" },
  { name: "Solstice Chronograph", category: "Collectible", place: "Zurich, Switzerland", symbol: "SOLC", price: "385", unit: "ADA", status: "Available", art: "watch", fraction: "1 of 100 shares", seller: "Peer listing" },
  { name: "Atelier Blue Study", category: "Collectible", place: "Paris, France", symbol: "ATBL", price: "120", unit: "ADA", status: "Available", art: "art", fraction: "1 of 50 shares", seller: "Peer listing" },
] as const;

export function ConceptShell({ active, children }: { active: "overview" | "create" | "list" | "trade"; children: React.ReactNode }) {
  const links = [
    { href: conceptRoot, label: "Overview", id: "overview" },
    { href: `${conceptRoot}/create`, label: "Create", id: "create" },
    { href: `${conceptRoot}/list`, label: "List", id: "list" },
    { href: `${conceptRoot}/trade`, label: "Explore & trade", id: "trade" },
  ] as const;
  return <>
    <header className="rc-header"><div className="rc-header-inner"><Link className="rc-brand" href={conceptRoot}><span className="rc-brand-mark">C</span><span>CSWAP <b>STUDIO</b></span></Link><nav className="rc-nav" aria-label="Marketplace concept pages">{links.map((link) => <Link key={link.id} href={link.href} aria-current={active === link.id ? "page" : undefined} className={active === link.id ? "rc-active" : ""}>{link.label}</Link>)}</nav><Link className="rc-back" href="/marketplace">Back to app <span aria-hidden="true">↗</span></Link></div></header>
    <div className="rc-banner"><span>DESIGN EXPLORATION</span><span>Illustrative data · no wallet actions or transactions</span></div>
    <main id="main-content" className="rc-main">{children}</main>
    <footer className="rc-footer"><span>CSWAP Marketplace concepts</span><span>Preview only · <Link href="/marketplace">Return to current Marketplace</Link></span></footer>
  </>;
}

export function ConceptEyebrow({ children }: { children: React.ReactNode }) { return <span className="rc-eyebrow"><i />{children}</span>; }

export function ConceptCard({ asset, compact = false }: { asset: (typeof conceptAssets)[number]; compact?: boolean }) {
  return <article className={`rc-asset-card${compact ? " rc-card-compact" : ""}`}><div className={`rc-art rc-art-${asset.art}`}><span className="rc-art-orbit" /><span className="rc-art-symbol">{asset.art === "house" ? "⌂" : asset.art === "watch" ? "◉" : "✦"}</span><span className="rc-art-index">{asset.symbol}</span></div><div className="rc-asset-copy"><div className="rc-card-meta"><span>{asset.category}</span><span>{asset.fraction}</span></div><h3>{asset.name}</h3><p>{asset.place}</p><div className="rc-card-bottom"><div><small>Asking price</small><strong>{asset.price} <em>{asset.unit}</em></strong></div><Link href={`${conceptRoot}/trade#asset-detail`} className="rc-card-arrow" aria-label={`View ${asset.name}`}>↗</Link></div></div></article>;
}
