# Project Catalyst — Final Completion Report

**Project Title:** CSWAP: Real World Asset Expansion - Real Value for Cardano  
**Catalyst Fund & Challenge:** Fund 13 · `F13: Cardano Use Cases: Product`  
**Proposal ID:** `1300075`  
**Milestone:** Milestone 6 (Final Milestone — `Solution Delivery`, `100%` completion)  
**Closeout Videos (Self-Hosted on Mainnet App & CloudFront S3):**
- Interactive Closeout Showcase Page: https://catalyst.cswap.fi/catalyst-closeout
- Video 1 — Live Cardano Mainnet Platform Demo (`1080p`, `02:58`): https://d10uvxr85iwg2l.cloudfront.net/assets/closeout/cswap-catalyst-video-1-mainnet-demo.webm
- Video 2 — Smart Contracts, Mainnet Proof & Verification (`1080p`, `01:41`): https://d10uvxr85iwg2l.cloudfront.net/assets/closeout/cswap-catalyst-video-2-onchain-and-tests.webm  
**Completion Date:** 23 December 2026  
**Open-Source Repository (Apache 2.0):** https://github.com/cswapsystems/cswap-catalyst ([LICENSE](../LICENSE))  
**Live Cardano Mainnet Application:** https://catalyst.cswap.fi *(Amplify mirror: https://mainnet.d1g3uigoyq3hsb.amplifyapp.com)*  
**Live Cardano Preprod Application:** https://preprod.catalyst.cswap.fi *(Amplify mirror: https://preprod.d1g3uigoyq3hsb.amplifyapp.com)*  

---

## Upfront Note on Production Mainnet URLs (Per Milestone 6 SoM & Signoff Feedback)

As noted in the Statement of Milestones (SoM) and Milestone 5 discussion (`cswap.market` and `cswap.trade` URLs subject to change), our existing legacy contracts deployed at `cswap.market` and `cswap.trade` are not compatible with the new Plutus V3 RWA smart contracts developed for this proposal. Accordingly, the production **Cardano Mainnet** RWA platform is live today at dedicated URLs—with integration into `cswap.market` and `cswap.trade` planned as a follow-on unification step:

- **Mainnet RWA Marketplace & Shared Reserve Pool:** https://catalyst.cswap.fi/marketplace and https://catalyst.cswap.fi/reserves
- **Mainnet RWA Fraction AMM DEX & Liquidity Pools:** https://catalyst.cswap.fi/dex and https://catalyst.cswap.fi/dex/pools
- **Mainnet RWA Minting, Fractionalization & Fraction Vault:** https://catalyst.cswap.fi/mint, https://catalyst.cswap.fi/fractionalize, and https://catalyst.cswap.fi/vault
- **Mainnet Public Protocol Dashboard & Asset Registry:** https://catalyst.cswap.fi/protocol and https://catalyst.cswap.fi/asset-registry

---

## 1. Executive Summary

**CSWAP: Real World Asset Expansion - Real Value for Cardano** (Proposal `#1300075`) delivers a complete, production Cardano Mainnet Real-World Asset (RWA) issuance, trustless fractionalization, peer-to-peer marketplace, shared reserve liquidity pool, and constant-product fraction AMM DEX built with **Plutus V3 (Aiken `v1.1.21+42babe5`)** and **Next.js 15 / React 19 / Lucid Evolution**.

Every Milestone 6 acceptance criterion and reviewer signoff item has been delivered and verified live on **Cardano Mainnet**:

