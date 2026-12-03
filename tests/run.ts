// Run with:  EXPORT_AS_LIBRARY=1 NEXT_PUBLIC_SUPABASE_URL=http://x SUPABASE_SERVICE_ROLE_KEY=x EXPORT_OUT=/tmp/aikosh-out npx tsx tests/run.ts
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import vm from "node:vm";
import { buildPayload, flagsOf, SUMMARY_HEADERS, DEPLOYMENT_HEADERS } from "../lib/summary";
import { collectFiles, validateApp, emptyApp, durationText, periodText, findField, FILE_KINDS, SECTIONS, PAGES, GROUPS, ENTRY_SECTION, LANGUAGES, OTHER_LANGUAGE, REVENUE_BUCKETS, ELIGIBILITY_STATEMENTS, isEligible } from "../lib/schema";
import { execFileSync } from "node:child_process";
import { CAPABILITIES, SECTOR_LIST } from "../lib/taxonomy";
import { fullApp } from "./fixture";
import { exportOne, setDownloader, outRoot } from "../scripts/export";

let passed = 0;
const t = async (name: string, fn: () => any) => {
  try {
    await fn();
    passed++;
    console.log("  ok   " + name);
  } catch (e: any) {
    console.error("  FAIL " + name + "\n       " + (e.message || e));
    process.exitCode = 1;
  }
};

