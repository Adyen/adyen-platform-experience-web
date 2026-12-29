import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const checker = fileURLToPath(new URL('./check-verified-against.mjs', import.meta.url));
const source = dirname(checker);
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const objects = git(source, 'rev-parse', '--path-format=absolute', '--git-path', 'objects');
const [local, published, older] = git(source, 'rev-list', '--first-parent', '--max-count=3', 'HEAD').split('\n');

const fixture = (t, refs, sha = published, major = 2, document = block => `---\n${block}---\n\n# Guide\n`) => {
    const cwd = mkdtempSync(join(tmpdir(), 'docs-freshness-'));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    git(cwd, 'init', '--quiet');
    // Reuse existing objects without creating commits or changing the configured Git identity.
    writeFileSync(join(cwd, '.git/objects/info/alternates'), `${objects}\n`);
    for (const [ref, commit] of Object.entries(refs)) git(cwd, 'update-ref', ref, commit);
    writeFileSync(join(cwd, 'guide.md'), document(`verified_against:\n    v${major}: '${sha}'\n`));
    git(cwd, 'add', 'guide.md');
    return (...args) => spawnSync(process.execPath, [checker, ...args], { cwd, encoding: 'utf8' });
};

test('rejects a local-only SHA when a remote develop exists', t => {
    const run = fixture(
        t,
        {
            'refs/heads/develop': local,
            'refs/remotes/origin/develop': published,
            'refs/remotes/origin/version/v1.x': older,
        },
        local
    );
    const result = run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /is not on develop/);
});

test('accepts a remote SHA even when the local develop is behind', t => {
    const run = fixture(t, {
        'refs/heads/develop': older,
        'refs/remotes/upstream/develop': published,
        'refs/remotes/upstream/version/v1.x': older,
    });
    const result = run('guide.md');
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /PASS: 1 document/);
    assert.equal(result.stderr, '');
});

test('rejects local branches when no remote branches exist', t => {
    const run = fixture(t, {
        'refs/heads/develop': published,
        'refs/heads/version/v1.x': older,
    });
    const result = run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /no remote develop branch/);
    assert.doesNotMatch(result.stdout, /PASS/);
});

test('rejects a missing remote branch even when no local branch exists', t => {
    const run = fixture(t, {
        'refs/remotes/origin/version/v1.x': older,
    });
    const result = run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /no remote develop branch/);
});

test('rejects an unavailable commit instead of skipping its ownership check', t => {
    const run = fixture(
        t,
        {
            'refs/remotes/origin/develop': published,
            'refs/remotes/origin/version/v1.x': older,
        },
        '0'.repeat(40)
    );
    const result = run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /commit not available locally/);
    assert.doesNotMatch(result.stdout, /PASS/);
});

test('rejects a missing older-major remote branch despite a local branch', t => {
    const run = fixture(t, {
        'refs/remotes/origin/develop': published,
        'refs/heads/version/v1.x': older,
    });
    const result = run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /cannot confirm it is newer than v1.*no remote version\/v1\.x branch/);
});

test('rejects a retained commit no longer reachable from the remote branch', t => {
    const run = fixture(
        t,
        {
            'refs/remotes/origin/develop': published,
            'refs/remotes/origin/version/v1.x': older,
        },
        local
    );
    const result = run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /is not on develop/);
});

test('rejects an unconfigured major instead of skipping its ownership check', t => {
    const run = fixture(t, { 'refs/remotes/origin/develop': published }, published, 3);
    const result = run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /no branch configured for v3/);
});

test('ignores an unpushed older-major branch tip when its remote exists', t => {
    const run = fixture(t, {
        'refs/heads/version/v1.x': published,
        'refs/remotes/origin/version/v1.x': older,
        'refs/remotes/origin/develop': published,
    });
    const result = run();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, '');
});

test('still rejects SHAs already on the remote older-major branch', t => {
    const run = fixture(
        t,
        {
            'refs/remotes/origin/version/v1.x': older,
            'refs/remotes/origin/develop': published,
        },
        older
    );
    const result = run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /already on version\/v1\.x/);
});

test('accepts matching branches on any remote', t => {
    const run = fixture(t, {
        'refs/remotes/origin/develop': older,
        'refs/remotes/Adyen/develop': published,
        'refs/remotes/Adyen/version/v1.x': older,
    });
    const result = run();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, '');
});

const remotes = {
    'refs/remotes/origin/develop': published,
    'refs/remotes/origin/version/v1.x': older,
};

test('finds verified_against after other frontmatter fields', t => {
    const run = fixture(t, remotes, published, 2, block => `---\ntitle: Guide\ntags:\n    - docs\n${block}---\n\n# Guide\n`);
    const result = run();
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /PASS: 1 document/);
});

test('finds verified_against before other frontmatter fields', t => {
    const run = fixture(t, remotes, published, 2, block => `---\n${block}owner: platform\n---\n\n# Guide\n`);
    const result = run('guide.md');
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /PASS: 1 document/);
});

test('still validates SHAs when other frontmatter fields are present', t => {
    const run = fixture(t, remotes, older, 2, block => `---\ntitle: Guide\n${block}---\n\n# Guide\n`);
    const result = run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /already on version\/v1\.x/);
});

test('rejects malformed entries among other frontmatter fields', t => {
    const run = fixture(t, remotes, published, 2, () => `---\ntitle: Guide\nverified_against:\n  v2: ${published}\n---\n\n# Guide\n`);
    const result = run('guide.md');
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /malformed verified_against entry/);
});

test('ignores verified_against outside the frontmatter', t => {
    const run = fixture(t, remotes, published, 2, block => `# Guide\n\n${block}`);
    const result = run('guide.md');
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /no verified_against block in the frontmatter/);
});
