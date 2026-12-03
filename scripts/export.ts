// Downloads every submitted application into one folder per startup.
//
//   npm run export                 all submitted applications
//   npm run export -- --drafts     include drafts too (marked DRAFT)
//   npm run export -- --name acme  only startups whose name contains "acme"
//   npm run export -- --out ./some/folder
//
// Each folder holds:
//   merged.pdf    the answers first, then every uploaded PDF and image, each behind a divider page
//   answers.pdf   the answers alone
//   originals/    every uploaded file, renamed with its section and question
//   data.json     the raw answers
// plus exports/index.csv with one row per startup.
import { createClient } from "@supabase/supabase-js";
import PDFDocument from "pdfkit";
import { PDFDocument as PDFLib } from "pdf-lib";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readDb, demoReadFile } from "../lib/demo-store";
import { flagsOf } from "../lib/summary";
import { CAPABILITY_SECTOR } from "../lib/taxonomy";
import {
  AppData,
  Answers,
  Field,
  FileEntry,
  FileRow,
  collectFiles,
  ENTRY_SECTION,
  entryTitle,
  GROUPS,
  isFileRef,
  isVisible,
  pagesOf,
  periodText,
  todayIso,
  SECTIONS,
} from "../lib/schema";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const opt = (n: string) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
export const outRoot = process.env.EXPORT_OUT || opt("--out") || "exports";
const nameFilter = opt("--name")?.toLowerCase();
const withDrafts = flag("--drafts");

// DEMO_MODE=1 reads the local .demo folder (see npm run demo) instead of Supabase.
const DEMO = process.env.DEMO_MODE === "1";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!DEMO && (!url || !key)) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Fill in .env.local first.");
  process.exit(1);
}
const db = DEMO ? (null as any) : createClient(url!, key!, { auth: { persistSession: false } });
const BUCKET = "applications";

const FONT = join(here, "fonts", "DejaVuSans.ttf");
const FONT_BOLD = join(here, "fonts", "DejaVuSans-Bold.ttf");

const slug = (s: string, max = 40) =>
  s
    .normalize("NFKD")
    .replace(/[^\w]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, max) || "x";

// ---------- small pdfkit helpers ----------
function makePdf(draw: (doc: PDFKit.PDFDocument) => void, footer?: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50, bufferPages: true });
    doc.registerFont("r", FONT);
    doc.registerFont("b", FONT_BOLD);
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.font("r").fontSize(10);
    draw(doc);
    if (footer) {
      const range = doc.bufferedPageRange();
      for (let i = 0; i < range.count; i++) {
        doc.switchToPage(range.start + i);
        doc.page.margins.bottom = 0;
        doc
          .font("r")
          .fontSize(8)
          .fillColor("#777777")
          .text(`${footer}   ·   page ${i + 1} of ${range.count}`, 50, doc.page.height - 36, {
            width: doc.page.width - 100,
            align: "center",
            lineBreak: false,
          });
      }
    }
    doc.end();
  });
}

const mb = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : (n / 1048576).toFixed(1) + " MB");

// ---------- the answers PDF ----------
type Meta = { startup: string; reference: string | null; status: string; submittedAt: string | null };

function showValue(f: Field, v: any, fileName: (path: string) => string | undefined, a?: Answers): string {
  if (f.type === "ack")
    return v === true
      ? `Acknowledged${a?.eligibilityAckAt ? ` on ${new Date(a.eligibilityAckAt).toUTCString()}` : ""}`
      : "NOT acknowledged";
  if (v == null || (typeof v === "string" && v.trim() === "") || (Array.isArray(v) && v.length === 0))
    return "Not provided";
  if (f.type === "checks") return (v as string[]).join((v as string[]).some((x) => x.includes(",")) ? "; " : ", ");
  if (f.type === "caps") {
    // group the capabilities under their sector, in taxonomy order
    const by = new Map<string, string[]>();
    for (const n of v as string[]) {
      const sec = CAPABILITY_SECTOR[n] || "Other";
      by.set(sec, [...(by.get(sec) || []), n]);
    }
    return [...by.entries()].map(([sec, names]) => `${sec}: ${names.join("; ")}`).join("\n");
  }
  if (f.type === "file")
    return isFileRef(v) ? `${v.name} (${mb(v.size)})  ->  originals/${fileName(v.path) ?? v.name}` : "Not provided";
  if (f.type === "filelist")
    return (v as FileRow[])
      .map(
        (c, i) =>
          `${i + 1}. ${c.name || "(no description)"}: ${
            isFileRef(c.file) ? `${c.file.name}  ->  originals/${fileName(c.file.path) ?? c.file.name}` : "no file"
          }`
      )
      .join("\n");
  if (f.type === "period") return periodText(v, todayIso()) || "Not provided";
  return String(v);
}

