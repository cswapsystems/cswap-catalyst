"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { lucidNetwork, mainnet } from "@/lib/cardano-network";
import { cswapTradeBaseUrl, embeddedRwaRoutes } from "@/lib/rwa-routes";
import CardanoWalletButton from "../../_components/cardano-wallet";

const tradeBase = cswapTradeBaseUrl();

const tradeNavItems = [
  { id: "marketplace", href: `${tradeBase}/`, label: "MARKETPLACE", mobileLabel: "Market", external: false, sameApp: false, isNew: false },
  { id: "staking", href: `${tradeBase}/staking`, label: "STAKING", mobileLabel: "Staking", external: false, sameApp: false, isNew: false },
  { id: "portal", href: `${tradeBase}/portal`, label: "PORTAL", mobileLabel: "Portal", external: false, sameApp: false, isNew: false },
  { id: "sale", href: `${tradeBase}/nftsale`, label: "SALE", mobileLabel: "Sale", external: false, sameApp: false, isNew: false },
  { id: "rwa", href: "/rwa", label: "REAL WORLD ASSETS", mobileLabel: "RWA", external: false, sameApp: true, isNew: true },
  { id: "dex", href: "https://cswap.trade", label: "DEX", mobileLabel: "DEX", external: true, sameApp: false, isNew: false },
] as const;

const rwaSubNav = [
  { href: "/rwa", label: "Buy Marketplace" },
  { href: "/rwa/sell", label: "Sell / List" },
  { href: "/rwa/orders", label: "My Listings & Requests" },
] as const;

function MobileIcon({ id }: { id: string }) {
  const paths: Record<string, string> = {
    marketplace: "M3 9l1.5-5h15L21 9M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9M9 20v-6h6v6",
    staking: "M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z",
    portal: "M5 20V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v15M14 12h.01M3 20h18",
    sale: "M3 10V4a1 1 0 0 1 1-1h6l10 10-7 7L3 10zM7.5 7.5h.01",
    rwa: "M3 10h18M5 10v8M10 10v8M14 10v8M19 10v8M3 18h18M12 3l9 5H3l9-5z",
    dex: "M7 16l-4-4 4-4M3 12h18M17 8l4 4-4 4",
  };
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[id] ?? paths.rwa} />
    </svg>
  );
}

export default function RwaEmbeddedHeader() {
  const pathname = usePathname() || "/rwa";
  const [menuOpen, setMenuOpen] = useState(false);
  const normalized = pathname.replace(/\/+$/, "") || "/rwa";

  function isSubNavActive(href: string) {
    if (href === "/rwa") return normalized === "/rwa" || normalized === "/rwa/assets";
    return normalized === href;
  }

  return (
    <>
      <header className="rwa-cswap-header">
        <div className="rwa-cswap-bar">
          <div className="rwa-cswap-brand-group">
            <a href={`${tradeBase}/`} className="rwa-cswap-brand" aria-label="CSWAP home">
              <span className="rwa-cswap-logo" aria-hidden="true">
                <span className="brand-mark"><i /><i /><i /></span>
              </span>
              <span>CSWAP</span>
            </a>
            <span className="rwa-cswap-divider" aria-hidden="true" />
          </div>

          <nav className="rwa-cswap-nav" aria-label="CSWAP sections">
            {tradeNavItems.map((item) => {
              const cls = [item.id === "rwa" ? "active" : "", item.isNew && item.id !== "rwa" ? "is-new" : ""].filter(Boolean).join(" ");
              if (item.sameApp) {
                return (
                  <Link key={item.id} href={item.href} className={cls} aria-current="page">
                    {item.label}
                    {item.isNew && <span className="rwa-new-pill">NEW</span>}
                  </Link>
                );
              }
              return (
                <a
                  key={item.id}
                  href={item.href}
                  className={cls || undefined}
                  target={item.external ? "_blank" : undefined}
                  rel={item.external ? "noreferrer" : undefined}
                >
                  {item.label}
                  {item.isNew && <span className="rwa-new-pill">NEW</span>}
                </a>
              );
            })}
          </nav>

          <div className="rwa-cswap-controls">
            <CardanoWalletButton embedded />
            <button
              type="button"
              className="rwa-menu-toggle"
              aria-label="Toggle navigation menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>

        <div className={menuOpen ? "rwa-mobile-drawer open" : "rwa-mobile-drawer"} aria-label="Mobile navigation">
          {tradeNavItems.map((item) =>
            item.sameApp ? (
              <Link key={item.id} href={item.href} className="active" onClick={() => setMenuOpen(false)}>
                <span>{item.label}</span>
                {item.isNew && <span className="rwa-new-pill">NEW</span>}
              </Link>
            ) : (
              <a
                key={item.id}
                href={item.href}
                target={item.external ? "_blank" : undefined}
                rel={item.external ? "noreferrer" : undefined}
                onClick={() => setMenuOpen(false)}
              >
                <span>{item.label}</span>
                {item.isNew && <span className="rwa-new-pill">NEW</span>}
              </a>
            )
          )}
        </div>
      </header>

      <div className="rwa-subbar">
        <nav className="rwa-subnav-links" aria-label="Real World Assets Marketplace">
          <span className="rwa-subnav-label">Real World Assets</span>
          {rwaSubNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={isSubNavActive(item.href) ? "active" : ""}
              aria-current={isSubNavActive(item.href) ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="rwa-subbar-meta">
          <a
            href={embeddedRwaRoutes.catalystHome}
            target="_blank"
            rel="noreferrer"
            className="rwa-catalyst-cta"
          >
            Explore Full Catalyst Platform ↗
          </a>
          <span className="app-network-label">
            <i aria-hidden="true" />
            {lucidNetwork}
            {!mainnet && <span> · Testnet</span>}
          </span>
        </div>
      </div>

      <nav className="rwa-mobile-bar" aria-label="Mobile quick navigation">
        {tradeNavItems.map((item) =>
          item.sameApp ? (
            <Link key={item.id} href={item.href} className="active" aria-label={item.label}>
              <MobileIcon id={item.id} />
              <span>{item.mobileLabel}</span>
            </Link>
          ) : (
            <a
              key={item.id}
              href={item.href}
              className={item.isNew ? "is-new" : undefined}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noreferrer" : undefined}
              aria-label={item.label}
            >
              <MobileIcon id={item.id} />
              <span>{item.mobileLabel}</span>
            </a>
          )
        )}
      </nav>
    </>
  );
}
