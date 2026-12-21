import type { ReactNode } from "react";
import "./preview.css";
import PreviewShell from "./preview-shell";

export const metadata = {
  title: "CSWAP Systems | Mainnet preview",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><PreviewShell>{children}</PreviewShell></body></html>;
}