- **Open-source Apache 2.0 release:** All **17 active Plutus V3 validators** (`minter`, `marketplace`, `dex`), compiled `plutus.json` blueprints, Mainnet/Preprod manifests, and deployment/verification tooling are publicly released under the **[Apache License 2.0](../LICENSE)** at https://github.com/cswapsystems/cswap-catalyst.
- **2-category RWA Minting, Fractionalization & Reverse Fractionalization on Mainnet:** Proven live across **two distinct RWA categories** — **Collectibles** (`CSWAP-RWA-001`, `CSWAP-WCH-001`) and **Real Estate** (`CSWAP-RE-001`, `CSWAP-RE-002`) — including full-burn trustless vault redemption for **both** categories with zero administrator override.
- **Full Mainnet Tradability & Liquidity Pools (Buy, Sell, Add Liquidity, Remove Liquidity):**
  - **RWA NFT Marketplace & Shared Reserve Pool:** Confirmed live Mainnet P2P **Listing**, **Buy**, and **Cancel** (via on-chain reference scripts), **Add Liquidity** (`+25 ADA`) and **Remove Liquidity** (`-5,000,000 LP`), plus full **Instant Sell & Pool Inventory** settlement (Admin on-chain pricing `Buy 5 ADA / Sell 8 ADA`, Seller escrow, and distinct Batcher acquisition minting `CSWAP_INVENTORY` receipt — leaving `37.222223 ADA` cash, `40,000,000` LP supply, and `1` live Pool Inventory listing at `8 ADA`).
  - **Fraction AMM DEX:** Confirmed 3-stage pool bootstrap, **2 live Mainnet AMM liquidity pools** (`CSWAP-WCH-001-F / ADA` and `CSWAP-RE-001-F / ADA`), live **AMM Swap** (`1 ADA → 45 CSWAP-RE-001-F`), **Add Liquidity** (`+2.2 ADA + 91 fractions`), and **Remove Liquidity** (`-7,071 LP`).
- **38 Confirmed Cardano Mainnet Transactions** verifiable on Cardanoscan and Cexplorer, backed by **`122 / 122` passing automated unit & Plutus V3 emulator tests** and **`19 / 19` rejected on-chain attack simulations** on Preprod.

---

## 2. Milestone 6 Acceptance Criteria & Signoff Compliance Matrix

| Milestone 6 Requirement / Signoff Item | Status | Direct Verifiable Evidence |
| --- | :---: | --- |
| **AC 1:** Final closeout report publicly available | ✅ Complete | [`docs/CATALYST_FINAL_COMPLETION_REPORT.md`](CATALYST_FINAL_COMPLETION_REPORT.md) |
| **AC 2:** Final closeout video publicly available | ✅ Live | Public page: https://catalyst.cswap.fi/catalyst-closeout · Direct S3/CloudFront videos: [Video 1](https://d10uvxr85iwg2l.cloudfront.net/assets/closeout/cswap-catalyst-video-1-mainnet-demo.webm) & [Video 2](https://d10uvxr85iwg2l.cloudfront.net/assets/closeout/cswap-catalyst-video-2-onchain-and-tests.webm) |
| **AC 3a:** Public Mainnet RWA Minting (≥ 2 categories) | ✅ Verified | Live `/mint` + S3 CIDv1 store; 4 Mainnet RWA NFTs minted across **Collectibles** (`82bea682…`, `3c16aad8…`) & **Real Estate** (`720f9cec…`, `44b1c71d…`) |
| **AC 3b:** Public Mainnet Fractionalization (≥ 2 categories) | ✅ Verified | Live `/fractionalize` & `/vault`; 4 Mainnet splits across **Collectibles** (`05d729e3…`, `4427132d…`) & **Real Estate** (`a6abef94…`, `08a63c09…`) |
| **AC 3c:** Public Mainnet Reverse Fractionalization (≥ 2 categories) | ✅ Verified | Full-burn trustless vault Combine verified on Mainnet for **Collectibles** (`ca52f558…`) **and** **Real Estate** (`22e840ef…`) |
| **AC 3d:** Mainnet Tradability — RWA NFTs & Fractions (Buy/Sell + Add/Remove Liquidity) | ✅ Verified | Marketplace P2P List (`52b10e59…`, `f700a3af…`), Buy (`05a82395…`), Cancel (`4bbf1197…`); Shared Reserve Pool **Add** (`c3df3af7…`) & **Remove** (`61d5176e…`) Liquidity, Admin Quote (`d56f957e…`), Instant Sell Escrow (`d412fba5…`) & **Batcher Acquisition** (`66f2a660…`, live Pool Inventory @ `8 ADA`); DEX **2 Live Pools** (`f9e369b5…`, `28fed175…`), **Swap** (`6ed45363…`), **Add** (`c7ff9173…`) & **Remove** (`ba76cff1…`) Liquidity |
| **AC 4 & Signoff #2:** Open-source smart contracts & Plutus scripts under **Apache 2.0** | ✅ Verified | [`LICENSE`](../LICENSE) (Apache 2.0) + 17 Plutus V3 validators in `contracts/{minter,marketplace,dex}` |
| **Signoff #1:** Upfront explanation of Mainnet URLs vs `cswap.market` / `cswap.trade` | ✅ Included | Dedicated upfront section in this report and [`docs/MILESTONE_6_POA.md`](MILESTONE_6_POA.md) |
| **Signoff #3:** Show liquidity pool Add/Remove working for RWA NFTs as well as DEX | ✅ Verified | Shared Reserve Pool Add (`c3df3af7…`) & Remove (`61d5176e…`) + DEX Pool Add (`c7ff9173…`) & Remove (`ba76cff1…`) |

