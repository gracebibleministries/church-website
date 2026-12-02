/**
 * Online giving — creates a Stripe Checkout page for a one-time or monthly gift.
 *
 * The Give page form posts here (POST /api/give) with:
 *   amount     dollars, e.g. "50" or "25.50"
 *   frequency  "once" or "monthly"
 * and the donor is redirected to Stripe's secure payment page.
 *
 * Settings in Netlify (Project configuration → Environment variables):
 *   STRIPE_SECRET_KEY     a Stripe *restricted* key (rk_live_...) — never put it in the code.
 *   SITE_RECAPTCHA_KEY    Google reCAPTCHA v2 site key (shown on the Give page; also used by Netlify Forms)
 *   SITE_RECAPTCHA_SECRET Google reCAPTCHA v2 secret key (checked here; also used by Netlify Forms)
 *
 * No card details ever touch this site; Stripe handles payment and emails the receipt.
 */
import Stripe from 'stripe';

export const config = { path: '/api/give' };

const MIN_DOLLARS = 1;
const MAX_DOLLARS = 50_000;
const DONATION_NAME = 'Gift to Grace Bible Ministries';

export type GiftRequest = { cents: number; frequency: 'once' | 'monthly' };

/** Parse and validate the form fields. Returns an error message for the donor, or the gift. */
export function parseGift(form: FormData): GiftRequest | { error: string } {
  const raw = String(form.get('amount') ?? '').replace(/[$,\s]/g, '');
  const frequency = form.get('frequency') === 'monthly' ? 'monthly' : 'once';
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return { error: 'Please enter a gift amount, like 50 or 25.50.' };
  const dollars = Number(raw);
  if (dollars < MIN_DOLLARS) return { error: `The smallest gift we can accept online is $${MIN_DOLLARS}.` };
  if (dollars > MAX_DOLLARS)
    return { error: `For gifts over $${MAX_DOLLARS.toLocaleString('en-US')}, please contact the church office.` };
  return { cents: Math.round(dollars * 100), frequency };
}

/** Redirect back to the Give page with a message the page shows to the donor. */
function backToGive(origin: string, message: string) {
  const url = new URL('/give/', origin);
  url.searchParams.set('error', message);
  url.hash = 'give-online';
  return Response.redirect(url.toString(), 303);
}

/**
 * Check the Google reCAPTCHA ("I'm not a robot") answer with Google.
 * Uses SITE_RECAPTCHA_SECRET — the same key pair Netlify uses for the Contact and Prayer forms.
 * Returns true when the check passes, or when no secret is configured (captcha not set up yet).
 */
export async function passesCaptcha(token: string, ip: string | null): Promise<boolean> {
  const secret = process.env.SITE_RECAPTCHA_SECRET;
  if (!secret) {
    console.warn('SITE_RECAPTCHA_SECRET is not set; the Give form is not protected by reCAPTCHA.');
    return true;
  }
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set('remoteip', ip);
    const res = await fetch('https://www.google.com/recaptcha/api/siteverify', { method: 'POST', body });
    const result = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (!result.success) console.warn('reCAPTCHA check failed:', result['error-codes']?.join(', '));
    return result.success === true;
  } catch (err) {
    console.error('Could not reach Google reCAPTCHA:', err instanceof Error ? err.message : err);
    return false;
  }
}

export default async (req: Request) => {
  const origin = new URL(req.url).origin;
  if (req.method !== 'POST') return Response.redirect(new URL('/give/', origin).toString(), 303);

  const form = await req.formData();
  const gift = parseGift(form);
  if ('error' in gift) return backToGive(origin, gift.error);

  const ip = req.headers.get('x-nf-client-connection-ip');
  if (!(await passesCaptcha(String(form.get('g-recaptcha-response') ?? ''), ip))) {
    return backToGive(origin, 'Please check the “I’m not a robot” box, then try again.');
  }

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    console.error('STRIPE_SECRET_KEY is not set in Netlify environment variables.');
    return backToGive(origin, 'Online giving is not available right now. Please try again later or give by check.');
  }

  const stripe = new Stripe(key);
  const monthly = gift.frequency === 'monthly';

  try {
    const session = await stripe.checkout.sessions.create({
      mode: monthly ? 'subscription' : 'payment',
      submit_type: monthly ? 'subscribe' : 'donate',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: gift.cents,
            product_data: { name: monthly ? 'Monthly gift to Grace Bible Ministries' : DONATION_NAME },
            ...(monthly ? { recurring: { interval: 'month' as const } } : {}),
          },
        },
      ],
      // Name and address are needed for year-end giving records.
      billing_address_collection: 'required',
      // Subscriptions always create a donor record; do the same for one-time gifts.
      ...(monthly ? {} : { customer_creation: 'always' as const }),
      metadata: { source: 'website', frequency: gift.frequency },
      success_url: `${origin}/give/thank-you/`,
      cancel_url: `${origin}/give/#give-online`,
    });
    if (!session.url) throw new Error('Stripe did not return a checkout URL');
    return Response.redirect(session.url, 303);
  } catch (err) {
    console.error('Stripe checkout failed:', err instanceof Error ? err.message : err);
    return backToGive(origin, 'Something went wrong starting your gift. Please try again in a moment.');
  }
};
