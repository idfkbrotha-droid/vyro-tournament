"use client";

import {
  Check,
  Eye,
  Hourglass,
  Inbox,
  Loader2,
  LogOut,
  MoreHorizontal,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Wordmark } from "@/components/site/nav";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { MAX_TEAMS, shortId, type Submission, type SubmissionStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PhaseControl } from "./phase-control";
import { SecurityPanel } from "./security-panel";

type Filter = "all" | SubmissionStatus;
type Confirm = { kind: "decline" | "delete"; submission: Submission } | null;

const STATUS_META: Record<
  SubmissionStatus,
  { label: string; icon: typeof Check; className: string }
> = {
  pending: { label: "Pending", icon: Hourglass, className: "border-sun/40 bg-sun/10 text-sun" },
  accepted: { label: "Accepted", icon: Check, className: "border-win/40 bg-win/10 text-win" },
  declined: { label: "Declined", icon: X, className: "border-loss/40 bg-loss/10 text-loss" },
};

function StatusBadge({ status }: { status: SubmissionStatus }) {
  const meta = STATUS_META[status];
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-mono text-[11px]", meta.className)}>
      <meta.icon className="size-3" strokeWidth={2.6} />
      {meta.label}
    </Badge>
  );
}

function timeAgo(iso: string) {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  const steps: [number, string][] = [
    [60, "s"],
    [60, "m"],
    [24, "h"],
    [7, "d"],
  ];
  let value = seconds;
  let unit = "s";
  for (const [size, label] of steps) {
    unit = label;
    if (value < size) break;
    value = Math.floor(value / size);
    if (label === "d") unit = "w";
  }
  return `${value}${unit} ago`;
}

function Stat({
  label,
  value,
  icon: Icon,
  tone,
  delay,
}: {
  label: string;
  value: number;
  icon: typeof Check;
  tone: string;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.8, delay, ease: [0.16, 1, 0.3, 1] }}
      className="lit rounded-3xl p-5"
    >
      <div className="flex items-center justify-between">
        <p className="font-mono text-[11px] tracking-widest text-muted-foreground uppercase">{label}</p>
        <Icon className={cn("size-4", tone)} />
      </div>
      <p className={cn("mt-4 font-display text-4xl font-black tabular-nums", tone)}>{value}</p>
    </motion.div>
  );
}

