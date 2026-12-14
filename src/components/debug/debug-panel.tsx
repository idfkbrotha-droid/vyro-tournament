"use client";

import { Check, RefreshCw, TriangleAlert, X } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Wordmark } from "@/components/site/nav";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type CheckState = "ok" | "warn" | "fail";
type CheckItem = { id: string; label: string; state: CheckState; detail: string };
type Report = {
  checks: CheckItem[];
  environment: {
    host: string;
    stage: string;
    region: string | null;
    commit: string | null;
    node: string;
  };
  checkedAt: string;
};

const LOOK: Record<CheckState, { icon: typeof Check; word: string; tone: string; tile: string }> = {
  ok: { icon: Check, word: "OK", tone: "text-win", tile: "bg-win text-ink" },
  warn: { icon: TriangleAlert, word: "Note", tone: "text-sun", tile: "bg-sun text-ink" },
  fail: { icon: X, word: "Problem", tone: "text-loss", tile: "bg-loss text-ink" },
};

export function DebugPanel() {
  const [report, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  const [running, setRunning] = useState(true);

  const run = useCallback(async () => {
    setRunning(true);
    try {
      const response = await fetch("/api/debug", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setReport(await response.json());
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setRunning(false);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(run, 0);
    return () => clearTimeout(first);
  }, [run]);

  const problems = report?.checks.filter((c) => c.state === "fail").length ?? 0;
  const env = report?.environment;
  const facts = env
    ? [
        ["Host", env.host],
        ["Stage", env.stage],
        ["Region", env.region ?? "—"],
        ["Commit", env.commit ?? "—"],
        ["Node", env.node],
      ]
    : [];

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/" aria-label="Back to the site">
            <Wordmark className="text-lg" />
          </Link>
          <Badge
            variant="outline"
            className="border-sun/30 font-mono text-[10px] tracking-widest text-sun uppercase"
          >
            Debug
          </Badge>
        </div>
        <Button variant="outline" className="rounded-full" onClick={run} disabled={running}>
          <RefreshCw className={cn(running && "animate-spin")} /> Run again
        </Button>
      </header>

      <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
        {report === null
          ? "Checking"
          : problems === 0
            ? "All good"
            : problems === 1
              ? "1 problem"
              : `${problems} problems`}
        <span className={problems > 0 ? "text-loss" : "text-sun"}>.</span>
      </h1>
      <p className="mt-3 mb-8 text-muted-foreground">
        Live checks against this deployment. Nothing secret is shown here.
      </p>

      {failed && (
        <Alert variant="destructive" className="mb-6 border-loss/40 bg-loss/10">
          <TriangleAlert />
          <AlertTitle>The checks didn&apos;t run</AlertTitle>
          <AlertDescription>
            The debug endpoint didn&apos;t answer. Check the deployment&apos;s function logs, then
            run it again.
          </AlertDescription>
        </Alert>
      )}

      <div className="lit overflow-hidden rounded-3xl">
        {report === null && !failed
          ? [0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4 border-b border-sun/10 p-5 last:border-0">
                <Skeleton className="size-10 rounded-xl bg-sun/10" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-40 bg-sun/10" />
                  <Skeleton className="h-3 w-3/4 bg-sun/10" />
                </div>
              </div>
            ))
          : report?.checks.map((check, i) => {
              const look = LOOK[check.state];
              return (
                <motion.div
                  key={check.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] }}
                  className="flex items-start gap-4 border-b border-sun/10 p-5 last:border-0"
                >
                  <div
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-xl",
                      look.tile,
                    )}
                  >
                    <look.icon className="size-5" strokeWidth={2.8} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-sans text-base font-semibold">{check.label}</h2>
                      <span
                        className={cn(
                          "font-mono text-[11px] font-bold tracking-widest uppercase",
                          look.tone,
                        )}
                      >
                        {look.word}
                      </span>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {check.detail}
                    </p>
                  </div>
                </motion.div>
              );
            })}
      </div>

      {env && (
        <div className="lit mt-5 rounded-3xl p-5">
          <p className="mb-4 font-mono text-[11px] tracking-widest text-muted-foreground uppercase">
            Environment
          </p>
          <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-5">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="font-mono text-[10px] tracking-widest text-foreground/45 uppercase">
                  {label}
                </dt>
                <dd className="mt-1 truncate font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <Separator className="my-4 bg-sun/10" />
          <p className="font-mono text-xs text-muted-foreground">
            Checked {new Date(report!.checkedAt).toLocaleTimeString()}
          </p>
        </div>
      )}
    </main>
  );
}
