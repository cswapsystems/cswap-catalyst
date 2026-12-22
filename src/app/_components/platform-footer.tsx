import Link from "next/link";

const networkNotice = process.env.NEXT_PUBLIC_CARDANO_NETWORK === "mainnet"
  ? "Mainnet · Real assets"
  : "Preprod testnet · Test assets only";

export default function PlatformFooter() {
  return <footer>
    <span>CSWAP RWA - Catalyst</span>
    <span>{networkNotice}</span>
    <div>
      <Link href="/protocol">Protocol status</Link>
      <Link href="/asset-registry">Approved assets</Link>
      <Link href="/vault">Vault activity</Link>
    </div>
  </footer>;
}
