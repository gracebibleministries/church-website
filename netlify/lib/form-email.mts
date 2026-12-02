/**
 * Builds the nicely formatted email the church receives for each Contact or
 * Prayer form submission. Used by netlify/functions/submission-created.mts.
 *
 * Email clients are picky, so this uses simple tables and inline styles.
 * Everything a visitor typed is escaped before it goes into the HTML.
 */

type Field = { key: string; label: string; long?: boolean; link?: 'email' | 'tel' };

const FORMS: Record<string, { title: string; subject: (d: Record<string, string>) => string; fields: Field[]; intro: string }> = {
  contact: {
    title: 'New message from the website',
    intro: 'Someone sent a message using the Contact form on the Plan Your Visit page.',
    subject: (d) => `Website message from ${d.name || 'a visitor'}`,
    fields: [
      { key: 'name', label: 'Name' },
      { key: 'email', label: 'Email', link: 'email' },
      { key: 'phone', label: 'Phone', link: 'tel' },
      { key: 'message', label: 'Message', long: true },
    ],
  },
  prayer: {
    title: 'New prayer request',
    intro: 'Someone shared a prayer request using the website.',
    subject: (d) => `Prayer request${d.name ? ` from ${d.name}` : ''}`,
    fields: [
      { key: 'name', label: 'Name' },
      { key: 'email', label: 'Email', link: 'email' },
      { key: 'request', label: 'Prayer request', long: true },
    ],
  },
};

const C = {
  teal: '#00607d',
  tealDark: '#003f53',
  tealLight: '#dcecf1',
  olive: '#6f7d1f',
  ink: '#1e2629',
  soft: '#414f53',
  muted: '#66757a',
  line: '#ece4d5',
  cream: '#f6f1e8',
};
const FONT = "'PT Sans', Arial, Helvetica, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const isEmail = (v: string) => /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(v);

function valueHtml(field: Field, raw: string): string {
  const safe = escapeHtml(raw);
  if (field.link === 'email' && isEmail(raw)) return `<a href="mailto:${safe}" style="color:${C.teal};">${safe}</a>`;
  if (field.link === 'tel') return `<a href="tel:${escapeHtml(raw.replace(/[^\d+]/g, ''))}" style="color:${C.teal};">${safe}</a>`;
  return safe.replace(/\r?\n/g, '<br>');
}

export type RenderedEmail = { subject: string; html: string; text: string; replyTo?: string };

export function renderFormEmail(
  formName: string,
  data: Record<string, unknown>,
  submittedAt: Date,
  siteUrl: string,
): RenderedEmail | null {
  const form = FORMS[formName];
  if (!form) return null;

  const d: Record<string, string> = {};
  for (const [k, v] of Object.entries(data)) d[k] = typeof v === 'string' ? v.trim() : '';

  const when = submittedAt.toLocaleString('en-US', {
    timeZone: 'America/Los_Angeles',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  const replyTo = isEmail(d.email ?? '') ? d.email : undefined;
  const shareOk = formName === 'prayer' ? d['share-with-congregation'] === 'yes' : undefined;

  const rows = form.fields
    .filter((f) => d[f.key])
    .map((f) =>
      f.long
        ? `<tr><td style="padding:18px 0 0;">
             <div style="font:700 12px/1.4 ${FONT};letter-spacing:.08em;text-transform:uppercase;color:${C.muted};margin-bottom:8px;">${f.label}</div>
             <div style="background:${C.cream};border-left:4px solid ${C.teal};border-radius:0 8px 8px 0;padding:16px 18px;font:17px/1.6 ${FONT};color:${C.ink};">${valueHtml(f, d[f.key])}</div>
           </td></tr>`
        : `<tr><td style="padding:10px 0;border-bottom:1px solid ${C.line};">
             <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
               <td width="110" valign="top" style="font:700 12px/1.9 ${FONT};letter-spacing:.08em;text-transform:uppercase;color:${C.muted};">${f.label}</td>
               <td valign="top" style="font:17px/1.5 ${FONT};color:${C.ink};">${valueHtml(f, d[f.key])}</td>
             </tr></table>
           </td></tr>`,
    )
    .join('');

  const shareBadge =
    shareOk === undefined
      ? ''
      : `<tr><td style="padding:18px 0 0;">
           <span style="display:inline-block;padding:7px 14px;border-radius:999px;font:700 14px/1.2 ${FONT};${
             shareOk ? `background:#eef2d8;color:${C.olive};` : `background:#fdecea;color:#8a2c20;`
           }">${shareOk ? '✓ OK to share with the congregation' : 'Private — please do not share with the congregation'}</span>
         </td></tr>`;

  const button = replyTo
    ? `<tr><td style="padding:28px 0 4px;">
         <a href="mailto:${escapeHtml(replyTo)}" style="display:inline-block;background:${C.teal};color:#ffffff;text-decoration:none;font:700 16px/1 ${FONT};padding:14px 26px;border-radius:999px;">Reply to ${escapeHtml(d.name || replyTo)}</a>
       </td></tr>`
    : '';

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(form.title)}</title></head>
<body style="margin:0;padding:0;background:${C.cream};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.cream};"><tr><td align="center" style="padding:28px 14px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid ${C.line};">
    <tr><td style="background:${C.tealDark};padding:22px 30px;">
      <div style="font:700 12px/1.4 ${FONT};letter-spacing:.14em;text-transform:uppercase;color:#9eaf3a;">Grace Bible Ministries</div>
      <div style="font:26px/1.25 ${SERIF};color:#ffffff;margin-top:6px;">${escapeHtml(form.title)}</div>
    </td></tr>
    <tr><td style="padding:24px 30px 30px;">
      <p style="margin:0 0 6px;font:16px/1.5 ${FONT};color:${C.soft};">${form.intro}</p>
      <p style="margin:0 0 10px;font:14px/1.5 ${FONT};color:${C.muted};">${escapeHtml(when)}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}${shareBadge}${button}</table>
    </td></tr>
    <tr><td style="background:${C.cream};padding:16px 30px;font:13px/1.5 ${FONT};color:${C.muted};">
      Sent automatically from the ${formName === 'prayer' ? 'Prayer Request' : 'Contact'} form on
      <a href="${escapeHtml(siteUrl)}" style="color:${C.teal};">${escapeHtml(siteUrl.replace(/^https?:\/\//, ''))}</a>.
      ${replyTo ? 'Replying to this email goes straight to the person who sent it.' : 'No email address was given, so this can’t be replied to directly.'}
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  const text = [
    `${form.title.toUpperCase()}`,
    when,
    '',
    ...form.fields.filter((f) => d[f.key]).map((f) => (f.long ? `${f.label}:\n${d[f.key]}\n` : `${f.label}: ${d[f.key]}`)),
    ...(shareOk === undefined ? [] : ['', shareOk ? 'OK to share with the congregation.' : 'Private: please do not share with the congregation.']),
    '',
    `Sent from the website: ${siteUrl}`,
  ].join('\n');

  return { subject: form.subject(d), html, text, replyTo };
}
