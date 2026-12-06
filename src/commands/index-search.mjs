import fs from 'node:fs';
import path from 'node:path';
import {
  ensureDir,
  formatBytes,
  readUtf8,
  walkMarkdownFiles,
  writeUtf8,
} from '../utils/fs-helpers.mjs';

const INDEX_DIR_NAME = '.pcos';
const INDEX_FILE_NAME = 'index.sqlite';

async function loadDatabaseSync() {
  try {
    const mod = await import('node:sqlite');
    return mod.DatabaseSync;
  } catch {
    throw new Error(
      `Built-in "node:sqlite" is unavailable in Node ${process.version}. Upgrade to Node.js >= 22.5.0 (or >= 24.0.0) to use derived SQLite indexing.`
    );
  }
}

/**
 * Extract the first H1 heading from Markdown content, falling back to basename.
 * @param {string} content
 * @param {string} relPath
 * @returns {string}
 */
function extractTitle(content, relPath) {
  const match = content.match(/^#\s+(.+)$/m);
  if (match && match[1]) {
    return match[1].trim();
  }
  return path.posix.basename(relPath, '.md');
}

/**
 * Find the first matching line number and compact snippet for a query in content.
 * @param {string} content
 * @param {string} query
 * @returns {{ line: number, snippet: string }}
 */
function extractMatchLine(content, query) {
  const lines = content.split(/\r?\n/);
  const needle = query.trim().toLowerCase();
  const tokens = needle.split(/\s+/).filter(Boolean);

  // First try exact substring match
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].toLowerCase().includes(needle)) {
      return { line: i + 1, snippet: truncateSnippet(lines[i].trim()) };
    }
  }

  // Fallback: first line containing any token
  for (let i = 0; i < lines.length; i += 1) {
    const lower = lines[i].toLowerCase();
    if (tokens.some((t) => lower.includes(t))) {
      return { line: i + 1, snippet: truncateSnippet(lines[i].trim()) };
    }
  }

  return { line: 1, snippet: truncateSnippet(lines[0]?.trim() || '') };
}

function truncateSnippet(text, maxLen = 110) {
  if (text.length <= maxLen) {
    return text;
  }
  return `${text.slice(0, maxLen - 1)}…`;
}

/**
 * Build a safe FTS5 MATCH expression by quoting each whitespace-separated term.
 * @param {string} query
 * @returns {string}
 */
function toSafeFtsQuery(query) {
  const terms = query
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/"/g, '""'))
    .filter(Boolean);
  if (terms.length === 0) {
    return '';
  }
  return terms.map((t) => `"${t}"`).join(' ');
}

/**
 * Build or rebuild the disposable SQLite FTS5 index derived from plain Markdown files.
 * @param {string} vaultDir
 * @returns {Promise<{
 *   vaultDir: string,
 *   indexPath: string,
 *   indexedFiles: number,
 *   indexBytes: number,
 *   durationMs: number
 * }>}
 */
