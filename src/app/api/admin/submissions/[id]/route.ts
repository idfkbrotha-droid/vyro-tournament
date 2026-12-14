import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { deleteSubmission, setStatus } from "@/lib/store";
import type { SubmissionStatus } from "@/lib/types";

const STATUSES: SubmissionStatus[] = ["pending", "accepted", "declined"];

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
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

  const submission = await setStatus(id, status as SubmissionStatus);
  if (!submission) {
    return NextResponse.json({ error: "Entry not found." }, { status: 404 });
  }
  return NextResponse.json({ submission });
}

export async function DELETE(_request: Request, { params }: Context) {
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
