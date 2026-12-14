"use client";

import { Check, X } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { roundName, type Match, type Team, type Tournament } from "@/lib/types";
import { cn } from "@/lib/utils";

type SlotState = "open" | "won" | "out" | "empty";

function TeamRow({
  team,
  state,
  emptyLabel,
  onEliminate,
}: {
  team: Team | null;
  state: SlotState;
  emptyLabel: string;
  onEliminate?: (team: Team) => void;
}) {
  if (!team) {
    return (
      <div className="flex h-11 items-center px-3.5 font-mono text-[11px] tracking-widest text-foreground/30 uppercase">
        {emptyLabel}
      </div>
    );
  }
  return (
    <div
      className={cn(
        "flex h-11 items-center gap-2.5 px-3.5 transition-colors duration-500",
        state === "won" && "bg-sun/10",
        state === "out" && "bg-loss/5",
      )}
    >
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full",
          state === "won" && "bg-sun text-ink",
          state === "out" && "bg-loss/20 text-loss",
          state === "open" && "border border-sun/30",
        )}
        aria-hidden
      >
        {state === "won" && <Check className="size-3" strokeWidth={3.2} />}
        {state === "out" && <X className="size-3" strokeWidth={3.2} />}
      </span>
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-sm font-medium",
          state === "won" && "text-sun",
          state === "out" && "text-foreground/35 line-through",
        )}
      >
        @{team.a} <span className="opacity-50">&</span> @{team.b}
        <span className="sr-only">
          {state === "won" ? " — won" : state === "out" ? " — eliminated" : ""}
        </span>
      </span>
      {onEliminate && state === "open" && (
        <Button
          size="icon-xs"
          variant="outline"
          onClick={() => onEliminate(team)}
          aria-label={`Eliminate @${team.a} and @${team.b}`}
          className="rounded-full border-loss/40 text-loss hover:bg-loss/15 hover:text-loss"
        >
          <X strokeWidth={3} />
        </Button>
      )}
    </div>
  );
}

function MatchCard({
  match,
  teams,
  editable,
  onEliminate,
}: {
  match: Match;
  teams: Map<string, Team>;
  editable: boolean;
  onEliminate?: (team: Team) => void;
}) {
  const [first, second] = match.teams.map((id) => (id ? (teams.get(id) ?? null) : null));
  const playable = !!first && !!second && match.winner === null;

  function stateOf(team: Team | null): SlotState {
    if (!team) return "empty";
    if (match.winner === null) return "open";
    return match.winner === team.id ? "won" : "out";
  }

  return (
    <div className="lit relative w-72 rounded-2xl">
      <span className="vy-match-stub" aria-hidden />
      <div className="overflow-hidden rounded-2xl">
        <TeamRow
          team={first}
          state={stateOf(first)}
          emptyLabel="Waiting"
          onEliminate={editable && playable ? onEliminate : undefined}
        />
        <div className="border-t border-sun/10" />
        <TeamRow
          team={second}
          state={stateOf(second)}
          emptyLabel={match.bye ? "Bye" : "Waiting"}
          onEliminate={editable && playable ? onEliminate : undefined}
        />
      </div>
    </div>
  );
}

/** The single-elimination tree. Pass `onEliminate` to make it editable. */
export function Bracket({
  tournament,
  onEliminate,
}: {
  tournament: Tournament;
  onEliminate?: (team: Team) => void;
}) {
  const teams = new Map(tournament.teams.map((team) => [team.id, team]));
  const total = tournament.rounds.length;

  return (
    <div className="overflow-x-auto pb-4">
      <div className="vy-bracket">
        {tournament.rounds.map((round, r) => (
          <motion.div
            key={r}
            className="vy-round"
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: r * 0.12, ease: [0.16, 1, 0.3, 1] }}
          >
            <h3
              className={cn(
                "mb-3 font-mono text-[11px] font-bold tracking-[0.25em] text-sun uppercase",
                r > 0 && "pl-7",
              )}
            >
              {roundName(r, total)}
            </h3>
            <div className="vy-round-body">
              {round.map((match, m) => (
                <div key={m} className="vy-slot">
                  <MatchCard
                    match={match}
                    teams={teams}
                    editable={!!onEliminate}
                    onEliminate={onEliminate}
                  />
                </div>
              ))}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
