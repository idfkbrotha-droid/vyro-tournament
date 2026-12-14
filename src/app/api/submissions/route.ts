import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, track } from "@/lib/security";
import { createSubmission, getSubmission, listSubmissions } from "@/lib/store";
import { getTournament } from "@/lib/tournament";
import { DISCORD_NAME, LIMITS, SUBMISSION_COOKIE, type Submission } from "@/lib/types";

const YEAR = 60 * 60 * 24 * 365;

/** Drops admin-only fields before an entry is sent to its owner. */
function publicView(submission: Submission) {
  const { ip, ...rest } = submission;
  void ip;
  return rest;
}

function clean(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

/** Returns the visitor's own submission, found through their cookie. */
export async function GET() {
  const limited = await rateLimit("read");
  if (limited) return limited;

  const store = await cookies();
  const id = store.get(SUBMISSION_COOKIE)?.value;
  if (!id) return NextResponse.json({ submission: null });

  const submission = await getSubmission(id);
  if (!submission) {
    store.delete(SUBMISSION_COOKIE);
    return NextResponse.json({ submission: null });
  }
  return NextResponse.json({ submission: publicView(submission) });
}

export async function POST(request: Request) {
  const limited = await rateLimit("submit");
  if (limited) return limited;

  if ((await getTournament()).phase !== "applications") {
    return NextResponse.json({ error: "Applications are closed." }, { status: 403 });
  }

  const store = await cookies();
  const existingId = store.get(SUBMISSION_COOKIE)?.value;
  if (existingId) {
    const existing = await getSubmission(existingId);
    if (existing) {
      return NextResponse.json(
        { error: "You already have an entry.", submission: publicView(existing) },
        { status: 409 },
      );
    }
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const discord = clean(body.discord).replace(/^@/, "");
  const teammate = clean(body.teammate).replace(/^@/, "");
  const reason = clean(body.reason);

  const fields: Record<string, string> = {};
  if (!DISCORD_NAME.test(discord)) {
    fields.discord = "Enter a valid Discord username.";
  }
  if (!DISCORD_NAME.test(teammate)) {
    fields.teammate = "Enter a valid Discord username.";
  } else if (teammate.toLowerCase() === discord.toLowerCase()) {
    fields.teammate = "Your teammate can't be you.";
  }
  if (reason.length < LIMITS.reasonMin) {
    fields.reason = `Give us at least ${LIMITS.reasonMin} characters.`;
  } else if (reason.length > LIMITS.reasonMax) {
    fields.reason = `Keep it under ${LIMITS.reasonMax} characters.`;
  }
  if (Object.keys(fields).length > 0) {
    return NextResponse.json(
      { error: "Check the highlighted fields.", fields },
      { status: 422 },
    );
  }

  // one live entry per Discord username, whichever side of the duo they are on
  const names = new Set([discord.toLowerCase(), teammate.toLowerCase()]);
  const taken = (await listSubmissions()).some(
    (s) =>
      s.status !== "declined" &&
      (names.has(s.discord.toLowerCase()) || names.has(s.teammate.toLowerCase())),
  );
  if (taken) {
    return NextResponse.json(
      { error: "One of those Discord usernames is already on an entry." },
      { status: 409 },
    );
  }

  const crowded = await rateLimit("submitAll");
  if (crowded) return crowded;

  const ip = await clientIp();
  const submission = await createSubmission({ discord, teammate, reason, ip });
  await track("entry", ip, { discord, teammate });
  store.set(SUBMISSION_COOKIE, submission.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: YEAR,
  });
  return NextResponse.json({ submission: publicView(submission) }, { status: 201 });
}
