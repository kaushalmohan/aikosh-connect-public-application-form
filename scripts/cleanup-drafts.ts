// Finds applications that were started but never submitted, and (only if you ask) deletes them with their uploaded files.
// A public link attracts abandoned drafts, and their files use up storage.
//
//   npm run cleanup:drafts                       list drafts untouched for 30 days (changes nothing)
//   npm run cleanup:drafts -- --days 14          use a different age
//   npm run cleanup:drafts -- --days 30 --delete delete them for real (cannot be undone)
//
// Submitted applications are never touched.
import { admin, BUCKET, DEMO } from "../lib/server";

if (DEMO) {
  console.error("Cleanup works on Supabase only.");
  process.exit(1);
}

const args = process.argv.slice(2);
const dayArg = args.indexOf("--days");
const days = dayArg >= 0 ? Number(args[dayArg + 1]) : 30;
const doDelete = args.includes("--delete");
if (!Number.isFinite(days) || days < 1) {
  console.error("--days must be a number, 1 or more.");
  process.exit(1);
}

// Lists every file under a folder in the bucket (the API only lists one level at a time).
async function filesUnder(prefix: string): Promise<string[]> {
  const out: string[] = [];
  const { data, error } = await admin().storage.from(BUCKET).list(prefix, { limit: 1000 });
  if (error) throw error;
  for (const item of data || []) {
    const path = `${prefix}/${item.name}`;
    if (item.id === null) out.push(...(await filesUnder(path))); // a folder
    else out.push(path);
  }
  return out;
}

async function main() {
  const cutoff = new Date(Date.now() - days * 86400000).toISOString();
  const { data, error } = await admin()
    .from("applications")
    .select("id,startup_id,updated_at,startups(name,email)")
    .eq("status", "draft")
    .lt("updated_at", cutoff)
    .order("updated_at", { ascending: true });
  if (error) throw error;
  const drafts = (data || []) as any[];
  if (!drafts.length) {
    console.log(`No drafts older than ${days} days.`);
    return;
  }
  console.log(`${drafts.length} draft(s) not touched for ${days}+ days:`);
  let totalFiles = 0;
  for (const d of drafts) {
    const files = await filesUnder(d.id);
    totalFiles += files.length;
    console.log(`  ${d.startups?.name} <${d.startups?.email}>  last saved ${String(d.updated_at).slice(0, 10)}  ${files.length} file(s)`);
    if (!doDelete) continue;
    for (let i = 0; i < files.length; i += 100) {
      const { error: e } = await admin().storage.from(BUCKET).remove(files.slice(i, i + 100));
      if (e) throw e;
    }
    // Deleting the company record removes its application too (on delete cascade).
    const { error: e2 } = await admin().from("startups").delete().eq("id", d.startup_id);
    if (e2) throw e2;
  }
  console.log(
    doDelete
      ? `Deleted ${drafts.length} draft(s) and ${totalFiles} file(s).`
      : `Nothing was deleted. Add --delete to remove these ${drafts.length} draft(s) and ${totalFiles} file(s).`
  );
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
