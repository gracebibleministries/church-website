// Lists every piece of content still waiting on the church ("TODO:" values and `placeholder:` notes).
// Run with: npm run placeholders
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const roots = ['src/content', 'src/data', 'src/pages'];
const found = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(md|ts|astro)$/.test(name)) {
      readFileSync(path, 'utf8').split('\n').forEach((line, i) => {
        const m = line.match(/placeholder:\s*"?(.+?)"?\s*$/) || line.match(/(["'`])TODO:\s*(.+?)\1/) || line.match(/<Placeholder note="([^"]+)"/);
        if (m && !line.includes('placeholder: z.') && !line.includes('placeholder,') && !line.includes('data.placeholder')) {
          found.push(`${relative('.', path)}:${i + 1}  ${(m[2] ?? m[1]).trim()}`);
        }
      });
    }
  }
}
roots.forEach(walk);
console.log(found.length ? `${found.length} item(s) still need info from the church:\n\n${found.join('\n')}` : 'No placeholders left. Ready to launch!');