---

## 3. Smart Contract Inventory (17 Active Plutus V3 Validators · Apache 2.0)

All three contract suites are compiled to **Plutus V3** with **Aiken `v1.1.21+42babe5`** (source under `contracts/minter`, `contracts/marketplace`, and `contracts/dex`).

| Suite | Validator | Compiled Blueprint Hash |
| --- | --- | --- |
| **Minter** | `multi_nft_policy.multi_oneshot` | `617105be7dc504c5f4df4d62042e26518fbfcfccccde9957d23474bc` |
| **Minter** | `ft_policy.ft_oneshot` | `a67c3415175a906017d71abb4f9ed4843092e1058f401d3a1f99f7b3` |
| **Minter** | `vault.vault` | `20960d18b7244f9c20ffff7895bd6cc18bce95ea831edcad5a833b90` |
| **Marketplace** | `marketplace_listing_escrow` | `0b6fd4040afc2bdac2e5e608fda331c98418f0065aa0b53f573aa575` |
| **Marketplace** | `shared_reserve_pool` | `dade68f40c3c4a0947635f064075adf0e453e5c8989ae18f265d93a6` |
| **Marketplace** | `pool_identity` | `f7c96ef2b0f7d61731f94104e6b026673b3d7495958c08bdfeb28de4` |
| **Marketplace** | `pool_share_policy` | `12fdc1575a6ff98353e652a9aca81cf819ca108aed9eda54bcb3e655` |
| **Marketplace** | `pool_inventory_receipt_policy` | `59e0d10d0625ee6b5205b78bef1623a7f7859c39ed8f7cdf4eeee9a2` |
| **Marketplace** | `asset_registry` | `f1f2ac3f719d283b26287c05bb82ad12539d8678f526488c66f2e567` |
| **Marketplace** | `asset_registry_request` | `897e043c9f9653c325cbf5da0edff39b24c24a5aeec6b8bb959c89cd` |
| **Marketplace** | `one_shot` | `324aee91afcc056defe3a1c559cf4fddc4e0276ef46aa0995fab4b59` |
| **DEX** | `factory_bootstrap` | `6ba80820c339158e2bc71787fc44869dc5b471cd3ee9fdc7b3170e08` |
| **DEX** | `factory_state` | `5aa4675384e14d7ac03f3beb4af2379745a436f0427b2a466dfc4b40` |
| **DEX** | `bootstrap_offer` | `a6f18f1e84af4ac821d835586c4eacd663bb6b8d7d973b74f553cb4f` |
| **DEX** | `amm_pool` | `1074ff1036270f9d9bddeda05b352ca5a728c9779365b01387927f46` |
| **DEX** | `lp_policy` | `c65fabf8f021f40dd6da4a5605e5e74f3ad7b3caf5f9eecadbb32a7b` |
| **DEX** | `pool_factory` | `1f286e989d6f562282fd67f63cceaa65506edcf0d81ffd4d53f30994` |

