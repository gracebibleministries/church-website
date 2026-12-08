/**
 * One-time setup (and later updates) for the website assistant on Claude Managed Agents.
 *
 * Creates the agent and its environment in your Claude Console organization and prints the
 * two IDs to add to Netlify. Run it again after editing scripts/admin-agent-prompt.md or the
 * settings below: with ADMIN_AGENT_ID / ADMIN_ENVIRONMENT_ID set, it updates them in place
 * (new chats use the new version) instead of creating duplicates.
 *
 * Usage (from the repository folder):
 *   npm install
 *   ANTHROPIC_API_KEY=... node scripts/admin-setup.mjs
 *   ANTHROPIC_API_KEY=... ADMIN_AGENT_ID=agent_... ADMIN_ENVIRONMENT_ID=env_... node scripts/admin-setup.mjs
 */
import { readFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic();
const system = readFileSync(new URL('./admin-agent-prompt.md', import.meta.url), 'utf8');

const environmentConfig = {
  name: 'Grace Bible website assistant',
  config: {
    type: 'cloud',
    // Only package registries (for `npm ci`). Git pushes go through Anthropic's git proxy.
    networking: { type: 'limited', allow_package_managers: true, allow_mcp_servers: false, allowed_hosts: [] },
  },
};

const agentConfig = {
  name: 'Grace Bible website assistant',
  description: 'Edits gracebibleministries.org content for church staff from the /admin chat.',
  model: { id: 'claude-opus-5-5', effort: 'medium' },
  system,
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

let environmentId = process.env.ADMIN_ENVIRONMENT_ID;
if (environmentId) {
  await client.beta.environments.update(environmentId, environmentConfig);
  console.log(`Updated environment ${environmentId}`);
} else {
  environmentId = (await client.beta.environments.create(environmentConfig)).id;
  console.log(`Created environment ${environmentId}`);
}

let agent;
if (process.env.ADMIN_AGENT_ID) {
  agent = await client.beta.agents.update(process.env.ADMIN_AGENT_ID, agentConfig);
  console.log(`Updated agent ${agent.id} (now version ${agent.version})`);
} else {
  agent = await client.beta.agents.create(agentConfig);
  console.log(`Created agent ${agent.id}`);
}

console.log(`\nAdd these in Netlify → Project configuration → Environment variables:\n`);
console.log(`  ADMIN_AGENT_ID=${agent.id}`);
console.log(`  ADMIN_ENVIRONMENT_ID=${environmentId}\n`);
