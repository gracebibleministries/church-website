/**
 * Website assistant backend — everything under /api/admin/*.
 *
 * The chat runs on Claude Managed Agents: Anthropic hosts the agent and gives
 * each chat its own workspace with a copy of this repository, where Claude
 * edits files, runs `npm run build`, and pushes an `admin/...` branch. This
 * function only does short requests (start a chat, send a message, read new
 * events, publish), so it fits within Netlify's function time limits.
 *
 * Netlify environment variables (see ADMIN.md for the full setup):
 *   ANTHROPIC_API_KEY      Claude API key
 *   ADMIN_AGENT_ID         from the "Set up assistant" button (or scripts/admin-setup.mjs)
 *   ADMIN_ENVIRONMENT_ID   from the "Set up assistant" button (or scripts/admin-setup.mjs)
 *   GITHUB_TOKEN           see netlify/lib/admin-github.mts
 *   ADMIN_PASSWORD         staff sign-in password, see netlify/lib/admin-auth.mts
 *   ADMIN_CHAT_BUDGET_USD  optional spending cap per chat (default 5)
 */
import Anthropic, { toFile } from '@anthropic-ai/sdk';
import { isSignedIn, loginCookie, logoutCookie, passwordMatches, sameSiteJson } from '../lib/admin-auth.mts';
import { discard, openPreview, previewState, publish } from '../lib/admin-github.mts';
import { setUpAssistant } from '../lib/admin-agent-config.mts';

export const config = { path: '/api/admin/*' };

type Ev = Anthropic.Beta.Sessions.BetaManagedAgentsSessionEvent;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  });

const repoUrl = () => `https://github.com/${process.env.GITHUB_REPO || 'gracebibleministries/church-website'}`;

function client() {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not set in Netlify.');
  return new Anthropic();
}

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set in Netlify.`);
  return v;
}

/** Read every event in a session, oldest first. */
async function allEvents(c: Anthropic, sessionId: string): Promise<Ev[]> {
  const out: Ev[] = [];
  for await (const ev of c.beta.sessions.events.list(sessionId, { order: 'asc' })) out.push(ev);
  return out;
}

/** Plain-language description of what the agent is doing, for the activity line. */
function describeTool(name: string, input: Record<string, unknown>): string {
  const cmd = String(input.command ?? '');
  const file = String(input.file_path ?? input.path ?? '').replace(/^\/workspace\/[^/]+\//, '');
  if (name === 'bash') {
    if (/npm (ci|install)/.test(cmd)) return 'Getting the site ready…';
    if (/npm run build|astro (check|build)/.test(cmd)) return 'Checking that the site still builds…';
    if (/git push/.test(cmd)) return 'Saving the changes…';
    if (/git (commit|add)/.test(cmd)) return 'Preparing the changes…';
    if (/git (checkout|switch|fetch|pull)/.test(cmd)) return 'Getting the latest version of the site…';
    return 'Working on the site…';
  }
  if (name === 'edit' || name === 'write') return file ? `Editing ${file}` : 'Editing a file…';
  if (name === 'read' || name === 'glob' || name === 'grep') return 'Looking through the site’s files…';
  return 'Working…';
}

/** Run any custom tool calls the agent is waiting on (only `open_preview`). */
async function settleCustomTools(c: Anthropic, sessionId: string, events: Ev[]) {
  const answered = new Set(
    events.flatMap((e) => (e.type === 'user.custom_tool_result' ? [e.custom_tool_use_id] : [])),
  );
  for (const e of events) {
    if (e.type !== 'agent.custom_tool_use' || answered.has(e.id)) continue;
    let text: string;
    let isError = false;
    try {
      if (e.name !== 'open_preview') throw new Error(`Unknown tool ${e.name}`);
      const input = e.input as { branch?: string; title?: string; summary?: string };
      const pr = await openPreview(String(input.branch ?? ''), String(input.title ?? 'Website update'), String(input.summary ?? ''));
      text = `Preview opened as pull request #${pr.number}. ${pr.preview ? `It will be at ${pr.preview} in about a minute.` : ''} The staff member can now check it and press Publish in the admin page. Do not merge it yourself.`;
    } catch (err) {
      isError = true;
      text = `Could not open the preview: ${err instanceof Error ? err.message : String(err)}`;
    }
    try {
      await c.beta.sessions.events.send(sessionId, {
        events: [{ type: 'user.custom_tool_result', custom_tool_use_id: e.id, content: [{ type: 'text', text }], is_error: isError }],
      });
    } catch (err) {
      // Another poll answered it first (openPreview is idempotent, so nothing is duplicated).
      if (!(err instanceof Anthropic.BadRequestError)) throw err;
    }
  }
}

