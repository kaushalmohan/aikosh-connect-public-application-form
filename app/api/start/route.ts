import { NextRequest, NextResponse } from "next/server";
import { applicationsOpen, clientKey, rateOk, startApplication } from "@/lib/server";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Public endpoint behind the single link on the IndiaAI website. Creates a company record and returns its
// private link token. No login: whoever holds the token can continue that draft.
export async function POST(req: NextRequest) {
  if (!applicationsOpen()) return NextResponse.json({ error: "closed" }, { status: 403 });
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  // Cheap bot filters: a hidden field that people leave empty, and a form that was filled in faster than a person can.
  if (body?.website) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  if (!(Number(body?.elapsed) >= 2500)) return NextResponse.json({ error: "too_fast" }, { status: 400 });

  const company = String(body?.company || "").trim().replace(/\s+/g, " ");
  const contact = String(body?.contact || "").trim().replace(/\s+/g, " ");
  const email = String(body?.email || "").trim();
  if (company.length < 2 || company.length > 200) return NextResponse.json({ error: "bad_company" }, { status: 400 });
  if (contact.length < 2 || contact.length > 120) return NextResponse.json({ error: "bad_contact" }, { status: 400 });
  if (!EMAIL_RE.test(email) || email.length > 200) return NextResponse.json({ error: "bad_email" }, { status: 400 });

  // Limits: new applications per address per hour, and across everyone. Raise them with the environment
  // variables START_LIMIT_PER_IP and START_LIMIT_ALL, for example for a workshop where many startups share one Wi-Fi.
  const perIp = Number(process.env.START_LIMIT_PER_IP) || 5;
  const all = Number(process.env.START_LIMIT_ALL) || 150;
  const who = clientKey(req);
  if (!(await rateOk("start", who, perIp, 60)) || !(await rateOk("start-all", "all", all, 60)))
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const token = await startApplication(company, contact, email);
  if (!token) return NextResponse.json({ error: "start_failed" }, { status: 500 });
  return NextResponse.json({ ok: true, token });
}
