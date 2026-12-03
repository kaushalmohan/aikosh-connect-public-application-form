// Deliberately leaves out counterpart emails and phone numbers: those stay in the PDF export, not in a shared sheet.
// Turns a submitted application into the rows that go to the IndiaAI Google Sheet.
// Pure functions, no network, so the tests can check them. The push itself is in lib/sheet.ts.
import { AppData, SECTIONS, collectFiles, periodText } from "./schema";

export const SUMMARY_HEADERS = [
  "Reference",
  "Submitted at (IST)",
  "Company",
  "Contact name",
  "Contact email",
  "Product",
  "Sectors",
  "Capabilities (number)",
  "Revenue bucket",
  "Live deployments",
  "Pilots",
  "Files uploaded",
  "Eligibility acknowledged",
  "Flags",
  "Possible duplicate of",
];

export const DEPLOYMENT_HEADERS = [
  "Reference",
  "Company",
  "Entry",
  "Type",
  "Counterpart",
  "Period",
  "States",
  "Senior counterpart: name",
  "Senior counterpart: designation",
];

// Things the IndiaAI team should look at first. Same rules as the PDF export.
export function flagsOf(data: AppData): string[] {
  const flags: string[] = [];
  const a = data.answers || {};
  for (const s of SECTIONS) {
    if (s.level !== "main") continue;
    for (const f of s.fields) {
      if (f.flagIf?.(a[f.key])) flags.push(f.flagNote!);
      if (f.type === "ack" && a[f.key] !== true) flags.push("Eligibility was not acknowledged.");
    }
  }
  if (!(data.deployments || []).some((d) => d.entryType === "Deployment")) flags.push("No live deployment listed.");
  return flags;
}

export const istText = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
};

// Everything goes to the sheet as plain text. (Code.gs also stops a leading = + - @ from being read as a formula.)
const safe = (v: unknown): string => String(v ?? "").replace(/\s+\n/g, "\n").trim();

export type SheetContext = {
  reference: string;
  submittedAt: string | null;
  company: string;
  contact: string;
  email: string;
  data: AppData;
  duplicates: string[];
};

export function buildPayload(c: SheetContext) {
  const a = c.data.answers || {};
  const deps = c.data.deployments || [];
  const summary = [
    c.reference,
    istText(c.submittedAt),
    c.company,
    c.contact,
    c.email,
    a.name,
    Array.isArray(a.sectors) ? a.sectors.join("; ") : "",
    Array.isArray(a.capabilities) ? a.capabilities.length : 0,
    a.revenueBucket,
    deps.filter((d) => d.entryType === "Deployment").length,
    deps.filter((d) => d.entryType === "Pilot").length,
    collectFiles(c.data).length,
    a.eligibilityAck === true ? "Yes" : "No",
    flagsOf(c.data).join(" | "),
    c.duplicates.join(", "),
  ].map(safe);
  const deployments = deps.map((d, i) =>
    [
      c.reference,
      c.company,
      `Entry ${i + 1}`,
      d.entryType,
      d.counterpartType,
      periodText(d.period),
      Array.isArray(d.states) ? d.states.join("; ") : "",
      d.seniorName,
      d.seniorDesignation,
    ].map(safe)
  );
  return { reference: c.reference, summaryHeaders: SUMMARY_HEADERS, summary, deploymentHeaders: DEPLOYMENT_HEADERS, deployments };
}
