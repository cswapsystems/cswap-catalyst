import type { ReactNode } from "react";
import "./preview.css";

export const metadata = {
  title: "CSWAP Systems | Mainnet wallet",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