- **Marketplace Blueprint SHA-256 Digest:** `ba734366bdd1bd14bb04233175992e5348231892f0112dd4d08da1b078aba821`
- **DEX Blueprint SHA-256 Digest:** `fb84c3fcef8fa2c19e98c0c3e107ba3ef94de3528bb78daf804ac472131fe279`

---

## 4. Cardano Mainnet On-Chain Deployment Records

Committed manifests: [`marketplace-deployment.mainnet.json`](../marketplace-deployment.mainnet.json) and [`dex-deployment.mainnet.json`](../dex-deployment.mainnet.json).

### Governance Key Separation (3 Distinct Mainnet Payment Keys)
| Role | Mainnet Payment Key Hash | Purpose |
| --- | --- | --- |
| **Admin / Registry Issuer / DEX Admin** | `ecbb5b1cfa20783895c021abd4b3eb57a979d7cd64f67ddab7659955` | Contract governance, registry approvals, pool controls, DEX pool finalization, reference script custody |
| **Batcher** | `9b9e5ea77dc4dd492d97a3e310dfb2fb42748130062565c326aaef46` | Approved Instant Sell settlement only (distinct from Admin, enforced on-chain) |
| **Treasury** | `884419fef81fbcf5645117d600242204f97ab24c224866743bc71555` | Separate protocol treasury custody |

### Deployed Mainnet Contract Addresses & Policies
| Component | Mainnet Address / Policy ID |
| --- | --- |
| **Fraction Vault Validator** | `addr1wysfvrgckujyl8pqlllh39dadnqchn54a2p3ah9dt2pnhyq55lh5e` |
| **Marketplace Orderbook** | `addr1wy9kl4qypt7zhkkzuhnq3ldrx8ycgx8sqed2pdfl2ua22agc2naym` |
| **Shared Reserve Pool** | `addr1wxvvlpjvp5yqlcazl7afuuw2a6dnvkmng8e8vjccajdmm6glfej9e` |
| **Asset Registry** | `addr1wx5zuzj4gtu0cjrd03j5kcwmp2m2w9596qm729ufhqgnnxgqpp4qs` |
| **Reference Script Custody** | `addr1wyjswyl7spa3pw5yyy7dzum02qnyrd5ctfnzrklu5qmleeq9gww4p` |
| **DEX Factory State** | `addr1w8cpkafl4fugwr2xa07jjkjp6skkt2jldkn6y7wvj7e9kjgf4tutg` |
| **DEX AMM Pool Address** | `addr1w9950w35c5sjjhv08cmczjhgkvfdl4mpq4hdgmz5cxus0gs8dj3v2` |
| **DEX Bootstrap Offer Escrow** | `addr1wxn0rrc7sjh54jppmq64smzw4ntx8wmt347ewwm574fukncy3ynqe` |
| **DEX Pool NFT Policy ID** | `25b6234ebc777a8a7e3941090178ab11725f22c715c0534d3d8712f6` |
| **DEX LP Token Policy ID** | `741c61b714b13343b08ce91b43fff0aa3d9f0aaf91f4b0fcca479b1f` |

---

## 5. Complete Mainnet Transaction Proof Ledger (38 Confirmed Transactions)

