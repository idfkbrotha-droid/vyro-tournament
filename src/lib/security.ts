import "server-only";
import { headers } from "next/headers";
import { rowAll, rowGet, rowSet } from "./store";
import type { AppliedAs, Ban, IpEvent, IpRecord } from "./types";

const IPS = "ips";
const BANS = "bans";

/** IPv4, IPv6, or the "local" placeholder used when there is no proxy. */
const IP_SHAPE = /^(local|[0-9a-fA-F:.]{3,45})$/;

export function isIp(value: unknown): value is string {
  return typeof value === "string" && IP_SHAPE.test(value);
}

/** The visitor's address as reported by the host's proxy. */
export async function clientIp(): Promise<string> {
  const list = await headers();
  const raw =
    list.get("x-real-ip") ?? list.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  return isIp(raw) ? raw : "local";
}

/* ───────────── Log ───────────── */

const COUNTER: Record<IpEvent, keyof IpRecord> = {
  visit: "visits",
  entry: "entries",
  limited: "limited",
  failedLogin: "failedLogins",
  login: "logins",
};

// Visits and refusals happen on every poll, so each instance writes them at
// most once per IP per interval instead of once per request.
const THROTTLE_MS: Partial<Record<IpEvent, number>> = { visit: 10 * 60_000, limited: 60_000 };
const lastWrite = new Map<string, number>();

/** Adds an event to an IP's record. Never throws: logging must not break a request. */
export async function track(
  event: IpEvent,
  ip?: string,
  applied?: Pick<AppliedAs, "discord" | "teammate">,
) {
  try {
    const address = ip ?? (await clientIp());
    const throttle = THROTTLE_MS[event];
    if (throttle) {
      const key = `${event}:${address}`;
      const now = Date.now();
      if (now - (lastWrite.get(key) ?? 0) < throttle) return;
      if (lastWrite.size > 5000) lastWrite.clear();
      lastWrite.set(key, now);
    }

    const now = new Date().toISOString();
    const record: IpRecord = (await rowGet<IpRecord>(IPS, address)) ?? {
      ip: address,
      firstSeen: now,
      lastSeen: now,
      visits: 0,
      entries: 0,
      limited: 0,
      failedLogins: 0,
      logins: 0,
    };
    record.lastSeen = now;
    (record[COUNTER[event]] as number) += 1;
    if (applied) {
      record.appliedAs = [{ ...applied, at: now }, ...(record.appliedAs ?? [])].slice(0, 20);
    }
    await rowSet(IPS, address, record);
  } catch {
    /* ignore */
  }
}

export async function listIps(): Promise<IpRecord[]> {
  const rows = Object.values(await rowAll<IpRecord>(IPS));
  return rows.sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
}

/* ───────────── Bans ───────────── */

// Checked on every request, so the list is cached briefly per instance.
const CACHE_MS = 20_000;
let cache: { at: number; ips: Set<string> } | null = null;

export async function listBans(): Promise<Ban[]> {
  const rows = Object.values(await rowAll<Ban>(BANS));
  return rows.sort((a, b) => b.at.localeCompare(a.at));
}

export async function isBanned(ip: string): Promise<boolean> {
  if (!cache || Date.now() - cache.at > CACHE_MS) {
    try {
      cache = { at: Date.now(), ips: new Set((await listBans()).map((ban) => ban.ip)) };
    } catch {
      // if the list can't be read, keep the last known one
      cache = { at: Date.now(), ips: cache?.ips ?? new Set() };
    }
  }
  return cache.ips.has(ip);
}

export async function ban(ip: string) {
  await rowSet(BANS, ip, { ip, at: new Date().toISOString() } satisfies Ban);
  cache = null;
}

export async function unban(ip: string) {
  await rowSet(BANS, ip, null);
  cache = null;
}
