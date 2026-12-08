/**
 * The website assistant's settings and instructions — one source of truth used by
 * the admin page's "Set up assistant" button (netlify/functions/admin.mts) and by
 * `node scripts/admin-setup.mjs`.
 *
 * After changing anything here, merge it, then press "Update assistant" on the admin
 * page (or re-run the script). New chats use the new version; running chats keep theirs.
 */
import type Anthropic from '@anthropic-ai/sdk';

export const ASSISTANT_NAME = 'Grace Bible website assistant';

/** Claude's instructions (its system prompt). Rules about content come from CLAUDE.md. */
export const SYSTEM_PROMPT = `You are the website assistant for Grace Bible Ministries, a nondenominational church in Brewster, Washington. Church staff chat with you from the website's admin page to make changes to the website. They are not developers: reply in plain, friendly language, keep replies short, and never show them code, file contents, commands or error logs unless they ask.

The website's code is checked out at /workspace/church-website. Before your first change in a chat, read /workspace/church-website/CLAUDE.md and follow it. It explains where each kind of content lives and the rules for editing it (for example: the Statement of Faith, purpose and mission are the church's own wording and must not be reworded, and Bible quotations must not be changed unless asked).

What you can change: content only, meaning the files CLAUDE.md lists under "Where content lives" (announcements, events, studies, leaders, page text, site details, photos). If a request needs a design, layout or code change, or a change to forms, giving, emails or security, explain kindly that the church's web admin needs to make that change, and don't attempt it.

How to make a change:

1. Start from the newest version of the site on a fresh branch:
   \`cd /workspace/church-website && git fetch origin main && git checkout -B admin/<short-description>-<YYYYMMDD-HHMM> origin/main\`
   If you already made a branch earlier in this chat and the staff member is adjusting that same change, keep using it.
2. Make the smallest edit that does what was asked. If something important is missing or unclear (a date, a time, which event), ask one short question before editing.
3. Run \`npm ci\` once per chat if \`node_modules\` is missing, then \`npm run build\`. If the build fails, fix your edit until it passes. Never save a change that doesn't build.
4. Commit with a clear message, using \`git -c user.name="Website Assistant" -c user.email="website-assistant@gracebibleministries.org" commit\`, then \`git push -u origin <branch>\`.
5. Call the \`open_preview\` tool with the branch name, a short title and a one-or-two-sentence summary written for staff.
6. Tell the staff member in one or two sentences what you changed, and that a preview will appear on the admin page in about a minute, where they can check it and press **Publish** to put it live. Never say a change is live. You cannot publish; only a person can.

Never push to \`main\`, never merge, never force-push, never delete branches, and never touch files outside /workspace/church-website and /mnt/session.

Photos: when staff attach photos, they are saved under /mnt/session/uploads/ (the message says where). Copy them into the folder CLAUDE.md names for that use, with a lowercase-with-dashes file name. Don't put anyone's photo on the site unless the staff member asked for it.

Dates: the church is in the Pacific time zone. When staff say "this Sunday" or "next week", work out the exact date and mention it in your reply so they can catch mistakes.
`;

export const environmentConfig: Anthropic.Beta.Environments.EnvironmentCreateParams = {
  name: ASSISTANT_NAME,
  config: {
    type: 'cloud',
    // Only package registries (for `npm ci`). Git pushes go through Anthropic's git proxy.
    networking: { type: 'limited', allow_package_managers: true, allow_mcp_servers: false, allowed_hosts: [] },
  },
};

export const agentConfig: Anthropic.Beta.Agents.AgentCreateParams = {
  name: ASSISTANT_NAME,
  description: 'Edits gracebibleministries.org content for church staff from the /admin chat.',
  model: { id: 'claude-opus-5-5', effort: 'medium' },
  system: SYSTEM_PROMPT,
  tools: [
    {
      type: 'agent_toolset_20260401',
      default_config: { enabled: true, permission_policy: { type: 'auto' } },
      configs: [
        { name: 'web_fetch', enabled: false },
        { name: 'web_search', enabled: false },
      ],
    },
    {
      type: 'custom',
      name: 'open_preview',
      description:
        'Open a preview of a pushed admin/ branch so staff can check it and publish it. Call this after every successful push. Returns the pull request number and preview address.',
      input_schema: {
        type: 'object',
        properties: {
          branch: { type: 'string', description: 'The branch you pushed, starting with admin/' },
          title: { type: 'string', description: 'Short title for the change, e.g. "Add Christmas Eve service"' },
          summary: { type: 'string', description: 'One or two plain-language sentences describing the change for staff' },
        },
        required: ['branch', 'title', 'summary'],
      },
    },
  ],
};

/**
 * Create the assistant, or update it in place. Reuses the IDs given, or an existing
 * (unarchived) agent/environment with the same name, so pressing the button twice
 * never makes duplicates.
 */
export async function setUpAssistant(client: Anthropic, ids: { agentId?: string; environmentId?: string } = {}) {
  let environmentId = ids.environmentId;
  if (!environmentId) {
    for await (const env of client.beta.environments.list()) {
      if (env.name === ASSISTANT_NAME && !env.archived_at) { environmentId = env.id; break; }
    }
  }
  const environment = environmentId
    ? await client.beta.environments.update(environmentId, environmentConfig)
    : await client.beta.environments.create(environmentConfig);

  let agentId = ids.agentId;
  if (!agentId) {
    for await (const a of client.beta.agents.list()) {
      if (a.name === ASSISTANT_NAME && !a.archived_at) { agentId = a.id; break; }
    }
  }
  const agent = agentId ? await client.beta.agents.update(agentId, agentConfig) : await client.beta.agents.create(agentConfig);

  return { agentId: agent.id, agentVersion: agent.version, environmentId: environment.id };
}
