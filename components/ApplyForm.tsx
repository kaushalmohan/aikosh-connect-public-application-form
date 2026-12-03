"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppData,
  Deployment,
  ENTRY_SECTION,
  Field,
  GROUPS,
  PAGES,
  Problem,
  emptyApp,
  entryTitle,
  groupOf,
  isEligible,
  isRequired,
  newId,
  pageById,
  pagesOf,
  validateApp,
} from "@/lib/schema";
import { allowedCapabilities } from "@/lib/taxonomy";
import { Common, Fields } from "./Fields";
import { clearLocal, readLocal, rememberCurrent, writeLocal } from "./localDraft";

// Edit this text if IndiaAI wants different wording. It appears at the top of the first page.
const PRIVACY_NOTE =
  "Your answers and documents are stored securely and are not public. Your private link belongs to your company, so please do not share it. Contact details you give for deployment counterparts may be used to verify your application.";

// ---------- where the person is ----------
type View = { k: "page"; id: string } | { k: "review" };

const same = (a: View, b: View) => a.k === b.k && (a.k !== "page" || a.id === (b as any).id);
const viewKey = (v: View) => (v.k === "page" ? v.id : "review");

type Load =
  | { state: "loading" }
  | { state: "invalid" }
  | { state: "error" }
  | { state: "submitted"; name: string; reference: string }
  | { state: "ready"; name: string; demo: boolean };

type Stat = { total: number; done: number };