function answersPdf(meta: Meta, data: AppData, fileName: (path: string) => string | undefined): Promise<Buffer> {
  return makePdf(
    (doc) => {
      const W = doc.page.width - 100;
      const h1 = (t: string) => {
        doc.moveDown(0.6).font("b").fontSize(15).fillColor("#111111").text(t, { width: W });
        doc.moveTo(50, doc.y + 2).lineTo(50 + W, doc.y + 2).strokeColor("#EA5B0C").lineWidth(1.2).stroke();
        doc.moveDown(0.6);
      };
      const h2 = (t: string) => {
        doc.moveDown(0.5).font("b").fontSize(11.5).fillColor("#EA5B0C").text(t, { width: W });
        doc.moveDown(0.3);
      };
      const h3 = (t: string, note?: string) => {
        if (doc.y > doc.page.height - 150) doc.addPage();
        doc.moveDown(0.4);
        const y = doc.y;
        doc.rect(50, y, 3, note ? 28 : 14).fill("#EA5B0C");
        doc.font("b").fontSize(10.5).fillColor("#444444").text(t, 60, y, { width: W - 10 });
        if (note) doc.font("r").fontSize(9).fillColor("#666666").text(note, 60, doc.y, { width: W - 10 });
        doc.x = 50;
        doc.moveDown(0.5);
      };
      const qa = (f: Field, a: Answers) => {
        const v = a[f.key];
        if (doc.y > doc.page.height - 120) doc.addPage();
        const label = (f.linkUrl ? `${f.label} (${f.linkText})` : f.label).replace(/\s+/g, " ");
        doc.font("b").fontSize(9.5).fillColor("#111111").text(label, { width: W });
        doc.font("r").fontSize(10).fillColor("#333333").text(showValue(f, v, fileName, a), { width: W });
        if (f.flagIf && f.flagIf(v)) {
          doc.font("b").fontSize(9.5).fillColor("#B91C1C").text(`FLAG: ${f.flagNote}`, { width: W });
        }
        if (f.type === "ack" && v !== true) {
          doc.font("b").fontSize(9.5).fillColor("#B91C1C").text("FLAG: Eligibility was not acknowledged.", { width: W });
        }
        doc.moveDown(0.7);
      };
      const fieldsOf = (fields: Field[], a: Answers) => {
        for (const f of fields) {
          if (!isVisible(f, a)) continue;
          if (f.sub) h3(f.sub, f.subNote);
          qa(f, a);
        }
      };

      // cover
      doc.font("b").fontSize(20).fillColor("#111111").text("AIKosh Connect", { width: W });
      doc.font("r").fontSize(12).fillColor("#555555").text("Startup application");
      doc.moveDown(1);
      doc.font("b").fontSize(16).fillColor("#111111").text(meta.startup, { width: W });
      doc.moveDown(0.3);
      doc.font("r").fontSize(10.5).fillColor("#333333");
      doc.text(`Reference: ${meta.reference ?? "not submitted"}`);
      doc.text(`Status: ${meta.status === "submitted" ? "Submitted" : "DRAFT (not submitted)"}`);
      if (meta.submittedAt) doc.text(`Submitted: ${new Date(meta.submittedAt).toUTCString()}`);
      doc.text(`Product: ${data.answers?.name?.trim() || "(unnamed)"}`);
      doc.text(`Deployment / pilot entries: ${(data.deployments || []).length}`);
      doc.text("Confidential", { continued: false });

      const answers = data.answers || {};
      GROUPS.forEach((g, gi) => {
        doc.addPage();
        h1(`${gi + 1}. ${g.title}`);
        for (const s of pagesOf(g.id)) {
          h2(s.title);
          if (s.statements) {
            if (s.statementsIntro) doc.font("r").fontSize(10).fillColor("#333333").text(s.statementsIntro, { width: W });
            doc.moveDown(0.3);
            s.statements.forEach((st, i) => {
              doc.font("r").fontSize(9.5).fillColor("#333333").text(`${i + 1}. ${st.text}`, { width: W });
              (st.items || []).forEach((it) => doc.text(`      - ${it}`, { width: W }));
              doc.moveDown(0.2);
            });
            doc.moveDown(0.5);
          }
          fieldsOf(s.fields, answers);
          if (s.id === "deployments") {
            (data.deployments || []).forEach((d, j) => {
              h2(`${entryTitle(j)}${d.entryType ? `: ${d.entryType}` : ""}`);
              fieldsOf(ENTRY_SECTION.fields, d);
            });
          }
        }
      });
    },
    `${meta.startup}  ·  ${meta.reference ?? "DRAFT"}`
  );
}