/** Turn raw session events into what the chat screen needs. */
function view(events: Ev[]) {
  const confirmed = new Set(events.flatMap((e) => (e.type === 'user.tool_confirmation' ? [e.tool_use_id] : [])));
  const messages: { id: string; role: 'user' | 'assistant'; text: string; images?: number }[] = [];
  const approvals: { id: string; description: string }[] = [];
  const previews = new Set<number>();
  let activity = '';
  let error = '';
  let cost: string | null = null;

  for (const e of events) {
    switch (e.type) {
      case 'user.message': {
        const text = e.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n');
        const images = e.content.filter((b) => b.type === 'image').length;
        messages.push({ id: e.id, role: 'user', text: text.replace(/\n*\[Attached photos?:[\s\S]*$/, ''), images });
        activity = 'Reading your request…';
        error = '';
        break;
      }
      case 'agent.message':
        messages.push({ id: e.id, role: 'assistant', text: e.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n') });
        break;
      case 'agent.tool_use':
        activity = describeTool(e.name, e.input as Record<string, unknown>);
        if (e.evaluated_permission === 'ask' && !confirmed.has(e.id)) {
          approvals.push({ id: e.id, description: `${activity} (${e.name}: ${JSON.stringify(e.input).slice(0, 300)})` });
        }
        break;
      case 'agent.custom_tool_use':
        activity = 'Opening a preview…';
        break;
      case 'user.custom_tool_result': {
        const m = e.content?.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('').match(/pull request #(\d+)/);
        if (m) previews.add(Number(m[1]));
        break;
      }
      case 'session.error':
        error = 'Something went wrong on Claude’s side. Try sending your message again.';
        break;
      case 'session.usage': {
        const u = (e as unknown as { usage?: { list_cost?: { amount?: string } } }).usage;
        if (u?.list_cost?.amount) cost = (Number(u.list_cost.amount) / 100).toFixed(2);
        break;
      }
    }
  }
  return { messages, approvals, previews: [...previews], activity, error, cost };
}

async function body<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

export default async (req: Request) => {
  const route = new URL(req.url).pathname.replace(/^\/api\/admin\/?/, '').replace(/\/$/, '');
  try {
    if (!sameSiteJson(req)) return json({ error: 'Bad request.' }, 400);

    // ---- Sign in / out ----
    if (route === 'login' && req.method === 'POST') {
      const { password } = await body<{ password?: string }>(req);
      if (!password || !passwordMatches(password)) {
        await new Promise((r) => setTimeout(r, 1200)); // slow down guessing
        return json({ error: 'That password isn’t right.' }, 401);
      }
      return json({ ok: true }, 200, { 'Set-Cookie': loginCookie() });
    }
    if (route === 'logout' && req.method === 'POST') return json({ ok: true }, 200, { 'Set-Cookie': logoutCookie() });
    if (route === 'me') return json({ signedIn: isSignedIn(req) });

    if (!isSignedIn(req)) return json({ error: 'Please sign in again.' }, 401);

    // ---- Setup: what's missing, and the one-time "Set up assistant" button ----
    if (route === 'setup-status' && req.method === 'GET') {
      const missing = ['ANTHROPIC_API_KEY', 'GITHUB_TOKEN', 'ADMIN_AGENT_ID', 'ADMIN_ENVIRONMENT_ID'].filter((k) => !process.env[k]);
      return json({ ready: missing.length === 0, missing });
    }
    if (route === 'setup' && req.method === 'POST') {
      const ids = await setUpAssistant(client(), {
        agentId: process.env.ADMIN_AGENT_ID,
        environmentId: process.env.ADMIN_ENVIRONMENT_ID,
      });
      return json(ids);
    }

    const c = client();

    // ---- Start a new chat ----
    if (route === 'chat' && req.method === 'POST') {
      const dollars = Math.max(1, Math.min(100, Number(process.env.ADMIN_CHAT_BUDGET_USD || 5)));
      const session = await c.beta.sessions.create({
        agent: need('ADMIN_AGENT_ID'),
        environment_id: need('ADMIN_ENVIRONMENT_ID'),
        title: `Website chat ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
        budget: { type: 'limit', max_list_cost: { amount: String(Math.round(dollars * 100)), currency: 'USD' } },
        resources: [
          {
            type: 'github_repository',
            url: repoUrl(),
            authorization_token: need('GITHUB_TOKEN'),
            mount_path: '/workspace/church-website',
            checkout: { type: 'branch', name: 'main' },
          },
        ],
      });
      return json({ sessionId: session.id });
    }

    // ---- Send a message (with optional photos) ----
    if (route === 'message' && req.method === 'POST') {
      const { sessionId, text, images = [] } = await body<{
        sessionId?: string;
        text?: string;
        images?: { name: string; type: string; data: string }[];
      }>(req);
      if (!sessionId || !text?.trim()) return json({ error: 'Type a message first.' }, 400);
      if (images.length > 5) return json({ error: 'Please attach up to 5 photos at a time.' }, 400);

      const content: Anthropic.Beta.Sessions.BetaManagedAgentsUserMessageEventParams['content'] = [];
      const paths: string[] = [];
      for (const img of images) {
        if (!/^image\/(jpeg|png|webp)$/.test(img.type)) return json({ error: 'Photos must be JPG, PNG or WebP.' }, 400);
        const safe = img.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '') || 'photo.jpg';
        const file = await c.files.upload({ file: await toFile(Buffer.from(img.data, 'base64'), safe, { type: img.type }) });
        await c.beta.sessions.resources.add(sessionId, { type: 'file', file_id: file.id, mount_path: `/${safe}` });
        content.push({ type: 'image', source: { type: 'file', file_id: file.id } });
        paths.push(`/mnt/session/uploads/${safe}`);
      }
      content.push({
        type: 'text',
        text: paths.length ? `${text.trim()}\n\n[Attached photos: ${paths.join(', ')}]` : text.trim(),
      });
      await c.beta.sessions.events.send(sessionId, { events: [{ type: 'user.message', content }] });
      return json({ ok: true });
    }

    // ---- Read the chat (and answer any waiting tool calls) ----
    if (route === 'events' && req.method === 'GET') {
      const sessionId = new URL(req.url).searchParams.get('sessionId');
      if (!sessionId) return json({ error: 'Missing chat.' }, 400);
      let events = await allEvents(c, sessionId);
      if (events.some((e) => e.type === 'agent.custom_tool_use')) {
        const before = events.length;
        await settleCustomTools(c, sessionId, events);
        if (before) events = await allEvents(c, sessionId);
      }
      const session = await c.beta.sessions.retrieve(sessionId);
      const v = view(events);
      const idle = session.status === 'idle' || session.status === 'terminated';
      const budgetHit = events.some(
        (e) => e.type === 'session.status_idle' && (e as { stop_reason?: { type?: string } }).stop_reason?.type === 'budget_reached',
      );
      return json({
        ...v,
        status: session.status,
        working: !idle || v.approvals.length > 0,
        activity: idle ? '' : v.activity,
        error: budgetHit ? 'This chat reached its spending limit. Start a new chat to keep going.' : v.error,
      });
    }

    // ---- Approve or deny a step Claude paused on ----
    if (route === 'confirm' && req.method === 'POST') {
      const { sessionId, toolUseId, allow } = await body<{ sessionId?: string; toolUseId?: string; allow?: boolean }>(req);
      if (!sessionId || !toolUseId) return json({ error: 'Missing details.' }, 400);
      await c.beta.sessions.events.send(sessionId, {
        events: [
          allow
            ? { type: 'user.tool_confirmation', tool_use_id: toolUseId, result: 'allow' }
            : { type: 'user.tool_confirmation', tool_use_id: toolUseId, result: 'deny', deny_message: 'The staff member said no to this step.' },
        ],
      });
      return json({ ok: true });
    }

    // ---- Stop Claude mid-task ----
    if (route === 'stop' && req.method === 'POST') {
      const { sessionId } = await body<{ sessionId?: string }>(req);
      if (!sessionId) return json({ error: 'Missing chat.' }, 400);
      await c.beta.sessions.events.send(sessionId, { events: [{ type: 'user.interrupt' }] });
      return json({ ok: true });
    }

    // ---- Previews: status, publish, discard ----
    const pr = route.match(/^preview\/(\d+)(?:\/(publish|discard))?$/);
    if (pr) {
      const n = Number(pr[1]);
      if (!pr[2] && req.method === 'GET') return json(await previewState(n));
      if (pr[2] === 'publish' && req.method === 'POST') {
        await publish(n);
        return json({ ok: true });
      }
      if (pr[2] === 'discard' && req.method === 'POST') {
        await discard(n);
        return json({ ok: true });
      }
    }

    return json({ error: 'Not found.' }, 404);
  } catch (err) {
    console.error(`admin ${route}:`, err);
    const message =
      err instanceof Anthropic.APIError
        ? `Claude service error (${err.status}). Try again in a moment.`
        : err instanceof Error
          ? err.message
          : 'Something went wrong.';
    return json({ error: message }, 500);
  }
};
