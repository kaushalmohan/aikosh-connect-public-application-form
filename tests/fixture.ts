// Builds a fully answered application plus matching fake files, for tests only.
import { readFileSync } from "node:fs";
import PDFDocument from "pdfkit";
import { AppData, Answers, ENTRY_SECTION, Field, PAGES, isVisible, newId } from "../lib/schema";
import { allowedCapabilities } from "../lib/taxonomy";

const A = "/tmp/aikosh-assets";

export function samplePdf(pages = 2): Promise<Buffer> {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: "A4" });
    const c: Buffer[] = [];
    doc.on("data", (b: Buffer) => c.push(b));
    doc.on("end", () => resolve(Buffer.concat(c)));
    for (let i = 0; i < pages; i++) {
      if (i) doc.addPage();
      doc.fontSize(24).text(`Sample uploaded document, page ${i + 1}`, 80, 120);
    }
    doc.end();
  });
}

export async function fullApp(appId: string): Promise<{ data: AppData; files: Map<string, Buffer> }> {
  const files = new Map<string, Buffer>();
  const pdf = await samplePdf();
  const jpg = readFileSync(`${A}/sample.jpg`);
  const png = readFileSync(`${A}/logo.png`);
  const broken = readFileSync(`${A}/broken.pdf`);
  let n = 0;
  const mkFile = (scope: string, key: string, name: string, bytes: Buffer) => {
    const path = `${appId}/${scope}/${key}/${String(++n).padStart(8, "0")}-${name}`;
    files.set(path, bytes);
    return { path, name, size: bytes.length };
  };

  const fill = (fields: Field[], scope: string): Answers => {
    const a: Answers = {};
    for (const f of fields) {
      // fill in order so that showIf can see earlier answers
      if (!isVisible(f, a)) continue;
      switch (f.type) {
        case "text": a[f.key] = `Sample ${f.key}`; break;
        case "short": a[f.key] = `A short answer for ${f.key}. ₹ amounts and “quotes” should print too.`; break;
        case "long": a[f.key] = `A long answer for ${f.key}.\nSecond line with detail. `.repeat(6); break;
        case "number": a[f.key] = "12"; break;
        case "link": a[f.key] = "https://example.com/video"; break;
        case "email": a[f.key] = "person@example.gov.in"; break;
        case "phone": a[f.key] = "+91 98765 43210"; break;
        case "radio": a[f.key] = f.options![0]; break;
        case "checks": a[f.key] = f.options!.filter((o) => o !== f.exclusive).slice(0, 3); break;
        case "caps": a[f.key] = allowedCapabilities(a.sectors).filter((_, i) => i % 4 === 0); break;
        case "ack": a[f.key] = true; break;
        case "period": a[f.key] = { start: "2023-01-15", end: "2024-03-20", ongoing: false }; break;
        case "file": {
          if (f.fileKind === "image") a[f.key] = mkFile(scope, f.key, "logo.png", png);
          else if (f.key === "accuracyProof") a[f.key] = mkFile(scope, f.key, "proof.jpg", jpg);
          else if (f.key === "rfp") a[f.key] = mkFile(scope, f.key, "broken.pdf", broken);
          else a[f.key] = mkFile(scope, f.key, `${f.key}.pdf`, pdf);
          break;
        }
        case "filelist":
          a[f.key] = [
            { id: newId(), name: f.key === "certs" ? "ISO 27001" : "ISO audit summary", file: mkFile(scope, f.key, "iso.pdf", pdf) },
            { id: newId(), name: f.key === "certs" ? "STQC" : "VAPT report", file: mkFile(scope, f.key, "stqc.jpg", jpg) },
          ];
          break;
      }
    }
    return a;
  };

  const answers = fill(PAGES.flatMap((s) => s.fields), "main");
  answers.eligibilityAckAt = "2026-12-02T09:30:00.000Z";
  answers.name = "Sample Product";
  const deployments = [0, 1].map((j) => {
    const did = `dep-${j}`;
    const d: Answers = fill(ENTRY_SECTION.fields, did);
    if (j === 1) {
      d.entryType = "Pilot";
      d.period = { start: "2025-02-01", end: "", ongoing: true };
      d.states = ["National"];
    }
    return { id: did, ...d };
  });
  return { data: { answers, deployments }, files };
}
