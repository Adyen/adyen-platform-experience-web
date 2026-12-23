import { readFileSync, writeFileSync } from 'node:fs';

const source = new URL('../../CODING_STANDARDS.md', import.meta.url);
const target = new URL('../../.gemini/styleguide.md', import.meta.url);
const standards = readFileSync(source, 'utf8').replaceAll('\r\n', '\n');
const firstRule = standards.search(/^## /m);
if (firstRule === -1) throw new Error('No review rules found in CODING_STANDARDS.md');

const guide = `<!-- Generated from CODING_STANDARDS.md by pnpm run standards:sync. Do not edit directly. -->

# SDK pull request reviews

Use the \`Applies to\` paths below to select relevant rules. Paths are relative to the repository root.

- Report concrete problems introduced by the diff. Check the surrounding implementation before suggesting a change.
- Start each finding with **SDK impact:** and explain who is affected and when. Suggest the smallest change that addresses the cause.
- When a standard applies, cite its exact rule ID and the first \`Evidence\` link from that rule. Do not invent a citation.
- Report a repeated problem once, listing the other affected locations. Skip formatting issues already caught by automated checks.

${standards.slice(firstRule).trimEnd()}
`;

if (process.argv.includes('--check')) {
    if (readFileSync(target, 'utf8').replaceAll('\r\n', '\n') !== guide) {
        console.error('Gemini review standards are out of date. Run pnpm run standards:sync.');
        process.exitCode = 1;
    }
} else {
    writeFileSync(target, guide);
}
