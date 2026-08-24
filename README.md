# Shield — by amansploit

Free emergency response for social-media impersonation in India. A victim creates a
case in under two minutes on a phone, gets a shareable link, and that link mobilises
their friends to report the fake account while the evidence pack and cybercrime
complaint drafts are prepared.

**Shield cannot delete an account.** No tool can — there is no takedown API. What it
does is compress the three things that actually decide the outcome: how fast a real
cluster of people reports the account, how well the official report is written, and
whether the escalation ladder is followed.

## The design decision everything else follows from

A zero-auth link that mobilises strangers to mass-report an account is a brigading
weapon unless you can prove the person who created the case is the person being
impersonated. So **a case is born dark**: `status = 'pending_verification'`, the public
link renders a holding page, and the counter refuses reports. The victim proves control
of the real handle by displaying a one-time code in their bio or story; only then does
the case go live.

Two consequences worth stating:

- An ownership check that is *unavailable* is not the same as one that *failed*. The
  verifier distinguishes `not_found` from `blocked`/`unreachable`, and the UI never tells
  a genuine victim they failed a check that simply could not run.
- Verification gates the **public mobilisation link only**. The evidence pack, complaint
  drafts and escalation guidance are available regardless — a victim is never locked out
  of the parts that help them directly.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind v4 · Supabase (Postgres) · Node runtime.

Theme tokens are amansploit's exactly (`--color-void`, `--color-acid`, Space Grotesk /
Inter / JetBrains Mono), applied more calmly: larger type, more whitespace, monospace
reserved for case IDs and hashes. Every tap target is ≥48px.

## Deliberate deviations from the original brief

- **No i18n runtime library.** Every string lives in `locales/*.json`, which is the part
  that matters — a new language is a new file. next-intl or react-i18next would add
  15–40KB of client JS to a page whose job is rendering fast on a six-year-old Android
  phone. Translation happens server-side; the client receives resolved strings.
- **Accent colour is `#2de0b3`**, not `#00e676`. The brief offered a choice; "match the
  amansploit theme" overrode it.
- **Polling, not realtime.** The counter refreshes every 15s and on tab focus. A
  websocket per viewer costs more on Indian mobile data than second-accurate social
  proof returns.

## Setup

```bash
npm install
cp .env.example .env.local     # then fill it in
npm run dev
```

| Variable | Where it comes from |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → service_role. **Server only.** |
| `NEXT_PUBLIC_SITE_URL` | e.g. `https://shield.amansploit.com` |
| `IP_HASH_SALT` | `openssl rand -base64 32` |
| `CONTACT_ENC_KEY` | `openssl rand -base64 32` (must decode to 32 bytes) |

Every table has RLS enabled with **no policies**, which denies anon and authenticated
roles outright. All access goes through server routes holding the service role key. That
is deliberate: the public case page is read by strangers with no account, so there is no
client identity to write a policy against, and any anon-readable policy on `cases` would
expose every victim's manage-key hash and encrypted contact details.

## Privacy

- Raw IPs are never stored — HMAC'd with a server-side salt for dedup and rate limiting.
- Contact details are AES-256-GCM encrypted at rest.
- The manage key is shown once and stored only as a SHA-256 hash; it travels in the URL
  **fragment**, so it never reaches the server, an access log, or a Referer header.
- Cases hard-delete 90 days after creation (`delete_after`); cleanup cron is TODO.
- No per-user analytics.

## Status

Built and verified: schema, atomic counter with per-device dedup, the verification gate,
dispute auto-suspend, the wizard, the public case page, the manage dashboard, en/hi
parity (110 keys each), no horizontal overflow at 375px.

Not yet built: evidence capture, PDF evidence pack, complaint drafts, escalation ladder,
`/guide`, `/about`, story-image generator, OG image route, deletion cron.

## Security review

`get_advisors` on the Supabase project reports two classes of finding:

- **6 × `rls_enabled_no_policy` (INFO)** — expected and intentional. RLS is on with no
  policies precisely so anon and authenticated are denied; access is server-only.
- **2 × `SECURITY DEFINER function executable` (WARN)** — **fixed.** `record_report` is
  `SECURITY DEFINER` and Supabase exposes every public-schema function at
  `/rest/v1/rpc/<name>`. Since the anon key ships in the browser by design, anyone could
  have POSTed to `/rest/v1/rpc/record_report` with a fabricated `ip_hash` and inflated a
  victim's counter at will, bypassing per-device dedup completely. `EXECUTE` is now
  revoked from `public`, `anon` and `authenticated`, and granted only to `service_role` —
  so the only caller is the server route, where the IP is derived from the request rather
  than supplied by the caller.

Re-run the advisor after any schema change.

## Evidence, story image and retention

**Two capture routes, deliberately distinguished.** Server capture fetches the public
profile and stores the HTML as served plus the metadata parsed from it, hashing the
received bytes before anything is written. Complainant upload takes screenshots from the
victim's own phone and hashes them on arrival.

The victim's screenshots are the *better* evidence and that is not a temporary
limitation: Instagram serves a login wall to logged-out requests from datacentre ranges,
so a headless browser on a cloud host mostly photographs a login page. `lib/capture.ts`
therefore **refuses to store a capture it can detect as a login wall** rather than filing
it as evidence — a login-page screenshot inside a document headed "evidence" looks like
proof, gets handed to police, and shows nothing.

**The pack** (`/api/cases/[id]/pack`, POST with the manage key in the body so no secret
lands in browser history) is a six-section A4 PDF: cover with dual UTC/IST timestamps,
capture methodology, artifact register with grouped SHA-256 digests, extracted profile
data, embedded complainant screenshots, activity log, the legal annexure filtered by
severity, and a limitations page that states plainly what verification does and does not
establish.

**Story image** at `/api/cases/[id]/story` — 1080×1920 with a high-error-correction QR
code, since a story viewer cannot tap a link. Public by design: it contains nothing the
case page does not, and gating it would stop the victim long-pressing to save it.

**Retention.** `purge_expired_cases()` deletes cases past `delete_after` and returns the
storage paths as it goes, so the cron can remove the files. Order matters — deleting rows
first would orphan the objects forever, which is the exact outcome the 90-day promise
exists to prevent. Runs daily at 03:00 UTC via `vercel.json`, authenticated with
`CRON_SECRET`.
