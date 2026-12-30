// Marks the release: writes a name for it, made from the content of every published file, into
// the page and the service worker, and the list of files with their hashes into the latter.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const root = new URL('../public/', import.meta.url), STAMPED = ['index.html', 'sw.js'];
const hash = (data) => createHash('sha256').update(data).digest('hex').slice(0, 16);
export const current = () => STAMPED.map((f) => readFileSync(new URL(f, root), 'utf8'));
export function stamped() {
  const [page, worker] = current().map((s, i) => (i ? s.replace(/const FILES = \{[\s\S]*?\};/, 'const FILES = {};').replace(/const RELEASE = '.*?'/, "const RELEASE = ''") : s.replace(/(name="release" content=").*?"/, '$1"')));
  const files = readdirSync(root, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => /[^/]\.\w+$/.test(f) && !STAMPED.includes(f)).sort()
    .map((f) => [`/${f}`, hash(readFileSync(new URL(f, root)))]);
  const release = hash(JSON.stringify([page, worker, files])), marked = page.replace('name="release" content="', `$&${release}`);
  const lines = [['/', hash(marked)], ...files].map(([path, h]) => `  '${path}': '${h}',`);
  return [marked, worker.replace('const FILES = {', `$&\n${lines.join('\n')}\n`).replace("const RELEASE = '", `$&${release}`)];
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) stamped().forEach((s, i) => writeFileSync(new URL(STAMPED[i], root), s));