### A. Contract Deployment & Reference Scripts (6 Transactions)
| # | Step | Confirmed Mainnet Tx Hash |
| :---: | --- | --- |
| 1 | Marketplace Pool + Asset Registry Bootstrap | [`aa18e880a5cf52e5709e25718d5b8d686ae6100daeda150bb5fb0424d85b20db`](https://cardanoscan.io/transaction/aa18e880a5cf52e5709e25718d5b8d686ae6100daeda150bb5fb0424d85b20db) |
| 2 | Reference Script 1 (`orderbook`) | [`632eba0a35ff3cfaced5419f72e4ee66e21eb037da6e5708e13bb1a4981fbd5f`](https://cardanoscan.io/transaction/632eba0a35ff3cfaced5419f72e4ee66e21eb037da6e5708e13bb1a4981fbd5f) |
| 3 | Reference Script 2 (`pool`) | [`4133e4391341ffc662f5a50f2376bf8cf58495facfd55ede8fed2f3875c0300f`](https://cardanoscan.io/transaction/4133e4391341ffc662f5a50f2376bf8cf58495facfd55ede8fed2f3875c0300f) |
| 4 | Reference Script 3 (`lp`) | [`0383d171f03fab7545d591bae6996c9128ac7cf5c27f9854bdc0132cd996e1e4`](https://cardanoscan.io/transaction/0383d171f03fab7545d591bae6996c9128ac7cf5c27f9854bdc0132cd996e1e4) |
| 5 | Reference Script 4 (`inventory`) | [`59c304b112463c47cdd13a826bd4bfdd709d0cc6094dc881409420ed755d496d`](https://cardanoscan.io/transaction/59c304b112463c47cdd13a826bd4bfdd709d0cc6094dc881409420ed755d496d) |
| 6 | DEX Factory Bootstrap | [`fe0e14382cd68e95c36060fd6757b9657df42f6a64f451a414bbfe49b74c883e`](https://cardanoscan.io/transaction/fe0e14382cd68e95c36060fd6757b9657df42f6a64f451a414bbfe49b74c883e) |

### B. RWA Minting, Fractionalization & Reverse Fractionalization Across 2 Categories (10 Transactions)
| # | Category & Operation | Asset / Result | Confirmed Mainnet Tx Hash |
| :---: | --- | --- | --- |
| 7 | **Collectible — Mint** | `CSWAP-RWA-001` (*Genesis Collectible #001*) + S3 CIDv1 artwork, PDF & `v2` manifest | [`82bea682...5e246b`](https://cardanoscan.io/transaction/82bea682406a327718f8da13beda2b149654b8d4ebdf0a9d26f0ea89995e246b) |
| 8 | **Collectible — Fractionalize (Split)** | Locked `CSWAP-RWA-001` in vault; minted `1,000` `CSWAP-RWA-001-F` | [`05d729e3...9b5234`](https://cardanoscan.io/transaction/05d729e3fd2fea76e1a5ce9e4b50a01bb50a51f71960dc4c4e0a019ff09b5234) |
| 9 | **Collectible — Reverse Fractionalize (Combine)** | Burned `1,000/1,000` fractions; unlocked `CSWAP-RWA-001` (0 Admin sig) | [`ca52f558...22d60e`](https://cardanoscan.io/transaction/ca52f558f99884492e39364058af50350a2b0465cbdd0e271bbae2562922d60e) |
| 10 | **Real Estate — Mint** | `CSWAP-RE-001` (*Harbor View Residence Unit 01*, 142.5 sqm residential) | [`720f9cec...6d3d5a`](https://cardanoscan.io/transaction/720f9cec270e7e41d26efc5bb06f6e3950890ff61049edc837f03cc6976d3d5a) |
| 11 | **Collectible — Mint** | `CSWAP-WCH-001` (*Chronograph Atelier Calibre 01*, luxury watch) | [`3c16aad8...dce19b`](https://cardanoscan.io/transaction/3c16aad85b18d451a09a45b535c0d37d3c5121872336d6264c15d89780dce19b) |
| 12 | **Real Estate — Fractionalize (Split)** | Locked `CSWAP-RE-001` in live `/vault`; minted `1,000` `CSWAP-RE-001-F` | [`a6abef94...3eb72b`](https://cardanoscan.io/transaction/a6abef94238f6f2ba2a88fe099b27f72ae40a706151f4ae460f17a4cea3eb72b) |
| 13 | **Collectible — Fractionalize (Split)** | Locked `CSWAP-WCH-001` in live `/vault`; minted `1,000` `CSWAP-WCH-001-F` | [`4427132d...c2b871`](https://cardanoscan.io/transaction/4427132d9aed4c00df162991f7d4c38bf3235735129f2aae1b2b61e1abc2b871) |
| 14 | **Real Estate — Mint (#2)** | `CSWAP-RE-002` (*Harbor View Residence Unit 02*, 148.0 sqm residential) | [`44b1c71d...e226eb`](https://cardanoscan.io/transaction/44b1c71d0c07e7f527ee1664aa904b6b49fe1714fa077f6f177cede2dde226eb) |
| 15 | **Real Estate — Fractionalize (Split #2)** | Locked `CSWAP-RE-002` in vault; minted `1,000` `CSWAP-RE-002-F` | [`08a63c09...532397`](https://cardanoscan.io/transaction/08a63c09463edba38ff7534485a218f18c0bb30d3b59677594387d3731532397) |
| 16 | **Real Estate — Reverse Fractionalize (Combine)** | Burned `1,000/1,000` `CSWAP-RE-002-F`; unlocked `CSWAP-RE-002` (0 Admin sig) | [`22e840ef...d5f80c`](https://cardanoscan.io/transaction/22e840ef7c6d1a1755f6b2b5b536d0a6ea637ee9b139125941f5aa8526d5f80c) |

### C. Marketplace P2P Trading, Instant Sell / Pool Inventory, Shared Reserve Pool LP & Registry (14 Transactions)
| # | Operation | Result | Confirmed Mainnet Tx Hash |
| :---: | --- | --- | --- |
| 17 | **Marketplace — P2P Direct Listing** | Listed `CSWAP-RWA-001` (`100 ADA` ask) | [`7a9d85ec...d9cc86`](https://cardanoscan.io/transaction/7a9d85ec16cee47b4367d21f8e86ecaf156815ba786c72247c72791ca7d9cc86) |
| 18 | **Marketplace — P2P Cancel Listing** | Cancelled via live Mainnet reference script; NFT + deposit returned | [`4bbf1197...47a08f`](https://cardanoscan.io/transaction/4bbf119713dd8a113325819428082b6a5f441fc280e7f1280e2190546047a08f) |
| 19 | **Marketplace — Live Catalog (3 Active P2P Listings)** | `1` `CSWAP-RWA-001` (`125 ADA`), `250` `CSWAP-RE-001-F` (`50 ADA`), `200` `CSWAP-WCH-001-F` (`40 ADA`) | [`52b10e59...e5a6ee`](https://cardanoscan.io/transaction/52b10e596bf166e15afa82057713f69cc5887d7230b5576ff71efd2b78e5a6ee) |
| 20 | **Marketplace — P2P Direct Listing (for Buy test)** | Listed `CSWAP-RE-002` at `5 ADA` | [`f700a3af...f0f66e`](https://cardanoscan.io/transaction/f700a3af0324814a66d53e61b3bcadf1b51e8f7196f1e3c8542dfc804cf0f66e) |
| 21 | **Marketplace — P2P Direct Buy Settlement** | Live Mainnet purchase of `CSWAP-RE-002` for `5 ADA` via reference script + tagged payout | [`05a82395...98d9d7`](https://cardanoscan.io/transaction/05a823956a1d8ea379aedf63f0354838a037dd5275d494e561471840b798d9d7) |
| 22 | **Shared Reserve Pool — Add Liquidity** | Deposited `+25 ADA` (`45 ADA` cash, `45,000,000` LP minted) | [`c3df3af7...82b7e5`](https://cardanoscan.io/transaction/c3df3af7fe1400e6a68f0598a3de85f44788ba2c493e2f783d61f1d21b82b7e5) |
| 23 | **Shared Reserve Pool — Remove Liquidity** | Burned `5,000,000` LP; withdrew `2.777777 ADA` (`42.222223 ADA` & `40M` LP active) | [`61d5176e...8cb356`](https://cardanoscan.io/transaction/61d5176eca04288407d91557370ed9a31bd4c8cb19dfff8991455ce1f88cb356) |
| 24 | **Asset Registry Approvals (`v1` → `v4`)** | Registered `CSWAP-RWA-001`, `CSWAP-RE-001-F`, `CSWAP-WCH-001-F`, `CSWAP-RE-002` | [`8d7b1eaf`](https://cardanoscan.io/transaction/8d7b1eaf2047d08be3a6714ee827715238c149adb870cce2ba8c1e772e812037) · [`f074c421`](https://cardanoscan.io/transaction/f074c4218d6146c69fc3d422eaaf790d810b9ac3518d3e800f0451d272f618fa) · [`ff83537f`](https://cardanoscan.io/transaction/ff83537f2d69e2b6162705d089a63b3853c5147db4c9f380710eb7a229ef33b0) · [`83aa66c1`](https://cardanoscan.io/transaction/83aa66c127610318e764e724fa9aa501d2c3c596149e6ce724de6ccd4d44d579) |
| 25 | **Shared Reserve Pool — Admin Pricing** | Admin posted approved on-chain quote for `CSWAP-RE-002` (`Buy 5 ADA / Sell 8 ADA`) | [`d56f957e...2e783b`](https://cardanoscan.io/transaction/d56f957ef3bdbde1bf26827ae16be249a5992495d8aaf7e935087838332e783b) |
| 26 | **Marketplace — Seller Instant Sell Escrow** | Seller submitted `CSWAP-RE-002` Instant Sell order (`min payout 5 ADA`) | [`d412fba5...13b324`](https://cardanoscan.io/transaction/d412fba5e4bd30ba542a8cc3dcd888da523f5974e58f8299ac4f2d8d9213b324) |
| 27 | **Shared Reserve Pool — Batcher Acquisition** | Distinct Batcher filled Instant Sell (`5 ADA` paid to seller); `CSWAP-RE-002` live as **Pool Inventory @ `8 ADA`** (`37.22 ADA` cash, `1` inventory item) | [`66f2a660...81a06`](https://cardanoscan.io/transaction/66f2a66032cc64f015817f85276b0fb3ad8ff5592993f9cc584266fc9a081a06) |

### D. Fraction AMM DEX Bootstrap, Live Pools, Swap, Add Liquidity & Remove Liquidity (8 Transactions)
| # | Operation | Result | Confirmed Mainnet Tx Hash |
| :---: | --- | --- | --- |
| 28 | **DEX Bootstrap Stage 1 (Open 2 Offers)** | Opened 2 self-funded bootstrap offers (`500` fractions each, `10 ADA` quote target) | [`69562d4c...25c15f`](https://cardanoscan.io/transaction/69562d4ce2c4856336d3c9a914cb1c1309294ef429365bd03110c1513425c15f) |
| 29 | **DEX Bootstrap Stage 2 (Fund 2 Offers)** | Funded `CSWAP-RE-001-F / ADA` & `CSWAP-WCH-001-F / ADA` (`500` fractions + `10 ADA` each) | [`b582de9b`](https://cardanoscan.io/transaction/b582de9bacc78f1d73a734c5ab9b516f12ce707e4a1a763f9fd21869f9f06901) · [`81a86292`](https://cardanoscan.io/transaction/81a86292924b0193106b542cfe48f7733014cc15e884065108720b0966e60c4e) |
| 30 | **DEX Bootstrap Stage 3 (Finalize 2 Pools)** | Launched live **Pool #0 (`CSWAP-WCH-001-F / ADA`)** & **Pool #1 (`CSWAP-RE-001-F / ADA`)** | [`f9e369b5`](https://cardanoscan.io/transaction/f9e369b5aaec151b5ba088706c120a305e5299823bc282a931ee5c45b0433770) · [`28fed175`](https://cardanoscan.io/transaction/28fed1750898d94ce3f489887dcaa11d1cb542156e39402657e1597342278ad9) |
| 31 | **DEX AMM — Live Swap** | Swapped `1.000000 ADA` → `45` `CSWAP-RE-001-F` (`0.3%` fee; Pool `#1` → `11 ADA / 455`) | [`6ed45363...ed3806`](https://cardanoscan.io/transaction/6ed45363e1423ee16ccbd0be65e31d82aa0181a563df8b18d6e8aed6c0ed3806) |
| 32 | **DEX AMM — Add Liquidity** | Added `+2.200000 ADA` + `91` `CSWAP-RE-001-F` → minted `14,142` LP (`13.2 ADA / 546`) | [`c7ff9173...23ea9d`](https://cardanoscan.io/transaction/c7ff91733cef75a82b0123d4bc340a166dcf052930c790eb265fee38b723ea9d) |
| 33 | **DEX AMM — Remove Liquidity** | Burned `7,071` LP → withdrew `1.100000 ADA` + `45` `CSWAP-RE-001-F` (`12.1 ADA / 501` active) | [`ba76cff1...ad17b0`](https://cardanoscan.io/transaction/ba76cff10ece1c9882e18b7c00aa60e7b8a720ecaaa2e6215b40b3f7e0ad17b0) |

---

## 6. Automated Testing & Security Hardening Summary

- **Node Unit & Plutus V3 Emulator Test Suite (`tests/*.test.mjs`):** **`122 / 122` tests passing (`0` failures)** across Mainnet/Preprod manifest checks, wallet session/switch guards, CIDv1 encoding + S3/local store traversal protection, CIP-8 upload signing, Blockfrost proxy allowlist, full-burn vault redemption, Marketplace 14-field pool + LP wind-down, Asset Registry 50-item bounds, and DEX 3-stage bootstrap.
- **TypeScript & Linting:** `tsc --noEmit` (`0` errors) and `eslint` (`0` errors).
- **Amplify CI/CD Build Gate (`amplify.yml` + `scripts/amplify-build.mjs`):** Enforces all 122 unit tests, branch-to-network isolation, compiled blueprint digest verification, and distinct `team !== batcher` enforcement prior to publication.
- **Preprod Adversarial E2E Suites ([`docs/REMAINING_ISSUES.md`](REMAINING_ISSUES.md)):**
  - `npm run e2e:marketplace:preprod`: **38 steps passed, `6 / 6` on-chain attacks rejected**.
  - `npm run e2e:dex:preprod`: **24 steps passed, `13 / 13` on-chain attacks rejected**.

---

## 7. Governance Disclosures & Post-Launch Roadmap

1. **Governance model at launch:** Single administrator controls registry approvals, Instant Sell pricing, shared-pool controls, and DEX pool finalization; a distinct Batcher key executes Instant Sell fills manually via `/team` (zero server-side signing keys). See [`docs/MAINNET_GOVERNANCE.md`](MAINNET_GOVERNANCE.md).
2. **Legal ownership boundary:** On-chain CIP-25 tokens and `cswap.rwa-manifest/v2` records serve as public references; the issuer's off-chain register remains the authoritative legal ownership record.
3. **Independent security audit:** While validators passed internal adversarial suites (`19/19` attacks rejected) and `122/122` automated tests, an independent third-party smart-contract audit is recommended prior to onboarding high-value institutional TVL.
4. **Post-launch roadmap:** Unifying the new RWA Plutus V3 platform into `cswap.market` / `cswap.trade`, deploying the prepared off-chain AWS indexer (`infra/offchain`), and expanding multi-quote shared pools.
