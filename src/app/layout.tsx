import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Martian_Mono, Unbounded } from "next/font/google";
import { Cursor } from "@/components/fx/cursor";
import { GlyphField } from "@/components/fx/glyph-field";
import { LightSystem } from "@/components/fx/light-system";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const display = Unbounded({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "600", "800", "900"],
});

const body = Instrument_Sans({
  variable: "--font-body",
  subsets: ["latin"],
});

const code = Martian_Mono({
  variable: "--font-code",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "Vyro Tournament — Enter your duo",
  description:
    "Apply for the Vyro Tournament with your teammate. Every entry is reviewed by hand.",
};

export const viewport: Viewport = {
  themeColor: "#0b0902",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${code.variable} dark h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <div className="vy-backdrop" aria-hidden />
        <GlyphField />
        <LightSystem />
        <TooltipProvider delay={150}>{children}</TooltipProvider>
        <Toaster theme="dark" position="bottom-center" />
        <Cursor />
      </body>
    </html>
  );
}
