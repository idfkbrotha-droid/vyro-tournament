import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { ban, clientIp, isIp, listBans, listIps, unban } from "@/lib/security";
import { listSubmissions } from "@/lib/store";

export async function GET() {
  const limited = await rateLimit("adminRead");
  if (limited) return limited;
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  // Entries sent before names were logged still carry their IP, so fill
  // those in from the entries themselves.
  const ips = await listIps();
  const byIp = new Map(ips.map((record) => [record.ip, record]));
  for (const entry of await listSubmissions()) {
    const record = entry.ip ? byIp.get(entry.ip) : undefined;
    if (!record) continue;
    const known = record.appliedAs ?? [];
    if (known.some((a) => a.discord === entry.discord && a.teammate === entry.teammate)) continue;
    record.appliedAs = [
      ...known,
      { discord: entry.discord, teammate: entry.teammate, at: entry.createdAt },
    ].sort((a, b) => b.at.localeCompare(a.at));
  }

  return NextResponse.json({
    ips,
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