async function main() {
  const appId = "11111111-2222-3333-4444-555555555555";
  const { data, files } = await fullApp(appId);
  const clone = () => structuredClone(data);

  await t("a fully answered application has no problems", () => {
    const p = validateApp(data);
    assert.deepEqual(p.map((x) => `${x.where}/${x.key}: ${x.message}`), []);
  });

  await t("the form has the four sections, in order, and the technical parts the team asked for", () => {
    assert.deepEqual(GROUPS.map((g) => g.title), [
      "Eligibility Questions",
      "Jurisdictional & Institutional Questions",
      "Technical Questions",
      "Financial Questions",
    ]);
    const tech = PAGES.filter((s) => s.group === "technical").map((s) => s.title);
    assert.deepEqual(tech, ["Product details", "Data Sovereignty & Safety", "Product Dependencies", "Deployments and evidence"]);
    for (const g of GROUPS) assert.ok(PAGES.some((s) => s.group === g.id), g.id);
  });

  await t("every question key is unique, so uploads and answers cannot collide", () => {
    const keys = SECTIONS.flatMap((s) => s.fields.map((f) => f.key));
    assert.equal(new Set(keys).size, keys.length);
  });

  await t("there is no product list any more: one product, answers are flat", () => {
    assert.deepEqual(Object.keys(emptyApp()).sort(), ["answers", "deployments"]);
    assert.ok(!SECTIONS.some((s) => s.fields.some((f) => f.key === "deployGate" || f.key === "products")));
  });

  await t("an empty application lists many problems and asks for a deployment", () => {
    const p = validateApp(emptyApp());
    assert.ok(p.length >= 30, `only ${p.length}`);
    assert.ok(p.some((x) => x.key === "deployments"));
    assert.ok(p.some((x) => x.key === "eligibilityAck"));
  });

  await t("the eligibility box must be ticked; ticking it unlocks the rest", () => {
    const d = clone();
    assert.ok(isEligible(d.answers));
    d.answers.eligibilityAck = false;
    assert.ok(!isEligible(d.answers));
    assert.ok(validateApp(d).some((x) => x.key === "eligibilityAck"));
    delete d.answers.eligibilityAck;
    assert.ok(validateApp(d).some((x) => x.key === "eligibilityAck"));
    d.answers.eligibilityAck = "yes" as any;
    assert.ok(validateApp(d).some((x) => x.key === "eligibilityAck"), "only a real true counts");
  });

  await t("eligibility lists the six criteria and the five revenue levels", () => {
    const s = PAGES.find((x) => x.id === "eligibility")!;
    assert.equal(s.statements!.length, 6);
    assert.deepEqual(s.statements![0].items, ["DPIIT registered startup", "MSME (Udyam registration)", "Company (MCA registration)"]);
    assert.equal(s.statements![5].items!.length, 5);
    assert.equal(REVENUE_BUCKETS.length, 5);
  });

  await t("at least one entry is needed, and at least one must be a live deployment", () => {
    const d = clone();
    d.deployments = [];
    assert.ok(validateApp(d).some((x) => x.key === "deployments" && /at least one entry/i.test(x.message)));
    const e = clone();
    e.deployments = [e.deployments[1]];
    assert.ok(validateApp(e).some((x) => x.key === "deployments" && /live deployment/.test(x.message)));
    e.deployments = [{ ...e.deployments[0], entryType: undefined }];
    assert.ok(validateApp(e).some((x) => x.key === "deployments"));
    const f = clone();
    f.deployments = [f.deployments[0]];
    assert.equal(validateApp(f).length, 0);
  });

  await t("MeitY question only matters for Cloud or Both", () => {
    const d = clone();
    d.answers.hosting = "On prem";
    delete d.answers.meity;
    assert.equal(validateApp(d).length, 0);
    d.answers.hosting = "Cloud";
    assert.ok(validateApp(d).some((x) => x.key === "meity"));
  });

  await t("proprietary hardware details are only asked on Yes", () => {
    const d = clone();
    assert.equal(d.answers.hardware, "Yes");
    delete d.answers.hardwareDetails;
    assert.ok(validateApp(d).some((x) => x.key === "hardwareDetails"));
    d.answers.hardware = "No";
    assert.equal(validateApp(d).length, 0);
  });

  await t("PoC details only required when PoC is Yes", () => {
    const d = clone();
    d.answers.poc = "No";
    delete d.answers.pocDetails;
    assert.equal(validateApp(d).length, 0);
    d.answers.poc = "Yes";
    assert.ok(validateApp(d).some((x) => x.key === "pocDetails"));
  });

  await t("FDE cost details are only asked on Yes", () => {
    const d = clone();
    assert.equal(d.answers.fde, "Yes");
    delete d.answers.fdeDetails;
    assert.ok(validateApp(d).some((x) => x.key === "fdeDetails"));
    d.answers.fde = "No";
    assert.equal(validateApp(d).length, 0);
  });

  await t("Indian-owned classification: each ticked category needs its own certificate", () => {
    const d = clone();
    assert.equal(d.answers.ownership.length, 3);
    delete d.answers.certMsme;
    assert.ok(validateApp(d).some((x) => x.key === "certMsme"));
    d.answers.ownership = ["DPIIT registered startup", "Company (MCA registration)"];
    assert.equal(validateApp(d).length, 0, "an unticked category needs no certificate");
    assert.ok(!collectFiles(d).some((f) => /MSME/.test(f.label)));
    d.answers.ownership = [];
    assert.ok(validateApp(d).some((x) => x.key === "ownership"));
    d.answers.ownership = ["Somebody else"];
    assert.ok(validateApp(d).some((x) => x.key === "ownership"));
  });

  await t("project lead is optional, but a filled-in lead is checked", () => {
    const d = clone();
    for (const k of ["leadName", "leadDesignation", "leadEmail", "leadPhone"]) delete d.deployments[0][k];
    assert.equal(validateApp(d).length, 0);
    d.deployments[0].leadEmail = "nope";
    assert.ok(validateApp(d).some((x) => x.key === "leadEmail"));
    d.deployments[0].leadEmail = "";
    d.deployments[0].leadPhone = "12";
    assert.ok(validateApp(d).some((x) => x.key === "leadPhone"));
    delete d.deployments[0].seniorName;
    assert.ok(validateApp(d).some((x) => x.key === "seniorName"), "the senior counterpart stays mandatory");
  });

  await t("attestation is required for a deployment but optional for a pilot", () => {
    const d = clone();
    delete d.deployments[0].attestation;
    d.deployments[0].entryType = "Deployment";
    assert.ok(validateApp(d).some((x) => x.key === "attestation"));
    d.deployments[0].entryType = "Pilot";
    assert.ok(!validateApp(d).some((x) => x.key === "attestation"));
  });

  await t("the first question of an entry is deployment or pilot, and problems say which entry", () => {
    assert.equal(ENTRY_SECTION.fields[0].key, "entryType");
    assert.deepEqual(ENTRY_SECTION.fields[0].options, ["Deployment", "Pilot"]);
    const d = clone();
    delete d.deployments[1].entryType;
    const p = validateApp(d).find((x) => x.key === "entryType");
    assert.ok(p);
    assert.match(p!.where, /Entry 2/);
    assert.equal(p!.sectionId, "deployments");
  });

  await t("start and end dates: end needed unless ongoing, and not before start", () => {
    const d = clone();
    const e = d.deployments[0];
    e.period = { start: "2024-05-01", end: "2024-04-30", ongoing: false };
    assert.ok(validateApp(d).some((x) => x.key === "period" && /before/.test(x.message)));
    e.period = { start: "2024-05-01", end: "", ongoing: false };
    assert.ok(validateApp(d).some((x) => x.key === "period" && /end date/i.test(x.message)));
    e.period = { start: "2024-05-01", end: "", ongoing: true };
    assert.equal(validateApp(d).length, 0);
    e.period = { start: "2024-02-30", end: "2024-03-01", ongoing: false };
    assert.ok(validateApp(d).some((x) => x.key === "period"));
    e.period = {};
    assert.ok(validateApp(d).some((x) => x.key === "period" && /required/.test(x.message)));
  });

  await t("duration is calculated from the dates", () => {
    assert.equal(durationText({ start: "2023-01-15", end: "2024-03-20" }), "1 year, 2 months, 5 days");
    assert.equal(durationText({ start: "2024-01-31", end: "2024-03-01" }), "1 month, 1 day");
    assert.equal(durationText({ start: "2024-05-01", end: "2024-05-01" }), "Same day");
    assert.equal(durationText({ start: "2024-05-01", end: "2025-05-01" }), "1 year");
    assert.equal(durationText({ start: "2024-05-01", ongoing: true }, "2024-07-11"), "2 months, 10 days so far");
    assert.equal(durationText({ start: "2024-05-01", end: "2024-04-01" }), "");
    assert.match(periodText({ start: "2024-05-01", ongoing: true }, "2024-07-11"), /1 May 2024 to present \(ongoing\)/);
  });

  await t("states: National cannot be mixed with states, and only listed names are accepted", () => {
    const d = clone();
    const e = d.deployments[0];
    e.states = ["National", "Assam"];
    assert.ok(validateApp(d).some((x) => x.key === "states"));
    e.states = ["Assam", "Kerala"];
    assert.equal(validateApp(d).length, 0);
    e.states = ["Atlantis"];
    assert.ok(validateApp(d).some((x) => x.key === "states"));
    e.states = [];
    assert.ok(validateApp(d).some((x) => x.key === "states"));
  });

  await t("sectors and capabilities: Sector Agnostic can be mixed, capabilities must belong to the chosen sectors", () => {
    assert.equal(SECTOR_LIST.length, 11);
    assert.equal(SECTOR_LIST[0], "Sector Agnostic");
    const d = clone();
    assert.equal(validateApp(d).length, 0);
    // Sector Agnostic together with another sector is fine, with capabilities from both
    d.answers.sectors = ["Sector Agnostic", "AgriKosh"];
    d.answers.capabilities = ["Document and language intelligence", "Farm advisory"];
    assert.equal(validateApp(d).length, 0);
    // a capability from a sector that was not chosen is rejected
    d.answers.capabilities = ["Document and language intelligence", "Screening and diagnostic support"];
    assert.ok(validateApp(d).some((x) => x.key === "capabilities"));
    // unknown text is rejected
    d.answers.capabilities = ["Computer Vision"];
    assert.ok(validateApp(d).some((x) => x.key === "capabilities"));
    // at least one capability is required once a sector is chosen
    d.answers.capabilities = [];
    assert.ok(validateApp(d).some((x) => x.key === "capabilities"));
    // an old sector name is not accepted
    d.answers.sectors = ["Aquaculture, Livestock and Fisheries"];
    assert.ok(validateApp(d).some((x) => x.key === "sectors"));
    // with no sector, only the sector question complains
    d.answers.sectors = [];
    const p = validateApp(d).map((x) => x.key);
    assert.ok(p.includes("sectors") && !p.includes("capabilities"));
  });

  await t("taxonomy: capability names are unique and every sector has some", () => {
    const names = Object.values(CAPABILITIES).flatMap((cs) => cs.map((c) => c.name));
    assert.equal(names.length, 95);
    assert.equal(new Set(names).size, names.length);
    for (const [s, cs] of Object.entries(CAPABILITIES)) assert.ok(cs.length >= 7, s);
    assert.ok(CAPABILITIES["AgriKosh"].some((c) => c.name === "Livestock, dairy and fisheries"));
  });

  await t("FDE question wording", () => {
    assert.equal(
      findField("fde")!.label,
      "Do you deploy FDEs (Forward Deployed Engineers) for integration with government systems?"
    );
    assert.equal(findField("capabilities")!.label, "What capabilities does the product have? Select from the below options");
  });

  await t("languages: 22 scheduled languages plus English and Other; Other asks for details", () => {
    assert.equal(LANGUAGES.length, 24);
    assert.equal(new Set(LANGUAGES).size, 24);
    assert.ok(LANGUAGES.includes("English") && LANGUAGES.includes(OTHER_LANGUAGE));
    const d = clone();
    assert.equal(validateApp(d).length, 0);
    d.answers.languages = ["English", OTHER_LANGUAGE];
    assert.ok(validateApp(d).some((x) => x.key === "languagesOther"));
    d.answers.languagesOther = "Tulu";
    assert.equal(validateApp(d).length, 0);
  });

  await t("subcontract is Yes/No and details are only asked on Yes", () => {
    const d = clone();
    assert.equal(d.answers.subcontract, "Yes");
    delete d.answers.subcontractDetails;
    assert.ok(validateApp(d).some((x) => x.key === "subcontractDetails"));
    d.answers.subcontract = "No";
    assert.equal(validateApp(d).length, 0);
  });

  await t("financial: revenue bucket is one of the five, product revenue is a number, percentage is 0 to 100", () => {
    const d = clone();
    d.answers.revenueBucket = "Level nine";
    assert.ok(validateApp(d).some((x) => x.key === "revenueBucket"));
    d.answers.revenueBucket = REVENUE_BUCKETS[2];
    d.answers.productRevenuePct = "101";
    assert.ok(validateApp(d).some((x) => x.key === "productRevenuePct"));
    d.answers.productRevenuePct = "40.5";
    d.answers.productRevenue = "-3";
    assert.ok(validateApp(d).some((x) => x.key === "productRevenue"));
    d.answers.productRevenue = "12.75";
    assert.equal(validateApp(d).length, 0);
    for (const k of ["revenueBucket", "productRevenue", "productRevenuePct", "pricingModels", "fde"]) {
      const e = clone();
      delete e.answers[k];
      assert.ok(validateApp(e).some((x) => x.key === k), k);
    }
  });

  await t("headcounts are whole numbers", () => {
    const d = clone();
    d.answers.fte = "12.5";
    assert.ok(validateApp(d).some((x) => x.key === "fte"));
    d.answers.fte = "12";
    d.answers.leadYears = "7.5";
    assert.equal(validateApp(d).length, 0);
  });

  await t("audit documents: at least one row, each with a description and a file", () => {
    const d = clone();
    const keep = d.answers.auditDocs;
    d.answers.auditDocs = [];
    assert.ok(validateApp(d).some((x) => x.key === "auditDocs"));
    d.answers.auditDocs = [{ id: "a", name: "", file: keep[0].file }];
    assert.ok(validateApp(d).some((x) => x.key === "auditDocs"));
    d.answers.auditDocs = [{ id: "a", name: "ISO" }];
    assert.ok(validateApp(d).some((x) => x.key === "auditDocs"));
    d.answers.auditDocs = [{ id: "a", name: "ISO", file: { ...keep[0].file, name: "all.zip" } }];
    assert.ok(validateApp(d).some((x) => x.key === "auditDocs" && /PDF, JPG or PNG/.test(x.message)));
    d.answers.auditDocs = keep;
    assert.equal(validateApp(d).length, 0);
  });

  await t("removed or merged questions stay out, and zip is not a file type", () => {
    for (const k of ["caseStudy", "pricingTiers", "incorporation", "media", "deployGate"])
      assert.equal(findField(k), undefined, k);
    assert.equal(SECTIONS.filter((s) => s.fields.some((f) => /underlying/i.test(f.label))).length, 1, "the underlying-model question is asked once");
    assert.deepEqual(Object.keys(FILE_KINDS).sort(), ["doc", "image"]);
    assert.ok(!FILE_KINDS.doc.ext.includes("zip"));
  });

  await t("pricing: models, one price question per model, then optional notes; the blacklist declaration is asked once", () => {
    assert.equal(findField("pricingModel"), undefined);
    const pm = findField("pricingModels")!;
    assert.equal(pm.label, "Choose all pricing models you support");
    assert.deepEqual(pm.options, ["License based", "Subscription based", "Usage based", "Token based", "Outcome based", "Any other model"]);
    assert.equal(pm.ui, "pills");
    assert.equal(findField("pricingScales"), undefined);
    const notes = findField("pricingNotes")!;
    assert.equal(notes.optional, true);
    assert.match(notes.label, /^Please provide any additional comments \/ details\. If you have slab based pricing/);
    // each supported model brings its own required question; outcome based brings none
    const keyOf: Record<string, string> = {
      "License based": "priceLicense",
      "Subscription based": "priceSubscription",
      "Usage based": "priceUsage",
      "Token based": "priceToken",
      "Any other model": "priceOther",
    };
    const d0 = clone();
    for (const k of Object.values(keyOf)) delete d0.answers[k];
    d0.answers.pricingModels = ["Outcome based"];
    assert.equal(validateApp(d0).length, 0);
    for (const [m, k] of Object.entries(keyOf)) {
      d0.answers.pricingModels = ["Outcome based", m];
      assert.ok(validateApp(d0).some((x) => x.key === k), `${m} should ask ${k}`);
      d0.answers[k] = "₹ 500";
      assert.equal(validateApp(d0).length, 0, m);
      delete d0.answers[k];
    }
    assert.match(findField("priceLicense")!.label, /per license/);
    d0.answers.pricingModels = ["Free"];
    assert.ok(validateApp(d0).some((x) => x.key === "pricingModels"));
    d0.answers.pricingModels = [];
    assert.ok(validateApp(d0).some((x) => x.key === "pricingModels"));
    const where = SECTIONS.filter((s) => s.fields.some((f) => f.key === "blacklist")).map((s) => s.group + ":" + s.id);
    assert.deepEqual(where, ["jurisdictional:jurDeclarations"]);
    const d = clone();
    delete d.answers.blacklist;
    assert.ok(validateApp(d).some((x) => x.key === "blacklist" && x.scope === "main"));
  });

  await t("optional questions can stay empty", () => {
    const d = clone();
    for (const k of ["media1", "media2", "media3", "media4", "pitchVideo", "accuracyProof"]) delete d.answers[k];
    d.answers.certs = [];
    delete d.deployments[0].rfp;
    delete d.deployments[0].contract;
    assert.equal(validateApp(d).length, 0);
  });

  await t("media articles: at most four, and they must be links", () => {
    assert.equal(SECTIONS.flatMap((s) => s.fields).filter((f) => /^media\d/.test(f.key)).length, 4);
    const d = clone();
    d.answers.media1 = "not a link";
    assert.ok(validateApp(d).some((x) => x.key === "media1"));
    d.answers.media1 = "https://example.com/a";
    d.answers.media4 = "also not a link";
    assert.ok(validateApp(d).some((x) => x.key === "media4"));
    d.answers.media4 = "https://example.com/d";
    assert.equal(validateApp(d).length, 0);
  });
  await t("first revenue option wording", () => {
    assert.equal(REVENUE_BUCKETS[0], "Foundational: Revenue less than 2 crores but has raised capital of minimum 2 crores");
    assert.equal(ELIGIBILITY_STATEMENTS[ELIGIBILITY_STATEMENTS.length - 1].items![0], REVENUE_BUCKETS[0]);
    assert.equal(findField("revenueBucket")!.options![0], REVENUE_BUCKETS[0]);
  });

  await t("format rules: bad link, email, wrong file type, oversize logo", () => {
    const d = clone();
    d.answers.demoVideo = "not a link";
    d.deployments[0].seniorEmail = "nope";
    d.answers.epfo = { path: `${appId}/main/epfo/x-cert.docx`, name: "cert.docx", size: 100 };
    d.answers.logo = { ...d.answers.logo, size: 4 * 1024 * 1024 };
    d.answers.board = { ...d.answers.board, size: 31 * 1024 * 1024 };
    const keys = validateApp(d).map((x) => x.key);
    for (const k of ["demoVideo", "seniorEmail", "epfo", "logo", "board"]) assert.ok(keys.includes(k), `expected a problem on ${k}`);
  });

  await t("a certification without a file is a problem", () => {
    const d = clone();
    d.answers.certs = [{ id: "x", name: "ISO" }];
    assert.ok(validateApp(d).some((x) => x.key === "certs"));
    d.answers.certs = [{ id: "x", file: { path: "a/b/c.pdf", name: "c.pdf", size: 5 } }];
    assert.ok(validateApp(d).some((x) => x.key === "certs"));
  });

  await t("file collection finds every upload, in form order", () => {
    const list = collectFiles(data);
    const refs = list.map((f) => f.ref.path);
    assert.equal(new Set(refs).size, files.size);
    for (const r of refs) assert.ok(files.has(r), r);
    const orders = list.map((f) => f.order.slice(0, 4));
    assert.deepEqual(orders, [...orders].sort());
    assert.ok(list[0].section === "Ownership and team");
    assert.ok(list[list.length - 1].section.startsWith("Deployments and evidence: Entry 2"));
  });

  await t("export writes merged.pdf, answers.pdf, originals/ and data.json", async () => {
    setDownloader(async (p) => files.get(p) ?? null);
    const index: string[] = [];
    await exportOne(
      { answers: data, reference: "AIK-TEST42", status: "submitted", submitted_at: new Date().toISOString() },
      "Sample Startup Pvt Ltd",
      index
    );
    const folder = join(outRoot, "Sample_Startup_Pvt_Ltd_AIK-TEST42");
    for (const f of ["merged.pdf", "answers.pdf", "data.json", "originals"]) assert.ok(existsSync(join(folder, f)), f);
    assert.equal(readdirSync(join(folder, "originals")).length, files.size);
    const answers = await PDFDocument.load(readFileSync(join(folder, "answers.pdf")));
    const merged = await PDFDocument.load(readFileSync(join(folder, "merged.pdf")));
    assert.ok(answers.getPageCount() >= 6, `answers pages ${answers.getPageCount()}`);
    assert.ok(merged.getPageCount() > answers.getPageCount() + 20, `merged pages ${merged.getPageCount()}`);
    assert.ok(index[0].includes("Sample Startup Pvt Ltd"));
    assert.ok(!index[0].includes("FLAG"));
    try {
      const text = execFileSync("pdftotext", ["-layout", join(folder, "answers.pdf"), "-"]).toString();
      for (const needle of [
        "1. Eligibility Questions",
        "2. Jurisdictional & Institutional Questions",
        "3. Technical Questions",
        "4. Financial Questions",
        "Acknowledged on",
        "Entry 1: Deployment",
        "Entry 2: Pilot",
        "Deployment Verification Contact Details",
        "Project lead: Name",
        "Team and experience",
        "Duration: 1 year, 2 months, 5 days",
        "(ongoing)",
        "Level one: 2 to 9 crores",
      ])
        assert.ok(text.includes(needle), `answers.pdf should contain: ${needle}`);
    } catch (e: any) {
      if (e.code !== "ENOENT") throw e;
      console.log("       (pdftotext not installed, skipped the text check)");
    }
    console.log(`       answers.pdf ${answers.getPageCount()} pages, merged.pdf ${merged.getPageCount()} pages`);
  });

  await t("export flags a missing acknowledgement, a declined undertaking and no live deployment", async () => {
    setDownloader(async (p) => files.get(p) ?? null);
    const d = clone();
    d.answers.eligibilityAck = false;
    d.answers.consortium = "I don't confirm";
    d.answers.certIn = "No";
    d.deployments = [d.deployments[1]];
    const index: string[] = [];
    await exportOne({ answers: d, reference: "AIK-FLAG01", status: "draft", submitted_at: null }, "Flag Co", index);
    const row = index[0];
    for (const needle of ["not acknowledged", "consortium", "CERT-In", "No live deployment"])
      assert.ok(new RegExp(needle, "i").test(row), `index row should mention ${needle}`);
  });

  // ---------------- Google Sheet ----------------
  await t("sheet payload: one summary row and one row per entry, aligned with the headers", () => {
    const p = buildPayload({
      reference: "AIK-ABC234",
      submittedAt: "2026-12-03T05:30:00Z",
      company: "Acme AI",
      contact: "Asha Rao",
      email: "asha@acme.in",
      data,
      duplicates: ["AIK-OLD111"],
    });
    assert.equal(p.summary.length, SUMMARY_HEADERS.length);
    assert.ok(p.deployments.every((r) => r.length === DEPLOYMENT_HEADERS.length));
    assert.equal(p.deployments.length, data.deployments.length);
    const col = (h: string) => p.summary[SUMMARY_HEADERS.indexOf(h)];
    assert.equal(col("Reference"), "AIK-ABC234");
    assert.equal(col("Submitted at (IST)"), "03 Dec 2026, 11:00");
    assert.equal(col("Company"), "Acme AI");
    assert.equal(col("Contact email"), "asha@acme.in");
    assert.equal(col("Possible duplicate of"), "AIK-OLD111");
    assert.equal(col("Eligibility acknowledged"), "Yes");
    assert.equal(col("Product"), String(data.answers.name));
    assert.equal(Number(col("Files uploaded")), collectFiles(data).length);
    assert.equal(Number(col("Live deployments")) + Number(col("Pilots")), data.deployments.length);
    assert.equal(p.deployments[0][2], "Entry 1");
    assert.equal(p.deployments[1][2], "Entry 2");
  });

  await t("sheet payload: flags match the PDF export rules", () => {
    const d = clone();
    d.answers.eligibilityAck = false;
    d.deployments = [{ ...d.deployments[1], entryType: "Pilot" }];
    const f = flagsOf(d);
    assert.ok(f.some((x) => /not acknowledged/i.test(x)));
    assert.ok(f.some((x) => /No live deployment/.test(x)));
    assert.deepEqual(flagsOf(data), []);
    const p = buildPayload({ reference: "AIK-X", submittedAt: null, company: "A", contact: "B", email: "c@d.in", data: d, duplicates: [] });
    assert.match(p.summary[SUMMARY_HEADERS.indexOf("Flags")], /No live deployment/);
    assert.equal(p.summary[SUMMARY_HEADERS.indexOf("Submitted at (IST)")], "");
  });

  await t("Google Apps Script: adds rows, updates a startup in place, replaces its deployment rows, checks the secret", () => {
    class Rng {
      constructor(public sh: Sh, public r: number, public c: number, public nr: number, public nc: number) {}
      getValues() {
        return Array.from({ length: this.nr }, (_, i) => Array.from({ length: this.nc }, (_, j) => this.sh.rows[this.r - 1 + i]?.[this.c - 1 + j] ?? ""));
      }
      setValues(v: any[][]) {
        v.forEach((row, i) => row.forEach((x, j) => {
          const R = (this.sh.rows[this.r - 1 + i] ||= []);
          R[this.c - 1 + j] = x;
        }));
        return this;
      }
      setFontWeight() { return this; }
      setNumberFormat() { return this; }
    }
    class Sh {
      rows: any[][] = [];
      getLastRow() { return this.rows.length; }
      getRange(r: number, c: number, nr = 1, nc = 1) { return new Rng(this, r, c, nr, nc); }
      deleteRow(n: number) { this.rows.splice(n - 1, 1); }
      setFrozenRows() {}
    }
    const tabs: Record<string, Sh> = {};
    const ss = {
      getSheetByName: (n: string) => tabs[n] || null,
      insertSheet: (n: string) => (tabs[n] = new Sh()),
    };
    const sandbox: any = {
      SpreadsheetApp: { getActiveSpreadsheet: () => ss },
      PropertiesService: { getScriptProperties: () => ({ getProperty: () => "s3cret" }) },
      LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
      ContentService: {
        MimeType: { JSON: "json" },
        createTextOutput: (t: string) => ({ text: t, setMimeType() { return this; } }),
      },
    };
    vm.runInNewContext(readFileSync(join(process.cwd(), "google-sheet/Code.gs"), "utf8"), sandbox);
    const post = (secret: string, ref: string, company: string, depCount: number, extra?: string) =>
      JSON.parse(
        sandbox.doPost({
          postData: {
            contents: JSON.stringify({
              secret,
              reference: ref,
              summaryHeaders: ["Reference", "Company"],
              summary: [ref, extra ?? company],
              deploymentHeaders: ["Reference", "Entry"],
              deployments: Array.from({ length: depCount }, (_, i) => [ref, `Entry ${i + 1}`]),
            }),
          },
        }).text
      );
    assert.equal(post("wrong", "AIK-A", "A", 1).ok, false);
    assert.equal(tabs["Submissions"], undefined);
    const S = () => tabs["Submissions"] as Sh;
    const D = () => tabs["Deployments"] as Sh; // a wrong secret writes nothing
    assert.equal(post("s3cret", "AIK-A", "Alpha", 2).ok, true);
    assert.equal(post("s3cret", "AIK-B", "Beta", 1).ok, true);
    assert.deepEqual(S().rows, [["Reference", "Company"], ["AIK-A", "Alpha"], ["AIK-B", "Beta"]]);
    assert.equal(D().rows.length, 4);
    // the same startup again, now with 1 entry and a changed name: row updated in place, entries replaced
    assert.equal(post("s3cret", "AIK-A", "Alpha 2", 1).ok, true);
    assert.deepEqual(S().rows.map((r: any[]) => r[1]), ["Company", "Alpha 2", "Beta"]);
    assert.deepEqual(D().rows.map((r: any[]) => r[0]), ["Reference", "AIK-B", "AIK-A"]);
    // an answer that looks like a formula does not run
    assert.equal(post("s3cret", "AIK-C", "x", 0, "=HYPERLINK(\"http://evil\")").ok, true);
    assert.equal(S().rows[3][1].startsWith(" ="), true);
    assert.equal(post("s3cret", "", "x", 0).ok, false);
  });

  console.log(`\n${passed} passed${process.exitCode ? ", with failures" : ""}`);
}
main();
