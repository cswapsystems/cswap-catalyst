# Project Catalyst Fund 13 (#1300075) — Closeout Video Voiceover Scripts

Both `1920×1080` silent HD videos have been recorded against the live **Cardano Mainnet** deployment (`https://mainnet.d1g3uigoyq3hsb.amplifyapp.com`) and live verification tooling, and are saved locally (gitignored) under `.data/closeout-videos/`:

| Video | Local File | Duration | Resolution |
| --- | --- | ---: | :---: |
| **Video 1: Live Mainnet Platform Demo** | `.data/closeout-videos/cswap-catalyst-video-1-mainnet-demo.webm` | `02:58` (`178.7s`) | `1920×1080` |
| **Video 2: Smart Contracts, Mainnet Proof & Automated Tests** | `.data/closeout-videos/cswap-catalyst-video-2-onchain-and-tests.webm` | `01:41` (`101.5s`) | `1920×1080` |

> **Recording tip:** Open the `.webm` file in **Clipchamp** (built into Windows 11), **CapCut**, **DaVinci Resolve**, or **OBS**, record your voice track while reading the timestamped cues below at a steady conversational pace (~145 words/minute), and export as `1080p MP4` (or upload `.webm` with audio directly to YouTube).

---

## Video 1 — Live Cardano Mainnet Platform Demo (`02:58`)

**Suggested YouTube Title:** `CSWAP RWA - Catalyst (Fund 13 #1300075) — Live Cardano Mainnet Platform Demo`

### `[00:00 – 00:07]` Intro Title Card
> "Hello Project Catalyst community. This is the live Cardano Mainnet demo for **CSWAP RWA - Catalyst**, Project Catalyst Fund 13 Proposal **1300075**. Every contract, vault, listing, registry entry, and AMM liquidity pool you are about to see is deployed and verifiable on Cardano Mainnet."

### `[00:07 – 00:26]` Live Mainnet Marketplace (`/marketplace`)
> "We start on the live Mainnet Marketplace, which is publicly browsable without connecting a wallet. Right now you can see three live peer-to-peer listings on our Mainnet orderbook: our commemorative Genesis collectible NFT listed at 125 ADA, 250 fractional units of Harbor View Residence Unit 01 at 50 ADA, and 200 fractional units of Chronograph Atelier Calibre 01 at 40 ADA—each displaying its live artwork, vault-backed status, and on-chain price."

### `[00:26 – 00:52]` Documented RWA Detail & CIDv1 Evidence (`/assets`)
> "Opening our Genesis collectible shows the full documented RWA detail page. You can see the green 'Approved in CSWAP Registry' badge, mint timestamp, transaction fee, and high-resolution artwork served from our persistent S3 CIDv1 gateway using standard `ipfs://` content addressing. Scrolling down, anyone can inspect the redacted Proof of Authenticity PDF and the structured `cswap.rwa-manifest/v2` JSON document committed via SHA-256 directly in the CIP-25 mint metadata."

### `[00:52 – 01:10]` Structured CIP-25 RWA Issuance (`/mint`)
> "On the Create / Mint screen, issuers select Real Estate or Collectibles to fill out category-specific provenance, valuation, and legal register disclosures, with live UTF-8 byte and character counters. Each image, PDF proof, and manifest upload is authorized with a CIP-8 wallet signature before the one-shot Plutus V3 CIP-25 NFT is minted."

### `[01:10 – 01:47]` Live Mainnet Fraction Vault (`/vault`)
> "Moving to the Fraction Vault, you can see two live Plutus V3 vault UTxOs currently securing the original Real Estate and Collectible Watch NFTs on Cardano Mainnet, locking 6 ADA in total deposit while 1,000 fractional tokens circulate for each asset. Each card decodes the 7-field inline vault datum directly from chain—showing the original NFT, fraction policy ID, total supply, owner address, and seed output reference."

### `[01:47 – 02:01]` Fractionalize & Trustless Full-Burn Combine (`/fractionalize`)
> "Under Fractionalize, owners can split an RWA NFT into fungible fractions—or switch to Combine to burn 100 percent of the fraction supply and unlock the original NFT. Prior to Mainnet launch, we removed all partial or administrator recovery overrides, making vault redemption strictly trustless."

### `[02:01 – 02:14]` Live Mainnet Fraction AMM DEX Pools (`/dex/pools`)
> "Fractional tokens are designed to trade on our constant-product Fraction AMM DEX. Here on `/dex/pools`, both Mainnet liquidity pools are live: `CSWAP-WCH-001-F / ADA` with 10 ADA and 500 fractions, and `CSWAP-RE-001-F / ADA`, now showing 11 ADA and 455 fractions following our verified live Mainnet swap."