export async function runIndex(vaultDir) {
  if (!vaultDir) {
    throw new Error('Missing required argument: <vault-dir>');
  }

  const resolvedVault = path.resolve(vaultDir);
  if (!fs.existsSync(resolvedVault) || !fs.statSync(resolvedVault).isDirectory()) {
    throw new Error(`Vault directory not found: ${resolvedVault}`);
  }

  const start = Date.now();
  const DatabaseSync = await loadDatabaseSync();

  const indexDir = path.join(resolvedVault, INDEX_DIR_NAME);
  ensureDir(indexDir);
  // Ensure derived index artifacts are never committed to Git
  writeUtf8(path.join(indexDir, '.gitignore'), '# Disposable derived index — rebuild anytime with `pcos index`\n*\n');

  const indexPath = path.join(indexDir, INDEX_FILE_NAME);
  if (fs.existsSync(indexPath)) {
    fs.rmSync(indexPath, { force: true });
  }

  const mdFiles = walkMarkdownFiles(resolvedVault);
  const db = new DatabaseSync(indexPath);

  try {
    db.exec(`
      CREATE TABLE notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        rel_path TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        bytes INTEGER NOT NULL,
        mtime_ms INTEGER NOT NULL
      );

      CREATE VIRTUAL TABLE notes_fts USING fts5(
        rel_path,
        title,
        content,
        tokenize = 'unicode61'
      );

      CREATE TABLE meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);

    const insertNote = db.prepare(
      'INSERT INTO notes (rel_path, title, content, bytes, mtime_ms) VALUES (?, ?, ?, ?, ?)'
    );
    const insertFts = db.prepare(
      'INSERT INTO notes_fts (rowid, rel_path, title, content) VALUES (?, ?, ?, ?)'
    );

    db.exec('BEGIN');
    for (const file of mdFiles) {
      const content = readUtf8(file.absPath);
      const stat = fs.statSync(file.absPath);
      const title = extractTitle(content, file.relPath);
      const info = insertNote.run(
        file.relPath,
        title,
        content,
        Buffer.byteLength(content, 'utf8'),
        Math.floor(stat.mtimeMs)
      );
      insertFts.run(info.lastInsertRowid, file.relPath, title, content);
    }

    const insertMeta = db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)');
    insertMeta.run('built_at', new Date().toISOString());
    insertMeta.run('indexed_files', String(mdFiles.length));
    db.exec('COMMIT');
  } finally {
    db.close();
  }

  const indexBytes = fs.statSync(indexPath).size;
  const durationMs = Date.now() - start;

  return {
    vaultDir: resolvedVault,
    indexPath,
    indexedFiles: mdFiles.length,
    indexBytes,
    durationMs,
  };
}

/**
 * Search a vault using its derived SQLite index (auto-builds if missing or rebuild=true).
 * Uses FTS5 BM25 ranking for tokenized queries and SQLite substring fallback for CJK/emoji.
 * @param {object} options
 * @param {string} options.vaultDir
 * @param {string} options.query
 * @param {number} [options.limit=10]
 * @param {boolean} [options.rebuild=false]
 */
export async function runSearch({ vaultDir, query, limit = 10, rebuild = false }) {
  if (!vaultDir) {
    throw new Error('Missing required argument: <vault-dir>');
  }
  if (!query || !query.trim()) {
    throw new Error('Missing required argument: <query>');
  }
  if (!Number.isInteger(limit) || limit <= 0) {
    throw new Error(`Invalid --limit value: ${limit}. Expected a positive integer.`);
  }

  const resolvedVault = path.resolve(vaultDir);
  if (!fs.existsSync(resolvedVault) || !fs.statSync(resolvedVault).isDirectory()) {
    throw new Error(`Vault directory not found: ${resolvedVault}`);
  }

  const indexPath = path.join(resolvedVault, INDEX_DIR_NAME, INDEX_FILE_NAME);
  let autoBuilt = false;
  if (rebuild || !fs.existsSync(indexPath)) {
    await runIndex(resolvedVault);
    autoBuilt = true;
  }

  const DatabaseSync = await loadDatabaseSync();
  const db = new DatabaseSync(indexPath, { open: true });
  const trimmedQuery = query.trim();

  let rows = [];
  let mode = 'fts5';

  try {
    const ftsExpr = toSafeFtsQuery(trimmedQuery);
    if (ftsExpr) {
      try {
        rows = db
          .prepare(
            `SELECT n.rel_path, n.title, n.content, bm25(notes_fts) AS score
             FROM notes_fts
             JOIN notes n ON n.id = notes_fts.rowid
             WHERE notes_fts MATCH ?
             ORDER BY score ASC
             LIMIT ?`
          )
          .all(ftsExpr, limit);
      } catch {
        rows = [];
      }
    }

    // Fallback to exact UTF-8 substring search in SQLite (essential for CJK substrings & emoji)
    if (rows.length === 0) {
      mode = 'substring';
      const lowerNeedle = trimmedQuery.toLowerCase();
      rows = db
        .prepare(
          `SELECT rel_path, title, content, 0 AS score
           FROM notes
           WHERE instr(lower(content), ?) > 0
              OR instr(lower(title), ?) > 0
              OR instr(lower(rel_path), ?) > 0
           ORDER BY rel_path ASC
           LIMIT ?`
        )
        .all(lowerNeedle, lowerNeedle, lowerNeedle, limit);
    }
  } finally {
    db.close();
  }

  const matches = rows.map((row) => {
    const loc = extractMatchLine(row.content, trimmedQuery);
    return {
      relPath: row.rel_path,
      title: row.title,
      line: loc.line,
      snippet: loc.snippet,
    };
  });

  return {
    vaultDir: resolvedVault,
    indexPath,
    query: trimmedQuery,
    mode,
    autoBuilt,
    matches,
  };
}

/**
 * Format `pcos index` output.
 * @param {Awaited<ReturnType<typeof runIndex>>} result
 * @returns {string}
 */
export function formatIndexReport(result) {
  return [
    'PCOS Derived SQLite Index Complete',
    `Vault:   ${result.vaultDir}`,
    `Index:   ${result.indexPath} (disposable, git-ignored)`,
    `Files:   ${result.indexedFiles} Markdown files indexed`,
    `Size:    ${formatBytes(result.indexBytes)}`,
    `Elapsed: ${result.durationMs} ms`,
  ].join('\n');
}

/**
 * Format `pcos search` output.
 * @param {Awaited<ReturnType<typeof runSearch>>} result
 * @returns {string}
 */
export function formatSearchReport(result) {
  const lines = [];
  lines.push(`PCOS Search: "${result.query}" (mode=${result.mode}, hits=${result.matches.length})`);
  if (result.autoBuilt) {
    lines.push('Note: Derived SQLite index was built automatically.');
  }
  lines.push('');

  if (result.matches.length === 0) {
    lines.push('No matching Markdown notes found.');
    return lines.join('\n');
  }

  for (let i = 0; i < result.matches.length; i += 1) {
    const m = result.matches[i];
    lines.push(`${i + 1}. ${m.relPath}:${m.line} — ${m.title}`);
    lines.push(`   ${m.snippet}`);
  }
  return lines.join('\n');
}
