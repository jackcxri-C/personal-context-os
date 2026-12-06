import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const CLI_PATH = path.join(REPO_ROOT, 'bin', 'pcos.mjs');
const DEMO_VAULT = path.join(REPO_ROOT, 'examples', 'demo-vault');

function runCli(args) {
  return spawnSync(process.execPath, [CLI_PATH, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
}

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('CLI --help prints available commands', () => {
  const res = runCli(['--help']);
  assert.equal(res.status, 0);
  assert.match(res.stdout, /init <target-dir>/);
  assert.match(res.stdout, /audit <vault-dir>/);
  assert.match(res.stdout, /bundle <vault-dir>/);
  assert.match(res.stdout, /index <vault-dir>/);
  assert.match(res.stdout, /search <vault-dir> <query>/);
  assert.match(res.stdout, /link <project-dir> --vault <vault-dir>/);
});

test('init creates minimal English vault and refuses overwrite without --force', () => {
  const tmpRoot = makeTempDir('pcos-init-min-');
  const vaultDir = path.join(tmpRoot, 'vault');
  try {
    const res = runCli(['init', vaultDir, '--preset', 'minimal', '--lang', 'en']);
    assert.equal(res.status, 0, res.stderr);

    for (const rel of [
      'AI_CONSTITUTION.md',
      'MANIFEST.md',
      'ONBOARDING.md',
      '00-inbox/INDEX.md',
      '00-inbox/README.md',
      '01-profile/INDEX.md',
      '02-projects/INDEX.md',
      '03-decisions/INDEX.md',
      '04-principles/INDEX.md',
      '05-archive/INDEX.md',
      'templates/note-decision.md',
    ]) {
      assert.equal(fs.existsSync(path.join(vaultDir, rel)), true, `Missing ${rel}`);
    }

    // Refuses overwrite when non-empty
    const second = runCli(['init', vaultDir, '--preset', 'minimal', '--lang', 'en']);
    assert.notEqual(second.status, 0);
    assert.match(second.stderr, /Refusing to overwrite non-empty directory/);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('init creates full Chinese 3-layer vault with 16 numbered folders', () => {
  const tmpRoot = makeTempDir('pcos-init-full-');
  const vaultDir = path.join(tmpRoot, 'vault-zh');
  try {
    const res = runCli(['init', vaultDir, '--preset', 'full', '--lang', 'zh']);
    assert.equal(res.status, 0, res.stderr);

    const expectedDirs = [
      '00-inbox',
      '01-profile',
      '02-work',
      '03-learning',
      '04-projects',
      '05-finance-pointers',
      '06-principles',
      '07-resources',
      '08-timeline',
      '09-experiences',
      '10-views',
      '11-decision-log',
      '12-mental-models',
      '13-skills-and-lessons',
      '14-chat-archives',
      '15-exports',
    ];
    for (const dir of expectedDirs) {
      const idxPath = path.join(vaultDir, dir, 'INDEX.md');
      assert.equal(fs.existsSync(idxPath), true, `Missing ${dir}/INDEX.md`);
      const content = fs.readFileSync(idxPath, 'utf8');
      assert.match(content, /这里应该放什么/);
    }

    const auditRes = runCli(['audit', vaultDir]);
    assert.equal(auditRes.status, 0, auditRes.stdout);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('audit passes cleanly on examples/demo-vault', () => {
  const res = runCli(['audit', DEMO_VAULT]);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.match(res.stdout, /Result: PASS/);
  assert.match(res.stdout, /high=0, medium=0/);
});

test('audit catches a seeded fake API key with exact file:line and non-zero exit code', () => {
  const tmpRoot = makeTempDir('pcos-audit-leak-');
  const vaultDir = path.join(tmpRoot, 'leaky-vault');
  try {
    const initRes = runCli(['init', vaultDir, '--preset', 'minimal', '--lang', 'en']);
    assert.equal(initRes.status, 0);

    // Construct fake token dynamically so test source itself never triggers scanners
    const fakeKey = ['sk', 'proj', 'TESTFAKEKEY9876543210abcdefgh'].join('-');
    const leakyNote = path.join(vaultDir, '00-inbox', '2026-04-01-leaky.md');
    fs.writeFileSync(
      leakyNote,
      `# Temp Note\n\nLine 3 clean\nOPENAI_KEY=${fakeKey}\n`,
      { encoding: 'utf8' }
    );

    const auditRes = runCli(['audit', vaultDir]);
    assert.equal(auditRes.status, 1);
    assert.match(auditRes.stdout, /00-inbox\/2026-04-01-leaky\.md:4/);
    assert.match(auditRes.stdout, /\[HIGH\]/);
    assert.match(auditRes.stdout, /Result: FAIL/);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('bundle merges demo-vault into valid UTF-8 output preserving CJK and emoji', () => {
  const tmpRoot = makeTempDir('pcos-bundle-');
  try {
    const res = runCli(['bundle', DEMO_VAULT, '--out', tmpRoot, '--max-kb', '500']);
    assert.equal(res.status, 0, res.stdout + res.stderr);
    assert.match(res.stdout, /UTF-8 Integrity \| VERIFIED/);

    const part1 = path.join(tmpRoot, 'vault-bundle-part-1.md');
    assert.equal(fs.existsSync(part1), true);

    const rawBuf = fs.readFileSync(part1);
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(rawBuf);
    assert.match(decoded, /Luma Desk Lamp v2 🔦/);
    assert.match(decoded, /样品颜色确认：哑光橄榄绿/);
    assert.match(decoded, /✅ `2026-01-22`/);

    // Also verify volume splitting with small --max-kb
    const splitDir = path.join(tmpRoot, 'split');
    const splitRes = runCli(['bundle', DEMO_VAULT, '--out', splitDir, '--max-kb', '5']);
    assert.equal(splitRes.status, 0, splitRes.stderr);
    const generated = fs.readdirSync(splitDir).filter((f) => f.startsWith('vault-bundle-part-'));
    assert.ok(generated.length >= 2, `Expected >=2 volumes, got ${generated.length}`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('index and search derive disposable SQLite FTS5 index supporting English, CJK, and emoji', () => {
  const tmpRoot = makeTempDir('pcos-index-search-');
  const vaultCopy = path.join(tmpRoot, 'vault');
  try {
    fs.cpSync(DEMO_VAULT, vaultCopy, { recursive: true });

    const idxRes = runCli(['index', vaultCopy]);
    assert.equal(idxRes.status, 0, idxRes.stdout + idxRes.stderr);
    assert.match(idxRes.stdout, /PCOS Derived SQLite Index Complete/);
    assert.equal(fs.existsSync(path.join(vaultCopy, '.pcos', 'index.sqlite')), true);
    assert.equal(fs.existsSync(path.join(vaultCopy, '.pcos', '.gitignore')), true);

    // Ensure audit still passes cleanly when .pcos/ exists
    const auditRes = runCli(['audit', vaultCopy]);
    assert.equal(auditRes.status, 0, auditRes.stdout);

    // English FTS5 search
    const enRes = runCli(['search', vaultCopy, 'aluminum']);
    assert.equal(enRes.status, 0, enRes.stdout + enRes.stderr);
    assert.match(enRes.stdout, /mode=fts5/);
    assert.match(enRes.stdout, /03-decisions\/2026-02-05-switch-to-anodized-aluminum\.md/);

    // CJK UTF-8 search
    const zhRes = runCli(['search', vaultCopy, '橄榄绿']);
    assert.equal(zhRes.status, 0, zhRes.stdout + zhRes.stderr);
    assert.match(zhRes.stdout, /02-projects\/2026-02-18-luma-desk-lamp-v2\.md/);

    // Delete disposable index and verify search auto-rebuilds cleanly
    fs.rmSync(path.join(vaultCopy, '.pcos'), { recursive: true, force: true });
    const emojiRes = runCli(['search', vaultCopy, '🔦']);
    assert.equal(emojiRes.status, 0, emojiRes.stdout + emojiRes.stderr);
    assert.match(emojiRes.stdout, /Derived SQLite index was built automatically/);
    assert.match(emojiRes.stdout, /02-projects\/2026-02-18-luma-desk-lamp-v2\.md/);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('link installs universal skills and vault bridge into another project safely', () => {
  const tmpRoot = makeTempDir('pcos-link-');
  const projectDir = path.join(tmpRoot, 'sample-app');
  fs.mkdirSync(projectDir, { recursive: true });
  try {
    const res = runCli(['link', projectDir, '--vault', DEMO_VAULT]);
    assert.equal(res.status, 0, res.stdout + res.stderr);
    assert.match(res.stdout, /PCOS Cross-Project Link Complete/);

    const configPath = path.join(projectDir, '.agents', 'pcos-vault.json');
    const bridgePath = path.join(projectDir, '.agents', 'PERSONAL_CONTEXT.md');
    assert.equal(fs.existsSync(configPath), true);
    assert.equal(fs.existsSync(bridgePath), true);
    assert.equal(
      fs.existsSync(path.join(projectDir, '.agents', 'skills', 'context-onboarding', 'SKILL.md')),
      true
    );
    assert.equal(
      fs.existsSync(path.join(projectDir, '.agents', 'skills', 'conversation-distiller', 'SKILL.md')),
      true
    );
    assert.equal(
      fs.existsSync(path.join(projectDir, '.agents', 'skills', 'vault-privacy-guard', 'SKILL.md')),
      true
    );

    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.equal(cfg.vaultPath, DEMO_VAULT);
    assert.equal(cfg.writeBoundary, '00-inbox/');

    // Refuses overwrite without --force
    const second = runCli(['link', projectDir, '--vault', DEMO_VAULT]);
    assert.notEqual(second.status, 0);
    assert.match(second.stderr, /already linked/);

    // Succeeds with --force
    const forced = runCli(['link', projectDir, '--vault', DEMO_VAULT, '--force']);
    assert.equal(forced.status, 0, forced.stderr);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
