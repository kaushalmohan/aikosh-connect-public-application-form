// A copy of the draft kept in this browser, so a dropped connection or a refresh never loses typing.
// Uploaded files are not stored here (they live on the server); only their references are.
import { AppData } from "@/lib/schema";

const draftKey = (token: string) => `aikosh-draft:${token}`;
export const CURRENT_KEY = "aikosh-current";

export type LocalDraft = { savedAt: string; dirty: boolean; data: AppData };

// Every call is wrapped: private browsing, a full disk or a blocked storage setting must never break the form.
export function readLocal(token: string): LocalDraft | null {
  try {
    const raw = window.localStorage.getItem(draftKey(token));
    if (!raw) return null;
    const j = JSON.parse(raw);
    if (!j || typeof j !== "object" || !j.data || typeof j.data.answers !== "object" || !Array.isArray(j.data.deployments)) return null;
    return { savedAt: String(j.savedAt || ""), dirty: j.dirty === true, data: j.data };
  } catch {
    return null;
  }
}

// `dirty` = there are changes here that the server does not have yet.
export function writeLocal(token: string, data: AppData, dirty: boolean) {
  try {
    window.localStorage.setItem(draftKey(token), JSON.stringify({ savedAt: new Date().toISOString(), dirty, data }));
  } catch {}
}

export function clearLocal(token: string) {
  try {
    window.localStorage.removeItem(draftKey(token));
    const cur = readCurrent();
    if (cur && cur.token === token) window.localStorage.removeItem(CURRENT_KEY);
  } catch {}
}

export function rememberCurrent(token: string, company: string) {
  try {
    window.localStorage.setItem(CURRENT_KEY, JSON.stringify({ token, company }));
  } catch {}
}

export function readCurrent(): { token: string; company: string } | null {
  try {
    const raw = window.localStorage.getItem(CURRENT_KEY);
    if (!raw) return null;
    const j = JSON.parse(raw);
    return typeof j?.token === "string" && j.token.length >= 16 ? { token: j.token, company: String(j.company || "") } : null;
  } catch {
    return null;
  }
}
