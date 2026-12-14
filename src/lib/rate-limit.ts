import "server-only";
import { NextResponse } from "next/server";
import { clientIp, isBanned, track } from "./security";
import { redisClient } from "./store";

type Rule = {
  /** Requests allowed per window. */
  max: number;
  /** Window length in seconds. */
  window: number;
  /**
   * Count in Redis when it is configured, so the limit holds across every
   * server instance. Used for writes and sign-in. Cheap, frequent reads keep
   * their count in memory instead, to avoid a database call per poll.
   */
  shared?: boolean;
  /** One counter for everybody instead of one per IP. */
  global?: boolean;
};

/** Every limit in one place. Counted per visitor IP. */
export const LIMITS_BY_ROUTE = {
  // one entry per duo is the norm, so a single visitor needs very few tries
  submit: { max: 3, window: 3600, shared: true },
  // site-wide ceiling, for floods that come from many addresses at once
  submitAll: { max: 20, window: 600, shared: true, global: true },
  login: { max: 8, window: 600, shared: true },
  debug: { max: 20, window: 60, shared: true },
  adminWrite: { max: 60, window: 60, shared: true },
  adminRead: { max: 120, window: 60 },
  read: { max: 60, window: 60 },
} satisfies Record<string, Rule>;

export type LimitName = keyof typeof LIMITS_BY_ROUTE;

const memory = new Map<string, { count: number; resetAt: number }>();

function countInMemory(key: string, window: number) {
  const now = Date.now();
  if (memory.size > 5000) {
    for (const [k, entry] of memory) if (entry.resetAt < now) memory.delete(k);
  }
  const entry = memory.get(key);
  if (!entry || entry.resetAt < now) {
    memory.set(key, { count: 1, resetAt: now + window * 1000 });
    return { count: 1, retryAfter: window };
  }
  entry.count += 1;
  return { count: entry.count, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
}

async function count(key: string, rule: Rule) {
  const redis = rule.shared ? redisClient() : null;
  if (!redis) return countInMemory(key, rule.window);
  try {
    const total = await redis.incr(key);
    if (total === 1) await redis.expire(key, rule.window);
    const ttl = total > rule.max ? await redis.ttl(key) : rule.window;
    return { count: total, retryAfter: ttl > 0 ? ttl : rule.window };
  } catch {
    // if Redis is unreachable, keep limiting from memory rather than not at all
    return countInMemory(key, rule.window);
  }
}

async function keyFor(name: LimitName) {
  if ((LIMITS_BY_ROUTE[name] as Rule).global) return `vyro:rl:${name}`;
  return `vyro:rl:${name}:${await clientIp()}`;
}

/**
 * Gate for every API route. Returns a response to send back when the visitor
 * is banned (403) or over the limit (429), or null when the request may go
 * ahead.
 */
export async function rateLimit(name: LimitName): Promise<NextResponse | null> {
  if (await isBanned(await clientIp())) {
    return NextResponse.json(
      { error: "You have been banned from this site." },
      { status: 403 },
    );
  }

  const rule: Rule = LIMITS_BY_ROUTE[name];
  const result = await count(await keyFor(name), rule);
  if (result.count <= rule.max) return null;
  await track("limited");

  const wait =
    result.retryAfter >= 90
      ? `${Math.ceil(result.retryAfter / 60)} minutes`
      : `${result.retryAfter} seconds`;
  return NextResponse.json(
    { error: `Too many requests. Try again in ${wait}.` },
    { status: 429, headers: { "Retry-After": String(result.retryAfter) } },
  );
}

/** Forgets a visitor's count, e.g. after a successful sign-in. */
export async function clearRateLimit(name: LimitName) {
  const key = await keyFor(name);
  memory.delete(key);
  try {
    await redisClient()?.del(key);
  } catch {
    /* the key expires on its own */
  }
}
