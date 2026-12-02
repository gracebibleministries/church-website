/**
 * Runs automatically every time Netlify accepts a Contact or Prayer form
 * submission (Netlify calls functions named "submission-created" for this,
 * after its spam filtering). Sends the church a nicely formatted email
 * through Resend (resend.com).
 *
 * Settings in Netlify (Project configuration → Environment variables):
 *   RESEND_API_KEY     Resend API key (secret)
 *   FORM_EMAIL_FROM    sender, e.g.  Grace Bible Website <website@gracebibleministries.org>
 *                      (the domain must be verified in Resend)
 *   FORM_EMAIL_TO      where Contact messages go; several addresses can be comma-separated
 *   PRAYER_EMAIL_TO    optional: where Prayer requests go (defaults to FORM_EMAIL_TO)
 *
 * Until these are set, this does nothing and Netlify's own plain notification
 * email (if turned on) keeps working. Once this is working, turn off Netlify's
 * form notification emails so the church doesn't get two copies.
 */
import { renderFormEmail } from '../lib/form-email.mts';

type SubmissionEvent = { body: string | null };
type Payload = { form_name?: string; data?: Record<string, unknown>; created_at?: string; site_url?: string };

const list = (v: string | undefined) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);

export const handler = async (event: SubmissionEvent) => {
  const { RESEND_API_KEY, FORM_EMAIL_FROM, FORM_EMAIL_TO, PRAYER_EMAIL_TO, URL: SITE_URL } = process.env;
  if (!RESEND_API_KEY || !FORM_EMAIL_FROM || !FORM_EMAIL_TO) {
    console.log('Form email not sent: RESEND_API_KEY, FORM_EMAIL_FROM and FORM_EMAIL_TO are not all set yet.');
    return { statusCode: 200 };
  }

  let payload: Payload;
  try {
    payload = (JSON.parse(event.body ?? '{}') as { payload?: Payload }).payload ?? {};
  } catch {
    console.error('Form email not sent: could not read the submission.');
    return { statusCode: 200 };
  }

  const formName = payload.form_name ?? '';
  const email = renderFormEmail(
    formName,
    payload.data ?? {},
    payload.created_at ? new Date(payload.created_at) : new Date(),
    payload.site_url || SITE_URL || 'https://gracebibleministries.org',
  );
  if (!email) {
    console.log(`No email template for form "${formName}"; skipping.`);
    return { statusCode: 200 };
  }

  const to = list(formName === 'prayer' && PRAYER_EMAIL_TO ? PRAYER_EMAIL_TO : FORM_EMAIL_TO);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FORM_EMAIL_FROM,
      to,
      subject: email.subject,
      html: email.html,
      text: email.text,
      ...(email.replyTo ? { reply_to: email.replyTo } : {}),
    }),
  });
  if (!res.ok) {
    console.error(`Resend refused the "${formName}" email: ${res.status} ${await res.text()}`);
  } else {
    console.log(`Sent "${formName}" email to ${to.length} recipient(s).`);
  }
  // Always 200: the submission itself is already saved in Netlify either way.
  return { statusCode: 200 };
};
