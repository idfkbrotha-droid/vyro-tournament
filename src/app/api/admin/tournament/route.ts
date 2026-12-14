import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import {
  eliminate,
  getTournament,
  resetTournament,
  startBracket,
  TournamentError,
  undoLast,
} from "@/lib/tournament";

export async function GET() {
  const limited = await rateLimit("adminRead");
  if (limited) return limited;

  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  return NextResponse.json({ tournament: await getTournament() });
}

export async function POST(request: Request) {
  const limited = await rateLimit("adminWrite");
  if (limited) return limited;

  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  let body: { action?: unknown; teamId?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    /* handled by the unknown-action branch */
  }

  try {
    switch (body.action) {
      case "start":
        return NextResponse.json({ tournament: await startBracket() });
      case "eliminate":
        if (typeof body.teamId !== "string") break;
        return NextResponse.json({ tournament: await eliminate(body.teamId) });
      case "undo":
        return NextResponse.json({ tournament: await undoLast() });
      case "reset":
        return NextResponse.json({ tournament: await resetTournament() });
    }
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (err) {
    if (err instanceof TournamentError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    throw err;
  }
}
