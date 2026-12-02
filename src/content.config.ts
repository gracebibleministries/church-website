/**
 * Content collections — the structure of each kind of editable content.
 * Each folder in src/content/ is one collection, and every file in it must
 * match the schema below. If a required field is missing or misspelled,
 * the build fails with a message saying which file and field — so a bad
 * edit never reaches the live site.
 *
 * `placeholder` (optional on everything): a note describing what is still
 * needed from the church. While set, the site shows a "Needs info" box.
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const placeholder = z.string().optional();

const announcements = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/announcements' }),
  schema: z.object({
    title: z.string(),
    /** Date posted. Newest shows first. */
    date: z.coerce.date(),
    /** Optional: hide automatically after this date. */
    expires: z.coerce.date().optional(),
    /** Optional button. */
    link: z.object({ label: z.string(), href: z.string() }).optional(),
    placeholder,
  }),
});

const studies = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/studies' }),
  schema: z.object({
    title: z.string(),
    /** Book or topic, e.g. "Philippians". */
    book: z.string(),
    subtitle: z.string().optional(),
    /** current = what we're studying now (featured on the home page). */
    status: z.enum(['current', 'upcoming', 'past']),
    /** One or two sentences for cards and search results. */
    summary: z.string(),
    /** Used for ordering — newest first. */
    startDate: z.coerce.date().optional(),
    placeholder,
  }),
});

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

const events = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/events' }),
  schema: z
    .object({
      title: z.string(),
      /** weekly = repeats every week on `day`; once = a single `date`. */
      repeats: z.enum(['weekly', 'once']),
      day: z.enum(weekdays).optional(),
      date: z.coerce.date().optional(),
      /** Optional last day for a multi-day event (conference, camp). */
      endDate: z.coerce.date().optional(),
      /** e.g. "7:00pm" */
      startTime: z.string(),
      endTime: z.string().optional(),
      /** Who it's for, e.g. "Middle school students". */
      audience: z.string().optional(),
      location: z.string().optional(),
      summary: z.string(),
      placeholder,
    })
    .refine((e) => (e.repeats === 'weekly' ? !!e.day : !!e.date), {
      message: 'Weekly events need a `day`; one-time events need a `date` (YYYY-MM-DD).',
    }),
});

const leadership = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/leadership' }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      role: z.string(),
      /** Lower numbers show first. */
      order: z.number().default(100),
      /** Photo next to this file, e.g. ./photos/jane-doe.jpg */
      photo: image().optional(),
      email: z.string().optional(),
      placeholder,
    }),
});

/** Long-form text sections used on pages (About, Beliefs, Give, Kids…). */
const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    placeholder,
  }),
});

export const collections = { announcements, studies, events, leadership, pages };
