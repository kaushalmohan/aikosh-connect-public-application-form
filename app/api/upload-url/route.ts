import { NextRequest, NextResponse } from "next/server";
import { loadByToken, createUpload, safeFileName, clientKey, rateOk } from "@/lib/server";
import { FILE_KINDS, MAX_MB_DEFAULT, findField } from "@/lib/schema";

export const dynamic = "force-dynamic";

// Issues a one-time signed URL so the browser can upload straight to Supabase Storage.
// The file never passes through Vercel, which rejects request bodies over 4.5 MB.
export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const found = await loadByToken(String(body?.token || ""));
  if (!found) return NextResponse.json({ error: "invalid_link" }, { status: 404 });
  if (found.app.status !== "draft") return NextResponse.json({ error: "already_submitted" }, { status: 409 });

  // Limits: 300 upload slots per application per day (re-uploads count), and 600 per address per hour.
  if (!(await rateOk("upload-app", found.app.id, 300, 1440)) || !(await rateOk("upload-ip", clientKey(req), 600, 60)))
    return NextResponse.json({ error: "rate_limited", message: "Too many uploads. Please wait a few minutes and try again." }, { status: 429 });

  const fieldKey = String(body?.fieldKey || "");
  const scopeId = String(body?.scopeId || "");
  const fileName = String(body?.fileName || "");
  const size = Number(body?.size);

  const field = findField(fieldKey);
  if (!field || (field.type !== "file" && field.type !== "filelist")) return NextResponse.json({ error: "unknown_field" }, { status: 400 });
  if (!/^[A-Za-z0-9-]{1,64}$/.test(scopeId)) return NextResponse.json({ error: "bad_scope" }, { status: 400 });

  const kind = FILE_KINDS[field.fileKind || "doc"];
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  if (!kind.ext.includes(ext)) return NextResponse.json({ error: "bad_type", message: `This file must be ${kind.label}.` }, { status: 400 });
  const maxMB = field.maxMB ?? MAX_MB_DEFAULT;
  if (!Number.isFinite(size) || size <= 0) return NextResponse.json({ error: "bad_size" }, { status: 400 });
  if (size > maxMB * 1024 * 1024)
    return NextResponse.json({ error: "too_big", message: `This file is larger than ${maxMB} MB.` }, { status: 400 });

  const id = crypto.randomUUID().slice(0, 8);
  const path = `${found.app.id}/${scopeId}/${fieldKey}/${id}-${safeFileName(fileName)}`;
  const upload = await createUpload(path);
  if (!upload) return NextResponse.json({ error: "sign_failed" }, { status: 500 });
  return NextResponse.json(upload);
}
