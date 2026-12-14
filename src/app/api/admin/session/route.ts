import { headers } from "next/headers";
import { NextResponse } from "next/server";
import {
  checkPassword,
  clearAttempts,
  endSession,
  isAdmin,
  isConfigured,
  rateLimited,
  startSession,
} from "@/lib/auth";

export async function GET() {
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

  const headerList = await headers();
  const ip = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many attempts. Try again in a few minutes." },
      { status: 429 },
    );
  }

  let password = "";
  try {
    const body = await request.json();
    if (typeof body?.password === "string") password = body.password;
  } catch {
    /* fall through to the invalid-password response */
  }

  if (!checkPassword(password)) {
    return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  }

  clearAttempts(ip);
  await startSession();
  return NextResponse.json({ authenticated: true });
}

export async function DELETE() {
  await endSession();
  return NextResponse.json({ authenticated: false });
}
