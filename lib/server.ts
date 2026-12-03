import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { AppData, emptyApp } from "./schema";
import { createHash, randomBytes } from "node:crypto";
import { demoLoad, demoSave, demoSubmit, demoWriteFile, demoFileExists, demoStart, demoRate } from "./demo-store";

export const BUCKET = "applications";

// Demo mode keeps everything on this computer (see lib/demo-store.ts). Never use it on Vercel.
export const DEMO = process.env.DEMO_MODE === "1";
if (DEMO && process.env.VERCEL) throw new Error("DEMO_MODE must never be set on Vercel.");

let _admin: SupabaseClient | null = null;
export function admin(): SupabaseClient {
  if (_admin) return _admin;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase environment variables are missing.");
  _admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return _admin;
}

export type AppRow = {
  id: string;
  startup_id: string;
  status: "draft" | "submitted";
  answers: AppData;
  reference: string | null;
  submitted_at: string | null;
  updated_at?: string | null;
};

// ---- open / close switches (set in Vercel > Settings > Environment Variables) ----
// APPLICATIONS_OPEN=0 stops new applications from being started. SUBMISSIONS_OPEN=0 also stops submits.
export const applicationsOpen = () => process.env.APPLICATIONS_OPEN !== "0";
export const submissionsOpen = () => process.env.SUBMISSIONS_OPEN !== "0";

// ---- who is calling: a salted hash of the address, never the address itself ----
export function clientKey(req: Request): string {
  const h = req.headers;
  const ip = (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  const salt = process.env.RATE_SALT || "aikosh-connect";
  return createHash("sha256").update(`${salt}|${ip}`).digest("hex").slice(0, 32);
}

// Returns true if this call is allowed, and records it. Limits are per key per window (minutes).
export async function rateOk(kind: string, key: string, limit: number, windowMin: number): Promise<boolean> {
  if (DEMO) return demoRate(kind, key, limit, windowMin);
  const db = admin();
  const since = new Date(Date.now() - windowMin * 60000).toISOString();
  const { count, error } = await db
    .from("rate_events")
    .select("id", { count: "exact", head: true })
    .eq("kind", kind)
    .eq("key", key)
    .gte("created_at", since);
  if (error) return true; // do not lock real people out because the counter failed
  if ((count ?? 0) >= limit) return false;
  await db.from("rate_events").insert({ kind, key });
  return true;
}

// Creates the company record and its private link token. The application itself is created on first visit.
export async function startApplication(company: string, contact: string, email: string): Promise<string | null> {
  const token = randomBytes(24).toString("base64url"); // 32 characters, not guessable
  if (DEMO) return demoStart(company, contact, email, token) ? token : null;
  const { error } = await admin().from("startups").insert({ name: company, token, contact_name: contact, email });
  return error ? null : token;
}

// Looks up a startup by its private link token, and creates its (empty) application on first visit.
export async function loadByToken(
  token: string
): Promise<{ startup: { id: string; name: string }; app: AppRow } | null> {
  if (!token || token.length < 16 || token.length > 128) return null;
  if (DEMO) return demoLoad(token) as any;
  const db = admin();
  const { data: startup } = await db.from("startups").select("id,name").eq("token", token).maybeSingle();
  if (!startup) return null;
  let { data: app } = await db.from("applications").select("*").eq("startup_id", startup.id).maybeSingle();
  if (!app) {
    const ins = await db
      .from("applications")
      .insert({ startup_id: startup.id, answers: emptyApp() })
      .select("*")
      .single();
    if (ins.error) {
      // Two tabs opening the link at once: the other one won the insert.
      const again = await db.from("applications").select("*").eq("startup_id", startup.id).maybeSingle();
      app = again.data;
    } else app = ins.data;
  }
  if (!app) return null;
  return { startup, app: app as AppRow };
}

export function makeReference(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  for (const b of bytes) s += alphabet[b % alphabet.length];
  return `AIK-${s}`;
}

export function safeFileName(name: string): string {
  const base = name.replace(/\\/g, "/").split("/").pop() || "file";
  const cleaned = base.normalize("NFKD").replace(/[^\w.\- ]+/g, "_").replace(/\s+/g, "_");
  return cleaned.slice(-120) || "file";
}

// ---- operations the API routes use, so that they work the same in demo mode and on Supabase ----

export async function saveAnswers(appId: string, answers: AppData): Promise<boolean> {
  if (DEMO) return demoSave(appId, answers);
  const { error } = await admin()
    .from("applications")
    .update({ answers, updated_at: new Date().toISOString() })
    .eq("id", appId)
    .eq("status", "draft");
  return !error;
}

export async function submitApp(appId: string): Promise<string | null> {
  let reference = makeReference();
  if (DEMO) return demoSubmit(appId, reference);
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await admin()
      .from("applications")
      .update({ status: "submitted", reference, submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", appId)
      .eq("status", "draft")
      .select("reference")
      .maybeSingle();
    if (!error) return data?.reference ?? reference;
    reference = makeReference(); // reference collision: try another
  }
  return null;
}

export async function filesExist(paths: string[]): Promise<boolean[]> {
  if (DEMO) return paths.map((p) => demoFileExists(p));
  const db = admin();
  const out: boolean[] = [];
  for (let i = 0; i < paths.length; i += 8) {
    const res = await Promise.all(
      paths.slice(i, i + 8).map(async (p) => {
        const { data, error } = await db.storage.from(BUCKET).exists(p);
        return !error && data === true;
      })
    );
    out.push(...res);
  }
  return out;
}

// Returns what the browser needs to upload one file: a Supabase signed-upload token, or
// (demo mode) a local URL to PUT the file to.
export async function createUpload(path: string): Promise<{ path: string; token?: string; uploadUrl?: string } | null> {
  if (DEMO) return { path, uploadUrl: `/api/demo-upload?path=${encodeURIComponent(path)}` };
  const { data, error } = await admin().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return null;
  return { path, token: data.token };
}

export { demoWriteFile };
