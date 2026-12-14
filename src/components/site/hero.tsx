"use client";

import { ArrowDown, ArrowRight } from "lucide-react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import dynamic from "next/dynamic";
import { useRef } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const HeroScene = dynamic(() => import("./hero-scene"), { ssr: false });

const EASE = [0.16, 1, 0.3, 1] as const;
const LETTERS = "VYRO".split("");

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 });

  const titleScale = useTransform(progress, [0, 0.7], [1, 1.5]);
  const titleOpacity = useTransform(progress, [0, 0.45], [1, 0]);
  const copyY = useTransform(progress, [0, 0.5], [0, -90]);
  const copyOpacity = useTransform(progress, [0, 0.3], [1, 0]);
  const sceneOpacity = useTransform(progress, [0.55, 0.95], [1, 0]);

  return (
    <section ref={ref} className="relative h-[190svh]">
      <div className="sticky top-0 flex h-svh flex-col items-center justify-center overflow-hidden">
        {/* giant wordmark sits behind the 3D mark */}
        <motion.h1
          style={{ scale: titleScale, opacity: titleOpacity }}
          className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-[62%] justify-center font-display text-[25vw] leading-none font-black tracking-[-0.04em] select-none md:text-[21vw]"
          aria-label="Vyro Tournament"
        >
          {LETTERS.map((letter, i) => (
            <span key={letter} className="inline-block overflow-hidden" aria-hidden>
              <motion.span
                className="vy-gradient-text inline-block"
                initial={{ y: "105%" }}
                animate={{ y: "0%" }}
                transition={{ duration: 1.2, delay: 0.15 + i * 0.09, ease: EASE }}
              >
                {letter}
              </motion.span>
            </span>
          ))}
        </motion.h1>

        <motion.div
          style={{ opacity: sceneOpacity }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.8, delay: 0.5, ease: EASE }}
          className="pointer-events-none absolute inset-0"
        >
          <HeroScene />
        </motion.div>

        <motion.div
          style={{ y: copyY, opacity: copyOpacity }}
          className="relative z-10 mt-auto flex w-full max-w-6xl flex-col items-center gap-7 px-6 pb-14 text-center"
        >
          <motion.p
            initial={{ opacity: 0, letterSpacing: "1.2em" }}
            animate={{ opacity: 1, letterSpacing: "0.62em" }}
            transition={{ duration: 1.6, delay: 0.7, ease: EASE }}
            className="font-display text-sm font-semibold text-sun uppercase sm:text-xl"
          >
            Tournament
          </motion.p>
          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.1, delay: 1, ease: EASE }}
            className="max-w-xl text-lg text-balance text-foreground/75 sm:text-xl"
          >
            Bring one teammate. Tell us why you belong on the bracket. Every
            entry is read by a real person.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 1.2, ease: EASE }}
            className="flex flex-wrap items-center justify-center gap-3"
          >
            <a
              href="#enter"
              className={cn(
                buttonVariants({ size: "lg" }),
                "group h-12 rounded-full px-7 font-display text-sm font-semibold transition-colors",
              )}
            >
              Enter your duo
              <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
            </a>
            <a
              href="#how"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-12 rounded-full bg-ink/60 px-7 text-sm",
              )}
            >
              How it works
            </a>
          </motion.div>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 2, duration: 1 }}
            className="flex items-center gap-2 font-mono text-[11px] tracking-widest text-muted-foreground uppercase"
          >
            <motion.span
              animate={{ y: [0, 5, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            >
              <ArrowDown className="size-3.5" />
            </motion.span>
            Scroll
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
