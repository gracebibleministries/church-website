/**
 * Command-line alternative to the "Set up assistant" button on the /admin page.
 * Creates (or updates) the website assistant on Claude Managed Agents and prints the
 * two IDs to add in Netlify. Settings and instructions: netlify/lib/admin-agent-config.mts.
 *
 * Usage (Node 22.23+, from the repository folder):
 *   npm install
 *   ANTHROPIC_API_KEY=... node scripts/admin-setup.mjs
 *   ANTHROPIC_API_KEY=... ADMIN_AGENT_ID=agent_... ADMIN_ENVIRONMENT_ID=env_... node scripts/admin-setup.mjs
 */
import Anthropic from '@anthropic-ai/sdk';
import { setUpAssistant } from '../netlify/lib/admin-agent-config.mts';

const ids = await setUpAssistant(new Anthropic(), {
  agentId: process.env.ADMIN_AGENT_ID,
  environmentId: process.env.ADMIN_ENVIRONMENT_ID,
});
console.log(`Assistant ready (version ${ids.agentVersion}).\n\nAdd these in Netlify → Project configuration → Environment variables:\n`);
console.log(`  ADMIN_AGENT_ID=${ids.agentId}`);
console.log(`  ADMIN_ENVIRONMENT_ID=${ids.environmentId}\n`);