export function ReviewPanel({ onSignedOut }: { onSignedOut: () => void }) {
  const [submissions, setSubmissions] = useState<Submission[] | null>(null);
  const [filter, setFilter] = useState<Filter>("pending");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [viewing, setViewing] = useState<Submission | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const load = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      try {
        const response = await fetch("/api/admin/submissions", { cache: "no-store" });
        if (response.status === 401) return onSignedOut();
        if (!response.ok) throw new Error();
        const data: { submissions: Submission[] } = await response.json();
        setSubmissions(data.submissions);
      } catch {
        if (manual) toast.error("Couldn't load entries.");
      } finally {
        if (manual) setRefreshing(false);
      }
    },
    [onSignedOut],
  );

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

  async function review(submission: Submission, status: SubmissionStatus) {
    setBusy(submission.id);
    try {
      const response = await fetch(`/api/admin/submissions/${submission.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (response.status === 401) return onSignedOut();
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      const updated: Submission = data.submission;
      setSubmissions((list) => list?.map((s) => (s.id === updated.id ? updated : s)) ?? null);
      setViewing((current) => (current?.id === updated.id ? updated : current));
      const who = `@${submission.discord} & @${submission.teammate}`;
      if (status === "accepted") toast.success(`Accepted ${who}`);
      else if (status === "declined") toast.error(`Declined ${who}`);
      else toast(`Moved ${who} back to pending`);
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Couldn't update that entry.");
    } finally {
      setBusy(null);
    }
  }

  async function remove(submission: Submission) {
    setBusy(submission.id);
    try {
      const response = await fetch(`/api/admin/submissions/${submission.id}`, { method: "DELETE" });
      if (response.status === 401) return onSignedOut();
      if (!response.ok) throw new Error();
      setSubmissions((list) => list?.filter((s) => s.id !== submission.id) ?? null);
      setViewing(null);
      toast(`Deleted entry #${shortId(submission.id)}`);
    } catch {
      toast.error("Couldn't delete that entry.");
    } finally {
      setBusy(null);
    }
  }

  async function signOut() {
    await fetch("/api/admin/session", { method: "DELETE" });
    onSignedOut();
  }

  const counts = useMemo(() => {
    const list = submissions ?? [];
    return {
      all: list.length,
      pending: list.filter((s) => s.status === "pending").length,
      accepted: list.filter((s) => s.status === "accepted").length,
      declined: list.filter((s) => s.status === "declined").length,
    };
  }, [submissions]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (submissions ?? []).filter(
      (s) =>
        (filter === "all" || s.status === filter) &&
        (!needle ||
          s.discord.toLowerCase().includes(needle) ||
          s.teammate.toLowerCase().includes(needle) ||
          s.reason.toLowerCase().includes(needle) ||
          s.id.toLowerCase().startsWith(needle)),
    );
  }, [submissions, filter, query]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/" aria-label="Back to the site">
            <Wordmark className="text-lg" />
          </Link>
          <Badge variant="outline" className="border-sun/30 font-mono text-[10px] tracking-widest text-sun uppercase">
            Review panel
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-full"
                  onClick={() => load(true)}
                  aria-label="Refresh entries"
                />
              }
            >
              <RefreshCw className={cn(refreshing && "animate-spin")} />
            </TooltipTrigger>
            <TooltipContent>Refresh</TooltipContent>
          </Tooltip>
          <Button variant="outline" className="rounded-full" onClick={signOut}>
            <LogOut /> Sign out
          </Button>
        </div>
      </header>

      <h1 className="mb-8 text-4xl font-black tracking-tight sm:text-5xl">
        Entries<span className="text-sun">.</span>
      </h1>

      <PhaseControl acceptedCount={counts.accepted} onSignedOut={onSignedOut} />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total" value={counts.all} icon={Inbox} tone="text-foreground" delay={0} />
        <Stat label="Pending" value={counts.pending} icon={Hourglass} tone="text-sun" delay={0.07} />
        <Stat label={`Accepted · max ${MAX_TEAMS}`} value={counts.accepted} icon={Check} tone="text-win" delay={0.14} />
        <Stat label="Declined" value={counts.declined} icon={X} tone="text-loss" delay={0.21} />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
          <TabsList className="h-10 rounded-full bg-ink/60 p-1 backdrop-blur-md">
            {(["pending", "accepted", "declined", "all"] as Filter[]).map((key) => (
              <TabsTrigger key={key} value={key} className="rounded-full px-3.5 capitalize">
                {key}
                <span className="font-mono text-[10px] tabular-nums opacity-60">{counts[key]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, reason or ID"
            aria-label="Search entries"
            className="h-10 rounded-full bg-ink/60 pl-10 backdrop-blur-md"
          />
        </div>
      </div>

      <div className="lit overflow-hidden rounded-3xl">
        {submissions === null ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 rounded-xl bg-sun/10" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-20 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-sun/10 text-sun">
              <Inbox className="size-6" />
            </div>
            <p className="font-display text-lg font-semibold">
              {query ? "No matches" : filter === "pending" ? "Queue is clear" : "Nothing here yet"}
            </p>
            <p className="max-w-xs text-sm text-muted-foreground">
              {query
                ? "Try a different name or clear the search."
                : filter === "pending"
                  ? "Every entry has been reviewed. New ones show up here on their own."
                  : "Entries land here as soon as you review them."}
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-sun/10 hover:bg-transparent">
                <TableHead className="pl-5">Duo</TableHead>
                <TableHead className="hidden md:table-cell">Why them</TableHead>
                <TableHead className="hidden sm:table-cell">Sent</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-5 text-right">Decision</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <AnimatePresence initial={false}>
                {visible.map((s) => (
                  <motion.tr
                    key={s.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.35 }}
                    onClick={() => setViewing(s)}
                    className="border-b border-sun/10 transition-colors last:border-0 hover:bg-sun/5"
                  >
                    <TableCell className="py-3.5 pl-5">
                      <div className="flex items-center gap-3">
                        <Avatar className="size-9 border border-sun/20">
                          <AvatarFallback className="bg-sun/10 font-mono text-xs font-bold text-sun">
                            {s.discord.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate font-medium">@{s.discord}</p>
                          <p className="truncate text-xs text-muted-foreground">with @{s.teammate}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden max-w-xs md:table-cell">
                      <p className="truncate text-muted-foreground">{s.reason}</p>
                    </TableCell>
                    <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">
                      {timeAgo(s.createdAt)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={s.status} />
                    </TableCell>
                    <TableCell className="pr-5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        {busy === s.id ? (
                          <Loader2 className="mr-2 size-4 animate-spin text-sun" />
                        ) : (
                          <>
                            {s.status !== "accepted" && (
                              <Button
                                size="sm"
                                onClick={() => review(s, "accepted")}
                                className="rounded-full bg-win text-ink hover:bg-win/80"
                              >
                                <Check strokeWidth={3} />
                                <span className="hidden lg:inline">Accept</span>
                              </Button>
                            )}
                            {s.status !== "declined" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setConfirm({ kind: "decline", submission: s })}
                                className="rounded-full border-loss/40 text-loss hover:bg-loss/15 hover:text-loss"
                              >
                                <X strokeWidth={3} />
                                <span className="hidden lg:inline">Decline</span>
                              </Button>
                            )}
                          </>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="rounded-full"
                                aria-label={`More actions for @${s.discord}`}
                              />
                            }
                          >
                            <MoreHorizontal />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onClick={() => setViewing(s)}>
                              <Eye /> View entry
                            </DropdownMenuItem>
                            {s.status !== "pending" && (
                              <DropdownMenuItem onClick={() => review(s, "pending")}>
                                <RotateCcw /> Back to pending
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setConfirm({ kind: "delete", submission: s })}
                            >
                              <Trash2 /> Delete entry
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </TableBody>
          </Table>
        )}
      </div>

      <SecurityPanel onSignedOut={onSignedOut} />

      {/* full entry */}
      <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="border-sun/20 bg-popover sm:max-w-lg">
          {viewing && (
            <>
              <DialogHeader>
                <div className="mb-1 flex items-center gap-3">
                  <StatusBadge status={viewing.status} />
                  <span className="font-mono text-xs text-muted-foreground">#{shortId(viewing.id)}</span>
                </div>
                <DialogTitle className="font-display text-xl">
                  @{viewing.discord} <span className="text-sun">&</span> @{viewing.teammate}
                </DialogTitle>
                <DialogDescription>
                  Sent {new Date(viewing.createdAt).toLocaleString()}
                  {viewing.reviewedAt && ` · reviewed ${new Date(viewing.reviewedAt).toLocaleString()}`}
                  {viewing.ip && ` · from ${viewing.ip}`}
                </DialogDescription>
              </DialogHeader>
              <div>
                <p className="mb-2 font-mono text-[10px] tracking-widest text-sun uppercase">
                  Why should they be in the tourney?
                </p>
                <ScrollArea className="max-h-64 rounded-xl border border-sun/10 bg-ink/60">
                  <p className="p-4 leading-relaxed whitespace-pre-wrap">{viewing.reason}</p>
                </ScrollArea>
              </div>
              <DialogFooter>
                {viewing.status !== "declined" && (
                  <Button
                    variant="outline"
                    disabled={busy === viewing.id}
                    onClick={() => setConfirm({ kind: "decline", submission: viewing })}
                    className="rounded-full border-loss/40 text-loss hover:bg-loss/15 hover:text-loss"
                  >
                    <X strokeWidth={3} /> Decline
                  </Button>
                )}
                {viewing.status !== "accepted" && (
                  <Button
                    disabled={busy === viewing.id}
                    onClick={() => review(viewing, "accepted")}
                    className="rounded-full bg-win text-ink hover:bg-win/80"
                  >
                    <Check strokeWidth={3} /> Accept
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* confirm the two actions people regret */}
      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent className="border-sun/20 bg-popover">
          {confirm && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle className="font-display">
                  {confirm.kind === "decline" ? "Decline this duo?" : "Delete this entry?"}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {confirm.kind === "decline"
                    ? `@${confirm.submission.discord} and @${confirm.submission.teammate} will see “Sadly declined, maybe next time.” You can move them back to pending later.`
                    : `Entry #${shortId(confirm.submission.id)} is removed for good and the applicant can submit a new one. This can't be undone.`}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="rounded-full">Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="rounded-full bg-loss text-ink hover:bg-loss/80"
                  onClick={() => {
                    const { kind, submission } = confirm;
                    setConfirm(null);
                    if (kind === "decline") review(submission, "declined");
                    else remove(submission);
                  }}
                >
                  {confirm.kind === "decline" ? "Decline" : "Delete"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
