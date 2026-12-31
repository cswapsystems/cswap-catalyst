import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./rwa-embedded.css";
import RwaEmbeddedHeader from "./_components/rwa-embedded-header";
import RwaEmbeddedFooter from "./_components/rwa-embedded-footer";

export const metadata: Metadata = {
  title: "CSWAP | Real World Assets Marketplace",
  description: "Buy and sell tokenized real-world assets and fractional tokens on Cardano.",
};

export default function RwaEmbeddedLayout({ children }: { children: ReactNode }) {
  return (
    <div className="rwa-embedded-shell">
      <RwaEmbeddedHeader />
      <main id="main-content" tabIndex={-1} className="page-main rwa-embedded-main">
        {children}
      </main>
      <RwaEmbeddedFooter />
    </div>
  );
}
