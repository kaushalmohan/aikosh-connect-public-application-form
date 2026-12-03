import { NextRequest, NextResponse } from "next/server";
import { loadByToken, saveAnswers, DEMO } from "@/lib/server";
import { AppData } from "@/lib/schema";

export const dynamic = "force-dynamic";

const noStore = { headers: { "Cache-Control": "no-store" } };

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") || "";
  const found = await loadByToken(token);
  if (!found) return NextResponse.json({ error: "invalid_link" }, { status: 404, ...noStore });
  const { startup, app } = found;
  return NextResponse.json(
    {
      startupName: startup.name,
      status: app.status,
      demo: DEMO,
      reference: app.reference,
      updatedAt: app.updated_at ?? null,
      // Once submitted the answers are not sent back to the browser.
      answers: app.status === "draft" ? app.answers : null,
    },
    noStore
  );
}

export async function PUT(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const found = await loadByToken(String(body?.token || ""));
  if (!found) return NextResponse.json({ error: "invalid_link" }, { status: 404 });
  const { app } = found;
  if (app.status !== "draft") return NextResponse.json({ error: "already_submitted" }, { status: 409 });

  const answers = body?.answers as AppData;
  if (!answers || typeof answers !== "object" || typeof answers.answers !== "object" || answers.answers === null || Array.isArray(answers.answers) || !Array.isArray(answers.deployments)) {
    return NextResponse.json({ error: "bad_answers" }, { status: 400 });
  }
  const raw = JSON.stringify(answers);
  if (raw.length > 1_500_000) return NextResponse.json({ error: "too_large" }, { status: 413 });

  // A startup may only reference files stored under its own application folder.
  // Walk the whole answers object, including answers that are currently hidden, so no stray path gets saved.
  const badPath = (v: any): boolean => {
    if (Array.isArray(v)) return v.some(badPath);
    if (v && typeof v === "object") {
      if (typeof v.path === "string" && (!v.path.startsWith(`${app.id}/`) || v.path.includes(".."))) return true;
      return Object.values(v).some(badPath);
    }
    return false;
  };
  if (badPath(answers)) return NextResponse.json({ error: "bad_file_reference" }, { status: 400 });

  if (!(await saveAnswers(app.id, answers))) return NextResponse.json({ error: "save_failed" }, { status: 500 });
  return NextResponse.json({ ok: true, savedAt: new Date().toISOString() });
}
