import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_EXCLUDED_DIRS = new Set(['.git', 'node_modules', 'dist', '.pcos']);

/**
 * Convert a filesystem path to forward-slash POSIX format for consistent display.
 * @param {string} p
 * @returns {string}
 */
export function toPosixPath(p) {
  return p.split(path.sep).join('/');
}

/**
 * Ensure a directory exists (recursive).
 * @param {string} dirPath
 */
export function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

/**
 * Read a file strictly as UTF-8.
 * @param {string} filePath
 * @returns {string}
 */
export function readUtf8(filePath) {
  return fs.readFileSync(filePath, { encoding: 'utf8' });
}

/**
 * Write a file strictly as UTF-8, creating parent directories if needed.
 * @param {string} filePath
 * @param {string} content
 */
export function writeUtf8(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, { encoding: 'utf8' });
}

/**
 * Check if a directory exists and contains any entries.
 * @param {string} dirPath
 * @returns {boolean}
 */
export function isDirNonEmpty(dirPath) {
  if (!fs.existsSync(dirPath)) {
    return false;
  }
  const stat = fs.statSync(dirPath);
  if (!stat.isDirectory()) {
    return true;
  }
  return fs.readdirSync(dirPath).length > 0;
}

/**
 * Verify that a Buffer contains strictly valid UTF-8 byte sequences.
 * @param {Buffer} buffer
 * @returns {boolean}
 */
export function isValidUtf8Buffer(buffer) {
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    decoder.decode(buffer);
    return true;
  } catch {
    return false;
  }
}

/**
 * Recursively collect all `.md` files under rootDir in deterministic sorted order.
 * @param {string} rootDir
 * @param {object} [options]
 * @param {Set<string>} [options.excludedDirs]
 * @param {string} [options.excludeAbsPath]
 * @returns {{ absPath: string, relPath: string }[]}
 */
export function walkMarkdownFiles(rootDir, options = {}) {
  const excludedDirs = options.excludedDirs ?? DEFAULT_EXCLUDED_DIRS;
  const excludeAbsPath = options.excludeAbsPath ? path.resolve(options.excludeAbsPath) : null;
  const resolvedRoot = path.resolve(rootDir);
  const results = [];

  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name, 'en'));

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (excludeAbsPath && path.resolve(fullPath) === excludeAbsPath) {
        continue;
      }

      if (entry.isDirectory()) {
        if (excludedDirs.has(entry.name)) {
          continue;
        }
        walk(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
        const relPath = toPosixPath(path.relative(resolvedRoot, fullPath));
        results.push({ absPath: fullPath, relPath });
      }
    }
  }

  walk(resolvedRoot);
  return results;
}

/**
 * Format byte count into a human-readable string.
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(2)} KB`;
  }
  return `${(kb / 1024).toFixed(2)} MB`;
}
