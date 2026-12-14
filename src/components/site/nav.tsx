"use client";

import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#enter", label: "Enter" },
  { href: "#faq", label: "FAQ" },
];

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2 font-display font-black tracking-tight", className)}>
      <svg viewBox="0 0 25 21" className="h-4 w-auto fill-sun" aria-hidden>
        <path d="M0 0h6.3l6.2 13.3L18.7 0H25l-9.5 21h-6z" />
      </svg>
      VYRO
    </span>
  );
}

export function Nav() {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    const previous = scrollY.getPrevious() ?? 0;
    setHidden(y > previous && y > 400);
    setSolid(y > 40);
  });

  return (
    <motion.header
      initial={{ y: -90, opacity: 0 }}
      animate={{ y: hidden ? -90 : 0, opacity: hidden ? 0 : 1 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-x-0 top-4 z-50 flex justify-center px-4"
    >
      <nav
        className={cn(
          "flex w-full max-w-3xl items-center justify-between rounded-full border py-2 pr-2 pl-5 transition-all duration-500",
          solid
            ? "border-sun/15 bg-ink/70 backdrop-blur-xl"
            : "border-transparent bg-transparent",
        )}
      >
        <a href="#top" aria-label="Vyro Tournament, back to top">
          <Wordmark className="text-base" />
        </a>
        <div className="hidden items-center gap-1 sm:flex">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-full px-3.5 py-1.5 text-sm text-foreground/70 transition-colors hover:bg-sun/10 hover:text-sun"
            >
              {link.label}
            </a>
          ))}
        </div>
        <a
          href="#enter"
          className={cn(buttonVariants({ size: "sm" }), "h-9 rounded-full px-4 font-semibold")}
        >
          Enter now
        </a>
      </nav>
    </motion.header>
  );
}
