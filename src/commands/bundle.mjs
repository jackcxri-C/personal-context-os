import fs from 'node:fs';
import path from 'node:path';
import {
  ensureDir,
  formatBytes,
  isValidUtf8Buffer,
  readUtf8,
  walkMarkdownFiles,
  writeUtf8,
} from '../utils/fs-helpers.mjs';

/**
 * Bundle Markdown files from a vault into UTF-8 consolidated volumes.
 * @param {object} options
 * @param {string} options.vaultDir
 * @param {string} options.outDir
 * @param {number} [options.maxKb=500]
 * @returns {{
 *   vaultDir: string,
 *   outDir: string,
 *   totalFiles: number,
 *   totalBytes: number,
 *   volumes: { fileName: string, absPath: string, fileCount: number, bytes: number, utf8Valid: boolean }[],
 *   allUtf8Valid: boolean
 * }}
 */
export function runBundle({ vaultDir, outDir, maxKb = 500 }) {
  if (!vaultDir) {
    throw new Error('Missing required argument: <vault-dir>');
  }
  if (!outDir) {
    throw new Error('Missing required option: --out <output-dir>');
  }
  if (!Number.isFinite(maxKb) || maxKb <= 0) {
    throw new Error(`Invalid --max-kb value: ${maxKb}. Expected a positive number.`);
  }

  const resolvedVault = path.resolve(vaultDir);
  const resolvedOut = path.resolve(outDir);

  if (!fs.existsSync(resolvedVault) || !fs.statSync(resolvedVault).isDirectory()) {
    throw new Error(`Vault directory not found: ${resolvedVault}`);
  }

  const maxBytes = Math.floor(maxKb * 1024);
  const mdFiles = walkMarkdownFiles(resolvedVault, {
    excludeAbsPath: resolvedOut,
  });

  if (mdFiles.length === 0) {
    throw new Error(`No Markdown (.md) files found in ${resolvedVault}`);
  }

  ensureDir(resolvedOut);

  const entries = mdFiles.map((file) => {
    const content = readUtf8(file.absPath).replace(/^\uFEFF/, '').trimEnd();
    const section = [
      '',
      `<!-- === FILE: ${file.relPath} === -->`,
      `# FILE: ${file.relPath}`,
      '',
      content,
      '',
      '---',
      '',
    ].join('\n');
    return {
      relPath: file.relPath,
      section,
      bytes: Buffer.byteLength(section, 'utf8'),
    };
  });

  const chunks = [];
  let currentChunk = [];
  let currentBytes = 0;

  for (const entry of entries) {
    // Reserve ~1 KB overhead for the volume header and TOC
    const headerReserve = 1024;
    if (
      currentChunk.length > 0 &&
      currentBytes + entry.bytes + headerReserve > maxBytes
    ) {
      chunks.push(currentChunk);
      currentChunk = [];
      currentBytes = 0;
    }
    currentChunk.push(entry);
    currentBytes += entry.bytes;
  }
  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }

  const totalVolumes = chunks.length;
  const generatedAt = new Date().toISOString();
  const volumes = [];
  let totalBytes = 0;

  for (let i = 0; i < totalVolumes; i += 1) {
    const partNum = i + 1;
    const chunk = chunks[i];
    const fileName = `vault-bundle-part-${partNum}.md`;
    const absPath = path.join(resolvedOut, fileName);

    const toc = chunk.map((item, idx) => `${idx + 1}. \`${item.relPath}\``).join('\n');
    const header = [
      `# Personal Context OS — Vault Bundle (Part ${partNum} of ${totalVolumes})`,
      '',
      `- **Generated At**: ${generatedAt}`,
      `- **Encoding**: UTF-8 (strict)`,
      `- **Files Included**: ${chunk.length}`,
      '',
      '## Table of Contents',
      toc,
      '',
      '---',
    ].join('\n');

    const fullText = `${header}\n${chunk.map((item) => item.section).join('')}`;
    writeUtf8(absPath, fullText);

    const writtenBuf = fs.readFileSync(absPath);
    const utf8Valid = isValidUtf8Buffer(writtenBuf);
    const bytes = writtenBuf.length;
    totalBytes += bytes;

    volumes.push({
      fileName,
      absPath,
      fileCount: chunk.length,
      bytes,
      utf8Valid,
    });
  }

  return {
    vaultDir: resolvedVault,
    outDir: resolvedOut,
    totalFiles: mdFiles.length,
    totalBytes,
    volumes,
    allUtf8Valid: volumes.every((v) => v.utf8Valid),
  };
}

/**
 * Format bundle summary table for CLI output.
 * @param {ReturnType<typeof runBundle>} result
 * @returns {string}
 */
export function formatBundleReport(result) {
  const lines = [];
  lines.push(`PCOS Vault Bundle Complete`);
  lines.push(`Source: ${result.vaultDir}`);
  lines.push(`Output: ${result.outDir}`);
  lines.push('');
  lines.push('| Metric | Value |');
  lines.push('| --- | --- |');
  lines.push(`| Total Files Bundled | ${result.totalFiles} |`);
  lines.push(`| Total Bundle Size | ${formatBytes(result.totalBytes)} |`);
  lines.push(`| Volumes Generated | ${result.volumes.length} |`);
  lines.push(`| UTF-8 Integrity | ${result.allUtf8Valid ? 'VERIFIED' : 'FAILED'} |`);
  lines.push('');
  lines.push('Generated Volumes:');
  for (const vol of result.volumes) {
    lines.push(
      `  - ${vol.fileName} (${vol.fileCount} files, ${formatBytes(vol.bytes)}, UTF-8: ${vol.utf8Valid ? 'OK' : 'FAIL'})`
    );
  }
  return lines.join('\n');
}
