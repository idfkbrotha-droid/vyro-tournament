"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Wordmark } from "@/components/site/nav";
import type { Tournament } from "@/lib/types";
import { BracketPage, WinnerPage } from "./phase-two";

const POLL_MS = 8000;

/**
 * Decides what the home page is: the applications site (passed in as
 * children), the live bracket, or the winner page. It re-checks every few
 * seconds, so the page changes by itself when an admin moves things on.
 */
export function HomeSwitch({ children }: { children: ReactNode }) {
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/tournament", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setTournament(await response.json());
    } catch {
      // if the phase can't be read, fall back to the applications site
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  const phase = tournament?.phase ?? (failed ? "applications" : null);

  return (
    <AnimatePresence mode="wait">
      {phase === null ? (
        <motion.div
          key="loading"
          exit={{ opacity: 0 }}
          className="flex flex-1 items-center justify-center"
          aria-label="Loading"
        >
          <motion.div
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1.6, repeat: Infinity }}
          >
            <Wordmark className="text-2xl" />
          </motion.div>
        </motion.div>
      ) : (
        <motion.div
          key={phase}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          className="flex flex-1 flex-col"
        >
          {phase === "applications" && children}
          {phase === "bracket" && tournament && <BracketPage tournament={tournament} />}
          {phase === "finished" && tournament && <WinnerPage tournament={tournament} />}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
