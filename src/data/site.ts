/**
 * SITE SETTINGS — the one place for church-wide details.
 *
 * Address, service times, phone, email and outside links live here and are
 * used across the whole site (header, footer, Visit page, Give page, etc.).
 * Change a value here and it updates everywhere.
 *
 * Anything that still needs an answer from the church starts with "TODO:".
 * Those show up on the site as a highlighted "Needs info" box, and
 * `npm run placeholders` lists them all. Replace the whole string
 * (including "TODO:") with the real value.
 */

export const site = {
  name: 'Grace Bible Ministries',
  shortName: 'Grace Bible',
  tagline: 'Finding strength in the Lord',
  description:
    'Grace Bible Ministries is a nondenominational church in Brewster, Washington, teaching the Word of God verse by verse. Join us Sundays at 9:30am.',
  founded: 2021,

  address: {
    street: '1113 W. Indian Ave',
    city: 'Brewster',
    state: 'WA',
    zip: '98812',
  },

  // The current site lists two different PO boxes (684 on the giving page, 164 on the contact page).
  mailingAddress: 'TODO: Confirm the mailing PO Box — the old site lists both PO Box 684 and PO Box 164 (Brewster, WA 98812)',

  phone: 'TODO: Main church phone number',
  email: 'TODO: Church email address for the public (e.g. office@gracebibleministries.org)',

  services: [
    { name: 'Sunday Worship & Bible Teaching', day: 'Sunday', time: '9:30 – 11:30am' },
  ],

  links: {
    // Online giving runs through Stripe (form on the Give page → netlify/functions/give.mts).
    // Donors use this Stripe customer portal link to change or cancel a monthly gift.
    // In Stripe: Settings → Billing → Customer portal → activate the "login link" and paste it here.
    manageGiving: 'TODO: Stripe customer portal login link (so monthly donors can change or cancel)',
    spotify: 'https://open.spotify.com/show/38eQvvRbjo22amCd167RkF',
    spotifyShowId: '38eQvvRbjo22amCd167RkF',
    applePodcasts: 'https://podcasts.apple.com/us/podcast/grace-bible-church/id6820712707',
    instagram: 'https://www.instagram.com/grace_bible.church/',
    facebook: 'TODO: Link to the church Facebook page (or remove)',
    maps: 'https://www.google.com/maps/search/?api=1&query=1113+W+Indian+Ave+Brewster+WA+98812',
  },

  // Main navigation. Order here = order in the menu.
  nav: [
    { label: 'About', href: '/about/' },
    { label: 'Beliefs', href: '/beliefs/' },
    { label: 'Studies', href: '/studies/' },
    { label: 'Sermons', href: '/sermons/' },
    { label: 'Events', href: '/events/' },
    { label: 'Kids', href: '/kids/' },
    { label: 'Give', href: '/give/' },
  ],
} as const;

export const fullAddress = `${site.address.street}, ${site.address.city}, ${site.address.state} ${site.address.zip}`;

/** True when a value is still a placeholder waiting on the church. */
export function isTodo(value: unknown): boolean {
  return typeof value === 'string' && value.startsWith('TODO:');
}

/** The human-readable part of a TODO value. */
export function todoText(value: string): string {
  return value.replace(/^TODO:\s*/, '');
}
