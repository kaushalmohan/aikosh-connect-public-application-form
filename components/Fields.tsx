"use client";

import { useEffect, useRef, useState } from "react";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import {
  Answers,
  FILE_KINDS,
  Field,
  FileRef,
  FileRow,
  LIMITS,
  MAX_MB_DEFAULT,
  Period,
  durationText,
  isFileRef,
  isRequired,
  isVisible,
  newId,
  todayIso,
} from "@/lib/schema";
import { CAPABILITIES, LAYERS, Layer } from "@/lib/taxonomy";

let _sb: SupabaseClient | null = null;
function sb(): SupabaseClient {
  if (!_sb) {
    _sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _sb;
}

export const fmtSize = (n: number) =>
  n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`;

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

export type Common = {
  token: string;
  errorFor: (scope: string, key: string) => string | undefined;
  touch: (scope: string, key: string) => void;
  onBusy: (n: number) => void;
};

// ---------- a run of fields: sub-heading bands and two-column rows ----------
export function Fields(
  props: Common & {
    fields: Field[];
    a: Answers;
    scopeId: string;
    setValue: (key: string, v: any) => void;
  }
) {
  const out: React.ReactNode[] = [];
  let buf: React.ReactNode[] = [];
  const flush = (k: string) => {
    if (buf.length) out.push(<div className="fgrid" key={`g-${k}`}>{buf}</div>);
    buf = [];
  };
  for (const f of props.fields) {
    if (!isVisible(f, props.a)) continue;
    if (f.sub) {
      flush(f.key);
      out.push(
        <div className="subhead" key={`s-${f.key}`}>
          <b>{f.sub}</b>
          {f.subNote && <p>{f.subNote}</p>}
        </div>
      );
    }
    const el = (
      <FieldView
        key={f.key}
        f={f}
        required={isRequired(f, props.a)}
        value={props.a[f.key]}
        answers={props.a}
        onChange={(v) => props.setValue(f.key, v)}
        scopeId={props.scopeId}
        token={props.token}
        error={props.errorFor(props.scopeId, f.key)}
        onBlur={() => props.touch(props.scopeId, f.key)}
        onBusy={props.onBusy}
      />
    );
    if (f.half) buf.push(el);
    else {
      flush(f.key);
      out.push(el);
    }
  }
  flush("end");
  return <>{out}</>;
}

// ---------- capabilities: pills grouped under each sector the startup chose ----------
function CapabilityPicker({
  answers,
  value,
  onChange,
  onBlur,
}: {
  answers: Answers;
  value: any;
  onChange: (v: any) => void;
  onBlur: () => void;
}) {
  const sectors: string[] = Array.isArray(answers.sectors) ? answers.sectors : [];
  const sel: string[] = Array.isArray(value) ? value : [];
  const [explain, setExplain] = useState<Record<string, boolean>>({});
  const order = Object.keys(CAPABILITIES);
  const shown = order.filter((s) => sectors.includes(s));
  const toggle = (name: string) => {
    const next = sel.includes(name) ? sel.filter((x) => x !== name) : [...sel, name];
    // keep them in taxonomy order
    const all = shown.flatMap((s) => CAPABILITIES[s].map((c) => c.name));
    onChange(all.filter((n) => next.includes(n)));
    onBlur();
  };
  if (shown.length === 0) return <div className="capempty">Select sectors above to see their capabilities.</div>;
  return (
    <div className="capb">
      {shown.map((s) => {
        const caps = CAPABILITIES[s];
        const n = caps.filter((c) => sel.includes(c.name)).length;
        const groups: [Layer | null, typeof caps][] = (["L1", "L2", "L3", "L4"] as Layer[])
          .map((L): [Layer | null, typeof caps] => [L, caps.filter((c) => c.layer === L)])
          .filter((g) => g[1].length);
        if (!groups.length) groups.push([null, caps]);
        return (
          <div className="capgrp" key={s}>
            <div className="caphead">
              <b>{s}</b>
              <span className="capcount">{n} selected</span>
              <button type="button" className="linkbtn" onClick={() => setExplain({ ...explain, [s]: !explain[s] })}>
                {explain[s] ? "Hide what each covers" : "Show what each covers"}
              </button>
            </div>
            {groups.map(([L, cs]) => (
              <div key={L || "all"}>
                {L && <div className="caplayer">{LAYERS[L]}</div>}
                <div className="pick">
                  {cs.map((c) => {
                    const on = sel.includes(c.name);
                    return (
                      <button
                        key={c.name}
                        type="button"
                        className={on ? "on" : ""}
                        aria-pressed={on}
                        title={c.desc}
                        onClick={() => toggle(c.name)}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
                {explain[s] && (
                  <ul className="capdesc">
                    {cs.map((c) => (
                      <li key={c.name}>
                        <b>{c.name}.</b> {c.desc}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function Label({ f, required, htmlFor }: { f: Field; required: boolean; htmlFor?: string }) {
  const showOpt = !required && !/optional/i.test(f.label);
  const inner = (
    <>
      {f.label}
      {f.linkUrl && (
        <>
          {" ("}
          <a href={f.linkUrl} target="_blank" rel="noreferrer">
            {f.linkText}
          </a>
          {")"}
        </>
      )}
      {required && (
        <span className="req" aria-hidden="true">
          {" "}
          *
        </span>
      )}
      {showOpt && <span className="opt">optional</span>}
    </>
  );
  return htmlFor ? <label htmlFor={htmlFor}>{inner}</label> : <span className="lbl">{inner}</span>;
}

function FieldView(p: {
  f: Field;
  required: boolean;
  value: any;
  answers: Answers;
  onChange: (v: any) => void;
  scopeId: string;
  token: string;
  error?: string;
  onBlur: () => void;
  onBusy: (n: number) => void;
}) {
  const { f, value, onChange, error } = p;
  const id = `f-${p.scopeId}-${f.key}`;
  const wrap = (body: React.ReactNode, asFieldset = false) =>
    asFieldset ? (
      <fieldset id={id} className={`fld ${error ? "bad" : ""}`}>
        <legend>
          <Label f={f} required={p.required} />
        </legend>
        {body}
        {f.hint && <div className="hint">{f.hint}</div>}
        {error && <div className="err">{error}</div>}
      </fieldset>
    ) : (
      <div id={id} className={`fld ${error ? "bad" : ""}`}>
        <Label f={f} required={p.required} htmlFor={`${id}-i`} />
        {body}
        {f.hint && <div className="hint">{f.hint}</div>}
        {error && <div className="err">{error}</div>}
      </div>
    );

  switch (f.type) {
    case "text":
    case "link":
    case "email":
    case "phone":
      return wrap(
        <input
          id={`${id}-i`}
          type={f.type === "email" ? "email" : f.type === "phone" ? "tel" : "text"}
          inputMode={f.type === "link" ? "url" : undefined}
          placeholder={f.type === "link" ? "https://" : undefined}
          maxLength={LIMITS.text}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          onBlur={p.onBlur}
        />
      );
    case "number":
      return wrap(
        <div className={`numwrap ${f.unit ? "has-unit" : ""}`}>
          <input
            id={`${id}-i`}
            type="text"
            inputMode={f.int ? "numeric" : "decimal"}
            maxLength={12}
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value.replace(f.int ? /[^0-9]/g : /[^0-9.]/g, ""))}
            onBlur={p.onBlur}
          />
          {f.unit && <span className="unit">{f.unit}</span>}
        </div>
      );
    case "short":
    case "long": {
      const limit = f.type === "short" ? LIMITS.short : LIMITS.long;
      const v: string = value ?? "";
      return wrap(
        <>
          <textarea
            id={`${id}-i`}
            className={f.type === "short" ? "sm" : ""}
            maxLength={limit}
            value={v}
            onChange={(e) => onChange(e.target.value)}
            onBlur={p.onBlur}
          />
          <div className="count">
            {v.length} / {limit}
          </div>
        </>
      );
    }
    case "radio":
      return wrap(
        <div className="seg">
          {f.options!.map((o) => (
            <button
              key={o}
              type="button"
              className={value === o ? "on" : ""}
              aria-pressed={value === o}
              onClick={() => {
                onChange(o);
                p.onBlur();
              }}
            >
              {o}
            </button>
          ))}
        </div>,
        true
      );
    case "ack":
      return (
        <div id={id} className={`fld ack ${error ? "bad" : ""}`}>
          <label className="chk">
            <input
              id={`${id}-i`}
              type="checkbox"
              checked={value === true}
              onChange={(e) => {
                onChange(e.target.checked);
                p.onBlur();
              }}
            />
            <span>
              {f.label}
              {p.required && (
                <span className="req" aria-hidden="true">
                  {" "}
                  *
                </span>
              )}
            </span>
          </label>
          {error && <div className="err">{error}</div>}
        </div>
      );
    case "caps":
      return wrap(<CapabilityPicker answers={p.answers} value={value} onChange={onChange} onBlur={p.onBlur} />, true);
    case "checks":
      if (f.ui === "pills")
        return wrap(
          <div className="pick">
            {f.options!.map((o) => {
              const sel: string[] = Array.isArray(value) ? value : [];
              const on = sel.includes(o);
              return (
                <button
                  key={o}
                  type="button"
                  className={on ? "on" : ""}
                  aria-pressed={on}
                  onClick={() => {
                    onChange(on ? sel.filter((x) => x !== o) : f.options!.filter((x) => sel.includes(x) || x === o));
                    p.onBlur();
                  }}
                >
                  {o}
                </button>
              );
            })}
          </div>,
          true
        );
      if (f.ui === "boxes")
        return wrap(
          <div className="boxes">
            {f.options!.map((o) => {
              const sel: string[] = Array.isArray(value) ? value : [];
              const on = sel.includes(o);
              return (
                <label key={o} className={`bx2 ${on ? "on" : ""}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => {
                      const next = on ? sel.filter((x) => x !== o) : f.options!.filter((x) => sel.includes(x) || x === o);
                      onChange(next);
                      p.onBlur();
                    }}
                  />
                  <span>{o}</span>
                </label>
              );
            })}
          </div>,
          true
        );
      return wrap(
        <MultiSelect
          id={id}
          f={f}
          value={value}
          onChange={(v) => onChange(v)}
          onClose={p.onBlur}
        />,
        true
      );
    case "period":
      return wrap(<PeriodInput id={id} value={value} onChange={onChange} onBlur={p.onBlur} />, true);
    case "file":
      return wrap(
        <FileInput
          f={f}
          fieldKey={f.key}
          value={value}
          onChange={(v) => {
            onChange(v);
            p.onBlur();
          }}
          scopeId={p.scopeId}
          token={p.token}
          onBusy={p.onBusy}
        />,
        true
      );
    case "filelist":
      return wrap(
        <FilelistInput
          id={id}
          f={f}
          required={p.required}
          value={value}
          onChange={(v) => {
            onChange(v);
            p.onBlur();
          }}
          scopeId={p.scopeId}
          token={p.token}
          onBusy={p.onBusy}
        />,
        true
      );
  }
}

