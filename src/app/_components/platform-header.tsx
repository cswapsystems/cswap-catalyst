"use client";
import { lucidNetwork, mainnet, networkNotice } from "@/lib/cardano-network";

import Link from "next/link";
import { usePathname } from "next/navigation";
import CardanoWalletButton from "./cardano-wallet";
import HeaderDisclosure from "./header-disclosure";
import { navigationForPath, primaryNavigation } from "@/lib/navigation";
import { useWallet } from "./wallet-context";

export default function PlatformHeader() {
  const pathname = usePathname();
  const { operatorAccess } = useWallet();
  const canOperate = operatorAccess === "allowed";
  const navigation = navigationForPath(pathname);
  const { path, primary } = navigation;
  const section = navigation.section?.label === "Operations" && !canOperate ? null : navigation.section;

  return <><header className="app-header">
    <Link href="/marketplace" className="app-brand" aria-label="CSWAP RWA - Catalyst marketplace"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span><span>CSWAP<span className="app-brand-suffix"> RWA - Catalyst</span></span></Link>
    <nav className="app-primary-nav" aria-label="Main navigation">
      {primaryNavigation.map(({ href, label }) => <Link key={href} href={href} className={primary === href ? "active" : ""} aria-current={path === href ? "page" : primary === href ? "location" : undefined}>{label}</Link>)}
    </nav>
    <div className="app-header-actions">
      <HeaderDisclosure label="More" active={section?.primary === null}>
        <span className="header-menu-label">Protocol information</span>
        <Link href="/protocol" aria-current={path === "/protocol" ? "page" : undefined}>Protocol overview<small>Public deployment statistics</small></Link>
        <Link href="/asset-registry" aria-current={path === "/asset-registry" ? "page" : undefined}>Approved assets<small>Check registry admission</small></Link>
        <Link href="/vault" aria-current={path === "/vault" ? "page" : undefined}>Vault activity<small>Inspect assets held in custody</small></Link>
        <Link href="/catalyst-closeout" aria-current={path === "/catalyst-closeout" ? "page" : undefined}>Catalyst closeout<small>Completion report, videos &amp; proofs</small></Link>
        <div className="header-menu-divider" />
        {canOperate ? <Link href="/team" aria-current={path === "/team" ? "page" : undefined}>Operator console<small>Approvals, pricing and pool controls</small></Link> : <div className="header-menu-disabled" aria-disabled="true">Operator console<small>{operatorAccess === "checking" ? "Checking wallet access…" : "Requires an operator or Team wallet"}</small></div>}
        <p className="header-network-note"><span />{networkNotice}</p>
      </HeaderDisclosure>
      <CardanoWalletButton />
    </div>
  </header><div className="app-context-bar">
    {section ? <nav className="app-section-nav" aria-label={`${section.label} navigation`}><span className="app-section-label">{section.label}</span>{section.items.map(({ href, label }) => <Link key={href} href={href} className={path === href ? "active" : ""} aria-current={path === href ? "page" : undefined}>{label}</Link>)}</nav> : <span className="app-context-label">{navigation.section?.label === "Operations" ? path === "/registry" ? "Asset approval requests" : "Operator access" : "Real-world asset marketplace"}</span>}
    <span className="app-network-label"><i aria-hidden="true" />{lucidNetwork}{!mainnet && <span> · Testnet</span>}</span>
  </div></>;
}
