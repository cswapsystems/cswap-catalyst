"use client";

import AssetBrowser from "./asset-browser";
import PlatformFooter from "./platform-footer";
import PlatformHeader from "./platform-header";

export const assetBrowserStyles = `
.asset-browser { padding: clamp(16px, 2vw, 22px); border: 1px solid var(--line); border-radius: 10px; background: var(--cream); box-shadow: 0 22px 50px rgba(38,50,40,.07); }
.asset-browser-head { display: flex; align-items: start; justify-content: space-between; gap: 16px; }
.asset-browser h2 { margin-top: 4px; font-family: var(--font-financial); font-size: 22px; font-weight: 750; letter-spacing: -.5px; }
.asset-browser-head .directory-intro { max-width: 670px; }
.asset-topbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
.asset-topbar-links { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.asset-nav-link { display: inline-flex; align-items: center; gap: 6px; padding: 8px 13px; color: var(--ink); border: 1px solid var(--line); border-radius: 10px; background: var(--surface-deep); font-family: var(--font-display); font-size: 13px; font-weight: 600; text-decoration: none; }
.asset-nav-link:hover { border-color: var(--moss); color: var(--lime); }
.asset-nav-link-primary { color: #c7ffd0; border-color: rgba(114, 255, 137, .35); background: #00470c; }
.asset-nav-link-primary:hover { color: var(--lime); border-color: rgba(114, 255, 137, .6); background: #002406; }
.asset-search { display: flex; align-items: end; gap: 12px; margin-top: 16px; padding: 14px; background: #eef3e8; border-left: 3px solid var(--lime); border-radius: 8px; }
.asset-search-secondary { margin-top: 16px; border-left-width: 2px; border-color: var(--line) !important; background: var(--surface-deep) !important; }
.asset-search .field { flex: 1; min-width: 0; }
.asset-search input { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; }
.asset-search .primary-button { height: 42px; }
.asset-empty { display: grid; justify-items: center; padding: 32px 20px; margin-top: 14px; text-align: center; border: 1px dashed #bdc8ba; border-radius: 8px; background: #f7f9f3; }
.asset-empty-mark { display: grid; place-items: center; width: 46px; height: 46px; color: var(--deep-moss); background: var(--lime); border-radius: 50%; font-size: 22px; }
.asset-empty strong { margin-top: 12px; font-size: 16px; }
.asset-empty p { max-width: 520px; margin-top: 6px; color: #89928d; font-size: 13px; line-height: 1.55; }
.asset-result { margin-top: 4px; }
.asset-identity-card { display: grid; grid-template-columns: 156px minmax(0, 1fr) auto; align-items: start; gap: 18px; padding: 16px; border: 1px solid var(--line); border-radius: 10px; background: white; }
.asset-visual { position: relative; width: 156px; height: 140px; display: grid; place-items: center; overflow: hidden; padding: 6px; color: var(--lime); background: #0d120e !important; border: 1px solid #2b352c; border-radius: 8px; font-size: 24px; font-weight: 800; }
.asset-visual-button { padding: 6px; cursor: zoom-in; transition: border-color .18s ease, transform .18s ease; }
.asset-visual-button:hover { border-color: var(--moss); transform: translateY(-1px); }
.asset-visual img { width: 100%; height: 100%; object-fit: contain; border-radius: 6px; }
.asset-visual-zoom { position: absolute; right: 8px; bottom: 8px; padding: 3px 7px; color: var(--ink); background: rgba(13, 13, 13, .86); border: 1px solid #3d3d3d; border-radius: 6px; font-size: 11px; font-weight: 700; }
.asset-status-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.asset-status { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; letter-spacing: .5px; text-transform: uppercase; border: 1px solid transparent; }
.asset-status i { width: 6px; height: 6px; border-radius: 50%; flex: 0 0 auto; }
.asset-status-approved { color: var(--lime); background: var(--green-soft); border-color: #0b5c19; }
.asset-status-approved i { background: var(--lime); box-shadow: 0 0 8px rgba(114, 255, 137, .4); }
.asset-status-neutral { color: #e2c67c; background: rgba(211, 174, 65, .12); border-color: rgba(211, 174, 65, .36); }
.asset-status-neutral i { background: #e2c67c; }
.asset-status-muted { color: #b5bdb7; background: #1c1f1d; border-color: #363c38; }
.asset-status-muted i { background: #8c968f; }
.asset-status-note { color: var(--muted); font-size: 12px; }
.asset-identity-copy h3 { margin-top: 10px; font-size: 26px; letter-spacing: -.6px; }
.asset-identity-copy p { margin-top: 7px; color: var(--muted); font-size: 14px; line-height: 1.5; }
.asset-id-line { display: flex; align-items: center; gap: 8px; margin-top: 12px; min-width: 0; }
.asset-id-line code { display: block; min-width: 0; overflow: hidden; color: #9ab39e; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.asset-identity-actions { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; }
.asset-identity-card .explorer-link { margin-top: 0; white-space: nowrap; }
.asset-copy-button { flex: 0 0 auto; padding: 4px 8px; color: var(--muted); border: 1px solid #353535; border-radius: 6px; background: #141414; font-family: var(--font-display); font-size: 11px; font-weight: 600; line-height: 1.2; }
.asset-copy-button:hover { color: var(--lime); border-color: var(--moss); }
.asset-detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-top: 15px; }
.asset-panel { padding: 22px; border: 1px solid var(--line); border-radius: 10px; background: white; }
.asset-panel-heading { display: flex; align-items: start; justify-content: space-between; gap: 15px; }
.asset-panel-heading h3 { margin-top: 7px; font-size: 19px; letter-spacing: -.5px; }
.asset-panel-icon { color: var(--moss); font-size: 10px; font-weight: 800; }
.asset-facts { margin-top: 20px; }
.asset-facts div { display: flex; justify-content: space-between; align-items: flex-start; gap: 15px; padding: 10px 0; border-top: 1px solid #edf0eb; }
.asset-facts dt { color: #89928d; font-size: 13px; font-weight: 700; flex: 0 0 auto; }
.asset-facts dd { max-width: 68%; margin: 0; overflow-wrap: anywhere; color: var(--ink); font-size: 14px; font-weight: 700; text-align: right; }
.asset-fact-value { display: inline-flex; align-items: flex-start; justify-content: flex-end; gap: 8px; max-width: 100%; }
.asset-token-name { display: grid; gap: 4px; justify-items: end; }
.asset-token-name small { display: block; color: #8f9a92; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; font-weight: 500; word-break: break-all; }
.asset-facts a { color: var(--moss); text-decoration: none; }
.asset-facts code { color: #c7ffd0; font-size: 12px; }
.metadata-panel, .files-panel { margin-top: 15px; }
.metadata-summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 15px; margin-top: 21px; }
.metadata-summary div { padding: 13px; background: #f5f7f2; border-radius: 6px; }
.metadata-summary span { display: block; color: #89928d; font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: .5px; }
.metadata-summary strong { display: block; margin-top: 6px; overflow: hidden; font-size: 15px; text-overflow: ellipsis; white-space: nowrap; }
.metadata-content details { margin-top: 15px; }
.metadata-content summary { color: var(--moss); cursor: pointer; font-size: 13px; font-weight: 800; }
.metadata-content pre { max-height: 260px; padding: 14px; margin-top: 10px; overflow: auto; color: #536158; background: #f5f7f2; border-radius: 6px; font-size: 13px; line-height: 1.55; white-space: pre-wrap; }
.asset-muted { margin-top: 20px; color: #89928d; font-size: 14px; line-height: 1.55; }
.file-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 21px; }
.file-card { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 13px; color: var(--ink); border: 1px solid #e0e5dc; border-radius: 7px; background: #f8faf6; text-decoration: none; }
.file-card:hover { border-color: var(--moss); background: white; }
.file-card-featured { grid-column: span 1; padding: 8px; }
.file-preview { width: 50px; height: 50px; flex: 0 0 auto; overflow: hidden; border-radius: 4px; background: #0d120e !important; padding: 2px; }
.file-preview img { width: 100%; height: 100%; object-fit: contain; }
.file-type { display: grid; place-items: center; width: 37px; height: 37px; flex: 0 0 auto; color: var(--deep-moss); background: var(--lime); border-radius: 5px; font-size: 11px; font-weight: 900; }
.file-card-copy { min-width: 0; flex: 1; }
.file-card-copy strong, .file-card-copy small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.file-card-copy strong { font-size: 14px; }
.file-card-copy small { margin-top: 4px; color: #89928d; font-size: 12px; }
.file-card > .button-arrow { color: var(--moss); }
.asset-lightbox { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; padding: 24px; background: rgba(0, 0, 0, .82); backdrop-filter: blur(6px); }
.asset-lightbox-panel { width: min(860px, 100%); max-height: calc(100vh - 48px); display: grid; gap: 14px; padding: 20px; border: 1px solid var(--line); border-radius: 14px; background: #111; }
.asset-lightbox-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.asset-lightbox-head strong { font-size: 16px; color: var(--ink); }
.asset-lightbox-media { display: grid; place-items: center; max-height: calc(100vh - 150px); overflow: auto; padding: 12px; border-radius: 10px; background: #080808; }
.asset-lightbox-media img { max-width: 100%; max-height: calc(100vh - 180px); object-fit: contain; border-radius: 6px; }
@media (max-width: 900px) { .asset-identity-card { grid-template-columns: 140px minmax(0, 1fr); }.asset-visual { width: 140px; height: 128px; }.asset-identity-actions { grid-column: 1 / -1; flex-direction: row; flex-wrap: wrap; align-items: center; justify-content: flex-start; }.file-grid { grid-template-columns: 1fr 1fr; }.file-card-featured { grid-column: span 2; } }
@media (max-width: 560px) { .asset-browser { padding: 22px 16px; }.asset-browser-head { flex-direction: column; }.asset-search { align-items: stretch; flex-direction: column; }.asset-search .primary-button { justify-content: center; }.asset-detail-grid { grid-template-columns: 1fr; }.metadata-summary { grid-template-columns: 1fr; gap: 8px; }.file-grid { grid-template-columns: 1fr; }.file-card-featured { grid-column: span 1; }.asset-identity-card { grid-template-columns: 1fr; gap: 14px; padding: 16px; }.asset-visual { width: 100%; height: 180px; }.asset-identity-copy h3 { font-size: 20px; }.asset-facts div { flex-direction: column; gap: 4px; }.asset-facts dd { max-width: 100%; text-align: left; }.asset-fact-value { justify-content: flex-start; }.asset-token-name { justify-items: start; } }
`;


export default function AssetPlatform({ initialAssetId }: { initialAssetId: string }) {
  return <div className="platform-shell"><style>{assetBrowserStyles}</style><PlatformHeader /><main id="main-content" tabIndex={-1} className="page-main"><section className="hero"><div><span className="eyebrow"><span className="eyebrow-icon">⌕</span>Asset intelligence</span><h1>Know what your token carries</h1><p>Inspect the on-chain record, metadata, and files created when an asset was minted.</p></div></section><AssetBrowser key={initialAssetId} initialAssetId={initialAssetId} /></main><PlatformFooter /></div>;
}
