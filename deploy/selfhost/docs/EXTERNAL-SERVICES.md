# External services the installation depends on

Everything else runs on your server. These are the outside parties.

## 1. OpenAI API — the built-in CV features ("CV Pipeline")

"CV Pipeline" is not a separate product or service: it is the name for the app's built-in
CV features. All run in the app's server code and call the same provider.

| Feature | Where in the app | Server code |
| --- | --- | --- |
| CV reading (fills a Talent Hub record from an uploaded CV) | Talent Hub | `src/lib/api/cv-parser.functions.ts` |
| Branded CV (ITROAD template from a Hub CV) | Talent Hub > Generate | `src/lib/api/cv-deep-parser.functions.ts` |
| Align CV (CV with optional job specification → original-language, branded CV) | Align CV / Generate ITROAD CV | `src/lib/align-cv.server.ts` |
| Translate aligned CV (English/French, on explicit request) | Align CV / Generate ITROAD CV | `src/lib/cv-translation.server.ts` |

- **Endpoint:** `POST https://api.openai.com/v1/responses`, from the app container only. The
  browser never sees the key. Provider selection and settings: `src/lib/ai-provider.ts`.
- **Settings** (`config.env`): `OPENAI_API_KEY` (required for these features), `OPENAI_MODEL`
  (optional; the default is defined in `src/lib/ai-provider.ts`; `OPENAI_ALIGN_MODEL` and
  `OPENAI_PARSE_MODEL` can be added to `secrets/app.env` to use different models per task),
  `OPENAI_BASE_URL` (optional, for an OpenAI-compatible endpoint that implements the Responses API).
- **What is sent:** the full content of the uploaded CV (PDF, Word or image) and, for Align CV,
  the optional job specification. Translation sends the current edited CV content, not the uploaded files,
  using the same provider and alignment model settings. These contain personal data of candidates. How OpenAI stores and
  uses API data was not checked for this package: read OpenAI's own API data-usage and
  data-processing documentation and confirm it fits your obligations before going live.
- **Account:** API usage is billed per request on an OpenAI Platform account. A ChatGPT
  subscription does not include API access.
- **If it is unavailable or the key is missing:** the CV features show an error; the rest of
  the app is unaffected. Stored CVs stay in your own private storage.
- **Lovable AI:** on Lovable hosting the same features use the Lovable AI Gateway through a
  platform-managed key that cannot be exported. The self-hosted installation sets
  `AI_PROVIDER=openai` and never contacts it.

## 2. Email server (SMTP) — required

Invitations, password resets and email changes are sent by the sign-in service through your SMTP
account (`SMTP_*` in `config.env`). Without working SMTP nobody can be invited. Use a sender
address on a domain with SPF/DKIM set up, or invitations will land in spam.

## 3. Exchange rates — optional

`src/lib/currency.functions.ts` reads `https://open.er-api.com/v6/latest/MAD` (ExchangeRate-API's
open endpoint, no key) from the app's server code, with an 8-second timeout. It only powers the
MAD / EUR / USD switch in the analytics views. If it cannot be reached the switch is disabled
and amounts stay in their stored currency. No business data is sent.

## 4. Google Fonts — browser only

Pages load the Inter typeface from `fonts.googleapis.com` in the visitor's browser
(`src/routes/__root.tsx`). If blocked, the browser falls back to a system font.

## 5. Needed during installation and upgrades only

- Docker Hub and GitHub Container Registry (the pinned backend images, the Node base image).
- The npm registry (packages for the app build inside Docker).
- Your certificate authority (for example Let's Encrypt) for the two TLS certificates.

## Outgoing connections to allow from the server

| Destination | Port | Used by | When |
| --- | --- | --- | --- |
| `api.openai.com` | 443 | app container | CV features |
| `open.er-api.com` | 443 | app container | analytics currency switch |
| your SMTP host | 587 / 465 | sign-in service | emails |
| `https://API_DOMAIN` (this server) | 443 | app container | pages rendered on the server |
| `registry-1.docker.io`, `ghcr.io`, `registry.npmjs.org` | 443 | Docker | install / upgrade |
