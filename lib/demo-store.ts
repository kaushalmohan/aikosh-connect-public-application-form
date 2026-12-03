// Local-only stand-in for Supabase, used when DEMO_MODE=1 (npm run demo).
// Answers live in .demo/data.json and uploads in .demo/files/. Nothing leaves your computer.
// Never set DEMO_MODE on Vercel: lib/server.ts refuses to start if it is.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { randomUUID } from "node:crypto";
import { emptyApp } from "./schema";

export const DEMO_TOKEN = "demo-token-aikosh-local-0001";
const ROOT = join(process.cwd(), ".demo");
export const FILES_DIR = join(ROOT, "files");
const DB = join(ROOT, "data.json");

type Db = {
  startups: { id: string; name: string; token: string; contact_name?: string; email?: string }[];
  apps: any[];
  rate?: { kind: string; key: string; at: number }[];
};

export function readDb(): Db {
  mkdirSync(FILES_DIR, { recursive: true });
  if (!existsSync(DB)) {
    const id = randomUUID();
    const seed: Db = {
      startups: [{ id, name: "Demo Startup", token: DEMO_TOKEN, contact_name: "Demo Contact", email: "demo@example.com" }],
      apps: [],
    };
    writeFileSync(DB, JSON.stringify(seed, null, 2));
    return seed;
  }
  return JSON.parse(readFileSync(DB, "utf8"));
}

function writeDb(db: Db) {
  writeFileSync(DB, JSON.stringify(db, null, 2));
}

export function demoLoad(token: string) {
  const db = readDb();
  const startup = db.startups.find((s) => s.token === token);
  if (!startup) return null;
  let app = db.apps.find((a) => a.startup_id === startup.id);
  if (!app) {
    app = {
      id: randomUUID(),
      startup_id: startup.id,
      status: "draft",
      answers: emptyApp(),
      reference: null,
      submitted_at: null,
      updated_at: new Date().toISOString(),
    };
    db.apps.push(app);
    writeDb(db);
  }
  return { startup: { id: startup.id, name: startup.name }, app };
}

export function demoStart(name: string, contact: string, email: string, token: string): boolean {
  const db = readDb();
  db.startups.push({ id: randomUUID(), name, token, contact_name: contact, email });
  writeDb(db);
  return true;
}

// Counts events for (kind, key) in the last windowMin minutes; records this one if under the limit.
export function demoRate(kind: string, key: string, limit: number, windowMin: number): boolean {
  const db = readDb();
  const now = Date.now();
  db.rate = (db.rate || []).filter((r) => now - r.at < 24 * 3600 * 1000);
  const n = db.rate.filter((r) => r.kind === kind && r.key === key && now - r.at < windowMin * 60000).length;
  if (n >= limit) {
    writeDb(db);
    return false;
  }
  db.rate.push({ kind, key, at: now });
  writeDb(db);
  return true;
}

export function demoSheetState(appId: string, ok: boolean, error?: string) {
  const db = readDb();
  const app = db.apps.find((a) => a.id === appId);
  if (!app) return;
  app.sheet_synced_at = ok ? new Date().toISOString() : null;
  app.sheet_error = ok ? null : error || "failed";
  writeDb(db);
}

export function demoSave(appId: string, answers: any): boolean {
  const db = readDb();
  const app = db.apps.find((a) => a.id === appId && a.status === "draft");
  if (!app) return false;
  app.answers = answers;
  app.updated_at = new Date().toISOString();
  writeDb(db);
  return true;
}

export function demoSubmit(appId: string, reference: string): string | null {
  const db = readDb();
  const app = db.apps.find((a) => a.id === appId && a.status === "draft");
  if (!app) return null;
  app.status = "submitted";
  app.reference = reference;
  app.submitted_at = new Date().toISOString();
  writeDb(db);
  return reference;
}

// Resolves a storage path to a file path on disk, refusing anything that escapes .demo/files.
export function demoFilePath(path: string): string | null {
  if (!path || path.includes("\0")) return null;
  const full = normalize(join(FILES_DIR, path));
  return full.startsWith(FILES_DIR + "/") || full.startsWith(FILES_DIR + "\\") ? full : null;
}

export function demoWriteFile(path: string, bytes: Buffer): boolean {
  const full = demoFilePath(path);
  if (!full) return false;
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, bytes);
  return true;
}

export function demoFileExists(path: string): boolean {
  const full = demoFilePath(path);
  return !!full && existsSync(full);
}

export function demoReadFile(path: string): Buffer | null {
  const full = demoFilePath(path);
  return full && existsSync(full) ? readFileSync(full) : null;
}
