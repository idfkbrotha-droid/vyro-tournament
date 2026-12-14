import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { deleteSubmission, listSubmissions, setStatus } from "@/lib/store";
import { MAX_TEAMS, type SubmissionStatus } from "@/lib/types";

const STATUSES: SubmissionStatus[] = ["pending", "accepted", "declined"];

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const limited = await rateLimit("adminWrite");
  if (limited) return limited;

  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const { id } = await params;

  let status: unknown;
  try {
    status = (await request.json())?.status;
  } catch {
    status = undefined;
  }
  if (!STATUSES.includes(status as SubmissionStatus)) {
    return NextResponse.json({ error: "Unknown status." }, { status: 400 });
  }

  if (status === "accepted") {
    const accepted = (await listSubmissions()).filter((s) => s.status === "accepted");
    if (accepted.length >= MAX_TEAMS && !accepted.some((s) => s.id === id)) {
      return NextResponse.json(
        { error: `All ${MAX_TEAMS} spots are taken. Decline a duo to free one.` },
        { status: 409 },
      );
    }
  }

  const submission = await setStatus(id, status as SubmissionStatus);
  if (!submission) {
    return NextResponse.json({ error: "Entry not found." }, { status: 404 });
  }
  return NextResponse.json({ submission });
}

export async function DELETE(_request: Request, { params }: Context) {
  const limited = await rateLimit("adminWrite");
  if (limited) return limited;

  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const { id } = await params;
  const removed = await deleteSubmission(id);
  if (!removed) {
    return NextResponse.json({ error: "Entry not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