// ---------- divider and image pages ----------
function dividerPdf(index: number, total: number, e: FileEntry, note?: string): Promise<Buffer> {
  return makePdf((doc) => {
    const W = doc.page.width - 100;
    doc.moveDown(8);
    doc.font("r").fontSize(10).fillColor("#777777").text(`Attachment ${index} of ${total}`, { width: W });
    doc.moveDown(0.5).font("b").fontSize(14).fillColor("#EA5B0C").text(e.section, { width: W });
    doc.moveDown(0.6).font("b").fontSize(12).fillColor("#111111").text(e.label.replace(/\s+/g, " "), { width: W });
    doc.moveDown(0.8).font("r").fontSize(10.5).fillColor("#333333").text(`File: ${e.ref.name} (${mb(e.ref.size)})`);
    if (note) doc.moveDown(0.5).fillColor("#B91C1C").text(note, { width: W });
  });
}

function imagePdf(index: number, total: number, e: FileEntry, bytes: Buffer): Promise<Buffer> {
  return makePdf((doc) => {
    const W = doc.page.width - 100;
    doc.font("r").fontSize(9).fillColor("#777777").text(`Attachment ${index} of ${total}  ·  ${e.section}`, { width: W });
    doc.font("b").fontSize(10.5).fillColor("#111111").text(e.label.replace(/\s+/g, " ").slice(0, 220), { width: W });
    doc.font("r").fontSize(9).fillColor("#555555").text(`File: ${e.ref.name}`, { width: W });
    const top = doc.y + 10;
    doc.image(bytes, 50, top, { fit: [W, doc.page.height - top - 50], align: "center" });
  });
}

function listPdf(items: { e: FileEntry; why: string }[]): Promise<Buffer> {
  return makePdf((doc) => {
    const W = doc.page.width - 100;
    doc.font("b").fontSize(14).fillColor("#111111").text("Files not included in this PDF", { width: W });
    doc.moveDown(0.5).font("r").fontSize(10).fillColor("#333333");
    doc.text("These files are in the originals folder next to this PDF.", { width: W });
    doc.moveDown(0.8);
    for (const { e, why } of items) {
      doc.font("b").fontSize(10).fillColor("#111111").text(`${e.section}`, { width: W });
      doc.font("r").fontSize(9.5).fillColor("#333333").text(`${e.ref.name}  (${why})`, { width: W });
      doc.moveDown(0.5);
    }
  });
}

// ---------- main ----------
async function defaultDownload(path: string): Promise<Buffer | null> {
  if (DEMO) return demoReadFile(path);
  const { data, error } = await db.storage.from(BUCKET).download(path);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}
let download: (path: string) => Promise<Buffer | null> = defaultDownload;
export function setDownloader(fn: (path: string) => Promise<Buffer | null>) {
  download = fn;
}

