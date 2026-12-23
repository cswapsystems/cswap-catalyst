import type { Metadata } from "next";
import Link from "next/link";
import PlatformFooter from "../_components/platform-footer";
import PlatformHeader from "../_components/platform-header";
import styles from "./closeout.module.css";

export const metadata: Metadata = {
  title: "Project Catalyst Closeout (#1300075) · CSWAP RWA - Catalyst",
  description:
    "Project Catalyst Fund 13 Proposal #1300075 Final Milestone 6 closeout videos, Apache 2.0 Plutus V3 smart contracts, and verified Cardano Mainnet proof transactions.",
};

const VIDEO_1_URL = "https://d10uvxr85iwg2l.cloudfront.net/assets/closeout/cswap-catalyst-video-1-mainnet-demo.webm";
const VIDEO_2_URL = "https://d10uvxr85iwg2l.cloudfront.net/assets/closeout/cswap-catalyst-video-2-onchain-and-tests.webm";

const KEY_PROOFS = [
  {
    category: "Contract Bootstrap",
    detail: "Marketplace Pool, Asset Registry, 4 Reference Scripts & DEX Factory",
    tx: "aa18e880a5cf52e5709e25718d5b8d686ae6100daeda150bb5fb0424d85b20db",
    secondary: "fe0e14382cd68e95c36060fd6757b9657df42f6a64f451a414bbfe49b74c883e",
  },
  {
    category: "Category 1 · Collectible",
    detail: "CSWAP-RWA-001 Mint → Fractionalize (1,000) → 100% Burn Combine",
    tx: "82bea682406a327718f8da13beda2b149654b8d4ebdf0a9d26f0ea89995e246b",
    secondary: "ca52f558f99884492e39364058af50350a2b0465cbdd0e271bbae2562922d60e",
  },
  {
    category: "Category 2 · Real Estate",
    detail: "CSWAP-RE-002 Mint → Fractionalize (1,000) → 100% Burn Combine",
    tx: "44b1c71d0c07e7f527ee1664aa904b6b49fe1714fa077f6f177cede2dde226eb",
    secondary: "22e840ef7c6d1a1755f6b2b5b536d0a6ea637ee9b139125941f5aa8526d5f80c",
  },
  {
    category: "Marketplace P2P",
    detail: "3 Live Listings, Reference-Script Cancel & Live 5 ADA P2P Buy",
    tx: "52b10e596bf166e15afa82057713f69cc5887d7230b5576ff71efd2b78e5a6ee",
    secondary: "05a823956a1d8ea379aedf63f0354838a037dd5275d494e561471840b798d9d7",
  },
  {
    category: "Shared Reserve Pool LP",
    detail: "Add Liquidity (+25 ADA) & Remove Liquidity (-5M LP; 40M LP active)",
    tx: "c3df3af7fe1400e6a68f0598a3de85f44788ba2c493e2f783d61f1d21b82b7e5",
    secondary: "61d5176eca04288407d91557370ed9a31bd4c8cb19dfff8991455ce1f88cb356",
  },
  {
    category: "Instant Sell & Pool Inventory",
    detail: "Admin Quote (5/8 ADA), Seller Escrow & Batcher Acquisition (live Pool Inventory @ 8 ADA)",
    tx: "d56f957ef3bdbde1bf26827ae16be249a5992495d8aaf7e935087838332e783b",
    secondary: "66f2a66032cc64f015817f85276b0fb3ad8ff5592993f9cc584266fc9a081a06",
  },
  {
    category: "DEX AMM Pools & Swap",
    detail: "Finalize Pool #0 & Pool #1 + Live Swap (1 ADA → 45 CSWAP-RE-001-F)",
    tx: "28fed1750898d94ce3f489887dcaa11d1cb542156e39402657e1597342278ad9",
    secondary: "6ed45363e1423ee16ccbd0be65e31d82aa0181a563df8b18d6e8aed6c0ed3806",
  },
  {
    category: "DEX AMM Liquidity",
    detail: "Add Liquidity (+2.2 ADA + 91 RE-F) & Remove Liquidity (-7,071 LP)",
    tx: "c7ff91733cef75a82b0123d4bc340a166dcf052930c790eb265fee38b723ea9d",
    secondary: "ba76cff10ece1c9882e18b7c00aa60e7b8a720ecaaa2e6215b40b3f7e0ad17b0",
  },
];

