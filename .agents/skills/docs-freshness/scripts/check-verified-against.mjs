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

// Finds the `verified_against` block anywhere in the leading YAML frontmatter, so other fields
// can sit before or after it. Returns null when the frontmatter has no such block.
const readVerifiedAgainst = content => {
    const frontmatter = content.match(/^---\n([\s\S]*?\n)?---\n/);
    if (!frontmatter) return null;
    const lines = (frontmatter[1] ?? '').split('\n');
    const start = lines.indexOf('verified_against:');
    if (start === -1) return null;
    const entries = [];
    for (const line of lines.slice(start + 1)) {
        if (!/^\s/.test(line)) break;
        entries.push(line);
    }
    return { entries, duplicate: lines.indexOf('verified_against:', start + 1) !== -1, body: content.slice(frontmatter[0].length) };
};

// `git grep` sees tracked files even when local ignore rules hide them from other search tools.
// Files that only show the schema in an example (such as AGENTS.md or this skill) have no
// `verified_against` block in their frontmatter, so they are left out.
const listDocuments = () => {
    try {
        return git('grep', '-l', '^verified_against:', '--', '*.md')
            .trim()
            .split('\n')
            .filter(file => file && readVerifiedAgainst(readFileSync(file, 'utf8')));
    } catch {
        return [];
    }
};

const files = process.argv.length > 2 ? process.argv.slice(2).map(arg => relative(root, resolve(callerCwd, arg))) : listDocuments();
const errors = [];

// The branch that carries each major version. When a new major starts on `develop`, move the
// previous major to its maintenance branch here.
const VERSION_BRANCHES = { 1: 'version/v1.x', 2: 'develop' };

// Require remote-tracking refs so unpushed local commits cannot satisfy a published baseline.
// Match any remote, since fork checkouts name the upstream differently.
const allRefs = git('for-each-ref', '--format=%(refname)', 'refs/remotes').trim().split('\n');
const refsFor = branch => allRefs.filter(ref => /^refs\/remotes\/[^/]+\//.test(ref) && ref.replace(/^refs\/remotes\/[^/]+\//, '') === branch);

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
// before a branch split belong to the older major. Missing commits or remote branches fail
// validation because their ownership cannot be established, even in shallow or stale clones.
const checkVersionOwnership = (file, major, sha) => {
    const label = `${file}: v${major} ${sha}`;
    const branch = VERSION_BRANCHES[major];
    if (!branch) return errors.push(`${label}: cannot check, no branch configured for v${major}`);
    if (!isCommit(sha)) return errors.push(`${label}: cannot check, commit not available locally (try git fetch)`);

    const ownRefs = refsFor(branch);
    if (!ownRefs.length) return errors.push(`${label}: cannot check, no remote ${branch} branch (try git fetch)`);
    if (!ownRefs.some(ref => isAncestor(sha, ref))) {
        return errors.push(`${label} is not on ${branch} (${ownRefs.join(', ')}); fetch first if the branch may be stale`);
    }

    for (const [olderMajor, olderBranch] of Object.entries(VERSION_BRANCHES)) {
        if (Number(olderMajor) >= major) continue;
        const olderRefs = refsFor(olderBranch);
        if (!olderRefs.length)
            errors.push(`${label}: cannot confirm it is newer than v${olderMajor}, no remote ${olderBranch} branch (try git fetch)`);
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
    const metadata = readVerifiedAgainst(content);
    if (!metadata) {
        errors.push(`${file}: no verified_against block in the frontmatter`);
        continue;
    }
    if (metadata.duplicate) errors.push(`${file}: duplicate verified_against block`);
    if (!metadata.entries.length) errors.push(`${file}: verified_against has no vN entries`);
    const seen = new Set();
    for (const line of metadata.entries) {
        const entry = line.match(/^ {4}v(\d+): '([^']*)'$/);
        if (!entry) {
            errors.push(`${file}: malformed verified_against entry "${line.trim()}", expected "    vN: '<sha>'"`);
            continue;
        }
        const [, key, sha] = entry;
        if (seen.has(key)) errors.push(`${file}: duplicate v${key}`);
        seen.add(key);
        if (!/^[0-9a-f]{40}$/.test(sha)) {
            errors.push(`${file}: v${key} must be a full 40-character commit SHA, got "${sha}"`);
            continue;
        }
        checkVersionOwnership(file, Number(key), sha);
    }
    checkLinks(file, metadata.body);
}

if (errors.length) {
    console.error(errors.join('\n'));
    console.error(`\nFAIL: ${errors.length} problem(s) in ${files.length} document(s).`);
    process.exit(1);
}
console.log(`PASS: ${files.length} document(s) with valid verified_against metadata and relative links.`);
