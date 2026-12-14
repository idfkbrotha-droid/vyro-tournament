import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { track } from "@/lib/security";
import { getTournament } from "@/lib/tournament";

/** Public: the phase and, once Phase 2 starts, the bracket. */
export async function GET() {
  const limited = await rateLimit("read");
  if (limited) return limited;

  await track("visit");
  const { phase, teams, rounds, champion } = await getTournament();
  return NextResponse.json({ phase, teams, rounds, champion, history: [] });
}