function shortTx(hash: string) {
  return `${hash.slice(0, 12)}…${hash.slice(-8)}`;
}

export default function CatalystCloseoutPage() {
  return (
    <div className="platform-shell">
      <PlatformHeader />
      <main id="main-content" tabIndex={-1} className="page-main">
        <section className="hero">
          <div>
            <span className="eyebrow">Project Catalyst Fund 13 · Proposal #1300075 · Final Milestone 6</span>
            <h1>CSWAP: Real World Asset Expansion — Closeout Showcase</h1>
            <p>
              Self-hosted 1080p walkthrough videos, open-source Apache 2.0 Plutus V3 smart contracts, and live Cardano
              Mainnet on-chain proof for Milestone 6 (Solution Delivery).
            </p>
          </div>
        </section>

        <div className={styles.wrap}>
          <div className={styles.notice} role="note">
            <strong>Mainnet Production URLs (Per Statement of Milestones)</strong>
            <p>
              Legacy contracts on <code>cswap.market</code> and <code>cswap.trade</code> are incompatible with the new
              Plutus V3 RWA validators built for this proposal. Production Mainnet RWA Minting, Fractionalization,
              Marketplace, Shared Reserve Pool, and Fraction AMM DEX are live directly on this application, with
              integration into <code>cswap.market</code> and <code>cswap.trade</code> planned as a follow-on step.
            </p>
          </div>

          <section className={styles.videoGrid} aria-label="Closeout walkthrough videos">
            <article className={styles.videoCard}>
              <div className={styles.videoHead}>
                <div>
                  <span className="section-kicker">Video 1 of 2 · 1080p HD</span>
                  <h2>Live Cardano Mainnet Platform Demo</h2>
                </div>
                <span className={styles.duration}>02:58</span>
              </div>
              <video className={styles.player} controls preload="metadata" playsInline>
                <source src={VIDEO_1_URL} type="video/webm" />
                Your browser does not support embedded WebM playback. Use the direct video link below.
              </video>
              <p className={styles.summary}>
                Live walkthrough of the production Mainnet Marketplace (3 active P2P listings), documented CIDv1 asset
                details, CIP-25 RWA minting form, 2 live Plutus V3 vaults, full-burn combine UI, 2 live AMM DEX pools,
                Asset Registry (v3), and public Protocol Statistics.
              </p>
              <ul className={styles.chapters}>
                <li><code>00:07</code><span>Live Mainnet Marketplace — 3 active P2P listings with artwork</span></li>
                <li><code>00:26</code><span>Documented RWA detail page — S3 CIDv1 image, lightbox, PDF proof &amp; v2 manifest</span></li>
                <li><code>00:52</code><span>CIP-25 RWA issuance form — Real Estate &amp; Collectibles schema</span></li>
                <li><code>01:10</code><span>Fraction Vault &amp; Combine — 2 live Mainnet vaults + full-burn redemption</span></li>
                <li><code>02:01</code><span>Fraction AMM DEX — 2 live Mainnet pools &amp; Swap workbench</span></li>
                <li><code>02:27</code><span>On-Chain Asset Registry (v3) &amp; live Protocol Statistics</span></li>
              </ul>
              <div className={styles.actions}>
                <a className="primary-button" href={VIDEO_1_URL} target="_blank" rel="noreferrer">
                  Open / Download Video 1 (.webm) ↗
                </a>
              </div>
            </article>

            <article className={styles.videoCard}>
              <div className={styles.videoHead}>
                <div>
                  <span className="section-kicker">Video 2 of 2 · 1080p HD</span>
                  <h2>Smart Contracts, Mainnet Proof &amp; Verification</h2>
                </div>
                <span className={styles.duration}>01:41</span>
              </div>
              <video className={styles.player} controls preload="metadata" playsInline>
                <source src={VIDEO_2_URL} type="video/webm" />
                Your browser does not support embedded WebM playback. Use the direct video link below.
              </video>
              <p className={styles.summary}>
                Technical audit of all 17 active Plutus V3 validators (Aiken v1.1.21), 3-key Mainnet governance
                separation, all 27 confirmed Cardano Mainnet transactions (including Add/Remove Liquidity on both pools
                and 2-category Reverse Fractionalization), live CLI checks, 122/122 passing tests, and the Apache 2.0
                GitHub repository.
              </p>
              <ul className={styles.chapters}>
                <li><code>00:07</code><span>17 active Plutus V3 validator hashes &amp; distinct Admin/Batcher/Treasury roles</span></li>
                <li><code>00:30</code><span>6 Mainnet contract addresses &amp; 27 confirmed lifecycle transactions</span></li>
                <li><code>00:54</code><span>Live CLI Mainnet verification &amp; 122/122 automated test pass</span></li>
                <li><code>01:11</code><span>Open-source GitHub repo with Apache 2.0 license &amp; manifests</span></li>
              </ul>
              <div className={styles.actions}>
                <a className="primary-button" href={VIDEO_2_URL} target="_blank" rel="noreferrer">
                  Open / Download Video 2 (.webm) ↗
                </a>
              </div>
            </article>
          </section>

          <section className={styles.proofCard}>
            <div>
              <span className="section-kicker">Direct reviewer navigation</span>
              <h2>Explore Live Mainnet Modules &amp; Open-Source Deliverables</h2>
            </div>
            <div className={styles.linkGrid}>
              <Link className={styles.linkTile} href="/marketplace">
                <strong>Mainnet Marketplace ↗</strong>
                <span>4 active listings (3 P2P + 1 Pool Inventory)</span>
              </Link>
              <Link className={styles.linkTile} href="/dex/pools">
                <strong>Mainnet DEX Pools ↗</strong>
                <span>2 live constant-product AMM pools</span>
              </Link>
              <Link className={styles.linkTile} href="/vault">
                <strong>Mainnet Fraction Vault ↗</strong>
                <span>2 live Plutus V3 vaults (Real Estate &amp; Watch)</span>
              </Link>
              <Link className={styles.linkTile} href="/protocol">
                <strong>Live Protocol Statistics ↗</strong>
                <span>Shared Reserve Pool, DEX &amp; Registry</span>
              </Link>
              <a
                className={styles.linkTile}
                href="https://github.com/cswapsystems/cswap-catalyst/blob/main/docs/CATALYST_FINAL_COMPLETION_REPORT.md"
                target="_blank"
                rel="noreferrer"
              >
                <strong>Final Completion Report ↗</strong>
                <span>Full Milestone 6 report &amp; compliance matrix</span>
              </a>
              <a
                className={styles.linkTile}
                href="https://github.com/cswapsystems/cswap-catalyst/blob/main/LICENSE"
                target="_blank"
                rel="noreferrer"
              >
                <strong>Apache 2.0 License ↗</strong>
                <span>17 open-source Plutus V3 Aiken validators</span>
              </a>
            </div>
          </section>

          <section className={styles.proofCard}>
            <div>
              <span className="section-kicker">Cardanoscan on-chain evidence</span>
              <h2>Key Confirmed Cardano Mainnet Transactions</h2>
            </div>
            <div className={styles.txTableWrap}>
              <table className={styles.txTable}>
                <thead>
                  <tr>
                    <th>Area</th>
                    <th>Verified Mainnet Operation</th>
                    <th>Cardanoscan Proof Tx(s)</th>
                  </tr>
                </thead>
                <tbody>
                  {KEY_PROOFS.map((row) => (
                    <tr key={row.tx}>
                      <td><strong>{row.category}</strong></td>
                      <td>{row.detail}</td>
                      <td>
                        <a href={`https://cardanoscan.io/transaction/${row.tx}`} target="_blank" rel="noreferrer">
                          {shortTx(row.tx)}
                        </a>
                        {row.secondary && (
                          <>
                            {" · "}
                            <a href={`https://cardanoscan.io/transaction/${row.secondary}`} target="_blank" rel="noreferrer">
                              {shortTx(row.secondary)}
                            </a>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
      <PlatformFooter />
    </div>
  );
}