// ---------- searchable multiselect dropdown ----------
function MultiSelect({
  id,
  f,
  value,
  onChange,
  onClose,
}: {
  id: string;
  f: Field;
  value: any;
  onChange: (v: string[]) => void;
  onClose: () => void;
}) {
  const options = f.options!;
  const sel: string[] = Array.isArray(value) ? value : [];
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  const shown = options.filter((o) => o.toLowerCase().includes(q.trim().toLowerCase()));
  const close = () => {
    if (open) {
      setOpen(false);
      setQ("");
      onClose();
    }
  };

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  });
  useEffect(() => {
    if (open) search.current?.focus();
  }, [open]);
  useEffect(() => setHi(0), [q]);

  const order = (list: string[]) => options.filter((o) => list.includes(o));
  const toggle = (o: string) => {
    if (sel.includes(o)) return onChange(order(sel.filter((x) => x !== o)));
    if (f.exclusive && (o === f.exclusive || sel.includes(f.exclusive))) return onChange([o]);
    onChange(order([...sel, o]));
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) setOpen(true);
      else setHi((h) => Math.min(shown.length - 1, h + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHi((h) => Math.max(0, h - 1));
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      if (shown[hi]) toggle(shown[hi]);
    }
  };

  return (
    <div className={`ms ${open ? "open" : ""}`} ref={root} onKeyDown={onKey}>
      <div
        id={`${id}-i`}
        className="ctl"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        tabIndex={0}
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(e) => {
          if (!open && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        {sel.length === 0 && <span className="ph">Select one or more</span>}
        {sel.map((o) => (
          <span className="chip" key={o}>
            {o}
            <button
              type="button"
              aria-label={`Remove ${o}`}
              onClick={(e) => {
                e.stopPropagation();
                onChange(sel.filter((x) => x !== o));
              }}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      {open && (
        <div className="panel">
          {options.length > 8 && (
            <div className="search">
              <input
                ref={search}
                type="text"
                placeholder="Type to search"
                aria-label="Search the list"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          )}
          {shown.length === 0 ? (
            <div className="empty">Nothing matches "{q}"</div>
          ) : (
            <ul role="listbox" aria-multiselectable="true">
              {shown.map((o, i) => {
                const on = sel.includes(o);
                return (
                  <li
                    key={o}
                    role="option"
                    aria-selected={on}
                    className={`${on ? "on" : ""} ${i === hi ? "hi" : ""}`}
                    onMouseEnter={() => setHi(i)}
                    onClick={() => toggle(o)}
                  >
                    <span className="bx">{on ? "✓" : ""}</span>
                    {o}
                    {f.exclusive === o && <span className="tag">clears the others</span>}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="foot">
            <span>{sel.length} selected</span>
            <span>
              {sel.length > 0 && (
                <button type="button" className="linkbtn" onClick={() => onChange([])} style={{ marginRight: 14 }}>
                  Clear all
                </button>
              )}
              <button type="button" className="linkbtn" onClick={close}>
                Done
              </button>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- start date, end date (or ongoing) and the calculated duration ----------
function PeriodInput({
  id,
  value,
  onChange,
  onBlur,
}: {
  id: string;
  value: any;
  onChange: (v: Period) => void;
  onBlur: () => void;
}) {
  const v: Period = value && typeof value === "object" ? value : {};
  const set = (patch: Partial<Period>) => onChange({ ...v, ...patch });
  const dur = durationText(v, todayIso());
  return (
    <div className="period">
      <div>
        <label className="sl" htmlFor={`${id}-s`}>
          Start date
        </label>
        <input
          id={`${id}-s`}
          type="date"
          min="1990-01-01"
          max="2100-12-31"
          value={v.start || ""}
          onChange={(e) => set({ start: e.target.value })}
          onBlur={onBlur}
        />
      </div>
      <div>
        <label className="sl" htmlFor={`${id}-e`}>
          End date
        </label>
        <input
          id={`${id}-e`}
          type="date"
          min={v.start || "1990-01-01"}
          max="2100-12-31"
          disabled={!!v.ongoing}
          value={v.ongoing ? "" : v.end || ""}
          onChange={(e) => set({ end: e.target.value })}
          onBlur={onBlur}
        />
      </div>
      <label className="tick">
        <input
          id={`${id}-o`}
          type="checkbox"
          checked={!!v.ongoing}
          onChange={(e) => {
            set({ ongoing: e.target.checked, end: e.target.checked ? "" : v.end });
            onBlur();
          }}
        />
        Ongoing (no end date yet)
      </label>
      <div>
        <span className="sl">Duration (calculated)</span>
        <div className="durbox" aria-live="polite" id={`${id}-d`}>
          <b>{dur || "Pick the dates"}</b>
        </div>
      </div>
    </div>
  );
}

// ---------- repeating rows: a description and one file each ----------
function FilelistInput(p: {
  id: string;
  f: Field;
  required: boolean;
  value: any;
  onChange: (v: FileRow[]) => void;
  scopeId: string;
  token: string;
  onBusy: (n: number) => void;
}) {
  const stored: FileRow[] = Array.isArray(p.value) ? p.value : [];
  // A required list always shows one empty row to start with. It is saved once the person fills it in.
  const rows: FileRow[] = stored.length ? stored : p.required ? [{ id: `${p.id}-first`, name: "" }] : [];
  const set = (i: number, patch: Partial<FileRow>) => p.onChange(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const remove = (i: number) => p.onChange(rows.filter((_, k) => k !== i));
  return (
    <>
      {rows.map((r, i) => (
        <div className="frow" key={r.id}>
          <div className="fh">
            <span>
              {p.f.fileLabel === "File" ? "Document" : "Certification"} {i + 1}
            </span>
            {(rows.length > 1 || r.name || r.file || !p.required) && (
              <button type="button" className="linkbtn" style={{ textTransform: "none", letterSpacing: 0 }} onClick={() => remove(i)}>
                Remove
              </button>
            )}
          </div>
          <div className="fld">
            <label htmlFor={`${p.id}-n${i}`}>{p.f.descLabel || "Description"}</label>
            <input
              id={`${p.id}-n${i}`}
              type="text"
              maxLength={LIMITS.text}
              value={r.name ?? ""}
              onChange={(e) => set(i, { name: e.target.value })}
            />
          </div>
          <div className="fld" style={{ marginBottom: 4 }}>
            <span className="lbl">{p.f.fileLabel || "File"}</span>
            <FileInput
              f={p.f}
              fieldKey={p.f.key}
              value={r.file}
              onChange={(v) => set(i, { file: v ?? undefined })}
              scopeId={p.scopeId}
              token={p.token}
              onBusy={p.onBusy}
            />
          </div>
        </div>
      ))}
      <button type="button" className="ghost" onClick={() => p.onChange([...rows, { id: newId(), name: "" }])}>
        + {p.f.addLabel || "Add another"}
      </button>
    </>
  );
}

// ---------- one file, uploaded straight to storage ----------
function FileInput(p: {
  f: Field;
  fieldKey: string;
  value: any;
  onChange: (v: FileRef | null) => void;
  scopeId: string;
  token: string;
  onBusy: (n: number) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const kind = FILE_KINDS[p.f.fileKind || "doc"];
  const maxMB = p.f.maxMB ?? MAX_MB_DEFAULT;
  const has = isFileRef(p.value);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setMsg(null);
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (!kind.ext.includes(ext)) return setMsg(`This file must be ${kind.label}.`);
    if (file.size > maxMB * 1024 * 1024) return setMsg(`This file is larger than ${maxMB} MB.`);
    if (file.size === 0) return setMsg("This file is empty.");
    setBusy(true);
    p.onBusy(1);
    try {
      const r = await fetch("/api/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: p.token,
          fieldKey: p.fieldKey,
          scopeId: p.scopeId,
          fileName: file.name,
          size: file.size,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.message || "The upload could not start. Please try again.");
      if (j.uploadUrl) {
        // demo mode: the file goes to this computer, not to Supabase
        const up = await fetch(j.uploadUrl, { method: "PUT", body: file });
        if (!up.ok) throw new Error("The upload failed. Please try again.");
      } else {
        const { error } = await sb()
          .storage.from("applications")
          .uploadToSignedUrl(j.path, j.token, file, { contentType: MIME[ext] || "application/octet-stream" });
        if (error) throw new Error("The upload failed. Please check your connection and try again.");
      }
      p.onChange({ path: j.path, name: file.name, size: file.size });
    } catch (e: any) {
      setMsg(e.message || "The upload failed.");
    } finally {
      setBusy(false);
      p.onBusy(-1);
    }
  };

  return (
    <>
      <div className={`filebox ${has ? "has" : ""}`}>
        <label className="upbtn">
          {busy ? "Uploading…" : has ? "Replace file" : "Choose file"}
          <input
            type="file"
            accept={kind.ext.map((e) => "." + e).join(",")}
            disabled={busy}
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <span className="fname">
          {has ? `✓ ${(p.value as FileRef).name} · ${fmtSize((p.value as FileRef).size)}` : "No file chosen"}
        </span>
        {has && !busy && (
          <button type="button" className="xbtn" onClick={() => p.onChange(null)}>
            Remove file
          </button>
        )}
      </div>
      <div className="hint">
        {kind.label}, up to {maxMB} MB
      </div>
      {msg && <div className="err">{msg}</div>}
    </>
  );
}
