import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [source, staging] = process.argv.slice(2);
const script = 'demo/adyen-platform-experience-web-demo.js';
const stylesheet = 'adyen-platform-experience-web.css';
const entry = readFileSync(join(source, script), 'utf8');
const digest = (algorithm, content) => createHash(algorithm).update(content).digest('base64');

// Stage only the chunks referenced by this entry, not stale files or the demo build's partial CSS.
const chunks = new Set(entry.match(/chunks\/[\w-]+\.js/g));
if (!chunks.size) throw new Error('Missing demo chunks');
// The entry embeds a JSON string. Verify each path/hash pair, not just the set of hashes.
const manifest = entry.replaceAll('\\"', '"');
mkdirSync(join(staging, 'demo/chunks'), { recursive: true });
for (const chunk of chunks) {
    const path = join('demo', chunk);
    const bytes = readFileSync(join(source, path));
    if (!manifest.includes(`"${chunk}":"${digest('sha256', bytes)}"`)) throw new Error(`Demo chunk integrity mismatch: ${chunk}`);
    writeFileSync(join(staging, path), bytes);
}

writeFileSync(join(staging, script), entry);
const integrity = {
    [script]: `sha384-${digest('sha384', entry)}`,
    [stylesheet]: `sha384-${digest('sha384', readFileSync(join(staging, stylesheet)))}`,
};
writeFileSync(join(staging, 'demo/integrity.json'), `${JSON.stringify(integrity, null, 2)}\n`);
