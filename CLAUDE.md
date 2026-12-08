# Grace Bible Ministries website — instructions for Claude

This is the website for Grace Bible Ministries, a nondenominational church in Brewster, WA.
The people asking for changes are usually **church staff, not developers**. Keep replies plain,
short, and free of jargon. Never paste code at them unless asked.

## How publishing works

- The site is built with Astro and hosted on Netlify. Every push to `main` goes live in about a minute.
- **Never commit directly to `main`.** Make changes on a new branch, open a pull request, and give the
  person the Netlify **Deploy Preview** link (Netlify posts it on the pull request) so they can check it.
- Only merge when the person says it looks good (e.g. "publish it", "looks good", "merge").
- Run `npm run build` before pushing. If it fails, fix it — never push a failing build.
- When done, tell the person in one or two sentences what changed and give them the preview link.

### If you are the website assistant (the /admin chat)

You can't open or merge pull requests yourself. Push your `admin/...` branch and call the `open_preview`
tool; staff publish from the admin page. Follow your system prompt (`netlify/lib/admin-agent-config.mts`) for
the workflow, and everything below for what to edit and how.

## Where content lives (edit these, not the layout)

| To change… | Edit |
|---|---|
| Address, service times, phone, email, giving/podcast/social links, menu | `src/data/site.ts` |
| Purpose, mission, "What to expect", home page verses | `src/data/ministry.ts` |
| Announcements (home page) | `src/content/announcements/*.md` — one file each |
| Events (weekly or one-time) | `src/content/events/*.md` — one file each |
| Bible studies (current/past) | `src/content/studies/*.md` — one file each |
| Leadership team | `src/content/leadership/*.md`, photos in `src/content/leadership/photos/` |
| About, Statement of Faith, Giving, Kids, Prayer text | `src/content/pages/*.md` |
| Photos used on the home/visit pages | `src/assets/` |
| "Life at Grace" photo section (home page) | drop photos in `src/assets/gallery/` — they appear automatically (first 5, A–Z by file name) |

The fields each file needs are defined (with comments) in `src/content.config.ts`. Copy an existing
file in the same folder as a starting point. File names become web addresses: use lowercase-with-dashes.

### Common requests

- **Add an announcement:** new file in `src/content/announcements/`, with `title`, `date` (today), and
  `expires` (the day after it stops being relevant) so it disappears on its own.
- **Add a one-time event:** new file in `src/content/events/` with `repeats: once`, `date: YYYY-MM-DD`,
  `startTime`, optional `endTime`, and `summary`. Past events drop off automatically when the site is rebuilt.
- **New study series:** set the old study's `status` to `past`, add a new file with `status: current`.
  Only one study should be `current`.
- **Change a service time:** `services` in `src/data/site.ts`. Also check `src/data/ministry.ts`
  ("Come as you are") and `src/content/events/sunday-service.md`, which repeat it.
- **Add photos to the home page:** save them in `src/assets/gallery/` named like `03-easter-2027.jpg`
  (the number sets the order). Only the first five show. Remove old ones to rotate in new ones.
- **Home page text is kept short on purpose.** "What to expect" uses the `short` field in
  `src/data/ministry.ts`; the full `text` appears on the About page. Keep `short` to one sentence.
- **Leader photo:** save it to `src/content/leadership/photos/firstname-lastname.jpg` and set
  `photo: ./photos/firstname-lastname.jpg` in that person's file.

## Placeholders

Values starting with `TODO:` and `placeholder:` notes in frontmatter show a yellow "Needs info" box on the site.
When the church supplies the real information, replace the `TODO:` value / delete the `placeholder:` line.
`npm run placeholders` lists everything still outstanding. The site should have none at launch.

## Rules

- **Doctrine is the church's own wording.** Never rewrite, reword, "improve", or summarize the Statement of Faith
  (`src/content/pages/beliefs.md`), purpose, or mission text unless explicitly asked. Fixing an obvious typo is
  fine only when the person asks for typo fixes.
- Bible quotations: don't change wording or translation unless asked.
- Don't change the design, layout, colors, or code (`src/components`, `src/layouts`, `src/styles`, `src/pages`)
  for a content request. If a request needs a layout change, say so and ask before doing it.
- Don't add new services, tracking scripts, or third-party embeds without asking.
- Don't put personal phone numbers or emails on the site unless the person confirms they're meant to be public.
- Keep `netlify.toml` redirects — they keep old links from the previous website working.
- **Online giving** runs through Stripe: the form on `src/pages/give.astro` posts to
  `netlify/functions/give.mts`, which needs the `STRIPE_SECRET_KEY` environment variable in Netlify.
  Never put a Stripe key in the code or in chat. Don't change the giving function for a content request;
  giving wording lives in `src/content/pages/giving.md`. Donations, receipts, refunds and donor records are
  managed in the Stripe dashboard, not here.
- **Form notification emails** are sent by `netlify/functions/submission-created.mts` through Resend, using the
  template in `netlify/lib/form-email.mts`. Settings live in Netlify environment variables (`RESEND_API_KEY`,
  `FORM_EMAIL_FROM`, `FORM_EMAIL_TO`, optional `PRAYER_EMAIL_TO`). If a form gets a new field, add it to that
  template's field list too, or it won't appear in the email.
- **reCAPTCHA** protects all three forms. Contact and Prayer use Netlify's built-in reCAPTCHA
  (`data-netlify-recaptcha` on the form plus the placeholder `<div data-netlify-recaptcha="true">`, both must stay).
  The Give form shows Google's widget when `SITE_RECAPTCHA_KEY` is set at build time, and `give.mts` verifies it with
  `SITE_RECAPTCHA_SECRET`. Any new form must get the same protection.
- **The website assistant** (`/admin`, `src/pages/admin.astro`, `netlify/functions/admin.mts`,
  `netlify/lib/admin-*.mts`, `scripts/admin-*`) is code, not content: don't change it for a content request.
  Its branches are named `admin/...`; publishing merges only those. Setup and settings: `ADMIN.md`.
- Forms (contact, prayer) are handled by Netlify Forms; the `data-netlify` attributes and hidden
  `form-name` inputs must stay. Submissions are in the Netlify dashboard under Forms.

## Commands

- `npm install` — first time only
- `npm run dev` — local preview at http://localhost:4321
- `npm run build` — type-check and build (must pass before pushing)
- `npm run placeholders` — list content still needed from the church