export default function ApplyForm({ token }: { token: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [data, setData] = useState<AppData>(emptyApp());
  const dataRef = useRef<AppData>(data);
  dataRef.current = data;
  const [view, setView] = useState<View>({ k: "page", id: "eligibility" });
  const [shut, setShut] = useState<Set<string>>(new Set()); // collapsed entry cards
  const [navOpen, setNavOpen] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [seen, setSeen] = useState<Set<string>>(new Set()); // pages the person has already moved on from
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [uploads, setUploads] = useState(0);
  const [understood, setUnderstood] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [copied, setCopied] = useState(false);

  const dirty = useRef(false);
  const inflight = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loaded = useRef(false);

  // ---------- load ----------
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch(`/api/application?token=${encodeURIComponent(token)}`, { cache: "no-store" });
        if (r.status === 404) return !cancelled && setLoad({ state: "invalid" });
        if (!r.ok) throw new Error("load");
        const j = await r.json();
        if (cancelled) return;
        if (j.status === "submitted") {
          clearLocal(token);
          setLoad({ state: "submitted", name: j.startupName, reference: j.reference });
          return;
        }
        const a = j.answers && typeof j.answers === "object" ? j.answers : emptyApp();
        const fromServer: AppData = {
          answers: a.answers && typeof a.answers === "object" ? a.answers : {},
          deployments: Array.isArray(a.deployments) ? a.deployments : [],
        };
        // If this browser holds changes the server never received (a dropped connection, a closed tab), use them and send them up.
        const local = readLocal(token);
        const useLocal = !!local && local.dirty && JSON.stringify(local.data) !== JSON.stringify(fromServer);
        setData(useLocal ? local!.data : fromServer);
        loaded.current = true;
        rememberCurrent(token, j.startupName);
        setLoad({ state: "ready", name: j.startupName, demo: !!j.demo });
        if (useLocal) {
          setRestored(true);
          dirty.current = true;
          setSave("saving");
          timer.current = setTimeout(() => void flushRef.current(), 800);
        }
      } catch {
        if (!cancelled) setLoad({ state: "error" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  // ---------- autosave ----------
  const flush = useCallback(async (): Promise<boolean> => {
    if (inflight.current) await inflight.current;
    if (!dirty.current) return true;
    dirty.current = false;
    setSave("saving");
    const p = (async () => {
      try {
        const r = await fetch("/api/application", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, answers: dataRef.current }),
        });
        if (r.status === 409) {
          window.location.reload();
          return true;
        }
        if (!r.ok) throw new Error("save");
        setSave("saved");
        writeLocal(token, dataRef.current, dirty.current); // the server now has everything up to the last change
        return true;
      } catch {
        dirty.current = true;
        setSave("error");
        timer.current = setTimeout(() => void flush(), 5000);
        return false;
      }
    })();
    inflight.current = p;
    const ok = await p;
    inflight.current = null;
    return ok;
  }, [token]);

  const flushRef = useRef<() => Promise<boolean>>(async () => true);
  flushRef.current = flush;

  // Keep a copy in this browser after every change.
  useEffect(() => {
    if (!loaded.current) return;
    writeLocal(token, data, dirty.current);
  }, [data, token]);

  const markDirty = useCallback(() => {
    dirty.current = true;
    setSave("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 1200);
  }, [flush]);

  const change = useCallback(
    (fn: (d: AppData) => AppData) => {
      if (!loaded.current) return;
      setData((d) => fn(d));
      markDirty();
    },
    [markDirty]
  );

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty.current || inflight.current || uploads > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [uploads]);

  // ---------- state helpers ----------
  const setAnswer = (key: string, v: any) =>
    change((d) => {
      const answers = { ...d.answers, [key]: v };
      // Keep the time the eligibility box was ticked, for the record.
      if (key === "eligibilityAck") answers.eligibilityAckAt = v === true ? new Date().toISOString() : undefined;
      // Capabilities belong to the sectors chosen, so drop the ones whose sector was unticked.
      if (key === "sectors" && Array.isArray(answers.capabilities))
        answers.capabilities = answers.capabilities.filter((c: string) => allowedCapabilities(v).includes(c));
      return { ...d, answers };
    });
  const setDeployment = (did: string, key: string, v: any) =>
    change((d) => ({ ...d, deployments: d.deployments.map((x) => (x.id === did ? { ...x, [key]: v } : x)) }));

  const eligible = isEligible(data.answers);

  const problems = useMemo(() => validateApp(data), [data]);
  const problemMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of problems) m.set(`${p.scope}|${p.key}`, p.message);
    return m;
  }, [problems]);

  const sectionShown = showErrors || seen.has(viewKey(view));
  const errorFor = (scope: string, key: string) => {
    const msg = problemMap.get(`${scope}|${key}`);
    if (!msg) return undefined;
    return sectionShown || touched.has(`${scope}|${key}`) ? msg : undefined;
  };
  const touch = (scope: string, key: string) =>
    setTouched((t) => (t.has(`${scope}|${key}`) ? t : new Set(t).add(`${scope}|${key}`)));

  // ---------- progress numbers ----------
  const reqCount = (fields: Field[], a: any) => fields.filter((f) => isRequired(f, a)).length;
  const sum = (a: Stat, b: Stat): Stat => ({ total: a.total + b.total, done: a.done + b.done });
  const zero: Stat = { total: 0, done: 0 };
  const pageStat = (id: string): Stat => {
    const s = pageById(id)!;
    if (id === "deployments") {
      // One check that there is at least one live deployment, plus every required answer in every entry.
      const total = data.deployments.length
        ? 1 + data.deployments.reduce((n, d) => n + reqCount(ENTRY_SECTION.fields, d), 0)
        : 1;
      const missing = problems.filter((p) => p.sectionId === "deployments").length;
      return { total, done: Math.max(0, total - missing) };
    }
    const total = reqCount(s.fields, data.answers);
    const missing = problems.filter((p) => p.scope === "main" && p.sectionId === id).length;
    return { total, done: Math.max(0, total - missing) };
  };
  const entryStat = (d: Deployment): Stat => {
    const total = reqCount(ENTRY_SECTION.fields, d);
    const missing = problems.filter((x) => x.entryId === d.id).length;
    return { total, done: Math.max(0, total - missing) };
  };
  const groupStat = (gid: string): Stat => pagesOf(gid as any).map((p) => pageStat(p.id)).reduce(sum, zero);
  const overall = PAGES.map((p) => pageStat(p.id)).reduce(sum, zero);
  const pct = (s: Stat) => (s.total ? Math.round((100 * s.done) / s.total) : 0);

  // ---------- navigation ----------
  const order: View[] = useMemo(() => [...PAGES.map((p) => ({ k: "page", id: p.id }) as View), { k: "review" }], []);
  const idx = Math.max(0, order.findIndex((v) => same(v, view)));

  const locked = (v: View) => !eligible && !(v.k === "page" && v.id === "eligibility");

  const go = (v: View) => {
    if (locked(v)) return;
    setSeen((s) => new Set(s).add(viewKey(view)));
    if (v.k === "review") setShowErrors(true);
    setView(v);
    setNavOpen(false);
    window.scrollTo({ top: 0 });
  };

  const titleOf = (v: View): string => (v.k === "page" ? pageById(v.id)!.title : "Review and submit");

  const addEntry = () => {
    const x: Deployment = { id: newId() };
    change((d) => ({ ...d, deployments: [...d.deployments, x] }));
  };
  const removeEntry = (did: string) => {
    if (!window.confirm("Remove this entry and its answers?")) return;
    change((d) => ({ ...d, deployments: d.deployments.filter((x) => x.id !== did) }));
  };

  const goToProblem = (p: Problem) => {
    setView({ k: "page", id: p.sectionId });
    setSeen((s) => new Set(s).add(p.sectionId));
    if (p.entryId) setShut((s) => { const n = new Set(s); n.delete(p.entryId!); return n; });
    setTimeout(() => {
      const el = document.getElementById(`f-${p.scope}-${p.key}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.classList.add("flash");
        setTimeout(() => el.classList.remove("flash"), 1700);
      } else window.scrollTo({ top: 0, behavior: "smooth" });
    }, 150);
  };

  // ---------- submit ----------
  const submit = async () => {
    setSubmitError(null);
    setShowErrors(true);
    setSubmitting(true);
    try {
      const ok = await flush();
      if (!ok) throw new Error("Your latest changes could not be saved. Check your connection and try again.");
      const r = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        clearLocal(token);
        setLoad({ state: "submitted", name: load.state === "ready" ? load.name : "", reference: j.reference });
        window.scrollTo({ top: 0 });
        return;
      }
      if (j.error === "files_missing")
        throw new Error(`${j.message} Missing: ${(j.files || []).slice(0, 4).join("; ")}`);
      if (j.error === "submissions_closed") throw new Error("Submissions are now closed, so this application can no longer be submitted.");
      if (j.error === "incomplete") throw new Error("Some required answers are still missing. See the list above.");
      throw new Error("Submission failed. Please try again in a minute.");
    } catch (e: any) {
      setSubmitError(e.message || "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  // ---------- the private link and this device ----------
  const privateLink = typeof window === "undefined" ? "" : `${window.location.origin}/apply/${token}`;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(privateLink);
    } catch {
      const el = document.getElementById("private-link-box") as HTMLInputElement | null;
      el?.select();
      document.execCommand?.("copy");
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  const clearDevice = () => {
    if (
      !window.confirm(
        "This removes the copy of your answers kept in this browser and forgets this application on this device. Your answers on our server stay, and your private link still works. Continue?"
      )
    )
      return;
    clearLocal(token);
    window.location.href = "/";
  };

  // ---------- plain screens ----------
  if (load.state === "loading")
    return (
      <Shell save="idle">
        <div className="plain">
          <p className="muted">Loading your application…</p>
        </div>
      </Shell>
    );
  if (load.state === "invalid")
    return (
      <Shell save="idle">
        <div className="plain">
          <div className="card pad" style={{ padding: 24 }}>
            <h2>This link is not valid</h2>
            <p className="intro">
              Please check that you copied the whole link. If you have lost your private link, you can <a href="/">start a new application</a>.
            </p>
          </div>
        </div>
      </Shell>
    );
  if (load.state === "error")
    return (
      <Shell save="idle">
        <div className="plain">
          <div className="card pad" style={{ padding: 24 }}>
            <h2>We could not load your application</h2>
            <p className="intro" style={{ marginBottom: 14 }}>Please reload the page. Your saved answers are safe.</p>
            <button className="dark" onClick={() => window.location.reload()}>
              Reload
            </button>
          </div>
        </div>
      </Shell>
    );
  if (load.state === "submitted")
    return (
      <Shell save="idle">
        <div className="plain">
          <div className="donecard">
            <div className="tickc">✓</div>
            <h1>Application submitted</h1>
            <p className="intro" style={{ margin: "0 auto" }}>
              Thank you{load.name ? `, ${load.name}` : ""}. Your application has been received. It can no longer be edited.
            </p>
            <div className="ref">{load.reference}</div>
            <p className="muted" style={{ margin: 0 }}>
              Please keep this reference number in case you need to get in touch.
            </p>
          </div>
        </div>
      </Shell>
    );

  // ---------- the form ----------
  const common: Common = { token, errorFor, touch, onBusy: (n) => setUploads((u) => Math.max(0, u + n)) };
  const prev = idx > 0 ? order[idx - 1] : null;
  const next = idx < order.length - 1 ? order[idx + 1] : null;
  const curPage = view.k === "page" ? pageById(view.id)! : null;

  const navBtn = (v: View, num: string, title: string, stat?: Stat) => {
    const on = same(v, view);
    const lock = locked(v);
    const missing = stat ? stat.total - stat.done : 0;
    const complete = !!stat && stat.total > 0 && missing === 0;
    return (
      <button
        key={viewKey(v)}
        className={`nav ${on ? "on" : ""} ${complete ? "done" : ""}`}
        aria-current={on ? "page" : undefined}
        disabled={lock}
        onClick={() => go(v)}
      >
        <span className="num">{lock ? "🔒" : complete ? "✓" : num}</span>
        <span className="t">
          {title}
          {stat && stat.total > 0 && (
            <span>
              {stat.done} of {stat.total} answered
            </span>
          )}
        </span>
        {stat && missing > 0 && !lock && (showErrors || seen.has(viewKey(v))) && <span className="miss">{missing}</span>}
      </button>
    );
  };

  const sidebar = (
    <aside className={`side ${navOpen ? "open" : ""}`} aria-label="Sections">
      <div className="closer">
        <b>Sections</b>
        <button className="ghost" onClick={() => setNavOpen(false)}>
          Close
        </button>
      </div>
      <div className="prog">
        <b>{load.name}</b>
        <small>
          {overall.done} of {overall.total} required answers
        </small>
        <div className={`bar ${pct(overall) === 100 ? "ok" : ""}`}>
          <i style={{ width: `${pct(overall)}%` }} />
        </div>
      </div>

      <div className="linkbox">
        <b>Your private link</b>
        <p>Anyone with this link can edit this application. Save it: it is the only way back from another browser or device.</p>
        <input id="private-link-box" type="text" readOnly value={privateLink} onFocus={(e) => e.currentTarget.select()} aria-label="Your private link" />
        <button type="button" className="ghost" onClick={copyLink}>
          {copied ? "Copied ✓" : "Copy link"}
        </button>
      </div>

      {GROUPS.map((g, gi) => {
        const pages = pagesOf(g.id);
        const st = groupStat(g.id);
        const lock = g.id !== "eligibility" && !eligible;
        const active = !!curPage && curPage.group === g.id;
        const complete = st.total > 0 && st.done === st.total;
        return (
          <div key={g.id}>
            <button
              className={`gh ${active ? "on" : ""} ${complete ? "done" : ""}`}
              disabled={lock}
              aria-current={active && pages.length === 1 ? "page" : undefined}
              onClick={() => go({ k: "page", id: pages[0].id })}
            >
              <span className="gn">{lock ? "🔒" : complete ? "✓" : gi + 1}</span>
              <span className="gt">
                {g.title}
                <small>
                  {st.done} of {st.total} answered
                </small>
              </span>
              {!lock && st.total > st.done && (showErrors || pages.some((p) => seen.has(p.id))) && (
                <span className="miss">{st.total - st.done}</span>
              )}
            </button>
            {pages.length > 1 && (
              <div className="gsub">
                {pages.map((p, k) => navBtn({ k: "page", id: p.id }, `${gi + 1}.${k + 1}`, p.title, pageStat(p.id)))}
              </div>
            )}
          </div>
        );
      })}
      {!eligible && <div className="lockmsg">Confirm the eligibility statement in section 1 to unlock the other sections.</div>}

      <div className="grp">Finish</div>
      {navBtn({ k: "review" }, "→", "Review and submit", undefined)}
      <button type="button" className="linkbtn clearbtn" onClick={clearDevice}>
        Clear saved data on this device
      </button>
    </aside>
  );

  const header = (n: string, kicker: string, title: string, intro?: string, stat?: Stat) => (
    <div className="chead">
      <div className="bignum">{n}</div>
      <div className="info">
        <div className="kick">{kicker}</div>
        <h2>{title}</h2>
        {intro && <p className="intro">{intro}</p>}
      </div>
      {stat && stat.total > 0 && (
        <div className="prog2">
          <b>
            {stat.done} of {stat.total}
          </b>{" "}
          answered
          <div className={`bar ${stat.done === stat.total ? "ok" : ""}`}>
            <i style={{ width: `${pct(stat)}%` }} />
          </div>
        </div>
      )}
    </div>
  );

  const footerNav = (opts?: { label?: string; disabled?: boolean }) => (
    <div className="fnav">
      {prev ? (
        <button className="ghost" onClick={() => go(prev)}>
          ‹ Back
        </button>
      ) : (
        <span />
      )}
      {next && (
        <button className="dark" disabled={opts?.disabled} onClick={() => go(next)}>
          {opts?.label || `Continue: ${titleOf(next)}`} ›
        </button>
      )}
    </div>
  );

  let body: React.ReactNode = null;

  if (curPage) {
    const s = curPage;
    const gi = GROUPS.findIndex((g) => g.id === s.group);
    const pages = pagesOf(s.group);
    const part = pages.length > 1 ? ` · Part ${pages.findIndex((p) => p.id === s.id) + 1} of ${pages.length}` : "";
    const kicker = `Section ${gi + 1} of ${GROUPS.length} · ${groupOf(s.group).title}${part}`;
    const isFirst = s.id === "eligibility";
    const isDeployments = s.id === "deployments";

    body = (
      <>
        {isFirst && (
          <>
            {load.demo && (
              <div className="note warn">
                Demo mode. Everything you enter is stored on this computer only, in the .demo folder. Nothing is sent to Supabase.
              </div>
            )}
            <div className="banner">
              <span className="conf">CONFIDENTIAL</span>
              <h1>Apply to list on AIKosh Connect</h1>
              <p>
                Tell us about your company and your product. Every startup lists one product. Your answers save automatically,
                and you can leave and come back using your private link.
              </p>
            </div>
            {restored && (
              <div className="note ok">
                We restored changes that were saved in this browser but had not reached our server. They are being saved now.
              </div>
            )}
            <div className="note warn">
              <b>Save your private link.</b> We do not email it. It is the only way to come back from another browser or device.{" "}
              <button type="button" className="linkbtn" onClick={copyLink}>
                {copied ? "Link copied ✓" : "Copy link"}
              </button>
            </div>
            <div className="note">{PRIVACY_NOTE}</div>
          </>
        )}
        <div className="card">
          {header(String(gi + 1), kicker, s.title, s.intro, pageStat(s.id))}
          <div className="pad">
            {s.statements && (
              <>
                {s.statementsIntro && <p className="stintro">{s.statementsIntro}</p>}
                <ol className="statements">
                  {s.statements.map((st, i) => (
                    <li key={i}>
                      {st.text}
                      {st.items && (
                        <ul>
                          {st.items.map((it) => (
                            <li key={it}>{it}</li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ol>
              </>
            )}

            <Fields fields={s.fields} a={data.answers} scopeId="main" setValue={setAnswer} {...common} />

            {isDeployments && (
              <>
                {errorFor("main", "deployments") && (
                  <div className="err" style={{ marginBottom: 10 }}>{errorFor("main", "deployments")}</div>
                )}
                {data.deployments.length === 0 && (
                  <div className="depnote">
                    No entries yet. Add one entry for each deployment or pilot. You need at least one live deployment.
                  </div>
                )}
                {data.deployments.map((d, j) => {
                  const st = entryStat(d);
                  const closed = shut.has(d.id);
                  const cplt = st.total > 0 && st.done === st.total;
                  return (
                    <div className={`depcard ${closed ? "shut" : ""}`} key={d.id} id={`entry-${d.id}`}>
                      <div className="dh">
                        <button
                          className="tg"
                          aria-expanded={!closed}
                          onClick={() =>
                            setShut((x) => {
                              const n2 = new Set(x);
                              if (n2.has(d.id)) n2.delete(d.id);
                              else n2.add(d.id);
                              return n2;
                            })
                          }
                        >
                          <span className="arr" />
                          <h3>{entryTitle(j)}</h3>
                          {d.entryType && (
                            <span className={`etype ${d.entryType === "Deployment" ? "dep" : "pil"}`}>{d.entryType}</span>
                          )}
                          <small>{st.total ? `${st.done} of ${st.total} answered` : ""}</small>
                        </button>
                        <span className={`status ${cplt ? "ok" : ""}`}>{cplt ? "✓ Complete" : ""}</span>
                        <button className="ghost" onClick={() => removeEntry(d.id)}>
                          Remove
                        </button>
                      </div>
                      {!closed && (
                        <div className="body">
                          <Fields
                            fields={ENTRY_SECTION.fields}
                            a={d}
                            scopeId={d.id}
                            setValue={(k, v) => setDeployment(d.id, k, v)}
                            {...common}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
                <button className="addbtn" onClick={addEntry} style={{ marginBottom: 20 }}>
                  + Add {data.deployments.length ? "another" : "an"} entry
                </button>
              </>
            )}
          </div>
        </div>
        {isFirst
          ? footerNav({ label: "Proceed", disabled: !eligible })
          : footerNav()}
      </>
    );
  }

  if (view.k === "review") {
    const groups = new Map<string, Problem[]>();
    for (const p of problems.slice(0, 150)) {
      const g = p.where;
      groups.set(g, [...(groups.get(g) || []), p]);
    }
    body = (
      <>
        <div className="card">
          {header("✓", "Final step", "Review and submit", "Check that nothing is missing. After you submit, the application is locked.")}
          <div className="pad">
            <div className="stats">
              {GROUPS.map((g) => {
                const st = groupStat(g.id);
                return (
                  <div className="stat" key={g.id}>
                    <b>{g.title}</b>
                    <small>
                      {st.done} of {st.total} answered
                    </small>
                    <div className={`bar ${st.done === st.total ? "ok" : ""}`}>
                      <i style={{ width: `${pct(st)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            {problems.length === 0 ? (
              <div className="okbox">Every required answer is filled in.</div>
            ) : (
              <>
                <p className="intro" style={{ marginTop: 0 }}>
                  {problems.length} required {problems.length === 1 ? "answer is" : "answers are"} missing or need fixing. Select
                  one to jump to it.
                </p>
                <ul className="problems" style={{ marginBottom: 0 }}>
                  {[...groups.entries()].map(([where, list]) => (
                    <li key={where} style={{ display: "block", padding: 0, border: 0 }}>
                      <div className="pgh">{where}</div>
                      <ul className="problems" style={{ margin: 0 }}>
                        {list.map((p, i) => (
                          <li key={i}>
                            <div>
                              <b style={{ fontWeight: 600 }}>{p.label.length > 110 ? p.label.slice(0, 107) + "…" : p.label}</b>
                              <small>{p.message}</small>
                            </div>
                            <button className="ghost" onClick={() => goToProblem(p)}>
                              Go to
                            </button>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
                {problems.length > 150 && <p className="muted">…and {problems.length - 150} more.</p>}
              </>
            )}

            <div className="note warn" style={{ marginTop: 18 }}>
              Once you submit, the application is locked and cannot be edited.
            </div>
            <label className="chk">
              <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
              <span>I understand that I cannot edit this application after I submit it.</span>
            </label>
            {submitError && <div className="errbox">{submitError}</div>}
            {uploads > 0 && <div className="note">A file is still uploading. Please wait for it to finish.</div>}
            <div className="fnav" style={{ marginBottom: 20 }}>
              <button className="ghost" onClick={() => prev && go(prev)}>
                ‹ Back
              </button>
              <button className="prim" disabled={problems.length > 0 || !understood || submitting || uploads > 0} onClick={submit}>
                {submitting ? "Submitting…" : "Submit application"}
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  // step counter for the phone bar
  const counter = `Step ${idx + 1} of ${order.length}`;

  return (
    <Shell save={save} uploading={uploads > 0} onCopy={copyLink} copied={copied}>
      <div className="app">
        {sidebar}
        <div className="main">
          <div className="mbar">
            <div className="cur">
              <b>{titleOf(view)}</b>
              <small>
                {counter} · {overall.done} of {overall.total} answered
              </small>
            </div>
            <button className="ghost" onClick={() => setNavOpen(true)} aria-label="Open the section list">
              Sections ☰
            </button>
          </div>
          {body}
        </div>
      </div>
    </Shell>
  );
}

// ---------- shell ----------
function Shell({
  children,
  save,
  uploading,
  onCopy,
  copied,
}: {
  children: React.ReactNode;
  save: "idle" | "saving" | "saved" | "error";
  uploading?: boolean;
  onCopy?: () => void;
  copied?: boolean;
}) {
  return (
    <>
      <header className="top">
        <div className="inner">
          <div className="brand">
            <span className="ai">AI</span>Kosh Connect
            <small>Startup application</small>
          </div>
          {onCopy && (
            <button type="button" className="copylink" onClick={onCopy}>
              {copied ? "Link copied ✓" : "Copy my private link"}
            </button>
          )}
          {save !== "idle" && (
            <div className={`savestate ${save === "error" ? "err" : ""}`} aria-live="polite">
              <span className={`dot ${save === "saving" ? "busy" : save === "error" ? "bad" : ""}`} />
              {save === "saving" ? "Saving…" : save === "saved" ? "All changes saved" : "Could not save. Retrying…"}
              {uploading ? " · uploading a file" : ""}
            </div>
          )}
        </div>
      </header>
      {children}
    </>
  );
}
