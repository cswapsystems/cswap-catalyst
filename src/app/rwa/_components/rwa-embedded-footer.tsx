import Link from "next/link";
import { networkNotice } from "@/lib/cardano-network";
import { embeddedRwaRoutes } from "@/lib/rwa-routes";

export default function RwaEmbeddedFooter() {
  return (
    <footer className="rwa-embedded-footer">
      <span>CSWAP · Real World Assets Marketplace</span>
      <span>{networkNotice}</span>
      <div>
        <Link href="/rwa">Buy Marketplace</Link>
        <Link href="/rwa/sell">Sell / List</Link>
        <Link href="/rwa/orders">My Listings</Link>
        <a href={embeddedRwaRoutes.catalystHome} target="_blank" rel="noreferrer">
          Full Catalyst Platform ↗
        </a>
      </div>
    </footer>
  );
}
