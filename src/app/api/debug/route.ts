import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isAdmin, isConfigured } from "@/lib/auth";
import { getSubmission, probeStorage, storageKind } from "@/lib/store";
import { SUBMISSION_COOKIE } from "@/lib/types";

type CheckState = "ok" | "warn" | "fail";
type Check = { id: string; label: string; state: CheckState; detail: string };

/**
 * Health report for /debug. It is public, so it only ever reports whether
 * something is set or working — never a value, a secret or anyone's entry.
 */
export async function GET() {
  const checks: Check[] = [];
  const kind = storageKind();
  const onVercel = !!process.env.VERCEL;

  checks.push({
    id: "password",
    label: "Admin password",
    state: isConfigured() ? "ok" : "fail",
    detail: isConfigured()
      ? "ADMIN_PASSWORD is set. The review panel can be signed in to."
      : "ADMIN_PASSWORD is missing or shorter than 8 characters. Nobody can sign in to /admin.",
  });

  checks.push({
    id: "storage",
    label: "Storage backend",
    state: kind === "redis" ? "ok" : kind === "file" ? (onVercel ? "fail" : "warn") : "fail",
    detail:
      kind === "redis"
        ? "Upstash Redis is configured."
        : kind === "file"
          ? "Saving to a local file. Fine on your own machine, not on a host like Vercel."
          : "No database variables found. Connect an Upstash Redis database to this project, then redeploy.",
  });

  if (kind === "none") {
    checks.push({
      id: "roundtrip",
      label: "Save and read back",
      state: "fail",
      detail: "Skipped: there is no storage to test. Entries can't be saved yet.",
    });
  } else {
    const probe = await probeStorage();
    checks.push({
      id: "roundtrip",
      label: "Save and read back",
      state: probe.ok ? "ok" : "fail",
      detail: probe.ok
        ? `Wrote, read and deleted a test value in ${probe.ms} ms.`
        : `The storage call failed (${probe.error}). Check the database URL and token.`,
    });
  }

  const store = await cookies();
  const entryId = store.get(SUBMISSION_COOKIE)?.value;
  let entryState: CheckState = "ok";
  let entryDetail = "No entry cookie in this browser yet. Submitting the form will set one.";
  if (entryId) {
    try {
      const entry = await getSubmission(entryId);
      entryDetail = entry
        ? `This browser has an entry cookie and its entry was found (status: ${entry.status}).`
        : "This browser has an entry cookie, but no matching entry exists. It was probably deleted.";
      if (!entry) entryState = "warn";
    } catch {
      entryState = "fail";
      entryDetail = "This browser has an entry cookie, but looking it up failed.";
    }
  }
  checks.push({ id: "cookie", label: "Entry cookie", state: entryState, detail: entryDetail });

  let admin = false;
  try {
    admin = await isAdmin();
  } catch {
    admin = false;
  }
  checks.push({
    id: "session",
    label: "Admin session",
    state: "ok",
    detail: admin
      ? "This browser is signed in to the review panel."
      : "This browser is not signed in to the review panel.",
  });

  const production = process.env.NODE_ENV === "production";
  checks.push({
    id: "cookies-secure",
    label: "Secure cookies",
    state: production ? "ok" : "warn",
    detail: production
      ? "Cookies are sent over HTTPS only."
      : "Development mode: cookies also work over plain HTTP.",
  });

  return NextResponse.json({
    checks,
    environment: {
      host: onVercel ? "Vercel" : "Local",
      stage: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "unknown",
      region: process.env.VERCEL_REGION ?? null,
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      node: process.version,
    },
    checkedAt: new Date().toISOString(),
  });
}
