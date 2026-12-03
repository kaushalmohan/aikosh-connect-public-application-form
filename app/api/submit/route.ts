import { NextRequest, NextResponse, after } from "next/server";
import { loadByToken, filesExist, submitApp, submissionsOpen } from "@/lib/server";
import { syncToSheet } from "@/lib/sheet";
import { collectFiles, validateApp } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const found = await loadByToken(String(body?.token || ""));
  if (!found) return NextResponse.json({ error: "invalid_link" }, { status: 404 });
  const { app } = found;
  if (!submissionsOpen() && app.status !== "submitted")
    return NextResponse.json({ error: "submissions_closed" }, { status: 403 });
  if (app.status === "submitted") return NextResponse.json({ ok: true, reference: app.reference });

  // Validate the saved answers, not whatever the browser says.
  const problems = validateApp(app.answers);
  if (problems.length) return NextResponse.json({ error: "incomplete", problems }, { status: 422 });

  // Every referenced file must really exist in storage.
  const files = collectFiles(app.answers);
  const present = await filesExist(files.map((f) => f.ref.path));
  const missing = files.filter((_, i) => !present[i]).map((f) => f.label);
  if (missing.length) {
    return NextResponse.json(
      { error: "files_missing", message: "Some uploaded files could not be found. Please upload them again.", files: missing },
      { status: 422 }
    );
  }

  const reference = await submitApp(app.id);
  if (!reference) return NextResponse.json({ error: "submit_failed" }, { status: 500 });

  // Tell the IndiaAI sheet after the startup has its answer. A failure is recorded on the application
  // and `npm run sync:sheet` pushes it again; it never undoes the submission.
  after(async () => {
    const sheet = await syncToSheet(app.id);
    if (!sheet.ok && !sheet.skipped) console.error("Sheet sync failed:", sheet.error);
  });
  return NextResponse.json({ ok: true, reference });
}
