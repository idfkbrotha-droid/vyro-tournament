"use client";

import { Ban as BanIcon, ShieldAlert, ShieldCheck, Undo2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Ban, IpRecord } from "@/lib/types";
import { cn } from "@/lib/utils";

type Data = { ips: IpRecord[]; bans: Ban[]; you: string };
type Row = Partial<IpRecord> & { ip: string; banned: boolean };

function ago(iso?: string) {
  if (!iso) return "—";
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}

/** SECURITY: every IP address the site has seen, with ban controls. */
export function SecurityPanel({ onSignedOut }: { onSignedOut: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [manual, setManual] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/security", { cache: "no-store" });
      if (response.status === 401) return onSignedOut();
      if (response.ok) setData(await response.json());
    } catch {
      /* the next poll retries */
    }
  }, [onSignedOut]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 20000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  async function act(action: "ban" | "unban", ip: string) {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ip }),
      });
      if (response.status === 401) return onSignedOut();
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setData((current) => (current ? { ...current, bans: result.bans } : current));
      toast(action === "ban" ? `Banned ${ip}` : `Unbanned ${ip}`);
      return true;
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "That didn't work.");
    } finally {
      setBusy(false);
    }
  }

  function submitManual(e: FormEvent) {
    e.preventDefault();
    const ip = manual.trim();
    if (ip) setConfirm(ip);
  }

  // banned addresses first, then most recently seen; bans typed in by hand
  // may not be in the log at all
  const rows = useMemo<Row[]>(() => {
    if (!data) return [];
    const banned = new Set(data.bans.map((ban) => ban.ip));
    const seen = new Set(data.ips.map((record) => record.ip));
    const extra: Row[] = data.bans
      .filter((ban) => !seen.has(ban.ip))
      .map((ban) => ({ ip: ban.ip, banned: true }));
    const logged: Row[] = data.ips.map((record) => ({ ...record, banned: banned.has(record.ip) }));
    return [...extra, ...logged.filter((r) => r.banned), ...logged.filter((r) => !r.banned)];
  }, [data]);

  return (
    <section className="mt-16" aria-labelledby="security-heading">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="security-heading"
            className="flex items-center gap-3 text-3xl font-black tracking-tight sm:text-4xl"
          >
            <ShieldAlert className="size-7 text-sun" /> SECURITY
          </h2>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Every IP address that has opened the site, sent an entry, hit a limit or tried to sign
            in, with the usernames it applied as. A banned address is refused by every part of the site.
          </p>
        </div>
        <form onSubmit={submitManual} className="flex w-full gap-2 sm:w-auto">
          <Input
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="IP address"
            aria-label="IP address to ban"
            className="h-10 rounded-full bg-ink/60 px-4 font-mono text-sm sm:w-52"
          />
          <Button
            type="submit"
            variant="outline"
            disabled={busy || !manual.trim()}
            className="h-10 rounded-full border-loss/40 text-loss hover:bg-loss/15 hover:text-loss"
          >
            <BanIcon /> Ban
          </Button>
        </form>
      </div>

      <div className="lit overflow-hidden rounded-3xl">
        {data === null ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12 rounded-xl bg-sun/10" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-muted-foreground">
            No addresses logged yet. They appear here as people use the site.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-sun/10 hover:bg-transparent">
                <TableHead className="pl-5">IP address</TableHead>
                <TableHead>Applied as</TableHead>
                <TableHead>Last seen</TableHead>
                <TableHead className="text-right">Visits</TableHead>
                <TableHead className="text-right">Entries</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Limited</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Failed logins</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-5 text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const you = row.ip === data.you;
                return (
                  <TableRow key={row.ip} className="border-sun/10 hover:bg-sun/5">
                    <TableCell className="py-3 pl-5 font-mono text-sm">
                      {row.ip}
                      {you && (
                        <Badge variant="outline" className="ml-2 border-sun/30 text-[10px] text-sun">
                          You
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="max-w-64 text-sm">
                      {row.appliedAs?.length ? (
                        <ul className="space-y-0.5">
                          {row.appliedAs.map((entry) => (
                            <li key={entry.at} className="truncate">
                              @{entry.discord} <span className="opacity-50">&</span> @
                              {entry.teammate}
                              <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                                {ago(entry.at)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {ago(row.lastSeen)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{row.visits ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.entries ?? "—"}</TableCell>
                    <TableCell
                      className={cn(
                        "hidden text-right tabular-nums sm:table-cell",
                        (row.limited ?? 0) > 0 && "font-semibold text-sun",
                      )}
                    >
                      {row.limited ?? "—"}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "hidden text-right tabular-nums sm:table-cell",
                        (row.failedLogins ?? 0) > 0 && "font-semibold text-loss",
                      )}
                    >
                      {row.failedLogins ?? "—"}
                    </TableCell>
                    <TableCell>
                      {row.banned ? (
                        <Badge
                          variant="outline"
                          className="gap-1.5 border-loss/40 bg-loss/10 font-mono text-[11px] text-loss"
                        >
                          <BanIcon className="size-3" strokeWidth={2.6} /> Banned
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="gap-1.5 border-win/40 bg-win/10 font-mono text-[11px] text-win"
                        >
                          <ShieldCheck className="size-3" strokeWidth={2.6} /> Allowed
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      {row.banned ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => act("unban", row.ip)}
                          className="rounded-full"
                        >
                          <Undo2 /> Unban
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy || you}
                          onClick={() => setConfirm(row.ip)}
                          aria-label={`Ban ${row.ip}`}
                          className="rounded-full border-loss/40 text-loss hover:bg-loss/15 hover:text-loss"
                        >
                          <BanIcon /> Ban
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent className="border-sun/20 bg-popover">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display">Ban {confirm}?</AlertDialogTitle>
            <AlertDialogDescription>
              Anyone on this address can no longer send entries, see their status or load the
              bracket. Other people sharing the same network are blocked too. You can unban it at
              any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-loss text-ink hover:bg-loss/80"
              onClick={async () => {
                const ip = confirm;
                setConfirm(null);
                if (ip && (await act("ban", ip))) setManual("");
              }}
            >
              Ban
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
