import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { listSubmissions } from "@/lib/store";

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  return NextResponse.json({ submissions: await listSubmissions() });
}
