import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Submission, SubmissionStatus } from "./types";

/**
 * File-backed submission store.
 *
 * Everything goes through `mutate`, which serialises writes so two requests
 * can never interleave a read-modify-write. Swap this module for a real
 * database before deploying to a serverless host (their disks are ephemeral).
 */

const DATA_DIR = path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "submissions.json");

let queue: Promise<unknown> = Promise.resolve();

async function readAll(): Promise<Submission[]> {
  try {
    const raw = await fs.readFile(FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Submission[]) : [];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

async function writeAll(list: Submission[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(list, null, 2), "utf8");
  await fs.rename(tmp, FILE);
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

export async function listSubmissions(): Promise<Submission[]> {
  await queue;
  const list = await readAll();
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getSubmission(id: string): Promise<Submission | null> {
  await queue;
  const list = await readAll();
  return list.find((s) => s.id === id) ?? null;
}

export function createSubmission(input: {
  discord: string;
  teammate: string;
  reason: string;
}): Promise<Submission> {
  return mutate((list) => {
    const submission: Submission = {
      id: randomUUID(),
      ...input,
      status: "pending",
      createdAt: new Date().toISOString(),
      reviewedAt: null,
    };
    list.push(submission);
    return submission;
  });
}

export function setStatus(
  id: string,
  status: SubmissionStatus,
): Promise<Submission | null> {
  return mutate((list) => {
    const found = list.find((s) => s.id === id);
    if (!found) return null;
    found.status = status;
    found.reviewedAt = status === "pending" ? null : new Date().toISOString();
    return found;
  });
}

export function deleteSubmission(id: string): Promise<boolean> {
  return mutate((list) => {
    const index = list.findIndex((s) => s.id === id);
    if (index === -1) return false;
    list.splice(index, 1);
    return true;
  });
}
