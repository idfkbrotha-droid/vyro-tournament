import { NextResponse } from "next/server";
import { checkPassword, endSession, isAdmin, isConfigured, startSession } from "@/lib/auth";
import { clearRateLimit, rateLimit } from "@/lib/rate-limit";
import { track } from "@/lib/security";

export async function GET() {
  const limited = await rateLimit("adminRead");
  if (limited) return limited;

  return NextResponse.json({
    authenticated: await isAdmin(),
    configured: isConfigured(),
  });
}

export async function POST(request: Request) {
  if (!isConfigured()) {
    return NextResponse.json(
      { error: "ADMIN_PASSWORD is not set on the server." },
      { status: 503 },
    );
  }

  const limited = await rateLimit("login");
  if (limited) return limited;

  let password = "";
  try {
    const body = await request.json();
    if (typeof body?.password === "string") password = body.password;
  } catch {
    /* fall through to the invalid-password response */
  }

  if (!checkPassword(password)) {
    await track("failedLogin");
    return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  }

  await clearRateLimit("login");
  await track("login");
  await startSession();
  return NextResponse.json({ authenticated: true });
}

export async function DELETE() {
  await endSession();
  return NextResponse.json({ authenticated: false });
}
