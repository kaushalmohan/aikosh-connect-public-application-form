// Pushes submitted applications to the IndiaAI Google Sheet again.
//
//   npm run sync:sheet            only applications whose row is missing or failed
//   npm run sync:sheet -- --all   every submitted application (safe: rows are updated by reference, not duplicated)
//
// Needs .env.local with the Supabase keys plus SHEET_WEBHOOK_URL and SHEET_WEBHOOK_SECRET.
import { admin, DEMO } from "../lib/server";
import { readDb } from "../lib/demo-store";
import { syncToSheet } from "../lib/sheet";

const all = process.argv.includes("--all");

async function main() {
  let rows: { id: string; reference: string; sheet_synced_at: string | null; sheet_error: string | null }[];
  if (DEMO) {
    rows = readDb().apps.filter((a: any) => a.status === "submitted");
  } else {
    const { data, error } = await admin()
      .from("applications")
      .select("id,reference,sheet_synced_at,sheet_error")
      .eq("status", "submitted")
      .order("submitted_at", { ascending: true });
    if (error) throw error;
    rows = (data || []) as any;
  }
  const todo = rows.filter((r) => all || !r.sheet_synced_at);
  if (!todo.length) {
    console.log("Nothing to sync. Every submitted application is already in the sheet. (Use --all to push everything again.)");
    return;
  }
  let ok = 0;
  for (const r of todo) {
    const res = await syncToSheet(r.id);
    if (res.ok) ok++;
    console.log(`  ${r.reference}: ${res.ok ? "synced" : "FAILED: " + res.error}`);
    if (res.skipped) break;
  }
  console.log(`${ok} of ${todo.length} synced.`);
  if (ok < todo.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
