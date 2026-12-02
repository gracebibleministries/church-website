/**
 * Online giving — creates a Stripe Checkout page for a one-time or monthly gift.
 *
 * The Give page form posts here (POST /api/give) with:
 *   amount     dollars, e.g. "50" or "25.50"
 *   frequency  "once" or "monthly"
 * and the donor is redirected to Stripe's secure payment page.
 *
 * Needs one setting in Netlify (Project configuration → Environment variables):
 *   STRIPE_SECRET_KEY  a Stripe *restricted* key (rk_live_...) — never put it in the code.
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

export default async (req: Request) => {
  const origin = new URL(req.url).origin;
  if (req.method !== 'POST') return Response.redirect(new URL('/give/', origin).toString(), 303);

  const gift = parseGift(await req.formData());
  if ('error' in gift) return backToGive(origin, gift.error);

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
