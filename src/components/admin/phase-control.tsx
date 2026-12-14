"use client";

import { Loader2, Play, RotateCcw, Trophy, Undo2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Bracket } from "@/components/tournament/bracket";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MAX_TEAMS, type Team, type Tournament } from "@/lib/types";

type Confirm =
  | { kind: "start" }
  | { kind: "reset" }
  | { kind: "eliminate"; team: Team }
  | null;

const name = (team: Team) => `@${team.a} & @${team.b}`;

/**
 * Phase control for the review panel: the START PHASE 2 button while
 * applications are open, then the editable bracket.
 */
export function PhaseControl({
  acceptedCount,
  onSignedOut,
}: {
  acceptedCount: number;
  onSignedOut: () => void;
}) {
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/tournament", {
        cache: "no-store",
      });
      if (response.status === 401) return onSignedOut();
      if (response.ok) setTournament((await response.json()).tournament);
    } catch {
      /* the next poll retries */
    }
  }, [onSignedOut]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 15000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  async function act(body: { action: string; teamId?: string }, done: string) {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/tournament", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (response.status === 401) return onSignedOut();
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setTournament(data.tournament);
      toast(done);
    } catch (err) {
      toast.error(
        err instanceof Error && err.message ? err.message : "That didn't work.",
      );
    } finally {
      setBusy(false);
    }
  }

  function runConfirmed() {
    if (!confirm) return;
    const current = confirm;
    setConfirm(null);
    if (current.kind === "start")
      act(
        { action: "start" },
        "Phase 2 started. The home page is now the bracket.",
      );
    if (current.kind === "reset")
      act({ action: "reset" }, "Bracket cleared. Applications are open again.");
    if (current.kind === "eliminate")
      act(
        { action: "eliminate", teamId: current.team.id },
        `Eliminated ${name(current.team)}`,
      );
  }

  if (!tournament) return null;

  const champion = tournament.teams.find(
    (team) => team.id === tournament.champion,
  );
  const canStart = acceptedCount >= 2 && acceptedCount <= MAX_TEAMS;

  return (
    <section className="mb-10" aria-label="Tournament phase">
      {tournament.phase === "applications" ? (
        <div className="lit flex flex-wrap items-center justify-between gap-5 rounded-3xl p-6">
          <div className="max-w-md">
            <Badge
              variant="outline"
              className="mb-3 border-sun/30 font-mono text-[10px] tracking-widest text-sun uppercase"
            >
              Phase 1 · Applications
            </Badge>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Starting Phase 2 closes applications and turns the home page into
              a bracket of the{" "}
              <span className="font-semibold text-foreground">
                {acceptedCount} of {MAX_TEAMS}
              </span>{" "}
              accepted duos.
              {!canStart && " Accept at least two duos first."}
            </p>
          </div>
          <Button
            size="lg"
            disabled={!canStart || busy}
            onClick={() => setConfirm({ kind: "start" })}
            className="h-16 rounded-2xl bg-loss px-9 font-display text-lg font-black tracking-wide text-ink uppercase hover:bg-loss/85"
          >
            {busy ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <Play className="size-5 fill-current" />
            )}
            Start Phase 2
          </Button>
        </div>
      ) : (
        <div className="lit rounded-3xl p-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <Badge
                variant="outline"
                className="mb-3 border-sun/30 font-mono text-[10px] tracking-widest text-sun uppercase"
              >
                {tournament.phase === "finished"
                  ? "Finished"
                  : "Phase 2 · Bracket"}
              </Badge>
              {champion ? (
                <p className="flex items-center gap-2 font-display text-lg font-black">
                  <Trophy className="size-5 text-sun" /> {name(champion)} won.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Press the cross next to a duo to eliminate them. Their
                  opponent goes through.
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="rounded-full"
                disabled={busy || tournament.history.length === 0}
                onClick={() =>
                  act({ action: "undo" }, "Last elimination undone.")
                }
              >
                <Undo2 /> Undo last
              </Button>
              <Button
                variant="outline"
                className="rounded-full border-loss/40 text-loss hover:bg-loss/15 hover:text-loss"
                disabled={busy}
                onClick={() => setConfirm({ kind: "reset" })}
              >
                <RotateCcw /> Back to Phase 1
              </Button>
            </div>
          </div>
          <Bracket
            tournament={tournament}
            onEliminate={
              tournament.phase === "bracket" && !busy
                ? (team) => setConfirm({ kind: "eliminate", team })
                : undefined
            }
          />
        </div>
      )}

      <AlertDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
      >
        <AlertDialogContent className="border-sun/20 bg-popover">
          {confirm && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle className="font-display">
                  {confirm.kind === "start" && "Start Phase 2?"}
                  {confirm.kind === "reset" && "Go back to Phase 1?"}
                  {confirm.kind === "eliminate" &&
                    `Eliminate ${name(confirm.team)}?`}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {confirm.kind === "start" &&
                    `The home page is replaced by a bracket of the ${acceptedCount} accepted duos, drawn in random order, and nobody can apply any more. Pending and declined entries are left out.`}
                  {confirm.kind === "reset" &&
                    "The bracket and every result in it are deleted, and the home page goes back to applications. Entries and their statuses are kept. This can't be undone."}
                  {confirm.kind === "eliminate" &&
                    "They are out and their opponent moves on. You can reverse this with Undo last."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="rounded-full">
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction
                  className="rounded-full bg-loss text-ink hover:bg-loss/80"
                  onClick={runConfirmed}
                >
                  {confirm.kind === "start" && "Start Phase 2"}
                  {confirm.kind === "reset" && "Delete bracket"}
                  {confirm.kind === "eliminate" && "Eliminate"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
