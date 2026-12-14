import { NextResponse } from "next/server";
import { getTournament } from "@/lib/tournament";

/** Public: the phase and, once Phase 2 starts, the bracket. */
export async function GET() {
  const { phase, teams, rounds, champion } = await getTournament();
  return NextResponse.json({ phase, teams, rounds, champion, history: [] });
}
