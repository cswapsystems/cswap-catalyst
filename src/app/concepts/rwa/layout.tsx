import type { ReactNode } from "react";
import "./concept.css";

export default function RwaConceptLayout({ children }: { children: ReactNode }) {
  return <div className="rwa-concept">{children}</div>;
}
