"use client";

import { useEffect, useRef, useState } from "react";
import { readCurrent, rememberCurrent } from "./localDraft";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MESSAGES: Record<string, string> = {
  bad_company: "Enter your company name (2 to 200 characters).",
  bad_contact: "Enter the name of the person filling in this application.",
  bad_email: "Enter a valid email address.",
  too_fast: "That was very quick. Please check your details and press Start again.",
  rate_limited: "Too many applications were started from this connection recently. Please try again in an hour.",
  closed: "Applications are closed.",
};

export default function StartForm({ open, demo }: { open: boolean; demo: boolean }) {
  const [company, setCompany] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState(""); // hidden field; people leave it empty
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ token: string; company: string } | null>(null);
  const [fresh, setFresh] = useState(false); // chose "start a different application"
  const shown = useRef(Date.now());

  useEffect(() => {
    shown.current = Date.now();
    setSaved(readCurrent());
  }, []);

  const emailOk = EMAIL_RE.test(email.trim());
  const canStart = company.trim().length >= 2 && contact.trim().length >= 2 && emailOk && !busy;

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canStart) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company,
          contact,
          email,
          website: trap,
          elapsed: Date.now() - shown.current,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.token) {
        rememberCurrent(j.token, company.trim());
        window.location.href = `/apply/${j.token}`;
        return;
      }
      setErr(MESSAGES[j.error] || "We could not start your application. Please try again in a minute.");
    } catch {
      setErr("We could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const header = (
    <header className="top">
      <div className="inner">
        <div className="brand">
          <span className="ai">AI</span>Kosh Connect
          <small>Startup application</small>
        </div>
      </div>
    </header>
  );

  if (!open)
    return (
      <>
        {header}
        <div className="plain">
          <div className="card pad" style={{ padding: 24 }}>
            <h2>Applications are closed</h2>
            <p className="intro">
              This application is no longer taking new startups. If you already started one, open your private link to
              continue.
            </p>
          </div>
        </div>
      </>
    );

  const showForm = !saved || fresh;

  return (
    <>
      {header}
      <div className="plain">
        {demo && (
          <div className="note warn">
            Demo mode. Everything you enter is stored on this computer only, in the .demo folder. Nothing is sent to Supabase.
          </div>
        )}
        <div className="banner">
          <span className="conf">CONFIDENTIAL</span>
          <h1>Apply to list on AIKosh Connect</h1>
          <p>
            Tell us about your company and your product. The application has four sections and your answers save
            automatically as you go.
          </p>
        </div>

        {saved && !fresh && (
          <div className="card pad" style={{ padding: 24, marginBottom: 16 }}>
            <h2 style={{ marginTop: 0 }}>Continue your application</h2>
            <p className="intro">
              This browser has an application in progress{saved.company ? <> for <b>{saved.company}</b></> : null}.
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <a className="dark" style={{ textDecoration: "none", display: "inline-block" }} href={`/apply/${saved.token}`}>
                Continue ›
              </a>
              <button className="ghost" type="button" onClick={() => setFresh(true)}>
                Start a different application
              </button>
            </div>
          </div>
        )}

        {showForm && (
          <form className="card pad" style={{ padding: 24 }} onSubmit={start} noValidate>
            <h2 style={{ marginTop: 0 }}>Start your application</h2>
            <p className="intro" style={{ marginBottom: 18 }}>
              We will give you a private link for this application. <b>Save it.</b> Anyone with the link can edit your draft, and it is
              the only way back if you switch browser or device. We do not email it to you.
            </p>
            <div className="fgrid">
              <div className="fld">
                <label htmlFor="st-company">
                  Company name <span className="req">*</span>
                </label>
                <input id="st-company" type="text" autoComplete="organization" maxLength={200} value={company} onChange={(e) => setCompany(e.target.value)} />
              </div>
              <div className="fld">
                <label htmlFor="st-contact">
                  Your name <span className="req">*</span>
                </label>
                <input id="st-contact" type="text" autoComplete="name" maxLength={120} value={contact} onChange={(e) => setContact(e.target.value)} />
              </div>
            </div>
            <div className="fld">
              <label htmlFor="st-email">
                Your email address <span className="req">*</span>
              </label>
              <input id="st-email" type="email" autoComplete="email" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} />
              <div className="hint">Used only to reach you about this application.</div>
              {email.trim() && !emailOk && <div className="err">Enter a valid email address.</div>}
            </div>
            {/* Hidden field for bots. Real people never see or fill it. */}
            <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
              <label htmlFor="st-website">Website</label>
              <input id="st-website" type="text" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
            </div>
            {err && (
              <div className="err" role="alert" style={{ marginBottom: 12 }}>
                {err}
              </div>
            )}
            <button className="dark" type="submit" disabled={!canStart}>
              {busy ? "Starting…" : "Start application ›"}
            </button>
            {fresh && (
              <button className="ghost" type="button" style={{ marginLeft: 10 }} onClick={() => setFresh(false)}>
                Cancel
              </button>
            )}
          </form>
        )}

        <div className="note" style={{ marginTop: 16 }}>
          Your answers and documents are stored securely and are not public. Already have a private link? Open it from where you saved it.
        </div>
      </div>
    </>
  );
}
