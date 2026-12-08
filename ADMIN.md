# Website assistant (/admin) — setup and how it works

Church staff sign in at **gracebibleministries.org/admin** (or the Netlify address + `/admin`) and ask Claude
for changes in plain English. Claude edits the site, checks that it still builds, and opens a **preview**.
Nothing goes live until a person presses **Publish**.

## How it works

```
Staff (browser /admin) ──► Netlify function /api/admin/* ──► Claude Managed Agents (Anthropic)
        ▲   password cookie          │                            │ private workspace per chat:
        │                            │                            │ copy of this repo, edits files,
        │                            │                            │ runs `npm run build`, pushes admin/… branch
        │                            ▼                            ▼
        └── Publish / Discard ──► GitHub (pull request) ──► Netlify deploy preview ──► merge = live
```

- **Claude runs on Anthropic's Managed Agents** (beta). Each chat gets its own workspace with a fresh copy of
  this repository. Claude reads `CLAUDE.md`, edits only content files, runs the build, commits to a branch
  named `admin/...`, and pushes. It **cannot** push to `main`, merge, or publish.
- **The Netlify function** (`netlify/functions/admin.mts`) only makes short requests: start a chat, send a
  message, read progress, approve a step, publish. The page polls it every few seconds while Claude works.
- **Publishing** is done by the function with the GitHub token, only for `admin/` pull requests whose Netlify
  preview built successfully.
- **Claude's instructions and settings** live in `netlify/lib/admin-agent-config.mts`. The rules about content (doctrine wording,
  where things live) come from `CLAUDE.md`, which Claude reads at the start of each chat.

## Costs

- Claude Opus 5.5 usage plus a small charge for workspace time ($0.08/hour). A typical small change costs
  well under a dollar; the admin page shows the running cost of each chat.
- Each chat has a hard spending cap (`ADMIN_CHAT_BUDGET_USD`, default $5). At the cap Claude stops and the
  page asks staff to start a new chat.
- Set a monthly spend limit for the whole Claude Console organization too (Console → Settings → Limits).

## One-time setup

### 1. Claude API key (the church's Claude Console account)

1. Go to **platform.claude.com**, sign in with the church's account, and add billing.
2. **Settings → API keys → Create key**, name it "Website assistant". Keep it secret.
3. Set a monthly spend limit (Settings → Limits).

### 2. GitHub token

On GitHub, signed in as an owner of the `gracebibleministries` organization:

1. Organization **Settings → Personal access tokens** → allow fine-grained tokens (if not already).
2. Your profile → **Settings → Developer settings → Fine-grained tokens → Generate new token**:
   - **Resource owner:** `gracebibleministries` · **Repository access:** only `church-website`
   - **Permissions:** Contents **Read and write**, Pull requests **Read and write**, Commit statuses **Read**
   - Expiration: up to 1 year (put a reminder on the calendar to replace it)
3. Recommended: in the repo, **Settings → Branches → Add rule** for `main`: *Require a pull request before
   merging*. This guarantees nothing reaches `main` except through a pull request.

### 3. Netlify environment variables

Netlify → **Project configuration → Environment variables** (mark the secret ones as secret):

| Name | Value |
|---|---|
| `ANTHROPIC_API_KEY` | from step 1 (secret) |
| `GITHUB_TOKEN` | from step 2 (secret) |
| `ADMIN_PASSWORD` | the password staff will use, at least 12 characters, ideally a passphrase (secret). Changing it signs everyone out. |
| `ADMIN_CHAT_BUDGET_USD` | optional, spending cap per chat in dollars (default 5) |

Then **Deploys → Trigger deploy** so the function picks them up.

### 4. Create the assistant (one click)

1. Open `/admin`, sign in, and press **Set up assistant**. It creates the assistant in the church's Claude
   account using the key already in Netlify, and shows two values: `ADMIN_AGENT_ID` and `ADMIN_ENVIRONMENT_ID`.
2. Add both in Netlify (same Environment variables page), then **Deploys → Trigger deploy** again.
3. Reload `/admin`. The chat is ready.

Pressing it again never makes a duplicate: it finds the existing assistant by name and updates it.
(Command-line alternative: `ANTHROPIC_API_KEY=... node scripts/admin-setup.mjs`.)

## Changing the assistant later

- Edit `netlify/lib/admin-agent-config.mts` (instructions, model, tools), merge it, then press
  **Update assistant** at the top of the admin page. New chats use the updated version; existing chats keep
  the version they started with.
- Change the staff password: update `ADMIN_PASSWORD` in Netlify and redeploy.
- Every chat is visible in the Claude Console (**Managed Agents → Sessions**) with a full transcript and cost.

## Security notes

- The GitHub token is never placed inside Claude's workspace; Anthropic's git proxy adds it to pushes.
- Claude's workspace can reach only package registries (for `npm ci`), not the wider internet.
- Claude's built-in steps are checked by Anthropic's safety evaluator; anything it isn't sure about pauses and
  appears on the admin page for a person to **Allow** or **Don't allow**.
- The login cookie is HttpOnly, Secure and SameSite=Strict; requests from other sites are rejected.
- There is one shared staff password. Anyone with it can publish changes, so share it only with people who
  should be able to change the website, and change it when someone leaves.