export async function exportOne(row: any, startupName: string, index: string[]) {
  const data: AppData = row.answers;
  const folder = join(outRoot, `${slug(startupName, 50)}_${row.reference ?? "DRAFT"}`);
  const originals = join(folder, "originals");
  mkdirSync(originals, { recursive: true });

  const files = collectFiles(data);
  const nameByPath = new Map<string, string>();
  files.forEach((e, i) => {
    const n = `${String(i + 1).padStart(2, "0")}_${slug(e.section, 50)}_${slug(e.label, 30)}_${slug(
      e.ref.name.replace(/\.[^.]+$/, ""),
      40
    )}.${e.ref.name.split(".").pop()!.toLowerCase()}`;
    nameByPath.set(e.ref.path, n);
  });
  const fileName = (p: string) => nameByPath.get(p);

  const meta: Meta = {
    startup: startupName,
    reference: row.reference,
    status: row.status,
    submittedAt: row.submitted_at,
  };
  const answers = await answersPdf(meta, data, fileName);
  writeFileSync(join(folder, "answers.pdf"), answers);
  writeFileSync(join(folder, "data.json"), JSON.stringify({ ...meta, answers: data }, null, 2));

  const merged = await PDFLib.create();
  const append = async (buf: Buffer) => {
    const src = await PDFLib.load(buf, { ignoreEncryption: true });
    const pages = await merged.copyPages(src, src.getPageIndices());
    pages.forEach((p) => merged.addPage(p));
  };
  await append(answers);

  const skipped: { e: FileEntry; why: string }[] = [];
  let got = 0;
  for (let i = 0; i < files.length; i++) {
    const e = files[i];
    const bytes = await download(e.ref.path);
    if (!bytes) {
      skipped.push({ e, why: "could not be downloaded" });
      continue;
    }
    writeFileSync(join(originals, nameByPath.get(e.ref.path)!), bytes);
    got++;
    const ext = e.ref.name.split(".").pop()!.toLowerCase();
    try {
      if (ext === "pdf") {
        await append(await dividerPdf(i + 1, files.length, e));
        await append(bytes);
      } else if (ext === "jpg" || ext === "jpeg" || ext === "png") {
        await append(await imagePdf(i + 1, files.length, e, bytes));
      } else {
        skipped.push({ e, why: "this file type cannot be merged" });
      }
    } catch (err: any) {
      skipped.push({ e, why: "could not be merged, open the original" });
    }
  }
  if (skipped.length) await append(await listPdf(skipped));
  writeFileSync(join(folder, "merged.pdf"), await merged.save());

  const answersObj = data.answers || {};
  const flags = flagsOf(data);
  const cell = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
  index.push(
    [
      startupName,
      row.startups?.email ?? "",
      row.reference ?? "DRAFT",
      row.status,
      row.submitted_at ?? "",
      answersObj.name || "",
      files.length,
      skipped.length,
      flags.join(" | "),
      row.status === "submitted" ? (row.sheet_synced_at ? "Yes" : "No") : "",
      folder,
    ]
      .map(cell)
      .join(",")
  );
  console.log(`  ${startupName}: ${got}/${files.length} files, ${skipped.length} not merged -> ${folder}`);
}

async function main() {
  let rows: any[] | null;
  if (DEMO) {
    const local = readDb();
    rows = local.apps.map((a: any) => ({ ...a, startups: local.startups.find((x: any) => x.id === a.startup_id) }));
  } else {
    const { data, error } = await db
      .from("applications")
      .select("id,status,answers,reference,submitted_at,sheet_synced_at,startups(name,contact_name,email)")
      .order("submitted_at", { ascending: true, nullsFirst: false });
    if (error) throw error;
    rows = data;
  }
  const list = (rows || []).filter((r: any) => (withDrafts || r.status === "submitted") && r.answers);
  const filtered = list.filter((r: any) => !nameFilter || String(r.startups?.name || "").toLowerCase().includes(nameFilter));
  if (!filtered.length) {
    console.log("Nothing to export yet. (Use --drafts to include drafts.)");
    return;
  }
  mkdirSync(outRoot, { recursive: true });
  console.log(`Exporting ${filtered.length} application(s) to ${outRoot}/`);
  const index = [
    ["Startup", "Contact email", "Reference", "Status", "Submitted at", "Product", "Files", "Files not merged", "Flags", "In Google Sheet", "Folder"]
      .map((h) => `"${h}"`)
      .join(","),
  ];
  for (const r of filtered) {
    try {
      await exportOne(r, (r as any).startups?.name || "unknown", index);
    } catch (e: any) {
      console.error(`  FAILED for ${(r as any).startups?.name}: ${e.message || e}`);
    }
  }
  writeFileSync(join(outRoot, "index.csv"), index.join("\n") + "\n");
  console.log("Done. Summary: " + join(outRoot, "index.csv"));
}

// Tests import this file as a library and set EXPORT_AS_LIBRARY=1 so that main() does not run.
if (!process.env.EXPORT_AS_LIBRARY) {
  main().catch((e) => {
    console.error(e.message || e);
    process.exit(1);
  });
}
