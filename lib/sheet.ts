// Pushes a submitted application to the IndiaAI Google Sheet, through a small Google Apps Script
// (see google-sheet/Code.gs and the README). Failures never block a submission: the application is saved,
// the row is marked "not synced", and `npm run sync:sheet` pushes it again.
import { admin, DEMO } from "./server";
import { readDb, demoSheetState } from "./demo-store";
import { AppData } from "./schema";
import { buildPayload } from "./summary";

type Row = {
  id: string;
  reference: string | null;
  submitted_at: string | null;
  answers: AppData;
  startups: { name: string; contact_name: string | null; email: string | null } | null;
};

async function loadRow(appId: string): Promise<Row | null> {
  if (DEMO) {
    const db = readDb();
    const a = db.apps.find((x: any) => x.id === appId);
    if (!a) return null;
    const s = db.startups.find((x) => x.id === a.startup_id);
    return { ...a, startups: s ? { name: s.name, contact_name: s.contact_name ?? null, email: s.email ?? null } : null };
  }
  const { data } = await admin()
    .from("applications")
    .select("id,reference,submitted_at,answers,startups(name,contact_name,email)")
    .eq("id", appId)
    .maybeSingle();
  return (data as any) ?? null;
}

// References of earlier submissions from the same email address or the same company name.
async function duplicatesOf(row: Row): Promise<string[]> {
  const name = (row.startups?.name || "").trim().toLowerCase();
  const email = (row.startups?.email || "").trim().toLowerCase();
  if (!name && !email) return [];
  if (DEMO) {
    const db = readDb();
    return db.apps
      .filter((a: any) => a.id !== row.id && a.status === "submitted" && a.reference)
      .filter((a: any) => {
        const s = db.startups.find((x) => x.id === a.startup_id);
        return s && ((email && (s.email || "").toLowerCase() === email) || (name && s.name.toLowerCase() === name));
      })
      .map((a: any) => a.reference);
  }
  const { data } = await admin()
    .from("applications")
    .select("id,reference,startups!inner(name,email)")
    .eq("status", "submitted")
    .neq("id", row.id);
  return (data || [])
    .filter((a: any) => {
      const s = a.startups;
      return (email && (s.email || "").toLowerCase() === email) || (name && (s.name || "").toLowerCase() === name);
    })
    .map((a: any) => a.reference)
    .filter(Boolean);
}

async function markState(appId: string, ok: boolean, error?: string) {
  if (DEMO) return demoSheetState(appId, ok, error);
  await admin()
    .from("applications")
    .update({ sheet_synced_at: ok ? new Date().toISOString() : null, sheet_error: ok ? null : (error || "failed").slice(0, 500) })
    .eq("id", appId);
}

export async function syncToSheet(appId: string): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const url = process.env.SHEET_WEBHOOK_URL;
  const secret = process.env.SHEET_WEBHOOK_SECRET;
  if (!url || !secret) return { ok: false, skipped: true, error: "SHEET_WEBHOOK_URL / SHEET_WEBHOOK_SECRET are not set" };
  try {
    const row = await loadRow(appId);
    if (!row || !row.reference) throw new Error("application not found or not submitted");
    const payload = buildPayload({
      reference: row.reference,
      submittedAt: row.submitted_at,
      company: row.startups?.name || "",
      contact: row.startups?.contact_name || "",
      email: row.startups?.email || "",
      data: row.answers,
      duplicates: await duplicatesOf(row),
    });
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 9000);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" }, // Apps Script reads the raw body
      body: JSON.stringify({ secret, ...payload }),
      redirect: "follow",
      signal: ctl.signal,
    }).finally(() => clearTimeout(timer));
    const text = await res.text();
    let j: any = null;
    try {
      j = JSON.parse(text);
    } catch {}
    if (!res.ok || !j?.ok) throw new Error(j?.error || `sheet answered ${res.status}`);
    await markState(appId, true);
    return { ok: true };
  } catch (e: any) {
    const msg = String(e?.message || e);
    await markState(appId, false, msg);
    return { ok: false, error: msg };
  }
}
