import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { listSubmissions } from "@/lib/store";

export async function GET() {
  const limited = await rateLimit("adminRead");
  if (limited) return limited;

  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  return NextResponse.json({ submissions: await listSubmissions() });
}
