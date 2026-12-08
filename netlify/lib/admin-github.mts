/**
 * GitHub helpers for the website assistant: open a pull request for the
 * assistant's branch (which gives a Netlify preview), check the preview,
 * and publish (merge) or discard it when a person clicks the button.
 *
 * Netlify environment variables:
 *   GITHUB_TOKEN   fine-grained token for gracebibleministries/church-website with
 *                  Contents: read & write, Pull requests: read & write, Commit statuses: read
 *   GITHUB_REPO    optional, defaults to gracebibleministries/church-website
 */

export const BRANCH_PREFIX = 'admin/';
const repo = () => process.env.GITHUB_REPO || 'gracebibleministries/church-website';

async function gh<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN is not set in Netlify.');
  const res = await fetch(`https://api.github.com/repos/${repo()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'church-website-admin',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (!res.ok) throw new Error(`GitHub ${init.method ?? 'GET'} ${path} failed: ${res.status} ${await res.text()}`);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

type PR = { number: number; html_url: string; state: string; merged: boolean; head: { ref: string; sha: string }; title: string };

/** Netlify's preview address for a pull request. */
export function previewUrl(prNumber: number): string | null {
  const site = process.env.SITE_NAME;
  return site ? `https://deploy-preview-${prNumber}--${site}.netlify.app` : null;
}

/** Open a pull request for an assistant branch, or return the one already open. */
export async function openPreview(branch: string, title: string, summary: string) {
  if (!branch.startsWith(BRANCH_PREFIX) || !/^[\w./-]+$/.test(branch)) {
    throw new Error(`Branch must start with "${BRANCH_PREFIX}" and contain only letters, numbers, dashes, dots or slashes.`);
  }
  await gh(`/branches/${encodeURIComponent(branch)}`); // throws if it wasn't pushed
  const owner = repo().split('/')[0];
  const existing = await gh<PR[]>(`/pulls?state=open&head=${encodeURIComponent(`${owner}:${branch}`)}`);
  const pr =
    existing[0] ??
    (await gh<PR>('/pulls', {
      method: 'POST',
      body: JSON.stringify({
        title: title.slice(0, 120),
        head: branch,
        base: 'main',
        body: `${summary}\n\n_Requested through the website assistant (/admin). Publish it from there, or merge here._`,
      }),
    }));
  return { number: pr.number, url: pr.html_url, preview: previewUrl(pr.number) };
}

export async function getPr(prNumber: number) {
  const pr = await gh<PR & { mergeable: boolean | null }>(`/pulls/${prNumber}`);
  if (!pr.head.ref.startsWith(BRANCH_PREFIX)) throw new Error('That change was not made by the website assistant.');
  return pr;
}

/** State of the Netlify preview build for a pull request. */
export async function previewState(prNumber: number) {
  const pr = await getPr(prNumber);
  const status = await gh<{ statuses: { context: string; state: string }[] }>(`/commits/${pr.head.sha}/status`);
  const netlify = status.statuses.find((s) => s.context.includes('deploy-preview'));
  return {
    number: pr.number,
    title: pr.title,
    state: pr.merged ? 'published' : pr.state === 'closed' ? 'discarded' : (netlify?.state ?? 'pending'), // pending | success | failure | error
    preview: previewUrl(pr.number),
    url: pr.html_url,
  };
}

/** Merge an assistant pull request into main (goes live). Only when its preview built. */
export async function publish(prNumber: number) {
  const state = await previewState(prNumber);
  if (state.state !== 'success') throw new Error('The preview has not finished building successfully yet.');
  const pr = await getPr(prNumber);
  await gh(`/pulls/${prNumber}/merge`, {
    method: 'PUT',
    body: JSON.stringify({ merge_method: 'squash', sha: pr.head.sha, commit_title: `${pr.title} (#${prNumber})` }),
  });
  await gh(`/git/refs/heads/${pr.head.ref}`, { method: 'DELETE' }).catch(() => {});
}

/** Close an assistant pull request without publishing it. */
export async function discard(prNumber: number) {
  const pr = await getPr(prNumber);
  await gh(`/pulls/${prNumber}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed' }) });
  await gh(`/git/refs/heads/${pr.head.ref}`, { method: 'DELETE' }).catch(() => {});
}
