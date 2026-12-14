"use client";

import { Trophy } from "lucide-react";
import { motion } from "motion/react";
import { RiseText } from "@/components/fx/reveal";
import { Wordmark } from "@/components/site/nav";
import { Footer } from "@/components/site/sections";
import { Badge } from "@/components/ui/badge";
import { roundName, type Tournament } from "@/lib/types";
import { Bracket } from "./bracket";

const EASE = [0.16, 1, 0.3, 1] as const;

function Header({ label }: { label: string }) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
      <Wordmark className="text-lg" />
      <Badge
        variant="outline"
        className="border-sun/30 font-mono text-[10px] tracking-widest text-sun uppercase"
      >
        {label}
      </Badge>
    </header>
  );
}

/** Home page during Phase 2: the live bracket. */
export function BracketPage({ tournament }: { tournament: Tournament }) {
  const total = tournament.rounds.length;
  const current = tournament.rounds.findIndex((round) =>
    round.some((match) => match.winner === null),
  );
  const out = new Set(
    tournament.rounds.flatMap((round) =>
      round.flatMap((match) =>
        match.winner ? match.teams.filter((id) => id && id !== match.winner) : [],
      ),
    ),
  );
  const left = tournament.teams.length - out.size;

  return (
    <>
      <Header label="Phase 2 · Live" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pb-28">
        <div className="pt-10 pb-14 sm:pt-16">
          <h1 className="text-5xl leading-[1.02] font-black tracking-tight sm:text-8xl">
            <RiseText text="The bracket." />
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.3, ease: EASE }}
            className="mt-6 max-w-xl text-lg text-muted-foreground"
          >
            Applications are closed. {left} of {tournament.teams.length} duos are still in
            {current >= 0 ? ` — now playing: ${roundName(current, total)}.` : "."} This page
            updates on its own.
          </motion.p>
        </div>
        <Bracket tournament={tournament} />
      </main>
      <Footer />
    </>
  );
}

/** Home page once the final is decided. */
export function WinnerPage({ tournament }: { tournament: Tournament }) {
  const champion = tournament.teams.find((team) => team.id === tournament.champion);

  return (
    <>
      <Header label="Final result" />
      <main className="flex-1">
        <section className="mx-auto flex min-h-[78svh] w-full max-w-6xl flex-col items-center justify-center px-6 py-16 text-center">
          <motion.div
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 180, damping: 13, delay: 0.2 }}
            className="flex size-24 items-center justify-center rounded-full bg-sun text-ink"
          >
            <Trophy className="size-11" strokeWidth={2.2} />
          </motion.div>
          <motion.p
            initial={{ opacity: 0, letterSpacing: "1em" }}
            animate={{ opacity: 1, letterSpacing: "0.5em" }}
            transition={{ duration: 1.4, delay: 0.5, ease: EASE }}
            className="mt-10 font-display text-sm font-semibold text-sun uppercase sm:text-lg"
          >
            Champions
          </motion.p>
          {champion && (
            <h1 className="mt-6 max-w-full font-display text-5xl leading-[1.05] font-black tracking-tight sm:text-8xl">
              <motion.span
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1, delay: 0.7, ease: EASE }}
                className="vy-gradient-text block truncate pb-2"
              >
                @{champion.a}
              </motion.span>
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.2, duration: 0.8 }}
                className="my-2 block text-3xl text-foreground/40 sm:text-5xl"
              >
                &
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1, delay: 1.1, ease: EASE }}
                className="vy-gradient-text block truncate pb-2"
              >
                @{champion.b}
              </motion.span>
            </h1>
          )}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 1.6, ease: EASE }}
            className="mt-10 max-w-md text-lg text-muted-foreground"
          >
            Winners of the Vyro Tournament, out of {tournament.teams.length} duos.
          </motion.p>
        </section>

        <section className="mx-auto w-full max-w-6xl px-6 pb-28">
          <h2 className="mb-8 text-3xl font-black tracking-tight sm:text-4xl">How it went.</h2>
          <Bracket tournament={tournament} />
        </section>
      </main>
      <Footer />
    </>
  );
}
