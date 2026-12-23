import Link from "next/link";
import { networkNotice } from "@/lib/cardano-network";

export default function PlatformFooter() {
  return <footer>
    <span>CSWAP RWA - Catalyst</span>
    <span>{networkNotice}</span>
    <div>
      <Link href="/protocol">Protocol status</Link>
      <Link href="/asset-registry">Approved assets</Link>
      <Link href="/vault">Vault activity</Link>
      <Link href="/catalyst-closeout">Catalyst closeout</Link>
    </div>
  </footer>;
}
