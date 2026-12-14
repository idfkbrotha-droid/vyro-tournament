import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { ban, clientIp, isIp, listBans, listIps, unban } from "@/lib/security";

export async function GET() {
  const limited = await rateLimit("adminRead");
  if (limited) return limited;
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  return NextResponse.json({
    ips: await listIps(),
    bans: await listBans(),
    you: await clientIp(),
  });
}

export async function POST(request: Request) {
  const limited = await rateLimit("adminWrite");
  if (limited) return limited;
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  let body: { action?: unknown; ip?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    /* handled below */
  }
  if (!isIp(body.ip)) {
    return NextResponse.json({ error: "That isn't a valid IP address." }, { status: 400 });
  }

  if (body.action === "ban") {
    if (body.ip === (await clientIp())) {
      return NextResponse.json(
        { error: "That's your own address. Banning it would lock you out." },
        { status: 409 },
      );
    }
    await ban(body.ip);
  } else if (body.action === "unban") {
    await unban(body.ip);
  } else {
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  }

  return NextResponse.json({ bans: await listBans() });
}
