# AIKosh Connect: public startup application form

One public link, no login. Any AI startup can apply. Next.js on Vercel, Supabase for data and private file storage, and a Google Sheet that the IndiaAI team can watch.

How it works:

1. IndiaAI puts one link on its website: `https://<your-site>/`.
2. The startup enters company name, its own name and email, and presses **Start**. The app creates a private link for that application (`/apply/<32 random characters>`), remembers it in the browser, and shows it with a **Copy my private link** button. Anyone holding that link can edit that draft. Nothing is emailed.
3. The startup fills the form. Every change saves to the server after about a second and is also kept in the browser.
4. On **Submit**, the application is locked, a reference such as `AIK-7QK2MD` is shown, and one row is added to the Google Sheet.
5. You run `npm run export` on your laptop and get a folder per startup: merged PDF, answers PDF, original files, raw JSON.

Every question lives in `lib/schema.ts`. The form, the validation, the PDF and the sheet read from it. The capability lists live in `lib/taxonomy.ts`.

This is a copy of `aikosh-apply-form` (the invite-only version). That folder is untouched.

## Try it on your own computer (no Supabase, no Vercel, no Google)

You need Node 20 or newer. In this folder:

```
npm install
npm run demo
```
Open http://localhost:3000. You get the real start page. Everything is stored in a `.demo` folder next to the code and nothing leaves your computer. To get the PDFs for what you filled in: `npm run export:demo`. Delete `.demo` to start over. Demo mode refuses to run on Vercel.

## Setup, in order (about an hour)

### 1. Supabase (data and files)
1. supabase.com > New project. **Region: South Asia (Mumbai).**
2. Plan: for 50 to 200 startups with 20+ documents each, plan for a paid Supabase plan. The free plan has about 1 GB of file storage and pauses projects that are idle for a week. Check the current limits on their pricing page.
3. SQL Editor > New query > paste all of `supabase/setup.sql` > Run. This creates three tables (startups, applications, rate_events), locks them so the browser cannot read them, and creates the private `applications` bucket (30 MB per file; pdf, jpg and png).
4. Project Settings > API: copy the Project URL, the `anon` (or publishable) key and the `service_role` (or secret) key.

### 2. GitHub
1. github.com > New repository (private), for example `aikosh-connect-apply-public`. Leave it empty: no README, no .gitignore, no licence.
2. In this folder:
```
git init
git add .
git commit -m "AIKosh Connect public application form"
git branch -M main
git remote add origin https://github.com/<your-user>/aikosh-connect-apply-public.git
git push -u origin main
```
`.env.local`, `.demo`, `exports` and `node_modules` are in `.gitignore`. Check that `git status` does not list a `.env` file before you commit.

### 3. Google Sheet (what the IndiaAI team watches)
1. Create a new Google Sheet, for example "AIKosh Connect: applications". It starts empty; the script makes the two tabs itself.
2. Extensions > Apps Script. Delete what is there and paste the whole of `google-sheet/Code.gs`. Save.
3. Project Settings (the gear icon) > Script properties > Add script property. Name `SECRET`, value a long random string (for example 40 random letters and digits). Keep a copy of it.
4. Deploy > New deployment > the gear next to "Select type" > Web app.
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Deploy. Google asks you to authorise: Advanced > "Go to ... (unsafe)" > Allow. (It says unsafe only because the script is yours and not reviewed by Google.)
5. Copy the **Web app URL** (it ends in `/exec`). Open it in a browser: you should see `{"ok":true,"message":"AIKosh Connect sheet endpoint is running."}`.
6. Share the sheet with the IndiaAI team as **Viewer**, not Editor (editing the Reference column by hand breaks re-sends).

"Anyone" means anyone who knows the long URL can reach the script, but it refuses every request without the `SECRET`, and it can only write to this one sheet.

If you change `Code.gs` later: Deploy > **Manage deployments** > pencil icon > Version: New version > Deploy. That keeps the same URL. ("New deployment" gives a new URL and you would have to update Vercel.)

What goes in the sheet:

- Tab **Submissions**, one row per startup: reference, submitted time (IST), company, contact name and email, product, sectors, number of capabilities, revenue bucket, live deployments, pilots, files uploaded, eligibility acknowledged, flags (the same flags as the PDF index) and "Possible duplicate of" (an earlier submission with the same email or company name).
- Tab **Deployments**, one row per entry: reference, company, entry number, deployment or pilot, counterpart type, period, states, senior counterpart name and designation.

Not in the sheet, on purpose: financial figures other than the revenue bucket, answers to the long questions, contract and certificate files, and counterpart emails and phone numbers. Those stay in Supabase and in the PDF export.

### 4. Vercel (the website)
1. vercel.com > Add New > Project > import the GitHub repo. Framework: Next.js (detected). Pick any project name; it becomes `<name>.vercel.app`.
2. Plan: Vercel's free Hobby plan is for personal, non-commercial use. For something IndiaAI links to, use Pro. (Check the current terms on Vercel's pricing page.)
3. Settings > Environment Variables, for Production (see `.env.example` for what each one is):

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | the service_role / secret key. Never prefix this with NEXT_PUBLIC |
| `SHEET_WEBHOOK_URL` | the Apps Script web app URL |
| `SHEET_WEBHOOK_SECRET` | the same string as the `SECRET` script property |
| `RATE_SALT` | any random text |

