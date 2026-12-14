import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Redis } from "@upstash/redis";
import type { Submission, SubmissionStatus } from "./types";

/**
 * Submission store with two backends:
 *
 * - Redis (Upstash) when its REST URL and token are in the environment. This
 *   is what a deployment on Vercel uses, since its disk doesn't persist.
 * - A JSON file in ./data otherwise, for local development.
 */

type Backend = {
  list(): Promise<Submission[]>;
  get(id: string): Promise<Submission | null>;
  put(submission: Submission): Promise<void>;
  update(id: string, change: (s: Submission) => void): Promise<Submission | null>;
  remove(id: string): Promise<boolean>;
  /** Writes, reads back and deletes a throwaway value. */
  probe(): Promise<void>;
  /** Small named JSON documents, e.g. the tournament state. */
  readDoc<T>(name: string): Promise<T | null>;
  writeDoc(name: string, value: unknown | null): Promise<void>;
};

/* ───────────── Redis ───────────── */

const KEY = "vyro:submissions";

function redisBackend(redis: Redis): Backend {
  return {
    async list() {
      const all = await redis.hgetall<Record<string, Submission>>(KEY);
      return all ? Object.values(all) : [];
    },
    async get(id) {
      return (await redis.hget<Submission>(KEY, id)) ?? null;
    },
    async put(submission) {
      await redis.hset(KEY, { [submission.id]: submission });
    },
    async update(id, change) {
      const found = await redis.hget<Submission>(KEY, id);
      if (!found) return null;
      change(found);
      await redis.hset(KEY, { [id]: found });
      return found;
    },
    async remove(id) {
      return (await redis.hdel(KEY, id)) > 0;
    },
    async readDoc<T>(name: string) {
      return (await redis.get<T>(`vyro:doc:${name}`)) ?? null;
    },
    async writeDoc(name, value) {
      if (value === null) await redis.del(`vyro:doc:${name}`);
      else await redis.set(`vyro:doc:${name}`, value);
    },
    async probe() {
      const key = `vyro:probe:${randomUUID()}`;
      await redis.set(key, "ok", { ex: 30 });
      const value = await redis.get<string>(key);
      await redis.del(key);
      if (value !== "ok") throw new Error("Read back a different value than was written.");
    },
  };
}

/* ───────────── Local file ───────────── */

function fileBackend(): Backend {
  // VYRO_DATA_DIR lets a test run use its own folder
  const dir = process.env.VYRO_DATA_DIR ?? path.join(process.cwd(), "data");
  const file = path.join(dir, "submissions.json");
  // writes are chained so two requests can't interleave a read-modify-write
  let queue: Promise<unknown> = Promise.resolve();

  async function readAll(): Promise<Submission[]> {
    try {
      const parsed = JSON.parse(await fs.readFile(file, "utf8"));
      return Array.isArray(parsed) ? (parsed as Submission[]) : [];
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw err;
    }
  }

  async function writeAll(list: Submission[]) {
    await fs.mkdir(dir, { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(list, null, 2), "utf8");
    await fs.rename(tmp, file);
  }

  function mutate<T>(fn: (list: Submission[]) => T): Promise<T> {
    const run = queue.then(async () => {
      const list = await readAll();
      const result = fn(list);
      await writeAll(list);
      return result;
    });
    queue = run.catch(() => undefined);
    return run;
  }

  return {
    async list() {
      await queue;
      return readAll();
    },
    async get(id) {
      await queue;
      return (await readAll()).find((s) => s.id === id) ?? null;
    },
    put: (submission) => mutate((list) => void list.push(submission)),
    update: (id, change) =>
      mutate((list) => {
        const found = list.find((s) => s.id === id);
        if (!found) return null;
        change(found);
        return found;
      }),
    async readDoc<T>(name: string) {
      try {
        return JSON.parse(await fs.readFile(path.join(dir, `${name}.json`), "utf8")) as T;
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw err;
      }
    },
    async writeDoc(name, value) {
      const target = path.join(dir, `${name}.json`);
      if (value === null) {
        await fs.rm(target, { force: true });
        return;
      }
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(target, JSON.stringify(value, null, 2), "utf8");
    },
    async probe() {
      await fs.mkdir(dir, { recursive: true });
      const probeFile = path.join(dir, `.probe-${randomUUID()}`);
      await fs.writeFile(probeFile, "ok", "utf8");
      const value = await fs.readFile(probeFile, "utf8");
      await fs.unlink(probeFile);
      if (value !== "ok") throw new Error("Read back a different value than was written.");
    },
    remove: (id) =>
      mutate((list) => {
        const index = list.findIndex((s) => s.id === id);
        if (index === -1) return false;
        list.splice(index, 1);
        return true;
      }),
  };
}

/* ───────────── Selection ───────────── */

let backend: Backend | null = null;

function redisEnv() {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}

let client: Redis | null = null;

/** The shared Redis client, or null when no database is configured. */
export function redisClient(): Redis | null {
  if (client) return client;
  const env = redisEnv();
  if (!env) return null;
  client = new Redis(env);
  return client;
}

export type StorageKind = "redis" | "file" | "none";

/** Which backend this deployment will use. "none" means entries can't be saved. */
export function storageKind(): StorageKind {
  if (redisEnv()) return "redis";
  return process.env.VERCEL ? "none" : "file";
}

/** Round-trips a throwaway value through the store and times it. */
export async function probeStorage(): Promise<{ ok: boolean; ms: number; error?: string }> {
  const started = Date.now();
  try {
    await store().probe();
    return { ok: true, ms: Date.now() - started };
  } catch (err) {
    return {
      ok: false,
      ms: Date.now() - started,
      error: err instanceof Error ? err.name : "Error",
    };
  }
}

function store(): Backend {
  if (backend) return backend;
  const env = redisEnv();
  if (env) {
    backend = redisBackend(redisClient()!);
  } else if (process.env.VERCEL) {
    throw new Error(
      "No database configured. Add an Upstash Redis integration to this Vercel project.",
    );
  } else {
    backend = fileBackend();
  }
  return backend;
}

/* ───────────── Public API ───────────── */

export async function listSubmissions(): Promise<Submission[]> {
  const list = await store().list();
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getSubmission(id: string): Promise<Submission | null> {
  return store().get(id);
}

export async function createSubmission(input: {
  discord: string;
  teammate: string;
  reason: string;
}): Promise<Submission> {
  const submission: Submission = {
    id: randomUUID(),
    ...input,
    status: "pending",
    createdAt: new Date().toISOString(),
    reviewedAt: null,
  };
  await store().put(submission);
  return submission;
}

export function setStatus(id: string, status: SubmissionStatus): Promise<Submission | null> {
  return store().update(id, (s) => {
    s.status = status;
    s.reviewedAt = status === "pending" ? null : new Date().toISOString();
  });
}

export function deleteSubmission(id: string): Promise<boolean> {
  return store().remove(id);
}

export function readDoc<T>(name: string): Promise<T | null> {
  return store().readDoc<T>(name);
}

export function writeDoc(name: string, value: unknown | null): Promise<void> {
  return store().writeDoc(name, value);
}
