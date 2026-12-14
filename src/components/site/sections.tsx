"use client";

import { Eye, MessageSquareText, Users } from "lucide-react";
import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import Link from "next/link";
import { useRef } from "react";
import { Reveal, RiseText } from "@/components/fx/reveal";
import { Tilt } from "@/components/fx/tilt";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Separator } from "@/components/ui/separator";
import { Wordmark } from "./nav";

/* ───────────── Marquee ───────────── */

const TICKER = ["Duos only", "#", "Read by hand", "+", "One entry per team", "*", "Make it count", "@"];

export function Marquee() {
  const row = [...TICKER, ...TICKER, ...TICKER];
  return (
    <div className="relative -rotate-1 overflow-hidden border-y border-sun/20 bg-sun py-4 text-ink">
      <div className="vy-marquee flex w-max gap-10 font-display text-lg font-black tracking-tight uppercase sm:text-2xl">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0 gap-10" aria-hidden={copy === 1}>
            {row.map((item, i) => (
              <span key={i} className={item.length === 1 ? "font-mono opacity-60" : ""}>
                {item}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───────────── Manifesto: words light up as you scroll ───────────── */

const MANIFESTO =
  "Two players. One application. No bots, no auto-filters, no luck of the draw. Someone on the Vyro team reads every entry and decides who makes the bracket — so make yours count.";

function Word({
  children,
  progress,
  range,
}: {
  children: string;
  progress: MotionValue<number>;
  range: [number, number];
}) {
  const opacity = useTransform(progress, range, [0.12, 1]);
  const color = useTransform(progress, range, ["#fbf3d0", "#ffd21f"]);
  return (
    <motion.span style={{ opacity, color }} className="mr-[0.28em] inline-block">
      {children}
    </motion.span>
  );
}

export function Manifesto() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const words = MANIFESTO.split(" ");

  return (
    <section className="mx-auto max-w-5xl px-6 py-36 sm:py-52">
      <p className="mb-8 font-mono text-xs tracking-[0.3em] text-sun uppercase">{"// The deal"}</p>
      <div
        ref={ref}
        className="font-display text-3xl leading-[1.18] font-semibold tracking-tight sm:text-5xl md:text-6xl"
      >
        {words.map((word, i) => (
          <Word
            key={i}
            progress={scrollYProgress}
            range={[i / words.length, Math.min(1, (i + 3) / words.length)]}
          >
            {word}
          </Word>
        ))}
      </div>
    </section>
  );
}

/* ───────────── Steps ───────────── */

const STEPS = [
  {
    icon: Users,
    glyph: "#",
    title: "Lock in your duo",
    body: "Drop your Discord username and your teammate's. One entry covers both of you.",
  },
  {
    icon: MessageSquareText,
    glyph: "+",
    title: "Make your case",
    body: "Tell us why you two should be in the tourney. Short and honest beats long and loud.",
  },
  {
    icon: Eye,
    glyph: "@",
    title: "Watch your card",
    body: "Your entry turns into a live status card on this page — pending, accepted or declined.",
  },
];

export function Steps() {
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-6 pb-36">
      <div className="mb-14 flex flex-col gap-4">
        <p className="font-mono text-xs tracking-[0.3em] text-sun uppercase">{"// How it works"}</p>
        <h2 className="max-w-3xl text-4xl leading-[1.05] font-black tracking-tight sm:text-6xl">
          <RiseText text="Three steps." />{" "}
          <RiseText text="Then it's on us." className="text-foreground/40" delay={0.15} />
        </h2>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {STEPS.map((step, i) => (
          <Reveal key={step.title} delay={i * 0.12}>
            <Tilt className="lit group h-full rounded-3xl p-7">
              <div className="flex items-start justify-between">
                <div
                  className="flex size-12 items-center justify-center rounded-2xl bg-sun text-ink"
                  style={{ transform: "translateZ(40px)" }}
                >
                  <step.icon className="size-5" strokeWidth={2.2} />
                </div>
                <span className="font-mono text-6xl leading-none font-bold text-sun/10 transition-all duration-500 group-hover:rotate-90 group-hover:text-sun/50">
                  {step.glyph}
                </span>
              </div>
              <div style={{ transform: "translateZ(24px)" }}>
                <p className="mt-10 font-mono text-xs text-sun/70">0{i + 1}</p>
                <h3 className="mt-2 text-xl font-semibold tracking-tight">{step.title}</h3>
                <p className="mt-3 leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            </Tilt>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ───────────── FAQ ───────────── */

const FAQ = [
  {
    q: "How do I find out if we're in?",
    a: "Come back to this page. Your status card updates on its own: yellow while it's pending, green with a check when you're accepted, red with a cross if it's a no.",
  },
  {
    q: "Does my teammate need to apply too?",
    a: "No. One entry covers the duo — whoever submits just needs both Discord usernames.",
  },
  {
    q: "Can I change my entry after sending it?",
    a: "Not from here. Entries lock once they're submitted so reviewers always see the same thing you sent.",
  },
  {
    q: "I opened the site on another device and my card is gone.",
    a: "Your entry is remembered with a cookie in the browser you applied from. Open the site in that browser again and the card will be there.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-6 pb-36">
      <Reveal>
        <p className="mb-4 font-mono text-xs tracking-[0.3em] text-sun uppercase">{"// FAQ"}</p>
        <h2 className="mb-10 text-4xl font-black tracking-tight sm:text-5xl">Good to know.</h2>
      </Reveal>
      <Reveal delay={0.1}>
        <div className="lit rounded-3xl px-6 py-2 sm:px-8">
          <Accordion>
            {FAQ.map((item) => (
              <AccordionItem key={item.q} value={item.q}>
                <AccordionTrigger className="py-5 text-base font-medium hover:text-sun hover:no-underline sm:text-lg">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="pb-5 text-base leading-relaxed text-muted-foreground">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </Reveal>
    </section>
  );
}

/* ───────────── Footer ───────────── */

export function Footer() {
  return (
    <footer className="relative overflow-hidden px-6 pb-10">
      <div className="mx-auto max-w-6xl">
        <Separator className="mb-8 bg-sun/15" />
        <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
          <Wordmark className="text-foreground" />
          <Link href="/admin" className="transition-colors hover:text-sun">
            Staff
          </Link>
        </div>
      </div>
      <p
        aria-hidden
        className="vy-outline pointer-events-none mt-10 text-center font-display text-[19vw] leading-[0.8] font-black tracking-[-0.04em] select-none"
      >
        VYRO
      </p>
    </footer>
  );
}
