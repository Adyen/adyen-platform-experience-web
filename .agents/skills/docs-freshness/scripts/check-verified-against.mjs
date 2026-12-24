#!/usr/bin/env node
// Validates `verified_against` frontmatter in tracked Markdown files.
// Usage: node .agents/skills/docs-freshness/scripts/check-verified-against.mjs [file ...]
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const root = git('rev-parse', '--show-toplevel').trim();
const callerCwd = process.cwd();
process.chdir(root);

// `git grep` sees tracked files even when local ignore rules hide them from other search tools.
// Files that only show the schema in an example (such as AGENTS.md or this skill) do not open with
// a `verified_against` block, so they are left out.
const listDocuments = () => {
    try {
        return git('grep', '-l', '^verified_against:', '--', '*.md')
            .trim()
            .split('\n')
            .filter(file => file && readFileSync(file, 'utf8').startsWith('---\nverified_against:'));
    } catch {
        return [];
    }
};

const files = process.argv.length > 2 ? process.argv.slice(2).map(arg => relative(root, resolve(callerCwd, arg))) : listDocuments();
const errors = [];
const warnings = [];

// The branch that carries each major version. When a new major starts on `develop`, move the
// previous major to its maintenance branch here.
const VERSION_BRANCHES = { 1: 'version/v1.x', 2: 'develop' };

// Matches the branch locally and on any remote, since fork checkouts name the upstream differently.
const allRefs = git('for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes').trim().split('\n');
const refsFor = branch =>
    allRefs.filter(
        ref => ref === `refs/heads/${branch}` || (/^refs\/remotes\/[^/]+\//.test(ref) && ref.replace(/^refs\/remotes\/[^/]+\//, '') === branch)
    );

const isCommit = sha => {
    try {
        return git('cat-file', '-t', sha).trim() === 'commit';
    } catch {
        return false;
    }
};

const isAncestor = (sha, ref) => {
    try {
        execFileSync('git', ['merge-base', '--is-ancestor', sha, ref], { stdio: 'ignore' });
        return true;
    } catch (error) {
        if (error.status === 1) return false;
        throw error;
    }
};

// A vN SHA must be on vN's branch and must not already be on an older major's branch: commits from
// before a branch split belong to the older major. Missing commits or branches cannot be checked
// (shallow or stale clones), so they are reported as warnings rather than failures.
const checkVersionOwnership = (file, major, sha) => {
    const label = `${file}: v${major} ${sha}`;
    const branch = VERSION_BRANCHES[major];
    if (!branch) return warnings.push(`${label}: cannot check, no branch configured for v${major}`);
    if (!isCommit(sha)) return warnings.push(`${label}: cannot check, commit not available locally (try git fetch)`);

    const ownRefs = refsFor(branch);
    if (!ownRefs.length) return warnings.push(`${label}: cannot check, no local or remote ${branch} branch`);
    if (!ownRefs.some(ref => isAncestor(sha, ref))) {
        return errors.push(`${label} is not on ${branch} (${ownRefs.join(', ')}); fetch first if the branch may be stale`);
    }

    for (const [olderMajor, olderBranch] of Object.entries(VERSION_BRANCHES)) {
        if (Number(olderMajor) >= major) continue;
        const olderRefs = refsFor(olderBranch);
        if (!olderRefs.length) warnings.push(`${label}: cannot confirm it is newer than v${olderMajor}, no ${olderBranch} branch`);
        else if (olderRefs.some(ref => isAncestor(sha, ref))) errors.push(`${label} is already on ${olderBranch}, so it is v${olderMajor} code`);
    }
};

const checkLinks = (file, body) => {
    const withoutCode = body.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
    for (const [, target] of withoutCode.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
        if (/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(target)) continue;
        const path = decodeURIComponent(target.split('#')[0]);
        if (path && !existsSync(resolve(dirname(file), path))) errors.push(`${file}: broken relative link ${target}`);
    }
};

for (const file of files) {
    if (!existsSync(file)) {
        errors.push(`${file}: file not found`);
        continue;
    }
    const content = readFileSync(file, 'utf8');
    const match = content.match(/^---\nverified_against:\n((?: {4}v\d+: '[^']*'\n)+)---\n\n/);
    if (!match) {
        errors.push(`${file}: expected frontmatter "---\\nverified_against:\\n    vN: '<sha>'\\n---" followed by a blank line`);
        continue;
    }
    const seen = new Set();
    for (const [, key, sha] of match[1].matchAll(/^ {4}v(\d+): '([^']*)'$/gm)) {
        if (seen.has(key)) errors.push(`${file}: duplicate v${key}`);
        seen.add(key);
        if (!/^[0-9a-f]{40}$/.test(sha)) {
            errors.push(`${file}: v${key} must be a full 40-character commit SHA, got "${sha}"`);
            continue;
        }
        checkVersionOwnership(file, Number(key), sha);
    }
    checkLinks(file, content.slice(match[0].length));
}

if (warnings.length) console.warn(`${warnings.join('\n')}\n`);

if (errors.length) {
    console.error(errors.join('\n'));
    console.error(`\nFAIL: ${errors.length} problem(s) in ${files.length} document(s).`);
    process.exit(1);
}
const unchecked = warnings.length ? ` ${warnings.length} SHA check(s) could not run; see the warnings above.` : '';
console.log(`PASS: ${files.length} document(s) with valid verified_against metadata and relative links.${unchecked}`);
