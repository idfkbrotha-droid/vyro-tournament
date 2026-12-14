import type { Metadata } from "next";
import { DebugPanel } from "@/components/debug/debug-panel";

export const metadata: Metadata = {
  title: "Debug — Vyro Tournament",
  robots: { index: false, follow: false },
};

export default function DebugPage() {
  return <DebugPanel />;
}
