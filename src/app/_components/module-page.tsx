import { lucidNetwork } from "@/lib/cardano-network";
import type { ReactNode } from "react";
import PlatformFooter from "./platform-footer";
import PlatformHeader from "./platform-header";

export default function ModulePage({ title, description, children, compact = false }: { title: string; description: string; children: ReactNode; compact?: boolean }) {
  return <div className="platform-shell"><PlatformHeader /><main id="main-content" tabIndex={-1} className="page-main"><section className={compact ? "sr-only" : "hero"}><div><span className="eyebrow">CSWAP · {lucidNetwork}</span><h1>{title}</h1><p>{description}</p></div></section>{children}</main><PlatformFooter /></div>;
}