4. Deploy. Environment variable changes only apply to the next deployment: after changing one, Deployments > the latest > Redeploy.
5. Optional: Settings > Functions > Function Region > Mumbai (bom1).

### 5. Your laptop (export and maintenance commands)
```
cp .env.example .env.local     # fill in the Supabase values and the two SHEET_ values
```
`.env.local` is only for the commands below. It never goes to GitHub.

### 6. Test before IndiaAI puts the link up
1. Open `https://<your-site>/`, start an application for a company called "Test", fill it in, submit.
2. Check the row appears in both tabs of the sheet (give it a few seconds).
3. `npm run export` and open `merged.pdf`.
4. Delete the test row in the sheet. In Supabase, Table Editor > startups, delete the "Test" row (its application goes with it).

## Day to day

```
npm run export                      # every submitted application
npm run export -- --drafts          # include unsubmitted drafts
npm run export -- --name acme       # only names containing "acme"
npm run sync:sheet                  # send any submission that did not reach the sheet
npm run sync:sheet -- --all         # send every submission again (rows are updated, not duplicated)
npm run cleanup:drafts              # LIST drafts untouched for 30 days (changes nothing)
npm run cleanup:drafts -- --days 14 --delete    # delete them and their files for real
```

`exports/index.csv` has one row per startup with contact email, file counts, flags and whether the row reached the Google Sheet. If "In Google Sheet" says No, run `npm run sync:sheet`.

If the sheet is down when someone submits, the submission still succeeds, the application is marked as not synced, and `sync:sheet` sends it later.

Abandoned drafts keep their uploaded files in storage. Run `cleanup:drafts` now and then. Submitted applications are never touched.

### Closing the application
In Vercel > Environment Variables, set `APPLICATIONS_OPEN=0` to stop new applications (the start page says applications are closed), and redeploy. Set `SUBMISSIONS_OPEN=0` as well to stop drafts already in progress from being submitted. Startups that already submitted are not affected.

## Protection against junk
There is no login and no CAPTCHA, so the protection is deliberately light:

- 5 new applications per address per hour and 150 per hour in total. If many startups share one Wi-Fi (a workshop, an incubator), raise `START_LIMIT_PER_IP` in Vercel, or they will be told to try again in an hour.
- The start form has a hidden field that bots fill in, and is refused if it is submitted in under 2.5 seconds.
- 300 upload slots per application per day, and 600 per address per hour. Each file is limited to 30 MB and to pdf, jpg or png.
- Addresses are stored only as salted hashes, in the `rate_events` table, and the table is cleared of anything older than a day by its own queries (old rows are simply ignored; you can delete them any time).

This stops casual abuse. A determined person with many addresses can still create junk drafts. If that happens, add a CAPTCHA (Cloudflare Turnstile is free) and use `cleanup:drafts`.

## Saving in the browser
- Every change is written to the browser (localStorage) as well as the server.
- If the server cannot be reached, typing is kept in the browser and marked unsaved. On the next visit to that private link in the same browser, the unsaved changes are restored and sent to the server, and the page says so.
- Uploaded files are not stored in the browser (they are too large). They go to Supabase when chosen; the browser keeps only a reference.
- The browser also remembers the application in progress, so the public page offers "Continue your application".
- **Clear saved data on this device** (bottom of the left panel) removes the browser's copy and forgets the application on that device. The private link still works. After submitting, the browser copy is removed automatically.
- Anyone using the same browser profile can see the saved application, so on a shared computer use **Clear saved data** before leaving.

## What the form looks like
Four numbered sections in the left panel:

1. **Eligibility Questions**: six criteria and one tick box. Until it is ticked, sections 2 to 4 and the review page are locked.
2. **Jurisdictional & Institutional Questions**: Ownership and team, Company background, Declarations.
3. **Technical Questions**: Product details, Data Sovereignty & Safety, Product Dependencies, Deployments and evidence.
4. **Financial Questions**: Revenue and pricing.

Every startup lists exactly one product. Sectors and capabilities are pill buttons (taxonomy in `lib/taxonomy.ts`). Pricing is a set of pricing-model pills, then one price question per model ticked, then optional notes.

A few rules worth knowing: at least one entry must be a live *Deployment* (a pilot alone does not pass); media articles are up to four optional links; the logo is JPG or PNG up to 3 MB.

## Changing a question
Edit `lib/schema.ts` (or `lib/taxonomy.ts` for capabilities) and redeploy. Do not change a question's `key`, or a sector or capability name, once startups have started answering: their saved answers for it would be orphaned. If you change the Google Sheet columns (`lib/summary.ts`), delete the two tabs first so the headers are recreated, then run `npm run sync:sheet -- --all`.

## Good to know
- Two people editing the same draft at once: the last save wins.
- A submitted application is locked. To reopen one, set its `status` back to `draft` in the Supabase table editor.
- Files uploaded and later replaced stay in storage until `cleanup:drafts` removes the whole draft. They are ignored by the export.
- The same startup applying twice creates two applications. The sheet's "Possible duplicate of" column points to the earlier one (same email or same company name).
- Tests: `DEMO_MODE=1 npx tsx tests/run.ts`.
