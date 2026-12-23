# Milestone 6 — Proof of Achievement (PoA) Submission Copy

**Project:** CSWAP: Real World Asset Expansion - Real Value for Cardano (`#1300075` · `F13: Cardano Use Cases: Product`)  
**Milestone:** Milestone 6 (Final Milestone — `Solution Delivery`)

> Copy and paste the text below directly into the Project Catalyst Milestone 6 Proof of Achievement form. All live links—including the self-hosted Closeout Videos—are ready.

---

## Proof of Achievement Summary

### Upfront Note on Live Mainnet URLs & Reviewer Signoff Checklist (from Milestone 5 Discussion)

Thank you to the Milestone Reviewers and Signoff team for the clear guidance on November 4, 2026. All three items requested for Milestone 6 have been completed:

1. **Mainnet Production URLs (replacing legacy `cswap.market` / `cswap.trade`):**  
   As noted in our Statement of Milestones ("exact URLs possibly subject to change") and Milestone 5 discussion, the existing deployed contracts on `cswap.market` and `cswap.trade` are not compatible with the new Plutus V3 RWA smart contracts developed for this proposal. Therefore, the live **Cardano Mainnet** RWA platform is publicly deployed and operating today at our dedicated Mainnet application (with future integration into `cswap.market` / `cswap.trade` planned once legacy migration completes):
   - **Live Mainnet RWA Marketplace & Shared Reserve Pool:** https://catalyst.cswap.fi/marketplace and https://catalyst.cswap.fi/reserves
   - **Live Mainnet RWA Fraction AMM DEX & Pools:** https://catalyst.cswap.fi/dex and https://catalyst.cswap.fi/dex/pools
   - **Live Mainnet Minting, Fractionalization & Fraction Vault:** https://catalyst.cswap.fi/mint, https://catalyst.cswap.fi/fractionalize, and https://catalyst.cswap.fi/vault
   - **Live Public Protocol Dashboard & Asset Registry:** https://catalyst.cswap.fi/protocol and https://catalyst.cswap.fi/asset-registry
   - *(Preprod environment: https://preprod.catalyst.cswap.fi)*

2. **Apache 2.0 Open-Source License Added:**  
   The official **Apache License 2.0** (`LICENSE`) has been added to the root of https://github.com/cswapsystems/cswap-catalyst (`https://github.com/cswapsystems/cswap-catalyst/blob/main/LICENSE`), covering all 17 active Plutus V3 Aiken smart contracts (`contracts/minter`, `contracts/marketplace`, `contracts/dex`), compiled blueprints, and Mainnet manifests.

3. **Pool-Side Add Liquidity & Remove Liquidity Proven on Mainnet (Both RWA NFT Shared Reserve Pool & Fraction AMM DEX):**  
   In addition to P2P direct listings, buying, and cancelling, we executed and verified both **Add Liquidity** and **Remove Liquidity** on **both** the RWA Marketplace Shared Reserve Pool and the Fraction AMM DEX on Cardano Mainnet (transaction links below).

---

### Milestone 6 Deliverables & Direct Evidence Links

- **1. Final Closeout Report (Public):**  
  https://github.com/cswapsystems/cswap-catalyst/blob/main/docs/CATALYST_FINAL_COMPLETION_REPORT.md
- **2. Final Closeout Videos (Public — Self-Hosted on Mainnet App & S3/CloudFront):**  
  - Interactive Closeout Showcase Page (embedded players + chapter guide + proofs): https://catalyst.cswap.fi/catalyst-closeout
  - Video 1 — Live Cardano Mainnet Platform Demo (`1080p`): https://d10uvxr85iwg2l.cloudfront.net/assets/closeout/cswap-catalyst-video-1-mainnet-demo.webm
  - Video 2 — Smart Contracts, Mainnet Proof & Automated Verification (`1080p`): https://d10uvxr85iwg2l.cloudfront.net/assets/closeout/cswap-catalyst-video-2-onchain-and-tests.webm
- **3. Open-Source Smart Contracts & Plutus V3 Scripts (Apache 2.0):**  
  - Repository: https://github.com/cswapsystems/cswap-catalyst
  - License (Apache 2.0): https://github.com/cswapsystems/cswap-catalyst/blob/main/LICENSE
  - Minter & Vault Validators (`contracts/minter`): https://github.com/cswapsystems/cswap-catalyst/tree/main/contracts/minter
  - Marketplace, Shared Pool & Asset Registry Validators (`contracts/marketplace`): https://github.com/cswapsystems/cswap-catalyst/tree/main/contracts/marketplace
  - Fraction AMM DEX & 3-Stage Bootstrap Validators (`contracts/dex`): https://github.com/cswapsystems/cswap-catalyst/tree/main/contracts/dex
  - Verified Mainnet Manifests: [`marketplace-deployment.mainnet.json`](https://github.com/cswapsystems/cswap-catalyst/blob/main/marketplace-deployment.mainnet.json) and [`dex-deployment.mainnet.json`](https://github.com/cswapsystems/cswap-catalyst/blob/main/dex-deployment.mainnet.json)

---

### Live Cardano Mainnet On-Chain Proof (Selected Key Transactions)

#### Mainnet Contract Deployments
- Marketplace Pool + Asset Registry Bootstrap: https://cardanoscan.io/transaction/aa18e880a5cf52e5709e25718d5b8d686ae6100daeda150bb5fb0424d85b20db
- 4 Marketplace Reference Scripts: [`632eba0a`](https://cardanoscan.io/transaction/632eba0a35ff3cfaced5419f72e4ee66e21eb037da6e5708e13bb1a4981fbd5f) · [`4133e439`](https://cardanoscan.io/transaction/4133e4391341ffc662f5a50f2376bf8cf58495facfd55ede8fed2f3875c0300f) · [`0383d171`](https://cardanoscan.io/transaction/0383d171f03fab7545d591bae6996c9128ac7cf5c27f9854bdc0132cd996e1e4) · [`59c304b1`](https://cardanoscan.io/transaction/59c304b112463c47cdd13a826bd4bfdd709d0cc6094dc881409420ed755d496d)
- DEX Factory Bootstrap: https://cardanoscan.io/transaction/fe0e14382cd68e95c36060fd6757b9657df42f6a64f451a414bbfe49b74c883e

#### Minting, Fractionalization & Reverse Fractionalization Across 2 Asset Categories (Collectibles + Real Estate)
- **Category 1 — Collectible (`CSWAP-RWA-001`):**
  - Mint (CIP-25 + S3 CIDv1): https://cardanoscan.io/transaction/82bea682406a327718f8da13beda2b149654b8d4ebdf0a9d26f0ea89995e246b
  - Fractionalize (1,000 fractions): https://cardanoscan.io/transaction/05d729e3fd2fea76e1a5ce9e4b50a01bb50a51f71960dc4c4e0a019ff09b5234
  - Reverse Fractionalize (100% full-burn Combine): https://cardanoscan.io/transaction/ca52f558f99884492e39364058af50350a2b0465cbdd0e271bbae2562922d60e
- **Category 2 — Real Estate (`CSWAP-RE-001` live in `/vault` & `CSWAP-RE-002` full round-trip):**
  - Mint (`CSWAP-RE-001` & `CSWAP-RE-002`): https://cardanoscan.io/transaction/720f9cec270e7e41d26efc5bb06f6e3950890ff61049edc837f03cc6976d3d5a and https://cardanoscan.io/transaction/44b1c71d0c07e7f527ee1664aa904b6b49fe1714fa077f6f177cede2dde226eb
  - Fractionalize (`CSWAP-RE-001` live vault & `CSWAP-RE-002`): https://cardanoscan.io/transaction/a6abef94238f6f2ba2a88fe099b27f72ae40a706151f4ae460f17a4cea3eb72b and https://cardanoscan.io/transaction/08a63c09463edba38ff7534485a218f18c0bb30d3b59677594387d3731532397
  - Reverse Fractionalize (`CSWAP-RE-002` 100% full-burn Combine): https://cardanoscan.io/transaction/22e840ef7c6d1a1755f6b2b5b536d0a6ea637ee9b139125941f5aa8526d5f80c

#### Marketplace P2P Trading & Shared Reserve Pool Liquidity (RWA NFTs & Fractions)
- 3 Live Active Marketplace Listings (`CSWAP-RWA-001`, `CSWAP-RE-001-F`, `CSWAP-WCH-001-F`): https://cardanoscan.io/transaction/52b10e596bf166e15afa82057713f69cc5887d7230b5576ff71efd2b78e5a6ee
- Live P2P Buy Settlement (`CSWAP-RE-002` for 5 ADA via reference script): https://cardanoscan.io/transaction/05a823956a1d8ea379aedf63f0354838a037dd5275d494e561471840b798d9d7
- Live P2P Cancel Listing (via reference script): https://cardanoscan.io/transaction/4bbf119713dd8a113325819428082b6a5f441fc280e7f1280e2190546047a08f
- **Shared Reserve Pool — Add Liquidity (+25 ADA):** https://cardanoscan.io/transaction/c3df3af7fe1400e6a68f0598a3de85f44788ba2c493e2f783d61f1d21b82b7e5
- **Shared Reserve Pool — Remove Liquidity (-5,000,000 LP; 40M LP active):** https://cardanoscan.io/transaction/61d5176eca04288407d91557370ed9a31bd4c8cb19dfff8991455ce1f88cb356
- **Instant Sell & Live Pool Inventory (Admin Quote → Seller Escrow → Distinct Batcher Acquisition):**
  - Admin Quote (`CSWAP-RE-002` Buy `5 ADA` / Sell `8 ADA`): https://cardanoscan.io/transaction/d56f957ef3bdbde1bf26827ae16be249a5992495d8aaf7e935087838332e783b
  - Seller Instant Sell Escrow (`min 5 ADA`): https://cardanoscan.io/transaction/d412fba5e4bd30ba542a8cc3dcd888da523f5974e58f8299ac4f2d8d9213b324
  - **Batcher Acquisition (live Pool Inventory @ `8 ADA`, `37.22 ADA` pool cash):** https://cardanoscan.io/transaction/66f2a66032cc64f015817f85276b0fb3ad8ff5592993f9cc584266fc9a081a06

#### Live Fraction AMM DEX Pools, Swap, Add Liquidity & Remove Liquidity
- Live Mainnet Pools Directory: https://catalyst.cswap.fi/dex/pools
- Finalize Pool #0 (`CSWAP-WCH-001-F / ADA`): https://cardanoscan.io/transaction/f9e369b5aaec151b5ba088706c120a305e5299823bc282a931ee5c45b0433770
- Finalize Pool #1 (`CSWAP-RE-001-F / ADA`): https://cardanoscan.io/transaction/28fed1750898d94ce3f489887dcaa11d1cb542156e39402657e1597342278ad9
- **DEX Swap (`1 ADA → 45 CSWAP-RE-001-F`):** https://cardanoscan.io/transaction/6ed45363e1423ee16ccbd0be65e31d82aa0181a563df8b18d6e8aed6c0ed3806
- **DEX Add Liquidity (`+2.2 ADA + 91 CSWAP-RE-001-F`):** https://cardanoscan.io/transaction/c7ff91733cef75a82b0123d4bc340a166dcf052930c790eb265fee38b723ea9d
- **DEX Remove Liquidity (`-7,071 LP`; `12.1 ADA / 501` active):** https://cardanoscan.io/transaction/ba76cff10ece1c9882e18b7c00aa60e7b8a720ecaaa2e6215b40b3f7e0ad17b0