### `[02:14 – 02:27]` Fraction AMM Swap Workbench (`/dex`)
> "On the Swap screen, users can connect any CIP-30 Cardano wallet—such as Eternl, Lace, or Yoroi—to swap between ADA and RWA fraction tokens, or add and remove liquidity with a 0.3 percent AMM fee and strict pre-sign wallet guards."

### `[02:27 – 02:37]` On-Chain Asset Registry (`/asset-registry`)
> "Next is the on-chain Asset Registry, currently at Version 3 on Mainnet with all three issuer-approved exact asset units publicly auditable."

### `[02:37 – 02:49]` Live Mainnet Protocol Statistics (`/protocol`)
> "Finally, the public Protocol Statistics dashboard aggregates live Mainnet state in one view: 3 approved registry assets, 45 ADA in the Shared Reserve Pool—with 25 ADA spendable above the 20 ADA protected reserve and 45 million LP shares—2 active DEX pools holding 21 ADA, and 2 open fraction vaults."

### `[02:49 – 02:58]` Closing Summary Card
> "Everything shown here is live today at `mainnet.d1g3uigoyq3hsb.amplifyapp.com`. In Video 2, we walk through the 17 Plutus V3 smart contracts, our 19 confirmed Mainnet transactions, and automated verification tests. Thank you."

---

## Video 2 — Smart Contracts, Mainnet On-Chain Proof & Automated Verification (`01:41`)

**Suggested YouTube Title:** `CSWAP RWA - Catalyst (Fund 13 #1300075) — Smart Contracts, Mainnet Proof & Verification`

### `[00:00 – 00:07]` Intro Title Card
> "Welcome to Video 2 of our Project Catalyst Fund 13 Proposal **1300075** closeout. In this technical walkthrough, we review our 17 Apache 2.0 Plutus V3 smart contracts, governance separation, 27 confirmed Cardano Mainnet transactions, and automated verification suite."

### `[00:07 – 00:30]` 17 Active Plutus V3 Validators & Key Separation
> "All three Aiken contract suites—`minter`, `marketplace`, and `dex`—are compiled to Plutus V3 using Aiken v1.1.21, totaling 17 active validators. Key security properties enforced directly on-chain include full-burn-only vault redemption with no admin override, double-satisfaction protection on direct orderbook listings, burn-capable pool closure, and strict key separation across three distinct Mainnet wallets: Admin, Batcher, and Treasury."

### `[00:30 – 00:54]` Live Mainnet Contracts & 27 Confirmed Transactions
> "Here are all six core Mainnet script addresses alongside our 27 confirmed Mainnet transactions proving every Milestone 6 requirement end-to-end: Marketplace, Registry, and DEX bootstrap with four reference scripts; full Mint, Fractionalize, and 100%-burn Reverse Fractionalization across two distinct asset categories—Collectibles and Real Estate; live Marketplace P2P Listing, Cancel, and Buy settlement; both Add Liquidity and Remove Liquidity on the RWA Shared Reserve Pool; Asset Registry versions 1 through 3; and three-stage DEX pool bootstrap, live AMM Swap, Add Liquidity, and Remove Liquidity on our live Mainnet DEX pools."

### `[00:54 – 01:11]` Live CLI Verification & `122/122` Automated Tests
> "Here is live verification output captured directly against Cardano Mainnet and our local Plutus V3 emulator: `marketplace:mainnet status` confirms `compatible: true`, 42.22 ADA remaining active cash, 40 million LP shares, and all four reference scripts; `dex:mainnet verify-deployment` confirms `verified: true` with two active AMM pools; `wallets:mainnet:check` validates three distinct Mainnet payment keys; and our automated test suite passes **122 out of 122 tests** with zero failures—complemented by Preprod adversarial suites that rejected 19 out of 19 simulated on-chain attacks."

### `[01:11 – 01:31]` Open-Source GitHub Repository (Apache 2.0)
> "All Aiken smart contracts, Plutus V3 blueprints, committed Mainnet and Preprod deployment manifests, deployment CLIs, and technical documentation are publicly open-source under the **Apache 2.0 License** on GitHub at `github.com/cswapsystems/cswap-catalyst`."

### `[01:31 – 01:41]` Closing Summary Card
> "Thank you to the Cardano and Project Catalyst community for supporting Proposal **1300075**. All live links, transaction hashes, and our complete Final Completion Report are included in our closeout submission."
